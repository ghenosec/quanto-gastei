import Dexie, { type EntityTable } from "dexie";
import { DEFAULT_CATEGORIES } from "@/domain/categories";
import type { Category, Movement } from "@/domain/types";

export interface MetaEntry {
  key: string;
  value: string;
}

export type AppDatabase = Dexie & {
  movements: EntityTable<Movement, "id">;
  categories: EntityTable<Category, "id">;
  meta: EntityTable<MetaEntry, "key">;
};

/**
 * Versões do modelo: nunca altere uma versão publicada. Para mudar o formato,
 * acrescente db.version(2).stores(...).upgrade(...) abaixo da anterior.
 */
export function createDatabase(name = "quanto-gastei"): AppDatabase {
  const db = new Dexie(name) as AppDatabase;
  db.version(1).stores({ movements: "id, date, type", categories: "id", meta: "key" });
  db.on("populate", (tx) => {
    tx.table("categories").bulkAdd(DEFAULT_CATEGORIES);
  });
  return db;
}
