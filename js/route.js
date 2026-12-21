import { ROUTES } from './render.js';
const IDS = new Set(ROUTES.map((r) => r.id));
const safeDecode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
/** '#research/fgm' -> {page:'research', anchor:'fgm'}; unknown -> home. */
export function resolveRoute(hash) {
  const [page, anchor = ''] = safeDecode(String(hash || '').replace(/^#/, '')).split('/');
  return IDS.has(page) ? { page, anchor } : { page: 'home', anchor: '' };
}
