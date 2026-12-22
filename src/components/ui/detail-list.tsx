import type { ReactNode } from "react";

export interface DetailRow {
  label: string;
  value: ReactNode;
  money?: boolean;
}

export function DetailList({ rows }: { rows: DetailRow[] }) {
  return (
    <dl className="rounded-panel border border-line bg-surface px-5">
      {rows.map(({ label, value, money }) => (
        <div key={label} className="border-b border-line py-4 last:border-b-0">
          <dt className="text-small text-ink-soft">{label}</dt>
          <dd className={money ? "money text-amount" : "text-lead font-semibold whitespace-pre-line"}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
