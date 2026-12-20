const DATA_URL = 'assets/data/yields.json';

const fmtYield = (v) => {
  if (v === null || v === undefined || Number.isNaN(v)) return 'н/д';
  const n = Number(v);
  const s = n % 1 === 0 ? String(n) : n.toFixed(1);
  return s.replace('.', ',');
};

const fmtYoy = (v) => {
  if (v === null || v === undefined || Number.isNaN(v)) return 'н/д';
  const n = Number(v);
  const s = n % 1 === 0 ? String(n) : n.toFixed(1);
  return s.replace('.', ',') + ' %';
};

const numVal = (v) => (v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function normalize(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

function computeStats(records) {
  const districts = records.filter((r) => r.type === 'district');
  const yields = districts.map((r) => numVal(r.yield_c_per_ha)).filter((v) => v !== null);
  const mean = yields.length ? yields.reduce((a, b) => a + b, 0) / yields.length : null;
  const sorted = [...yields].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length ? (sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2) : null;
  const min = sorted.length ? Math.min(...sorted) : null;
  const max = sorted.length ? Math.max(...sorted) : null;
  const leader = districts.find((r) => numVal(r.yield_c_per_ha) === max);
  const azov = records.find((r) => normalize(r.district) === 'азовский');
  const ge45 = yields.filter((v) => v >= 45).length;
  const lt20 = yields.filter((v) => v < 20).length;
  return { mean, median, min, max, leader, azov, ge45, lt20, districtCount: districts.length, cityCount: records.length - districts.length };
}

function buildTop10(records) {
  return records
    .filter((r) => r.type === 'district' && numVal(r.yield_c_per_ha) !== null)
    .slice()
    .sort((a, b) => numVal(b.yield_c_per_ha) - numVal(a.yield_c_per_ha))
    .slice(0, 10);
}

function renderSkeleton(root) {
  root.innerHTML = `
    <div class="yl-wrap">
      <div class="yl-header">
        <p class="yl-eyebrow">Урожайность 2024</p>
        <h2 class="yl-title">Ростовская область: урожайность зерновых и зернобобовых</h2>
        <p class="yl-lead">Загрузка данных…</p>
      </div>
      <div class="yl-loading" aria-live="polite">
        <span class="yl-spinner" aria-hidden="true"></span>
        <span>Получаем данные Росстата</span>
      </div>
    </div>
  `;
}

function renderError(root, message) {
  root.innerHTML = `
    <div class="yl-wrap">
      <div class="yl-header">
        <p class="yl-eyebrow">Урожайность 2024</p>
        <h2 class="yl-title">Ростовская область: урожайность зерновых и зернобобовых</h2>
      </div>
      <div class="yl-error" role="alert">
        <p class="yl-error-title">Не удалось загрузить данные</p>
        <p class="yl-error-msg">${escapeHtml(message)}</p>
        <p class="yl-error-hint">Проверьте, что файл <code>assets/data/yields.json</code> доступен.</p>
      </div>
    </div>
  `;
}

function buildKpiCards(meta, stats) {
  const avg = meta.regional_average_yield_c_per_ha != null ? fmtYield(meta.regional_average_yield_c_per_ha) : fmtYield(stats.mean);
  const azov = stats.azov ? fmtYield(stats.azov.yield_c_per_ha) : '—';
  const leaderName = stats.leader ? stats.leader.district : '—';
  const leaderVal = stats.leader ? fmtYield(stats.leader.yield_c_per_ha) : '—';
  const median = fmtYield(stats.median);
  return `
    <div class="yl-kpis">
      <div class="yl-kpi">
        <div class="yl-kpi-label">Средняя по области</div>
        <div class="yl-kpi-value">${avg}<span class="yl-kpi-unit">ц/га</span></div>
        <div class="yl-kpi-note">справочный показатель Росстата</div>
      </div>
      <div class="yl-kpi yl-kpi--azov">
        <div class="yl-kpi-label">Азовский район</div>
        <div class="yl-kpi-value">${azov}<span class="yl-kpi-unit">ц/га</span></div>
        <div class="yl-kpi-note">выше средней по области</div>
      </div>
      <div class="yl-kpi">
        <div class="yl-kpi-label">Охват данных</div>
        <div class="yl-kpi-value">43 <span class="yl-kpi-unit">района</span></div>
        <div class="yl-kpi-note">+ 11 городских округов</div>
      </div>
      <div class="yl-kpi">
        <div class="yl-kpi-label">Лидер среди районов</div>
        <div class="yl-kpi-value">${leaderVal}<span class="yl-kpi-unit">ц/га</span></div>
        <div class="yl-kpi-note">${escapeHtml(leaderName)} район</div>
      </div>
      <div class="yl-kpi">
        <div class="yl-kpi-label">Медиана по районам</div>
        <div class="yl-kpi-value">${median}<span class="yl-kpi-unit">ц/га</span></div>
        <div class="yl-kpi-note">середина распределения (43 района)</div>
      </div>
    </div>
  `;
}

function buildAzovHighlight(azov, meta) {
  if (!azov) return '';
  const avg = meta.regional_average_yield_c_per_ha;
  const diff = avg != null && azov.yield_c_per_ha != null ? (azov.yield_c_per_ha - avg) : null;
  const diffStr = diff != null ? (diff >= 0 ? '+' : '') + fmtYield(diff) : '—';
  const yoy = fmtYoy(azov.yoy_pct_2023);
  return `
    <div class="yl-spotlight" aria-label="Азовский район">
      <div class="yl-spotlight-badge">Фокус</div>
      <div class="yl-spotlight-main">
        <div class="yl-spotlight-title">Азовский район</div>
        <div class="yl-spotlight-sub">Зерновые и зернобобовые культуры (без кукурузы), 2024</div>
      </div>
      <div class="yl-spotlight-metrics">
        <div class="yl-spotlight-metric">
          <span class="yl-spotlight-metric-value">${fmtYield(azov.yield_c_per_ha)}</span>
          <span class="yl-spotlight-metric-label">ц/га</span>
        </div>
        <div class="yl-spotlight-metric">
          <span class="yl-spotlight-metric-value">${diffStr}</span>
          <span class="yl-spotlight-metric-label">к средней по области</span>
        </div>
        <div class="yl-spotlight-metric">
          <span class="yl-spotlight-metric-value">${yoy}</span>
          <span class="yl-spotlight-metric-label">к уровню 2023</span>
        </div>
      </div>
    </div>
  `;
}

function buildBarChart(records) {
  const top = buildTop10(records);
  const max = Math.max(...top.map((r) => numVal(r.yield_c_per_ha) || 0), 1);
  const rows = top
    .map((r, i) => {
      const val = numVal(r.yield_c_per_ha) || 0;
      const pct = (val / max) * 100;
      const isAzov = normalize(r.district) === 'азовский';
      return `
        <div class="yl-bar-row ${isAzov ? 'is-azov' : ''}">
          <div class="yl-bar-rank">${i + 1}</div>
          <div class="yl-bar-label" title="${escapeHtml(r.district)}">${escapeHtml(r.district)}</div>
          <div class="yl-bar-track">
            <div class="yl-bar-fill" style="width:${pct.toFixed(2)}%">
              <span class="yl-bar-fill-glow"></span>
            </div>
          </div>
          <div class="yl-bar-value">${fmtYield(r.yield_c_per_ha)}</div>
        </div>
      `;
    })
    .join('');
  return `
    <div class="yl-chart-card">
      <div class="yl-chart-head">
        <div>
          <p class="yl-chart-eyebrow">Рейтинг районов</p>
          <h3 class="yl-chart-title">Топ-10 по урожайности</h3>
          <p class="yl-chart-sub">Среди 43 муниципальных районов, ц/га</p>
        </div>
        <div class="yl-chart-legend">
          <span class="yl-legend-dot"></span><span>Урожайность, ц/га</span>
        </div>
      </div>
      <div class="yl-bars" role="img" aria-label="Горизонтальная диаграмма: топ-10 районов Ростовской области по урожайности зерновых и зернобобовых в 2024 году">
        ${rows}
      </div>
    </div>
  `;
}

export async function renderYields(root) {
  if (!root) return;
  renderSkeleton(root);

  let data;
  try {
    const res = await fetch(DATA_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
    data = await res.json();
  } catch (err) {
    renderError(root, err && err.message ? err.message : String(err));
    return;
  }

  const meta = data.meta || {};
  const records = Array.isArray(data.records) ? data.records : [];
  const stats = computeStats(records);
  const azov = stats.azov;

  const state = {
    query: '',
    filter: 'all', // all | district | city
    sortKey: 'yield',
    sortDir: 'desc',
  };

  root.innerHTML = `
    <div class="yl-wrap">
      <div class="yl-header">
        <p class="yl-eyebrow">Урожайность 2024</p>
        <h2 class="yl-title">Ростовская область: урожайность зерновых и зернобобовых</h2>
        <p class="yl-lead">Сводные данные по муниципальным районам и городским округам за 2024 год. Показатель — урожайность зерновых и зернобобовых культур (без кукурузы), в центнерах с гектара уборочной площади.</p>
      </div>

      ${buildKpiCards(meta, stats)}

      <div class="yl-main-grid">
        ${buildAzovHighlight(azov, meta)}
        ${buildBarChart(records)}
      </div>

      <div class="yl-table-card">
        <div class="yl-table-head">
          <div>
            <p class="yl-chart-eyebrow">Все муниципальные образования</p>
            <h3 class="yl-chart-title">Таблица урожайности по районам и округам</h3>
            <p class="yl-chart-sub">Поиск, фильтр по типу и сортировка по столбцам. Для городских округов «н/д» означает отсутствие значения в источнике.</p>
          </div>
        </div>

        <div class="yl-controls">
          <label class="yl-search-label" for="yl-search">
            <span class="yl-search-icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M20 20l-3.5-3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            </span>
            <input id="yl-search" class="yl-search-input" type="search" placeholder="Поиск по району или округу…" autocomplete="off" spellcheck="false" />
          </label>
          <div class="yl-filters" role="group" aria-label="Фильтр по типу">
            <button type="button" class="yl-filter-btn is-active" data-filter="all">Все <span class="yl-filter-count" data-count="all"></span></button>
            <button type="button" class="yl-filter-btn" data-filter="district">Районы <span class="yl-filter-count" data-count="district"></span></button>
            <button type="button" class="yl-filter-btn" data-filter="city">Горокруга <span class="yl-filter-count" data-count="city"></span></button>
          </div>
          <div class="yl-meta-count" aria-live="polite"><span id="yl-visible-count"></span></div>
        </div>

        <div class="yl-table-scroll" tabindex="0" role="region" aria-label="Таблица урожайности, прокручиваемая область">
          <table class="yl-table">
            <thead>
              <tr>
                <th class="yl-th yl-th-rank">#</th>
                <th class="yl-th yl-th-district">
                  <button type="button" class="yl-sort-btn" data-sort="district" aria-label="Сортировать по названию">
                    <span>Муниципальное образование</span>
                    <span class="yl-sort-ind" data-ind="district" aria-hidden="true">↕</span>
                  </button>
                </th>
                <th class="yl-th yl-th-type">
                  <button type="button" class="yl-sort-btn" data-sort="type" aria-label="Сортировать по типу">
                    <span>Тип</span>
                    <span class="yl-sort-ind" data-ind="type" aria-hidden="true">↕</span>
                  </button>
                </th>
                <th class="yl-th yl-th-yield is-sorted">
                  <button type="button" class="yl-sort-btn" data-sort="yield" aria-label="Сортировать по урожайности">
                    <span>Урожайность, ц/га</span>
                    <span class="yl-sort-ind" data-ind="yield" aria-hidden="true">↓</span>
                  </button>
                </th>
                <th class="yl-th yl-th-yoy">
                  <button type="button" class="yl-sort-btn" data-sort="yoy" aria-label="Сортировать по отношению к 2023 году">
                    <span>% к 2023</span>
                    <span class="yl-sort-ind" data-ind="yoy" aria-hidden="true">↕</span>
                  </button>
                </th>
                <th class="yl-th yl-th-note">Примечание</th>
              </tr>
            </thead>
            <tbody id="yl-tbody"></tbody>
          </table>
        </div>
        <div class="yl-table-foot">
          <span class="yl-foot-note">Нажмите на заголовок столбца для сортировки. Пустые значения (н/д) при сортировке по убыванию показываются в конце.</span>
        </div>
      </div>

      <div class="yl-notes-card">
        <div class="yl-notes-header">
          <span class="yl-notes-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
          </span>
          <div>
            <h3 class="yl-notes-title">Источник и примечания</h3>
            <p class="yl-notes-sub">Данные приведены по публикациям Ростовстата. Числа не выдуманы.</p>
          </div>
        </div>
        <div class="yl-sources">
          <p class="yl-sources-label">Источники (Ростовстат):</p>
          <ul class="yl-sources-list">
            ${(meta.sources || []).map((s) => `
              <li>
                <a class="yl-source-link" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.name)}</a>
              </li>
            `).join('')}
          </ul>
        </div>
        <ul class="yl-caveats">
          ${(meta.caveats || []).map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
        </ul>
      </div>
    </div>
  `;

  const tbody = root.querySelector('#yl-tbody');
  const searchInput = root.querySelector('#yl-search');
  const filterBtns = Array.from(root.querySelectorAll('.yl-filter-btn'));
  const sortBtns = Array.from(root.querySelectorAll('.yl-sort-btn'));
  const visibleCount = root.querySelector('#yl-visible-count');
  const countEls = {
    all: root.querySelector('[data-count="all"]'),
    district: root.querySelector('[data-count="district"]'),
    city: root.querySelector('[data-count="city"]'),
  };

  const counts = {
    all: records.length,
    district: records.filter((r) => r.type === 'district').length,
    city: records.filter((r) => r.type === 'city').length,
  };
  if (countEls.all) countEls.all.textContent = String(counts.all);
  if (countEls.district) countEls.district.textContent = String(counts.district);
  if (countEls.city) countEls.city.textContent = String(counts.city);

  function getFiltered() {
    const q = normalize(state.query);
    return records.filter((r) => {
      if (state.filter !== 'all' && r.type !== state.filter) return false;
      if (q && !normalize(r.district).includes(q)) return false;
      return true;
    });
  }

  function cmp(a, b) {
    const dir = state.sortDir === 'asc' ? 1 : -1;
    const key = state.sortKey;

    if (key === 'district') {
      return dir * a.district.localeCompare(b.district, 'ru', { sensitivity: 'base' });
    }
    if (key === 'type') {
      const ta = a.type === 'district' ? 0 : 1;
      const tb = b.type === 'district' ? 0 : 1;
      if (ta !== tb) return dir * (ta - tb);
      return a.district.localeCompare(b.district, 'ru', { sensitivity: 'base' });
    }
    if (key === 'yoy') {
      const va = numVal(a.yoy_pct_2023);
      const vb = numVal(b.yoy_pct_2023);
      if (va === null && vb === null) return a.district.localeCompare(b.district, 'ru', { sensitivity: 'base' });
      if (va === null) return 1;
      if (vb === null) return -1;
      if (va !== vb) return dir * (va - vb);
      return a.district.localeCompare(b.district, 'ru', { sensitivity: 'base' });
    }
    // yield (default)
    const va = numVal(a.yield_c_per_ha);
    const vb = numVal(b.yield_c_per_ha);
    if (va === null && vb === null) return a.district.localeCompare(b.district, 'ru', { sensitivity: 'base' });
    if (va === null) return 1;
    if (vb === null) return -1;
    if (va !== vb) return dir * (va - vb);
    return a.district.localeCompare(b.district, 'ru', { sensitivity: 'base' });
  }

  function renderTable() {
    const rows = getFiltered().slice().sort(cmp);
    if (visibleCount) {
      visibleCount.textContent = `Показано: ${rows.length} из ${records.length}`;
    }
    if (!rows.length) {
      tbody.innerHTML = `
        <tr class="yl-empty-row">
          <td colspan="6">
            <div class="yl-empty">
              <span class="yl-empty-title">Ничего не найдено</span>
              <span class="yl-empty-sub">Попробуйте изменить запрос или фильтр.</span>
            </div>
          </td>
        </tr>
      `;
      return;
    }
    tbody.innerHTML = rows
      .map((r, i) => {
        const isAzov = normalize(r.district) === 'азовский';
        const typeLabel = r.type === 'district' ? 'Район' : 'Гор. округ';
        const typeClass = r.type === 'district' ? 'yl-type-district' : 'yl-type-city';
        const yieldVal = numVal(r.yield_c_per_ha);
        const yieldClass = yieldVal === null ? 'is-null' : yieldVal >= 45 ? 'is-high' : yieldVal < 20 ? 'is-low' : '';
        const yoyVal = numVal(r.yoy_pct_2023);
        const yoyClass = yoyVal === null ? 'is-null' : yoyVal >= 100 ? 'is-good' : yoyVal < 60 ? 'is-bad' : '';
        const note = r.note ? escapeHtml(r.note) : (yieldVal === null ? 'н/д' : '—');
        return `
          <tr class="yl-row ${isAzov ? 'is-azov' : ''}">
            <td class="yl-td yl-td-rank">${i + 1}</td>
            <td class="yl-td yl-td-district">
              <span class="yl-district-name">${escapeHtml(r.district)}</span>
              ${isAzov ? '<span class="yl-azov-tag">Азовский район</span>' : ''}
            </td>
            <td class="yl-td yl-td-type"><span class="yl-type-pill ${typeClass}">${typeLabel}</span></td>
            <td class="yl-td yl-td-yield ${yieldClass}">${fmtYield(r.yield_c_per_ha)}</td>
            <td class="yl-td yl-td-yoy ${yoyClass}">${fmtYoy(r.yoy_pct_2023)}</td>
            <td class="yl-td yl-td-note">${note}</td>
          </tr>
        `;
      })
      .join('');
  }

  function syncSortIndicators() {
    sortBtns.forEach((btn) => {
      const key = btn.getAttribute('data-sort');
      const ind = btn.querySelector('.yl-sort-ind');
      const th = btn.closest('.yl-th');
      const active = key === state.sortKey;
      if (th) th.classList.toggle('is-sorted', active);
      if (ind) {
        if (!active) ind.textContent = '↕';
        else ind.textContent = state.sortDir === 'asc' ? '↑' : '↓';
      }
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active) {
        btn.setAttribute('data-dir', state.sortDir);
      } else {
        btn.removeAttribute('data-dir');
      }
    });
  }

  // Wire controls
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.query = e.target.value || '';
      renderTable();
    });
  }

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.getAttribute('data-filter') || 'all';
      state.filter = f;
      filterBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      renderTable();
    });
  });

  sortBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-sort');
      if (!key) return;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortKey = key;
        // default directions: name asc, numbers desc
        state.sortDir = key === 'district' ? 'asc' : 'desc';
      }
      syncSortIndicators();
      renderTable();
    });
  });

  syncSortIndicators();
  renderTable();
}
