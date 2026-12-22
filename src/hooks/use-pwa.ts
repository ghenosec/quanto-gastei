"use client";

import { useSyncExternalStore } from "react";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
}
interface PwaState {
  installPrompt: InstallPromptEvent | null;
  waiting: ServiceWorker | null;
}

const EMPTY: PwaState = { installPrompt: null, waiting: null };
let state = EMPTY;
let started = false;
const listeners = new Set<() => void>();
const update = (next: Partial<PwaState>) => {
  state = { ...state, ...next };
  listeners.forEach((notify) => notify());
};

function start() {
  if (started) return;
  started = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    update({ installPrompt: event as InstallPromptEvent });
  });
  window.addEventListener("appinstalled", () => update({ installPrompt: null }));

  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
  // Na primeira instalação não há versão antiga aberta, então não recarrega.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    reloading = true;
    window.location.reload();
  });
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then((registration) => {
      const watch = (worker: ServiceWorker | null) =>
        worker?.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) update({ waiting: worker });
        });
      if (registration.waiting && navigator.serviceWorker.controller) update({ waiting: registration.waiting });
      watch(registration.installing);
      registration.addEventListener("updatefound", () => watch(registration.installing));
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") registration.update().catch(() => {});
      });
    })
    .catch((error) => console.error("Falha ao preparar o uso sem internet", error));
}

export const usePwa = (): PwaState =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      start();
      return () => listeners.delete(notify);
    },
    () => state,
    () => EMPTY,
  );

export async function promptInstall() {
  const event = state.installPrompt;
  if (!event) return;
  await event.prompt();
  update({ installPrompt: null });
}

export const applyUpdate = () => state.waiting?.postMessage("SKIP_WAITING");
