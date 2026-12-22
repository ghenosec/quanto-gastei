import type { Token } from "./tokens";

const UNITS: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
};
const TEENS: Record<string, number> = {
  dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15,
  dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
};
const TENS: Record<string, number> = {
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
};
const HUNDREDS: Record<string, number> = {
  cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300,
  quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600,
  seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800,
  novecentos: 900, novecentas: 900,
};
const CURRENCY = new Set(["reais", "real", "conto", "contos", "pila", "pilas", "mangos", "paus", "r$"]);

/** O que pode vir depois de "cinco reais e cinquenta" sem virar outra coisa ("e dois pneus"). */
const AFTER_AMOUNT = new Set([
  "no", "na", "nos", "nas", "de", "do", "da", "em", "com", "num", "numa", "por", "pra", "pro",
  "para", "pelo", "pela", "via", "pix", "debito", "credito", "dinheiro", "cartao", "hoje", "ontem",
  "anteontem", ",",
]);

const has = (table: Record<string, number>, key: string) => Object.hasOwn(table, key);

interface Cardinal {
  value: number;
  /** Centavos escritos no próprio número, como em "30,50". */
  cents: number | null;
  end: number;
  digits: boolean;
  /** Veio como "8:50", formato de hora que o reconhecedor às vezes usa para preços. */
  clock: boolean;
}

export interface Amount {
  cents: number;
  start: number;
  end: number;
  /** Tem "reais", "R$" ou "centavos" junto. */
  marked: boolean;
  /** Leitura provável, mas que a pessoa precisa conferir ("trinta e cinquenta"). */
  uncertain: boolean;
}

function readDigits(token: Token): Omit<Cardinal, "end"> | null {
  const text = token.norm;
  const clock = /^(\d{1,4}):(\d{2})$/.exec(text);
  if (clock) return { value: Number(clock[1]), cents: Number(clock[2]), digits: true, clock: true };
  const grouped = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(text);
  const simple = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text);
  const match = grouped ?? simple;
  if (!match) return null;
  return {
    value: Number(match[1].replace(/\./g, "")),
    cents: match[2] === undefined ? null : Number(match[2].padEnd(2, "0")),
    digits: true,
    clock: false,
  };
}

/** Lê um número inteiro por extenso ou em algarismos a partir de `start`. */
export function readCardinal(tokens: Token[], start: number): Cardinal | null {
  let position = start;
  let total = 0;
  let group = 0;
  // Ordem da última palavra lida: o português só permite descer (cem > vinte > cinco).
  let limit = 1000;
  let usedThousand = false;
  let read = false;
  let digits = false;

  while (position < tokens.length) {
    let next = position;
    if (read) {
      if (tokens[next].norm === "e") next += 1;
      if (next >= tokens.length) break;
    }
    const word = tokens[next].norm;

    if (word === "mil" && !usedThousand && (!read || next === position)) {
      total = (read ? group : 1) * 1000;
      group = 0;
      usedThousand = true;
      limit = 1000;
    } else if (has(HUNDREDS, word) && limit >= 1000) {
      group += HUNDREDS[word];
      limit = 100;
    } else if (has(TENS, word) && limit >= 100) {
      group += TENS[word];
      limit = 10;
    } else if (has(TEENS, word) && limit >= 100) {
      group += TEENS[word];
      limit = 1;
    } else if (has(UNITS, word) && limit >= 10) {
      group += UNITS[word];
      limit = 1;
    } else if (/^\d/.test(word)) {
      const literal = readDigits(tokens[next]);
      if (!literal) break;
      if (!read) {
        digits = true;
        if (tokens[next + 1]?.norm === "mil" && !literal.clock) {
          // "2 mil", "2,5 mil"
          total = literal.value * 1000 + (literal.cents ?? 0) * 10;
          usedThousand = true;
          limit = 1000;
          read = true;
          position = next + 2;
          continue;
        }
        if (literal.cents !== null || literal.value >= 1000) return { ...literal, end: next + 1 };
        group = literal.value;
        limit = 1;
      } else if (usedThousand && limit === 1000 && literal.cents === null && literal.value < 1000) {
        group = literal.value; // "2 mil e 500"
        limit = 1;
      } else break;
    } else break;

    read = true;
    position = next + 1;
  }

  return read ? { value: total + group, cents: null, end: position, digits, clock: false } : null;
}

/** Tenta ler um valor em dinheiro a partir de `start`. */
export function readAmount(tokens: Token[], start: number): Amount | null {
  let position = start;
  let marked = false;
  if (tokens[position]?.norm === "r$") {
    marked = true;
    position += 1;
  }
  const first = readCardinal(tokens, position);
  if (!first) return null;

  let { end } = first;
  const norm = (index: number) => tokens[index]?.norm;

  if (norm(end) === "centavos" || norm(end) === "centavo") {
    if (first.cents !== null || first.value > 99) return null;
    return { cents: first.value, start, end: end + 1, marked: true, uncertain: false };
  }

  let cents = first.cents;
  let uncertain = first.clock;

  // "trinta e cinquenta" [reais]: preço falado, 30,50.
  const readSplit = (from: number) => {
    if (norm(from) !== "e") return null;
    const second = readCardinal(tokens, from + 1);
    return second && second.cents === null && second.value < 100 ? second : null;
  };

  if (cents === null) {
    const split = readSplit(end);
    const after = split ? norm(split.end) : undefined;
    if (split && (after === "centavos" || after === "centavo")) {
      cents = split.value;
      end = split.end + 1;
      marked = true;
    } else if (
      split &&
      split.value >= 10 &&
      (after === undefined || AFTER_AMOUNT.has(after) || CURRENCY.has(after))
    ) {
      cents = split.value;
      end = split.end;
      uncertain = true;
    }
  }

  if (CURRENCY.has(norm(end) ?? "")) {
    marked = true;
    end += 1;
    if (cents === null) {
      const split = readSplit(end);
      const after = split ? norm(split.end) : undefined;
      if (norm(end) === "e" && (norm(end + 1) === "meio" || norm(end + 1) === "meia")) {
        cents = 50;
        end += 2;
      } else if (split && (after === "centavos" || after === "centavo")) {
        cents = split.value;
        end = split.end + 1;
      } else if (split && split.value >= 10 && (after === undefined || AFTER_AMOUNT.has(after))) {
        cents = split.value;
        end = split.end;
      }
    }
  }

  // "um" e "uma" sozinhos são artigos, não valores.
  if (!marked && cents === null && first.value === 1 && !first.digits) return null;

  const total = first.value * 100 + (cents ?? 0);
  return total > 0 ? { cents: total, start, end, marked, uncertain } : null;
}
