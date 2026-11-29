// Smart search: Arabic <-> Latin phonetic skeletons, typo tolerance and ranking. Index is built once, lazily.
import type { Tool } from './tools';

export const normS = (s: string) => s.toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

const AR: Record<string, string> = { ب: 'b', پ: 'b', ت: 't', ط: 't', ث: 's', ج: 'j', گ: 'j', غ: 'j', ح: 'h', خ: 'h', د: 'd', ذ: 'd', ض: 'd', ر: 'r', ز: 's', ظ: 's', س: 's', ص: 's', ش: 'x', چ: 'x', ف: 'f', ڤ: 'f', ق: 'k', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h' };
const collapse = (s: string) => s.replace(/(.)\1+/g, '$1');
/** Phonetic skeleton of ONE word (Arabic or Latin): consonant classes only, vowels dropped. */
export function skel(w: string): string {
  w = normS(w);
  if (/[\u0600-\u06FF]/.test(w)) {
    w = w.replace(/تش/g, 'ش').replace(/ه$/, '');
    let o = ''; for (const ch of w) { if (AR[ch]) o += AR[ch]; else if (/[0-9]/.test(ch)) o += ch; else if (/[a-z]/.test(ch)) o += skelLatin(ch); }
    return collapse(o);
  }
  return skelLatin(w);
}
function skelLatin(w: string): string {
  w = w.replace(/[^a-z0-9]/g, '');
  w = w.replace(/x/g, 'ks').replace(/tion/g, 'xn').replace(/(tch|sch|sh|ch)/g, 'x').replace(/ph/g, 'f').replace(/th/g, 't').replace(/kh/g, 'h').replace(/igh/g, 'i').replace(/gh/g, 'j').replace(/ck/g, 'k').replace(/dg/g, 'j').replace(/qu/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/g/g, 'j').replace(/q/g, 'k').replace(/v/g, 'f').replace(/p/g, 'b').replace(/z/g, 's').replace(/h$/, '').replace(/[aeiouyw]/g, '');
  return collapse(w);
}

/** Edit distance with early exit (Damerau: adjacent swap counts as 1). */
export function ed(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length, m = b.length; let p2: number[] = [], p = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const c = [i]; let lo = i;
    for (let j = 1; j <= m; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c[j] = v; if (v < lo) lo = v;
    }
    if (lo > max) return max + 1; p2 = p; p = c;
  }
  return p[m];
}

type Idx = { name: string; nameWords: string[]; keys: string[]; text: string; words: string[] };
let CACHE: { src: Tool[]; len: number; idx: Map<number, Idx> } | null = null;
const split = (s: string) => normS(s).split(/[^a-z0-9\u0600-\u06FF]+/).filter(Boolean);

export function build(all: Tool[], catText: (t: Tool) => string): Map<number, Idx> {
  const m = new Map<number, Idx>();
  for (const t of all) {
    const nameWords = split(t.name); const keys = new Set<string>();
    const full = nameWords.map(skel).join(''); if (full) keys.add(full);
    for (const w of nameWords) { const k = skel(w); if (k) keys.add(k); }
    const alias = (t as Tool & { alias?: string }).alias; if (alias) for (const a of alias.split(/[,،]/)) { const ws = split(a); const k = ws.map(skel).join(''); if (k) keys.add(k); for (const w of ws) { const kk = skel(w); if (kk) keys.add(kk); } }
    const text = normS([t.name, t.desc, catText(t), t.kw, alias || ''].join(' '));
    m.set(t.id, { name: normS(t.name), nameWords, keys: [...keys], text, words: [...new Set(split(t.desc + ' ' + catText(t) + ' ' + t.kw))].filter((w) => w.length >= 4) });
  }
  return m;
}
export function prepare(all: Tool[], catText: (t: Tool) => string) { if (!CACHE || CACHE.src !== all || CACHE.len !== all.length) CACHE = { src: all, len: all.length, idx: build(all, catText) }; return CACHE.idx; }

const CF = ['jk', 'td', 'bf'];
function conf(a: string, b: string): boolean { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { if (!CF.some((p) => p.includes(a[i]) && p.includes(b[i]))) return false; if (++d > 1) return false; } return d === 1; }
/** Score of one query token against one tool: 0 = no match. */
function tokScore(x: Idx, tok: string, tk: string, isNameOnlyAr: boolean): number {
  let best = 0;
  if (x.name.startsWith(tok)) best = 100; else if (x.nameWords.some((w) => w.startsWith(tok))) best = 95; else if (x.name.includes(tok)) best = 90; else if (x.text.includes(tok)) best = 40;
  if (best >= 90) return best;
  const L = tok.length;
  if (tk && L >= 3) {
    for (const k of x.keys) {
      if (k === tk) { best = Math.max(best, k === x.keys[0] ? 88 : 85); continue; }
      if (k.length === tk.length && k.length >= 3 && conf(k, tk)) { best = Math.max(best, 75); continue; }
      if (tk.length >= 2 && k.startsWith(tk) && (tk.length >= 3 || L >= 3)) best = Math.max(best, 70);
      else if (tk.length >= 4 && k.length >= 4 && ed(tk, k, tk.length >= 7 ? 2 : 1) <= (tk.length >= 7 ? 2 : 1)) best = Math.max(best, 55);
      else if (tk.length === 3 && k.length === 3) { let d = 0; for (let i = 0; i < 3; i++) if (tk[i] !== k[i]) d++; if (d === 1) best = Math.max(best, 45); }
      else if (tk.length >= 5 && k.length > tk.length && ed(tk, k.slice(0, tk.length), 1) <= 1) best = Math.max(best, 42);
    }
  }
  if (best < 50 && L >= 4) {
    const mx = L >= 8 ? 2 : 1;
    for (const w of x.nameWords) { if (w.length >= 4 && ed(tok, w, mx) <= mx) { best = Math.max(best, 52); break; } if (w.length > L && ed(tok, w.slice(0, L), 1) <= 1) best = Math.max(best, 44); }
    if (best < 35) for (const w of x.words) if (ed(tok, w, mx) <= mx) { best = Math.max(best, 30); break; }
  }
  return best;
}

/** Score of a whole query against a tool (0 = not a match). All tokens must match; the glued query may match the full name instead. */
export function scoreTool(idx: Map<number, Idx>, t: Tool, q: string): number {
  const x = idx.get(t.id); if (!x) return 0;
  const pen = (x.nameWords.length - 1) * 0.5;
  const toks = normS(q.trim()).split(/\s+/).filter(Boolean); if (!toks.length) return 1;
  let sum = 0, ok = true;
  for (const tok of toks) { const s = tokScore(x, tok, skel(tok), false); if (!s) { ok = false; break; } sum += s; }
  let best = ok ? sum / toks.length : 0;
  if (toks.length > 1) {
    const glued = toks.join(''); const gk = toks.map(skel).join('');
    if (x.name.replace(/[^a-z0-9\u0600-\u06FF]/g, '').includes(glued)) best = Math.max(best, 92);
    if (gk.length >= 2 && glued.length >= 4) for (const k of x.keys) { if (k === gk) best = Math.max(best, 86); }
    if (gk.length >= 3) for (const k of x.keys) { if (k === gk) best = Math.max(best, 88); else if (gk.length >= 4 && k.length >= 4 && ed(gk, k, gk.length >= 7 ? 2 : 1) <= (gk.length >= 7 ? 2 : 1)) best = Math.max(best, 58); else if (gk.length >= 4 && k.startsWith(gk)) best = Math.max(best, 70); }
  }
  return best > 0 ? Math.max(0.5, best - pen) : 0;
}

// THE search function for any list (pickers, filters, lists). Same typo-tolerant engine as the tool search:
// Arabic normalization, Arabic<->Latin phonetic match, typos, word order. Always use this for a new search box.
const LCACHE = new WeakMap<object, { L: Tool[]; idx: Map<number, Idx> }>();
export function searchList<T>(items: T[], q: string, name: (x: T) => string, desc: (x: T) => string = () => '', kw: (x: T) => string = () => ''): T[] {
  q = (q || '').trim(); if (!q) return items;
  let c = LCACHE.get(items);
  if (!c) { const L = items.map((it, i) => ({ id: i, name: name(it) || '', desc: desc(it) || '', kw: kw(it) || '', cat: '', cats: [] } as unknown as Tool)); c = { L, idx: build(L, () => '') }; LCACHE.set(items, c); }
  const { L, idx } = c;
  return L.map((t) => [items[t.id], scoreTool(idx, t, q), t.id] as const).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map((x) => x[0]);
}
