"use client";

import { useSearchParams } from "next/navigation";
import { checkRange, PERIOD_LABELS, periodRange, type DateRange, type PeriodId, type RangeProblem } from "@/domain/dates";
import { localDateSchema } from "@/domain/types";

const isPeriod = (value: string | null): value is PeriodId => value !== null && Object.hasOwn(PERIOD_LABELS, value);
const validDate = (value: string | null): string => (localDateSchema.safeParse(value).success ? (value ?? "") : "");

/** Período guardado no endereço: ao voltar de um detalhe, a escolha continua lá. */
export function useParams() {
  const params = useSearchParams();
  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };
  return { params, set };
}

export interface PeriodState {
  period: PeriodId;
  range: DateRange;
  problem: RangeProblem | null;
  setPeriod: (period: PeriodId) => void;
  setRange: (range: Partial<DateRange>) => void;
}

export function usePeriod(today: string): PeriodState {
  const { params, set } = useParams();
  const raw = params.get("periodo");
  const period = isPeriod(raw) ? raw : "thisMonth";
  const range =
    period === "custom"
      ? { start: validDate(params.get("de")), end: validDate(params.get("ate")) }
      : periodRange(period, today);

  return {
    period,
    range,
    problem: checkRange(range),
    setPeriod: (next) =>
      // Ao escolher datas, começa do período que já estava na tela.
      set(next === "custom" ? { periodo: next, de: range.start, ate: range.end > today ? today : range.end } : { periodo: next, de: "", ate: "" }),
    setRange: (change) =>
      set({
        ...(change.start === undefined ? {} : { de: change.start }),
        ...(change.end === undefined ? {} : { ate: change.end }),
      }),
  };
}
