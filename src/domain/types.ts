import { z } from "zod";

/** Data local no formato AAAA-MM-DD, sem fuso: o dia em que a pessoa gastou. */
export const localDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  }, "Data inexistente");

export const MAX_AMOUNT_CENTS = 999_999_999;
export const MAX_DESCRIPTION = 80;
export const MAX_NOTES = 300;
export const MAX_CATEGORY_NAME = 24;

const amountSchema = z.number().int().positive().max(MAX_AMOUNT_CENTS);
const timestampSchema = z.iso.datetime({ offset: true });

export const PAYMENT_METHODS = ["cash", "debit", "credit", "pix", "other"] as const;
export const paymentMethodSchema = z.enum(PAYMENT_METHODS);

const movementBase = {
  id: z.string().min(1).max(64),
  amountCents: amountSchema,
  description: z.string().trim().min(1).max(MAX_DESCRIPTION),
  date: localDateSchema,
  notes: z.string().max(MAX_NOTES).optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
};

export const expenseSchema = z.object({
  ...movementBase,
  type: z.literal("expense"),
  categoryId: z.string().min(1),
  paymentMethod: paymentMethodSchema,
});

export const withdrawalSchema = z.object({
  ...movementBase,
  type: z.literal("withdrawal"),
});

export const movementSchema = z.discriminatedUnion("type", [expenseSchema, withdrawalSchema]);

export const categorySchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(MAX_CATEGORY_NAME),
  icon: z.string().optional(),
  color: z.string().optional(),
  createdAt: timestampSchema,
});

export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type Expense = z.infer<typeof expenseSchema>;
export type Withdrawal = z.infer<typeof withdrawalSchema>;
export type Movement = z.infer<typeof movementSchema>;
export type Category = z.infer<typeof categorySchema>;

/** O que a interface informa ao salvar; id e horários são da persistência. */
export type ExpenseInput = Omit<Expense, "id" | "createdAt" | "updatedAt">;
export type WithdrawalInput = Omit<Withdrawal, "id" | "createdAt" | "updatedAt">;
export type MovementInput = ExpenseInput | WithdrawalInput;

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Dinheiro",
  debit: "Cartão de débito",
  credit: "Cartão de crédito",
  pix: "PIX",
  other: "Outros",
};

export const isExpense = (movement: Movement): movement is Expense => movement.type === "expense";
export const isWithdrawal = (movement: Movement): movement is Withdrawal =>
  movement.type === "withdrawal";
