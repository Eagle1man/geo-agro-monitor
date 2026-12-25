/**
 * Interactive NDVI map section for Azov district demo.
 * Renders into #map (or any provided root).
 */
const DATA = {
  layers: 'assets/data/ndvi_layers.json',
  map: 'assets/data/map.json',
  boundary: 'assets/data/azov_boundary.geojson',
  cropland: 'assets/data/azov_cropland.geojson',
  leaflet: 'vendor/leaflet/leaflet.js',
};

const DEFAULT_CENTER = [47.02, 39.25];
const DEFAULT_ZOOM = 9;
const NDVI_MIN = -0.2;
const NDVI_MAX = 0.9;

function u(path) {
  return new URL(path, document.baseURI).toString();
}

function fmt(value, digits = 3) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return Number(value).toFixed(digits).replace('.', ',');
}
function fmtPct(value, digits = 1) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return (Number(value) * 100).toFixed(digits).replace('.', ',') + ' %';
}
function fmtInt(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return String(Math.round(Number(value)));
}

async function fetchJSON(path) {
  const res = await fetch(u(path), { cache: 'no-store' });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function fetchJSONOptional(path) {
  try {
    return await fetchJSON(path);
  } catch (err) {
    console.warn('[map] optional data unavailable:', path, err);
    return null;
  }
}

function ensureLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (ensureLeaflet._promise) return ensureLeaflet._promise;
  ensureLeaflet._promise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-map-leaflet]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.L), { once: true });
      existing.addEventListener('error', () => reject(new Error('Leaflet load failed')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = u(DATA.leaflet);
    script.async = true;
    script.dataset.mapLeaflet = '1';
    script.onload = () => (window.L ? resolve(window.L) : reject(new Error('Leaflet unavailable after load')));
    script.onerror = () => reject(new Error('Leaflet script load failed'));
    document.head.appendChild(script);
  });
  return ensureLeaflet._promise;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeLayer(layer) {
  if (!layer || !layer.file) return null;
  const file = String(layer.file);
  const resolved = file.startsWith('assets/') ? file : `assets/data/${file.replace(/^\/+/, '')}`;
  return { ...layer, file: resolved };
}

function buildLegendGradient() {
  // RdYlGn-like gradient for NDVI -0.2..0.9
  return 'linear-gradient(90deg, #a50026 0%, #d73027 10%, #f46d43 20%, #fdae61 32%, #fee08b 45%, #d9ef8b 58%, #a6d96a 72%, #66bd63 84%, #1a9850 100%)';
}

function buildSeasonalStrip(season) {
  if (!Array.isArray(season) || season.length === 0) {
    return '<p class="map-muted">Сезонные данные недоступны.</p>';
  }
  const values = season.flatMap((m) => [m.district_mean, m.cropland_mean]).filter((v) => Number.isFinite(v));
  const minV = Math.min(0, ...values);
  const maxV = Math.max(0.7, ...values);
  const range = maxV - minV || 1;
  const W = 720;
  const H = 180;
  const pad = { top: 18, right: 18, bottom: 34, left: 42 };
  const iw = W - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;
  const x = (i) => pad.left + (i * iw) / Math.max(1, season.length - 1);
  const y = (v) => pad.top + ih - ((v - minV) / range) * ih;

  const yTicks = [0, 0.2, 0.4, 0.6].filter((t) => t >= minV - 0.001 && t <= maxV + 0.001);
  const grid = yTicks.map((t) => {
    const yy = y(t);
    const yyText = yy.toFixed(1);
    return `<line x1="${pad.left}" y1="${yyText}" x2="${(W - pad.right).toFixed(1)}" y2="${yyText}" class="map-chart-grid"/>
      <text x="${(pad.left - 8).toFixed(1)}" y="${(yy + 4).toFixed(1)}" class="map-chart-tick" text-anchor="end">${fmt(t, 1)}</text>`;
  }).join('');

  const districtPts = season.map((m, i) => `${x(i).toFixed(1)},${y(Number(m.district_mean)).toFixed(1)}`).join(' ');
  const croplandPts = season.map((m, i) => `${x(i).toFixed(1)},${y(Number(m.cropland_mean)).toFixed(1)}`).join(' ');

  const dots = season.map((m, i) => {
    const dx = x(i).toFixed(1);
    const dy = y(Number(m.district_mean)).toFixed(1);
    const cy = y(Number(m.cropland_mean)).toFixed(1);
    const raster = m.has_raster
      ? '<circle cx="' + dx + '" cy="' + (pad.top + ih + 18).toFixed(1) + '" r="3" class="map-chart-raster-dot"><title>Есть растровый слой в демо</title></circle>'
      : '';
    return `
      <g>
        <circle cx="${dx}" cy="${dy}" r="3.5" class="map-chart-dot map-chart-dot--district"><title>${escapeHtml(m.label_full)}: район ${fmt(m.district_mean)}</title></circle>
        <circle cx="${dx}" cy="${cy}" r="3.5" class="map-chart-dot map-chart-dot--cropland"><title>${escapeHtml(m.label_full)}: с/х угодья ${fmt(m.cropland_mean)}</title></circle>
        <text x="${dx}" y="${(H - 6).toFixed(1)}" class="map-chart-label" text-anchor="middle">${escapeHtml(m.label)}</text>
        ${raster}
      </g>`;
  }).join('');

  return `
    <div class="map-seasonal" aria-label="Сезонный профиль NDVI">
      <div class="map-seasonal__head">
        <div>
          <p class="map-eyebrow">Сезонный контекст</p>
          <h3 class="map-seasonal__title">NDVI по месяцам, апрель–сентябрь 2025</h3>
        </div>
        <div class="map-seasonal__legend" aria-label="Легенда графика">
          <span class="map-swatch map-swatch--district"></span><span>Среднее по району</span>
          <span class="map-swatch map-swatch--cropland"></span><span>Среднее по с/х угодьям</span>
          <span class="map-swatch map-swatch--raster"></span><span>Есть растровый слой в демо</span>
        </div>
      </div>
      <div class="map-seasonal__chart-wrap">
        <svg class="map-seasonal__chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="График среднего NDVI по району и сельхозугодьям с апреля по сентябрь 2025">
          <title>Средний NDVI по Азовскому району и маске сельхозугодий, апрель–сентябрь 2025</title>
          ${grid}
          <polyline points="${districtPts}" class="map-chart-line map-chart-line--district" />
          <polyline points="${croplandPts}" class="map-chart-line map-chart-line--cropland" />
          ${dots}
        </svg>
      </div>
      <div class="map-seasonal__table-wrap">
        <table class="map-seasonal__table">
          <thead>
            <tr>
              <th>Месяц</th>
              <th>Район</th>
              <th>С/х угодья</th>
              <th>Сцены</th>
              <th>Слой</th>
            </tr>
          </thead>
          <tbody>
            ${season.map((m) => `
              <tr class="${m.has_raster ? 'is-raster' : ''}">
                <td>${escapeHtml(m.label_full)}</td>
                <td class="map-num">${fmt(m.district_mean)}</td>
                <td class="map-num">${fmt(m.cropland_mean)}</td>
                <td class="map-num">${fmtInt(m.scenes)}</td>
                <td>${m.has_raster ? '<span class="map-pill map-pill--ok">в демо</span>' : '<span class="map-pill">метрика</span>'}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

function statCard(label, value, note) {
  return `
    <div class="map-stat">
      <div class="map-stat__label">${escapeHtml(label)}</div>
      <div class="map-stat__value">${value}</div>
      ${note ? `<div class="map-stat__note">${escapeHtml(note)}</div>` : ''}
    </div>`;
}

function renderShell(root, state) {
  const season = state.mapData && Array.isArray(state.mapData.season) ? state.mapData.season : [];
  const legend = (state.mapData && state.mapData.legend) || (state.layerCatalog && state.layerCatalog.legend) || {};
  const legendMin = legend.min ?? NDVI_MIN;
  const legendMid = legend.mid ?? 0.35;
  const legendMax = legend.max ?? NDVI_MAX;
  const low = legend.low || 'низкий';
  const midLabel = legend.mid_label || 'средний';
  const high = legend.high || 'высокий';
  const methodNote = (state.layerCatalog && state.layerCatalog.method_note) || (state.mapData && state.mapData.method_note) || '';
  const honestNote = (state.mapData && state.mapData.honest_note) || '';
  const coverageNote = (state.mapData && state.mapData.coverage_note) || '';

  root.classList.add('map-section');
  root.innerHTML = `
    <div class="map-section__inner">
      <div class="map-section__header">
        <p class="map-eyebrow">Интерактивная карта</p>
        <h2 class="map-section__title">NDVI Азовского района</h2>
        <p class="map-section__lead">Спутниковая вегетационная картина сельхозугодий района: переключайте месяцы, сравнивайте средние значения и смотрите границу района поверх подложки OpenStreetMap.</p>
      </div>

      <div class="map-layout">
        <div class="map-canvas-wrap">
          <div id="az-map" class="map-canvas" role="application" aria-label="Интерактивная карта NDVI Азовского района" tabindex="0"></div>
          <div class="map-canvas-overlay" aria-hidden="true">
            <span class="map-canvas-overlay__badge">Sentinel-2 L2A · NDVI</span>
          </div>
          <div class="map-status" id="map-status" role="status" aria-live="polite"></div>
        </div>

        <aside class="map-panel" aria-label="Управление слоями карты">
          <div class="map-panel__block">
            <div class="map-panel__label">Месяц съёмки</div>
            <div class="map-months" id="map-months" aria-label="Выбор месяца"></div>
            <p class="map-muted map-muted--small" id="map-layer-note"></p>
          </div>

          <div class="map-panel__block">
            <div class="map-panel__label">Слои</div>
            <label class="map-toggle">
              <input type="checkbox" id="map-toggle-cropland">
              <span class="map-toggle__ui"></span>
              <span class="map-toggle__text">Сельхозземли OSM</span>
              <span class="map-toggle__count" id="map-cropland-count"></span>
            </label>
            <label class="map-toggle">
              <input type="checkbox" id="map-toggle-boundary" checked>
              <span class="map-toggle__ui"></span>
              <span class="map-toggle__text">Граница района</span>
            </label>
          </div>

          <div class="map-panel__block">
            <div class="map-panel__label-row">
              <span class="map-panel__label">Прозрачность NDVI</span>
              <span class="map-panel__value" id="map-opacity-value">78%</span>
            </div>
            <input type="range" id="map-opacity" class="map-range" min="0" max="100" value="78" aria-label="Прозрачность слоя NDVI">
            <div class="map-range__ticks" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
          </div>

          <div class="map-panel__block">
            <div class="map-panel__label">Шкала NDVI</div>
            <div class="map-legend">
              <div class="map-legend__bar" style="background:${buildLegendGradient()}" aria-hidden="true"></div>
              <div class="map-legend__ticks">
                <span>${fmt(legendMin, 1)}</span>
                <span>${fmt(legendMid, 2)}</span>
                <span>${fmt(legendMax, 1)}</span>
              </div>
              <div class="map-legend__labels">
                <span>${escapeHtml(low)}</span>
                <span>${escapeHtml(midLabel)}</span>
                <span>${escapeHtml(high)}</span>
              </div>
            </div>
          </div>

          <div class="map-panel__block">
            <div class="map-panel__label">Показатели выбранного слоя</div>
            <div class="map-stats" id="map-stats">
              ${statCard('Средний NDVI (район)', '—', '')}
              ${statCard('Средний NDVI (с/х)', '—', '')}
              ${statCard('Валидные пиксели', '—', '')}
              ${statCard('Сцен Sentinel-2', '—', '')}
            </div>
          </div>

          <div class="map-panel__block map-panel__block--note">
            <p class="map-note" id="map-method-note">${escapeHtml(methodNote)}</p>
            ${coverageNote ? `<p class="map-note map-note--muted">${escapeHtml(coverageNote)}</p>` : ''}
            ${honestNote ? `<p class="map-note map-note--honest"><span class="map-note__mark">Примечание.</span> ${escapeHtml(honestNote)}</p>` : ''}
          </div>
        </aside>
      </div>

      <div class="map-seasonal-wrap">
        ${buildSeasonalStrip(season)}
      </div>
    </div>
  `;
}

function setStatus(root, message, kind) {
  const el = root.querySelector('#map-status');
  if (!el) return;
  el.textContent = message || '';
  el.className = 'map-status' + (kind ? ' map-status--' + kind : '') + (message ? ' is-visible' : '');
}

function clearLayerStatus(root) {
  const el = root.querySelector('#map-status');
  if (!el || !el.textContent) return;
  const t = el.textContent;
  // Clear only messages produced by layer loading/switching, keep boundary/cropland warnings.
  if (t.includes('не загрузился') || t.includes('не указаны границы') || t.includes('Слой для выбранного месяца не найден')) {
    setStatus(root, '', '');
  }
}

function updateStats(root, layer) {
  const stats = root.querySelector('#map-stats');
  if (!stats) return;
  if (!layer) {
    stats.innerHTML = [
      statCard('Средний NDVI (район)', '—', ''),
      statCard('Средний NDVI (с/х)', '—', ''),
      statCard('Валидные пиксели', '—', ''),
      statCard('Сцен Sentinel-2', '—', ''),
    ].join('');
    return;
  }
  const note = layer.label || '';
  stats.innerHTML = [
    statCard('Средний NDVI (район)', fmt(layer.district_mean, 3), note),
    statCard('Средний NDVI (с/х)', fmt(layer.cropland_mean, 3), note),
    statCard('Валидные пиксели', fmtPct(layer.valid_fraction, 1), 'доля валидных наблюдений'),
    statCard('Сцен Sentinel-2', fmtInt(layer.scenes), 'использовано сцен за месяц'),
  ].join('');
}

function buildMonthButtons(root, layers, activeId, onSelect) {
  const wrap = root.querySelector('#map-months');
  if (!wrap) return;
  if (!layers.length) {
    wrap.innerHTML = '<span class="map-muted">Слои не найдены</span>';
    return;
  }
  wrap.innerHTML = layers.map((layer) => {
    const active = layer.id === activeId;
    const label = layer.short || layer.label || layer.id;
    return `<button type="button" class="map-month-btn${active ? ' is-active' : ''}" data-layer-id="${escapeHtml(layer.id)}" aria-pressed="${active ? 'true' : 'false'}" title="${escapeHtml(layer.label || layer.id)}">${escapeHtml(label)}</button>`;
  }).join('');
  wrap.querySelectorAll('[data-layer-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-layer-id');
      if (id) onSelect(id);
    });
  });
}

function markActiveMonth(root, activeId) {
  root.querySelectorAll('.map-month-btn[data-layer-id]').forEach((btn) => {
    const active = btn.getAttribute('data-layer-id') === activeId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function updateLayerNote(root, layer) {
  const el = root.querySelector('#map-layer-note');
  if (!el) return;
  if (!layer) {
    el.textContent = 'Растровый NDVI-слой для выбранного месяца недоступен.';
    return;
  }
  const parts = [];
  if (layer.label) parts.push(layer.label);
  if (layer.note) parts.push(layer.note);
  el.textContent = parts.join('. ');
}

function getInitialLayerId(layers) {
  if (!layers.length) return null;
  const preferred = layers.find((l) => l.id === '2025-05');
  return (preferred || layers[0]).id;
}

async function initMap(root, state) {
  const L = await ensureLeaflet();
  const mapEl = root.querySelector('#az-map');
  if (!mapEl) throw new Error('Map container not found');

  const map = L.map(mapEl, {
    center: DEFAULT_CENTER,
    zoom: DEFAULT_ZOOM,
    scrollWheelZoom: false,
    preferCanvas: true,
    zoomControl: true,
  });

  // Enable scroll wheel zoom after user interaction (click/focus) to avoid page-scroll hijack.
  const enableScrollZoom = () => {
    map.scrollWheelZoom.enable();
  };
  map.once('click', enableScrollZoom);
  map.once('focus', enableScrollZoom);
  mapEl.addEventListener('focus', enableScrollZoom, { once: true });

  const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  });
  osm.addTo(map);

  // Panes for predictable ordering.
  map.createPane('ndviPane');
  map.getPane('ndviPane').style.zIndex = 350;
  map.getPane('ndviPane').style.pointerEvents = 'none';
  map.createPane('boundaryPane');
  map.getPane('boundaryPane').style.zIndex = 420;
  map.getPane('boundaryPane').style.pointerEvents = 'none';
  map.createPane('croplandPane');
  map.getPane('croplandPane').style.zIndex = 390;
  map.getPane('croplandPane').style.pointerEvents = 'none';

  state.map = map;
  state.L = L;
  state.layers = {};
  state.currentLayerId = null;
  state.boundaryLayer = null;
  state.croplandLayer = null;
  state.ndviOverlay = null;
  state.opacity = 0.78;

  // Boundary
  if (state.boundary) {
    try {
      state.boundaryLayer = L.geoJSON(state.boundary, {
        pane: 'boundaryPane',
        style: {
          color: '#1f5a3a',
          weight: 2,
          dashArray: '6 4',
          fillColor: '#1f5a3a',
          fillOpacity: 0.03,
          opacity: 0.95,
        },
      }).addTo(map);
      try {
        map.fitBounds(state.boundaryLayer.getBounds(), { padding: [16, 16] });
      } catch (_) {
        /* ignore */
      }
    } catch (err) {
      console.warn('[map] boundary render failed', err);
      setStatus(root, 'Граница района не загрузилась, но карта работает.', 'warn');
    }
  }

  // Cropland (default off)
  if (state.cropland) {
    try {
      state.croplandLayer = L.geoJSON(state.cropland, {
        pane: 'croplandPane',
        interactive: false,
        style: {
          color: '#1f6f43',
          weight: 0.7,
          fillColor: '#4ea36a',
          fillOpacity: 0.22,
          opacity: 0.8,
        },
      });
      const count = state.cropland.features ? state.cropland.features.length : null;
      const countEl = root.querySelector('#map-cropland-count');
      if (countEl && count) countEl.textContent = String(count);
    } catch (err) {
      console.warn('[map] cropland render failed', err);
      const countEl = root.querySelector('#map-cropland-count');
      if (countEl) countEl.textContent = 'н/д';
    }
  } else {
    const countEl = root.querySelector('#map-cropland-count');
    if (countEl) countEl.textContent = 'н/д';
  }

  // Invalidate size after mount/layout.
  const invalidate = () => {
    try { map.invalidateSize(); } catch (_) { /* noop */ }
  };
  setTimeout(invalidate, 0);
  setTimeout(invalidate, 120);
  setTimeout(invalidate, 400);
  window.addEventListener('resize', invalidate, { passive: true });
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => invalidate());
    ro.observe(mapEl);
    state._ro = ro;
  }

  return map;
}

function setOverlayOpacity(state, opacity) {
  state.opacity = opacity;
  if (state.ndviOverlay && typeof state.ndviOverlay.setOpacity === 'function') {
    state.ndviOverlay.setOpacity(opacity);
  }
}

function showLayer(root, state, layerId) {
  const L = state.L;
  const map = state.map;
  if (!L || !map) return;
  const layer = (state.layerList || []).find((l) => l.id === layerId);
  if (!layer) {
    updateStats(root, null);
    updateLayerNote(root, null);
    setStatus(root, 'Слой для выбранного месяца не найден.', 'warn');
    return;
  }

  // Remove previous overlay
  if (state.ndviOverlay) {
    try { map.removeLayer(state.ndviOverlay); } catch (_) { /* noop */ }
    state.ndviOverlay = null;
  }

  clearLayerStatus(root);
  state.currentLayerId = layerId;
  markActiveMonth(root, layerId);
  updateStats(root, layer);
  updateLayerNote(root, layer);

  if (!layer.bounds || !Array.isArray(layer.bounds) || layer.bounds.length !== 2) {
    setStatus(root, `Для слоя «${layer.label || layer.id}» не указаны границы (bounds).`, 'warn');
    return;
  }

  const url = u(layer.file);
  const overlay = L.imageOverlay(url, layer.bounds, {
    opacity: state.opacity,
    pane: 'ndviPane',
    interactive: false,
    className: 'map-ndvi-overlay',
    alt: `NDVI слой: ${layer.label || layer.id}`,
    crossOrigin: true,
  });

  let loadFailed = false;
  overlay.on('error', () => {
    loadFailed = true;
    console.warn('[map] NDVI raster failed to load:', url);
    setStatus(root, `Растровый слой «${layer.label || layer.id}» не найден или не загрузился. Показаны границы и подложка.`, 'warn');
    try { map.removeLayer(overlay); } catch (_) { /* noop */ }
    if (state.ndviOverlay === overlay) state.ndviOverlay = null;
  });
  overlay.on('load', () => {
    if (!loadFailed) clearLayerStatus(root);
  });

  overlay.addTo(map);
  state.ndviOverlay = overlay;

  // Keep view sensible: if boundary exists fit to it, else fit to overlay.
  if (!state.boundaryLayer) {
    try { map.fitBounds(L.latLngBounds(layer.bounds), { padding: [16, 16] }); } catch (_) { /* noop */ }
  }
}

function wireControls(root, state) {
  const opacity = root.querySelector('#map-opacity');
  const opacityValue = root.querySelector('#map-opacity-value');
  if (opacity) {
    const apply = () => {
      const val = Math.max(0, Math.min(100, Number(opacity.value)));
      if (opacityValue) opacityValue.textContent = val + '%';
      setOverlayOpacity(state, val / 100);
    };
    opacity.addEventListener('input', apply);
    apply();
  }

  const boundaryToggle = root.querySelector('#map-toggle-boundary');
  if (boundaryToggle) {
    boundaryToggle.addEventListener('change', () => {
      if (!state.map || !state.boundaryLayer) {
        if (boundaryToggle.checked) {
          setStatus(root, 'Слой границы района недоступен.', 'warn');
          boundaryToggle.checked = false;
        }
        return;
      }
      if (boundaryToggle.checked) state.boundaryLayer.addTo(state.map);
      else state.map.removeLayer(state.boundaryLayer);
    });
    // Sync initial state (checked by default)
    if (!state.boundaryLayer) {
      boundaryToggle.checked = false;
      boundaryToggle.disabled = true;
      const label = boundaryToggle.closest('.map-toggle');
      if (label) label.classList.add('is-disabled');
    }
  }

  const croplandToggle = root.querySelector('#map-toggle-cropland');
  if (croplandToggle) {
    croplandToggle.addEventListener('change', () => {
      if (!state.map || !state.croplandLayer) {
        if (croplandToggle.checked) {
          setStatus(root, 'Слой сельхозземель OSM недоступен.', 'warn');
          croplandToggle.checked = false;
        }
        return;
      }
      if (croplandToggle.checked) state.croplandLayer.addTo(state.map);
      else state.map.removeLayer(state.croplandLayer);
    });
    if (!state.croplandLayer) {
      croplandToggle.checked = false;
      croplandToggle.disabled = true;
      const label = croplandToggle.closest('.map-toggle');
      if (label) label.classList.add('is-disabled');
    }
  }
}

export async function renderMap(root) {
  if (!root) return;
  if (root.dataset.mapReady === 'loading' || root.dataset.mapReady === '1') return;
  root.dataset.mapReady = 'loading';

  const state = {
    root,
    map: null,
    L: null,
    layerCatalog: null,
    mapData: null,
    boundary: null,
    cropland: null,
    layerList: [],
    currentLayerId: null,
    ndviOverlay: null,
    boundaryLayer: null,
    croplandLayer: null,
    opacity: 0.78,
  };

  try {
    // Load data in parallel. Boundary/cropland/catalog/mapData are independent.
    const [layerCatalog, mapData, boundary, cropland] = await Promise.all([
      fetchJSONOptional(DATA.layers),
      fetchJSONOptional(DATA.map),
      fetchJSONOptional(DATA.boundary),
      fetchJSONOptional(DATA.cropland),
    ]);

    state.layerCatalog = layerCatalog;
    state.mapData = mapData;
    state.boundary = boundary;
    state.cropland = cropland;

    const rawLayers = layerCatalog && Array.isArray(layerCatalog.layers) ? layerCatalog.layers : [];
    state.layerList = rawLayers.map(normalizeLayer).filter(Boolean);

    renderShell(root, state);

    // Build month buttons
    const initialId = getInitialLayerId(state.layerList);
    buildMonthButtons(root, state.layerList, initialId, (id) => showLayer(root, state, id));

    // Init map (Leaflet)
    await initMap(root, state);
    wireControls(root, state);

    // Initial layer
    if (initialId) {
      showLayer(root, state, initialId);
    } else {
      updateStats(root, null);
      updateLayerNote(root, null);
      setStatus(root, 'Каталог слоёв NDVI не найден. Отображены базовая карта и доступные контуры.', 'warn');
    }

    // If no boundary, but we have an overlay later, fitBounds handled in showLayer.
    // If no boundary and no layers, keep default view.
    if (!state.boundaryLayer && !state.layerList.length) {
      try { state.map.setView(DEFAULT_CENTER, DEFAULT_ZOOM); } catch (_) { /* noop */ }
    }

    root.dataset.mapReady = '1';
  } catch (err) {
    console.error('[map] render failed', err);
    root.dataset.mapReady = 'error';
    root.classList.add('map-section');
    root.innerHTML = `
      <div class="map-section__inner">
        <div class="map-section__header">
          <p class="map-eyebrow">Интерактивная карта</p>
          <h2 class="map-section__title">NDVI Азовского района</h2>
          <p class="map-error">Не удалось загрузить карту. Проверьте, что файлы <code>vendor/leaflet/leaflet.js</code> и данные в <code>assets/data/</code> доступны.</p>
        </div>
      </div>`;
  }
}

export default renderMap;
