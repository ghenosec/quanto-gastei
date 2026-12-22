"use client";

import { useSyncExternalStore } from "react";
import { toLocalDate } from "@/domain/dates";

const subscribeToday = (notify: () => void) => {
  const timer = window.setInterval(notify, 30_000);
  document.addEventListener("visibilitychange", notify);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", notify);
  };
};

/** O dia de hoje no aparelho. Vira sozinho à meia-noite. Vazio na pré-renderização. */
export const useToday = (): string =>
  useSyncExternalStore(subscribeToday, () => toLocalDate(new Date()), () => "");

const subscribeOnline = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};
export const useOnline = (): boolean =>
  useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
