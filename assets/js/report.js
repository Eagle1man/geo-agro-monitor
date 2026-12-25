/**
 * Report section: downloads + markdown preview.
 * Exports renderReport(root).
 */

function getMdUrl() {
  return new URL('assets/data/district_report.md', document.baseURI).toString();
}

const FILES = [
  {
    label: 'Районный отчёт (Markdown)',
    meta: 'MD · полный текст отчёта',
    href: 'assets/data/district_report.md',
    icon: 'md',
    download: 'district_report.md',
  },
  {
    label: 'Таблица показателей (CSV)',
    meta: 'CSV · данные для Excel/BI',
    href: 'assets/docs/azov_district_report.csv',
    icon: 'csv',
    download: 'azov_district_report.csv',
  },
  {
    label: 'Отчёт для руководства (DOCX)',
    meta: 'DOCX · версия для печати',
    href: 'assets/docs/rector_report.docx',
    icon: 'doc',
    download: 'rector_report.docx',
  },
  {
    label: 'PDF-версия отчёта',
    meta: 'PDF · презентационный формат',
    href: 'assets/docs/rector_report.pdf',
    icon: 'pdf',
    download: '',
    external: true,
  },
  {
    label: 'Версия для печати',
    meta: 'HTML · компактная печатная версия',
    href: 'report_print.html',
    icon: 'print',
    download: '',
    external: true,
  },
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInline(text) {
  let s = escapeHtml(text);
  // inline code
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  // bold
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // links [text](url)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });
  // bare URLs (not already inside href="...")
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (m, pre, url) => {
    // avoid double-linking if already an attribute value
    if (pre.endsWith('"') || pre.endsWith('=')) return m;
    return `${pre}<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
  });
  return s;
}

function isTableSeparator(line) {
  return /^\|?[\s:-]+\|[\s|:-]*$/.test(line.trim()) && line.includes('---');
}

function parseTableRow(line) {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|')) t = t.slice(0, -1);
  return t.split('|').map((c) => c.trim());
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;

  const flushParagraph = (buf) => {
    const text = buf.join(' ').trim();
    if (text) out.push(`<p>${renderInline(text)}</p>`);
    buf.length = 0;
  };

  let para = [];

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // blank line
    if (!trimmed) {
      flushParagraph(para);
      i++;
      continue;
    }

    // heading
    const hm = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (hm) {
      flushParagraph(para);
      const level = hm[1].length;
      const tag = `h${Math.min(level, 6)}`;
      out.push(`<${tag}>${renderInline(hm[2])}</${tag}>`);
      i++;
      continue;
    }

    // table
    if (trimmed.startsWith('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      flushParagraph(para);
      const headers = parseTableRow(trimmed);
      i += 2; // skip header + separator
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableRow(lines[i]));
        i++;
      }
      out.push(renderTable(headers, rows));
      continue;
    }

    // unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      flushParagraph(para);
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      out.push('<ul>' + items.map((it) => `<li>${renderInline(it)}</li>`).join('') + '</ul>');
      continue;
    }

    // ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      flushParagraph(para);
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      out.push('<ol>' + items.map((it) => `<li>${renderInline(it)}</li>`).join('') + '</ol>');
      continue;
    }

    // horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushParagraph(para);
      out.push('<hr />');
      i++;
      continue;
    }

    // paragraph line
    para.push(trimmed);
    i++;
  }
  flushParagraph(para);
  return out.join('\n');
}

function renderTable(headers, rows) {
  const thead = '<thead><tr>' + headers.map((h) => `<th>${renderInline(h)}</th>`).join('') + '</tr></thead>';
  const tbody = '<tbody>' + rows.map((row) => {
    const cells = headers.map((_, idx) => `<td>${renderInline(row[idx] ?? '')}</td>`).join('');
    return `<tr>${cells}</tr>`;
  }).join('') + '</tbody>';
  return `<div class="rp-table-wrap"><table class="rp-table">${thead}${tbody}</table></div>`;
}

function fileIcon(kind) {
  const icons = {
    md: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" stroke="currentColor" stroke-width="1.6"/><path d="M14 3v5h5" stroke="currentColor" stroke-width="1.6"/><path d="M9 15v-4l1.5 2L12 11v4M14 15v-4l2 2 0-2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    csv: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" stroke="currentColor" stroke-width="1.6"/><path d="M14 3v5h5" stroke="currentColor" stroke-width="1.6"/><path d="M9 13h6M9 16h6M9 10h2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    doc: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" stroke="currentColor" stroke-width="1.6"/><path d="M14 3v5h5" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 12h2l1 3 1-3h2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M7 3h7l5 5v13H7z" stroke="currentColor" stroke-width="1.6"/><path d="M14 3v5h5" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 15.5v-3h1.2a1 1 0 1 1 0 2H8.5m4.5 1v-3h1a1.5 1.5 0 0 1 0 3z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    print: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M7 8V3h10v5" stroke="currentColor" stroke-width="1.6"/><path d="M7 17h10v4H7z" stroke="currentColor" stroke-width="1.6"/><rect x="4" y="8" width="16" height="9" rx="2" stroke="currentColor" stroke-width="1.6"/><path d="M8 13h3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  };
  return icons[kind] || icons.md;
}

function buildFileCard(file) {
  const attrs = file.external ? ' target="_blank" rel="noopener noreferrer"' : ` download="${escapeHtml(file.download)}"`;
  const hint = file.external
    ? '<span class="rp-file-card__hint">Откроет в новой вкладке</span>'
    : '<span class="rp-file-card__hint">Скачать файл</span>';
  return `
    <a class="rp-file-card rp-file-card--${escapeHtml(file.icon)}" href="${escapeHtml(file.href)}"${attrs}>
      <span class="rp-file-card__icon">${fileIcon(file.icon)}</span>
      <span class="rp-file-card__body">
        <span class="rp-file-card__label">${escapeHtml(file.label)}</span>
        <span class="rp-file-card__meta">${escapeHtml(file.meta)}</span>
        ${hint}
      </span>
      <span class="rp-file-card__arrow" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M7 17 17 7M9 7h8v8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span>
    </a>`;
}

export async function renderReport(root) {
  if (!root) return;

  root.innerHTML = `
    <div class="rp-section">
      <div class="rp-header">
        <p class="rp-eyebrow">Документы</p>
        <h2 class="rp-title">Районный отчёт и материалы для скачивания</h2>
        <p class="rp-lead">
          Единый пакет по Азовскому району: сводный отчёт, табличные данные и версия для руководства.
          Материалы собраны из реальных файлов расчёта платформы и готовы к передаче, проверке и печати.
        </p>
      </div>

      <div class="rp-layout">
        <aside class="rp-aside">
          <div class="rp-panel">
            <div class="rp-panel__top">
              <p class="rp-panel__kicker">Сводка пакета</p>
              <h3 class="rp-panel__title">Азовский район · сезон 2025</h3>
              <p class="rp-panel__desc">Агрогеомониторинг на основе Sentinel-2, маски сельхозземель OSM и официальной статистики урожайности.</p>
            </div>

            <div class="rp-meta">
              <div class="rp-meta__item">
                <span class="rp-meta__label">Район</span>
                <span class="rp-meta__value">Азовский, Ростовская обл.</span>
              </div>
              <div class="rp-meta__item">
                <span class="rp-meta__label">Период</span>
                <span class="rp-meta__value">Апрель — сентябрь 2025</span>
              </div>
              <div class="rp-meta__item">
                <span class="rp-meta__label">Основа</span>
                <span class="rp-meta__value">Sentinel-2 L2A · NDVI</span>
              </div>
              <div class="rp-meta__item">
                <span class="rp-meta__label">Состав</span>
                <span class="rp-meta__value">MD + CSV + DOCX + PDF</span>
              </div>
            </div>

            <div class="rp-divider"></div>

            <p class="rp-panel__kicker">Файлы для скачивания</p>
            <div class="rp-files">
              ${FILES.map(buildFileCard).join('')}
            </div>

            <div class="rp-note">
              <span class="rp-note__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.5"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
              </span>
              <p class="rp-note__text">
                Отчёт сформирован из реальных файлов расчёта платформы; в PDF/DOCX — скриншоты и ключевые показатели.
              </p>
            </div>

            <div class="rp-sources">
              <p class="rp-sources__title">Исходные файлы в репозитории</p>
              <ul class="rp-sources__list">
                <li><code>data/reports/azov_2025/district_report.md</code></li>
                <li><code>data/reports/azov_2025/district_report.csv</code></li>
                <li><code>docs/Отчет_Геомониторинг_Азовский_район.docx</code></li>
              </ul>
            </div>
          </div>
        </aside>

        <div class="rp-preview-col">
          <div class="rp-preview">
            <div class="rp-preview__bar">
              <div class="rp-preview__bar-left">
                <span class="rp-preview__dots" aria-hidden="true"><span></span><span></span><span></span></span>
                <div class="rp-preview__bar-title">
                  <span class="rp-preview__name">district_report.md</span>
                  <span class="rp-preview__badge">предпросмотр</span>
                </div>
              </div>
              <a class="rp-preview__open" href="assets/data/district_report.md" target="_blank" rel="noopener noreferrer">
                Открыть файл
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
              </a>
            </div>
            <div class="rp-preview__paper">
              <div class="rp-preview__doc" id="rp-preview" aria-live="polite">
                <div class="rp-loading">
                  <span class="rp-loading__spinner" aria-hidden="true"></span>
                  <span>Загружаем отчёт…</span>
                </div>
              </div>
            </div>
            <div class="rp-preview__footer">
              <span class="rp-preview__footer-note">Текст отображается из файла <code>assets/data/district_report.md</code></span>
              <span class="rp-preview__footer-tag">Азовский район · 2025</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const preview = root.querySelector('#rp-preview');
  try {
    const res = await fetch(getMdUrl(), { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const md = await res.text();
    if (!md.trim()) throw new Error('empty');
    preview.innerHTML = renderMarkdown(md);
    preview.classList.add('rp-preview__doc--ready');
  } catch (err) {
    console.error('[report] markdown load failed', err);
    preview.innerHTML = `
      <div class="rp-error">
        <p class="rp-error__title">Не удалось загрузить предпросмотр</p>
        <p class="rp-error__text">Файл отчёта недоступен в текущем окружении. Вы можете открыть или скачать его по ссылкам слева.</p>
        <a class="rp-error__link" href="assets/data/district_report.md" target="_blank" rel="noopener noreferrer">Открыть district_report.md</a>
      </div>`;
  }
}
