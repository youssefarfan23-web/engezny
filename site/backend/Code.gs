/**
 * Engezny accounts backend (Google Apps Script + Google Sheets).
 *
 * Setup: open a Google Sheet > Extensions > Apps Script > paste this file > Save >
 * Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 * The sheet tabs "Users" and "Sessions" are created automatically on the first request.
 *
 * Security notes (read these):
 * - The browser derives a key from the password with PBKDF2 (150k rounds) and sends only that key.
 *   The server never sees the raw password, and stores a salted, repeated SHA-256 of the key.
 * - Session tokens are random; only their SHA-256 is stored. Recovery codes are stored hashed.
 * - Apps Script cannot see the visitor IP, so there is no IP rate limit or IP location.
 *   Login is limited per username (lock after repeated failures) and signups are limited per hour.
 */

var CFG = {
  VERSION: 2,
  HASH_ROUNDS: 400,
  REMEMBER_DAYS: 60,
  TEMP_HOURS: 12,
  MAX_FAILS: 5,
  LOCK_MIN: 10,
  SIGNUPS_PER_HOUR: 60,
  MAX_AVATAR_CHARS: 40000,
  MAX_DATA_CHARS: 45000,
  MAX_DISPLAY: 40,
  RECOVERY_CODES: 8,
  // SHA-256 of the key the Engezny admin API sends to list users (the key itself lives only in the API's secrets)
  ADMIN_KEY_HASH: '907c9a2ca533323f631f952223cd3126ea6d2bbc90ff9577c9f5b32d6f842376'
};

var USER_COLS = ['id', 'username', 'unorm', 'display', 'hash', 'salt', 'avatar', 'created', 'recovery', 'data', 'rev', 'fails', 'lockUntil', 'updated', 'banned', 'logins', 'lastLogin'];
var SESS_COLS = ['sidHash', 'uid', 'device', 'created', 'lastSeen', 'expires', 'remember', 'revoked'];

/* ---------- entry points ---------- */

function doGet() {
  return out_({ ok: true, service: 'engezny', version: CFG.VERSION });
}

function doPost(e) {
  var res;
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    if (raw.length > 120000) throw new Error('too_large');
    res = route_(JSON.parse(raw));
  } catch (err) {
    var m = String(err && err.message ? err.message : err);
    res = { ok: false, error: /^[a-z_]+$/.test(m) ? m : 'server_error' };
  }
  return out_(res);
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function route_(r) {
  switch (r.action) {
    case 'ping': return { ok: true, version: CFG.VERSION };
    case 'check': return checkUsername_(r);
    case 'signup': return locked_(function () { return signup_(r); });
    case 'login': return locked_(function () { return login_(r); });
    case 'logout': return locked_(function () { return logout_(r); });
    case 'me': return me_(r);
    case 'putData': return locked_(function () { return putData_(r); });
    case 'updateProfile': return locked_(function () { return updateProfile_(r); });
    case 'changePassword': return locked_(function () { return changePassword_(r); });
    case 'changeUsername': return locked_(function () { return changeUsername_(r); });
    case 'sessions': return listSessions_(r);
    case 'revoke': return locked_(function () { return revoke_(r); });
    case 'recover': return locked_(function () { return recover_(r); });
    case 'adminUsers': return adminUsers_(r);
    case 'adminAct': return locked_(function () { return adminAct_(r); });
    case 'newRecoveryCodes': return locked_(function () { return newRecoveryCodes_(r); });
    default: return { ok: false, error: 'unknown_action' };
  }
}

function locked_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ---------- helpers ---------- */

function now_() { return Date.now(); }

function bytesToHex_(bytes) {
  var s = '';
  for (var i = 0; i < bytes.length; i++) { var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i]; s += (b < 16 ? '0' : '') + b.toString(16); }
  return s;
}
function sha256_(text) {
  return bytesToHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8));
}
function rand_(n) {
  var s = '';
  while (s.length < n) s += Utilities.getUuid().replace(/-/g, '');
  return s.slice(0, n);
}
function pepper_() {
  var p = PropertiesService.getScriptProperties();
  var v = p.getProperty('PEPPER');
  if (!v) { v = rand_(48); p.setProperty('PEPPER', v); }
  return v;
}
function hashKey_(key, salt) {
  var h = key + salt + pepper_();
  for (var i = 0; i < CFG.HASH_ROUNDS; i++) h = sha256_(h + salt);
  return h;
}
function safeEq_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function normalizeUsername_(u) {
  return String(u || '').normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647');
}
function validUsername_(u) {
  u = String(u || '');
  if (u.length < 3) return 'too_short';
  if (u.length > 20) return 'too_long';
  if (!/^[A-Za-z0-9_.\u0621-\u063A\u0641-\u064A\u0660-\u0669]+$/.test(u)) return 'bad_chars';
  if (/^[_.]|[_.]$/.test(u)) return 'bad_edges';
  return '';
}
function validKey_(k) { return typeof k === 'string' && k.length >= 20 && k.length <= 200; }

/* ---------- sheets ---------- */

function sheet_(name, cols) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]);
    sh.setFrozenRows && sh.setFrozenRows(1);
  }
  return sh;
}
function users_() {
  var sh = sheet_('Users', USER_COLS);
  // v2: add the new columns to an existing sheet (header only, existing rows stay untouched)
  if (sh.getLastColumn() < USER_COLS.length) sh.getRange(1, 1, 1, USER_COLS.length).setValues([USER_COLS]);
  return sh;
}
function sessions_() { return sheet_('Sessions', SESS_COLS); }

function toObj_(cols, row) {
  var o = {};
  for (var i = 0; i < cols.length; i++) o[cols[i]] = row[i];
  return o;
}
function toRow_(cols, o) {
  var r = [];
  for (var i = 0; i < cols.length; i++) r.push(o[cols[i]] === undefined ? '' : o[cols[i]]);
  return r;
}
function findRow_(sh, colIndex1, value) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var rng = sh.getRange(2, colIndex1, last - 1, 1);
  var f = rng.createTextFinder(String(value)).matchEntireCell(true).matchCase(true).findNext();
  return f ? f.getRow() : 0;
}
function readUser_(row) {
  var sh = users_();
  var o = toObj_(USER_COLS, sh.getRange(row, 1, 1, USER_COLS.length).getValues()[0]);
  o._row = row;
  return o;
}
function writeUser_(u) {
  users_().getRange(u._row, 1, 1, USER_COLS.length).setValues([toRow_(USER_COLS, u)]);
}
function userByNorm_(unorm) {
  var row = findRow_(users_(), 3, unorm);
  return row ? readUser_(row) : null;
}
function userById_(id) {
  var row = findRow_(users_(), 1, id);
  return row ? readUser_(row) : null;
}
function publicUser_(u) {
  return { id: u.id, username: u.username, display: u.display, avatar: u.avatar || '', created: Number(u.created) };
}
function parseJson_(s, fb) { try { return s ? JSON.parse(s) : fb; } catch (e) { return fb; } }

/* ---------- sessions ---------- */

function createSession_(uid, device, remember) {
  var token = rand_(64);
  var ttl = remember ? CFG.REMEMBER_DAYS * 86400000 : CFG.TEMP_HOURS * 3600000;
  var t = now_();
  var s = { sidHash: sha256_(token), uid: uid, device: JSON.stringify(cleanDevice_(device)), created: t, lastSeen: t, expires: t + ttl, remember: remember ? 1 : 0, revoked: 0 };
  sessions_().appendRow(toRow_(SESS_COLS, s));
  return { token: token, sid: s.sidHash.slice(0, 12) };
}
function cleanDevice_(d) {
  d = d || {};
  function s(v, n) { return String(v || '').slice(0, n); }
  return { type: s(d.type, 12), os: s(d.os, 40), browser: s(d.browser, 40), name: s(d.name, 60), tz: s(d.tz, 40), lang: s(d.lang, 12) };
}
function auth_(token) {
  if (!token || typeof token !== 'string' || token.length < 32) throw new Error('unauthorized');
  var sh = sessions_();
  var hash = sha256_(token);
  var row = findRow_(sh, 1, hash);
  if (!row) throw new Error('unauthorized');
  var s = toObj_(SESS_COLS, sh.getRange(row, 1, 1, SESS_COLS.length).getValues()[0]);
  var t = now_();
  if (Number(s.revoked) === 1 || Number(s.expires) < t) throw new Error('unauthorized');
  if (t - Number(s.lastSeen) > 60000) {
    sh.getRange(row, 5).setValue(t);
    s.lastSeen = t;
    if (Number(s.remember) === 1) sh.getRange(row, 6).setValue(Math.max(Number(s.expires), t + CFG.REMEMBER_DAYS * 86400000 * 0.5));
  }
  var u = userById_(s.uid);
  if (!u || Number(u.banned) === 1) throw new Error('unauthorized');
  return { u: u, session: s, row: row };
}
function revokeWhere_(uid, exceptHash) {
  var sh = sessions_();
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var vals = sh.getRange(2, 1, last - 1, SESS_COLS.length).getValues();
  var n = 0;
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][1]) === String(uid) && Number(vals[i][7]) !== 1 && vals[i][0] !== exceptHash) {
      sh.getRange(i + 2, 8).setValue(1);
      n++;
    }
  }
  return n;
}
function purgeOld_(uid) {
  var sh = sessions_();
  var last = sh.getLastRow();
  if (last < 2) return;
  var vals = sh.getRange(2, 1, last - 1, SESS_COLS.length).getValues();
  var cutoff = now_() - 7 * 86400000;
  for (var i = vals.length - 1; i >= 0; i--) {
    if (String(vals[i][1]) === String(uid) && (Number(vals[i][5]) < cutoff || (Number(vals[i][7]) === 1 && Number(vals[i][4]) < cutoff))) sh.deleteRow(i + 2);
  }
}

/* ---------- recovery codes ---------- */

function makeCodes_() {
  var codes = [], hashes = [];
  var alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (var i = 0; i < CFG.RECOVERY_CODES; i++) {
    var raw = rand_(40), c = '';
    for (var j = 0; j < 10; j++) c += alphabet.charAt(parseInt(raw.substr(j * 2, 2), 16) % alphabet.length);
    var code = c.slice(0, 5) + '-' + c.slice(5);
    codes.push(code);
    hashes.push({ h: sha256_(code + pepper_()), used: 0 });
  }
  return { codes: codes, store: JSON.stringify(hashes) };
}
function normCode_(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{5})(.*)$/, '$1-$2'); }

/* ---------- lockout ---------- */

function registerFail_(u) {
  u.fails = Number(u.fails || 0) + 1;
  if (u.fails >= CFG.MAX_FAILS) { u.lockUntil = now_() + CFG.LOCK_MIN * 60000; u.fails = 0; }
  writeUser_(u);
}
function isLocked_(u) { return Number(u.lockUntil || 0) > now_(); }

/* ---------- actions ---------- */

function suggest_(name) {
  var base = String(name || 'designer').replace(/[^A-Za-z0-9\u0621-\u064A]/g, '').slice(0, 14) || 'designer';
  var cand = [base + '_design', base + '.' + (10 + Math.floor(Math.random() * 89)), base + (100 + Math.floor(Math.random() * 899)), 'the_' + base];
  var ok = [];
  for (var i = 0; i < cand.length && ok.length < 3; i++) {
    if (!validUsername_(cand[i]) && !userByNorm_(normalizeUsername_(cand[i]))) ok.push(cand[i]);
  }
  return ok;
}
function checkUsername_(r) {
  var bad = validUsername_(r.username);
  if (bad) return { ok: true, available: false, reason: bad, suggestions: [] };
  var taken = !!userByNorm_(normalizeUsername_(r.username));
  return { ok: true, available: !taken, reason: taken ? 'taken' : '', suggestions: taken ? suggest_(r.username) : [] };
}

function signup_(r) {
  var bad = validUsername_(r.username);
  if (bad) return { ok: false, error: 'username_' + bad };
  if (!validKey_(r.key)) return { ok: false, error: 'bad_request' };
  var cache = CacheService.getScriptCache();
  var hourKey = 'signups_' + Math.floor(now_() / 3600000);
  var n = Number(cache.get(hourKey) || 0);
  if (n >= CFG.SIGNUPS_PER_HOUR) return { ok: false, error: 'rate_limited' };
  var unorm = normalizeUsername_(r.username);
  if (userByNorm_(unorm)) return { ok: false, error: 'username_taken', suggestions: suggest_(r.username) };
  var display = String(r.display || r.username).trim().slice(0, CFG.MAX_DISPLAY) || r.username;
  var avatar = String(r.avatar || '');
  if (avatar.length > CFG.MAX_AVATAR_CHARS || (avatar && avatar.indexOf('data:image/') !== 0)) avatar = '';
  var codes = makeCodes_();
  var salt = rand_(24);
  var u = {
    id: 'u_' + rand_(16), username: String(r.username), unorm: unorm, display: display, hash: hashKey_(r.key, salt), salt: salt,
    avatar: avatar, created: now_(), recovery: codes.store, data: JSON.stringify(r.data && typeof r.data === 'object' ? r.data : {}), rev: 1, fails: 0, lockUntil: 0, updated: now_()
  };
  if (u.data.length > CFG.MAX_DATA_CHARS) u.data = '{}';
  users_().appendRow(toRow_(USER_COLS, u));
  cache.put(hourKey, String(n + 1), 4000);
  var s = createSession_(u.id, r.device, !!r.remember);
  return { ok: true, token: s.token, sid: s.sid, user: publicUser_(u), data: parseJson_(u.data, {}), rev: 1, recoveryCodes: codes.codes };
}

function login_(r) {
  var u = typeof r.username === 'string' ? userByNorm_(normalizeUsername_(r.username)) : null;
  if (!u) { hashKey_(String(r.key || 'x'), 'dummy-salt'); return { ok: false, error: 'bad_credentials' }; }
  if (isLocked_(u)) return { ok: false, error: 'locked', retryAfterSec: Math.ceil((Number(u.lockUntil) - now_()) / 1000) };
  if (!validKey_(r.key) || !safeEq_(hashKey_(r.key, u.salt), u.hash)) {
    registerFail_(u);
    return { ok: false, error: 'bad_credentials' };
  }
  if (Number(u.banned) === 1) return { ok: false, error: 'banned' };
  u.fails = 0; u.logins = Number(u.logins || 0) + 1; u.lastLogin = now_(); writeUser_(u);
  purgeOld_(u.id);
  var s = createSession_(u.id, r.device, !!r.remember);
  return { ok: true, token: s.token, sid: s.sid, user: publicUser_(u), data: parseJson_(u.data, {}), rev: Number(u.rev) };
}

function logout_(r) {
  var a;
  try { a = auth_(r.token); } catch (e) { return { ok: true }; }
  sessions_().getRange(a.row, 8).setValue(1);
  return { ok: true };
}

function me_(r) {
  var a = auth_(r.token);
  return { ok: true, user: publicUser_(a.u), data: parseJson_(a.u.data, {}), rev: Number(a.u.rev), sid: a.session.sidHash.slice(0, 12), recoveryLeft: countCodes_(a.u) };
}
function countCodes_(u) {
  var arr = parseJson_(u.recovery, []);
  var n = 0;
  for (var i = 0; i < arr.length; i++) if (!arr[i].used) n++;
  return n;
}

function putData_(r) {
  var a = auth_(r.token);
  var u = a.u;
  if (!r.data || typeof r.data !== 'object') return { ok: false, error: 'bad_request' };
  var json = JSON.stringify(r.data);
  if (json.length > CFG.MAX_DATA_CHARS) return { ok: false, error: 'too_large' };
  if (Number(r.rev) !== Number(u.rev)) return { ok: false, error: 'conflict', data: parseJson_(u.data, {}), rev: Number(u.rev) };
  u.data = json; u.rev = Number(u.rev) + 1; u.updated = now_();
  writeUser_(u);
  return { ok: true, rev: Number(u.rev) };
}

function updateProfile_(r) {
  var a = auth_(r.token);
  var u = a.u;
  if (typeof r.display === 'string') {
    var d = r.display.trim().slice(0, CFG.MAX_DISPLAY);
    if (!d) return { ok: false, error: 'bad_display' };
    u.display = d;
  }
  if (typeof r.avatar === 'string') {
    if (r.avatar === '') u.avatar = '';
    else if (r.avatar.length > CFG.MAX_AVATAR_CHARS || r.avatar.indexOf('data:image/') !== 0) return { ok: false, error: 'bad_avatar' };
    else u.avatar = r.avatar;
  }
  u.updated = now_();
  writeUser_(u);
  return { ok: true, user: publicUser_(u) };
}

function changePassword_(r) {
  var a = auth_(r.token);
  var u = a.u;
  if (isLocked_(u)) return { ok: false, error: 'locked', retryAfterSec: Math.ceil((Number(u.lockUntil) - now_()) / 1000) };
  if (!validKey_(r.oldKey) || !validKey_(r.newKey)) return { ok: false, error: 'bad_request' };
  if (!safeEq_(hashKey_(r.oldKey, u.salt), u.hash)) { registerFail_(u); return { ok: false, error: 'bad_credentials' }; }
  u.salt = rand_(24); u.hash = hashKey_(r.newKey, u.salt); u.updated = now_();
  writeUser_(u);
  var n = r.revokeOthers === false ? 0 : revokeWhere_(u.id, a.session.sidHash);
  return { ok: true, revoked: n };
}

function changeUsername_(r) {
  var a = auth_(r.token);
  var u = a.u;
  if (isLocked_(u)) return { ok: false, error: 'locked', retryAfterSec: Math.ceil((Number(u.lockUntil) - now_()) / 1000) };
  var bad = validUsername_(r.username);
  if (bad) return { ok: false, error: 'username_' + bad };
  if (!validKey_(r.oldKey) || !validKey_(r.newKey)) return { ok: false, error: 'bad_request' };
  if (!safeEq_(hashKey_(r.oldKey, u.salt), u.hash)) { registerFail_(u); return { ok: false, error: 'bad_credentials' }; }
  var unorm = normalizeUsername_(r.username);
  var other = userByNorm_(unorm);
  if (other && other.id !== u.id) return { ok: false, error: 'username_taken', suggestions: suggest_(r.username) };
  u.username = String(r.username); u.unorm = unorm;
  u.salt = rand_(24); u.hash = hashKey_(r.newKey, u.salt); u.updated = now_();
  writeUser_(u);
  return { ok: true, user: publicUser_(u) };
}

function listSessions_(r) {
  var a = auth_(r.token);
  var sh = sessions_();
  var last = sh.getLastRow();
  var list = [];
  if (last >= 2) {
    var vals = sh.getRange(2, 1, last - 1, SESS_COLS.length).getValues();
    var t = now_();
    for (var i = 0; i < vals.length; i++) {
      var s = toObj_(SESS_COLS, vals[i]);
      if (String(s.uid) !== String(a.u.id) || Number(s.revoked) === 1 || Number(s.expires) < t) continue;
      list.push({ sid: String(s.sidHash).slice(0, 12), device: parseJson_(s.device, {}), created: Number(s.created), lastSeen: Number(s.lastSeen), remember: Number(s.remember) === 1, current: s.sidHash === a.session.sidHash });
    }
  }
  list.sort(function (x, y) { return y.lastSeen - x.lastSeen; });
  return { ok: true, sessions: list };
}

function revoke_(r) {
  var a = auth_(r.token);
  var u = a.u;
  if (r.target === 'all') { return { ok: true, revoked: revokeWhere_(u.id, '') }; }
  if (r.target === 'others') { return { ok: true, revoked: revokeWhere_(u.id, a.session.sidHash) }; }
  var sh = sessions_();
  var last = sh.getLastRow();
  if (last < 2) return { ok: false, error: 'not_found' };
  var vals = sh.getRange(2, 1, last - 1, SESS_COLS.length).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][1]) === String(u.id) && String(vals[i][0]).slice(0, 12) === String(r.target) && Number(vals[i][7]) !== 1) {
      sh.getRange(i + 2, 8).setValue(1);
      return { ok: true, revoked: 1 };
    }
  }
  return { ok: false, error: 'not_found' };
}

function recover_(r) {
  var u = typeof r.username === 'string' ? userByNorm_(normalizeUsername_(r.username)) : null;
  if (!u) return { ok: false, error: 'bad_recovery' };
  if (isLocked_(u)) return { ok: false, error: 'locked', retryAfterSec: Math.ceil((Number(u.lockUntil) - now_()) / 1000) };
  if (!validKey_(r.newKey)) return { ok: false, error: 'bad_request' };
  var arr = parseJson_(u.recovery, []);
  var h = sha256_(normCode_(r.code) + pepper_());
  var hit = -1;
  for (var i = 0; i < arr.length; i++) if (!arr[i].used && safeEq_(arr[i].h, h)) hit = i;
  if (hit < 0) { registerFail_(u); return { ok: false, error: 'bad_recovery' }; }
  arr[hit].used = 1;
  u.recovery = JSON.stringify(arr);
  u.salt = rand_(24); u.hash = hashKey_(r.newKey, u.salt); u.fails = 0; u.updated = now_();
  writeUser_(u);
  revokeWhere_(u.id, '');
  var left = 0;
  for (var j = 0; j < arr.length; j++) if (!arr[j].used) left++;
  return { ok: true, recoveryLeft: left };
}

function newRecoveryCodes_(r) {
  var a = auth_(r.token);
  var u = a.u;
  if (isLocked_(u)) return { ok: false, error: 'locked', retryAfterSec: Math.ceil((Number(u.lockUntil) - now_()) / 1000) };
  if (!validKey_(r.key) || !safeEq_(hashKey_(r.key, u.salt), u.hash)) { registerFail_(u); return { ok: false, error: 'bad_credentials' }; }
  var codes = makeCodes_();
  u.recovery = codes.store; u.updated = now_();
  writeUser_(u);
  return { ok: true, recoveryCodes: codes.codes };
}

/** Optional: run once from the editor (Triggers > add daily) to delete dead sessions. */
function cleanup() {
  var sh = sessions_();
  var last = sh.getLastRow();
  if (last < 2) return;
  var vals = sh.getRange(2, 1, last - 1, SESS_COLS.length).getValues();
  var cutoff = now_() - 7 * 86400000;
  for (var i = vals.length - 1; i >= 0; i--) {
    if (Number(vals[i][5]) < cutoff || (Number(vals[i][7]) === 1 && Number(vals[i][4]) < cutoff)) sh.deleteRow(i + 2);
  }
}

/* ---------- admin: list users (read only, no hashes, no avatars, no recovery codes) ---------- */
function adminOk_(r) { return typeof r.adminKey === 'string' && r.adminKey.length >= 32 && r.adminKey.length <= 200 && safeEq_(sha256_(r.adminKey), CFG.ADMIN_KEY_HASH); }
function adminUsers_(r) {
  if (!adminOk_(r)) return { ok: false, error: 'unauthorized' };
  var us = users_(), ss = sessions_();
  var ul = us.getLastRow(), sl = ss.getLastRow();
  var urows = ul < 2 ? [] : us.getRange(2, 1, ul - 1, USER_COLS.length).getValues();
  var srows = sl < 2 ? [] : ss.getRange(2, 1, sl - 1, SESS_COLS.length).getValues();
  var t = now_(), act = {}, last = {};
  for (var i = 0; i < srows.length; i++) {
    var s = toObj_(SESS_COLS, srows[i]);
    if (Number(s.revoked) !== 1 && Number(s.expires) > t) act[s.uid] = (act[s.uid] || 0) + 1;
    last[s.uid] = Math.max(last[s.uid] || 0, Number(s.lastSeen) || 0);
  }
  var out = [];
  for (var j = 0; j < urows.length; j++) {
    var u = toObj_(USER_COLS, urows[j]);
    var dd = parseJson_(u.data, {});
    out.push({ id: u.id, username: u.username, display: u.display, created: Number(u.created) || 0, lastSeen: last[u.id] || 0, activeSessions: act[u.id] || 0, locked: Number(u.lockUntil || 0) > t,
      banned: Number(u.banned) === 1, logins: Number(u.logins) || 0, lastLogin: Number(u.lastLogin) || 0, favs: Array.isArray(dd.favs) ? dd.favs.length : 0, hasAvatar: !!u.avatar });
  }
  out.sort(function (a, b) { return b.created - a.created; });
  return { ok: true, total: out.length, users: out.slice(0, 500) };
}


/* ---------- admin: account actions (v2). Same admin key as adminUsers. Passwords never travel in plain text:
   the admin page derives the key in the browser (same PBKDF2 as the site) and only that key is stored, salted and hashed. ---------- */
function adminAct_(r) {
  if (!adminOk_(r)) return { ok: false, error: 'unauthorized' };
  var op = String(r.op || '');
  if (op === 'create') {
    var bad = validUsername_(r.username);
    if (bad) return { ok: false, error: 'username_' + bad };
    if (!validKey_(r.key)) return { ok: false, error: 'bad_request' };
    if (userByNorm_(normalizeUsername_(r.username))) return { ok: false, error: 'username_taken' };
    var codes = makeCodes_(), salt = rand_(24), un = String(r.username);
    var nu = { id: 'u_' + rand_(16), username: un, unorm: normalizeUsername_(un), display: String(r.display || un).trim().slice(0, CFG.MAX_DISPLAY) || un, hash: hashKey_(r.key, salt), salt: salt,
      avatar: '', created: now_(), recovery: codes.store, data: '{}', rev: 1, fails: 0, lockUntil: 0, updated: now_(), banned: 0, logins: 0, lastLogin: 0 };
    users_().appendRow(toRow_(USER_COLS, nu));
    return { ok: true, id: nu.id, recoveryCodes: codes.codes };
  }
  var u = typeof r.id === 'string' ? userById_(r.id) : null;
  if (!u) return { ok: false, error: 'not_found' };
  if (op === 'ban') { u.banned = 1; u.updated = now_(); writeUser_(u); revokeWhere_(u.id, ''); return { ok: true }; }
  if (op === 'unban') { u.banned = 0; u.fails = 0; u.lockUntil = 0; u.updated = now_(); writeUser_(u); return { ok: true }; }
  if (op === 'delete') {
    if (String(r.confirm || '') !== String(u.username)) return { ok: false, error: 'confirm_mismatch' };
    revokeWhere_(u.id, '');
    var ss = sessions_(), last = ss.getLastRow();
    if (last >= 2) { var vals = ss.getRange(2, 1, last - 1, 2).getValues(); for (var i = vals.length - 1; i >= 0; i--) if (String(vals[i][1]) === String(u.id)) ss.deleteRow(i + 2); }
    users_().deleteRow(u._row);
    return { ok: true };
  }
  if (op === 'rename') { var d = String(r.display || '').trim().slice(0, CFG.MAX_DISPLAY); if (!d) return { ok: false, error: 'bad_request' }; u.display = d; u.updated = now_(); writeUser_(u); return { ok: true }; }
  if (op === 'avatar_clear') { u.avatar = ''; u.updated = now_(); writeUser_(u); return { ok: true }; }
  if (op === 'set_password') { // new key from the admin page; optionally a new username (the key depends on the username, so both change together)
    if (!validKey_(r.key)) return { ok: false, error: 'bad_request' };
    if (r.username) {
      var b2 = validUsername_(r.username);
      if (b2) return { ok: false, error: 'username_' + b2 };
      var other = userByNorm_(normalizeUsername_(r.username));
      if (other && other.id !== u.id) return { ok: false, error: 'username_taken' };
      u.username = String(r.username); u.unorm = normalizeUsername_(r.username);
    }
    u.salt = rand_(24); u.hash = hashKey_(r.key, u.salt); u.fails = 0; u.lockUntil = 0; u.updated = now_(); writeUser_(u);
    revokeWhere_(u.id, '');
    return { ok: true };
  }
  return { ok: false, error: 'unknown_action' };
}
