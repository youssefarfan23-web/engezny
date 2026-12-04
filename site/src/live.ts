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
  /* Typed text, filters, open sections and scroll are saved and put back after the reload, so only a dialog, a busy action or typing in the last seconds blocks it. */
  if (document.querySelector('[role="dialog"], .eg-modal, [aria-busy="true"]')) return true;
  const a = document.activeElement as HTMLElement | null;
  if (a && isTxt(a) && Date.now() - lastInput < 8000) return true;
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
const isTxt = (e: Element) => { const x = e as HTMLInputElement; return e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'hidden', 'range', 'file', 'password', 'image', 'reset', 'color'].includes(x.type)); };
const UIQ = '.eg-seg button, .x-chip, .x-chips button, [aria-pressed]';
/** Snapshot of what the visitor was doing: typed/search text, selected filters and tabs, open sections, how many "show more" pages were opened. */
function snap() {
  const q = (s: string) => Array.from(document.querySelectorAll(s));
  const txt = q('input, textarea').map((e, i) => (isTxt(e) && (e as HTMLInputElement).value ? [i, (e as HTMLInputElement).value.slice(0, 2000)] : null)).filter(Boolean);
  const sels = q('select').map((e, i) => [i, (e as HTMLSelectElement).value]);
  const chk = q('input[type=checkbox], input[type=radio]').map((e, i) => [i, (e as HTMLInputElement).checked]);
  const prs = q(UIQ).map((e) => e.getAttribute('aria-pressed') === 'true' ? 1 : 0);
  const exp = q('[aria-expanded]').map((e) => e.getAttribute('aria-expanded') === 'true' ? 1 : 0);
  const det = q('details').map((e) => (e as HTMLDetailsElement).open ? 1 : 0);
  const more = q('.x-cards, .x-courses').length ? q('.x-ccard').length : 0;
  const ae = document.activeElement; const foc = ae && isTxt(ae) ? q('input, textarea').indexOf(ae) : -1;
  return { txt, sels, chk, prs, exp, det, more, foc };
}
function savePos() {
  try {
    sessionStorage.setItem(POS, JSON.stringify({ y: Math.round(window.scrollY || document.documentElement.scrollTop || 0), h: location.hash, t: Date.now(), ui: snap() }));
  } catch { /* ignore */ }
}
const setVal = (e: Element, v: string) => { const pr = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : e.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; const d = Object.getOwnPropertyDescriptor(pr, 'value'); d?.set?.call(e, v); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
/** Put the snapshot back (best effort, only while the page shape matches). Returns true when finished. */
function applyUi(u: any): boolean {
  if (!u) return true;
  const q = (s: string) => Array.from(document.querySelectorAll(s));
  const inputs = q('input, textarea');
  for (const [i, v] of u.txt || []) { const e = inputs[i]; if (e && isTxt(e) && (e as HTMLInputElement).value !== v) setVal(e, v); }
  const sel = q('select'); for (const [i, v] of u.sels || []) if (sel[i] && (sel[i] as HTMLSelectElement).value !== v) setVal(sel[i], v);
  const chk = q('input[type=checkbox], input[type=radio]'); for (const [i, v] of u.chk || []) if (chk[i] && (chk[i] as HTMLInputElement).checked !== v) (chk[i] as HTMLElement).click();
  const pr = q(UIQ);
  if (u.prs && pr.length === u.prs.length) pr.forEach((e, i) => { if (u.prs[i] && e.getAttribute('aria-pressed') !== 'true') (e as HTMLElement).click(); });
  const ex = q('[aria-expanded]');
  if (u.exp && ex.length === u.exp.length) ex.forEach((e, i) => { if (u.exp[i] && e.getAttribute('aria-expanded') !== 'true') (e as HTMLElement).click(); });
  q('details').forEach((e, i) => { if (u.det && u.det[i]) (e as HTMLDetailsElement).open = true; });
  if (u.more) { const n = q('.x-ccard').length; if (n && n < u.more) { const m = document.querySelector('.x-courses .x-more, .x-courses [class*=more]') as HTMLElement | null; if (m) { m.click(); return false; } } }
  if (u.foc >= 0 && inputs[u.foc] && document.activeElement !== inputs[u.foc]) { /* do not pop the keyboard up on phones */ }
  return true;
}
/** After an automatic reload: put the visitor back where they were, including when content arrives late or sits behind "show more". */
function restorePos() {
  let st: { y: number; h: string; t: number; ui?: any } | null = null;
  try { const r = sessionStorage.getItem(POS); sessionStorage.removeItem(POS); st = r ? JSON.parse(r) : null; } catch { /* ignore */ }
  if (!st || Date.now() - st.t > 30000 || st.h !== location.hash) return;
  const ui = st.ui || null;
  const y = Number.isFinite(Number(st.y)) && Number(st.y) >= 20 ? Math.min(Number(st.y), 1e6) : 0; let stop = false; const t0 = Date.now(); const halt = () => { stop = true; };
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(ev, halt, { once: true, passive: true });
  let segDone = false; let tries = 0;
  const step = () => {
    if (stop || Date.now() - t0 > 6000) return;
    if (!segDone) {
      if (tries++ < 25) { const fin = applyUi(ui); if (!fin || tries < 6) { setTimeout(step, 150); return; } }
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
