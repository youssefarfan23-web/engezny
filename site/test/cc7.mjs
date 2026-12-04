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
import { execSync } from 'child_process';
const G = makeBackend('/downloads/engezny-site/backend/Code.gs'); const AK = 'k'.repeat(40); G.CFG.ADMIN_KEY_HASH = crypto.createHash('sha256').update(AK).digest('hex');
http.createServer((q, r) => { let d = ''; q.on('data', c => d += c); q.on('end', () => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(G.call(JSON.parse(d)))); }); }).listen(8797);
const K = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 40);
const B = 'http://localhost:8799'; const HH = { 'content-type': 'application/json', authorization: 'Bearer ' + TOK, origin: 'http://localhost:8123' };
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
const call = async (m, path, body) => { const r = await fetch(B + path, { method: m, headers: HH, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, ...(await r.json()) }; };
const ev = (ip, e) => fetch(B + '/api/ev', { method: 'POST', headers: { 'content-type': 'text/plain', 'CF-Connecting-IP': ip, 'User-Agent': 'UA' + ip }, body: JSON.stringify({ e }) });
G.call({ action: 'signup', username: 'norm1', key: K('n'), display: 'Norm' }); G.call({ action: 'signup', username: 'eqcmd', key: K('e'), display: '=SUM(1+1)' });
let r = await call('POST', '/api/admin/cc/alerts/run'); ok(r.ok && r.created === 0, 'no data: no alerts invented');
for (let i = 1; i <= 8; i++) await ev('8.8.0.' + i, [{ t: 'pv', k: 'home' }, { t: 'q', k: 'zzz', z: 0 }]);
for (let i = 0; i < 3; i++) { const l = G.call({ action: 'login', username: 'norm1', key: K('n') }); await fetch(B + '/api/admin/session', { method: 'POST', headers: { origin: 'http://localhost:8123', 'content-type': 'application/json' }, body: JSON.stringify({ token: l.token }) }); }
r = await call('POST', '/api/admin/cc/alerts/run'); const L = await call('GET', '/api/admin/cc/alerts'); const kinds = L.items.map(x => x.kind); console.log('  alerts: ' + kinds.join(','));
ok(kinds.includes('search_none') && kinds.includes('denied_login'), 'alerts fire from real numbers (zero-result search, denied logins)');
ok(!kinds.includes('accounts_down'), 'no false accounts_down while the script answers');
const n0 = L.items.length; await call('POST', '/api/admin/cc/alerts/run'); ok((await call('GET', '/api/admin/cc/alerts')).items.length === n0, 'same alert does not repeat the same day');
ok((await call('PUT', '/api/admin/cc/alerts/' + L.items[0].id, { seen: true, starred: true })).ok && (await call('GET', '/api/admin/cc/alerts')).items.find(x => x.id === L.items[0].id).seen === 1, 'mark seen + star saved');
ok((await call('PUT', '/api/admin/cc/alerts/' + L.items[0].id, { seen: 'x' })).s === 400, 'bad value 400');
ok((await fetch(B + '/api/admin/cc/alerts', { headers: { origin: 'http://localhost:8123' } })).status === 401, 'alerts need owner session');
// UI
await p.evaluate(() => document.querySelector('[data-t=cc]').click()); await sleep(900); await p.evaluate(() => document.querySelector('[data-sub=al]').click()); await sleep(1800);
ok(await p.evaluate(() => document.querySelectorAll('#ccb [data-a]').length) >= 2, 'alerts tab lists alerts'); await p.screenshot({ path: 'shots/cc7-alerts-desktop.png' });
await p.evaluate(() => document.querySelector('[data-sub=ex]').click()); await sleep(900);
fs.rmSync('/tmp/dl', { recursive: true, force: true }); fs.mkdirSync('/tmp/dl'); const cdp = await p.createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: '/tmp/dl' });
const dl = async (kind, btn) => { await p.evaluate((k, b) => { document.querySelector('#exk').value = k; document.querySelector('#' + b).click(); }, kind, btn); await sleep(2000); };
await dl('users', 'excsv'); await dl('users', 'exxl'); await dl('daily', 'exxl'); await dl('tops', 'excsv');
const files = fs.readdirSync('/tmp/dl'); console.log('  downloaded: ' + files.join(', ')); ok(files.length === 4, 'CSV and Excel downloads work under the real CSP');
const csv = fs.readFileSync('/tmp/dl/engezny-users.csv', 'utf8'); ok(csv.charCodeAt(0) === 0xFEFF && /اسم المستخدم/.test(csv) && /norm1/.test(csv), 'CSV has BOM + Arabic header + real users');
ok(/'=SUM\(1\+1\)/.test(csv) && !/,=SUM/.test(csv), 'CSV formula injection neutralized (display name starting with =)');
ok(!/hash|salt|recovery|password/i.test(csv.split('\n')[0]) && !/[0-9a-f]{40,}/.test(csv), 'users export has no hash, salt, recovery or password');
try { const py = execSync('python3 -c "import openpyxl;wb=openpyxl.load_workbook(\'/tmp/dl/engezny-users.xlsx\');ws=wb.active;print(ws.max_row, ws.max_column, ws[\'A1\'].value, ws[\'A2\'].value, ws.sheet_view.rightToLeft)"').toString().trim(); console.log('  xlsx: ' + py); ok(/^3 7 اسم المستخدم/.test(py) && /True$/.test(py), 'Excel .xlsx opens in openpyxl with Arabic headers, RTL sheet'); } catch (e) { ok(false, 'xlsx read: ' + String(e).slice(0, 120)); }
try { const py2 = execSync('python3 -c "import openpyxl;ws=openpyxl.load_workbook(\'/tmp/dl/engezny-daily.xlsx\').active;print(ws.max_row, ws[\'B2\'].value.__class__.__name__)"').toString().trim(); ok(/int$/.test(py2), 'numbers are real numbers in Excel: ' + py2); } catch (e) { ok(false, 'xlsx2 ' + String(e).slice(0, 120)); }
// PDF: same print layout, rendered by Chrome print engine
await p.evaluate(() => { window.print = () => {}; document.querySelector('#exk').value = 'users'; document.querySelector('#expdf').click(); }); await sleep(1200);
await p.emulateMediaType('print'); await p.pdf({ path: 'shots/sample-export.pdf', format: 'A4', printBackground: true }); await p.emulateMediaType('screen');
ok(fs.statSync('shots/sample-export.pdf').size > 2000, 'PDF generated from the print layout');
ok(errs.length === 0, 'no errors ' + errs.join('|'));
console.log(fail ? 'FAILED ' + fail : 'ALL OK'); await br.close(); process.exit(0);
