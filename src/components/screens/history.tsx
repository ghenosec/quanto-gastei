"use client";

import { Search } from "lucide-react";
import { useId } from "react";
import { describeRange, formatDayHeading, HISTORY_PERIODS } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import { countLabel, filterByRange, groupByDay, searchMovements, totalExpenses, totalWithdrawals } from "@/domain/summary";
import { isExpense } from "@/domain/types";
import { useAppData } from "@/hooks/use-app-data";
import { useToday } from "@/hooks/use-browser";
import { useParams, usePeriod } from "@/hooks/use-period";
import { MovementList, MovementRow } from "../movement-row";
import { DataErrorNotice, LoadingNotice, Page } from "../page";
import { PeriodPicker } from "../period-picker";
import { inputStyles } from "../ui/field";

export function HistoryScreen() {
  const today = useToday();
  return today ? <History today={today} /> : <LoadingNotice />;
}

function History({ today }: { today: string }) {
  const data = useAppData();
  const period = usePeriod(today);
  const { params, set } = useParams();
  const searchId = useId();
  const query = params.get("busca") ?? "";

  if (data.status === "loading") return <LoadingNotice />;
  if (data.status === "error") return <DataErrorNotice />;

  const inPeriod = period.problem ? [] : filterByRange(data.movements, period.range);
  const found = searchMovements(inPeriod, query, data.categories);
  const withdrawals = totalWithdrawals(found);

  return (
    <Page title="Histórico">
      <PeriodPicker options={HISTORY_PERIODS} state={period} today={today} />
      <div className="space-y-2">
        <label htmlFor={searchId} className="block text-lead font-bold">
          Procurar
        </label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute inset-y-0 left-4 my-auto size-6 text-ink-soft" />
          <input
            id={searchId}
            type="search"
            defaultValue={query}
            onChange={(event) => set({ busca: event.target.value })}
            placeholder="Mercado, PIX, saque"
            autoComplete="off"
            enterKeyHint="search"
            className={`${inputStyles} pl-13`}
          />
        </div>
      </div>

      {!period.problem && (
        <>
          <section aria-live="polite" className="rounded-panel border border-line bg-surface p-5">
            <h2 className="font-medium text-ink-soft">
              Quanto gastei {describeRange(period.range, today)}
              {query.trim() && `, procurando “${query.trim()}”`}
            </h2>
            <p className="money mt-1 text-amount" data-testid="total-periodo">
              {formatMoney(totalExpenses(found))}
            </p>
            <p className="mt-1 text-ink-soft">{countLabel(found.filter(isExpense).length, "despesa", "despesas")}</p>
            {withdrawals > 0 && (
              <p className="mt-3 border-t border-line pt-3 text-small text-ink-soft">
                Saques, fora da conta: <span className="money">{formatMoney(withdrawals)}</span>
              </p>
            )}
          </section>

          {found.length === 0 && (
            <p className="py-4 text-center">
              {query.trim() ? "Não achei nada com essa palavra neste período." : "Nada anotado neste período. Escolha outro período acima."}
            </p>
          )}
          {groupByDay(found).map((day) => (
            <section key={day.date} className="space-y-2 [contain-intrinsic-size:auto_12rem] [content-visibility:auto]">
              <h2 className="flex flex-wrap items-baseline justify-between gap-x-4 px-1 text-body">
                {formatDayHeading(day.date, today)}
                {day.expensesCents > 0 && <span className="money ml-auto text-ink-soft">{formatMoney(day.expensesCents)}</span>}
              </h2>
              <MovementList>
                {day.movements.map((movement) => (
                  <MovementRow key={movement.id} movement={movement} categories={data.categories} />
                ))}
              </MovementList>
            </section>
          ))}
        </>
      )}
    </Page>
  );
}
