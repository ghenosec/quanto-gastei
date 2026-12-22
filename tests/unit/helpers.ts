import type { ExpenseInput, WithdrawalInput, Expense, Withdrawal } from "@/domain/types";

let counter = 0;
const stamp = () => new Date(Date.UTC(2026, 0, 1, 0, 0, counter)).toISOString();

export const expenseInput = (over: Partial<ExpenseInput> = {}): ExpenseInput => ({
  type: "expense", amountCents: 4000, description: "Mercado", categoryId: "mercado", paymentMethod: "cash", date: "2026-12-22", ...over,
});
export const withdrawalInput = (over: Partial<WithdrawalInput> = {}): WithdrawalInput => ({
  type: "withdrawal", amountCents: 20000, description: "Saque do banco", date: "2026-12-22", ...over,
});
export const expense = (over: Partial<Expense> = {}): Expense => {
  counter += 1;
  return { ...expenseInput(), id: `e${counter}`, createdAt: stamp(), updatedAt: stamp(), ...over };
};
export const withdrawal = (over: Partial<Withdrawal> = {}): Withdrawal => {
  counter += 1;
  return { ...withdrawalInput(), id: `s${counter}`, createdAt: stamp(), updatedAt: stamp(), ...over };
};
