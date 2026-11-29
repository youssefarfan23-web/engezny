import { cats, tools, type Tool, type Cat } from './tools';
import { profs, pgroups, profById, type Prof } from './profs';

type Row = { id: string | number; hidden?: boolean; builtin?: boolean; [k: string]: any };
export type Overlay = { ok?: boolean; v?: number; tools?: Row[]; cats?: Row[]; profs?: Row[]; content?: Record<string, any> };
const KEY = 'engezny.overlay.v1';
export let content: Record<string, any> = {};

export function readCached(): Overlay | null { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return null; } }
export function writeCached(o: Overlay) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* full or blocked */ } }
const cfgUrl = (): string => (typeof window !== 'undefined' && (window as any).ENGEZNY_CONFIG?.CONTENT_URL) || '';

/** Fetch the admin-managed changes. Never throws: on any problem the built-in data is used as is. */
export async function fetchOverlay(ms: number): Promise<Overlay | null> {
  const u = cfgUrl(); if (!u) return null;
  try { if (!sessionStorage.getItem('engezny.hit')) { sessionStorage.setItem('engezny.hit', '1'); fetch(u + '/api/hit', { method: 'POST', keepalive: true }).catch(() => {}); } } catch { /* blocked storage: skip counting */ }
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(u + '/api/public', { signal: ctl.signal }); const j = await r.json(); return j && j.ok ? j : null; } catch { return null; } finally { clearTimeout(t); }
}

const s = (v: unknown, max = 800) => (typeof v === 'string' ? v.slice(0, max) : undefined);

/** Merge the changes into the built-in arrays in place. Must run before the app module builds its lookup tables. */
export function applyOverlay(o: Overlay | null) {
  if (!o) return;
  try {
    content = o.content || {};
    // categories
    const catIds = new Set(cats.map((c) => c.id)); const hiddenCats = new Set<string>();
    for (const r of o.cats || []) {
      const id = String(r.id); const i = cats.findIndex((c) => c.id === id);
      if (r.hidden) { if (i >= 0) { cats.splice(i, 1); catIds.delete(id); hiddenCats.add(id); } continue; }
      if (i >= 0) { const c = cats[i]; if (s(r.ar)) c.ar = s(r.ar)!; if (s(r.en)) c.en = s(r.en)!; if (s(r.desc) !== undefined) c.desc = s(r.desc)!; if (typeof r.hue === 'number') c.hue = r.hue; if (typeof r.icon === 'string' && /^[a-z0-9_-]{1,30}$/.test(r.icon)) c.icon = r.icon; }
      else if (!r.builtin && s(r.ar) && s(r.en)) { cats.push({ id, ar: s(r.ar)!, en: s(r.en)!, desc: s(r.desc) || '', hue: typeof r.hue === 'number' ? r.hue : 0, icon: typeof r.icon === 'string' && /^[a-z0-9_-]{1,30}$/.test(r.icon) ? r.icon : undefined } as Cat); catIds.add(id); }
    }
    { const ordOf = new Map<string, number>(); for (const r of o.cats || []) if (typeof r.ord === 'number' && r.ord > 0 && !r.hidden) ordOf.set(String(r.id), r.ord); if (ordOf.size) { const base = new Map(cats.map((c, i) => [c.id, i])); cats.sort((a, b) => (ordOf.get(a.id) ?? 1e6 + base.get(a.id)!) - (ordOf.get(b.id) ?? 1e6 + base.get(b.id)!)); } }
    // tools
    const hiddenTools = new Set<number>();
    for (const r of o.tools || []) {
      const id = Number(r.id); const i = tools.findIndex((t) => t.id === id);
      if (r.hidden) { if (i >= 0) tools.splice(i, 1); hiddenTools.add(id); continue; }
      let t: Tool | undefined = i >= 0 ? tools[i] : undefined;
      if (!t) { if (r.builtin || !s(r.name) || !s(r.url) || !s(r.cat)) continue; t = { id, name: '', url: '', free: false, desc: '', cat: String(r.cat), cats: [String(r.cat)], kw: '', top: false, fresh: true } as Tool; tools.push(t); }
      if (s(r.name)) t.name = s(r.name)!; if (s(r.url)) t.url = s(r.url)!; if (s(r.desc) !== undefined) t.desc = s(r.desc)!; if (s(r.kw) !== undefined) t.kw = s(r.kw)!;
      if (typeof r.free === 'boolean') t.free = r.free; if (typeof r.paid === 'boolean') t.paid = r.paid; if (typeof r.top === 'boolean') t.top = r.top; if (typeof r.fresh === 'boolean') t.fresh = r.fresh;
      if (s(r.added)) t.added = s(r.added); if (s(r.logo, 250000)) t.logo = s(r.logo, 250000); if (Array.isArray(r.profs)) t.profs = r.profs.map(String);
      if (r.cat === '' && Array.isArray(r.cats) && r.cats.length === 0) { t.cat = ''; t.cats = []; } // explicitly uncategorized: stays out of the site until he assigns one
      else if (s(r.cat)) { t.cat = String(r.cat); t.cats = Array.isArray(r.cats) && r.cats.length ? r.cats.map(String) : [String(r.cat)]; if (!t.cats.includes(t.cat)) t.cats.unshift(t.cat); }
      else if (Array.isArray(r.cats) && r.cats.length) t.cats = r.cats.map(String);
    }
    // never leave a tool pointing at a missing category
    for (let i = tools.length - 1; i >= 0; i--) { const t = tools[i]; t.cats = (t.cats || [t.cat]).filter((c) => catIds.has(c)); if (!t.cats.length) { tools.splice(i, 1); continue; } if (!catIds.has(t.cat)) t.cat = t.cats[0]; }
    // professions
    for (const r of o.profs || []) {
      const id = String(r.id); const i = profs.findIndex((p) => p.id === id);
      if (r.hidden) { if (i >= 0) profs.splice(i, 1); for (const g of pgroups) g.ids = g.ids.filter((x) => x !== id); continue; }
      const cl = Array.isArray(r.cats) ? r.cats.map(String).filter((c: string) => catIds.has(c)) : undefined;
      if (i >= 0) { const p = profs[i]; if (s(r.ar)) p.ar = s(r.ar)!; if (s(r.en)) p.en = s(r.en)!; if (cl && cl.length) p.cats = cl; }
      else if (!r.builtin && s(r.ar) && s(r.en)) { profs.push({ id, ar: s(r.ar)!, en: s(r.en)!, cats: cl && cl.length ? cl : [] } as Prof); const g = pgroups.find((x) => x.id === r.group) || pgroups[pgroups.length - 1]; if (g && !g.ids.includes(id)) g.ids.push(id); }
    }
    for (const k of Object.keys(profById)) delete profById[k]; for (const p of profs) profById[p.id] = p;
    void hiddenCats; void hiddenTools;
  } catch { /* keep whatever was applied; the app still renders */ }
}
