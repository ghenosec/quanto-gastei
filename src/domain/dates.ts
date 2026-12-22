import { addDays, endOfMonth, format, parse, startOfMonth, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";

const ISO = "yyyy-MM-dd";

/** Dia local (nunca UTC), no formato AAAA-MM-DD. */
export const toLocalDate = (date: Date): string => format(date, ISO);
export const fromLocalDate = (value: string): Date => parse(value, ISO, new Date(2000, 0, 1));
export const shiftDays = (value: string, days: number): string =>
  toLocalDate(addDays(fromLocalDate(value), days));

export type PeriodId =
  | "today"
  | "yesterday"
  | "last7"
  | "last15"
  | "last30"
  | "thisMonth"
  | "lastMonth"
  | "last3Months"
  | "custom";

export interface DateRange {
  /** Primeiro dia, incluído. */
  start: string;
  /** Último dia, incluído. */
  end: string;
}

export const PERIOD_LABELS: Record<PeriodId, string> = {
  today: "Hoje",
  yesterday: "Ontem",
  last7: "Últimos 7 dias",
  last15: "Últimos 15 dias",
  last30: "Últimos 30 dias",
  thisMonth: "Este mês",
  lastMonth: "Mês anterior",
  last3Months: "Últimos 3 meses",
  custom: "Escolher as datas",
};

export const HISTORY_PERIODS: PeriodId[] = [
  "today",
  "yesterday",
  "last7",
  "last15",
  "last30",
  "thisMonth",
  "lastMonth",
  "last3Months",
  "custom",
];

export const REPORT_PERIODS: PeriodId[] = HISTORY_PERIODS.filter((id) => id !== "yesterday");

/** "Últimos N dias" inclui o dia de hoje. */
export function periodRange(id: Exclude<PeriodId, "custom">, today: string): DateRange {
  const base = fromLocalDate(today);
  switch (id) {
    case "today":
      return { start: today, end: today };
    case "yesterday": {
      const day = shiftDays(today, -1);
      return { start: day, end: day };
    }
    case "last7":
      return { start: shiftDays(today, -6), end: today };
    case "last15":
      return { start: shiftDays(today, -14), end: today };
    case "last30":
      return { start: shiftDays(today, -29), end: today };
    case "thisMonth":
      return { start: toLocalDate(startOfMonth(base)), end: toLocalDate(endOfMonth(base)) };
    case "lastMonth": {
      const previous = subMonths(base, 1);
      return { start: toLocalDate(startOfMonth(previous)), end: toLocalDate(endOfMonth(previous)) };
    }
    case "last3Months":
      return { start: toLocalDate(addDays(subMonths(base, 3), 1)), end: today };
  }
}

export type RangeProblem = "missing" | "inverted";

export function checkRange(range: DateRange): RangeProblem | null {
  if (!range.start || !range.end) return "missing";
  return range.start > range.end ? "inverted" : null;
}

/** Datas AAAA-MM-DD ordenam como texto, então a comparação é exata e sem fuso. */
export const inRange = (date: string, range: DateRange): boolean =>
  date >= range.start && date <= range.end;

/** 22/12/2026 */
export const formatDate = (value: string): string => format(fromLocalDate(value), "dd/MM/yyyy");

/** "Hoje", "Ontem" ou "22/12/2026" */
export function formatDateShort(value: string, today: string): string {
  if (value === today) return "Hoje";
  if (value === shiftDays(today, -1)) return "Ontem";
  return formatDate(value);
}

/** "Hoje, 22 de dezembro", "Sexta-feira, 18 de dezembro" */
export function formatDayHeading(value: string, today: string): string {
  const date = fromLocalDate(value);
  const sameYear = value.slice(0, 4) === today.slice(0, 4);
  const rest = format(date, sameYear ? "d 'de' MMMM" : "d 'de' MMMM 'de' yyyy", { locale: ptBR });
  let prefix = format(date, "EEEE", { locale: ptBR });
  if (value === today) prefix = "Hoje";
  else if (value === shiftDays(today, -1)) prefix = "Ontem";
  return `${prefix.charAt(0).toUpperCase()}${prefix.slice(1)}, ${rest}`;
}

export const monthName = (value: string): string =>
  format(fromLocalDate(value), "MMMM", { locale: ptBR });

/** "de 1 a 31 de dezembro", "em 22 de dezembro", "de 23 de setembro a 22 de dezembro" */
export function describeRange(range: DateRange, today: string): string {
  const start = fromLocalDate(range.start);
  const end = fromLocalDate(range.end);
  const yearOf = (value: string) => value.slice(0, 4);
  const crossesYear = yearOf(range.start) !== yearOf(range.end);
  const withYear = crossesYear || yearOf(range.end) !== yearOf(today);
  const full = (date: Date, year: boolean) =>
    format(date, year ? "d 'de' MMMM 'de' yyyy" : "d 'de' MMMM", { locale: ptBR });

  if (range.start === range.end) return `em ${full(end, withYear)}`;
  if (range.start.slice(0, 7) === range.end.slice(0, 7)) {
    return `de ${format(start, "d")} a ${full(end, withYear)}`;
  }
  return `de ${full(start, crossesYear)} a ${full(end, withYear)}`;
}
