import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import yaml from 'js-yaml';
import { fakeGame } from './fake_env.mjs';
import { groupMaItems } from '../src/core/items.js';
import { CONCEAL_PREFIX, hidesAura, patchDemonAura } from '../src/core/conceal.js';

const shipped = yaml.load(fs.readFileSync(new URL('../content/items/ma_dao.yaml', import.meta.url), 'utf8'));
const piece = { id: CONCEAL_PREFIX + 'kinh' }; // tinhKinhMach gives the item definition, not its id

test('every shipped concealment item is covered, the capture seals are not', () => {
  const { capture, conceal } = groupMaItems(shipped);
  assert.ok(conceal.length);
  for (const it of conceal) assert.ok(hidesAura({ manh: [{ item: it, thong: true }] }), it.id);
  for (const it of capture) assert.ok(!hidesAura({ manh: [{ item: it, thong: true }] }), it.id);
});

test('only a working piece hides the aura', () => {
  assert.equal(hidesAura({ manh: [null, { item: piece, thong: false }] }), false);
  assert.equal(hidesAura({ manh: [null, { item: piece, thong: true }] }), true);
  assert.equal(hidesAura(undefined), false);
});

// The game's formula: 100 × evil share + tâm ma × 0.5.
const original = (n) => 100 + n.chiSo.tam_ma * 0.5;
function patched(grid) {
  const { tt, mod } = fakeGame({ src: { 'core/character/kinh_mach': { tinhKinhMach: () => grid } } });
  let fn;
  mod.patch = (path, name, make) => { assert.equal(path + '.' + name, 'core/character/path.demonAura'); fn = make(original); };
  assert.equal(patchDemonAura(tt, mod), true);
  return fn;
}

test('demonAura is 0 at any heart demon with a piece, the game value without', () => {
  const n = { chiSo: { tam_ma: 9626 } };
  const on = { manh: [{ item: piece, thong: true }] };
  const off = { manh: [] };
  assert.equal(patched(off)(n, {}, on), 0);
  assert.equal(patched(on)(n, {}), 0); // grid left out: computed
  assert.equal(patched(on)(n, {}, off), 4913);
  assert.equal(patched(off)(n, {}), 4913);
});

test('a game without the hook only logs', () => {
  const { tt, mod, logs } = fakeGame();
  assert.equal(patchDemonAura(tt, mod), false);
  mod.patch = () => { throw new Error('renamed'); };
  assert.equal(patchDemonAura(tt, mod), false);
  assert.equal(logs.length, 2);
});
