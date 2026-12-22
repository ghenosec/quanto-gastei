import { DEFAULT_CATEGORIES, isDefaultCategory, OTHER_CATEGORY_ID } from "@/domain/categories";
import { normalize } from "@/domain/text";
import {
  categorySchema,
  movementSchema,
  type Category,
  type Movement,
  type MovementInput,
} from "@/domain/types";
import { createId } from "@/lib/id";
import type { BackupFile } from "./backup";
import { createDatabase, type AppDatabase } from "./db";

export interface Snapshot {
  movements: Movement[];
  categories: Category[];
  /** Registros guardados que não passaram na validação. Continuam no banco, sem entrar nas contas. */
  unreadable: number;
  lastBackupAt: string | null;
}

export type CategoryProblem = "empty" | "duplicate" | "in-use" | "default";

export class CategoryError extends Error {
  constructor(readonly problem: CategoryProblem) {
    super(problem);
  }
}

export type ImportMode = "merge" | "replace";
export interface ImportResult {
  added: number;
  updated: number;
  unchanged: number;
}

const LAST_BACKUP = "lastBackupAt";

/** Única porta de entrada para os dados. A interface não conhece Dexie nem IndexedDB. */
export function createRepository(db: AppDatabase) {
  const now = () => new Date().toISOString();

  const build = (input: MovementInput, id: string, createdAt: string): Movement => {
    const notes = input.notes?.trim();
    const { notes: _discarded, ...rest } = input;
    void _discarded;
    return movementSchema.parse({ ...rest, ...(notes ? { notes } : {}), id, createdAt, updatedAt: now() });
  };

  async function checkCategoryName(name: string, ignoreId?: string): Promise<string> {
    const clean = name.trim().replace(/\s+/g, " ");
    if (!clean) throw new CategoryError("empty");
    const all = await db.categories.toArray();
    if (all.some((c) => c.id !== ignoreId && normalize(c.name) === normalize(clean))) {
      throw new CategoryError("duplicate");
    }
    return clean;
  }

  return {
    async load(): Promise<Snapshot> {
      const [rawMovements, rawCategories, backup] = await Promise.all([
        db.movements.toArray(),
        db.categories.toArray(),
        db.meta.get(LAST_BACKUP),
      ]);
      const movements: Movement[] = [];
      let unreadable = 0;
      for (const raw of rawMovements) {
        const result = movementSchema.safeParse(raw);
        if (result.success) movements.push(result.data);
        else unreadable += 1;
      }
      const stored = rawCategories.flatMap((raw) => {
        const result = categorySchema.safeParse(raw);
        return result.success ? [result.data] : [];
      });
      // Ordem fixa das categorias iniciais; as criadas pela pessoa entram antes de "Outros".
      const defaults = DEFAULT_CATEGORIES.map((d) => stored.find((c) => c.id === d.id) ?? d);
      const custom = stored
        .filter((c) => !isDefaultCategory(c.id))
        .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      const categories = [
        ...defaults.filter((c) => c.id !== OTHER_CATEGORY_ID),
        ...custom,
        ...defaults.filter((c) => c.id === OTHER_CATEGORY_ID),
      ];
      return { movements, categories, unreadable, lastBackupAt: backup?.value ?? null };
    },

    async add(input: MovementInput): Promise<Movement> {
      const movement = build(input, createId(), now());
      await db.movements.add(movement);
      return movement;
    },

    async update(id: string, input: MovementInput): Promise<Movement> {
      return db.transaction("rw", db.movements, async () => {
        const current = await db.movements.get(id);
        if (!current) throw new Error("Movimentação não encontrada");
        const movement = build(input, id, current.createdAt);
        await db.movements.put(movement);
        return movement;
      });
    },

    async remove(id: string): Promise<void> {
      await db.movements.delete(id);
    },

    async addCategory(name: string): Promise<Category> {
      const category = categorySchema.parse({
        id: createId(),
        name: await checkCategoryName(name),
        icon: "tag",
        color: "slate",
        createdAt: now(),
      });
      await db.categories.add(category);
      return category;
    },

    async renameCategory(id: string, name: string): Promise<void> {
      if (isDefaultCategory(id)) throw new CategoryError("default");
      const clean = await checkCategoryName(name, id);
      await db.categories.update(id, { name: categorySchema.shape.name.parse(clean) });
    },

    async removeCategory(id: string): Promise<void> {
      if (isDefaultCategory(id)) throw new CategoryError("default");
      await db.transaction("rw", db.movements, db.categories, async () => {
        const used = await db.movements
          .filter((m) => m.type === "expense" && m.categoryId === id)
          .count();
        if (used > 0) throw new CategoryError("in-use");
        await db.categories.delete(id);
      });
    },

    async markBackup(): Promise<void> {
      await db.meta.put({ key: LAST_BACKUP, value: now() });
    },

    /**
     * Restaura uma cópia já validada, tudo ou nada. "merge" junta pelo id e fica com a
     * versão mais nova de cada registro, então repetir a importação não duplica nada.
     */
    async importBackup(backup: BackupFile, mode: ImportMode): Promise<ImportResult> {
      return db.transaction("rw", db.movements, db.categories, async () => {
        if (mode === "replace") {
          await Promise.all([db.movements.clear(), db.categories.clear()]);
          await db.categories.bulkPut(DEFAULT_CATEGORIES);
        }

        // Uma categoria com o mesmo nome e outro id é a mesma categoria para a pessoa.
        const existing = await db.categories.toArray();
        const remap = new Map<string, string>();
        for (const category of backup.categories) {
          const sameId = existing.find((c) => c.id === category.id);
          const sameName = existing.find((c) => normalize(c.name) === normalize(category.name));
          if (sameId) continue;
          if (sameName) remap.set(category.id, sameName.id);
          else {
            await db.categories.add(category);
            existing.push(category);
          }
        }

        const result: ImportResult = { added: 0, updated: 0, unchanged: 0 };
        for (const incoming of backup.movements) {
          const movement =
            incoming.type === "expense" && remap.has(incoming.categoryId)
              ? { ...incoming, categoryId: remap.get(incoming.categoryId) ?? incoming.categoryId }
              : incoming;
          const current = await db.movements.get(movement.id);
          if (!current) result.added += 1;
          else if (Date.parse(movement.updatedAt) > Date.parse(current.updatedAt)) result.updated += 1;
          else {
            result.unchanged += 1;
            continue;
          }
          await db.movements.put(movement);
        }
        return result;
      });
    },
  };
}

export type Repository = ReturnType<typeof createRepository>;

let instance: Repository | null = null;
/** Criado só no navegador, na primeira leitura. */
export const getRepository = (): Repository => (instance ??= createRepository(createDatabase()));
