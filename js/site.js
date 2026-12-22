import { ROUTES, renderPage } from './render.js';
import { resolveRoute } from './route.js';
import { startCarousel } from './carousel.js';

const DRAFT_KEY = 'portfolio-draft';
let content = null;

async function loadContent() {
  if (new URLSearchParams(location.search).has('draft')) {
    const d = localStorage.getItem(DRAFT_KEY);
    if (d) { document.body.classList.add('is-draft'); return JSON.parse(d); }
  }
  const res = await fetch('content.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`content.json: ${res.status}`);
  return res.json();
}

function buildNav(active) {
  document.getElementById('nav-list').innerHTML = ROUTES.map((r) =>
    `<li><a href="#${r.id}"${r.id === active ? ' aria-current="page"' : ''}>${r.label}</a></li>`).join('');
}

function show(first = false) {
  const main = document.getElementById('main');
  if (location.hash === '#main' && main.dataset.page) return; // skip link
  const { page, anchor } = resolveRoute(location.hash);
  stopCarousel();
  main.innerHTML = renderPage(page, content);
  main.dataset.page = page;
  buildNav(page);
  const label = ROUTES.find((r) => r.id === page).label;
  const name = content.profile?.name || '';
  document.title = page === 'home' ? `${name} · Additive Manufacturing Research` : `${label} · ${name}`;
  closeNav();
  startVideos(main);
  stopCarousel = startCarousel(main, { reduceMotion: reduceMotion.matches });
  const target = anchor && document.getElementById(`project-${anchor}`);
  if (target) { target.focus({ preventScroll: true }); target.scrollIntoView({ block: 'start' }); }
  else if (!first) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
}

// Animations play only while visible, and never on their own for people who ask for reduced motion.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let videoObserver;
let stopCarousel = () => {};
function startVideos(root) {
  videoObserver?.disconnect();
  const vids = root.querySelectorAll('video:not(.carousel video)');
  if (!vids.length) return;
  vids.forEach((v) => { v.preload = 'metadata'; });
  if (reduceMotion.matches || !('IntersectionObserver' in window)) return;
  videoObserver = new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && !v.dataset.userPaused) v.play().catch(() => {});
    else if (!e.isIntersecting) { v.dataset.autoPausing = '1'; v.pause(); }
  }), { threshold: 0.35 });
  vids.forEach((v) => {
    v.addEventListener('pause', () => { if (v.dataset.autoPausing) delete v.dataset.autoPausing; else v.dataset.userPaused = '1'; });
    v.addEventListener('play', () => { delete v.dataset.userPaused; });
    videoObserver.observe(v);
  });
}

function closeNav() {
  const t = document.querySelector('.nav-toggle');
  t.setAttribute('aria-expanded', 'false');
  document.getElementById('site-nav').classList.remove('open');
}

document.querySelector('.nav-toggle').addEventListener('click', (e) => {
  const open = e.currentTarget.getAttribute('aria-expanded') !== 'true';
  e.currentTarget.setAttribute('aria-expanded', String(open));
  document.getElementById('site-nav').classList.toggle('open', open);
});

try {
  content = await loadContent();
  document.getElementById('brand-name').textContent = content.profile?.name || '';
  document.getElementById('footer-text').textContent = `© ${new Date().getFullYear()} ${content.profile?.fullName || content.profile?.name || ''}`;
  window.addEventListener('hashchange', () => show());
  show(true);
} catch (err) {
  document.getElementById('main').innerHTML = `<p role="alert">Could not load the site content (${String(err.message).replace(/</g, '&lt;')}).</p>`;
}
