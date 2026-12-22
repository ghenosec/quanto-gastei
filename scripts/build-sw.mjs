// Depois do next build: escreve out/sw.js com a lista exata de arquivos e uma versão pelo conteúdo.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const OUT = "out";
const entries = await readdir(OUT, { recursive: true, withFileTypes: true });
const files = entries
  .filter((entry) => entry.isFile())
  .map((entry) => relative(OUT, join(entry.parentPath, entry.name)).split(sep).join("/"))
  // Páginas 404 respondem com erro na hospedagem e fariam a instalação falhar.
  .filter((file) => file !== "sw.js" && !file.endsWith(".map") && !/^(404|_not-found)/.test(file))
  .sort();

const template = await readFile(new URL("./sw-template.js", import.meta.url), "utf8");
const hash = createHash("sha256").update(template);
let bytes = 0;
for (const file of files) {
  const content = await readFile(join(OUT, file));
  bytes += content.length;
  hash.update(file).update(content);
}

const urls = files.map((file) => `/${file.replace(/(^|\/)index\.html$/, "$1")}`);
const version = hash.digest("hex").slice(0, 12);
await writeFile(join(OUT, "sw.js"), template.replace("__VERSION__", version).replace("__FILES__", () => JSON.stringify(urls)));
console.log(`Service worker ${version}: ${urls.length} arquivos, ${(bytes / 1024).toFixed(0)} KB sem compressão`);
