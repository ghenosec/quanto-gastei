import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_CATEGORIES, suggestCategory, suggestDescriptions } from "@/domain/categories";
import { checkRange, describeRange, formatDate, formatDateShort, formatDayHeading, periodRange, toLocalDate } from "@/domain/dates";
import { formatAmountInput, formatMoney, parseMoney } from "@/domain/money";
import { buildReport, dashboardSummary, filterByRange, groupByDay, searchMovements, totalExpenses, totalsByCategory, totalsByPayment } from "@/domain/summary";
import { MAX_AMOUNT_CENTS, movementSchema } from "@/domain/types";
import { expense, withdrawal } from "./helpers";

const TODAY = "2026-12-22";
afterEach(() => vi.useRealTimers());

describe("dinheiro", () => {
  it.each([
    ["430", 43000], ["430,5", 43050], ["430,50", 43050], ["0,99", 99], [",50", 50], ["1.200", 120000], ["1.200,50", 120050],
    ["12.50", 1250], ["12.5", 1250], ["R$ 1.234.567,89", 123456789], ["1200,00", 120000], ["19,99", 1999],
  ])("lê %s", (text, cents) => expect(parseMoney(text)).toBe(cents));

  it.each(["", "0", "0,00", "abc", "1,234", "1,2,3", "1.20.300", "-5", "10.000.000,00", ",", "."])("recusa %j", (text) =>
    expect(parseMoney(text)).toBeNull());

  it("formata em reais", () => {
    expect(formatMoney(245000)).toBe("R$ 2.450,00");
    expect(formatMoney(5)).toBe("R$ 0,05");
    expect(parseMoney(formatAmountInput(MAX_AMOUNT_CENTS))).toBe(MAX_AMOUNT_CENTS);
  });

  it("soma sem erro de arredondamento", () => {
    expect(totalExpenses([expense({ amountCents: 10 }), expense({ amountCents: 20 })])).toBe(30);
    expect(totalExpenses(Array.from({ length: 1000 }, () => expense({ amountCents: 1 })))).toBe(1000);
  });
});

describe("períodos", () => {
  it.each([
    ["today", TODAY, TODAY],
    ["yesterday", "2026-12-21", "2026-12-21"],
    ["last7", "2026-12-16", TODAY],
    ["last15", "2026-12-08", TODAY],
    ["last30", "2026-11-23", TODAY],
    ["thisMonth", "2026-12-01", "2026-12-31"],
    ["lastMonth", "2026-11-01", "2026-11-30"],
    ["last3Months", "2026-09-23", TODAY],
  ] as const)("%s", (id, start, end) => expect(periodRange(id, TODAY)).toEqual({ start, end }));

  it("atravessa a virada de mês e de ano", () => {
    expect(periodRange("last7", "2027-01-03")).toEqual({ start: "2026-12-28", end: "2027-01-03" });
    expect(periodRange("lastMonth", "2027-01-31")).toEqual({ start: "2026-12-01", end: "2026-12-31" });
    expect(periodRange("yesterday", "2028-03-01")).toEqual({ start: "2028-02-29", end: "2028-02-29" });
    expect(periodRange("lastMonth", "2027-03-31")).toEqual({ start: "2027-02-01", end: "2027-02-28" });
  });

  it("usa o dia local, não o de Londres", () => {
    // 22h30 do dia 21 em São Paulo já é dia 22 em UTC.
    vi.useFakeTimers({ now: new Date("2026-12-22T01:30:00Z") });
    expect(toLocalDate(new Date())).toBe("2026-12-21");
  });

  it("inclui o primeiro e o último dia, e só eles", () => {
    const items = ["2026-12-09", "2026-12-10", "2026-12-15", "2026-12-20", "2026-12-21"].map((date) => expense({ date }));
    expect(filterByRange(items, { start: "2026-12-10", end: "2026-12-20" }).map((i) => i.date)).toEqual(["2026-12-10", "2026-12-15", "2026-12-20"]);
  });

  it("confere o período personalizado", () => {
    expect(checkRange({ start: "2026-12-02", end: "2026-12-01" })).toBe("inverted");
    expect(checkRange({ start: "", end: "2026-12-01" })).toBe("missing");
    expect(checkRange({ start: TODAY, end: TODAY })).toBeNull();
  });

  it("escreve datas por extenso", () => {
    expect(formatDate(TODAY)).toBe("22/12/2026");
    expect(formatDateShort(TODAY, TODAY)).toBe("Hoje");
    expect(formatDayHeading("2026-12-18", TODAY)).toBe("Sexta-feira, 18 de dezembro");
    expect(describeRange(periodRange("thisMonth", TODAY), TODAY)).toBe("de 1 a 31 de dezembro");
    expect(describeRange({ start: TODAY, end: TODAY }, TODAY)).toBe("em 22 de dezembro");
    expect(describeRange({ start: "2026-12-28", end: "2027-01-03" }, "2027-01-03")).toBe("de 28 de dezembro de 2026 a 3 de janeiro de 2027");
  });
});

describe("totais", () => {
  it("saque nunca entra no total (exemplo do pedido)", () => {
    const items = [withdrawal({ amountCents: 20000 }), expense({ amountCents: 4000 }), expense({ amountCents: 3000 })];
    expect(totalExpenses(items)).toBe(7000);
    expect(dashboardSummary(items, TODAY)).toEqual({ todayCents: 7000, last7Cents: 7000, monthCents: 7000, monthCount: 2 });
    expect(groupByDay(items)[0].expensesCents).toBe(7000);
  });

  it("separa hoje, 7 dias e mês", () => {
    const items = [
      expense({ date: TODAY, amountCents: 100 }),
      expense({ date: "2026-12-16", amountCents: 200 }),
      expense({ date: "2026-12-15", amountCents: 400 }),
      expense({ date: "2026-12-01", amountCents: 800 }),
      expense({ date: "2026-11-30", amountCents: 1600 }),
      expense({ date: "2025-12-22", amountCents: 3200 }),
    ];
    expect(dashboardSummary(items, TODAY)).toEqual({ todayCents: 100, last7Cents: 300, monthCents: 1500, monthCount: 4 });
  });

  it("funciona sem nenhum registro", () => {
    expect(dashboardSummary([], TODAY)).toEqual({ todayCents: 0, last7Cents: 0, monthCents: 0, monthCount: 0 });
    expect(groupByDay([])).toEqual([]);
    expect(buildReport([], DEFAULT_CATEGORIES, periodRange("today", TODAY)).totalCents).toBe(0);
  });

  it("agrupa por categoria e pagamento, do maior para o menor", () => {
    const items = [
      expense({ amountCents: 4000 }),
      expense({ amountCents: 43000, paymentMethod: "credit" }),
      expense({ amountCents: 10000, categoryId: "agricultura", paymentMethod: "debit" }),
      withdrawal(),
    ];
    expect(totalsByCategory(items, DEFAULT_CATEGORIES).map((r) => [r.label, r.cents, r.count])).toEqual([["Mercado", 47000, 2], ["Agricultura", 10000, 1]]);
    expect(totalsByPayment(items).map((r) => [r.label, r.cents])).toEqual([["Cartão de crédito", 43000], ["Cartão de débito", 10000], ["Dinheiro", 4000]]);
  });

  it("o relatório respeita o período e separa os saques", () => {
    const items = [expense({ date: "2026-11-30" }), expense({ date: "2026-12-01", amountCents: 500 }), withdrawal({ date: "2026-12-05" }), withdrawal({ date: "2026-10-05" })];
    const report = buildReport(items, DEFAULT_CATEGORIES, periodRange("thisMonth", TODAY));
    expect(report).toMatchObject({ totalCents: 500, withdrawalsCents: 20000 });
    expect([report.expenses.length, report.withdrawals.length]).toEqual([1, 1]);
  });

  it("ordena os mais recentes primeiro", () => {
    const first = expense({ description: "A" });
    const second = expense({ description: "B" });
    const old = expense({ description: "C", date: "2026-12-01" });
    expect(groupByDay([old, first, second]).flatMap((d) => d.movements.map((m) => m.description))).toEqual(["B", "A", "C"]);
  });
});

describe("busca e sugestões", () => {
  const items = [expense({ description: "Peça agrícola", categoryId: "agricultura", paymentMethod: "pix" }), expense(), withdrawal()];
  const find = (query: string) => searchMovements(items, query, DEFAULT_CATEGORIES).map((m) => m.description);
  it("procura por descrição, categoria, pagamento e saque, sem acento", () => {
    expect(find("peca")).toEqual(["Peça agrícola"]);
    expect(find("AGRICULTURA")).toEqual(["Peça agrícola"]);
    expect(find("pix")).toEqual(["Peça agrícola"]);
    expect(find("dinheiro")).toEqual(["Mercado"]);
    expect(find("saque")).toEqual(["Saque do banco"]);
    expect(find("  ")).toHaveLength(3);
  });
  it.each([
    ["Peça agrícola", "agricultura"], ["Óleo do trator", "agricultura"], ["Troca de óleo", "oficina"], ["Farmácia", "farmacia"],
    ["Conta de luz", "contas"], ["Gasolina", "combustivel"], ["Presente", null],
  ])("%s vai para %s", (text, id) => expect(suggestCategory(text, DEFAULT_CATEGORIES)).toBe(id));
  it("aprende com a correção da pessoa e com categorias novas", () => {
    expect(suggestCategory("gasolina", DEFAULT_CATEGORIES, [expense({ description: "Gasolina", categoryId: "agricultura" })])).toBe("agricultura");
    const pets = { id: "x", name: "Cachorro", createdAt: "2026-01-01T00:00:00.000Z" };
    expect(suggestCategory("Ração do cachorro", [...DEFAULT_CATEGORIES, pets])).toBe("x");
  });
  it("sugere descrições já usadas, as mais frequentes primeiro", () => {
    const history = [expense({ description: "Mercearia" }), expense({ description: "Mercado" }), expense({ description: "mercado" })];
    expect(suggestDescriptions("mer", history).map((t) => t.toLowerCase())).toEqual(["mercado", "mercearia"]);
  });
});

it("o modelo recusa centavos quebrados, valor zero e data inexistente", () => {
  expect(movementSchema.safeParse(expense({ amountCents: 10.5 })).success).toBe(false);
  expect(movementSchema.safeParse(expense({ amountCents: 0 })).success).toBe(false);
  expect(movementSchema.safeParse(expense({ date: "2026-02-30" })).success).toBe(false);
});
