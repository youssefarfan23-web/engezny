/** Usage counting for the owner's Control Center. Light and private: no cookies, no ids, nothing stored on the device.
 *  Sends only page names, tool ids, course names, search words (never with an account) and counts. Batched, sent when the tab is hidden or every 20 s. */
const W = window as any;
type Ev = { t: 'pv' | 'to' | 'crs' | 'q' | 'ft'; k: string; z?: number };
let queue: Ev[] = []; let timer = 0; let lastKey = '';
const base = (): string => W.ENGEZNY_CONFIG?.CONTENT_URL || '';
function flush() {
  window.clearTimeout(timer); timer = 0; const u = base(); if (!u || !queue.length) { queue = []; return; }
  const e = queue.splice(0, 12);
  try {
    const body = JSON.stringify({ e });
    if (navigator.sendBeacon && document.visibilityState === 'hidden') navigator.sendBeacon(u + '/api/ev', new Blob([body], { type: 'text/plain;charset=UTF-8' }));
    else fetch(u + '/api/ev', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body, keepalive: true }).catch(() => {});
  } catch { /* never affect the page */ }
  if (queue.length) timer = window.setTimeout(flush, 1500);
}
export function track(t: Ev['t'], k: string, z?: number) {
  if (!k) return; queue.push({ t, k: String(k).slice(0, 60), z });
  if (queue.length >= 8) flush(); else if (!timer) timer = window.setTimeout(flush, 20000);
}
const pageKey = () => { const p = (location.hash || '#/').replace(/^#\/?/, '').split('?')[0].split('/'); return (p[0] === 'course' || p[0] === 'learn' && p[1] && p[1].length > 0 ? p[0] + (p[0] === 'learn' ? '/' + p[1] : '') : p.slice(0, 2).join('/')) || 'home'; };
function pv() { const k = pageKey(); if (k === lastKey) return; lastKey = k; track('pv', k.replace(/[^\w\u0600-\u06FF/.-]/g, '')); }
export function startTrack() {
  if (W.__egTrack) return; W.__egTrack = true;
  try { if (navigator.doNotTrack === '1' || (navigator as any).globalPrivacyControl) return; } catch { /* ignore */ }
  pv(); window.addEventListener('hashchange', pv);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);
  window.addEventListener('eg-open', (e) => { const id = Number((e as CustomEvent).detail); if (id) track('to', String(id)); });
  window.addEventListener('eg-track', (e) => { const d = (e as CustomEvent).detail || {}; if (d.t && d.k) track(d.t, String(d.k), d.z); });
}
export const emit = (t: Ev['t'], k: string, z?: number) => { try { window.dispatchEvent(new CustomEvent('eg-track', { detail: { t, k, z } })); } catch { /* ignore */ } };
