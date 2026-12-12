// =========================================================================
//  TRAINER - CỜ VÂY (Go mini-game helper)
//  The open game lives in state().run.active.questMode (kind 'go'): data = { board[49] (0 empty,
//  1 black = player, 2 white), toMove, ko, plies, passes, caps, last?, result? }. Moves go through
//  game.questModeAct({ type: 'go_place', at } | { type: 'go_pass' } | { type: 'go_ai' }), the same call
//  the board's clicks make, so the game still checks every move.
//  Search uses the game's own Go engine (core/encounter/quest_mode/go): legal moves, playouts and
//  the move heuristic. White's strongest AI tries 1500 playouts a move; we try more and rank them.
// =========================================================================
import { env, logRecord } from './env.js';
import { gameModule, getRun } from './helper.js';

export const GO_MODULE = 'core/encounter/quest_mode/go';
export const BLACK = 1;
export const WHITE = 2;
export const KOMI_FALLBACK = 5;
const COLS = 'ABCDEFGHJKLMNOPQRST'; // Go skips I

export const goEngine = () => {
  const g = gameModule(GO_MODULE);
  return g && ['goMoves', 'goPlay', 'playout', 'playoutScore', 'heuristic', 'goEstimate'].every((k) => typeof g[k] === 'function') ? g : null;
};

// The open Go game, or null. (Whether the game accepts a move right now is its own business:
// questModeAct answers with an error text when it is waiting on something else.)
export function openGo(run = getRun()) {
  const q = run && run.active && run.active.questMode;
  if (!q || q.kind !== 'go' || !q.data || !Array.isArray(q.data.board)) return null;
  return { q, data: q.data, size: Math.round(Math.sqrt(q.data.board.length)) };
}

// Changes whenever the position (or the result) changes.
export const goKey = (run = getRun()) => {
  const o = openGo(run);
  return o ? o.data.plies + ':' + o.data.toMove + ':' + (o.data.result ? 'end' : '') + ':' + o.data.board.join('') : '';
};

// "C4": column letter from the left, row number from the bottom.
export const pointName = (at, size) => (at < 0 ? 'bỏ lượt' : COLS[at % size] + (size - Math.floor(at / size)));

// Small seeded RNG with the shape the engine wants (next() in [0,1)).
function makeRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

const SLICE_MS = 30; // give the page back this often, so the game stays smooth while we think
const nextTick = () => new Promise((r) => setTimeout(r, 0));
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

// Rank black's moves by playouts (UCB1, priors from the game's heuristic, like the game's own AI).
// Resolves { moves: [{ at, wins, tries, rate }], estimate } sorted best first; moves is empty when black
// has no sensible move left (only eyes / illegal points), which means "pass". Runs in slices.
export async function rankMoves(data, playouts = 3000, color = BLACK) {
  const g = goEngine();
  if (!g) return null;
  const board = Int8Array.from(data.board);
  const n = board.length;
  const komi = KOMI_FALLBACK;
  const ko = data.ko ?? -1;
  const rng = makeRng((data.plies + 1) * 2654435761 + board.reduce((s, v, i) => s + v * (i + 1) * 7919, 0));
  const cands = g.goMoves(board, color, ko);
  let estimate = 0;
  try { estimate = g.goEstimate(board, color, ko, 200, rng); } catch (e) { logRecord('goEstimate failed: ' + e); }
  if (!cands.length) return { moves: [], estimate };
  const u = cands.length;
  const wins = new Float64Array(u);
  const tries = new Float64Array(u);
  cands.forEach((at, i) => {
    let h = 0;
    try { h = g.heuristic(board, at, color, ko, data.plies); } catch (e) { /* no prior */ }
    tries[i] = 2;
    wins[i] = h > 4 ? 1.6 : h < 0 ? 0.4 : 1;
  });
  const sign = color === BLACK ? 1 : -1;
  let sliceStart = now();
  for (let k = 0; k < playouts; k++) {
    if ((k & 63) === 0 && now() - sliceStart > SLICE_MS) { await nextTick(); sliceStart = now(); }
    const logT = Math.log(k + 2 * u + 1);
    let best = 0;
    let bestV = -Infinity;
    for (let i = 0; i < u; i++) {
      const v = wins[i] / tries[i] + 0.9 * Math.sqrt(logT / tries[i]);
      if (v > bestV) { bestV = v; best = i; }
    }
    const b = board.slice();
    const nextKo = g.goPlay(b, cands[best], color, ko);
    g.playout(b, 3 - color, nextKo, n * 2, rng);
    const score = (g.playoutScore(b) - komi) * sign;
    tries[best]++;
    if (score > 0) wins[best]++;
    else if (score === 0) wins[best] += 0.5;
  }
  const moves = cands.map((at, i) => ({ at, wins: wins[i], tries: tries[i], rate: wins[i] / tries[i] }));
  moves.sort((a, b) => b.tries - a.tries || b.rate - a.rate);
  return { moves, estimate };
}

// Send a move the same way the board does. Returns the game's error text, or ''.
export function playAction(action) {
  const game = env.TT && env.TT.game;
  if (!game || typeof game.questModeAct !== 'function') return 'Bản game này không có questModeAct';
  try {
    const err = game.questModeAct(action);
    return typeof err === 'string' ? err : '';
  } catch (e) {
    return String((e && e.message) || e);
  }
}

// =========================================================================
//  Hint marks on the game's own board (svg.qm-go-svg). The board is drawn by the game; our marks
//  sit in one <g> appended to it and are redrawn whenever the position changes.
// =========================================================================
const CELL = 40;   // GoBody CS
const MARGIN = 26; // GoBody MARGIN
const SVG_NS = 'http://www.w3.org/2000/svg';
const HINT_COLORS = ['#2f7a5c', '#9a7322', '#6b6558'];

export function drawHints(moves, size) {
  if (typeof document === 'undefined') return;
  const svg = document.querySelector('svg.qm-go-svg');
  clearHints();
  if (!svg || !moves || !moves.length) return;
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'tt-go-hints');
  g.setAttribute('pointer-events', 'none');
  moves.slice(0, 3).forEach((m, i) => {
    const x = MARGIN + (m.at % size) * CELL;
    const y = MARGIN + Math.floor(m.at / size) * CELL;
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', i === 0 ? 15 : 11);
    c.setAttribute('fill', 'none'); c.setAttribute('stroke', HINT_COLORS[i]);
    c.setAttribute('stroke-width', i === 0 ? 4 : 2.5);
    if (i > 0) c.setAttribute('stroke-dasharray', '4 3');
    const t = document.createElementNS(SVG_NS, 'text');
    t.setAttribute('x', x); t.setAttribute('y', y + 5); t.setAttribute('text-anchor', 'middle');
    t.setAttribute('font-size', '14'); t.setAttribute('font-weight', '700'); t.setAttribute('fill', HINT_COLORS[i]);
    t.textContent = String(i + 1);
    g.append(c, t);
  });
  svg.append(g);
}

export function clearHints() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('svg.qm-go-svg g.tt-go-hints').forEach((n) => n.remove());
}
