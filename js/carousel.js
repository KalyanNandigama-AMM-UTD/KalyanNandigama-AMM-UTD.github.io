// Research carousel: one large image or video at a time, advancing on a timer.

export const nextIndex = (i, step, n) => (n ? (((i + step) % n) + n) % n : 0);

/** Wire up the carousel inside root. Returns a stop function to call before the page is replaced. */
export function startCarousel(root, { reduceMotion = false } = {}) {
  const el = root.querySelector('[data-carousel]');
  if (!el) return () => {};
  const slides = [...el.querySelectorAll('.slide')];
  const dots = [...el.querySelectorAll('.dot')];
  const toggle = el.querySelector('[data-car="toggle"]');
  const live = el.querySelector('.slides');
  const ms = (Number(el.dataset.seconds) || 10) * 1000;
  let i = 0;
  let playing = !reduceMotion;
  let visible = true;
  let timer = 0;

  const active = () => playing && visible && !document.hidden;

  function schedule() {
    clearTimeout(timer);
    if (active() && slides.length > 1) timer = setTimeout(() => show(nextIndex(i, 1, slides.length)), ms);
  }

  function syncVideo() {
    slides.forEach((s, j) => {
      const v = s.querySelector('video');
      if (!v) return;
      if (j === i && active()) v.play().catch(() => {});
      else v.pause();
    });
  }

  function show(n) {
    i = n;
    slides.forEach((s, j) => { s.hidden = j !== i; });
    dots.forEach((d, j) => { if (j === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
    const v = slides[i].querySelector('video');
    if (v) { v.preload = 'auto'; v.currentTime = 0; }
    syncVideo();
    schedule();
  }

  function setPlaying(p) {
    playing = p;
    toggle.textContent = p ? 'Pause' : 'Play';
    toggle.setAttribute('aria-label', p ? 'Pause slideshow' : 'Play slideshow');
    live.setAttribute('aria-live', p ? 'off' : 'polite');
    syncVideo();
    schedule();
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-car]');
    if (!b) return;
    const act = b.dataset.car;
    if (act === 'toggle') setPlaying(!playing);
    else if (act === 'go') show(Number(b.dataset.i));
    else show(nextIndex(i, act === 'next' ? 1 : -1, slides.length));
  });

  const onVisibility = () => { syncVideo(); schedule(); };
  document.addEventListener('visibilitychange', onVisibility);
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; onVisibility(); }, { threshold: 0.2 }) : null;
  io?.observe(el);

  setPlaying(playing);
  show(0);
  return () => { clearTimeout(timer); io?.disconnect(); document.removeEventListener('visibilitychange', onVisibility); };
}
