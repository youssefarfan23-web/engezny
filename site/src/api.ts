export type Dev = { type: string; os: string; browser: string; name?: string; tz?: string; lang?: string };
export type User = { id: string; username: string; display: string; avatar: string; created: number };
export type Sess = { sid: string; device: Dev; created: number; lastSeen: number; remember: boolean; current: boolean };
export type Res = { ok: boolean; error?: string; [k: string]: any };

const cfg = (): string => (typeof window !== 'undefined' && (window as any).ENGEZNY_CONFIG?.API_URL) || '';
export const apiReady = () => !!cfg();

export async function call(body: Record<string, unknown>, ms = 25000): Promise<Res> {
  const url = cfg();
  if (!url) return { ok: false, error: 'no_backend' };
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try {
    // text/plain keeps this a "simple" request, so the browser sends no CORS preflight (Apps Script cannot answer one).
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal, redirect: 'follow' });
    const j = await r.json();
    return j && typeof j === 'object' ? j : { ok: false, error: 'server_error' };
  } catch { return { ok: false, error: 'network' }; } finally { clearTimeout(t); }
}

export const normUser = (u: string) => u.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647');

/** Slow key derivation in the browser: the server only ever receives this derived key, never the password. */
export async function deriveKey(password: string, username: string): Promise<string> {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 150000, salt: enc.encode('engezny.v1:' + normUser(username)) }, base, 256);
  let s = ''; new Uint8Array(bits).forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s);
}

export function deviceInfo(): Dev {
  const ua = navigator.userAgent || '';
  const touchMac = /Macintosh/.test(ua) && (navigator as any).maxTouchPoints > 1;
  const type = /iPad|Tablet|PlayBook|Silk/.test(ua) || touchMac || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Tablet' : /Mobi|iPhone|iPod|Android/.test(ua) ? 'Mobile' : 'Desktop';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) || touchMac ? 'iOS' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* ignore */ }
  return { type, os, browser, tz, lang: (navigator.language || '').slice(0, 12) };
}

/* ---- token storage: localStorage when "keep me logged in" is on, else sessionStorage (cleared when the tab closes) ---- */
const TK = 'engezny.auth.v1';
const safe = (s: () => Storage) => { try { return s(); } catch { return null; } };
export const stores = () => [safe(() => localStorage), safe(() => sessionStorage)].filter(Boolean) as Storage[];
export function loadAuth(): { token: string; remember: boolean } | null {
  for (const s of stores()) { try { const v = s.getItem(TK); if (v) { const o = JSON.parse(v); if (o && typeof o.token === 'string') return o; } } catch { /* ignore */ } }
  return null;
}
export function saveAuth(token: string, remember: boolean) { clearAuth(); const s = remember ? safe(() => localStorage) : safe(() => sessionStorage); try { s?.setItem(TK, JSON.stringify({ token, remember })); } catch { /* ignore */ } }
export function clearAuth() { for (const s of stores()) { try { s.removeItem(TK); s.removeItem('engezny.cache.v1'); } catch { /* ignore */ } } }
export function cacheStore(remember: boolean) { return remember ? safe(() => localStorage) : safe(() => sessionStorage); }
