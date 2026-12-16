/* ============================================================
   QA-проверка собранного сайта:
   - целостность внутренних ссылок
   - валидность поискового индекса
   - полнота перенесённых страниц
   ============================================================ */
import { readFile, readdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, "docs");

const errors = [];
const warnings = [];
let internalLinks = 0;
let externalLinks = 0;
let brokenLinks = 0;

async function* walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const htmlFiles = [];
for await (const f of walk(DIST)) {
  if (f.endsWith(".html")) htmlFiles.push(f);
}

const LINK_RE = /(?:href|src)="([^"]+)"/g;

for (const file of htmlFiles) {
  const content = await readFile(file, "utf8");
  const dir = path.dirname(file);
  let m;
  while ((m = LINK_RE.exec(content)) !== null) {
    const raw = m[1];
    if (!raw) continue;
    if (raw.startsWith("#")) continue;
    if (raw.startsWith("data:")) continue;
    if (/^(https?:|mailto:|tel:|javascript:)/.test(raw)) { externalLinks++; continue; }
    // внутренняя ссылка
    const clean = raw.split("#")[0].split("?")[0];
    if (!clean) continue;
    internalLinks++;
    const target = path.resolve(dir, clean);
    if (!existsSync(target)) {
      brokenLinks++;
      if (errors.length < 60) errors.push(`${path.relative(DIST, file)} → ${raw}`);
    }
  }
}

// Проверка поискового индекса
let index = { items: [] };
try {
  index = JSON.parse(await readFile(path.join(DIST, "assets", "data", "search-index.json"), "utf8"));
} catch (e) { errors.push("search-index.json: невалидный JSON — " + e.message); }

const indexInternal = index.items.filter((i) => !i.external).length;
const indexExternal = index.items.filter((i) => i.external).length;
for (const it of index.items) {
  if (!it.external && !existsSync(path.join(DIST, it.url))) {
    brokenLinks++;
    if (errors.length < 60) errors.push(`search-index: не найден ${it.url} (${it.title})`);
  }
}

console.log("=== QA-отчёт ===");
console.log(`HTML-файлов: ${htmlFiles.length}`);
console.log(`Внутренних ссылок: ${internalLinks} (битых: ${brokenLinks})`);
console.log(`Внешних ссылок: ${externalLinks}`);
console.log(`Поисковый индекс: всего ${index.items.length}, внутренних ${indexInternal}, внешних ${indexExternal}`);
console.log("");
if (errors.length) {
  console.log(`ОШИБКИ (${errors.length}):`);
  errors.forEach((e) => console.log("  ✗ " + e));
} else {
  console.log("Битых внутренних ссылок не найдено.");
}
