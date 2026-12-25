function getDataUrl() {
  return new URL("assets/data/overview.json", document.baseURI);
}

const FALLBACK = {
  hero: {
    eyebrow: "Мониторинг сельхозземель · Sentinel-2 / NDVI · сезон 2025",
    title: "Азовский район под спутниковым наблюдением",
    lead: "Платформа объединяет NDVI-композиты, маску сельхозземель OSM, агрометеорологию, алерты, отчётность и данные об урожайности 2024 года.",
    ctaPrimary: { label: "Открыть карту", href: "#map" },
    ctaSecondary: { label: "Смотреть аналитику", href: "#analytics" },
    badges: ["6 месяцев наблюдений", "20 м разрешение", "1 890 контуров OSM"],
    image: { src: "assets/img/map_ndvi_2025-09.png", alt: "Карта NDVI Азовского района" },
    chips: [
      { label: "NDVI июнь 2025", value: "0,454", tone: "green" },
      { label: "Валидная площадь", value: "240 160 га", tone: "blue" },
      { label: "Доля валидных пикселей", value: "83,9%", tone: "amber" }
    ]
  },
  stats: [
    { value: 6, suffix: "", label: "месяцев наблюдений", detail: "апрель — сентябрь 2025", decimals: 0 },
    { value: 240160, suffix: " га", label: "валидной площади", detail: "дистриктная маска, Sentinel-2", decimals: 0, group: true },
    { value: 138773, suffix: " га", label: "сельхозземель OSM", detail: "48,5% площади района", decimals: 0, group: true },
    { value: 1890, suffix: "", label: "контуров OSM", detail: "farmland / orchard / vineyard", decimals: 0, group: true },
    { value: 43, suffix: "", label: "муниципальных района", detail: "в базе урожайности Ростовской обл. 2024", decimals: 0 },
    { value: 40.1, suffix: " ц/га", label: "Азовский район, 2024", detail: "зерновые и зернобобовые (без кукурузы)", decimals: 1, decimalSep: "," }
  ],
  featuresTitle: "Основные разделы",
  featuresLead: "От спутникового снимка до управленческого вывода — каждый раздел отвечает на конкретный вопрос.",
  features: [
    { icon: "map", title: "Спутниковая карта NDVI", text: "Интерактивная карта района с NDVI-слоями по месяцам сезона 2025 и контурами сельхозземель.", href: "#map", linkLabel: "Открыть карту" },
    { icon: "chart", title: "Сезонная аналитика", text: "Динамика NDVI за 6 месяцев, сравнение дистрикта и маски cropland, контекст погоды сезона.", href: "#analytics", linkLabel: "Смотреть аналитику" },
    { icon: "alert", title: "Погодные алерты", text: "Зафиксированные эпизоды жарового стресса и засухи в сезон 2025 года с датами и порогами.", href: "#alerts", linkLabel: "Перейти к алертам" },
    { icon: "yield", title: "Урожайность и отчётность", text: "Статистика Росстата по 43 районам области за 2024 год и сводный отчёт по Азовскому району.", href: "#yields", linkLabel: "Смотреть данные" }
  ],
  note: {
    title: "Как читать данные",
    text: "NDVI — вегетационный индекс, а не прямая мера урожайности. Пространственные слои в демо-версии — визуализация Sentinel-2 L2A (20 м); показатели рассчитаны по данным платформы. Маска cropland основана на OpenStreetMap (не кадастр, полнота разметки может варьироваться)."
  },
  sourceLine: "Источники: Sentinel-2 L2A / Copernicus, OpenStreetMap, Open-Meteo ERA5, Росстат (2024)."
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function iconSvg(name) {
  const icons = {
    map: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5 9 4l6 2.5 6-2.5v13L15 19.5 9 17 3 19.5z"/><path d="M9 4v13"/><path d="M15 6.5V19.5"/><circle cx="12" cy="10" r="1.5" fill="currentColor" stroke="none"/></svg>',
    chart: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19h16"/><path d="M7 16V9"/><path d="M12 16V5"/><path d="M17 16v-7"/><path d="M6 9l6-5 5 4"/></svg>',
    alert: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 20.5 18a1 1 0 0 1-.87 1.5H4.37a1 1 0 0 1-.87-1.5L12 3z"/><path d="M12 9v4"/><circle cx="12" cy="15.5" r="0.9" fill="currentColor" stroke="none"/></svg>',
    yield: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21V10"/><path d="M12 10c-2.5 0-4.5-2-4.5-4.5C7.5 3 9.5 2 12 2c0 2.5-1 5-4.5 6.5"/><path d="M12 13c2.8 0 5-2.2 5-5 0-2.2-1.8-3.5-4.2-3.8"/><path d="M5 21h14"/><path d="M7 17c1.2-1.8 3-2.8 5-2.8s3.8 1 5 2.8"/></svg>'
  };
  return icons[name] || icons.map;
}

function formatNumber(value, decimals, decimalSep, group) {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? "");
  const fixed = num.toFixed(decimals);
  let [intPart, fracPart] = fixed.split(".");
  if (group) {
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }
  if (decimals > 0 && fracPart) {
    return intPart + (decimalSep || ",") + fracPart;
  }
  return intPart;
}

function buildHero(data) {
  const hero = data.hero || FALLBACK.hero;
  const badges = (hero.badges || []).map((b) => `<span class="ov-badge">${escapeHtml(b)}</span>`).join("");
  const chips = (hero.chips || []).map((c) => `
        <div class="ov-chip ov-chip--${escapeHtml(c.tone || "green")}">
          <span class="ov-chip__label">${escapeHtml(c.label)}</span>
          <span class="ov-chip__value">${escapeHtml(c.value)}</span>
        </div>`).join("");

  return `
  <div class="ov-hero">
    <div class="ov-hero__bg" aria-hidden="true">
      <div class="ov-hero__grid"></div>
      <div class="ov-hero__orb ov-hero__orb--a"></div>
      <div class="ov-hero__orb ov-hero__orb--b"></div>
      <svg class="ov-hero__rings" viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg">
        <circle cx="300" cy="300" r="120" fill="none" stroke="rgba(166,217,106,0.18)" stroke-width="1"/>
        <circle cx="300" cy="300" r="200" fill="none" stroke="rgba(166,217,106,0.12)" stroke-width="1"/>
        <circle cx="300" cy="300" r="280" fill="none" stroke="rgba(166,217,106,0.08)" stroke-width="1"/>
        <circle cx="300" cy="300" r="5" fill="#a6d96a" opacity="0.9"/>
        <circle cx="420" cy="180" r="4" fill="#7fd3b1" opacity="0.8"/>
        <circle cx="160" cy="400" r="3" fill="#f2c879" opacity="0.7"/>
        <path d="M300 100 L300 500 M100 300 L500 300" stroke="rgba(166,217,106,0.07)" stroke-width="1"/>
      </svg>
    </div>
    <div class="container ov-hero__inner">
      <div class="ov-hero__copy">
        <p class="ov-eyebrow">
          <span class="ov-eyebrow__dot" aria-hidden="true"></span>
          ${escapeHtml(hero.eyebrow)}
        </p>
        <h1 class="ov-title">${escapeHtml(hero.title)}</h1>
        <p class="ov-lead">${escapeHtml(hero.lead)}</p>
        <div class="ov-actions">
          <a class="btn btn-primary ov-btn" href="${escapeHtml(hero.ctaPrimary?.href || "#map")}">
            <span>${escapeHtml(hero.ctaPrimary?.label || "Открыть карту")}</span>
            <svg class="ov-btn__arrow" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
          </a>
          <a class="btn btn-ghost ov-btn ov-btn--ghost" href="${escapeHtml(hero.ctaSecondary?.href || "#analytics")}">
            <span>${escapeHtml(hero.ctaSecondary?.label || "Смотреть аналитику")}</span>
          </a>
        </div>
        <div class="ov-badges" aria-label="Ключевые параметры">
          ${badges}
        </div>
      </div>

      <div class="ov-hero__visual">
        <div class="ov-frame">
          <div class="ov-frame__top">
            <div class="ov-frame__dots" aria-hidden="true">
              <span></span><span></span><span></span>
            </div>
            <div class="ov-frame__title">
              <span class="ov-frame__title-dot" aria-hidden="true"></span>
              NDVI · Азовский район · 2025-09
            </div>
            <div class="ov-frame__pill">Sentinel-2 L2A</div>
          </div>
          <div class="ov-frame__screen">
            <img class="ov-frame__img" src="${escapeHtml(hero.image?.src || "assets/img/map_ndvi_2025-09.png")}" alt="${escapeHtml(hero.image?.alt || "Карта NDVI Азовского района")}" loading="eager" decoding="async">
            <div class="ov-frame__overlay" aria-hidden="true">
              <div class="ov-frame__scan"></div>
            </div>
            <div class="ov-frame__corner ov-frame__corner--tl" aria-hidden="true"></div>
            <div class="ov-frame__corner ov-frame__corner--br" aria-hidden="true"></div>
            <div class="ov-frame__label ov-frame__label--loc">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 21s-6-5.4-6-10a6 6 0 1 1 12 0c0 4.6-6 10-6 10Z"/><circle cx="12" cy="11" r="2.5"/></svg>
              <span>47.10° N, 39.42° E</span>
            </div>
          </div>
          <div class="ov-frame__legend" aria-hidden="true">
            <span class="ov-frame__legend-label">Низкий NDVI</span>
            <span class="ov-frame__legend-bar"></span>
            <span class="ov-frame__legend-label">Высокий NDVI</span>
          </div>
        </div>
        <div class="ov-chips">
          ${chips}
        </div>
      </div>
    </div>
  </div>`;
}

function buildStats(data) {
  const stats = Array.isArray(data.stats) && data.stats.length ? data.stats : FALLBACK.stats;
  const items = stats.map((s, i) => {
    const decimals = Number.isFinite(s.decimals) ? s.decimals : 0;
    const decimalSep = s.decimalSep || ",";
    const group = s.group !== false && (s.group === true || Number(s.value) >= 1000);
    const target = Number(s.value);
    const suffix = s.suffix || "";
    const display = formatNumber(target, decimals, decimalSep, group);
    return `
      <div class="ov-stat" style="--ov-delay:${i * 0.06}s">
        <div class="ov-stat__value">
          <span class="ov-counter" data-target="${escapeHtml(String(target))}" data-decimals="${decimals}" data-suffix="${escapeHtml(suffix)}" data-sep="${escapeHtml(decimalSep)}" data-group="${group ? "1" : "0"}">${escapeHtml(display + suffix)}</span>
        </div>
        <div class="ov-stat__label">${escapeHtml(s.label)}</div>
        <div class="ov-stat__detail">${escapeHtml(s.detail || "")}</div>
      </div>`;
  }).join("");

  return `
  <div class="ov-stats">
    <div class="container">
      <div class="ov-stats__head">
        <p class="ov-kicker">Платформа в цифрах</p>
        <p class="ov-stats__note">Показатели собраны из расчётов платформы и открытых источников.</p>
      </div>
      <div class="ov-stats__grid">
        ${items}
      </div>
    </div>
  </div>`;
}

function buildFeatures(data) {
  const features = Array.isArray(data.features) && data.features.length ? data.features : FALLBACK.features;
  const title = data.featuresTitle || FALLBACK.featuresTitle;
  const lead = data.featuresLead || FALLBACK.featuresLead;
  const cards = features.map((f) => `
      <a class="ov-feature" href="${escapeHtml(f.href || "#")}">
        <div class="ov-feature__top">
          <div class="ov-feature__icon">${iconSvg(f.icon)}</div>
          <span class="ov-feature__arrow" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>
          </span>
        </div>
        <h3 class="ov-feature__title">${escapeHtml(f.title)}</h3>
        <p class="ov-feature__text">${escapeHtml(f.text)}</p>
        <span class="ov-feature__link">
          <span>${escapeHtml(f.linkLabel || "Подробнее")}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
        </span>
      </a>`).join("");

  return `
  <div class="ov-features">
    <div class="container">
      <div class="ov-section-head">
        <div>
          <p class="ov-kicker">Навигация по платформе</p>
          <h2 class="ov-section-title">${escapeHtml(title)}</h2>
        </div>
        <p class="ov-section-lead">${escapeHtml(lead)}</p>
      </div>
      <div class="ov-features__grid">
        ${cards}
      </div>
    </div>
  </div>`;
}

function buildNote(data) {
  const note = data.note || FALLBACK.note;
  const sourceLine = data.sourceLine || FALLBACK.sourceLine;
  return `
  <div class="ov-note-wrap">
    <div class="container">
      <div class="ov-note" role="note">
        <div class="ov-note__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/><path d="M8.5 3.5 7 2" opacity=".6"/><path d="M15.5 3.5 17 2" opacity=".6"/></svg>
        </div>
        <div class="ov-note__body">
          <p class="ov-note__title">${escapeHtml(note.title)}</p>
          <p class="ov-note__text">${escapeHtml(note.text)}</p>
          <p class="ov-note__sources">${escapeHtml(sourceLine)}</p>
        </div>
      </div>
    </div>
  </div>`;
}

function animateCounters(root) {
  const counters = Array.from(root.querySelectorAll(".ov-counter[data-target]"));
  if (!counters.length) return;

  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const setFinal = (el) => {
    const target = Number(el.dataset.target);
    const decimals = Number(el.dataset.decimals || "0");
    const suffix = el.dataset.suffix || "";
    const sep = el.dataset.sep || ",";
    const group = el.dataset.group === "1";
    el.textContent = formatNumber(target, decimals, sep, group) + suffix;
  };

  if (reduce) {
    counters.forEach(setFinal);
    return;
  }

  const run = (el) => {
    if (el.dataset.done === "1") return;
    el.dataset.done = "1";
    const target = Number(el.dataset.target);
    const decimals = Number(el.dataset.decimals || "0");
    const suffix = el.dataset.suffix || "";
    const sep = el.dataset.sep || ",";
    const group = el.dataset.group === "1";
    const duration = 1400;
    const start = performance.now();
    const from = 0;

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (target - from) * eased;
      el.textContent = formatNumber(current, decimals, sep, group) + suffix;
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        el.textContent = formatNumber(target, decimals, sep, group) + suffix;
      }
    };
    requestAnimationFrame(tick);
  };

  if (!("IntersectionObserver" in window)) {
    counters.forEach(run);
    return;
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        run(entry.target);
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.35 });

  counters.forEach((el) => io.observe(el));
}

function bindImageFallback(root) {
  const img = root.querySelector(".ov-frame__img");
  if (!img) return;
  img.addEventListener("error", () => {
    const screen = img.closest(".ov-frame__screen");
    if (!screen) return;
    img.style.display = "none";
    screen.classList.add("ov-frame__screen--fallback");
    if (!screen.querySelector(".ov-frame__fallback")) {
      const fb = document.createElement("div");
      fb.className = "ov-frame__fallback";
      fb.innerHTML = `
        <div class="ov-frame__fallback-inner">
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
            <path d="M3 6.5 9 4l6 2.5 6-2.5v13L15 19.5 9 17 3 19.5z"/><path d="M9 4v13"/><path d="M15 6.5V19.5"/>
          </svg>
          <p class="ov-frame__fallback-title">Снимок NDVI Азовского района</p>
          <p class="ov-frame__fallback-text">Сентябрь 2025 · Sentinel-2 L2A · визуализация индекса растительности</p>
        </div>`;
      screen.appendChild(fb);
    }
  }, { once: true });
}

async function loadData() {
  try {
    const res = await fetch(getDataUrl(), { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return { ...FALLBACK, ...data, hero: { ...FALLBACK.hero, ...(data.hero || {}) }, note: { ...FALLBACK.note, ...(data.note || {}) } };
  } catch (err) {
    console.warn("[overview] Не удалось загрузить overview.json, используется резервный контент.", err);
    return { ...FALLBACK, _fallback: true };
  }
}

export async function renderOverview(root) {
  if (!root) return;
  root.classList.add("ov-root");

  const data = await loadData();

  root.innerHTML = `
    <div class="ov">
      ${buildHero(data)}
      ${buildStats(data)}
      ${buildFeatures(data)}
      ${buildNote(data)}
      ${data._fallback ? '<div class="container"><p class="ov-fallback-msg" role="status">Показана встроенная версия обзора (данные не загружены).</p></div>' : ""}
    </div>
  `;

  bindImageFallback(root);
  animateCounters(root);
}
