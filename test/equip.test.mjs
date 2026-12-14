import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGame } from './fake_env.mjs';
import { SLOTS, bestForSlot, bestNatal, equipBest } from '../src/core/equip.js';

const it = (id, extra) => [id, { id, ten: id.slice(5), pham_cap: 1, canh_gioi: 0, ...extra }];
const items = new Map([
  it('item.tui_nho', { tru_vat: 10 }), it('item.tui_lon', { tru_vat: 60, pham_cap: 8, canh_gioi: 2 }),
  it('item.lo_thuong', { dung_cu: 'luyen_dan', pham_cap: 2 }), it('item.lo_tien', { dung_cu: 'luyen_dan', pham_cap: 6, canh_gioi: 4 }),
  it('item.but_phu', { dung_cu: 'che_phu', pham_cap: 6 }),
  it('item.thuyen', { loai: 'phuong_tien', di_lai: 10, pham_cap: 8, canh_gioi: 2 }),
  it('item.chim', { loai: 'phuong_tien', di_lai: 30, pham_cap: 7, canh_gioi: 5 }),
  it('item.lua', { loai: 'di_hoa', di_hoa: 24, pham_cap: 8, canh_gioi: 2 }),
  it('item.kiem', { loai: 'phap_khi' }),
  it('item.an_nho', { loai: 'phap_khi', pham_cap: 3, canh_gioi: 1, gia: 400, chieu: { dang: 'cong' } }),
  it('item.an_re', { loai: 'phap_khi', pham_cap: 6, canh_gioi: 4, gia: 9000, chieu: { dang: 'thu' } }),
  it('item.an_quy', { loai: 'phap_khi', pham_cap: 6, canh_gioi: 4, gia: 10000, chieu: { dang: 'cong' } }),
  it('item.than', { loai: 'phap_khi', pham_cap: 7, canh_gioi: 5, gia: 50000 }),
]);
// The game's tui_do module: slot of an item and its "goodness" score (simplified like the real doTot).
const slotOf = (c, id) => { const t = c.items.get(id); return t && (t.tru_vat ? 'tru_vat' : t.di_hoa ? 'di_hoa' : t.di_lai ? 'di_lai' : t.dung_cu); };
const doTot = (n, c, id) => { const t = c.items.get(id); return (t.tru_vat ?? 0) * 1e4 + (t.di_lai ?? 0) * 1e3 + (t.pham_cap ?? 0); };
// The game's natal rules: only phap_khi of grade 2–6 (7 = Thần is refused), innate rune from the move.
const natalItemError = (t) => (t.loai !== 'phap_khi' ? 'Chỉ pháp khí' : t.pham_cap < 2 || t.pham_cap > 6 ? 'Phẩm không hợp' : null);
const src = {
  'core/character/tui_do': { oTrangBiCua: slotOf, doTot },
  'core/character/natal': { natalItemError },
  'core/character/pham': { phamSo: (t) => t.pham_cap },
  'core/character/natalRunes': { innateRuneOf: (t) => (t.chieu && t.chieu.dang === 'thu' ? 'van.kim_chung' : 'van.liet') },
};
const content = () => ({ items });

test('SLOTS lists every equipment slot (bản mệnh is handled apart)', () => {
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
  assert.deepEqual(changed.map((c) => c.slot).sort(), ['ban_menh', 'che_phu', 'di_hoa', 'di_lai', 'luyen_dan']);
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

test('bestNatal: highest grade the ritual accepts at the player realm, then the highest value', () => {
  fakeGame({ src, content: content() });
  assert.equal(bestNatal({ canhGioi: 5 }, { items }), 'item.an_quy', 'grade 7 (Thần) is refused, the pricier grade 6 wins');
  assert.equal(bestNatal({ canhGioi: 2 }, { items }), 'item.an_nho', 'grade 6 needs realm 4');
  assert.equal(bestNatal({ canhGioi: 1 }, { items }), undefined, 'the ritual needs Trúc Cơ (realm 2); 1 is Luyện Khí');
});

test('equipBest sets a bản mệnh like a successful ritual, free, without touching the bag', () => {
  fakeGame({ src, content: content() });
  const n = { canhGioi: 5, tuiDo: {}, linhThach: 0 };
  const changed = equipBest(n, { items });
  assert.ok(changed.some((c) => c.slot === 'ban_menh' && c.id === 'item.an_quy'));
  assert.deepEqual(n.natal, { item: 'item.an_quy', base: 6, grade: 6, exp: 0, innate: { id: 'van.liet', level: 0, points: 0 }, runes: [] });
  assert.equal(n.tuiDo['item.an_quy'], undefined);
  assert.equal(n.linhThach, 0);
});

test('equipBest never replaces an existing bản mệnh', () => {
  fakeGame({ src, content: content() });
  const natal = { item: 'item.an_nho', base: 3, grade: 4, exp: 500, innate: { id: 'van.han', level: 2, points: 3 }, runes: ['x'] };
  const n = { canhGioi: 5, tuiDo: {}, natal };
  equipBest(n, { items });
  assert.equal(n.natal, natal);
  assert.equal(n.natal.exp, 500);
});

test('without the natal modules no bản mệnh is set', () => {
  fakeGame({ src: { 'core/character/tui_do': src['core/character/tui_do'] }, content: content() });
  const n = { canhGioi: 5, tuiDo: {} };
  assert.equal(bestNatal(n, { items }), undefined);
  equipBest(n, { items });
  assert.equal(n.natal, undefined);
});

test('a missing rune module also leaves the bản mệnh alone', () => {
  const { 'core/character/natalRunes': _, ...noRunes } = src;
  fakeGame({ src: noRunes, content: content() });
  assert.equal(bestNatal({ canhGioi: 5 }, { items }), undefined);
});
