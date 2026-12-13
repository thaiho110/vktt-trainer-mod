import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGame } from './fake_env.mjs';
import * as fire from '../src/core/fire.js';
import * as fam from '../src/core/familiar.js';
import * as snap from '../src/core/snapshot.js';

const fireItems = new Map([
  ['item.lua1', { id: 'item.lua1', ten: 'Lửa một', loai: 'di_hoa', pham_cap: 2, he: ['hoa'] }],
  ['item.lua2', { id: 'item.lua2', ten: 'Lửa hai', loai: 'di_hoa', pham_cap: 1, he: ['hoa', 'bang'] }],
  ['item.kiem', { id: 'item.kiem', ten: 'Kiếm', loai: 'phap_khi' }],
]);
// The game's describeFire: cap = grade + 1 + (extra element ? 1 : 0).
const fireSrc = { 'core/character/fire': { describeFire: (n, c, f) => {
  const item = c.items.get(f.id); const grade = f.grade || item.pham_cap;
  return { item, grade, elements: [...item.he, ...(f.extraHe ? [f.extraHe] : [])], cap: grade + 1 + (f.extraHe ? 1 : 0), fit: 'match', tier: f.tier };
} } };

test('fires: list, refine, raise, fuse, disperse', () => {
  fakeGame({ src: fireSrc, content: { items: fireItems } });
  assert.deepEqual(fire.listFires().map((f) => f.id), ['item.lua2', 'item.lua1']);
  const n = { tuiDo: {} };
  assert.equal(fire.fireSummary(n), 'Chưa có');
  assert.match(fire.maxFireTier(n), /Chưa có/);
  assert.match(fire.refineFire(n, 'item.kiem'), /Không có/);
  assert.equal(fire.refineFire(n, 'item.lua1'), '');
  assert.equal(n.tuiDo['item.lua1'], 1);
  assert.equal(n.trangBi.di_hoa, 'item.lua1');
  assert.match(fire.fireSummary(n), /^Lửa một · phẩm 2 · .* · bậc 1\/3 · hợp thân$/);
  fire.maxFireTier(n);
  assert.equal(n.fire.tier, 3);
  fire.setFireGrade(n, 99);
  assert.equal(n.fire.grade, fire.MAX_FIRE_GRADE);
  fire.setFireGrade(n, 0); // never below the fire's own grade; tier kept within the new cap
  assert.equal(n.fire.grade, 2);
  assert.equal(n.fire.tier, 3);
  assert.match(fire.setFireExtraElement(n, 'xyz'), /không hợp lệ/);
  fire.setFireExtraElement(n, 'kim');
  assert.equal(n.fire.extraHe, 'kim');
  n.fire.extraStyle = 's';
  fire.setFireExtraElement(n, '');
  assert.equal(n.fire.extraHe, undefined);
  assert.equal(n.fire.extraStyle, undefined);
  fire.refineFire(n, 'item.lua2');
  assert.match(fire.setFireExtraElement(n, 'kim'), /hai hệ/);
  n.fireToxin = 5; fire.clearFireToxin(n); assert.equal(n.fireToxin, undefined);
  assert.equal(fire.disperseFire(n), '');
  assert.equal(n.trangBi.di_hoa, undefined);
  assert.match(fire.disperseFire(n), /Chưa có/);
  assert.equal(fire.styleLabel('burn'), 'Thiêu đốt');
  assert.equal(fire.styleLabel('x'), 'x');
});

test('fires without the game module fall back to the id', () => {
  fakeGame({ content: { items: fireItems } });
  assert.equal(fire.fireSummary({ fire: { id: 'item.lua1' } }), 'item.lua1');
  fakeGame({ src: { 'core/character/fire': { describeFire: () => { throw new Error('x'); } } } });
  assert.equal(fire.describeFire({ fire: { id: 'a' } }), null);
});

const enemies = new Map([
  ['e.ho', { id: 'e.ho', ten: 'Hổ', canh_gioi: 2, ngu_linh: { loai: ['thu'] } }],
  ['e.meo', { id: 'e.meo', ten: 'Mèo', canh_gioi: 1, tag: ['linh_thu'] }],
  ['e.vua', { id: 'e.vua', ten: 'Vua', muc: 'boss', ngu_linh: { loai: ['thu'] } }],
]);

test('familiars with the game modules', () => {
  const made = [];
  const injuries = [];
  const src = {
    'core/familiar/familiar': {
      rollAptitude: () => 7, familiarName: (c, f) => 'Con ' + f.template, familiarRankLabel: (c, f) => 'R' + f.realm + '.' + f.stage,
      aptitudeLabel: (f) => 'A' + f.aptitude, injuryName: () => 'gãy chân',
      createFamiliar: (e, o) => made.push(o), setFamiliarInjury: (f, v) => injuries.push([f.id, v]),
    },
    'core/familiar/capacity': { familiarBagUsed: () => 1, familiarBagMax: () => 3, familiarBagRoom: (n) => n.room ?? 2, table: () => [1, 2, 3, 4] },
    'core/familiar/passive': { passiveText: (x) => 'P' + x.id, passiveTierName: (x) => 'T' + x.tier, maxTier: (id) => (id === 'q' ? NaN : 4), isBadPassive: (id) => id === 'xau' },
    'core/familiar/awaken': { setSkillTier: (f, s, t) => ((f.skillTiers ||= {})[s] = t) },
  };
  fakeGame({ src, content: { enemies, chieuDich: new Map([['s1', { ten: 'Cắn' }]]) } });
  assert.deepEqual(fam.templatesFor('thu').map((e) => e.id), ['e.ho']);
  assert.deepEqual(fam.templatesFor('linh_thu').map((e) => e.id), ['e.meo']);
  assert.match(fam.makeFamiliar({ run: { nhanVat: {} } }, 'zzz', 'e.ho'), /loại/);
  assert.match(fam.makeFamiliar({ run: { nhanVat: {} } }, 'thu', 'e.meo'), /mẫu/);
  assert.match(fam.makeFamiliar({ run: { nhanVat: { room: 0 } } }, 'thu', 'e.ho'), /đầy/);
  assert.equal(fam.makeFamiliar({ run: { nhanVat: {} } }, 'thu', 'e.ho'), '');
  assert.deepEqual(made[0], { template: 'e.ho', kind: 'thu', aptitude: 7 });

  const f = { id: 'f1', template: 'e.ho', kind: 'linh_thu', realm: 0, stage: 0, aptitude: 1, injury: 2, skills: ['s1'], passives: [{ id: 'tot', tier: 1 }, { id: 'xau', tier: 1 }] };
  const n = { canhGioi: 2, tieuCanhGioi: 1, familiars: [f] };
  assert.equal(fam.familiarName(f), 'Con e.ho');
  assert.equal(fam.rankLabel(f), 'R0.0');
  assert.equal(fam.rankLabelAt(f, 3, 1), 'R3.1');
  assert.equal(fam.aptitudeLabel(f), 'A1');
  assert.equal(fam.injuryText(f), 'gãy chân');
  assert.equal(fam.bagText(n), '1/3');
  assert.equal(fam.skillName('s1'), 'Cắn');
  assert.equal(fam.skillName('s9'), 's9');
  assert.equal(fam.passiveText({ id: 'tot' }), 'Ptot');
  assert.equal(fam.passiveTierName({ tier: 2 }), 'T2');
  assert.equal(fam.perfectFamiliar(n, 'f1'), '');
  assert.deepEqual([f.aptitude, f.realm, f.stage], [7, 2, 1]);
  assert.deepEqual(injuries[0], ['f1', 0]);
  assert.match(fam.perfectFamiliar(n, 'nope'), /Không có/);
  fam.healAllFamiliars(n);
  assert.equal(injuries.length, 2);
  fam.widenFamiliarBag(n);
  assert.equal(n.familiarBagLevel, 4);
  assert.equal(fam.setFamiliarRealm(n, 'f1', 99, -3), '');
  assert.deepEqual([f.realm, f.stage], [fam.MAX_FAMILIAR_REALM, 0]);
  fam.setFamiliarAptitude(n, 'f1', 50);
  assert.equal(f.aptitude, 7);
  assert.match(fam.setFamiliarElement(n, 'f1', 'xx'), /không hợp lệ/);
  fam.setFamiliarElement(n, 'f1', 'loi');
  assert.equal(f.element, 'loi');
  assert.equal(fam.maxFamiliarPassives(n, 'f1'), '');
  assert.deepEqual(f.passives, [{ id: 'tot', tier: 4 }]);
  f.passives.push({ id: 'q', tier: 0 });
  assert.match(fam.maxFamiliarPassives(n, 'f1'), /Không đọc được/);
  fam.maxFamiliarSkills(n, 'f1');
  assert.equal(fam.skillTierOf(f, 's1'), 3);
  assert.equal(fam.maxFamiliarBond(n, 'f1'), '');
  assert.equal(f.bond, 100);
  f.kind = 'thu';
  assert.match(fam.maxFamiliarBond(n, 'f1'), /Chỉ linh thú/);
  for (const fn of [fam.setFamiliarRealm, fam.setFamiliarAptitude, fam.setFamiliarElement, fam.maxFamiliarPassives, fam.maxFamiliarSkills, fam.maxFamiliarBond]) assert.match(fn(n, 'nope'), /Không có/);
});

test('familiars without the game modules use plain fallbacks', () => {
  fakeGame({ content: {} });
  const f = { id: 'f', template: 't', realm: 1, injury: 1, skills: ['a'], passives: [{ id: 'x', tier: 0 }] };
  const n = { canhGioi: 0, familiars: [f] };
  assert.equal(fam.maxAptitude(), 6);
  assert.equal(fam.familiarName(f), 't');
  assert.equal(fam.rankLabel(f), 'cảnh 1');
  assert.equal(fam.injuryText(f), 'bị thương');
  assert.equal(fam.bagText(n), '—');
  assert.deepEqual(fam.templatesFor('thu'), []);
  assert.match(fam.makeFamiliar({ run: { nhanVat: n } }, 'thu', 't'), /Không gọi được/);
  fam.healAllFamiliars(n);
  assert.equal(f.injury, undefined);
  fam.widenFamiliarBag(n);
  assert.equal(n.familiarBagLevel, 1);
  fam.maxFamiliarSkills(n, 'f');
  assert.equal(f.skillTiers.a, 3);
  assert.match(fam.maxFamiliarPassives(n, 'f'), /Không đọc được/);
  assert.deepEqual(fam.familiarsOf(null), []);
});

test('snapshots: make, parse, sanitize, apply, slots', () => {
  fakeGame();
  const run = { seed: 's1', nhanVat: { ten: 'Ta', canhGioi: 1, tieuCanhGioi: 0, chiSo: { a: 1 }, linhThach: 5 } };
  const s = snap.makeSnapshot(run);
  assert.equal(s.format, snap.FORMAT);
  assert.equal(snap.makeSnapshot({}), null);
  const parsed = snap.parseSnapshot(snap.snapshotText(s)).snap;
  assert.equal(parsed.nhanVat.linhThach, 5);
  assert.ok(snap.sameRun(run, parsed));
  assert.ok(!snap.sameRun({ seed: 'x' }, parsed));
  assert.match(snap.parseSnapshot('{').error, /JSON/);
  assert.match(snap.parseSnapshot('[1]').error, /Không phải/);
  assert.match(snap.parseSnapshot('{"format":"tien_trainer.snapshot","nhanVat":[]}').error, /Thiếu/);
  assert.match(snap.parseSnapshot('{"ten":"x"}').error, /không hợp lệ/);
  const bare = snap.parseSnapshot('{"ten":"B","canhGioi":2,"chiSo":{},"x":1e300,"__proto__":{"bad":1}}').snap;
  assert.equal(bare.name, 'B');
  assert.equal(bare.nhanVat.x, 1e15);
  assert.equal(Object.getPrototypeOf(bare.nhanVat), Object.prototype);
  assert.deepEqual(snap.sanitize([NaN, () => 1, 'a', null]), [0, null, 'a', null]);
  const target = { nhanVat: { keep: 1 } };
  assert.equal(snap.applySnapshot(target, bare), 4);
  assert.equal(target.nhanVat.keep, 1);
  for (let i = 0; i < 12; i++) snap.saveSlot({ ...s, at: i });
  assert.equal(snap.listSlots().length, snap.MAX_SLOTS);
  snap.deleteSlot(11);
  assert.equal(snap.listSlots()[0].at, 10);
  localStorage.setItem('tien_trainer.snapshots', 'oops');
  assert.deepEqual(snap.listSlots(), []);
});
