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
await p.evaluate(() => document.querySelector('[data-t=stacks]').click()); await sleep(900);
console.log('stacks shown', await p.evaluate(() => document.querySelectorAll('[data-s]').length));
await p.screenshot({ path: 'shots/x3-admin.png' });
await p.evaluate(() => document.querySelector('#st_add').click()); await sleep(300);
await p.evaluate(() => { const c = [...document.querySelectorAll('[data-s]')].pop(); const i = c.querySelectorAll(':scope > .row [data-f]'); i[0].value = 'mine'; i[1].value = 'ستاكي'; i[2].value = 'Mine'; const pc = c.querySelector('[data-p]'); pc.querySelector('[data-f=ar]').value = 'خطوة'; pc.querySelector('[data-f=en]').value = 'Step'; });
await p.type('[data-q="5.0"]', 'Canva'); await sleep(500); await p.evaluate(() => document.querySelector('[data-pick]')?.click()); await sleep(300);
await p.evaluate(() => document.querySelector('#st_sv').click()); await sleep(1500); console.log('msg', await p.evaluate(() => document.querySelector('#sm')?.innerText + '|' + document.querySelector('[data-q="5.0"]')?.value + '|' + document.querySelector('[data-r="5.0"]')?.innerText));
let pub = await (await fetch('http://localhost:8799/api/public')).json(); console.log('saved stacks', pub.content.stacks?.length, JSON.stringify(pub.content.stacks?.at(-1)));
// bad payload rejected by the Worker
const bad = await fetch('http://localhost:8799/api/admin/content/stacks', { method: 'PUT', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + TOK, origin: 'http://localhost:8123' }, body: JSON.stringify({ value: [{ id: 'X Y', ar: 'a', steps: [] }] }) }); console.log('bad status', bad.status);
await p.evaluate(() => document.querySelector('#st_rs').click()); await sleep(1200);
pub = await (await fetch('http://localhost:8799/api/public')).json(); console.log('after reset stacks override', JSON.stringify(pub.content.stacks ?? null));
console.log('ERRS', [...new Set(errs)]); await br.close(); srv.close(); process.exit(0);
