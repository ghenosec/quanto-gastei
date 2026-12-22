"use client";

import { Download, FileText, LoaderCircle, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { describeRange, formatDate, REPORT_PERIODS } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { buildReport, categoryName, countLabel, type ReportData } from "@/domain/summary";
import { PAYMENT_LABELS, type Category } from "@/domain/types";
import { useAppData } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-browser";
import { usePeriod } from "@/hooks/use-period";
import { canShareFile, downloadFile, shareFile } from "@/lib/files";
import { createReportPdf, reportFileName } from "@/report/pdf";
import { BreakdownList } from "../breakdown-list";
import { DataErrorNotice, LoadingNotice, Page } from "../page";
import { PeriodPicker } from "../period-picker";
import { Button } from "../ui/button";
import { Notice } from "../ui/notice";

export function ReportsScreen() {
  const today = useToday();
  return today ? <Reports today={today} /> : <LoadingNotice />;
}

function Reports({ today }: { today: string }) {
  const data = useAppData();
  const period = usePeriod(today);
  if (data.status === "loading") return <LoadingNotice />;
  if (data.status === "error") return <DataErrorNotice />;

  const report = period.problem ? null : buildReport(data.movements, data.categories, period.range);
  const empty = report !== null && report.expenses.length + report.withdrawals.length === 0;

  return (
    <Page title="Relatórios">
      <PeriodPicker options={REPORT_PERIODS} state={period} today={today} />
      {report && (
        <>
          <section aria-live="polite" className="rounded-panel border border-line bg-surface p-5">
            <h2 className="font-medium text-ink-soft">Quanto gastei {describeRange(report.range, today)}</h2>
            <p className="money mt-1 text-amount" data-testid="total-relatorio">
              {formatMoney(report.totalCents)}
            </p>
            <p className="mt-1 text-ink-soft">{countLabel(report.expenses.length, "despesa", "despesas")}</p>
          </section>
          {empty ? (
            <p className="py-4 text-center">Nada anotado neste período. Escolha outro período acima.</p>
          ) : (
            <>
              {/* Mudou o período ou os dados: o PDF anterior deixa de valer. */}
              <PdfActions key={JSON.stringify([report.range, report.totalCents, report.expenses, report.withdrawals])} report={report} categories={data.categories} />
              <Preview report={report} categories={data.categories} />
            </>
          )}
        </>
      )}
    </Page>
  );
}

type PdfState = { name: "idle" | "working" | "failed" } | { name: "ready"; file: File; hint: string };

const MANUAL_SHARE = "O PDF foi para os Downloads do celular. Para mandar no WhatsApp, abra a conversa, toque no clipe e escolha Documento.";

function PdfActions({ report, categories }: { report: ReportData; categories: Category[] }) {
  const [state, setState] = useState<PdfState>({ name: "idle" });
  const readyRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (state.name === "ready") readyRef.current?.focus();
  }, [state.name]);

  const generate = async () => {
    setState({ name: "working" });
    try {
      const doc = await createReportPdf(report, categories, new Date());
      const file = new File([doc.output("arraybuffer")], reportFileName(report), { type: "application/pdf" });
      setState({ name: "ready", file, hint: "" });
    } catch (error) {
      console.error("Falha ao gerar o PDF", error);
      setState({ name: "failed" });
    }
  };

  if (state.name === "ready") {
    const { file, hint } = state;
    const save = () => {
      downloadFile(file);
      setState({ name: "ready", file, hint: MANUAL_SHARE });
    };
    const share = async () => {
      if ((await shareFile(file, "Relatório de Despesas")) === "failed") save();
    };
    const sharing = canShareFile(file);
    return (
      <section className="space-y-3 rounded-panel bg-surface-soft p-5">
        <h2 ref={readyRef} tabIndex={-1} className="text-lead outline-none">
          Relatório pronto
        </h2>
        {sharing && (
          <Button variant="primary" size="large" full onClick={share}>
            <Share2 aria-hidden />
            Enviar por WhatsApp ou outro
          </Button>
        )}
        <Button variant={sharing ? "secondary" : "primary"} size="large" full onClick={save}>
          <Download aria-hidden />
          Baixar PDF
        </Button>
        <p role="status" className="text-small">
          {hint || (sharing ? "Ao tocar em enviar, escolha o WhatsApp na lista do celular." : "Este navegador não envia arquivos direto. Baixe o PDF e mande pelo WhatsApp como documento.")}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-3">
      {state.name === "failed" && (
        <Notice tone="error" title="Não consegui gerar o PDF">
          <p>Tente de novo. Seus gastos continuam guardados.</p>
        </Notice>
      )}
      <Button variant="primary" size="large" full onClick={generate} disabled={state.name === "working"}>
        {state.name === "working" ? <LoaderCircle aria-hidden className="animate-spin" /> : <FileText aria-hidden />}
        {state.name === "working" ? "Gerando PDF…" : "Gerar PDF"}
      </Button>
    </div>
  );
}

function Preview({ report, categories }: { report: ReportData; categories: Category[] }) {
  return (
    <div className="space-y-8">
      {report.expenses.length > 0 && (
        <>
          <div className="grid gap-8 lg:grid-cols-2">
            <BreakdownList title="Por categoria" rows={report.byCategory} />
            <BreakdownList title="Por forma de pagamento" rows={report.byPayment} />
          </div>
          <PreviewList
            title="Despesas do período"
            rows={report.expenses.map((expense) => ({
              id: expense.id,
              title: expense.description,
              detail: `${formatDate(expense.date)}, ${categoryName(expense.categoryId, categories)}, ${PAYMENT_LABELS[expense.paymentMethod]}`,
              cents: expense.amountCents,
            }))}
          />
        </>
      )}
      {report.withdrawals.length > 0 && (
        <PreviewList
          title="Saques, fora da conta"
          note={`Total sacado: ${formatMoney(report.withdrawalsCents)}. Saques não são gastos.`}
          rows={report.withdrawals.map((item) => ({ id: item.id, title: item.description, detail: formatDate(item.date), cents: item.amountCents }))}
        />
      )}
    </div>
  );
}

interface PreviewRow {
  id: string;
  title: string;
  detail: string;
  cents: number;
}

const PreviewList = ({ title, note, rows }: { title: string; note?: string; rows: PreviewRow[] }) => (
  <section className="space-y-3">
    <h2 className="text-lead">{title}</h2>
    {note && <p className="text-ink-soft">{note}</p>}
    <ul className="rounded-panel border border-line bg-surface px-4">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-line py-3 last:border-b-0">
          <span className="font-semibold">{row.title}</span>
          <span className="money">{formatMoney(row.cents)}</span>
          <span className="w-full text-small text-ink-soft">{row.detail}</span>
        </li>
      ))}
    </ul>
  </section>
);
