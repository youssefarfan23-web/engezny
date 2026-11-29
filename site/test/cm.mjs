import { start } from './server.mjs'; import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import crypto from 'crypto';
const pl = Buffer.from(JSON.stringify({ u: 'youssefarfanofficial', exp: Date.now() + 3600e3 })).toString('base64url');
const TOK = pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url');
const srv = http.createServer((q, r) => { const f = q.url.startsWith('/catalog') ? '/downloads/engezny-admin/catalog.json' : q.url.startsWith('/search.js') ? '/downloads/engezny-admin/search.js' : '/downloads/engezny-admin/index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };

const api = (m, p, b) => fetch('http://localhost:8799' + p, { method: m, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + TOK, 'x-session': TOK }, body: b ? JSON.stringify(b) : undefined }).then(r => r.json());
const srv0 = start(); const W = 1280; const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
await p.setViewport({ width: W, height: 900 }); await p.setRequestInterception(true);
p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('engezny.pages.dev')) r.abort(); else r.continue(); });
await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), TOK);
await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);
const post = (b, ip) => fetch('http://localhost:8799/api/comments', { method: 'POST', headers: { 'content-type': 'application/json', 'CF-Connecting-IP': ip || ('10.0.0.' + Math.floor(Math.random() * 250)) }, body: JSON.stringify(b) }).then(async r => ({ s: r.status, ...(await r.json()) }));
const pubC = async () => (await (await fetch('http://localhost:8799/api/comments?limit=30')).json());
let r = await post({ text: 'ab' }); ok('too short rejected', r.error === 'too_short');
r = await post({ text: 'x'.repeat(601) }); ok('too long rejected', r.error === 'too_long');
r = await post({ text: 'see http://a.com http://b.com http://c.com' }); ok('too many links rejected', r.error === 'too_many_links');
r = await post({ text: 'aaaaaaaaaaaaaaaaaaaaaaaa' }); ok('repeated-char spam rejected', r.error === 'spam');
r = await post({ text: 'نص ليه هوم بوت', website: 'bot' }); ok('honeypot: fake ok', r.ok === true);
r = await post({ text: '<img src=x onerror=alert(1)> الموقع حلو جدا', name: '<b>سارة</b>' }); ok('guest comment accepted as pending', r.ok && r.status === 'pending');
r = await post({ text: '<img src=x onerror=alert(1)> الموقع حلو جدا' }); ok('duplicate rejected', r.error === 'duplicate');
await post({ text: 'اقتراح: ضيفوا أدوات للمونتاج أكتر', name: 'علي' }); await post({ text: 'Great site, please add more icon tools', name: '' });
let a = await api('GET', '/api/admin/comments'); ok('honeypot not stored; 3 pending in admin', a.items.length === 3 && a.counts.pending === 3);
ok('name sanitised (no angle brackets)', !a.items.some(c => /[<>]/.test(c.name)));
let pc = await pubC(); ok('public sees none while pending', pc.total === 0 && pc.items.length === 0);
const ip = '10.9.9.9'; const rr = []; for (let i = 0; i < 4; i++) rr.push((await post({ text: 'رسالة رقم ' + i + ' للاختبار' }, ip)).s);
ok('rate limit: 4th from same IP is 429 ' + rr, rr[3] === 429 && rr[0] === 200);
const keys = await api('GET', '/api/admin/dashboard'); ok('dashboard counts pending', keys.counts.comments_pending >= 3);
// ---- admin UI
await p.evaluate(() => go('comments')); await sleep(900);
ok('admin tab shows list', (await p.$$('#cm_l .card')).length >= 3);
const act = async (id, a) => { await p.evaluate((id, a) => document.querySelector(`#cm_l .card[data-id="${id}"] [data-a="${a}"]`).click(), id, a); await sleep(900); };
const ids = a.items.map(c => c.id); const cid = a.items.find(c => c.text.includes('حلو')).id, c2 = a.items.find(c => c.text.includes('مونتاج')).id, c3 = a.items.find(c => c.text.includes('Great')).id;
await p.evaluate(() => document.querySelector('[data-st="all"]').click()); await sleep(700);
await act(cid, 'publish'); pc = await pubC(); ok('publish -> public shows it', pc.items.some(c => c.id === cid));
await act(c2, 'publish'); await act(c3, 'publish');
await act(cid, 'pin'); pc = await pubC(); ok('pinned comment first', pc.items[0].id === cid && pc.items[0].pinned === 1);
// reply via UI
await p.evaluate((id) => document.querySelector(`#cm_l .card[data-id="${id}"] [data-a="rp"]`).click(), c2); await sleep(300);
await p.evaluate((id) => { const t = document.querySelector(`#cm_l .card[data-id="${id}"] .rp textarea`); t.value = 'شكرًا يا علي، هضيفها قريب <b>x</b>'; }, c2);
await p.evaluate(() => document.querySelector('[data-sr]').click()); await sleep(1000);
pc = await pubC(); ok('reply saved + public', (pc.items.find(c => c.id === c2) || {}).reply?.startsWith('شكرًا يا علي'));
await p.evaluate(() => document.querySelector('[data-st="all"]').click()); await sleep(600);
await p.evaluate((id) => document.querySelector(`#cm_l .card[data-id="${id}"] [data-a="rp"]`).click(), c2); await sleep(300);
await p.evaluate((id) => { document.querySelector(`#cm_l .card[data-id="${id}"] .rp textarea`).value = 'تم التعديل: هضيفها الأسبوع ده'; }, c2); await p.evaluate(() => document.querySelector('[data-sr]').click()); await sleep(1000);
pc = await pubC(); ok('reply edited', (pc.items.find(c => c.id === c2) || {}).reply === 'تم التعديل: هضيفها الأسبوع ده');
// ---- site pages
const mk = async (w = 1280, h = 800, theme) => { const q = await br.newPage(); q.errs = []; q.on('pageerror', e => q.errs.push(e.message)); await q.setCacheEnabled(false); await q.setRequestInterception(true);
  q.on('request', r => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else r.continue(); });
  await q.setViewport({ width: w, height: h }); await q.evaluateOnNewDocument((th) => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); localStorage.removeItem('engezny.overlay.v1'); if (th) localStorage.setItem('engezny.theme.v1', JSON.stringify(th)); } catch (e) {} }, theme); return q; };
await api('PUT', '/api/admin/content/pages', { value: { items: [{ id: 'about-us', title: 'عنا', status: 'published', sections: [{ type: 'text', title: 'x', text: 'y' }] }] } });
const s = await mk(); const sig = [];
for (const h of ['#/', '#/cats', '#/favs', '#/profs', '#/p/about-us', '#/prompt']) {
  await s.goto('http://localhost:18080/' + h, { waitUntil: 'networkidle0' }); await sleep(1800); await s.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); await sleep(200);
  const d = await s.evaluate(() => { const sec = document.querySelector('#comments'); const f = document.querySelector('.eg-foot'); return sec ? { n: document.querySelectorAll('.eg-cm-item').length, ids: [...document.querySelectorAll('.eg-cm-t')].map(x => x.textContent).join('|'), before: !!(sec.compareDocumentPosition(f) & 4), cnt: document.querySelectorAll('#comments').length } : null; });
  sig.push(d && d.ids); ok('comments section on ' + h + ' (one, before footer)', !!d && d.cnt === 1 && d.before && d.n === 3);
}
ok('same comments on every page', new Set(sig).size === 1);
await s.goto('http://localhost:18080/#/', { waitUntil: 'networkidle0' }); await sleep(1800); await s.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click());
const dom = await s.evaluate(() => ({ img: document.querySelectorAll('.eg-cm-t img').length, txt: document.querySelector('.eg-cm-item.is-pin .eg-cm-t').textContent, rep: document.querySelector('.eg-cm-rep')?.textContent, badge: document.querySelector('.eg-cm-badge')?.textContent, pin: document.querySelectorAll('.is-pin').length }));
ok('XSS: html shown as text, no img element', dom.img === 0 && dom.txt.includes('<img'));
ok('reply under right comment w/ name + badge', dom.rep.includes('إنجزني | Engezny') && dom.rep.includes('إدارة الموقع') && dom.rep.includes('تم التعديل'));
// submit from site UI
await s.evaluate(() => document.querySelector('#comments').scrollIntoView()); await s.type('.eg-cm-form textarea', 'تعليق جديد من واجهة الموقع للاختبار'); await s.type('.eg-cm-row input[type=text]', 'منى');
await s.click('.eg-cm-row .eg-btn'); await sleep(1200); const okm = await s.$eval('.eg-cm-msg', e => e.textContent).catch(() => ''); ok('site submit shows pending notice: ' + okm, okm.includes('هيظهر بعد'));
a = await api('GET', '/api/admin/comments'); const nw = a.items.find(c => c.text.includes('واجهة الموقع')); ok('new comment visible in admin as pending', nw && nw.status === 'pending' && nw.name === 'منى');
await s.screenshot({ path: 'shots/cm-site-1280.png' }); await (await s.$('#comments')).screenshot({ path: 'shots/cm-section.png' });
// hide / delete / restore / purge via UI
await p.evaluate(() => go('comments')); await sleep(800); await p.evaluate(() => document.querySelector('[data-st="all"]').click()); await sleep(700);
await act(c3, 'hide'); pc = await pubC(); ok('hide removes from public', !pc.items.some(c => c.id === c3));
await act(c3, 'delete'); a = await api('GET', '/api/admin/comments'); ok('delete is soft (status deleted)', a.items.find(c => c.id === c3).status === 'deleted');
await act(c3, 'restore'); a = await api('GET', '/api/admin/comments'); ok('restore -> pending', a.items.find(c => c.id === c3).status === 'pending');
await act(c3, 'delete'); await act(c3, 'purge'); a = await api('GET', '/api/admin/comments'); ok('purge removes row', !a.items.some(c => c.id === c3));
await p.evaluate((id) => document.querySelector(`#cm_l .card[data-id="${id}"] [data-a="delreply"]`).click(), c2); await sleep(900); pc = await pubC(); ok('reply deleted', !(pc.items.find(c => c.id === c2) || {}).reply);
// search typo + sort
await p.evaluate(() => { const q = document.querySelector('#cm_q'); q.value = 'المنتاج'; q.dispatchEvent(new Event('input')); }); await sleep(400);
ok('admin search typo-tolerant finds المونتاج', (await p.$$('#cm_l .card')).length >= 1 && (await p.$eval('#cm_l', e => e.textContent)).includes('مونتاج'));
await p.evaluate(() => { const q = document.querySelector('#cm_q'); q.value = ''; q.dispatchEvent(new Event('input')); const s = document.querySelector('#cm_s'); s.value = 'old'; s.dispatchEvent(new Event('change')); }); await sleep(300);
const tsOrder = await p.$$eval('#cm_l .card small', e => e.length); ok('sort control works (no error)', tsOrder >= 1);
// auto-publish setting
await p.evaluate(() => { const c = document.querySelector('#cm_auto'); c.checked = true; c.dispatchEvent(new Event('change')); }); await sleep(900);
r = await post({ text: 'تعليق بنشر مباشر للاختبار' }); ok('auto mode publishes immediately', r.status === 'published');
await api('PUT', '/api/admin/content/ccfg', { value: { on: false, auto: false } }); r = await post({ text: 'تعليق والقسم مقفول للاختبار' }); ok('comments off rejects', r.error === 'comments_off');
await api('PUT', '/api/admin/content/ccfg', { value: { on: true, auto: false } });
await p.evaluate(() => go('comments')); await sleep(800); await p.screenshot({ path: 'shots/adm17-comments.png' });
// mobile + night
const m = await mk(390, 844, 'night'); await m.goto('http://localhost:18080/#/', { waitUntil: 'networkidle0' }); await sleep(2000); await m.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); await sleep(300);
const ov = await m.evaluate(() => ({ hs: document.documentElement.scrollWidth > innerWidth + 1, th: document.querySelector('.eg-app')?.dataset.theme, sec: !!document.querySelector('#comments') }));
await m.evaluate(() => document.querySelector('#comments').scrollIntoView()); await sleep(300); await m.screenshot({ path: 'shots/cm-mobile-night.png' });
ok('mobile 390: no horizontal overflow + section present', !ov.hs && ov.sec); console.log('theme', ov.th);
const mb = await mk(390, 844); await mb.goto('http://localhost:18080/#/', { waitUntil: 'networkidle0' }); await sleep(1800); await mb.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); await mb.evaluate(() => document.querySelector('#comments').scrollIntoView()); await sleep(300); await mb.screenshot({ path: 'shots/cm-mobile-day.png' });
ok('no page errors', errs.length === 0 && s.errs.length === 0 && m.errs.length === 0);
console.log('FAILS', fail); await br.close(); process.exit(0);
