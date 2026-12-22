"use client";

import { Save } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { OTHER_CATEGORY_ID, suggestCategory, suggestDescriptions } from "@/domain/categories";
import { formatAmountInput, parseMoney } from "@/domain/money";
import {
  localDateSchema,
  MAX_DESCRIPTION,
  MAX_NOTES,
  type Category,
  type Movement,
  type MovementInput,
  type PaymentMethod,
} from "@/domain/types";
import { AmountField, DateField, PaymentField } from "./fields";
import { Button } from "./ui/button";
import { Choice } from "./ui/choice";
import { Field, inputStyles, selectStyles } from "./ui/field";
import { Notice } from "./ui/notice";

export interface MovementDraft {
  type: Movement["type"];
  amountCents: number | null;
  description: string;
  /** null: seguir a sugestão automática. */
  categoryId: string | null;
  paymentMethod: PaymentMethod | null;
  date: string;
  notes?: string;
}

type Errors = Partial<Record<"amount" | "description" | "payment" | "date", string>>;

const WITHDRAWAL_DESCRIPTION = "Saque do banco";

export function MovementForm({
  draft,
  categories,
  movements,
  today,
  allowTypeChange,
  onSave,
}: {
  draft: MovementDraft;
  categories: Category[];
  movements: Movement[];
  today: string;
  allowTypeChange?: boolean;
  onSave: (input: MovementInput) => Promise<void>;
}) {
  const [type, setType] = useState(draft.type);
  const [amount, setAmount] = useState(draft.amountCents ? formatAmountInput(draft.amountCents) : "");
  const [description, setDescription] = useState(draft.description);
  const [chosenCategory, setChosenCategory] = useState(draft.categoryId);
  const [payment, setPayment] = useState(draft.paymentMethod);
  const [date, setDate] = useState(draft.date);
  const [notes, setNotes] = useState(draft.notes ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const isExpense = type === "expense";
  const suggested = suggestCategory(description, categories, movements);
  const categoryId = chosenCategory ?? suggested ?? OTHER_CATEGORY_ID;
  const suggestions = isExpense ? suggestDescriptions(description, movements) : [];

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;

    const amountCents = parseMoney(amount);
    const found: Errors = {};
    if (amountCents === null) found.amount = amount ? "Confira o valor. Exemplo: 430 ou 12,50" : "Digite quanto foi.";
    if (isExpense && !description.trim()) found.description = "Escreva com o que foi o gasto.";
    if (isExpense && !payment) found.payment = "Escolha como você pagou.";
    if (!localDateSchema.safeParse(date).success) found.date = "Escolha o dia.";
    else if (date > today) found.date = "Esse dia ainda não chegou. Escolha hoje ou um dia anterior.";
    setErrors(found);

    const first = (["amount", "description", "payment", "date"] as const).find((key) => found[key]);
    if (first || amountCents === null) {
      const form = formRef.current;
      const target = {
        amount: form?.querySelector<HTMLElement>("#valor"),
        description: form?.querySelector<HTMLElement>("#descricao"),
        payment: form?.querySelector<HTMLElement>("[data-field=payment] input"),
        date: form?.querySelector<HTMLElement>("#data"),
      }[first ?? "amount"];
      target?.focus();
      target?.scrollIntoView({ block: "center" });
      return;
    }

    const common = { amountCents, date, ...(notes.trim() ? { notes: notes.trim() } : {}) };
    setSaving(true);
    setFailed(false);
    try {
      if (!isExpense) await onSave({ ...common, type: "withdrawal", description: description.trim() || WITHDRAWAL_DESCRIPTION });
      else if (payment) await onSave({ ...common, type: "expense", description: description.trim(), categoryId, paymentMethod: payment });
    } catch (error) {
      console.error("Falha ao salvar", error);
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-8">
      {allowTypeChange && (
        <Choice
          legend="O que você quer anotar?"
          hideLegend
          options={[
            { value: "expense", label: "Despesa" },
            { value: "withdrawal", label: "Saque" },
          ]}
          value={type}
          onChange={(next) => {
            setType(next);
            setErrors({});
          }}
        />
      )}
      {!isExpense && (
        <Notice>
          <p>Saque é dinheiro que você tirou do banco. Ele aparece no histórico, mas não conta como gasto.</p>
        </Notice>
      )}

      <AmountField value={amount} onChange={setAmount} error={errors.amount} />

      <div className="space-y-3">
        <Field id="descricao" label={isExpense ? "Com o que foi?" : "Descrição (se quiser)"} error={errors.description}>
          <input
            id="descricao"
            value={description}
            maxLength={MAX_DESCRIPTION}
            placeholder={isExpense ? "Exemplo: Mercado" : WITHDRAWAL_DESCRIPTION}
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="done"
            onChange={(event) => setDescription(event.target.value)}
            aria-invalid={Boolean(errors.description)}
            aria-describedby="descricao-error"
            className={inputStyles}
          />
        </Field>
        {suggestions.length > 0 && (
          <ul aria-label="Descrições que você já usou" className="flex flex-wrap gap-2">
            {suggestions.map((text) => (
              <li key={text}>
                <button
                  type="button"
                  onClick={() => setDescription(text)}
                  className="min-h-12 rounded-control bg-surface-soft px-4 font-semibold hover:bg-line"
                >
                  {text}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {isExpense && (
        <div data-field="payment">
          <PaymentField value={payment} onChange={setPayment} error={errors.payment} />
        </div>
      )}

      {isExpense && (
        <Field
          id="categoria"
          label="Categoria"
          hint={chosenCategory === null && suggested ? "Escolhida pela descrição. Pode trocar." : undefined}
        >
          <select id="categoria" value={categoryId} onChange={(event) => setChosenCategory(event.target.value)} className={selectStyles}>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      <DateField value={date} onChange={setDate} today={today} error={errors.date} />

      <details open={Boolean(draft.notes)} className="group">
        <summary className="flex min-h-14 items-center font-semibold text-brand-text underline underline-offset-4">
          Escrever uma observação
        </summary>
        <label htmlFor="observacao" className="sr-only">
          Observação
        </label>
        <textarea
          id="observacao"
          rows={3}
          maxLength={MAX_NOTES}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={`${inputStyles} mt-2`}
        />
      </details>

      {failed && (
        <Notice tone="error" title="Não consegui salvar">
          <p>Veja se o celular tem espaço livre e toque em salvar de novo.</p>
        </Notice>
      )}
      <Button type="submit" variant="accent" size="large" full disabled={saving}>
        <Save aria-hidden />
        {isExpense ? "Salvar despesa" : "Salvar saque"}
      </Button>
    </form>
  );
}
