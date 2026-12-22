import { formatMoney } from "@/domain/money";
import type { Movement, MovementInput } from "@/domain/types";
import { getRepository } from "@/storage/repository";

/** Grava e pede ao navegador para não apagar os dados quando faltar espaço. */
export async function saveNew(input: MovementInput): Promise<Movement> {
  const movement = await getRepository().add(input);
  void navigator.storage?.persist?.().catch(() => false);
  return movement;
}

export const savedMessage = (movement: Movement): string =>
  `${movement.type === "expense" ? "Despesa salva" : "Saque salvo"}: ${formatMoney(movement.amountCents)}`;
