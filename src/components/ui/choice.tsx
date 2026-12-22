"use client";

import { Check } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { FieldError } from "./field";

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

/** Botões grandes de escolha única, feitos com radios nativos. */
export function Choice<T extends string>({
  legend,
  hideLegend,
  options,
  value,
  onChange,
  error,
  columns = 2,
}: {
  legend: string;
  hideLegend?: boolean;
  options: ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  error?: string;
  columns?: 1 | 2 | 3;
}) {
  const name = useId();
  const errorId = `${name}-error`;
  return (
    <fieldset className="space-y-2" aria-describedby={error ? errorId : undefined}>
      <legend className={hideLegend ? "sr-only" : "mb-2 text-lead font-bold"}>{legend}</legend>
      <div
        className={cn("grid gap-2", {
          "grid-cols-1 min-[340px]:grid-cols-2": columns === 2,
          "grid-cols-3": columns === 3,
        })}
      >
        {options.map((option, index) => {
          const odd = columns === 2 && options.length % 2 === 1 && index === options.length - 1;
          return (
            <label
              key={option.value}
              className={cn(
                "relative flex min-h-16 cursor-pointer items-center gap-3 rounded-control border-2 border-line-strong bg-surface px-4 py-2 font-semibold leading-tight",
                "has-checked:border-brand has-checked:bg-brand has-checked:text-on-brand",
                "has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-focus",
                "[&_svg]:size-6 [&_svg]:shrink-0",
                columns === 3 && "justify-center px-2 text-center",
                odd && "min-[340px]:col-span-2",
              )}
            >
              <input
                type="radio"
                className="peer sr-only"
                name={name}
                value={option.value}
                checked={value === option.value}
                onChange={() => onChange(option.value)}
              />
              {option.icon}
              <span className="min-w-0">{option.label}</span>
              {columns !== 3 && <Check aria-hidden className="ml-auto hidden peer-checked:block" />}
            </label>
          );
        })}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </fieldset>
  );
}
