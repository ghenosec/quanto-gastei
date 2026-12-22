import { MAX_AMOUNT_CENTS } from "./types";

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const plain = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 43000 -> "R$ 430,00" (com espaço comum, para PDF, busca e testes). */
export function formatMoney(cents: number): string {
  return currency.format(cents / 100).replace(/\u00a0/g, " ");
}

/** 43000 -> "430,00", para preencher o campo de valor. */
export function formatAmountInput(cents: number): string {
  return plain.format(cents / 100);
}

/**
 * Lê o que a pessoa digitou. "430" é R$ 430,00 (e não R$ 4,30).
 * Aceita "430", "430,5", "430,50", "1.200", "1.200,50", "12.50" e "R$ 430".
 * Devolve null quando não há um valor válido e positivo.
 */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/r\$/i, "").replace(/\s/g, "");
  if (!clean || !/^[\d.,]+$/.test(clean)) return null;

  let integer = clean;
  let fraction = "";
  const comma = clean.lastIndexOf(",");
  if (comma >= 0) {
    integer = clean.slice(0, comma);
    fraction = clean.slice(comma + 1);
    if (integer.includes(",")) return null;
  } else {
    // Sem vírgula, um ponto seguido de 1 ou 2 dígitos no fim é separador de centavos.
    const dot = /^(\d+)\.(\d{1,2})$/.exec(clean);
    if (dot) [, integer, fraction] = dot;
  }

  if (!/^\d*$/.test(fraction) || fraction.length > 2) return null;
  if (integer.includes(".") && !/^\d{1,3}(\.\d{3})+$/.test(integer)) return null;
  integer = integer.replace(/\./g, "");
  if (!integer && !fraction) return null;

  const cents = Number(integer || "0") * 100 + Number(fraction.padEnd(2, "0") || "0");
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_AMOUNT_CENTS) return null;
  return cents;
}
