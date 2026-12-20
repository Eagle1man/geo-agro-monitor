/**
 * Technology / "How it's made" section.
 * Renders into #technology. No external dependencies.
 */
export function renderTechnology(root) {
  if (!root) return;

  const steps = [
    {
      n: '01',
      icon: 'sat',
      title: 'Сбор данных',
      text: 'Спутниковые сцены, границы полей, погода и официальная статистика собираются в единый контур.',
      points: [
        'Sentinel-2 L2A через AWS Earth Search STAC (COG, чтение по /vsicurl/)',
        'OSM Overpass — маска пашни, 1 890 контуров',
        'ERA5 / Open-Meteo — погода 2020–2025 и нормы 1991–2020',
        'Росстат / Ростовстат — урожайность 2024'
      ],
      meta: 'источники'
    },
    {
      n: '02',
      icon: 'ndvi',
      title: 'Обработка NDVI',
      text: 'Для каждого месяца строится медианный композит по валидным пикселям — без облаков и теней.',
      points: [
        'Окно по bbox района, маска SCL: {0,1,3,8,9,10,11}',
        'Медиана по валидным наблюдениям, 20 м, EPSG:3857',
        'COG (BIGTIFF=YES), 6 месяцев: 2025-04…09',
        'Областная мозаика: best-per-tile, 36 MGRS-тайлов'
      ],
      meta: 'растровый пайплайн'
    },
    {
      n: '03',
      icon: 'api',
      title: 'Хранение и API',
      text: 'Слои с разной природой хранятся честно: БД — для сущностей, файлы — для артефактов.',
      points: [
        'FastAPI, единый префикс /api/v1/…',
        'PostgreSQL — для БД-слоёв и tenant-данных',
        'File-backed JSON / MD — для отчётов и витрин',
        'TiTiler — тайлы COG для карты'
      ],
      meta: 'сервисный слой'
    },
    {
      n: '04',
      icon: 'ui',
      title: 'Аналитика и интерфейс',
      text: 'Показатели собираются в понятную картину: карта, сезонная кривая, погода и отчёт.',
      points: [
        'React / Vite + MapLibre GL (демо — Leaflet)',
        'Сезонные кривые NDVI, погодные алерты',
        'Районный отчёт MD / CSV, экспорт',
        'Урожайность 2024: 43 района + 11 горокругов (Азовский 40,1 ц/га)'
      ],
      meta: 'продукт'
    },
    {
      n: '05',
      icon: 'qa',
      title: 'Качество и проверки',
      text: 'Каждый артефакт проверяется автоматически: от геометрии растра до API-контракта.',
      points: [
        'QA-отчёты композитов: ok=true, problems=0',
        'Валидатор артефактов: 19 записей проверено',
        'pytest: 564 passed / 4 skipped, ruff clean',
        'Smoke-проверка на ВМ после деплоя'
      ],
      meta: 'надёжность'
    }
  ];

  const stack = [
    { name: 'Python / FastAPI', note: 'API и пайплайны', kind: 'core' },
    { name: 'PostgreSQL', note: 'БД-слои', kind: 'core' },
    { name: 'Rasterio / GDAL', note: 'NDVI и COG', kind: 'geo' },
    { name: 'TiTiler', note: 'тайлы растров', kind: 'geo' },
    { name: 'React / TypeScript', note: 'продуктовый UI', kind: 'ui' },
    { name: 'MapLibre GL', note: 'карта в продукте', kind: 'ui' },
    { name: 'Leaflet', note: 'карта в демо', kind: 'ui' },
    { name: 'GitHub Pages', note: 'статическая витрина', kind: 'demo' }
  ];

  const limits = [
    {
      label: 'Демо-версия',
      text: 'Эта страница статическая (GitHub Pages). Карта использует локальные NDVI-визуализации и OSM-тайлы, без живого бэкенда.'
    },
    {
      label: 'Полная версия',
      text: 'Работает на ВМ: FastAPI + TiTiler + PostgreSQL. Здесь показан тот же пайплайн, но на зафиксированных артефактах.'
    },
    {
      label: 'NDVI ≠ урожайность',
      text: 'Индекс отражает состояние растительности, а не тонны с гектара. Для урожая нужны культура, фенология и наземные данные.'
    },
    {
      label: 'Границы данных',
      text: 'Картофель и подсолнечник за 2024 год заполнены частично; часть PDF Ростовстата не скачивалась (TCP timeout).'
    }
  ];

  const icons = {
    sat: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2h2.8a1 1 0 0 1 .7.3l2.2 2.2a1 1 0 0 1 0 1.4l-1 1 2.3 2.3 1-1a1 1 0 0 1 1.4 0l2.2 2.2a1 1 0 0 1 .3.7v2.8A2.5 2.5 0 0 1 15.9 16H13l-2.3 2.3.7.7a1 1 0 0 1 0 1.4l-1.1 1.1a1 1 0 0 1-1.4 0l-6.4-6.4a1 1 0 0 1 0-1.4l1.1-1.1a1 1 0 0 1 1.4 0l.7.7L8 11V7.5A1 1 0 0 1 9 6.5h.9l.7-.7L9.1 4.3A.5.5 0 0 0 8.8 4.2H6.5A.5.5 0 0 0 6 4.7v2.2c0 .13.05.26.15.35l1.5 1.5-1.4 1.4-1.5-1.5A2.5 2.5 0 0 1 4 6.9V4.5Z" fill="currentColor"/></svg>',
    ndvi: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-13Zm2 .5v12h14V6H5Zm2 9 2.6-3.4a1 1 0 0 1 1.5-.1l1.9 1.9 2.4-3.2a1 1 0 0 1 1.6 0L19 13v2h-2l-1.3-1.7-2.4 3.2a1 1 0 0 1-1.5.1l-1.9-1.9L8.2 17H7v-2Z" fill="currentColor"/></svg>',
    api: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.7 7.3 4 12l4.7 4.7 1.4-1.4L7.8 13h8.4l-2.3 2.3 1.4 1.4L20 12l-4.7-4.7-1.4 1.4 2.3 2.3H7.8l2.3-2.3-1.4-1.4Z" fill="currentColor"/></svg>',
    ui: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H13l-1 2h2v2H10v-2h2l1-2H6.5A2.5 2.5 0 0 1 4 14.5v-9Zm2.5-.5a.5.5 0 0 0-.5.5V13h12V5.5a.5.5 0 0 0-.5-.5h-11ZM6 15.5c0 .28.22.5.5.5h11a.5.5 0 0 0 .5-.5V15H6v.5Z" fill="currentColor"/></svg>',
    qa: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2 4 5.5V11c0 5.25 3.4 8.9 8 10 4.6-1.1 8-4.75 8-10V5.5L12 2Zm0 2.2 6 2.62V11c0 4.1-2.5 6.93-6 7.9-3.5-.97-6-3.8-6-7.9V6.82l6-2.62Zm3.2 4.9-4.3 4.3-1.8-1.8-1.4 1.4 3.2 3.2 5.7-5.7-1.4-1.4Z" fill="currentColor"/></svg>'
  };

  const flowCard = [
    { k: 'STAC', v: 'sentinel-2-l2a / bbox / 2025-04..09' },
    { k: 'MASK', v: 'SCL bad = {0,1,3,8,9,10,11}' },
    { k: 'NDVI', v: '(B08 − B04) / (B08 + B04), median' },
    { k: 'OUT',  v: 'COG 20 m EPSG:3857 → TiTiler / API' }
  ];

  root.innerHTML = `
    <div class="tech-shell">
      <div class="tech-head">
        <p class="tech-eyebrow">Технологии</p>
        <h2 class="tech-title">От снимков Sentinel-2 до решения</h2>
        <p class="tech-lead">
          Geo-Agro Monitor превращает спутниковые сцены, погоду и открытую статистику
          в понятные показатели по району: что происходит с растительностью, где риск,
          и на каких данных это основано.
        </p>
      </div>

      <div class="tech-proof" aria-label="Ключевые факты пайплайна">
        <div class="tech-proof-item"><span class="tech-proof-value">6</span><span class="tech-proof-label">месяцев NDVI<br>2025-04…09</span></div>
        <div class="tech-proof-item"><span class="tech-proof-value">1 890</span><span class="tech-proof-label">контуров пашни<br>OSM / Overpass</span></div>
        <div class="tech-proof-item"><span class="tech-proof-value">36</span><span class="tech-proof-label">MGRS-тайлов<br>в мозаике области</span></div>
        <div class="tech-proof-item"><span class="tech-proof-value">564</span><span class="tech-proof-label">автотеста пройдено<br>+ ruff clean</span></div>
      </div>

      <div class="tech-layout">
        <div class="tech-pipeline" aria-label="Пайплайн обработки">
          <div class="tech-pipeline-head">
            <span class="tech-section-kicker">Пайплайн</span>
            <p class="tech-section-sub">Пять шагов — от сырого снимка до отчёта на карте.</p>
          </div>
          <ol class="tech-steps">
            ${steps.map((s, i) => `
              <li class="tech-step" style="--tech-delay:${i * 70}ms">
                <div class="tech-step-marker" aria-hidden="true">
                  <span class="tech-step-num">${s.n}</span>
                  <span class="tech-step-line"></span>
                </div>
                <article class="tech-step-card">
                  <div class="tech-step-top">
                    <span class="tech-step-icon">${icons[s.icon]}</span>
                    <div class="tech-step-heading">
                      <p class="tech-step-meta">${escapeHtml(s.meta)}</p>
                      <h3 class="tech-step-title">${escapeHtml(s.title)}</h3>
                    </div>
                  </div>
                  <p class="tech-step-text">${escapeHtml(s.text)}</p>
                  <ul class="tech-points">
                    ${s.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}
                  </ul>
                </article>
              </li>
            `).join('')}
          </ol>
        </div>

        <div class="tech-aside">
          <div class="tech-panel tech-panel-flow">
            <div class="tech-panel-head">
              <span class="tech-section-kicker">Поток данных</span>
              <span class="tech-panel-badge">NDVI</span>
            </div>
            <div class="tech-flow">
              ${flowCard.map((row, i) => `
                <div class="tech-flow-row">
                  <span class="tech-flow-key">${escapeHtml(row.k)}</span>
                  <span class="tech-flow-val">${escapeHtml(row.v)}</span>
                </div>
                ${i < flowCard.length - 1 ? '<div class="tech-flow-arrow" aria-hidden="true"><span></span></div>' : ''}
              `).join('')}
            </div>
            <div class="tech-flow-formula" aria-label="Формула NDVI">
              <span class="tech-formula-label">NDVI</span>
              <span class="tech-formula-eq">=</span>
              <span class="tech-formula-frac">
                <span class="tech-formula-top">B08 <small>(NIR)</small> − B04 <small>(Red)</small></span>
                <span class="tech-formula-bottom">B08 <small>(NIR)</small> + B04 <small>(Red)</small></span>
              </span>
            </div>
          </div>

          <div class="tech-panel">
            <div class="tech-panel-head">
              <span class="tech-section-kicker">Стек</span>
              <p class="tech-section-sub">Инструменты, которые реально используются в проекте.</p>
            </div>
            <div class="tech-stack">
              ${stack.map(item => `
                <div class="tech-chip tech-chip-${escapeHtml(item.kind)}">
                  <span class="tech-chip-name">${escapeHtml(item.name)}</span>
                  <span class="tech-chip-note">${escapeHtml(item.note)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <div class="tech-limits">
        <div class="tech-limits-head">
          <span class="tech-limits-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" focusable="false"><path d="M12 3 2.5 19.5a1 1 0 0 0 .87 1.5h17.26a1 1 0 0 0 .87-1.5L12 3Zm0 3.9 6.8 12.1H5.2L12 6.9Zm-1 3.6v3.8h2v-3.8h-2Zm0 4.8V17h2v-1.7h-2Z" fill="currentColor"/></svg>
          </span>
          <div>
            <p class="tech-section-kicker">Границы интерпретации</p>
            <h3 class="tech-limits-title">Что важно знать при чтении данных</h3>
          </div>
        </div>
        <div class="tech-limits-grid">
          ${limits.map(item => `
            <div class="tech-limit-card">
              <p class="tech-limit-label">${escapeHtml(item.label)}</p>
              <p class="tech-limit-text">${escapeHtml(item.text)}</p>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  // Subtle reveal on scroll (no external libs).
  const revealTargets = root.querySelectorAll('.tech-step, .tech-panel, .tech-limit-card, .tech-proof-item');
  revealTargets.forEach((el) => el.classList.add('tech-reveal'));

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealTargets.forEach((el) => io.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('is-visible'));
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
