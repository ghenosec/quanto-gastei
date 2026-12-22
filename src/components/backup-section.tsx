"use client";

import { Download, Share2, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import { formatDate, toLocalDate } from "@/domain/dates";
import { countLabel } from "@/domain/summary";
import { showToast } from "@/hooks/use-toast";
import { canShareFile, downloadFile, shareFile } from "@/lib/files";
import { BACKUP_MESSAGES, parseBackup, serializeBackup, type BackupFile } from "@/storage/backup";
import { getRepository, type ImportMode, type Snapshot } from "@/storage/repository";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { Notice } from "./ui/notice";

const records = (count: number) => countLabel(count, "registro", "registros");

export function BackupSection({ data }: { data: Snapshot }) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const buildFile = () => {
    const now = new Date();
    const name = `quanto-gastei-copia-${toLocalDate(now)}.json`;
    return new File([serializeBackup(data.movements, data.categories, now)], name, { type: "application/json" });
  };

  const download = async () => {
    try {
      downloadFile(buildFile());
      await getRepository().markBackup();
      setMessage({ tone: "success", text: "Cópia salva nos Downloads do celular. Para garantir, mande o arquivo para alguém de confiança ou guarde em outro lugar." });
    } catch (error) {
      console.error("Falha ao salvar a cópia", error);
      setMessage({ tone: "error", text: "Não consegui salvar a cópia. Veja se o celular tem espaço livre." });
    }
  };
  const share = async () => {
    const outcome = await shareFile(buildFile(), "Cópia de segurança");
    if (outcome === "failed") await download();
    if (outcome === "shared") {
      await getRepository().markBackup();
      setMessage({ tone: "success", text: "Cópia enviada." });
    }
  };

  const choose = async (file: File | undefined) => {
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    setMessage(null);
    try {
      const result = parseBackup(await file.text());
      if (result.ok) setPending(result.backup);
      else setMessage({ tone: "error", text: BACKUP_MESSAGES[result.problem] });
    } catch {
      setMessage({ tone: "error", text: "Não consegui abrir este arquivo. Tente escolher de novo." });
    }
  };

  const restore = async (mode: ImportMode) => {
    if (!pending || busy) return;
    setBusy(true);
    try {
      const { added, updated } = await getRepository().importBackup(pending, mode);
      showToast("Cópia restaurada");
      setMessage({
        tone: "success",
        text: added + updated === 0 ? "Tudo que está na cópia já estava aqui. Nada mudou." : `Cópia restaurada: ${records(added + updated)}.`,
      });
    } catch (error) {
      console.error("Falha ao restaurar", error);
      setMessage({ tone: "error", text: "Não consegui restaurar. Seus gastos continuam como estavam." });
    } finally {
      setBusy(false);
      close();
    }
  };
  const close = () => {
    setPending(null);
    setReplacing(false);
  };

  const isEmpty = data.movements.length === 0;
  return (
    <div className="space-y-4">
      <p>Seus gastos ficam só neste aparelho. Se ele quebrar ou for trocado, a cópia traz tudo de volta.</p>
      <p className="text-ink-soft">
        {data.lastBackupAt ? `Última cópia: ${formatDate(toLocalDate(new Date(data.lastBackupAt)))}` : "Você ainda não fez nenhuma cópia."}
      </p>
      {message && (
        <div role="status">
          <Notice tone={message.tone}>
            <p>{message.text}</p>
          </Notice>
        </div>
      )}
      <div className="space-y-3">
        <Button variant="primary" size="large" full onClick={download} disabled={isEmpty}>
          <Download aria-hidden />
          Salvar cópia
        </Button>
        {!isEmpty && canShareFile(new File(["{}"], "copia.json", { type: "application/json" })) && (
          <Button full onClick={share}>
            <Share2 aria-hidden />
            Enviar cópia
          </Button>
        )}
        <Button full onClick={() => inputRef.current?.click()}>
          <Upload aria-hidden />
          Restaurar cópia
        </Button>
        <label htmlFor={inputId} className="sr-only">
          Arquivo da cópia de segurança
        </label>
        <input ref={inputRef} id={inputId} type="file" accept=".json,application/json" tabIndex={-1} className="sr-only" onChange={(event) => void choose(event.target.files?.[0])} />
      </div>

      <Dialog
        open={pending !== null}
        onClose={close}
        title={replacing ? "Apagar tudo e usar a cópia?" : "Restaurar esta cópia?"}
        actions={
          replacing ? (
            <>
              <Button size="large" full onClick={() => setReplacing(false)}>
                Não apagar
              </Button>
              <Button variant="danger" size="large" full disabled={busy} onClick={() => restore("replace")}>
                Apagar e usar a cópia
              </Button>
            </>
          ) : (
            <>
              <Button variant="primary" size="large" full disabled={busy} onClick={() => restore("merge")}>
                {isEmpty ? "Restaurar" : "Juntar com o que já tenho"}
              </Button>
              {!isEmpty && (
                <Button full onClick={() => setReplacing(true)}>
                  Substituir tudo
                </Button>
              )}
              <Button variant="quiet" full onClick={close}>
                Cancelar
              </Button>
            </>
          )
        }
      >
        {pending &&
          (replacing ? (
            <p>
              Este aparelho tem {records(data.movements.length)}. Tudo será apagado e trocado pelos {records(pending.movements.length)} da cópia. Não dá para desfazer.
            </p>
          ) : (
            <p>
              A cópia é de {formatDate(toLocalDate(new Date(pending.exportedAt)))} e tem {records(pending.movements.length)}.
              {!isEmpty && " Ao juntar, nada fica repetido."}
            </p>
          ))}
      </Dialog>
    </div>
  );
}
