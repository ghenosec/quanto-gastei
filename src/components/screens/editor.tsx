"use client";

import { Mic } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import type { MovementInput } from "@/domain/types";
import { useAppData } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-browser";
import { savedMessage, saveNew } from "@/lib/save";
import { showToast } from "@/hooks/use-toast";
import { getRepository } from "@/storage/repository";
import { MovementForm } from "../movement-form";
import { DataErrorNotice, LoadingNotice, Page, useGoBack } from "../page";
import { ButtonLink } from "../ui/button";
import { MissingMovement } from "./detail";

/** Cadastro novo ou, com ?id=, edição. */
export function EditorScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const id = useSearchParams().get("id");
  const today = useToday();
  const data = useAppData();

  if (data.status === "error") return <DataErrorNotice />;
  if (data.status === "loading" || !today) return <LoadingNotice />;

  if (id) {
    const current = data.movements.find((movement) => movement.id === id);
    if (!current) return <MissingMovement />;
    const update = async (input: MovementInput) => {
      await getRepository().update(id, input);
      showToast("Alteração salva");
      goBack();
    };
    return (
      <Page title={current.type === "expense" ? "Corrigir despesa" : "Corrigir saque"} back>
        <MovementForm
          key={id}
          draft={{
            ...current,
            categoryId: current.type === "expense" ? current.categoryId : null,
            paymentMethod: current.type === "expense" ? current.paymentMethod : null,
          }}
          categories={data.categories}
          movements={data.movements}
          today={today}
          onSave={update}
        />
      </Page>
    );
  }

  const create = async (input: MovementInput) => {
    const movement = await saveNew(input);
    showToast(savedMessage(movement));
    router.replace("/");
  };
  return (
    <Page title="Adicionar" back>
      <ButtonLink href="/falar/" replace full>
        <Mic aria-hidden className="text-brand-text" />
        Falar despesa
      </ButtonLink>
      <MovementForm
        draft={{ type: "expense", amountCents: null, description: "", categoryId: null, paymentMethod: null, date: today }}
        categories={data.categories}
        movements={data.movements}
        today={today}
        allowTypeChange
        onSave={create}
      />
    </Page>
  );
}
