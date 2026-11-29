// Admin with the real CSP header (from admin/_headers) served locally, forged-session against local worker :8799. Visits every tab and reports CSP violations.
import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import crypto from 'crypto';
const hdrs = fs.readFileSync('/downloads/engezny-admin/_headers', 'utf8').split('\n').filter(l => /^\s+\S+:/.test(l)).map(l => l.trim().split(/:\s(.*)/s).slice(0, 2));
const pl = Buffer.from(JSON.stringify({ u: 'youssefarfanofficial', exp: Date.now() + 3600e3 })).toString('base64url'); const TOK = pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url');
const srv = http.createServer((q, r) => { const f = q.url.startsWith('/catalog') ? 'catalog.json' : q.url.startsWith('/search.js') ? 'search.js' : q.url.startsWith('/ext-seed.js') ? 'ext-seed.js' : 'index.html'; const h = Object.fromEntries(hdrs); h['Content-Type'] = f.endsWith('json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'text/html'; r.writeHead(200, h); r.end(fs.readFileSync('/downloads/engezny-admin/' + f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = (t) => new Promise(r => setTimeout(r, t));
const p = await br.newPage(); const errs = []; p.on('pageerror', e => errs.push('PE ' + e.message)); p.on('console', m => /Content Security|Refused|violat/i.test(m.text()) && errs.push('CSP ' + m.text().slice(0, 220))); p.on('dialog', d => d.accept());
await p.setViewport({ width: 1280, height: 900 }); await p.setRequestInterception(true);
p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('engezny.pages.dev')) r.respond({ status: 200, contentType: 'text/html', body: '<html>site</html>' }); else r.continue(); });
await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), TOK);
await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);

await p.evaluate(() => document.querySelector('[data-t=tools]').click()); await sleep(900);
await p.evaluate(() => document.querySelector('[data-t=dash]').click()); await sleep(1200); console.log('dash', await p.evaluate(() => document.querySelector('#pane').innerText.includes('لينكات المفضلة المشاركة')), await p.evaluate(() => S.dash && S.dash.shares)); await p.screenshot({path:'shots/x6-admin.png', fullPage:true}); console.log('top card', await p.evaluate(() => document.querySelector('#pane').innerText.includes('الأكثر استخدامًا')));
await p.evaluate(() => document.querySelector('[data-t=freel]').click()); await sleep(800);
await p.type('#fq', 'Photoshop'); await sleep(500); await p.evaluate(() => document.querySelector('[data-pk]').click()); await sleep(400);
await p.evaluate(() => { document.querySelector('#f_s').value = 'paid'; document.querySelector('#f_ar').value = 'مدفوع بالاشتراك'; document.querySelector('#f_en').value = 'Subscription'; document.querySelector('#f_u').value = 'https://www.adobe.com/products/photoshop.html'; });
await p.evaluate(() => document.querySelector('#f_ok').click()); await sleep(300); await p.evaluate(() => document.querySelector('#fl_sv').click()); await sleep(1500);
await p.screenshot({ path: 'shots/x4-admin.png' });
let pub = await (await fetch('http://localhost:8799/api/public')).json(); console.log('saved', JSON.stringify(pub.content.freel));
const H = { 'content-type': 'application/json', authorization: 'Bearer ' + TOK, origin: 'http://localhost:8123' };
for (const v of [{ 5: { s: 'free', ar: 'a', en: 'b', url: 'http://x.com' } }, { 5: { s: 'maybe' } }, { 5: { s: 'free', ar: '<b>', en: '' } }]) console.log('bad status', (await fetch('http://localhost:8799/api/admin/content/freel', { method: 'PUT', headers: H, body: JSON.stringify({ value: v }) })).status);
console.log('ERRS', [...new Set(errs)]); await br.close(); srv.close(); process.exit(0);
