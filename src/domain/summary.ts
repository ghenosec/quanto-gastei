import { inRange, periodRange, type DateRange } from "./dates";
import { normalize } from "./text";
import {
  isExpense,
  isWithdrawal,
  PAYMENT_LABELS,
  PAYMENT_METHODS,
  type Category,
  type Expense,
  type Movement,
  type Withdrawal,
} from "./types";

const sum = (items: Movement[]): number => items.reduce((acc, item) => acc + item.amountCents, 0);

/** Regra central do produto: só despesas entram no total. Saques nunca. */
export const totalExpenses = (movements: Movement[]): number => sum(movements.filter(isExpense));
export const totalWithdrawals = (movements: Movement[]): number =>
  sum(movements.filter(isWithdrawal));

/** Mais recentes primeiro; no mesmo dia, o último registrado aparece antes. */
export const sortRecent = <T extends Movement>(movements: T[]): T[] =>
  [...movements].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );

export const filterByRange = <T extends Movement>(movements: T[], range: DateRange): T[] =>
  movements.filter((movement) => inRange(movement.date, range));

export interface DashboardSummary {
  todayCents: number;
  last7Cents: number;
  monthCents: number;
  monthCount: number;
}

export function dashboardSummary(movements: Movement[], today: string): DashboardSummary {
  const expenses = movements.filter(isExpense);
  const month = filterByRange(expenses, periodRange("thisMonth", today));
  return {
    todayCents: totalExpenses(filterByRange(expenses, periodRange("today", today))),
    last7Cents: totalExpenses(filterByRange(expenses, periodRange("last7", today))),
    monthCents: totalExpenses(month),
    monthCount: month.length,
  };
}

export interface DayGroup {
  date: string;
  movements: Movement[];
  expensesCents: number;
}

export function groupByDay(movements: Movement[]): DayGroup[] {
  const groups = new Map<string, Movement[]>();
  for (const movement of sortRecent(movements)) {
    const day = groups.get(movement.date);
    if (day) day.push(movement);
    else groups.set(movement.date, [movement]);
  }
  return [...groups].map(([date, items]) => ({
    date,
    movements: items,
    expensesCents: totalExpenses(items),
  }));
}

export interface Breakdown {
  id: string;
  label: string;
  cents: number;
  count: number;
  /** Parte do total, de 0 a 1. */
  share: number;
}

function breakdown(expenses: Expense[], keyOf: (e: Expense) => string, labelOf: (key: string) => string) {
  const total = totalExpenses(expenses);
  const map = new Map<string, Breakdown>();
  for (const expense of expenses) {
    const id = keyOf(expense);
    const row = map.get(id) ?? { id, label: labelOf(id), cents: 0, count: 0, share: 0 };
    row.cents += expense.amountCents;
    row.count += 1;
    map.set(id, row);
  }
  return [...map.values()]
    .map((row) => ({ ...row, share: total ? row.cents / total : 0 }))
    .sort((a, b) => b.cents - a.cents || a.label.localeCompare(b.label, "pt-BR"));
}

export const categoryName = (id: string, categories: Category[]): string =>
  categories.find((category) => category.id === id)?.name ?? "Outros";

export const totalsByCategory = (movements: Movement[], categories: Category[]): Breakdown[] =>
  breakdown(movements.filter(isExpense), (e) => e.categoryId, (id) => categoryName(id, categories));

export const totalsByPayment = (movements: Movement[]): Breakdown[] =>
  breakdown(
    movements.filter(isExpense),
    (e) => e.paymentMethod,
    (id) => PAYMENT_LABELS[PAYMENT_METHODS.find((method) => method === id) ?? "other"],
  );

/** Procura por descrição, categoria, forma de pagamento ou "saque". */
export function searchMovements(
  movements: Movement[],
  query: string,
  categories: Category[],
): Movement[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return movements;
  return movements.filter((movement) => {
    const text = normalize(
      movement.type === "expense"
        ? `${movement.description} ${categoryName(movement.categoryId, categories)} ${PAYMENT_LABELS[movement.paymentMethod]}`
        : `${movement.description} saque`,
    );
    return words.every((word) => text.includes(word));
  });
}

export interface ReportData {
  range: DateRange;
  expenses: Expense[];
  withdrawals: Withdrawal[];
  totalCents: number;
  withdrawalsCents: number;
  byCategory: Breakdown[];
  byPayment: Breakdown[];
}

/** Fonte única da prévia e do PDF, para os dois nunca divergirem. */
export function buildReport(
  movements: Movement[],
  categories: Category[],
  range: DateRange,
): ReportData {
  const selected = filterByRange(movements, range);
  const expenses = sortRecent(selected.filter(isExpense));
  const withdrawals = sortRecent(selected.filter(isWithdrawal));
  return {
    range,
    expenses,
    withdrawals,
    totalCents: totalExpenses(expenses),
    withdrawalsCents: totalWithdrawals(withdrawals),
    byCategory: totalsByCategory(expenses, categories),
    byPayment: totalsByPayment(expenses),
  };
}

export const countLabel = (count: number, one: string, many: string): string =>
  count === 1 ? `1 ${one}` : `${count} ${many}`;
