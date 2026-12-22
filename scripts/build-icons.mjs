// Gera os ícones a partir de scripts/icon.svg. Rode só quando o desenho mudar: npm run icons
import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";

const BRAND = "#1f4d3a";
const mark = await readFile(new URL("./icon.svg", import.meta.url));
await mkdir("public/icons", { recursive: true });

async function icon(file, size, markScale, radius) {
  const inner = Math.round(size * markScale);
  const logo = await sharp(mark, { density: 1200 }).resize(inner, inner).png().toBuffer();
  const base = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${size * radius}" fill="${BRAND}"/></svg>`,
  );
  await sharp(base).composite([{ input: logo }]).png().toFile(file);
}

await icon("public/icons/icon-192.png", 192, 0.68, 0.22);
await icon("public/icons/icon-512.png", 512, 0.68, 0.22);
await icon("public/icons/maskable-512.png", 512, 0.52, 0);
await icon("src/app/apple-icon.png", 180, 0.62, 0);
await icon("src/app/icon.png", 96, 0.72, 0.22);
