// Dev tool: end-to-end test of the in-game updater (src/core/updater.js) on the live game, in headless Chrome.
//   node tools/test_update.mjs
// 1. Install this checkout into the game's mod storage, as the Mods menu would, and reload.
// 2. Serve a copy with the next patch version as the "dist" branch (requests to UPDATE_BASE are intercepted).
// 3. Run the updater's own code in the page: check, install, reload → the game must run the new version.
// 4. Roll back → the game must run the old version again.
import { spawn, execFileSync } from 'child_process';
import fs from 'fs'; import os from 'os'; import path from 'path'; import crypto from 'crypto';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const VERSION = read('src/core/version.js').match(/VERSION = '([^']+)'/)[1];
const BASE = read('src/core/version.js').match(/UPDATE_BASE = '([^']+)'/)[1];
const NEXT = VERSION.replace(/\d+$/, (p) => String(Number(p) + 1));
const INCLUDE = ['mod.yaml', 'main.js', 'content', 'src'];

// Files of a build: { path: base64 }.
const walk = (dir, rel) => fs.statSync(path.join(dir, rel)).isFile() ? [rel] : fs.readdirSync(path.join(dir, rel)).sort().flatMap((f) => walk(dir, rel + '/' + f));
const filesOf = (dir) => Object.fromEntries(INCLUDE.flatMap((r) => walk(dir, r)).map((f) => [f, fs.readFileSync(path.join(dir, f)).toString('base64')]));

// The "next" build: a copy with the version bumped, zipped by the project's own build_zip.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vktt-upd-'));
for (const r of [...INCLUDE, 'tools/build_zip.mjs', 'package.json']) fs.cpSync(path.join(ROOT, r), path.join(tmp, r), { recursive: true });
fs.writeFileSync(path.join(tmp, 'mod.yaml'), read('mod.yaml').replace(/^version:.*$/m, 'version: ' + NEXT));
fs.writeFileSync(path.join(tmp, 'src/core/version.js'), read('src/core/version.js').replace(/VERSION = '[^']+'/, `VERSION = '${NEXT}'`));
execFileSync(process.execPath, [path.join(tmp, 'tools/build_zip.mjs')], { cwd: tmp });
const zip = fs.readFileSync(path.join(tmp, 'tien_trainer.zip'));
const latest = { version: NEXT, game_version: '', date: 'test', zip: 'tien_trainer.zip', size: zip.length,
  sha256: crypto.createHash('sha256').update(zip).digest('hex'), notes: { vi: ['thử cập nhật'], en: ['update test'] } };

// The updater's source, made runnable inside the page (imports/exports removed).
const pageCode = ['src/core/env.js', 'src/core/version.js', 'src/core/updater.js'].map(read).join('\n')
  .replace(/^import .*$/mg, '').replace(/^export \{[^}]*\};?$/mg, '').replace(/^export /mg, '');

const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'vkttc-'));
const chrome = spawn(process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome'), ['--headless=new', ...(process.platform === 'win32' ? [] : ['--no-sandbox']), '--remote-debugging-port=9336', '--user-data-dir=' + prof, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 160; i++) { try { const l = await (await fetch('http://127.0.0.1:9336/json')).json(); const pg = l.find((x) => x.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); break; } } catch {} await sleep(250); }
if (!ws) { console.error('FAIL: headless Chrome did not start (set CHROME_PATH)'); chrome.kill(); process.exit(1); }
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map(); let served = 0;
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled' && process.env.DEBUG_UPD) {
    const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
    if (m.params.type !== 'log' || /mod|Trainer/i.test(text)) console.log('  console.' + m.params.type + ': ' + text.slice(0, 300));
  }
  if (m.method === 'Runtime.exceptionThrown' && process.env.DEBUG_UPD) console.log('  exception: ' + JSON.stringify(m.params.exceptionDetails).slice(0, 400));
  if (m.method === 'Fetch.requestPaused') {
    const url = m.params.request.url.split('?')[0];
    const name = url.slice(BASE.length);
    const body = name === 'latest.json' ? Buffer.from(JSON.stringify(latest)) : name === 'tien_trainer.zip' ? zip : null;
    served++;
    send('Fetch.fulfillRequest', body
      ? { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Content-Type', value: name.endsWith('.json') ? 'application/json' : 'application/zip' }], body: body.toString('base64') }
      : { requestId: m.params.requestId, responseCode: 404, responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }], body: '' });
  }
});
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout: ' + what)), ms))]);
const evalJs = async (expr) => { const r = await withTimeout(send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }), 60000, expr.slice(0, 60)); return r.result && (r.result.exceptionDetails ? 'EXC ' + JSON.stringify(r.result.exceptionDetails).slice(0, 600) : r.result.result ? r.result.result.value : r.result); };
const failures = [];
const expect = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failures.push(what); };
const running = () => evalJs(`(window.tuTienMods || []).filter((m) => m.id === 'tien_trainer').map((m) => m.version).join(',')`);
async function load(label) {
  await send('Page.navigate', { url: 'https://van-kiep-tu-tien.vuhaiquan2k1.workers.dev/' });
  let v = '';
  for (let i = 0; i < 180; i++) { await sleep(500); v = await running(); if (v) break; } // up to 90 s: the game may reload once for its service worker
  await sleep(2500); // let ready() run
  console.log(`[${label}] running Trainer: ${v || '(none)'}`);
  return v;
}

process.on('unhandledRejection', (e) => { console.error('FAIL:', e.message); chrome.kill(); process.exit(1); });
console.log(`testing ${VERSION} → ${NEXT}`);
await send('Page.enable');
await send('Runtime.enable');
await send('Fetch.enable', { patterns: [{ urlPattern: BASE + '*', requestStage: 'Request' }] });
await load('fresh');
// A fresh profile stops at the language picker before loading mods: pick Vietnamese.
await evalJs(`localStorage.setItem('lang', 'vi')`);
// 1. Install this checkout as a stored mod (what the Mods menu writes).
const put = await evalJs(`new Promise((ok) => { const files = ${JSON.stringify(filesOf(ROOT))};
  // A fresh profile has no mod storage yet: create it the way the game does (version 4, same stores).
  const rq = indexedDB.open('tu-tien-mods', 4);
  rq.onupgradeneeded = () => { for (const [n, k] of Object.entries({ snapshots: 'at', mods: 'id', handles: 'key', yearMarks: 'year' })) if (!rq.result.objectStoreNames.contains(n)) rq.result.createObjectStore(n, { keyPath: k }); };
  rq.onsuccess = () => { try { const db = rq.result; const t = db.transaction('mods', 'readwrite');
    const f = {}; for (const [k, b64] of Object.entries(files)) f[k] = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
    t.objectStore('mods').put({ id: 'tien_trainer', name: 'Trainer', version: '${VERSION}', source: 'file', label: 'tien_trainer.zip', files: f, addedAt: Date.now(), updatedAt: Date.now() });
    t.oncomplete = () => ok('stored'); t.onerror = () => ok('ERR ' + t.error); } catch (e) { ok('ERR ' + e); } }; rq.onerror = () => ok('ERR open ' + rq.error); rq.onblocked = () => ok('ERR blocked'); })`);
expect(put === 'stored', 'old version written to the game mod storage');
expect(await load('installed') === VERSION, `game runs the installed ${VERSION}`);

// 2–3. Check + install through the updater's own code.
const res = await evalJs(`(async () => { ${pageCode}
  try { const l = await checkLatest(); const v = await install(l, ''); return 'installed ' + v; } catch (e) { return 'ERR ' + (e && e.message || e); } })()`);
expect(res === 'installed ' + NEXT, `updater installs ${NEXT} (${res})`);
await sleep(2500); // the panel waits RELOAD_DELAY (2.5 s) before reloading, for the game's service worker
expect(served >= 2, `latest.json and zip were fetched from UPDATE_BASE (${served} requests)`);
expect(await load('after update') === NEXT, `game runs ${NEXT} after reload`);
if (process.env.DEBUG_UPD) console.log(await evalJs(`JSON.stringify({ text: document.body.innerText.slice(0, 400), ls: Object.keys(localStorage), ss: Object.keys(sessionStorage), waiting: window.__tuTienWaitingUser })`));
const mark = await evalJs(`localStorage.getItem('mod:tien_trainer:update')`);
expect(mark === null, 'new version reached ready() (update mark cleared)');

// 4. Roll back.
const rb = await evalJs(`(async () => { ${pageCode} try { return 'back ' + await rollBack('test'); } catch (e) { return 'ERR ' + (e && e.message || e); } })()`);
expect(rb === 'back ' + VERSION, `roll back to ${VERSION} (${rb})`);
expect(await load('after roll back') === VERSION, `game runs ${VERSION} again`);

ws.close(); chrome.kill(); fs.rmSync(tmp, { recursive: true, force: true });
if (failures.length) { console.error(`FAIL: ${failures.length} checks`); process.exit(1); }
console.log('OK: update and roll back work in the live game');
process.exit(0);
