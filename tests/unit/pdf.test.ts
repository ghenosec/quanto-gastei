import { expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "@/domain/categories";
import { buildReport } from "@/domain/summary";
import { createReportPdf, reportFileName } from "@/report/pdf";
import { expense, withdrawal } from "./helpers";

const range = { start: "2026-12-01", end: "2026-12-31" };
const at = new Date(2026, 11, 22, 9, 5);
const pdfText = async (items: Parameters<typeof buildReport>[0]) => {
  const report = buildReport(items, DEFAULT_CATEGORIES, range);
  const doc = await createReportPdf(report, DEFAULT_CATEGORIES, at);
  return { report, doc, text: doc.output().replace(/\\([()\\])/g, "$1") };
};

it("traz período, total, formatos brasileiros e saques separados", async () => {
  const { report, text } = await pdfText([
    expense({ amountCents: 43000, paymentMethod: "credit", date: "2026-12-05" }),
    expense({ amountCents: 10050, description: "Peça (nova) 😀 “boa”", categoryId: "agricultura" }),
    expense({ amountCents: 99999, date: "2026-11-30", description: "Fora" }),
    withdrawal({ amountCents: 77700 }),
  ]);
  for (const part of ["Período: 01/12/2026 a 31/12/2026", "Gerado em 22/12/2026 às 09:05", "R$ 530,50", "2 despesas", "05/12/2026", 'Peça (nova) "boa"', "Cartão de crédito", "Saques no período", "R$ 777,00", "Página 1 de"]) {
    expect(text).toContain(part);
  }
  expect(text).not.toContain("Fora");
  expect(text).not.toContain("R$ 1.307,50");
  expect(reportFileName(report)).toBe("despesas-01-12-2026-a-31-12-2026.pdf");
});

it("numera as páginas de um relatório longo e aceita período só com saques", async () => {
  const { doc, text } = await pdfText(Array.from({ length: 200 }, () => expense()));
  expect(doc.getNumberOfPages()).toBeGreaterThan(4);
  expect(text).toContain(`Página ${doc.getNumberOfPages()} de ${doc.getNumberOfPages()}`);
  expect((await pdfText([withdrawal()])).text).toContain("Nenhuma despesa registrada");
});
