// =========================================================================
//  SÒNG BẠC (casino): opt-in, off by default.
//  Every roll of a casino action comes from an rng seeded by seed|casino|moves, and the house's own
//  cheating (turning the dice, swapping the dealer's card, moving the ball) draws from the same rng. So
//  the game's act function, run on a copy of the state, says exactly how a round will end. Sitting
//  down again at the same table between rounds is a harmless action that still counts as a move: it
//  moves the rng on, so the helper picks how many of those to make before a round so that it is won.
//  Tables (data.table): dice (casino_start, casino_door big|small|triple), cards (casino_start,
//  casino_hit, casino_stand), shell (casino_start, casino_shuffle, casino_pick bowl), bugs
//  (casino_back side, casino_pair for a new pair).
// =========================================================================
import { gameModule } from '../helper.js';
import { clearMarkLayers } from '../minigame.js';

const INDEX = 'core/encounter/quest_mode/index';
export const ROUNDS = Object.freeze({ 1: '1 ván', 3: '3 ván', 5: '5 ván', 10: '10 ván' });
const MAX_BUMPS = 40;

const copy = (q) => JSON.parse(JSON.stringify(q));
const rules = () => {
  const idx = gameModule(INDEX);
  try { return idx && typeof idx.rulesOf === 'function' ? idx.rulesOf({ kind: 'casino' }) : null; } catch (e) { return null; }
};

// Run actions on the copy c the way the game does (moves counts every accepted action).
function run(R, c, act) {
  let r;
  try { r = R.act(c, act, {}); } catch (e) { return null; }
  if (!r || r.error) return null;
  c.moves = (c.moves || 0) + 1;
  return r;
}

// The best finish of a round from copy c (round started or not): { actions, delta } or null.
function finishRound(R, c) {
  const d = c.data;
  const tries = [];
  const settle = (st, actions) => {
    const res = st.data.result;
    if (res && !st.data.live) tries.push({ actions, delta: res.delta, kind: res.kind });
  };
  const fork = (st, acts) => {
    const n = copy(st);
    for (const a of acts) if (!run(R, n, a)) return null;
    return n;
  };
  if (d.table === 'dice') {
    let st = c;
    if (!d.dice || d.dice.phase !== 'bet') { st = fork(c, [{ type: 'casino_start' }]); if (!st) return null; }
    const pre = st === c ? [] : [{ type: 'casino_start' }];
    for (const door of ['triple', 'big', 'small']) {
      const n = fork(st, [{ type: 'casino_door', door }]);
      if (n) settle(n, [...pre, { type: 'casino_door', door }]);
    }
  } else if (d.table === 'cards') {
    let st = c;
    let pre = [];
    if (!d.cards || d.cards.phase !== 'play') {
      st = fork(c, [{ type: 'casino_start' }]);
      if (!st) return null;
      pre = [{ type: 'casino_start' }];
      if (!st.data.live) { settle(st, pre); return pick(tries); } // dealt a blackjack either way
    }
    const walk = (s, acts, depth) => {
      const stand = fork(s, [{ type: 'casino_stand' }]);
      if (stand) settle(stand, [...acts, { type: 'casino_stand' }]);
      if (depth >= 4) return;
      const hit = fork(s, [{ type: 'casino_hit' }]);
      if (!hit) return;
      if (!hit.data.live) settle(hit, [...acts, { type: 'casino_hit' }]);
      else walk(hit, [...acts, { type: 'casino_hit' }], depth + 1);
    };
    walk(st, pre, 0);
  } else if (d.table === 'shell') {
    let st = c;
    let pre = [];
    const phase = d.shell && d.shell.phase;
    if (phase !== 'show' && phase !== 'pick') { st = fork(c, [{ type: 'casino_start' }]); if (!st) return null; pre = [{ type: 'casino_start' }]; }
    if (st.data.shell.phase === 'show') { st = fork(st, [{ type: 'casino_shuffle' }]); if (!st) return null; pre = [...pre, { type: 'casino_shuffle' }]; }
    for (const bowl of [0, 1, 2]) {
      const n = fork(st, [{ type: 'casino_pick', bowl }]);
      if (n) settle(n, [...pre, { type: 'casino_pick', bowl }]);
    }
  } else if (d.table === 'bugs') {
    let st = c;
    let pre = [];
    if (!d.bugs || d.bugs.phase !== 'pick') { st = fork(c, [{ type: 'casino_pair' }]); if (!st) return null; pre = [{ type: 'casino_pair' }]; }
    for (const side of [0, 1]) {
      const n = fork(st, [{ type: 'casino_back', side }]);
      if (n) settle(n, [...pre, { type: 'casino_back', side }]);
    }
  }
  return pick(tries);
}
const pick = (tries) => tries.filter((t) => t.kind === 'win').sort((a, b) => b.delta - a.delta)[0] || null;

// Midway through a round nothing can move the rng on for free; before one, bump it by sitting down again.
const midRound = (d) => d.live || (d.table === 'dice' && d.dice && d.dice.phase === 'bet') || (d.table === 'shell' && d.shell && (d.shell.phase === 'show' || d.shell.phase === 'pick'));

export function casinoPlan(q) {
  const R = rules();
  const d = q.data;
  if (!R || typeof R.act !== 'function' || d.table === null || d.table === undefined || d.caught) return null;
  if (midRound(d)) {
    const best = finishRound(R, copy(q));
    return best ? { ...best, bumps: 0 } : { none: true };
  }
  const bump = { type: 'casino_enter', table: d.table }; // sitting down again at the same table
  let c = copy(q);
  let best = null;
  for (let k = 0; k <= MAX_BUMPS; k++) {
    const r = finishRound(R, copy(c));
    if (r && (!best || r.delta > best.delta)) best = { ...r, bumps: k, actions: [...Array(k).fill(bump), ...r.actions] };
    if (best && k >= 8) break; // look a little further for a bigger win (a triple), then stop
    if (!run(R, c, bump)) break;
  }
  return best || { none: true };
}

const DOOR = { big: 'Lớn', small: 'Nhỏ', triple: 'Bão' };
function actionText(a, table) {
  switch (a.type) {
    case 'casino_door': return 'đặt cửa ' + DOOR[a.door];
    case 'casino_pick': return 'chọn bát ' + ['trái', 'giữa', 'phải'][a.bowl];
    case 'casino_hit': return 'rút thêm';
    case 'casino_stand': return 'dằn bài';
    case 'casino_back': return 'đặt con ' + (a.side ? 'bên phải' : 'bên trái');
    case 'casino_start': return { dice: 'lắc bát', cards: 'chia bài', shell: 'bày bát' }[table] || 'bắt đầu';
    case 'casino_shuffle': return 'đảo bát';
    case 'casino_pair': return 'đổi cặp trùng';
    default: return '';
  }
}
const planText = (p, table) => {
  const moves = p.actions.map((a) => actionText(a, table)).filter(Boolean);
  const wait = p.bumps ? 'ngồi lại bàn ' + p.bumps + ' lần (để vận xoay), ' : '';
  return wait + (moves.length ? moves.join(', ') : 'bắt đầu ván');
};

// Auto play's run per session (seed): the round count it started from and how many to play.
const startedAt = new Map();

export const casino = {
  kind: 'casino',
  title: 'Sòng bạc',
  modes: { off: 'Tắt', hint: 'Gợi ý', win: 'Thắng hộ' },
  defaultMode: 'off',
  window: { side: '.qm-casino .qm-cs-side, .qm-casino .qm-cs-lside', after: '.qm-box' }, // at a table / in the hall
  moveDelay: 450,
  options: [{ key: 'rounds', label: 'Số ván thắng hộ mỗi lần bật', choices: ROUNDS, def: '3' }],
  available: () => !!rules(),
  key: (q) => q.moves + ':' + q.data.table + ':' + q.data.rounds + ':' + q.data.stake,
  myTurn: (q) => q.data.table !== null && q.data.table !== undefined && !q.data.caught,
  over: (q) => !!q.data.caught,
  needsAnalysis: () => true,
  analyse: async (q) => ({ plan: casinoPlan(q) }),
  decide(q, goal, a, s) {
    if (goal !== 'win' || !a || !a.plan || a.plan.none) return null;
    const seed = q.seed || '';
    if (!startedAt.has(seed)) startedAt.set(seed, { from: q.data.rounds, n: Number(s.rounds || 3) });
    const run = startedAt.get(seed);
    if (q.data.rounds - run.from >= run.n) return null;
    return a.plan.actions[0]; // one at a time, so the table's own animation shows each step
  },
  status(q, a, mode) {
    const d = q.data;
    if (mode !== 'win') startedAt.delete(q.seed || '');
    if (d.caught) return 'Bị bảo kê bắt: tự chọn chịu đuổi hay đánh.';
    if (d.table === null || d.table === undefined) return 'Chọn một bàn và mức cược; Trainer ' + (mode === 'win' ? 'sẽ thắng hộ.' : 'sẽ chỉ cách thắng.');
    if (!a) return 'Đang tính…';
    const p = a.plan;
    if (!p || p.none) return 'Ván này không có cách nào thắng (nhà cái đã định). Chơi tiếp hoặc đổi bàn.';
    const run = startedAt.get(q.seed || '');
    if (mode === 'win' && run && d.rounds - run.from >= run.n) return 'Đã chơi đủ ' + run.n + ' ván. Bấm Tắt rồi Thắng hộ để chơi tiếp.';
    if (mode !== 'win' && p.bumps) return 'Chơi ngay thì ván tới không thắng được. Chế độ Thắng hộ xoay vận trước rồi mới chơi.';
    const head = mode === 'win' ? 'Đang thắng hộ: ' : 'Thắng nếu: ';
    return head + planText(p, d.table) + ' → +' + p.delta + ' linh thạch.';
  },
  info: (q) => [['Lời', String(q.data.net)], ['Ván', String(q.data.rounds)]],
  clear: clearMarkLayers,
};

export default casino;
