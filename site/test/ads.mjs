import puppeteer from 'puppeteer-core'; import { start } from './server.mjs'; import crypto from 'crypto';
const srv = start(); const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' }); const sleep = t => new Promise(r => setTimeout(r, t));
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
const pl = Buffer.from(JSON.stringify({ u: 'youssefarfanofficial', exp: Date.now() + 3600e3 })).toString('base64url'); const TOK = pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url');
const A = { Authorization: 'Bearer ' + TOK, 'Content-Type': 'application/json' }; const W = 'http://localhost:8799';
const put = (v) => fetch(W + '/api/admin/content/ads', { method: 'PUT', headers: A, body: JSON.stringify({ value: v }) }).then(async r => [r.status, await r.json()]);
ok((await put({ on: true, ack: true, client: 'ca-pub-1234567890123456', slots: { home: '1234567890', list: '', bottom: '' } }))[0] === 200, 'valid ads config saved');
ok((await put({ on: true, client: '<script>', slots: {} }))[0] === 400, 'bad client rejected');
ok((await put({ on: true, client: '', slots: { home: 'x"><img' } }))[0] === 400, 'bad slot rejected');
ok((await fetch(W + '/api/admin/content/ads', { method: 'PUT', body: '{}' })).status === 401, 'no auth rejected');
const pub = await fetch(W + '/api/public').then(r => r.json()); ok(pub.content.ads && pub.content.ads.client === 'ca-pub-1234567890123456', 'config readable in public data (ids are public by nature)');
// site with ads switched ON in data: still nothing loads
const reqs = []; const cx = await br.createBrowserContext(); const p = await cx.newPage(); await p.setRequestInterception(true);
p.on('request', r => { const u = r.url(); reqs.push(u); if (u.includes('workers.dev')) r.abort(); else r.continue(); });
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); await p.goto('http://localhost:18080/', { waitUntil: 'load' }); await sleep(2000);
ok(!reqs.some(u => /google(syndication|adservices)|doubleclick|adsbygoogle/.test(u)), 'no Google ad requests');
ok(await p.evaluate(() => !document.querySelector('ins.adsbygoogle, [data-ad-slot], script[src*="google"]')), 'no ad elements or scripts in the page');
await br.close(); srv.close?.(); console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(fail ? 1 : 0);
