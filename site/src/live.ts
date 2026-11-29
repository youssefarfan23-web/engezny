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
  for (const i of Array.from(document.querySelectorAll('input'))) { const x = i as HTMLInputElement; if (!['checkbox', 'radio', 'button', 'submit', 'hidden', 'range', 'file'].includes(x.type) && !x.readOnly && x.value.trim()) return true; }
  if (document.querySelector('[aria-expanded="true"]')) return true;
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
  b.onclick = () => { savePos(); location.reload(); }; n.append(t, b); document.body.append(n); notice = n;
}

const POS = 'engezny.live.pos';
function savePos() {
  try {
    const segs = Array.from(document.querySelectorAll('.eg-seg')).map((g) => Array.from(g.querySelectorAll('button')).findIndex((b) => b.getAttribute('aria-pressed') === 'true'));
    sessionStorage.setItem(POS, JSON.stringify({ y: Math.round(window.scrollY || document.documentElement.scrollTop || 0), h: location.hash, t: Date.now(), segs }));
  } catch { /* ignore */ }
}
/** After an automatic reload: put the visitor back where they were, including when content arrives late or sits behind "show more". */
function restorePos() {
  let st: { y: number; h: string; t: number; segs?: number[] } | null = null;
  try { const r = sessionStorage.getItem(POS); sessionStorage.removeItem(POS); st = r ? JSON.parse(r) : null; } catch { /* ignore */ }
  if (!st || Date.now() - st.t > 30000 || st.h !== location.hash) return;
  const segs = Array.isArray(st.segs) ? st.segs : [];
  const y = Number.isFinite(Number(st.y)) && Number(st.y) >= 20 ? Math.min(Number(st.y), 1e6) : 0; let stop = false; const t0 = Date.now(); const halt = () => { stop = true; };
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(ev, halt, { once: true, passive: true });
  let segDone = false;
  const step = () => {
    if (stop || Date.now() - t0 > 6000) return;
    if (!segDone) {
      const groups = Array.from(document.querySelectorAll('.eg-seg'));
      if (segs.length && !groups.length) { setTimeout(step, 120); return; }
      groups.forEach((g, i) => { const want = segs[i]; const bs = Array.from(g.querySelectorAll('button')); if (want >= 0 && bs[want] && bs[want].getAttribute('aria-pressed') !== 'true') (bs[want] as HTMLElement).click(); });
      segDone = true; if (!y) return; setTimeout(step, 200); return;
    }
    const reach = document.documentElement.scrollHeight - window.innerHeight;
    if (reach < y - 4) { const more = document.querySelector('.fy-more') as HTMLElement | null; if (more) more.click(); setTimeout(step, 120); return; }
    window.scrollTo(0, y);
    if (Math.abs((window.scrollY || 0) - y) > 4) { setTimeout(step, 120); return; }
    setTimeout(() => { if (!stop && Math.abs((window.scrollY || 0) - y) > 4) window.scrollTo(0, y); }, 600);
  };
  setTimeout(step, 250);
}

function apply(why: string) {
  if (!pending) return;
  if (unsafeNow()) { showNotice(); return; }
  if (sources) { try { localStorage.setItem('engezny.overlay.v1', JSON.stringify(sources)); } catch { /* ignore */ } }
  try { const l = Number(sessionStorage.getItem('engezny.live.t') || 0); if (Date.now() - l < 90000) { showNotice(); return; } sessionStorage.setItem('engezny.live.t', String(Date.now())); } catch { /* ignore */ }
  void why; savePos(); location.reload();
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
  if (W.__egLive) return; W.__egLive = true; restorePos();
  const bump = () => { lastInput = Date.now(); };
  for (const ev of ['keydown', 'pointerdown', 'touchstart', 'wheel']) window.addEventListener(ev, bump, { passive: true });
  window.addEventListener('hashchange', () => { if (pending && !unsafeNow()) apply('nav'); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (pending) apply('visible'); else void check(); } });
  const loop = () => { void check(true); setTimeout(loop, TICK + Math.random() * Math.min(30000, TICK / 2)); };
  setTimeout(loop, TICK);
  setInterval(() => { if (pending && !unsafeNow() && Date.now() - lastInput > IDLE && document.visibilityState === 'visible') apply('idle'); }, 4000);
}
