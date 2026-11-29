// Admin-managed site configuration (content key "site"). Every value is validated here again: the page never trusts stored data.
type Any = Record<string, any>;
const str = (v: unknown, n = 300): string => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const hex = (v: unknown): string => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim()) ? v.trim() : '');
const safeUrl = (v: unknown): string => { const u = str(v, 500); return /^(https:\/\/|mailto:|tel:|\/(?!\/))/i.test(u) ? u : ''; };
const httpsUrl = (v: unknown): string => { const u = str(v, 500); return /^https:\/\//i.test(u) ? u : ''; };
const FONTS: Record<string, string> = { Cairo: 'Cairo', Tajawal: 'Tajawal', Almarai: 'Almarai', 'Noto Kufi Arabic': 'Noto+Kufi+Arabic', 'Readex Pro': 'Readex+Pro', 'IBM Plex Sans Arabic': 'IBM+Plex+Sans+Arabic', 'Noto Sans Arabic': 'Noto+Sans+Arabic' };
const rgba = (h: string, a: number) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
const lang = () => (document.querySelector('.eg-app')?.getAttribute('data-lang') || document.documentElement.lang || 'ar');
const pick = (ar: unknown, en: unknown) => (lang() !== 'ar' && str(en) ? str(en) : str(ar) || str(en));
const HOME_IDS = ['hero', 'recent', 'foryou', 'top', 'fresh', 'cta', 'about'];
const HOME_SEL: Record<string, string> = { hero: '.eg-hero', recent: '.eg-b-recent', foryou: '.eg-pf-home', top: '.eg-b-top', fresh: '.eg-b-fresh', cta: '.eg-b-cta', about: '.eg-about' };

let CONF: Any = {};
let timer = 0;

function meta(sel: string, make: () => HTMLElement): HTMLElement { let e = document.head.querySelector(sel) as HTMLElement | null; if (!e) { e = make(); document.head.appendChild(e); } return e; }
function setMeta(name: string, val: string, attr = 'name') { if (!val) return; const e = meta(`meta[${attr}="${name}"]`, () => { const m = document.createElement('meta'); m.setAttribute(attr, name); return m; }); e.setAttribute('content', val); }

function applySeo(s: Any) {
  const title = str(s.title, 120) || (lang() !== 'ar' ? str(s.nameEn, 80) : str(s.nameAr, 80));
  if (title) { document.title = title; setMeta('og:title', title, 'property'); }
  const d = str(s.desc, 300); if (d) { setMeta('description', d); setMeta('og:description', d, 'property'); }
  const img = httpsUrl(s.ogImage); if (img) { setMeta('og:image', img, 'property'); setMeta('twitter:card', 'summary_large_image'); }
  const tc = hex(s.themeColor); if (tc) setMeta('theme-color', tc);
  const fav = httpsUrl(s.favicon); if (fav) { document.head.querySelectorAll('link[rel="icon"]').forEach((l) => l.remove()); const l = document.createElement('link'); l.rel = 'icon'; l.href = fav; document.head.appendChild(l); }
}

function applyMaintenance(s: Any) {
  const m = s.maintenance || {}; const id = 'eg-maint'; let el = document.getElementById(id);
  let bypass = false; try { if (/[?&]bypass=1/.test(location.search)) sessionStorage.setItem('engezny.bypass', '1'); bypass = sessionStorage.getItem('engezny.bypass') === '1'; } catch { /* ignore */ }
  if (!m.on || bypass) { el?.remove(); document.documentElement.classList.remove('eg-maint-on'); return; }
  if (!el) { el = document.createElement('div'); el.id = id; el.setAttribute('role', 'alert'); document.body.appendChild(el); }
  const name = (lang() !== 'ar' && str(s.nameEn)) || str(s.nameAr) || 'إنجزني';
  const msg = pick(m.msgAr, m.msgEn) || (lang() !== 'ar' ? 'We are doing some maintenance. Back soon.' : 'الموقع تحت الصيانة دلوقتي. هنرجع قريب.');
  el.replaceChildren(); const b = document.createElement('div'); b.className = 'eg-maint-box'; const h = document.createElement('h1'); h.textContent = name; const p = document.createElement('p'); p.textContent = msg; b.append(h, p); el.appendChild(b);
  document.documentElement.classList.add('eg-maint-on');
}

function linksOf(arr: unknown): { label: string; url: string; mobile: boolean; desktop: boolean }[] {
  return (Array.isArray(arr) ? arr : []).slice(0, 12).map((x: Any) => ({ label: pick(x.ar, x.en), url: safeUrl(x.url), mobile: x.mobile !== false, desktop: x.desktop !== false })).filter((x) => x.label && x.url);
}
function mkLink(label: string, url: string, cls: string): HTMLAnchorElement { const a = document.createElement('a'); a.className = cls; a.textContent = label; a.href = url; if (/^https:/i.test(url)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; }

function applyHeader(hf: Any) {
  const h = hf.header || {}; const links = document.querySelector('.eg-links'); if (!links) return;
  links.querySelectorAll('.eg-xlink').forEach((e) => e.remove());
  for (const x of linksOf(h.links)) { const a = mkLink(x.label, x.url, 'eg-xlink' + (x.mobile ? '' : ' eg-nomob') + (x.desktop ? '' : ' eg-nodesk')); links.appendChild(a); }
}
const SOC: [string, string, (v: string) => string][] = [['whatsapp', 'WhatsApp', (v) => (/^\+?[0-9 ]{6,20}$/.test(v) ? 'https://wa.me/' + v.replace(/\D/g, '') : '')], ['facebook', 'Facebook', httpsUrl], ['instagram', 'Instagram', httpsUrl], ['x', 'X', httpsUrl], ['youtube', 'YouTube', httpsUrl], ['telegram', 'Telegram', httpsUrl], ['tiktok', 'TikTok', httpsUrl], ['linkedin', 'LinkedIn', httpsUrl]];
function applyFooter(s: Any, hf: Any) {
  const f = hf.footer || {}; const foot = document.querySelector('.eg-foot'); if (!foot) return; foot.querySelector('.eg-foot-x')?.remove();
  if (f.show === false && !str(f.copyright)) return;
  const box = document.createElement('div'); box.className = 'eg-foot-x';
  const txt = pick(f.textAr, f.textEn); if (txt) { const p = document.createElement('p'); p.textContent = txt; box.appendChild(p); }
  const row = document.createElement('div'); row.className = 'eg-foot-links';
  for (const x of linksOf(f.links)) row.appendChild(mkLink(x.label, x.url, 'eg-xlink'));
  if (f.showSocial !== false) { const so = s.social || {}; for (const [k, lab, fn] of SOC) { const u = fn(str(so[k], 200)); if (u) row.appendChild(mkLink(lab, u, 'eg-xlink')); } }
  const c = s.contact || {}; const em = str(c.email, 120); if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) row.appendChild(mkLink(em, 'mailto:' + em, 'eg-xlink'));
  const ph = str(c.phone, 30); if (/^\+?[0-9 ()-]{5,25}$/.test(ph)) row.appendChild(mkLink(ph, 'tel:' + ph.replace(/[^\d+]/g, ''), 'eg-xlink'));
  if (row.childNodes.length) box.appendChild(row);
  const cp = str(f.copyright, 200); if (cp) { const p = document.createElement('small'); p.textContent = cp; box.appendChild(p); }
  if (box.childNodes.length) foot.appendChild(box);
}
function applyBanner(b: Any) {
  document.getElementById('eg-banner')?.remove();
  if (!b || !b.on) return; const now = Date.now(); const f = Date.parse(str(b.from, 25)); const t = Date.parse(str(b.to, 25)); if (!isNaN(f) && now < f) return; if (!isNaN(t) && now > t + 86400000 - 1) return;
  const text = pick(b.textAr, b.textEn); if (!text) return; const key = 'engezny.banner.' + (text.length + ':' + text.slice(0, 20));
  try { if (b.dismissible !== false && localStorage.getItem(key)) return; } catch { /* ignore */ }
  const app = document.querySelector('.eg-app'); if (!app) return;
  const el = document.createElement('div'); el.id = 'eg-banner'; el.setAttribute('role', 'region'); const col = hex(b.color); if (col) el.style.background = col; const tc = hex(b.textColor); if (tc) el.style.color = tc;
  const sp = document.createElement('span'); sp.textContent = text; el.appendChild(sp);
  const u = safeUrl(b.url); if (u) { const a = mkLink(pick(b.btnAr, b.btnEn) || (lang() !== 'ar' ? 'Open' : 'افتح'), u, 'eg-banner-btn'); el.appendChild(a); }
  if (b.dismissible !== false) { const x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', lang() !== 'ar' ? 'Close' : 'اقفل'); x.textContent = '×'; x.onclick = () => { try { localStorage.setItem(key, '1'); } catch { /* ignore */ } el.remove(); }; el.appendChild(x); }
  app.insertBefore(el, app.firstChild);
}
function css(c: Any): string {
  const out: string[] = []; const d = c.design || {}; const hm = c.home || {}; const h = (c.hf || {}).header || {};
  const P = hex(d.primary); if (P) out.push(`.eg-app.eg-app{--pri:${P};--pri-soft:${rgba(P, .12)}}`, `.eg-app.eg-app .eg-btn,.eg-app.eg-app .eg-favlink b{background:${P}}`);
  const bg = hex(d.bg); if (bg) out.push(`.eg-app.eg-app{--bg:${bg}}`);
  const ink = hex(d.ink); if (ink) out.push(`.eg-app.eg-app{--ink:${ink}}`);
  const f = FONTS[str(d.font, 40)]; if (f) out.push(`body,.eg-app,.eg-app button,.eg-app input,.eg-app textarea,.eg-app select{font-family:'${str(d.font, 40)}',system-ui,sans-serif !important}`);
  const r = Number(d.radius); if (Number.isFinite(r) && r >= 0 && r <= 32) out.push(`.eg-app .eg-card,.eg-app .eg-cat,.eg-app .eg-about-card{border-radius:${Math.round(r)}px}`, `.eg-app .eg-btn,.eg-app .eg-search{border-radius:${Math.max(4, Math.round(r * .75))}px}`);
  const w = Number(d.width); if (Number.isFinite(w) && w >= 960 && w <= 1600) out.push(`.eg-shell,.eg-foot,.eg-wel{max-width:${Math.round(w)}px}`);
  const sc = Number(d.scale); if (Number.isFinite(sc) && sc >= 90 && sc <= 120 && sc !== 100) out.push(`.eg-app .eg-card,.eg-app .eg-block p,.eg-app .eg-hero p{font-size:${sc}%}`);
  if (h.sticky === false) out.push('.eg-nav{position:relative !important}');
  const hide: string[] = Array.isArray(h.hide) ? h.hide : []; ['home', 'cats', 'profs', 'favs'].forEach((k, i) => { if (hide.includes(k)) out.push(`.eg-links > button:nth-child(${i + 1}){display:none !important}`); });
  const order: string[] = Array.isArray(hm.order) ? hm.order.filter((x: string) => HOME_IDS.includes(x)) : []; const hidden: string[] = Array.isArray(hm.hidden) ? hm.hidden : [];
  if (order.length) { out.push('.fv-pg{display:flex;flex-direction:column}'); order.forEach((id, i) => { if (HOME_SEL[id] && id !== 'about') out.push(`.fv-pg ${HOME_SEL[id]}{order:${i + 1}}`); }); }
  hidden.forEach((id) => { if (HOME_SEL[id]) out.push(`${HOME_SEL[id]}{display:none !important}`); });
  out.push('.eg-links a.eg-xlink{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border-radius:12px;color:inherit;text-decoration:none;font-weight:500}.eg-links a.eg-xlink:hover{background:var(--pri-soft);color:var(--pri)}', '@media(max-width:767px){.eg-nomob{display:none !important}}@media(min-width:768px){.eg-nodesk{display:none !important}}');
  out.push('.eg-foot-x{margin-top:10px;display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center;font-size:14px;color:var(--ink2)}.eg-foot-x p{margin:0}.eg-foot-links{display:flex;flex-wrap:wrap;gap:4px 10px;justify-content:center}.eg-foot-x a.eg-xlink{color:var(--pri);text-decoration:none;min-height:36px;display:inline-flex;align-items:center;padding:0 6px}');
  out.push('#eg-banner{position:relative;z-index:6;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;padding:10px 44px;background:var(--pri);color:#fff;font-size:14px;text-align:center}#eg-banner .eg-banner-btn{background:rgba(255,255,255,.22);color:inherit;border-radius:99px;padding:4px 14px;text-decoration:none;font-weight:700;min-height:32px;display:inline-flex;align-items:center}#eg-banner button{position:absolute;inset-inline-end:8px;top:50%;transform:translateY(-50%);background:none;border:0;color:inherit;font-size:22px;min-width:44px;min-height:44px;cursor:pointer}');
  out.push('#eg-maint{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;background:linear-gradient(160deg,#eceaff,#f7f3ff 50%,#eaf6ff);color:#1d1b3a;text-align:center;font-family:inherit}.eg-maint-box{max-width:520px}.eg-maint-box h1{margin:0 0 10px;font-size:34px;color:#5b50d6}.eg-maint-box p{font-size:18px;line-height:1.7;margin:0}html.eg-maint-on,html.eg-maint-on body{overflow:hidden}');
  return out.join('\n');
}
function fontLink(c: Any) { const f = FONTS[str((c.design || {}).font, 40)]; let l = document.getElementById('eg-font') as HTMLLinkElement | null; if (!f) { l?.remove(); return; } const href = `https://fonts.googleapis.com/css2?family=${f}:wght@400;500;600;700&display=swap`; if (!l) { l = document.createElement('link'); l.id = 'eg-font'; l.rel = 'stylesheet'; document.head.appendChild(l); } if (l.href !== href) l.href = href; }

export function applySite(c: Any) {
  CONF = c && typeof c === 'object' ? c : {};
  let st = document.getElementById('eg-site-css') as HTMLStyleElement | null; if (!st) { st = document.createElement('style'); st.id = 'eg-site-css'; document.head.appendChild(st); }
  st.textContent = css(CONF); fontLink(CONF);
  refresh();
}
function refresh() {
  try {
    applySeo(CONF.settings || {}); applyMaintenance(CONF.settings || {}); applyHeader(CONF.hf || {}); applyFooter(CONF.settings || {}, CONF.hf || {}); applyBanner(CONF.banner || {});
  } catch { /* config must never break the site */ }
}
export function startSiteConf(c: Any) {
  applySite(c);
  const mo = new MutationObserver(() => { cancelAnimationFrame(timer); timer = requestAnimationFrame(() => {
    const links = document.querySelector('.eg-links'); const foot = document.querySelector('.eg-foot'); const app = document.querySelector('.eg-app');
    const n = (CONF.hf?.header?.links || []).length;
    if ((links && n && !links.querySelector('.eg-xlink')) || (foot && !foot.querySelector('.eg-foot-x')) || (app && CONF.banner?.on && !document.getElementById('eg-banner')) || document.title === 'إنجزني Engezny' && CONF.settings?.title) refresh();
  }); });
  mo.observe(document.body, { childList: true, subtree: true });
  // Admin live preview: only inside an iframe opened with ?preview=1, and only from the admin site.
  if (/[?&]preview=1/.test(location.search) && window.parent !== window) {
    window.addEventListener('message', (e: MessageEvent) => {
      if (e.origin !== 'https://engezny-admin.pages.dev' && !/^http:\/\/localhost(:\d+)?$/.test(e.origin)) return;
      const d = e.data; if (d && d.type === 'eg-preview' && d.conf && typeof d.conf === 'object') { document.getElementById('eg-banner')?.remove(); try { sessionStorage.removeItem('engezny.bypass'); } catch { /* ignore */ } applySite(d.conf); }
    });
  }
}
