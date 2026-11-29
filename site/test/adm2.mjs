import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs';
const TOK='eyJ1IjoieW91c3NlZmFyZmFub2ZmaWNpYWwiLCJleHAiOjE3OTU2NTUyMjYxMjZ9.tXaZalJNYagAzeu3zzRlZ2Pxw3iZOb2FCzZaoPEq8tI';
const srv = http.createServer((q, r) => { const f = q.url.startsWith('/catalog') ? '/downloads/engezny-admin/catalog.json' : '/downloads/engezny-admin/index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('json') ? 'application/json' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const pub = async () => (await fetch('http://localhost:8799/api/public')).json();
for (const W of [390, 1280]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setViewport({ width: W, height: 900, isMobile: W < 700 }); await p.setRequestInterception(true);
  p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else r.continue(); });
  await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
  await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), TOK);
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);
  await p.evaluate(() => document.querySelector('[data-t=cats]').click()); await sleep(500);
  ok(W + ' category rows show counts', await p.$$eval('.item .badge', e => e.some(x => /\d+ أداة/.test(x.textContent))));
  ok(W + ' uncategorized entry exists', !!(await p.$('#unc')));
  // open first category 'ai'
  await p.evaluate(() => document.querySelector('.item[data-id=ai]').click()); await sleep(500);
  const n0 = await p.$$eval('[data-rm]', e => e.length); ok(W + ' category view lists tools ('+n0+')', n0 > 3);
  await p.screenshot({ path: 'shots/adm2-cat-'+W+'.png' });
  const rmId = await p.$eval('[data-rm]', e => e.dataset.rm);
  await p.click('[data-rm="'+rmId+'"]'); await sleep(1200);
  ok(W + ' removed: count drops', (await p.$$eval('[data-rm]', e => e.length)) === n0 - 1);
  let j = await pub(); const row = j.tools.find(t => String(t.id) === String(rmId)); ok(W + ' saved in real DB (override row): ' + JSON.stringify(row && { cat: row.cat, cats: row.cats }), !!row && !(row.cats || []).includes('ai'));
  // re-add
  await p.type('#cqi', ''); const cnt = await p.$$eval('[data-add]', e => e.length); ok(W + ' add candidates shown', cnt > 0);
  const addId = await p.$eval('[data-add]', e => e.dataset.add); await p.click('[data-add="'+addId+'"]'); await sleep(1200);
  ok(W + ' added: count up', (await p.$$eval('[data-rm]', e => e.length)) === n0);
  j = await pub(); const r2 = j.tools.find(t => String(t.id) === String(addId)); ok(W + ' add saved to DB', !!r2 && r2.cats.includes('ai'));
  // make one tool uncategorized: tool with single cat -> remove from that cat
  await p.click('#bk'); await sleep(400);
  const first = await p.$$eval('.item[data-id]', e => e.map(x => x.dataset.id).filter(x => x !== 'ai')[3]);
  await p.evaluate((id) => document.querySelector('.item[data-id="'+id+'"]').click(), first); await sleep(500);
  const target = await p.$eval('[data-rm]', e => e.dataset.rm); await p.click('[data-rm="'+target+'"]'); await sleep(1200);
  await p.click('#bk'); await sleep(300);
  const unTxt = await p.$eval('#unc .badge', e => e.textContent); ok(W + ' uncategorized count >=1 (' + unTxt + ')', +unTxt >= 1);
  await p.click('#unc'); await sleep(500);
  const nu = await p.$$eval('[data-set]', e => e.length); ok(W + ' uncategorized list shows ' + nu, nu >= 1);
  await p.screenshot({ path: 'shots/adm2-unc-'+W+'.png' });
  if (nu) { const id0 = await p.$eval('[data-set]', e => e.dataset.set); await p.click('[data-set="'+id0+'"]'); await sleep(1200); ok(W + ' assign works', (await p.$$eval('[data-set]', e => e.length)) === nu - 1); }
  ok(W + ' no overflow', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
  ok(W + ' no page errors ' + errs.join('|'), errs.length === 0); await cx.close();
}
await br.close(); srv.close(); process.exit(fail ? 1 : 0);
