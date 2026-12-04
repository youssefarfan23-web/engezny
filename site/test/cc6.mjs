// Admin with the real CSP header (from admin/_headers) served locally, forged-session against local worker :8799. Visits every tab and reports CSP violations.
import { makeBackend } from './gas-mock.mjs'; import puppeteer from 'puppeteer-core'; import http from 'http'; import fs from 'fs'; import crypto from 'crypto';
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
const G = makeBackend('/downloads/engezny-site/backend/Code.gs'); const AK = 'k'.repeat(40); G.CFG.ADMIN_KEY_HASH = crypto.createHash('sha256').update(AK).digest('hex');
http.createServer((q, r) => { let d = ''; q.on('data', c => d += c); q.on('end', () => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(G.call(JSON.parse(d)))); }); }).listen(8797);
const K = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 40);
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
const forge = (o) => { const pl = Buffer.from(JSON.stringify(o)).toString('base64url'); return pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url'); };
const sup = G.call({ action: 'signup', username: 'supp1', key: K('x'), display: 'Supp' }).user, ana = G.call({ action: 'signup', username: 'anal1', key: K('y'), display: 'Anal' }).user; G.call({ action: 'signup', username: 'mem1', key: K('z'), display: 'Mem' });
const nav = () => p.evaluate(() => [...document.querySelectorAll('.side [data-t]')].map(b => b.dataset.t));
// 1) owner: team tab
await p.evaluate(() => document.querySelector('[data-t=staff]').click()); await sleep(1200);
ok((await nav()).includes('staff') && (await nav()).includes('tools') && (await nav()).includes('cc'), 'owner sees everything incl. team tab');
for (const [u, r] of [['supp1', 'support'], ['anal1', 'analyst']]) { await p.evaluate((u, r) => { document.querySelector('#sfu').value = u; document.querySelector('#sfr').value = r; document.querySelector('#sfa').click(); }, u, r); await sleep(1500); }
ok(await p.evaluate(() => document.querySelectorAll('#sfl .item').length) === 2, 'UI added 2 staff members');
await p.evaluate(() => document.querySelector('#sfu').value = 'mem1'); await p.evaluate(() => { document.querySelector('#sfu').value = 'youssefarfanofficial'; document.querySelector('#sfa').click(); }); await sleep(1200);
ok(/ثابت/.test(await p.evaluate(() => document.querySelector('#sfm').textContent)), 'adding the owner name is refused with a clear message');
await p.screenshot({ path: 'shots/cc5-team-desktop.png' });
// 2) support: limited nav, no password/delete buttons
const asRole = async (acct, roleName) => { const tok = forge({ u: acct.username, id: acct.id, exp: Date.now() + 1e6 }); await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), tok); await p.reload({ waitUntil: 'networkidle0' }); await sleep(1500); };
await asRole(sup, 'support'); const n1 = await nav(); console.log('  support nav: ' + n1.join(','));
ok(!n1.includes('tools') && !n1.includes('staff') && !n1.includes('settings') && !n1.includes('log') && n1.includes('cc') && n1.includes('reports'), 'support nav is limited (no content, settings, log, team)');
await p.evaluate(() => document.querySelector('[data-t=cc]').click()); await sleep(1200);
const subs = await p.evaluate(() => [...document.querySelectorAll('#ccsub [data-sub]')].map(b => b.dataset.sub)); ok(subs.length === 1 && subs[0] === 'us', 'support Control Center shows only Users');
await sleep(1500); ok(!(await p.evaluate(() => !!document.querySelector('#cnb'))), 'support has no manual-create form');
await p.evaluate(() => document.querySelector('#cul [data-u]').click()); await sleep(600);
const bt = await p.evaluate(() => ({ ban: !!document.querySelector('#cuban'), pw: !!document.querySelector('#cupw'), del: !!document.querySelector('#cudel') })); ok(bt.ban && !bt.pw && !bt.del, 'support can ban but sees no password reset or delete');
await p.screenshot({ path: 'shots/cc5-support-desktop.png' });
// 3) analyst
await asRole(ana, 'analyst'); const n2 = await nav(); console.log('  analyst nav: ' + n2.join(','));
ok(n2.includes('cc') && !n2.includes('tools') && !n2.includes('comments') && !n2.includes('staff'), 'analyst sees analytics only');
await p.evaluate(() => document.querySelector('[data-t=cc]').click()); await sleep(1500); await p.evaluate(() => document.querySelector('[data-sub=us]').click()); await sleep(1500); await p.evaluate(() => document.querySelector('#cul [data-u]').click()); await sleep(600);
ok(!(await p.evaluate(() => !!document.querySelector('#cuact'))) && await p.evaluate(() => document.querySelector('#cuns').disabled), 'analyst user page is read-only');
await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); await sleep(600); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no overflow on phone'); await p.screenshot({ path: 'shots/cc5-analyst-phone.png' });
await p.setViewport({ width: 1280, height: 900 }); const tk = forge({ u: 'youssefarfanofficial', exp: Date.now() + 1e6 }); await p.evaluate((t) => sessionStorage.setItem('eg.admin', JSON.stringify({ sess: t, who: 'x', exp: Date.now() + 1e6 })), tk); await p.reload({ waitUntil: 'networkidle0' }); await sleep(1200);
await p.evaluate(() => document.querySelector('[data-t=staff]').click()); await sleep(1000); await p.setViewport({ width: 390, height: 800, isMobile: true, hasTouch: true }); await sleep(500); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'team tab: no overflow on phone'); await p.screenshot({ path: 'shots/cc5-team-phone.png' });
ok(errs.length === 0, 'no errors ' + errs.join('|'));
console.log(fail ? 'FAILED ' + fail : 'ALL OK'); await br.close(); process.exit(0);
