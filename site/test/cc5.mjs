// Roles/permissions security matrix against a local Worker (:8799) + mock accounts script (:8797). Never touches the real owner account.
import { makeBackend } from './gas-mock.mjs'; import http from 'http'; import crypto from 'crypto';
const G = makeBackend('/downloads/engezny-site/backend/Code.gs'); const AK = 'k'.repeat(40); G.CFG.ADMIN_KEY_HASH = crypto.createHash('sha256').update(AK).digest('hex');
http.createServer((q, r) => { let d = ''; q.on('data', c => d += c); q.on('end', () => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(G.call(JSON.parse(d)))); }); }).listen(8797);
const B = 'http://localhost:8799', O = { origin: 'http://localhost:8123' };
const forge = (o) => { const pl = Buffer.from(JSON.stringify(o)).toString('base64url'); return pl + '.' + crypto.createHmac('sha256', 'testsecret').update(pl).digest('base64url'); };
const OWN = forge({ u: 'youssefarfanofficial', exp: Date.now() + 3600e3 });
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok - ' : 'FAIL - ') + m); if (!c) fail++; };
const K = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 40);
const rq = async (tok, m, path, body) => { const r = await fetch(B + path, { method: m, headers: { ...O, 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const mk = (n) => G.call({ action: 'signup', username: n, key: K('pw' + n), display: n }).user;
const U = {}; for (const n of ['mgr1', 'edi1', 'ana1', 'sup1', 'plain1', 'ghost1', 'extra1']) U[n] = mk(n);
const ROLE = { mgr1: 'manager', edi1: 'editor', ana1: 'analyst', sup1: 'support' };
for (const [n, r] of Object.entries(ROLE)) { const a = await rq(OWN, 'POST', '/api/admin/staff', { username: n, role: r }); ok(a.s === 200, 'owner adds ' + n + ' as ' + r); }
ok((await rq(OWN, 'POST', '/api/admin/staff', { username: 'youssefarfanofficial', role: 'manager' })).j.error === 'owner_fixed', 'cannot add the owner username as staff');
ok((await rq(OWN, 'POST', '/api/admin/staff', { username: 'nobody99', role: 'manager' })).j.error === 'user_not_found', 'unknown account cannot be added');
ok((await rq(OWN, 'POST', '/api/admin/staff', { username: 'plain1', role: 'god' })).s === 400, 'invalid role refused');
// real login flow for staff through /session
const sess = {}; for (const n of [...Object.keys(ROLE), 'plain1']) { const l = G.call({ action: 'login', username: n, key: K('pw' + n) }); const r = await fetch(B + '/api/admin/session', { method: 'POST', headers: { ...O, 'content-type': 'application/json' }, body: JSON.stringify({ token: l.token }) }); const j = await r.json(); sess[n] = j; }
ok(Object.keys(ROLE).every(n => sess[n].ok && sess[n].role === ROLE[n]), 'staff log in through the normal flow and get their role');
ok(!sess.plain1.ok && sess.plain1.error === 'not_admin', 'a normal account that is not staff is still refused');
const T = (n) => sess[n].session;
const R = (n) => (n === 'owner' ? OWN : n === 'none' ? null : T(n));
const id = U.plain1.id;
// route matrix: [label, method, path, body, roles allowed]
const ALL = ['owner', 'mgr1', 'edi1', 'ana1', 'sup1'];
const M = [
  ['dashboard', 'GET', '/api/admin/dashboard', null, ALL], ['all', 'GET', '/api/admin/all', null, ALL], ['me', 'GET', '/api/admin/me', null, ALL],
  ['cc overview', 'GET', '/api/admin/cc/overview?p=7', null, ['owner', 'mgr1', 'ana1']], ['insights list', 'GET', '/api/admin/cc/insights', null, ['owner', 'mgr1', 'ana1']], ['insights run', 'POST', '/api/admin/cc/insights/run', null, ['owner', 'mgr1', 'ana1']],
  ['alerts list', 'GET', '/api/admin/cc/alerts', null, ['owner', 'mgr1', 'ana1']], ['alerts run', 'POST', '/api/admin/cc/alerts/run', null, ['owner', 'mgr1', 'ana1']], ['alert update', 'PUT', '/api/admin/cc/alerts/1', { seen: true }, ['owner', 'mgr1', 'ana1']],
  ['users list', 'GET', '/api/admin/users', null, ['owner', 'mgr1', 'ana1', 'sup1']], ['notes read', 'GET', '/api/admin/cc/notes', null, ['owner', 'mgr1', 'ana1', 'sup1']], ['note write', 'PUT', '/api/admin/cc/note', { id, note: 'x' }, ['owner', 'mgr1', 'sup1']],
  ['ban', 'POST', '/api/admin/cc/user-act', { op: 'ban', id }, ['owner', 'mgr1', 'sup1']], ['unban', 'POST', '/api/admin/cc/user-act', { op: 'unban', id }, ['owner', 'mgr1', 'sup1']],
  ['reset password', 'POST', '/api/admin/cc/user-act', { op: 'set_password', id, key: K('zzz') }, ['owner', 'mgr1']], ['create user', 'POST', '/api/admin/cc/user-act', { op: 'create', username: 'made_' + Math.random().toString(36).slice(2, 6), key: K('c') }, ['owner', 'mgr1']],
  ['delete user (wrong name, only checks permission)', 'POST', '/api/admin/cc/user-act', { op: 'delete', id, confirm: 'nope' }, ['owner']],
  ['audit', 'GET', '/api/admin/audit', null, ['owner', 'mgr1']], ['restore', 'POST', '/api/admin/restore', { id: 1 }, ['owner', 'mgr1']],
  ['reports', 'GET', '/api/admin/reports', null, ['owner', 'mgr1', 'edi1', 'sup1']], ['comments', 'GET', '/api/admin/comments', null, ['owner', 'mgr1', 'edi1', 'sup1']],
  ['media list', 'GET', '/api/admin/media', null, ['owner', 'mgr1', 'edi1']], ['bulk', 'POST', '/api/admin/bulk', { op: 'x' }, ['owner', 'mgr1', 'edi1']],
  ['tools create', 'POST', '/api/admin/tools', { name: 'x' }, ['owner', 'mgr1', 'edi1']], ['cats edit', 'PUT', '/api/admin/cats/zz', { name: 'x' }, ['owner', 'mgr1', 'edi1']],
  ['content about', 'PUT', '/api/admin/content/about', { value: 'x' }, ['owner', 'mgr1', 'edi1']], ['content logo (settings)', 'PUT', '/api/admin/content/logo', { value: 'x' }, ['owner', 'mgr1']], ['content ads', 'PUT', '/api/admin/content/ads', { value: '{}' }, ['owner']],
  ['staff list', 'GET', '/api/admin/staff', null, ['owner']], ['staff add', 'POST', '/api/admin/staff', { username: 'extra1', role: 'editor' }, ['owner']], ['staff update', 'PUT', '/api/admin/staff/' + U.edi1.id, { role: 'editor' }, ['owner']], ['staff delete (bad id only checks permission)', 'DELETE', '/api/admin/staff/u_nonexist1', null, ['owner']],
  ['unknown admin path', 'GET', '/api/admin/whatever', null, ['owner']],
];
let bad = 0, n = 0;
for (const [label, m, path, body, allowed] of M) for (const who of ALL) {
  const r = await rq(R(who), m, path, body); n++; const should = allowed.includes(who);
  const pass = should ? r.s !== 403 && r.s !== 401 : r.s === 403;
  if (!pass) { bad++; console.log('FAIL - ' + who + ' ' + m + ' ' + label + ' -> ' + r.s + ' ' + JSON.stringify(r.j).slice(0, 80) + (should ? ' (should be allowed)' : ' (should be 403)')); }
}
ok(bad === 0, 'permission matrix: ' + n + ' role x route checks, ' + bad + ' wrong');
for (const [label, m, path, body] of M) { const r = await rq(null, m, path, body); if (r.s !== 401) { ok(false, 'no session on ' + label + ' gave ' + r.s); } }
ok(true, 'no session: every route 401 (' + M.length + ' routes)');
ok((await rq('garbage.token', 'GET', '/api/admin/me')).s === 401, 'garbage token 401');
ok((await rq(forge({ u: 'plain1', id: U.plain1.id, exp: Date.now() + 1e6 }), 'GET', '/api/admin/me')).s === 401, 'valid-signature token for a non-staff account 401');
ok((await rq(forge({ u: 'edi1', id: U.ghost1.id, exp: Date.now() + 1e6 }), 'GET', '/api/admin/me')).s === 401, 'token with someone else\'s id 401');
{ const pl = Buffer.from(JSON.stringify({ u: 'edi1', id: U.edi1.id, exp: Date.now() + 1e6 })).toString('base64url'); ok((await rq(pl + '.' + 'AAAA', 'GET', '/api/admin/me')).s === 401, 'tampered signature 401'); }
ok((await rq(forge({ u: 'mgr1', exp: Date.now() + 1e6 }), 'GET', '/api/admin/me')).s === 401, 'staff token without account id 401 (cannot pose as owner via name)');
ok((await rq(forge({ u: 'edi1', id: U.edi1.id, exp: Date.now() - 1 }), 'GET', '/api/admin/me')).s === 401, 'expired token 401');
// owner can't be touched; staff can't escalate
ok((await rq(T('mgr1'), 'PUT', '/api/admin/staff/' + U.mgr1.id, { role: 'manager' })).s === 403, 'manager cannot edit staff (no self-promotion)');
ok((await rq(T('edi1'), 'POST', '/api/admin/staff', { username: 'plain1', role: 'manager' })).s === 403, 'editor cannot add staff');
// disable takes effect immediately
ok((await rq(T('edi1'), 'GET', '/api/admin/me')).s === 200, 'editor works');
ok((await rq(OWN, 'PUT', '/api/admin/staff/' + U.edi1.id, { enabled: false })).s === 200 && (await rq(T('edi1'), 'GET', '/api/admin/me')).s === 401, 'disabled staff is cut off on the very next request');
ok((await rq(OWN, 'PUT', '/api/admin/staff/' + U.edi1.id, { enabled: true })).s === 200 && (await rq(T('edi1'), 'GET', '/api/admin/me')).s === 200, 're-enabled works again');
ok((await rq(OWN, 'PUT', '/api/admin/staff/' + U.edi1.id, { role: 'analyst' })).s === 200 && (await rq(T('edi1'), 'GET', '/api/admin/cc/overview?p=7')).s === 200 && (await rq(T('edi1'), 'POST', '/api/admin/tools', { name: 'x' })).s === 403, 'role change applies immediately (editor became analyst)');
ok((await rq(OWN, 'DELETE', '/api/admin/staff/' + U.sup1.id)).s === 200 && (await rq(T('sup1'), 'GET', '/api/admin/me')).s === 401, 'removed staff is cut off immediately');
// re-registered username does not inherit access
const del = await rq(OWN, 'POST', '/api/admin/cc/user-act', { op: 'delete', id: U.ana1.id, confirm: 'ana1' }); const again = G.call({ action: 'signup', username: 'ana1', key: K('evil'), display: 'x' });
const l2 = G.call({ action: 'login', username: 'ana1', key: K('evil') }); const s2 = await (await fetch(B + '/api/admin/session', { method: 'POST', headers: { ...O, 'content-type': 'application/json' }, body: JSON.stringify({ token: l2.token }) })).json();
ok(del.s === 200 && again.ok && !s2.ok, 'deleted staff account re-registered by someone else gets NO access');
ok((await rq(forge({ u: 'ana1', id: U.ana1.id, exp: Date.now() + 1e6 }), 'GET', '/api/admin/me')).s === 401, 'deleting an account removes its staff row (old token dead)');
ok((await rq(OWN, 'POST', '/api/admin/cc/user-act', { op: 'ban', id: U.mgr1.id })).s === 200 && (await rq(T('mgr1'), 'GET', '/api/admin/me')).s === 401, 'banning a staff account cuts its admin access at once');
const lg = await rq(OWN, 'GET', '/api/admin/staff'); ok(lg.j.log.length > 5 && lg.j.log.some(x => x.status === 403) && lg.j.log.every(x => !/key|password/i.test(JSON.stringify(x))), 'team activity log records actions and denied attempts, no secrets');
const d = await rq(T('mgr1'), 'GET', '/api/admin/dashboard'); const dd = await rq(T('edi1'), 'GET', '/api/admin/dashboard'); ok(Array.isArray(dd.j.last) && dd.j.last.length === 0, 'dashboard hides the audit excerpt from roles without audit');
console.log(fail ? 'FAILED ' + fail : 'ALL OK'); process.exit(0);
