// =========================================================================
//  TRAINER - SELF UPDATE
//  The game keeps every mod installed from the Mods menu (zip file or link) in IndexedDB
//  "tu-tien-mods", store "mods", one record per mod: { id, name, version, source, url, label,
//  files: { path: ArrayBuffer (text) | Blob (images...) }, addedAt, updatedAt }. It reads them on
//  page load. Updating = download the new zip, check it, write it into our record, tell the game's
//  service worker ("mod-changed", as the game does after an install) and reload the page.
//
//  Safety:
//    - latest.json gives size + SHA-256 of the zip; both must match, and mod.yaml inside must be
//      ours with the announced version.
//    - The record before the update is kept in our own IndexedDB ("tien-trainer-update"), so
//      "Về bản trước" can put it back.
//    - After an update, if the new version fails to reach ready() 3 page loads in a row, boot()
//      puts the previous version back by itself.
//  Not part of the official mod API: if a game update changes this storage, the update just fails
//  with a message and the player installs the zip by hand.
// =========================================================================
import { MOD_ID, RELEASES_URL, UPDATE_BASE, VERSION } from './version.js';
import { logRecord } from './env.js';

const GAME_DB = 'tu-tien-mods';
const GAME_STORE = 'mods';
const OWN_DB = 'tien-trainer-update';
const OWN_STORE = 'backup';
const LS = 'mod:' + MOD_ID + ':';
const MARK_KEY = LS + 'update'; // { from, to, boots } while a fresh update has not reached ready()
const MAX_BOOTS = 3;
// Wait after telling the service worker before reloading, or the page may still get the old files.
export const RELOAD_DELAY = 2500;
const TEXT_FILE = /\.(ya?ml|m?js|json|csv|css|html?|md|txt)$/i; // stored as ArrayBuffer, like the game

export const ZIP_NAME = 'tien_trainer.zip';
export { RELEASES_URL, VERSION };

// ---- small helpers -----------------------------------------------------------
const lsGet = (k, d) => { try { const v = localStorage.getItem(LS + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(LS + k); else localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* storage full / private */ } };
const readMark = () => { try { return JSON.parse(localStorage.getItem(MARK_KEY) || 'null'); } catch (e) { return null; } };
const writeMark = (m) => { try { if (m) localStorage.setItem(MARK_KEY, JSON.stringify(m)); else localStorage.removeItem(MARK_KEY); } catch (e) { /* ignore */ } };

export const updateBase = () => lsGet('updateBase', '') || UPDATE_BASE; // override for testing
export const canUpdate = () => typeof indexedDB !== 'undefined' && typeof fetch === 'function' && typeof DecompressionStream === 'function' && !!globalThis.crypto?.subtle;

// "1.2.10" → comparable number; missing parts are 0.
export function versionNumber(v) {
  return String(v || '').split('.').map((x) => parseInt(x, 10) || 0).concat([0, 0, 0]).slice(0, 3).reduce((a, x) => a * 1000 + x, 0);
}
export const isNewer = (a, b) => versionNumber(a) > versionNumber(b);

async function fetchFresh(name) {
  const res = await fetch(updateBase() + name + '?t=' + Date.now(), { cache: 'no-store' });
  if (!res.ok) throw new Error(`máy chủ trả lỗi ${res.status} cho ${name}`);
  return res;
}

const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

// ---- zip reader (stored + deflate, via the browser's DecompressionStream) -------------------
async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function unzip(buffer) {
  const u8 = new Uint8Array(buffer);
  const dv = new DataView(buffer);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 22 - 65535); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('tệp zip hỏng');
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const files = new Map();
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('mục lục zip hỏng');
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    if (name.startsWith('/') || name.split('/').includes('..')) throw new Error('zip có đường dẫn lạ: ' + name);
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const raw = u8.subarray(start, start + csize);
    if (method === 0) files.set(name, raw.slice());
    else if (method === 8) files.set(name, await inflateRaw(raw));
    else throw new Error('zip nén kiểu lạ (' + method + ')');
  }
  return files;
}

// ---- IndexedDB -----------------------------------------------------------------
// Open an existing DB without creating it (the game owns tu-tien-mods).
function openExisting(name) {
  return new Promise((ok, no) => {
    const rq = indexedDB.open(name);
    let created = false;
    rq.onupgradeneeded = () => { created = true; try { rq.transaction.abort(); } catch (e) { /* ignore */ } };
    rq.onsuccess = () => { const db = rq.result; if (created) { db.close(); no(new Error('chưa thấy kho mod của game')); } else ok(db); };
    rq.onerror = () => no(created ? new Error('chưa thấy kho mod của game') : (rq.error || new Error('không mở được ' + name)));
  });
}
function openOwn() {
  return new Promise((ok, no) => {
    const rq = indexedDB.open(OWN_DB, 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore(OWN_STORE);
    rq.onsuccess = () => ok(rq.result);
    rq.onerror = () => no(rq.error || new Error('không mở được ' + OWN_DB));
  });
}
function tx(db, store, mode, fn) {
  return new Promise((ok, no) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => ok(r && r.result);
    t.onerror = () => no(t.error || new Error('lỗi ghi IndexedDB'));
    t.onabort = () => no(t.error || new Error('lỗi ghi IndexedDB'));
  });
}
async function withDb(open, fn) {
  const db = await open();
  try { return await fn(db); } finally { db.close(); }
}
const gameDb = async () => {
  const db = await openExisting(GAME_DB);
  if (!db.objectStoreNames.contains(GAME_STORE)) { db.close(); throw new Error('chưa thấy kho mod của game'); }
  return db;
};

export const installedRecord = () => withDb(gameDb, (db) => tx(db, GAME_STORE, 'readonly', (s) => s.get(MOD_ID)));
export const backupRecord = () => withDb(openOwn, (db) => tx(db, OWN_STORE, 'readonly', (s) => s.get('prev')));

function tellGame() {
  try { navigator.serviceWorker?.controller?.postMessage({ type: 'mod-changed', id: MOD_ID }); } catch (e) { /* no service worker */ }
}

// ---- check / install / roll back ------------------------------------------------------
// latest.json: { version, game_version, date, size, sha256, zip, notes: { vi: [], en: [] }, release_url }
export async function checkLatest() {
  const latest = await (await fetchFresh('latest.json')).json();
  if (!latest || !latest.version) throw new Error('latest.json không hợp lệ');
  lsSet('lastCheck', Date.now());
  lsSet('latest', latest);
  return latest;
}
export const cachedLatest = () => lsGet('latest', null);
export const lastCheck = () => lsGet('lastCheck', 0);
export const autoCheckOn = () => lsGet('autoCheck', true) !== false;
export const setAutoCheck = (on) => lsSet('autoCheck', !!on);

// Download, verify and install `latest`. Returns the installed version; the caller reloads the page.
export async function install(latest, gameVersion) {
  if (!canUpdate()) throw new Error('trình duyệt này không hỗ trợ tự cập nhật');
  if (!isNewer(latest.version, VERSION)) throw new Error('bản ' + latest.version + ' không mới hơn bản đang chạy ' + VERSION);
  if (latest.game_version && gameVersion && isNewer(latest.game_version, gameVersion)) {
    throw new Error(`bản ${latest.version} cần game ${latest.game_version} (đang chạy ${gameVersion}); tải lại trang game trước`);
  }
  const current = await installedRecord();
  if (!current) throw new Error('mod không nằm trong kho mod của game (đang chạy từ thư mục?). Chỉ bản cài từ menu Mods mới tự cập nhật được');

  const buf = await (await fetchFresh(latest.zip || ZIP_NAME)).arrayBuffer();
  if (latest.size && buf.byteLength !== latest.size) throw new Error('tệp tải về sai kích thước (máy chủ chưa cập nhật xong? thử lại sau vài phút)');
  if (latest.sha256 && hex(await crypto.subtle.digest('SHA-256', buf)) !== latest.sha256) throw new Error('tệp tải về sai mã SHA-256, không cài');
  const files = await unzip(buf);
  const yaml = files.get('mod.yaml') ? new TextDecoder().decode(files.get('mod.yaml')) : '';
  const id = (yaml.match(/^id:\s*(\S+)/m) || [])[1];
  const version = (yaml.match(/^version:\s*['"]?([\d.]+)/m) || [])[1];
  const name = ((yaml.match(/^name:\s*(.+)$/m) || [])[1] || current.name || 'Trainer').trim();
  if (id !== MOD_ID) throw new Error('gói tải về không phải mod này');
  if (version !== latest.version) throw new Error('phiên bản trong gói (' + version + ') khác latest.json (' + latest.version + ')');
  if (!files.has('main.js')) throw new Error('gói thiếu main.js');

  await withDb(openOwn, (db) => tx(db, OWN_STORE, 'readwrite', (s) => s.put(current, 'prev')));
  const stored = {};
  for (const [path, data] of files) stored[path] = TEXT_FILE.test(path) ? data.slice().buffer : new Blob([data]);
  const record = {
    ...current,
    name,
    version,
    files: stored,
    updatedAt: Date.now(),
    // A link install also gets the game's own "check for update" button.
    ...(current.url ? {} : { source: 'url', url: updateBase() + (latest.zip || ZIP_NAME) }),
  };
  await withDb(gameDb, (db) => tx(db, GAME_STORE, 'readwrite', (s) => s.put(record)));
  writeMark({ from: VERSION, to: version, boots: 0 });
  tellGame();
  logRecord(`Updated ${VERSION} → ${version}; reloading.`);
  return version;
}

// Put the record saved before the last update back. Returns its version; the caller reloads.
export async function rollBack(reason) {
  const prev = await backupRecord();
  if (!prev) throw new Error('chưa có bản trước để quay về');
  await withDb(gameDb, (db) => tx(db, GAME_STORE, 'readwrite', (s) => s.put({ ...prev, updatedAt: Date.now() })));
  writeMark(null);
  lsSet('rolledBack', { to: prev.version, from: VERSION, reason: String(reason || ''), t: Date.now() });
  tellGame();
  logRecord(`Rolled back to ${prev.version}: ${reason || 'by hand'}.`);
  return prev.version;
}

// boot(): count page loads of a fresh update; the 3rd failed start puts the old version back.
export function bootGuard() {
  const mark = readMark();
  if (!mark) return;
  if (mark.to !== VERSION) {
    // Still the old code: the page reloaded before the game's service worker dropped its cache.
    // The new version is stored, so the next load picks it up; give up after a few tries.
    if (mark.from === VERSION && (mark.stale || 0) < MAX_BOOTS) { mark.stale = (mark.stale || 0) + 1; writeMark(mark); } else writeMark(null);
    return;
  }
  mark.boots = (mark.boots || 0) + 1;
  writeMark(mark);
  if (mark.boots >= MAX_BOOTS && canUpdate()) {
    rollBack(`bản ${VERSION} không khởi động được ${mark.boots} lần`).then(
      () => setTimeout(() => location.reload(), RELOAD_DELAY),
      (e) => logRecord('Automatic roll back failed: ' + (e && e.message || e)),
    );
  }
}

// A copy installed from a zip file has no link: give it ours, so the game's Mods menu shows
// "Cài từ link" with its own "Kiểm bản mới" button too. Only the link changes, never the files.
// Returns true when the record was changed (the menu shows it after the next page load).
export async function adoptLink() {
  if (!canUpdate()) return false;
  const rec = await installedRecord();
  if (!rec || rec.url) return false;
  await withDb(gameDb, (db) => tx(db, GAME_STORE, 'readwrite', (s) => s.put({ ...rec, source: 'url', url: updateBase() + ZIP_NAME })));
  logRecord('Linked the installed copy to ' + updateBase() + ZIP_NAME + ' (game update button).');
  return true;
}

// ready(): the update started fine. Returns { updatedFrom } once, or a roll-back notice once.
export function confirmBoot() {
  const mark = readMark();
  const out = {};
  if (mark && mark.to === VERSION) { writeMark(null); out.updatedFrom = mark.from; }
  const rb = lsGet('rolledBack', null);
  if (rb && rb.to === VERSION) { lsSet('rolledBack', null); out.rolledBack = rb; }
  return out;
}
