import React, { useEffect, useRef, useState } from 'react';
import { useAccount, usePref } from './account';
import { call, normUser, type Sess } from './api';
import { tr, LANGS, isLang, getCurrentLang, type Lang } from './i18n';

import { nickPool } from './profs';
export const NICK_AR = ['يا بطل', 'يا مبدع', 'يا فنان', 'يا وحش التصميم', 'يا أسطورة', 'يا ملك الألوان', 'يا صانع الجمال', 'يا نجم', 'يا ساحر الخطوط', 'يا عبقري البكسل', 'يا مهندس الإبداع', 'يا كبير'];
export const NICK_EN = ['champ', 'pixel wizard', 'color king', 'creative legend', 'design hero', 'font whisperer', 'layout ninja', 'boss', 'star', 'maestro'];
export type Wel = { on: boolean; mode: 'random' | 'fixed' | 'custom'; fixed: number; custom: string };
export const WEL0: Wel = { on: true, mode: 'random', fixed: 0, custom: '' };

const ERR: Record<string, string> = { bad_credentials: 'e_bad_cred', banned: 'e_banned', locked: 'e_locked', network: 'e_network', username_taken: 'e_taken', username_too_short: 'e_short', username_too_long: 'e_long', username_bad_chars: 'e_chars', username_bad_edges: 'e_edges', rate_limited: 'e_rate', bad_recovery: 'e_recovery', no_backend: 'e_nobackend', bad_avatar: 'e_avatar', too_large: 'e_large', bad_display: 'e_display', unauthorized: 'e_unauth' };
export const errText = (r: { error?: string; retryAfterSec?: number }) => { const k = ERR[r.error || ''] || 'e_generic'; return tr(k, { m: Math.max(1, Math.ceil((r.retryAfterSec || 60) / 60)) }); };

export function pwScore(p: string): number {
  if (p.length < 8) return 0;
  let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++;
  if (/[a-z\u0621-\u064A]/.test(p) && /[A-Z0-9]/.test(p)) s++; if (/[^A-Za-z0-9\u0621-\u064A]/.test(p) || (/\d/.test(p) && /[A-Za-z\u0621-\u064A]/.test(p))) s++;
  if (/^(.)\1+$/.test(p) || /^(12345678|password|qwertyui|11111111|00000000)/i.test(p)) return 1;
  return Math.min(4, Math.max(1, s));
}
const ago = (t: number) => { const s = Math.max(0, (Date.now() - t) / 1000); if (s < 90) return tr('t_now'); if (s < 3600) return tr('t_min', { n: Math.round(s / 60) }); if (s < 86400) return tr('t_hr', { n: Math.round(s / 3600) }); return tr('t_day', { n: Math.round(s / 86400) }); };
const dfmt = (t: number) => { try { return new Date(t).toLocaleDateString(getCurrentLang(), { year: 'numeric', month: 'long', day: 'numeric' }); } catch { return new Date(t).toDateString(); } };
const tfmt = (t: number) => { try { return new Date(t).toLocaleString(getCurrentLang(), { dateStyle: 'medium', timeStyle: 'short' }); } catch { return new Date(t).toString(); } };

export function Avatar({ user, size = 36 }: { user: { display: string; avatar: string }; size?: number }) {
  const st = { width: size, height: size, fontSize: size * 0.45 } as React.CSSProperties;
  return user.avatar ? <img className="eg-av" style={st} src={user.avatar} alt="" /> : <span className="eg-av eg-av-t" style={st} aria-hidden="true">{(user.display || '?').trim().charAt(0).toUpperCase()}</span>;
}

export function resizeAvatar(file: File): Promise<string> {
  return new Promise((res, rej) => {
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) return rej(new Error('type'));
    if (file.size > 8_000_000) return rej(new Error('big'));
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      const S = 128; const c = document.createElement('canvas'); c.width = S; c.height = S; const x = c.getContext('2d')!;
      const m = Math.min(img.width, img.height); x.fillStyle = '#fff'; x.fillRect(0, 0, S, S); x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('type')); };
    img.src = url;
  });
}

export function Modal({ title, children, onClose, wide }: { title: string; children: React.ReactNode; onClose?: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const f = ref.current?.querySelector<HTMLElement>('input,button,textarea,select'); f?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) onClose();
      if (e.key === 'Tab' && ref.current) { const els = [...ref.current.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href]')].filter((n) => !n.hasAttribute('disabled')); if (!els.length) return; const a = els[0], z = els[els.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    };
    document.addEventListener('keydown', key); return () => { document.removeEventListener('keydown', key); prev?.focus?.(); };
  }, []); // eslint-disable-line
  return <div className="eg-modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
    <div className={'eg-modal' + (wide ? ' is-wide' : '')} role="dialog" aria-modal="true" aria-label={title} ref={ref}><h2>{title}</h2>{children}</div></div>;
}
export function Confirm({ title, text, ok, danger, onOk, onCancel }: { title: string; text: string; ok: string; danger?: boolean; onOk: () => void; onCancel: () => void }) {
  return <Modal title={title} onClose={onCancel}><p>{text}</p><div className="eg-row"><button type="button" className={'eg-btn' + (danger ? ' is-danger' : '')} onClick={onOk}>{ok}</button><button type="button" className="eg-btn is-ghost" onClick={onCancel}>{tr('a_cancel')}</button></div></Modal>;
}

export function PwField({ id, label, value, onChange, auto, hint, children }: { id: string; label: string; value: string; onChange: (v: string) => void; auto: string; hint?: string; children?: React.ReactNode }) {
  const [show, setShow] = useState(false);
  return <div className="eg-field"><label htmlFor={id}>{label}</label>
    <div className="eg-inp"><input id={id} type={show ? 'text' : 'password'} value={value} autoComplete={auto} maxLength={64} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="eg-eye" onClick={() => setShow(!show)} aria-pressed={show} aria-label={show ? tr('a_hide') : tr('a_show')}>{show ? tr('a_hide') : tr('a_show')}</button></div>
    {hint && <small className="eg-hint">{hint}</small>}{children}</div>;
}
function Strength({ pw }: { pw: string }) {
  const s = pw ? pwScore(pw) : -1; if (s < 0) return null; const names = ['p_weak', 'p_weak', 'p_ok', 'p_good', 'p_strong'];
  return <div className="eg-meter" role="status"><span className={'eg-meter-bar s' + s} aria-hidden="true"><i /><i /><i /><i /></span><span>{pw.length < 8 ? tr('p_short') : tr(names[s])}</span></div>;
}

export function RecoveryModal({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false); const [copied, setCopied] = useState(false);
  const text = codes.join('\n');
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); } };
  const dl = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain' })); a.download = 'engezny-recovery-codes.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  return <Modal title={tr('rc_title')} wide><p>{tr('rc_body')}</p>
    <ul className="eg-codes" dir="ltr">{codes.map((c) => <li key={c}><code>{c}</code></li>)}</ul>
    <div className="eg-row"><button type="button" className="eg-btn is-ghost" onClick={copy}>{copied ? tr('rc_copied') : tr('rc_copy')}</button><button type="button" className="eg-btn is-ghost" onClick={dl}>{tr('rc_dl')}</button></div>
    <label className="eg-check"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> {tr('rc_saved')}</label>
    <button type="button" className="eg-btn" disabled={!saved} onClick={onDone}>{tr('rc_done')}</button></Modal>;
}

export function MergeDialog() {
  const a = useAccount(); if (!a.offer) return null;
  const g = a.offer.guest; const n = Array.isArray(g.favs) ? g.favs.length : 0;
  return <Modal title={tr('mg_title')}><p>{tr('mg_body', { n })}</p><p className="eg-hint">{tr('mg_note')}</p>
    <div className="eg-row"><button type="button" className="eg-btn" onClick={() => a.resolveOffer(true)}>{tr('mg_merge')}</button><button type="button" className="eg-btn is-ghost" onClick={() => a.resolveOffer(false)}>{tr('mg_skip')}</button></div></Modal>;
}

type Page = 'login' | 'signup' | 'recover';
export function AuthPage({ mode, go, done }: { mode: Page; go: (p: Page) => void; done: () => void }) {
  const a = useAccount();
  const [u, setU] = useState(''); const [p, setP] = useState(''); const [p2, setP2] = useState(''); const [disp, setDisp] = useState(''); const [rem, setRem] = useState(false);
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [chk, setChk] = useState<{ state: 'idle' | 'busy' | 'ok' | 'bad'; msg: string; sug: string[] }>({ state: 'idle', msg: '', sug: [] });
  const [avatar, setAvatar] = useState(''); const [move, setMove] = useState(true); const [codes, setCodes] = useState<string[] | null>(null);
  const guestFavs = (() => { try { const v = JSON.parse(localStorage.getItem('engezny.favs.v1') || '[]'); return Array.isArray(v) ? v.length : 0; } catch { return 0; } })();
  useEffect(() => { setErr(''); setP(''); setP2(''); }, [mode]);
  const bad = (name: string) => name.length < 3 ? 'e_short' : name.length > 20 ? 'e_long' : !/^[A-Za-z0-9_.\u0621-\u063A\u0641-\u064A\u0660-\u0669]+$/.test(name) ? 'e_chars' : /^[_.]|[_.]$/.test(name) ? 'e_edges' : '';
  useEffect(() => {
    if (mode !== 'signup') return; if (!u) { setChk({ state: 'idle', msg: '', sug: [] }); return; }
    const b = bad(u); if (b) { setChk({ state: 'bad', msg: tr(b), sug: [] }); return; }
    setChk({ state: 'busy', msg: tr('a_checking'), sug: [] }); let live = true;
    const t = setTimeout(async () => { const r = await call({ action: 'check', username: u }); if (!live) return; if (!r.ok) setChk({ state: 'idle', msg: '', sug: [] }); else if (r.available) setChk({ state: 'ok', msg: tr('a_available'), sug: [] }); else setChk({ state: 'bad', msg: r.reason === 'taken' ? tr('e_taken') : tr('e_chars'), sug: r.suggestions || [] }); }, 450);
    return () => { live = false; clearTimeout(t); };
  }, [u, mode]);
  const pick = async (f?: File | null) => { if (!f) return; try { setAvatar(await resizeAvatar(f)); setErr(''); } catch { setErr(tr('e_avatar')); } };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; setErr('');
    if (mode === 'login') { if (!u || !p) return setErr(tr('a_fill')); setBusy(true); const r = await a.login({ username: u.trim(), password: p, remember: rem }); setBusy(false); if (!r.ok) setErr(errText(r)); else done(); return; }
    if (mode === 'signup') {
      if (chk.state === 'bad' || bad(u)) return setErr(tr(bad(u) || 'e_taken'));
      if (pwScore(p) < 1 || p.length < 8) return setErr(tr('p_short')); if (pwScore(p) < 2) return setErr(tr('p_too_weak'));
      if (p !== p2) return setErr(tr('p_mismatch'));
      setBusy(true); const r = await a.signup({ username: u.trim(), password: p, display: disp.trim() || u.trim(), avatar, remember: rem, moveLocal: move }); setBusy(false);
      if (!r.ok) { setErr(errText(r)); if (r.suggestions) setChk({ state: 'bad', msg: tr('e_taken'), sug: r.suggestions }); } else setCodes(r.recoveryCodes); return;
    }
    if (!u || !code) return setErr(tr('a_fill')); if (p.length < 8) return setErr(tr('p_short')); if (pwScore(p) < 2) return setErr(tr('p_too_weak')); if (p !== p2) return setErr(tr('p_mismatch'));
    setBusy(true); const r = await a.recover(u.trim(), code, p); setBusy(false); if (!r.ok) setErr(errText(r)); else { setErr(''); setP(''); setP2(''); setCode(''); go('login'); setOkMsg(tr('rec_ok', { n: r.recoveryLeft })); }
  };
  const [okMsg, setOkMsg] = useState('');
  return <section className="eg-page eg-auth">
    {codes && <RecoveryModal codes={codes} onDone={() => { setCodes(null); done(); }} />}
    <div className="eg-authcard">
      <h1>{mode === 'login' ? tr('a_login') : mode === 'signup' ? tr('a_signup') : tr('rec_title')}</h1>
      <p className="eg-lead">{mode === 'login' ? tr('a_login_s') : mode === 'signup' ? tr('a_signup_s') : tr('rec_s')}</p>
      {okMsg && mode === 'login' && <p className="eg-ok" role="status">{okMsg}</p>}
      <form onSubmit={submit} noValidate>
        <div className="eg-field"><label htmlFor="au">{tr('a_username')}</label>
          <input id="au" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} aria-describedby="au-h" />
          <small id="au-h" className={'eg-hint' + (chk.state === 'bad' ? ' is-bad' : chk.state === 'ok' ? ' is-good' : '')} role="status">{mode === 'signup' ? (chk.msg || tr('a_username_h')) : ''}</small>
          {chk.sug.length > 0 && <div className="eg-sug"><span>{tr('a_suggest')}</span>{chk.sug.map((s) => <button type="button" key={s} onClick={() => setU(s)}>{s}</button>)}</div>}</div>
        {mode === 'signup' && <div className="eg-field"><label htmlFor="ad">{tr('a_display')} <em>({tr('a_optional')})</em></label><input id="ad" value={disp} maxLength={40} onChange={(e) => setDisp(e.target.value)} autoComplete="nickname" /></div>}
        {mode === 'recover' && <div className="eg-field"><label htmlFor="ac">{tr('rec_code')}</label><input id="ac" dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXXX-XXXXX" autoComplete="off" autoCapitalize="characters" spellCheck={false} /></div>}
        <PwField id="ap" label={mode === 'recover' ? tr('rec_newpw') : tr('a_password')} value={p} onChange={setP} auto={mode === 'login' ? 'current-password' : 'new-password'} hint={mode !== 'login' ? tr('p_hint') : undefined}>{mode !== 'login' && <Strength pw={p} />}</PwField>
        {mode !== 'login' && <PwField id="ap2" label={tr('a_confirm')} value={p2} onChange={setP2} auto="new-password">{p2 && <small className={'eg-hint ' + (p === p2 ? 'is-good' : 'is-bad')}>{p === p2 ? tr('p_match') : tr('p_mismatch')}</small>}</PwField>}
        {mode === 'signup' && <div className="eg-field"><span className="eg-lbl">{tr('a_avatar')} <em>({tr('a_optional')})</em></span><div className="eg-avrow">{avatar ? <img className="eg-av" style={{ width: 56, height: 56 }} src={avatar} alt="" /> : <span className="eg-av eg-av-t" style={{ width: 56, height: 56, fontSize: 24 }} aria-hidden="true">{(disp || u || '?').charAt(0).toUpperCase()}</span>}
          <label className="eg-btn is-ghost eg-file">{tr('a_pick')}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => pick(e.target.files?.[0])} /></label>{avatar && <button type="button" className="eg-btn is-ghost" onClick={() => setAvatar('')}>{tr('a_remove')}</button>}</div></div>}
        {mode !== 'recover' && <label className="eg-check"><input type="checkbox" checked={rem} onChange={(e) => setRem(e.target.checked)} /> <span>{tr('a_remember')}<small>{tr('a_remember_s')}</small></span></label>}
        {mode === 'signup' && guestFavs > 0 && <label className="eg-check"><input type="checkbox" checked={move} onChange={(e) => setMove(e.target.checked)} /> <span>{tr('a_move', { n: guestFavs })}<small>{tr('mg_note')}</small></span></label>}
        {err && <p className="eg-err" role="alert">{err}</p>}
        <button type="submit" className="eg-btn eg-btn-wide" disabled={busy}>{busy ? tr('a_wait') : mode === 'login' ? tr('a_login') : mode === 'signup' ? tr('a_signup') : tr('rec_go')}</button>
      </form>
      <div className="eg-alt">
        {mode === 'login' && <><button type="button" className="eg-link" onClick={() => go('recover')}>{tr('a_forgot')}</button><span>{tr('a_noacc')} <button type="button" className="eg-link" onClick={() => go('signup')}>{tr('a_signup')}</button></span></>}
        {mode === 'signup' && <span>{tr('a_hasacc')} <button type="button" className="eg-link" onClick={() => go('login')}>{tr('a_login')}</button></span>}
        {mode === 'recover' && <button type="button" className="eg-link" onClick={() => go('login')}>{tr('a_back_login')}</button>}
      </div>
      <p className="eg-fine">{tr('a_optional_note')}</p>
    </div></section>;
}

/* ---------------- settings ---------------- */
export function SettingsPage({ tab, setTab, lang, pickLang, theme, setTheme, welPrefs }: { tab: string; setTab: (t: string) => void; lang: Lang; pickLang: (l: Lang) => void; theme: 'day' | 'night'; setTheme: (t: 'day' | 'night') => void; welPrefs: ReturnType<typeof usePref<Wel>> }) {
  const a = useAccount(); const u = a.user;
  const tabs = [['account', 's_account'], ['security', 's_security'], ['devices', 's_devices'], ['personal', 's_personal']];
  if (!u) return <section className="eg-page"><p>{tr('s_need_login')}</p></section>;
  return <section className="eg-page eg-settings"><h1>{tr('s_title')}</h1>
    <div className="eg-tabs" role="tablist" aria-label={tr('s_title')}>{tabs.map(([k, l]) => <button key={k} type="button" role="tab" id={'tab-' + k} aria-selected={tab === k} aria-controls="eg-tabpanel" tabIndex={tab === k ? 0 : -1} onClick={() => setTab(k)} onKeyDown={(e) => { const i = tabs.findIndex((x) => x[0] === tab); if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const dir = (document.documentElement.dir === 'rtl' ? -1 : 1) * (e.key === 'ArrowRight' ? 1 : -1); const n = tabs[(i + dir + tabs.length) % tabs.length][0]; setTab(n); setTimeout(() => document.getElementById('tab-' + n)?.focus(), 0); } }}>{tr(l)}</button>)}</div>
    <div id="eg-tabpanel" role="tabpanel" aria-labelledby={'tab-' + tab} className="eg-panel">
      {tab === 'account' && <AccountTab />}{tab === 'security' && <SecurityTab />}{tab === 'devices' && <DevicesTab />}
      {tab === 'personal' && <PersonalTab lang={lang} pickLang={pickLang} theme={theme} setTheme={setTheme} welPrefs={welPrefs} />}
    </div></section>;
}
function useMsg() { const [m, setM] = useState<{ t: 'ok' | 'err'; s: string } | null>(null); return [m, (t: 'ok' | 'err', s: string) => setM({ t, s }), <>{m && <p className={m.t === 'ok' ? 'eg-ok' : 'eg-err'} role={m.t === 'ok' ? 'status' : 'alert'}>{m.s}</p>}</>] as const; }
function AccountTab() {
  const a = useAccount(); const u = a.user!; const [disp, setDisp] = useState(u.display); const [, say, node] = useMsg(); const [busy, setBusy] = useState(false);
  const [nu, setNu] = useState(''); const [npw, setNpw] = useState(''); const [m2, say2, node2] = useMsg(); const [conf, setConf] = useState(false);
  const saveDisp = async () => { if (!disp.trim()) return say('err', tr('e_display')); setBusy(true); const r = await a.updateProfile({ display: disp.trim() }); setBusy(false); r.ok ? say('ok', tr('s_saved')) : say('err', errText(r)); };
  const av = async (f?: File | null) => { if (!f) return; try { const d = await resizeAvatar(f); setBusy(true); const r = await a.updateProfile({ avatar: d }); setBusy(false); r.ok ? say('ok', tr('s_saved')) : say('err', errText(r)); } catch { say('err', tr('e_avatar')); } };
  const rm = async () => { setBusy(true); const r = await a.updateProfile({ avatar: '' }); setBusy(false); r.ok ? say('ok', tr('s_saved')) : say('err', errText(r)); };
  const chName = async () => { setBusy(true); const r = await a.changeUsername(nu.trim(), npw); setBusy(false); if (r.ok) { say2('ok', tr('s_saved')); setNu(''); setNpw(''); } else say2('err', errText(r)); };
  return <div className="eg-stack">
    <div className="eg-set"><h2>{tr('s_profile')}</h2>
      <div className="eg-avrow"><Avatar user={u} size={72} /><div className="eg-stack-s"><label className="eg-btn is-ghost eg-file">{tr('a_pick')}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => av(e.target.files?.[0])} /></label>{u.avatar && <button type="button" className="eg-btn is-ghost" onClick={rm} disabled={busy}>{tr('a_remove')}</button>}</div></div>
      <div className="eg-field"><label htmlFor="sd">{tr('a_display')}</label><div className="eg-inline"><input id="sd" value={disp} maxLength={40} onChange={(e) => setDisp(e.target.value)} /><button type="button" className="eg-btn" disabled={busy || disp.trim() === u.display} onClick={saveDisp}>{tr('s_save')}</button></div></div>
      {node}
      <dl className="eg-dl"><div><dt>{tr('a_username')}</dt><dd dir="ltr">{u.username}</dd></div><div><dt>{tr('s_created')}</dt><dd>{dfmt(u.created)}</dd></div></dl></div>
    <div className="eg-set"><h2>{tr('s_chname')}</h2>
      <div className="eg-field"><label htmlFor="nu">{tr('s_newname')}</label><input id="nu" value={nu} maxLength={20} autoCapitalize="none" autoComplete="off" onChange={(e) => setNu(e.target.value)} /><small className="eg-hint">{tr('a_username_h')}</small></div>
      <PwField id="npw" label={tr('s_curpw')} value={npw} onChange={setNpw} auto="current-password" />
      {node2}<button type="button" className="eg-btn" disabled={busy || !nu || !npw} onClick={() => setConf(true)}>{tr('s_chname_go')}</button>
      {conf && <Confirm title={tr('s_chname')} text={tr('s_chname_c', { n: nu })} ok={tr('s_chname_go')} onOk={() => { setConf(false); chName(); }} onCancel={() => setConf(false)} />}</div></div>;
}
function SecurityTab() {
  const a = useAccount(); const [o, setO] = useState(''); const [n, setN] = useState(''); const [n2, setN2] = useState(''); const [m, say, node] = useMsg(); const [busy, setBusy] = useState(false);
  const [rp, setRp] = useState(''); const [m2, say2, node2] = useMsg(); const [codes, setCodes] = useState<string[] | null>(null); const [conf, setConf] = useState(false);
  const change = async (e: React.FormEvent) => { e.preventDefault(); if (n.length < 8) return say('err', tr('p_short')); if (pwScore(n) < 2) return say('err', tr('p_too_weak')); if (n !== n2) return say('err', tr('p_mismatch'));
    setBusy(true); const r = await a.changePassword(o, n); setBusy(false); if (r.ok) { say('ok', tr('s_pw_ok', { n: r.revoked || 0 })); setO(''); setN(''); setN2(''); } else say('err', errText(r)); };
  const gen = async () => { setConf(false); setBusy(true); const r = await a.newCodes(rp); setBusy(false); if (r.ok) { setCodes(r.recoveryCodes); setRp(''); } else say2('err', errText(r)); };
  return <div className="eg-stack">
    <form className="eg-set" onSubmit={change} noValidate><h2>{tr('s_chpw')}</h2>
      <PwField id="po" label={tr('s_curpw')} value={o} onChange={setO} auto="current-password" />
      <PwField id="pn" label={tr('s_newpw')} value={n} onChange={setN} auto="new-password" hint={tr('p_hint')}><Strength pw={n} /></PwField>
      <PwField id="pn2" label={tr('a_confirm')} value={n2} onChange={setN2} auto="new-password" />
      {node}<button type="submit" className="eg-btn" disabled={busy || !o || !n}>{tr('s_chpw_go')}</button><p className="eg-hint">{tr('s_chpw_note')}</p></form>
    <div className="eg-set"><h2>{tr('s_rc')}</h2><p>{tr('s_rc_s')}</p>
      <PwField id="rp" label={tr('s_curpw')} value={rp} onChange={setRp} auto="current-password" />
      {node2}<button type="button" className="eg-btn" disabled={busy || !rp} onClick={() => setConf(true)}>{tr('s_rc_go')}</button>
      {conf && <Confirm title={tr('s_rc')} text={tr('s_rc_c')} ok={tr('s_rc_go')} onOk={gen} onCancel={() => setConf(false)} />}
      {codes && <RecoveryModal codes={codes} onDone={() => setCodes(null)} />}</div></div>;
}
const devName = (s: Sess) => [s.device.type === 'Mobile' ? tr('d_mobile') : s.device.type === 'Tablet' ? tr('d_tablet') : tr('d_desktop'), s.device.os, s.device.browser].filter(Boolean).join(' · ');
function DevicesTab() {
  const a = useAccount(); const [list, setList] = useState<Sess[] | null>(null); const [err, setErr] = useState(''); const [conf, setConf] = useState<null | { t: string; n?: string }>(null); const [busy, setBusy] = useState(false);
  const load = async () => { setErr(''); const r = await a.authed({ action: 'sessions' }); if (r.ok) setList(r.sessions); else setErr(errText(r)); };
  useEffect(() => { load(); }, []); // eslint-disable-line
  const doRevoke = async () => { if (!conf) return; const t = conf.t; setConf(null); setBusy(true); const r = await a.authed({ action: 'revoke', target: t }); setBusy(false); if (!r.ok) return setErr(errText(r)); if (t === 'all') { await a.logout(); return; } load(); };
  const others = (list || []).filter((s) => !s.current).length;
  return <div className="eg-set"><h2>{tr('d_title')}</h2><p>{tr('d_s')}</p>
    {err && <p className="eg-err" role="alert">{err} <button type="button" className="eg-link" onClick={load}>{tr('a_retry')}</button></p>}
    {!list && !err && <p className="eg-hint" role="status">{tr('a_loading')}</p>}
    {list && <ul className="eg-sess">{list.map((s) => <li key={s.sid} className={s.current ? 'is-cur' : ''}>
      <div><b>{devName(s)}</b>{s.current && <span className="eg-pill">{tr('d_current')}</span>}
        <small>{tr('d_region')}: {s.device.tz || tr('d_unknown')}</small><small>{tr('d_login')}: {tfmt(s.created)}</small><small>{tr('d_last')}: {ago(s.lastSeen)}</small></div>
      {!s.current && <button type="button" className="eg-btn is-ghost" disabled={busy} onClick={() => setConf({ t: s.sid, n: devName(s) })}>{tr('d_revoke')}</button>}</li>)}</ul>}
    <div className="eg-row"><button type="button" className="eg-btn is-ghost" disabled={busy || others === 0} onClick={() => setConf({ t: 'others' })}>{tr('d_revoke_others')}</button><button type="button" className="eg-btn is-danger" disabled={busy} onClick={() => setConf({ t: 'all' })}>{tr('d_revoke_all')}</button></div>
    <p className="eg-hint">{tr('d_note')}</p>
    {conf && <Confirm danger title={tr('d_confirm')} text={conf.t === 'all' ? tr('d_c_all') : conf.t === 'others' ? tr('d_c_others') : tr('d_c_one', { n: conf.n || '' })} ok={tr('d_yes')} onOk={doRevoke} onCancel={() => setConf(null)} />}</div>;
}
function PersonalTab({ lang, pickLang, theme, setTheme, welPrefs }: { lang: Lang; pickLang: (l: Lang) => void; theme: 'day' | 'night'; setTheme: (t: 'day' | 'night') => void; welPrefs: ReturnType<typeof usePref<Wel>> }) {
  const [w, setW] = welPrefs; const W = { ...WEL0, ...w }; const list = getCurrentLang() === 'ar' ? NICK_AR : NICK_EN;
  return <div className="eg-stack"><div className="eg-set"><h2>{tr('s_look')}</h2>
    <div className="eg-field"><span className="eg-lbl">{tr('s_theme')}</span><div className="eg-seg" role="group" aria-label={tr('s_theme')}><button type="button" aria-pressed={theme === 'day'} onClick={() => setTheme('day')}>{tr('theme_day')}</button><button type="button" aria-pressed={theme === 'night'} onClick={() => setTheme('night')}>{tr('theme_night')}</button></div></div>
    <div className="eg-field"><label htmlFor="sl">{tr('lang_label')}</label><select id="sl" value={lang} onChange={(e) => isLang(e.target.value) && pickLang(e.target.value)}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select><small className="eg-hint">{tr('s_lang_note')}</small></div></div>
    <div className="eg-set"><h2>{tr('g_title')}</h2><p>{tr('g_s')}</p>
      <label className="eg-check"><input type="checkbox" checked={W.on} onChange={(e) => setW({ ...W, on: e.target.checked })} /> <span>{tr('g_on')}</span></label>
      {W.on && <><div className="eg-field"><label htmlFor="gm">{tr('g_mode')}</label><select id="gm" value={W.mode} onChange={(e) => setW({ ...W, mode: e.target.value as Wel['mode'] })}><option value="random">{tr('g_random')}</option><option value="fixed">{tr('g_fixed')}</option><option value="custom">{tr('g_custom')}</option></select></div>
        {W.mode === 'fixed' && <div className="eg-field"><label htmlFor="gf">{tr('g_pick')}</label><select id="gf" value={W.fixed} onChange={(e) => setW({ ...W, fixed: Number(e.target.value) })}>{list.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></div>}
        {W.mode === 'custom' && <div className="eg-field"><label htmlFor="gc">{tr('g_custom_l')}</label><input id="gc" value={W.custom} maxLength={24} onChange={(e) => setW({ ...W, custom: e.target.value })} /></div>}
        <p className="eg-hint">{tr('g_note')}</p></>}</div></div>;
}

/* ---------------- small pieces used by App ---------------- */
export function SyncStrip() {
  const a = useAccount(); const bad = a.sync === 'error' || a.sync === 'offline'; const s = a.sync;
  if (!a.user && !a.booting) return a.notice === 'session_ended' ? <div className="eg-sync is-bad" role="alert"><span>{tr('n_ended')}</span><button type="button" className="eg-link" onClick={a.clearNotice}>{tr('a_close')}</button></div> : null;
  if (a.booting) return <div className="eg-sync" role="status"><span className="eg-spin" aria-hidden="true" />{tr('a_loading')}</div>;
  if (!bad && s !== 'saving') return null;
  return <div className={'eg-sync' + (bad ? ' is-bad' : '')} role={bad ? 'alert' : 'status'}>{bad ? <><span>{s === 'offline' ? tr('n_offline') : tr('n_error')}</span><button type="button" className="eg-link" onClick={a.retry}>{tr('a_retry')}</button></> : <><span className="eg-spin" aria-hidden="true" />{tr('n_saving')}</>}</div>;
}
export function VisitorBanner({ onSignup }: { onSignup: () => void }) {
  const a = useAccount(); const [hide, setHide] = useState(() => { try { const t = Number(localStorage.getItem('engezny.banner.v1') || 0); return t && Date.now() - t < 14 * 86400000; } catch { return false; } });
  if (!a.enabled || a.user || a.booting || hide) return null;
  const close = () => { try { localStorage.setItem('engezny.banner.v1', String(Date.now())); } catch { /* ignore */ } setHide(true); };
  return <aside className="eg-banner" aria-label={tr('b_label')}><span>{tr('b_text')}</span><button type="button" className="eg-link" onClick={onSignup}>{tr('a_signup')}</button><button type="button" className="eg-banner-x" onClick={close} aria-label={tr('b_close')}>×</button></aside>;
}
export function GreetCard({ wel, profs }: { wel: Wel; profs?: string[] }) {
  const a = useAccount(); const [i] = useState(() => Math.floor(Math.random() * 1000)); const W = { ...WEL0, ...wel };
  if (!a.user || !W.on) return null;
  const list = getCurrentLang() === 'ar' ? NICK_AR : NICK_EN;
  const pool = nickPool(Array.isArray(profs) ? profs : [], getCurrentLang() === 'ar' ? 'ar' : 'en');
  const nick = W.mode === 'custom' && W.custom.trim() ? W.custom.trim() : W.mode === 'fixed' ? list[W.fixed % list.length] : pool ? pool[i % pool.length] : list[i % list.length];
  return <div className="eg-greet" role="note"><Avatar user={a.user} size={40} /><p>{tr('g_hello', { name: a.user.display, nick })}</p></div>;
}
export const _n = normUser;
