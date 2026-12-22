import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

export const inputStyles =
  "w-full min-h-14 rounded-control border-2 border-line-strong bg-surface px-4 py-2 text-lead text-ink aria-invalid:border-danger";

/** Select nativo com uma seta visível e longe da borda. */
export const selectStyles = `${inputStyles} select-arrow pr-14`;

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-2 font-semibold text-danger">
      <CircleAlert aria-hidden className="mt-0.5 size-6 shrink-0" />
      {children}
    </p>
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-lead font-bold">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-small text-ink-soft">
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
