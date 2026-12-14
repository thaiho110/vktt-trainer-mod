import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { fakeGame } from './fake_env.mjs';
import * as up from '../src/core/updater.js';
import { VERSION } from '../src/core/version.js';

// A zip with the given files; method 8 (deflate) unless `stored`.
function makeZip(files, { stored = false, names } = {}) {
  const locals = []; const centrals = []; let off = 0;
  Object.entries(files).forEach(([name, text], i) => {
    const nm = Buffer.from(names ? names[i] : name); const raw = Buffer.from(text);
    const data = stored ? raw : zlib.deflateRawSync(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(stored ? 0 : 8, 8);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(stored ? 0 : 8, 10);
    ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, nm, data); centrals.push(ch, nm); off += 30 + nm.length + data.length;
  });
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  const b = Buffer.concat([...locals, cd, end]);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}

// A tiny IndexedDB: databases → stores → Map; open(name) without version does not create the db.
function fakeIDB(seed = {}) {
  const dbs = new Map(Object.entries(seed).map(([n, stores]) => [n, new Map(Object.entries(stores).map(([s, kv]) => [s, new Map(Object.entries(kv))]))]));
  const req = () => ({});
  const dbOf = (stores) => ({
    objectStoreNames: { contains: (s) => stores.has(s) },
    createObjectStore: (s) => stores.set(s, new Map()),
    close() {},
    transaction(store) {
      const t = {};
      const map = stores.get(store);
      t.objectStore = () => ({
        get: (k) => { const r = req(); r.result = map.get(k); return r; },
        put: (v, k) => { map.set(k ?? v.id, v); return req(); },
      });
      setTimeout(() => t.oncomplete && t.oncomplete(), 0);
      return t;
    },
  });
  globalThis.indexedDB = {
    dbs,
    open(name) {
      const r = req();
      setTimeout(() => {
        let created = false;
        if (!dbs.has(name)) { dbs.set(name, new Map()); created = true; }
        r.result = dbOf(dbs.get(name));
        r.transaction = { abort: () => dbs.delete(name) };
        if (created && r.onupgradeneeded) r.onupgradeneeded();
        r.onsuccess();
      }, 0);
      return r;
    },
  };
  return dbs;
}

const next = VERSION.replace(/\d+$/, (p) => String(Number(p) + 1));
const yaml = (v, id = 'tien_trainer') => `id: ${id}\nname: Trainer\nversion: ${v}\n`;

test('versions compare part by part', () => {
  assert.ok(up.isNewer('1.2.10', '1.2.9'));
  assert.ok(!up.isNewer('1.2', '1.2.0'));
  assert.equal(up.versionNumber(''), 0);
});

test('unzip reads stored and deflated files and refuses bad archives', async () => {
  const files = await up.unzip(makeZip({ 'a.txt': 'hi', 'b/c.js': 'x=1' }));
  assert.equal(new TextDecoder().decode(files.get('b/c.js')), 'x=1');
  const st = await up.unzip(makeZip({ 'a.txt': 'plain' }, { stored: true }));
  assert.equal(new TextDecoder().decode(st.get('a.txt')), 'plain');
  await assert.rejects(up.unzip(new ArrayBuffer(40)), /zip hỏng/);
  await assert.rejects(up.unzip(makeZip({ x: 'y' }, { names: ['../evil'] })), /đường dẫn lạ/);
});

test('install refuses old versions, a too-new game and a copy not from the Mods menu', async () => {
  fakeGame();
  fakeIDB({ 'tu-tien-mods': { mods: {} } });
  await assert.rejects(up.install({ version: VERSION }), /không mới hơn/);
  await assert.rejects(up.install({ version: next, game_version: '9.0.0' }, '0.3.2'), /cần game/);
  await assert.rejects(up.install({ version: next }), /không nằm trong kho mod/);
});

test('install checks the download, keeps a backup, and roll back restores it', async () => {
  const { logs } = fakeGame();
  const dbs = fakeIDB({ 'tu-tien-mods': { mods: { tien_trainer: { id: 'tien_trainer', version: VERSION, name: 'Trainer', files: {} } } } });
  const zip = makeZip({ 'mod.yaml': yaml(next), 'main.js': 'export{}', 'icon.png': 'PNG' });
  const sha = Buffer.from(await crypto.subtle.digest('SHA-256', zip)).toString('hex');
  globalThis.fetch = async (url) => ({ ok: true, json: async () => ({ version: next }), arrayBuffer: async () => zip.slice(0), url });
  const latest = await up.checkLatest();
  assert.equal(latest.version, next);
  assert.equal(up.cachedLatest().version, next);
  assert.ok(up.lastCheck() > 0);

  await assert.rejects(up.install({ version: next, size: 1 }), /sai kích thước/);
  await assert.rejects(up.install({ version: next, sha256: '00' }), /SHA-256/);
  assert.equal(await up.install({ version: next, size: zip.byteLength, sha256: sha }), next);
  const rec = dbs.get('tu-tien-mods').get('mods').get('tien_trainer');
  assert.equal(rec.version, next);
  assert.ok(rec.files['main.js'] instanceof ArrayBuffer);
  assert.ok(rec.files['icon.png'] instanceof Blob);
  assert.match(rec.url, /tien_trainer\.zip$/);
  assert.equal((await up.backupRecord()).version, VERSION);
  assert.ok(logs.some((l) => l.includes('Updated')));

  assert.equal(await up.rollBack('test'), VERSION);
  assert.equal(dbs.get('tu-tien-mods').get('mods').get('tien_trainer').version, VERSION);
  assert.deepEqual(up.confirmBoot().rolledBack.to, VERSION);
  assert.deepEqual(up.confirmBoot(), {});
});

test('install refuses a package that is not this mod or not the announced version', async () => {
  fakeGame();
  fakeIDB({ 'tu-tien-mods': { mods: { tien_trainer: { id: 'tien_trainer', version: VERSION, url: 'u' } } } });
  for (const [files, re] of [[{ 'mod.yaml': yaml(next, 'other'), 'main.js': '' }, /không phải mod này/], [{ 'mod.yaml': yaml('0.0.1'), 'main.js': '' }, /khác latest/], [{ 'mod.yaml': yaml(next) }, /thiếu main/]]) {
    const zip = makeZip(files);
    globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => zip.slice(0) });
    await assert.rejects(up.install({ version: next }), re);
  }
  globalThis.fetch = async () => ({ ok: false, status: 404 });
  await assert.rejects(up.checkLatest(), /404/);
});

test('roll back needs a backup, and the game store must exist', async () => {
  fakeGame();
  fakeIDB({});
  await assert.rejects(up.installedRecord(), /chưa thấy kho mod/);
  fakeIDB({ 'tu-tien-mods': { mods: {} } });
  await assert.rejects(up.rollBack(), /chưa có bản trước/);
});

test('a zip-installed copy gets our link once', async () => {
  fakeGame();
  const dbs = fakeIDB({ 'tu-tien-mods': { mods: { tien_trainer: { id: 'tien_trainer', version: VERSION } } } });
  assert.equal(await up.adoptLink(), true);
  assert.match(dbs.get('tu-tien-mods').get('mods').get('tien_trainer').url, /tien_trainer\.zip$/);
  assert.equal(await up.adoptLink(), false);
});

test('boot guard counts failed starts of a fresh update and confirmBoot clears it', () => {
  fakeGame();
  localStorage.setItem('mod:tien_trainer:update', JSON.stringify({ from: '0.0.1', to: VERSION, boots: 0 }));
  up.bootGuard();
  assert.equal(JSON.parse(localStorage.getItem('mod:tien_trainer:update')).boots, 1);
  assert.equal(up.confirmBoot().updatedFrom, '0.0.1');
  assert.equal(localStorage.getItem('mod:tien_trainer:update'), null);
  // Still the old code after an update: count stale loads, then give up.
  localStorage.setItem('mod:tien_trainer:update', JSON.stringify({ from: VERSION, to: next }));
  for (let i = 0; i < 3; i++) up.bootGuard();
  assert.equal(JSON.parse(localStorage.getItem('mod:tien_trainer:update')).stale, 3);
  up.bootGuard();
  assert.equal(localStorage.getItem('mod:tien_trainer:update'), null);
  up.bootGuard(); // nothing marked: no-op
});

test('auto check setting and update base override', () => {
  fakeGame();
  assert.equal(up.autoCheckOn(), true);
  up.setAutoCheck(false);
  assert.equal(up.autoCheckOn(), false);
  localStorage.setItem('mod:tien_trainer:updateBase', JSON.stringify('http://x/'));
  assert.equal(up.updateBase(), 'http://x/');
});
