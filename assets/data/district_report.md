# Отчёт по району

## Район

- Название: Азовский район

## NDVI

| Показатель | Значение |
| --- | --- |
| mean | 0.4316 |
| p10 | 0.2415 |
| p50 | 0.3781 |
| p90 | 0.7682 |
| valid_fraction | 0.7301 |
| area | 208973.3 |

## Урожайность

| year | district | crop_ru | crop_code | yield_c_per_ha | harvested_area_ha | gross_harvest_t | source | source_url | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2024 | Азовский район | Зерновые и зернобобовые культуры (без кукурузы) | grain_legumes_excl_corn | 40.1 | нет данных | нет данных | Ростовстат. Итоги уборки сельскохозяйственных культур по Ростовской области за 2024 г. | https://61.rosstat.gov.ru/storage/mediabank/Итоги%20уборки_2024_1012450.pdf | Урожайность 40,1 ц/га (2024 в % к 2023 = 81,3%). Валовый сбор/площадь в этой таблице не указаны. |

## NDVI: медианный композит (district_mask_stats)

- Продукт: median NDVI composite, June 2025
- Источник/метод: AWS Earth Search Sentinel-2 L2A (B04/B08/SCL), 19 scenes (37TEN 10, 37TEM 9), cloud<60%; per-pixel median NDVI over valid observations; SCL bad classes 0,1,3,8,9,10,11 masked

| Показатель | Значение |
| --- | --- |
| ndvi_mean | 0.454 |
| ndvi_p10 | 0.2451 |
| ndvi_p50 | 0.4126 |
| ndvi_p90 | 0.7788 |
| valid_fraction | 0.839 |
| area_ha_valid | 240160.4 |

## NDVI по сельхозземлям (OSM)

- Источник маски: OpenStreetMap (Overpass API), landuse=farmland|orchard|vineyard|greenhouse_horticulture
- Дата выгрузки OSM: 2026-12-13T17:35:04.153721+00:00
- Объектов cropland: 1890
- Площадь cropland-маски: 138 773.159 га (48.48% площади района)
- Площадь валидных пикселей cropland (геодезическая, cropland_valid_ha_geodesic): 116383.9138 га
- Примечание: маска OSM — не кадастр; полнота разметки может отличаться по территории.

| Месяц | NDVI mean | NDVI p50 | cropland_valid_ha_geodesic (га) |
| --- | --- | --- | --- |
| 2025-04 | 0.449625 | 0.424461 | 116383.9138 |
| 2025-05 | 0.545392 | 0.63594 | 116383.9138 |
| 2025-06 | 0.379538 | 0.346802 | 116383.9138 |
| 2025-07 | 0.220888 | 0.174164 | 116383.9138 |
| 2025-08 | 0.186128 | 0.149726 | 116383.9138 |
| 2025-09 | 0.258357 | 0.183854 | 116383.9138 |

Ограничения (из источника):
- OSM mapping completeness varies; not a cadastre
- Cropland mask clipped to district boundary; area computed on dissolved geometry to avoid overlap double-counting.
- cropland_valid_ha_geodesic = geodesic cropland area x valid_fraction (use this for reporting).
- cropland_valid_ha_nominal is the pixel count times pixel area in EPSG:3857; it is inflated ~2.1x at 47 N and is not a ground area.
## Покрытие Sentinel-2 (2025)

- Коллекция: sentinel-2-l2a
- STAC: https://earth-search.aws.element84.com/v1/search
- Период: 2025-04-01..2025-09-30
- Bbox района: [38.6855937, 46.5599924, 39.7999072, 47.2391745]

| Месяц | Сцены (всего) | Уникальные даты | Медиана облачности, % |
| --- | --- | --- | --- |
| 2025-04 | 71 | 15 | 46.85 |
| 2025-05 | 76 | 16 | 49.04 |
| 2025-06 | 74 | 15 | 49.5 |
| 2025-07 | 76 | 16 | 6.76 |
| 2025-08 | 72 | 15 | 4.74 |
| 2025-09 | 72 | 14 | 9.59 |

Примечание: eo:cloud_cover — метаданные сцены (не маска облаков по району); покрытие — по числу сцен/дат, не по площади пригодных пикселей.
## Сезонная кривая NDVI

- Район: Азовский район (Ростовская область)
- Год: 2025

| Месяц | NDVI mean (05–08) | Статус |
| --- | --- | --- |
| 2025-04 * | 0.450786 | ok |
| 2025-05 | 0.567442 | ok |
| 2025-06 | 0.454 | ok |
| 2025-07 | 0.32914 | ok |
| 2025-08 | 0.292557 | ok |
| 2025-09 * | 0.275997 | ok |

_* Месяцы вне окна 05–08 показаны для полноты; в источнике для них может отсутствовать композит._
## Погода сезона 2025

- Период сезона: 04-01..09-30
- Дней в сезоне (2025): 183
- Координаты источника: lat=47.135323, lon=39.283386

| Показатель | 2025 | Среднее 2020-2024 | Отклонение 2025 - среднее |
| --- | --- | --- | --- |
| Сумма осадков, мм | 251.0 | 286.48 | -35.48 |
| Дней с осадками >= 1 мм | 44 | 41.4 | 2.6 |
| GDD base 10 C | 1760.35 | 1857.9 | -97.55 |
| Жарких дней (Tmax >= 30C) | 31 | 38.4 | -7.4 |
| Сумма ET0, мм | 852.36 | 871.446 | -19.086 |
| Водный баланс, мм (осадки - ET0) | -601.36 | -584.966 | -16.394 |

- Пропуски (null) по метрикам 2025: {'precipitation_sum': 0, 'temperature_2m_min': 0, 'temperature_2m_max': 0, 'et0_fao_evapotranspiration': 0, 'gdd_pair_missing': 0}

## Временной ряд поля: сводка

- field_id: azov-demo-field-001
- geometry_source: data/demo/azov_field.geojson
- Период: 2025-04-01..2025-09-30
- Фильтр облачности (cloud_filter_lt): 40.0
- Тайлы: ['37TEM', '37TEN']
- Число сцен (items): 63
- Пропущено сцен (skipped): 2
- Диапазон дат: 2025-04-14..2025-09-28
- NDVI mean (по сценам): min=0.21655380725860596, max=0.8508949875831604
- valid_fraction (по сценам): min=0.000662, max=0.985603

## Оценка земли и стоимость участков

- Сценарий (по умолчанию): культура «Зерновые и зернобобовые (без кукурузы)» (`grain_legumes`), цена реализации 16 000 ₽/т, затраты 38 000 ₽/га, ставка капитализации 5%.
- Контуры OSM (с/х земля): 1890 всего; 1571 с NDVI (площадь 117 476,41 га), 319 без NDVI.
- Кадастр (сопоставление по контуру, NSPD/ПКК ЕГРН): найден 1759; с кадастровой стоимостью 1506 (по `cadastral_value_per_ha_rub > 0`; по `cost_value > 0` — 1507); уникальных КН 1554; медиана 174 900 ₽/га; кадастровая сумма уникальных 17 898 166 341,98 ₽.

| Показатель | Значение |
| --- | --- |
| Площадь контуров OSM, всего | 138 804,72 га |
| Площадь с NDVI (оценённая) | 117 476,41 га |
| Средневзвешенная урожайность (по площади) | 42,13 ц/га |
| Выручка (сценарная) | 7 919 301 287,97 ₽ |
| Затраты (сценарные) | 4 464 103 743,40 ₽ |
| Чистый доход (сценарный) | 3 455 197 544,57 ₽ |
| Доходная стоимость земли (капитализация) | 69 202 601 882,02 ₽ |
| Кадастровая стоимость (уникальные КН, сумма) | 17 898 166 341,98 ₽ |
| Медианная кадастровая стоимость | 174 900 ₽/га |

### Пример оценки предложения (appraise)

- Участок/КН: `61:01:0600012:679` (контуров: 1, OSM: way:54518800), площадь 104,97 га.
- Цена предложения: 8 000 000 ₽.
- Средневзвешенная урожайность: 46,16 ц/га; доходная оценка (базовая): 75 276 660,52 ₽; кадастровая стоимость: 19 808 712 ₽.
- Дисконт к базовой оценке: 89,37%; окупаемость (цена/чистый доход): 2,13 года; доходность (чистый доход/цена): 47,05%.
- Вердикт: **Выгодно: цена ниже консервативной оценки** (при принятых сценарных допущениях).

### Дисклеймеры (оценка земли)

- Оценка индикативная: NDVI-прокси продуктивности + сценарные цены/затраты/ставка капитализации; не является официальной кадастровой или рыночной оценкой.
- OSM-контуры не равны границам ЕГРН; сопоставление с кадастром ориентировочное (по пересечению/репрезентативной точке).
- Кадастровая стоимость не равна рыночной цене сделки.
- NDVI за 2024 год в проекте отсутствует; базовая урожайность — фактическая (Росстат 2024), NDVI — 2025 (прокси относительной продуктивности).

## Источники

- `data/rosstat/azov_ndvi_district_stats_2025-06.json` — базовая районная статистика NDVI (Азовский район, июнь 2025): ndvi_mean/p10/p50/p90, valid_fraction, area_ha_valid; источник растра — мозаика Ростовской области 2025-06.
- `data/rosstat/azov_ndvi_median_composite_stats_2025-06.json` — медианный композит NDVI (июнь 2025, bbox Азовского района): district_mask_stats и метаданные растра/метода (SCL-маска).
- `data/weather/azov_season_2025.json` — погода сезона (Open-Meteo, 2020-2025, сезон 04-01..09-30): метрики 2025, среднее 2020-2024, отклонения.
- `data/timeseries/azov_pilot_ndvi_2025.json` — временной ряд NDVI по демо-полю (azov-demo-field-001, 2025-04-01..2025-09-30): сцены, даты, ndvi_mean/p10/p50/p90, valid_fraction, skipped.
- `data/rosstat/azov_yield.csv` — урожайность (Росстат): 1 строк(и) данных (значения только из CSV; пустые поля = нет данных в источнике).
- `data/valuation/azov_parcel_ndvi_2025.json` — оценка земли: поконтурная NDVI-статистика (OSM-контуры, Sentinel-2 L2A 2025-04..09, медианные композиты).
- `data/cadastral/azov_cropland_cadastral_2026.json` — оценка земли: сопоставление контуров с кадастром (NSPD/ПКК ЕГРН, WMS layer 36048, кадастровая стоимость).
- `data/valuation/crop_coefficients.json` — оценка земли: справочник культур/коэффициентов и сценарные допущения (цена, затраты, ставка капитализации).

## Ограничения

- Mosaic is best-scene-per-tile, not a single cloud-free composite: pixels may come from different dates in June 2025.
- Area is computed from the geodesic district polygon; valid pixels are counted as valid_fraction * district area.
- Includes non-agricultural land (settlements, water, roads); not a crop mask.
- Композит: Composite covers the Azov district bbox only (not the whole oblast).
- Композит: Includes non-agricultural land; not a crop mask.
- Композит: Scenes are not resampled to a common atmospheric correction (standard L2A BOA reflectance).
- Композит: No ground truth / yield data for validation yet.
- Покадровая NDVI (базовая статистика): best-scene-per-tile (не единый безоблачный композит); пиксели могут относиться к разным датам июня 2025.
- Месячный композит: маскирование по SCL (исключены классы 0,1,3,8,9,10,11); сцены не приводились к общей атмосферной коррекции (стандартный L2A BOA).
- Строк урожайности в CSV: 1 (по файлу, без интерпретации; пустые поля = нет данных в источнике).
- Временной ряд NDVI построен по демо-полигону поля (data/demo/azov_field.geojson), а не по всей территории района.
- Отчёт показывает только то, что подтверждено файлами; отсутствующие значения не заполнялись выдумкой.
- Композиты собраны по 2 тайлам (37TEN/37TEM), хотя bbox района пересекает 4 тайла (37TDM/37TDN) — возможны непокрытые края; OSM-маска неполна.
- Cropland (OSM): OSM mapping completeness varies; not a cadastre
- Cropland (OSM): Cropland mask clipped to district boundary; area computed on dissolved geometry to avoid overlap double-counting.
- Cropland (OSM): cropland_valid_ha_geodesic = geodesic cropland area x valid_fraction (use this for reporting).
- Cropland (OSM): cropland_valid_ha_nominal is the pixel count times pixel area in EPSG:3857; it is inflated ~2.1x at 47 N and is not a ground area.
- Покрытие S2: eo:cloud_cover is a scene-level STAC metadata value, not a per-field or per-district cloud mask.
- Покрытие S2: A scene counted as low-cloud can still contain clouds over the Azov district part of the tile.
