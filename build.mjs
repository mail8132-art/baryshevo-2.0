/* ============================================================
   БАРЫШЕВО 2.0 — Сборка статического сайта (без внешних зависимостей)
   Запуск: node build.mjs
   Результат: папка docs/ (готова к GitHub Pages)
   ============================================================ */
import { readFile, writeFile, mkdir, readdir, copyFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const SRC = path.join(ROOT, "src");
const DIST = path.join(ROOT, "docs");
const CONTENT = path.join(SRC, "content");
const ASSETS = path.join(SRC, "assets");

const SITE = {
  name: "Барышевский сельсовет",
  sub: "Новосибирский район · Новосибирская область",
  official: "https://baryshevo.nso.ru/",
  appeal: "https://baryshevo.nso.ru/priem/set-appeal",
  // Замените на реальный домен при публикации (для sitemap.xml).
  baseUrl: "https://baryshevo-demo.example/",
};
const ORIGIN = "https://baryshevo.nso.ru";

/* ------------------------------------------------------------
   Загрузка контента
   ------------------------------------------------------------ */
async function loadJSON(p, fallback) {
  try { return JSON.parse(await readFile(p, "utf8")); }
  catch { return fallback; }
}

const nav = await loadJSON(path.join(CONTENT, "navigation.json"), { sections: [] });
const contacts = await loadJSON(path.join(CONTENT, "contacts.json"), {});
const news = (await loadJSON(path.join(CONTENT, "news.json"), [])).filter(Boolean);
const documents = (await loadJSON(path.join(CONTENT, "documents.json"), [])).filter(Boolean);

const keyPages = new Map();
const pagesDir = path.join(CONTENT, "pages");
if (existsSync(pagesDir)) {
  for (const f of await readdir(pagesDir)) {
    if (!f.endsWith(".json")) continue;
    const p = await loadJSON(path.join(pagesDir, f), null);
    if (p && p.id && p.status !== "unavailable") keyPages.set(String(p.id), p);
  }
}

/* ------------------------------------------------------------
   Иконки (inline SVG)
   ------------------------------------------------------------ */
const I = {
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  chevronDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  chevronRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h6"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.8 2Z"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22V12h6v10"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  scale: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M7 21h10M5 7l-2 5a3 3 0 0 0 6 0Z"/><path d="M19 7l-2 5a3 3 0 0 0 6 0Z"/></svg>',
  news: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8Z"/></svg>',
  road: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21 3 3l8 2 9-2v16"/><path d="M4 21h16M7 12h4M13 16h4"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z"/><path d="m9 12 2 2 4-4"/></svg>',
  leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 20A7 7 0 0 1 4 13c0-5 4-9 16-10-1 12-5 16-9 17Z"/><path d="M4 21c4-6 8-10 13-12"/></svg>',
  briefcase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>',
  gos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V10l8-6 8 6v11"/><path d="M9 21v-6h6v6M2 21h20"/></svg>',
};

function icon(name) { return I[name] || I.folder; }

/* ------------------------------------------------------------
   Герб (упрощённая эмблема-заглушка; официальный герб добавляется
   после подтверждения прав и источника)
   ------------------------------------------------------------ */
const crest = `
<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <path d="M16 2 27 6.5v8c0 7-4.6 12-11 15.5C9.6 26.5 5 21.5 5 14.5v-8Z" fill="#fff" opacity="0.14"/>
  <path d="M16 3.5 25.5 7.5v7c0 6.2-4 10.8-9.5 14C10.5 25.3 6.5 20.7 6.5 14.5v-7Z" fill="none" stroke="#fff" stroke-width="1.6"/>
  <path d="M10 22.5c1.6-2.8 3.6-4.6 6-5.6v-5.4h2.6v5.5c2.4 1 4.3 2.7 5.8 5.4-1.8-1.4-3.7-2.1-5.8-2.2 2.1.1 4 .9 5.8 2.2" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
</svg>`;

/* ------------------------------------------------------------
   Разрешение маршрутов и группировка навигации
   ------------------------------------------------------------ */
function resolvePage(url) {
  const m = url && url.match(/\/page\/(\d+)/);
  if (m && keyPages.has(m[1])) {
    return { href: "sections/" + m[1] + "/", external: false, id: m[1] };
  }
  return { href: ORIGIN + url, external: true };
}

// Логическая группировка исходных разделов в первичную навигацию
const PRIMARY_GROUPS = [
  { label: "О власти", icon: "users", keys: ["Органы местного самоуправления", "Муниципальная служба", "Противодействие коррупции"] },
  { label: "Приёмная", icon: "mail", keys: ["Приемная"] },
  { label: "Документы", icon: "scale", keys: ["Правовая база", "Правила землепользования и застройки", "Генеральный план Барышевского сельсовета"] },
  { label: "Жизнь поселения", icon: "leaf", keys: ["Деятельность", "Благоустройство", "Социальная сфера"] },
  { label: "Бизнесу", icon: "briefcase", keys: ["Имущественная поддержка субъектов малого и среднего предпринимательство", "Аренда муниципального имущества"] },
  { label: "Сервисы", icon: "gos", keys: ["Госуслуги", "Актуально", "Стратегия социально-экономического развития Барышевского сельсовета Новосибирского района Новосибирской области", "ОПРОСЫ НАСЕЛЕНИЯ"] },
];

function findSection(title) {
  return (nav.sections || []).find((s) => s.title === title);
}
function linkFor(item, rel) {
  if (item.url === "/" || item.url === "/news") return { href: rel + "news/", external: false };
  const r = resolvePage(item.url);
  return { href: r.external ? r.href : rel + r.href, external: r.external };
}
function collectDescendants(node, out) {
  (node.children || []).forEach((c) => { out.push({ title: c.title, url: c.url }); collectDescendants(c, out); });
}
function groupIcon(label) {
  const g = PRIMARY_GROUPS.find((x) => x.label === label);
  return g ? g.icon : "folder";
}

/* ------------------------------------------------------------
   Экранирование и даты
   ------------------------------------------------------------ */
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}
function fmtDateShort(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "2-digit", year: "numeric" });
}
function stripTags(html) {
  return String(html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
// Контент страниц приходит с сайта-первоисточника: корневые ссылки вида
// href="/sites/…" и href="/page/…" превращаем в абсолютные ссылки на оригинал.
function fixBodyUrls(html) {
  return String(html || "").replace(/(href|src)="\//g, '$1="' + ORIGIN + '/');
}
// Исправляем опечатку «barshevo» → «baryshevo» в URL-адресах первоисточника.
function normalizeUrl(u) {
  return String(u || "").replace(/https?:\/\/barshevo\.nso\.ru/gi, "https://baryshevo.nso.ru");
}

/* ------------------------------------------------------------
   Шапка / подвал / оверлеи
   ------------------------------------------------------------ */
function headHtml(rel, title, description) {
  const desc = description || "Демонстрационная версия современного сайта администрации Барышевского сельсовета Новосибирского района.";
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="description" content="${esc(desc)}">
<title>${esc(title)}</title>
<link rel="stylesheet" href="${rel}assets/css/style.css">
<link rel="icon" href="${rel}assets/img/favicon.svg" type="image/svg+xml">
</head>`;
}

function demoBannerHtml(rel) {
  return `<div class="demo-banner">
  <div class="container demo-banner__inner">
    ${I.alert}
    <span><strong>Демонстрационная версия</strong> проекта модернизации сайта. Не является официальным сайтом администрации.</span>
    <a href="${esc(SITE.official)}" rel="noopener">Действующий официальный сайт ${I.external}</a>
  </div>
</div>`;
}

function navTreeHtml(rel, activeHref) {
  const groups = PRIMARY_GROUPS
    .map((g) => ({ label: g.label, sections: g.keys.map((k) => findSection(k)).filter(Boolean) }))
    .filter((g) => g.sections.length > 0);

  // Десктоп: «Новости» + группы с мега-меню
  const desktop = [];
  desktop.push(`<li class="main-nav__item"><a class="main-nav__link" href="${rel}news/"${activeHref === "news/" ? ' aria-current="page"' : ""}>Новости</a></li>`);

  groups.forEach((g) => {
    const cols = [];
    if (g.label === "Документы") {
      cols.push(`<div class="main-nav__col"><h4><a href="${rel}documents/">Реестр документов</a></h4></div>`);
    }
    g.sections.forEach((s) => {
      const sr = linkFor(s, rel);
      const children = [];
      collectDescendants(s, children);
      const links = children.map((c) => {
        const l = linkFor(c, rel);
        return `<li><a href="${l.href}"${l.external ? ' target="_blank" rel="noopener"' : ""}>${esc(c.title)}${l.external ? " " + I.external : ""}</a></li>`;
      }).join("");
      cols.push(`<div class="main-nav__col"><h4><a href="${sr.href}"${sr.external ? ' target="_blank" rel="noopener"' : ""}>${esc(s.title)}</a></h4>${links ? `<ul>${links}</ul>` : ""}</div>`);
    });
    const first = g.sections[0];
    const fr = linkFor(first, rel);
    const active = activeHref === (fr.external ? first.url : fr.href);
    desktop.push(`<li class="main-nav__item main-nav__item--parent">
      <a class="main-nav__link" href="${fr.href}"${fr.external ? ' target="_blank" rel="noopener"' : ""}${active ? ' aria-current="page"' : ""}>${esc(g.label)}${I.chevronDown}</a>
      <div class="main-nav__panel"><p class="main-nav__panel-title">${esc(g.label)}</p><div class="main-nav__cols">${cols.join("")}</div></div>
    </li>`);
  });

  // Мобильная шторка
  const mobile = [`<li><a href="${rel}news/">Новости</a></li>`];
  groups.forEach((g) => {
    const links = [];
    g.sections.forEach((s) => {
      const sr = linkFor(s, rel);
      links.push(`<li><a href="${sr.href}"${sr.external ? ' target="_blank" rel="noopener"' : ""}>${esc(s.title)}</a></li>`);
      const children = [];
      collectDescendants(s, children);
      children.forEach((c) => {
        const l = linkFor(c, rel);
        links.push(`<li><a href="${l.href}"${l.external ? ' target="_blank" rel="noopener"' : ""}>${esc(c.title)}</a></li>`);
      });
    });
    mobile.push(`<li><span class="drawer-nav__group">${esc(g.label)}</span><ul class="sub">${links.join("")}</ul></li>`);
  });
  mobile.push(`<li><a href="${rel}sitemap/">Карта сайта</a></li>`);

  return { desktop: desktop.join(""), mobile: mobile.join("") };
}

function headerHtml(rel, activeHref) {
  const t = navTreeHtml(rel, activeHref);
  return `${demoBannerHtml(rel)}
<header class="site-header">
  <div class="container site-header__bar">
    <a class="brand" href="${rel}index.html" aria-label="На главную">
      <span class="brand__crest">${crest}</span>
      <span class="brand__text">
        <span class="brand__name">Барышевский сельсовет</span>
        <span class="brand__sub">Новосибирский район · Новосибирская область</span>
      </span>
    </a>
    <div class="site-header__spacer"></div>
    <nav class="main-nav" aria-label="Основная навигация">
      <ul class="main-nav__list">${t.desktop}</ul>
    </nav>
    <div class="site-header__actions">
      <button class="icon-btn" id="searchOpen" aria-label="Открыть поиск" aria-haspopup="dialog">${I.search}</button>
      <button class="icon-btn" id="a11yOpen" aria-label="Настройки доступности">${I.eye}</button>
      <a class="btn btn--primary btn--sm" href="${esc(SITE.appeal)}" target="_blank" rel="noopener">Обращение</a>
      <button class="icon-btn" id="menuOpen" aria-label="Открыть меню" aria-expanded="false">${I.menu}</button>
    </div>
  </div>
</header>`;
}

function footerHtml(rel) {
  const address = contacts.address || "";
  const phone = contacts.phone || "";
  const email = contacts.email || "";
  const hours = contacts.receptionHours || "";
  return `<footer class="site-footer">
  <div class="container site-footer__grid">
    <div class="site-footer__brand">
      <a class="brand" href="${rel}index.html">
        <span class="brand__crest">${crest}</span>
        <span class="brand__text"><span class="brand__name">Барышевский сельсовет</span><span class="brand__sub">Новосибирский район · Новосибирская область</span></span>
      </a>
      <p class="muted" style="margin-top:1rem;max-width:30em;font-size:0.9rem;">Демонстрационная версия проекта модернизации. Официальный источник информации — <a href="${esc(SITE.official)}" rel="noopener">baryshevo.nso.ru</a>.</p>
    </div>
    <div>
      <h3>Разделы</h3>
      <ul>
        <li><a href="${rel}news/">Новости и объявления</a></li>
        <li><a href="${rel}documents/">Документы</a></li>
        <li><a href="${rel}sitemap/">Карта сайта</a></li>
        <li><a href="${rel}search/">Поиск</a></li>
        <li><a href="${esc(SITE.appeal)}" target="_blank" rel="noopener">Обращение граждан</a></li>
      </ul>
    </div>
    <div class="site-footer__contact">
      <h3>Контакты</h3>
      <p>${address ? I.pin + " " + esc(address) : ""}</p>
      <p>${phone ? I.phone + " " + esc(phone) : ""}</p>
      <p>${email ? I.mail + " " + esc(email) : ""}</p>
      <p>${hours ? I.clock + " " + esc(hours) : ""}</p>
    </div>
  </div>
  <div class="site-footer__bottom">
    <div class="container">
      <span>© ${new Date().getFullYear()} · Демонстрационный проект</span>
      <span>Ссылка на официальный сайт: <a href="${esc(SITE.official)}" rel="noopener">baryshevo.nso.ru</a></span>
    </div>
  </div>
</footer>`;
}

function overlaysHtml(rel) {
  return `
<div class="search-overlay" id="searchOverlay" role="dialog" aria-modal="true" aria-label="Поиск по сайту">
  <div class="search-overlay__box">
    <div class="search-overlay__bar">
      ${I.search}
      <input class="search-overlay__input" id="searchInput" type="search" placeholder="Поиск по разделам, новостям и документам…" autocomplete="off">
      <button class="icon-btn" id="searchClose" aria-label="Закрыть поиск">${I.close}</button>
    </div>
    <div class="search-overlay__results" id="searchResults"></div>
  </div>
</div>

<div class="drawer" id="siteDrawer" aria-hidden="true">
  <div class="drawer__scrim"></div>
  <div class="drawer__panel" role="dialog" aria-modal="true" aria-label="Меню">
    <div class="drawer__head">
      <strong>Меню</strong>
      <button class="icon-btn" id="menuClose" aria-label="Закрыть меню">${I.close}</button>
    </div>
    <div class="drawer__body">
      <ul class="drawer-nav">${navTreeHtml(rel, "").mobile}</ul>
      <div style="margin-top:1rem;">
        <a class="btn btn--primary" href="${esc(SITE.appeal)}" target="_blank" rel="noopener" style="width:100%;">Обращение в администрацию</a>
      </div>
    </div>
  </div>
</div>

<div class="a11y-panel" id="a11yPanel" role="dialog" aria-modal="true" aria-label="Настройки доступности">
  <div class="a11y-panel__head">
    <h2>Настройки доступности</h2>
    <button class="icon-btn" id="a11yClose" aria-label="Закрыть настройки">${I.close}</button>
  </div>
  <div class="a11y-panel__body">
    <div class="a11y-group">
      <h3>Размер шрифта</h3>
      <div class="a11y-seg" id="a11yFontSize">
        <button data-value="100" aria-pressed="true">А</button>
        <button data-value="120" aria-pressed="false">А+</button>
        <button data-value="140" aria-pressed="false">А++</button>
      </div>
    </div>
    <div class="a11y-group">
      <h3>Межстрочный интервал</h3>
      <div class="a11y-seg" id="a11yLineHeight">
        <button data-value="100" aria-pressed="true">Обычный</button>
        <button data-value="130" aria-pressed="false">Широкий</button>
        <button data-value="160" aria-pressed="false">Очень широкий</button>
      </div>
    </div>
    <div class="a11y-group">
      <h3>Контрастность</h3>
      <div class="a11y-seg" id="a11yContrast">
        <button data-value="normal" aria-pressed="true">Обычная</button>
        <button data-value="high" aria-pressed="false">Высокая</button>
      </div>
    </div>
    <div class="a11y-group">
      <h3>Дополнительно</h3>
      <div class="a11y-row"><span>Отключить анимацию</span><button class="btn btn--ghost btn--sm" id="a11yMotion" aria-pressed="false">Выкл</button></div>
      <div class="a11y-row"><span>Скрыть изображения</span><button class="btn btn--ghost btn--sm" id="a11yImages" aria-pressed="false">Выкл</button></div>
    </div>
    <button class="btn btn--ghost a11y-reset" id="a11yReset">Сбросить настройки</button>
  </div>
</div>`;
}

function shellHtml(rel, opts) {
  const { title, description, body, activeHref, breadcrumb: bc } = opts;
  const crumb = bc
    ? `<nav aria-label="Хлебные крошки"><ol class="breadcrumbs container">${bc}</ol></nav>`
    : "";
  return `${headHtml(rel, title, description)}
<body data-base="${rel}">
<a class="skip-link" href="#main">Перейти к содержанию</a>
${headerHtml(rel, activeHref)}
<main id="main">${body}</main>
${footerHtml(rel)}
${overlaysHtml(rel)}
<script src="${rel}assets/js/app.js"></script>
</body>
</html>`;
}

function breadcrumb(rel, items) {
  const parts = items.map((it, i) => {
    const last = i === items.length - 1;
    if (last) return `<li><span aria-current="page">${esc(it.label)}</span></li>`;
    return `<li><a href="${rel}${it.href}">${esc(it.label)}</a><span class="sep" aria-hidden="true">${I.chevronRight}</span></li>`;
  });
  return `<li><a href="${rel}index.html">${I.home}</a><span class="sep" aria-hidden="true">${I.chevronRight}</span></li>` + parts.join("");
}

function newsCard(rel, n, external) {
  const href = external ? esc(ORIGIN + n.url) : rel + "news/" + n.id + "/";
  const date = n.date ? `<span class="badge badge--neutral">${esc(fmtDateShort(n.date))}</span>` : "";
  const excerpt = n.bodyHtml ? stripTags(n.bodyHtml).slice(0, 140) : "";
  return `<article class="card news-card reveal">
    <div class="card__body">
      <div class="news-card__meta">${date}</div>
      <h3><a href="${href}"${external ? ' target="_blank" rel="noopener"' : ""}>${esc(n.title)}</a></h3>
      ${excerpt ? `<p>${esc(excerpt)}…</p>` : ""}
    </div>
  </article>`;
}

function serviceCard(rel, title, href, external, ic) {
  return `<a class="card service-card" href="${external ? esc(href) : rel + href}"${external ? ' target="_blank" rel="noopener"' : ""}>
    <span class="service-card__icon">${icon(ic)}</span>
    <h3>${esc(title)}</h3>
    <span class="arrow">Перейти ${I.arrowRight}${external ? " " + I.external : ""}</span>
  </a>`;
}

/* ------------------------------------------------------------
   СТРАНИЦЫ
   ------------------------------------------------------------ */
async function writePage(filePath, html) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, html, "utf8");
}

/* --- Главная --- */
function buildHome() {
  const rel = "";
  const latestNews = news.slice(0, 6);
  const quick = [
    { title: "Подать обращение", href: SITE.appeal, external: true, ic: "mail" },
    { title: "Порядок и время приёма", href: "sections/15/", external: false, ic: "clock" },
    { title: "Документы и правовая база", href: "documents/", external: false, ic: "scale" },
    { title: "Новости и объявления", href: "news/", external: false, ic: "news" },
  ];

  const newsCards = latestNews.map((n) => newsCard(rel, n, !n.bodyHtml)).join("");
  const sectionCards = PRIMARY_GROUPS.map((g) => {
    const first = findSection(g.keys[0]);
    const fr = linkFor(first, rel);
    return serviceCard(rel, g.label, fr.href, fr.external, g.icon);
  }).join("");

  const phone = contacts.phone || "";
  const address = contacts.address || "";
  const email = contacts.email || "";
  const hours = contacts.receptionHours || "";
  const social = (contacts.social || []).map((s) => `<a class="btn btn--ghost btn--sm" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)} ${I.external}</a>`).join(" ");

  const body = `
<section class="hero">
  <div class="container hero__grid">
    <div>
      <span class="hero__eyebrow">Муниципальный сайт нового поколения</span>
      <h1>Барышевский сельсовет</h1>
      <p class="hero__lead">Удобный доступ к документам, новостям и услугам администрации Барышевского сельсовета Новосибирского района Новосибирской области.</p>
      <div class="hero__actions">
        <a class="btn btn--light" href="${esc(SITE.appeal)}" target="_blank" rel="noopener">Обращение в администрацию ${I.arrowRight}</a>
        <a class="btn btn--ghost" href="#sections" style="color:#fff;border-color:rgba(255,255,255,.4);">Разделы сайта</a>
      </div>
    </div>
    <div class="hero__quick">
      <div class="hero-card">
        <div class="hero-card__title">${I.shield} Быстрый доступ</div>
        <div class="hero-card__list">
          ${quick.map((q) => `<a href="${q.external ? esc(q.href) : rel + q.href}"${q.external ? ' target="_blank" rel="noopener"' : ""}>${icon(q.ic)}${esc(q.title)}</a>`).join("")}
        </div>
      </div>
    </div>
  </div>
</section>

<section class="section" id="sections">
  <div class="container">
    <div class="section-head">
      <span class="section-head__eyebrow">Информация</span>
      <h2>Основные разделы</h2>
      <p class="section-head__sub">Все сведения и документы администрации — в понятной структуре.</p>
    </div>
    <div class="service-grid">${sectionCards}</div>
  </div>
</section>

<section class="section" style="background:var(--surface);border-block:1px solid var(--border);">
  <div class="container">
    <div class="section-head section-head--split">
      <div>
        <span class="section-head__eyebrow">Актуально</span>
        <h2>Новости и объявления</h2>
      </div>
      <a class="btn btn--ghost btn--sm" href="news/">Все новости ${I.arrowRight}</a>
    </div>
    <div class="news-grid">${newsCards || '<p class="muted">Новости загружаются из официального источника.</p>'}</div>
  </div>
</section>

<section class="section">
  <div class="container">
    <div style="display:grid;gap:2rem;" class="page--with-aside">
      <div>
        <div class="section-head">
          <span class="section-head__eyebrow">Администрация</span>
          <h2>Связаться с нами</h2>
        </div>
        <div class="prose" style="max-width:44em;">
          <p style="display:flex;align-items:flex-start;gap:.6rem;">${I.pin} ${esc(address || "Новосибирская область, Новосибирский район, село Барышево")}</p>
          ${phone ? `<p style="display:flex;align-items:center;gap:.6rem;">${I.phone} <a href="tel:${esc(phone.replace(/\s/g, ""))}">${esc(phone)}</a></p>` : ""}
          ${email ? `<p style="display:flex;align-items:center;gap:.6rem;">${I.mail} <a href="mailto:${esc(email)}">${esc(email)}</a></p>` : ""}
          ${hours ? `<p style="display:flex;align-items:flex-start;gap:.6rem;">${I.clock} ${esc(hours)}</p>` : ""}
          ${social ? `<p style="display:flex;gap:.5rem;flex-wrap:wrap;">${social}</p>` : ""}
          <p><a class="btn btn--primary" href="${esc(SITE.official)}" target="_blank" rel="noopener">Открыть официальный сайт ${I.external}</a></p>
        </div>
      </div>
      <aside>
        <div class="aside-card">
          <div class="aside-card__title">Популярное</div>
          <ul>
            <li><a href="sections/15/">${I.chevronRight} Порядок и время приёма граждан</a></li>
            <li><a href="documents/">${I.chevronRight} Документы и правовая база</a></li>
            <li><a href="${esc(SITE.appeal)}" target="_blank" rel="noopener">${I.chevronRight} Электронное обращение</a></li>
            <li><a href="news/">${I.chevronRight} Новости и объявления</a></li>
          </ul>
        </div>
      </aside>
    </div>
  </div>
</section>`;

  return shellHtml(rel, {
    title: SITE.name + " · " + SITE.sub,
    description: "Демонстрационная версия современного сайта администрации Барышевского сельсовета Новосибирского района Новосибирской области.",
    body,
    activeHref: "index.html",
  });
}

/* --- Раздел (перенесённая страница) --- */
function buildSection(id) {
  const rel = "../../";
  const page = keyPages.get(id);
  const title = page.title || ("Раздел " + id);
  const bodyHtml = fixBodyUrls(page.bodyHtml || "");
  const lead = page.lead || "";
  const body = `
<div class="container section" style="padding-top:2.5rem;">
  ${breadcrumb(rel, [{ label: "Разделы", href: "index.html" }, { label: title, href: "sections/" + id + "/" }])}
  <article class="page">
    <h1 class="page__title">${esc(title)}</h1>
    ${lead ? `<p class="page__lead">${esc(lead)}</p>` : ""}
    <div class="prose">${bodyHtml}</div>
    <p style="margin-top:2rem;">
      <a class="btn btn--ghost btn--sm" href="${esc(ORIGIN + "/page/" + id)}" target="_blank" rel="noopener">Открыть первоисточник ${I.external}</a>
    </p>
  </article>
</div>`;
  return shellHtml(rel, {
    title: title + " · " + SITE.name,
    description: lead || title,
    body,
    activeHref: "sections/" + id + "/",
  });
}

/* --- Новости (архив) --- */
function buildNewsList() {
  const rel = "../";
  const items = news.map((n) => newsCard(rel, n, !n.bodyHtml)).join("");
  const body = `
<div class="container section" style="padding-top:2.5rem;">
  ${breadcrumb(rel, [{ label: "Новости", href: "news/" }])}
  <div class="section-head" style="max-width:none;">
    <span class="section-head__eyebrow">Хроника</span>
    <h1 class="page__title" style="margin-bottom:.3em;">Новости и объявления</h1>
    <p class="section-head__sub">Последние материалы администрации. Полный архив — на официальном сайте.</p>
  </div>
  <div class="news-grid">${items || '<p class="muted">Список новостей загружается.</p>'}</div>
  <p style="margin-top:2rem;"><a class="btn btn--ghost btn--sm" href="${esc(ORIGIN + "/news")}" target="_blank" rel="noopener">Архив новостей на официальном сайте ${I.external}</a></p>
</div>`;
  return shellHtml(rel, {
    title: "Новости и объявления · " + SITE.name,
    description: "Новости и объявления администрации Барышевского сельсовета.",
    body,
    activeHref: "news/",
  });
}

/* --- Новость (детально) --- */
function buildNewsItem(n) {
  const rel = "../../";
  const body = `
<div class="container container--narrow section" style="padding-top:2.5rem;">
  ${breadcrumb(rel, [{ label: "Новости", href: "news/" }, { label: n.title, href: "news/" + n.id + "/" }])}
  <article>
    <div class="news-card__meta" style="margin-bottom:1rem;">${n.date ? `<span class="badge badge--brand">${esc(fmtDate(n.date))}</span>` : ""}</div>
    <h1 class="page__title">${esc(n.title)}</h1>
    <div class="prose">${n.bodyHtml || ""}</div>
    <p style="margin-top:2rem;">
      <a class="btn btn--ghost btn--sm" href="${esc(ORIGIN + n.url)}" target="_blank" rel="noopener">Открыть первоисточник ${I.external}</a>
    </p>
  </article>
</div>`;
  return shellHtml(rel, {
    title: n.title + " · " + SITE.name,
    description: stripTags(n.bodyHtml).slice(0, 160),
    body,
    activeHref: "news/" + n.id + "/",
  });
}

/* --- Документы --- */
function buildDocuments() {
  const rel = "../";
  const typeLabel = { "постановление": "Постановление", "распоряжение": "Распоряжение", "решение": "Решение", "проект": "Проект", "торги": "Торги", "конкурс": "Конкурс", "форма": "Форма", "иное": "Иное" };
  const rows = documents.map((d) => {
    const meta = [d.number, d.date ? fmtDate(d.date) : ""].filter(Boolean).join(" · ");
    const ext = (d.url || "").match(/\.(pdf|doc|docx|xls|xlsx|zip|rar|rtf)$/i);
    return `<li>
      <a href="${esc(normalizeUrl(d.url || ""))}" target="_blank" rel="noopener">
        <span class="doc-list__icon">${I.doc}</span>
        <span>
          <span class="doc-list__title">${esc(d.title)}${ext ? `<span class="doc-list__ext">${ext[1]}</span>` : ""}</span>
          <span class="doc-list__meta">${esc(typeLabel[d.type] || "Документ")}${meta ? " · " + esc(meta) : ""}</span>
        </span>
      </a>
    </li>`;
  }).join("");
  const body = `
<div class="container section" style="padding-top:2.5rem;">
  ${breadcrumb(rel, [{ label: "Документы", href: "documents/" }])}
  <div class="section-head" style="max-width:none;">
    <span class="section-head__eyebrow">Правовая база</span>
    <h1 class="page__title" style="margin-bottom:.3em;">Документы</h1>
    <p class="section-head__sub">Нормативно-правовые акты, постановления, решения и торги. Полный реестр — на официальном сайте.</p>
  </div>
  <div class="card" style="overflow:hidden;">
    <ul class="doc-list">${rows || '<li style="padding:1.5rem;">Список документов загружается.</li>'}</ul>
  </div>
  <p style="margin-top:2rem;"><a class="btn btn--ghost btn--sm" href="${esc(ORIGIN + "/page/73")}" target="_blank" rel="noopener">Правовая база на официальном сайте ${I.external}</a></p>
</div>`;
  return shellHtml(rel, {
    title: "Документы · " + SITE.name,
    description: "Документы и нормативно-правовые акты Барышевского сельсовета.",
    body,
    activeHref: "documents/",
  });
}

/* --- Поиск --- */
function buildSearch() {
  const rel = "../";
  const body = `
<div class="container container--narrow section" style="padding-top:2.5rem;">
  ${breadcrumb(rel, [{ label: "Поиск", href: "search/" }])}
  <h1 class="page__title">Поиск по сайту</h1>
  <p class="page__lead">Полнотекстовый поиск по перенесённым разделам, новостям и документам.</p>
  <form class="search-form" id="pageSearchForm" role="search">
    ${I.search}
    <input id="pageSearchInput" type="search" placeholder="Например: постановление, дороги, приём…" autocomplete="off">
    <button class="btn btn--primary" type="submit">Найти</button>
  </form>
  <div id="pageSearchResults" style="margin-top:1.5rem;"></div>
</div>`;
  return shellHtml(rel, {
    title: "Поиск · " + SITE.name,
    description: "Поиск по сайту Барышевского сельсовета.",
    body,
    activeHref: "search/",
  });
}

/* --- Карта сайта --- */
function buildSitemapPage() {
  const rel = "../";
  const cards = (nav.sections || []).map((s) => {
    const sr = linkFor(s, rel);
    const children = [];
    collectDescendants(s, children);
    const childLinks = children.map((c) => {
      const l = linkFor(c, rel);
      return `<li><a href="${l.href}"${l.external ? ' target="_blank" rel="noopener"' : ""}>${esc(c.title)}${l.external ? " " + I.external : ""}</a></li>`;
    }).join("");
    return `<div class="aside-card">
      <h3 class="aside-card__title">${esc(s.title)}</h3>
      <ul>
        <li><a href="${sr.href}"${sr.external ? ' target="_blank" rel="noopener"' : ""}><strong>${esc(s.title)}</strong>${sr.external ? " " + I.external : ""}</a></li>
        ${childLinks}
      </ul>
    </div>`;
  }).join("");
  const body = `
<div class="container section" style="padding-top:2.5rem;">
  ${breadcrumb(rel, [{ label: "Карта сайта", href: "sitemap/" }])}
  <h1 class="page__title">Карта сайта</h1>
  <p class="page__lead">Полная информационная структура. Разделы, текст которых перенесён полностью, открываются на этом сайте; остальные — на официальном сайте.</p>
  <div style="display:grid;gap:1rem;">${cards}</div>
</div>`;
  return shellHtml(rel, {
    title: "Карта сайта · " + SITE.name,
    description: "Карта сайта Барышевского сельсовета.",
    body,
    activeHref: "sitemap/",
  });
}

/* --- 404 --- */
function build404() {
  const rel = "";
  const body = `
<div class="container container--narrow section text-center" style="padding-block:5rem;">
  <h1 style="font-size:4rem;margin-bottom:.2em;">404</h1>
  <p class="page__lead">Страница не найдена.</p>
  <p><a class="btn btn--primary" href="index.html">На главную ${I.arrowRight}</a></p>
</div>`;
  return shellHtml(rel, {
    title: "Страница не найдена · " + SITE.name,
    body,
    activeHref: "",
  });
}

/* ------------------------------------------------------------
   Поисковый индекс
   ------------------------------------------------------------ */
function buildSearchIndex() {
  const items = [];
  (nav.sections || []).forEach((s) => {
    items.push({ type: "section", title: s.title, url: linkFor(s, "").external ? linkFor(s, "").href : linkFor(s, "").href, text: "", external: linkFor(s, "").external });
    const children = [];
    collectDescendants(s, children);
    children.forEach((c) => {
      const l = linkFor(c, "");
      items.push({ type: "section", title: c.title, url: l.href, text: "", external: l.external });
    });
  });
  keyPages.forEach((p, id) => {
    items.push({ type: "page", title: p.title, url: "sections/" + id + "/", text: stripTags(p.bodyHtml), external: false });
  });
  news.forEach((n) => {
    items.push({ type: "news", title: n.title, url: n.bodyHtml ? "news/" + n.id + "/" : (ORIGIN + n.url), text: stripTags(n.bodyHtml), external: !n.bodyHtml });
  });
  documents.forEach((d) => {
    items.push({ type: "document", title: d.title, url: normalizeUrl(d.url || ""), text: (d.number || "") + " " + (d.type || ""), external: true });
  });
  return { items };
}

/* ------------------------------------------------------------
   sitemap.xml и robots.txt
   ------------------------------------------------------------ */
function buildSitemapXml() {
  const urls = ["index.html", "news/", "documents/", "search/", "sitemap/"];
  keyPages.forEach((p, id) => urls.push("sections/" + id + "/"));
  news.filter((n) => n.bodyHtml).forEach((n) => urls.push("news/" + n.id + "/"));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE.baseUrl}${u}</loc></url>`).join("\n")}
</urlset>`;
  return xml;
}

const robots = `User-agent: *
Disallow: /

# Демонстрационная версия исключена из индексации (требование проекта).
`;

/* ------------------------------------------------------------
   Сборка
   ------------------------------------------------------------ */
async function main() {
  await rm(DIST, { recursive: true, force: true });
  await mkdir(DIST, { recursive: true });

  await copyDir(ASSETS, path.join(DIST, "assets"));

  await writePage(path.join(DIST, "index.html"), buildHome());
  await writePage(path.join(DIST, "news", "index.html"), buildNewsList());
  await writePage(path.join(DIST, "documents", "index.html"), buildDocuments());
  await writePage(path.join(DIST, "search", "index.html"), buildSearch());
  await writePage(path.join(DIST, "sitemap", "index.html"), buildSitemapPage());
  await writePage(path.join(DIST, "404.html"), build404());

  for (const id of keyPages.keys()) {
    await writePage(path.join(DIST, "sections", id, "index.html"), buildSection(id));
  }
  for (const n of news) {
    if (n.bodyHtml) await writePage(path.join(DIST, "news", n.id, "index.html"), buildNewsItem(n));
  }

  await mkdir(path.join(DIST, "assets", "data"), { recursive: true });
  await writeFile(path.join(DIST, "assets", "data", "search-index.json"), JSON.stringify(buildSearchIndex()), "utf8");

  await writeFile(path.join(DIST, "robots.txt"), robots, "utf8");
  await writeFile(path.join(DIST, "sitemap.xml"), buildSitemapXml(), "utf8");
  await writeFile(path.join(DIST, ".nojekyll"), "", "utf8");

  const rendered = keyPages.size;
  const renderedNews = news.filter((n) => n.bodyHtml).length;
  console.log(`Готово: docs/`);
  console.log(`  разделов отрисовано: ${rendered} (остальные — ссылки на оригинал)`);
  console.log(`  новостей в архиве: ${news.length} (полный текст: ${renderedNews})`);
  console.log(`  документов: ${documents.length}`);
}

async function copyDir(from, to) {
  await mkdir(to, { recursive: true });
  const entries = await readdir(from, { withFileTypes: true });
  for (const e of entries) {
    const s = path.join(from, e.name);
    const d = path.join(to, e.name);
    if (e.isDirectory()) await copyDir(s, d);
    else await copyFile(s, d);
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
