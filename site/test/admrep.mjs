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


for (const [i, k] of [[7, 'paid'], [8, 'broken'], [9, 'other']]) await fetch('http://localhost:8799/api/report', { method: 'POST', headers: { 'content-type': 'application/json', 'CF-Connecting-IP': '9.9.9.' + i }, body: JSON.stringify({ id: i, kind: k, note: '<b>x</b> ملاحظة ' + i }) });
await p.evaluate(() => document.querySelector('[data-t=reports]').click()); await sleep(1000);
console.log('cards', await p.evaluate(() => document.querySelectorAll('#rl [data-id]').length), 'badge', await p.evaluate(() => document.querySelector('[data-t=reports] .badge')?.innerText));
console.log('html escaped', await p.evaluate(() => !document.querySelector('#rl b') ));
await p.type('#rq', 'ابسكايل'); await sleep(500); console.log('search upscayl', await p.evaluate(() => [...document.querySelectorAll('#rl [data-id] b')].map(x => x.innerText).join(',')));
await p.evaluate(() => { const i = document.querySelector('#rq'); i.value = ''; i.dispatchEvent(new Event('input')); }); await sleep(400);
await p.screenshot({ path: 'shots/s4-admin.png' });
await p.evaluate(() => document.querySelector('#rl [data-a=dismiss]').click()); await sleep(900);
console.log('after approve cards pending', await p.evaluate(() => document.querySelectorAll('#rl [data-id]').length));
console.log('public', JSON.stringify(await (await fetch('http://localhost:8799/api/reports')).json()));
console.log('errs', JSON.stringify(errs));
await br.close(); process.exit(0);
