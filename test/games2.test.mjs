import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGame } from './fake_env.mjs';
import go, { rankMoves as goRank, pointName, lead } from '../src/core/games/go.js';
import { formation, mechanism, turnsTo, formationPlan, formationNext, mechanismPath } from '../src/core/games/puzzles.js';

// 3×3 go: black wins a playout only when it played the centre (4).
const goSrc = { 'core/encounter/quest_mode/go': {
  goMoves: (b) => [0, 4, 8].filter((i) => b[i] === 0),
  goPlay: (b, at, c) => { b[at] = c; return -1; },
  playout() {},
  playoutScore: (b) => (b[4] === 1 ? 10 : 0),
  heuristic: (b, at) => (at === 8 ? -1 : 5),
  goEstimate: () => 2.5,
} };

test('go ranks the winning point first and plays, passes or loses on purpose', async () => {
  fakeGame({ src: goSrc });
  assert.ok(go.available());
  const data = { board: Array(9).fill(0), plies: 0, toMove: 1, passes: 0, caps: [1, 2] };
  const a = await goRank(data, 300);
  assert.equal(a.moves[0].at, 4);
  assert.equal(pointName(4, 3), 'B2');
  assert.equal(pointName(-1, 3), 'bỏ lượt');
  assert.equal(lead(0.01), 'ngang nhau');
  assert.match(lead(-3.26), /^Trắng hơn 3,3 mục$/);
  const q = { data };
  assert.deepEqual(go.decide(q, 'win', a), { type: 'go_place', at: 4 });
  assert.deepEqual(go.decide(q, 'lose', a), { type: 'go_pass' });
  assert.equal(go.decide(q, 'win', null), null);
  data.passes = 1;
  assert.deepEqual(go.decide(q, 'win', a), { type: 'go_pass' });
  assert.deepEqual(go.decide({ data: { passes: 0 } }, 'win', { moves: [], estimate: 0 }), { type: 'go_pass' });
  assert.match(go.status(q, a, 'hint'), /^Nên đi: 1\. B2 \(\d+%\)/);
  assert.match(go.status(q, null, 'hint'), /Đang tính/);
  assert.match(go.status(q, a, 'win'), /Đang đánh hộ · Đen \(ngươi\) hơn 2,5 mục/);
  assert.match(go.status(q, null, 'win'), /Đang đánh hộ…/);
  assert.match(go.status(q, a, 'lose'), /bỏ lượt để thua/);
  assert.deepEqual(go.info(q, a).map((r) => r[0]), ['Nước', 'Bắt quân', 'Thế cờ', 'Nên đi']);
  assert.equal(go.nudge(q), null);
  data.toMove = 2;
  assert.deepEqual(go.nudge(q), { type: 'go_ai' });
  assert.equal(go.status(q, a, 'hint'), 'Chờ trắng đi.');
  for (const [diff, txt] of [[2, 'Thắng 2 mục'], [-1.5, 'Thua 1.5 mục'], [0, 'Hòa']]) {
    data.result = { diff };
    assert.equal(go.info(q, a)[2][1], txt);
  }
  assert.equal(go.status(q, a, 'hint'), 'Ván đã xong.');
  assert.ok(go.over(q));
  assert.match(go.key(q), /^0:2:end:/);
  assert.deepEqual(await goRank({ board: [1, 0, 0, 0, 1, 0, 0, 0, 1], plies: 3 }), { moves: [], estimate: 2.5 });
  fakeGame();
  assert.equal(await goRank(data), null);
});

test('turnsTo counts quarter turns of a mask', () => {
  assert.equal(turnsTo(1, 1), 0);
  assert.equal(turnsTo(1, 2), 1);
  assert.equal(turnsTo(1, 8), 3);
  assert.equal(turnsTo(1, 3), -1);
});

test('formation: scans the costliest cell, then turns danger cells while they are dark', () => {
  fakeGame({ src: { 'core/encounter/quest_mode/formation': { formationLit: () => new Set([2]) } } });
  // cur→sol: cell0 needs 1 turn, cell1 is locked, cell2 needs 1 (danger, lit), cell3 needs 3 (danger, dark), cell4 done.
  const q = { cur: [1, 1, 1, 1, 4], sol: [2, 4, 2, 8, 4], locked: [1], kill: [2, 3], scansLeft: 1, steps: 0, stepsMax: 3, integrity: 5, w: 5 };
  assert.deepEqual(formationPlan(q).map((p) => [p.cell, p.turns, p.kill, p.lit]), [[0, 1, false, false], [2, 1, true, true], [3, 3, true, false]]);
  assert.deepEqual(formationNext(q), { type: 'scan', cell: 3 });
  q.scansLeft = 0;
  assert.deepEqual(formationNext(q), { type: 'rotate', cell: 3 });
  const a = { plan: formationPlan(q) };
  assert.match(formation.status(q, a, 'hint'), /Còn 5 lần xoay, 3 bước · không đủ bước/);
  assert.match(formation.status(q, a, 'auto'), /Đang tự giải · còn 5 lần xoay/);
  assert.equal(formation.status(q, { plan: [] }, 'hint'), 'Đã đúng hết.');
  assert.equal(formation.status(q, null), 'Đang tính…');
  assert.deepEqual(formation.info(q, a), [['Bước', '0/3'], ['Còn xoay', '5']]);
  assert.equal(formation.decide({ ...q, cur: q.sol }), null);
  assert.ok(formation.available());
  assert.ok(!formation.over(q));
  assert.equal(formation.key(q), '0:0:1,1,1,1,4');
});

test('mechanism walks the shortest path around traps', async () => {
  fakeGame({ src: { 'core/encounter/quest_mode/mechanism': {} } });
  // 3×3, start 0, goal 8, traps on 1 and 4: 0→3→6→7→8.
  const q = { w: 3, h: 3, pos: 0, goal: 8, traps: [1, 4], fired: [], steps: 1, stepsMax: 9, scansLeft: 0, integrity: 3 };
  assert.deepEqual(mechanismPath(q), [3, 6, 7, 8]);
  const a = await mechanism.analyse(q);
  assert.deepEqual(mechanism.decide(q, 'auto', a), { type: 'step', cell: 3 });
  assert.match(mechanism.status(q, a, 'reveal'), /4 bước \(còn 8\)/);
  assert.match(mechanism.status(q, a, 'auto'), /còn 4 bước/);
  assert.deepEqual(mechanism.info(q, a), [['Bước', '1/9'], ['Bẫy', '2'], ['Tới cửa', '4 bước']]);
  const blocked = { ...q, traps: [1, 3, 4] };
  assert.equal(mechanismPath(blocked), null);
  assert.match(mechanism.status(blocked, { path: null }), /Không có đường/);
  assert.equal(mechanism.decide(blocked, 'auto', { path: null }), null);
  assert.equal(mechanism.status(q, null), 'Đang tính…');
  assert.ok(mechanism.over({ ...q, pos: 8 }));
});

import { fishing, chore, bestShot } from '../src/core/games/skill.js';

test('fishing lands every cast up to the chosen count and leaves the fish demon alone', () => {
  fakeGame({ src: { 'core/encounter/quest_mode/fishing': { castOf: (q) => (q.data.fish === -1 ? { shadow: 'spirit' } : null) } } });
  const q = { params: { bang_ca: [{ ten: 'Cá' }] }, data: { fish: 0, cast: 2, catches: [{ kept: true }, { kept: false }] } };
  assert.deepEqual(fishing.decide(q, 'auto', null, { casts: '3' }), { type: 'fishing_cast', outcome: 'landed', clean: true });
  assert.equal(fishing.decide(q, 'auto', null, { casts: '2' }), null);
  assert.equal(fishing.decide(q, 'off', null, {}), null);
  assert.match(fishing.status(q, null, 'auto'), /đã câu 2 mẻ, giữ 1 con/);
  assert.equal(fishing.status(q, null, 'off'), 'Đã câu 2 mẻ, giữ 1 con.');
  assert.deepEqual(fishing.info(q), [['Mẻ', '2'], ['Giữ', '1 con']]);
  assert.match(fishing.status({ ...q, data: { ...q.data, fish: -1 } }), /vật lạ/);
  assert.equal(fishing.status({ ...q, data: { ...q.data, fish: -2 } }), 'Hết cá ở chỗ này.');
  assert.ok(fishing.over({ data: { fish: 0 } }));
  assert.equal(fishing.key(q), '2:0');
});

test('chore finishes with full marks, keeping what was found', () => {
  fakeGame({ src: { 'core/encounter/quest_mode/chore': {} } });
  assert.ok(chore.available());
  assert.deepEqual(chore.decide({ data: { found: ['a'] } }, 'auto'), { type: 'chore_finish', score: 100, found: ['a'] });
  assert.equal(chore.decide({ data: {} }, 'off'), null);
  assert.match(chore.status({}, null, 'auto'), /Làm hộ/);
  assert.match(chore.status({}, null, 'off'), /Chọn Làm hộ/);
});

test('chore also turns up the job\'s hidden find, unless turned off', () => {
  fakeGame({ src: { 'core/encounter/quest_mode/chore': { validFind: (f) => f !== 'quyen_la' } } });
  const pest = { params: { viec: 'tru_sau' }, data: {} };
  assert.deepEqual(chore.decide(pest, 'auto', null, { finds: '1' }), { type: 'chore_finish', score: 100, found: 'linh_thao' });
  assert.deepEqual(chore.decide(pest, 'auto', null, { finds: '0' }), { type: 'chore_finish', score: 100 });
  assert.deepEqual(chore.decide({ params: { viec: 'do_quang' }, data: {} }, 'auto', null, {}), { type: 'chore_finish', score: 100, found: 'quang_hiem' });
  assert.deepEqual(chore.decide({ params: { viec: 'quet_kinh_cac' }, data: {} }, 'auto', null, {}), { type: 'chore_finish', score: 100 });
  assert.deepEqual(chore.decide({ params: { viec: 'ganh_nuoc' }, data: {} }, 'auto', null, {}), { type: 'chore_finish', score: 100 });
  assert.match(chore.status(pest, null, 'auto'), /nhặt thêm gốc linh thảo dại\.$/);
  assert.match(chore.status({ params: { viec: 'do_quang' }, data: {} }, null, 'off'), /khối quặng hiếm\.$/);
  fakeGame({ src: { 'core/encounter/quest_mode/chore': {} } });
  assert.equal(chore.decide({ params: { viec: 'quet_kinh_cac' }, data: {} }, 'auto', null, {}).found, 'quyen_la');
});

test('marbles: the best shot knocks the most marbles out without breaking', async () => {
  // Aiming near angle 0 at power ≥ 0.3 takes 2 marbles; power above the safe limit breaks.
  fakeGame({ src: { 'core/encounter/quest_mode/kids/marbles': {
    marblesSafe: () => 0.5,
    marblesShoot: (c, ang, power) => ({ eaten: Math.abs(ang) < 0.05 && power >= 0.3 ? 2 : 0, took: false, broken: power > 0.5 ? 1 : 0, cue: 'ok' }),
  } } });
  const best = await bestShot({ seed: 's', data: { realm: 1, marbles: { seq: 0 } } }, 50);
  assert.equal(best.eaten, 2);
  assert.ok(best.power <= 0.5);
  fakeGame();
  assert.equal(await bestShot({ data: {} }), null);
});

import perform, { composeTune, tuneScore, bestTune } from '../src/core/games/performance.js';

test('performance composes a stepwise major-scale tune on a steady beat', () => {
  const notes = composeTune(42, { secs: 30, beat: 0.5 });
  assert.ok(notes.length >= 30 && notes.length <= 60);
  assert.ok(notes.every((x, i) => i === 0 || (x.t > notes[i - 1].t && Math.abs(x.n - notes[i - 1].n) <= 4 && x.n !== notes[i - 1].n)));
  assert.ok(notes.every((x) => x.n >= 60 && x.n <= 84 && [0, 2, 4, 5, 7, 9, 11].includes(x.n % 12) && x.t < 30));
  assert.deepEqual(composeTune(42, { secs: 30, beat: 0.5 }), notes);
  assert.notDeepEqual(composeTune(43, { secs: 30, beat: 0.5 }), notes);
});

test('performance plays a fresh tune, scored with the game, and needs an instrument', () => {
  // Fake scorer: a tune whose first note is 72 is "heard"; play is 100 for long tunes.
  fakeGame({ src: {
    'core/encounter/quest_mode/performance': { repeatFactor: (n) => 0.7 ** n },
    'core/encounter/quest_mode/performance/score': {
      analyzePerformance: (notes) => ({ play: notes.length > 100 ? 100 : 50 }),
      tuneFingerprint: (notes) => String(notes[0].n),
    },
  } });
  assert.ok(perform.available());
  const q = { seed: 's', moves: 0, params: { venue: 'duet' }, data: { instrument: { name: 'Đàn', tier: 2 }, skill: 0.4, heard: { 72: 2 } } };
  assert.ok(Math.abs(tuneScore(q, [{ t: 0, n: 72, d: 0.3 }]) - 24.5) < 1e-9);
  const best = bestTune(q, 1);
  assert.equal(best.score, 100);
  const act = perform.decide(q, 'auto');
  assert.equal(act.type, 'perform_finish');
  assert.equal(act.duration, 90);
  assert.ok(act.notes.length > 100 && act.notes.every((x) => x.t <= 90));
  assert.equal(perform.decide(q, 'off'), null);
  assert.ok(perform.myTurn(q));
  assert.equal(perform.over(q), false);
  assert.equal(perform.key(q), 's:0');
  assert.match(perform.status(q, null, 'auto'), /^Hợp tấu: đang diễn hộ/);
  assert.match(perform.status(q, null, 'off'), /Diễn hộ/);
  assert.deepEqual(perform.info(q), [['Nơi diễn', 'Hợp tấu'], ['Nhạc cụ', 'Đàn · bậc 2'], ['Tay nghề', '4/10']]);
  const bare = { ...q, params: { venue: 'tavern' }, data: { skill: 0 } };
  assert.equal(perform.decide(bare, 'auto'), null);
  assert.ok(!perform.myTurn(bare));
  assert.match(perform.status(bare, null, 'auto'), /^Diễn ở tửu lâu: cần mang đàn/);
  assert.deepEqual(perform.info(bare)[1], ['Nhạc cụ', 'không có']);
});

test('performance still plays without the game scorer', () => {
  fakeGame({ src: { 'core/encounter/quest_mode/performance': {} } });
  const q = { seed: 1, moves: 2, params: {}, data: { instrument: { name: 'Sáo', tier: 1 } } };
  assert.equal(tuneScore(q, []), null);
  assert.equal(bestTune(q, 1).score, null);
  assert.equal(perform.decide(q, 'auto').type, 'perform_finish');
  assert.match(perform.status(q, null, 'off'), /^Đi diễn:/);
});

test('performance names every venue', async () => {
  const { VENUES } = await import('../src/core/games/performance.js');
  assert.deepEqual(VENUES, ['tavern', 'lantern_fest', 'duet']);
  fakeGame({ src: { 'core/encounter/quest_mode/performance': {} } });
  const ins = { instrument: { name: 'Sáo', tier: 1 } };
  assert.match(perform.status({ params: { venue: 'lantern_fest' }, data: ins }, null, 'auto'), /^Diễn ở hội hoa đăng: đang diễn hộ/);
  assert.match(perform.status({ params: { venue: 'tavern' }, data: ins }, null, 'auto'), /^Diễn ở tửu lâu: đang diễn hộ/);
});
