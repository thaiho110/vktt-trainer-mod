// =========================================================================
//  MINI-GAME: CỜ VÂY (Go, 7×7, player = black, white gets komi 5)
//  q.data = { board[49] (0 empty, 1 black, 2 white), toMove, ko, plies, passes, caps, last?, result? }.
//  Actions: { type: 'go_place', at } | { type: 'go_pass' } | { type: 'go_ai' } | { type: 'go_finish' }.
//  Search uses the game's own engine (core/encounter/quest_mode/go): legal moves, playouts and the move
//  heuristic. White's strongest AI tries 1500 playouts a move; we try more and rank the moves (UCB1).
// =========================================================================
import { logRecord } from '../env.js';
import { gameModule } from '../helper.js';
import { MARK_COLORS, SLICE_MS, clearMarkLayers, hasDom, markLayer, makeRng, nextTick, now, svgEl } from '../minigame.js';

export const GO_MODULE = 'core/encounter/quest_mode/go';
export const BLACK = 1;
const KOMI = 5;
const COLS = 'ABCDEFGHJKLMNOPQRST'; // Go skips I
const CELL = 40;   // GoBody CS
const MARGIN = 26; // GoBody MARGIN

export const goEngine = () => {
  const g = gameModule(GO_MODULE);
  return g && ['goMoves', 'goPlay', 'playout', 'playoutScore', 'heuristic', 'goEstimate'].every((k) => typeof g[k] === 'function') ? g : null;
};
const sizeOf = (d) => Math.round(Math.sqrt(d.board.length));

// "C4": column letter from the left, row number from the bottom.
export const pointName = (at, size) => (at < 0 ? 'bỏ lượt' : COLS[at % size] + (size - Math.floor(at / size)));

// Rank black's moves by playouts. Resolves { moves: [{ at, rate, tries }], estimate } sorted best first;
// moves is empty when black has no sensible move left (only eyes / illegal points), which means "pass".
export async function rankMoves(data, playouts = 3000, color = BLACK) {
  const g = goEngine();
  if (!g) return null;
  const board = Int8Array.from(data.board);
  const n = board.length;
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
    const score = (g.playoutScore(b) - KOMI) * sign;
    tries[best]++;
    if (score > 0) wins[best]++;
    else if (score === 0) wins[best] += 0.5;
  }
  const moves = cands.map((at, i) => ({ at, tries: tries[i], rate: wins[i] / tries[i] }));
  moves.sort((a, b) => b.tries - a.tries || b.rate - a.rate);
  return { moves, estimate };
}

const pct = (r) => Math.round(r * 100) + '%';
export const lead = (e) => (Math.abs(e) < 0.05 ? 'ngang nhau' : (e > 0 ? 'Đen (ngươi) hơn ' : 'Trắng hơn ') + Math.abs(Math.round(e * 10) / 10).toLocaleString('vi-VN') + ' mục');
const bestText = (a, size) => (a.moves.length ? a.moves.slice(0, 3).map((m, i) => (i + 1) + '. ' + pointName(m.at, size) + ' (' + pct(m.rate) + ')').join('  ') : 'bỏ lượt');

export const STRENGTH = Object.freeze({ 3000: 'Thường (3.000 ván thử)', 8000: 'Mạnh (8.000)', 20000: 'Rất mạnh (20.000, chậm)' });

export default {
  kind: 'go',
  title: 'Cờ vây',
  modes: { off: 'Tắt', hint: 'Gợi ý', win: 'Đánh thắng', lose: 'Đánh thua' },
  defaultMode: 'hint',
  window: { side: '.qm-go .qm-pz-side', after: '.qm-pz-hint' },
  weaken: true,
  options: [{ key: 'strength', label: 'Sức tính', choices: STRENGTH, def: '3000' }],
  legacy: { mode: 'mod:tien_trainer:goMode', weaken: 'mod:tien_trainer:goWeaken', strength: 'mod:tien_trainer:goStrength' },
  available: () => !!goEngine(),
  key: (q) => { const d = q.data; return d.plies + ':' + d.toMove + ':' + (d.result ? 'end' : '') + ':' + d.board.join(''); },
  myTurn: (q) => q.data.toMove === BLACK,
  over: (q) => !!q.data.result,
  analyse: (q, s) => rankMoves(q.data, Number(s.strength) || 3000),
  needsAnalysis: (mode) => mode === 'hint' || mode === 'win',
  decide(q, goal, a) {
    if (goal === 'lose') return { type: 'go_pass' };
    if (!a) return null;
    if (q.data.passes >= 1 && a.estimate > 0) return { type: 'go_pass' }; // white passed, black leads: end it
    return a.moves.length ? { type: 'go_place', at: a.moves[0].at } : { type: 'go_pass' };
  },
  nudge: (q) => (q.data.toMove !== BLACK ? { type: 'go_ai' } : null),
  status(q, a, mode) {
    const d = q.data;
    if (d.result) return mode === 'hint' ? 'Ván đã xong.' : 'Ván đã xong. Bấm Xong ván để nhận kết quả.';
    if (mode === 'lose') return 'Đang bỏ lượt để thua.';
    if (d.toMove !== BLACK) return 'Chờ trắng đi.';
    if (mode === 'win') return a ? 'Đang đánh hộ · ' + lead(a.estimate) : 'Đang đánh hộ…';
    return a ? 'Nên đi: ' + bestText(a, sizeOf(d)) + ' · ' + lead(a.estimate) : 'Đang tính…';
  },
  info(q, a) {
    const d = q.data;
    const rows = [['Nước', String(d.plies)], ['Bắt quân', 'Đen ' + (d.caps ? d.caps[0] : 0) + ' · Trắng ' + (d.caps ? d.caps[1] : 0)]];
    if (d.result) {
      const diff = Math.round(d.result.diff * 10) / 10;
      rows.push(['Kết quả', diff > 0 ? 'Thắng ' + diff + ' mục' : diff < 0 ? 'Thua ' + (-diff) + ' mục' : 'Hòa']);
    } else if (a) {
      rows.push(['Thế cờ', lead(a.estimate)], ['Nên đi', bestText(a, sizeOf(d))]);
    }
    return rows;
  },
  // Circles on the game's board (svg.qm-go-svg): 1 = best.
  draw(q, a, again) {
    if (!hasDom() || !a) return;
    const layer = markLayer(document.querySelector('svg.qm-go-svg'), again);
    if (!layer) return;
    const size = sizeOf(q.data);
    a.moves.slice(0, 3).forEach((m, i) => {
      const x = MARGIN + (m.at % size) * CELL;
      const y = MARGIN + Math.floor(m.at / size) * CELL;
      layer.append(
        svgEl('circle', { cx: x, cy: y, r: i === 0 ? 15 : 11, fill: 'none', stroke: MARK_COLORS[i], 'stroke-width': i === 0 ? 4 : 2.5, ...(i > 0 && { 'stroke-dasharray': '4 3' }) }),
        Object.assign(svgEl('text', { x, y: y + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: MARK_COLORS[i] }), { textContent: String(i + 1) }),
      );
    });
  },
  clear: clearMarkLayers,
};
