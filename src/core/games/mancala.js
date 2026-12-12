// =========================================================================
//  MINI-GAME: Ô ĂN QUAN (mancala). Player = side 0 (bottom row, cells 7–11), opponent = side 1 (1–5);
//  cells 0 and 6 are the mandarin (quan) cells.
//  q.data = { st: { b[12], big[12], cs[2], cb[2], debt[2], turn, ply, over, cfg }, bet, log, anim? }.
//  Actions: { type: 'mancala_sow', cell, dir (±1), bet? } | { type: 'mancala_ai' } | { type: 'mancala_finish' }.
//  No hidden information, so the game's own alpha-beta search (core/encounter/quest_mode/mancala) run
//  deeper than the opponent's gives a near-perfect player.
// =========================================================================
import { gameModule } from '../helper.js';
import { MARK_COLORS, clearMarkLayers, hasDom, markLayer, nextTick, now, svgEl } from '../minigame.js';

export const MANCALA_MODULE = 'core/encounter/quest_mode/mancala';
const BODY_MODULE = 'hud/quest_mode/MancalaBody';
const ME = 0;

export const mancalaEngine = () => {
  const m = gameModule(MANCALA_MODULE);
  return m && ['mancalaLegal', 'mancalaClone', 'mancalaMove', 'search', 'mancalaPoints'].every((k) => typeof m[k] === 'function') ? m : null;
};

// Cell names as the player sees them: "ô 1" … "ô 5" from the left of the bottom row.
const cellName = (cell) => 'ô ' + (12 - cell);
const dirName = (cell, dir) => {
  const body = gameModule(BODY_MODULE);
  if (body && typeof body.dirText === 'function') { try { return body.dirText(cell, dir); } catch (e) { /* fall through */ } }
  return (cell >= 7 ? dir === 1 : dir === -1) ? 'sang trái' : 'sang phải';
};
const moveName = (m) => cellName(m.cell) + ' ' + dirName(m.cell, m.dir);

// Score every move of the player by alpha-beta search, deepening until the time budget is used.
// Resolves { moves: [{ cell, dir, value }] best first, depth }.
export async function rankMoves(st, budgetMs = 1500, maxDepth = 14) {
  const m = mancalaEngine();
  if (!m) return null;
  const legal = m.mancalaLegal(st);
  if (!legal.length) return { moves: [], depth: 0 };
  let moves = legal.map(([cell, dir]) => ({ cell, dir, value: 0 }));
  const start = now();
  let depth = 0;
  for (let d = 2; d <= maxDepth; d++) {
    const scored = [];
    let aborted = false;
    for (const mv of moves) {
      const c = m.mancalaClone(st);
      m.mancalaMove(c, mv.cell, mv.dir);
      scored.push({ ...mv, value: m.search(c, d - 1, ME, -1e9, 1e9) });
      await nextTick();
      if (now() - start > budgetMs && d > 2) { aborted = true; break; }
    }
    if (aborted) break;
    moves = scored.sort((a, b) => b.value - a.value);
    depth = d;
    if (now() - start > budgetMs / 3) break; // the next depth would take several times longer
  }
  return { moves, depth };
}

export const STRENGTH = Object.freeze({ 800: 'Nhanh (0,8 giây)', 2000: 'Kỹ (2 giây)', 5000: 'Rất kỹ (5 giây)' });
export const BET = Object.freeze({ 0: 'Không cược', max: 'Cược tối đa khi đánh thắng' });

const points = (st, side) => { const m = mancalaEngine(); return m ? m.mancalaPoints(st, side) : 0; };
const leadText = (st) => {
  const d = points(st, 0) - points(st, 1);
  return d === 0 ? 'ngang điểm' : d > 0 ? 'mình hơn ' + d + ' điểm' : 'mình kém ' + (-d) + ' điểm';
};

export default {
  kind: 'mancala',
  title: 'Ô ăn quan',
  modes: { off: 'Tắt', hint: 'Gợi ý', win: 'Đánh thắng', lose: 'Đánh thua' },
  defaultMode: 'hint',
  window: { side: '.qm-mancala .qm-oaq-side', after: '.qm-pz-note' },
  weaken: true,
  moveDelay: 600,
  nudgeAfter: 8000, // the window waits for the sowing animation before the opponent moves
  options: [
    { key: 'strength', label: 'Sức tính', choices: STRENGTH, def: '2000' },
    { key: 'bet', label: 'Tiền cược', choices: BET, def: '0' },
  ],
  available: () => !!mancalaEngine(),
  key: (q) => { const st = q.data.st; return st.ply + ':' + st.turn + ':' + (st.over ? 'end' : '') + ':' + st.b.join(','); },
  myTurn: (q) => q.data.st.turn === ME,
  over: (q) => !!q.data.st.over,
  needsAnalysis: (mode) => mode !== 'off',
  analyse: (q, s) => rankMoves(q.data.st, Number(s.strength) || 2000),
  decide(q, goal, a, s) {
    if (!a || !a.moves.length) return null;
    const pick = goal === 'lose' ? a.moves[a.moves.length - 1] : a.moves[0];
    const act = { type: 'mancala_sow', cell: pick.cell, dir: pick.dir };
    const first = !q.data.log || !q.data.log.some((l) => l.p === ME);
    if (goal === 'win' && first && s && s.bet === 'max' && q.params && q.params.cuoc) act.bet = Math.floor(q.params.cuoc);
    return act;
  },
  nudge: (q) => (q.data.st.turn !== ME ? { type: 'mancala_ai' } : null),
  status(q, a, mode) {
    const st = q.data.st;
    if (st.over) return mode === 'hint' ? 'Ván đã xong.' : 'Ván đã xong. Bấm Xong ván để nhận kết quả.';
    if (st.turn !== ME) return 'Chờ đối thủ rải · ' + leadText(st);
    if (!a) return 'Đang tính…';
    if (mode === 'win') return 'Đang đánh hộ · ' + leadText(st);
    if (mode === 'lose') return 'Đang đánh thua · ' + leadText(st);
    return 'Nên rải: ' + a.moves.slice(0, 2).map((m, i) => (i + 1) + '. ' + moveName(m)).join('  ') + ' · ' + leadText(st);
  },
  info(q, a) {
    const st = q.data.st;
    const rows = [['Điểm', 'Mình ' + points(st, 0) + ' · Đối thủ ' + points(st, 1)]];
    if (a && !st.over && st.turn === ME) rows.push(['Nên rải', a.moves.slice(0, 3).map((m, i) => (i + 1) + '. ' + moveName(m)).join('  ')], ['Độ sâu', a.depth + ' nước']);
    return rows;
  },
  // Box + arrow (the sowing direction) on the best cell of the game's board (svg.qm-oaq-svg).
  draw(q, a, again) {
    if (!hasDom() || !a || !a.moves.length) return;
    // While the window still animates the last sowing it shows the old board: draw once it is done.
    const chip = document.querySelector('.qm-mancala .qm-chip small');
    if (chip && /đang rải/.test(chip.textContent)) { clearMarkLayers(); return; }
    const body = gameModule(BODY_MODULE);
    if (!body || typeof body.cellRect !== 'function') return;
    const layer = markLayer(document.querySelector('svg.qm-oaq-svg'), again);
    if (!layer) return;
    a.moves.slice(0, 1).forEach((m, i) => { // only the best: the 2nd is often the same cell
      const r = body.cellRect(m.cell);
      const left = dirName(m.cell, m.dir) === 'sang trái';
      const color = MARK_COLORS[i];
      layer.append(svgEl('rect', { x: r.x + 6, y: r.y + 6, width: r.w - 12, height: r.h - 12, fill: 'none', stroke: color, 'stroke-width': i === 0 ? 5 : 3, ...(i > 0 && { 'stroke-dasharray': '6 4' }), rx: 6 }));
      const y = r.y + r.h - 18;
      const x1 = r.cx + (left ? 22 : -22);
      const x2 = r.cx + (left ? -22 : 22);
      layer.append(svgEl('path', { d: `M${x1} ${y} L${x2} ${y} M${x2} ${y} l${left ? 8 : -8} -7 M${x2} ${y} l${left ? 8 : -8} 7`, stroke: color, 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' }));
    });
  },
  clear: clearMarkLayers,
};
