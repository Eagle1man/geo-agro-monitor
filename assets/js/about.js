/**
 * About / Sources / Limitations section for Geo Agro Monitor demo.
 * Renders into #about. Static, no external dependencies.
 */
export function renderAbout(root) {
  if (!root) return;

  root.innerHTML = `
    <div class="about-wrap">
      <header class="about-header">
        <p class="about-eyebrow">О проекте</p>
        <h2 class="about-title">Данные, которым можно доверять — <span class="about-title-accent">и границы, которые важно знать</span></h2>
        <p class="about-lead">
          Geo Agro Monitor — демонстрационная витрина платформы геомониторинга сельхозземель
          Азовского района Ростовской области. Сезон наблюдений: апрель–сентябрь 2025.
          Справочная урожайность — 2024 год. Всё, что вы видите на этой странице, собрано
          из открытых источников и рассчитано внутри репозитория.
        </p>
      </header>

      <div class="about-grid">
        <div class="about-manifesto about-reveal">
          <p class="about-kicker">Манифест</p>
          <blockquote class="about-quote">
            <span class="about-quote-mark" aria-hidden="true">“</span>
            <p class="about-quote-text">
              Точная карта важнее красивой уверенности. Мы показываем не только сигнал,
              но и то, где сигнал заканчивается.
            </p>
          </blockquote>
          <p class="about-manifesto-text">
            Эта витрина создана, чтобы объяснить территорию через наблюдаемые факты:
            спутниковые снимки, открытую географию, погодный реанализ и официальную
            статистику. Каждый показатель здесь — результат воспроизводимого расчёта,
            а не ручная иллюстрация.
          </p>

          <dl class="about-facts">
            <div class="about-fact">
              <dt class="about-fact-value">2025</dt>
              <dd class="about-fact-label">сезон NDVI-наблюдений</dd>
            </div>
            <div class="about-fact">
              <dt class="about-fact-value">04–09</dt>
              <dd class="about-fact-label">апрель — сентябрь</dd>
            </div>
            <div class="about-fact">
              <dt class="about-fact-value">100%</dt>
              <dd class="about-fact-label">открытые исходные данные</dd>
            </div>
          </dl>

          <div class="about-cta-block">
            <p class="about-cta-label">Открытый код и данные демо</p>
            <a class="about-cta" href="https://github.com/Eagle1man/geo-agro-monitor" target="_blank" rel="noopener noreferrer">
              <span class="about-cta-icon" aria-hidden="true">
                <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" focusable="false">
                  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/>
                </svg>
              </span>
              <span class="about-cta-text">
                <span class="about-cta-title">Репозиторий на GitHub</span>
                <span class="about-cta-sub">github.com/Eagle1man/geo-agro-monitor</span>
              </span>
              <span class="about-cta-arrow" aria-hidden="true">↗</span>
            </a>
            <p class="about-cta-note">Сделано с любовью к точным данным.</p>
          </div>
        </div>

        <div class="about-details">
          <div class="about-card about-reveal">
            <div class="about-card-head">
              <span class="about-card-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <ellipse cx="12" cy="5" rx="8" ry="2.5"/>
                  <path d="M4 5v5c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5V5"/>
                  <path d="M4 10v5c0 1.4 3.6 2.5 8 2.5s8-1.1 8-2.5v-5"/>
                </svg>
              </span>
              <div>
                <p class="about-card-eyebrow">Источники</p>
                <h3 class="about-card-title">На чём построена витрина</h3>
              </div>
            </div>
            <p class="about-card-intro">Исходные данные общедоступны. Производные показатели получены расчётами внутри репозитория.</p>
            <ul class="about-sources">
              <li class="about-source">
                <span class="about-source-name">Sentinel-2 L2A</span>
                <span class="about-source-desc">спутниковые сцены (AWS Earth Search STAC)</span>
                <a class="about-source-link" href="https://earth-search.aws.element84.com/v1" target="_blank" rel="noopener noreferrer">earth-search.aws.element84.com <span aria-hidden="true">↗</span></a>
              </li>
              <li class="about-source">
                <span class="about-source-name">OpenStreetMap</span>
                <span class="about-source-desc">открытая географическая основа и контуры</span>
                <a class="about-source-link" href="https://www.openstreetmap.org" target="_blank" rel="noopener noreferrer">openstreetmap.org <span aria-hidden="true">↗</span></a>
              </li>
              <li class="about-source">
                <span class="about-source-name">Open-Meteo / ERA5</span>
                <span class="about-source-desc">погодный реанализ и климатический контекст</span>
                <a class="about-source-link" href="https://open-meteo.com" target="_blank" rel="noopener noreferrer">open-meteo.com <span aria-hidden="true">↗</span></a>
              </li>
              <li class="about-source">
                <span class="about-source-name">Росстат / Ростовстат</span>
                <span class="about-source-desc">официальная статистика урожайности</span>
                <a class="about-source-link" href="https://61.rosstat.gov.ru" target="_blank" rel="noopener noreferrer">61.rosstat.gov.ru <span aria-hidden="true">↗</span></a>
              </li>
            </ul>
          </div>

          <div class="about-card about-card--limits about-reveal">
            <div class="about-card-head">
              <span class="about-card-icon about-card-icon--amber" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 3 2.5 19.5h19L12 3Z"/>
                  <path d="M12 9v4"/>
                  <circle cx="12" cy="16" r="0.8" fill="currentColor" stroke="none"/>
                </svg>
              </span>
              <div>
                <p class="about-card-eyebrow">Ограничения</p>
                <h3 class="about-card-title">Как правильно читать эту демо</h3>
              </div>
            </div>
            <ul class="about-limits">
              <li class="about-limit">
                <span class="about-limit-marker" aria-hidden="true"></span>
                <span class="about-limit-text"><strong>NDVI — индекс, не урожайность.</strong> Он отражает состояние растительности, но не заменяет полевые замеры и отчётность.</span>
              </li>
              <li class="about-limit">
                <span class="about-limit-marker" aria-hidden="true"></span>
                <span class="about-limit-text"><strong>Районный агрегат включает несельхозземли.</strong> Среднее по району смешивает поля, поселения, дороги и другие поверхности.</span>
              </li>
              <li class="about-limit">
                <span class="about-limit-marker" aria-hidden="true"></span>
                <span class="about-limit-text"><strong>OSM-маска не кадастр.</strong> Контуры из OpenStreetMap полезны для ориентира, но не являются юридической границей угодий.</span>
              </li>
              <li class="about-limit">
                <span class="about-limit-marker" aria-hidden="true"></span>
                <span class="about-limit-text"><strong>Слои и метрики считаются по-разному.</strong> Пространственные NDVI-слои в демо — визуализация Sentinel-2 L2A (май и сентябрь), метрики — из медианных композитов платформы.</span>
              </li>
              <li class="about-limit">
                <span class="about-limit-marker" aria-hidden="true"></span>
                <span class="about-limit-text"><strong>PNG/PDF Ростовстата не скачивались.</strong> Использованы данные, извлечённые и зафиксированные в расчётах репозитория.</span>
              </li>
              <li class="about-limit">
                <span class="about-limit-marker" aria-hidden="true"></span>
                <span class="about-limit-text"><strong>Картофель/подсолнечник 2024 — частично.</strong> Данные покрывают 20/21 район из 43, поэтому сравнение по ним неполное.</span>
              </li>
              <li class="about-limit">
                <span class="about-limit-marker" aria-hidden="true"></span>
                <span class="about-limit-text"><strong>Сравнение NDVI ↔ урожайность 2024 не закрыто.</strong> Нет NDVI за 2024 год и данных по площади/валовому сбору для строгого сопоставления.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <footer class="about-footer about-reveal">
        <p class="about-footer-brand">
          <span class="about-footer-mark" aria-hidden="true"></span>
          <span class="about-footer-name">Geo Agro Monitor</span>
        </p>
        <p class="about-footer-note">Демо подготовлено на основе реальных расчётов платформы Geo Agro Monitor · 2026</p>
      </footer>
    </div>
  `;

  initAboutReveal(root);
}

function initAboutReveal(root) {
  const items = root.querySelectorAll('.about-reveal');
  if (!items.length) return;

  const reveal = (el) => el.classList.add('is-visible');

  if (!('IntersectionObserver' in window)) {
    items.forEach(reveal);
    return;
  }

  // If already in view (e.g. mounted late), reveal immediately.
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          reveal(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  items.forEach((el, index) => {
    el.style.setProperty('--about-reveal-delay', `${Math.min(index * 70, 280)}ms`);
    observer.observe(el);
  });
}

export default renderAbout;
