"use client";

import { useSyncExternalStore } from "react";
import { isApple, isInstalled } from "./device";
import { listen, type ListenSession, type VoiceProblem } from "./recognizer";

export type VoiceState =
  | { name: "ready" }
  | { name: "starting" }
  | { name: "listening"; partial: string }
  | { name: "processing" }
  | { name: "heard"; transcripts: string[] }
  | { name: "problem"; problem: VoiceProblem; apple: boolean; detail: string };

const READY: VoiceState = { name: "ready" };
let state: VoiceState = READY;
let session: ListenSession | null = null;
const listeners = new Set<() => void>();
const set = (next: VoiceState) => {
  state = next;
  listeners.forEach((notify) => notify());
};

/**
 * Vive fora das telas para começar a ouvir no toque em "Falar despesa", antes de a
 * tela trocar. Começar depois da troca é tarde demais para o Safari.
 */
export function startVoice() {
  session?.cancel();
  set({ name: "starting" });
  session = listen({
    onListening: () => set({ name: "listening", partial: "" }),
    onPartial: (partial) => state.name === "listening" && set({ name: "listening", partial }),
    onDone: (transcripts) => set({ name: "heard", transcripts }),
    onProblem: (problem, code) => {
      const apple = isApple();
      set({ name: "problem", problem, apple, detail: `${code}, ${apple ? "iPhone" : "outro"}, ${isInstalled() ? "instalado" : "navegador"}` });
    },
  });
}

export function finishVoice() {
  set({ name: "processing" });
  session?.finish();
}

export function resetVoice() {
  session?.cancel();
  session = null;
  set(READY);
}

export const useVoice = (): VoiceState =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => state,
    () => READY,
  );
