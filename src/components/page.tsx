"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Notice } from "./ui/notice";

export function Page({ title, back, children }: { title: string; back?: boolean; children: ReactNode }) {
  return (
    <div className="space-y-6 px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-8 md:px-8 md:pt-10">
      <header className="space-y-2">
        {back && <BackButton />}
        <h1 className="text-title">{title}</h1>
      </header>
      {children}
    </div>
  );
}

export function useGoBack() {
  const router = useRouter();
  return () => {
    if (window.history.length > 1) router.back();
    else router.replace("/");
  };
}

function BackButton() {
  const goBack = useGoBack();
  return (
    <button type="button" onClick={goBack} className="-ml-2 flex min-h-14 items-center gap-2 rounded-control px-2 pr-4 font-semibold text-brand-text">
      <ArrowLeft aria-hidden className="size-7" />
      Voltar
    </button>
  );
}

export const LoadingNotice = () => (
  <p role="status" className="px-4 py-10 text-center text-ink-soft">
    Abrindo seus gastos…
  </p>
);

export const DataErrorNotice = () => (
  <div className="p-4">
    <Notice tone="error" title="Não consegui abrir seus gastos">
      <p>Feche o aplicativo e abra de novo. Se continuar, veja se o celular tem espaço livre e não está em modo anônimo.</p>
    </Notice>
  </div>
);
