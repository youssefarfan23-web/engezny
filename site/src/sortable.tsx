import { tr } from './i18n';
import React, { useLayoutEffect, useRef, useState } from 'react';

export type SortApi = { handle: React.HTMLAttributes<HTMLButtonElement> & { 'data-handle': string; type: 'button' }; dragging: boolean };
type Props = {
    ids: string[];
    onChange: (ids: string[]) => void;
    enabled: boolean;
    mode: 'grid' | 'list';
    as?: 'ul' | 'div';
    className?: string;
    ghostSel?: string;
    label: string;
    children: (id: string, api: SortApi) => React.ReactElement;
};

const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ');

export function Sortable({ ids, onChange, enabled, mode, as = 'div', className, ghostSel, label, children }: Props) {
    const ref = useRef<HTMLElement | null>(null);
    const idsRef = useRef(ids);
    idsRef.current = ids;
    const rects = useRef(new Map<string, DOMRect>());
    const focusId = useRef<string | null>(null);
    const [drag, setDrag] = useState<string | null>(null);

    const kids = () => Array.from(ref.current ? ref.current.children : []).filter((el) => (el as HTMLElement).hasAttribute('data-fid')) as HTMLElement[];
    const snap = () => { rects.current.clear(); kids().forEach((el) => rects.current.set(el.getAttribute('data-fid')!, el.getBoundingClientRect())); };

    useLayoutEffect(() => {
        const list = kids();
        if (focusId.current) {
            const el = list.find((k) => k.getAttribute('data-fid') === focusId.current);
            const h = el && (el.querySelector('[data-handle]') as HTMLElement | null);
            if (h) h.focus({ preventScroll: false });
            focusId.current = null;
        }
        if (!rects.current.size) return;
        const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        list.forEach((el) => {
            const o = rects.current.get(el.getAttribute('data-fid')!);
            if (!o || reduce) return;
            const n = el.getBoundingClientRect();
            const dx = o.left - n.left, dy = o.top - n.top;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
            el.style.transition = 'none';
            el.style.transform = `translate(${dx}px, ${dy}px)`;
            void el.offsetWidth;
            el.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)';
            el.style.transform = 'translate(0, 0)';
            window.setTimeout(() => { el.style.transition = ''; el.style.transform = ''; }, 340);
        });
        rects.current.clear();
    }, [ids.join('|')]);

    const reorder = (id: string, to: number) => {
        const cur = idsRef.current;
        const from = cur.indexOf(id);
        if (from < 0 || to < 0 || to >= cur.length || to === from) return false;
        snap();
        const next = cur.slice();
        next.splice(from, 1);
        next.splice(to, 0, id);
        idsRef.current = next;
        onChange(next);
        return true;
    };

    const start = (id: string, e: React.PointerEvent<HTMLButtonElement>) => {
        if (!enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
        e.preventDefault();
        const root = ref.current;
        if (!root) return;
        const el = kids().find((k) => k.getAttribute('data-fid') === id);
        if (!el) return;
        const app = (root.closest('.eg-app') as HTMLElement) || document.body;
        const src = (ghostSel ? (el.querySelector(ghostSel) as HTMLElement | null) : null) || el;
        const sr = src.getBoundingClientRect();
        const offX = e.clientX - sr.left, offY = e.clientY - sr.top;
        const ghost = src.cloneNode(true) as HTMLElement;
        ghost.removeAttribute('data-fid');
        ghost.querySelectorAll('[data-handle]').forEach((n) => n.removeAttribute('data-handle'));
        ghost.classList.add('fv-ghost');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.style.width = sr.width + 'px';
        ghost.style.height = sr.height + 'px';
        ghost.style.left = '0px'; ghost.style.top = '0px'; ghost.style.willChange = 'translate';
        const place = (cx_: number, cy_: number) => {
            const ar = app.getBoundingClientRect();
            ghost.style.translate = `${Math.round(cx_ - ar.left - offX)}px ${Math.round(cy_ - ar.top - offY)}px`;
        };
        app.appendChild(ghost);
        app.classList.add('fv-dragging'); document.body.classList.add('eg-nofx');
        place(e.clientX, e.clientY);
        setDrag(id);
        let px = e.clientX, py = e.clientY, raf = 0;
        let cache: { k: HTMLElement; fid: string; r: DOMRect }[] = [];
        let cacheY = 0, dirty = true;
        const measure = () => { cache = kids().map((k) => ({ k, fid: k.getAttribute('data-fid')!, r: k.getBoundingClientRect() })); cacheY = window.scrollY; dirty = false; };
        const hit = () => {
            if (dirty) measure();
            const dy = cacheY - window.scrollY;
            const cur = idsRef.current;
            const from = cur.indexOf(id);
            for (const c of cache) {
                if (c.fid === id) continue;
                const r = c.r;
                const top = r.top + dy, bottom = r.bottom + dy;
                if (px < r.left || px > r.right || py < top || py > bottom) continue;
                const idx = cur.indexOf(c.fid);
                if (mode === 'list') {
                    const mid = (top + bottom) / 2;
                    if (idx > from && py < mid) continue;
                    if (idx < from && py > mid) continue;
                }
                if (idx !== from) { reorder(id, idx); dirty = true; }
                break;
            }
        };
        const loop = () => {
            raf = 0;
            const vh = window.innerHeight;
            const tall = window.self !== window.top && vh >= document.documentElement.scrollHeight - 4;
            if (!tall) {
                if (py < 70) window.scrollBy(0, -Math.ceil((70 - py) / 5));
                else if (py > vh - 70) window.scrollBy(0, Math.ceil((py - (vh - 70)) / 5));
                else return;
                place(px, py);
                hit();
                raf = requestAnimationFrame(loop);
            }
        };
        const move = (ev: PointerEvent) => {
            px = ev.clientX; py = ev.clientY;
            place(px, py);
            hit();
            if (!raf) raf = requestAnimationFrame(loop);
        };
        const end = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
            if (raf) cancelAnimationFrame(raf);
            ghost.remove();
            app.classList.remove('fv-dragging'); if (!document.querySelector('.fv-edit')) document.body.classList.remove('eg-nofx');
            setDrag(null);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);
    };

    const key = (id: string, e: React.KeyboardEvent<HTMLButtonElement>) => {
        if (!enabled) return;
        const fwd = e.key === 'ArrowDown' || (mode === 'grid' && e.key === 'ArrowLeft');
        const back = e.key === 'ArrowUp' || (mode === 'grid' && e.key === 'ArrowRight');
        if (!fwd && !back) return;
        e.preventDefault();
        const i = idsRef.current.indexOf(id);
        focusId.current = id;
        if (!reorder(id, i + (fwd ? 1 : -1))) focusId.current = null;
    };

    const Tag = as as 'div';
    return <Tag ref={ref as React.Ref<HTMLDivElement>} className={cx(className, drag && 'is-sorting')}>
        {ids.map((id) => {
            const node = children(id, {
                dragging: drag === id,
                handle: {
                    type: 'button',
                    'data-handle': '1',
                    className: 'fv-handle',
                    title: tr('drag_title'),
                    'aria-label': tr('drag_aria', { label }),
                    onPointerDown: (e) => start(id, e),
                    onKeyDown: (e) => key(id, e),
                },
            });
            return React.cloneElement(node, { key: id, 'data-fid': id, className: cx((node.props as { className?: string }).className, drag === id && 'is-dragging') } as Record<string, unknown>);
        })}
    </Tag>;
}
