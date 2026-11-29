import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import crypto from 'crypto';
const pl = Buffer.from(JSON.stringify({ u: 'youssefarfanofficial', exp: Date.now() + 3600e3 })).toString('base64url');
const TOK = pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url');
const srv = http.createServer((q, r) => { const f = q.url.startsWith('/catalog') ? '/downloads/engezny-admin/catalog.json' : q.url.startsWith('/search.js') ? '/downloads/engezny-admin/search.js' : '/downloads/engezny-admin/index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8123);
const br = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: 'new' });
const sleep = (t) => new Promise(r => setTimeout(r, t)); let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const pub = async () => (await (await fetch('http://localhost:8799/api/public')).json()).content.site || {};
for (const W of [390, 1280]) {
  const cx = await br.createBrowserContext(); const p = await cx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.setViewport({ width: W, height: 900, isMobile: W < 700 }); await p.setRequestInterception(true);
  p.on('request', (r) => { const u = r.url(); if (u.includes('engezny-api.youssefarfan23.workers.dev')) r.continue({ url: u.replace('https://engezny-api.youssefarfan23.workers.dev', 'http://localhost:8799') }); else if (u.includes('engezny.pages.dev')) r.abort(); else r.continue(); });
  await p.goto('http://localhost:8123/', { waitUntil: 'networkidle0' });
  await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), TOK);
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(800);
  const tab = async (t) => { await p.evaluate((t) => { const b = document.querySelector('[data-t=' + t + ']'); b.click(); }, t); await sleep(600); };
  const set = async (id, v) => { await p.$eval('#' + id, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v); };
  const click = async (id) => { await p.evaluate((id) => document.getElementById(id).click(), id); await sleep(1500); };
  // locked badges gone?
  for (const t of ['settings', 'hf', 'design', 'home', 'banners']) ok(W + ' ' + t + ' enabled', await p.$eval('[data-t=' + t + ']', e => !e.disabled));
  await tab('settings'); await set('s_title', 'عنوان من الأدمن'); await set('s_desc', 'وصف'); await set('s_facebook', 'https://facebook.com/eg'); await set('s_x', 'http://bad.com');
  await click('s_sv'); ok(W + ' http url rejected (nothing saved)', !(await pub()).settings);
  await set('s_x', ''); await click('s_sv'); let s = await pub(); ok(W + ' settings saved in DB', s.settings && s.settings.title === 'عنوان من الأدمن' && s.settings.social.facebook === 'https://facebook.com/eg');
  await p.screenshot({ path: `shots/adm5-settings-${W}.png` });
  await tab('hf'); await p.evaluate(() => document.querySelector('[data-addlink=h_links]').click()); await sleep(200);
  await p.evaluate(() => { const r = document.querySelector('#h_links .lrow'); const f = (k, v) => { const e = r.querySelector('[data-k=' + k + ']'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }; f('ar', 'مدونة'); f('url', 'https://example.com/b'); });
  await p.evaluate(() => { document.getElementById('h_favs').click(); }); await set('f_cp', '© اختبار'); await click('h_sv'); s = await pub();
  ok(W + ' hf saved', s.hf && s.hf.header.links.length === 1 && s.hf.header.hide.includes('favs') && s.hf.footer.copyright === '© اختبار' && s.settings.title === 'عنوان من الأدمن');
  await p.screenshot({ path: `shots/adm5-hf-${W}.png` });
  await tab('design'); await set('d_ph', '#d9468f'); await set('d_f', 'Cairo'); await p.evaluate(() => { const e = document.getElementById('d_r'); e.value = 6; e.dispatchEvent(new Event('input', { bubbles: true })); }); await click('d_sv2'); s = await pub();
  ok(W + ' design saved', s.design && s.design.primary === '#d9468f' && s.design.radius === 6 && s.design.font === 'Cairo');
  await tab('home'); await p.evaluate(() => document.querySelector('[data-dn="1"]').click()); await sleep(200); await p.evaluate(() => document.getElementById('hv_cta').click()); await click('hm_sv'); s = await pub();
  ok(W + ' home saved', s.home && s.home.hidden.includes('cta') && s.home.order.length === 6 && s.home.order[1] !== 'recent');
  await p.screenshot({ path: `shots/adm5-home-${W}.png` });
  await tab('banners'); await p.evaluate(() => document.getElementById('b_on').click()); await set('b_tar', 'إعلان'); await set('b_ch', '#112233'); await click('b_sv'); s = await pub();
  ok(W + ' banner saved', s.banner && s.banner.on && s.banner.textAr === 'إعلان' && s.banner.color === '#112233');
  await p.screenshot({ path: `shots/adm5-banner-${W}.png` });
  // reset one section keeps others
  await p.evaluate(() => { document.getElementById('b_rs').click(); }); await sleep(1500); s = await pub(); ok(W + ' banner reset keeps others', !s.banner && s.design && s.hf);
  await tab('prompt'); await p.evaluate(() => document.getElementById('p_on').click()); await p.evaluate(() => document.querySelector('[data-ex]').click()); await set('p_sta', 'اختصار تجربة'); await click('p_sv'); s = await pub();
  ok(W + ' prompt settings saved', s.prompt && s.prompt.on === false && s.prompt.shortcutTitleAr === 'اختصار تجربة' && s.prompt.excluded.length === 1 && s.design && s.hf && !s.banner);
  await p.screenshot({ path: `shots/adm5-prompt-${W}.png` });

  // permissions: no token -> rejected
  const bad = await fetch('http://localhost:8799/api/admin/content/site', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: '{"value":{"x":1}}' }); ok(W + ' no-session PUT rejected (' + bad.status + ')', bad.status === 401 || bad.status === 403);
  const arr = await fetch('http://localhost:8799/api/admin/content/site', { method: 'PUT', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + TOK, 'x-session': TOK }, body: '{"value":[1]}' }); console.log('array put status', arr.status);
  ok(W + ' no page errors ' + errs.join('|'), errs.length === 0);
  await fetch('http://localhost:8799/api/admin/content/site', { method: 'DELETE', headers: { authorization: 'Bearer ' + TOK, 'x-session': TOK } }).catch(() => {});
  await cx.close();
}
console.log('FAILS', fail); await br.close(); srv.close(); process.exit(0);
