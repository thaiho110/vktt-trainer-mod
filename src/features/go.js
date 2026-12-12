// ⚫ Cờ vây: help with the Go mini-game (7×7, player = black, white gets komi).
// Modes: hint (marks the best 3 points on the board, you play), auto-win (the mod plays black to the
// end), auto-lose (the mod passes every turn). Optional: weaken white to the lowest skill.
// The game is played for real (not the game's "Bỏ qua" roll), through the same call as a click.
// The helper runs from ready(), not from the panel, so it keeps working with the panel closed.
// The game's Go window covers the mod panels, so the mode buttons are also put inside that window
// (a small "Trainer" box under the game's own "Ván cờ" box).
import { logRecord, toast } from '../core/env.js';
import { gameModule } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { BLACK, clearHints, drawHints, goEngine, goKey, openGo, playAction, pointName, rankMoves } from '../core/go.js';
import { panelMount } from '../ui/kit.js';

export const GO_MODES = Object.freeze({
  off: 'Tắt',
  hint: 'Gợi ý nước đi',
  win: 'Đánh hộ: thắng',
  lose: 'Đánh hộ: thua',
});
export const GO_STRENGTH = Object.freeze({ 3000: 'Thường (3.000 ván thử)', 8000: 'Mạnh (8.000)', 20000: 'Rất mạnh (20.000, chậm)' });
const MODE_KEY = 'mod:tien_trainer:goMode';
const STRENGTH_KEY = 'mod:tien_trainer:goStrength';
const WEAKEN_KEY = 'mod:tien_trainer:goWeaken';
const MOVE_DELAY = 350;   // let the stone land before the next move
const AI_NUDGE = 1500;    // white's turn is started by the board (260 ms); nudge it if the board is not open
const RETRY_AFTER = 30000; // a refused auto move is tried again (a 20.000 search takes a few seconds)
const LOWEST_SKILL = 0;   // the game clamps it to its lowest tier

const store = {
  get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* ignore */ } },
};

// Shared helper state (one per page).
const helper = {
  mode: 'hint',
  strength: 3000,
  weaken: false,
  key: '',          // position the current analysis / move is for
  analysis: null,   // { key, moves, estimate }
  timer: 0,
  aiSince: 0,
  movedAt: 0,      // when the last auto move was scheduled
  weakened: '',     // seed of the game we already weakened
  listeners: new Set(),
};
const notify = () => {
  helper.listeners.forEach((f) => { try { f(); } catch (e) { logRecord('go listener failed: ' + e); } });
  syncBox();
};

function loadSettings() {
  helper.mode = GO_MODES[store.get(MODE_KEY, 'hint')] ? store.get(MODE_KEY, 'hint') : 'hint';
  helper.strength = GO_STRENGTH[store.get(STRENGTH_KEY, '3000')] ? Number(store.get(STRENGTH_KEY, '3000')) : 3000;
  helper.weaken = store.get(WEAKEN_KEY, '0') === '1';
}
export function setMode(m) { helper.mode = m; store.set(MODE_KEY, m); helper.key = ''; helper.analysis = null; clearHints(); step(); notify(); }
export function setStrength(s) { helper.strength = Number(s); store.set(STRENGTH_KEY, s); helper.key = ''; helper.analysis = null; step(); notify(); }
export function setWeaken(v) { helper.weaken = !!v; store.set(WEAKEN_KEY, v ? '1' : '0'); step(); notify(); }

const myTurn = (o) => o && !o.data.result && o.data.toMove === BLACK;

// Analysis of the position `key` (shared by hints, the panel and auto-play; one search at a time).
let pending = null; // { key, promise }
async function analyse(o, key) {
  if (helper.analysis && helper.analysis.key === key) return helper.analysis;
  if (pending && pending.key === key) return pending.promise;
  const promise = rankMoves(o.data, helper.strength).then((r) => {
    if (pending && pending.promise === promise) pending = null;
    if (!r || goKey() !== key) return null; // the position moved on meanwhile
    helper.analysis = { key, moves: r.moves, estimate: r.estimate };
    notify();
    return helper.analysis;
  });
  pending = { key, promise };
  return promise;
}

// The move for a goal, from the shared analysis: 'win' → best move (or pass to end a won game),
// 'lose' → pass.
async function decide(o, key, goal) {
  if (goal === 'lose') return { type: 'go_pass' };
  const a = await analyse(o, key);
  if (!a) return null;
  if (o.data.passes >= 1 && a.estimate > 0) return { type: 'go_pass' }; // white passed, we lead: end it
  return a.moves.length ? { type: 'go_place', at: a.moves[0].at } : { type: 'go_pass' };
}

async function playFor(key, goal) {
  const o = openGo();
  if (!myTurn(o) || goKey() !== key) return '';
  const action = await decide(o, key, goal);
  if (!action || goKey() !== key) return '';
  return playAction(action);
}

function weakenIfAsked(o) {
  if (!helper.weaken || helper.weakened === o.q.seed) return;
  helper.weakened = o.q.seed;
  // Not from inside the state listener: run the action on the next tick.
  setTimeout(() => runAction('goYeuDoiThu', {}, () => '⚫ Đối thủ cờ vây đã bị hạ xuống mức yếu nhất.'), 0);
}

// One look at the position: draw hints, or play a move, as the mode says.
function step() {
  clearTimeout(helper.timer);
  const o = openGo();
  if (!o) { helper.key = ''; helper.analysis = null; return; }
  if (helper.mode !== 'hint' || o.data.result) clearHints();
  if (helper.mode === 'off') return;
  weakenIfAsked(o);
  const key = goKey();
  if (helper.mode === 'hint') {
    if (!myTurn(o)) { clearHints(); return; }
    // Defer so the board has drawn the new position (and the game's state update has finished).
    helper.timer = setTimeout(async () => {
      const now = openGo();
      if (!myTurn(now) || goKey() !== key) return;
      const a = await analyse(now, key);
      if (a && helper.mode === 'hint' && goKey() === key) drawHints(a.moves, now.size);
    }, 30);
    return;
  }
  // Auto-play.
  if (!myTurn(o)) return;
  const goal = helper.mode;
  helper.movedAt = Date.now();
  helper.timer = setTimeout(async () => {
    if (helper.mode !== goal) return;
    const err = await playFor(key, goal);
    if (err) logRecord('go auto move refused: ' + err);
  }, MOVE_DELAY);
}

// White's turn is started by the board itself; if the board is not on screen, start it here.
function nudgeAi() {
  const o = openGo();
  if (!o || o.data.result || o.data.toMove === BLACK || helper.mode === 'off') { helper.aiSince = 0; return; }
  if (!helper.aiSince) { helper.aiSince = Date.now(); return; }
  if (Date.now() - helper.aiSince > AI_NUDGE) { helper.aiSince = 0; playAction({ type: 'go_ai' }); }
}

// A move the game refused (it was busy with something else) is tried again after a while.
function retryMove() {
  if ((helper.mode !== 'win' && helper.mode !== 'lose') || !myTurn(openGo())) return;
  if (Date.now() - (helper.movedAt || 0) > RETRY_AFTER) step();
}

// The board can be redrawn without the position changing (e.g. opening "Xem bàn"): put marks back.
function keepHints() {
  if (helper.mode !== 'hint' || typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
  const o = openGo();
  if (!myTurn(o) || !helper.analysis || helper.analysis.key !== goKey()) return;
  if (document.querySelector('svg.qm-go-svg') && !document.querySelector('svg.qm-go-svg g.tt-go-hints')) drawHints(helper.analysis.moves, o.size);
}

const pct = (r) => Math.round(r * 100) + '%';
const lead = (e) => (Math.abs(e) < 0.05 ? 'ngang nhau' : (e > 0 ? 'Đen (ngươi) hơn ' : 'Trắng hơn ') + Math.abs(Math.round(e * 10) / 10).toLocaleString('vi-VN') + ' mục');
const bestText = (a, size) => (a.moves.length ? a.moves.slice(0, 3).map((m, i) => (i + 1) + '. ' + pointName(m.at, size) + ' (' + pct(m.rate) + ')').join('  ') : 'bỏ lượt');

// ---- "Trainer" box inside the game's Go window --------------------------------------------------
const BOX_CSS = `
.tt-go-box h3{display:flex;align-items:center;gap:6px}
.tt-go-modes{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}
.tt-go-modes>button{flex:1 1 0;min-width:fit-content;padding:3px 6px;font:inherit;font-size:calc(12px * var(--co-chu, 1));cursor:pointer;
  background:transparent;color:var(--muc,#2b2b2b);border:1px solid var(--vien-muc,rgba(43,43,43,.55));border-radius:2px}
.tt-go-modes>button[aria-pressed=true]{background:var(--chu-do,#7a1f1a);color:var(--giay,#f0e9d6);border-color:var(--chu-do,#7a1f1a)}
.tt-go-box p{margin:2px 0}`;
const BOX_LABEL = Object.freeze({ off: 'Tắt', hint: 'Gợi ý', win: 'Đánh thắng', lose: 'Đánh thua' });

function boxStatus(o) {
  if (helper.mode === 'off') return 'Trợ thủ đang tắt.';
  if (o.data.result) return helper.mode === 'hint' ? 'Ván đã xong.' : 'Ván đã xong. Bấm Xong ván để nhận kết quả.';
  if (helper.mode === 'lose') return 'Đang bỏ lượt để thua.';
  const a = helper.analysis;
  const fresh = a && a.key === goKey() && o.data.toMove === BLACK;
  if (helper.mode === 'win') return fresh ? 'Đang đánh hộ · ' + lead(a.estimate) : 'Đang đánh hộ…';
  return fresh ? 'Nên đi: ' + bestText(a, o.size) + ' · ' + lead(a.estimate) : o.data.toMove === BLACK ? 'Đang tính…' : 'Chờ trắng đi.';
}

function syncBox() {
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
  const side = document.querySelector('.qm-go .qm-pz-side');
  const o = openGo();
  if (!side || !o) return;
  if (!document.getElementById('tt-go-css')) {
    const st = document.createElement('style');
    st.id = 'tt-go-css';
    st.textContent = BOX_CSS;
    document.head.append(st);
  }
  let box = side.querySelector('.tt-go-box');
  if (!box) {
    box = document.createElement('div');
    box.className = 'qm-box tt-go-box';
    const h = document.createElement('h3');
    h.textContent = '⚫ Trainer';
    const modes = document.createElement('div');
    modes.className = 'tt-go-modes';
    Object.entries(BOX_LABEL).forEach(([m, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.mode = m;
      b.textContent = label;
      b.title = GO_MODES[m];
      b.addEventListener('click', () => setMode(m));
      modes.append(b);
    });
    const p = document.createElement('p');
    p.className = 'qm-dim tt-go-status';
    box.append(h, modes, p);
    const after = side.querySelector('.qm-pz-hint');
    if (after) after.after(box); else side.prepend(box);
  }
  box.querySelectorAll('.tt-go-modes>button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === helper.mode)));
  const text = boxStatus(o);
  const p = box.querySelector('.tt-go-status');
  if (p.textContent !== text) p.textContent = text;
}

export default {
  id: 'co_vay',
  title: '⚫ Cờ vây',
  actions: {
    goYeuDoiThu(actEnv) {
      const idx = gameModule('core/encounter/quest_mode/index');
      const q = actEnv && actEnv.run && actEnv.run.active && actEnv.run.active.questMode;
      if (!idx || typeof idx.setMiniOpponentSkill !== 'function' || !q || q.kind !== 'go') return undefined;
      idx.setMiniOpponentSkill(actEnv, LOWEST_SKILL);
      return 'Trainer · Hạ sức đối thủ cờ vây xuống thấp nhất';
    },
  },
  ready(tt) {
    loadSettings();
    tt.subscribe(() => {
      try {
        const key = goKey();
        if (key !== helper.key) { helper.key = key; step(); notify(); } else syncBox();
      } catch (e) { logRecord('go helper failed: ' + e); }
    });
    setInterval(() => { try { nudgeAi(); retryMove(); keepHints(); syncBox(); } catch (e) { logRecord('go tick failed: ' + e); } }, 500);
  },
  mount: panelMount((el, ui) => {
    if (!goEngine()) {
      el.append(ui.empty({ text: 'Bản game này không có bộ cờ vây mà Trainer biết.' }));
      return;
    }
    const info = ui.region((box, r) => {
      const o = openGo();
      if (!o) {
        box.append(r.note('Chưa có ván cờ vây nào. Ngồi vào bàn cờ (trà lâu, đồng môn, trưởng lão…) là trợ thủ tự chạy theo chế độ đã chọn, kể cả khi đóng bảng này.'));
        return;
      }
      const d = o.data;
      const turn = d.result ? 'Đã xong' : d.toMove === BLACK ? 'Lượt ngươi (đen)' : 'Trắng đang nghĩ';
      box.append(r.row({ label: 'Ván cờ', value: turn + ' · nước ' + d.plies }));
      box.append(r.row({ label: 'Bắt quân', value: 'Đen ' + (d.caps ? d.caps[0] : 0) + ' · Trắng ' + (d.caps ? d.caps[1] : 0) }));
      if (d.result) {
        const diff = Math.round(d.result.diff * 10) / 10;
        box.append(r.row({ label: 'Kết quả', value: diff > 0 ? 'Thắng ' + diff + ' mục' : diff < 0 ? 'Thua ' + (-diff) + ' mục' : 'Hòa' }));
        box.append(r.note('Bấm nút kết thúc trên bàn cờ để nhận kết quả.'));
        return;
      }
      const a = helper.analysis;
      if (a && a.key === goKey() && d.toMove === BLACK) {
        box.append(r.row({ label: 'Thế cờ', value: lead(a.estimate) }));
        box.append(r.row({ label: 'Nên đi', value: bestText(a, o.size) }));
      }
      box.append(r.line(
        r.button({ text: '▶ Đi hộ một nước', kind: 'nho', onClick: async () => {
          if (!myTurn(openGo())) { toast('Chưa tới lượt ngươi.'); return; }
          const err = await playFor(goKey(), 'win');
          if (err) toast('Lỗi: ' + err);
        } }),
        r.button({ text: '🔍 Phân tích', kind: 'nho', onClick: async () => {
          const now = openGo();
          if (!myTurn(now)) { toast('Chưa tới lượt ngươi.'); return; }
          const key = goKey();
          const a2 = await analyse(now, key);
          if (a2 && goKey() === key) drawHints(a2.moves, now.size);
        } }),
      ));
    });
    helper.listeners.add(info.refresh);
    ui.scope.add(() => helper.listeners.delete(info.refresh));

    el.append(
      ui.note('Gợi ý: khoanh 3 chỗ nên đi trên bàn (1 = tốt nhất, kèm tỉ lệ thắng thử). Đánh hộ: Trainer tự đi quân đen tới hết ván; "thua" thì bỏ lượt mỗi nước. Ván vẫn đánh thật, không phải tung xúc xắc như nút Bỏ qua. Trong cửa sổ bàn cờ cũng có ô "Trainer" để đổi chế độ.'),
      ui.radio({
        options: Object.entries(GO_MODES).map(([value, label]) => ({ value, label })),
        value: helper.mode,
        onChange: (v) => setMode(v),
      }),
      ui.line(ui.text('Sức tính'), ui.select({
        options: Object.entries(GO_STRENGTH).map(([value, label]) => ({ value, label })),
        value: String(helper.strength),
        onChange: (v) => setStrength(v),
      })),
      ui.checkbox({
        label: 'Hạ đối thủ xuống mức yếu nhất khi vào ván (thắng chắc hơn, nhưng thắng cao thủ sẽ không được tính)',
        checked: helper.weaken,
        onChange: (v) => setWeaken(v),
      }),
      ui.section({ title: 'Ván đang chơi' }),
      info.el,
    );
  }, { needsRun: true }),
};
