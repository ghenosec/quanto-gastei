"use client";

import { Pencil, Save } from "lucide-react";
import { useRef, useState } from "react";
import { OTHER_CATEGORY_ID, suggestCategory } from "@/domain/categories";
import { formatDateShort } from "@/domain/dates";
import { formatMoney, parseMoney } from "@/domain/money";
import { categoryName } from "@/domain/summary";
import { MAX_DESCRIPTION, PAYMENT_LABELS, type Category, type Movement, type MovementInput, type PaymentMethod } from "@/domain/types";
import type { Interpretation } from "@/voice/interpret";
import { AmountField, PaymentField } from "./fields";
import type { MovementDraft } from "./movement-form";
import { Button } from "./ui/button";
import { Choice } from "./ui/choice";
import { DetailList, type DetailRow } from "./ui/detail-list";
import { Field, inputStyles } from "./ui/field";
import { Notice } from "./ui/notice";

/** Conferência obrigatória: mostra o que foi entendido e pergunta só o que faltou. */
export function VoiceReview({
  reading,
  categories,
  movements,
  today,
  onSave,
  onEdit,
}: {
  reading: Interpretation;
  categories: Category[];
  movements: Movement[];
  today: string;
  onSave: (input: MovementInput) => Promise<void>;
  onEdit: (draft: MovementDraft) => void;
}) {
  const has = (issue: Interpretation["issues"][number]) => reading.issues.includes(issue);
  const [option, setOption] = useState<string | null>(null);
  const [typedAmount, setTypedAmount] = useState("");
  const [typedDescription, setTypedDescription] = useState("");
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const [asked, setAsked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const questions = useRef<HTMLDivElement>(null);

  const isExpense = reading.type === "expense";
  const amountCents = reading.amountCents ?? (option ? Number(option) : parseMoney(typedAmount));
  const description = reading.description ?? typedDescription.trim();
  const paymentMethod = reading.paymentMethod ?? payment;
  const categoryId = reading.categoryId ?? suggestCategory(description, categories, movements) ?? OTHER_CATEGORY_ID;

  const missing = {
    amount: amountCents === null,
    description: isExpense && !description,
    payment: isExpense && !paymentMethod,
  };

  const rows: DetailRow[] = [
    ...(reading.amountCents !== null ? [{ label: "Valor", value: formatMoney(reading.amountCents), money: true }] : []),
    ...(reading.description ? [{ label: "Descrição", value: reading.description }] : []),
    ...(isExpense && description ? [{ label: "Categoria", value: categoryName(categoryId, categories) }] : []),
    ...(isExpense && reading.paymentMethod ? [{ label: "Pagamento", value: PAYMENT_LABELS[reading.paymentMethod] }] : []),
    { label: "Data", value: formatDateShort(reading.date, today) },
  ];

  const save = async () => {
    if (saving) return;
    setAsked(true);
    if (amountCents === null || missing.description || missing.payment) {
      window.setTimeout(() => {
        const target = questions.current?.querySelector<HTMLElement>("[data-missing=true] input");
        target?.focus();
        target?.scrollIntoView({ block: "center" });
      }, 0);
      return;
    }
    const common = { amountCents, description, date: reading.date };
    setSaving(true);
    setFailed(false);
    try {
      if (!isExpense) await onSave({ ...common, type: "withdrawal" });
      else if (paymentMethod) await onSave({ ...common, type: "expense", categoryId, paymentMethod });
    } catch (error) {
      console.error("Falha ao salvar", error);
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <p className="text-ink-soft">Você disse: “{reading.transcript}”</p>

      {has("income") && (
        <Notice tone="warning" title="Parece dinheiro que você recebeu">
          <p>Este aplicativo anota só gastos e saques. Se não foi um gasto, toque em Voltar.</p>
        </Notice>
      )}
      {has("amount-check") && reading.amountCents !== null && (
        <Notice tone="warning" title="Confira o valor">
          <p>Entendi {formatMoney(reading.amountCents)}. Se não for isso, toque em Corrigir informações.</p>
        </Notice>
      )}

      <DetailList rows={rows} />

      <div ref={questions} className="space-y-6 empty:hidden">
        {has("amount-ambiguous") && (
          <div data-missing={missing.amount}>
            <Choice
              legend="Ouvi mais de um valor. Qual é o certo?"
              options={reading.amountOptions.map((cents) => ({ value: String(cents), label: formatMoney(cents) }))}
              value={option}
              onChange={setOption}
              error={asked && missing.amount ? "Escolha o valor desta despesa. A outra você anota depois." : undefined}
            />
          </div>
        )}
        {has("amount-missing") && (
          <div data-missing={missing.amount}>
            <AmountField value={typedAmount} onChange={setTypedAmount} error={asked && missing.amount ? "Digite quanto foi." : undefined} />
          </div>
        )}
        {has("description-missing") && (
          <div data-missing={missing.description}>
            <Field id="descricao-voz" label="Com o que foi?" error={asked && missing.description ? "Escreva com o que foi o gasto." : undefined}>
              <input
                id="descricao-voz"
                value={typedDescription}
                maxLength={MAX_DESCRIPTION}
                placeholder="Exemplo: Mercado"
                autoComplete="off"
                onChange={(event) => setTypedDescription(event.target.value)}
                aria-invalid={asked && missing.description}
                aria-describedby="descricao-voz-error"
                className={inputStyles}
              />
            </Field>
          </div>
        )}
        {(has("payment-missing") || has("payment-card")) && (
          <div data-missing={missing.payment}>
            <PaymentField
              legend={has("payment-card") ? "O cartão foi de crédito ou de débito?" : undefined}
              only={has("payment-card") ? ["debit", "credit"] : undefined}
              value={payment}
              onChange={setPayment}
              error={asked && missing.payment ? "Escolha como você pagou." : undefined}
            />
          </div>
        )}
      </div>

      {failed && (
        <Notice tone="error" title="Não consegui salvar">
          <p>Veja se o celular tem espaço livre e tente de novo.</p>
        </Notice>
      )}
      <div className="space-y-3">
        <Button variant="accent" size="large" full onClick={save} disabled={saving}>
          <Save aria-hidden />
          Confirmar e salvar
        </Button>
        <Button
          size="large"
          full
          onClick={() =>
            onEdit({ type: reading.type, amountCents, description, categoryId: reading.categoryId, paymentMethod, date: reading.date })
          }
        >
          <Pencil aria-hidden />
          Corrigir informações
        </Button>
      </div>
    </div>
  );
}
