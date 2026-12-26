/**
 * Geo Agro Monitor — app bootstrap
 * Mounts section modules and wires global UI behavior.
 */

const SECTION_MODULES = [
  { id: 'overview', specifier: './overview.js', exportName: 'renderOverview' },
  { id: 'map', specifier: './map.js', exportName: 'renderMap' },
  { id: 'analytics', specifier: './analytics.js', exportName: 'renderAnalytics' },
  { id: 'alerts', specifier: './alerts.js', exportName: 'renderAlerts' },
  { id: 'yields', specifier: './yields.js', exportName: 'renderYields' },
  { id: 'valuation', specifier: './valuation.js', exportName: 'renderValuation' },
  { id: 'ai-agent', specifier: './ai-agent.js', exportName: 'renderAiAgent' },
  { id: 'report', specifier: './report.js', exportName: 'renderReport' },
  { id: 'technology', specifier: './technology.js', exportName: 'renderTechnology' },
  { id: 'about', specifier: './about.js', exportName: 'renderAbout' },
];

const header = document.getElementById('siteHeader');
const menuToggle = document.getElementById('menuToggle');
const nav = document.getElementById('siteNav');
const progressBar = document.getElementById('scrollProgress');
const navLinks = Array.from(document.querySelectorAll('.site-nav__link[href^="#"]'));
const sections = Array.from(document.querySelectorAll('main .section[id]'));

const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- Header scroll state ---- */
function updateHeaderState() {
  if (!header) return;
  header.classList.toggle('is-scrolled', window.scrollY > 10);
}

/* ---- Scroll progress ---- */
function updateScrollProgress() {
  if (!progressBar) return;
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
  progressBar.style.transform = `scaleX(${ratio})`;
}

/* ---- Mobile menu ---- */
function openMenu() {
  if (!nav || !menuToggle) return;
  nav.classList.add('is-open');
  menuToggle.classList.add('is-open');
  menuToggle.setAttribute('aria-expanded', 'true');
  menuToggle.setAttribute('aria-label', 'Закрыть меню');
  document.body.classList.add('nav-open');
}

function closeMenu() {
  if (!nav || !menuToggle) return;
  nav.classList.remove('is-open');
  menuToggle.classList.remove('is-open');
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', 'Открыть меню');
  document.body.classList.remove('nav-open');
}

function initMobileMenu() {
  if (!nav || !menuToggle) return;

  menuToggle.addEventListener('click', () => {
    const isOpen = nav.classList.contains('is-open');
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  // Close when a nav link is clicked
  nav.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (link) closeMenu();
  });

  // Close on Escape
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      closeMenu();
      menuToggle.focus();
    }
  });

  // Reset menu state when resizing to desktop
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (window.innerWidth > 960) {
        closeMenu();
      }
    }, 100);
  });

  // Close when clicking outside the header
  document.addEventListener('click', (event) => {
    if (!nav.classList.contains('is-open')) return;
    if (header && !header.contains(event.target)) {
      closeMenu();
    }
  });
}

/* ---- Smooth scrolling ---- */
function initSmoothScroll() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;

    const href = link.getAttribute('href');
    if (!href || href === '#') return;

    const target = document.querySelector(href);
    if (!target) return;

    event.preventDefault();

    const headerH = header ? header.offsetHeight : 0;
    const top = target.getBoundingClientRect().top + window.scrollY - headerH - 12;
    const behavior = prefersReducedMotion() ? 'auto' : 'smooth';

    window.scrollTo({ top: Math.max(0, top), behavior });

    // Update hash without default jump
    history.pushState(null, '', href);

    // Move focus for accessibility (if target isn't naturally focusable)
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
      target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
    }
    target.focus({ preventScroll: true });
  });
}

/* ---- Scroll spy ---- */
function setActiveLink(id) {
  navLinks.forEach((link) => {
    const isActive = link.getAttribute('href') === `#${id}`;
    link.classList.toggle('is-active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'true');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function initScrollSpy() {
  if (!sections.length || !navLinks.length) return;

  const visible = new Map();

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          visible.set(entry.target.id, entry.intersectionRatio);
        } else {
          visible.delete(entry.target.id);
        }
      });

      // Pick the section with the largest intersection ratio;
      // fall back to the one whose top is closest to the header.
      let activeId = null;
      if (visible.size > 0) {
        let bestRatio = -1;
        for (const [id, ratio] of visible.entries()) {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            activeId = id;
          }
        }
      } else {
        const headerH = header ? header.offsetHeight : 0;
        let bestDistance = Infinity;
        sections.forEach((section) => {
          const rect = section.getBoundingClientRect();
          const distance = Math.abs(rect.top - headerH - 40);
          if (rect.bottom > headerH && distance < bestDistance) {
            bestDistance = distance;
            activeId = section.id;
          }
        });
      }

      if (activeId) setActiveLink(activeId);
    },
    {
      root: null,
      rootMargin: '-15% 0px -55% 0px',
      threshold: [0, 0.1, 0.25, 0.5],
    }
  );

  sections.forEach((section) => observer.observe(section));

  // Set initial state
  const hash = window.location.hash ? window.location.hash.slice(1) : 'overview';
  setActiveLink(hash);
}

/* ---- Reveal on scroll ---- */
let revealObserver = null;

function getRevealObserver() {
  if (revealObserver) return revealObserver;
  if (prefersReducedMotion()) return null;
  if (!('IntersectionObserver' in window)) return null;

  revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.12,
      rootMargin: '0px 0px -6% 0px',
    }
  );

  return revealObserver;
}

function observeRevealElements(root = document) {
  const elements = Array.from(root.querySelectorAll('.reveal'));
  if (!elements.length) return;

  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    elements.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = getRevealObserver();
  if (!observer) {
    elements.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  elements.forEach((el) => {
    if (!el.classList.contains('is-visible')) {
      observer.observe(el);
    }
  });
}

/* ---- Section mounting ---- */
function renderSectionError(root, id, error) {
  console.error(`[Geo Agro Monitor] Section "${id}" failed to render:`, error);
  const message = document.createElement('div');
  message.className = 'container';
  message.innerHTML = `
    <div class="card card--pad" style="border-color:#f0d6d2;background:#fffaf9;">
      <p style="margin:0;color:#8a3f35;font-weight:600;">
        Не удалось загрузить раздел «${id}». Остальные разделы страницы работают.
      </p>
    </div>
  `;
  root.appendChild(message);
}

async function mountSection({ id, specifier, exportName }) {
  const root = document.getElementById(id);
  if (!root) {
    console.warn(`[Geo Agro Monitor] Section root #${id} not found.`);
    return;
  }

  try {
    const mod = await import(specifier);
    const render = mod[exportName];

    if (typeof render !== 'function') {
      throw new Error(`Export "${exportName}" is missing or not a function in ${specifier}`);
    }

    const ctx = { L: window.L || null, sectionId: id };
    await Promise.resolve(render(root, ctx));
  } catch (error) {
    // Isolate errors: a broken section must not kill others
    renderSectionError(root, id, error);
  }
}

async function mountAllSections() {
  // Render sequentially to keep DOM order predictable and avoid layout thrash.
  for (const entry of SECTION_MODULES) {
    // eslint-disable-next-line no-await-in-loop
    await mountSection(entry);
  }
}

/* ---- Global scroll handlers ---- */
function onScroll() {
  updateHeaderState();
  updateScrollProgress();
}

function initScrollHandlers() {
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    updateHeaderState();
    updateScrollProgress();
  });
}

/* ---- Boot ---- */
async function boot() {
  initMobileMenu();
  initSmoothScroll();
  initScrollHandlers();
  initScrollSpy();

  await mountAllSections();

  // After rendering, reveal elements that sections may have inserted.
  observeRevealElements(document);

  // Handle initial hash after sections are mounted (layout may have shifted).
  if (window.location.hash) {
    const target = document.querySelector(window.location.hash);
    if (target) {
      const headerH = header ? header.offsetHeight : 0;
      const top = target.getBoundingClientRect().top + window.scrollY - headerH - 12;
      const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
      window.scrollTo({ top: Math.max(0, top), behavior });
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    boot().catch((error) => {
      console.error('[Geo Agro Monitor] Boot failed:', error);
    });
  });
} else {
  boot().catch((error) => {
    console.error('[Geo Agro Monitor] Boot failed:', error);
  });
}
