/** Live updates: a visitor with the site open gets new builds and admin changes without pressing refresh.
 *  Checks are light (a tiny static file and the public data endpoint), only while the tab is visible.
 *  A change is applied by reloading at a safe moment, so nothing the visitor typed is lost. */
declare const __BUILD__: string;
const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : '';
const W = window as any;
const TICK = Number(W.__egLiveMs) || 4 * 60 * 1000;
const IDLE = Number(W.__egIdleMs) || 20000;
const cfgUrl = (): string => W.ENGEZNY_CONFIG?.CONTENT_URL || '';
let baseline = ''; let pending = false; let lastCheck = 0; let lastData = 0; let notice: HTMLElement | null = null; let lastInput = Date.now(); let sources: Record<string, any> | null = null;

const stable = (o: any): string => { try { const c = { ...o }; delete c.v; return JSON.stringify(c); } catch { return ''; } };
export function liveBaseline(o: any) { baseline = o ? stable(o) : ''; }

/** True when reloading now would interrupt the visitor. */
export function unsafeNow(): boolean {
  const a = document.activeElement as HTMLElement | null;
  if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)) return true;
  for (const t of Array.from(document.querySelectorAll('textarea'))) if ((t as HTMLTextAreaElement).value.trim()) return true;
  if (document.querySelector('[role="dialog"], .eg-modal, [aria-busy="true"]')) return true;
  return false;
}

function showNotice() {
  if (notice || !document.body) return;
  const ar = document.documentElement.dir === 'rtl' || document.documentElement.lang === 'ar';
  const n = document.createElement('div'); n.setAttribute('role', 'status'); n.className = 'eg-live-note';
  const s = n.style; s.cssText = 'position:fixed;z-index:80;inset-inline-start:12px;inset-block-end:12px;max-width:min(340px,calc(100vw - 24px));padding:10px 14px;border-radius:14px;background:#2b2570;color:#fff;font:600 13px/1.5 inherit;box-shadow:0 8px 24px rgba(0,0,0,.35);display:flex;gap:10px;align-items:center';
  const t = document.createElement('span'); t.textContent = ar ? 'فيه تحديث جديد للموقع' : 'A new version is available';
  const b = document.createElement('button'); b.type = 'button'; b.textContent = ar ? 'حدّث' : 'Update'; b.style.cssText = 'border:0;border-radius:99px;padding:6px 14px;font:700 13px inherit;background:#fff;color:#2b2570;cursor:pointer';
  b.onclick = () => location.reload(); n.append(t, b); document.body.append(n); notice = n;
}

function apply(why: string) {
  if (!pending) return;
  if (unsafeNow()) { showNotice(); return; }
  if (sources) { try { localStorage.setItem('engezny.overlay.v1', JSON.stringify(sources)); } catch { /* ignore */ } }
  try { const l = Number(sessionStorage.getItem('engezny.live.t') || 0); if (Date.now() - l < 90000) { showNotice(); return; } sessionStorage.setItem('engezny.live.t', String(Date.now())); } catch { /* ignore */ }
  void why; location.reload();
}

async function check(force = false) {
  const now = Date.now(); if (document.visibilityState !== 'visible') return; if (!force && now - lastCheck < 60000) return; lastCheck = now;
  try {
    if (BUILD) { const r = await fetch('/version.json', { cache: 'no-store' }); const j = await r.json(); if (j && j.build && j.build !== BUILD) pending = true; }
  } catch { /* offline: try next time */ }
  const u = cfgUrl();
  if (u && (force || now - lastData >= 5 * 60 * 1000 || lastData === 0)) {
    lastData = now;
    try { const r = await fetch(u + '/api/public', { cache: 'reload' }); const j = await r.json(); if (j && j.ok && baseline && stable(j) !== baseline) { pending = true; sources = j; } } catch { /* ignore */ }
  }
  if (pending) { if (unsafeNow()) showNotice(); else if (Date.now() - lastInput >= 8000) apply('check'); }
}

export function startLive() {
  if (W.__egLive) return; W.__egLive = true;
  const bump = () => { lastInput = Date.now(); };
  for (const ev of ['keydown', 'pointerdown', 'touchstart', 'wheel']) window.addEventListener(ev, bump, { passive: true });
  window.addEventListener('hashchange', () => { if (pending && !unsafeNow()) apply('nav'); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (pending) apply('visible'); else void check(); } });
  const loop = () => { void check(true); setTimeout(loop, TICK + Math.random() * Math.min(30000, TICK / 2)); };
  setTimeout(loop, TICK);
  setInterval(() => { if (pending && !unsafeNow() && Date.now() - lastInput > IDLE && document.visibilityState === 'visible') apply('idle'); }, 4000);
}
