// Dev tool: node tools/game_eval.mjs <file.js> — runs an async JS body in the live game page (helpers: mod(k), content(extraItems)).
import { CONTENT_URL_JS } from './game_content_url.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path';
const body = fs.readFileSync(process.argv[2], 'utf8');
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'vkttc-'));
const chrome = spawn(process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome'), ['--headless=new', ...(process.platform === 'win32' ? [] : ['--no-sandbox']), '--remote-debugging-port=9335', '--user-data-dir=' + prof, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 160; i++) { try { const l = await (await fetch('http://127.0.0.1:9335/json')).json(); const pg = l.find((x) => x.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); break; } } catch {} await sleep(250); }
if (!ws) { console.error('FAIL: headless Chrome did not start (set CHROME_PATH)'); chrome.kill(); process.exit(1); }
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && (r.result.exceptionDetails ? JSON.stringify(r.result.exceptionDetails).slice(0,800) : r.result.result ? r.result.result.value : r.result); };
await send('Page.navigate', { url: 'https://van-kiep-tu-tien.vuhaiquan2k1.workers.dev/' });
for (let i = 0; i < 60; i++) { await sleep(500); if (await evalJs("!!(window.__tuTienPatch && __tuTienPatch['game/content'])")) break; }
const res = await evalJs(`(async () => { try {
  const mod = (k) => { const [names, get] = __tuTienPatch[k]; const vals = get(); const o = {}; names.split(',').forEach((n, i) => o[n] = vals[i]); return o; };
  const content = async (extra) => { const docs = await mod('game/content').fetchDocs(await (${CONTENT_URL_JS})()); for (const k of Object.keys(docs)) if (!k.startsWith('/content/')) delete docs[k]; if (extra) docs['/content/items/zz_tien_trainer.yaml'] = extra; return mod('core/content/load').buildContentFromDocs(docs); };
  ${body}
} catch (e) { return 'ERR ' + (e && e.stack || e); } })()`);
console.log(typeof res === 'string' ? res : JSON.stringify(res, null, 1));
ws.close(); chrome.kill(); process.exit(0);
