import { content as ovContent } from './overlay';
// Admin control (content key "bpages") for the built-in pages: archive (hide) + own title/description.
export type BpId = 'home' | 'cats' | 'profs' | 'favs';
export const bpCfg = (id: BpId): { off: boolean; seoTitle: string; seoDesc: string } => {
  const e = (ovContent as any)?.bpages; const x = e && typeof e === 'object' ? e[id] : null;
  const s = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  if (!x || typeof x !== 'object') return { off: false, seoTitle: '', seoDesc: '' };
  return { off: id !== 'home' && x.off === true, seoTitle: s(x.seoTitle, 120), seoDesc: s(x.seoDesc, 300) };
};
export const bpOff = (id: BpId) => bpCfg(id).off;
export const viewBp = (page: string): BpId | null => (page === 'home' ? 'home' : page === 'cats' || page === 'cat' ? 'cats' : page === 'profs' || page === 'foryou' ? 'profs' : page === 'favs' ? 'favs' : null);
