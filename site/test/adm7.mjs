import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import crypto from 'crypto';
const pl = Buffer.from(JSON.stringify({ u: 'youssefarfanofficial', exp: Date.now() + 3600e3 })).toString('base64url');
const TOK = pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url');
const srv = http.createServer((q, r) => { const f = q.url.startsWith('/catalog') ? '/downloads/engezny-admin/catalog.json' : q.url.startsWith('/search.js') ? '/downloads/engezny-admin/search.js' : '/downloads/engezny-admin/index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const _pub = async () => (await (await fetch('http://localhost:8799/api/public')).json()).content.site || {};

{ const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.setViewport({ width: 1280, height: 900 }); await p.setRequestInterception(true);
  p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('engezny.pages.dev')) r.abort(); else r.continue(); });
  await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
  await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), TOK);
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);
  await p.evaluate(() => document.querySelector('[data-t="prompt"]')?.click()); await sleep(700);
  for (const [q, want] of [['chatgbt', 'ChatGPT'], ['midjorney', 'Midjourney'], ['جينسبارك', 'Genspark'], ['كلود', 'Claude']]) {
    await p.$eval('#p_q', (e) => { e.value = ''; }); await p.type('#p_q', q); await sleep(500);
    const r = await p.evaluate(() => [...document.querySelectorAll('#p_list .t b')].map(x => x.textContent).slice(0, 4)); console.log(q, r.join(' | ')); ok('admin prompt list: "' + q + '" finds ' + want, r.some(x => x.toLowerCase().includes(want.toLowerCase())));
  }
  await p.screenshot({ path: '/downloads/engezny-site/shots/fz-admin.png' });
  ok('errors ' + errs.join('|'), errs.length === 0);
}
console.log('FAILS', fail); await br.close(); srv.close(); process.exit(0);
