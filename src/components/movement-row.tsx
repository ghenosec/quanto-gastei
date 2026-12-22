import Link from "next/link";
import { formatDateShort } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { categoryName } from "@/domain/summary";
import { PAYMENT_LABELS, type Category, type Movement } from "@/domain/types";
import { CategoryIcon, WithdrawalIcon } from "./category-icon";

/** Uma linha da lista. Com `today`, mostra a data (tela inicial); sem, mostra a categoria (histórico). */
export function MovementRow({ movement, categories, today }: { movement: Movement; categories: Category[]; today?: string }) {
  const isExpense = movement.type === "expense";
  const day = today && formatDateShort(movement.date, today);
  const details = isExpense
    ? `${day ?? categoryName(movement.categoryId, categories)}, ${PAYMENT_LABELS[movement.paymentMethod]}`
    : `${day ? `${day}. ` : ""}Saque, não conta como gasto`;

  return (
    <li className="border-b border-line last:border-b-0">
      <Link href={`/movimentacao/?id=${movement.id}`} className="flex items-center gap-3 px-4 py-4 hover:bg-surface-soft active:bg-surface-soft">
        {isExpense ? <CategoryIcon category={categories.find((c) => c.id === movement.categoryId)} /> : <WithdrawalIcon />}
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
          <span className="min-w-0 text-body font-bold">{movement.description}</span>
          <span className={isExpense ? "money text-lead" : "money text-lead text-ink-soft"}>{formatMoney(movement.amountCents)}</span>
          <span className="w-full text-small text-ink-soft">{details}</span>
        </span>
      </Link>
    </li>
  );
}

export const MovementList = ({ children }: { children: React.ReactNode }) => (
  <ul className="overflow-hidden rounded-panel border border-line bg-surface">{children}</ul>
);
