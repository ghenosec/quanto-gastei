import { normalize } from "@/domain/text";

export interface Token {
  raw: string;
  norm: string;
}

const PATTERN = /r\$|\d+(?:[.,:]\d+)*|[\p{L}]+(?:-[\p{L}]+)*|,/giu;

export const tokenize = (text: string): Token[] =>
  [...text.matchAll(PATTERN)].map(([raw]) => ({ raw, norm: normalize(raw) }));
