import React from 'react';
import { tools, type Tool } from './tools';
import { tr, curLang } from './i18n';
import { content } from './overlay';
import SEED from './ext-seed.json';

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
export const ICON_STK = 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5 M3 17.5l9 5 9-5';
export const ICON_NEW = 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z';

/** The compact row of entry buttons at the top of home. A button only shows for a feature that is live. */
export function EntryRow({ go, hasNew }: { go: Go; hasNew: boolean }) {
    return <nav className="x-row" aria-label={tr('x_row_aria')}>
        {stacksList().length > 0 && <button type="button" onClick={() => go({ page: 'stacks' })}><span className="x-ico">{I(ICON_STK)}</span><b><span>{tr('x_stk_a')}</span><span>{tr('x_stk_b')}</span></b></button>}
        <button type="button" onClick={() => go({ page: 'newest' })}><span className="x-ico">{I(ICON_NEW)}{hasNew && <u aria-label={tr('b_new')} />}</span><b><span>{tr('x_new_a')}</span><span>{tr('x_new_b')}</span></b></button>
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
    return <a className="x-alt" href={'#/alt/' + t.id} onClick={(e) => { e.preventDefault(); location.hash = '#/alt/' + t.id; }}>{tr('x_alt_btn')} <span aria-hidden="true">{document.documentElement.dir === 'rtl' || document.querySelector('.eg-app')?.getAttribute('dir') === 'rtl' ? '‹' : '›'}</span></a>;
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
export type FreeL = { s: 'free' | 'limited' | 'paid' | 'unk'; ar: string; en: string; url: string; d: string };
export function freeOf(id: number): FreeL | null {
    const ov = (content && (content as any).freel) || {}; const sd = (SEED as any).freel || {};
    const e = Object.prototype.hasOwnProperty.call(ov, String(id)) ? ov[String(id)] : sd[String(id)];
    if (!e || typeof e !== 'object' || !['free', 'limited', 'paid', 'unk'].includes(e.s)) return null;
    const url = /^https:\/\//.test(String(e.url || '')) ? String(e.url) : '';
    if (!url && e.s !== 'unk') return { s: 'unk', ar: '', en: '', url: '', d: '' }; // no official page, no claim
    return { s: e.s, ar: String(e.ar || ''), en: String(e.en || e.ar || ''), url: /^https:\/\//.test(String(e.url || '')) ? String(e.url) : '', d: String(e.d || '') };
}
export function FreeLine({ id }: { id: number }) {
    const f = freeOf(id); if (!f) return null;
    const txt = curLang() === 'ar' ? (f.ar || f.en) : (f.en || f.ar);
    return <div className={'x-fl x-fl-' + f.s}><b>{tr('x_fl_' + f.s)}</b>{f.s !== 'unk' && txt ? <span> {txt}</span> : null}{f.url && <> <a href={f.url} target="_blank" rel="noopener noreferrer">{tr('x_fl_src')}</a></>}{f.d && <small> {tr('x_fl_on', { d: f.d })}</small>}</div>;
}
