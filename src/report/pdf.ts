import type { jsPDF as JsPdf } from "jspdf";
import { formatDate } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { categoryName, countLabel, type Breakdown, type ReportData } from "@/domain/summary";
import { PAYMENT_LABELS, type Category } from "@/domain/types";
import { APP_NAME } from "@/lib/app";

type Rgb = [number, number, number];
const INK: Rgb = [29, 63, 114];
const TEXT: Rgb = [20, 33, 58];
const MUTED: Rgb = [70, 83, 112];
const LINE: Rgb = [201, 209, 221];
const SOFT: Rgb = [242, 244, 247];

const MARGIN = 16;
const BOTTOM = 20;

/** As fontes padrão do PDF não têm emojis nem símbolos fora do português. */
const printable = (text: string): string =>
  text
    .normalize("NFC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7e\u00a0-\u00ff]/g, "")
    .replace(/\s+/g, " ")
    .trim() || "(sem descrição)";

export function reportFileName(report: ReportData): string {
  const flip = (value: string) => formatDate(value).replaceAll("/", "-");
  return `despesas-${flip(report.range.start)}-a-${flip(report.range.end)}.pdf`;
}

export async function createReportPdf(
  report: ReportData,
  categories: Category[],
  generatedAt: Date,
): Promise<JsPdf> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const right = width - MARGIN;
  let y = 0;

  doc.setProperties({ title: "Relatório de Despesas", creator: APP_NAME });
  doc.setLanguage("pt-BR");

  const write = (text: string, x: number, top: number, size: number, color: Rgb, bold = false, align: "left" | "right" = "left") => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(text, x, top, { align });
  };
  const ensureSpace = (needed: number) => {
    if (y + needed <= height - BOTTOM) return;
    doc.addPage();
    y = MARGIN + 6;
  };
  const heading = (text: string, needed = 26) => {
    ensureSpace(needed);
    write(text, MARGIN, y, 14, INK, true);
    y += 4;
  };

  const period = `${formatDate(report.range.start)} a ${formatDate(report.range.end)}`;
  const stamp = `${generatedAt.toLocaleDateString("pt-BR")} às ${generatedAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;

  // Cabeçalho
  doc.setFillColor(...INK);
  doc.rect(0, 0, width, 40, "F");
  write(APP_NAME, MARGIN, 14, 12, [255, 255, 255]);
  write("Relatório de Despesas", MARGIN, 25, 21, [255, 255, 255], true);
  write(`Período: ${period}`, MARGIN, 33.5, 12, [255, 255, 255]);
  write(`Gerado em ${stamp}`, right, 14, 10, [255, 255, 255], false, "right");

  // Resumo
  write("Total gasto", MARGIN, 53, 12, MUTED);
  write(formatMoney(report.totalCents), MARGIN, 64, 27, TEXT, true);
  write(countLabel(report.expenses.length, "despesa", "despesas"), right, 64, 14, TEXT, false, "right");
  y = 78;

  const table = (options: {
    head: string[];
    body: string[][];
    foot?: string[];
    widths?: Record<number, number>;
  }) => {
    const last = options.head.length - 1;
    autoTable(doc, {
      startY: y,
      theme: "plain",
      margin: { left: MARGIN, right: MARGIN, top: MARGIN + 4, bottom: BOTTOM },
      head: [options.head],
      body: options.body,
      ...(options.foot ? { foot: [options.foot] } : {}),
      showFoot: "lastPage",
      rowPageBreak: "avoid",
      styles: { font: "helvetica", fontSize: 11, textColor: TEXT, cellPadding: { vertical: 2.4, horizontal: 2 }, overflow: "linebreak", lineColor: LINE, lineWidth: { bottom: 0.2 } },
      headStyles: { fontStyle: "bold", fontSize: 10.5, textColor: MUTED, fillColor: SOFT },
      footStyles: { fontStyle: "bold", fontSize: 12, textColor: TEXT, lineWidth: { top: 0.5 }, lineColor: INK },
      columnStyles: {
        ...Object.fromEntries(Object.entries(options.widths ?? {}).map(([key, cellWidth]) => [key, { cellWidth }])),
        [last]: { halign: "right", cellWidth: options.widths?.[last] ?? 40, fontStyle: "bold" },
      },
      didParseCell: ({ column, cell, section }) => {
        if (column.index === last && section !== "body") cell.styles.halign = "right";
      },
      didDrawPage: ({ cursor }) => {
        if (cursor) y = cursor.y;
      },
    });
    y += 12;
  };

  const summaryRows = (rows: Breakdown[]) =>
    rows.map((row) => [printable(row.label), String(row.count), `${Math.round(row.share * 100)}%`, formatMoney(row.cents)]);

  if (report.expenses.length === 0) {
    write("Nenhuma despesa registrada neste período.", MARGIN, y, 13, TEXT);
    y += 12;
  } else {
    heading("Total por categoria");
    table({ head: ["Categoria", "Despesas", "Parte do total", "Valor"], body: summaryRows(report.byCategory), widths: { 1: 28, 2: 34 } });
    heading("Total por forma de pagamento");
    table({ head: ["Pagamento", "Despesas", "Parte do total", "Valor"], body: summaryRows(report.byPayment), widths: { 1: 28, 2: 34 } });
    heading("Despesas do período");
    table({
      head: ["Data", "Descrição", "Categoria", "Pagamento", "Valor"],
      body: report.expenses.map((expense) => [
        formatDate(expense.date),
        printable(expense.description),
        printable(categoryName(expense.categoryId, categories)),
        PAYMENT_LABELS[expense.paymentMethod],
        formatMoney(expense.amountCents),
      ]),
      foot: ["Total geral", "", "", "", formatMoney(report.totalCents)],
      widths: { 0: 25, 2: 30, 3: 38, 4: 34 },
    });
  }

  if (report.withdrawals.length > 0) {
    heading("Saques no período (somente informação)", 40);
    y += 3;
    write("Saques não são despesas e não entram no total gasto.", MARGIN, y, 11, MUTED);
    y += 3;
    table({
      head: ["Data", "Descrição", "Valor"],
      body: report.withdrawals.map((item) => [formatDate(item.date), printable(item.description), formatMoney(item.amountCents)]),
      foot: ["Total sacado", "", formatMoney(report.withdrawalsCents)],
      widths: { 0: 32 },
    });
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    write(`${APP_NAME}, despesas de ${period}`, MARGIN, height - 10, 9, MUTED);
    write(`Página ${page} de ${pages}`, right, height - 10, 9, MUTED, false, "right");
  }
  return doc;
}
