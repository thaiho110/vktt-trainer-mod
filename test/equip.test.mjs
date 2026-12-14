import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGame } from './fake_env.mjs';
import { SLOTS, bestForSlot, equipBest } from '../src/core/equip.js';

const it = (id, extra) => [id, { id, ten: id.slice(5), pham_cap: 1, canh_gioi: 0, ...extra }];
const items = new Map([
  it('item.tui_nho', { tru_vat: 10 }), it('item.tui_lon', { tru_vat: 60, pham_cap: 8, canh_gioi: 2 }),
  it('item.lo_thuong', { dung_cu: 'luyen_dan', pham_cap: 2 }), it('item.lo_tien', { dung_cu: 'luyen_dan', pham_cap: 6, canh_gioi: 4 }),
  it('item.but_phu', { dung_cu: 'che_phu', pham_cap: 6 }),
  it('item.thuyen', { loai: 'phuong_tien', di_lai: 10, pham_cap: 8, canh_gioi: 2 }),
  it('item.chim', { loai: 'phuong_tien', di_lai: 30, pham_cap: 7, canh_gioi: 5 }),
  it('item.lua', { loai: 'di_hoa', di_hoa: 24, pham_cap: 8, canh_gioi: 2 }),
  it('item.kiem', { loai: 'phap_khi' }),
]);
// The game's tui_do module: slot of an item and its "goodness" score (simplified like the real doTot).
const slotOf = (c, id) => { const t = c.items.get(id); return t && (t.tru_vat ? 'tru_vat' : t.di_hoa ? 'di_hoa' : t.di_lai ? 'di_lai' : t.dung_cu); };
const doTot = (n, c, id) => { const t = c.items.get(id); return (t.tru_vat ?? 0) * 1e4 + (t.di_lai ?? 0) * 1e3 + (t.pham_cap ?? 0); };
const src = { 'core/character/tui_do': { oTrangBiCua: slotOf, doTot } };
const content = () => ({ items });

test('SLOTS lists every equipment slot except bản mệnh', () => {
  assert.deepEqual(SLOTS.map((s) => s.o), ['tru_vat', 'di_hoa', 'luyen_dan', 'che_phu', 'luyen_bao', 'tran_phap', 'di_lai']);
});

test('bestForSlot picks the highest game score in the slot', () => {
  fakeGame({ src, content: content() });
  const n = { canhGioi: 5, tuiDo: {} };
  assert.equal(bestForSlot(n, { items }, 'tru_vat'), 'item.tui_lon');
  assert.equal(bestForSlot(n, { items }, 'luyen_dan'), 'item.lo_tien');
  assert.equal(bestForSlot(n, { items }, 'luyen_bao'), undefined);
});

test('bestForSlot only offers vehicles of the player realm or lower (the game ignores higher ones)', () => {
  fakeGame({ src, content: content() });
  assert.equal(bestForSlot({ canhGioi: 5, tuiDo: {} }, { items }, 'di_lai'), 'item.chim');
  assert.equal(bestForSlot({ canhGioi: 3, tuiDo: {} }, { items }, 'di_lai'), 'item.thuyen');
  assert.equal(bestForSlot({ canhGioi: 1, tuiDo: {} }, { items }, 'di_lai'), undefined);
});

test('equipBest fills empty slots, upgrades worse ones, keeps better ones', () => {
  fakeGame({ src, content: content() });
  const n = { canhGioi: 5, tuiDo: { 'item.lo_thuong': 1, 'item.tui_lon': 1 }, trangBi: { luyen_dan: 'item.lo_thuong', tru_vat: 'item.tui_lon' } };
  const changed = equipBest(n, { items });
  assert.deepEqual(changed.map((c) => c.slot).sort(), ['che_phu', 'di_hoa', 'di_lai', 'luyen_dan']);
  assert.equal(n.trangBi.luyen_dan, 'item.lo_tien');
  assert.equal(n.tuiDo['item.lo_tien'], 1);
  assert.equal(n.tuiDo['item.lo_thuong'], 1, 'the old item stays in the bag');
  assert.equal(n.trangBi.tru_vat, 'item.tui_lon');
  assert.equal(n.trangBi.di_lai, 'item.chim');
  assert.deepEqual(n.fire, { id: 'item.lua', refined: true, tier: 1, exp: 0 });
  assert.equal(n.trangBi.di_hoa, 'item.lua');
  assert.deepEqual(equipBest(n, { items }), [], 'a second run changes nothing');
});

test('equipBest never replaces a refined fire', () => {
  fakeGame({ src, content: content() });
  const n = { canhGioi: 5, tuiDo: { 'item.kiem': 1 }, fire: { id: 'item.kiem', refined: true, tier: 3 }, trangBi: { di_hoa: 'item.kiem' } };
  equipBest(n, { items });
  assert.equal(n.fire.id, 'item.kiem');
  assert.equal(n.trangBi.di_hoa, 'item.kiem');
});

test('without the game module it falls back to grade and the item fields', () => {
  fakeGame({ content: content() });
  const n = { canhGioi: 5, tuiDo: {} };
  assert.equal(bestForSlot(n, { items }, 'luyen_dan'), 'item.lo_tien');
  assert.equal(bestForSlot(n, { items }, 'tru_vat'), 'item.tui_lon');
});
