import { formatMoney } from "@/domain/money";
import type { Breakdown } from "@/domain/summary";

/** Resumo com barra de proporção. O valor e a porcentagem estão sempre escritos. */
export function BreakdownList({ title, rows }: { title: string; rows: Breakdown[] }) {
  return (
    <section className="space-y-4">
      <h2 className="text-lead">{title}</h2>
      <ul className="space-y-4">
        {rows.map((row) => (
          <li key={row.id} className="space-y-1.5">
            <p className="flex flex-wrap justify-between gap-x-4">
              <span className="font-semibold">{row.label}</span>
              <span>
                <span className="money">{formatMoney(row.cents)}</span>{" "}
                <span className="inline-block min-w-12 text-right text-small text-ink-soft">{Math.round(row.share * 100)}%</span>
              </span>
            </p>
            <div aria-hidden className="h-2.5 rounded-full bg-surface-soft">
              <div className="h-full min-w-1.5 rounded-full bg-brand-text" style={{ width: `${row.share * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
