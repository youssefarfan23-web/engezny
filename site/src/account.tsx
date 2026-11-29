import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiReady, call, cacheStore, clearAuth, deriveKey, deviceInfo, loadAuth, saveAuth, type Res, type User } from './api';

export type SyncState = 'idle' | 'loading' | 'saving' | 'saved' | 'error' | 'offline';
type Data = Record<string, any>;
const LS: Record<string, string> = { favs: 'engezny.favs.v1', order: 'engezny.favorder.v1', theme: 'engezny.theme.v1', lang: 'engezny.lang.v1', recent: 'engezny.recent.v1', wel: 'engezny.wel.v1', profs: 'engezny.profs.v1', profsSeen: 'engezny.profsseen.v1', fyorder: 'engezny.fyorder.v1' };
const KEYS = Object.keys(LS);
const rd = (k: string) => { try { const s = localStorage.getItem(LS[k]); return s == null ? undefined : JSON.parse(s); } catch { return undefined; } };
const wr = (k: string, v: unknown) => { try { localStorage.setItem(LS[k], JSON.stringify(v)); } catch { /* blocked or full */ } };
export const readGuest = (): Data => { const d: Data = {}; for (const k of KEYS) { const v = rd(k); if (v !== undefined && v !== null) d[k] = v; } return d; };
const hasLocal = (d: Data) => (Array.isArray(d.favs) && d.favs.length > 0) || (Array.isArray(d.recent) && d.recent.length > 0) || d.theme != null || d.lang != null;

export type Ctx = {
  enabled: boolean; user: User | null; booting: boolean; sync: SyncState; syncMsg: string; retry: () => void;
  offer: null | { guest: Data }; resolveOffer: (merge: boolean) => void;
  get: (k: string) => any; set: (k: string, v: unknown) => void; ready: boolean;
  signup: (a: { username: string; password: string; display: string; avatar: string; remember: boolean; moveLocal: boolean }) => Promise<Res>;
  login: (a: { username: string; password: string; remember: boolean }) => Promise<Res>;
  logout: () => Promise<void>;
  recover: (username: string, code: string, password: string) => Promise<Res>;
  updateProfile: (p: { display?: string; avatar?: string }) => Promise<Res>;
  changePassword: (oldPw: string, newPw: string) => Promise<Res>;
  changeUsername: (name: string, pw: string) => Promise<Res>;
  newCodes: (pw: string) => Promise<Res>;
  authed: (body: Record<string, unknown>) => Promise<Res>;
  notice: string; clearNotice: () => void;
};
const C = createContext<Ctx | null>(null);
export const useAccount = () => useContext(C)!;

/** Same shape as the Instinct kit's useLocalState, but backed by the account (signed in) or this device (guest). */
export function usePref<T>(key: string, init: T): [T, (v: T) => void, { ready: boolean; message: string }] {
  const a = useAccount();
  const v = a.get(key);
  return [(v === undefined ? init : v) as T, (n: T) => a.set(key, n), { ready: a.ready, message: a.sync === 'error' ? 'sync' : '' }];
}

function mergeData(server: Data, guest: Data): Data {
  const out: Data = { ...server };
  const sf: number[] = Array.isArray(server.favs) ? server.favs : [];
  const gf: number[] = Array.isArray(guest.favs) ? guest.favs : [];
  out.favs = [...sf, ...gf.filter((x) => !sf.includes(x))];
  const so = server.order && server.order.cats?.length ? server.order : null;
  if (!so && guest.order) out.order = guest.order;
  const sr: number[] = Array.isArray(server.recent) ? server.recent : [];
  const gr: number[] = Array.isArray(guest.recent) ? guest.recent : [];
  out.recent = [...sr, ...gr.filter((x) => !sr.includes(x))].slice(0, 12);
  const sp: string[] = Array.isArray(server.profs) ? server.profs : []; const gp: string[] = Array.isArray(guest.profs) ? guest.profs : [];
  if (sp.length || gp.length) out.profs = [...sp, ...gp.filter((x) => !sp.includes(x))];
  const sy = server.fyorder && server.fyorder.cats?.length ? server.fyorder : null;
  if (!sy && guest.fyorder) out.fyorder = guest.fyorder;
  if (out.profsSeen == null && guest.profsSeen != null) out.profsSeen = guest.profsSeen;
  for (const k of ['theme', 'lang']) if (out[k] == null && guest[k] != null) out[k] = guest[k];
  return out;
}

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const enabled = apiReady();
  const [guest, setGuest] = useState<Data>(() => readGuest());
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<Data>({});
  const [booting, setBooting] = useState<boolean>(() => enabled && !!loadAuth());
  const [ready, setReady] = useState<boolean>(() => !(enabled && loadAuth()));
  const [sync, setSync] = useState<SyncState>('idle');
  const [offer, setOffer] = useState<null | { guest: Data }>(null);
  const [notice, setNotice] = useState('');
  const tok = useRef<string>(''); const remember = useRef(false); const rev = useRef(0);
  const dirty = useRef<Set<string>>(new Set()); const ver = useRef(0);
  const dataRef = useRef<Data>({}); const timer = useRef<number>(0); const backoff = useRef(0); const pushing = useRef(false);

  const saveCache = useCallback((d: Data, uid?: string) => {
    const s = cacheStore(remember.current); try { s?.setItem('engezny.cache.v1', JSON.stringify({ uid: uid || '', rev: rev.current, data: d, dirty: [...dirty.current] })); } catch { /* ignore */ }
  }, []);
  const setAll = (d: Data) => { dataRef.current = d; setData(d); };
  const endSession = useCallback((msg: string) => {
    tok.current = ''; clearAuth(); setUser(null); setAll({}); dirty.current.clear(); setSync('idle'); setReady(true); setBooting(false); if (msg) setNotice(msg);
  }, []);

  const push = useCallback(async () => {
    if (!tok.current || pushing.current) return;
    if (dirty.current.size === 0) return;
    pushing.current = true; const my = ver.current; setSync('saving');
    const r = await call({ action: 'putData', token: tok.current, rev: rev.current, data: dataRef.current });
    pushing.current = false;
    if (r.ok) {
      rev.current = r.rev; backoff.current = 0;
      if (ver.current === my) { dirty.current.clear(); setSync('saved'); } else { setSync('saving'); timer.current = window.setTimeout(push, 300); }
      saveCache(dataRef.current);
    } else if (r.error === 'conflict') {
      const sd: Data = r.data || {}; const merged: Data = { ...sd };
      for (const k of dirty.current) merged[k] = dataRef.current[k];
      rev.current = r.rev; setAll(merged); saveCache(merged); timer.current = window.setTimeout(push, 50);
    } else if (r.error === 'unauthorized') endSession('session_ended');
    else if (r.error === 'too_large') { setSync('error'); setNotice('too_large'); }
    else { setSync(r.error === 'network' ? 'offline' : 'error'); backoff.current = Math.min(60000, (backoff.current || 4000) * 2); timer.current = window.setTimeout(push, backoff.current); }
  }, [endSession, saveCache]);

  const set = useCallback((k: string, v: unknown) => {
    if (!tok.current) { wr(k, v); setGuest((g) => ({ ...g, [k]: v })); return; }
    const d = { ...dataRef.current, [k]: v }; setAll(d); dirty.current.add(k); ver.current++; saveCache(d); setSync('saving');
    window.clearTimeout(timer.current); timer.current = window.setTimeout(push, 700);
  }, [push, saveCache]);

  const adopt = useCallback((u: User, d: Data, r: number, t: string, rem: boolean) => {
    tok.current = t; remember.current = rem; rev.current = r; dirty.current.clear(); setUser(u); setAll(d); setReady(true); setBooting(false); setSync('saved');
    saveCache(d, u.id);
  }, [saveCache]);

  const refresh = useCallback(async (initial = false) => {
    if (!tok.current) return;
    if (pushing.current) return;
    const r = await call({ action: 'me', token: tok.current });
    if (r.ok) {
      setUser(r.user); setBooting(false);
      if (dirty.current.size) { const merged: Data = { ...r.data }; for (const k of dirty.current) merged[k] = dataRef.current[k]; rev.current = r.rev; setAll(merged); push(); }
      else if (initial || r.rev !== rev.current) { rev.current = r.rev; setAll(r.data || {}); saveCache(r.data || {}, r.user.id); setSync('saved'); }
      else setSync((s) => (s === 'offline' || s === 'error' ? 'saved' : s));
      setReady(true);
    } else if (r.error === 'unauthorized') endSession('session_ended');
    else { setSync('offline'); setReady(true); setBooting(false); }
  }, [endSession, push, saveCache]);

  // restore a saved login on page load (works from the local cache first, so the site opens instantly and offline)
  useEffect(() => {
    if (!enabled) return;
    const a = loadAuth(); if (!a) return;
    tok.current = a.token; remember.current = a.remember;
    try { const c = JSON.parse(cacheStore(a.remember)?.getItem('engezny.cache.v1') || 'null'); if (c && c.data) { rev.current = c.rev || 0; dirty.current = new Set(c.dirty || []); setAll(c.data); setReady(true); } } catch { /* ignore */ }
    refresh(true);
  }, [enabled]); // eslint-disable-line
  useEffect(() => {
    if (!user) return;
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 30000);
    const f = () => { if (document.visibilityState === 'visible') refresh(); };
    window.addEventListener('focus', f); document.addEventListener('visibilitychange', f); window.addEventListener('online', f);
    return () => { clearInterval(t); window.removeEventListener('focus', f); document.removeEventListener('visibilitychange', f); window.removeEventListener('online', f); };
  }, [user, refresh]);

  const authOk = (r: Res, rem: boolean, g: Data | null) => {
    saveAuth(r.token, rem); remember.current = rem; adopt(r.user, r.data || {}, r.rev, r.token, rem);
    if (g && hasLocal(g)) setOffer({ guest: g });
  };
  const signup: Ctx['signup'] = async (a) => {
    const g = readGuest();
    const key = await deriveKey(a.password, a.username);
    const r = await call({ action: 'signup', username: a.username, display: a.display, avatar: a.avatar, key, remember: a.remember, device: deviceInfo(), data: a.moveLocal ? g : {} });
    if (r.ok) authOk(r, a.remember, null);
    return r;
  };
  const login: Ctx['login'] = async (a) => {
    const key = await deriveKey(a.password, a.username);
    const r = await call({ action: 'login', username: a.username, key, remember: a.remember, device: deviceInfo() });
    if (r.ok) authOk(r, a.remember, readGuest());
    return r;
  };
  const logout = async () => { const t = tok.current; if (timer.current) window.clearTimeout(timer.current); if (t) await call({ action: 'logout', token: t }); endSession(''); setOffer(null); };
  const recover: Ctx['recover'] = async (username, code, password) => call({ action: 'recover', username, code, newKey: await deriveKey(password, username) });
  const authed: Ctx['authed'] = async (b) => { const r = await call({ ...b, token: tok.current }); if (r.error === 'unauthorized') endSession('session_ended'); return r; };
  const updateProfile: Ctx['updateProfile'] = async (p) => { const r = await authed({ action: 'updateProfile', ...p }); if (r.ok) setUser(r.user); return r; };
  const changePassword: Ctx['changePassword'] = async (o, n) => { if (!user) return { ok: false, error: 'unauthorized' }; return authed({ action: 'changePassword', oldKey: await deriveKey(o, user.username), newKey: await deriveKey(n, user.username) }); };
  const changeUsername: Ctx['changeUsername'] = async (name, pw) => { if (!user) return { ok: false, error: 'unauthorized' }; const r = await authed({ action: 'changeUsername', username: name, oldKey: await deriveKey(pw, user.username), newKey: await deriveKey(pw, name) }); if (r.ok) setUser(r.user); return r; };
  const newCodes: Ctx['newCodes'] = async (pw) => { if (!user) return { ok: false, error: 'unauthorized' }; return authed({ action: 'newRecoveryCodes', key: await deriveKey(pw, user.username) }); };
  const resolveOffer = (merge: boolean) => {
    if (offer && merge) { const m = mergeData(dataRef.current, offer.guest); const d = { ...dataRef.current }; for (const k of KEYS) if (JSON.stringify(m[k]) !== JSON.stringify(d[k]) && m[k] !== undefined) { d[k] = m[k]; dirty.current.add(k); } ver.current++; setAll(d); saveCache(d); push(); }
    setOffer(null); // the copy stored on this device is never deleted
  };
  const retry = () => { backoff.current = 0; window.clearTimeout(timer.current); if (dirty.current.size) push(); else refresh(); };
  const get = (k: string) => (user || tok.current ? data[k] : guest[k]);

  const v: Ctx = useMemo(() => ({ enabled, user, booting, sync, syncMsg: '', retry, offer, resolveOffer, get, set, ready, signup, login, logout, recover, updateProfile, changePassword, changeUsername, newCodes, authed, notice, clearNotice: () => setNotice('') }), [enabled, user, booting, sync, offer, data, guest, ready, notice, set]); // eslint-disable-line
  return <C.Provider value={v}>{children}</C.Provider>;
}
