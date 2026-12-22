import { z } from "zod";
import { OTHER_CATEGORY_ID } from "@/domain/categories";
import { categorySchema, movementSchema, type Category, type Movement } from "@/domain/types";

export const BACKUP_APP = "quanto-gastei";
export const BACKUP_VERSION = 1;
const MAX_FILE_BYTES = 30 * 1024 * 1024;

const unique = (items: { id: string }[]) => new Set(items.map((item) => item.id)).size === items.length;

const backupSchema = z
  .object({
    app: z.literal(BACKUP_APP),
    formatVersion: z.literal(BACKUP_VERSION),
    exportedAt: z.iso.datetime({ offset: true }),
    movements: z.array(movementSchema).refine(unique, "Movimentações repetidas"),
    categories: z.array(categorySchema).refine(unique, "Categorias repetidas"),
  })
  .refine((file) => {
    const ids = new Set(file.categories.map((category) => category.id));
    return file.movements.every((m) => m.type !== "expense" || ids.has(m.categoryId));
  }, "Despesa com categoria inexistente");

export type BackupFile = z.infer<typeof backupSchema>;

export type BackupProblem = "too-big" | "not-json" | "other-file" | "newer-version" | "damaged";
export type BackupResult = { ok: true; backup: BackupFile } | { ok: false; problem: BackupProblem };

export const BACKUP_MESSAGES: Record<BackupProblem, string> = {
  "too-big": "Este arquivo é grande demais para ser uma cópia do Quanto Gastei.",
  "not-json": "Este arquivo não é uma cópia do Quanto Gastei. Escolha o arquivo que termina em .json.",
  "other-file": "Este arquivo não é uma cópia do Quanto Gastei. Escolha outro arquivo.",
  "newer-version": "Esta cópia foi feita em uma versão mais nova. Atualize o aplicativo e tente de novo.",
  damaged: "Esta cópia está com problema e não pode ser usada. Nada foi alterado. Tente outra cópia.",
};

export function serializeBackup(movements: Movement[], categories: Category[], at = new Date()): string {
  // Uma despesa sem categoria conhecida vai para "Outros": a cópia sempre pode ser restaurada.
  const known = new Set(categories.map((category) => category.id));
  const safeMovements = movements.map((movement) =>
    movement.type === "expense" && !known.has(movement.categoryId)
      ? { ...movement, categoryId: OTHER_CATEGORY_ID }
      : movement,
  );
  const file: BackupFile = {
    app: BACKUP_APP,
    formatVersion: BACKUP_VERSION,
    exportedAt: at.toISOString(),
    movements: safeMovements,
    categories,
  };
  return JSON.stringify(file, null, 2);
}

/** Confere tudo antes de tocar no banco. Um único registro inválido recusa o arquivo. */
export function parseBackup(text: string): BackupResult {
  if (text.length > MAX_FILE_BYTES) return { ok: false, problem: "too-big" };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, problem: "not-json" };
  }
  const header = z.object({ app: z.literal(BACKUP_APP), formatVersion: z.number() }).safeParse(json);
  if (!header.success) return { ok: false, problem: "other-file" };
  if (header.data.formatVersion > BACKUP_VERSION) return { ok: false, problem: "newer-version" };
  const parsed = backupSchema.safeParse(json);
  return parsed.success ? { ok: true, backup: parsed.data } : { ok: false, problem: "damaged" };
}
