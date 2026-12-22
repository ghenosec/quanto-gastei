import { normalize } from "./text";
import type { Category, Movement } from "./types";

export const OTHER_CATEGORY_ID = "outros";
const SEED_DATE = "2026-01-01T00:00:00.000Z";

const seed = (id: string, name: string, icon: string, color: string): Category => ({
  id,
  name,
  icon,
  color,
  createdAt: SEED_DATE,
});

/** Ids estáveis: aparecem em cópias de segurança e não podem mudar. */
export const DEFAULT_CATEGORIES: Category[] = [
  seed("mercado", "Mercado", "cart", "blue"),
  seed("alimentacao", "Alimentação", "food", "orange"),
  seed("agricultura", "Agricultura", "tractor", "green"),
  seed("combustivel", "Combustível", "fuel", "red"),
  seed("saude", "Saúde", "health", "pink"),
  seed("farmacia", "Farmácia", "pill", "teal"),
  seed("casa", "Casa", "home", "brown"),
  seed("contas", "Contas", "bill", "violet"),
  seed("transporte", "Transporte", "bus", "cyan"),
  seed("oficina", "Oficina", "wrench", "slate"),
  seed(OTHER_CATEGORY_ID, "Outros", "other", "gray"),
];

export const isDefaultCategory = (id: string): boolean =>
  DEFAULT_CATEGORIES.some((category) => category.id === id);

/**
 * Palavras que indicam cada categoria. A ordem importa: a primeira que casar vence,
 * por isso "óleo do trator" é Agricultura antes de "óleo" ser Oficina.
 */
const RULES: [categoryId: string, words: string][] = [
  [
    "agricultura",
    "agricola|agricolas|agricultura|agropecuaria|agropecuario|trator|semente|sementes|adubo|fertilizante|racao|veterinario|veterinaria|gado|lavoura|colheita|plantio|herbicida|veneno|defensivo|cerca|arame|sitio|fazenda|roca|horta|muda|mudas|enxada|irrigacao|vacina do gado|sal mineral",
  ],
  ["farmacia", "farmacia|drogaria|remedio|remedios|medicamento|medicamentos|vitamina|vitaminas"],
  ["combustivel", "combustivel|gasolina|etanol|alcool do carro|diesel|posto|abastecimento"],
  [
    "saude",
    "saude|medico|medica|consulta|exame|exames|dentista|hospital|clinica|laboratorio|oculos|fisioterapia|plano de saude|cirurgia",
  ],
  [
    "oficina",
    "oficina|mecanico|mecanica|pneu|pneus|borracharia|borracheiro|oleo do carro|troca de oleo|conserto do carro|peca do carro|peca|pecas|bateria|funilaria|lavagem do carro|revisao",
  ],
  [
    "contas",
    "conta|contas|luz|energia|agua|internet|telefone|celular|boleto|iptu|ipva|imposto|impostos|gas encanado|aluguel|condominio|seguro|mensalidade|assinatura",
  ],
  [
    "alimentacao",
    "alimentacao|restaurante|almoco|jantar|janta|lanche|lanchonete|padaria|pao|cafe|pizza|pizzaria|churrascaria|marmita|sorvete|bar|comida|pastel",
  ],
  [
    "mercado",
    "mercado|supermercado|mercadinho|mercearia|feira|acougue|carne|verdura|verduras|fruta|frutas|hortifruti|compras|atacado|atacadao",
  ],
  [
    "transporte",
    "transporte|onibus|taxi|uber|passagem|passagens|pedagio|estacionamento|metro|frete|corrida",
  ],
  [
    "casa",
    "casa|movel|moveis|eletrodomestico|geladeira|fogao|gas|botijao|limpeza|material de construcao|tinta|lampada|pedreiro|encanador|eletricista|diarista|faxina|ferramenta|ferramentas|colchao",
  ],
];

const COMPILED = RULES.map(([id, words]) => ({ id, pattern: new RegExp(`\\b(?:${words})\\b`) }));

/**
 * Sugere a categoria de uma descrição. Primeiro o que a própria pessoa já escolheu
 * para a mesma descrição, depois nomes de categorias, depois as palavras conhecidas.
 */
export function suggestCategory(
  description: string,
  categories: Category[],
  history: Movement[] = [],
): string | null {
  const text = normalize(description);
  if (!text) return null;
  const exists = (id: string) => categories.some((category) => category.id === id);

  let learned: { categoryId: string; updatedAt: string } | null = null;
  for (const movement of history) {
    if (movement.type !== "expense" || normalize(movement.description) !== text) continue;
    if (exists(movement.categoryId) && (!learned || movement.updatedAt > learned.updatedAt)) {
      learned = movement;
    }
  }
  if (learned) return learned.categoryId;

  const custom = categories.find(
    (category) =>
      !isDefaultCategory(category.id) && ` ${text} `.includes(` ${normalize(category.name)} `),
  );
  if (custom) return custom.id;

  const rule = COMPILED.find(({ id, pattern }) => pattern.test(text) && exists(id));
  return rule?.id ?? null;
}

/** Descrições já usadas que combinam com o que foi digitado, das mais frequentes para as menos. */
export function suggestDescriptions(typed: string, history: Movement[], limit = 4): string[] {
  const text = normalize(typed);
  const seen = new Map<string, { label: string; count: number; last: string }>();
  for (const movement of history) {
    if (movement.type !== "expense") continue;
    const key = normalize(movement.description);
    if (key === text || !key.includes(text)) continue;
    const entry = seen.get(key);
    if (!entry) seen.set(key, { label: movement.description, count: 1, last: movement.updatedAt });
    else {
      entry.count += 1;
      if (movement.updatedAt > entry.last) {
        entry.last = movement.updatedAt;
        entry.label = movement.description;
      }
    }
  }
  return [...seen.values()]
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map((entry) => entry.label);
}
