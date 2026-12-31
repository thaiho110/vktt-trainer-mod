// Dev tool: run src/core/placement.js against the live game (headless Chrome). Usage: node tools/test_placement.mjs <trainer-rework path>
// Real-game test of src/core/placement.js: build content with our items, a fresh character grid, place pieces.
import { CONTENT_URL_JS } from './game_content_url.mjs';
import { spawn } from 'child_process';
import * as yaml from 'js-yaml';
import fs from 'fs'; import os from 'os'; import path from 'path';
const ROOT = process.argv[2];
const items = [];
for (const f of fs.readdirSync(path.join(ROOT, 'content/items')).filter((f) => f.endsWith('.yaml'))) items.push(...yaml.load(fs.readFileSync(path.join(ROOT, 'content/items', f), 'utf8')));
const placementSrc = fs.readFileSync(path.join(ROOT, 'src/core/placement.js'), 'utf8').replace(/^import .*$/mg, '').replace(/^export /mg, '');
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'vkttc-'));
const chrome = spawn(process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome'), ['--headless=new', ...(process.platform === 'win32' ? [] : ['--no-sandbox']), '--remote-debugging-port=9334', '--user-data-dir=' + prof, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 160; i++) { try { const l = await (await fetch('http://127.0.0.1:9334/json')).json(); const pg = l.find((x) => x.type === 'page'); if (pg) { ws = new WebSocket(pg.webSocketDebuggerUrl); break; } } catch {} await sleep(250); }
if (!ws) { console.error('FAIL: headless Chrome did not start (set CHROME_PATH)'); chrome.kill(); process.exit(1); }
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pend = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && (r.result.result ? r.result.result.value : r.result); };
await send('Page.navigate', { url: 'https://van-kiep-tu-tien.vuhaiquan2k1.workers.dev/' });
for (let i = 0; i < 60; i++) { await sleep(500); if (await evalJs("!!(window.__tuTienPatch && __tuTienPatch['game/content'] && __tuTienPatch['core/character/meridians'])")) break; }
const res = await evalJs(`(async () => {
  // Game 0.3.6 renamed the meridian module to core/character/meridians and exposes only its English export
  // names in __tuTienPatch; the Vietnamese aliases (used by placement.js) live on tuTien.src. Map kinh_mach
  // to the meridians patch entry and re-add the aliases placement.js / this tool call.
  const VN_ALIAS = { taoKinhMach: 'createMeridians', moVung: 'openZone', tinhKinhMach: 'computeMeridianEffects', canhGioiDungManh: 'pieceRealm' };
  const rawMod = (k) => { const p = __tuTienPatch[k]; if (p) { const [names, get] = p; const vals = get(); const o = {}; names.split(',').forEach((n, i) => o[n] = vals[i]); return o; } return (window.tuTien && window.tuTien.src && window.tuTien.src[k]) || {}; };
  const mod = (k) => {
    if (k === 'core/character/kinh_mach' && !__tuTienPatch[k]) {
      const o = rawMod('core/character/meridians');
      for (const vn in VN_ALIAS) if (o[vn] === undefined) o[vn] = o[VN_ALIAS[vn]];
      return o;
    }
    return rawMod(k);
  };
  const gameModule = (k) => mod(k);
  ${placementSrc}
  try {
    const docs = await mod('game/content').fetchDocs(await (${CONTENT_URL_JS})());
    for (const k of Object.keys(docs)) if (!k.startsWith('/content/')) delete docs[k];
    docs['/content/items/zz_tien_trainer.yaml'] = ${JSON.stringify(items)};
    const content = mod('core/content/load').buildContentFromDocs(docs);
    const km = mod('core/character/kinh_mach');
    const rng = { chance: (p) => Math.random() < p, pick: (a) => a[Math.floor(Math.random() * a.length)], shuffle: (a) => a.slice().sort(() => Math.random() - 0.5), next: Math.random, float: Math.random, int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)) };
    const out = [];
    const cases = [['thien',['hoa'],1], ['song',['kim','moc'],1], ['tap',['kim','moc','thuy'],0], ['bien_di',['loi'],3], ['ngu_hanh',['kim','moc','thuy','hoa','tho'],2]];
    for (const [pham, he, realm] of cases) {
      const n = { canhGioi: realm, tieuCanhGioi: 1, theChat: 'the_chat.pham_the', linhCan: { pham, he }, tuiDo: {}, chiSo: {}, tuoi: 20, thoNguyenThem: 0 };
      n.kinhMach = km.taoKinhMach(content.theChat.get(n.theChat), n.linhCan, rng, content.linhCan.get('linh_can.' + pham));
      for (let o = 1; o <= Math.max(1, realm); o++) km.moVung(n, content, o, 'trung', rng);
      const log = [];
      // a hostile neighbour first: a real non-trainer piece of a khắc element if any fits, placed by the game itself
      const ids = ['item.tien_trainer_than_khi_' + he.join('_'), 'item.tien_trainer_truyen_linh_vo_sac', 'item.tien_trainer_than_khi_kim', 'item.tien_trainer_than_khi_thuy', 'item.tien_trainer_than_khi_hoa', 'item.tien_trainer_than_khi_tho', 'item.tien_trainer_than_khi_moc'];
      for (const id of ids) {
        if (!content.items.get(id)) { log.push(id.slice(18) + ': (no item)'); continue; }
        n.tuiDo[id] = 1;
        let before; try { before = km.tinhKinhMach(n, content).diemNghich; } catch (e) { log.push('calc fail ' + e.message); break; }
        const gameErr = km.itemPlaceError(n, content.items.get(id), id, -1);
        const r = placeSafely(n, content, id);
        const after = km.tinhKinhMach(n, content);
        log.push(id.slice(18) + ': ' + (r.placed ? 'placed' : r.reason) + ' nghich ' + before + '→' + after.diemNghich + (gameErr ? ' [game alone: ' + gameErr + ']' : '') + ' mult ' + km.masteryMult(n, id));
      }
      out.push(pham + ' ' + he.join(',') + ' realm ' + realm + ' :: ' + log.join(' | '));
    }
    return out;
  } catch (e) { return { err: String(e && e.stack || e) }; }
})()`);
console.log(Array.isArray(res) ? res.join('\n') : JSON.stringify(res, null, 1));
const text = Array.isArray(res) ? res.join('\n') : '';
const worse = [...text.matchAll(/nghich (\d+)→(\d+)/g)].filter((m) => +m[2] > +m[1]).length;
const placed = (text.match(/: placed/g) || []).length;
ws.close(); chrome.kill();
if (!Array.isArray(res) || worse || !placed) { console.error(`FAIL: ${worse} placements added nghịch, ${placed} placed`); process.exit(1); }
console.log(`OK: ${placed} placements, none added nghịch`);
process.exit(0);
