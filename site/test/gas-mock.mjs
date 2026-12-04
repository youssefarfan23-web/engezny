// Runs backend/Code.gs against an in-memory fake of the Apps Script services (for tests only).
import fs from 'node:fs'; import vm from 'node:vm'; import crypto from 'node:crypto';
export function makeBackend(codePath) {
  const sheets = {};
  const mkSheet = (name) => { const rows = []; const sh = {
    name, rows,
    getLastRow: () => rows.length, getLastColumn: () => Math.max(0, ...rows.map((r) => r.length)),
    appendRow: (r) => { rows.push([...r]); },
    setFrozenRows() {},
    deleteRow: (n) => { rows.splice(n - 1, 1); },
    getRange(r, c, nr = 1, nc = 1) { return {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => (rows[r - 1 + i] || [])[c - 1 + j] ?? '')),
      setValues: (v) => { v.forEach((row, i) => row.forEach((val, j) => { (rows[r - 1 + i] = rows[r - 1 + i] || [])[c - 1 + j] = val; })); },
      setValue: (val) => { (rows[r - 1] = rows[r - 1] || [])[c - 1] = val; },
      getValue: () => (rows[r - 1] || [])[c - 1],
      createTextFinder: (text) => ({ matchEntireCell() { return this; }, matchCase() { return this; }, findNext() {
        for (let i = 0; i < nr; i++) if (String((rows[r - 1 + i] || [])[c - 1] ?? '') === text) return { getRow: () => r + i };
        return null; } }),
    }; },
  }; return sh; };
  const props = {}; const cache = {};
  const ctx = {
    console, JSON, Math, Date, String, Number, parseInt, Array, Error, RegExp, Object,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: (n) => sheets[n] || null, insertSheet: (n) => (sheets[n] = mkSheet(n)) }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, text) => Array.from(crypto.createHash('sha256').update(text, 'utf8').digest()).map((b) => (b > 127 ? b - 256 : b)),
      getUuid: () => crypto.randomUUID(),
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ t, setMimeType() { return this; }, getContent() { return t; } }) },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(codePath, 'utf8') + '\n;this.__doPost = doPost; this.__CFG = CFG;', ctx);
  return { sheets, call: (body) => JSON.parse(ctx.__doPost({ postData: { contents: JSON.stringify(body) } }).t), CFG: ctx.__CFG, props, cache };
}
