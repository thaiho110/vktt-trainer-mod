import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGame } from './fake_env.mjs';
import * as realm from '../src/core/realm.js';
import * as npc from '../src/core/npc_edit.js';

const need = (g, m) => 100 * (g + 1) * (m + 1);
const LIFE = [70, 120, 280, 550, 1100, 2200];
// The parts of the game realm.js uses, with the same contracts (addTuVi advances one minor realm when the bar
// and the bottleneck are full and the peak is not reached; thanhCong = one successful great breakthrough).
const src = {
  'core/kernel/realms': { tuViCan: need, canhGioi: (g) => ({ thoNguyen: LIFE[g] }) },
  'core/character/character': {
    thoNguyenToiDa: (n) => LIFE[n.canhGioi] + n.thoNguyenThem,
    binhCanhThreshold: (n) => (n.canhGioi > 1 && n.tieuCanhGioi < 3 ? 50 : undefined),
    addTuVi: (env) => {
      const n = env.run.nhanVat;
      if (n.tieuCanhGioi < 3 && n.tuVi >= need(n.canhGioi, n.tieuCanhGioi) && n.binhCanh >= (n.canhGioi > 1 ? 50 : 0)) {
        n.tieuCanhGioi++; n.chiSo.can_cot++; n.tuVi = 0; n.binhCanh = 0; n.peakStage = n.tieuCanhGioi;
      }
    },
  },
  'core/progress/dot_pha': { thanhCong: (env, opts) => {
    assert.ok(Array.isArray(opts.dan));
    const n = env.run.nhanVat;
    n.canhGioi++; n.tieuCanhGioi = 0; n.peakStage = 0; n.tuVi = 0; n.binhCanh = 0;
    if (n.canhGioi >= 2) (n.phamChat ??= {})[n.canhGioi] = 'trung';
    if (n.canhGioi === 3) n.kimDan = 5;
    if (n.canhGioi === 1 && n.theChat === 'the_chat.yeu') n.thoNguyenThem += 70 - 30;
  } },
  'core/character/kinh_mach': { syncGridShape: (n) => { n.synced = n.canhGioi; }, tinhKinhMach() {} },
};
const theChat = new Map([['the_chat.pham_the', {}], ['the_chat.yeu', { dac_tinh: { tho_pham_nhan: 30 } }]]);
function start(over = {}) {
  const g = fakeGame({ src, content: { theChat } });
  const run = { nam: 1000, npc: {}, nhanVat: { canhGioi: 0, tieuCanhGioi: 0, tuVi: 0, binhCanh: 0, tuoi: 20, thoNguyenThem: 0, theChat: 'the_chat.pham_the', chiSo: { can_cot: 5 }, ...over } };
  return { ...g, run, env: { run, content: { theChat } }, n: run.nhanVat };
}

test('clamps: realms in range, no minor realm for a mortal, percent in 0–100', () => {
  start();
  assert.deepEqual(realm.clampRealm(99, 99), { great: 5, minor: 3 });
  assert.deepEqual(realm.clampRealm(0, 3), { great: 0, minor: 0 });
  assert.equal(realm.tuViAt(1, 0, 50), 100);
  assert.equal(realm.tuViAt(1, 0, 500), 200);
  assert.equal(realm.tuViAt(1, 0, -5), 0);
  assert.equal(realm.tuViPercent({ canhGioi: 1, tieuCanhGioi: 0, tuVi: 50 }), 25);
  assert.equal(realm.tuViPercent(null), 0);
});

test('raising the player goes through every minor realm and breakthrough', () => {
  const { env, n } = start();
  assert.equal(realm.setOwnRealm(env, 3, 2, 40), '');
  assert.equal(n.canhGioi, 3);
  assert.equal(n.tieuCanhGioi, 2);
  assert.equal(n.tuVi, need(3, 2) * 0.4);
  assert.equal(n.chiSo.can_cot, 5 + 3 + 3 + 2);
  assert.deepEqual(n.phamChat, { 2: 'trung', 3: 'trung' });
});

test('breakthroughs are graded with the best pills in the game', () => {
  const items = new Map([['a', { id: 'a', dot_pha: { pham: 1 } }], ['b', { id: 'b', dot_pha: { pham: 2 } }], ['c', { id: 'c' }]]);
  assert.deepEqual(realm.bestPills({ items }), ['b', 'b', 'b']);
  assert.deepEqual(realm.bestPills({ items: new Map() }), []);
  assert.deepEqual(realm.bestPills({}), []);
});

test('only the bar changes when the realm is the same', () => {
  const { env, n } = start({ canhGioi: 2, tieuCanhGioi: 1, binhCanh: 7 });
  assert.equal(realm.setOwnRealm(env, 2, 1, 75), '');
  assert.equal(n.tuVi, need(2, 1) * 0.75);
  assert.equal(n.binhCanh, 7);
});

test('lowering drops what the lost realms gave and closes their grid regions', () => {
  const { env, n } = start({ canhGioi: 4, tieuCanhGioi: 3, phamChat: { 2: 'ha', 3: 'trung', 4: 'hoan_my' }, kimDan: 1, diTuong: 'x' });
  assert.equal(realm.setOwnRealm(env, 2, 1, 0), '');
  assert.equal(n.canhGioi + '.' + n.tieuCanhGioi, '2.1');
  assert.deepEqual(n.phamChat, { 2: 'ha' });
  assert.ok(!('kimDan' in n) && !('diTuong' in n));
  assert.equal(n.synced, 2);
  // A lower minor realm keeps the peak, so climbing back is not rewarded twice.
  realm.setOwnRealm(env, 2, 3, 0);
  realm.setOwnRealm(env, 2, 0, 0);
  assert.equal(n.peakStage, 3);
});

test('refused: older than the lower realm allows, in combat, no life', () => {
  const { env, run, n } = start({ canhGioi: 3, tuoi: 200 });
  assert.match(realm.setOwnRealm(env, 1, 0), /vượt thọ nguyên Luyện Khí \(120 năm\)/);
  assert.equal(n.canhGioi, 3);
  assert.equal(realm.ownRealmError(run, env.content, 2, 0), '');
  run.tran = {};
  assert.match(realm.ownRealmError(run, env.content, 4, 0), /giao chiến/);
  assert.match(realm.ownRealmError(null, env.content, 4, 0), /Chưa vào/);
});

test('mortal lifespan of a special body survives a round trip', () => {
  const { env, n } = start({ theChat: 'the_chat.yeu', thoNguyenThem: -40 });
  realm.setOwnRealm(env, 1, 0);
  assert.equal(n.thoNguyenThem, 0);
  realm.setOwnRealm(env, 0, 0);
  assert.equal(n.thoNguyenThem, -40);
  n.canhGioi = 1; n.thoNguyenThem = 0; n.tuoi = 35;
  assert.match(realm.setOwnRealm(env, 0, 0), /30 năm/);
});

test('without the game modules raising is refused, not half done', () => {
  const { tt, env, n } = start();
  tt.src = {};
  assert.match(realm.setOwnRealm(env, 1, 0), /chưa hỗ trợ/);
  assert.equal(n.canhGioi, 0);
  assert.equal(realm.tuViNeed(1, 0), 0);
});

const person = (danhPhan, over) => ({ ten: 'x', song: true, danhPhan, canhGioi: 1, tieuCanhGioi: 0, tuVi: 0, ...over });
test('every met NPC is in exactly one group; unmet and dead are in none', () => {
  const { run } = start();
  run.npc = { a: person('dao_lu'), b: person('tri_ky'), c: person('de_tu'), d: person('doi_thu'), e: person('ke_thu'), f: person('tu_thu'),
    g: person('quen_biet'), h: person(undefined), i: person('su_phu'), j: person('ke_thu', { chuaGap: true }), k: person('ke_thu', { song: false }), l: person('de_tu', { parents: ['a'] }) };
  const groups = Object.fromEntries(['giaDinh', 'banBe', 'deTu', 'doiThu', 'keThu', 'nguoiQuen'].map((s) => [s, npc.npcIds(run, s).join('')]));
  assert.deepEqual(groups, { giaDinh: 'al', banBe: 'b', deTu: 'c', doiThu: 'd', keThu: 'ef', nguoiQuen: 'ghi' });
  assert.equal(npc.editableNpc(run, 'e'), true);
  assert.equal(npc.editableNpc(run, 'j'), false);
  assert.equal(npc.editableNpc(run, 'k'), false);
  assert.equal(npc.canRaiseGroup('keThu') || npc.canRaiseGroup('doiThu'), false);
  assert.equal(npc.canRaiseGroup('deTu'), true);
});

test('an NPC gets the realm and the share of its bar, up or down', () => {
  const { run } = start();
  run.npc = { e: person('ke_thu', { seen: { year: 1, canhGioi: 1, tieuCanhGioi: 0 } }) };
  assert.equal(npc.setNpcRealm(run, 'e', 4, 2, 60), '');
  assert.equal(run.npc.e.tuVi, need(4, 2) * 0.6);
  assert.equal(run.npc.e.seen.canhGioi, 4);
  assert.equal(npc.setNpcRealm(run, 'e', 0, 3), '');
  assert.deepEqual([run.npc.e.canhGioi, run.npc.e.tieuCanhGioi, run.npc.e.tuVi], [0, 0, 0]);
});
