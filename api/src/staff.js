// Roles and permissions for the admin. Enforced here in the Worker (the admin UI only hides what a role cannot use).
// The owner account (ADMIN_USERNAME secret) is never stored here and cannot be changed or removed from here.
export const ROLES = {
  manager: { ar: 'مدير', caps: ['view', 'analytics', 'insights', 'users_view', 'users_act', 'users_sec', 'audit', 'restore', 'reports', 'comments', 'content', 'settings'] },
  editor: { ar: 'محرر محتوى', caps: ['view', 'content', 'comments', 'reports'] },
  analyst: { ar: 'محلل', caps: ['view', 'analytics', 'insights', 'users_view'] },
  support: { ar: 'دعم', caps: ['view', 'users_view', 'users_act', 'reports', 'comments'] },
};
// Never given to any staff role: 'staff' (manage the team), 'users_del' (delete accounts), 'ads'.
export const OWNER_CAPS = ['view', 'analytics', 'insights', 'users_view', 'users_act', 'users_sec', 'users_del', 'audit', 'restore', 'reports', 'comments', 'content', 'settings', 'ads', 'staff'];
export const can = (role, cap) => role === 'owner' ? OWNER_CAPS.includes(cap) : !!(ROLES[role] && ROLES[role].caps.includes(cap));
export const capsOf = (role) => role === 'owner' ? OWNER_CAPS : ROLES[role] ? ROLES[role].caps : [];
const SETTINGS_KEYS = ['site', 'logo', 'owner_photo', 'ccfg'];
/** Capability a request needs. Anything not listed needs 'staff', which only the owner has (secure by default). */
export function capFor(p, method) {
  const m = method.toUpperCase();
  if (p === '/api/admin/me') return 'view';
  if (p === '/api/admin/all' || p === '/api/admin/dashboard') return 'view';
  if (p === '/api/admin/cc/overview') return 'analytics';
  if (p === '/api/admin/cc/insights' && m === 'GET') return 'analytics';
  if (p === '/api/admin/cc/insights/run' || /^\/api\/admin\/cc\/insights\/\d+$/.test(p)) return 'insights';
  if (p === '/api/admin/cc/alerts' || p === '/api/admin/cc/alerts/run' || /^\/api\/admin\/cc\/alerts\/\d+$/.test(p)) return 'analytics';
  if (p === '/api/admin/cc/notes') return 'users_view';
  if (p === '/api/admin/cc/note') return 'users_act';
  if (p === '/api/admin/cc/user-act') return 'USERACT';
  if (p === '/api/admin/users') return 'users_view';
  if (p === '/api/admin/audit' || /^\/api\/admin\/audit\/\d+$/.test(p)) return 'audit';
  if (p === '/api/admin/restore') return 'restore';
  if (p === '/api/admin/reports') return 'reports';
  if (p === '/api/admin/comments') return 'comments';
  if (p === '/api/admin/media' || /^\/api\/admin\/media\/\d+$/.test(p) || p === '/api/admin/bulk') return 'content';
  if (/^\/api\/admin\/(tools|cats|profs)(\/|$)/.test(p)) return 'content';
  { const c = /^\/api\/admin\/content\/([a-z_]+)$/.exec(p); if (c) return c[1] === 'ads' ? 'ads' : SETTINGS_KEYS.includes(c[1]) ? 'settings' : 'content'; }
  return 'staff';
}
export const opCap = (op) => op === 'delete' ? 'users_del' : (op === 'set_password' || op === 'create') ? 'users_sec' : 'users_act';

let ready = false;
export async function ensureStaff(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS staff (uid TEXT PRIMARY KEY, username TEXT NOT NULL, role TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1, added INTEGER NOT NULL, upd INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS staff_log (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, uid TEXT NOT NULL, who TEXT NOT NULL, method TEXT NOT NULL, path TEXT NOT NULL, status INTEGER NOT NULL)'),
  ]);
  ready = true;
}
/** Role of a verified session payload, looked up on EVERY request so removing or disabling staff takes effect at once. */
export async function roleOf(env, s, normUser) {
  if (env.ADMIN_USERNAME && normUser(s.u) === normUser(env.ADMIN_USERNAME) && !s.id) return 'owner';
  if (!s.id || typeof s.id !== 'string') return null;
  await ensureStaff(env);
  const r = await env.DB.prepare('SELECT role, enabled FROM staff WHERE uid=?').bind(s.id).first();
  return r && r.enabled === 1 && ROLES[r.role] ? r.role : null;
}
export async function staffLog(env, s, method, path, status) {
  try { await ensureStaff(env); await env.DB.prepare('INSERT INTO staff_log (ts,uid,who,method,path,status) VALUES (?,?,?,?,?,?)').bind(Date.now(), String(s.id || 'owner').slice(0, 40), String(s.u || '').slice(0, 40), method, path.slice(0, 80), status).run(); } catch { /* logging must never break a request */ }
}
export async function staffList(env) {
  await ensureStaff(env);
  const st = (await env.DB.prepare('SELECT uid, username, role, enabled, added, upd FROM staff ORDER BY added DESC LIMIT 100').all()).results || [];
  const log = (await env.DB.prepare('SELECT ts, who, method, path, status FROM staff_log ORDER BY id DESC LIMIT 100').all()).results || [];
  return { ok: true, staff: st, log, roles: Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [k, { ar: v.ar, caps: v.caps }])) };
}
const UID = /^u_[A-Za-z0-9]{6,40}$/;
/** Owner only. add: {username, role}. update: {role?, enabled?}. remove. The account must exist; we bind to its permanent id so a re-registered username never inherits access. */
export async function staffChange(env, kind, uid, req, normUser) {
  await ensureStaff(env);
  let b = {}; if (kind !== 'remove') { try { b = await req.json(); } catch { return [{ ok: false, error: 'bad_value' }, 400]; } }
  const t = Date.now();
  const audit = (a, tg, d) => env.DB.prepare('INSERT INTO audit (ts,action,target,detail) VALUES (?,?,?,?)').bind(t, a, tg, d).run();
  if (kind === 'add') {
    if (typeof b.username !== 'string' || b.username.length < 3 || b.username.length > 20 || !ROLES[b.role]) return [{ ok: false, error: 'bad_value' }, 400];
    if (normUser(b.username) === normUser(env.ADMIN_USERNAME || '')) return [{ ok: false, error: 'owner_fixed' }, 400];
    if (!env.ADMIN_KEY || !env.ACCOUNTS_URL) return [{ ok: false, error: 'users_not_configured' }, 503];
    const r = await fetch(env.ACCOUNTS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'adminUsers', adminKey: env.ADMIN_KEY }), redirect: 'follow' }).then((x) => x.json()).catch(() => null);
    if (!r || !r.ok) return [{ ok: false, error: 'accounts_unreachable' }, 502];
    const u = (r.users || []).find((x) => normUser(x.username) === normUser(b.username));
    if (!u || !UID.test(String(u.id))) return [{ ok: false, error: 'user_not_found' }, 400];
    if (u.banned) return [{ ok: false, error: 'user_banned' }, 400];
    if ((await env.DB.prepare('SELECT 1 x FROM staff WHERE uid=?').bind(u.id).first())) return [{ ok: false, error: 'already_staff' }, 400];
    await env.DB.prepare('INSERT INTO staff (uid,username,role,enabled,added,upd) VALUES (?,?,?,1,?,?)').bind(u.id, String(u.username).slice(0, 40), b.role, t, t).run();
    await audit('staff', 'staff:' + u.id, 'added as ' + b.role); return [{ ok: true, uid: u.id }, 200];
  }
  if (!UID.test(uid)) return [{ ok: false, error: 'bad_value' }, 400];
  const cur = await env.DB.prepare('SELECT role, enabled FROM staff WHERE uid=?').bind(uid).first(); if (!cur) return [{ ok: false, error: 'not_found' }, 404];
  if (kind === 'remove') { await env.DB.prepare('DELETE FROM staff WHERE uid=?').bind(uid).run(); await audit('staff', 'staff:' + uid, 'removed'); return [{ ok: true }, 200]; }
  const role = b.role === undefined ? cur.role : b.role, en = b.enabled === undefined ? cur.enabled : b.enabled ? 1 : 0;
  if (!ROLES[role]) return [{ ok: false, error: 'bad_value' }, 400];
  await env.DB.prepare('UPDATE staff SET role=?, enabled=?, upd=? WHERE uid=?').bind(role, en, t, uid).run();
  await audit('staff', 'staff:' + uid, (role !== cur.role ? 'role ' + cur.role + ' to ' + role : '') + (en !== cur.enabled ? (en ? ' enabled' : ' disabled') : '')); return [{ ok: true }, 200];
}
