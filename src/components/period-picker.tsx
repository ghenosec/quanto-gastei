"use client";

import { PERIOD_LABELS, type PeriodId } from "@/domain/dates";
import type { PeriodState } from "@/hooks/use-period";
import { Field, FieldError, inputStyles, selectStyles } from "./ui/field";

/** Lista nativa do celular: letra grande, conhecida e com todas as opções à vista. */
export function PeriodPicker({ options, state, today }: { options: PeriodId[]; state: PeriodState; today: string }) {
  const { period, range, problem, setPeriod, setRange } = state;
  return (
    <div className="space-y-4">
      <Field id="periodo" label="Período">
        <select
          id="periodo"
          value={period}
          onChange={(event) => {
            const next = options.find((option) => option === event.target.value);
            if (next) setPeriod(next);
          }}
          className={`${selectStyles} font-semibold`}
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {PERIOD_LABELS[option]}
            </option>
          ))}
        </select>
      </Field>
      {period === "custom" && (
        <div className="grid gap-4 min-[400px]:grid-cols-2">
          <Field id="data-inicial" label="Do dia">
            <input id="data-inicial" type="date" max={today} value={range.start} onChange={(e) => setRange({ start: e.target.value })} className={inputStyles} />
          </Field>
          <Field id="data-final" label="Até o dia">
            <input id="data-final" type="date" max={today} value={range.end} onChange={(e) => setRange({ end: e.target.value })} className={inputStyles} />
          </Field>
          <div className="min-[400px]:col-span-2">
            <FieldError id="periodo-erro">
              {problem === "missing" && "Escolha a data inicial e a data final."}
              {problem === "inverted" && "A data inicial precisa ser antes da data final."}
            </FieldError>
          </div>
        </div>
      )}
    </div>
  );
}
