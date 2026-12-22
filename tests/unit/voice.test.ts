import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "@/domain/categories";
import { interpret, interpretBest } from "@/voice/interpret";

const context = { today: "2026-12-22", categories: DEFAULT_CATEGORIES }; // terça-feira
const read = (text: string) => interpret(text, context);

describe("frases do pedido", () => {
  it.each([
    ["Gastei 500 reais no mercado com o cartão de crédito.", 50000, "Mercado", "mercado", "credit"],
    ["Paguei 100 reais numa peça agrícola no débito.", 10000, "Peça agrícola", "agricultura", "debit"],
    ["Comprei 40 reais de mercado em dinheiro.", 4000, "Mercado", "mercado", "cash"],
    ["Gastei 80 reais de combustível no Pix.", 8000, "Combustível", "combustivel", "pix"],
    ["Gastei 150 reais na farmácia.", 15000, "Farmácia", "farmacia", null],
  ])("%s", (text, cents, description, category, payment) => {
    const result = read(text);
    expect(result).toMatchObject({
      type: "expense",
      amountCents: cents,
      description,
      categoryId: category,
      paymentMethod: payment,
      date: "2026-12-22",
    });
    expect(result.issues).toEqual(payment ? [] : ["payment-missing"]);
  });
});

describe("valores", () => {
  it.each([
    ["quinhentos reais", 50000],
    ["quinhentos e vinte reais", 52000],
    ["mil e duzentos reais", 120000],
    ["mil reais", 100000],
    ["dois mil trezentos e quarenta e cinco reais", 234500],
    ["dois mil e quinhentos reais", 250000],
    ["vinte mil reais", 2000000],
    ["cento e vinte e cinco reais", 12500],
    ["cem reais", 10000],
    ["dezessete reais", 1700],
    ["um real", 100],
    ["cinco reais e cinquenta centavos", 550],
    ["cinco reais e cinquenta no mercado", 550],
    ["dois reais e meio", 250],
    ["cinquenta centavos", 50],
    ["trinta e cinco reais e noventa e nove centavos", 3599],
    ["R$ 500", 50000],
    ["R$ 1.200", 120000],
    ["R$ 1.200,50", 120050],
    ["R$ 30,50", 3050],
    ["1200 reais", 120000],
    ["2 mil reais", 200000],
    ["2 mil e 500 reais", 250000],
    ["2,5 mil reais", 250000],
    ["50 reais e 25 centavos", 5025],
    ["dez contos", 1000],
    ["50 pila", 5000],
  ])("gastei %s", (text, cents) => {
    const result = read(`gastei ${text}`);
    expect(result.amountCents).toBe(cents);
    expect(result.issues).not.toContain("amount-check");
  });

  it.each([
    ["gastei trinta e cinquenta no mercado", 3050],
    ["gastei vinte e cinco e noventa na padaria", 2590],
    ["gastei três e noventa e nove no pão", 399],
    ["gastei cento e cinquenta e cinquenta no mercado", 15050],
    ["gastei 30 e 50 no mercado", 3050],
    ["gastei 8:50 na padaria", 850],
    ["gastei trinta e cinquenta reais no mercado", 3050],
  ])("%s: sugere e pede conferência", (text, cents) => {
    expect(read(text).amountCents).toBe(cents);
    expect(read(text).issues).toContain("amount-check");
  });

  it("aceita valor sem a palavra reais", () => {
    expect(read("gastei 50 no mercado")).toMatchObject({ amountCents: 5000, description: "Mercado" });
    expect(read("mercado 430 crédito")).toMatchObject({ amountCents: 43000, description: "Mercado", paymentMethod: "credit" });
  });

  it("não escolhe quando ouve dois valores", () => {
    const result = read("gastei 50 reais no mercado e 30 reais na farmácia");
    expect(result.amountCents).toBeNull();
    expect(result.amountOptions).toEqual([5000, 3000]);
    expect(result.issues).toContain("amount-ambiguous");
    expect(read("gastei 50 não 60 reais no mercado").amountCents).toBe(6000);
  });

  it("não confunde quantidade, parcela, hora e dia com valor", () => {
    expect(read("comprei 2 pneus por 800 reais no crédito")).toMatchObject({ amountCents: 80000, description: "2 pneus" });
    expect(read("comprei 3 sacos de ração por 240 no pix")).toMatchObject({ amountCents: 24000, categoryId: "agricultura" });
    expect(read("comprei uma geladeira de 3000 reais em 10 vezes no cartão de crédito")).toMatchObject({ amountCents: 300000, description: "Geladeira" });
    expect(read("comprei uma geladeira em 10x de 300 reais").amountOptions).toEqual([300000, 30000]);
    expect(read("comprei dois pneus").amountCents).toBeNull();
    expect(read("gastei 60 reais no mercado dia 15")).toMatchObject({ amountCents: 6000, date: "2026-12-15" });
  });

  it("avisa quando não há valor", () => {
    expect(read("gastei no mercado").issues).toContain("amount-missing");
    expect(read("paguei uma peça agrícola").amountCents).toBeNull();
    expect(read("").issues).toEqual(["amount-missing", "description-missing", "payment-missing"]);
  });
});

describe("pagamento", () => {
  it("pergunta quando a pessoa diz só cartão ou duas formas", () => {
    expect(read("gastei 50 reais no mercado no cartão").issues).toContain("payment-card");
    expect(read("gastei 50 reais no mercado no pix e no dinheiro")).toMatchObject({ paymentMethod: null, description: "Mercado" });
  });
  it("entende variações", () => {
    expect(read("gastei 50 reais no mercado, paguei com cartão de débito")).toMatchObject({ paymentMethod: "debit", description: "Mercado" });
    expect(read("paguei no pix 90 reais de internet")).toMatchObject({ paymentMethod: "pix", amountCents: 9000, description: "Internet", categoryId: "contas" });
    expect(read("coloquei 20 reais de crédito no celular")).toMatchObject({ paymentMethod: null, description: "Crédito no celular" });
  });
});

describe("descrição e data", () => {
  it.each([
    ["Paguei a conta de luz, 180 reais, no Pix", "Conta de luz", "contas"],
    ["Comprei ração pro gado na agropecuária, 240 reais no débito", "Ração pro gado na agropecuária", "agricultura"],
    ["Comprei remédio por 80 reais na farmácia em dinheiro", "Remédio na farmácia", "farmacia"],
    ["Abasteci o trator, 300 reais no crédito", "Combustível", "combustivel"],
    ["Abasteci 200 reais no pix", "Combustível", "combustivel"],
    ["Almocei no restaurante, 45 reais no débito", "Restaurante", "alimentacao"],
    ["Eu gastei hoje 250 reais na oficina mecânica", "Oficina mecânica", "oficina"],
    ["Conserto do trator 400 reais no pix", "Conserto do trator", "agricultura"],
  ])("%s", (text, description, category) => {
    expect(read(text)).toMatchObject({ description, categoryId: category });
  });

  it.each([
    ["ontem gastei 50 reais no mercado", "2026-12-21"],
    ["gastei 50 reais no mercado anteontem", "2026-12-20"],
    ["gastei 50 reais no mercado na sexta-feira", "2026-12-18"],
    ["gastei 50 reais no mercado no sábado", "2026-12-19"],
    ["gastei 50 reais no mercado dia 28 de novembro", "2026-11-28"],
    ["gastei 50 reais no mercado dia vinte e oito", "2026-11-28"],
  ])("%s", (text, date) => {
    expect(read(text)).toMatchObject({ date, amountCents: 5000, description: "Mercado" });
  });
});

describe("saques e entradas", () => {
  it.each([
    ["Saquei 200 reais do banco.", 20000],
    ["tirei 300 reais no caixa eletrônico", 30000],
    ["fiz um saque de cem reais", 10000],
    ["saquei duzentos", 20000],
    ["saque de 150 reais em dinheiro", 15000],
  ])("%s", (text, cents) => {
    expect(read(text)).toMatchObject({ type: "withdrawal", amountCents: cents, description: "Saque do banco", paymentMethod: null, categoryId: null, issues: [] });
  });
  it("pagamento feito no banco continua sendo despesa", () => {
    expect(read("paguei 50 reais no banco").type).toBe("expense");
  });
  it("não registra dinheiro recebido sem avisar", () => {
    expect(read("recebi 500 reais do João").issues).toContain("income");
  });
});

it("usa a alternativa do reconhecedor que tem um valor", () => {
  expect(interpretBest(["gastei sem reais no mercado", "gastei cem reais no mercado"], context).amountCents).toBe(10000);
});
