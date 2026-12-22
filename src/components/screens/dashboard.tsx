"use client";

import { ChartNoAxesColumn, Download, Mic, Plus, ScrollText } from "lucide-react";
import Link from "next/link";
import { monthName } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { countLabel, dashboardSummary, sortRecent } from "@/domain/summary";
import { useAppData } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-browser";
import { promptInstall, usePwa } from "@/hooks/use-pwa";
import { APP_NAME } from "@/lib/app";
import { Logo } from "../logo";
import { MovementList, MovementRow } from "../movement-row";
import { DataErrorNotice } from "../page";
import { Button, ButtonLink } from "../ui/button";
import { Notice } from "../ui/notice";

const BACKUP_AFTER = 20;
const BACKUP_DAYS = 30;

export function Dashboard() {
  const today = useToday();
  const data = useAppData();
  if (data.status === "error") return <DataErrorNotice />;

  const ready = data.status === "ready" && today !== "";
  const summary = ready ? dashboardSummary(data.movements, today) : null;
  const recent = ready ? sortRecent(data.movements).slice(0, 5) : [];

  return (
    <div className="pb-4 lg:grid lg:grid-cols-2 lg:gap-8 lg:p-8">
      <h1 className="sr-only">{APP_NAME}</h1>
      <div>
        <section aria-label="Total do mês" className="on-brand rounded-b-panel bg-brand px-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-14 text-on-brand md:mx-8 md:mt-8 md:rounded-panel md:px-8 lg:m-0">
          <p className="flex items-center gap-2 font-semibold md:hidden">
            <Logo className="size-7" />
            {APP_NAME}
          </p>
          <h2 className="mt-6 text-lead font-medium text-on-brand-soft md:mt-2">
            {today ? `Quanto gastei em ${monthName(today)}` : "\u00a0"}
          </h2>
          <p className="money mt-1 text-display tracking-tight" data-testid="total-mes">
            {summary ? formatMoney(summary.monthCents) : "\u00a0"}
          </p>
          <p className="mt-2 text-on-brand-soft">
            {summary
              ? summary.monthCount > 0
                ? countLabel(summary.monthCount, "despesa registrada", "despesas registradas")
                : "Nenhuma despesa neste mês"
              : "\u00a0"}
          </p>
          <dl className="mt-5 space-y-2 border-t border-on-brand/25 pt-4">
            <SummaryLine label="Hoje" cents={summary?.todayCents} />
            <SummaryLine label="Últimos 7 dias" cents={summary?.last7Cents} />
          </dl>
        </section>

        <div className="-mt-8 space-y-3 px-4 md:px-12 lg:px-4">
          <ButtonLink href="/adicionar/" variant="accent" full className="min-h-20 text-title shadow-raised [&_svg]:size-8">
            <Plus aria-hidden strokeWidth={2.6} />
            Adicionar despesa
          </ButtonLink>
          <ButtonLink href="/falar/" variant="primary" size="large" full>
            <Mic aria-hidden />
            Falar despesa
          </ButtonLink>
          <div className="grid gap-3 min-[340px]:grid-cols-2">
            <ButtonLink href="/historico/" className="px-3!">
              <ScrollText aria-hidden className="text-brand-text" />
              Ver histórico
            </ButtonLink>
            <ButtonLink href="/relatorios/" className="px-3!">
              <ChartNoAxesColumn aria-hidden className="text-brand-text" />
              Gerar relatório
            </ButtonLink>
          </div>
        </div>
      </div>

      <div className="space-y-6 px-4 pt-8 md:px-8 lg:p-0">
        {ready && (
          <section className="space-y-3">
            <h2 className="text-lead">Últimas despesas e saques</h2>
            {recent.length > 0 ? (
              <MovementList>
                {recent.map((movement) => (
                  <MovementRow key={movement.id} movement={movement} categories={data.categories} today={today} />
                ))}
              </MovementList>
            ) : (
              <p className="rounded-panel border border-line bg-surface p-5">
                Você ainda não anotou nada. Toque em <strong>Adicionar despesa</strong> ou em <strong>Falar despesa</strong> para começar.
              </p>
            )}
          </section>
        )}
        {ready && data.unreadable > 0 && (
          <Notice tone="warning" title="Alguns registros não abriram">
            <p>
              {countLabel(data.unreadable, "registro está com problema e ficou", "registros estão com problema e ficaram")} fora das contas. Se você tem uma cópia de segurança, restaure em Ajustes.
            </p>
          </Notice>
        )}
        {ready && <Reminder count={data.movements.length} lastBackupAt={data.lastBackupAt} today={today} />}
      </div>
    </div>
  );
}

const SummaryLine = ({ label, cents }: { label: string; cents?: number }) => (
  <div className="flex flex-wrap justify-between gap-x-4">
    <dt className="text-on-brand-soft">{label}</dt>
    <dd className="money text-lead">{cents === undefined ? "\u00a0" : formatMoney(cents)}</dd>
  </div>
);

/** Um lembrete por vez: guardar os dados vem antes de instalar. */
function Reminder({ count, lastBackupAt, today }: { count: number; lastBackupAt: string | null; today: string }) {
  const { installPrompt } = usePwa();
  const days = lastBackupAt ? (Date.parse(`${today}T12:00:00`) - Date.parse(lastBackupAt)) / 86_400_000 : Infinity;

  if (count >= BACKUP_AFTER && days > BACKUP_DAYS) {
    return (
      <Notice title="Guarde uma cópia dos seus gastos">
        <p>Eles ficam só neste celular. Com uma cópia, você não perde nada se trocar de aparelho.</p>
        <Link href="/ajustes/#copia" className="flex min-h-12 items-center font-bold text-brand-text underline underline-offset-4">
          Fazer cópia de segurança
        </Link>
      </Notice>
    );
  }
  if (!installPrompt) return null;
  return (
    <div className="space-y-3 rounded-panel bg-surface-soft p-5">
      <p>Coloque o {APP_NAME} na tela do celular, como os outros aplicativos.</p>
      <Button variant="primary" onClick={promptInstall}>
        <Download aria-hidden />
        Instalar no celular
      </Button>
    </div>
  );
}
