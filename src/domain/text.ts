/** Minúsculas e sem acentos, para comparar textos. */
export const normalize = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export const capitalize = (text: string): string =>
  text ? text.charAt(0).toLocaleUpperCase("pt-BR") + text.slice(1) : text;
