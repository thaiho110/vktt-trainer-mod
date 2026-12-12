// =========================================================================
//  TRAINER - MINI-GAME HELPER (shared engine)
//  The game keeps an open mini-game in state().run.active.questMode ({ kind, data, opp?, seed, … }) and
//  takes moves through game.questModeAct(action), the same call its own buttons make, so the game still
//  checks every move. One adapter per kind (src/core/games/*.js) knows the rules; this file runs them:
//   - modes: off / hint (show the best move) / win / lose (play for the player), per kind, remembered;
//   - a small "Trainer" box inside the game's own window (it covers mod panels) to switch modes;
//   - the opponent's turn is nudged when the game's window is not there to start it;
//   - optional: weaken the opponent to the lowest skill when a game starts.
//
//  Adapter shape (every function gets the questMode object q):
//   { kind, title, classic? (state on q, not q.data), modes: { mode: 'short label' }, window: { side, after? } (CSS selectors),
//     available(), key(q), myTurn(q), over(q),
//     analyse?(q, settings) → Promise<analysis|null>, needsAnalysis?(mode) (default: hint & win),
//     decide?(q, goal, analysis, settings) → action | action[] | null, draw?(q, analysis), clear?(),
//     status(q, analysis, mode) → text, nudge?(q) → action|null, weaken?: true,
//     options?: [{ key, label, choices: { value: label }, def }], info?(q, analysis) → [[label, value]] }
// =========================================================================
import { env, logRecord } from './env.js';
import { getRun } from './helper.js';

export const MODE_LABEL = Object.freeze({
  off: 'Tắt',
  hint: 'Gợi ý',
  win: 'Đánh thắng',
  lose: 'Đánh thua',
  auto: 'Tự làm',
  reveal: 'Lộ đáp án',
});
export const MODE_HELP = Object.freeze({
  off: 'Tắt trợ thủ',
  hint: 'Chỉ chỗ nên đi, ngươi tự làm',
  win: 'Trainer tự chơi tới hết, cố thắng',
  lose: 'Trainer tự chơi tới hết, cố thua',
  auto: 'Trainer tự làm tới hết, đạt kết quả tốt nhất',
  reveal: 'Hiện đáp án / chỗ cần tìm',
});

const MOVE_DELAY = 350;     // let the last move land before the next one
const NUDGE_AFTER = 1500;   // the game's window starts the opponent's turn itself; nudge it if it does not
const RETRY_AFTER = 30000;  // a refused automatic move is tried again
const TICK = 500;

const ADAPTERS = new Map();
const state = new Map();    // kind → per-kind helper state
const listeners = new Set();

const store = {
  get: (k, d) => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* ignore */ } },
};
const keyOf = (kind, name) => `mod:tien_trainer:mg:${kind}:${name}`;

export function registerGame(adapter) {
  ADAPTERS.set(adapter.kind, adapter);
  const modes = Object.keys(adapter.modes);
  const legacy = adapter.legacy || {}; // settings saved under older keys
  const read = (name, d) => store.get(keyOf(adapter.kind, name), legacy[name] ? store.get(legacy[name], d) : d);
  const saved = read('mode', adapter.defaultMode || modes[1] || 'off');
  const settings = {};
  (adapter.options || []).forEach((o) => {
    const v = read(o.key, String(o.def));
    settings[o.key] = o.choices && !(v in o.choices) ? o.def : v;
  });
  state.set(adapter.kind, {
    mode: modes.includes(saved) ? saved : 'off',
    weaken: read('weaken', '0') === '1',
    settings,
    key: '', analysis: null, pending: null, timer: 0, movedAt: 0, nudgeSince: 0, weakened: '',
  });
}
export const games = () => [...ADAPTERS.values()];
export const gameOf = (kind) => ADAPTERS.get(kind);
export const helperOf = (kind) => state.get(kind);

// The open mini-game this helper knows, or null: { q, game, s }.
export function openGame(run = getRun()) {
  const q = run && run.active && run.active.questMode;
  const game = q && ADAPTERS.get(q.kind);
  if (!game || (!q.data && !game.classic)) return null; // classic kinds keep their state on q itself
  try { if (!game.available()) return null; } catch (e) { return null; }
  return { q, game, s: state.get(q.kind) };
}
const currentKey = (o) => { try { return o.game.key(o.q) || ''; } catch (e) { return ''; } };

export function onChange(f) { listeners.add(f); return () => listeners.delete(f); }
function notify() {
  listeners.forEach((f) => { try { f(); } catch (e) { logRecord('minigame listener failed: ' + e); } });
  syncBox();
}

export function setMode(kind, mode) {
  const s = state.get(kind);
  const g = ADAPTERS.get(kind);
  if (!s || !g || !(mode in g.modes)) return;
  s.mode = mode;
  store.set(keyOf(kind, 'mode'), mode);
  s.key = ''; s.analysis = null; s.movedAt = 0;
  clearMarks(g);
  step();
  notify();
}
export function setOption(kind, key, value) {
  const s = state.get(kind);
  if (!s) return;
  s.settings[key] = String(value);
  store.set(keyOf(kind, key), value);
  s.key = ''; s.analysis = null;
  step();
  notify();
}
export function setWeaken(kind, on) {
  const s = state.get(kind);
  if (!s) return;
  s.weaken = !!on;
  store.set(keyOf(kind, 'weaken'), on ? '1' : '0');
  step();
  notify();
}

// Send an action the same way the game's buttons do. Returns the game's error text, or ''.
export function playAction(action) {
  const game = env.TT && env.TT.game;
  if (!game || typeof game.questModeAct !== 'function') return 'Bản game này không có questModeAct';
  try {
    const err = game.questModeAct(action);
    return typeof err === 'string' ? err : (err && err.error) || '';
  } catch (e) {
    return String((e && e.message) || e);
  }
}

const clearMarks = (g) => { try { if (g.clear) g.clear(); } catch (e) { logRecord('clear marks failed: ' + e); } };
const needsAnalysis = (g, mode) => (g.needsAnalysis ? g.needsAnalysis(mode) : mode === 'hint' || mode === 'win');

// Analysis of the current position, shared by hints, the panel and auto-play (one search at a time).
export async function analyse(o, key = currentKey(o)) {
  const { s, game, q } = o;
  if (!game.analyse) return null;
  if (s.analysis && s.analysis.key === key) return s.analysis;
  if (s.pending && s.pending.key === key) return s.pending.promise;
  const promise = Promise.resolve()
    .then(() => game.analyse(q, s.settings))
    .catch((e) => { logRecord(game.kind + ' analyse failed: ' + e); return null; })
    .then((a) => {
      if (s.pending && s.pending.promise === promise) s.pending = null;
      const now = openGame();
      if (!a || !now || now.game !== game || currentKey(now) !== key) return null; // moved on meanwhile
      s.analysis = { ...a, key };
      notify();
      return s.analysis;
    });
  s.pending = { key, promise };
  return promise;
}

// Play for a goal once (the panel's "do one move" uses it too). Returns an error text, or ''.
export async function playOnce(goal) {
  const o = openGame();
  if (!o || !o.game.myTurn(o.q) || o.game.over(o.q)) return '';
  const key = currentKey(o);
  const a = needsAnalysis(o.game, goal) ? await analyse(o, key) : null;
  const now = openGame();
  if (!now || currentKey(now) !== key) return '';
  const act = o.game.decide ? o.game.decide(now.q, goal, a, o.s.settings) : null;
  if (!act) return '';
  for (const one of Array.isArray(act) ? act : [act]) {
    const err = playAction(one);
    if (err) return err;
  }
  return '';
}

function weakenIfAsked(o) {
  const { s, game, q } = o;
  if (!game.weaken || !s.weaken || s.weakened === q.seed) return;
  s.weakened = q.seed;
  // Not from inside the state listener: run the action on the next tick.
  setTimeout(() => {
    try { env.TT.game.modAction(env.MOD.id, 'mgYeuDoiThu', { kind: game.kind }); } catch (e) { logRecord('weaken failed: ' + e); }
  }, 0);
}

// One look at the position: show the hint, or play, as the mode says.
function step() {
  const o = openGame();
  if (!o) return;
  const { s, game, q } = o;
  clearTimeout(s.timer);
  if (s.mode === 'off') { clearMarks(game); return; }
  weakenIfAsked(o);
  const key = currentKey(o);
  if (game.over(q) || !game.myTurn(q)) { clearMarks(game); return; }
  if (s.mode === 'hint' || s.mode === 'reveal') {
    s.timer = setTimeout(async () => {
      const now = openGame();
      if (!now || currentKey(now) !== key) return;
      const a = await analyse(now, key);
      const again = openGame();
      if (a && again && currentKey(again) === key && (s.mode === 'hint' || s.mode === 'reveal') && game.draw) game.draw(again.q, a);
    }, 30);
    return;
  }
  clearMarks(game);
  const goal = s.mode;
  s.movedAt = Date.now();
  s.timer = setTimeout(async () => {
    if (s.mode !== goal) return;
    const err = await playOnce(goal);
    if (err) logRecord(game.kind + ' auto move refused: ' + err);
  }, game.moveDelay ?? MOVE_DELAY);
}

// Every TICK: start the opponent's turn if nobody did, retry refused moves, put marks / box back.
function tick() {
  const o = openGame();
  if (!o) return;
  const { s, game, q } = o;
  // A game already open when the page loaded (no state change yet) gets its first look here.
  const key = currentKey(o);
  if (key !== s.key) { s.key = key; step(); notify(); }
  syncBox(); // also when off: the box is how the player turns the helper on
  if (s.mode === 'off') return;
  const nudge = !game.over(q) && !game.myTurn(q) && game.nudge ? game.nudge(q) : null;
  if (!nudge) s.nudgeSince = 0;
  else if (!s.nudgeSince) s.nudgeSince = Date.now();
  else if (Date.now() - s.nudgeSince > (game.nudgeAfter ?? NUDGE_AFTER)) { s.nudgeSince = 0; playAction(nudge); }
  if ((s.mode === 'win' || s.mode === 'lose' || s.mode === 'auto') && !game.over(q) && game.myTurn(q) && Date.now() - s.movedAt > RETRY_AFTER) step();
  if ((s.mode === 'hint' || s.mode === 'reveal') && s.analysis && s.analysis.key === key && game.draw && game.myTurn(q) && !game.over(q)) {
    try { game.draw(q, s.analysis, true); } catch (e) { /* the window is gone */ }
  }
}

export function startHelper(tt) {
  let lastKind = '';
  tt.subscribe(() => {
    try {
      const o = openGame();
      const kind = o ? o.game.kind : '';
      if (kind !== lastKind) { lastKind = kind; listeners.size && notify(); }
      if (!o) return;
      const key = currentKey(o);
      if (key !== o.s.key) { o.s.key = key; step(); notify(); } else syncBox();
    } catch (e) { logRecord('minigame helper failed: ' + e); }
  });
  setInterval(() => { try { tick(); } catch (e) { logRecord('minigame tick failed: ' + e); } }, TICK);
}

// Inside an action: lower the open mini-game's opponent to the lowest skill.
export function weakenHandler(actEnv, arg) {
  const idx = env.TT && env.TT.src && env.TT.src['core/encounter/quest_mode/index'];
  const q = actEnv && actEnv.run && actEnv.run.active && actEnv.run.active.questMode;
  if (!idx || typeof idx.setMiniOpponentSkill !== 'function' || !q || q.kind !== arg.kind) return undefined;
  idx.setMiniOpponentSkill(actEnv, 0); // the game clamps it to its lowest tier
  const g = ADAPTERS.get(q.kind);
  return 'Trainer · Hạ sức đối thủ ' + (g ? g.title : q.kind) + ' xuống thấp nhất';
}

// =========================================================================
//  "Trainer" box inside the game's window
// =========================================================================
const BOX_CSS = `
.tt-mg-box h3{display:flex;align-items:center;gap:6px}
.tt-mg-modes{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}
.tt-mg-modes>button{flex:1 1 0;min-width:fit-content;padding:3px 6px;font:inherit;font-size:calc(12px * var(--co-chu, 1));cursor:pointer;
  background:transparent;color:var(--muc,#2b2b2b);border:1px solid var(--vien-muc,rgba(43,43,43,.55));border-radius:2px}
.tt-mg-modes>button[aria-pressed=true]{background:var(--chu-do,#7a1f1a);color:var(--giay,#f0e9d6);border-color:var(--chu-do,#7a1f1a)}
.tt-mg-box p{margin:2px 0}
.tt-mg-mark{pointer-events:none}`;

export const hasDom = () => typeof document !== 'undefined' && typeof document.querySelector === 'function';

export function ensureCss(id, css) {
  if (!hasDom() || document.getElementById(id)) return;
  const st = document.createElement('style');
  st.id = id;
  st.textContent = css;
  document.head.append(st);
}

function boxStatus(o) {
  const { s, game, q } = o;
  if (s.mode === 'off') return 'Trợ thủ đang tắt.';
  try {
    const a = s.analysis && s.analysis.key === currentKey(o) ? s.analysis : null;
    return game.status(q, a, s.mode);
  } catch (e) { return ''; }
}

export function syncBox() {
  if (!hasDom()) return;
  const o = openGame();
  if (!o || !o.game.window) return;
  const side = document.querySelector(o.game.window.side);
  if (!side) return;
  ensureCss('tt-mg-css', BOX_CSS);
  let box = side.querySelector(':scope > .tt-mg-box');
  if (box && box.dataset.kind !== o.game.kind) { box.remove(); box = null; }
  if (!box) {
    box = document.createElement('div');
    box.className = 'qm-box tt-mg-box';
    box.dataset.kind = o.game.kind;
    const h = document.createElement('h3');
    h.textContent = '🎲 Trainer';
    const modes = document.createElement('div');
    modes.className = 'tt-mg-modes';
    Object.entries(o.game.modes).forEach(([m, label]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.mode = m;
      b.textContent = label;
      b.title = MODE_HELP[m] || label;
      b.addEventListener('click', () => setMode(o.game.kind, m));
      modes.append(b);
    });
    const p = document.createElement('p');
    p.className = 'qm-dim tt-mg-status';
    box.append(h, modes, p);
    const after = o.game.window.after && side.querySelector(o.game.window.after);
    if (after) after.after(box);
    else if (o.game.window.prepend) side.prepend(box);
    else side.append(box);
  }
  box.querySelectorAll('.tt-mg-modes>button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === o.s.mode)));
  const text = boxStatus(o);
  const p = box.querySelector('.tt-mg-status');
  if (p.textContent !== text) p.textContent = text;
}

// Shared bits for adapters ----------------------------------------------------------------------

export const SVG_NS = 'http://www.w3.org/2000/svg';
export const MARK_COLORS = ['#2f7a5c', '#9a7322', '#6b6558'];
export const svgEl = (tag, attrs) => {
  const e = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, String(v)));
  return e;
};
// Put a <g class="tt-mg-mark"> on an svg; `again` (the periodic redraw) only adds it if it is missing, or
// if `sig` (what the marks were placed from, e.g. the board's coordinates) changed since.
export function markLayer(svg, again, sig = '') {
  if (!svg) return null;
  const old = svg.querySelector(':scope > g.tt-mg-mark');
  if (old && again && old.getAttribute('data-sig') === sig) return null;
  if (old) old.remove();
  const g = svgEl('g', { class: 'tt-mg-mark', 'data-sig': sig });
  svg.append(g);
  return g;
}
export function clearMarkLayers() {
  if (!hasDom()) return;
  document.querySelectorAll('g.tt-mg-mark, .tt-mg-hl').forEach((n) => n.remove());
}

// Small seeded RNG with the shape the game's engines want (next() in [0,1)).
export function makeRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(lo, hi) { return lo + Math.floor(this.next() * (hi - lo + 1)); },
  };
}
export const hashOf = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619); return h >>> 0; };

export const SLICE_MS = 30;
export const nextTick = () => new Promise((r) => setTimeout(r, 0));
export const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
