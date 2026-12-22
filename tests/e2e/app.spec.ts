import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { addExpense, addWithdrawal, mockSpeech, openVoice } from "./helpers";

test("cadastro manual: salva, soma, persiste, corrige e exclui", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Você ainda não anotou nada.")).toBeVisible();
  await page.getByRole("link", { name: "Adicionar despesa" }).click();

  await page.getByRole("button", { name: "Salvar despesa" }).click();
  await expect(page.getByText("Digite quanto foi.")).toBeVisible();
  await expect(page.getByLabel("Quanto foi?")).toBeFocused();

  await page.getByLabel("Quanto foi?").pressSequentially("430");
  await expect(page.getByText("Valor: R$ 430,00")).toBeVisible();
  await page.getByLabel("Com o que foi?").fill("Peça agrícola");
  await expect(page.getByLabel("Categoria")).toHaveValue("agricultura");
  await page.getByText("Cartão de crédito").click();
  await page.getByRole("button", { name: "Salvar despesa" }).click();

  await expect(page.getByText("Despesa salva: R$ 430,00")).toBeVisible();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 430,00");
  await page.reload();
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 430,00");

  await page.getByRole("link", { name: /Peça agrícola/ }).click();
  await page.getByRole("link", { name: "Corrigir" }).click();
  await expect(page.getByLabel("Quanto foi?")).toHaveValue("430,00");
  await page.getByLabel("Quanto foi?").fill("99,90");
  await page.getByRole("button", { name: "Salvar despesa" }).click();
  await expect(page.getByText("Alteração salva")).toBeVisible();
  await expect(page.getByText("R$ 99,90", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await page.getByRole("button", { name: "Não excluir" }).click();
  await page.getByRole("button", { name: "Excluir", exact: true }).click();
  await page.getByRole("button", { name: "Excluir despesa" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 0,00");
});

test("saque aparece no histórico e não entra no total", async ({ page }) => {
  await addWithdrawal(page, "200");
  await addExpense(page, "40", "Mercado", "Dinheiro");
  await addExpense(page, "30", "Farmácia", "PIX");
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 70,00");

  await page.getByRole("link", { name: "Histórico", exact: true }).click();
  await expect(page.getByTestId("total-periodo")).toHaveText("R$ 70,00");
  await expect(page.getByText("Saques, fora da conta: R$ 200,00")).toBeVisible();
  await page.getByLabel("Procurar").fill("pix");
  await expect(page.getByTestId("total-periodo")).toHaveText("R$ 30,00");
  await expect(page.getByRole("link", { name: /Mercado/ })).toHaveCount(0);

  await page.getByRole("link", { name: /Farmácia/ }).click();
  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(page.getByLabel("Procurar")).toHaveValue("pix");

  await page.getByLabel("Procurar").fill("");
  await page.getByLabel("Período").selectOption("yesterday");
  await expect(page.getByText("Nada anotado neste período.")).toBeVisible();
  await page.getByLabel("Período").selectOption("custom");
  await page.getByLabel("Até o dia").fill("2020-01-01");
  await expect(page.getByText("A data inicial precisa ser antes da data final.")).toBeVisible();
});

test("voz: entende, confirma e só então salva", async ({ page }) => {
  await mockSpeech(page, { say: "gastei 500 reais no mercado com o cartão de crédito", lasts: 1500 });
  await page.goto("/");
  await page.getByRole("link", { name: "Falar despesa" }).click();
  await expect(page.getByText("Pode falar, estou ouvindo.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Despesa identificada" })).toBeVisible();
  await expect(page.getByText("R$ 500,00")).toBeVisible();
  await page.goto("/");
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 0,00");

  await page.getByRole("link", { name: "Falar despesa" }).click();
  await page.getByRole("button", { name: "Confirmar e salvar" }).click();
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 500,00");
});

test("voz: pergunta o que faltou e permite corrigir", async ({ page }) => {
  await mockSpeech(page, { say: "gastei 150 reais na farmácia" });
  await openVoice(page);
  await page.getByRole("button", { name: "Confirmar e salvar" }).click();
  await expect(page.getByText("Escolha como você pagou.")).toBeVisible();
  await page.getByRole("button", { name: "Corrigir informações" }).click();
  await expect(page.getByLabel("Quanto foi?")).toHaveValue("150,00");
  await page.getByLabel("Quanto foi?").fill("15");
  await page.getByText("Dinheiro", { exact: true }).click();
  await page.getByRole("button", { name: "Salvar despesa" }).click();
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 15,00");
});

test("voz: dois valores viram uma pergunta", async ({ page }) => {
  await mockSpeech(page, { say: "gastei 50 reais no mercado e 30 reais na farmácia no pix", hold: true });
  await openVoice(page);
  await expect(page.getByText(/“gastei 50 reais/)).toBeVisible();
  await page.getByRole("button", { name: "Terminei de falar" }).click();
  await page.getByText("R$ 30,00").click();
  await page.getByRole("button", { name: "Confirmar e salvar" }).click();
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 30,00");
});

test("voz: saque falado não vira despesa", async ({ page }) => {
  await mockSpeech(page, { say: "saquei 200 reais do banco" });
  await openVoice(page);
  await expect(page.getByRole("heading", { name: "Saque identificado" })).toBeVisible();
  await page.getByRole("button", { name: "Confirmar e salvar" }).click();
  await expect(page.getByText("Saque salvo: R$ 200,00")).toBeVisible();
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 0,00");
});

for (const [error, title] of [
  ["not-allowed", "O microfone está bloqueado"],
  ["audio-capture", "Não encontrei o microfone"],
  ["no-speech", "Não ouvi nada"],
  ["service-not-allowed", "O microfone do aplicativo não funciona neste navegador"],
]) {
  test(`voz: erro ${error} oferece alternativa`, async ({ page }) => {
    await mockSpeech(page, { error });
    await openVoice(page);
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByRole("link", { name: "Digitar despesa" })).toBeVisible();
  });
}

test("sem voz no navegador, a frase escrita funciona", async ({ page }) => {
  await mockSpeech(page, { missing: true });
  await openVoice(page);
  await page.getByLabel("Frase da despesa").fill("Paguei 100 reais numa peça agrícola no débito");
  await page.getByRole("button", { name: "Usar esta frase" }).click();
  await page.getByRole("button", { name: "Confirmar e salvar" }).click();
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 100,00");
});

test("iPhone: o microfone liga dentro do toque, das duas telas", async ({ page }) => {
  await mockSpeech(page, { say: "gastei 20 reais na padaria no pix", tapOnly: true });
  for (const path of ["/", "/adicionar/", "/falar/"]) {
    await page.goto(path);
    await page.getByRole(path === "/falar/" ? "button" : "link", { name: /^(Falar despesa|Tocar para falar)$/ }).click();
    await expect(page.getByRole("heading", { name: "Despesa identificada" })).toBeVisible();
  }
  await page.getByRole("button", { name: "Falar de novo" }).click();
  await expect(page.getByText("Pode falar, estou ouvindo.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Despesa identificada" })).toBeVisible();
});

test("iPhone: microfone que nunca responde leva ao ditado do teclado", async ({ page }) => {
  await mockSpeech(page, { deaf: true });
  await openVoice(page);
  await expect(page.getByText("Pode falar, estou ouvindo.")).toBeVisible();
  await expect(page.getByText("Não ouvi nada")).toBeVisible({ timeout: 12_000 });
  await page.getByLabel("Frase da despesa").fill("Gastei 35 reais na farmácia no pix");
  await page.getByRole("button", { name: "Usar esta frase" }).click();
  await page.getByRole("button", { name: "Confirmar e salvar" }).click();
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 35,00");
});

test("iPhone: usa o texto ouvido mesmo sem o aviso de fim", async ({ page }) => {
  await mockSpeech(page, { say: "gastei 20 reais na padaria no pix", noEnd: true });
  await openVoice(page);
  await expect(page.getByRole("heading", { name: "Despesa identificada" })).toBeVisible({ timeout: 8_000 });
});

test("relatório: PDF baixado confere com a tela", async ({ page }, info) => {
  await addWithdrawal(page, "200");
  await addExpense(page, "1.250,50", "Peça agrícola", "Cartão de débito");
  await page.getByRole("link", { name: "Relatórios" }).click();
  await expect(page.getByTestId("total-relatorio")).toHaveText("R$ 1.250,50");
  await page.getByRole("button", { name: "Gerar PDF" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar PDF" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^despesas-.*\.pdf$/);
  const file = info.outputPath("relatorio.pdf");
  await download.saveAs(file);
  expect((await readFile(file)).subarray(0, 5).toString()).toBe("%PDF-");
  await expect(page.getByText(/Downloads do celular/)).toBeVisible();
  await page.getByLabel("Período").selectOption("lastMonth");
  await expect(page.getByRole("heading", { name: "Relatório pronto" })).toHaveCount(0);
});

test("relatório: compartilha o arquivo quando o aparelho permite", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", {
      value: async ({ files }: { files: File[] }) => {
        document.title = `enviado ${files[0].name} ${files[0].type}`;
      },
      configurable: true,
    });
  });
  await addExpense(page, "10", "Pão", "PIX");
  await page.goto("/relatorios/");
  await page.getByRole("button", { name: "Gerar PDF" }).click();
  await page.getByRole("button", { name: "Enviar por WhatsApp ou outro" }).click();
  await expect(page).toHaveTitle(/^enviado despesas-.*\.pdf application\/pdf$/);
});

test("cópia de segurança: salva, recusa arquivo errado e restaura em outro aparelho", async ({ page, browser }, info) => {
  await addExpense(page, "55", "Mercado", "PIX");
  await page.goto("/ajustes/");
  await page.getByRole("button", { name: "Criar categoria" }).click();
  await page.getByLabel("Nome").fill("Cachorro");
  await page.getByRole("button", { name: "Salvar categoria" }).click();
  await expect(page.getByText("Cachorro", { exact: true })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Salvar cópia" }).click()]);
  const file = info.outputPath("copia.json");
  await download.saveAs(file);
  await expect(page.getByText(/^Última cópia/)).toBeVisible();

  const context = await browser.newContext();
  const other = await context.newPage();
  await other.goto("/ajustes/");
  const input = other.locator("input[type=file]");
  await input.setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"a":1}') });
  await expect(other.getByRole("alert").filter({ hasText: "não é uma cópia" })).toBeVisible();
  const copy = { name: "copia.json", mimeType: "application/json", buffer: await readFile(file) };
  await input.setInputFiles(copy);
  await other.getByRole("button", { name: "Restaurar", exact: true }).click();
  await expect(other.getByText("Cópia restaurada: 1 registro.")).toBeVisible();
  await expect(other.getByText("Cachorro", { exact: true })).toBeVisible();
  await input.setInputFiles(copy);
  await other.getByRole("button", { name: "Juntar com o que já tenho" }).click();
  await expect(other.getByText("Nada mudou.")).toBeVisible();
  await other.goto("/");
  await expect(other.getByTestId("total-mes")).toHaveText("R$ 55,00");
  await context.close();
});

test("sem internet: abre, cadastra, consulta e gera PDF", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await context.setOffline(true);
  await page.goto("/historico/");
  await expect(page.getByText("Sem internet.")).toBeVisible();
  await addExpense(page, "12,50", "Pão", "Dinheiro");
  await expect(page.getByTestId("total-mes")).toHaveText("R$ 12,50");
  await page.getByRole("link", { name: "Relatórios" }).click();
  await page.getByRole("button", { name: "Gerar PDF" }).click();
  await expect(page.getByRole("heading", { name: "Relatório pronto" })).toBeVisible();
  await page.goto("/movimentacao/?id=nada");
  await expect(page.getByText("Não encontrei este registro")).toBeVisible();
});

test("tema escuro fica guardado", async ({ page }) => {
  await page.goto("/ajustes/");
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");
  await page.getByText("Escura").click();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

for (const theme of ["claro", "escuro"]) {
  test(`acessibilidade e largura das telas, tema ${theme}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
    page.on("pageerror", (error) => errors.push(error.message));
    await mockSpeech(page, { say: "gastei trinta e cinquenta na farmácia" });
    if (theme === "escuro") await page.addInitScript(() => localStorage.setItem("quanto-gastei:tema", "dark"));
    await addWithdrawal(page, "200");
    await addExpense(page, "9.999.999,99", "Material de construção para a reforma do galpão", "Cartão de crédito");
    await page.setViewportSize({ width: 320, height: 640 });
    const detail = await page.getByRole("link", { name: /Material/ }).getAttribute("href");
    for (const path of ["/", "/historico/", "/adicionar/", "/relatorios/", "/ajustes/", "/falar/", detail ?? ""]) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeAttached();
      if (path === "/falar/") await page.getByRole("button", { name: "Tocar para falar" }).click();
      if (path === "/falar/") await expect(page.getByText("Confira o valor")).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `rolagem lateral em ${path}`).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

