"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { formatDayHeading } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { categoryName } from "@/domain/summary";
import { PAYMENT_LABELS } from "@/domain/types";
import { useAppData } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-browser";
import { showToast } from "@/hooks/use-toast";
import { getRepository } from "@/storage/repository";
import { DataErrorNotice, LoadingNotice, Page, useGoBack } from "../page";
import { Button, ButtonLink } from "../ui/button";
import { DetailList } from "../ui/detail-list";
import { Dialog } from "../ui/dialog";
import { Notice } from "../ui/notice";

export const MissingMovement = () => (
  <Page title="Não encontrei este registro">
    <p>Ele pode ter sido excluído.</p>
    <ButtonLink href="/historico/" replace variant="primary" size="large" full>
      Ver histórico
    </ButtonLink>
  </Page>
);

export function DetailScreen() {
  const id = useSearchParams().get("id");
  const goBack = useGoBack();
  const today = useToday();
  const data = useAppData();
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [failed, setFailed] = useState(false);

  if (data.status === "error") return <DataErrorNotice />;
  // Durante a exclusão, o registro some antes de a tela trocar.
  if (data.status === "loading" || !today) return <LoadingNotice />;
  const movement = data.movements.find((item) => item.id === id);
  if (!movement) return removing ? null : <MissingMovement />;

  const isExpense = movement.type === "expense";
  const noun = isExpense ? "despesa" : "saque";

  const remove = async () => {
    if (removing) return;
    setRemoving(true);
    try {
      await getRepository().remove(movement.id);
      showToast(isExpense ? "Despesa excluída" : "Saque excluído");
      goBack();
    } catch (error) {
      console.error("Falha ao excluir", error);
      setRemoving(false);
      setAsking(false);
      setFailed(true);
    }
  };

  return (
    <Page title={isExpense ? "Despesa" : "Saque"} back>
      <DetailList
        rows={[
          { label: "Valor", value: formatMoney(movement.amountCents), money: true },
          { label: "Descrição", value: movement.description },
          ...(isExpense
            ? [
                { label: "Categoria", value: categoryName(movement.categoryId, data.categories) },
                { label: "Pagamento", value: PAYMENT_LABELS[movement.paymentMethod] },
              ]
            : []),
          { label: "Data", value: formatDayHeading(movement.date, today) },
          ...(movement.notes ? [{ label: "Observação", value: movement.notes }] : []),
        ]}
      />
      {!isExpense && (
        <Notice>
          <p>Saque não conta como gasto.</p>
        </Notice>
      )}
      {failed && (
        <Notice tone="error" title="Não consegui excluir">
          <p>Nada foi apagado. Tente de novo.</p>
        </Notice>
      )}
      <div className="space-y-3">
        <ButtonLink href={`/adicionar/?id=${movement.id}`} variant="primary" size="large" full>
          <Pencil aria-hidden />
          Corrigir
        </ButtonLink>
        <Button variant="dangerOutline" size="large" full onClick={() => setAsking(true)}>
          <Trash2 aria-hidden />
          Excluir
        </Button>
      </div>

      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        title={`Excluir ${isExpense ? "esta" : "este"} ${noun}?`}
        actions={
          <>
            <Button size="large" full onClick={() => setAsking(false)}>
              Não excluir
            </Button>
            <Button variant="danger" size="large" full onClick={remove} disabled={removing}>
              <Trash2 aria-hidden />
              Excluir {noun}
            </Button>
          </>
        }
      >
        <p className="font-bold">
          {movement.description}, {formatMoney(movement.amountCents)}
        </p>
        <p>Não dá para desfazer.</p>
      </Dialog>
    </Page>
  );
}
