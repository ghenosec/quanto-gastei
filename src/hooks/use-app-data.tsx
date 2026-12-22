"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { createContext, useContext, type ReactNode } from "react";
import { getRepository, type Snapshot } from "@/storage/repository";

export type AppData = { status: "loading" } | { status: "error" } | ({ status: "ready" } & Snapshot);

const LOADING: AppData = { status: "loading" };
const DataContext = createContext<AppData>(LOADING);

/** Uma única leitura viva alimenta todas as telas: qualquer alteração atualiza tudo. */
export function DataProvider({ children }: { children: ReactNode }) {
  const data = useLiveQuery<AppData, AppData>(
    async () => {
      try {
        return { status: "ready", ...(await getRepository().load()) };
      } catch (error) {
        console.error("Falha ao ler os dados", error);
        return { status: "error" };
      }
    },
    [],
    LOADING,
  );
  return <DataContext value={data}>{children}</DataContext>;
}

export const useAppData = (): AppData => useContext(DataContext);
