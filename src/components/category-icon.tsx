import {
  Banknote, Bus, CircleEllipsis, CookingPot, Fuel, HeartPulse, House, Pill, ReceiptText, ShoppingCart, Tag, Tractor, Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Category } from "@/domain/types";
import { cn } from "@/lib/cn";

const ICONS: Record<string, LucideIcon> = {
  cart: ShoppingCart,
  food: CookingPot,
  tractor: Tractor,
  fuel: Fuel,
  health: HeartPulse,
  pill: Pill,
  home: House,
  bill: ReceiptText,
  bus: Bus,
  wrench: Wrench,
  other: CircleEllipsis,
  tag: Tag,
};

export function CategoryIcon({ category }: { category?: Category }) {
  const Icon = ICONS[category?.icon ?? "other"] ?? Tag;
  return (
    <span aria-hidden data-color={category?.color ?? "gray"} className="category-chip grid size-12 shrink-0 place-items-center rounded-control">
      <Icon className="size-6" />
    </span>
  );
}

/** Saque: contorno tracejado, para se diferenciar também sem cor. */
export function WithdrawalIcon({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-control border-2 border-dashed border-line-strong text-ink-soft", className)}>
      <Banknote className="size-6" />
    </span>
  );
}
