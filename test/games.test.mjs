import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGame } from './fake_env.mjs';
import * as mg from '../src/core/minigame.js';
import casino, { casinoPlan } from '../src/core/games/casino.js';
import mancala, { rankMoves, moveName, leadText } from '../src/core/games/mancala.js';

// A dice table whose roll is decided by the move count: odd → big wins 10, even → small wins 10;
// a triple wins 50 when moves % 7 === 3.
const diceRules = { act(q, a) {
  const d = q.data;
  if (a.type === 'casino_enter') return {};
  if (a.type === 'casino_start') { d.dice = { phase: 'bet' }; d.live = false; return {}; }
  if (a.type === 'casino_door') {
    const m = q.moves || 0;
    const win = a.door === 'triple' ? m % 7 === 3 : a.door === (m % 2 ? 'big' : 'small');
    d.result = { kind: win ? 'win' : 'lose', delta: win ? (a.door === 'triple' ? 50 : 10) : -10 };
    d.dice = { phase: 'done' };
    return {};
  }
  return { error: 'no' };
} };
const idx = (R) => ({ 'core/encounter/quest_mode/index': { rulesOf: () => R } });

test('casino plans a winning round, sitting down again to turn the luck when needed', () => {
  fakeGame({ src: idx(diceRules) });
  const q = { seed: 's', moves: 0, data: { table: 'dice', rounds: 0, stake: 1, net: 0 } };
  const p = casinoPlan(q);
  assert.equal(p.delta, 50); // looked ahead far enough for the triple
  assert.equal(p.actions.at(-1).door, 'triple');
  assert.equal(p.actions.filter((a) => a.type === 'casino_enter').length, p.bumps);
  // Mid-round (bet phase): no bumps, just the best door.
  const mid = casinoPlan({ moves: 4, data: { table: 'dice', dice: { phase: 'bet' } } });
  assert.deepEqual([mid.bumps, mid.actions[0].door], [0, 'small']);
  assert.equal(casinoPlan({ data: { table: null } }), null);
  assert.equal(casinoPlan({ data: { table: 'dice', caught: true } }), null);
});

test('casino adapter: status texts and playing a set number of rounds', async () => {
  fakeGame({ src: idx(diceRules) });
  assert.ok(casino.available());
  const q = { seed: 'r', moves: 0, data: { table: 'dice', rounds: 0, stake: 1, net: 3 } };
  const a = await casino.analyse(q);
  assert.match(casino.status(q, a, 'hint'), /Chơi ngay thì ván tới không thắng/);
  assert.match(casino.status(q, a, 'win'), /^Đang thắng hộ: ngồi lại bàn \d+ lần.*\+50 linh thạch\.$/);
  assert.equal(casino.decide(q, 'hint', a, {}), null);
  assert.equal(casino.decide(q, 'win', a, { rounds: '1' }).type, 'casino_enter');
  q.data.rounds = 1;
  assert.equal(casino.decide(q, 'win', a, { rounds: '1' }), null);
  assert.match(casino.status(q, a, 'win'), /Đã chơi đủ 1 ván/);
  assert.match(casino.status({ data: { caught: true } }, null, 'hint'), /bảo kê/);
  assert.match(casino.status({ data: { table: null } }, null, 'win'), /thắng hộ/);
  assert.match(casino.status(q, null, 'hint'), /Đang tính/);
  assert.match(casino.status(q, { plan: { none: true } }, 'hint'), /không có cách nào thắng/);
  assert.match(casino.status({ data: { table: 'cards' } }, { plan: { bumps: 0, delta: 5, actions: [{ type: 'casino_start' }, { type: 'casino_hit' }, { type: 'casino_stand' }] } }, 'hint'), /Thắng nếu: chia bài, rút thêm, dằn bài → \+5/);
  assert.deepEqual(casino.info(q), [['Lời', '3'], ['Ván', '1']]);
  assert.equal(casino.key(q), '0:dice:1:1');
  assert.ok(casino.myTurn(q));
  assert.ok(!casino.over(q));
});

test('casino plans for cards, shell and bugs tables', () => {
  // Cards: hitting once then standing wins; shell: bowl 2 wins; bugs: right side wins.
  const R = { act(q, a) {
    const d = q.data;
    switch (a.type) {
      case 'casino_start':
        if (d.table === 'cards') { d.cards = { phase: 'play', hits: 0 }; d.live = true; }
        if (d.table === 'shell') d.shell = { phase: 'show' };
        return {};
      case 'casino_hit': d.cards.hits++; if (d.cards.hits > 2) { d.live = false; d.result = { kind: 'lose', delta: -1 }; } return {};
      case 'casino_stand': d.live = false; d.result = d.cards.hits === 1 ? { kind: 'win', delta: 8 } : { kind: 'lose', delta: -1 }; return {};
      case 'casino_shuffle': d.shell.phase = 'pick'; return {};
      case 'casino_pick': d.result = { kind: a.bowl === 2 ? 'win' : 'lose', delta: 4 }; return {};
      case 'casino_pair': d.bugs = { phase: 'pick' }; return {};
      case 'casino_back': d.result = { kind: a.side ? 'win' : 'lose', delta: 6 }; return {};
      default: return {};
    }
  } };
  fakeGame({ src: idx(R) });
  const cards = casinoPlan({ moves: 0, data: { table: 'cards' } });
  assert.deepEqual(cards.actions.slice(-3).map((a) => a.type), ['casino_start', 'casino_hit', 'casino_stand']);
  const shell = casinoPlan({ moves: 0, data: { table: 'shell' } });
  assert.deepEqual(shell.actions.slice(-3), [{ type: 'casino_start' }, { type: 'casino_shuffle' }, { type: 'casino_pick', bowl: 2 }]);
  const bugs = casinoPlan({ moves: 0, data: { table: 'bugs' } });
  assert.deepEqual(bugs.actions.slice(-2), [{ type: 'casino_pair' }, { type: 'casino_back', side: 1 }]);
  assert.match(casino.status({ data: { table: 'shell' } }, { plan: shell }, 'hint'), /bày bát, đảo bát, chọn bát phải/);
  assert.match(casino.status({ data: { table: 'bugs' } }, { plan: bugs }, 'hint'), /đổi cặp trùng, đặt con bên phải/);
});

// Mancala engine: a board of 12 cells; a move scores b[cell] points; search returns the scored value.
const mancalaSrc = { 'core/encounter/quest_mode/mancala': {
  mancalaLegal: (st) => [[7, 1], [8, -1], [9, 1]].filter(([c]) => st.b[c] > 0),
  mancalaClone: (st) => structuredClone(st),
  mancalaMove: (st, c) => { st.last = st.b[c]; },
  search: (st) => st.last,
  mancalaPoints: (st, side) => (side ? 3 : 5),
} };

test('mancala ranks moves with the game engine and plays best or worst', async () => {
  fakeGame({ src: mancalaSrc });
  const st = { b: [0, 0, 0, 0, 0, 0, 0, 2, 9, 4, 0, 0], turn: 0, ply: 3 };
  const r = await rankMoves(st, 50, 3);
  assert.deepEqual(r.moves.map((m) => m.cell), [8, 9, 7]);
  assert.equal(moveName(r.moves[0]), 'ô 4 sang phải');
  assert.equal(leadText(st), 'mình hơn 2 điểm');
  const q = { data: { st, log: [] }, params: { cuoc: 12.7 } };
  assert.deepEqual(mancala.decide(q, 'win', r, { bet: 'max' }), { type: 'mancala_sow', cell: 8, dir: -1, bet: 12 });
  assert.deepEqual(mancala.decide(q, 'lose', r, {}), { type: 'mancala_sow', cell: 7, dir: 1 });
  assert.equal(mancala.decide(q, 'win', { moves: [] }, {}), null);
  assert.match(mancala.status(q, r, 'hint'), /^Nên rải: 1\. ô 4 sang phải {2}2\. ô 3 sang trái · mình hơn 2 điểm$/);
  assert.match(mancala.status(q, r, 'win'), /Đang đánh hộ/);
  assert.match(mancala.status(q, r, 'lose'), /Đang đánh thua/);
  assert.match(mancala.status(q, null, 'hint'), /Đang tính/);
  assert.equal(mancala.info(q, r).length, 3);
  assert.equal(mancala.nudge(q), null);
  st.turn = 1;
  assert.deepEqual(mancala.nudge(q), { type: 'mancala_ai' });
  assert.match(mancala.status(q, r, 'hint'), /Chờ đối thủ/);
  st.over = true;
  assert.equal(mancala.status(q, r, 'hint'), 'Ván đã xong.');
  assert.match(mancala.status(q, r, 'win'), /Xong ván/);
  assert.deepEqual(await rankMoves({ b: Array(12).fill(0) }), { moves: [], depth: 0 });
  fakeGame();
  assert.equal(await rankMoves(st), null);
  assert.equal(leadText(st), 'ngang điểm');
});

test('the engine plays for the chosen mode through questModeAct', async () => {
  const played = [];
  const q = { kind: 'demo', seed: 'x', data: { turn: 0, n: 0 } };
  const { setRun } = fakeGame({ run: { active: { questMode: q } }, game: { questModeAct: (a) => { played.push(a); return a.bad ? 'không được' : ''; } } });
  const adapter = {
    kind: 'demo', title: 'Demo', modes: { off: 'Tắt', hint: 'Gợi ý', win: 'Thắng' }, defaultMode: 'hint',
    options: [{ key: 'depth', label: 'Sâu', choices: { 1: 'một', 2: 'hai' }, def: '1' }],
    available: () => true, key: (x) => String(x.data.n), myTurn: (x) => x.data.turn === 0, over: () => false,
    analyse: async (x, s) => ({ best: x.data.n + Number(s.depth) }),
    decide: (x, goal, a) => (goal === 'win' ? { type: 'go', to: a.best } : { type: 'go', bad: true }),
    status: () => '', clear() {},
  };
  mg.registerGame(adapter);
  assert.equal(mg.helperOf('demo').mode, 'hint');
  assert.equal(mg.gameOf('demo'), adapter);
  assert.ok(mg.games().includes(adapter));
  const o = mg.openGame();
  assert.equal(o.game, adapter);
  assert.deepEqual((await mg.analyse(o)).best, 1);
  mg.setOption('demo', 'depth', 2);
  assert.equal(localStorage.getItem('mod:tien_trainer:mg:demo:depth'), '2');
  assert.equal(await mg.playOnce('win'), '');
  assert.deepEqual(played.at(-1), { type: 'go', to: 2 });
  assert.equal(await mg.playOnce('lose'), 'không được');
  mg.setMode('demo', 'nope');
  assert.equal(mg.helperOf('demo').mode, 'hint');
  mg.setMode('demo', 'off');
  assert.equal(localStorage.getItem('mod:tien_trainer:mg:demo:mode'), 'off');
  mg.setWeaken('demo', true);
  assert.equal(mg.helperOf('demo').weaken, true);
  setRun({ active: null });
  assert.equal(mg.openGame(), null);
  assert.equal(await mg.playOnce('win'), '');
});

test('playAction reports a missing or throwing questModeAct', () => {
  fakeGame({ game: {} });
  assert.match(mg.playAction({}), /không có questModeAct/);
  fakeGame({ game: { questModeAct: () => { throw new Error('boom'); } } });
  assert.equal(mg.playAction({}), 'boom');
  fakeGame({ game: { questModeAct: () => ({ error: 'e' }) } });
  assert.equal(mg.playAction({}), 'e');
});

test('weakenHandler lowers the opponent of the open game only', () => {
  const calls = [];
  fakeGame({ src: { 'core/encounter/quest_mode/index': { setMiniOpponentSkill: (e, v) => calls.push(v) } } });
  const actEnv = { run: { active: { questMode: { kind: 'demo' } } } };
  assert.equal(mg.weakenHandler(actEnv, { kind: 'other' }), undefined);
  assert.match(mg.weakenHandler(actEnv, { kind: 'demo' }), /Hạ sức đối thủ Demo/);
  assert.deepEqual(calls, [0]);
});

test('seeded rng and hash are stable', () => {
  const a = mg.makeRng(42); const b = mg.makeRng(42);
  assert.equal(a.next ? a.next() : a(), b.next ? b.next() : b());
  assert.equal(mg.hashOf('abc'), mg.hashOf('abc'));
  assert.notEqual(mg.hashOf('abc'), mg.hashOf('abd'));
});
