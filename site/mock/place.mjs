// Visual previews only: runs on a LOCAL build, injects mock sections into the real page chrome. Nothing is deployed.
import puppeteer from 'puppeteer-core'; import fs from 'fs'; import { start } from '../test/server.mjs';
const cat = JSON.parse(fs.readFileSync('/downloads/engezny-admin/catalog.json', 'utf8')); const T = Object.fromEntries(cat.tools.map(t => [t.id, t])); const C = Object.fromEntries(cat.cats.map(c => [c.id, c]));
const hue = (c) => { let h = 0; for (const ch of String(c)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const cn = (t) => (C[t.cat] && (C[t.cat].ar || C[t.cat].name || C[t.cat].n)) || t.cat;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const origin = (u) => { try { return new URL(u).origin; } catch { return ''; } };
const price = (t) => t.paid ? ['is-paid', 'مدفوع'] : t.free ? ['is-free', 'مجاني'] : ['is-limited', 'مجاني جزئيًا'];
const card = (id, o = {}) => { const t = T[id]; const [pc, pt] = price(t); return `<li class="eg-card" style="--h:${hue(t.cat)}"><div class="eg-card-top"><span class="eg-mono">${esc(t.name.replace(/[^A-Za-z0-9ء-ي]/, '').charAt(0).toUpperCase())}<img class="eg-logo is-on" alt="" src="https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=64&url=${encodeURIComponent(origin(t.url))}"></span><div class="eg-card-title"><a class="eg-card-link" lang="en">${esc(t.name)}</a><span class="eg-cat-chip">${esc(cn(t))}</span></div></div>${o.desc === false ? '' : `<p class="eg-card-desc">${esc(o.desc || t.desc)}</p>`}<div class="eg-card-foot"><span class="eg-badge ${pc}">${pt}</span>${o.badge || ''}</div>${o.extra || ''}</li>`; };
const css = `
.mk-sample{display:inline-block;font-size:11px;font-weight:700;color:#8a5a0b;background:#fdf0d9;border-radius:99px;padding:2px 9px;margin-inline-start:8px}
.mk-chips{display:flex;gap:8px;overflow:auto;padding:2px 2px 10px;margin:0 -4px}.mk-chip{white-space:nowrap;border:1px solid var(--line);background:rgba(255,255,255,.75);border-radius:99px;padding:8px 14px;font:600 14px inherit;color:var(--ink)}.mk-chip.on{background:var(--pri);color:#fff;border-color:var(--pri)}
.mk-box{border:1px solid var(--line);background:rgba(255,255,255,.72);border-radius:18px;padding:14px;margin-bottom:12px;backdrop-filter:blur(8px)}
.mk-box h3{margin:0 0 4px;font-size:18px;font-weight:800}.mk-sub{margin:0 0 12px;color:var(--ink2);font-size:14px;line-height:1.6}
.mk-step{display:flex;gap:10px;position:relative;padding-bottom:12px}.mk-step:not(:last-child)::before{content:"";position:absolute;inset-inline-start:15px;top:34px;bottom:-2px;border-inline-start:2px dashed rgba(91,80,214,.35)}
.mk-n{flex:none;width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#6a5cf0,#4aa8e8);color:#fff;font-weight:800;display:grid;place-items:center}
.mk-step-b{flex:1;min-width:0}.mk-step-t{font-weight:800;font-size:15px;margin-bottom:2px}.mk-step-d{font-size:13.5px;color:var(--ink2);margin:0 0 8px;line-height:1.6}
.mk-mini{display:flex;align-items:center;gap:10px;border:1px solid var(--line);background:#fff;border-radius:14px;padding:8px 10px}.mk-mini .eg-mono{width:34px;height:34px;flex:none}.mk-mini b{font-size:14.5px;direction:ltr}.mk-mini .eg-badge{margin-inline-start:auto}
.mk-tri{display:flex;gap:6px;margin:10px 0 0}.mk-tri span{flex:1;text-align:center;font-size:12px;font-weight:700;border-radius:10px;padding:6px 2px;background:#f2f1f8;color:#8c8aa3}.mk-tri .on-f{background:#e4f6ec;color:#17734a}.mk-tri .on-l{background:#fdf0d9;color:#8a5a0b}.mk-tri .on-p{background:#fde4e4;color:#a12626}
.mk-fl{list-style:none;margin:10px 0 0;padding:0;font-size:13.5px;line-height:1.7}.mk-fl li::before{content:"✓ ";color:#17734a;font-weight:800}.mk-fl li.no::before{content:"✕ ";color:#a12626}
.mk-arrow{text-align:center;font-size:22px;color:var(--pri);margin:4px 0}
.mk-rank{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}.mk-rank:last-child{border:0}.mk-rk{width:28px;font-weight:800;font-size:18px;color:var(--pri);text-align:center}
.mk-bar{height:8px;border-radius:9px;background:linear-gradient(90deg,#6a5cf0,#4aa8e8);margin-top:6px}.mk-num{font-size:12.5px;color:var(--ink2);font-weight:600}
.mk-priv{display:flex;gap:8px;align-items:flex-start;background:#eef7ff;border:1px solid #cfe6fb;color:#24557d;border-radius:14px;padding:10px 12px;font-size:13px;line-height:1.6}
.mk-share{display:flex;gap:8px;align-items:center;border:1px dashed var(--pri);background:#fff;border-radius:14px;padding:10px 12px;direction:ltr;font-size:14px;font-weight:700;color:var(--pri)}.mk-share em{flex:1;font-style:normal;overflow:hidden;text-overflow:ellipsis}
.mk-btn{border:0;border-radius:12px;padding:10px 16px;font:700 14px inherit;background:var(--pri);color:#fff}.mk-btn.g{background:#25d366}.mk-btn.o{background:#fff;color:var(--pri);border:1px solid var(--pri)}.mk-row{display:flex;gap:8px;margin-top:10px}.mk-row .mk-btn{flex:1}
.mk-sheet{border:1px solid var(--line);border-radius:22px;background:#fff;box-shadow:0 12px 40px rgba(60,40,160,.18);padding:16px;margin:14px 0}
.mk-hz{display:flex;gap:12px;overflow:hidden;margin:0 -16px;padding:2px 16px}.mk-hz .eg-card{flex:0 0 78%}
.mk-date{font-size:12px;color:var(--ink2);font-weight:600}.mk-grid1{display:grid;gap:12px;list-style:none;margin:0;padding:0}
`;

const css2 = `
.pl-tag{display:inline-block;font-size:11px;font-weight:700;color:#8a5a0b;background:#fdf0d9;border-radius:99px;padding:2px 9px}
.pl-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}.pl-tile{border:1px solid var(--line);background:rgba(255,255,255,.88);border-radius:16px;padding:12px 6px;text-align:center;font-weight:800;font-size:13.5px;color:var(--ink);position:relative}
.pl-tile i{display:block;font-style:normal;width:34px;height:34px;border-radius:12px;margin:0 auto 6px;background:linear-gradient(135deg,#6a5cf0,#4aa8e8);color:#fff;font-size:17px;line-height:34px}
.pl-tile u{position:absolute;top:-7px;inset-inline-start:8px;text-decoration:none;font-size:10px;background:#5146d9;color:#fff;border-radius:99px;padding:1px 7px}
.pl-strip{margin:14px 0}.pl-strip h2{font-size:18px;margin:0 0 8px;display:flex;align-items:center;gap:8px}.pl-strip h2 a{margin-inline-start:auto;font-size:13px;color:var(--pri);font-weight:700}
.pl-hz{display:flex;gap:10px;overflow:hidden;margin:0 -16px;padding:2px 16px}.pl-mc{flex:0 0 62%;border:1px solid var(--line);background:rgba(255,255,255,.9);border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:6px}
.pl-mc b{font-size:15px;direction:ltr;text-align:start}.pl-mc small{color:var(--ink2);font-size:12.5px;line-height:1.5}.pl-mc .eg-badge{align-self:flex-start}
.pl-top{display:flex;flex-direction:column;gap:6px}.pl-tr{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.9);border:1px solid var(--line);border-radius:14px;padding:8px 12px;font-weight:700}.pl-tr em{font-style:normal;color:var(--pri);font-weight:800;width:18px}.pl-tr span{margin-inline-start:auto;font-size:12px;color:var(--ink2)}
.pl-alt{font-family:inherit;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--pri);color:var(--pri);background:#fff;border-radius:99px;padding:7px 14px;font-weight:700;font-size:13.5px;margin-top:4px}
.pl-fl{font-size:12.5px;font-weight:700;margin-top:2px;display:flex;gap:6px;flex-wrap:wrap}.pl-fl span{border-radius:8px;padding:3px 8px;background:#f2f1f8;color:#5b5a74}.pl-fl .y{background:#e4f6ec;color:#17734a}.pl-fl .n{background:#fdf0d9;color:#8a5a0b}
.pl-call{position:relative}.pl-call::after{content:"";}
`;
const tile = (ic, t, n) => `<div class="pl-tile">${n ? '<u>جديد</u>' : ''}<i>${ic}</i>${t}</div>`;
const mc = (id, line) => `<div class="pl-mc"><div style="display:flex;align-items:center;gap:8px"><span class="eg-mono" style="width:32px;height:32px"><img class="eg-logo is-on" src="https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=64&url=${encodeURIComponent(origin(T[id].url))}"></span><b>${esc(T[id].name)}</b></div><small>${line}</small><span class="eg-badge ${price(T[id])[0]}">${price(T[id])[1]}</span></div>`;
const homeHtml = `<div class="pl-tag">معاينة مكان الأقسام الجديدة</div>
<div class="pl-tiles">${tile('1', 'ستاكات جاهزة', 1)}${tile('★', 'الأكثر استخدامًا', 1)}${tile('+', 'جديد الأسبوع', 1)}</div>
<div class="pl-strip"><h2>جديد الأسبوع <a>عرض الكل ‹</a></h2><div class="pl-hz">${mc(461, 'اتضافت النهارده')}${mc(467, 'اتضافت امبارح')}${mc(465, 'من 3 أيام')}</div></div>
<div class="pl-strip"><h2>الأكثر استخدامًا في مصر <a>الترتيب كامل ‹</a></h2><div class="pl-top">${[23, 241, 18].map((id, i) => `<div class="pl-tr"><em>${i + 1}</em><span class="eg-mono" style="width:28px;height:28px"><img class="eg-logo is-on" src="https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=64&url=${encodeURIComponent(origin(T[id].url))}"></span><b lang="en">${esc(T[id].name)}</b><span>${[310, 254, 205][i]} ضغطة (عينة)</span></div>`).join('')}</div></div>`;
const cardsHtml = `<div class="pl-tag">معاينة شكل الكارت</div><ul class="eg-grid" style="margin-top:12px">${card(297, { extra: '<button class="pl-alt">بدائل مجانية ‹</button>' })}${card(241, { extra: '<div class="pl-fl"><span class="y">قص ومونتاج مجاني</span><span class="n">مؤثرات Pro مدفوعة</span></div><button class="pl-alt">بدائل مجانية ‹</button>' })}${card(168, { extra: '<div class="pl-fl"><span class="y">مجاني بالكامل</span></div>' })}</ul>`;
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
const open = async () => { const p = await br.newPage(); await p.evaluateOnNewDocument(() => { Object.defineProperty(navigator, 'languages', { get: () => ['ar'] }); Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }); Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 }); }); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(1500); await p.click('.eg-wel-go').catch(() => {}); await sleep(600); await p.addStyleTag({ content: css + css2 }); return p; };
// 1 home (compact row)
let p = await open();
await p.addStyleTag({ content: `.pl2{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px 16px 2px}.pl2 div{position:relative;display:flex;align-items:center;gap:8px;border:1px solid var(--line);background:rgba(255,255,255,.9);border-radius:14px;padding:7px 9px;font-size:12.5px;font-weight:800;line-height:1.25;color:var(--ink)}.pl2 i{flex:none;width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,#6a5cf0,#4aa8e8);color:#fff;font-style:normal;line-height:28px;text-align:center;font-size:14px}.pl2 span{display:block}.pl2 u{position:absolute;top:-4px;inset-inline-start:6px;width:8px;height:8px;border-radius:50%;background:#e5484d}` });
const hh = await p.evaluate((h) => { const hero2 = [...document.querySelectorAll('h1,h2')].find(e => e.textContent.includes('بتشتغل')); const host = hero2.closest('section,div[class*=hero],div[class*=fv]') || hero2.parentElement; const d = document.createElement('div'); d.className = 'pl2'; d.innerHTML = h; host.parentElement.insertBefore(d, host); return d.getBoundingClientRect().height; }, `<div><i>1</i><b><span>ستاكات</span><span>جاهزة</span></b></div><div><u></u><i>+</i><b><span>جديد</span><span>الأسبوع</span></b></div><div><i>★</i><b><span>الأكثر</span><span>استخدامًا</span></b></div>`);
console.log('row height', hh);
await sleep(800); await p.screenshot({ path: 'shots/place-home2.png', clip: { x: 0, y: 0, width: 390, height: 520 } }); await p.close();
// 2 menu
if(process.env.ONLY1){await br.close();srv.close();process.exit(0);}
p = await open(); await p.click('.eg-menu-btn'); await sleep(700);
await p.evaluate(() => { const nav = document.querySelector('.eg-mnav'); const kids = [...nav.children]; const mk = (t, n, tag) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span class="eg-side-ico" style="color:#5146d9;font-weight:800">' + n + '</span>' + t + (tag ? '<b style="background:#5146d9;color:#fff">جديد</b>' : ''); return b; }; const after = kids[1]; const items = [mk('ستاكات جاهزة', '1', 1), mk('جديد الأسبوع', '+', 1), mk('الأكثر استخدامًا', '★', 1)]; let ref = after; items.forEach(i => { ref.after(i); ref = i; }); });
await sleep(500); await p.screenshot({ path: 'shots/place-menu.png', clip: { x: 0, y: 0, width: 390, height: 760 } }); await p.close();
// 3 cards
p = await open();
await p.evaluate((html) => { const m = document.querySelector('.eg-shell main'); m.style.cssText = 'max-width:390px;width:390px;overflow:hidden;padding:12px 16px;box-sizing:border-box;margin:0'; m.innerHTML = html; document.querySelectorAll('*').forEach(e => { const s = getComputedStyle(e).position; if (s === 'fixed' || s === 'sticky') e.style.display = 'none'; }); window.scrollTo(0, 0); }, cardsHtml);
await sleep(1500); const bb = await (await p.$('.eg-shell main')).boundingBox(); await p.screenshot({ path: 'shots/place-card.png', captureBeyondViewport: true, clip: { x: 0, y: bb.y, width: 390, height: bb.height } }); await p.close();
await br.close(); srv.close(); process.exit(0);
