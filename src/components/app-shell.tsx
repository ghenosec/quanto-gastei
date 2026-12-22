"use client";

import { ChartNoAxesColumn, CircleCheck, House, Plus, RefreshCw, ScrollText, Settings2, WifiOff } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { DataProvider } from "@/hooks/use-app-data";
import { useOnline } from "@/hooks/use-browser";
import { applyUpdate, usePwa } from "@/hooks/use-pwa";
import { useToast } from "@/hooks/use-toast";
import { APP_NAME } from "@/lib/app";
import { cn } from "@/lib/cn";
import { Logo } from "./logo";
import { Button } from "./ui/button";

const ITEMS = [
  { href: "/", label: "Início", icon: House },
  { href: "/historico/", label: "Histórico", icon: ScrollText },
  { href: "/adicionar/", label: "Adicionar", icon: Plus, main: true },
  { href: "/relatorios/", label: "Relatórios", icon: ChartNoAxesColumn },
  { href: "/ajustes/", label: "Ajustes", icon: Settings2 },
];

/** Telas de tarefa escondem a navegação no celular: sobra uma coisa só para fazer. */
const TASKS = ["/adicionar", "/falar", "/movimentacao"];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const path = pathname.replace(/\/$/, "") || "/";
  const isTask = TASKS.includes(path);

  return (
    <DataProvider>
      <a
        href="#conteudo"
        className="sr-only z-50 rounded-control bg-brand px-5 py-3 text-on-brand focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Ir para o conteúdo
      </a>
      <ToastRegion />
      <div className="md:flex">
        <Navigation path={path} hiddenOnMobile={isTask} />
        <div className={cn("min-w-0 flex-1", !isTask && "pb-32 md:pb-0")}>
          <main id="conteudo" tabIndex={-1} className="mx-auto w-full max-w-[46rem] outline-none lg:max-w-[60rem]">
            {children}
          </main>
          {!isTask && <SystemNotices />}
        </div>
      </div>
    </DataProvider>
  );
}

function Navigation({ path, hiddenOnMobile }: { path: string; hiddenOnMobile: boolean }) {
  return (
    <nav
      aria-label="Principal"
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]",
        "md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:border-t-0 md:border-r md:px-4 md:py-6",
        hiddenOnMobile && "hidden md:block",
      )}
    >
      <p className="mb-8 hidden items-center gap-3 px-2 text-lead font-bold text-brand-text md:flex">
        <Logo className="size-9" />
        {APP_NAME}
      </p>
      <ul className="mx-auto grid max-w-xl grid-cols-5 md:grid-cols-1 md:gap-2">
        {ITEMS.map(({ href, label, icon: Icon, main }) => {
          const active = path === (href.replace(/\/$/, "") || "/");
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-20 flex-col items-center justify-center gap-1 text-[max(0.75rem,min(3.6vw,1rem))] font-semibold text-ink-soft",
                  "md:h-14 md:flex-row md:justify-start md:gap-3 md:rounded-control md:px-3 md:text-body",
                  "aria-[current=page]:text-brand-text md:aria-[current=page]:bg-surface-soft",
                  main && "text-ink md:my-2 md:bg-accent md:text-on-accent md:aria-[current=page]:bg-accent md:aria-[current=page]:text-on-accent",
                )}
              >
                <span
                  className={cn(
                    "grid h-9 w-14 place-items-center rounded-full md:h-auto md:w-auto",
                    active && !main && "bg-surface-soft md:bg-transparent",
                    main && "bg-accent text-on-accent",
                  )}
                >
                  <Icon aria-hidden className="size-6" strokeWidth={active || main ? 2.6 : 2} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ToastRegion() {
  const toast = useToast();
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center p-4 pt-[calc(1rem+env(safe-area-inset-top))]">
      {toast && (
        <p key={toast.id} className="flex animate-arrive items-center gap-3 rounded-control border-2 border-success bg-success-soft px-5 py-4 font-bold text-success shadow-raised">
          <CircleCheck aria-hidden className="size-7 shrink-0" />
          {toast.text}
        </p>
      )}
    </div>
  );
}

function SystemNotices() {
  const online = useOnline();
  const { waiting } = usePwa();
  return (
    <div className="mx-auto max-w-[46rem] space-y-3 px-4 pt-6 lg:max-w-[60rem]">
      {!online && (
        <p className="flex items-center gap-3 text-small text-ink-soft">
          <WifiOff aria-hidden className="size-5 shrink-0" />
          Sem internet. Tudo funciona, menos falar a despesa.
        </p>
      )}
      {waiting && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-surface-soft p-4">
          <p className="font-semibold">Há uma versão nova do aplicativo.</p>
          <Button variant="primary" onClick={applyUpdate}>
            <RefreshCw aria-hidden />
            Atualizar agora
          </Button>
        </div>
      )}
    </div>
  );
}
