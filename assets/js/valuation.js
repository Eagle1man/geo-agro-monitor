/**
 * Раздел «Оценка земли и агент» (статическое демо).
 * Данные: site/assets/data/valuation.json (контракт из burst-задачи).
 * Формулы синхронизированы с backend/app/api/routers/valuation.py.
 *
 * Ограничения: индикативная оценка (NDVI-прокси + сценарные цены/затраты/ставка
 * капитализации), не официальная кадастровая/рыночная оценка. Границы OSM-контуров
 * могут не совпадать с кадастровыми участками ЕГРН.
 */

const DATA_URL = new URL('../data/valuation.json', import.meta.url);

const CONFIDENCE = {
  high: { label: 'высокая', uncertainty: 0.12 },
  medium: { label: 'средняя', uncertainty: 0.22 },
  low: { label: 'низкая', uncertainty: 0.35 },
  none: { label: 'нет NDVI', uncertainty: null },
};

const SORT_MODES = [
  { value: 'optimal', label: 'Оптимальные' },
  { value: 'yield_desc', label: 'Урожайность ↓' },
  { value: 'price_asc', label: 'Цена за га ↑' },
  { value: 'area_desc', label: 'Площадь ↓' },
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toNum(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round4(value) {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function fmtNum(value, decimals = 2) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return Number(value).toLocaleString('ru-RU', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtMoney(value, decimals = 2) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return `${fmtNum(value, decimals)} ₽`;
}

function fmtHa(value) {
  return `${fmtNum(value, 2)} га`;
}

function fmtPct(value, decimals = 2) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return `${fmtNum(value, decimals)} %`;
}

function normalizeId(value) {
  return String(value || '').trim().toLowerCase();
}

function confidenceInfo(conf) {
  return CONFIDENCE[conf] || CONFIDENCE.none;
}

function uncertaintyFor(conf) {
  const info = confidenceInfo(conf);
  return typeof info.uncertainty === 'number' ? info.uncertainty : null;
}

function parseMoneyLike(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().replace(/\s+/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function normalizeCadastral(value) {
  return String(value || '').trim();
}

function cadKey(value) {
  return normalizeCadastral(value).replace(/\s+/g, '');
}

/**
 * Расчёт показателей контура по сценарию.
 * Совпадает с backend _evaluate_parcel:
 * - idx (ndvi_index) берётся из данных;
 * - yield = base_yield_c_per_ha * idx (raw), округление до 2 для хранения;
 * - gross/costs/net/income считаются из raw, округляются до 2.
 */
function evaluateParcel(parcel, scenario) {
  const area = toNum(parcel.area);
  const idx = toNum(parcel.idx);
  const conf = parcel.conf || 'none';
  const cadPerHa = toNum(parcel.cad_per_ha);
  const cadValue = toNum(parcel.cad_value);
  const base = {
    id: parcel.id || '',
    cad: parcel.cad || null,
    area: area ?? 0,
    ndvi: toNum(parcel.ndvi),
    idx,
    conf,
    cadPerHa: cadPerHa !== null && cadPerHa > 0 ? cadPerHa : null,
    cadValue,
    landuse: parcel.landuse || '',
    status: 'no_ndvi',
  };

  if (idx === null || area === null || area <= 0) {
    return {
      ...base,
      yieldC: null,
      yieldLowC: null,
      yieldHighC: null,
      yieldT: null,
      gross: null,
      costs: null,
      net: null,
      netPerHa: null,
      landValue: null,
      landValuePerHa: null,
      cadValueOnContour: base.cadPerHa !== null ? round2(base.cadPerHa * (area ?? 0)) : null,
    };
  }

  const rawYield = scenario.baseYieldC * idx;
  const uncertainty = uncertaintyFor(conf) ?? 0.35;
  const rawYieldLow = Math.max(0, rawYield * (1 - uncertainty));
  const rawYieldHigh = rawYield * (1 + uncertainty);
  const rawYieldT = rawYield / 10;
  const rawGross = (area ?? 0) * rawYieldT * scenario.priceRubPerT;
  const rawCosts = (area ?? 0) * scenario.costRubPerHa;
  const rawNet = rawGross - rawCosts;
  const rawIncomeValue = Math.max(rawNet, 0) / scenario.capRate;
  const netPerHa = area > 0 ? rawNet / area : null;
  const valuePerHa = area > 0 ? rawIncomeValue / area : null;

  return {
    ...base,
    status: 'ok',
    uncertainty,
    yieldC: round2(rawYield),
    yieldLowC: round2(rawYieldLow),
    yieldHighC: round2(rawYieldHigh),
    yieldT: round4(rawYieldT),
    gross: round2(rawGross),
    costs: round2(rawCosts),
    net: round2(rawNet),
    netPerHa: netPerHa !== null ? round2(netPerHa) : null,
    landValue: round2(rawIncomeValue),
    landValuePerHa: valuePerHa !== null ? round2(valuePerHa) : null,
    cadValueOnContour: base.cadPerHa !== null ? round2(base.cadPerHa * area) : null,
  };
}

function computeSummary(items, data) {
  const evaluated = items.filter((x) => x.status === 'ok');
  const areaTotal = items.reduce((sum, x) => sum + (toNum(x.area) ?? 0), 0);
  const areaEvaluated = evaluated.reduce((sum, x) => sum + (toNum(x.area) ?? 0), 0);
  const weightedYield = areaEvaluated > 0
    ? evaluated.reduce((sum, x) => sum + (x.yieldC ?? 0) * (x.area ?? 0), 0) / areaEvaluated
    : null;

  // Уникальные кадастровые номера: берём первое вхождение (как backend setdefault).
  const uniqueCad = new Map();
  for (const item of items) {
    const key = cadKey(item.cad);
    if (key && !uniqueCad.has(key)) uniqueCad.set(key, item);
  }
  const cadValues = Array.from(uniqueCad.values())
    .map((x) => toNum(x.cadValue))
    .filter((v) => v !== null && Number.isFinite(v));
  const cadPerHaValues = items
    .map((x) => toNum(x.cadPerHa))
    .filter((v) => v !== null && v > 0);

  const confidenceCounts = { high: 0, medium: 0, low: 0, none: 0 };
  for (const item of items) {
    const conf = item.conf in confidenceCounts ? item.conf : 'none';
    confidenceCounts[conf] += 1;
  }

  return {
    parcels_total: items.length,
    parcels_with_ndvi: evaluated.length,
    parcels_no_ndvi: items.length - evaluated.length,
    parcels_with_cadastral: items.filter((x) => cadKey(x.cad)).length,
    parcels_with_cadastral_value: cadPerHaValues.length,
    unique_cadastral_parcels: uniqueCad.size,
    area_total_ha: round2(areaTotal),
    area_evaluated_ha: round2(areaEvaluated),
    area_weighted_yield_c_per_ha: weightedYield !== null ? round2(weightedYield) : null,
    total_yield_t: round2(evaluated.reduce((sum, x) => sum + ((x.yieldT ?? 0) * (x.area ?? 0)), 0)),
    total_gross_revenue_rub: round2(evaluated.reduce((sum, x) => sum + (x.gross ?? 0), 0)),
    total_costs_rub: round2(evaluated.reduce((sum, x) => sum + (x.costs ?? 0), 0)),
    total_net_income_rub: round2(evaluated.reduce((sum, x) => sum + (x.net ?? 0), 0)),
    total_land_value_income_rub: round2(evaluated.reduce((sum, x) => sum + (x.landValue ?? 0), 0)),
    total_cadastral_value_unique_parcels_rub: cadValues.length ? round2(cadValues.reduce((a, b) => a + b, 0)) : null,
    cadastral_value_per_ha_median_rub: cadPerHaValues.length
      ? round2([...cadPerHaValues].sort((a, b) => a - b)[Math.floor(cadPerHaValues.length / 2)])
      : null,
    confidence_counts: confidenceCounts,
    // source note: keep meta values available for KPI rendering
    _meta: data.meta || {},
  };
}
function getCropById(crops, cropId) {
  const id = String(cropId || '');
  return crops.find((c) => String(c.id) === id) || crops[0] || null;
}

function buildScenario(crop, overrides) {
  const baseYield = toNum(crop?.base_yield_c_per_ha) ?? 40.1;
  const price = toNum(overrides?.priceRubPerT);
  const cost = toNum(overrides?.costRubPerHa);
  const capRate = toNum(overrides?.capRate);
  return {
    cropId: String(crop?.id || ''),
    cropName: crop?.name || String(crop?.id || ''),
    baseYieldC: baseYield,
    priceRubPerT: price !== null && price > 0 ? price : (toNum(crop?.price_rub_per_t) ?? 0),
    costRubPerHa: cost !== null && cost >= 0 ? cost : (toNum(crop?.cost_rub_per_ha) ?? 0),
    capRate: capRate !== null && capRate > 0 ? capRate : 0.05,
  };
}

function normalize(value, min, max) {
  if (!Number.isFinite(value) || !Number.isFinite(min) || !Number.isFinite(max)) return 0;
  if (max <= min) return 0.5;
  return (value - min) / (max - min);
}

function numOrZero(value) {
  const n = toNum(value);
  return n === null ? 0 : n;
}

/**
 * Сортировка «Оптимальные» — как backend _agent_select:
 * score = 0.45*y_norm + 0.30*ratio_norm + 0.25*net_norm
 * ratio = landValuePerHa / cadPerHa (только когда cadPerHa > 0, иначе 0).
 * Для позиций без цены ratio-компонента = 0 (как guard в backend).
 */
function sortItems(items, mode) {
  const list = items.slice();
  if (mode === 'yield_desc') {
    list.sort((a, b) => (b.yieldC ?? -Infinity) - (a.yieldC ?? -Infinity) || (b.area ?? 0) - (a.area ?? 0));
    return list;
  }
  if (mode === 'price_asc') {
    list.sort((a, b) => {
      const ap = a.cadPerHa ?? Number.POSITIVE_INFINITY;
      const bp = b.cadPerHa ?? Number.POSITIVE_INFINITY;
      if (ap !== bp) return ap - bp;
      return (b.yieldC ?? -Infinity) - (a.yieldC ?? -Infinity);
    });
    return list;
  }
  if (mode === 'area_desc') {
    list.sort((a, b) => (b.area ?? 0) - (a.area ?? 0) || (b.yieldC ?? -Infinity) - (a.yieldC ?? -Infinity));
    return list;
  }

  // optimal
  const yields = list.map((x) => numOrZero(x.yieldC));
  const ratios = list
    .filter((x) => (x.cadPerHa ?? 0) > 0 && (x.landValuePerHa ?? 0) > 0)
    .map((x) => numOrZero(x.landValuePerHa) / x.cadPerHa);
  const nets = list.map((x) => numOrZero(x.netPerHa));
  const minY = Math.min(...yields);
  const maxY = Math.max(...yields);
  const minR = ratios.length ? Math.min(...ratios) : 0;
  const maxR = ratios.length ? Math.max(...ratios) : 1;
  const minN = Math.min(...nets);
  const maxN = Math.max(...nets);

  const score = (x) => {
    const y = normalize(numOrZero(x.yieldC), minY, maxY);
    const r = (x.cadPerHa ?? 0) > 0
      ? normalize(numOrZero(x.landValuePerHa) / x.cadPerHa, minR, maxR)
      : 0;
    const n = normalize(numOrZero(x.netPerHa), minN, maxN);
    return 0.45 * y + 0.30 * r + 0.25 * n;
  };

  list.sort((a, b) => score(b) - score(a) || (b.yieldC ?? -Infinity) - (a.yieldC ?? -Infinity));
  return list;
}

function filterItems(items, filters) {
  const maxArea = toNum(filters.maxAreaHa);
  const budget = toNum(filters.budgetRub);
  const cadQuery = normalizeId(filters.cadQuery);
  const onlyCadastral = Boolean(filters.onlyCadastral);
  const bestOnly = Boolean(filters.bestOnly);

  let result = items.filter((x) => x.status === 'ok');

  if (maxArea !== null && maxArea > 0) {
    result = result.filter((x) => (x.area ?? 0) <= maxArea);
  }
  if (onlyCadastral) {
    result = result.filter((x) => (x.cadPerHa ?? 0) > 0);
  }
  if (budget !== null && budget > 0) {
    result = result.filter((x) => (x.cadPerHa ?? 0) > 0 && (x.cadPerHa * (x.area ?? 0)) <= budget);
  }
  if (cadQuery) {
    result = result.filter((x) => normalizeId(x.cad).includes(cadQuery) || normalizeId(x.id).includes(cadQuery));
  }
  if (bestOnly) {
    // «Лучшие» в демо: с кадастровой ценой, чтобы можно было сравнить цену и доходность.
    result = result.filter((x) => (x.cadPerHa ?? 0) > 0);
  }
  return result;
}

function aggregateForCad(items, cadNumber) {
  const selected = items.filter((x) => cadKey(x.cad) === cadKey(cadNumber));
  if (!selected.length) return null;
  const ok = selected.filter((x) => x.status === 'ok');
  const area = selected.reduce((sum, x) => sum + (x.area ?? 0), 0);
  const areaOk = ok.reduce((sum, x) => sum + (x.area ?? 0), 0);

  const weighted = (key) => {
    if (areaOk <= 0) return null;
    return ok.reduce((sum, x) => sum + ((toNum(x[key]) ?? 0) * (x.area ?? 0)), 0) / areaOk;
  };

  const cadValues = selected.map((x) => toNum(x.cadValue)).filter((v) => v !== null);
  const cadPerHaValues = selected.map((x) => toNum(x.cadPerHa)).filter((v) => v !== null && v > 0);

  return {
    cad: selected[0].cad || cadNumber,
    items: selected,
    ok,
    contoursCount: selected.length,
    areaHa: round2(area),
    areaRawHa: area,
    areaEvaluatedHa: round2(areaOk),
    yieldC: weighted('yieldC') !== null ? round2(weighted('yieldC')) : null,
    yieldLowC: weighted('yieldLowC') !== null ? round2(weighted('yieldLowC')) : null,
    yieldHighC: weighted('yieldHighC') !== null ? round2(weighted('yieldHighC')) : null,
    gross: ok.length ? round2(ok.reduce((sum, x) => sum + (x.gross ?? 0), 0)) : null,
    costs: ok.length ? round2(ok.reduce((sum, x) => sum + (x.costs ?? 0), 0)) : null,
    netIncome: ok.length ? round2(ok.reduce((sum, x) => sum + (x.net ?? 0), 0)) : null,
    netIncomePerHa: areaOk > 0 && ok.length ? round2(ok.reduce((sum, x) => sum + (x.net ?? 0), 0) / areaOk) : null,
    landValue: ok.length ? round2(ok.reduce((sum, x) => sum + (x.landValue ?? 0), 0)) : null,
    landValuePerHa: areaOk > 0 && ok.length ? round2(ok.reduce((sum, x) => sum + (x.landValue ?? 0), 0) / areaOk) : null,
    cadastralValue: cadValues.length ? Math.max(...cadValues) : null,
    cadastralPerHa: cadPerHaValues.length ? Math.max(...cadPerHaValues) : null,
    confidence: selected.some((x) => x.conf === 'low' || x.conf === 'none')
      ? 'low'
      : (selected.some((x) => x.conf === 'medium') ? 'medium' : 'high'),
  };
}

function computeOfferVerdict(group, scenario, askingTotal, askingPerHaInput) {
  // Use precise (non-rounded) area for price-per-ha math to match backend appraisal.
  const area = toNum(group.areaRawHa ?? group.areaHa) ?? 0;
  let total = toNum(askingTotal);
  let perHa = toNum(askingPerHaInput);

  if (total === null && perHa !== null) {
    total = perHa * area;
  } else if (total !== null) {
    perHa = area > 0 ? total / area : null;
  }

  // Консервативная/оптимистичная оценка по диапазону урожайности (как backend value_from_yield).
  const valueFromYield = (key) => {
    if (!group.ok.length) return null;
    let totalValue = 0;
    for (const item of group.ok) {
      const y = toNum(item[key]);
      if (y === null) continue;
      const gross = (item.area ?? 0) * (y / 10) * scenario.priceRubPerT;
      const costs = (item.area ?? 0) * scenario.costRubPerHa;
      const net = gross - costs;
      totalValue += Math.max(net, 0) / scenario.capRate;
    }
    return round2(totalValue);
  };

  const incomeValue = group.landValue;
  const valueLow = valueFromYield('yieldLowC');
  const valueHigh = valueFromYield('yieldHighC');
  const netIncome = group.netIncome;

  let verdict = 'insufficient_data';
  let verdictLabel = 'Недостаточно данных';
  let recommendation = '';

  const delta = (total !== null && incomeValue !== null) ? round2(incomeValue - total) : null;
  const discountPct = (delta !== null && incomeValue) ? round2((delta / incomeValue) * 100) : null;
  const payback = (total !== null && netIncome !== null && netIncome > 0) ? round2(total / netIncome) : null;
  const capOnAsking = (total !== null && total > 0 && netIncome !== null) ? round4(netIncome / total) : null;

  if (total === null) {
    verdict = 'insufficient_data';
    verdictLabel = 'Не указана цена предложения';
    recommendation = `Участок найден (площадь ${fmtNum(area, 1)} га, оценка доходным подходом ${fmtMoney(incomeValue)}). Укажите цену собственника (общую или за гектар), чтобы оценить выгодность покупки.`;
  } else if (incomeValue === null) {
    verdict = 'insufficient_data';
    verdictLabel = 'Нет NDVI для оценки доходности';
    recommendation = 'Недостаточно данных NDVI для оценки; проверьте цену и кадастровые сведения вручную.';
  } else if (valueLow !== null && total <= valueLow) {
    verdict = 'profitable';
    verdictLabel = 'Выгодно: цена ниже консервативной оценки';
    recommendation = `Цена ${fmtMoney(total)} ниже консервативной оценки ${fmtMoney(valueLow)} (дисконт к базовой оценке ${fmtNum(discountPct, 1)} %). Покупка выглядит выгодной при принятых допущениях.`;
  } else if (total <= incomeValue) {
    verdict = 'profitable';
    verdictLabel = 'Выгодно: цена ниже оценки по доходности';
    recommendation = `Цена ${fmtMoney(total)} ниже расчётной стоимости ${fmtMoney(incomeValue)} (дисконт ${fmtNum(discountPct, 1)} %). Покупка выгодна при принятых допущениях.`;
  } else if (total <= incomeValue * 1.15) {
    verdict = 'borderline';
    verdictLabel = 'Пограничная зона: небольшая премия к оценке';
    recommendation = `Цена ${fmtMoney(total)} выше расчётной стоимости ${fmtMoney(incomeValue)} на ${fmtNum(Math.abs(discountPct ?? 0), 1)} %. Можно торговаться; покупка оправдана при росте урожайности/цены.`;
  } else {
    verdict = 'unprofitable';
    verdictLabel = 'Невыгодно: цена существенно выше оценки';
    recommendation = `Цена ${fmtMoney(total)} выше расчётной стоимости ${fmtMoney(incomeValue)} на ${fmtNum(Math.abs(discountPct ?? 0), 1)} %. Покупка невыгодна при принятых допущениях; торгуйтесь или ищите альтернативу.`;
  }

  return {
    verdict,
    verdictLabel,
    recommendation,
    askingTotal: total !== null ? round2(total) : null,
    askingPerHa: perHa !== null ? round2(perHa) : null,
    incomeValue,
    incomeValuePerHa: group.landValuePerHa,
    valueLow,
    valueHigh,
    cadastralValue: group.cadastralValue,
    cadastralPerHa: group.cadastralPerHa,
    delta,
    discountPct,
    paybackYears: payback,
    capRateOnAsking: capOnAsking,
    netIncome,
    areaHa: group.areaHa,
  };
}

function setText(el, value) {
  if (el) el.textContent = value;
}

function createOption(value, label, selected = false) {
  const opt = document.createElement('option');
  opt.value = value;
  opt.textContent = label;
  opt.selected = selected;
  return opt;
}

function renderError(root, message) {
  root.innerHTML = `
    <div class="valuation__intro">
      <h2 class="section-title">Оценка земли и агент</h2>
      <p class="section-lead">Индикативная оценка участков по NDVI, сценарной доходности и кадастровым ориентирам.</p>
    </div>
    <div class="valuation-error" role="alert">
      <p><strong>Не удалось загрузить данные оценки.</strong></p>
      <p>${escapeHtml(message)}</p>
      <p class="valuation-note">Проверьте наличие файла <code>site/assets/data/valuation.json</code>.</p>
    </div>
  `;
}

function buildCropLabel(crop) {
  const coef = fmtNum(crop.coefficient, 2);
  const base = fmtNum(crop.base_yield_c_per_ha, 1);
  return `${crop.name} · коэф. ${coef} · база ${base} ц/га`;
}

function buildScenarioFromInputs(state) {
  const crop = getCropById(state.data.crops || [], state.cropId);
  return buildScenario(crop, {
    priceRubPerT: state.priceRubPerT,
    costRubPerHa: state.costRubPerHa,
    capRate: state.capRate,
  });
}

function renderSummaryLine(summary, scenario) {
  return `Сценарий: ${escapeHtml(scenario.cropName)}. `
    + `Средневзвешенная урожайность ${fmtNum(summary.area_weighted_yield_c_per_ha, 2)} ц/га, `
    + `выручка ${fmtMoney(summary.total_gross_revenue_rub, 2)}, `
    + `чистый доход ${fmtMoney(summary.total_net_income_rub, 2)}, `
    + `доходная стоимость земли ${fmtMoney(summary.total_land_value_income_rub, 2)}.`;
}

function buildKpiCards(meta, summary) {
  const cards = [
    { label: 'Контуров OSM', value: fmtNum(meta.parcels_total ?? summary.parcels_total, 0) },
    { label: 'С NDVI (площадь)', value: `${fmtNum(meta.parcels_with_ndvi ?? summary.parcels_with_ndvi, 0)} (${fmtHa(meta.area_evaluated_ha ?? summary.area_evaluated_ha)})` },
    { label: 'Кадастр найден / стоимость есть', value: `${fmtNum(meta.parcels_with_cadastral ?? summary.parcels_with_cadastral, 0)} / ${fmtNum(meta.parcels_with_cadastral_value ?? summary.parcels_with_cadastral_value, 0)}` },
    { label: 'Уникальных кадастровых участков', value: fmtNum(meta.unique_cadastral_parcels ?? summary.unique_cadastral_parcels, 0) },
    { label: 'Медианная кадастровая стоимость', value: `${fmtMoney(meta.cadastral_value_per_ha_median_rub ?? summary.cadastral_value_per_ha_median_rub, 2)} / га` },
    { label: 'Средневзвешенная урожайность', value: `${fmtNum(summary.area_weighted_yield_c_per_ha, 2)} ц/га`, dynamic: true },
    { label: 'Валовая выручка (сценарий)', value: fmtMoney(summary.total_gross_revenue_rub, 2), dynamic: true },
    { label: 'Чистый доход (сценарий)', value: fmtMoney(summary.total_net_income_rub, 2), dynamic: true },
    { label: 'Доходная стоимость земли', value: fmtMoney(summary.total_land_value_income_rub, 2), dynamic: true },
  ];

  return `
    <div class="valuation-stats" aria-label="Показатели оценки">
      ${cards.map((card) => `
        <article class="valuation-stat${card.dynamic ? ' valuation-stat--dynamic' : ''}">
          <div class="valuation-stat__value">${escapeHtml(card.value)}</div>
          <div class="valuation-stat__label">${escapeHtml(card.label)}</div>
        </article>
      `).join('')}
    </div>
  `;
}

function renderTableRows(items) {
  if (!items.length) {
    return `
      <tr>
        <td colspan="7" class="valuation-empty">Нет участков по выбранным условиям. Снимите часть фильтров или измените сценарий.</td>
      </tr>
    `;
  }

  return items.map((item) => {
    const conf = confidenceInfo(item.conf);
    const confClass = item.conf === 'high' ? 'valuation-badge--high'
      : item.conf === 'medium' ? 'valuation-badge--medium'
      : item.conf === 'low' ? 'valuation-badge--low'
      : 'valuation-badge--none';
    const cadLabel = item.cad || item.id || '—';
    const idLine = item.cad ? `<div class="valuation-id">${escapeHtml(item.id)}</div>` : '';
    const yieldRange = (item.yieldLowC !== null && item.yieldHighC !== null)
      ? `${fmtNum(item.yieldC, 2)} <span class="valuation-note">(${fmtNum(item.yieldLowC, 2)}–${fmtNum(item.yieldHighC, 2)})</span>`
      : '—';
    return `
      <tr>
        <td>
          <div class="valuation-cad">${escapeHtml(cadLabel)}</div>
          ${idLine}
        </td>
        <td>${fmtNum(item.area, 2)}</td>
        <td>${yieldRange}</td>
        <td>${fmtMoney(item.landValue, 2)}</td>
        <td>${fmtMoney(item.landValuePerHa, 2)}</td>
        <td>${item.cadPerHa !== null ? fmtMoney(item.cadPerHa, 2) : '—'}</td>
        <td><span class="valuation-badge ${confClass}">${escapeHtml(conf.label)}</span></td>
      </tr>
    `;
  }).join('');
}

function buildOfferResultMarkup(result) {
  if (!result) {
    return '<p class="valuation-note">Выберите кадастровый номер и укажите цену, чтобы получить оценку выгодности.</p>';
  }
  if (result.error) {
    return `<div class="valuation-error" role="alert">${escapeHtml(result.error)}</div>`;
  }

  const v = result;
  const verdictClass = v.verdict === 'profitable' ? 'valuation-verdict--profitable'
    : v.verdict === 'borderline' ? 'valuation-verdict--borderline'
    : v.verdict === 'unprofitable' ? 'valuation-verdict--unprofitable'
    : 'valuation-verdict--insufficient';

  const deltaText = v.delta === null ? '—'
    : `${v.delta >= 0 ? '+' : ''}${fmtMoney(v.delta, 2)}`;
  const discountText = v.discountPct === null ? '—'
    : `${v.discountPct >= 0 ? 'дисконт ' : 'премия '}${fmtNum(Math.abs(v.discountPct), 2)} %`;
  const capPct = v.capRateOnAsking === null ? null : (v.capRateOnAsking * 100);

  return `
    <div class="valuation-verdict ${verdictClass}" role="status">
      <strong>${escapeHtml(v.verdictLabel)}</strong>
    </div>
    <p class="valuation-summary-line">${escapeHtml(v.recommendation)}</p>
    <div class="valuation-offer-grid">
      <div class="valuation-offer-card">
        <div class="valuation-offer-card__label">Площадь (контуры с NDVI/всего)</div>
        <div class="valuation-offer-card__value">${escapeHtml(fmtHa(v.group.areaEvaluatedHa))} / ${escapeHtml(fmtHa(v.group.areaHa))}</div>
      </div>
      <div class="valuation-offer-card">
        <div class="valuation-offer-card__label">Цена предложения</div>
        <div class="valuation-offer-card__value">${escapeHtml(fmtMoney(v.askingTotal, 2))}</div>
        <div class="valuation-note">${escapeHtml(fmtMoney(v.askingPerHa, 2))} / га</div>
      </div>
      <div class="valuation-offer-card">
        <div class="valuation-offer-card__label">Оценка по доходности (база)</div>
        <div class="valuation-offer-card__value">${escapeHtml(fmtMoney(v.incomeValue, 2))}</div>
        <div class="valuation-note">${escapeHtml(fmtMoney(v.incomeValuePerHa, 2))} / га</div>
      </div>
      <div class="valuation-offer-card">
        <div class="valuation-offer-card__label">Диапазон (низкий / высокий)</div>
        <div class="valuation-offer-card__value">${escapeHtml(fmtMoney(v.valueLow, 2))} — ${escapeHtml(fmtMoney(v.valueHigh, 2))}</div>
      </div>
      <div class="valuation-offer-card">
        <div class="valuation-offer-card__label">Кадастровая стоимость</div>
        <div class="valuation-offer-card__value">${escapeHtml(fmtMoney(v.cadastralValue, 2))}</div>
        <div class="valuation-note">${escapeHtml(fmtMoney(v.cadastralPerHa, 2))} / га</div>
      </div>
      <div class="valuation-offer-card">
        <div class="valuation-offer-card__label">Разница (оценка − цена)</div>
        <div class="valuation-offer-card__value">${escapeHtml(deltaText)}</div>
        <div class="valuation-note">${escapeHtml(discountText)}</div>
      </div>
      <div class="valuation-offer-card">
        <div class="valuation-offer-card__label">Окупаемость</div>
        <div class="valuation-offer-card__value">${v.paybackYears === null ? '—' : `${escapeHtml(fmtNum(v.paybackYears, 2))} лет`}</div>
        <div class="valuation-note">при чистом доходе ${escapeHtml(fmtMoney(v.netIncome, 2))} / год</div>
      </div>
      <div class="valuation-offer-card">
        <div class="valuation-offer-card__label">Ставка доходности на цену</div>
        <div class="valuation-offer-card__value">${capPct === null ? '—' : escapeHtml(fmtPct(capPct, 2))}</div>
        <div class="valuation-note">чистый доход / цена предложения</div>
      </div>
    </div>
  `;
}

function collectUniqueCadNumbers(parcels) {
  const seen = new Set();
  const result = [];
  for (const parcel of parcels) {
    const cad = normalizeCadastral(parcel.cad);
    const key = cadKey(cad);
    if (key && !seen.has(key)) {
      seen.add(key);
      result.push(cad);
    }
  }
  return result;
}

function safeNumberInput(value) {
  const n = parseMoneyLike(value);
  return n;
}

export async function renderValuation(root) {
  if (!root) return;

  root.innerHTML = `
    <div class="valuation__intro">
      <p class="section-eyebrow">Доходный подход + кадастровые ориентиры</p>
      <h2 class="section-title">Оценка земли и агент</h2>
      <p class="section-lead">Индикативная оценка сельхозземли Азовского района по NDVI Sentinel-2 (2025), сценарным ценам/затратам и кадастровой стоимости ЕГРН. Раздел помогает быстро отобрать участки и проверить цену предложения.</p>
    </div>
    <div class="valuation-loading" aria-live="polite">Загружаем данные оценки…</div>
  `;

  let data;
  try {
    const response = await fetch(DATA_URL, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }
    data = await response.json();
  } catch (error) {
    renderError(root, error && error.message ? error.message : String(error));
    return;
  }

  const meta = data && typeof data.meta === 'object' && data.meta ? data.meta : {};
  const crops = Array.isArray(data?.crops) ? data.crops.filter((c) => c && c.id) : [];
  const parcels = Array.isArray(data?.parcels) ? data.parcels : [];

  if (!crops.length || !parcels.length) {
    renderError(root, 'Файл valuation.json загружен, но не содержит crops/parcels.');
    return;
  }

  const defaultCropId = meta.default_crop && crops.some((c) => c.id === meta.default_crop)
    ? meta.default_crop
    : crops[0].id;
  const defaultCrop = getCropById(crops, defaultCropId);

  const state = {
    data,
    cropId: defaultCropId,
    priceRubPerT: toNum(defaultCrop?.price_rub_per_t) ?? toNum(meta.default_price_rub_per_t) ?? 16000,
    costRubPerHa: toNum(defaultCrop?.cost_rub_per_ha) ?? toNum(meta.default_cost_rub_per_ha) ?? 38000,
    capRate: toNum(meta.default_cap_rate) ?? 0.05,
    maxAreaHa: '',
    budgetRub: '',
    cadQuery: '',
    onlyCadastral: false,
    sortMode: 'optimal',
    limit: 30,
    bestOnly: false,
    offerCad: '61:01:0600012:679',
    offerTotal: '',
    offerPerHa: '',
    offerResult: null,
  };

  const cadNumbers = collectUniqueCadNumbers(parcels);
  const cadOptions = cadNumbers.map((cad) => `<option value="${escapeHtml(cad)}"></option>`).join('');

  root.innerHTML = `
    <div class="valuation__intro">
      <p class="section-eyebrow">Доходный подход + кадастровые ориентиры</p>
      <h2 class="section-title">Оценка земли и агент</h2>
      <p class="section-lead">Индикативная оценка сельхозземли Азовского района по NDVI Sentinel-2 (2025), сценарным ценам/затратам и кадастровой стоимости ЕГРН. Раздел помогает быстро отобрать участки и проверить цену предложения.</p>
      <p class="valuation__disclaimer">Дисклеймер: расчёт индикативный и не является официальной кадастровой или рыночной оценкой. OSM-контуры — границы землепользования, они могут не совпадать с кадастровыми участками. Кадастровая стоимость из ЕГРН/НСПД — ориентир, а не рыночная цена сделки. Цены, затраты и ставка капитализации — сценарные допущения.</p>
    </div>

    <div id="valuation-kpis"></div>

    <div class="valuation-grid">
      <section class="valuation-panel" aria-labelledby="valuation-scenario-title">
        <h3 class="valuation-panel__title" id="valuation-scenario-title">Сценарий оценки</h3>
        <div class="valuation-controls">
          <div class="valuation-field">
            <label for="valuation-crop">Культура</label>
            <select id="valuation-crop" class="valuation-select"></select>
          </div>
          <div class="valuation-field">
            <label for="valuation-price">Цена, ₽/т</label>
            <input id="valuation-price" class="valuation-input" type="number" min="0" step="100" inputmode="decimal">
          </div>
          <div class="valuation-field">
            <label for="valuation-cost">Затраты, ₽/га</label>
            <input id="valuation-cost" class="valuation-input" type="number" min="0" step="100" inputmode="decimal">
          </div>
          <div class="valuation-field">
            <label for="valuation-caprate">Ставка капитализации, %</label>
            <input id="valuation-caprate" class="valuation-input" type="number" min="0.1" max="100" step="0.1" inputmode="decimal">
          </div>
        </div>
        <div class="valuation-actions">
          <button type="button" class="valuation-btn valuation-btn--primary" id="valuation-reset">Сбросить</button>
          <span class="valuation-note">При смене культуры подставляются её цена и затраты.</span>
        </div>
        <p class="valuation-summary-line" id="valuation-summary-line" aria-live="polite"></p>
        <p class="valuation-note">Формула: индекс NDVI → урожайность (база × коэф. культуры × индекс) → выручка − затраты = чистый доход → доходная стоимость = max(чистый доход, 0) / ставка капитализации.</p>
      </section>

      <section class="valuation-panel" aria-labelledby="valuation-offer-title">
        <h3 class="valuation-panel__title" id="valuation-offer-title">Оценка предложения собственника</h3>
        <div class="valuation-offer-form">
          <div class="valuation-field">
            <label for="valuation-offer-cad">Кадастровый номер</label>
            <input id="valuation-offer-cad" class="valuation-input" type="text" list="valuation-cad-list" placeholder="61:01:0600012:679" autocomplete="off">
            <datalist id="valuation-cad-list">${cadOptions}</datalist>
          </div>
          <div class="valuation-field">
            <label for="valuation-offer-total">Цена всего, ₽</label>
            <input id="valuation-offer-total" class="valuation-input" type="number" min="0" step="1000" inputmode="decimal" placeholder="8000000">
          </div>
          <div class="valuation-field">
            <label for="valuation-offer-perha">Цена за га, ₽</label>
            <input id="valuation-offer-perha" class="valuation-input" type="number" min="0" step="1000" inputmode="decimal" placeholder="необязательно">
          </div>
        </div>
        <div class="valuation-actions">
          <button type="button" class="valuation-btn valuation-btn--primary" id="valuation-offer-run">Оценить предложение</button>
          <button type="button" class="valuation-btn" id="valuation-offer-preset">Пресет: 61:01:0600012:679 за 8 млн ₽</button>
        </div>
        <div class="valuation-presets" aria-label="Быстрые подсказки">
          <button type="button" class="valuation-preset" id="valuation-preset-best5">Лучшие 5 участков до 100 га</button>
          <button type="button" class="valuation-preset" id="valuation-preset-sunflower">Подсолнечник: бюджет 5 млн ₽</button>
          <button type="button" class="valuation-preset" id="valuation-preset-appraise">Оценить кадастровый № 61:01:0600012:679</button>
        </div>
        <p class="valuation-note">Если заданы и цена всего, и цена за га, приоритет у общей цены (как в API).</p>
        <div class="valuation-result" id="valuation-offer-result" aria-live="polite"></div>
      </section>
    </div>

    <section class="valuation-panel" aria-labelledby="valuation-table-title">
      <h3 class="valuation-panel__title" id="valuation-table-title">Участки (по текущему сценарию)</h3>
      <div class="valuation-controls">
        <div class="valuation-field">
          <label for="valuation-max-area">Макс. площадь, га</label>
          <input id="valuation-max-area" class="valuation-input" type="number" min="0" step="1" inputmode="decimal" placeholder="например, 100">
        </div>
        <div class="valuation-field">
          <label for="valuation-budget">Бюджет, ₽ (кадастр. стоимость контура)</label>
          <input id="valuation-budget" class="valuation-input" type="number" min="0" step="100000" inputmode="decimal" placeholder="например, 5000000">
        </div>
        <div class="valuation-field">
          <label for="valuation-cad-search">Поиск по кадастровому номеру / ID</label>
          <input id="valuation-cad-search" class="valuation-input" type="search" placeholder="61:01:... или way:..." autocomplete="off" spellcheck="false">
        </div>
        <div class="valuation-field">
          <label for="valuation-sort">Сортировка</label>
          <select id="valuation-sort" class="valuation-select"></select>
        </div>
      </div>
      <div class="valuation-actions">
        <label class="valuation-field valuation-field--inline">
          <input id="valuation-only-cad" type="checkbox">
          <span>Только с кадастровой стоимостью</span>
        </label>
        <button type="button" class="valuation-btn" id="valuation-apply-best5">Лучшие 5 до 100 га</button>
        <button type="button" class="valuation-btn" id="valuation-clear-filters">Сбросить фильтры</button>
      </div>
      <p class="valuation-note" id="valuation-table-note" aria-live="polite"></p>
      <div class="valuation-table-wrap" tabindex="0" role="region" aria-label="Таблица оценки участков">
        <table class="valuation-table">
          <caption class="sr-only">Оценка участков Азовского района по выбранному сценарию</caption>
          <thead>
            <tr>
              <th scope="col">ID / кадастровый номер</th>
              <th scope="col">Площадь, га</th>
              <th scope="col">Урожайность, ц/га (диапазон)</th>
              <th scope="col">Доходная стоимость, ₽</th>
              <th scope="col">Доходная стоимость, ₽/га</th>
              <th scope="col">Кадастровая стоимость, ₽/га</th>
              <th scope="col">Уверенность</th>
            </tr>
          </thead>
          <tbody id="valuation-tbody"></tbody>
        </table>
      </div>
    </section>
  `;

  const cropSelect = root.querySelector('#valuation-crop');
  const priceInput = root.querySelector('#valuation-price');
  const costInput = root.querySelector('#valuation-cost');
  const capRateInput = root.querySelector('#valuation-caprate');
  const resetBtn = root.querySelector('#valuation-reset');
  const summaryLine = root.querySelector('#valuation-summary-line');
  const kpisRoot = root.querySelector('#valuation-kpis');

  const maxAreaInput = root.querySelector('#valuation-max-area');
  const budgetInput = root.querySelector('#valuation-budget');
  const cadSearchInput = root.querySelector('#valuation-cad-search');
  const sortSelect = root.querySelector('#valuation-sort');
  const onlyCadInput = root.querySelector('#valuation-only-cad');
  const applyBest5Btn = root.querySelector('#valuation-apply-best5');
  const clearFiltersBtn = root.querySelector('#valuation-clear-filters');
  const tableNote = root.querySelector('#valuation-table-note');
  const tbody = root.querySelector('#valuation-tbody');

  const offerCadInput = root.querySelector('#valuation-offer-cad');
  const offerTotalInput = root.querySelector('#valuation-offer-total');
  const offerPerHaInput = root.querySelector('#valuation-offer-perha');
  const offerRunBtn = root.querySelector('#valuation-offer-run');
  const offerPresetBtn = root.querySelector('#valuation-offer-preset');
  const offerResultRoot = root.querySelector('#valuation-offer-result');

  const presetBest5Btn = root.querySelector('#valuation-preset-best5');
  const presetSunflowerBtn = root.querySelector('#valuation-preset-sunflower');
  const presetAppraiseBtn = root.querySelector('#valuation-preset-appraise');

  for (const crop of crops) {
    cropSelect.appendChild(createOption(crop.id, buildCropLabel(crop), crop.id === state.cropId));
  }
  for (const mode of SORT_MODES) {
    sortSelect.appendChild(createOption(mode.value, mode.label, mode.value === state.sortMode));
  }

  function syncScenarioInputs() {
    priceInput.value = String(state.priceRubPerT ?? '');
    costInput.value = String(state.costRubPerHa ?? '');
    const capPct = (toNum(state.capRate) ?? 0.05) * 100;
    capRateInput.value = String(round2(capPct));
  }

  function readScenarioInputs() {
    const price = safeNumberInput(priceInput.value);
    const cost = safeNumberInput(costInput.value);
    const capPct = safeNumberInput(capRateInput.value);
    state.priceRubPerT = price !== null ? price : 0;
    state.costRubPerHa = cost !== null ? cost : 0;
    state.capRate = capPct !== null && capPct > 0 ? capPct / 100 : 0.05;
  }

  function getScenario() {
    const crop = getCropById(crops, state.cropId);
    return buildScenario(crop, {
      priceRubPerT: state.priceRubPerT,
      costRubPerHa: state.costRubPerHa,
      capRate: state.capRate,
    });
  }

  function computeAll() {
    const scenario = getScenario();
    const evaluated = parcels.map((parcel) => evaluateParcel(parcel, scenario));
    const summary = computeSummary(evaluated, data);
    return { scenario, evaluated, summary };
  }

  function currentFilters() {
    return {
      maxAreaHa: state.maxAreaHa,
      budgetRub: state.budgetRub,
      cadQuery: state.cadQuery,
      onlyCadastral: state.onlyCadastral,
      bestOnly: state.bestOnly,
    };
  }

  function renderAll() {
    readScenarioInputs();
    const { scenario, evaluated, summary } = computeAll();

    kpisRoot.innerHTML = buildKpiCards(meta, summary);
    summaryLine.innerHTML = renderSummaryLine(summary, scenario);

    const filtered = filterItems(evaluated, currentFilters());
    const sorted = sortItems(filtered, state.sortMode);
    const limit = state.bestOnly ? 5 : (state.limit || 30);
    const shown = sorted.slice(0, limit);

    tbody.innerHTML = renderTableRows(shown);

    const filterParts = [];
    if (toNum(state.maxAreaHa) !== null) filterParts.push(`площадь ≤ ${fmtNum(state.maxAreaHa, 2)} га`);
    if (toNum(state.budgetRub) !== null) filterParts.push(`бюджет ≤ ${fmtMoney(state.budgetRub, 0)}`);
    if (state.onlyCadastral) filterParts.push('только с кадастровой стоимостью');
    if (state.bestOnly) filterParts.push('пресет «Лучшие 5»');
    if (normalizeId(state.cadQuery)) filterParts.push(`поиск: «${state.cadQuery.trim()}»`);
    const filterText = filterParts.length ? ` Фильтры: ${filterParts.join('; ')}.` : '';
    tableNote.textContent = `Показано ${shown.length} из ${filtered.length} подходящих контуров (всего с NDVI: ${summary.parcels_with_ndvi}, всего контуров: ${summary.parcels_total}).${filterText} Сортировка: ${SORT_MODES.find((m) => m.value === state.sortMode)?.label || state.sortMode}.`;

    // offer result rerender uses current scenario/data
    if (state.offerResult && state.offerResult._inputs) {
      state.offerResult = runOfferCalculation(evaluated, scenario, state.offerResult._inputs);
    }
    offerResultRoot.innerHTML = buildOfferResultMarkup(state.offerResult);
  }

  function resetScenarioToCrop() {
    const crop = getCropById(crops, state.cropId);
    state.priceRubPerT = toNum(crop?.price_rub_per_t) ?? toNum(meta.default_price_rub_per_t) ?? 16000;
    state.costRubPerHa = toNum(crop?.cost_rub_per_ha) ?? toNum(meta.default_cost_rub_per_ha) ?? 38000;
    state.capRate = toNum(meta.default_cap_rate) ?? 0.05;
    syncScenarioInputs();
  }

  function runOfferCalculation(evaluated, scenario, inputs) {
    const cad = normalizeCadastral(inputs.cad);
    const key = cadKey(cad);
    if (!key) {
      return { error: 'Введите кадастровый номер для оценки предложения.', _inputs: inputs };
    }
    const group = aggregateForCad(evaluated, cad);
    if (!group) {
      return { error: `Кадастровый номер ${cad} не найден в данных демо (1890 контуров Азовского района).`, _inputs: inputs };
    }
    const verdict = computeOfferVerdict(group, scenario, inputs.total, inputs.perHa);
    return { ...verdict, group, _inputs: inputs };
  }

  function runOffer() {
    readScenarioInputs();
    const { scenario, evaluated } = computeAll();
    const inputs = {
      cad: offerCadInput.value,
      total: safeNumberInput(offerTotalInput.value),
      perHa: safeNumberInput(offerPerHaInput.value),
    };
    state.offerCad = inputs.cad;
    state.offerTotal = inputs.total;
    state.offerPerHa = inputs.perHa;
    state.offerResult = runOfferCalculation(evaluated, scenario, inputs);
    offerResultRoot.innerHTML = buildOfferResultMarkup(state.offerResult);
  }

  // Wiring
  cropSelect.addEventListener('change', () => {
    state.cropId = cropSelect.value;
    resetScenarioToCrop();
    renderAll();
  });

  priceInput.addEventListener('change', () => { readScenarioInputs(); renderAll(); });
  costInput.addEventListener('change', () => { readScenarioInputs(); renderAll(); });
  capRateInput.addEventListener('change', () => { readScenarioInputs(); renderAll(); });

  resetBtn.addEventListener('click', () => {
    state.cropId = defaultCropId;
    cropSelect.value = defaultCropId;
    resetScenarioToCrop();
    renderAll();
  });

  maxAreaInput.addEventListener('input', () => {
    state.maxAreaHa = maxAreaInput.value;
    state.bestOnly = false;
    renderAll();
  });
  budgetInput.addEventListener('input', () => {
    state.budgetRub = budgetInput.value;
    renderAll();
  });
  cadSearchInput.addEventListener('input', () => {
    state.cadQuery = cadSearchInput.value;
    renderAll();
  });
  sortSelect.addEventListener('change', () => {
    state.sortMode = sortSelect.value;
    state.bestOnly = false;
    renderAll();
  });
  onlyCadInput.addEventListener('change', () => {
    state.onlyCadastral = onlyCadInput.checked;
    renderAll();
  });

  function applyBest5Preset() {
    state.maxAreaHa = '100';
    maxAreaInput.value = '100';
    state.sortMode = 'optimal';
    sortSelect.value = 'optimal';
    state.bestOnly = true;
    state.limit = 30;
    renderAll();
    const tablePanel = root.querySelector('#valuation-table-title');
    if (tablePanel && typeof tablePanel.scrollIntoView === 'function') {
      tablePanel.scrollIntoView({ block: 'nearest' });
    }
  }

  applyBest5Btn.addEventListener('click', applyBest5Preset);
  presetBest5Btn.addEventListener('click', applyBest5Preset);

  clearFiltersBtn.addEventListener('click', () => {
    state.maxAreaHa = '';
    state.budgetRub = '';
    state.cadQuery = '';
    state.onlyCadastral = false;
    state.sortMode = 'optimal';
    state.bestOnly = false;
    maxAreaInput.value = '';
    budgetInput.value = '';
    cadSearchInput.value = '';
    onlyCadInput.checked = false;
    sortSelect.value = 'optimal';
    renderAll();
  });

  offerRunBtn.addEventListener('click', runOffer);
  offerCadInput.addEventListener('change', () => { state.offerCad = offerCadInput.value; });
  offerTotalInput.addEventListener('change', () => { /* value read on run */ });
  offerPerHaInput.addEventListener('change', () => { /* value read on run */ });

  offerPresetBtn.addEventListener('click', () => {
    offerCadInput.value = '61:01:0600012:679';
    offerTotalInput.value = '8000000';
    offerPerHaInput.value = '';
    runOffer();
  });

  presetAppraiseBtn.addEventListener('click', () => {
    offerCadInput.value = '61:01:0600012:679';
    if (!offerTotalInput.value) offerTotalInput.value = '8000000';
    runOffer();
    offerResultRoot.scrollIntoView?.({ block: 'nearest' });
  });

  presetSunflowerBtn.addEventListener('click', () => {
    state.cropId = 'sunflower';
    cropSelect.value = 'sunflower';
    resetScenarioToCrop();
    // Пресет "бюджет 5 млн ₽": показываем участки с кадастровой стоимостью контура в пределах бюджета.
    state.budgetRub = '5000000';
    budgetInput.value = '5000000';
    state.onlyCadastral = true;
    onlyCadInput.checked = true;
    state.sortMode = 'optimal';
    sortSelect.value = 'optimal';
    state.bestOnly = false;
    renderAll();
    tableNote.textContent = `${tableNote.textContent} Пресет: культура «Подсолнечник», фильтр по кадастровой стоимости контура (cad_per_ha × площадь) ≤ 5 000 000 ₽.`;
  });

  // Initial state
  syncScenarioInputs();
  maxAreaInput.value = state.maxAreaHa;
  budgetInput.value = state.budgetRub;
  cadSearchInput.value = state.cadQuery;
  offerCadInput.value = state.offerCad;

  // Default view: show a useful starting point (best 5 up to 100 ha preset is available, but keep default neutral)
  renderAll();
}
