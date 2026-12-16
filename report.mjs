/* ============================================================
   Генерация реестров (CSV) и сводки по аудиту
   ============================================================ */
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONTENT = path.join(__dirname, "src", "content");
const OUT = path.join(__dirname, "deliverables");
const ORIGIN = "https://baryshevo.nso.ru";

async function loadJSON(p, fallback) {
  try { return JSON.parse(await readFile(p, "utf8")); } catch { return fallback; }
}

const nav = await loadJSON(path.join(CONTENT, "navigation.json"), { sections: [] });
const registry = await loadJSON(path.join(CONTENT, "pages-registry.json"), []);
const news = (await loadJSON(path.join(CONTENT, "news.json"), [])).filter(Boolean);
const documents = (await loadJSON(path.join(CONTENT, "documents.json"), [])).filter(Boolean);
const contacts = await loadJSON(path.join(CONTENT, "contacts.json"), {});

const keyPages = new Set();
const pagesDir = path.join(CONTENT, "pages");
if (existsSync(pagesDir)) {
  for (const f of await readdir(pagesDir)) {
    if (f.endsWith(".json")) {
      const p = await loadJSON(path.join(pagesDir, f), null);
      if (p && p.id) keyPages.add(String(p.id));
    }
  }
}

await mkdir(OUT, { recursive: true });

// ---------- Реестр страниц (CSV) ----------
const csvEscape = (s) => '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"';
const BOM = "\uFEFF";

function pageDestination(url) {
  const m = url && url.match(/\/page\/(\d+)/);
  if (m && keyPages.has(m[1])) return "sections/" + m[1] + "/  (локально, перенесено)";
  return ORIGIN + url + "  (переход на официальный сайт)";
}

const pageRows = [["Исходный URL", "Заголовок", "Раздел", "Назначение в новой версии"]];
registry.forEach((p) => {
  pageRows.push([ORIGIN + p.url, p.title || "(недоступен)", p.section || "", pageDestination(p.url)]);
});
// Добавляем недостающие страницы из дерева навигации
const seenUrls = new Set(registry.map((p) => p.url));
function addSection(s) {
  if (s.url && !seenUrls.has(s.url)) {
    seenUrls.add(s.url);
    pageRows.push([ORIGIN + s.url, s.title, "раздел", pageDestination(s.url)]);
  }
  (s.children || []).forEach(addSection);
}
nav.sections.forEach(addSection);

await writeFile(path.join(OUT, "реестр-страниц.csv"), BOM + pageRows.map((r) => r.map(csvEscape).join(";")).join("\r\n"), "utf8");

// ---------- Реестр документов (CSV) ----------
const docRows = [["Тип", "Номер", "Дата", "Заголовок", "Ссылка"]];
documents.forEach((d) => {
  docRows.push([d.type || "", d.number || "", d.date || "", d.title || "", (d.url || "").replace(/^https?:\/\/barshevo\.nso\.ru/i, ORIGIN)]);
});
await writeFile(path.join(OUT, "реестр-документов.csv"), BOM + docRows.map((r) => r.map(csvEscape).join(";")).join("\r\n"), "utf8");

// ---------- Сводка ----------
const byType = {};
documents.forEach((d) => { byType[d.type] = (byType[d.type] || 0) + 1; });
const fullTextNews = news.filter((n) => n.bodyHtml).length;

const stats = {
  topSections: nav.sections.length,
  subItems: (function count(s) { let n = 0; (s.children || []).forEach((c) => { n += 1 + count(c); }); return n; })({ children: nav.sections }),
  pages: pageRows.length - 1,
  renderedPages: keyPages.size,
  news: news.length,
  newsFullText: fullTextNews,
  documents: documents.length,
  documentsByType: byType,
  contacts,
};

await writeFile(path.join(OUT, "stats.json"), JSON.stringify(stats, null, 2), "utf8");
console.log(JSON.stringify(stats, null, 2));
console.log("CSV-реестры записаны в deliverables/");
