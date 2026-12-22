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

type Speech = { say?: string; error?: string; missing?: boolean; hold?: boolean };

/** Troca o reconhecedor do navegador por um que "ouve" a frase indicada. */
export async function mockSpeech(page: Page, speech: Speech) {
  await page.addInitScript((config: Speech) => {
    class Fake {
      onstart?: () => void;
      onresult?: (event: unknown) => void;
      onerror?: (event: unknown) => void;
      onend?: () => void;
      timer = 0;
      start() {
        this.timer = window.setTimeout(() => {
          if (config.error) {
            this.onerror?.({ error: config.error });
            this.onend?.();
            return;
          }
          this.onstart?.();
          this.timer = window.setTimeout(() => {
            const result = Object.assign([{ transcript: config.say }], { isFinal: true });
            this.onresult?.({ results: [result] });
            if (!config.hold) this.onend?.();
          }, 150);
        }, 50);
      }
      stop() {
        this.onend?.();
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
