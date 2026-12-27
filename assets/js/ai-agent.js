/**
 * Self-contained AI agent demo module (Task 19).
 * Renders a local deterministic search/evaluation UI over ai_parcels.json.
 * No backend required; optional external API base can be used as primary with local fallback.
 *
 * Export: renderAiAgent(root, ctx?)
 */
const DATA_URL = new URL('../data/ai_parcels.json', import.meta.url);
const LEAFLET_JS = new URL('../../vendor/leaflet/leaflet.js', import.meta.url);
const LEAFLET_CSS = new URL('../../vendor/leaflet/leaflet.css', import.meta.url);

const CONF = {
  high: { label: 'Высокая', u: 0.12 },
  medium: { label: 'Средняя', u: 0.22 },
  low: { label: 'Низкая', u: 0.35 },
  none: { label: 'Нет NDVI', u: null },
};

const CROP_ALIASES = [
  { id: 'winter_wheat', patterns: ['озимая пшеница', 'озимая', 'озимую', 'озиму', 'пшениц'] },
  { id: 'spring_barley', patterns: ['ячмен'] },
  { id: 'corn_grain', patterns: ['кукуруз'] },
  { id: 'sunflower', patterns: ['подсолнеч', 'подсолнух'] },
  { id: 'potato', patterns: ['картоф', 'картош'] },
  { id: 'soy', patterns: ['соя', 'сои', 'сою'] },
  { id: 'peas', patterns: ['горох'] },
  { id: 'rapeseed', patterns: ['рапс'] },
  { id: 'grain_legumes', patterns: ['зернов', 'зернобоб', 'зерно'] },
];

const SORTS = [
  { value: 'optimal', label: 'Оптимальный' },
  { value: 'yield_desc', label: 'Урожайность ↓' },
  { value: 'profitability_desc', label: 'Рентабельность ↓' },
  { value: 'net_desc', label: 'Чистый доход ↓' },
  { value: 'price_asc', label: 'Цена/га ↑' },
  { value: 'area_desc', label: 'Площадь ↓' },
];

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function n(v) { if (v === null || v === undefined || v === '') return null; const x = Number(v); return Number.isFinite(x) ? x : null; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function r2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }
function r4(v) { return Math.round((v + Number.EPSILON) * 10000) / 10000; }
function fmt(v, d = 2) { if (v === null || v === undefined || !Number.isFinite(Number(v))) return '—'; return Number(v).toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }); }
function fmtRub(v, d = 2) { const s = fmt(v, d); return s === '—' ? s : `${s} ₽`; }
function fmtHa(v) { const s = fmt(v, 2); return s === '—' ? s : `${s} га`; }
function fmtPct(v) { const s = fmt(v, 1); return s === '—' ? s : `${s} %`; }
function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9\s.:,-]/gi, ' ').replace(/\s+/g, ' ').trim(); }
function cadKey(s) { return String(s || '').replace(/\s+/g, '').trim(); }

function confidence(conf) { return CONF[conf] || CONF.none; }
function uncertainty(conf) { const c = confidence(conf); return typeof c.u === 'number' ? c.u : null; }

function detectCrop(text, crops) {
  const t = norm(text);
  for (const alias of CROP_ALIASES) {
    if (alias.patterns.some((p) => t.includes(norm(p)))) {
      const crop = crops.find((c) => c.id === alias.id);
      if (crop) return crop;
    }
  }
  return crops.find((c) => c.id === 'grain_legumes') || crops[0] || null;
}

function parseNumberToken(raw) {
  if (!raw) return null;
  const s = String(raw).replace(/\s+/g, '').replace(',', '.');
  const m = s.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const v = Number(m[0]);
  return Number.isFinite(v) ? v : null;
}

function parseBudgetRub(text) {
  const t = norm(text);
  // "бюджет 20 млн", "до 50 миллионов", "бюджет 5 000 000", "20 млн руб"
  const mMln = t.match(/(?:бюджет|до|не дороже|лимит)?\s*(\d+(?:[\s.,]\d+)?)\s*(?:млн|миллион\w*|mln)\s*(?:руб\w*|р\.?|₽)?/i);
  if (mMln) {
    const v = parseNumberToken(mMln[1]);
    if (v !== null) return v * 1000000;
  }
  const mRub = t.match(/(?:бюджет|до|не дороже|лимит)\s*(\d[\d\s.,]{3,})\s*(?:руб\w*|р\.?|₽)?/i);
  if (mRub) {
    const v = parseNumberToken(mRub[1]);
    if (v !== null && v >= 10000) return v;
  }
  return null;
}

function parseArea(text) {
  const t = norm(text);
  const out = { target: null, min: null, max: null };
  // range: от 50 до 100 га / 50-100 га
  const range = t.match(/(?:от\s*)?(\d+(?:[\s.,]\d+)?)\s*(?:-|до)\s*(\d+(?:[\s.,]\d+)?)\s*(?:га|гектар\w*)/i);
  if (range) {
    const a = parseNumberToken(range[1]);
    const b = parseNumberToken(range[2]);
    if (a !== null && b !== null) { out.min = Math.min(a, b); out.max = Math.max(a, b); return out; }
  }
  // до 100 га
  const maxM = t.match(/(?:до|не более|максимум|max|<=?)\s*(\d+(?:[\s.,]\d+)?)\s*(?:га|гектар\w*)/i);
  if (maxM) { const v = parseNumberToken(maxM[1]); if (v !== null) { out.max = v; return out; } }
  // от 50 га
  const minM = t.match(/(?:от|не менее|минимум|min|>=?)\s*(\d+(?:[\s.,]\d+)?)\s*(?:га|гектар\w*)/i);
  if (minM) { const v = parseNumberToken(minM[1]); if (v !== null) { out.min = v; return out; } }
  // около/примерно/на 100 га
  const near = t.match(/(?:около|примерно|порядка|на|~)\s*(\d+(?:[\s.,]\d+)?)\s*(?:га|гектар\w*)/i);
  if (near) { const v = parseNumberToken(near[1]); if (v !== null) { out.target = v; return out; } }
  // plain "100 га" (treat as target)
  const plain = t.match(/(?:^|\s)(\d+(?:[\s.,]\d+)?)\s*(?:га|гектар\w*)(?:\s|$|[,.])/i);
  if (plain) {
    // avoid capturing "бюджет ... млн" false positives by requiring га
    const v = parseNumberToken(plain[1]);
    if (v !== null) { out.target = v; return out; }
  }
  return out;
}

function parseTopN(text, fallback = 5) {
  const t = norm(text);
  const m = t.match(/(\d{1,2})\s*(?:участ\w*|вариант\w*|кандидат\w*|объект\w*|шт)/i);
  if (m) {
    const v = parseNumberToken(m[1]);
    if (v !== null && v >= 1 && v <= 20) return Math.round(v);
  }
  const m2 = t.match(/(?:топ|top)\s*-?\s*(\d{1,2})/i);
  if (m2) { const v = parseNumberToken(m2[1]); if (v !== null && v >= 1 && v <= 20) return Math.round(v); }
  return fallback;
}

function parseSort(text, fallback = 'optimal') {
  const t = norm(text);
  if (/(дешев|цена|стоимост|budget|price)/i.test(t)) return 'price_asc';
  if (/(урожайн|продуктивн|ndvi)/i.test(t)) return 'yield_desc';
  if (/(рентабельн|прибыль|выгод|доходн|марж)/i.test(t)) return 'profitability_desc';
  if (/(площад|больш)/i.test(t)) return 'area_desc';
  if (/(оптималь|лучш|рекоменд)/i.test(t)) return 'optimal';
  return fallback;
}

function parseAgri(text, fallback = true) {
  const t = norm(text);
  if (/(все|люб\w*\s+категор|не\s+только\s+сельхоз|включая\s+не\s+сельхоз)/i.test(t)) return false;
  if (/(только\s+сельхоз|сельхоз|агри|сх)/i.test(t)) return true;
  return fallback;
}

function parseQuery(text, crops, defaults) {
  const crop = detectCrop(text, crops);
  const area = parseArea(text);
  const budget = parseBudgetRub(text);
  const topN = parseTopN(text, defaults.topN || 5);
  const sort = parseSort(text, defaults.sort || 'optimal');
  const agriOnly = parseAgri(text, defaults.agriOnly !== false);
  return { crop, ...area, budget, topN, sort, agriOnly };
}

function getCrop(crops, id) { return crops.find((c) => c.id === id) || crops.find((c) => c.id === 'grain_legumes') || crops[0] || null; }

function evaluateParcel(parcel, crop, opts) {
  const area = n(parcel.area);
  const idx = n(parcel.idx);
  const conf = parcel.conf || 'none';
  const cadPerHa = n(parcel.cad_per_ha);
  const cadValue = n(parcel.cad_value);
  const baseYield = n(crop && crop.base_yield_c_per_ha) ?? 40.1;
  const price = n(opts.priceRubPerT) ?? n(crop && crop.price_rub_per_t) ?? 16000;
  const cost = n(opts.costRubPerHa) ?? n(crop && crop.cost_rub_per_ha) ?? 38000;
  const capRate = n(opts.capRate) ?? 0.05;
  const cadAreaHa = n(parcel.cad_area_ha);

  const base = {
    ...parcel,
    area: area ?? 0,
    idx,
    conf,
    cad_per_ha: cadPerHa !== null && cadPerHa > 0 ? cadPerHa : null,
    cad_value: cadValue !== null && cadValue > 0 ? cadValue : null,
    cad_area_ha: cadAreaHa,
    crop_id: crop ? crop.id : null,
    crop_name: crop ? (crop.short_name || crop.name || crop.id) : null,
    price_rub_per_t: price,
    cost_rub_per_ha: cost,
    cap_rate: capRate,
    yield_c_per_ha: null,
    yield_low_c_per_ha: null,
    yield_high_c_per_ha: null,
    yield_t_per_ha: null,
    gross_rub: null,
    costs_rub: null,
    net_rub: null,
    net_per_ha_rub: null,
    profitability_pct: null,
    land_value_rub: null,
    land_value_per_ha_rub: null,
    cad_total_rub: null,
    mismatch_pct: null,
    status: 'no_ndvi',
  };

  // cadastral total for budget check (prefer cad_per_ha*area; fallback cad_value)
  if (base.cad_per_ha !== null && area !== null && area > 0) base.cad_total_rub = r2(base.cad_per_ha * area);
  else if (base.cad_value !== null) base.cad_total_rub = r2(base.cad_value);

  if (cadAreaHa !== null && cadAreaHa > 0 && area !== null && area > 0) {
    base.mismatch_pct = r2(Math.abs(cadAreaHa - area) / cadAreaHa * 100);
  }

  if (idx === null || area === null || area <= 0) return base;

  const u = uncertainty(conf) ?? 0.35;
  const yieldC = baseYield * idx;
  const yieldLow = Math.max(0, yieldC * (1 - u));
  const yieldHigh = yieldC * (1 + u);
  const yieldT = yieldC / 10;
  const gross = area * yieldT * price;
  const costs = area * cost;
  const net = gross - costs;
  const landValue = Math.max(net, 0) / capRate;

  return {
    ...base,
    status: 'ok',
    yield_c_per_ha: r2(yieldC),
    yield_low_c_per_ha: r2(yieldLow),
    yield_high_c_per_ha: r2(yieldHigh),
    yield_t_per_ha: r4(yieldT),
    gross_rub: r2(gross),
    costs_rub: r2(costs),
    net_rub: r2(net),
    net_per_ha_rub: r2(net / area),
    profitability_pct: costs > 0 ? r2((net / costs) * 100) : null,
    land_value_rub: r2(landValue),
    land_value_per_ha_rub: r2(landValue / area),
  };
}

function warningsFor(p) {
  const w = [];
  if (p.status !== 'ok') w.push('Нет NDVI — оценка урожая/дохода недоступна');
  if (!p.agri) w.push('Категория не СХН (не сельхозназначение)');
  if (!p.cad) w.push('Нет кадастрового номера в привязке');
  if (p.cad_per_ha === null) w.push('Нет кадастровой стоимости за га');
  if (p.mismatch_pct !== null && p.mismatch_pct > 10) w.push(`Расхождение площади OSM и кадастра: ${fmt(p.mismatch_pct, 1)}%`);
  if (p.conf === 'low') w.push('Низкая уверенность NDVI (мало наблюдений)');
  if (p.conf === 'medium') w.push('Средняя уверенность NDVI');
  if (p.net_rub !== null && p.net_rub < 0) w.push('Отрицательный чистый доход при текущем сценарии');
  if (!p.rep_lat || !p.rep_lon) w.push('Нет координат для карты');
  return w;
}

function filterAndRank(parcels, crop, query, opts) {
  const agriOnly = query.agriOnly !== false;
  const target = n(query.target);
  const minA = n(query.min);
  const maxA = n(query.max);
  const budget = n(query.budget);
  const tolPct = n(opts.areaTolerancePct) ?? 15;

  const evaluated = parcels.map((p) => evaluateParcel(p, crop, opts));
  const filtered = evaluated.filter((p) => {
    if (agriOnly && !p.agri) return false;
    const area = n(p.area) ?? 0;
    if (target !== null) {
      const tol = Math.max(1, target * tolPct / 100);
      if (Math.abs(area - target) > tol) return false;
    }
    if (minA !== null && area < minA) return false;
    if (maxA !== null && area > maxA) return false;
    if (budget !== null) {
      if (p.cad_total_rub === null) return false;
      if (p.cad_total_rub > budget) return false;
    }
    return true;
  });

  const scored = filtered.map((p) => ({ p, score: scoreParcel(p, query) }));
  const sort = query.sort || 'optimal';
  scored.sort((a, b) => {
    if (sort === 'yield_desc') return (n(b.p.yield_c_per_ha) ?? -1) - (n(a.p.yield_c_per_ha) ?? -1) || (b.p.area - a.p.area);
    if (sort === 'profitability_desc') return (n(b.p.profitability_pct) ?? -9999) - (n(a.p.profitability_pct) ?? -9999) || (n(b.p.net_rub) ?? -1) - (n(a.p.net_rub) ?? -1);
    if (sort === 'net_desc') return (n(b.p.net_rub) ?? -1) - (n(a.p.net_rub) ?? -1) || (n(b.p.land_value_rub) ?? -1) - (n(a.p.land_value_rub) ?? -1);
    if (sort === 'price_asc') {
      const ap = a.p.cad_per_ha ?? Number.POSITIVE_INFINITY;
      const bp = b.p.cad_per_ha ?? Number.POSITIVE_INFINITY;
      if (ap !== bp) return ap - bp;
      return (n(b.p.yield_c_per_ha) ?? -1) - (n(a.p.yield_c_per_ha) ?? -1);
    }
    if (sort === 'area_desc') return (b.p.area - a.p.area) || ((n(b.p.yield_c_per_ha) ?? -1) - (n(a.p.yield_c_per_ha) ?? -1));
    // optimal: for a target-area query prefer a cadastral area match first
    if (target !== null) {
      const am = (p) => (p.cad_area_ha !== null && p.mismatch_pct !== null && p.mismatch_pct <= 5 ? 0 : 1);
      const rm = am(a.p) - am(b.p);
      if (rm !== 0) return rm;
    }
    return b.score - a.score || (n(b.p.net_per_ha_rub) ?? -1) - (n(a.p.net_per_ha_rub) ?? -1);
  });

  const topN = clamp(Math.round(n(query.topN) ?? 5), 1, 20);
  return {
    items: scored.slice(0, topN).map((x) => x.p),
    total: evaluated.length,
    matched: filtered.length,
    query,
    crop,
  };
}

function scoreParcel(p, query) {
  // Deterministic score 0..100. Same spirit as backend optimal: yield + income/cad ratio + net/ha + area fit.
  const y = n(p.yield_c_per_ha);
  const netHa = n(p.net_per_ha_rub);
  const prof = n(p.profitability_pct);
  const cadPerHa = n(p.cad_per_ha);
  const landPerHa = n(p.land_value_per_ha_rub);

  let score = 0;
  // yield potential (0-35)
  if (y !== null) score += clamp((y / 80) * 35, 0, 35);
  // net per ha (0-25)
  if (netHa !== null) score += clamp((netHa / 50000) * 25, -10, 25);
  // profitability (0-15)
  if (prof !== null) score += clamp((prof / 150) * 15, -10, 15);
  // value-to-cadastral ratio (0-15)
  if (cadPerHa !== null && cadPerHa > 0 && landPerHa !== null) {
    const ratio = landPerHa / cadPerHa;
    score += clamp((ratio / 3) * 15, 0, 15);
  }
  // confidence bonus (0-5)
  if (p.conf === 'high') score += 5;
  else if (p.conf === 'medium') score += 3;
  else if (p.conf === 'low') score += 1;

  // area proximity bonus (0-5)
  const target = n(query.target);
  if (target !== null && target > 0) {
    const dist = Math.abs((n(p.area) ?? 0) - target) / target;
    score += clamp((1 - dist) * 5, 0, 5);
  }
  // penalty for missing ndvi
  if (p.status !== 'ok') score -= 20;
  return r4(score);
}

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v; // only for trusted static strings
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
      else if (v !== false && v !== null && v !== undefined) node.setAttribute(k, v === true ? '' : String(v));
    }
  }
  if (children) {
    for (const ch of [].concat(children)) {
      if (ch === null || ch === undefined || ch === false) continue;
      node.appendChild(typeof ch === 'string' ? document.createTextNode(ch) : ch);
    }
  }
  return node;
}

function ensureLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (ensureLeaflet._p) return ensureLeaflet._p;
  ensureLeaflet._p = new Promise((resolve, reject) => {
    const cssHref = LEAFLET_CSS.toString();
    if (!document.querySelector(`link[data-ai-leaflet]`)) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = cssHref;
      link.dataset.aiLeaflet = '1';
      document.head.appendChild(link);
    }
    const existing = document.querySelector('script[data-ai-leaflet]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.L), { once: true });
      existing.addEventListener('error', () => reject(new Error('Leaflet load failed')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = LEAFLET_JS.toString();
    script.async = true;
    script.dataset.aiLeaflet = '1';
    script.onload = () => (window.L ? resolve(window.L) : reject(new Error('Leaflet unavailable')));
    script.onerror = () => reject(new Error('Leaflet load failed'));
    document.head.appendChild(script);
  });
  return ensureLeaflet._p;
}

function buildReportHtml(items, query, crop, meta) {
  const rows = items.map((p, i) => {
    const ws = warningsFor(p);
    return `<tr>
      <td>${i + 1}</td>
      <td>${esc(p.cad || p.id)}</td>
      <td>${esc(fmtHa(p.area))}</td>
      <td>${esc(p.conf || '')}</td>
      <td>${esc(fmt(p.yield_c_per_ha, 2))}</td>
      <td>${esc(fmtRub(p.net_rub, 0))}</td>
      <td>${esc(fmtRub(p.land_value_per_ha_rub, 0))}</td>
      <td>${esc(fmtRub(p.cad_per_ha, 0))}</td>
      <td>${esc(fmtPct(p.profitability_pct))}</td>
      <td>${esc(ws.join('; ') || '—')}</td>
    </tr>`;
  }).join('');
  const q = [
    `культура: ${crop ? (crop.short_name || crop.name) : '—'}`,
    query.target !== null ? `площадь ~${query.target} га` : null,
    query.min !== null ? `мин ${query.min} га` : null,
    query.max !== null ? `макс ${query.max} га` : null,
    query.budget !== null ? `бюджет ${fmtRub(query.budget, 0)}` : null,
    `только СХН: ${query.agriOnly !== false ? 'да' : 'нет'}`,
    `сортировка: ${esc(query.sort || 'optimal')}`,
  ].filter(Boolean).join(', ');
  return `<!doctype html><html lang="ru"><head><meta charset="utf-8">
  <title>Отчёт AI-агента — подбор участков</title>
  <style>
    body{font-family:Arial,sans-serif;margin:24px;color:#1a1a1a;}
    h1{font-size:20px;margin:0 0 8px;} p{margin:4px 0;}
    table{border-collapse:collapse;width:100%;margin-top:16px;font-size:12px;}
    th,td{border:1px solid #ccc;padding:6px 8px;vertical-align:top;text-align:left;}
    th{background:#f3f5f2;}
    .muted{color:#555;font-size:12px;} .disclaimer{margin-top:16px;font-size:11px;color:#444;border-top:1px solid #ddd;padding-top:10px;}
  </style></head><body>
  <h1>Отчёт AI-агента: подбор участков</h1>
  <p class="muted">Дата: ${esc(new Date().toLocaleString('ru-RU'))}. Район: ${esc(meta.district || 'Азовский район')}.</p>
  <p><strong>Запрос:</strong> ${esc(q)}</p>
  <p><strong>Найдено:</strong> ${items.length} из ${esc(String(query._matched ?? ''))} подходящих (всего ${esc(String(query._total ?? ''))})</p>
  <table><thead><tr>
    <th>#</th><th>Кадастр / ID</th><th>Площадь</th><th>Уверенность</th><th>Урожай, ц/га</th>
    <th>Чистый доход</th><th>Доходная/га</th><th>Кадастр/га</th><th>Рентабельность</th><th>Предупреждения</th>
  </tr></thead><tbody>${rows || '<tr><td colspan="10">Нет результатов</td></tr>'}</tbody></table>
  <div class="disclaimer"><strong>Источник:</strong> ${esc(meta.source_note || '')}<br><br><strong>Дисклеймер:</strong> ${esc(meta.disclaimer || '')}</div>
  <script>window.onload=()=>window.print();</script>
  </body></html>`;
}

function openPrintReport(items, query, crop, meta) {
  const html = buildReportHtml(items, query, crop, meta);
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.open();
  w.document.write(html); // trusted generated HTML, data escaped
  w.document.close();
  return true;
}

function speak(text) {
  if (!('speechSynthesis' in window)) return { ok: false, reason: 'unsupported' };
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text || ''));
  u.lang = 'ru-RU';
  u.rate = 1;
  const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
  const ru = voices.find((v) => /ru/i.test(v.lang));
  if (ru) u.voice = ru;
  window.speechSynthesis.speak(u);
  return { ok: true };
}

function stopSpeak() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function lonLatToTile(lon, lat, z) {
  const x = Math.floor(((lon + 180) / 360) * Math.pow(2, z));
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * Math.pow(2, z));
  return { x, y };
}

function loadImage(url, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const t = setTimeout(() => { img.src = ''; reject(new Error('timeout')); }, timeoutMs);
    img.onload = () => { clearTimeout(t); resolve(img); };
    img.onerror = (e) => { clearTimeout(t); reject(e || new Error('img error')); };
    img.src = url;
  });
}

async function renderSnapshotCanvas(items, opts) {
  const width = (opts && opts.width) || 900;
  const height = (opts && opts.height) || 520;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) throw new Error('no canvas');

  const pts = items.filter((p) => Number.isFinite(n(p.rep_lat)) && Number.isFinite(n(p.rep_lon)));
  g.fillStyle = '#eef3ea';
  g.fillRect(0, 0, width, height);

  let tilesDrawn = 0;
  let centerLon = 39.25, centerLat = 47.02, zoom = 10;
  if (pts.length > 0) {
    const lats = pts.map((p) => Number(p.rep_lat));
    const lons = pts.map((p) => Number(p.rep_lon));
    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLon = Math.min(...lons), maxLon = Math.max(...lons);
    centerLat = (minLat + maxLat) / 2;
    centerLon = (minLon + maxLon) / 2;
    const span = Math.max(maxLat - minLat, maxLon - minLon, 0.01);
    zoom = clamp(Math.floor(Math.log2(360 / (span * 4))), 8, 14);
  }

  // Try draw OSM tiles
  try {
    const centerTile = lonLatToTile(centerLon, centerLat, zoom);
    const tileSize = 256;
    const scale = 2 / Math.pow(2, 14 - zoom); // gentle scale not needed; draw 1:1
    const cols = Math.ceil(width / tileSize) + 2;
    const rows = Math.ceil(height / tileSize) + 2;
    const startX = Math.floor(cols / 2);
    const startY = Math.floor(rows / 2);
    // compute pixel offset for center
    const worldSize = tileSize * Math.pow(2, zoom);
    const px = ((centerLon + 180) / 360) * worldSize;
    const latRad = (centerLat * Math.PI) / 180;
    const py = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * worldSize;
    const offsetX = width / 2 - (px - centerTile.x * tileSize);
    const offsetY = height / 2 - (py - centerTile.y * tileSize);

    const promises = [];
    for (let dx = -startX; dx <= startX; dx++) {
      for (let dy = -startY; dy <= startY; dy++) {
        const tx = centerTile.x + dx;
        const ty = centerTile.y + dy;
        const x = offsetX + dx * tileSize;
        const y = offsetY + dy * tileSize;
        if (x + tileSize < 0 || y + tileSize < 0 || x > width || y > height) continue;
        const url = `https://tile.openstreetmap.org/${zoom}/${tx}/${ty}.png`;
        promises.push(loadImage(url).then((img) => { g.drawImage(img, x, y, tileSize, tileSize); tilesDrawn++; }).catch(() => {}));
      }
    }
    await Promise.all(promises);
  } catch (_) {
    // schematic fallback
  }

  if (tilesDrawn === 0) {
    // schematic fallback
    g.fillStyle = '#dfe9d8';
    g.fillRect(0, 0, width, height);
    g.strokeStyle = '#b8c9ad';
    g.lineWidth = 1;
    for (let x = 0; x < width; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, height); g.stroke(); }
    for (let y = 0; y < height; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(width, y); g.stroke(); }
    g.fillStyle = '#5e6f58';
    g.font = '16px Arial';
    g.fillText('Схема (тайлы OSM недоступны) — Азовский район', 20, 30);
  }

  // draw points
  const worldSize = 256 * Math.pow(2, zoom);
  const project = (lon, lat) => {
    const px = ((lon + 180) / 360) * worldSize;
    const latRad = (lat * Math.PI) / 180;
    const py = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * worldSize;
    const cpx = ((centerLon + 180) / 360) * worldSize;
    const cLatRad = (centerLat * Math.PI) / 180;
    const cpy = (1 - Math.log(Math.tan(cLatRad) + 1 / Math.cos(cLatRad)) / Math.PI) / 2 * worldSize;
    return { x: width / 2 + (px - cpx), y: height / 2 + (py - cpy) };
  };

  pts.forEach((p, i) => {
    const pt = project(Number(p.rep_lon), Number(p.rep_lat));
    if (pt.x < -20 || pt.y < -20 || pt.x > width + 20 || pt.y > height + 20) return;
    g.beginPath();
    g.fillStyle = i === 0 ? '#c0392b' : '#1f6f43';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.arc(pt.x, pt.y, i === 0 ? 7 : 5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  });

  // legend / attribution
  g.fillStyle = 'rgba(255,255,255,0.88)';
  g.fillRect(10, height - 44, Math.min(560, width - 20), 34);
  g.fillStyle = '#233';
  g.font = '13px Arial';
  const attr = tilesDrawn > 0 ? '© OpenStreetMap contributors' : 'Схема без тайлов (атрибуция OSM при тайлах: © OpenStreetMap contributors)';
  g.fillText(`Снимок AI-агента: ${items.length} уч. | ${attr}`, 18, height - 22);

  return canvas;
}

async function downloadSnapshot(items, name) {
  const canvas = await renderSnapshotCanvas(items, {});
  const a = document.createElement('a');
  a.download = name || 'ai-agent-snapshot.png';
  a.href = canvas.toDataURL('image/png');
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function createMiniMap(container) {
  let map = null;
  let markersLayer = null;
  let leafletOk = false;

  async function init() {
    if (map || leafletOk === false && map === 'svg') return;
    try {
      const L = await ensureLeaflet();
      if (!L) throw new Error('no leaflet');
      container.innerHTML = '';
      map = L.map(container, { zoomControl: true, attributionControl: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);
      markersLayer = L.layerGroup().addTo(map);
      map.setView([47.02, 39.25], 10);
      leafletOk = true;
      setTimeout(() => { try { map.invalidateSize(); } catch (_) {} }, 0);
    } catch (_) {
      leafletOk = false;
      map = 'svg';
      renderSvg([]);
    }
  }

  function renderSvg(items) {
    const pts = items.filter((p) => Number.isFinite(n(p.rep_lat)) && Number.isFinite(n(p.rep_lon)));
    const w = container.clientWidth || 600;
    const h = container.clientHeight || 320;
    const lon0 = 38.8, lon1 = 39.7, lat0 = 46.7, lat1 = 47.3; // Azov approx bounds
    const sx = (lon) => ((lon - lon0) / (lon1 - lon0)) * w;
    const sy = (lat) => h - ((lat - lat0) / (lat1 - lat0)) * h;
    const circles = pts.map((p, i) => {
      const x = sx(Number(p.rep_lon));
      const y = sy(Number(p.rep_lat));
      const color = i === 0 ? '#c0392b' : '#1f6f43';
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === 0 ? 6 : 4}" fill="${color}" stroke="#fff" stroke-width="1.5"><title>${esc(p.cad || p.id)}</title></circle>`;
    }).join('');
    container.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" role="img" aria-label="Схема расположения участков">
      <rect x="0" y="0" width="${w}" height="${h}" fill="#e8efe3"/>
      <g stroke="#c7d6bf" stroke-width="1">
        ${[0,1,2,3,4].map((i) => `<line x1="${(i*w/4).toFixed(1)}" y1="0" x2="${(i*w/4).toFixed(1)}" y2="${h}"/>`).join('')}
        ${[0,1,2,3,4].map((i) => `<line x1="0" y1="${(i*h/4).toFixed(1)}" x2="${w}" y2="${(i*h/4).toFixed(1)}"/>`).join('')}
      </g>
      ${circles}
      <text x="10" y="${h - 10}" font-size="12" fill="#556">Схема (Leaflet недоступен). © OpenStreetMap contributors (атрибуция для тайлов)</text>
    </svg>`;
  }

  function setItems(items) {
    if (map === 'svg' || !leafletOk || !map || !window.L) {
      renderSvg(items);
      return;
    }
    const L = window.L;
    markersLayer.clearLayers();
    const pts = [];
    items.forEach((p, i) => {
      const lat = n(p.rep_lat);
      const lon = n(p.rep_lon);
      if (lat === null || lon === null) return;
      pts.push([lat, lon]);
      const color = i === 0 ? '#c0392b' : '#1f6f43';
      const marker = L.circleMarker([lat, lon], {
        radius: i === 0 ? 8 : 6,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.9,
      });
      const label = `${p.cad || p.id} — ${fmtHa(p.area)}`;
      marker.bindPopup(label);
      marker.addTo(markersLayer);
    });
    if (pts.length === 1) map.setView(pts[0], 13);
    else if (pts.length > 1) map.fitBounds(pts, { padding: [20, 20], maxZoom: 14 });
    else map.setView([47.02, 39.25], 10);
    setTimeout(() => { try { map.invalidateSize(); } catch (_) {} }, 0);
  }

  return { init, setItems };
}

async function tryExternalApi(apiBase, payload, timeoutMs) {
  if (!apiBase) return null;
  const base = String(apiBase).replace(/\/+$/, '');
  const url = `${base}/api/v1/ai/agent/chat`;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 8000) : null;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && Array.isArray(data.cards)) return data;
    return null;
  } catch (_) {
    return null; // fallback to local
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function buildLocalAnswer(result, query) {
  const { items, matched, total, crop } = result;
  if (!items.length) {
    return `Ничего не найдено по условиям. Подходящих: ${matched} из ${total}. Попробуйте ослабить фильтры (убрать бюджет/расширить площадь/отключить фильтр СХН).`;
  }
  const top = items[0];
  const parts = [];
  parts.push(`Подобрано ${items.length} участков (из ${matched} подходящих, всего ${total}).`);
  parts.push(`Культура: ${crop ? (crop.short_name || crop.name) : '—'}.`);
  parts.push(`Лучший вариант: ${top.cad || top.id}, ${fmtHa(top.area)}, урожай ${fmt(top.yield_c_per_ha, 1)} ц/га, чистый доход ${fmtRub(top.net_rub, 0)}, доходная оценка ${fmtRub(top.land_value_per_ha_rub, 0)}/га.`);
  if (query.budget !== null) parts.push(`Бюджет: до ${fmtRub(query.budget, 0)}.`);
  if (query.target !== null) parts.push(`Целевая площадь: ~${fmt(query.target, 1)} га.`);
  if (query.min !== null || query.max !== null) parts.push(`Диапазон площади: ${query.min !== null ? fmt(query.min,1) : '…'}–${query.max !== null ? fmt(query.max,1) : '…'} га.`);
  parts.push('Оценка ориентировочная (скрининг), не официальная.');
  return parts.join(' ');
}

function buildSpeechText(result) {
  const { items, crop } = result;
  if (!items.length) return 'Подходящих участков не найдено. Попробуйте изменить условия поиска.';
  const top = items[0];
  return `Найдено ${items.length} вариантов. Лучший: участок ${top.cad || top.id}, площадь ${fmt(top.area, 1)} гектар. Культура ${crop ? (crop.short_name || crop.name) : ''}. Урожайность ${fmt(top.yield_c_per_ha, 1)} центнеров с гектара. Чистый доход ${fmt(top.net_rub, 0)} рублей. Это ориентировочная оценка.`;
}

export async function renderAiAgent(root, ctx = {}) {
  if (!root) return;
  root.classList.add('ai-agent');
  root.innerHTML = '';

  const status = el('div', { class: 'ai-agent__status', text: 'Загрузка данных AI-агента…' });
  root.appendChild(status);

  let data;
  try {
    const url = ctx.dataUrl || DATA_URL.toString();
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch (err) {
    status.className = 'ai-agent__status ai-agent__status--error';
    status.textContent = `Ошибка загрузки данных: ${err && err.message ? err.message : err}`;
    return;
  }

  const crops = Array.isArray(data.crops) ? data.crops : [];
  const parcels = Array.isArray(data.parcels) ? data.parcels : [];
  const meta = data.meta || {};
  const defaults = {
    cropId: meta.default_crop || 'grain_legumes',
    priceRubPerT: n(meta.default_price_rub_per_t) ?? 16000,
    costRubPerHa: n(meta.default_cost_rub_per_ha) ?? 38000,
    capRate: n(meta.default_cap_rate) ?? 0.05,
    topN: 5,
    sort: 'optimal',
    agriOnly: true,
    areaTolerancePct: 5,
  };

  const state = {
    cropId: defaults.cropId,
    priceRubPerT: defaults.priceRubPerT,
    costRubPerHa: defaults.costRubPerHa,
    capRate: defaults.capRate,
    topN: defaults.topN,
    sort: defaults.sort,
    agriOnly: defaults.agriOnly,
    priceTouched: false,
    costTouched: false,
    target: null,
    min: null,
    max: null,
    budget: null,
    lastResult: null,
    lastQuery: null,
    apiBase: ctx.apiBase || '',
  };

  status.remove();

  // Layout
  const header = el('div', { class: 'ai-agent__header' }, [
    el('div', { class: 'ai-agent__eyebrow', text: 'AI-агент (демо)' }),
    el('h2', { class: 'ai-agent__title', text: 'Подбор и оценка участков' }),
    el('p', { class: 'ai-agent__lead', text: 'Локальный детерминированный поиск по данным Азовского района: культура, площадь, бюджет, СХН-фильтр. Формулы совпадают с оценочным модулем. Без бэкенда.' }),
  ]);

  const coverageNote = el('div', { class: 'ai-agent__coverage-note' });
  const coverageMain = el('p', { class: 'ai-agent__coverage-note-main', text: (meta && meta.coverage_note) ? meta.coverage_note : '' });
  coverageNote.append(coverageMain);

  const form = el('div', { class: 'ai-agent__form' });
  const qLabel = el('label', { class: 'ai-agent__label', for: 'ai-agent-q', text: 'Запрос' });
  const qInput = el('textarea', { class: 'ai-agent__input', id: 'ai-agent-q', rows: '3', placeholder: 'Например: подбери 3 участка под озимую пшеницу около 100 га, бюджет до 30 млн, только СХН' });
  qInput.value = 'Подбери 5 участков под озимую пшеницу около 100 га, бюджет до 30 млн, только СХН';

  const chips = el('div', { class: 'ai-agent__chips' });
  const chipExamples = [
    'Подбери 5 участков под озимую пшеницу около 100 га, бюджет до 30 млн',
    'Найди до 50 га под подсолнечник, дешевле, только СХН',
    'Покажи 3 участка от 200 до 400 га под кукурузу, сортировка по доходу',
  ];
  chipExamples.forEach((t) => {
    chips.appendChild(el('button', { type: 'button', class: 'ai-agent__chip', text: t, onClick: () => { qInput.value = t; runSearch(); } }));
  });

  const controls = el('div', { class: 'ai-agent__controls' });

  const cropSel = el('select', { class: 'ai-agent__select', id: 'ai-agent-crop' });
  crops.forEach((c) => cropSel.appendChild(el('option', { value: c.id, text: `${c.short_name || c.name}` })));
  cropSel.value = state.cropId;
  cropSel.addEventListener('change', () => {
    state.cropId = cropSel.value;
    const c = getCrop(crops, state.cropId);
    if (c) {
      state.priceRubPerT = n(c.price_rub_per_t) ?? defaults.priceRubPerT;
      state.costRubPerHa = n(c.cost_rub_per_ha) ?? defaults.costRubPerHa;
      state.priceTouched = false;
      state.costTouched = false;
      priceField.inp.value = String(state.priceRubPerT);
      costField.inp.value = String(state.costRubPerHa);
    }
  });

  const sortSel = el('select', { class: 'ai-agent__select', id: 'ai-agent-sort' });
  SORTS.forEach((s) => sortSel.appendChild(el('option', { value: s.value, text: s.label })));
  sortSel.value = state.sort;
  sortSel.addEventListener('change', () => { state.sort = sortSel.value; });

  const topNInput = el('input', { class: 'ai-agent__input ai-agent__input--sm', id: 'ai-agent-topn', type: 'number', min: '1', max: '20', value: String(state.topN) });
  topNInput.addEventListener('change', () => { state.topN = clamp(Math.round(n(topNInput.value) ?? 5), 1, 20); topNInput.value = String(state.topN); });

  const agriWrap = el('label', { class: 'ai-agent__check' });
  const agriCb = el('input', { type: 'checkbox', id: 'ai-agent-agri' });
  agriCb.checked = state.agriOnly;
  agriCb.addEventListener('change', () => { state.agriOnly = agriCb.checked; });
  agriWrap.append(agriCb, el('span', { text: 'Только СХН (земли сельхозназначения)' }));

  const mkNum = (id, label, value, step, onChange) => {
    const wrap = el('label', { class: 'ai-agent__field' });
    const inp = el('input', { class: 'ai-agent__input ai-agent__input--sm', id, type: 'number', step: step || 'any', value: value ?? '' });
    inp.addEventListener('change', () => onChange(inp.value));
    wrap.append(el('span', { class: 'ai-agent__field-label', text: label }), inp);
    return { wrap, inp };
  };

  const priceField = mkNum('ai-agent-price', 'Цена, ₽/т', state.priceRubPerT, '100', (v) => { const x = n(v); if (x !== null && x > 0) { state.priceRubPerT = x; state.priceTouched = true; } });
  const costField = mkNum('ai-agent-cost', 'Затраты, ₽/га', state.costRubPerHa, '100', (v) => { const x = n(v); if (x !== null && x >= 0) { state.costRubPerHa = x; state.costTouched = true; } });
  const capField = mkNum('ai-agent-cap', 'Ставка кап.', state.capRate, '0.01', (v) => { const x = n(v); if (x !== null && x > 0 && x < 1) state.capRate = x; });

  controls.append(
    el('label', { class: 'ai-agent__field' }, [el('span', { class: 'ai-agent__field-label', text: 'Культура' }), cropSel]),
    el('label', { class: 'ai-agent__field' }, [el('span', { class: 'ai-agent__field-label', text: 'Сортировка' }), sortSel]),
    el('label', { class: 'ai-agent__field' }, [el('span', { class: 'ai-agent__field-label', text: 'Top-N' }), topNInput]),
    priceField.wrap, costField.wrap, capField.wrap,
  );

  const actions = el('div', { class: 'ai-agent__actions' });
  const runBtn = el('button', { type: 'button', class: 'ai-agent__btn ai-agent__btn--primary', text: 'Подобрать участки' });
  const speakBtn = el('button', { type: 'button', class: 'ai-agent__btn', text: 'Озвучить ответ' });
  const stopSpeakBtn = el('button', { type: 'button', class: 'ai-agent__btn ai-agent__btn--ghost', text: 'Стоп' });
  const printBtn = el('button', { type: 'button', class: 'ai-agent__btn', text: 'Печать/PDF отчёта' });
  const snapBtn = el('button', { type: 'button', class: 'ai-agent__btn', text: 'Снимок карты (PNG)' });
  actions.append(runBtn, speakBtn, stopSpeakBtn, printBtn, snapBtn);

  form.append(qLabel, qInput, chips, controls, agriWrap, actions);

  const answerBox = el('div', { class: 'ai-agent__answer', 'aria-live': 'polite' });
  const answerTitle = el('div', { class: 'ai-agent__answer-title', text: 'Ответ агента' });
  const answerText = el('div', { class: 'ai-agent__answer-text', text: 'Задайте запрос и нажмите «Подобрать участки».' });
  const answerMeta = el('div', { class: 'ai-agent__answer-meta', text: '' });
  answerBox.append(answerTitle, answerText, answerMeta);

  const layout = el('div', { class: 'ai-agent__layout' });
  const listCol = el('div', { class: 'ai-agent__list-col' });
  const mapCol = el('div', { class: 'ai-agent__map-col' });
  const resultsHeader = el('div', { class: 'ai-agent__results-header' }, [
    el('div', { class: 'ai-agent__results-title', text: 'Результаты' }),
    el('div', { class: 'ai-agent__results-count', text: '' }),
  ]);
  const cards = el('div', { class: 'ai-agent__cards' });
  listCol.append(resultsHeader, cards);

  const mapTitle = el('div', { class: 'ai-agent__map-title', text: 'Мини-карта (OSM)' });
  const mapBox = el('div', { class: 'ai-agent__map', id: 'ai-agent-map' });
  const mapNote = el('div', { class: 'ai-agent__map-note', text: 'Точки — репрезентативные координаты контуров. Границы кадастра могут отличаться.' });
  mapCol.append(mapTitle, mapBox, mapNote);

  layout.append(listCol, mapCol);

  const disclaimer = el('div', { class: 'ai-agent__disclaimer' });
  disclaimer.append(
    el('strong', { text: 'Дисклеймер: ' }),
    el('span', { text: meta.disclaimer || 'Ориентировочная модельная оценка для скрининга, не официальная и не рыночная оценка.' })
  );

  root.append(header, coverageNote, form, answerBox, layout, disclaimer);

  const miniMap = createMiniMap(mapBox);
  await miniMap.init();

  function renderCards(items) {
    cards.innerHTML = '';
    if (!items.length) {
      cards.appendChild(el('div', { class: 'ai-agent__empty', text: 'Нет подходящих участков. Ослабьте фильтры (бюджет/площадь/СХН).' }));
      return;
    }
    items.forEach((p, idx) => {
      const w = warningsFor(p);
      const card = el('article', { class: 'ai-agent-card' + (idx === 0 ? ' ai-agent-card--top' : '') });
      const head = el('div', { class: 'ai-agent-card__head' });
      head.append(
        el('div', { class: 'ai-agent-card__rank', text: `#${idx + 1}` }),
        el('div', { class: 'ai-agent-card__id' }, [
          el('div', { class: 'ai-agent-card__cad', text: p.cad || p.id }),
          el('div', { class: 'ai-agent-card__sub', text: p.cad ? p.id : (p.landuse || 'контур') }),
        ]),
        el('div', { class: `ai-agent-card__conf ai-agent-card__conf--${p.conf || 'none'}`, text: confidence(p.conf).label }),
      );

      const metrics = el('div', { class: 'ai-agent-card__metrics' });
      const addM = (label, value) => metrics.appendChild(el('div', { class: 'ai-agent-card__metric' }, [
        el('div', { class: 'ai-agent-card__m-label', text: label }),
        el('div', { class: 'ai-agent-card__m-value', text: value }),
      ]));
      addM('Площадь', fmtHa(p.area));
      addM('Урожайность', p.yield_c_per_ha !== null ? `${fmt(p.yield_c_per_ha, 1)} ц/га` : '—');
      addM('Чистый доход', fmtRub(p.net_rub, 0));
      addM('Доходная/га', fmtRub(p.land_value_per_ha_rub, 0));
      addM('Кадастр/га', fmtRub(p.cad_per_ha, 0));
      addM('Рентабельность', fmtPct(p.profitability_pct));

      const metaLine = el('div', { class: 'ai-agent-card__meta', text: `Культура: ${p.crop_name || '—'} · Категория: ${p.category || '—'}${p.use ? ` · ВРИ: ${p.use}` : ''}` });

      card.append(head, metrics, metaLine);

      if (w.length) {
        const wl = el('ul', { class: 'ai-agent-card__warnings' });
        w.forEach((x) => wl.appendChild(el('li', { text: x })));
        card.appendChild(wl);
      }

      card.addEventListener('mouseenter', () => { /* no-op, keeps hover CSS */ });
      cards.appendChild(card);
    });
  }

  async function runSearch() {
    const text = qInput.value || '';
    const query = parseQuery(text, crops, { topN: state.topN, sort: state.sort, agriOnly: state.agriOnly });

    // apply UI overrides where user explicitly set controls
    query.sort = state.sort || query.sort;
    query.topN = state.topN || query.topN;
    query.agriOnly = state.agriOnly;
    // If user selected crop in dropdown manually and text didn't contain a different crop alias, prefer dropdown.
    // But if text clearly names a crop, detectCrop already picked it; we sync dropdown to detected crop.
    if (query.crop && query.crop.id) {
      state.cropId = query.crop.id;
      cropSel.value = query.crop.id;
    } else {
      query.crop = getCrop(crops, state.cropId);
    }
    sortSel.value = query.sort;
    topNInput.value = String(query.topN);
    agriCb.checked = query.agriOnly !== false;

    const crop = getCrop(crops, query.crop ? query.crop.id : state.cropId);
    if (!state.priceTouched) {
      state.priceRubPerT = n(crop && crop.price_rub_per_t) ?? defaults.priceRubPerT;
      priceField.inp.value = String(state.priceRubPerT);
    }
    if (!state.costTouched) {
      state.costRubPerHa = n(crop && crop.cost_rub_per_ha) ?? defaults.costRubPerHa;
      costField.inp.value = String(state.costRubPerHa);
    }
    const opts = {
      priceRubPerT: state.priceRubPerT,
      costRubPerHa: state.costRubPerHa,
      capRate: state.capRate,
      areaTolerancePct: defaults.areaTolerancePct,
    };

    const result = filterAndRank(parcels, crop, query, opts);
    result.query._total = result.total;
    result.query._matched = result.matched;
    state.lastResult = result;
    state.lastQuery = query;

    // Optional external API: try to get answer, fallback to local
    let answer = buildLocalAnswer(result, query);
    let modeLabel = 'локальный режим';
    if (state.apiBase) {
      const apiPayload = {
        message: text,
        crop: crop ? crop.id : undefined,
        price_rub_per_t: opts.priceRubPerT,
        cost_rub_per_ha: opts.costRubPerHa,
        cap_rate: opts.capRate,
        limit: query.topN,
        only_agri_land: query.agriOnly !== false,
        target_area_ha: query.target !== null ? query.target : undefined,
      };
      const apiResp = await tryExternalApi(state.apiBase, apiPayload, 8000);
      if (apiResp && typeof apiResp.answer === 'string' && apiResp.answer.trim()) {
        answer = apiResp.answer.trim();
        modeLabel = `API (${apiResp.mode || 'external'}) + локальные карточки`;
      } else {
        modeLabel = 'локальный режим (API недоступен, fallback)';
      }
    }

    answerText.textContent = answer;
    answerMeta.textContent = `Режим: ${modeLabel}. Найдено: ${result.items.length} / подходящих ${result.matched} / всего ${result.total}.`;
    resultsHeader.querySelector('.ai-agent__results-count').textContent = `${result.items.length} из ${result.matched}`;

    renderCards(result.items);
    miniMap.setItems(result.items);
  }

  runBtn.addEventListener('click', () => { runSearch().catch((e) => { answerText.textContent = `Ошибка: ${e && e.message ? e.message : e}`; }); });
  qInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runSearch(); }
  });

  speakBtn.addEventListener('click', () => {
    const r = state.lastResult;
    const text = r ? buildSpeechText(r) : 'Сначала выполните подбор участков.';
    const res = speak(text);
    if (!res.ok) answerMeta.textContent = 'Озвучка недоступна в этом браузере (Web Speech API не поддерживается).';
  });
  stopSpeakBtn.addEventListener('click', () => stopSpeak());

  printBtn.addEventListener('click', () => {
    const r = state.lastResult;
    if (!r || !r.items.length) { answerMeta.textContent = 'Нет результатов для отчёта. Сначала выполните подбор.'; return; }
    const q = { ...r.query };
    const ok = openPrintReport(r.items, q, r.crop, meta);
    if (!ok) answerMeta.textContent = 'Не удалось открыть окно печати (возможно, заблокировано браузером).';
  });

  snapBtn.addEventListener('click', async () => {
    const r = state.lastResult;
    const items = (r && r.items.length) ? r.items : [];
    if (!items.length) { answerMeta.textContent = 'Нет результатов для снимка. Сначала выполните подбор.'; return; }
    snapBtn.disabled = true;
    snapBtn.textContent = 'Снимок…';
    try {
      await downloadSnapshot(items, 'ai-agent-snapshot.png');
      answerMeta.textContent = `Снимок сохранён (PNG). Точек: ${items.length}.`;
    } catch (e) {
      answerMeta.textContent = `Ошибка снимка: ${e && e.message ? e.message : e}`;
    } finally {
      snapBtn.disabled = false;
      snapBtn.textContent = 'Снимок карты (PNG)';
    }
  });

  // Initial run
  await runSearch();
}
