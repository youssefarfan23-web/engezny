import { tr } from './i18n';
import React, { useEffect, useRef, useState } from 'react';

const HUES = [228, 252, 268, 285, 196, 210, 180];
type Part = { x: number; y: number; vx: number; vy: number; bx: number; by: number; r: number; z: number; hi: number; ph: number; f: number; glow: boolean; cyc: boolean; att: boolean; on: boolean };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; h: number; s: number; star: boolean };
type Shape = { k: number; x: number; y: number; s: number; rot: number; vr: number; vx: number; vy: number; z: number; h: number; ph: number; follow: boolean; ox: number; oy: number };
type Rip = { x: number; y: number; t: number; h: number; big: number };
type Trail = { x: number; y: number; t: number };

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const toast = (text: string, x: number, y: number) => window.dispatchEvent(new CustomEvent('eg-toast', { detail: { text, x, y } }));

function sprite(h: number) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `hsla(${h},95%,72%,.85)`);
    r.addColorStop(0.35, `hsla(${h},95%,66%,.28)`);
    r.addColorStop(1, `hsla(${h},95%,66%,0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return c;
}

function engine(cv: HTMLCanvasElement): () => void {
    const host = cv.parentElement as HTMLElement;
    const app = (host.closest('.eg-app') as HTMLElement) || host;
    const ctx = cv.getContext('2d');
    if (!ctx) return () => {};
    { const c: any = ctx; const arc0 = c.arc.bind(c); c.arc = (x: number, y: number, r: number, a: number, b: number, d?: boolean) => arc0(x, y, Math.max(0, r), a, b, d); const rg0 = c.createRadialGradient.bind(c); c.createRadialGradient = (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => rg0(x0, y0, Math.max(0, r0), x1, y1, Math.max(0, r1)); }
    const mq = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;
    const nav = navigator as any;
    const root = document.documentElement;
    const setTier = (t: string, why: string) => { root.dataset.perf = t; root.dataset.perfWhy = why; };
    const coarse = mq('(hover: none)') || mq('(pointer: coarse)');
    // ---- adaptive performance: full / reduced / off ----
    let forced = ''; try { const m = /[?&]perf=(auto|full|reduced|off)\b/.exec(location.search); if (m) localStorage.setItem('eg-perf', m[1]); forced = localStorage.getItem('eg-perf') || ''; } catch { /* storage blocked */ }
    const cores = nav.hardwareConcurrency || 8, mem = nav.deviceMemory || 0, cn = nav.connection || {};
    const smallScr = window.innerWidth <= 700;
    let sessTier = ''; try { sessTier = sessionStorage.getItem('eg-perf-tier') || ''; } catch { /* ignore */ }
    let tier = 'full', why = 'auto';
    if (mq('(prefers-reduced-motion: reduce)')) { tier = 'off'; why = 'reduced-motion'; }
    else if (cn.saveData) { tier = 'off'; why = 'save-data'; }
    else if (cores <= 2 || (mem && mem <= 1)) { tier = 'reduced'; why = 'low-cpu-mem'; }
    else if ((coarse || smallScr) && (cores <= 4 || (mem && mem <= 4))) { tier = 'reduced'; why = 'weak-mobile'; }
    else if (/(^|-)2g$|3g/.test(cn.effectiveType || '')) { tier = 'reduced'; why = 'slow-net'; }
    if (forced && forced !== 'auto') { tier = forced; why = 'forced'; }
    else if (sessTier && (sessTier === 'off' || (sessTier === 'reduced' && tier === 'full'))) { tier = sessTier; why = 'fps-earlier'; }
    const demote = (to: string, w: string) => { tier = to; setTier(to, w); try { sessionStorage.setItem('eg-perf-tier', to); } catch { /* ignore */ } };
    setTier(tier, why);
    try { nav.getBattery?.().then((bt: any) => { const chk = () => { if (!forced && tier === 'full' && !bt.charging && bt.level <= 0.2) demote('reduced', 'battery-low'); }; chk(); bt.addEventListener('levelchange', chk); bt.addEventListener('chargingchange', chk); }).catch(() => {}); } catch { /* unsupported */ }
    if (tier === 'off') return () => {};
    const weak = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4;
    const q = (weak || tier === 'reduced') ? 0.6 : 1;
    const lites = Array.from(host.querySelectorAll<HTMLElement>('.eg-lite'));
    const sprites = HUES.map(sprite);
    const colors = HUES.map((h) => `hsl(${h} 80% 56%)`);
    const ncolors = HUES.map((h) => `hsl(${h} 90% 74%)`);

    let W = 1, H = 1, S = 1, L0 = 0, T0 = 0;
    let parts: Part[] = [], shapes: Shape[] = [], sparks: Spark[] = [], rips: Rip[] = [], trail: Trail[] = [];
    let level = tier === 'reduced' ? 3 : (coarse || window.innerWidth <= 700) ? 2 : 0, ema = 16, slow = 0, frames = 0, rema = 16, rlast = 0, rframes = 0;
    let mx = 0, my = 0, cx = 0, cy = 0, lastMove = -1e9, down = false, hasPtr = false;
    let gh = 255, ghT = 255, lastTgt: Element | null = null;
    let smx = 0, smy = 0, tmx = 0, tmy = 0, ssy = 0, scrollV = 0, lastSY = 0;
    let dirty = false, evTarget: Element | null = null;
    let raf = 0, dead = false;

    const wantP = () => {
        const n = Math.round((W * H) / (coarse ? 14000 : 9000) * q);
        const cap = (coarse ? 100 : W < 1000 ? 160 : 280) * q;
        return clamp(n, 30, Math.round(cap)) * [1, 0.7, 0.5, 0.4][level];
    };
    const wantS = () => Math.round(clamp((W * H) / 90000, 6, coarse ? 8 : W < 1000 ? 10 : 15) * (level >= 2 ? 0.5 : 1));
    const mkPart = (): Part => {
        const z = rnd(0.3, 1), a = rnd(0, 6.283), sp = rnd(0.1, 0.42) * (0.4 + z);
        const big = Math.random() < 0.1;
        return { x: rnd(0, W), y: rnd(0, H), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, bx: Math.cos(a) * sp, by: Math.sin(a) * sp, r: (big ? rnd(2.2, 3.4) : rnd(0.7, 2.1)) * (0.6 + z * 0.7), z, hi: Math.floor(Math.random() * HUES.length), ph: rnd(0, 6.283), f: rnd(0.0006, 0.0016), glow: Math.random() < 0.22, cyc: Math.random() < 0.35, att: Math.random() < 0.2, on: true };
    };
    const mkShape = (): Shape => {
        let x = 0, y = 0;
        for (let i = 0; i < 25; i++) { x = rnd(0.04, 0.96) * W; y = rnd(0.02, 0.98) * H; if (shapes.every((s) => Math.hypot(s.x - x, s.y - y) > Math.min(180, W * 0.28))) break; }
        const z = rnd(0.4, 1.4), a = rnd(0, 6.283), sp = rnd(0.05, 0.2);
        return { k: Math.floor(Math.random() * 6), x, y, s: rnd(14, 34) * (0.7 + z * 0.4), rot: rnd(0, 6.283), vr: rnd(-0.004, 0.004), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z, h: HUES[Math.floor(Math.random() * HUES.length)], ph: rnd(0, 6.283), follow: Math.random() < 0.35, ox: 0, oy: 0 };
    };
    const rebuild = () => {
        const np = Math.round(wantP()), ns = wantS();
        while (parts.length < np) parts.push(mkPart());
        if (parts.length > np) parts.length = np;
        while (shapes.length < ns) shapes.push(mkShape());
        if (shapes.length > ns) shapes.length = ns;
    };
    const resize = () => {
        const r = host.getBoundingClientRect();
        const nw = Math.max(1, r.width), nh = Math.max(1, r.height);
        L0 = r.left; T0 = r.top;
        if (Math.abs(nw - W) < 2 && Math.abs(nh - H) < 2 && cv.width > 1) return;
        const kx = nw / W, ky = nh / H;
        if (parts.length) { parts.forEach((p) => { p.x *= kx; p.y *= ky; }); shapes.forEach((s) => { s.x *= kx; s.y *= ky; }); }
        W = nw; H = nh;
        S = Math.min(window.devicePixelRatio || 1, 2);
        while (W * H * S * S > 3.2e6 && S > 0.5) S *= 0.85;
        cv.width = Math.round(W * S); cv.height = Math.round(H * S);
        ctx.setTransform(S, 0, 0, S, 0, 0);
        rebuild();
    };

    const burst = (x: number, y: number, n: number, h: number, o: { star?: number; speed?: number; spread?: number } = {}) => {
        for (let i = 0; i < n && sparks.length < 220; i++) {
            const a = rnd(0, 6.283), sp = rnd(0.8, 3.4) * (o.speed || 1);
            sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rnd(40, 85), h: h + rnd(-(o.spread || 30), o.spread || 30), s: rnd(2, 5), star: Math.random() < (o.star ?? 0.4) });
        }
    };
    const ripple = (x: number, y: number, big = 1) => { rips.push({ x, y, t: performance.now(), h: gh, big }); if (rips.length > 8) rips.shift(); };
    const impulse = (x: number, y: number, R: number, force: number) => {
        for (const p of parts) { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy); if (d < R && d > 0.1) { const k = (1 - d / R) * force; p.vx += (dx / d) * k; p.vy += (dy / d) * k; } }
        for (const s of shapes) { const d = Math.hypot(s.x - x, s.y - y); if (d < R * 1.3) s.vr += (Math.random() < 0.5 ? -1 : 1) * (1 - d / (R * 1.3)) * 0.05; }
    };

    const hueAt = (t: Element | null) => {
        if (!t || !t.closest) return 255;
        if (t.closest('.eg-wel-card')) return 270;
        const el = t.closest('.eg-card,.eg-cat,.eg-side li,.eg-cat-head') as HTMLElement | null;
        if (el) { const v = parseFloat(getComputedStyle(el).getPropertyValue('--h')); if (!isNaN(v)) return v; }
        if (t.closest('.eg-ai')) return 262;
        return 255;
    };
    const setPtr = (clientX: number, clientY: number, t: EventTarget | null, drag: boolean, type: string) => {
        mx = clientX - L0; my = clientY - T0; cx = clientX; cy = clientY; hasPtr = true; lastMove = performance.now();
        evTarget = t as Element; dirty = true;
        if (t !== lastTgt) { lastTgt = t as Element; ghT = hueAt(t as Element); }
        const last = trail[trail.length - 1];
        if ((type === 'mouse' || drag) && (!last || Math.hypot(last.x - mx, last.y - my) > 6)) { trail.push({ x: mx, y: my, t: lastMove }); if (trail.length > 28) trail.shift(); }
        tmx = clamp(mx / W - 0.5, -0.5, 0.5) * 2;
        tmy = clamp((clientY / Math.max(1, window.innerHeight)) - 0.5, -0.5, 0.5) * 2;
    };
    const onMove = (e: PointerEvent) => document.body.classList.contains('eg-nofx') || setPtr(e.clientX, e.clientY, e.target, down || e.pointerType === 'touch', e.pointerType);
    const onTouch = (e: TouchEvent) => { const t = e.touches[0]; if (t) setPtr(t.clientX, t.clientY, e.target, true, 'touch'); };
    let tapTimer = 0, c3: number[] = [], brand: number[] = [], statN: { el: Element | null; t: number[] } = { el: null, t: [] };
    const onDown = (e: PointerEvent) => {
        down = true;
        setPtr(e.clientX, e.clientY, e.target, true, e.pointerType);
        const x = e.clientX - L0, y = e.clientY - T0;
        ripple(x, y, 1);
        impulse(x, y, coarse ? 170 : 230, coarse ? 5 : 7);
        burst(x, y, coarse ? 7 : 9, gh, { speed: 0.9 });
        const card = (e.target as Element).closest?.('.eg-card') as HTMLElement | null;
        if (card) {
            const r = card.getBoundingClientRect();
            card.style.setProperty('--rpx', e.clientX - r.left + 'px'); card.style.setProperty('--rpy', e.clientY - r.top + 'px');
            card.classList.remove('is-tap'); void card.offsetWidth; card.classList.add('is-tap');
            window.clearTimeout(tapTimer); tapTimer = window.setTimeout(() => card.classList.remove('is-tap'), 700);
        }
        const now = performance.now();
        const t = e.target as Element;
        const plain = !t.closest('button,a,input,textarea,label,.eg-card,.eg-side,.eg-nav,.eg-cat,.eg-wel');
        if (plain) {
            c3 = c3.filter((v) => now - v < 700); c3.push(now);
            if (c3.length >= 3) { c3 = []; for (let i = 0; i < 3; i++) window.setTimeout(() => ripple(x, y, 1.6 + i * 0.5), i * 140); const n = 44; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; sparks.push({ x, y, vx: Math.cos(a) * 3.2, vy: Math.sin(a) * 3.2, life: 0, max: 80, h: HUES[i % HUES.length], s: 3, star: i % 3 === 0 }); } impulse(x, y, 400, 10); toast('✨', e.clientX, e.clientY); }
        }
    };
    const onUp = () => { down = false; };
    const onClick = (e: MouseEvent) => {
        const t = e.target as Element, now = performance.now();
        if (!t.closest) return;
        const x = e.clientX - L0, y = e.clientY - T0;
        if (t.closest('.eg-brand')) {
            brand = brand.filter((v) => now - v < 2500); brand.push(now);
            if (brand.length >= 5) {
                brand = [];
                for (let k = 0; k < 6; k++) window.setTimeout(() => { if (dead) return; const vh = Math.min(H, window.innerHeight); for (let j = 0; j < 12; j++) burst(rnd(0.05, 0.95) * W, rnd(0.05, 0.95) * vh, 1, HUES[(k + j) % HUES.length], { speed: 0.6, star: 0.7 }); ripple(rnd(0.2, 0.8) * W, rnd(0.1, 0.8) * vh, 1.4); }, k * 260);
                toast(tr('toast1'), e.clientX, e.clientY);
            }
        }
        if (t.closest('.eg-wel-hand')) { burst(x, y, 34, 270, { star: 0.7, speed: 1.2, spread: 60 }); ripple(x, y, 1.3); toast(tr('toast2'), e.clientX, e.clientY); }
        const st = t.closest('.eg-stats li');
        if (st) {
            if (statN.el !== st) statN = { el: st, t: [] };
            statN.t = statN.t.filter((v) => now - v < 1200); statN.t.push(now);
            if (statN.t.length >= 3) { statN.t = []; burst(x, y, 30, 200, { star: 0.6, speed: 1.1 }); toast(tr('toast3'), e.clientX, e.clientY); }
        }
        if (t.closest('.eg-fav')) burst(x, y, 12, 335, { star: 0.2, speed: 0.8, spread: 12 });
        else if (t.closest('.eg-card')) burst(x, y, 6, gh, { star: 0.6, speed: 0.7 });
    };
    const onLeave = () => { hasPtr = false; dirty = true; evTarget = null; };
    const onScroll = () => { const y = window.scrollY || 0; scrollV += y - lastSY; lastSY = y; };
    const onFx = (e: Event) => {
        const d = (e as CustomEvent).detail || {};
        if (d.type === 'wave') {
            const vh = Math.min(H, window.innerHeight);
            ripple(W / 2, vh * 0.28, 2.2); window.setTimeout(() => ripple(W / 2, vh * 0.28, 1.5), 160);
            for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; sparks.push({ x: W / 2, y: vh * 0.28, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, life: 0, max: 70, h: HUES[i % HUES.length], s: 3, star: i % 2 === 0 }); }
            impulse(W / 2, vh * 0.28, 420, 6);
            window.setTimeout(scan, 120);
        }
    };

    // scroll reveal: soft sparkle + underline sweep as sections arrive
    const seen = new WeakSet<Element>();
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => {
        for (const e of es) {
            if (!e.isIntersecting || e.target.classList.contains('eg-in')) continue;
            e.target.classList.add('eg-in');
            const r = e.target.getBoundingClientRect();
            if (sparks.length < 90) burst(r.right - L0 - 40, r.top - T0 + 24, 6, gh, { speed: 0.6, star: 0.8 });
        }
    }, { threshold: 0.12 }) : null;
    function scan() { if (!io) return; app.querySelectorAll('.eg-block,.eg-cat-head,.eg-hero').forEach((el) => { if (!seen.has(el)) { seen.add(el); io.observe(el); } }); }
    let mo: MutationObserver | null = null, moT = 0;
    const mainEl = app.querySelector('main');
    if (mainEl && typeof MutationObserver !== 'undefined') { mo = new MutationObserver(() => { window.clearTimeout(moT); moT = window.setTimeout(scan, 80); }); mo.observe(mainEl, { childList: true }); }
    scan();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
    ro?.observe(host);
    window.addEventListener('resize', resize);

    // card tilt + magnetic buttons
    let curCard: HTMLElement | null = null, magEls: HTMLElement[] = [], magAt = 0;
    const mag = new WeakMap<HTMLElement, { x: number; y: number }>();
    const resetCard = (c: HTMLElement | null) => { if (c) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); c.style.setProperty('--o', '0'); } };
    const cardTick = () => {
        if (!dirty) return; dirty = false;
        if (coarse) return;
        const c = evTarget && evTarget.closest ? (evTarget.closest('.eg-card') as HTMLElement | null) : null;
        if (c !== curCard) { resetCard(curCard); curCard = c; }
        if (c && hasPtr) {
            const r = c.getBoundingClientRect();
            const px = clamp((cx - r.left) / r.width, 0, 1), py = clamp((cy - r.top) / r.height, 0, 1);
            c.style.setProperty('--px', (px * 100).toFixed(1) + '%'); c.style.setProperty('--py', (py * 100).toFixed(1) + '%');
            c.style.setProperty('--rx', ((0.5 - py) * 9).toFixed(2) + 'deg'); c.style.setProperty('--ry', ((px - 0.5) * 9).toFixed(2) + 'deg'); c.style.setProperty('--o', '1');
        } else if (!hasPtr) resetCard(curCard);
    };
    const magTick = (now: number) => {
        if (coarse) return;
        if (now - magAt > 1500) { magAt = now; magEls = Array.from(app.querySelectorAll<HTMLElement>('.eg-btn,.eg-wel-go,.eg-brand,.eg-links button,.eg-mode button,.eg-seg button')); }
        for (const el of magEls) {
            if (!el.isConnected) continue;
            let m = mag.get(el); if (!m) { m = { x: 0, y: 0 }; mag.set(el, m); }
            let tx = 0, ty = 0;
            if (hasPtr && now - lastMove < 1500) {
                const r = el.getBoundingClientRect(), ex = r.left + r.width / 2, ey = r.top + r.height / 2;
                const dx = cx - ex, dy = cy - ey, d = Math.hypot(dx, dy), reach = Math.max(r.width, r.height) * 0.5 + 56;
                if (d < reach) { const k = 1 - d / reach; tx = clamp(dx * 0.28 * k, -8, 8); ty = clamp(dy * 0.28 * k, -6, 6); }
            }
            if (Math.abs(tx - m.x) > 0.02 || Math.abs(ty - m.y) > 0.02) { m.x += (tx - m.x) * 0.2; m.y += (ty - m.y) * 0.2; el.style.translate = Math.abs(m.x) < 0.05 && Math.abs(m.y) < 0.05 ? '' : `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`; }
        }
    };

    // drawing helpers
    const star = (x: number, y: number, s: number) => { ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s); ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill(); };
    const rrect = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
    const drawShape = (s: Shape, t: number, px: number, py: number) => {
        const x = s.x + s.ox + px * s.z * 22, y = s.y + s.oy + py * s.z * 22, r = s.s;
        const a = (0.3 + 0.2 * s.z) * (0.75 + 0.25 * Math.sin(t * 0.0008 + s.ph));
        ctx.save(); ctx.translate(x, y); ctx.rotate(s.rot); ctx.globalAlpha = a;
        const c = `hsl(${s.h} 85% 60%)`;
        ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 1.5;
        if (s.k === 0) { ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.stroke(); ctx.globalAlpha = a * 0.25; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.stroke(); }
        else if (s.k === 1) { rrect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4, 4); ctx.stroke(); }
        else if (s.k === 2) {
            const v: number[][] = []; const ca = Math.cos(t * 0.0006 + s.ph), sa = Math.sin(t * 0.0006 + s.ph), cb = Math.cos(0.6), sb = Math.sin(0.6);
            for (let i = 0; i < 8; i++) { let X = (i & 1 ? 1 : -1) * r * 0.6, Y = (i & 2 ? 1 : -1) * r * 0.6, Z = (i & 4 ? 1 : -1) * r * 0.6; const X2 = X * ca + Z * sa, Z2 = -X * sa + Z * ca; const Y2 = Y * cb - Z2 * sb; v.push([X2, Y2]); }
            ctx.beginPath(); for (const [i, j] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) { ctx.moveTo(v[i][0], v[i][1]); ctx.lineTo(v[j][0], v[j][1]); } ctx.stroke();
            ctx.globalAlpha = a * 0.12; ctx.beginPath(); ctx.moveTo(v[0][0], v[0][1]); ctx.lineTo(v[1][0], v[1][1]); ctx.lineTo(v[3][0], v[3][1]); ctx.lineTo(v[2][0], v[2][1]); ctx.fill();
        }
        else if (s.k === 3) { ctx.globalAlpha = a * 1.5; ctx.fillStyle = '#fff'; ctx.shadowColor = c; ctx.shadowBlur = 10; star(0, 0, r * (0.5 + 0.2 * Math.sin(t * 0.002 + s.ph))); ctx.shadowBlur = 0; }
        else if (s.k === 4) {
            const g = ctx.createLinearGradient(-r, -r, r, r); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(1, `hsla(${s.h},90%,75%,.18)`);
            rrect(-r * 0.8, -r * 0.6, r * 1.6, r * 1.2, 9); ctx.globalAlpha = Math.min(0.7, a * 1.7); ctx.fillStyle = g; ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.2; ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.35); ctx.lineTo(-r * 0.1, -r * 0.35); ctx.stroke();
        }
        else {
            ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(-r, r * 0.5); ctx.quadraticCurveTo(0, -r * 1.2, r, r * 0.5); ctx.stroke(); ctx.setLineDash([]);
            ctx.globalAlpha = a * 1.3; ctx.fillStyle = '#fff'; for (const [X, Y] of [[-r, r * 0.5], [r, r * 0.5]]) { ctx.fillRect(X - 3, Y - 3, 6, 6); ctx.strokeRect(X - 3, Y - 3, 6, 6); }
            ctx.beginPath(); ctx.arc(0, -r * 0.35, 3, 0, 6.283); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
    };

    let last = 0, ghApplied = -1;
    const stopLoop = () => { cancelAnimationFrame(raf); raf = 0; };
    const minGap = (coarse || window.innerWidth <= 700) ? 30 : 0;
    const loop = (ts: number) => {
        if (dead) return;
        raf = requestAnimationFrame(loop);
        if (document.hidden || document.body.classList.contains('eg-nofx')) { last = 0; return; }
        // live FPS meter on raw frame gaps (not on throttled draws): below ~35 fps for ~1.5 s steps the quality down
        { const rd = rlast ? Math.min(100, ts - rlast) : 16.7; rlast = ts; if (ts > 4000 && ++rframes > 30) { rema = rema * 0.93 + rd * 0.07; if (rema > 28 && ++slow > (rema > 45 ? 25 : 90) && !forced) { const bad = rema > 45; slow = 0; rema = 16; rframes = 0; if (level < 3 && !bad) { level++; rebuild(); } else if (tier === 'full') { demote('reduced', 'fps-low'); rebuild(); } else if (tier === 'reduced') { demote('off', 'fps-low'); stopLoop(); } } else if (rema <= 28 && slow > 0) slow--; } }
        if (last && ts - last < minGap) return;
        const dtms = last ? Math.min(60, ts - last) : 16.7; last = ts;
        const dt = dtms / 16.67;
        frames++;

        const idle = ts - lastMove > 2500 || !hasPtr;
        smx += (tmx - smx) * 0.06 * dt; smy += (tmy - smy) * 0.06 * dt;
        scrollV *= Math.pow(0.9, dt);
        const sy = clamp((window.scrollY || 0) / Math.max(1, window.innerHeight), 0, 6);
        ssy += (sy - ssy) * 0.08 * dt;
        host.style.setProperty('--mx', smx.toFixed(3)); host.style.setProperty('--my', smy.toFixed(3)); host.style.setProperty('--sy', ssy.toFixed(3));
        const dh = ((ghT - gh + 540) % 360) - 180; gh += dh * 0.08 * dt;
        if (Math.abs(gh - ghApplied) > 0.6) { ghApplied = gh; host.style.setProperty('--gh', ((gh + 360) % 360).toFixed(1)); }
        cardTick(); magTick(ts);

        // aurora lights follow pointer, or wander on their own
        const vh = Math.min(H, window.innerHeight || H);
        lites.forEach((el, i) => {
            const size = el.offsetWidth || 400;
            const wx = W * (0.5 + (i ? -0.32 : 0.32) * Math.sin(ts / (i ? 9000 : 7000) + ssy * 0.8)), wy = vh * (0.3 + 0.18 * Math.cos(ts / (i ? 6500 : 8500))) + ssy * 30;
            const tx = idle ? wx : mx + (i ? 90 : -60), ty = idle ? wy : my + (i ? -70 : 50);
            const lerp = (i ? 0.025 : 0.05) * dt;
            const st = (el as any)._p || ((el as any)._p = { x: wx, y: wy });
            st.x += (tx - st.x) * lerp; st.y += (ty - st.y) * lerp;
            el.style.transform = `translate3d(${(st.x - size / 2).toFixed(1)}px, ${(st.y - size / 2).toFixed(1)}px, 0)`;
        });

        ctx.setTransform(S, 0, 0, S, 0, 0);
        ctx.clearRect(0, 0, W, H);
        const px = smx, py = smy;

        // floating shapes (behind particles)
        if (level < 3 || shapes.length) {
            for (const s of shapes) {
                s.x += s.vx * dt * s.z; s.y += s.vy * dt * s.z; s.rot += s.vr * dt; s.vr += (0.0015 * Math.sign(s.vr || 1) - s.vr) * 0.01 * dt;
                s.y -= scrollV * 0.04 * s.z;
                if (s.x < -60) s.x = W + 60; else if (s.x > W + 60) s.x = -60;
                if (s.y < -60) s.y = H + 60; else if (s.y > H + 60) s.y = -60;
                let tx = 0, ty = 0;
                if (!idle) { const dx = mx - s.x, dy = my - s.y, d = Math.hypot(dx, dy); if (s.follow && d < 420) { tx = clamp(dx * 0.07, -36, 36); ty = clamp(dy * 0.07, -36, 36); } else if (d < 130) { tx = -dx / (d + 1) * (130 - d) * 0.5; ty = -dy / (d + 1) * (130 - d) * 0.5; } }
                s.ox += (tx - s.ox) * 0.06 * dt; s.oy += (ty - s.oy) * 0.06 * dt;
                drawShape(s, ts, px, py);
            }
        }

        // particles
        const R = coarse ? 120 : 160, R2 = R * R;
        for (const p of parts) {
            if (!idle) {
                const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
                if (d2 < R2 * (p.att ? 1.9 : 1) && d2 > 1) {
                    const d = Math.sqrt(d2), k = 1 - d / (R * (p.att ? 1.38 : 1)), sgn = down || p.att ? -1 : 1;
                    p.vx += (dx / d) * k * k * 0.9 * sgn * dt; p.vy += (dy / d) * k * k * 0.9 * sgn * dt;
                }
            }
            p.vx += (p.bx - p.vx) * 0.02 * dt; p.vy += (p.by - p.vy) * 0.02 * dt;
            p.x += p.vx * dt * (0.5 + p.z); p.y += p.vy * dt * (0.5 + p.z) - scrollV * 0.12 * p.z;
            if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
            if (p.y < -10) p.y = H + 10; else if (p.y > H + 10) p.y = -10;
        }
        const night = app.dataset.theme === 'night';
        const n = parts.length;
        const base = (p: Part) => {
            const tw = Math.sin(ts * p.f + p.ph);
            if (p.cyc) { if (tw > 0) p.on = true; else if (tw < -0.92 && p.on) { p.on = false; p.x = rnd(0, W); p.y = rnd(0, H); } return (0.25 + 0.6 * p.z) * Math.max(0, tw); }
            return (0.25 + 0.6 * p.z) * (0.65 + 0.35 * tw);
        };
        const al: number[] = new Array(n);
        for (let i = 0; i < n; i++) al[i] = base(parts[i]);

        if (level < 3) {
            const Ld = coarse ? 92 : 118, Ld2 = Ld * Ld;
            const bk: number[][] = [[], [], [], []];
            for (let i = 0; i < n; i++) {
                const a = parts[i]; if (al[i] < 0.12) continue;
                for (let j = i + 1; j < n; j++) {
                    const b = parts[j]; const dx = a.x - b.x; if (dx > Ld || dx < -Ld) continue; const dy = a.y - b.y; const d2 = dx * dx + dy * dy;
                    if (d2 < Ld2 && al[j] > 0.12) bk[Math.min(3, Math.floor((1 - Math.sqrt(d2) / Ld) * 4))].push(a.x, a.y, b.x, b.y);
                }
            }
            ctx.lineWidth = 0.8; ctx.strokeStyle = night ? 'rgb(176,168,255)' : 'rgb(104,92,226)';
            const ba = [0.08, 0.16, 0.26, 0.38];
            for (let k = 0; k < 4; k++) { const arr = bk[k]; if (!arr.length) continue; ctx.globalAlpha = ba[k]; ctx.beginPath(); for (let m = 0; m < arr.length; m += 4) { ctx.moveTo(arr[m], arr[m + 1]); ctx.lineTo(arr[m + 2], arr[m + 3]); } ctx.stroke(); }
            if (!idle) {
                const Rm = coarse ? 130 : 170; ctx.strokeStyle = `hsl(${gh} 85% 58%)`; ctx.lineWidth = 0.9;
                for (let i = 0; i < n; i++) { const p = parts[i]; const d = Math.hypot(p.x - mx, p.y - my); if (d < Rm && al[i] > 0.12) { ctx.globalAlpha = (1 - d / Rm) * 0.5; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mx, my); ctx.stroke(); } }
            }
        }
        for (let i = 0; i < n; i++) {
            const p = parts[i], a = al[i]; if (a < 0.03) continue;
            const x = p.x + px * p.z * 14, y = p.y + py * p.z * 14;
            if (p.glow && level < 2) { const g = p.r * 7; ctx.globalAlpha = Math.min(1, a * 1.1); ctx.drawImage(sprites[p.hi], x - g, y - g, g * 2, g * 2); }
            ctx.globalAlpha = Math.min(1, a * 1.25); ctx.fillStyle = (night ? ncolors : colors)[p.hi]; ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.283); ctx.fill();
        }

        // cursor trail
        if (trail.length > 1 && level < 3) {
            ctx.lineCap = 'round'; ctx.strokeStyle = `hsl(${gh} 90% 60%)`;
            for (let i = 1; i < trail.length; i++) { const k = 1 - (ts - trail[i].t) / 520; if (k <= 0) continue; ctx.globalAlpha = k * 0.4; ctx.lineWidth = 1 + 3 * k; ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y); ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke(); }
            ctx.lineCap = 'butt';
            while (trail.length && ts - trail[0].t > 520) trail.shift();
        }

        // ripples
        for (let i = rips.length - 1; i >= 0; i--) {
            const r = rips[i], k = (ts - r.t) / (900 * Math.max(1, r.big * 0.8));
            if (k >= 1) { rips.splice(i, 1); continue; }
            const e = 1 - Math.pow(1 - k, 3), rad = e * (coarse ? 150 : 190) * r.big;
            ctx.lineWidth = 2; ctx.strokeStyle = `hsl(${r.h} 90% 62%)`; ctx.globalAlpha = Math.pow(1 - k, 1.5) * 0.55; ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 6.283); ctx.stroke();
            ctx.lineWidth = 1; ctx.globalAlpha = Math.pow(1 - k, 2) * 0.35; ctx.beginPath(); ctx.arc(r.x, r.y, rad * 0.68, 0, 6.283); ctx.stroke();
            const g = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, rad); g.addColorStop(0, `hsla(${r.h},95%,70%,0)`); g.addColorStop(1, `hsla(${r.h},95%,70%,.16)`); ctx.globalAlpha = 1 - k; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 6.283); ctx.fill();
        }

        // sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i]; s.life += dt; if (s.life >= s.max) { sparks.splice(i, 1); continue; }
            const k = 1 - s.life / s.max; s.x += s.vx * dt; s.y += s.vy * dt; const f = Math.pow(0.95, dt); s.vx *= f; s.vy *= f; s.vy += 0.015 * dt;
            ctx.globalAlpha = Math.min(1, k * 1.4); ctx.fillStyle = `hsl(${s.h} 90% 62%)`;
            if (s.star) { star(s.x, s.y, s.s * (0.5 + k * 0.7) * 1.4); } else { ctx.beginPath(); ctx.arc(s.x, s.y, s.s * 0.5 * (0.4 + k), 0, 6.283); ctx.fill(); }
        }
        ctx.globalAlpha = 1;
    };

    resize();
    lastSY = window.scrollY || 0;
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    window.addEventListener('click', onClick, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('eg-fx', onFx);
    document.documentElement.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);
    raf = requestAnimationFrame(loop);
    const onVis = () => {
        if (document.hidden) { stopLoop(); root.dataset.paused = '1'; }
        else { delete root.dataset.paused; if (!raf && !dead && tier !== 'off') { last = 0; rlast = 0; rframes = 0; slow = 0; raf = requestAnimationFrame(loop); } }
    };
    document.addEventListener('visibilitychange', onVis);
    if (document.hidden) onVis();
    return () => {
        document.removeEventListener('visibilitychange', onVis);
        dead = true; cancelAnimationFrame(raf);
        window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp);
        window.removeEventListener('touchmove', onTouch); window.removeEventListener('click', onClick); window.removeEventListener('scroll', onScroll); window.removeEventListener('eg-fx', onFx);
        window.removeEventListener('resize', resize); window.removeEventListener('blur', onLeave); document.documentElement.removeEventListener('mouseleave', onLeave);
        ro?.disconnect(); io?.disconnect(); mo?.disconnect(); window.clearTimeout(moT); window.clearTimeout(tapTimer);
        magEls.forEach((el) => { el.style.translate = ''; });
    };
}

export function FxLayer() {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => (ref.current ? engine(ref.current) : undefined), []);
    return <>
        <i className="eg-aur a1" /><i className="eg-aur a2" /><i className="eg-aur a3" />
        <i className="eg-lite l1" /><i className="eg-lite l2" />
        <canvas ref={ref} className="eg-fx" aria-hidden="true" />
    </>;
}

export function FxToast() {
    const [t, setT] = useState<{ text: string; x: number; y: number; id: number } | null>(null);
    useEffect(() => {
        let timer = 0;
        const on = (e: Event) => {
            const d = (e as CustomEvent).detail;
            const app = document.querySelector('.eg-app');
            const r = app ? app.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth };
            setT({ text: d.text, x: clamp(d.x - r.left, 110, Math.max(110, r.width - 110)), y: d.y - r.top, id: Date.now() });
            window.clearTimeout(timer); timer = window.setTimeout(() => setT(null), 2600);
        };
        window.addEventListener('eg-toast', on);
        return () => { window.removeEventListener('eg-toast', on); window.clearTimeout(timer); };
    }, []);
    return <div className="eg-toast-wrap" role="status" aria-live="polite">{t && <div key={t.id} className="eg-toast" style={{ left: t.x, top: t.y }}>{t.text}</div>}</div>;
}
