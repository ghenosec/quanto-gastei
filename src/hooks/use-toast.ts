"use client";

import { useSyncExternalStore } from "react";

interface Toast {
  id: number;
  text: string;
}
let current: Toast | null = null;
let timer = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((notify) => notify());

/** Confirmação curta que continua visível ao mudar de tela. */
export function showToast(text: string) {
  window.clearTimeout(timer);
  current = { id: Date.now(), text };
  emit();
  timer = window.setTimeout(() => {
    current = null;
    emit();
  }, 6000);
}

export const useToast = (): Toast | null =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => current,
    () => null,
  );
