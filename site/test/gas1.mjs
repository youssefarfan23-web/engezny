import vm from 'vm'; import fs from 'fs'; import crypto from 'crypto'; import os from 'os';
const code = fs.readFileSync('/downloads/engezny-site/backend/Code.gs', 'utf8');
const sheets = {}; const props = {};
const mkSheet = (n) => { const rows = []; const sh = { rows, getLastRow: () => rows.length, appendRow: (r) => rows.push(r.slice()), setFrozenRows() {},
  getRange: (r, c, nr = 1, nc = 1) => ({ getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; o.push(Array.from({ length: nc }, (_, k) => row[c - 1 + k] ?? '')); } return o; },
    setValues: (v) => { v.forEach((row, i) => { rows[r - 1 + i] = rows[r - 1 + i] || []; row.forEach((x, k) => rows[r - 1 + i][c - 1 + k] = x); }); }, setValue: (x) => { rows[r - 1] = rows[r - 1] || []; rows[r - 1][c - 1] = x; },
    createTextFinder: (t) => ({ matchEntireCell() { return this; }, matchCase() { return this; }, findNext: () => { for (let i = 0; i < nr; i++) { if (String((rows[r - 1 + i] || [])[c - 1]) === t) return { getRow: () => r + i }; } return null; } }) }) }; sheets[n] = sh; return sh; };
const ctx = { console, Date, JSON, Math, String, Number, Array, Object, Error, RegExp,
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => mkSheet(n) }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => props[k] = v }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  Utilities: { computeDigest: (a, t) => Array.from(crypto.createHash('sha256').update(t, 'utf8').digest()).map(b => b > 127 ? b - 256 : b), getUuid: () => crypto.randomUUID(), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 } },
  ContentService: { createTextOutput: (s) => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 1 } } };
vm.createContext(ctx); vm.runInContext(code, ctx);
const call = (o) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }).s);
let fail = 0; const ok = (m, c) => { console.log((c ? 'ok' : 'FAIL') + ' - ' + m); if (!c) fail++; };
const key = (c) => c.repeat(40);
const su = call({ action: 'signup', username: 'sara_test', display: 'Sara', key: key('a'), device: {} }); ok('signup works (old behavior)', su.ok);
call({ action: 'signup', username: 'omar_test', display: 'Omar', key: key('b'), device: {} });
const lg = call({ action: 'login', username: 'sara_test', key: key('a'), remember: false, device: {} }); ok('login works (old behavior)', lg.ok && lg.token);
ok('me works', call({ action: 'me', token: lg.token }).ok);
const AK = fs.readFileSync(os.homedir() + '/.engezny-adminkey', 'utf8').trim();
ok('no key rejected', call({ action: 'adminUsers' }).error === 'unauthorized');
ok('user token is not an admin key', call({ action: 'adminUsers', adminKey: lg.token }).error === 'unauthorized');
ok('wrong key rejected', call({ action: 'adminUsers', adminKey: 'x'.repeat(64) }).error === 'unauthorized');
const r = call({ action: 'adminUsers', adminKey: AK }); ok('right key lists 2 users', r.ok && r.total === 2);
const raw = JSON.stringify(r); ok('no hash/salt/avatar/recovery fields', !/"hash"|"salt"|"avatar"|"recovery"|"key"/.test(raw) && !raw.includes(lg.token));
const sara = r.users.find(u => u.username === 'sara_test'); ok('active session counted', sara.activeSessions === 2 && sara.lastSeen > 0);
console.log('FAILS', fail);
