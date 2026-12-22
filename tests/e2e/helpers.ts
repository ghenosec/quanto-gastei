import { expect, type Page } from "@playwright/test";

export async function addExpense(page: Page, amount: string, description: string, payment: string) {
  await page.goto("/adicionar/");
  await page.getByLabel("Quanto foi?").fill(amount);
  await page.getByLabel("Com o que foi?").fill(description);
  await page.getByText(payment, { exact: true }).click();
  await page.getByRole("button", { name: "Salvar despesa" }).click();
  await expect(page.getByText(/^Despesa salva/)).toBeVisible();
}

export async function addWithdrawal(page: Page, amount: string) {
  await page.goto("/adicionar/");
  await page.getByText("Saque", { exact: true }).click();
  await page.getByLabel("Quanto foi?").fill(amount);
  await page.getByRole("button", { name: "Salvar saque" }).click();
  await expect(page.getByText(/^Saque salvo/)).toBeVisible();
}

export async function openVoice(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: "Falar despesa" }).click();
}

type Speech = {
  say?: string;
  error?: string;
  missing?: boolean;
  /** Duração da fala em milissegundos. */
  lasts?: number;
  hold?: boolean;
  /** Como o Safari: recusa o microfone fora do toque. */
  tapOnly?: boolean;
  /** Como no iOS 27: começa e nunca mais responde. */
  deaf?: boolean;
  /** Entrega o texto, mas nunca avisa que terminou. */
  noEnd?: boolean;
};

/** Troca o reconhecedor do navegador por um que "ouve" a frase indicada. */
export async function mockSpeech(page: Page, speech: Speech) {
  await page.addInitScript((config: Speech) => {
    let inTap = false;
    window.addEventListener("click", () => (inTap = true), true);
    window.addEventListener("click", () => (inTap = false));
    class Fake {
      onstart?: () => void;
      onresult?: (event: unknown) => void;
      onerror?: (event: unknown) => void;
      onend?: () => void;
      timer = 0;
      start() {
        if (config.tapOnly && !inTap) config = { error: "not-allowed" };
        this.timer = window.setTimeout(() => {
          if (config.error) {
            this.onerror?.({ error: config.error });
            this.onend?.();
            return;
          }
          this.onstart?.();
          if (config.deaf) return;
          this.timer = window.setTimeout(() => {
            const result = Object.assign([{ transcript: config.say }], { isFinal: true });
            this.onresult?.({ results: [result] });
            if (!config.hold && !config.noEnd) this.onend?.();
          }, config.lasts ?? 150);
        }, 50);
      }
      stop() {
        if (!config.deaf && !config.noEnd) this.onend?.();
      }
      abort() {
        window.clearTimeout(this.timer);
        this.onend?.();
      }
    }
    const value = config.missing ? undefined : Fake;
    Object.defineProperty(window, "SpeechRecognition", { value, configurable: true });
    Object.defineProperty(window, "webkitSpeechRecognition", { value, configurable: true });
  }, speech);
}
