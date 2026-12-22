"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { isDefaultCategory } from "@/domain/categories";
import { MAX_CATEGORY_NAME, type Category } from "@/domain/types";
import { showToast } from "@/hooks/use-toast";
import { CategoryError, getRepository, type CategoryProblem } from "@/storage/repository";
import { CategoryIcon } from "./category-icon";
import { Button } from "./ui/button";
import { Dialog } from "./ui/dialog";
import { Field, inputStyles } from "./ui/field";

const MESSAGES: Record<CategoryProblem, string> = {
  empty: "Escreva o nome da categoria.",
  duplicate: "Já existe uma categoria com esse nome.",
  "in-use": "Há despesas nesta categoria. Troque a categoria delas antes de excluir.",
  default: "Esta categoria faz parte do aplicativo.",
};
const explain = (error: unknown) => (error instanceof CategoryError ? MESSAGES[error.problem] : "Não consegui salvar. Tente de novo.");

type Editing = { mode: "new" } | { mode: "rename" | "remove"; category: Category };

export function CategoryManager({ categories }: { categories: Category[] }) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const open = (next: Editing) => {
    setEditing(next);
    setName(next.mode === "rename" ? next.category.name : "");
    setError("");
  };
  const run = async (action: () => Promise<unknown>, done: string) => {
    try {
      await action();
      showToast(done);
      setEditing(null);
    } catch (problem) {
      setError(explain(problem));
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (editing?.mode === "rename") void run(() => getRepository().renameCategory(editing.category.id, name), "Categoria alterada");
    else void run(() => getRepository().addCategory(name), "Categoria criada");
  };

  return (
    <div className="space-y-4">
      <ul className="rounded-panel border border-line bg-surface px-4">
        {categories.map((category) => (
          <li key={category.id} className="flex flex-wrap items-center gap-3 border-b border-line py-3 last:border-b-0">
            <CategoryIcon category={category} />
            <span className="min-w-0 flex-1 font-semibold">{category.name}</span>
            {!isDefaultCategory(category.id) && (
              <span className="flex w-full gap-2 min-[400px]:w-auto">
                <Button className="flex-1 px-3!" onClick={() => open({ mode: "rename", category })} aria-label={`Mudar o nome de ${category.name}`}>
                  <Pencil aria-hidden />
                  Mudar
                </Button>
                <Button className="flex-1 px-3!" variant="dangerOutline" onClick={() => open({ mode: "remove", category })} aria-label={`Excluir ${category.name}`}>
                  <Trash2 aria-hidden />
                  Excluir
                </Button>
              </span>
            )}
          </li>
        ))}
      </ul>
      <Button full onClick={() => open({ mode: "new" })}>
        <Plus aria-hidden />
        Criar categoria
      </Button>

      <Dialog
        open={editing !== null && editing.mode !== "remove"}
        onClose={() => setEditing(null)}
        title={editing?.mode === "rename" ? "Mudar o nome" : "Criar categoria"}
        actions={
          <>
            <Button type="submit" form="form-categoria" variant="accent" size="large" full>
              Salvar categoria
            </Button>
            <Button full onClick={() => setEditing(null)}>
              Cancelar
            </Button>
          </>
        }
      >
        <form id="form-categoria" onSubmit={submit} noValidate>
          <Field id="nome-categoria" label="Nome" error={error}>
            <input
              id="nome-categoria"
              value={name}
              maxLength={MAX_CATEGORY_NAME}
              autoComplete="off"
              autoCapitalize="sentences"
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby="nome-categoria-error"
              className={inputStyles}
            />
          </Field>
        </form>
      </Dialog>

      <Dialog
        open={editing?.mode === "remove"}
        onClose={() => setEditing(null)}
        title="Excluir esta categoria?"
        actions={
          <>
            <Button size="large" full onClick={() => setEditing(null)}>
              Não excluir
            </Button>
            {!error && editing?.mode === "remove" && (
              <Button variant="danger" size="large" full onClick={() => void run(() => getRepository().removeCategory(editing.category.id), "Categoria excluída")}>
                Excluir categoria
              </Button>
            )}
          </>
        }
      >
        {editing?.mode === "remove" && <p className="font-bold">{editing.category.name}</p>}
        {error && <p role="alert">{error}</p>}
      </Dialog>
    </div>
  );
}
