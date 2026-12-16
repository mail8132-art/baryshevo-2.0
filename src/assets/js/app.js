/* ============================================================
   БАРЫШЕВО 2.0 — Клиентский JavaScript
   Навигация, поиск, панель доступности (прогрессивное улучшение)
   ============================================================ */
(function () {
  "use strict";

  var A11Y_KEY = "baryshevo2-a11y";
  var REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var BASE = document.body.getAttribute("data-base") || "";

  /* ----------------------------------------------------------
     Хранилище настроек доступности
     ---------------------------------------------------------- */
  function loadA11y() {
    try {
      return JSON.parse(localStorage.getItem(A11Y_KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  function saveA11y(settings) {
    try {
      localStorage.setItem(A11Y_KEY, JSON.stringify(settings));
    } catch (e) {}
  }

  var a11y = {
    fontSize: 100,
    lineHeight: 100,
    contrast: "normal",
    reduceMotion: REDUCED_MOTION,
    hideImages: false,
  };
  Object.assign(a11y, loadA11y());

  function applyA11y() {
    var root = document.documentElement;
    var scale = a11y.fontSize / 100;
    root.style.setProperty("--fs-scale", String(scale));
    root.style.setProperty("--line-scale", String(a11y.lineHeight / 100));
    root.setAttribute("data-a11y-contrast", a11y.contrast);
    root.setAttribute("data-reduce-motion", a11y.reduceMotion ? "true" : "false");
    root.setAttribute("data-hide-images", a11y.hideImages ? "true" : "false");
    document.body.classList.toggle("motion-reduced", a11y.reduceMotion);
  }

  /* ----------------------------------------------------------
     Мобильное меню (шторка)
     ---------------------------------------------------------- */
  var drawer = document.getElementById("siteDrawer");
  var menuOpenBtn = document.getElementById("menuOpen");
  var menuCloseBtn = document.getElementById("menuClose");
  var drawerScrim = drawer ? drawer.querySelector(".drawer__scrim") : null;

  function setDrawer(open) {
    if (!drawer) return;
    drawer.classList.toggle("is-open", open);
    document.body.style.overflow = open ? "hidden" : "";
    if (menuOpenBtn) menuOpenBtn.setAttribute("aria-expanded", String(open));
    if (open && menuCloseBtn) menuCloseBtn.focus();
  }
  if (menuOpenBtn) menuOpenBtn.addEventListener("click", function () { setDrawer(true); });
  if (menuCloseBtn) menuCloseBtn.addEventListener("click", function () { setDrawer(false); });
  if (drawerScrim) drawerScrim.addEventListener("click", function () { setDrawer(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { setDrawer(false); closeSearch(); closeA11y(); }
  });

  /* ----------------------------------------------------------
     Поиск
     ---------------------------------------------------------- */
  var searchOverlay = document.getElementById("searchOverlay");
  var searchOpenBtn = document.getElementById("searchOpen");
  var searchCloseBtn = document.getElementById("searchClose");
  var searchInput = document.getElementById("searchInput");
  var searchResults = document.getElementById("searchResults");

  var searchIndex = null;
  var searchIndexPromise = fetchSearchIndex();

  function fetchSearchIndex() {
    return fetch(BASE + "assets/data/search-index.json")
      .then(function (r) { return r.json(); })
      .then(function (d) { searchIndex = d; })
      .catch(function () { searchIndex = { items: [] }; });
  }

  function normalize(s) {
    return (s || "").toLowerCase().replace(/ё/g, "е");
  }

  function tokenize(s) {
    return normalize(s).split(/[^\p{L}\p{N}]+/u).filter(function (t) { return t.length > 1; });
  }

  function search(query) {
    if (!searchIndex) return [];
    var q = normalize(query);
    var tokens = tokenize(query);
    var scored = [];
    searchIndex.items.forEach(function (item) {
      var title = normalize(item.title);
      var text = normalize(item.text || "");
      var hay = title + " " + text;
      if (!q) return;
      var score = 0;
      if (title.indexOf(q) !== -1) score += 100;
      if (title === q) score += 200;
      if (hay.indexOf(q) !== -1) score += 30;
      tokens.forEach(function (t) {
        if (title.indexOf(t) !== -1) score += 20;
        else if (text.indexOf(t) !== -1) score += 6;
      });
      if (score > 0) scored.push({ item: item, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 30).map(function (x) { return x.item; });
  }

  function typeLabel(type) {
    switch (type) {
      case "news": return "Новость";
      case "document": return "Документ";
      case "section": return "Раздел";
      default: return "Страница";
    }
  }

  function renderResults(query) {
    if (!searchResults) return;
    var results = search(query);
    if (!query) {
      searchResults.innerHTML = '<div class="search-empty">Введите запрос, чтобы найти разделы, новости и документы.</div>';
      return;
    }
    if (results.length === 0) {
      searchResults.innerHTML = '<div class="search-empty">По запросу «' + escapeHtml(query) + '» ничего не найдено.</div>';
      return;
    }
    searchResults.innerHTML = results.map(function (item) {
      var href = item.external ? item.url : BASE + item.url;
      return '<a class="search-hit" href="' + escapeAttr(href) + '"' +
        (item.external ? ' target="_blank" rel="noopener"' : '') + '>' +
        '<div class="search-hit__type">' + typeLabel(item.type) + "</div>" +
        '<div class="search-hit__title">' + escapeHtml(item.title) + "</div>" +
        '<div class="search-hit__excerpt">' + escapeHtml(trimExcerpt(item.text)) + "</div>" +
        "</a>";
    }).join("");
  }

  function trimExcerpt(text) {
    var t = (text || "").replace(/\s+/g, " ").trim();
    return t.length > 160 ? t.slice(0, 160) + "…" : t;
  }

  function openSearch() {
    if (!searchOverlay) return;
    searchOverlay.classList.add("is-open");
    document.body.style.overflow = "hidden";
    searchIndexPromise.then(function () {
      if (searchInput) searchInput.focus();
    });
  }
  function closeSearch() {
    if (!searchOverlay) return;
    searchOverlay.classList.remove("is-open");
    document.body.style.overflow = "";
  }
  if (searchOpenBtn) searchOpenBtn.addEventListener("click", openSearch);
  if (searchCloseBtn) searchCloseBtn.addEventListener("click", closeSearch);
  if (searchInput) {
    searchInput.addEventListener("input", function () { renderResults(searchInput.value); });
  }
  if (searchOverlay) {
    searchOverlay.addEventListener("click", function (e) {
      if (e.target === searchOverlay) closeSearch();
    });
  }

  // Полная страница поиска
  var pageSearchForm = document.getElementById("pageSearchForm");
  var pageSearchInput = document.getElementById("pageSearchInput");
  var pageSearchResults = document.getElementById("pageSearchResults");
  if (pageSearchForm && pageSearchInput && pageSearchResults) {
    searchIndexPromise.then(function () {
      pageSearchForm.addEventListener("submit", function (e) {
        e.preventDefault();
        renderTo(pageSearchInput.value, pageSearchResults);
      });
    });
  }
  function renderTo(query, el) {
    if (!searchIndex) return;
    var results = search(query);
    if (!query) {
      el.innerHTML = '<p class="muted">Введите запрос.</p>';
      return;
    }
    if (results.length === 0) {
      el.innerHTML = '<p class="muted">По запросу «' + escapeHtml(query) + '» ничего не найдено.</p>';
      return;
    }
    el.innerHTML = '<p class="muted">Найдено: ' + results.length + "</p>" + results.map(function (item) {
      var href = item.external ? item.url : BASE + item.url;
      return '<a class="search-hit" href="' + escapeAttr(href) + '"' +
        (item.external ? ' target="_blank" rel="noopener"' : '') + '>' +
        '<div class="search-hit__type">' + typeLabel(item.type) + "</div>" +
        '<div class="search-hit__title">' + escapeHtml(item.title) + "</div>" +
        '<div class="search-hit__excerpt">' + escapeHtml(trimExcerpt(item.text)) + "</div></a>";
    }).join("");
  }

  /* ----------------------------------------------------------
     Панель доступности
     ---------------------------------------------------------- */
  var a11yPanel = document.getElementById("a11yPanel");
  var a11yOpenBtn = document.getElementById("a11yOpen");
  var a11yCloseBtn = document.getElementById("a11yClose");

  function closeA11y() {
    if (!a11yPanel) return;
    a11yPanel.classList.remove("is-open");
  }
  function openA11y() {
    if (!a11yPanel) return;
    a11yPanel.classList.add("is-open");
  }
  if (a11yOpenBtn) a11yOpenBtn.addEventListener("click", openA11y);
  if (a11yCloseBtn) a11yCloseBtn.addEventListener("click", closeA11y);

  // Кнопки-сегменты
  function wireA11yButtons(containerId, key, parse) {
    var box = document.getElementById(containerId);
    if (!box) return;
    box.querySelectorAll("button[data-value]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = parse ? parse(btn.getAttribute("data-value")) : btn.getAttribute("data-value");
        a11y[key] = val;
        syncA11yUI();
        applyA11y();
        saveA11y(a11y);
      });
    });
  }
  wireA11yButtons("a11yFontSize", "fontSize", parseInt);
  wireA11yButtons("a11yLineHeight", "lineHeight", parseInt);
  wireA11yButtons("a11yContrast", "contrast", null);

  var a11yMotionBtn = document.getElementById("a11yMotion");
  if (a11yMotionBtn) {
    a11yMotionBtn.addEventListener("click", function () {
      a11y.reduceMotion = !a11y.reduceMotion;
      syncA11yUI();
      applyA11y();
      saveA11y(a11y);
    });
  }
  var a11yImagesBtn = document.getElementById("a11yImages");
  if (a11yImagesBtn) {
    a11yImagesBtn.addEventListener("click", function () {
      a11y.hideImages = !a11y.hideImages;
      syncA11yUI();
      applyA11y();
      saveA11y(a11y);
    });
  }
  var a11yResetBtn = document.getElementById("a11yReset");
  if (a11yResetBtn) {
    a11yResetBtn.addEventListener("click", function () {
      a11y = {
        fontSize: 100,
        lineHeight: 100,
        contrast: "normal",
        reduceMotion: REDUCED_MOTION,
        hideImages: false,
      };
      saveA11y(a11y);
      syncA11yUI();
      applyA11y();
    });
  }

  function syncA11yUI() {
    function setGroup(id, value) {
      var box = document.getElementById(id);
      if (!box) return;
      box.querySelectorAll("button[data-value]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(String(btn.getAttribute("data-value")) === String(value)));
      });
    }
    setGroup("a11yFontSize", a11y.fontSize);
    setGroup("a11yLineHeight", a11y.lineHeight);
    setGroup("a11yContrast", a11y.contrast);
    if (a11yMotionBtn) a11yMotionBtn.setAttribute("aria-pressed", String(a11y.reduceMotion));
    if (a11yImagesBtn) a11yImagesBtn.setAttribute("aria-pressed", String(a11y.hideImages));
  }

  /* ----------------------------------------------------------
     Утилиты экранирования
     ---------------------------------------------------------- */
  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function escapeAttr(s) {
    return escapeHtml(s);
  }

  /* ----------------------------------------------------------
     Инициализация
     ---------------------------------------------------------- */
  syncA11yUI();
  applyA11y();
})();
