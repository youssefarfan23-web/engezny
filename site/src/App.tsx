import { content as ovContent } from './overlay';
import { Egg } from './egg';
import { CustomPage, findCPage } from './cpage';
import { Comments } from './comments';
import { bpCfg, bpOff, viewBp } from './bpages';
import { ToolLogo } from './logo';
import { PromptPage, promptOn, promptShortcutText } from './prompt';
import { emit } from './track';
import React, { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { FileCard } from '@instinct/files';
import { useAccount, usePref } from './account';
import { profs as PROFS, pgroups, profById, orderCats, toolsFor, AI_ONLY } from './profs';
import { AuthPage, SettingsPage, SyncStrip, VisitorBanner, GreetCard, MergeDialog, Avatar, Confirm, WEL0, type Wel } from './accounts-ui';
import { cats, tools, type Tool, type Cat } from './tools';
import { recommend, EXAMPLES, type Rec } from './recommend';
import { FxLayer, FxToast } from './fx';
import { Sortable } from './sortable';
import { prepare as prepSearch, scoreTool, searchList } from './search';
import { AdSlot, ReportBox, EntryRow, NewPage, newSplit, ICON_NEW, hasAlts, AltBtn, AltPage, StacksPage, StackPage, ICON_STK, stacksList, PathsPage, PathPage, CoursePage, ICON_PATH, pathsList, FreeLine, ShareBtn, SharedFavPage, TopPage, ICON_TOP } from './ext';
import { tr, setCurrentLang, getCurrentLang, detectLang, isLang, dirOf, LANGS, CAT_DESC_EN, examplesFor, type Lang } from './i18n';

const isAr = () => getCurrentLang() === 'ar';
const cn = (c: { ar: string; en: string }) => (isAr() ? c.ar : c.en);
const cd = (c: { id: string; desc: string }) => (isAr() ? c.desc : CAT_DESC_EN[c.id] || c.desc);
function Rich({ text }: { text: string }) { return <>{text.split('**').map((p, i) => (i % 2 ? <b key={i}>{p}</b> : <React.Fragment key={i}>{p}</React.Fragment>))}</>; }

const HUES = [252, 205, 165, 32, 335, 282, 12, 95];
const catById = Object.fromEntries(cats.map((c) => [c.id, c]));
const hueOf = (id: string) => HUES[catById[id].hue % HUES.length];
const norm = (s: string) => s.toLowerCase().replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
const catTextOf = (t: Tool) => t.cats.flatMap((c) => [catById[c].ar, catById[c].en]).join(' ');
let sIdx: ReturnType<typeof prepSearch> | null = null;
const sx = () => (sIdx && sIdx.size === tools.length ? sIdx : (sIdx = prepSearch(tools, catTextOf)));
const searchText = (t: Tool) => norm([t.name, t.desc, ...t.cats.flatMap((c) => [catById[c].ar, catById[c].en]), t.kw].join(' '));

type View = { page: 'home' } | { page: 'profs' } | { page: 'foryou' } | { page: 'cats' } | { page: 'cat'; id: string } | { page: 'favs' } | { page: 'newest' } | { page: 'stacks' } | { page: 'paths' } | { page: 'path'; id: string } | { page: 'course'; id: string } | { page: 'top' } | { page: 'sfav'; code: string } | { page: 'stack'; id: string } | { page: 'alt'; id: number } | { page: 'prompt' } | { page: 'auth'; mode: 'login' | 'signup' | 'recover' } | { page: 'settings'; tab: string } | { page: 'cpage'; id: string };
const viewToHash = (v: View): string => v.page === 'home' ? '#/' : v.page === 'newest' ? '#/new' : v.page === 'stacks' ? '#/stacks' : v.page === 'paths' ? '#/learn' : v.page === 'path' ? '#/learn/' + encodeURIComponent(v.id) : v.page === 'course' ? '#/course/' + encodeURIComponent(v.id) : v.page === 'top' ? '#/top' : v.page === 'sfav' ? '#/f/' + v.code : v.page === 'stack' ? '#/stack/' + encodeURIComponent(v.id) : v.page === 'alt' ? '#/alt/' + v.id : v.page === 'cat' ? '#/cat/' + encodeURIComponent(v.id) : v.page === 'auth' ? '#/auth/' + v.mode : v.page === 'settings' ? '#/settings/' + encodeURIComponent(v.tab) : v.page === 'cpage' ? '#/p/' + encodeURIComponent(v.id) : '#/' + v.page;
const hashToView = (h: string): View => {
    const p = (h || '').replace(/^#\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
    switch (p[0]) {
        case 'profs': case 'foryou': case 'cats': case 'favs': case 'prompt': return { page: p[0] } as View;
        case 'new': return { page: 'newest' };
        case 'stacks': return { page: 'stacks' };
        case 'paths': return { page: 'paths' };
        case 'course': return p[1] ? { page: 'course', id: decodeURIComponent(p[1]) } : { page: 'paths' };
        case 'learn': case 'path': case 'skill': return p[1] ? { page: 'path', id: decodeURIComponent(p[1]) } : { page: 'paths' };
        case 'top': return { page: 'top' };
        case 'f': return /^[a-z0-9]{8}$/.test(p[1] || '') ? { page: 'sfav', code: p[1] } : { page: 'home' };
        case 'stack': return p[1] ? { page: 'stack', id: decodeURIComponent(p[1]) } : { page: 'stacks' };
        case 'alt': return Number(p[1]) > 0 ? { page: 'alt', id: Number(p[1]) } : { page: 'home' };
        case 'p': return p[1] ? { page: 'cpage', id: p[1] } : { page: 'home' };
        case 'cat': return p[1] && catById[p[1]] ? { page: 'cat', id: p[1] } : { page: 'cats' };
        case 'auth': return { page: 'auth', mode: p[1] === 'signup' || p[1] === 'recover' ? p[1] : 'login' } as View;
        case 'settings': return { page: 'settings', tab: ['account', 'security', 'devices', 'personal'].includes(p[1]) ? p[1] : 'account' } as View;
        default: return { page: 'home' };
    }
};
type Price = 'all' | 'free' | 'limited' | 'paid';
type Sort = 'rel' | 'top' | 'new';
const SUGGEST: [string, string][] = [['AI', 'ai'], ['Fonts', 'fonts'], ['Mockups', 'mockup'], ['Colors', 'color'], ['Images', 'stock']];
const EX_EN = ['I want to make a logo for a coffee shop and show it on a mug', 'I have a blurry image and want to enlarge it', 'I need a nice Arabic font for a poster', 'I want to make a short reels video', 'I need to remove the background of a product photo', 'I want free icons'];

const ICONS: Record<string, string> = {
    ai: 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z',
    imagegen: 'M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M9 9.5h.01',
    imageedit: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 4v6 M9 14v6',
    bgremove: 'M12 3l9 5-9 5-9-5z M3 13l9 5 9-5',
    upscale: 'M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5 M9 9l6 6',
    fonts: 'M5 19L12 5l7 14 M8 14h8',
    colors: 'M12 3a9 9 0 100 18c1.4 0 2-1 2-2s-.8-1.6-.8-2.6S14 14 15.5 14H18a3 3 0 003-3c0-4-4-8-9-8z M7.5 11h.01 M9 7.5h.01 M14 7h.01',
    icons: 'M4 4h7v7H4z M14 14h6v6h-6z M17 4l3.5 6h-7z M7.5 14.5a3 3 0 100 .01',
    mockups: 'M7 3h10a1 1 0 011 1v16a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z M11 18h2',
    stock: 'M4 8h3l2-3h6l2 3h3v11H4z M12 16.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7',
    textures: 'M4 4h16v16H4z M4 12h16 M12 4v16',
    inspo: 'M9 18h6 M10 21h4 M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z',
    logo: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z',
    video: 'M4 6h11v12H4z M15 10l5-3v10l-5-3',
    audio: 'M4 10v4 M8 7v10 M12 4v16 M16 8v8 M20 10v4',
    software: 'M3 5h18v12H3z M8 21h8 M12 17v4',
    plugins: 'M9 3v5 M15 3v5 M6 8h12v4a6 6 0 01-12 0z M12 18v3',
    three: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z M12 12l8-4.5 M12 12v9 M12 12L4 7.5',
    templates: 'M4 4h16v5H4z M4 13h7v7H4z M15 13h5v7h-5z',
    learn: 'M2 9l10-5 10 5-10 5z M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5',
    productivity: 'M4 4h16v16H4z M8 12l3 3 5-6',
    study: 'M12 6c-2-1.500-5-2-8-2v13c3 0 6 .5 8 2 2-1.500 5-2 8-2V4c-3 0-6 .5-8 2z M12 6v13',
    code: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
    print: 'M7 8V3h10v5 M6 17H4v-7h16v7h-2 M7 14h10v7H7z',
    paid: 'M12 3v18 M16 7.5C15.5 6 14 5 12 5c-2.200 0-4 1.100-4 3 0 4.500 8 2 8 6.500 0 1.900-1.800 3-4 3-2 0-3.600-1-4-2.500',
};
function CatIcon({ id }: { id: string }) {
    return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={ICONS[catById[id]?.icon || ''] || ICONS[id] || ICONS.ai} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function Backdrop() {
    const ref = useRef<HTMLDivElement>(null);
    return <div className="eg-bg" ref={ref} aria-hidden="true">
        <i className="eg-bg-night" /><i className="eg-bg-grid" /><i className="eg-orb o1" /><i className="eg-orb o2" /><i className="eg-orb o3" /><i className="eg-orb o4" /><i className="eg-orb o5" />
        <i className="eg-shape sh1" /><i className="eg-shape sh2" /><i className="eg-shape sh3" /><i className="eg-shape sh4" />
        <i className="eg-dots d1" /><i className="eg-dots d2" /><i className="eg-glow" /><FxLayer />
    </div>;
}

const LOGO_LAYERS = [-2, -1, 0, 1, 2];
function Logo3D() {
    const url = typeof ovContent?.logo === 'string' && ovContent.logo ? ovContent.logo : new URL('logo-3d.webp', document.baseURI).href;
    return <span className="eg-l3" aria-hidden="true" style={{ '--lg': `url("${url}")` } as React.CSSProperties}><span className="eg-l3-in">{LOGO_LAYERS.map((z) => <i key={z} className="eg-l3-e" style={{ transform: `translateZ(${z}px)` }} />)}<i className="eg-l3-f" /><i className="eg-l3-b" /></span></span>;
}
function Wordmark({ plain }: { plain?: boolean }) {
    return <span className={'eg-wm' + (plain ? ' is-plain' : '')}><bdi>إنجزني</bdi> <bdi lang="en">Engezny</bdi></span>;
}
function Sun() { return <svg className="ico-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" /></svg>; }
function Moon() { return <svg className="ico-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.4A8.6 8.6 0 019.6 3.5a8.6 8.6 0 100 17 8.6 8.6 0 0010.9-6.1z" fill="currentColor" /><path d="M17.5 3.5v3M16 5h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" /></svg>; }

function BackToTop() {
    const ref = useRef<HTMLButtonElement>(null);
    const [y, setY] = useState(0);
    const fgRef = useRef<SVGCircleElement>(null);
    const RC = 2 * Math.PI * 24;
    const setProg = (p: number) => { const el = fgRef.current; if (el) el.style.strokeDashoffset = String(RC * (1 - Math.max(0, Math.min(1, p)))); };
    const [press, setPress] = useState(false);
    const [abs, setAbs] = useState<number | null>(null);
    const yRef = useRef(0);
    const lastAct = useRef(0);
    yRef.current = y;
    useEffect(() => {
        if (typeof window === 'undefined' || typeof document === 'undefined') return;
        const btn = ref.current;
        const app = btn?.closest('.eg-app') as HTMLElement | null;
        if (!btn || !app) return;
        const SIZE = 52;
        let cleanup = () => {};
        const tall = () => window.self !== window.top && window.innerHeight >= document.documentElement.scrollHeight - 4;
        if (window.self !== window.top && 'IntersectionObserver' in window) {
            // The page lives in a frame as tall as its content, so window scroll never changes.
            // Read the real viewport position from intersections with the top-level viewport.
            const box = document.createElement('div');
            box.setAttribute('aria-hidden', 'true');
            box.style.cssText = 'position:absolute;left:0;top:0;width:2px;height:100%;pointer-events:none;visibility:hidden;';
            app.appendChild(box);
            const seen = new Map<Element, IntersectionObserverEntry>();
            let io: IntersectionObserver | null = null, raf = 0;
            const compute = () => {
                raf = 0;
                if (!tall()) return;
                let top = Infinity, bot = -Infinity;
                seen.forEach((e) => { if (e.isIntersecting && e.intersectionRect.height > 0) { top = Math.min(top, e.intersectionRect.top); bot = Math.max(bot, e.intersectionRect.bottom); } });
                if (!isFinite(top)) return;
                const H = app.getBoundingClientRect().height, appTop = app.getBoundingClientRect().top + (window.scrollY || 0);
                const vh = Math.max(1, bot - top);
                const sy = Math.max(0, top);
                setY(sy); setProg(Math.max(0, Math.min(1, sy / Math.max(1, H - vh))));
                setAbs(bot - appTop);
            };
            const build = () => {
                if (io) io.disconnect();
                seen.clear(); box.textContent = '';
                const H = app.getBoundingClientRect().height;
                const n = Math.max(12, Math.min(360, Math.ceil(H / 36)));
                io = new IntersectionObserver((es) => { es.forEach((e) => seen.set(e.target, e)); if (!raf) raf = requestAnimationFrame(compute); }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] });
                for (let i = 0; i < n; i++) { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:0;width:2px;top:${(i / n) * 100}%;height:${100 / n + 0.02}%;`; box.appendChild(d); io.observe(d); }
            };
            build();
            let last = 0;
            const ro = new ResizeObserver(() => { const h = app.getBoundingClientRect().height; if (Math.abs(h - last) > 40) { last = h; build(); } });
            ro.observe(app);
            let sraf = 0;
            const sread = () => { sraf = 0; if (tall()) return; const sy = window.scrollY || document.documentElement.scrollTop || 0; const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight); setAbs(null); setY(sy); setProg(Math.max(0, Math.min(1, sy / max))); };
            const son = () => { if (!sraf) sraf = requestAnimationFrame(sread); };
            window.addEventListener('scroll', son, { passive: true });
            cleanup = () => { window.removeEventListener('scroll', son); ro.disconnect(); if (io) io.disconnect(); if (raf) cancelAnimationFrame(raf); if (sraf) cancelAnimationFrame(sraf); box.remove(); };
        } else {
            let raf = 0;
            const read = () => {
                raf = 0;
                const sy = window.scrollY || document.documentElement.scrollTop || 0;
                const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
                setAbs(null); setY(sy); setProg(Math.max(0, Math.min(1, sy / max)));
            };
            const on = () => { if (!raf) raf = requestAnimationFrame(read); };
            read();
            window.addEventListener('scroll', on, { passive: true });
            window.addEventListener('resize', on);
            window.addEventListener('scrollend', on);
            let ro2: ResizeObserver | null = null; try { ro2 = new ResizeObserver(on); ro2.observe(document.documentElement); } catch { /* ignore */ }
            cleanup = () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); window.removeEventListener('scrollend', on); ro2?.disconnect(); if (raf) cancelAnimationFrame(raf); };
        }
        return () => cleanup();
    }, []);
    const R = 24, C = 2 * Math.PI * R;
    const on = y > 400;
    const up = () => {
        if (typeof window === 'undefined') return;
        const now = Date.now();
        if (now - lastAct.current < 450) return;
        lastAct.current = now;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth';
        window.dispatchEvent(new CustomEvent('eg-fx', { detail: { type: 'wave' } }));
        try { window.scrollTo({ top: 0, behavior }); } catch { window.scrollTo(0, 0); }
        const navEl = document.querySelector('.eg-nav') as HTMLElement | null;
        navEl?.scrollIntoView({ block: 'start', behavior });
        // Some mobile browsers ignore smooth scrolling from inside a frame: if we have not moved, jump instead.
        const from = yRef.current;
        window.setTimeout(() => { if (yRef.current > 400 && yRef.current >= from - 40) { try { navEl?.scrollIntoView({ block: 'start', behavior: 'auto' }); window.scrollTo(0, 0); } catch { /* ignore */ } } }, 900);
    };
    const coarse = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const sz = (ref.current && ref.current.offsetHeight) || 52;
    const style: React.CSSProperties | undefined = abs != null ? { position: 'absolute', insetBlockEnd: 'auto', top: Math.max(0, abs - sz - (coarse ? 88 : 24)) } : undefined;
    return <button ref={ref} type="button" style={style} className={'eg-totop' + (on ? ' is-on' : '') + (press ? ' is-press' : '')} aria-label={tr('totop_label')} title={tr('totop_title')} tabIndex={on ? 0 : -1} aria-hidden={on ? undefined : true}
        onClick={up} onPointerUp={(e) => { if (e.pointerType !== 'mouse') up(); }} onTouchStart={() => setPress(true)} onTouchEnd={() => setPress(false)} onTouchCancel={() => setPress(false)}>
        <svg className="eg-ring" viewBox="0 0 52 52" aria-hidden="true"><defs><linearGradient id="eg-ring-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7a5cf0" /><stop offset="1" stopColor="#22b8e6" /></linearGradient></defs><circle className="eg-ring-bg" cx="26" cy="26" r={R} /><circle className="eg-ring-fg" cx="26" cy="26" r={R} strokeDasharray={C} ref={fgRef} style={{ strokeDashoffset: C }} /></svg>
        <svg className="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V6M6 11.5L12 5.5l6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>;
}
function Heart({ on }: { on: boolean }) {
    return <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.5 8 3.4 4.8 6.6 4.8c1.9 0 3.5 1 4.4 2.6l1 1.6 1-1.6c.9-1.6 2.5-2.6 4.4-2.6 3.2 0 5.1 3.2 3.9 6.5-1.8 4.6-9.3 9.2-9.3 9.2z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>;
}
function Arrow() {
    return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function SearchIcon() {
    return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M16 16l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
}


const Card = memo(function Card({ t, fav, onFav, showCat = true, handle, className, extra, ...rest }: { extra?: React.ReactNode; t: Tool; fav: boolean; onFav: (id: number) => void; showCat?: boolean; handle?: React.ReactNode; className?: string; 'data-fid'?: string }) {
    const c = catById[t.cat];
    return <li className={'eg-card' + (className ? ' ' + className : '')} style={{ '--h': hueOf(t.cat) } as React.CSSProperties} {...rest}>
        <div className="eg-card-top">
            {handle}
            <span className="eg-mono" aria-hidden="true">{t.name.replace(/[^A-Za-z0-9ء-ي]/, '').charAt(0).toUpperCase() || '•'}<ToolLogo url={t.url} logo={t.logo} /></span>
            <div className="eg-card-title">
                <a className="eg-card-link" href={t.url} target="_blank" rel="noopener noreferrer" lang="en" onClick={() => window.dispatchEvent(new CustomEvent('eg-open', { detail: t.id }))}>{t.name}<span className="eg-go"><Arrow /></span></a>
                {showCat && <span className="eg-cat-chip">{cn(c)}</span>}
            </div>
            <button type="button" className="eg-fav" aria-pressed={fav} aria-label={fav ? tr('fav_remove', { name: t.name }) : tr('fav_add', { name: t.name })} title={fav ? tr('fav_remove_t') : tr('fav_add_t')} onClick={() => onFav(t.id)}><Heart on={fav} /></button>
        </div>
        {isAr() && <p className="eg-card-desc">{t.desc}</p>}
        <div className="eg-card-foot">
            <span className={'eg-badge is-' + priceOf(t)}>{t.paid ? tr('b_paid') : t.free ? tr('b_free') : tr('b_limited')}</span>
            {t.fresh && <span className="eg-badge is-new">{tr('b_new')}</span>}
            {t.top && <span className="eg-badge is-top">{tr('b_top')}</span>}
            <span className="eg-open" aria-hidden="true">{tr('open')} <Arrow /></span>
        </div>
        <FreeLine id={t.id} />
        <ReportBox id={t.id} name={t.name} />
        {hasAlts(t) && <div className="x-alt-row"><AltBtn t={t} /></div>}
        {extra}
    </li>;
});

function Grid({ list, favs, onFav, showCat, extra }: { list: Tool[]; favs: number[]; onFav: (id: number) => void; showCat?: boolean; extra?: (t: Tool) => React.ReactNode }) {
    return <ul className="eg-grid">{list.map((t, i) => <React.Fragment key={t.id}>{i === 8 && list.length > 12 && <AdSlot name="list" />}<Card t={t} fav={favs.includes(t.id)} onFav={onFav} showCat={showCat} extra={extra ? extra(t) : undefined} /></React.Fragment>)}</ul>;
}

const FY_STEP = 12;
type FyOrder = { cats: string[]; tools: Record<string, number[]> };
function ForYouGroups({ list, psel, favs, onFav, order: orderProp, setOrder: commitOrder }: { list: Tool[]; psel: string[]; favs: number[]; onFav: (id: number) => void; order: FyOrder; setOrder: (o: FyOrder) => void }) {
    const [order, setLoc] = useState<FyOrder>(orderProp);
    const lastProp = useRef(JSON.stringify(orderProp));
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => { const j = JSON.stringify(orderProp); if (j !== lastProp.current) { lastProp.current = j; setLoc(orderProp); } }, [orderProp]);
    useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
    const setOrder = (o: FyOrder) => { setLoc(o); if (timer.current) window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { lastProp.current = JSON.stringify(o); commitOrder(o); }, 500); };
    const secs = useMemo(() => {
        const by: Record<string, Tool[]> = {};
        for (const t of list) (by[t.cat] = by[t.cat] || []).push(t);
        const def = orderCats(cats, psel).map((c) => c.id).filter((id) => by[id]);
        const mine = (order.cats || []).filter((id) => by[id]);
        const ids = [...mine, ...def.filter((id) => !mine.includes(id))];
        return ids.map((id) => {
            const o = (order.tools && order.tools[id]) || [];
            const pos = new Map(o.map((x, i) => [x, i]));
            const items = o.length ? [...by[id]].sort((x, y) => (pos.has(x.id) ? pos.get(x.id)! : 1e6) - (pos.has(y.id) ? pos.get(y.id)! : 1e6)) : by[id];
            return { c: catById[id], items };
        });
    }, [list, psel.join(','), JSON.stringify(order)]);
    const [edit, setEdit] = useState(false);
    useEffect(() => { document.body.classList.toggle('eg-nofx', edit); return () => document.body.classList.remove('eg-nofx'); }, [edit]);
    const [open, setOpen] = useState<Record<string, boolean>>(() => Object.fromEntries(secs.slice(0, 2).map((x) => [x.c.id, true])));
    const [lim, setLim] = useState<Record<string, number>>({});
    const allOpen = secs.every((x) => open[x.c.id]);
    const expTimer = useRef<number | undefined>(undefined);
    useEffect(() => () => { if (expTimer.current) window.clearTimeout(expTimer.current); }, []);
    const toggleAll = () => {
        if (expTimer.current) window.clearTimeout(expTimer.current);
        if (allOpen) { setOpen({}); return; }
        const ids = secs.map((x) => x.c.id).filter((id) => !open[id]); let i = 0;
        const step = () => { const b = ids.slice(i, i + 2); i += 2; setOpen((s) => { const n = { ...s }; b.forEach((id) => { n[id] = true; }); return n; }); if (i < ids.length) expTimer.current = window.setTimeout(step, 70); };
        step();
    };
    const hasOrder = (order.cats && order.cats.length > 0) || (order.tools && Object.keys(order.tools).length > 0);
    const setCats = (ids: string[]) => setOrder({ cats: ids, tools: order.tools || {} });
    const setTools = (cat: string, ids: number[]) => setOrder({ cats: order.cats && order.cats.length ? order.cats : secs.map((x) => x.c.id), tools: { ...(order.tools || {}), [cat]: ids } });
    return <div className={'fy-wrap' + (edit ? ' fv-edit' : '')}>
        <div className="fy-bar"><span>{tr('fy_n', { n: secs.length })}</span>
            <span className="fy-acts">
                <button type="button" className={'fv-pill' + (edit ? ' is-on' : '')} aria-pressed={edit} onClick={() => { setEdit(!edit); if (!edit) setOpen({}); }}><Grip />{edit ? tr('done') : tr('fy_edit')}</button>
                <button type="button" className="eg-link" onClick={toggleAll}>{allOpen ? tr('fy_collapse') : tr('fy_expand')}</button>
                {hasOrder && <button type="button" className="eg-link" onClick={() => setOrder({ cats: [], tools: {} })}>{tr('fy_reset')}</button>}
            </span></div>
        {edit && <p className="fv-hint" role="note">{tr('fy_hint')}</p>}
        <Sortable ids={secs.map((x) => x.c.id)} onChange={setCats} enabled={edit} mode="list" className="fy-secs" ghostSel=".fy-head-row" label={tr('lbl_cat')}>
            {(cat, sapi) => {
                const sec = secs.find((x) => x.c.id === cat)!; const c = sec.c; const items = sec.items;
                const o = !!open[c.id]; const n = lim[c.id] || FY_STEP; const shown = edit ? items : items.slice(0, n);
                return <section className="fy-sec" style={{ '--h': hueOf(c.id) } as React.CSSProperties}>
                    <div className="fy-head-row">
                        {edit && <button {...sapi.handle} className="fv-handle"><Grip /></button>}
                        <button type="button" className="fy-head" aria-expanded={o} onClick={() => setOpen((s) => ({ ...s, [c.id]: !s[c.id] }))}>
                            <span className="eg-cat-ico" aria-hidden="true"><CatIcon id={c.id} /></span>
                            <span className="fy-t">{cn(c)}</span><span className="eg-count">{items.length}</span><Chev dir="down" />
                        </button>
                    </div>
                    {o && (edit ? <Sortable ids={shown.map((t) => String(t.id))} onChange={(ids) => setTools(c.id, ids.map(Number))} enabled mode="grid" as="ul" className="eg-grid" label={tr('lbl_tool')}>
                        {(sid, api) => <Card t={toolById[Number(sid)]} fav={favs.includes(Number(sid))} onFav={onFav} showCat={false} handle={<button {...api.handle} className="fv-handle fv-card-handle"><Grip /></button>} />}
                    </Sortable> : <><Grid list={shown} favs={favs} onFav={onFav} showCat={false} />
                        {items.length > n && <button type="button" className="eg-btn fy-more" onClick={() => setLim((s) => ({ ...s, [c.id]: n + FY_STEP }))}>{tr('fy_more', { n: items.length - n })}</button>}</>)}
                </section>;
            }}
        </Sortable>
    </div>;
}

function ChunkGrid({ list, favs, onFav, showCat }: { list: Tool[]; favs: number[]; onFav: (id: number) => void; showCat?: boolean }) {
    const [n, setN] = useState(24);
    const lkey = list.map((t) => t.id).join(',');
    useEffect(() => { setN(24); }, [lkey]);
    return <><Grid list={list.length > n ? list.slice(0, n) : list} favs={favs} onFav={onFav} showCat={showCat} />
        {list.length > n && <button type="button" className="eg-btn fy-more" onClick={() => setN(n + 24)}>{tr('fy_more', { n: list.length - n })}</button>}</>;
}

function Empty({ title, text, action, onAction }: { title: string; text: string; action?: string; onAction?: () => void }) {
    return <div className="eg-empty"><div className="eg-empty-ico" aria-hidden="true"><SearchIcon /></div><h3>{title}</h3><p>{text}</p>{action && <button type="button" className="eg-btn" onClick={onAction}>{action}</button>}</div>;
}

function Controls({ price, setPrice, sort, setSort, hideSort }: { price: Price; setPrice: (p: Price) => void; sort: Sort; setSort: (s: Sort) => void; hideSort?: boolean }) {
    const P: [Price, string][] = [['all', tr('all')], ['free', tr('b_free')], ['limited', tr('b_limited')], ['paid', tr('b_paid')]];
    const S: [Sort, string][] = [['rel', tr('s_rel')], ['top', tr('s_top')], ['new', tr('s_new')]];
    return <div className="eg-controls">
        <div className="eg-seg" role="group" aria-label={tr('price')}>{P.map(([k, l]) => <button key={k} type="button" aria-pressed={price === k} onClick={() => setPrice(k)}>{l}</button>)}</div>
        {!hideSort && <div className="eg-seg" role="group" aria-label={tr('sort')}>{S.map(([k, l]) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{l}</button>)}</div>}
    </div>;
}

const priceOf = (t: Tool): Price => (t.paid ? 'paid' : t.free ? 'free' : 'limited');
function run(list: Tool[], q: string, price: Price, sort: Sort, cat?: string): Tool[] {
    const n = norm(q.trim());
    const words = n.split(/\s+/).filter(Boolean);
    let out = list.filter((t) => (!cat || t.cats.includes(cat)) && (price === 'all' || priceOf(t) === price));
    const sc = new Map<number, number>();
    if (words.length) { const ix = sx(); out = out.filter((t) => { const v = scoreTool(ix, t, q); if (v > 0) sc.set(t.id, v); return v > 0; }); const mx = Math.max(0, ...sc.values()); if (mx >= 85) out = out.filter((t) => { const v = sc.get(t.id) || 0; return v >= 60 || v <= 40.5; }); }
    const score = (t: Tool) => (sc.get(t.id) || 0) + (t.top ? 2 : 0) + (t.fresh ? 1 : 0);
    const pos = new Map(list.map((t, i) => [t.id, i]));
    if (sort === 'top') out = [...out].sort((a, b) => Number(b.top) - Number(a.top) || (pos.get(a.id) || 0) - (pos.get(b.id) || 0));
    else if (sort === 'new') out = [...out].sort((a, b) => Number(b.fresh) - Number(a.fresh) || b.id - a.id);
    else if (words.length) out = [...out].sort((a, b) => score(b) - score(a) || (pos.get(a.id) || 0) - (pos.get(b.id) || 0));
    return out;
}


function Assistant({ favs, onFav }: { favs: number[]; onFav: (id: number) => void }) {
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [asked, setAsked] = useState('');
    const [rec, setRec] = useState<Rec | null>(null);
    const timer = useRef<number>(0);
    useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
    const ask = (v: string) => {
        const t = v.trim();
        if (!t || busy) return;
        setText(t); setAsked(t); setBusy(true); setRec(null);
        timer.current = window.setTimeout(() => { setRec(recommend(t)); setBusy(false); }, 650);
    };
    return <div className="eg-ai">
        <form className="eg-ai-box" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
            <label className="eg-ai-label" htmlFor="eg-ai-in"><span className="eg-spark" aria-hidden="true"><CatIcon id="ai" /></span>{tr('ai_label')}</label>
            <textarea id="eg-ai-in" rows={3} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(text); } }} placeholder={tr('ai_ph')} />
            <button type="submit" className="eg-btn eg-ai-go" disabled={busy || !text.trim()}>{busy ? tr('ai_busy') : tr('ai_go')}</button>
        </form>
        <div className="eg-suggest eg-ai-ex"><span>{tr('ai_try')}</span>{examplesFor(getCurrentLang(), EXAMPLES, EX_EN).map((x) => <button key={x} type="button" onClick={() => ask(x)}>{x}</button>)}</div>
        <div className="eg-ai-out" aria-live="polite">
            {busy && <div className="eg-ai-think"><i /><i /><i /><span>{tr('ai_searching', { q: asked })}</span></div>}
            {rec && !busy && (rec.empty || !rec.best ? <Empty title={tr('ai_cant')} text={tr('ai_cant_t')} /> : <>
                <p className="eg-ai-say">{rec.understood.length ? <>{tr('ai_got')} <b>{(isAr() ? rec.understood : rec.understoodCats.map((id) => cn(catById[id]))).join(' + ')}</b>. {rec.wantsPaid ? tr('ai_paid_too') : tr('ai_free_first')}</> : tr('ai_closest')}</p>
                <div className="eg-ai-best">
                    <span className="eg-pill">{tr('ai_best')}</span>
                    <Grid list={[rec.best.t]} favs={favs} onFav={onFav} />
                    <p className="eg-ai-why">{tr('ai_why')} {isAr() ? rec.best.why : `${cn(catById[rec.best.t.cat])} · ${rec.best.t.paid ? tr('b_paid') : rec.best.t.free ? tr('b_free') : tr('b_limited')}`}</p>
                </div>
                {rec.steps.length > 1 && <div className="eg-ai-steps"><h3>{tr('ai_plan')}</h3><ol>{rec.steps.map((s) => <li key={s.t.id}><span>{isAr() ? s.label : cn(catById[s.t.cat])}</span><a href={s.t.url} target="_blank" rel="noopener noreferrer" lang="en">{s.t.name}</a></li>)}</ol></div>}
                {rec.alts.length > 0 && <div className="eg-ai-alts"><h3>{tr('ai_alts')}</h3><Grid list={rec.alts.map((a) => a.t)} favs={favs} onFav={onFav} /></div>}
                <p className="eg-note">{tr('ai_note')}</p>
            </>)}
        </div>
    </div>;
}


function Grip() {
    return <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6" r="1.7" /><circle cx="15" cy="6" r="1.7" /><circle cx="9" cy="12" r="1.7" /><circle cx="15" cy="12" r="1.7" /><circle cx="9" cy="18" r="1.7" /><circle cx="15" cy="18" r="1.7" /></g></svg>;
}
function Chev({ dir = 'down' }: { dir?: 'down' | 'left' }) {
    return <svg className={'fv-chev is-' + dir} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d={dir === 'down' ? 'M6 9l6 6 6-6' : 'M15 6l-6 6 6 6'} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

type FavOrder = { cats: string[]; tools: Record<string, number[]> };
type Section = { cat: string; ids: number[] };
const toolById = Object.fromEntries(tools.map((t) => [t.id, t])) as Record<number, Tool>;
function buildSections(favs: number[], order: FavOrder): Section[] {
    const byCat: Record<string, number[]> = {};
    favs.forEach((id) => { const t = toolById[id]; if (t) t.cats.forEach((c) => { (byCat[c] = byCat[c] || []).push(id); }); });
    const have = Object.keys(byCat);
    const cs = [...order.cats.filter((c) => byCat[c]), ...have.filter((c) => !order.cats.includes(c))];
    return cs.map((c) => {
        const stored = (order.tools[c] || []).filter((id) => byCat[c].includes(id));
        const extra = byCat[c].filter((id) => !stored.includes(id)).reverse();
        return { cat: c, ids: [...extra, ...stored] };
    });
}
function pruneOrder(order: FavOrder, nf: number[]): FavOrder {
    const present = new Set(nf.flatMap((id) => toolById[id]?.cats || []));
    const cs = order.cats.filter((c) => present.has(c));
    const out: Record<string, number[]> = {};
    cs.forEach((c) => { out[c] = (order.tools[c] || []).filter((id) => nf.includes(id)); });
    return { cats: cs, tools: out };
}

function FavsPage({ sections, onCommit, onFav, undo, onUndo, note, go }: { sections: Section[]; onCommit: (s: Section[]) => void; onFav: (id: number) => void; undo: string | null; onUndo: () => void; note: string; go: (v: View) => void }) {
    const [edit, setEdit] = useState(false);
    const [closed, setClosed] = useState<string[]>([]);
    const [fq, setFq] = useState('');
    const [price, setPrice] = useState<Price>('all');
    const total = new Set(sections.flatMap((s) => s.ids)).size;
    const words = norm(fq.trim()).split(/\s+/).filter(Boolean);
    const filtering = words.length > 0 || price !== 'all';
    const canSort = edit && !filtering;
    const shown = sections.map((s) => ({ cat: s.cat, all: s.ids.length, ids: filtering ? s.ids.filter((id) => { const t = toolById[id]; return (price === 'all' || priceOf(t) === price) && scoreTool(sx(), t, fq) > 0; }) : s.ids })).filter((s) => s.ids.length > 0);
    const matches = new Set(shown.flatMap((s) => s.ids)).size;
    const favSet = useMemo(() => new Set(sections.flatMap((s) => s.ids)), [sections]);
    const setCat = (cat: string, ids: number[]) => onCommit(sections.map((s) => (s.cat === cat ? { cat, ids } : s)));
    const setCats = (order: string[]) => onCommit(order.map((c) => sections.find((s) => s.cat === c)!));
    const allClosed = shown.length > 0 && shown.every((s) => closed.includes(s.cat));
    const hasHidden = false;
    void hasHidden;
    return <section className={'eg-page fv-page' + (edit ? ' fv-edit' : '')}>
        <button type="button" className="eg-back" onClick={() => go({ page: 'home' })}>{tr('back_home')}</button>
        <div className="eg-cat-head"><span className="eg-cat-ico is-fav" aria-hidden="true"><Heart on /></span><div><h1>{tr('fav_title')}{isAr() && <> <small lang="en">My Favorites</small></>}</h1><p>{tr('fav_intro')}</p></div><span className="eg-count">{tr('n_tools', { n: total })}</span></div>
        {total === 0 ? <Empty title={tr('fav_empty')} text={tr('fav_empty_t')} action={tr('explore')} onAction={() => go({ page: 'home' })} /> : <>
            <div className="fv-bar">
                <label className="eg-search is-small"><SearchIcon /><input type="search" value={fq} onChange={(e) => setFq(e.target.value)} placeholder={tr('fav_search_ph')} aria-label={tr('fav_search_aria')} /></label>
                <div className="fv-actions">
                    <Controls price={price} setPrice={setPrice} sort="rel" setSort={() => {}} hideSort />
                    <ShareBtn ids={[...favSet]} />
                    <button type="button" className={'fv-pill' + (edit ? ' is-on' : '')} aria-pressed={edit} onClick={() => setEdit(!edit)}><Grip />{edit ? tr('done') : tr('edit')}</button>
                    <button type="button" className="fv-pill" onClick={() => setClosed(allClosed ? [] : shown.map((s) => s.cat))}><Chev dir="down" />{allClosed ? tr('expand_all') : tr('collapse_all')}</button>
                </div>
            </div>
            {edit && <p className="fv-hint" role="note">{filtering ? tr('hint_filter') : tr('hint_edit')}</p>}
            {undo && <div className="fv-undo" role="status"><span>{tr('undo_msg', { name: undo })}</span><button type="button" onClick={onUndo}>{tr('undo')}</button></div>}
            {filtering && <p className="eg-note" aria-live="polite">{tr('n_results_of', { m: matches, n: total })}</p>}
            {shown.length === 0 ? <Empty title={tr('no_result')} text={tr('no_match_fav')} action={tr('clear_search')} onAction={() => { setFq(''); setPrice('all'); }} /> :
            <Sortable ids={shown.map((s) => s.cat)} onChange={setCats} enabled={canSort} mode="list" className="fv-secs" ghostSel=".fv-sec-head" label={tr('lbl_cat')}>
                {(cat, sapi) => {
                    const c = catById[cat];
                    const s = shown.find((x) => x.cat === cat)!;
                    const shut = closed.includes(cat);
                    return <section className={'fv-sec' + (shut ? ' is-closed' : '')} style={{ '--h': hueOf(cat) } as React.CSSProperties}>
                        <div className="fv-sec-head">
                            {canSort && <button {...sapi.handle}><Grip /></button>}
                            <button type="button" className="fv-sec-tog" aria-expanded={!shut} onClick={() => setClosed(shut ? closed.filter((x) => x !== cat) : [...closed, cat])}>
                                <span className="eg-cat-ico" aria-hidden="true"><CatIcon id={cat} /></span>
                                <span className="fv-sec-t"><b>{cn(c)}</b>{isAr() && <small lang="en">{c.en}</small>}</span>
                                <span className="eg-cat-n">{filtering ? `${s.ids.length} / ${s.all}` : tr('n_tools', { n: s.ids.length })}</span>
                                <Chev dir="down" />
                            </button>
                        </div>
                        {!shut && <div className="fv-body"><Sortable ids={s.ids.map(String)} onChange={(n) => setCat(cat, n.map(Number))} enabled={canSort} mode="grid" as="ul" className="eg-grid" label={tr('lbl_tool')}>
                            {(sid, api) => <Card t={toolById[Number(sid)]} fav={favSet.has(Number(sid))} onFav={onFav} showCat={false} handle={canSort ? <button {...api.handle} className="fv-handle fv-card-handle"><Grip /></button> : null} />}
                        </Sortable></div>}
                    </section>;
                }}
            </Sortable>}
            {note && <p className="eg-note">{note}</p>}
        </>}
    </section>;
}

function CatsPage({ counts, go, ordered, hasProf, own, setOwn }: { counts: Record<string, number>; go: (v: View) => void; ordered: Cat[]; hasProf: boolean; own: boolean; setOwn: (v: boolean) => void }) {
    const [q, setQ] = useState('');
    const [by, setBy] = useState<'def' | 'most'>('def');
    const words = norm(q.trim()).split(/\s+/).filter(Boolean);
    let list = words.length ? searchList(ordered, q, (c) => c.ar + ' ' + c.en, (c) => c.desc || '', (c) => c.id) : ordered;
    if (by === 'most') list = [...list].sort((a, b) => counts[b.id] - counts[a.id]);
    const qn = list.length; useEffect(() => { if (!words.length) return; const id = window.setTimeout(() => emit('q', q.trim(), qn), 1500); return () => window.clearTimeout(id); }, [q, qn]);
    return <section className="eg-page fv-cats-page">
        <button type="button" className="eg-back" onClick={() => go({ page: 'home' })}>{tr('back_home')}</button>
        <div className="eg-cat-head"><span className="eg-cat-ico" aria-hidden="true"><CatIcon id="templates" /></span><div><h1>{tr('cats_title')}{isAr() && <> <small lang="en">Categories</small></>}</h1><p>{tr('cats_intro')}</p></div><span className="eg-count">{tr('n_cats', { n: cats.length })}</span></div>
        <div className="fv-bar">
            <label className="eg-search is-small"><SearchIcon /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('cats_search_ph')} aria-label={tr('cats_search_aria')} /></label>
            <div className="eg-seg" role="group" aria-label={tr('cats_sort_aria')}><button type="button" aria-pressed={by === 'def'} onClick={() => setBy('def')}>{tr('sort_def')}</button><button type="button" aria-pressed={by === 'most'} onClick={() => setBy('most')}>{tr('sort_most')}</button></div>
        </div>
        {hasProf && <div className="eg-seg eg-pf-own" role="group"><button type="button" aria-pressed={own} onClick={() => setOwn(true)}>{tr('pf_own')}</button><button type="button" aria-pressed={!own} onClick={() => setOwn(false)}>{tr('pf_def')}</button></div>}
        {q.trim() && <p className="eg-note" aria-live="polite">{tr('n_cats', { n: list.length })}</p>}
        {list.length === 0 ? <Empty title={tr('no_cat')} text={tr('no_cat_t')} action={tr('clear_search')} onAction={() => setQ('')} /> :
        <ul className="fv-ccs">{list.map((c) => <li key={c.id} style={{ '--h': hueOf(c.id) } as React.CSSProperties}>
            <button type="button" className="eg-cat fv-cc" onClick={() => go({ page: 'cat', id: c.id })}>
                <span className="fv-cc-top"><span className="eg-cat-ico" aria-hidden="true"><CatIcon id={c.id} /></span><span className="eg-cat-n">{tr('n_tools', { n: counts[c.id] })}</span></span>
                <span className="fv-cc-t"><b>{cn(c)}</b>{isAr() && <small lang="en">{c.en}</small>}</span>
                <span className="fv-cc-d">{cd(c)}</span>
                <span className="fv-cc-go">{tr('open_cat')} <Chev dir="left" /></span>
            </button>
        </li>)}</ul>}
    </section>;
}

function ProfsPicker({ sel, onSave, onSkip, popup, signedIn }: { sel: string[]; onSave: (v: string[]) => void; onSkip?: () => void; popup?: boolean; signedIn?: boolean }) {
    const [cur, setCur] = useState<string[]>(sel);
    const [pq, setPq] = useState(''); const nq = pq.trim().toLowerCase();
    const profAll = useMemo(() => Object.values(profById), []);
    const profHit = useMemo(() => new Set(nq ? searchList(profAll, pq, (p: any) => p.ar + ' ' + p.en, (p: any) => '', (p: any) => p.id).map((p: any) => p.id) : []), [pq]);
    const [open, setOpen] = useState<Record<string, boolean>>({});
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => { if (popup && ref.current) { const b = ref.current.querySelector('button'); (b as HTMLElement | null)?.focus({ preventScroll: true }); } }, [popup]);
    const tg = (id: string) => setCur((c) => (c.includes(id) ? c.filter((x) => x !== id) : id === AI_ONLY ? [AI_ONLY] : [...c.filter((x) => x !== AI_ONLY), id]));
    const inner = <>
        <h2 id="eg-pf-t">{popup ? tr('pf_title') : tr('pf_page_t')}</h2>
        <p>{popup ? tr('pf_sub') : tr('pf_page_s')}</p>
        <label className="eg-pf-search"><SearchIcon /><input type="search" value={pq} onChange={(e) => setPq(e.target.value)} placeholder={tr('pf_search')} aria-label={tr('pf_search')} /></label>
        <div className="eg-pf-sel" aria-live="polite"><b>{tr('pf_sel_t')} <span className="eg-count">{cur.length}</span></b>{cur.length === 0 ? <span className="eg-pf-selnone">{tr('pf_sel_none')}</span> : <ul>{cur.map((id) => <li key={id}><button type="button" className="eg-pf-chip is-on" onClick={() => tg(id)} aria-label={tr('pf_rm') + ' ' + (isAr() ? profById[id].ar : profById[id].en)}><span className="eg-pf-tick" aria-hidden="true">✓</span>{isAr() ? profById[id].ar : profById[id].en}<span aria-hidden="true">×</span></button></li>)}</ul>}</div>
        <div className="eg-pf-groups" role="group" aria-labelledby="eg-pf-t">
            {pgroups.map((g) => {
                const items = g.ids.map((id) => profById[id]).filter((p) => !nq || profHit.has(p.id));
                if (!items.length) return null;
                const isOpen = nq ? true : open[g.id] !== undefined ? open[g.id] : (g === pgroups[0] || g.ids.some((id) => cur.includes(id)));
                const n = g.ids.filter((id) => cur.includes(id)).length;
                return <section key={g.id} className="eg-pf-gcard"><button type="button" className="eg-pf-ghead" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [g.id]: !isOpen }))}><span className="eg-cat-ico" aria-hidden="true"><CatIcon id={g.icon} /></span><span className="eg-pf-gt">{isAr() ? g.ar : g.en}</span>{n > 0 && <span className="eg-pf-gn">{n}</span>}<span className="eg-count">{g.ids.length}</span><Chev dir="down" /></button>
                    {isOpen && <ul className="eg-pf-grid">{items.map((p) => <li key={p.id}><button type="button" className="eg-pf-chip" aria-pressed={cur.includes(p.id)} onClick={() => tg(p.id)}><span className="eg-pf-tick" aria-hidden="true">{cur.includes(p.id) ? '✓' : ''}</span>{isAr() ? p.ar : p.en}</button></li>)}</ul>}</section>;
            })}
            {nq && !pgroups.some((g) => g.ids.some((id) => profHit.has(id))) && <p className="eg-note">{tr('pf_nf')}</p>}
        </div>
        <div className="eg-pf-act">
            <button type="button" className="eg-wel-go" onClick={() => onSave(cur)}>{popup ? tr('pf_go') : tr('pf_save')}</button>
            {popup ? <button type="button" className="eg-link" onClick={onSkip}>{tr('pf_skip')}</button> : <button type="button" className="eg-link" onClick={() => { setCur([]); onSave([]); }}>{tr('pf_clear')}</button>}
        </div>
        {!popup && <p className="eg-note">{signedIn ? tr('pf_sync_u') : tr('pf_sync_g')}</p>}
    </>;
    if (popup) return <section className="eg-wel eg-pf-pop" ref={ref} role="dialog" aria-modal="true" aria-labelledby="eg-pf-t" onKeyDown={(e) => { if (e.key === 'Escape' && onSkip) onSkip(); }}><div className="eg-wel-card eg-pf-card">{inner}</div></section>;
    return <section className="eg-page eg-pf-page">{inner}</section>;
}

function Welcome({ show, onClose }: { show: boolean; onClose: () => void }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => { if (show && ref.current && typeof document !== 'undefined') { const b = ref.current.querySelector('button'); (b as HTMLElement | null)?.focus({ preventScroll: true }); } }, [show]);
    if (!show) return null;
    return <section className="eg-wel" ref={ref} role="region" aria-label={tr('wel_label')} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
        <div className="eg-wel-card">
            <button type="button" className="eg-wel-x" onClick={onClose} aria-label={tr('wel_close')}>×</button>
            <span className="eg-wel-hand" aria-hidden="true"><svg viewBox="0 0 24 24" width="42" height="42" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V10"/><path d="M10 10V4.5a1.5 1.5 0 0 1 3 0V10"/><path d="M13 10V5.5a1.5 1.5 0 0 1 3 0V11"/><path d="M16 11V8.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.6-2.8L3.5 14.6a1.6 1.6 0 0 1 2.5-2L7 13.5V11"/></svg></span>
            <h2>{tr('wel_title')} <Wordmark plain /></h2>
            <p><Rich text={ovText('welcome') || tr('wel_body')} /></p>
            <p className="eg-wel-end">{tr('wel_end')} <span aria-hidden="true" className="eg-wel-heart"><Heart on /></span></p>
            <button type="button" className="eg-wel-go" onClick={onClose}>{tr('wel_go')}</button>
        </div>
    </section>;
}

function ovText(k: 'about' | 'welcome'): string {
    const v = ovContent && ovContent[k];
    if (!v || typeof v !== 'object') return '';
    const t = isAr() ? v.ar : (v.en || v.ar);
    return typeof t === 'string' ? t.trim() : '';
}
function AboutOwner() {
    const photo: string = ovContent && typeof ovContent.owner_photo === 'string' ? ovContent.owner_photo : '';
    const about = ovText('about');
    return <section className="eg-about" dir="rtl" lang="ar" aria-labelledby="eg-about-t">
        <div className="eg-about-card">
            <img className="eg-about-ava" src={photo || 'owner-360.webp'} srcSet={photo ? undefined : 'owner-360.webp 360w, owner-720.webp 720w'} sizes="(max-width: 480px) 180px, 160px" alt="صورة يوسف عرفان، صاحب إنجزني (Graphic Designer)" width="160" height="160" loading="lazy" decoding="async" />
            <div className="eg-about-body">
                <h2 id="eg-about-t">مين وراء إنجزني؟</h2>
                <p>{about || <>أنا يوسف عرفان، مصمم جرافيك وصانع محتوى، وصاحب فكرة إنجزني. عملت الموقع علشان أجمع أهم الأدوات والمواقع في مكان واحد، سواء أدوات الذكاء الاصطناعي أو التصميم وصناعة المحتوى والتسويق وغيرها من المجالات، وأسهّل على أي حد الوصول للأداة اللي يحتاجها، وأوفر عليه وقت ومجهود البحث، علشان ينجز أسرع وأسهل.</>}</p>
            </div>
        </div>
    </section>;
}

function LangPicker({ lang, onPick, menu }: { lang: Lang; onPick: (l: Lang) => void; menu?: boolean }) {
    return <label className={'eg-lang ' + (menu ? 'eg-lang-menu' : 'eg-lang-nav')}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        <span className="eg-lang-sr">{tr('lang_label')}</span>
        <select value={lang} aria-label={tr('lang_label')} onChange={(e) => { const v = e.target.value; if (isLang(v)) onPick(v); }}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select>
    </label>;
}

export function App() {
    const acct = useAccount();
    const [storedLang, setStoredLang, savedLang] = usePref<string | null>('lang', null);
    const [autoLang] = useState<Lang>(() => detectLang());
    const lang: Lang = (isLang(storedLang) ? storedLang : null) ?? autoLang;
    setCurrentLang(lang);
    const pickLang = (l: Lang) => { if (savedLang.ready) setStoredLang(l); };
    useEffect(() => { if (typeof document !== 'undefined') { document.documentElement.lang = lang; document.documentElement.dir = dirOf(lang); } }, [lang]);
    const [favs, setFavs, saved] = usePref<number[]>('favs', []);
    const [recent, setRecent] = usePref<number[]>('recent', []);
    const [profSel, setProfSel, savedProf] = usePref<string[]>('profs', []);
    const [profSeen, setProfSeen] = usePref<boolean | null>('profsSeen', null);
    const [fyOrder, setFyOrder] = usePref<FyOrder>('fyorder', { cats: [], tools: {} });
    const rawSel = (Array.isArray(profSel) ? profSel : []).filter((x) => profById[x]);
    const psel = rawSel.filter((x) => x !== AI_ONLY);
    const aiOnly = psel.length === 0 && rawSel.includes(AI_ONLY);
    const hasProf = psel.length > 0 || aiOnly;
    const [ownOrder, setOwnOrder] = useState(true);
    const welPrefs = usePref<Wel>('wel', WEL0);
    const [session, setSession] = useState<'open' | 'closed'>(() => { try { const n = new Date(), d = n.getFullYear() + '-' + (n.getMonth() + 1) + '-' + n.getDate(); if (localStorage.getItem('eg_wel_day') === d) return 'closed'; localStorage.setItem('eg_wel_day', d); } catch { /* storage blocked: show it */ } return 'open'; });
    const closeWel = () => setSession('closed');
    const showWel = session === 'open';
    const [storedTheme, setStoredTheme, savedTheme] = usePref<'day' | 'night' | null>('theme', null);
    const [sysNight, setSysNight] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const [boot, setBoot] = useState(true);
    useEffect(() => { if (savedTheme.ready) setBoot(false); }, [savedTheme.ready]);
    useEffect(() => { const t = window.setTimeout(() => setBoot(false), 700); return () => window.clearTimeout(t); }, []);
    const recentRef = useRef<number[]>([]); recentRef.current = recent;
    useEffect(() => { const f = (e: Event) => { const id = (e as CustomEvent).detail as number; const cur = Array.isArray(recentRef.current) ? recentRef.current : []; setRecent([id, ...cur.filter((x) => x !== id)].slice(0, 12)); }; window.addEventListener('eg-open', f); return () => window.removeEventListener('eg-open', f); }, [setRecent]);
    const [menu, setMenu] = useState(false);
    useEffect(() => {
        if (!menu) return;
        const off = (e: Event) => { const t = e.target as Element | null; if (t && t.closest && (t.closest('.eg-mnav') || t.closest('.eg-menu-btn'))) return; setMenu(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(false); (document.querySelector('.eg-menu-btn') as HTMLElement | null)?.focus(); } };
        document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc);
        return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc); };
    }, [menu]);
    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return;
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        setSysNight(mq.matches);
        const f = (e: MediaQueryListEvent) => setSysNight(e.matches);
        if (mq.addEventListener) mq.addEventListener('change', f);
        return () => { if (mq.removeEventListener) mq.removeEventListener('change', f); };
    }, []);
    const theme: 'day' | 'night' = storedTheme ?? (sysNight ? 'night' : 'day');
    const setTheme = (n: 'day' | 'night') => { if (savedTheme.ready) setStoredTheme(n); };
    const flipTheme = () => { const a = appRef.current; if (a) { a.classList.add('no-tr'); window.setTimeout(() => a.classList.remove('no-tr'), 700); } setTheme(theme === 'night' ? 'day' : 'night'); };
    const [view, setView] = useState<View>(() => (typeof location !== 'undefined' ? hashToView(location.hash) : { page: 'home' }));
    const viewRef = useRef(view); viewRef.current = view;
    useEffect(() => { const h = viewToHash(view); if (location.hash !== h && !(view.page === 'home' && (location.hash === '' || location.hash === '#'))) { try { history.pushState(null, '', h); } catch { location.hash = h; } } }, [view]);
    useEffect(() => { const f = () => { const n = hashToView(location.hash); if (viewToHash(n) !== viewToHash(viewRef.current)) setView(n); else if ((n.page === 'paths' || n.page === 'path') && location.hash !== viewToHash(n)) { try { history.replaceState(null, '', viewToHash(n)); } catch { /* keep the old link */ } } }; window.addEventListener('hashchange', f); window.addEventListener('popstate', f); return () => { window.removeEventListener('hashchange', f); window.removeEventListener('popstate', f); }; }, []);
    const [q, setQ] = useState('');
    const [cq, setCq] = useState('');
    const [price, setPrice] = useState<Price>('all');
    const [sort, setSort] = useState<Sort>('rel');
    const [mode, setMode] = useState<'search' | 'ai'>('ai');
    const [order, setOrder, savedOrder] = usePref<FavOrder>('order', { cats: [], tools: {} });
    const [undo, setUndo] = useState<{ name: string; favs: number[]; order: FavOrder } | null>(null);
    const undoT = useRef<number>(0);
    useEffect(() => () => { if (undoT.current) window.clearTimeout(undoT.current); }, []);
    const toggle = (id: number) => {
        if (!saved.ready || !savedOrder.ready) return;
        if (favs.includes(id)) {
            const nf = favs.filter((x) => x !== id);
            setUndo({ name: toolById[id]?.name || '', favs, order });
            if (undoT.current) window.clearTimeout(undoT.current);
            undoT.current = window.setTimeout(() => setUndo(null), 8000);
            setFavs(nf); setOrder(pruneOrder(order, nf));
        } else { setFavs([...favs, id]); setUndo(null); emit('ft', 'fav_add'); }
    };
    const toggleRef = useRef(toggle); toggleRef.current = toggle;
    const stable = useCallback((id: number) => toggleRef.current(id), []);
    const doUndo = () => { if (!undo) return; setFavs(undo.favs); setOrder(undo.order); setUndo(null); };
    const ocats = useMemo(() => (ownOrder ? orderCats(cats, psel) : cats), [ownOrder, psel.join(',')]);
    const forYou = useMemo(() => toolsFor(tools, psel), [psel.join(',')]);
    const sections = useMemo(() => buildSections(favs, order && order.cats ? order : { cats: [], tools: {} }), [favs, order]);
    const commit = (secs: Section[]) => { if (!savedOrder.ready) return; setOrder({ cats: secs.map((s) => s.cat), tools: Object.fromEntries(secs.map((s) => [s.cat, s.ids])) }); };
    useEffect(() => { const ul = document.querySelector('.eg-side ul'); if (ul) ul.scrollLeft = 0; }, [view.page]);
    const go = (v: View) => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('eg-fx', { detail: { type: 'wave' } })); setView(v); setCq(''); setPrice('all'); setSort('rel'); if (v.page !== 'home') setQ(''); if (typeof document !== 'undefined') setTimeout(() => document.querySelector('.eg-nav')?.scrollIntoView({ block: 'start' }), 20); };
    useEffect(() => { if (typeof document !== 'undefined') document.title = 'إنجزني Engezny'; }, []);
    useEffect(() => { if (typeof document === 'undefined' || view.page === 'cpage') return; const b = viewBp(view.page); const c = b ? bpCfg(b) : null; document.title = (c && c.seoTitle) || 'إنجزني Engezny'; const m = document.querySelector('meta[name="description"]') as HTMLMetaElement | null; if (m && c && c.seoDesc) m.content = c.seoDesc; }, [view]);
    useEffect(() => { if (!acct.user && !acct.booting && view.page === 'settings') setView({ page: 'home' }); }, [acct.user, acct.booting, view.page]);
    const [outConf, setOutConf] = useState(false);
    const total = tools.length;
    const freeN = tools.filter((t) => t.free && !t.paid).length;
    const searching = mode === 'search' && (q.trim() !== '' || price !== 'all' || sort !== 'rel');
    const dq = useDeferredValue(q);
    const results = useMemo(() => run(tools, dq, price, sort), [dq, price, sort]);
    const top = tools.filter((t) => t.top).slice(0, 8);
    const fresh = tools.filter((t) => t.fresh).slice(-8).reverse();
    const counts = Object.fromEntries(cats.map((c) => [c.id, tools.filter((t) => t.cats.includes(c.id)).length]));

    const appRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = appRef.current;
        if (!el || typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        let raf = 0, mx = 0, my = 0, gx = window.innerWidth / 2, gy = window.innerHeight / 3, sy = 0, last = 0;
        const apply = () => { raf = 0; el.style.setProperty('--mx', mx.toFixed(3)); el.style.setProperty('--my', my.toFixed(3)); el.style.setProperty('--gx', gx.toFixed(0) + 'px'); el.style.setProperty('--gy', gy.toFixed(0) + 'px'); el.style.setProperty('--sy', sy.toFixed(3)); };
        const sched = () => { if (!raf) raf = requestAnimationFrame(apply); };
        const point = (x: number, y: number) => { mx = (x / window.innerWidth - 0.5) * 2; my = (y / window.innerHeight - 0.5) * 2; gx = x; gy = y; last = Date.now(); sched(); };
        const onMove = (e: PointerEvent) => { if (document.body.classList.contains('eg-nofx')) return; point(e.clientX, e.clientY); };
        const onTouch = (e: TouchEvent) => { const t = e.touches[0]; if (t) point(t.clientX, t.clientY); };
        const onScroll = () => { sy = Math.max(0, Math.min(6, window.scrollY / Math.max(1, window.innerHeight))); sched(); };
        const onTilt = (e: DeviceOrientationEvent) => { if (Date.now() - last < 1500 || e.gamma == null || e.beta == null) return; mx = Math.max(-1, Math.min(1, e.gamma / 35)); my = Math.max(-1, Math.min(1, (e.beta - 45) / 35)); sched(); };
        window.addEventListener('pointermove', onMove, { passive: true });
        window.addEventListener('touchstart', onTouch, { passive: true });
        window.addEventListener('touchmove', onTouch, { passive: true });
        window.addEventListener('scroll', onScroll, { passive: true });
        const DOE = (window as any).DeviceOrientationEvent;
        const tilt = !!DOE && typeof DOE.requestPermission !== 'function';
        if (tilt) window.addEventListener('deviceorientation', onTilt, { passive: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('touchstart', onTouch); window.removeEventListener('touchmove', onTouch); window.removeEventListener('scroll', onScroll); if (tilt) window.removeEventListener('deviceorientation', onTilt); if (raf) cancelAnimationFrame(raf); };
    }, []);

    const side = <aside className="eg-side" aria-label={tr('side_h')}>
        <h2 className="eg-side-h">{tr('side_h')}</h2>
        <ul>
            <li><button type="button" aria-current={view.page === 'home' ? 'page' : undefined} onClick={() => go({ page: 'home' })}><span className="eg-side-ico"><CatIcon id="templates" /></span><span className="eg-side-t">{tr('all_tools')}</span><b>{total}</b></button></li>
            {hasProf && <li className="eg-side-for" style={{ '--h': 252 } as React.CSSProperties}><button type="button" aria-current={view.page === 'foryou' ? 'page' : undefined} onClick={() => go({ page: 'foryou' })}><span className="eg-side-ico"><CatIcon id="ai" /></span><span className="eg-side-t">{tr('pf_for')}</span>{!aiOnly && <b>{forYou.length}</b>}</button></li>}
            {ocats.map((c) => <li key={c.id} style={{ '--h': hueOf(c.id) } as React.CSSProperties}><button type="button" aria-current={view.page === 'cat' && view.id === c.id ? 'page' : undefined} onClick={() => go({ page: 'cat', id: c.id })}><span className="eg-side-ico"><CatIcon id={c.id} /></span><span className="eg-side-t">{cn(c)}</span><b>{counts[c.id]}</b></button></li>)}
        </ul>
    </aside>;

    const navGo = (v: View) => { setMenu(false); go(v); };
    const nav = <header className="eg-nav">
        <button type="button" className="eg-brand" onClick={() => navGo({ page: 'home' })} aria-label={tr('home')}><Logo3D /><Wordmark /></button>
        <div className="eg-tools"><nav className="eg-links" aria-label={tr('nav_label')}>
            <button type="button" aria-current={view.page === 'home' ? 'page' : undefined} onClick={() => navGo({ page: 'home' })}>{tr('home')}</button>
            {!bpOff('cats') && <button type="button" aria-current={view.page === 'cats' || view.page === 'cat' ? 'page' : undefined} onClick={() => navGo({ page: 'cats' })}>{tr('cats')}</button>}
            {!bpOff('profs') && <button type="button" aria-current={view.page === 'profs' || view.page === 'foryou' ? 'page' : undefined} onClick={() => navGo({ page: hasProf ? 'foryou' : 'profs' })}>{tr('pf_nav')}</button>}
            {!bpOff('favs') && <button type="button" className="eg-favlink" aria-current={view.page === 'favs' ? 'page' : undefined} onClick={() => navGo({ page: 'favs' })}><Heart on={favs.length > 0} /><span>{tr('favs')}</span><b>{favs.length}</b></button>}
        </nav>
        {!bpOff('favs') && <button type="button" className="eg-favmini" aria-label={tr('fav_mini', { n: favs.length })} aria-current={view.page === 'favs' ? 'page' : undefined} onClick={() => navGo({ page: 'favs' })}><Heart on={favs.length > 0} /><b>{favs.length}</b></button>}
        <button type="button" className="eg-theme" onClick={flipTheme} aria-pressed={theme === 'night'} aria-label={theme === 'night' ? tr('theme_to_day') : tr('theme_to_night')} title={theme === 'night' ? tr('theme_day_t') : tr('theme_night_t')}><Sun /><Moon /></button>
        <LangPicker lang={lang} onPick={pickLang} />
        {acct.enabled && (acct.user ? <button type="button" className="eg-acct" aria-label={tr('n_acct')} title={acct.user.display} aria-current={view.page === 'settings' ? 'page' : undefined} onClick={() => navGo({ page: 'settings', tab: 'account' })}><Avatar user={acct.user} size={34} /></button>
            : !acct.booting && <button type="button" className="eg-loginbtn" onClick={() => navGo({ page: 'auth', mode: 'login' })}>{tr('n_login')}</button>)}
        <button type="button" className={'eg-menu-btn' + (menu ? ' is-open' : '')} aria-expanded={menu} aria-controls="eg-mnav" aria-label={menu ? tr('menu_close') : tr('menu_open')} onClick={() => setMenu(!menu)}><i /><i /><i /></button></div>
        {menu && <nav id="eg-mnav" className="eg-mnav" aria-label={tr('menu_label')}>
            <button type="button" aria-current={view.page === 'home' ? 'page' : undefined} onClick={() => navGo({ page: 'home' })}><span className="eg-side-ico"><CatIcon id="templates" /></span>{tr('home')}</button>
            {!bpOff('cats') && <button type="button" aria-current={view.page === 'cats' || view.page === 'cat' ? 'page' : undefined} onClick={() => navGo({ page: 'cats' })}><span className="eg-side-ico"><CatIcon id="icons" /></span>{tr('cats')}<b>{cats.length}</b></button>}
            {pathsList().length > 0 && <button type="button" aria-current={view.page === 'paths' || view.page === 'path' || view.page === 'course' ? 'page' : undefined} onClick={() => navGo({ page: 'paths' })}><span className="eg-side-ico"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON_PATH} /></svg></span>{tr('x_pth_title')}<b className="x-tag">{tr('b_new')}</b></button>}
            {stacksList().length > 0 && <button type="button" aria-current={view.page === 'stacks' || view.page === 'stack' ? 'page' : undefined} onClick={() => navGo({ page: 'stacks' })}><span className="eg-side-ico"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON_STK} /></svg></span>{tr('x_stk_title')}<b className="x-tag">{tr('b_new')}</b></button>}
            <button type="button" aria-current={view.page === 'newest' ? 'page' : undefined} onClick={() => navGo({ page: 'newest' })}><span className="eg-side-ico"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON_NEW} /></svg></span>{tr('x_new_title')}<b className="x-tag">{tr('b_new')}</b></button>
            <button type="button" aria-current={view.page === 'top' ? 'page' : undefined} onClick={() => navGo({ page: 'top' })}><span className="eg-side-ico"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON_TOP} /></svg></span>{tr('x_top_title')}<b className="x-tag">{tr('b_new')}</b></button>
            {!bpOff('favs') && <button type="button" aria-current={view.page === 'favs' ? 'page' : undefined} onClick={() => navGo({ page: 'favs' })}><span className="eg-side-ico is-fav"><Heart on={favs.length > 0} /></span>{tr('favs')}<b>{favs.length}</b></button>}
            <button type="button" onClick={() => { flipTheme(); }}><span className="eg-side-ico"><Sun /></span>{theme === 'night' ? tr('theme_day') : tr('theme_night')}</button>
            {acct.enabled && (acct.user ? <>
                <button type="button" aria-current={view.page === 'settings' ? 'page' : undefined} onClick={() => navGo({ page: 'settings', tab: 'account' })}><span className="eg-side-ico"><Avatar user={acct.user} size={24} /></span>{acct.user.display}</button>
                <button type="button" onClick={() => { setMenu(false); setOutConf(true); }}><span className="eg-side-ico">⎋</span>{tr('a_logout')}</button></>
                : !acct.booting && <button type="button" onClick={() => navGo({ page: 'auth', mode: 'login' })}><span className="eg-side-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg></span>{tr('n_login')} / {tr('a_signup')}</button>)}
            <LangPicker lang={lang} onPick={pickLang} menu />
        </nav>}
    </header>;

    let body: React.ReactNode;
    const vbp = viewBp(view.page);
    if (vbp && bpOff(vbp)) {
        body = <section className="eg-page"><button type="button" className="eg-back" onClick={() => go({ page: 'home' })}>{tr('back_home')}</button><p className="eg-note">{isAr() ? 'الصفحة دي مش متاحة حاليًا.' : 'This page is not available right now.'}</p></section>;
    } else if (view.page === 'cat') {
        const c = catById[view.id];
        const list = run(tools, cq, price, sort, c.id);
        body = <section className="eg-page" style={{ '--h': hueOf(c.id) } as React.CSSProperties}>
            <button type="button" className="eg-back" onClick={() => go({ page: 'cats' })}>{tr('back_cats')}</button>
            <div className="eg-cat-head"><span className="eg-cat-ico" aria-hidden="true"><CatIcon id={c.id} /></span><div><h1>{cn(c)}{isAr() && <> <small lang="en">{c.en}</small></>}</h1><p>{cd(c)}</p></div><span className="eg-count">{tr('n_tools', { n: counts[c.id] })}</span></div>
            <label className="eg-search is-small"><SearchIcon /><input type="search" value={cq} onChange={(e) => setCq(e.target.value)} placeholder={tr('in_cat_ph', { c: cn(c) })} aria-label={tr('in_cat_aria', { c: cn(c) })} /></label>
            <Controls price={price} setPrice={setPrice} sort={sort} setSort={setSort} />
            {list.length === 0 ? <Empty title={tr('no_result')} text={tr('no_result_cat')} action={tr('clear_filters')} onAction={() => { setCq(''); setPrice('all'); setSort('rel'); }} /> : <ChunkGrid list={list} favs={favs} onFav={stable} showCat={false} />}
        </section>;
    } else if (view.page === 'auth') {
        body = <AuthPage mode={view.mode} go={(m) => setView({ page: 'auth', mode: m })} done={() => go({ page: 'home' })} />;
    } else if (view.page === 'settings') {
        body = <SettingsPage tab={view.tab} setTab={(t) => setView({ page: 'settings', tab: t })} lang={lang} pickLang={pickLang} theme={theme} setTheme={setTheme} welPrefs={welPrefs} />;
        if (acct.user) body = <>{body}<div className="eg-page"><button type="button" className="eg-btn is-ghost" onClick={() => setOutConf(true)}>{tr('a_logout')}</button></div></>;
    } else if (view.page === 'cats') {
        body = <CatsPage counts={counts} go={go} ordered={ocats} hasProf={psel.length > 0} own={ownOrder} setOwn={setOwnOrder} />;
    } else if (view.page === 'profs') {
        body = <ProfsPicker key={rawSel.join(',')} sel={aiOnly ? [AI_ONLY] : psel} signedIn={!!acct.user} onSave={(v) => { if (savedProf.ready) { setProfSel(v); setProfSeen(true); go({ page: v.length ? 'foryou' : 'home' }); } }} />;
    } else if (view.page === 'foryou') {
        body = <section className="eg-page"><button type="button" className="eg-back" onClick={() => go({ page: 'home' })}>{tr('back_home')}</button><div className="eg-block-head"><h1>{tr('pf_for')}{!aiOnly && <> <span className="eg-count">{forYou.length}</span></>}</h1><button type="button" className="eg-link" onClick={() => go({ page: 'profs' })}>{tr('pf_nav')}</button></div>{aiOnly ? <Empty title={tr('pf_ai_t')} text={tr('pf_ai_d')} action={tr('pf_ai_go')} onAction={() => go({ page: 'cat', id: 'ai' })} /> : forYou.length === 0 ? <Empty title={tr('pf_none')} text={tr('pf_cta')} action={tr('pf_nav')} onAction={() => go({ page: 'profs' })} /> : <ForYouGroups list={forYou} psel={psel} favs={favs} onFav={stable} order={fyOrder} setOrder={setFyOrder} />}</section>;
    } else if (view.page === 'cpage') {
        body = <CustomPage id={view.id} onBack={() => go({ page: 'home' })} backLabel={tr('back_home')} />;
    } else if (view.page === 'prompt') {
        body = <PromptPage onBack={() => go({ page: 'home' })} />;
    } else if (view.page === 'alt') {
        body = <AltPage id={view.id} onBack={() => { if (history.length > 1) history.back(); else go({ page: 'home' }); }} render={(list) => <Grid list={list} favs={favs} onFav={stable} />} />;
    } else if (view.page === 'sfav') {
        body = <SharedFavPage code={view.code} have={favs} onBack={() => go({ page: 'home' })} onAdd={(ids) => setFavs([...favs, ...ids.filter((i) => !favs.includes(i))])} render={(list) => <Grid list={list} favs={favs} onFav={stable} />} />;
    } else if (view.page === 'top') {
        body = <TopPage onBack={() => go({ page: 'home' })} render={(list, extra) => <Grid list={list} favs={favs} onFav={stable} extra={extra} />} />;
    } else if (view.page === 'paths') {
        body = <PathsPage onBack={() => go({ page: 'home' })} open={(id) => go({ page: 'path', id })} openCourse={(id) => go({ page: 'course', id })} />;
    } else if (view.page === 'course') {
        body = <CoursePage k={view.id} onBack={() => go({ page: 'paths' })} openSkill={(id) => go({ page: 'path', id })} />;
    } else if (view.page === 'path') {
        body = <PathPage id={view.id} openCourse={(id) => go({ page: 'course', id })} onBack={() => go({ page: 'paths' })} render={(list) => <Grid list={list} favs={favs} onFav={stable} />} />;
    } else if (view.page === 'stacks') {
        body = <StacksPage onBack={() => go({ page: 'home' })} open={(id) => go({ page: 'stack', id })} />;
    } else if (view.page === 'stack') {
        body = <StackPage id={view.id} onBack={() => go({ page: 'stacks' })} render={(list) => <Grid list={list} favs={favs} onFav={stable} />} />;
    } else if (view.page === 'newest') {
        body = <NewPage onBack={() => go({ page: 'home' })} render={(list, extra) => <Grid list={list} favs={favs} onFav={stable} extra={extra} />} />;
    } else if (view.page === 'favs') {
        body = <FavsPage sections={sections} onCommit={commit} onFav={stable} undo={undo ? undo.name : null} onUndo={doUndo} note={saved.message || savedOrder.message || ''} go={go} />;
    } else {
        body = <>
            <EntryRow go={go} hasNew={newSplit().week.length > 0} />
            <section className="eg-hero">
                <span className="eg-pill">{tr('hero_pill')}</span>
                <h1>{tr('hero_title')}</h1>
                <p>{tr('hero_sub')}</p>
                {promptOn() && <button type="button" className="pg-cta eg-b-prompt" aria-label={promptShortcutText().t + ". " + promptShortcutText().d} onClick={() => go({ page: 'prompt' })}><span className="pg-cta-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8L12 2Zm7 11 .9 2.6L22.5 16.5l-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9L19 13ZM6 14l.7 2 2 .7-2 .7L6 19.5l-.7-2-2-.7 2-.7.7-2Z" fill="currentColor"/></svg></span><span className="pg-cta-t"><b>{promptShortcutText().t}</b><small>{promptShortcutText().d}</small></span><span className="pg-cta-go" aria-hidden="true">{isAr() ? 'افتح الأداة' : 'Open tool'}<i>{isAr() ? '←' : '→'}</i></span></button>}
                <div className="eg-modehint" role="note"><b>{tr('mh_title')}</b><span><em>{tr('mh_ai')}</em> {tr('mh_ai_t')}</span><span><em>{tr('mh_search')}</em> {tr('mh_search_t')}</span><span className="eg-modehint-sub">{tr('mh_sub')}</span></div>
                <div className="eg-seg eg-mode" role="group" aria-label={tr('mode_aria')}><button type="button" aria-pressed={mode === 'search'} onClick={() => setMode('search')}>{tr('mode_search')}</button><button type="button" aria-pressed={mode === 'ai'} onClick={() => setMode('ai')}>{tr('mode_ai')}</button></div>
                {mode === 'ai' ? <Assistant favs={favs} onFav={stable} /> : <>
                <label className="eg-search"><SearchIcon /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('search_ph')} aria-label={tr('search_aria')} /></label>
                <div className="eg-suggest" aria-label={tr('suggest_aria')}><span>{tr('ai_try')}</span>{SUGGEST.map(([l, v]) => <button key={l} type="button" onClick={() => setQ(v)} lang="en">{l}</button>)}</div>
                </>}
                <ul className="eg-stats"><li><b>{total}</b><span>{tr('st_tools')}</span></li><li><b>{cats.length}</b><span>{tr('st_cats')}</span></li><li><b>{freeN}</b><span>{tr('st_free')}</span></li></ul>
            </section>
            {!searching && Array.isArray(recent) && recent.filter((id) => toolById[id]).length > 0 && <section className="eg-block eg-b-recent"><div className="eg-block-head"><h2>{tr('h_recent')}</h2></div><Grid list={recent.filter((id) => toolById[id]).slice(0, 8).map((id) => toolById[id])} favs={favs} onFav={stable} /></section>}
            {searching ? <section className="eg-block">
                <div className="eg-block-head"><h2>{tr('results')} <span className="eg-count">{results.length}</span></h2><button type="button" className="eg-link" onClick={() => { setQ(''); setPrice('all'); setSort('rel'); }}>{tr('clear')}</button></div>
                <Controls price={price} setPrice={setPrice} sort={sort} setSort={setSort} />
                {results.length === 0 ? <Empty title={tr('no_result')} text={tr('no_result_home')} action={tr('clear_search')} onAction={() => { setQ(''); setPrice('all'); setSort('rel'); }} /> : <ChunkGrid list={results} favs={favs} onFav={stable} />}
            </section> : <>
                <section className="eg-block eg-pf-home">{psel.length > 0 ? <><div className="eg-block-head"><h2>{tr('pf_for')}</h2><button type="button" className="eg-link" onClick={() => go({ page: 'foryou' })}>{tr('pf_all')} ({forYou.length})</button></div><Grid list={forYou.slice(0, 8)} favs={favs} onFav={stable} /></> : aiOnly ? <button type="button" className="eg-cat fv-cta" style={{ '--h': 252 } as React.CSSProperties} onClick={() => go({ page: 'cat', id: 'ai' })}><span className="fv-cc-t"><b>{tr('pf_ai_go')}</b></span><span className="fv-cc-d">{tr('pf_ai_d')}</span></button> : <button type="button" className="eg-cat fv-cta" style={{ '--h': 160 } as React.CSSProperties} onClick={() => go({ page: 'profs' })}><span className="fv-cc-t"><b>{tr('pf_nav')}</b></span><span className="fv-cc-d">{tr('pf_cta')}</span></button>}</section>
                <section className="eg-block eg-b-top"><div className="eg-block-head"><h2>{tr('top_used')}</h2></div>
                    <Grid list={top} favs={favs} onFav={stable} /></section>
                <AdSlot name="home" />
                <section className="eg-block eg-b-fresh"><div className="eg-block-head"><h2>{tr('fresh')}</h2></div><Grid list={fresh} favs={favs} onFav={stable} /></section>
                {!bpOff('cats') && <section className="eg-block eg-b-cta"><button type="button" className="eg-cat fv-cta" style={{ '--h': 252 } as React.CSSProperties} onClick={() => go({ page: 'cats' })}><span className="eg-cat-ico" aria-hidden="true"><CatIcon id="templates" /></span><span className="eg-cat-text"><b>{tr('cats_cta')}</b><small>{tr('cats_cta_s', { n: cats.length })}</small></span><Chev dir="left" /></button></section>}
            </>}
        </>;
    }
    return <FileCard lang={lang} dir={dirOf(lang)}>
        <div className={'eg-app' + (boot ? ' is-boot' : '')} ref={appRef} data-theme={theme} data-lang={lang} dir={dirOf(lang)} lang={lang}>
            <Backdrop />
            {nav}
            <FxToast />
            <SyncStrip />
            <MergeDialog />
            {outConf && <Confirm title={tr('a_logout')} text={tr('a_logout')} ok={tr('a_logout')} onOk={async () => { setOutConf(false); await acct.logout(); go({ page: 'home' }); }} onCancel={() => setOutConf(false)} />}
            <Welcome show={showWel} onClose={closeWel} />
            {!showWel && view.page === 'home' && savedProf.ready && !acct.booting && profSeen !== true && !hasProf && <ProfsPicker popup sel={[]} signedIn={!!acct.user} onSave={(v) => { setProfSel(v); setProfSeen(true); }} onSkip={() => setProfSeen(true)} />}
            <Egg /><div className="eg-shell">{side}<main><VisitorBanner onSignup={() => go({ page: 'auth', mode: 'signup' })} />{view.page === 'home' && <GreetCard wel={welPrefs[0]} profs={aiOnly ? [AI_ONLY] : psel} />}<div className="fv-pg" key={view.page + (view.page === 'cat' ? view.id : '')}>{body}</div></main></div>
            {view.page === 'home' && <AboutOwner />}
            <Comments user={acct.user} />
            <AdSlot name="bottom" />
            <footer className="eg-foot"><b><Wordmark plain /></b><button type="button" className="eg-link eg-wel-again" onClick={() => { setSession('open'); setTimeout(() => document.querySelector('.eg-wel')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 30); }}>{tr('wel_again')}</button><span>{tr('footer')}</span></footer>
            <BackToTop />
        </div>
    </FileCard>;
}
