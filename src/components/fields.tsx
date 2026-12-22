"use client";

import { Banknote, CircleEllipsis, CreditCard, Landmark, QrCode } from "lucide-react";
import { useState } from "react";
import { formatDate, shiftDays } from "@/domain/dates";
import { formatAmountInput, formatMoney, parseMoney } from "@/domain/money";
import { PAYMENT_LABELS, type PaymentMethod } from "@/domain/types";
import { Choice, type ChoiceOption } from "./ui/choice";
import { Field, FieldError, inputStyles } from "./ui/field";

export function AmountField({ value, onChange, error }: { value: string; onChange: (text: string) => void; error?: string }) {
  const cents = parseMoney(value);
  const showPreview = cents !== null && formatAmountInput(cents) !== value;
  return (
    <Field
      id="valor"
      label="Quanto foi?"
      error={error}
      hint={showPreview ? <span className="text-body font-bold text-ink">Valor: {formatMoney(cents)}</span> : "Para centavos, use a vírgula. Exemplo: 12,50"}
    >
      <div className="relative">
        <span aria-hidden className="absolute inset-y-0 left-4 flex items-center text-title font-bold text-ink-soft">
          R$
        </span>
        <input
          id="valor"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="next"
          placeholder="0,00"
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/[^\d.,]/g, "").slice(0, 14))}
          onBlur={() => cents !== null && onChange(formatAmountInput(cents))}
          aria-invalid={Boolean(error)}
          aria-describedby="valor-hint valor-error"
          className={`${inputStyles} money min-h-20 pl-18 text-amount`}
        />
      </div>
    </Field>
  );
}

const PAYMENT_OPTIONS: ChoiceOption<PaymentMethod>[] = [
  { value: "cash", label: PAYMENT_LABELS.cash, icon: <Banknote aria-hidden /> },
  { value: "pix", label: PAYMENT_LABELS.pix, icon: <QrCode aria-hidden /> },
  { value: "debit", label: PAYMENT_LABELS.debit, icon: <Landmark aria-hidden /> },
  { value: "credit", label: PAYMENT_LABELS.credit, icon: <CreditCard aria-hidden /> },
  { value: "other", label: PAYMENT_LABELS.other, icon: <CircleEllipsis aria-hidden /> },
];

export function PaymentField({
  value,
  onChange,
  error,
  legend = "Como você pagou?",
  only,
}: {
  value: PaymentMethod | null;
  onChange: (method: PaymentMethod) => void;
  error?: string;
  legend?: string;
  only?: PaymentMethod[];
}) {
  const options = only ? PAYMENT_OPTIONS.filter((option) => only.includes(option.value)) : PAYMENT_OPTIONS;
  return <Choice legend={legend} options={options} value={value} onChange={onChange} error={error} />;
}

export function DateField({ value, onChange, today, error }: { value: string; onChange: (date: string) => void; today: string; error?: string }) {
  const yesterday = shiftDays(today, -1);
  const [picking, setPicking] = useState(value !== today && value !== yesterday);
  const mode = picking ? "other" : value === today ? "today" : "yesterday";
  return (
    <div className="space-y-2">
      <Choice
        legend="Que dia foi?"
        columns={3}
        options={[
          { value: "today", label: "Hoje" },
          { value: "yesterday", label: "Ontem" },
          { value: "other", label: "Outro dia" },
        ]}
        value={mode}
        onChange={(next) => {
          setPicking(next === "other");
          if (next === "today") onChange(today);
          if (next === "yesterday") onChange(yesterday);
        }}
      />
      {picking ? (
        <>
          <label htmlFor="data" className="sr-only">
            Data
          </label>
          <input id="data" type="date" max={today} value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={Boolean(error)} aria-describedby="data-error" className={inputStyles} />
          <FieldError id="data-error">{error}</FieldError>
        </>
      ) : (
        <p className="text-small text-ink-soft">{formatDate(value)}</p>
      )}
    </div>
  );
}
