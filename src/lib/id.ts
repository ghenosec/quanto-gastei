/** crypto.randomUUID só existe em endereços HTTPS; getRandomValues existe em todos. */
export const createId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
