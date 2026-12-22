import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "@/domain/categories";
import { totalExpenses } from "@/domain/summary";
import { parseBackup, serializeBackup, type BackupFile } from "@/storage/backup";
import { createDatabase, type AppDatabase } from "@/storage/db";
import { CategoryError, createRepository, type Repository } from "@/storage/repository";
import { expense, expenseInput, withdrawal, withdrawalInput } from "./helpers";

let db: AppDatabase;
let repo: Repository;
let name = 0;
beforeEach(() => {
  name += 1;
  db = createDatabase(`teste-${name}`);
  repo = createRepository(db);
});

const problem = async (action: Promise<unknown>) => {
  try {
    await action;
    return null;
  } catch (error) {
    return error instanceof CategoryError ? error.problem : "other";
  }
};
const toBackup = (text: string): BackupFile => {
  const result = parseBackup(text);
  if (!result.ok) throw new Error(result.problem);
  return result.backup;
};

describe("despesas e saques", () => {
  it("cadastra, corrige e exclui", async () => {
    const saved = await repo.add(expenseInput({ notes: "  " }));
    expect(saved.notes).toBeUndefined();
    const edited = await repo.update(saved.id, expenseInput({ amountCents: 9900, paymentMethod: "pix", categoryId: "farmacia" }));
    expect(edited).toMatchObject({ id: saved.id, createdAt: saved.createdAt, amountCents: 9900 });
    expect((await repo.load()).movements).toEqual([edited]);

    const cash = await repo.add(withdrawalInput());
    await repo.update(cash.id, withdrawalInput({ amountCents: 5000 }));
    expect(totalExpenses((await repo.load()).movements)).toBe(9900);
    await repo.remove(cash.id);
    await repo.remove(saved.id);
    expect((await repo.load()).movements).toEqual([]);
  });

  it("recusa valores inválidos sem gravar nada", async () => {
    await expect(repo.add(expenseInput({ amountCents: -1 }))).rejects.toThrow();
    await expect(repo.add(expenseInput({ description: " " }))).rejects.toThrow();
    expect((await repo.load()).movements).toHaveLength(0);
  });

  it("continua lá depois de fechar e abrir", async () => {
    await repo.add(expenseInput());
    db.close();
    const reopened = createRepository(createDatabase(`teste-${name}`));
    expect((await reopened.load()).movements).toHaveLength(1);
  });

  it("um registro estragado não derruba o aplicativo nem é apagado", async () => {
    await repo.add(expenseInput());
    await db.table("movements").add({ id: "ruim", type: "expense", amountCents: "abc" });
    const data = await repo.load();
    expect([data.movements.length, data.unreadable]).toEqual([1, 1]);
    expect(await db.movements.count()).toBe(2);
  });
});

describe("categorias", () => {
  it("começa com as iniciais e Outros por último", async () => {
    await repo.addCategory("Cachorro");
    const { categories } = await repo.load();
    expect(categories).toHaveLength(DEFAULT_CATEGORIES.length + 1);
    expect(categories.slice(-2).map((c) => c.name)).toEqual(["Cachorro", "Outros"]);
  });
  it("protege nomes repetidos, categorias em uso e as iniciais", async () => {
    const pets = await repo.addCategory("  Cachorro ");
    expect(await problem(repo.addCategory("cachorro"))).toBe("duplicate");
    expect(await problem(repo.addCategory(" "))).toBe("empty");
    expect(await problem(repo.removeCategory("mercado"))).toBe("default");
    const spent = await repo.add(expenseInput({ categoryId: pets.id }));
    expect(await problem(repo.removeCategory(pets.id))).toBe("in-use");
    await repo.renameCategory(pets.id, "Animais");
    await repo.remove(spent.id);
    await repo.removeCategory(pets.id);
    expect((await repo.load()).categories).toHaveLength(DEFAULT_CATEGORIES.length);
  });
});

describe("cópia de segurança", () => {
  it("vai e volta sem mudar nada", async () => {
    const pets = await repo.addCategory("Cachorro");
    await repo.add(expenseInput({ categoryId: pets.id, notes: "ração" }));
    await repo.add(withdrawalInput());
    const before = await repo.load();
    const backup = toBackup(serializeBackup(before.movements, before.categories));

    const other = createRepository(createDatabase(`outro-${name}`));
    expect(await other.importBackup(backup, "merge")).toEqual({ added: 2, updated: 0, unchanged: 0 });
    const after = await other.load();
    expect(after.movements).toEqual(before.movements);
    expect(after.categories).toEqual(before.categories);
    // Repetir não duplica.
    expect(await other.importBackup(backup, "merge")).toEqual({ added: 0, updated: 0, unchanged: 2 });
  });

  it("ao juntar, fica com a versão mais nova", async () => {
    const saved = await repo.add(expenseInput());
    const old = { ...saved, amountCents: 1, updatedAt: "2020-01-01T00:00:00.000Z" };
    const fresh = { ...saved, amountCents: 2, updatedAt: "2099-01-01T00:00:00.000Z" };
    const file = (m: typeof old) => toBackup(serializeBackup([m], DEFAULT_CATEGORIES));
    expect((await repo.importBackup(file(old), "merge")).unchanged).toBe(1);
    expect((await repo.importBackup(file(fresh), "merge")).updated).toBe(1);
    expect((await repo.load()).movements[0].amountCents).toBe(2);
  });

  it("ao substituir, fica só o que está na cópia", async () => {
    await repo.add(expenseInput());
    await repo.addCategory("Cachorro");
    const only = withdrawal();
    await repo.importBackup(toBackup(serializeBackup([only], DEFAULT_CATEGORIES)), "replace");
    const data = await repo.load();
    expect(data.movements).toEqual([only]);
    expect(data.categories).toHaveLength(DEFAULT_CATEGORIES.length);
  });

  it("junta categorias de mesmo nome criadas em aparelhos diferentes", async () => {
    const mine = await repo.addCategory("Cachorro");
    const theirs = { id: "outro-id", name: "cachorro", createdAt: "2026-01-01T00:00:00.000Z" };
    await repo.importBackup(toBackup(serializeBackup([expense({ categoryId: theirs.id })], [...DEFAULT_CATEGORIES, theirs])), "merge");
    const data = await repo.load();
    expect(data.movements[0]).toMatchObject({ categoryId: mine.id });
    expect(data.categories.filter((c) => c.name.toLowerCase() === "cachorro")).toHaveLength(1);
  });

  it("recusa arquivos inválidos", () => {
    const good = JSON.parse(serializeBackup([expense()], DEFAULT_CATEGORIES));
    const check = (value: unknown) => {
      const result = parseBackup(typeof value === "string" ? value : JSON.stringify(value));
      return result.ok ? "ok" : result.problem;
    };
    expect(check(good)).toBe("ok");
    expect(check("isto não é json")).toBe("not-json");
    expect(check({ foo: 1 })).toBe("other-file");
    expect(check(null)).toBe("other-file");
    expect(check({ ...good, formatVersion: 2 })).toBe("newer-version");
    expect(check({ ...good, movements: [{ ...good.movements[0], amountCents: 10.5 }] })).toBe("damaged");
    expect(check({ ...good, movements: [good.movements[0], good.movements[0]] })).toBe("damaged");
    expect(check({ ...good, movements: [{ ...good.movements[0], categoryId: "sumiu" }] })).toBe("damaged");
  });

  it("a cópia continua restaurável mesmo com uma despesa sem categoria", () => {
    const backup = toBackup(serializeBackup([expense({ categoryId: "sumiu" })], DEFAULT_CATEGORIES));
    expect(backup.movements[0]).toMatchObject({ categoryId: "outros" });
  });
});
