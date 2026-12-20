# Изображения для `site/`

Ресурсы статической демо-страницы `geo-agro-monitor`.

| Файл | Размер | Описание |
|---|---:|---|
| `map_ndvi_2025-06.png` | 1440×1080 | Карта NDVI (июнь 2025), скопировано из `data/reports/rector_demo/`, PNG optimize |
| `map_ndvi_2025-09.png` | 1440×1080 | Карта NDVI (сентябрь 2025), скопировано из `data/reports/rector_demo/`, PNG optimize |
| `map_ndvi_cropland_2025-06.png` | 1440×1080 | NDVI по маске cropland (июнь 2025), из `data/reports/rector_demo/` |
| `stats_2025.png` | 1440×1080 | Статистика NDVI 2025, из `data/reports/rector_demo/` |
| `overview_2025.png` | 1440×1080 | Обзор 2025, из `data/reports/rector_demo/` |
| `og-cover.png` | 1200×630 | Open Graph обложка (Pillow, карта NDVI 2025-06 + заголовок/бейджи) |
| `favicon.svg` | 64×64 viewBox | Фавикон (зелёный mark: NDVI-контуры + лист), inline SVG |
| `logo.svg` | 320×64 viewBox | Горизонтальный логотип (mark + wordmark Geo Agro Monitor), inline SVG |

Примечания:
- SVG без внешних шрифтов/изображений и без root-absolute путей.
- Растровые PNG пережаты lossless (`Pillow`, `optimize=True`), размеры сохранены.
