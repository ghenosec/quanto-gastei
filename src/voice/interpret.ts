import { suggestCategory } from "@/domain/categories";
import { fromLocalDate, shiftDays, toLocalDate } from "@/domain/dates";
import { capitalize } from "@/domain/text";
import { MAX_AMOUNT_CENTS, MAX_DESCRIPTION, type Category, type Movement, type PaymentMethod } from "@/domain/types";
import { readAmount, readCardinal, type Amount } from "./numbers";
import { tokenize, type Token } from "./tokens";

export type VoiceIssue =
  /** Nenhum valor foi entendido. */
  | "amount-missing"
  /** Há mais de um valor possível; ver `amountOptions`. */
  | "amount-ambiguous"
  /** Um valor provável, que a pessoa deve conferir. */
  | "amount-check"
  | "description-missing"
  | "payment-missing"
  /** Disse só "cartão", sem crédito ou débito. */
  | "payment-card"
  /** Falou de dinheiro recebido, que o aplicativo não registra. */
  | "income";

export interface Interpretation {
  transcript: string;
  type: "expense" | "withdrawal";
  amountCents: number | null;
  amountOptions: number[];
  description: string | null;
  categoryId: string | null;
  paymentMethod: PaymentMethod | null;
  date: string;
  issues: VoiceIssue[];
}

export interface InterpretContext {
  today: string;
  categories: Category[];
  history?: Movement[];
}

const set = (words: string) => new Set(words.split(" "));

const SPEND_VERBS = set(
  "gastei gastamos paguei pagamos comprei compramos deixei custou deu foi coloquei botei gasto gastar pagar comprar compra pago almocei jantei lanchei abasteci",
);
/** Um número logo depois destes verbos é dinheiro, mesmo sem "reais". */
const MONEY_VERBS = set("gastei gastamos paguei pagamos custou deu foi deixei saquei");
const WITHDRAW_VERBS = set("saquei sacamos sacar saque");
const TAKE_VERBS = set("tirei retirei peguei retirada tiramos");
const BANK_WORDS = set("banco caixa lotérica loterica agencia eletronico");
const INCOME_VERBS = set("recebi ganhei vendi recebemos vendemos salario depositaram");

const CONNECTORS = set(
  "de do da dos das no na nos nas em num numa com por pelo pela pra pro para a o as os um uma uns umas e que ao via foi , lá la",
);
/** Conectivos que continuam uma descrição: "ração para o gado", "peça de trator". */
const LINKING = set("de do da dos das no na nos nas pra pro para com pelo pela num numa");
const FILLERS = set(
  "eu ai entao hum ah ne tipo assim hoje agora so mais valor total registra registrar registre anota anotar anote adiciona adicionar lanca lancar despesa gastando reais real centavos",
);
const UNIT_NOUNS = set("litro litros quilo quilos kg saco sacos caixa caixas metro metros pacote pacotes unidade unidades duzia hora horas dia dias mes meses");
const WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const MONTHS = "janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro".split(" ");

/** Frases em que o verbo já diz o que foi comprado. */
const VERB_DESCRIPTIONS: Record<string, string> = {
  abasteci: "Combustível",
  almocei: "Almoço",
  jantei: "Jantar",
  lanchei: "Lanche",
};
const VEHICLES = set("carro moto trator caminhao caminhonete camionete");

class Sentence {
  readonly used: boolean[];
  constructor(readonly tokens: Token[]) {
    this.used = tokens.map(() => false);
  }
  norm(index: number): string {
    return this.used[index] ? "" : (this.tokens[index]?.norm ?? "");
  }
  take(start: number, end: number) {
    for (let i = start; i < end; i += 1) this.used[i] = true;
  }
  find(words: Set<string>): number {
    return this.tokens.findIndex((token, i) => !this.used[i] && words.has(token.norm));
  }
}

/** Tira a data da frase antes de procurar valores, para "dia 15" não virar R$ 15. */
function takeDate(sentence: Sentence, today: string): string {
  const { tokens } = sentence;
  for (let i = 0; i < tokens.length; i += 1) {
    const word = sentence.norm(i);
    if (word === "hoje") {
      sentence.take(i, i + 1);
      return today;
    }
    if (word === "ontem") {
      const before = sentence.norm(i - 1) === "de" && sentence.norm(i - 2) === "antes";
      sentence.take(before ? i - 2 : i, i + 1);
      return shiftDays(today, before ? -2 : -1);
    }
    if (word === "anteontem") {
      sentence.take(i, i + 1);
      return shiftDays(today, -2);
    }

    const weekday = WEEKDAYS.indexOf(word.replace(/-feira$/, ""));
    const isWeekday =
      weekday >= 0 &&
      (word.endsWith("-feira") ||
        sentence.norm(i + 1) === "feira" ||
        ["domingo", "sabado"].includes(word) ||
        ["na", "nessa", "nesta", "passada"].includes(sentence.norm(i - 1)) ||
        sentence.norm(i + 1) === "passada");
    if (isWeekday) {
      const back = (fromLocalDate(today).getDay() - weekday + 7) % 7 || 7;
      let end = i + 1;
      while (["feira", "passada", "passado"].includes(sentence.norm(end))) end += 1;
      const start = ["no", "na", "nessa", "nesta", "nesse", "neste"].includes(sentence.norm(i - 1)) ? i - 1 : i;
      sentence.take(start, end);
      return shiftDays(today, -back);
    }

    if (word === "dia") {
      const day = readCardinal(tokens, i + 1);
      if (!day || day.value < 1 || day.value > 31 || day.cents !== null) continue;
      let end = day.end;
      const month = sentence.norm(end) === "de" ? MONTHS.indexOf(sentence.norm(end + 1)) : -1;
      if (month >= 0) end += 2;
      const date = lastDateMatching(day.value, month, today);
      if (!date) continue;
      const start = ["no", "do", "em"].includes(sentence.norm(i - 1)) ? i - 1 : i;
      sentence.take(start, end);
      return date;
    }
  }
  return today;
}

/** O dia citado mais recente que não esteja no futuro. */
function lastDateMatching(day: number, month: number, today: string): string | null {
  const base = fromLocalDate(today);
  for (let back = 0; back < 13; back += 1) {
    const first = new Date(base.getFullYear(), base.getMonth() - back, 1);
    if (month >= 0 && first.getMonth() !== month) continue;
    const date = new Date(first.getFullYear(), first.getMonth(), day);
    if (date.getDate() !== day) continue;
    const local = toLocalDate(date);
    if (local <= today) return local;
  }
  return null;
}

interface PaymentReading {
  method: PaymentMethod | null;
  card: boolean;
}

function takePayment(sentence: Sentence): PaymentReading {
  const found = new Set<PaymentMethod>();
  let card = false;
  const { tokens } = sentence;

  for (let i = 0; i < tokens.length; i += 1) {
    const word = sentence.norm(i);
    let method: PaymentMethod | null = null;
    let end = i + 1;
    let isCard = false;

    if (["pix", "pics", "picks", "piques"].includes(word)) method = "pix";
    else if (word === "dinheiro") {
      method = "cash";
      if (sentence.norm(end) === "vivo") end += 1;
    } else if (word === "especie" && sentence.norm(i - 1) === "em") method = "cash";
    else if (word === "debito" && sentence.norm(end) !== "automatico") method = "debit";
    else if (word === "credito") {
      // "crédito no celular" é uma recarga, não uma forma de pagamento.
      const recharge =
        ["no", "do", "pro", "para", "pra", "de"].includes(sentence.norm(end)) &&
        ["celular", "telefone", "o"].includes(sentence.norm(end + 1));
      if (!recharge) method = "credit";
    } else if (["boleto", "cheque", "transferencia"].includes(word) && ["no", "com", "em", "por", "via"].includes(sentence.norm(i - 1))) {
      method = "other";
    } else if (word === "cartao" || word === "cartoes") {
      isCard = true;
      const next = sentence.norm(end) === "de" ? end + 1 : end;
      if (["credito", "debito"].includes(sentence.norm(next))) {
        method = sentence.norm(next) === "credito" ? "credit" : "debit";
        end = next + 1;
      }
    }

    if (!method && !isCard) continue;
    if (method) found.add(method);
    else card = true;

    let start = i;
    while (start > 0 && ["no", "na", "o", "com", "em", "de", "pelo", "por", "via", "meu", "a", "paguei", "e", "ou", ","].includes(sentence.norm(start - 1))) {
      start -= 1;
      if (sentence.norm(start) === "paguei") break;
    }
    // "paguei" no começo da frase faz falta para reconhecer o valor.
    if (start === 0 && SPEND_VERBS.has(sentence.norm(0))) start = 1;
    sentence.take(Math.min(start, i), end);
  }

  // Duas formas citadas: melhor perguntar do que escolher por conta própria.
  if (found.size !== 1) return { method: null, card: card && found.size === 0 };
  return { method: [...found][0], card: false };
}

interface AmountReading {
  cents: number | null;
  options: number[];
  check: boolean;
}

function takeAmount(sentence: Sentence): AmountReading {
  const { tokens } = sentence;
  const candidates: (Amount & { quantity: boolean; afterVerb: boolean })[] = [];
  let installments = 0;
  let installmentsEnd = -1;

  for (let i = 0; i < tokens.length; i += 1) {
    if (sentence.used[i]) continue;
    // Não deixa a leitura atravessar um trecho já reconhecido (data, pagamento).
    const stop = sentence.used.indexOf(true, i);
    const visible = stop < 0 ? tokens : tokens.slice(0, stop);

    const count = readCardinal(visible, i);
    if (count && ["vezes", "x", "parcelas", "prestacoes"].includes(sentence.norm(count.end))) {
      installments = count.value;
      let start = i;
      while (["em", "de", "dividido", "parcelado", "parcelei"].includes(sentence.norm(start - 1))) start -= 1;
      let end = count.end + 1;
      if (sentence.norm(end) === "sem" && sentence.norm(end + 1) === "juros") end += 2;
      sentence.take(start, end);
      installmentsEnd = end;
      i = end - 1;
      continue;
    }
    // "às 10 horas"
    if (count && ["as", "a"].includes(sentence.norm(i - 1)) && ["horas", "hora"].includes(sentence.norm(count.end))) {
      sentence.take(i - 1, count.end + 1);
      i = count.end;
      continue;
    }

    const amount = readAmount(visible, i);
    if (!amount) continue;
    const next = sentence.norm(amount.end);
    const quantity = !amount.marked && next !== "" && !CONNECTORS.has(next) && !WITHDRAW_VERBS.has(next);
    const afterVerb = MONEY_VERBS.has(sentence.norm(i - 1)) && !UNIT_NOUNS.has(next);
    candidates.push({ ...amount, quantity, afterVerb });
    i = amount.end - 1;
  }

  const marked = candidates.filter((c) => c.marked);
  const bare = candidates.filter((c) => !c.marked && !c.quantity);
  const doubtful = candidates.filter((c) => c.quantity && c.afterVerb);
  let chosen = marked;
  if (chosen.length === 0) chosen = bare;
  const guess = chosen.length === 0;
  if (guess) chosen = doubtful;

  for (const amount of chosen) sentence.take(amount.start, amount.end);
  const valid = chosen.filter((c) => c.cents <= MAX_AMOUNT_CENTS);
  const values = [...new Set(valid.map((c) => c.cents))];

  if (values.length === 0) return { cents: null, options: [], check: false };
  if (values.length > 1) return { cents: null, options: values.slice(0, 4), check: false };

  const [cents] = values;
  // "3 vezes de 100 reais": o gasto pode ser 300 ou 100. Só a pessoa sabe.
  const perInstallment = installments > 1 && sentence.norm(installmentsEnd) === "de" && valid[0].start === installmentsEnd + 1;
  if (perInstallment && cents * installments <= MAX_AMOUNT_CENTS) {
    return { cents: null, options: [cents * installments, cents], check: false };
  }
  return { cents, options: [], check: guess || valid[0].uncertain };
}

/** O que sobra da frase, sem verbos e palavras de apoio. */
function takeDescription(sentence: Sentence): string | null {
  const { tokens } = sentence;
  const segments: Token[][] = [[]];
  let verbDescription: string | null = null;

  tokens.forEach((token, i) => {
    const word = token.norm;
    verbDescription ??= VERB_DESCRIPTIONS[word] ?? null;
    const skip = sentence.used[i] || SPEND_VERBS.has(word) || FILLERS.has(word) || word === ",";
    if (!skip) segments[segments.length - 1].push(token);
    else if (segments[segments.length - 1].length > 0) segments.push([]);
  });

  const words: Token[] = [];
  for (const segment of segments) {
    let start = 0;
    let end = segment.length;
    while (end > 0 && CONNECTORS.has(segment[end - 1].norm)) end -= 1;
    const first = words.length === 0;
    while (start < end && CONNECTORS.has(segment[start].norm) && (first || !LINKING.has(segment[start].norm))) {
      start += 1;
    }
    words.push(...segment.slice(start, end));
  }

  const onlyVehicle = words.length > 0 && words.every((w) => VEHICLES.has(w.norm) || CONNECTORS.has(w.norm));
  if (verbDescription && (words.length === 0 || onlyVehicle)) return verbDescription;
  const text = words.map((w) => w.raw).join(" ").slice(0, MAX_DESCRIPTION).trim();
  return text ? capitalize(text) : null;
}

function detectType(sentence: Sentence): { type: Interpretation["type"]; income: boolean } {
  const spend = sentence.find(SPEND_VERBS);
  const withdraw = sentence.find(WITHDRAW_VERBS);
  const take = sentence.find(TAKE_VERBS);
  const bank = sentence.find(BANK_WORDS);
  const isWithdrawal =
    (withdraw >= 0 && (spend < 0 || withdraw < spend)) || (spend < 0 && take >= 0 && bank >= 0);
  if (isWithdrawal) return { type: "withdrawal", income: false };
  return { type: "expense", income: spend < 0 && sentence.find(INCOME_VERBS) >= 0 };
}

/**
 * Transforma uma frase falada em um rascunho. Nunca inventa: o que não foi dito
 * volta como null e com um aviso em `issues`, para a tela perguntar.
 */
export function interpret(transcript: string, context: InterpretContext): Interpretation {
  const sentence = new Sentence(tokenize(transcript));
  const { type, income } = detectType(sentence);
  const date = takeDate(sentence, context.today);
  const payment = takePayment(sentence);
  const amount = takeAmount(sentence);

  const issues: VoiceIssue[] = [];
  if (income) issues.push("income");
  if (amount.options.length > 0) issues.push("amount-ambiguous");
  else if (amount.cents === null) issues.push("amount-missing");
  else if (amount.check) issues.push("amount-check");

  const base = { transcript, amountCents: amount.cents, amountOptions: amount.options, date };
  if (type === "withdrawal") {
    return { ...base, type, description: "Saque do banco", categoryId: null, paymentMethod: null, issues };
  }

  const description = takeDescription(sentence);
  if (!description) issues.push("description-missing");
  if (!payment.method) issues.push(payment.card ? "payment-card" : "payment-missing");

  return {
    ...base,
    type,
    description,
    categoryId: description ? suggestCategory(description, context.categories, context.history) : null,
    paymentMethod: payment.method,
    issues,
  };
}

/** Entre as alternativas do reconhecedor, fica com a primeira que tenha um valor claro. */
export function interpretBest(transcripts: string[], context: InterpretContext): Interpretation {
  const readings = transcripts.map((transcript) => interpret(transcript, context));
  return readings.find((reading) => reading.amountCents !== null) ?? readings[0] ?? interpret("", context);
}
