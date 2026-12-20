const DATA_URL = new URL('assets/data/alerts.json', document.baseURI);

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(d) + ' UTC';
}

function iconSvg(kind) {
  const common = 'class="al-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
  if (kind === 'heat') {
    return `<svg ${common}><path d="M14 14.76V5a2 2 0 1 0-4 0v9.76a3.5 3.5 0 1 0 4 0Z"/><path d="M10 8h4"/><path d="M10 5h4"/></svg>`;
  }
  if (kind === 'dry') {
    return `<svg ${common}><path d="M12 3v4"/><path d="M7 7l2 2"/><path d="M17 7l-2 2"/><path d="M4 13h3"/><path d="M17 13h3"/><path d="M7 20h10"/><path d="M9 17c0-1.7 1.3-3 3-3s3 1.3 3 3"/></svg>`;
  }
  if (kind === 'ndvi') {
    return `<svg ${common}><path d="M4 19h16"/><path d="M6 16V9"/><path d="M12 16V5"/><path d="M18 16v-7"/><path d="M8 9l4-4 4 4"/></svg>`;
  }
  return `<svg ${common}><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>`;
}

function toneClass(tone) {
  switch (tone) {
    case 'critical': return 'al-tone-critical';
    case 'warning': return 'al-tone-warning';
    case 'ok': return 'al-tone-ok';
    default: return 'al-tone-neutral';
  }
}

function severityClass(severity) {
  switch (severity) {
    case 'critical': return 'al-sev-critical';
    case 'warning': return 'al-sev-warning';
    default: return 'al-sev-info';
  }
}

function renderSummaryCards(cards) {
  return `
    <div class="al-summary" role="list" aria-label="Сводка по алертам">
      ${(cards || []).map((card, i) => `
        <article class="al-card ${toneClass(card.tone)}" role="listitem" style="--al-delay:${i * 60}ms">
          <div class="al-card-top">
            <span class="al-card-label">${esc(card.label)}</span>
            <span class="al-card-dot" aria-hidden="true"></span>
          </div>
          <div class="al-card-value">${esc(card.value)}</div>
          <p class="al-card-note">${esc(card.note || '')}</p>
        </article>
      `).join('')}
    </div>
  `;
}

function renderMetrics(metrics) {
  if (!Array.isArray(metrics) || metrics.length === 0) return '';
  return `
    <dl class="al-metrics">
      ${metrics.map((m) => `
        <div class="al-metric">
          <dt>${esc(m.label)}</dt>
          <dd>${esc(m.value)}</dd>
        </div>
      `).join('')}
    </dl>
  `;
}

function renderWeatherAlert(alert, index) {
  const details = alert.details || {};
  const period = alert.period || {};
  const periodLabel = period.label || (period.start && period.end ? `${period.start} — ${period.end}` : 'Период не указан');

  return `
    <article class="al-alert ${severityClass(alert.severity)}" style="--al-delay:${120 + index * 70}ms">
      <div class="al-alert-head">
        <div class="al-alert-icon-wrap ${severityClass(alert.severity)}" aria-hidden="true">
          ${iconSvg(alert.icon || alert.code)}
        </div>
        <div class="al-alert-title-wrap">
          <div class="al-alert-kicker">
            <span class="al-badge ${severityClass(alert.severity)}">
              <span class="al-badge-dot" aria-hidden="true"></span>
              ${esc(alert.severity_label || alert.severity || 'Алерт')}
            </span>
            <span class="al-code">${esc(alert.code || '')}</span>
          </div>
          <h3 class="al-alert-title">${esc(alert.label || 'Алерт')}</h3>
          <p class="al-alert-period">
            <span class="al-period-label">Период</span>
            <time datetime="${esc(period.start || '')}">${esc(period.start || '—')}</time>
            <span class="al-period-sep" aria-hidden="true">→</span>
            <time datetime="${esc(period.end || '')}">${esc(period.end || '—')}</time>
            <span class="al-period-days">${details.days ? `${esc(details.days)} дн.` : ''}</span>
          </p>
        </div>
      </div>
      <p class="al-alert-message">${esc(alert.message_ru || '')}</p>
      ${renderMetrics(alert.metrics)}
    </article>
  `;
}

function renderParams(items, title) {
  if (!Array.isArray(items) || items.length === 0) return '';
  return `
    <div class="al-params">
      <p class="al-params-title">${esc(title)}</p>
      <ul class="al-params-list">
        ${items.map((p) => `<li class="al-param"><span class="al-param-label">${esc(p.label)}</span><span class="al-param-value">${esc(p.value)}</span></li>`).join('')}
      </ul>
    </div>
  `;
}

function renderNdviBlock(ndvi) {
  const alerts = Array.isArray(ndvi.alerts) ? ndvi.alerts : [];
  const hasAlerts = alerts.length > 0;

  return `
    <div class="al-ndvi">
      <div class="al-subhead">
        <div>
          <p class="al-subhead-kicker">Пилотный контроль</p>
          <h3 class="al-subhead-title">${esc(ndvi.title || 'NDVI-контроль')}</h3>
        </div>
        <span class="al-pill ${hasAlerts ? 'al-pill-warn' : 'al-pill-ok'}">
          ${hasAlerts ? `${alerts.length} алерт(ов)` : '0 алертов'}
        </span>
      </div>

      <div class="al-ndvi-meta">
        <div class="al-meta-item">
          <span class="al-meta-label">Поле</span>
          <span class="al-meta-value al-mono">${esc(ndvi.field_id || '—')}</span>
        </div>
        <div class="al-meta-item">
          <span class="al-meta-label">Наблюдений использовано</span>
          <span class="al-meta-value">${esc(ndvi.observations_used ?? '—')}</span>
        </div>
        <div class="al-meta-item">
          <span class="al-meta-label">Исключено (низкий valid_fraction)</span>
          <span class="al-meta-value">${esc(ndvi.excluded_low_valid_fraction ?? '—')}</span>
        </div>
      </div>

      ${renderParams(ndvi.params_human, 'Параметры правила NDVI')}

      ${hasAlerts ? `
        <div class="al-ndvi-list">
          ${alerts.map((a, i) => renderWeatherAlert({
            ...a,
            label: a.label || a.code || 'NDVI-алерт',
            icon: a.icon || 'ndvi',
            severity: a.severity || 'warning',
            severity_label: a.severity_label || (a.severity === 'critical' ? 'Критический' : 'Предупреждение'),
          }, i)).join('')}
        </div>
      ` : `
        <div class="al-empty" role="status" aria-live="polite">
          <div class="al-empty-icon" aria-hidden="true">${iconSvg('ndvi')}</div>
          <div class="al-empty-body">
            <p class="al-empty-title">Значимых аномалий не зафиксировано</p>
            <p class="al-empty-text">${esc(ndvi.empty_message || 'За период апрель–сентябрь 2025 значимых NDVI-аномалий не зафиксировано — 0 алертов.')}</p>
          </div>
          <div class="al-empty-mark" aria-hidden="true">
            <span class="al-empty-zero">0</span>
            <span class="al-empty-zero-label">алертов</span>
          </div>
        </div>
      `}
    </div>
  `;
}

function renderError(root, message) {
  root.innerHTML = `
    <section class="al-section al-section-error" aria-labelledby="al-title">
      <div class="al-shell">
        <p class="al-eyebrow">Алерты</p>
        <h2 class="al-title" id="al-title">Погодные риски и NDVI-контроль</h2>
        <div class="al-error" role="alert">
          <p class="al-error-title">Не удалось загрузить данные алертов</p>
          <p class="al-error-text">${esc(message)}</p>
        </div>
      </div>
    </section>
  `;
}

export async function renderAlerts(root) {
  if (!root) return;

  root.innerHTML = `
    <section class="al-section al-loading-state" aria-labelledby="al-title-loading" aria-busy="true">
      <div class="al-shell">
        <p class="al-eyebrow">Алерты</p>
        <h2 class="al-title" id="al-title-loading">Погодные риски и NDVI-контроль</h2>
        <p class="al-loading">Загрузка данных алертов…</p>
      </div>
    </section>
  `;

  let data;
  try {
    const response = await fetch(DATA_URL, { headers: { 'Accept': 'application/json' } });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} при запросе ${DATA_URL.pathname}`);
    }
    data = await response.json();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Неизвестная ошибка';
    renderError(root, msg);
    return;
  }

  const meta = data.meta || {};
  const summary = data.summary || {};
  const weather = data.weather || {};
  const ndvi = data.ndvi || {};
  const weatherAlerts = Array.isArray(weather.alerts) ? weather.alerts : [];
  const seasonLabel = meta.season && meta.season.label ? meta.season.label : 'сезон 2025';

  root.innerHTML = `
    <section class="al-section" aria-labelledby="al-title">
      <div class="al-shell">
        <header class="al-header">
          <div class="al-header-main">
            <p class="al-eyebrow">${esc(meta.eyebrow || 'Алерты')}</p>
            <h2 class="al-title" id="al-title">${esc(meta.title || 'Погодные риски и NDVI-контроль')}</h2>
            <p class="al-lead">${esc(meta.lead || '')}</p>
          </div>
          <div class="al-header-aside">
            <div class="al-season-badge">
              <span class="al-season-label">Сезон наблюдения</span>
              <strong class="al-season-value">${esc(seasonLabel)}</strong>
              <span class="al-season-district">${esc(meta.district || 'Азовский район')}</span>
            </div>
          </div>
        </header>

        ${renderSummaryCards(summary.cards)}

        <div class="al-layout">
          <div class="al-main">
            <div class="al-subhead">
              <div>
                <p class="al-subhead-kicker">Погодный контекст</p>
                <h3 class="al-subhead-title">${esc(weather.title || 'Погодные алерты')}</h3>
              </div>
              <span class="al-pill al-pill-warn">${weatherAlerts.length} алерт(ов)</span>
            </div>

            <div class="al-alert-list" aria-label="Список погодных алертов">
              ${weatherAlerts.length > 0
                ? weatherAlerts.map((a, i) => renderWeatherAlert(a, i)).join('')
                : `<div class="al-empty al-empty-inline"><p class="al-empty-text">Погодных алертов за выбранный период нет.</p></div>`
              }
            </div>
          </div>

          <aside class="al-side" aria-label="Параметры и источники">
            <div class="al-side-block">
              <p class="al-side-title">Правила погоды</p>
              ${renderParams(weather.params_human, 'Пороговые параметры')}
              <div class="al-meta-stack">
                <div class="al-meta-item">
                  <span class="al-meta-label">Наблюдений использовано</span>
                  <span class="al-meta-value">${esc(weather.observations_used ?? '—')}</span>
                </div>
                <div class="al-meta-item">
                  <span class="al-meta-label">Источник</span>
                  <span class="al-meta-value al-mono">${esc(weather.source || '—')}</span>
                </div>
                <div class="al-meta-item">
                  <span class="al-meta-label">Сформировано</span>
                  <span class="al-meta-value">${esc(formatDateTime(weather.generated_at))}</span>
                </div>
              </div>
            </div>

            <div class="al-side-block al-side-block-muted">
              <p class="al-side-title">Источник NDVI</p>
              <div class="al-meta-stack">
                <div class="al-meta-item">
                  <span class="al-meta-label">Ряд наблюдений</span>
                  <span class="al-meta-value al-mono">${esc(ndvi.source_timeseries || '—')}</span>
                </div>
                <div class="al-meta-item">
                  <span class="al-meta-label">Сформировано</span>
                  <span class="al-meta-value">${esc(formatDateTime(ndvi.generated_at))}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <div class="al-ndvi-wrap">
          ${renderNdviBlock(ndvi)}
        </div>

        <footer class="al-footer">
          <div class="al-disclaimer" role="note">
            <span class="al-disclaimer-icon" aria-hidden="true">!</span>
            <div>
              <p class="al-disclaimer-title">Важно об интерпретации</p>
              <p class="al-disclaimer-text">${esc(data.disclaimer || '')}</p>
            </div>
          </div>
          <p class="al-provenance">
            Данные: ${esc(weather.source || 'погодный ряд')} · ${esc(ndvi.source_timeseries || 'NDVI-ряд')}.
            Показаны только фактические алерты из исходных JSON.
          </p>
        </footer>
      </div>
    </section>
  `;
}
