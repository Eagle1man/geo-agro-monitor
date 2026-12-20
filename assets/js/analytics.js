/**
 * Analytics section: seasonal NDVI dynamics & agrometeorology.
 * Renders into the provided root element.
 */

const RU = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmtNum(value, decimals = 3) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return n.toFixed(decimals).replace(".", ",");
}

function fmtPct(value, decimals = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return (n * 100).toFixed(decimals).replace(".", ",") + " %";
}

function fmtHa(value, decimals = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  const fixed = n.toFixed(decimals);
  const [intPart, fracPart] = fixed.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return fracPart ? grouped + "," + fracPart : grouped;
}

function fmtInt(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function sum(values) {
  return values.reduce((acc, v) => acc + (Number.isFinite(Number(v)) ? Number(v) : 0), 0);
}

export async function renderAnalytics(root) {
  if (!root) return;
  root.classList.add("an-section");
  root.innerHTML = '<div class="an-wrap"><p class="an-card-sub">Загрузка аналитики…</p></div>';

  let data;
  try {
    const url = new URL("assets/data/analytics.json", document.baseURI);
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    data = await res.json();
  } catch (err) {
    root.innerHTML =
      '<div class="an-wrap">' +
      '<p class="an-eyebrow">Аналитика</p>' +
      '<h2 class="an-title">Сезонная динамика NDVI и агрометеорология</h2>' +
      '<div class="an-error" role="alert">Не удалось загрузить данные аналитики (<code>assets/data/analytics.json</code>). ' +
      "Проверьте, что файл доступен и повторите попытку.</div>" +
      "</div>";
    console.error("[analytics] data load failed", err);
    return;
  }

  try {
    render(root, data);
  } catch (err) {
    root.innerHTML =
      '<div class="an-wrap"><div class="an-error" role="alert">Ошибка отрисовки аналитики.</div></div>';
    console.error("[analytics] render failed", err);
  }
}

function render(root, data) {
  const season = Array.isArray(data.season) ? data.season : [];
  const k = data.kpi || {};
  const juneM = k.june_district_mosaic || {};
  const juneC = k.june_median_composite || {};
  const w = data.weather || {};
  const w25 = w.values_2025 || {};
  const wn = w.normals_1991_2020 || {};
  const wb = w.baseline_2020_2024 || {};
  const cov = data.coverage || {};
  const crop = data.cropland || {};
  const comp = data.composite_june || {};

  const kpis = [
    {
      label: "NDVI mean, июнь (мозаика, район)",
      value: fmtNum(juneM.ndvi_mean, 3),
      unit: "",
      note: "мозаика области, июнь 2025",
    },
    {
      label: "NDVI медиана (p50), июнь",
      value: fmtNum(juneM.ndvi_p50, 3),
      unit: "",
      note: "районный срез, июнь 2025",
    },
    {
      label: "Доля валидных пикселей",
      value: fmtPct(juneM.valid_fraction, 1),
      unit: "",
      note: "июнь 2025, мозаика области",
    },
    {
      label: "Валидная площадь",
      value: fmtHa(juneM.area_ha_valid, 0),
      unit: "га",
      note: "пиксели с валидным NDVI",
    },
    {
      label: "Сцены Sentinel-2 за сезон",
      value: String(sum(season.map((s) => s.scenes))),
      unit: "сцен",
      note: "апрель — сентябрь 2025",
    },
  ];

  const kpiHtml = kpis
    .map(
      (item) => `
    <article class="an-kpi">
      <span class="an-kpi-label">${esc(item.label)}</span>
      <span class="an-kpi-value">${esc(item.value)}${item.unit ? `<span class="an-kpi-unit">${esc(item.unit)}</span>` : ""}</span>
      <span class="an-kpi-note">${esc(item.note)}</span>
    </article>`,
    )
    .join("");

  const badge = `Медианный композит (июнь 2025): <strong>NDVI mean ${esc(fmtNum(comp.ndvi_mean, 3))}</strong> · валидность ${esc(fmtPct(comp.valid_fraction, 1))} · ${esc(fmtHa(comp.area_ha_valid, 1))} га`;

  root.innerHTML = `
    <div class="an-wrap">
      <p class="an-eyebrow">Аналитика</p>
      <h2 class="an-title">Сезонная динамика NDVI и агрометеорология</h2>
      <p class="an-lead">
        Помесячная динамика вегетации Азовского района за апрель — сентябрь 2025 года: средний NDVI по району и по маске
        сельхозземель OSM, сравнение с увлажнением, температурой и испаряемостью. Это индикаторы состояния растительности,
        а не урожайность.
      </p>

      <div class="an-kpi-grid" aria-label="Сводные показатели">
        ${kpiHtml}
      </div>

      <div class="an-badge" aria-label="Медианный композит июня">
        <span class="an-badge-dot" aria-hidden="true"></span>
        <span>${badge}</span>
      </div>

      <div class="an-card an-chart-card">
        <div class="an-card-head">
          <div>
            <h3 class="an-card-title">Средний NDVI по месяцам (mean)</h3>
            <p class="an-card-sub">Средний NDVI по району и по маске сельхозземель (OSM cropland). Окно — апрель–сентябрь 2025. Значения — из медианных композитов платформы.</p>
          </div>
          <div class="an-legend" aria-label="Легенда графика">
            <span class="an-legend-item"><span class="an-swatch an-swatch-line an-swatch-district" aria-hidden="true"></span>Район (весь)</span>
            <span class="an-legend-item"><span class="an-swatch an-swatch-line an-swatch-cropland" aria-hidden="true"></span>Район (cropland)</span>
          </div>
        </div>
        <div class="an-chart-wrap">
          <div class="an-chart-inner" id="an-chart-inner">
            ${buildChartSvg(season)}
            <div class="an-tooltip" id="an-tooltip" role="status" aria-live="polite"></div>
          </div>
        </div>
        <p class="an-footnote">Источник NDVI: медианные месячные композиты Sentinel-2 L2A (B04/B08, маска SCL), файлы <code>data/azov_composite/seasonal_ndvi_2025.json</code> и <code>azov_cropland_ndvi_2025.json</code>.</p>
      </div>

      <div class="an-lower">
        <div class="an-card">
          <div class="an-card-head">
            <div>
              <h3 class="an-card-title">Месячные значения</h3>
              <p class="an-card-sub">Средние и медианные NDVI по району и сельхозземлям. Число сцен — сколько снимков вошло в композит.</p>
            </div>
          </div>
          <div class="an-table-wrap">
            <table class="an-table">
              <caption class="visually-hidden" style="position:absolute;left:-9999px;">Месячные значения NDVI по Азовскому району, апрель–сентябрь 2025</caption>
              <thead>
                <tr>
                  <th scope="col">Месяц</th>
                  <th scope="col">NDVI район (mean)</th>
                  <th scope="col">NDVI cropland (mean)</th>
                  <th scope="col">NDVI район (p50)</th>
                  <th scope="col">NDVI cropland (p50)</th>
                  <th scope="col">Валидность</th>
                  <th scope="col">Сцены</th>
                </tr>
              </thead>
              <tbody>
                ${season
                  .map(
                    (row) => `
                  <tr>
                    <td class="an-td-month">${esc(row.label_full || row.month)}</td>
                    <td class="an-num-district">${esc(fmtNum(row.district_ndvi_mean, 3))}</td>
                    <td class="an-num-cropland">${esc(fmtNum(row.cropland_ndvi_mean, 3))}</td>
                    <td>${esc(fmtNum(row.district_ndvi_p50, 3))}</td>
                    <td>${esc(fmtNum(row.cropland_ndvi_p50, 3))}</td>
                    <td>${esc(fmtPct(row.valid_fraction, 1))}</td>
                    <td>${esc(String(row.scenes ?? "—"))}</td>
                  </tr>`,
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>

        <div class="an-details">
          <div class="an-detail-card">
            <h3 class="an-detail-title"><span class="an-detail-icon" aria-hidden="true">&#9678;</span>Покрытие Sentinel-2</h3>
            <dl class="an-dl">
              <dt>Период</dt><dd>${esc(cov.period || "04–09.2025")}</dd>
              <dt>Сцены в месяц</dt><dd>${esc(String(cov.scenes_per_month_min ?? "—"))}–${esc(String(cov.scenes_per_month_max ?? "—"))}</dd>
              <dt>Уникальных дат в месяц</dt><dd>${esc(String(cov.unique_dates_per_month_min ?? "—"))}–${esc(String(cov.unique_dates_per_month_max ?? "—"))}</dd>
              <dt>Медианный интервал</dt><dd>${esc(String(cov.median_gap_days ?? "—"))} дня</dd>
              <dt>Тайлы в bbox</dt><dd>${esc(String(cov.tiles_total ?? 4))} (${esc((cov.tiles || []).join(", "))})</dd>
              <dt>Использовано в композитах</dt><dd>${esc(String(cov.tiles_used ?? 2))} (${esc((cov.tiles_used_list || []).join(", "))})</dd>
            </dl>
            <p class="an-detail-note">${esc(cov.note || "")}</p>
          </div>

          <div class="an-detail-card">
            <h3 class="an-detail-title"><span class="an-detail-icon" aria-hidden="true">&#9634;</span>Сельхозземли (cropland)</h3>
            <dl class="an-dl">
              <dt>Площадь маски</dt><dd>${esc(fmtHa(crop.area_ha, 1))} га</dd>
              <dt>Доля района</dt><dd>${esc(fmtPct((crop.share_of_district_pct || 0) / 100, 2))}</dd>
              <dt>Контуров (OSM)</dt><dd>${esc(fmtInt(crop.features_count))}</dd>
              <dt>Валидная площадь (геод.)</dt><dd>${esc(fmtHa(crop.valid_area_ha_geodesic, 1))} га</dd>
              <dt>Валидность (cropland)</dt><dd>${esc(fmtPct(crop.valid_fraction, 2))}</dd>
            </dl>
            <p class="an-detail-note">Источник: ${esc(crop.source_name || "OSM")}. ${esc(crop.note || "")}</p>
          </div>
        </div>
      </div>

      <div class="an-card" style="margin-top:20px;">
        <div class="an-card-head">
          <div>
            <h3 class="an-card-title">Агрометеорология сезона 2025</h3>
            <p class="an-card-sub">Точка района (47,135° с.ш., 39,283° в.д.). Сравнение с нормой 1991–2020 и средним 2020–2024.</p>
          </div>
        </div>
        <div class="an-weather-grid">
          ${weatherCard("Осадки за сезон", w25.precipitation_sum_mm, "мм", wn.precipitation_sum_mm, wb.precipitation_sum_mm, "сумма осадков за апрель–сентябрь")}
          ${weatherCard("ET₀ (испаряемость)", w25.et0_sum_mm, "мм", wn.et0_sum_mm, wb.et0_sum_mm, "сумма ET₀ за сезон")}
          ${weatherCard("Сумма активных температур (GDD base 10)", w25.gdd_base_10_c, "°C·сут", wn.gdd_base_10_c, wb.gdd_base_10_c, "теплообеспеченность сезона")}
          ${weatherCard("Жаркие дни (Tmax ≥ 30 °C)", w25.hot_days_tmax_ge_30c, "дн.", wn.hot_days_tmax_ge_30c, wb.hot_days_tmax_ge_30c, "дни с максимумом выше порога")}
          ${weatherCard("Дни с осадками ≥ 1 мм", w25.precip_days_ge_1mm, "дн.", wn.precip_days_ge_1mm, wb.precip_days_ge_1mm, "число дней с осадками")}
          ${weatherCard("Водный баланс (осадки − ET₀)", w25.water_balance_mm, "мм", wn.water_balance_mm, wb.water_balance_mm, "дефицит влаги за сезон", true)}
        </div>
        <p class="an-footnote">Погода: <code>data/weather/azov_season_2025.json</code>, <code>data/weather/azov_normals_1991_2020.json</code> (ERA5 / Open-Meteo). Показатели контекста не доказывают причинно-следственную связь с NDVI, но объясняют условия сезона.</p>
      </div>
    </div>
  `;

  setupChartInteractions(root, season);
  setupReveal(root);
}

function weatherCard(label, value, unit, normal, baseline, hint, negativeIsBad) {
  const v = Number(value);
  const n = Number(normal);
  const b = Number(baseline);
  const hasN = Number.isFinite(v) && Number.isFinite(n);
  const hasB = Number.isFinite(v) && Number.isFinite(b);
  const dN = hasN ? v - n : null;
  const dB = hasB ? v - b : null;
  const fmtDelta = (d) => {
    if (!Number.isFinite(d)) return "—";
    const sign = d > 0 ? "+" : d < 0 ? "−" : "";
    return sign + fmtNum(Math.abs(d), 1);
  };
  const deltaClass = (d) => {
    if (!Number.isFinite(d) || Math.abs(d) < 0.01) return "an-delta-neu";
    if (negativeIsBad) return d < 0 ? "an-delta-neg" : "an-delta-pos";
    return d < 0 ? "an-delta-neg" : "an-delta-pos";
  };
  const valueStr = Number.isFinite(v) ? fmtNum(v, 1) : "—";
  const normStr = Number.isFinite(n) ? fmtNum(n, 1) : "—";
  const baseStr = Number.isFinite(b) ? fmtNum(b, 1) : "—";

  return `
    <div class="an-weather-card" title="${esc(hint)}">
      <div class="an-weather-label">${esc(label)}</div>
      <div class="an-weather-value">${esc(valueStr)}<span>${esc(unit)}</span></div>
      <div class="an-weather-meta">
        норма 1991–2020: ${esc(normStr)} ${esc(unit)} <span class="an-delta ${deltaClass(dN)}">(${esc(fmtDelta(dN))})</span><br>
        среднее 2020–2024: ${esc(baseStr)} ${esc(unit)} <span class="an-delta ${deltaClass(dB)}">(${esc(fmtDelta(dB))})</span>
      </div>
    </div>`;
}

function niceTicks(min, max, count) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [0, 0.2, 0.4, 0.6, 0.8];
  const rawStep = (max - min) / Math.max(1, count);
  const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * pow);
  const step = candidates.find((s) => s >= rawStep) || candidates[candidates.length - 1];
  const ticks = [];
  const start = Math.ceil(min / step) * step;
  for (let t = start; t <= max + 1e-9; t += step) {
    ticks.push(Number(t.toFixed(4)));
  }
  if (ticks.length < 2) ticks.push(Number((start + step).toFixed(4)));
  return ticks;
}

function buildChartSvg(season) {
  const width = 980;
  const height = 420;
  const margin = { top: 22, right: 28, bottom: 48, left: 58 };
  const iw = width - margin.left - margin.right;
  const ih = height - margin.top - margin.bottom;

  const values = [];
  season.forEach((s) => {
    values.push(Number(s.district_ndvi_mean), Number(s.cropland_ndvi_mean));
  });
  const finite = values.filter(Number.isFinite);
  let yMin = finite.length ? Math.min(...finite) : 0.1;
  let yMax = finite.length ? Math.max(...finite) : 0.7;
  yMin = Math.max(0, Math.floor((yMin - 0.06) * 10) / 10);
  yMax = Math.min(1, Math.ceil((yMax + 0.06) * 10) / 10);
  if (yMax - yMin < 0.2) yMax = Math.min(1, yMin + 0.2);

  const xFor = (i) => margin.left + (season.length <= 1 ? iw / 2 : (i * iw) / (season.length - 1));
  const yFor = (v) => margin.top + ih - ((v - yMin) / (yMax - yMin)) * ih;

  const ticks = niceTicks(yMin, yMax, 5);
  const grid = ticks
    .map((t) => {
      const y = yFor(t);
      return (
        `<g>` +
        `<line x1="${margin.left}" y1="${y.toFixed(2)}" x2="${(width - margin.right).toFixed(2)}" y2="${y.toFixed(2)}"${t === 0 ? ' class="an-grid-zero"' : ""}/>` +
        `<text class="an-axis-label" x="${(margin.left - 10).toFixed(2)}" y="${(y + 4).toFixed(2)}" text-anchor="end">${esc(fmtNum(t, 2))}</text>` +
        `</g>`
      );
    })
    .join("");

  const monthLabels = season
    .map((s, i) => {
      const x = xFor(i);
      return `<text class="an-month-label" x="${x.toFixed(2)}" y="${(height - 14).toFixed(2)}" text-anchor="middle">${esc(s.label || s.month)}</text>`;
    })
    .join("");

  const dPoints = season.map((s, i) => ({ x: xFor(i), y: yFor(Number(s.district_ndvi_mean)), v: Number(s.district_ndvi_mean), label: s.label_full || s.month }));
  const cPoints = season.map((s, i) => ({ x: xFor(i), y: yFor(Number(s.cropland_ndvi_mean)), v: Number(s.cropland_ndvi_mean) }));

  const linePath = (pts) => pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  const areaPath = (pts) => {
    if (!pts.length) return "";
    return `${linePath(pts)} L${pts[pts.length - 1].x.toFixed(2)},${(margin.top + ih).toFixed(2)} L${pts[0].x.toFixed(2)},${(margin.top + ih).toFixed(2)} Z`;
  };

  const dots = season
    .map((s, i) => {
      const d = dPoints[i];
      const c = cPoints[i];
      return `
        <g class="an-dots-g">
          <circle class="an-dot an-dot-district" cx="${d.x.toFixed(2)}" cy="${d.y.toFixed(2)}" r="4.2"/>
          <circle class="an-dot an-dot-cropland" cx="${c.x.toFixed(2)}" cy="${c.y.toFixed(2)}" r="4.2"/>
          <circle class="an-dot-hit" data-idx="${i}" cx="${d.x.toFixed(2)}" cy="${d.y.toFixed(2)}" r="16" tabindex="0" role="button" aria-label="${esc(d.label)}: район ${esc(fmtNum(s.district_ndvi_mean, 3))}, cropland ${esc(fmtNum(s.cropland_ndvi_mean, 3))}"/>
        </g>`;
    })
    .join("");

  return `
    <svg class="an-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="График среднего NDVI по месяцам: район и cropland, апрель — сентябрь 2025">
      <defs>
        <linearGradient id="anGradDistrict" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2f7d4f" stop-opacity="0.20"/>
          <stop offset="100%" stop-color="#2f7d4f" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="anGradCropland" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#d28a2d" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#d28a2d" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <g class="an-grid">${grid}</g>
      <text class="an-axis-title" x="14" y="${margin.top + ih / 2}" transform="rotate(-90 14 ${margin.top + ih / 2})" text-anchor="middle">NDVI (mean)</text>
      <path class="an-area-district" d="${areaPath(dPoints)}"/>
      <path class="an-area-cropland" d="${areaPath(cPoints)}"/>
      <path class="an-line-path an-line-district" d="${linePath(dPoints)}"/>
      <path class="an-line-path an-line-cropland" d="${linePath(cPoints)}"/>
      ${dots}
      ${monthLabels}
    </svg>`;
}

function setupChartInteractions(root, season) {
  const chartInner = root.querySelector("#an-chart-inner");
  const tooltip = root.querySelector("#an-tooltip");
  if (!chartInner || !tooltip) return;

  const show = (idx, target) => {
    const row = season[idx];
    if (!row) return;
    tooltip.innerHTML =
      `<span class="an-tooltip-title">${esc(row.label_full || row.month)}</span>` +
      `<span class="an-tooltip-row"><span class="an-tooltip-k">Район (mean)</span><span class="an-tooltip-v is-district">${esc(fmtNum(row.district_ndvi_mean, 3))}</span></span>` +
      `<span class="an-tooltip-row"><span class="an-tooltip-k">Cropland (mean)</span><span class="an-tooltip-v is-cropland">${esc(fmtNum(row.cropland_ndvi_mean, 3))}</span></span>` +
      `<span class="an-tooltip-row"><span class="an-tooltip-k">Валидность</span><span class="an-tooltip-v">${esc(fmtPct(row.valid_fraction, 1))}</span></span>` +
      `<span class="an-tooltip-row"><span class="an-tooltip-k">Сцены</span><span class="an-tooltip-v">${esc(String(row.scenes ?? "—"))}</span></span>`;

    const svg = chartInner.querySelector(".an-chart-svg");
    const rect = chartInner.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const cx = targetRect.left + targetRect.width / 2 - rect.left;
    const cy = targetRect.top + targetRect.height / 2 - rect.top;
    tooltip.style.left = `${Math.max(110, Math.min(rect.width - 110, cx))}px`;
    tooltip.style.top = `${Math.max(85, cy - 6)}px`;
    tooltip.classList.add("is-visible");
    if (svg) svg.classList.add("an-animate");
  };
  const hide = () => tooltip.classList.remove("is-visible");

  chartInner.querySelectorAll(".an-dot-hit").forEach((el) => {
    const idx = Number(el.getAttribute("data-idx"));
    el.addEventListener("mouseenter", (e) => show(idx, e.currentTarget));
    el.addEventListener("focus", (e) => show(idx, e.currentTarget));
    el.addEventListener("mouseleave", hide);
    el.addEventListener("blur", hide);
    el.addEventListener("click", (e) => show(idx, e.currentTarget));
  });

  // Initial visible tooltip for the peak month (May index 1) is not forced;
  // users can hover or focus any point. Ensure the animation starts when visible.
}

function setupReveal(root) {
  const chart = root.querySelector(".an-chart-svg");
  if (!chart) return;
  if (!("IntersectionObserver" in window)) {
    chart.classList.add("an-animate");
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          chart.classList.add("an-animate");
          io.disconnect();
        }
      });
    },
    { threshold: 0.2 },
  );
  io.observe(chart);
}
