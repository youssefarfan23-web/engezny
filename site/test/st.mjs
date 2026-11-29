import { start } from './server.mjs'; import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import crypto from 'crypto';
const pl = Buffer.from(JSON.stringify({ u: 'youssefarfanofficial', exp: Date.now() + 3600e3 })).toString('base64url');
const TOK = pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url');
const srv = http.createServer((q, r) => { const f = q.url.startsWith('/catalog') ? '/downloads/engezny-admin/catalog.json' : q.url.startsWith('/search.js') ? '/downloads/engezny-admin/search.js' : '/downloads/engezny-admin/index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };

const srv0 = start(); const W = 1280; const api = (m, p, b) => fetch('http://localhost:8799' + p, { method: m, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + TOK, 'x-session': TOK }, body: b ? JSON.stringify(b) : undefined }).then(r => r.json());
 const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
await p.setViewport({ width: W, height: 900 }); await p.setRequestInterception(true);
p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('engezny.pages.dev')) r.abort(); else r.continue(); });
await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), TOK);
await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);
const mk = async (w = 1280, h = 900) => { const q = await br.newPage(); q.errs = []; q.on('pageerror', e => q.errs.push(e.message)); await q.setCacheEnabled(false); await q.setRequestInterception(true);
  q.on('request', r => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else r.continue(); });
  await q.setViewport({ width: w, height: h }); await q.evaluateOnNewDocument(() => { try { localStorage.setItem('engezny.lang.v1', '"ar"'); localStorage.removeItem('engezny.overlay.v1'); } catch (e) {} }); return q; };
const s = await mk(); await s.goto('http://localhost:18080/#/cats', { waitUntil: 'networkidle0' }); await sleep(1800); await s.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); await s.evaluate(() => document.querySelector('.eg-pf-pop')?.remove()); await sleep(300);
let t = await s.evaluate(() => document.body.innerText); ok('category المذاكرة والتلخيص listed on cats page', t.includes('المذاكرة والتلخيص'));
await s.goto('http://localhost:18080/#/cat/study', { waitUntil: 'networkidle0' }); await sleep(1800); await s.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); await sleep(300);
t = await s.evaluate(() => document.body.innerText); const names = ['Gemini','ZensNote', 'GRASP', 'Reesheh', 'Humbot', 'NotebookLM', 'Textiaa', 'Studocu', 'Quizlet', 'Anki', 'QuillBot', 'Scribbr', 'Otter', 'Mindgrasp'];
const miss = names.filter(n => !t.includes(n)); ok('all 13 tools shown in study category; missing: ' + miss.join(','), miss.length === 0 && /14|Gemini/.test(t));
const hdr = await s.evaluate(() => document.querySelector('.eg-cat-head h1')?.innerText); console.log('H1', hdr);
const links = await s.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].map(a => a.href).filter(h => /zensnote|grasp|reesheh|humbot|notebooklm|textiaa|studocu|quizlet|ankiweb|quillbot|scribbr|otter|mindgrasp/.test(h)));
ok('official links present (' + links.length + ')', links.length >= 13);
await s.screenshot({ path: 'shots/study-cat.png' });
// price filters
const cnt = async (label) => { await s.evaluate((l) => [...document.querySelectorAll('.eg-controls button, [role=radio], .eg-seg button, button')].find(b => b.textContent.trim() === l)?.click(), label); await sleep(500); return s.evaluate(() => document.querySelectorAll('.eg-card').length); };
console.log('free', await cnt('مجاني'), 'limited', await cnt('بحدود'), 'paid', await cnt('مدفوع'), 'all', await cnt('الكل'));
// typo search on home
await s.goto('http://localhost:18080/#/cat/study', { waitUntil: 'networkidle0' }); await sleep(1500); await s.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); await s.evaluate(() => document.querySelector('.eg-pf-pop')?.remove());
await s.type('input[type=search]', 'كويزلت'); await sleep(900); t = await s.evaluate(() => document.body.innerText); ok('search كويزلت finds Quizlet', t.includes('Quizlet'));
await s.evaluate(() => { const i = document.querySelector('input[type=search]'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
await s.type('input[type=search]', 'تلخيص محاضره'); await sleep(900); t = await s.evaluate(() => document.body.innerText); ok('search تلخيص محاضره finds study tools', /Reesheh|ZensNote|Otter/.test(t));
ok('site no errors', s.errs.length === 0);
await s.goto('http://localhost:18080/#/cats', { waitUntil: 'networkidle0' }); await sleep(1500); t = await s.evaluate(() => document.body.innerText); ok('code category on cats page', t.includes('البرمجة والتطوير'));
await s.goto('http://localhost:18080/#/cat/code', { waitUntil: 'networkidle0' }); await s.reload({ waitUntil: 'networkidle0' }); await sleep(1800); await s.evaluate(() => document.querySelector('.eg-wel-x,.eg-wel-go')?.click()); await sleep(300);
for (let k = 0; k < 6; k++) { await s.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); document.querySelector('.fy-more')?.click(); }); await sleep(500); }
t = await s.evaluate(() => document.body.innerText); const cn = ['Gemini','DeepSeek','Google AI Studio','Visual Studio Code','GitHub Copilot','Cursor','Replit','Supabase','Netlify','freeCodeCamp','Bootstrap','Claude','ChatGPT','Ollama','Dreamweaver','Postman','LeetCode']; const ms = cn.filter(n => !t.includes(n)); ok('code cat shows tools; missing: ' + ms.join(','), ms.length === 0);
console.log('CARDS', await s.evaluate(() => document.querySelectorAll('.eg-card').length));
await s.evaluate(() => window.scrollTo(0, 0)); await sleep(400); await s.screenshot({ path: 'shots/code-cat.png' });
await s.type('input[type=search]', 'githb'); await sleep(900); const inps = await s.evaluate(() => [...document.querySelectorAll('input[type=search]')].map(e => e.value + '|' + e.placeholder)); console.log('INPUTS', JSON.stringify(inps)); t = await s.evaluate(() => document.body.innerText); console.log('CARDS2', await s.evaluate(() => document.querySelectorAll('.eg-card').length)); ok('typo githb finds GitHub in cat', t.includes('GitHub'));
ok('code page no errors', s.errs.length === 0);
// admin
await p.evaluate(() => go('cats')); await sleep(900); t = await p.evaluate(() => document.body.innerText); ok('admin categories lists study+code', t.includes('المذاكرة والتلخيص') && t.includes('البرمجة والتطوير'));
await p.evaluate(() => go('tools')); await sleep(900);
await p.evaluate(() => { const q = document.querySelector('#pane input[type=search]'); q.value = 'ستوديكو'; q.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(500);
t = await p.evaluate(() => document.querySelector('#pane').innerText); ok('admin tools search finds Studocu (typo-tolerant shared search)', t.includes('Studocu'));
await p.evaluate(() => { const q = document.querySelector('#pane input[type=search]'); q.value = 'كويزلات'; q.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(500);
t = await p.evaluate(() => document.querySelector('#pane').innerText); ok('admin typo كويزلات finds Quizlet', t.includes('Quizlet'));
await p.screenshot({ path: 'shots/adm18-study.png' });
ok('admin no errors', errs.length === 0);
console.log('FAILS', fail); await br.close(); process.exit(0);
