import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeGame } from './fake_env.mjs';
import { countAcupoints, makeAllAcupoints } from '../src/core/meridian.js';

// 3×3 grid: corner 0 outside the body (-1), centre 4 = đan điền, template huyệt at 1 and 7.
const khuon = { rong: 3, cao: 3, vung: [-1, 0, 0, 0, 0, 0, 1, 1, 1], huyet: [0, 1, 0, 0, 0, 0, 0, 1, 0], danDien: 4 };
const src = { 'core/character/kinh_mach': { khuonCua: () => khuon } };
const content = {};

test('makeAllAcupoints turns every body cell except the đan điền into a huyệt', () => {
  fakeGame({ src, content });
  const n = { kinhMach: { huyetGoc: [2], huyetThem: [5] } };
  assert.deepEqual(countAcupoints(n, content), { huyet: 2, total: 7 });
  assert.equal(makeAllAcupoints(n, content), 5);
  assert.deepEqual(countAcupoints(n, content), { huyet: 7, total: 7 });
  assert.ok(!n.kinhMach.huyetThem.includes(4) && !n.kinhMach.huyetThem.includes(0));
  assert.equal(makeAllAcupoints(n, content), 0, 'second call adds nothing');
});

test('without huyetGoc the template huyệt count, and a missing huyetThem is created', () => {
  fakeGame({ src, content });
  const n = { kinhMach: {} };
  assert.deepEqual(countAcupoints(n, content), { huyet: 2, total: 7 });
  assert.equal(makeAllAcupoints(n, content), 5);
  assert.deepEqual(n.kinhMach.huyetThem.sort(), [2, 3, 5, 6, 8]);
});

test('no grid or no template: nothing happens', () => {
  fakeGame({ src: {}, content });
  assert.equal(makeAllAcupoints({ kinhMach: {} }, content), 0);
  assert.deepEqual(countAcupoints({}, content), { huyet: 0, total: 0 });
});
