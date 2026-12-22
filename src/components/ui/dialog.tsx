"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Usa o <dialog> do navegador: prende o foco, devolve o foco ao fechar e
 * fecha com Esc e com o botão Voltar do Android.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children?: ReactNode;
  actions: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className="m-auto w-[min(100%-2rem,28rem)] rounded-panel bg-surface p-6 text-ink"
    >
      <h2 id={titleId} className="text-title">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-body">{children}</div>
      <div className="mt-6 grid gap-3">{actions}</div>
    </dialog>
  );
}
