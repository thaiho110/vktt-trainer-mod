// Dev tool: load the live game in headless Chrome and run ITS content validator on content/items/*.yaml.
// Usage: node tools/validate_items.mjs <path to trainer-rework>   (needs js-yaml installed and Chrome at the default path)
// Load the real game in headless Chrome and run its content validator on our item YAML.
import { CONTENT_URL_JS } from './game_content_url.mjs';
import { spawn } from 'child_process';
import * as yaml from 'js-yaml';
import fs from 'fs';
import os from 'os';
import path from 'path';
const ROOT = process.argv[2];
const items = [];
for (const f of fs.readdirSync(path.join(ROOT, 'content/items')).filter((f) => f.endsWith('.yaml'))) items.push(...yaml.load(fs.readFileSync(path.join(ROOT, 'content/items', f), 'utf8')));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'vkttc-'));
const chrome = spawn(process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome'), ['--headless=new', ...(process.platform === 'win32' ? [] : ['--no-sandbox']), '--remote-debugging-port=9333', '--user-data-dir=' + prof, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 160; i++) { try { const l = await (await fetch('http://127.0.0.1:9333/json')).json(); const pg = l.find((x) => x.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); break; } } catch {} await sleep(250); }
if (!ws) { console.error('FAIL: headless Chrome did not start (set CHROME_PATH)'); chrome.kill(); process.exit(1); }
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && (r.result.result ? r.result.result.value : r.result); };
await send('Page.enable');
await send('Page.navigate', { url: 'https://van-kiep-tu-tien.vuhaiquan2k1.workers.dev/' });
let ok = false;
for (let i = 0; i < 60; i++) { await sleep(500); if (await evalJs("!!(window.__tuTienPatch && __tuTienPatch['game/content'] && __tuTienPatch['core/content/validate/index'])")) { ok = true; break; } }
if (!ok) { console.log('game did not load'); chrome.kill(); process.exit(1); }
const res = await evalJs(`(async () => {
  const P = (k, n) => { const [names, get] = __tuTienPatch[k]; return get()[names.split(',').indexOf(n)]; };
  const ours = ${JSON.stringify(items)};
  try {
    const docs = await P('game/content', 'fetchDocs')(await (${CONTENT_URL_JS})());
    const keys = Object.keys(docs);
    const itemKey = keys.find(k => /items/.test(k));
    for (const k of keys) if (!k.startsWith('/content/')) delete docs[k];
    docs['/content/items/zz_tien_trainer.yaml'] = ours;
    const content = P('core/content/load', 'buildContentFromDocs')(docs);
    const out = P('core/content/validate/index', 'validateContent')(content, {});
    const ids = new Set(ours.map(i => i.id));
    return { sampleKeys: keys.slice(0, 5), itemKey, loaded: ours.filter(i => content.items.has(i.id)).length, total: out.length,
      ours: out.filter(p => ids.has(String(p.id).split('#')[0])).map(p => p.level + ' ' + p.id + ': ' + p.msg) };
  } catch (e) { return { err: String(e && e.stack || e) }; }
})()`);
console.log(JSON.stringify(res, null, 1));
const errors = res && !res.err ? res.ours.filter((l) => l.startsWith('error')) : ['run failed'];
const missing = res && !res.err ? items.length - res.loaded : 0;
if (errors.length || missing) { console.error(`FAIL: ${errors.length} validator errors, ${missing} items not loaded`); ws.close(); chrome.kill(); process.exit(1); }
console.log('OK: all ' + res.loaded + ' items pass the game validator');
ws.close(); chrome.kill();
process.exit(0);
