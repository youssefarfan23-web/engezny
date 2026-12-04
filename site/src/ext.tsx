import { emit } from './track';
import React from 'react';
import { tools, type Tool } from './tools';
import { tr, curLang } from './i18n';
import { content } from './overlay';
import SEED from './ext-seed.json';
import { ToolLogo } from './logo';
import { searchList } from './search';

export type ExtView = { page: 'newest' };
export type Stack = { id: string; ar: string; en: string; steps: { ar: string; en: string; dar?: string; den?: string; tools: number[] }[] };

const DAY = 86400000;
/** Whole days since an added-on date (YYYY-MM-DD), by the visitor's local calendar day. Null when the date is missing or invalid. */
export function daysSince(added?: string, now: Date = new Date()): number | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(added || ''); if (!m) return null;
    const a = Date.UTC(+m[1], +m[2] - 1, +m[3]); const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const d = Math.round((b - a) / DAY); return d < 0 ? 0 : d;
}
export const NEW_DAYS = 7;
/** Split for the "new this week" page. Tools without a real added-on date never get a made-up one: they go to "recently added". */
export function newSplit(list: Tool[] = tools, now: Date = new Date()): { week: Tool[]; before: Tool[] } {
    const dated = (t: Tool) => daysSince(t.added, now);
    const week = list.filter((t) => { const d = dated(t); return d !== null && d < NEW_DAYS; }).sort((a, b) => (b.added || '').localeCompare(a.added || '') || b.id - a.id);
    const ids = new Set(week.map((t) => t.id));
    const before = list.filter((t) => !ids.has(t.id) && t.fresh).sort((a, b) => (b.added || '').localeCompare(a.added || '') || b.id - a.id).slice(0, 30);
    return { week, before };
}
export function addedText(added?: string): string {
    const d = daysSince(added); if (d === null) return '';
    return d === 0 ? tr('x_today') : d === 1 ? tr('x_yday') : d < 11 ? tr('x_days', { n: d }) : added || '';
}

type Go = (v: any) => void;
const I = (p: string) => <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p} /></svg>;
export const ICON_TOP = 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2';
export const ICON_STK = 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5 M3 17.5l9 5 9-5';
export const ICON_NEW = 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z';

/** The compact row of entry buttons at the top of home. A button only shows for a feature that is live. */
export function EntryRow({ go, hasNew }: { go: Go; hasNew: boolean }) {
    return <nav className="x-row" aria-label={tr('x_row_aria')}>
        {pathsList().length > 0 && <button type="button" onClick={() => go({ page: 'paths' })}><span className="x-ico">{I(ICON_PATH)}</span><b><span>{tr('x_pth_a')}</span><span>{tr('x_pth_b')}</span></b></button>}
        {stacksList().length > 0 && <button type="button" onClick={() => go({ page: 'stacks' })}><span className="x-ico">{I(ICON_STK)}</span><b><span>{tr('x_stk_a')}</span><span>{tr('x_stk_b')}</span></b></button>}
        <button type="button" onClick={() => go({ page: 'newest' })}><span className="x-ico">{I(ICON_NEW)}{hasNew && <u aria-label={tr('b_new')} />}</span><b><span>{tr('x_new_a')}</span><span>{tr('x_new_b')}</span></b></button>
        <button type="button" onClick={() => go({ page: 'top' })}><span className="x-ico">{I(ICON_TOP)}</span><b><span>{tr('x_top_a')}</span><span>{tr('x_top_b')}</span></b></button>
    </nav>;
}

export function NewPage({ onBack, render }: { onBack: () => void; render: (list: Tool[], extra: (t: Tool) => React.ReactNode) => React.ReactNode }) {
    const { week, before } = React.useMemo(() => newSplit(), []);
    const [n, setN] = React.useState(24);
    const note = (t: Tool) => { const s = addedText(t.added); return s ? <div className="x-date">{tr('x_added', { d: s })}</div> : null; };
    return <section className="eg-page">
        <button type="button" className="eg-back" onClick={onBack}>{tr('back_home')}</button>
        <div className="eg-block-head"><h1>{tr('x_new_title')} <span className="eg-count">{week.length}</span></h1></div>
        <p className="x-sub">{tr('x_new_sub')}</p>
        {week.length ? render(week.slice(0, n), note) : <p className="x-empty">{tr('x_new_empty')}</p>}
        {week.length > n && <button type="button" className="eg-btn is-ghost x-more" onClick={() => setN(n + 24)}>{tr('x_more', { n: week.length - n })}</button>}
        {before.length > 0 && week.length <= n && <><div className="eg-block-head x-gap"><h2>{tr('x_new_before')}</h2></div>{render(before, note)}</>}
    </section>;
}

/** Free alternatives. Admin overrides (content.alts: id -> ids, an empty list means none) win over the built-in suggestions. */
export function altsOf(id: number): Tool[] {
    const ov = (content && (content as any).alts) || {};
    const raw: unknown = Object.prototype.hasOwnProperty.call(ov, String(id)) ? ov[String(id)] : (SEED as any).alts[String(id)];
    if (!Array.isArray(raw)) return [];
    const seen = new Set<number>(); const out: Tool[] = [];
    for (const x of raw) { const n = Number(x); if (!n || n === id || seen.has(n)) continue; seen.add(n); const t = tools.find((y) => y.id === n); if (t) out.push(t); }
    return out.slice(0, 8);
}
/** The button only appears on paid or partly free tools that have at least one alternative. */
export const hasAlts = (t: Tool): boolean => (t.paid || !t.free) && altsOf(t.id).length > 0;

export function AltBtn({ t }: { t: Tool }) {
    return <a className="x-alt" href={'#/alt/' + t.id} onClick={(e) => { e.preventDefault(); location.hash = '#/alt/' + t.id; }}><span className="x-alt-ico" aria-hidden="true">{I('M4 8h12l-3.5-3.5 M20 16H8l3.5 3.5')}</span>{tr('x_alt_btn')} <span aria-hidden="true">{document.documentElement.dir === 'rtl' || document.querySelector('.eg-app')?.getAttribute('dir') === 'rtl' ? '‹' : '›'}</span></a>;
}

export function AltPage({ id, onBack, render }: { id: number; onBack: () => void; render: (list: Tool[], extra?: (t: Tool) => React.ReactNode) => React.ReactNode }) {
    const t = tools.find((x) => x.id === id); const list = t ? altsOf(id) : [];
    return <section className="eg-page x-altpage">
        <button type="button" className="eg-back" onClick={onBack}>{tr('x_back')}</button>
        <div className="eg-block-head"><h1>{t ? tr('x_alt_title', { n: t.name }) : tr('x_alt_btn')}</h1></div>
        <p className="x-sub">{tr('x_alt_sub')}</p>
        {t && <>{render([t])}<div className="x-arrow" aria-hidden="true">↓</div></>}
        {list.length ? render(list) : <p className="x-empty">{tr('x_alt_none')}</p>}
    </section>;
}

/** Ready stacks. An admin list (content.stacks, whole list) wins over the built-in ones. Unknown tools are dropped, bad entries ignored. */
export function stacksList(): Stack[] {
    const ov = content && (content as any).stacks;
    const raw: unknown = Array.isArray(ov) ? ov : (SEED as any).stacks;
    if (!Array.isArray(raw)) return [];
    const out: Stack[] = [];
    for (const s of raw as any[]) {
        if (!s || typeof s.id !== 'string' || typeof s.ar !== 'string' || !Array.isArray(s.steps)) continue;
        const steps = s.steps.map((st: any) => ({ ar: String(st?.ar || ''), en: String(st?.en || st?.ar || ''), dar: String(st?.dar || ''), den: String(st?.den || st?.dar || ''), tools: (Array.isArray(st?.tools) ? st.tools : []).map(Number).filter((n: number) => tools.some((t) => t.id === n)).slice(0, 6) })).filter((st: any) => st.ar && st.tools.length);
        if (steps.length) out.push({ id: s.id, ar: s.ar, en: String(s.en || s.ar), steps });
    }
    return out;
}
const sl = (o: { ar: string; en: string }, k: 'ar' | 'en' = curLang() === 'ar' ? 'ar' : 'en') => o[k] || o.ar;

export function StacksPage({ onBack, open }: { onBack: () => void; open: (id: string) => void }) {
    const list = stacksList();
    return <section className="eg-page">
        <button type="button" className="eg-back" onClick={onBack}>{tr('back_home')}</button>
        <div className="eg-block-head"><h1>{tr('x_stk_title')} <span className="eg-count">{list.length}</span></h1></div>
        <p className="x-sub">{tr('x_stk_sub')}</p>
        {list.length ? <div className="x-stks">{list.map((s) => <button type="button" key={s.id} className="x-stk" onClick={() => open(s.id)}><span className="x-stk-ico">{I(ICON_STK)}</span><b>{sl(s)}</b><small>{tr('x_stk_steps', { n: s.steps.length })}</small></button>)}</div> : <p className="x-empty">{tr('x_stk_empty')}</p>}
    </section>;
}
export function StackPage({ id, onBack, render }: { id: string; onBack: () => void; render: (list: Tool[]) => React.ReactNode }) {
    const s = stacksList().find((x) => x.id === id);
    return <section className="eg-page x-stackpage">
        <button type="button" className="eg-back" onClick={onBack}>{tr('x_stk_back')}</button>
        {!s ? <p className="x-empty">{tr('x_stk_empty')}</p> : <>
            <div className="eg-block-head"><h1>{sl(s)}</h1></div>
            <ol className="x-steps">{s.steps.map((st, i) => <li key={i}>
                <div className="x-step-h"><span className="x-n">{i + 1}</span><h2>{sl(st)}</h2></div>
                {(st.dar || st.den) && <p className="x-sub">{curLang() === 'ar' ? st.dar : st.den}</p>}
                {render(st.tools.map((n) => tools.find((t) => t.id === n)!).filter(Boolean))}
            </li>)}</ol></>}
    </section>;
}

/** What is actually free: a line per tool, only where it was checked against the tool's own official page (or marked unconfirmed). Overlay entries win over the built-in ones. */
export type FreeL = { s: 'free' | 'limited' | 'paid' | 'unk'; ar: string; en: string; url: string; d: string; cha?: string; che?: string; chd?: string };
export function freeOf(id: number): FreeL | null {
    const ov = (content && (content as any).freel) || {}; const sd = (SEED as any).freel || {};
    const e = Object.prototype.hasOwnProperty.call(ov, String(id)) ? ov[String(id)] : sd[String(id)];
    if (!e || typeof e !== 'object' || !['free', 'limited', 'paid', 'unk'].includes(e.s)) return null;
    const url = /^https:\/\//.test(String(e.url || '')) ? String(e.url) : '';
    if (e.s === 'unk') return { s: 'unk', ar: String(e.ar || ''), en: String(e.en || e.ar || ''), url: '', d: '' }; // best-known note, always shown as unconfirmed, never with a source link
    if (!url) return { s: 'unk', ar: '', en: '', url: '', d: '' }; // no official page, no verified claim
    return { s: e.s, ar: String(e.ar || ''), en: String(e.en || e.ar || ''), url, d: String(e.d || ''), cha: String(e.cha || '').slice(0, 160), che: String(e.che || '').slice(0, 160), chd: /^\d{4}-\d{2}-\d{2}$/.test(String(e.chd || '')) ? String(e.chd) : '' };
}
export function FreeLine({ id }: { id: number }) {
    const f = freeOf(id); if (!f) return <div className="x-rv">{tr('x_rv_none')}</div>;
    const txt = curLang() === 'ar' ? (f.ar || f.en) : (f.en || f.ar);
    const chg = curLang() === 'ar' ? (f.cha || f.che) : (f.che || f.cha);
    return <>
        <div className={'x-fl x-fl-' + f.s}><b>{tr('x_fl_' + f.s)}</b>{f.s === 'unk' ? (txt ? <span className="x-guess"> {tr('x_fl_guess')} {txt}</span> : null) : (txt ? <span> {txt}</span> : null)}{f.url && <> <a href={f.url} target="_blank" rel="noopener noreferrer">{tr('x_fl_src')}</a></>}{f.d ? <small className="x-ok"> {tr('x_fl_on', { d: f.d })}</small> : (f.s === 'unk' ? <small className="x-ok"> {tr('x_rv_unk')}</small> : null)}</div>
        {chg && <div className="x-chg" role="note"><b>{tr('x_chg')}</b>{f.chd ? <small> ({f.chd})</small> : null} {chg}</div>}
    </>;
}

/** Learning paths: ordered free tools plus where to learn (YouTube playlists, program download pages, free and paid routes). Every link must be https; playlist links must be YouTube. */
export type PRoute = { k: 'free' | 'paid' | 'unk'; ar: string; en: string; url: string; d: string };
export type PProg = { name: string; url: string; ar: string; en: string; routes: PRoute[]; alts: number[] };
export type PSrc = { name: string; url: string };
export type PList = { t: string; url: string; lang: 'ar' | 'en'; d: string; v: number; vd: string; kind: 'channel' | 'playlist' | 'video' | 'site'; n: number; src: PSrc[]; pk: 'free' | 'paid' | 'unk'; pu: string; sw: { id: number; u: string; d: string }[] };
export type PLearn = { ar: string; en: string; programs: PProg[]; lists: PList[] };
export type LPath = { id: string; ar: string; en: string; steps: { ar: string; en: string; dar: string; den: string; tools: number[] }[]; learn: PLearn[] };
const okHttps = (u: unknown): string => (typeof u === 'string' && /^https:\/\/[^\s<>"']{4,300}$/.test(u) ? u : '');
const okYt = (u: unknown): string => { const x = okHttps(u); return /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(x) ? x : ''; };
const okD = (d: unknown): string => (/^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? String(d) : '');
export function pathsList(): LPath[] {
    const ov = content && (content as any).paths;
    const raw: unknown = Array.isArray(ov) ? ov : (SEED as any).paths;
    if (!Array.isArray(raw)) return [];
    const out: LPath[] = [];
    for (const s of raw as any[]) {
        if (!s || typeof s.id !== 'string' || typeof s.ar !== 'string') continue;
        const steps = (Array.isArray(s.steps) ? s.steps : []).map((st: any) => ({ ar: String(st?.ar || ''), en: String(st?.en || st?.ar || ''), dar: String(st?.dar || ''), den: String(st?.den || st?.dar || ''), tools: (Array.isArray(st?.tools) ? st.tools : []).map(Number).filter((n: number) => tools.some((t) => t.id === n)).slice(0, 12) })).filter((st: any) => st.ar && st.tools.length);
        const learn: PLearn[] = (Array.isArray(s.learn) ? s.learn : []).map((g: any) => ({
            ar: String(g?.ar || ''), en: String(g?.en || g?.ar || ''),
            programs: (Array.isArray(g?.programs) ? g.programs : []).map((p: any) => ({ name: String(p?.name || ''), url: okHttps(p?.url), ar: String(p?.ar || ''), en: String(p?.en || p?.ar || ''), routes: (Array.isArray(p?.routes) ? p.routes : []).map((r: any) => { const url = okHttps(r?.url); const k = ['free', 'paid', 'unk'].includes(r?.k) ? r.k : 'unk'; return { k: url ? k : 'unk', ar: String(r?.ar || ''), en: String(r?.en || r?.ar || ''), url, d: url ? okD(r?.d) : '' } as PRoute; }), alts: (Array.isArray(p?.alts) ? p.alts : []).map(Number).filter((n: number) => tools.some((t) => t.id === n)).slice(0, 6) })).filter((p: PProg) => p.name),
            lists: (Array.isArray(g?.lists) ? g.lists : []).map((l: any) => ({ t: String(l?.t || ''), url: l?.kind === 'site' ? okHttps(l?.url) : okYt(l?.url), lang: l?.lang === 'en' ? 'en' : 'ar', d: okD(l?.d), v: Number.isInteger(l?.v) && l.v > 0 && l.v < 1e11 && okD(l?.vd) ? l.v : 0, vd: okD(l?.vd), kind: ['channel', 'video', 'site'].includes(l?.kind) ? l.kind : 'playlist', pk: l?.kind === 'site' && okHttps(l?.pu) && okD(l?.d) && (l?.pk === 'free' || l?.pk === 'paid') ? l.pk : 'unk', pu: l?.kind === 'site' && (l?.pk === 'free' || l?.pk === 'paid') ? okHttps(l?.pu) : '', n: Number.isInteger(l?.n) && l.n > 0 && l.n < 1000 ? l.n : 0, src: (Array.isArray(l?.src) ? l.src : []).slice(0, 8).map((x: any) => ({ name: String(x?.name || '').slice(0, 60), url: okHttps(x?.url) })).filter((x: PSrc) => x.name && x.url), sw: (Array.isArray(l?.sw) ? l.sw : []).slice(0, 8).map((z: any) => ({ id: Number(z?.id), u: okHttps(z?.u), d: okD(z?.d) })).filter((z: any, zi: number, arr: any[]) => z.u && z.d && tools.some((t) => t.id === z.id) && arr.findIndex((q) => q.id === z.id) === zi) } as PList)).filter((l: PList) => l.t && l.url && l.d),
        })).filter((g: PLearn) => g.programs.length || g.lists.length);
        if (steps.length || learn.length) out.push({ id: s.id, ar: s.ar, en: String(s.en || s.ar), steps, learn });
    }
    return out;
}
export const ICON_PATH = 'M4 19c4 0 4-14 8-14s4 14 8 14 M4 19h.01 M20 19h.01';
export function PathsPage({ onBack, open, openCourse }: { onBack: () => void; open: (id: string) => void; openCourse: (key: string) => void }) {
    const list = pathsList();
    return <section className="eg-page">
        <button type="button" className="eg-back" onClick={onBack}>{tr('back_home')}</button>
        <div className="eg-block-head"><h1>{tr('x_pth_title')} <span className="eg-count">{list.length}</span></h1></div>
        <p className="x-tag2"><b>{tr('x_pth_tag')}</b></p>
        <p className="x-sub">{tr('x_pth_sub')}</p>
        {list.length > 0 && <h2 className="x-cs-h2">{tr('x_cs_paths')}</h2>}
        {list.length ? <div className="x-stks">{list.map((s) => { const n = s.learn.reduce((a, g) => a + g.lists.length, 0); return <button type="button" key={s.id} className="x-stk" onClick={() => open(s.id)}><span className="x-stk-ico">{I(ICON_PATH)}</span><b>{sl(s)}</b><small>{tr('x_stk_steps', { n: s.steps.length })}{n ? ' · ' + tr('x_pth_lists', { n }) : ''}</small></button>; })}</div> : <p className="x-empty">{tr('x_pth_empty')}</p>}
        <h2 className="x-cs-h2">{tr('x_cs_h')}</h2>
        <CoursesBlock openCourse={openCourse} />
    </section>;
}

/** Courses: every learning-list entry across the skills, one card per distinct link (the same course in several skills is merged). Only real data is shown: no cover images, levels or descriptions exist in the data, so none are invented. */
export type Course = { key: string; t: string; url: string; lang: 'ar' | 'en'; kind: PList['kind']; pk: PList['pk']; pu: string; d: string; n: number; src: PSrc[]; sw: PList['sw']; plat: string; skills: { id: string; ar: string; en: string }[] };
const ckeyOf = (u: string) => { let h = 5381; for (let i = 0; i < u.length; i++) h = ((h * 33) ^ u.charCodeAt(i)) >>> 0; return h.toString(36); };
const platOf = (u: string) => { try { const h = new URL(u).hostname.replace(/^www\./, '').replace(/^m\./, ''); return /(^|\.)(youtube\.com|youtu\.be)$/.test(h) ? 'YouTube' : h; } catch { return ''; } };
export function coursesList(): Course[] {
    const m = new Map<string, Course>();
    for (const p of pathsList()) for (const g of p.learn) for (const l of g.lists) {
        const k = ckeyOf(l.url); let c = m.get(k);
        if (!c) { c = { key: k, t: l.t, url: l.url, lang: l.lang, kind: l.kind, pk: l.pk, pu: l.pu, d: l.d, n: l.n, src: l.src, sw: [], plat: platOf(l.url), skills: [] }; m.set(k, c); }
        if (!c.skills.some((x) => x.id === p.id)) c.skills.push({ id: p.id, ar: p.ar, en: p.en });
        if (l.n > c.n) { c.n = l.n; c.src = l.src; }
        for (const z of l.sw) if (!c.sw.some((q) => q.id === z.id)) c.sw.push(z);
    }
    return [...m.values()];
}
const KIND_K: Record<string, string> = { channel: 'x_ln_k_ch', playlist: 'x_ln_k_pl', video: 'x_ln_k_vd', site: 'x_ln_k_st' };
function CourseCover({ c, big }: { c: Course; big?: boolean }) {
    return <span className={'eg-mono x-cv' + (big ? ' is-big' : '')} style={{ ['--h' as any]: (parseInt(c.key, 36) % 360) }} aria-hidden="true">{(c.plat || c.t).charAt(0).toUpperCase()}<ToolLogo url={c.url} /></span>;
}
function CoursePrice({ c }: { c: Course }) {
    if (c.kind !== 'site') return null;
    return <span className={'x-cpr x-route-' + c.pk}>{tr(c.pk === 'free' ? 'x_fl_free' : c.pk === 'paid' ? 'x_fl_paid' : 'x_fl_unk')}</span>;
}
export function CoursesBlock({ openCourse }: { openCourse: (key: string) => void }) {
    const all = React.useMemo(() => coursesList(), []);
    const ar = curLang() === 'ar';
    const [q, setQ] = React.useState(''); const [sk, setSk] = React.useState(''); const [kd, setKd] = React.useState(''); const [lg, setLg] = React.useState(''); const [fr, setFr] = React.useState(false); const [n, setN] = React.useState(24);
    const skills = pathsList();
    const res = React.useMemo(() => {
        let l = all;
        if (sk) l = l.filter((c) => c.skills.some((s) => s.id === sk));
        if (kd) l = l.filter((c) => c.kind === kd);
        if (lg) l = l.filter((c) => c.lang === lg);
        if (fr) l = l.filter((c) => c.pk === 'free');
        return q.trim() ? searchList(l, q, (c) => c.t, (c) => c.plat + ' ' + c.skills.map((s) => s.ar + ' ' + s.en).join(' '), () => '') : l;
    }, [all, q, sk, kd, lg, fr]);
    const rn = res.length; React.useEffect(() => { if (!q.trim()) return; const id = window.setTimeout(() => emit('q', q.trim(), rn), 1500); return () => window.clearTimeout(id); }, [q, rn]);
    if (!all.length) return null;
    const hasFree = all.some((c) => c.pk === 'free');
    const active = !!(q || sk || kd || lg || fr);
    const reset = () => { setQ(''); setSk(''); setKd(''); setLg(''); setFr(false); setN(24); };
    const chip = (on: boolean, label: string, fn: () => void, key?: string) => <button type="button" key={key || label} className={'x-chip' + (on ? ' is-on' : '')} aria-pressed={on} onClick={() => { fn(); setN(24); }}>{label}</button>;
    const kinds = ['channel', 'playlist', 'video', 'site'].filter((k) => all.some((c) => c.kind === k));
    return <div className="x-courses">
        <div className="eg-search is-small"><input type="search" value={q} onChange={(ev) => { setQ(ev.target.value); setN(24); }} placeholder={tr('x_cs_ph')} aria-label={tr('x_cs_ph')} /></div>
        <div className="x-cf" role="group" aria-label={tr('x_cs_f_sk')}>
            <div className="x-cfr"><span className="x-cfl">{tr('x_cs_f_sk')}</span><div className="x-chips">{chip(!sk, tr('x_cs_all'), () => setSk(''), 'sk-all')}{skills.map((s) => chip(sk === s.id, sl(s), () => setSk(sk === s.id ? '' : s.id), s.id))}</div></div>
            <div className="x-cfr"><span className="x-cfl">{tr('x_cs_f_kd')}</span><div className="x-chips">{chip(!kd, tr('x_cs_all'), () => setKd(''), 'kd-all')}{kinds.map((k) => chip(kd === k, tr(KIND_K[k]), () => setKd(kd === k ? '' : k), k))}</div></div>
            <div className="x-cfr"><span className="x-cfl">{tr('x_cs_f_lg')}</span><div className="x-chips">{chip(!lg, tr('x_cs_all'), () => setLg(''), 'lg-all')}{chip(lg === 'ar', tr('x_ln_ar'), () => setLg(lg === 'ar' ? '' : 'ar'), 'lg-ar')}{chip(lg === 'en', tr('x_ln_en'), () => setLg(lg === 'en' ? '' : 'en'), 'lg-en')}{hasFree && chip(fr, tr('x_cs_free'), () => setFr(!fr), 'fr')}</div></div>
        </div>
        <p className="x-cn" aria-live="polite">{tr('x_cs_n', { n: res.length })}{active && <button type="button" className="x-clr" onClick={reset}>{tr('x_cs_reset')}</button>}</p>
        {res.length === 0 ? <div className="x-empty"><p>{tr('x_cs_none')}</p><button type="button" className="eg-btn is-ghost" onClick={reset}>{tr('x_cs_reset')}</button></div> :
            <div className="x-cgrid">{res.slice(0, n).map((c) => <article className="x-ccard" key={c.key}>
                <div className="x-ch"><CourseCover c={c} /><div className="x-ct"><h3 dir="auto">{c.t}</h3><small lang="en">{c.plat}</small></div></div>
                <div className="x-cm"><span className="x-lang x-lang-ar" style={c.lang === 'en' ? { background: 'rgba(120,100,240,.16)' } : undefined}>{c.lang === 'ar' ? tr('x_ln_ar') : tr('x_ln_en')}</span><small className="x-kind">{tr(KIND_K[c.kind])}</small><CoursePrice c={c} /></div>
                <div className="x-cs">{c.skills.slice(0, 2).map((s) => <span key={s.id}>{sl(s)}</span>)}{c.skills.length > 2 && <span>+{c.skills.length - 2}</span>}</div>
                <button type="button" className="eg-btn x-cgo" onClick={() => openCourse(c.key)}>{tr('x_cs_open')}</button>
            </article>)}</div>}
        {res.length > n && <button type="button" className="eg-btn is-ghost x-more" onClick={() => setN(n + 24)}>{tr('x_more', { n: res.length - n })}</button>}
    </div>;
}
export function CoursePage({ k, onBack, openSkill }: { k: string; onBack: () => void; openSkill: (id: string) => void }) {
    const c = React.useMemo(() => coursesList().find((x) => x.key === k), [k]);
    React.useEffect(() => { try { window.scrollTo(0, 0); } catch { /* ignore */ } }, [k]);
    React.useEffect(() => { if (c) emit('crs', c.t.replace(/\s+/g, '_').slice(0, 36)); }, [k]);
    return <section className="eg-page x-stackpage x-cpage">
        <button type="button" className="eg-back" onClick={onBack}>{tr('x_cs_back')}</button>
        {!c ? <p className="x-empty">{tr('x_cs_gone')}</p> : <>
            <div className="x-cdh"><CourseCover c={c} big /><div><h1 dir="auto">{c.t}</h1><p className="x-sub" lang="en">{c.plat}</p></div></div>
            <dl className="x-cdl">
                <div><dt>{tr('x_cs_d_pl')}</dt><dd lang="en">{c.plat}</dd></div>
                <div><dt>{tr('x_cs_d_ty')}</dt><dd>{tr(KIND_K[c.kind])}</dd></div>
                <div><dt>{tr('x_cs_d_lg')}</dt><dd>{c.lang === 'ar' ? tr('x_ln_ar') : tr('x_ln_en')}</dd></div>
                <div><dt>{tr('x_cs_f_sk')}</dt><dd className="x-cdsk">{c.skills.map((s) => <button type="button" key={s.id} className="x-chip" onClick={() => openSkill(s.id)}>{sl(s)}</button>)}</dd></div>
                {c.kind === 'site' && <div><dt>{tr('x_cs_d_pr')}</dt><dd><CoursePrice c={c} />{c.pk !== 'unk' && c.pu && <> <a href={c.pu} target="_blank" rel="noopener noreferrer">{tr('x_fl_src')}</a></>}</dd></div>}
                {c.n > 0 && <div><dt>{tr('x_cs_d_rc')}</dt><dd>{tr('x_ln_n', { n: c.n })} {c.src.map((x, xi) => <a key={xi} className="x-srcn" href={x.url} target="_blank" rel="noopener noreferrer" title={x.name}>{xi + 1}</a>)}</dd></div>}
                <div><dt>{tr('x_cs_d_ck')}</dt><dd>{c.d}</dd></div>
            </dl>
            <a className="eg-btn x-cgo x-cgo-lg" href={c.url} target="_blank" rel="noopener noreferrer">{tr('x_cs_orig')}</a>
            {c.sw.length > 0 && <div className="x-csw"><h2>{tr('x_sw_t').replace(/:$/, '')}</h2>
                <div className="x-cswg">{c.sw.map((z) => { const t = tools.find((x) => x.id === z.id); return t ? <div className="x-cswi" key={z.id}><span className="eg-mono x-cv" style={{ ['--h' as any]: (t.id * 47) % 360 }} aria-hidden="true">{t.name.charAt(0).toUpperCase()}<ToolLogo url={t.url} logo={(t as any).logo} /></span><div><a href={t.url} target="_blank" rel="noopener noreferrer" lang="en"><b>{t.name}</b></a><small><a href={z.u} target="_blank" rel="noopener noreferrer">{tr('x_sw_src')}</a> {z.d}</small></div></div> : null; })}</div></div>}
        </>}
    </section>;
}
const RLAB: Record<string, string> = { free: 'x_pr_free', paid: 'x_pr_paid', unk: 'x_pr_unk' };
export function PathPage({ id, onBack, render, openCourse }: { id: string; onBack: () => void; render: (list: Tool[]) => React.ReactNode; openCourse?: (key: string) => void }) {
    const s = pathsList().find((x) => x.id === id);
    const ar = curLang() === 'ar';
    return <section className="eg-page x-stackpage x-pathpage">
        <button type="button" className="eg-back" onClick={onBack}>{tr('x_pth_back')}</button>
        {!s ? <p className="x-empty">{tr('x_pth_empty')}</p> : <>
            <div className="eg-block-head"><h1>{sl(s)}</h1></div>
            {s.steps.length > 0 && <ol className="x-steps x-tl">{s.steps.map((st, i) => <li key={i}>
                <div className="x-step-h"><span className="x-n">{i + 1}</span><h2>{sl(st)}</h2><small className="x-step-c">{tr('x_ps_tools', { n: st.tools.length })}</small></div>
                {(st.dar || st.den) && <p className="x-sub">{ar ? st.dar : st.den}</p>}
                {render(st.tools.map((n) => tools.find((t) => t.id === n)!).filter(Boolean))}
            </li>)}</ol>}
            {s.learn.length > 0 && <div className="x-learn">
                <h2 className="x-learn-h">{tr('x_ln_title')}</h2>
                <p className="x-sub">{tr('x_ln_sub')}</p>
                {s.learn.map((g, gi) => <div className="x-lg" key={gi}>
                    <h3>{sl(g)}</h3>
                    {g.programs.length > 0 && <><div className="x-lh">{tr('x_ln_prog')}</div><div className="x-progs">{g.programs.map((p, pi) => <div className="x-prog" key={pi}>
                        <div className="x-prog-h"><b lang="en">{p.name}</b>{p.url && <a href={p.url} target="_blank" rel="noopener noreferrer">{tr('x_ln_dl')}</a>}</div>
                        {(ar ? p.ar : p.en) && <p>{ar ? p.ar : p.en}</p>}
                        {p.alts.length > 0 && <div className="x-palts"><b>{tr('x_ln_alts')}</b> {p.alts.map((id) => { const t = tools.find((x) => x.id === id); return t ? <a key={id} className="x-palt" href={t.url} target="_blank" rel="noopener noreferrer" lang="en">{t.name}</a> : null; })}</div>}
                        <div className="x-routes">{p.routes.map((r, ri) => <div key={ri} className={'x-route x-route-' + r.k}><b>{tr(RLAB[r.k])}</b> <span>{ar ? r.ar : r.en}</span>{r.url && <> <a href={r.url} target="_blank" rel="noopener noreferrer">{tr('x_fl_src')}</a></>}{r.d ? <small className="x-ok"> {tr('x_fl_on', { d: r.d })}</small> : null}</div>)}</div>
                    </div>)}</div></>}
                    {g.lists.length > 0 && <><div className="x-lh">{tr('x_ln_lists')}</div><ul className="x-pls">{[...g.lists].map((x, ix) => ({ x, ix })).sort((a, b) => (a.x.lang === b.x.lang ? (b.x.n - a.x.n) || (b.x.v - a.x.v) || (a.ix - b.ix) : a.x.lang === 'ar' ? -1 : 1)).map((o) => o.x).map((l, li) => { const cc = { key: ckeyOf(l.url), t: l.t, url: l.url, plat: platOf(l.url) } as Course; return <li key={li} className="x-lc">
                        <div className="x-lc-h"><CourseCover c={cc} /><div className="x-ct"><a href={l.url} target="_blank" rel="noopener noreferrer" dir="auto">{l.t}</a><small lang="en">{cc.plat}</small></div></div>
                        <div className="x-cm"><span className={'x-lang x-lang-' + l.lang}>{l.lang === 'ar' ? tr('x_ln_ar') : tr('x_ln_en')}</span><small className="x-kind">{tr(l.kind === 'playlist' ? 'x_ln_k_pl' : l.kind === 'video' ? 'x_ln_k_vd' : l.kind === 'site' ? 'x_ln_k_st' : 'x_ln_k_ch')}</small>
                            {l.kind === 'site' && <small className={'x-route x-route-' + l.pk + ' x-sprice'}><b>{tr(RLAB[l.pk])}</b>{l.pk !== 'unk' && l.pu ? <> <a href={l.pu} target="_blank" rel="noopener noreferrer">{tr('x_fl_src')}</a></> : null}</small>}
                            {l.v > 0 && <small className="x-views">👁 {l.v.toLocaleString(ar ? 'ar-EG' : 'en-US')} {tr('x_ln_views')} ({l.vd})</small>}</div>
                        {l.n > 0 && <small className="x-srcs">⭐ {tr('x_ln_n', { n: l.n })}{l.src.map((x, xi) => <a key={xi} href={x.url} target="_blank" rel="noopener noreferrer" title={x.name}>{xi + 1}</a>)}</small>}
                        {l.sw.length > 0 && <div className="x-sw"><b>{tr('x_sw_t')}</b> {l.sw.map((z) => { const t = tools.find((x) => x.id === z.id); return t ? <span key={z.id} className="x-sw-i"><a href={t.url} target="_blank" rel="noopener noreferrer" lang="en">{t.name}</a> <a className="x-sw-src" href={z.u} target="_blank" rel="noopener noreferrer" title={tr('x_sw_src') + ' ' + z.d}>{tr('x_sw_src')}</a></span> : null; })}</div>}
                        <div className="x-lc-f"><small className="x-ok">{tr('x_ln_chk', { d: l.d })}</small>{openCourse && <button type="button" className="eg-btn x-cgo" onClick={() => openCourse(ckeyOf(l.url))}>{tr('x_cs_open')}</button>}</div>
                    </li>; })}</ul></>}
                </div>)}
                <p className="x-sub">{tr('x_ln_note')}</p>
            </div>}
        </>}
    </section>;
}

/** Visitor reports: counts of owner-approved reports per tool, loaded once; nothing identifying is sent or kept. */
export function ReportBox({ id, name }: { id: number; name: string }) {
    const [open, setOpen] = React.useState(false); const [kind, setKind] = React.useState('paid'); const [note, setNote] = React.useState(''); const [st, setSt] = React.useState<'' | 'busy' | 'ok' | string>('');
    const send = async () => {
        if (kind === 'other' && note.trim().length < 3) { setSt('x_rp_short'); return; }
        setSt('busy'); const base = apiBase();
        try {
            const r = await fetch(base + '/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, kind, note: note.trim().slice(0, 200) }), credentials: 'omit', cache: 'no-store' });
            const j = await r.json().catch(() => null);
            if (r.ok && j && j.ok) { setSt('ok'); setNote(''); return; }
            setSt(j && j.error === 'rate_limited' ? 'x_rp_lim' : j && j.error === 'no_links' ? 'x_rp_links' : j && j.error === 'too_short' ? 'x_rp_short' : 'x_rp_err');
        } catch { setSt('x_rp_err'); }
    };
    return <div className="x-rp">
        {st === 'ok' ? <div className="x-rp-ok" role="status">{tr('x_rp_ok')}</div> : !open ? <button type="button" className="x-rp-btn" onClick={() => setOpen(true)} aria-label={tr('x_rp_t') + ': ' + name}><span aria-hidden="true">⚑</span> {tr('x_rp_q')}</button> : <div className="x-rp-form" role="group" aria-label={tr('x_rp_t')}><div className="x-rp-for"><b>{tr('x_rp_t')}:</b> <span dir="auto">{name}</span></div>
            <div className="x-rp-kinds">{['paid', 'broken', 'other'].map((k) => <label key={k} className={kind === k ? 'on' : ''}><input type="radio" name={'rp' + id} checked={kind === k} onChange={() => setKind(k)} /> {tr('x_rp_' + k)}</label>)}</div>
            <input className="x-rp-note" type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr('x_rp_note')} aria-label={tr('x_rp_note')} />
            <div className="x-rp-priv">{tr('x_rp_priv')}</div>
            {st && st !== 'busy' ? <div className="x-rp-err" role="alert">{tr(st)}</div> : null}
            <div className="x-rp-act"><button type="button" className="x-rp-send" disabled={st === 'busy'} onClick={send}>{tr('x_rp_send')}</button><button type="button" className="x-rp-x" onClick={() => { setOpen(false); setSt(''); }}>{tr('x_rp_cancel')}</button></div>
        </div>}
    </div>;
}

/** Shareable favorites: only the tool ids go to the server (no account, no IP stored). */
const apiBase = (): string => (typeof window !== 'undefined' && (window as any).ENGEZNY_CONFIG?.CONTENT_URL) || '';
export const shareUrl = (code: string): string => location.origin + location.pathname + '#/f/' + code;
export async function createShare(ids: number[]): Promise<{ ok: true; code: string } | { ok: false; error: string }> {
    try {
        const r = await fetch(apiBase() + '/api/share', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) });
        const j = await r.json().catch(() => null);
        if (r.ok && j && j.ok && typeof j.code === 'string') return { ok: true, code: j.code };
        return { ok: false, error: j && j.error === 'rate_limited' ? 'rate' : 'fail' };
    } catch { return { ok: false, error: 'net' }; }
}
export function ShareBtn({ ids }: { ids: number[] }) {
    const [st, setSt] = React.useState<'idle' | 'busy' | 'done' | 'rate' | 'fail'>('idle'); const [link, setLink] = React.useState('');
    const go = async () => {
        if (!ids.length || st === 'busy') return; setSt('busy');
        const r = await createShare(ids);
        if (!r.ok) { setSt(r.error === 'rate' ? 'rate' : 'fail'); return; }
        const u = shareUrl(r.code); setLink(u); setSt('done');
        try { if ((navigator as any).share) { await (navigator as any).share({ title: tr('x_sh_title'), url: u }); return; } } catch { /* user closed the sheet: keep the link visible */ }
        try { await navigator.clipboard.writeText(u); } catch { /* the link stays visible to copy by hand */ }
    };
    return <>
        <button type="button" className="fv-pill x-share" onClick={go} disabled={st === 'busy'}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v14" /></svg>{tr(st === 'busy' ? 'x_sh_busy' : 'x_sh_btn')}</button>
        {st === 'done' && <p className="x-sh-note" role="status">{tr('x_sh_done')} <input readOnly dir="ltr" value={link} onFocus={(e) => e.currentTarget.select()} aria-label={tr('x_sh_link')} /></p>}
        {st === 'rate' && <p className="x-sh-note is-err" role="status">{tr('x_sh_rate')}</p>}
        {st === 'fail' && <p className="x-sh-note is-err" role="status">{tr('x_sh_fail')}</p>}
    </>;
}
export function SharedFavPage({ code, onBack, onAdd, render, have }: { code: string; onBack: () => void; onAdd: (ids: number[]) => void; render: (list: Tool[]) => React.ReactNode; have: number[] }) {
    const [st, setSt] = React.useState<'load' | 'ok' | 'gone' | 'net'>('load'); const [ids, setIds] = React.useState<number[]>([]); const [added, setAdded] = React.useState(0);
    React.useEffect(() => {
        let dead = false;
        fetch(apiBase() + '/api/share/' + encodeURIComponent(code), { cache: 'no-store' }).then(async (r) => { const j = await r.json().catch(() => null); if (dead) return; if (r.ok && j && j.ok && Array.isArray(j.ids)) { setIds(j.ids.map(Number).filter((n: number) => tools.some((t) => t.id === n))); setSt('ok'); } else setSt(r.status === 404 ? 'gone' : 'net'); }).catch(() => !dead && setSt('net'));
        return () => { dead = true; };
    }, [code]);
    const list = ids.map((n) => tools.find((t) => t.id === n)!).filter(Boolean); const fresh = list.filter((t) => !have.includes(t.id));
    return <section className="eg-page">
        <button type="button" className="eg-back" onClick={onBack}>{tr('back_home')}</button>
        <div className="eg-block-head"><h1>{tr('x_sh_page')} {st === 'ok' && <span className="eg-count">{list.length}</span>}</h1></div>
        {st === 'load' && <p className="x-sub">{tr('x_sh_loading')}</p>}
        {st === 'gone' && <p className="x-empty">{tr('x_sh_gone')}</p>}
        {st === 'net' && <p className="x-empty">{tr('x_sh_fail')}</p>}
        {st === 'ok' && <>
            <p className="x-sub">{tr('x_sh_sub')}</p>
            {list.length > 0 && <div className="x-sh-add"><button type="button" className="eg-btn" disabled={fresh.length === 0 || added > 0} onClick={() => { onAdd(fresh.map((t) => t.id)); setAdded(fresh.length); }}>{added > 0 ? tr('x_sh_added', { n: added }) : fresh.length === 0 ? tr('x_sh_have') : tr('x_sh_add', { n: fresh.length })}</button></div>}
            {list.length ? render(list) : <p className="x-empty">{tr('x_sh_gone')}</p>}
        </>}
    </section>;
}

/** Most used: counts a tool open per visitor per day on the server, only for visitors in Egypt. No cookies, no visitor ids. */
if (typeof window !== 'undefined') {
    window.addEventListener('eg-open', (e) => {
        const id = Number((e as CustomEvent).detail); if (!id) return;
        try { const k = 'engezny.clk.' + id; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch { /* private mode: the server still caps per day */ }
        const base = apiBase(); if (!base) return;
        fetch(base + '/api/click', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), keepalive: true }).catch(() => {});
    });
}
export function TopPage({ onBack, render }: { onBack: () => void; render: (list: Tool[], extra: (t: Tool) => React.ReactNode) => React.ReactNode }) {
    const [d, setD] = React.useState<{ ready: boolean; total: number; need: number; items: { id: number; n: number }[] } | null>(null); const [err, setErr] = React.useState(false);
    React.useEffect(() => { let dead = false; fetch(apiBase() + '/api/top', { cache: 'no-store' }).then((r) => r.json()).then((j) => { if (!dead && j && j.ok) setD(j); else if (!dead) setErr(true); }).catch(() => !dead && setErr(true)); return () => { dead = true; }; }, []);
    const list = d && d.ready ? d.items.map((x) => tools.find((t) => t.id === x.id)).filter(Boolean) as Tool[] : [];
    const nOf = (id: number) => (d ? d.items.find((x) => x.id === id)?.n : 0) || 0;
    return <section className="eg-page">
        <button type="button" className="eg-back" onClick={onBack}>{tr('back_home')}</button>
        <div className="eg-block-head"><h1>{tr('x_top_title')}</h1></div>
        <p className="x-sub">{tr('x_top_sub')}</p>
        {err && <p className="x-empty">{tr('x_sh_fail')}</p>}
        {!err && !d && <p className="x-sub">{tr('x_sh_loading')}</p>}
        {d && !d.ready && <div className="x-collect" role="status"><b>{tr('x_top_collect')}</b><p>{tr('x_top_collect_t', { n: d.total, need: d.need })}</p><div className="x-bar" aria-hidden="true"><i style={{ width: Math.min(100, Math.round((d.total / d.need) * 100)) + '%' }} /></div></div>}
        {d && d.ready && (list.length ? render(list, (t) => <div className="x-date">{tr('x_top_n', { n: nOf(t.id) })}</div>) : <div className="x-collect" role="status"><b>{tr('x_top_collect')}</b><p>{tr('x_top_few')}</p></div>)}
        <p className="x-fine">{tr('x_top_priv')}</p>
    </section>;
}


/** Ad places (saved and ready, but OFF). Nothing renders and no Google script exists in the site until the owner decides: it also needs the privacy text, a consent banner and a CSP change first. Places: 'home' (between home sections), 'list' (inside long lists, after the 8th card), 'bottom' (above the footer). Never next to buttons, menus or the report form. */
export const ADS_LIVE = false;
export function AdSlot({ name }: { name: 'home' | 'list' | 'bottom' }) {
    if (!ADS_LIVE) return null;
    const a = (content && (content as any).ads) || {};
    if (!a.on || !a.ack || !a.client || !(a.slots && a.slots[name])) return null;
    return null;
}
