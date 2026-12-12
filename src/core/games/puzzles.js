// =========================================================================
//  PUZZLES: GIẢI TRẬN (formation) and PHÁ CƠ QUAN (mechanism). Both keep their state on the questMode
//  object itself (classic kinds) and the answer is in it:
//  - formation: cur[] / sol[] 4-bit pipe masks on a w×h grid, src = the source cell, kill[] = cells that
//    backlash when rotated while energy flows through them, locked[], scansLeft. Actions:
//    { type: 'rotate', cell } (one quarter turn clockwise) | { type: 'scan', cell } (set it right, lock it).
//  - mechanism: start, goal, pos, traps[], fired[], w×h grid. Actions: { type: 'step', cell } (to a
//    side neighbour) | { type: 'scan', cell } | { type: 'flag', cell }.
//  The board is an svg grid; the cell size is read from its viewBox (formation 80, mechanism 70 units).
// =========================================================================
import { gameModule } from '../helper.js';
import { clearMarkLayers, hasDom, markLayer, svgEl } from '../minigame.js';

const FORMATION = 'core/encounter/quest_mode/formation';
const MECHANISM = 'core/encounter/quest_mode/mechanism';
// Cell size of a board svg: its viewBox covers the w columns plus an equal margin on both sides.
function cellOf(svg, w) {
  const vb = svg && svg.viewBox && svg.viewBox.baseVal;
  return vb && vb.width ? (vb.width + 2 * vb.x) / w : 80;
}
const GOOD = '#2f7a5c';
const BAD = '#b3322a';
const GOLD = '#9a7322';

const rot = (m) => ((m << 1) | (m >> 3)) & 15; // one quarter turn, like the game's rotateMask
// Fewest quarter turns from mask `from` to mask `to` (-1 if none).
export function turnsTo(from, to) {
  let m = from;
  for (let t = 0; t < 4; t++) { if (m === to) return t; m = rot(m); }
  return -1;
}

const text = (x, y, s, fill, size = 22) => Object.assign(svgEl('text', { x, y, 'text-anchor': 'middle', 'font-size': size, 'font-weight': 700, fill, stroke: '#f0e9d6', 'stroke-width': 3, 'paint-order': 'stroke' }), { textContent: s });

// ---- Giải trận --------------------------------------------------------------------------------
// Cells that still need turning: [{ cell, turns, kill, lit }].
export function formationPlan(q) {
  const f = gameModule(FORMATION);
  const lit = f && typeof f.formationLit === 'function' ? f.formationLit(q) : new Set();
  const out = [];
  q.cur.forEach((m, cell) => {
    if (q.locked.includes(cell)) return;
    const t = turnsTo(m, q.sol[cell]);
    if (t > 0) out.push({ cell, turns: t, kill: q.kill.includes(cell), lit: lit.has(cell) });
  });
  return out;
}

// Next action: spend scans on the costliest cells first, then turn danger cells while no energy runs
// through them, then the rest.
export function formationNext(q) {
  const plan = formationPlan(q);
  if (!plan.length) return null;
  if (q.scansLeft > 0) {
    const best = [...plan].sort((a, b) => (b.turns + (b.kill ? 2 : 0)) - (a.turns + (a.kill ? 2 : 0)))[0];
    if (best.turns >= 2 || best.kill) return { type: 'scan', cell: best.cell };
  }
  const safe = plan.filter((p) => !(p.kill && p.lit));
  const pick = safe.find((p) => p.kill) || safe[0] || plan[0];
  return { type: 'rotate', cell: pick.cell };
}

export const formation = {
  kind: 'formation',
  title: 'Giải trận',
  classic: true,
  modes: { off: 'Tắt', hint: 'Gợi ý', auto: 'Tự giải' },
  defaultMode: 'hint',
  window: { side: '.qm-formation .qm-pz-side', after: '.qm-pz-hint' },
  moveDelay: 250,
  available: () => !!gameModule(FORMATION),
  key: (q) => q.steps + ':' + q.scansLeft + ':' + q.cur.join(','),
  myTurn: () => true,
  over: (q) => q.integrity <= 0 || q.steps >= q.stepsMax,
  needsAnalysis: () => true,
  analyse: async (q) => ({ plan: formationPlan(q) }),
  decide: (q) => formationNext(q),
  status(q, a, mode) {
    if (!a) return 'Đang tính…';
    const turns = a.plan.reduce((s, p) => s + p.turns, 0);
    if (!a.plan.length) return 'Đã đúng hết.';
    const left = q.stepsMax - q.steps;
    const tail = turns > left ? ' · không đủ bước, nên dùng Soi trận văn' : '';
    if (mode === 'auto') return 'Đang tự giải · còn ' + turns + ' lần xoay' + tail;
    return 'Số trên ô = số lần xoay còn thiếu (đỏ: ô sát văn, xoay khi không sáng). Còn ' + turns + ' lần xoay, ' + left + ' bước' + tail;
  },
  info(q, a) {
    return [['Bước', q.steps + '/' + q.stepsMax], ['Còn xoay', a ? String(a.plan.reduce((s, p) => s + p.turns, 0)) : '…']];
  },
  draw(q, a, again) {
    if (!hasDom() || !a) return;
    const svg = document.querySelector('.qm-formation .qm-pz-board svg');
    const layer = markLayer(svg, again);
    if (!layer) return;
    const CELL = cellOf(svg, q.w);
    a.plan.forEach((p) => {
      const x = (p.cell % q.w) * CELL;
      const y = Math.floor(p.cell / q.w) * CELL;
      const color = p.kill ? BAD : GOOD;
      layer.append(svgEl('rect', { x: x + 4, y: y + 4, width: CELL - 8, height: CELL - 8, fill: 'none', stroke: color, 'stroke-width': 3, rx: 6 }));
      layer.append(text(x + CELL - 18, y + 26, '↻' + p.turns, color));
    });
  },
  clear: clearMarkLayers,
};

// ---- Phá cơ quan --------------------------------------------------------------------------------
// Shortest safe walk from pos to goal (side steps, no trap), as a list of cells (pos excluded).
export function mechanismPath(q) {
  const n = q.w * q.h;
  const prev = new Array(n).fill(-2);
  prev[q.pos] = -1;
  const queue = [q.pos];
  while (queue.length) {
    const c = queue.shift();
    if (c === q.goal) break;
    const x = c % q.w;
    const y = Math.floor(c / q.w);
    for (const [dx, dy] of [[1, 0], [0, 1], [0, -1], [-1, 0]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= q.w || ny >= q.h) continue;
      const m = ny * q.w + nx;
      if (prev[m] !== -2 || q.traps.includes(m)) continue;
      prev[m] = c;
      queue.push(m);
    }
  }
  if (prev[q.goal] === -2) return null;
  const path = [];
  for (let c = q.goal; c !== q.pos; c = prev[c]) path.unshift(c);
  return path;
}

export const mechanism = {
  kind: 'mechanism',
  title: 'Phá cơ quan',
  classic: true,
  modes: { off: 'Tắt', reveal: 'Lộ bẫy', auto: 'Tự đi' },
  defaultMode: 'reveal',
  window: { side: '.qm-mechanism .qm-pz-side', after: '.qm-pz-hint' },
  moveDelay: 300,
  available: () => !!gameModule(MECHANISM),
  key: (q) => q.steps + ':' + q.pos + ':' + q.scansLeft,
  myTurn: () => true,
  over: (q) => q.integrity <= 0 || q.pos === q.goal || q.steps >= q.stepsMax,
  needsAnalysis: () => true,
  analyse: async (q) => ({ path: mechanismPath(q) }),
  decide: (q, goal, a) => (a && a.path && a.path.length ? { type: 'step', cell: a.path[0] } : null),
  status(q, a, mode) {
    if (!a) return 'Đang tính…';
    if (!a.path) return 'Không có đường nào tránh được hết bẫy.';
    if (mode === 'auto') return 'Đang tự đi · còn ' + a.path.length + ' bước tới cửa';
    return 'Ô đỏ là bẫy, đường xanh là lối an toàn ngắn nhất: ' + a.path.length + ' bước (còn ' + (q.stepsMax - q.steps) + ').';
  },
  info(q, a) {
    return [['Bước', q.steps + '/' + q.stepsMax], ['Bẫy', String(q.traps.length)], ['Tới cửa', a && a.path ? a.path.length + ' bước' : '—']];
  },
  draw(q, a, again) {
    if (!hasDom() || !a) return;
    const svg = document.querySelector('.qm-mechanism .qm-pz-board svg');
    const layer = markLayer(svg, again);
    if (!layer) return;
    const CELL = cellOf(svg, q.w);
    const center = (c) => [(c % q.w) * CELL + CELL / 2, Math.floor(c / q.w) * CELL + CELL / 2];
    q.traps.forEach((t) => {
      const [x, y] = center(t);
      layer.append(svgEl('path', { d: `M${x - 16} ${y - 16}l32 32M${x + 16} ${y - 16}l-32 32`, stroke: BAD, 'stroke-width': 6, 'stroke-linecap': 'round', opacity: q.fired.includes(t) ? 0.4 : 0.9 }));
    });
    if (a.path && a.path.length) {
      const pts = [q.pos, ...a.path].map(center);
      layer.append(svgEl('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: GOOD, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.8, 'stroke-dasharray': '2 12' }));
      const [gx, gy] = center(q.goal);
      layer.append(svgEl('circle', { cx: gx, cy: gy, r: 20, fill: 'none', stroke: GOLD, 'stroke-width': 4 }));
    }
  },
  clear: clearMarkLayers,
};
