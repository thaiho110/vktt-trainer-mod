import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import yaml from 'js-yaml';
import { MA_PREFIX, groupMaItems, CAPTURE_KINDS } from '../src/core/items.js';

const shipped = yaml.load(fs.readFileSync(new URL('../content/items/ma_dao.yaml', import.meta.url), 'utf8'));

test('every Ma Đạo item uses the Ma prefix', () => {
  for (const it of shipped) assert.ok(it.id.startsWith(MA_PREFIX), it.id);
});

test('groupMaItems splits capture seals from concealment gear', () => {
  const { capture, conceal } = groupMaItems(shipped);
  assert.deepEqual(capture.map((it) => it.ngu_linh.loai).sort(), ['hon', 'khoi_loi', 'thi', 'thu', 'trung']);
  assert.ok(capture.every((it) => it.chieu.bat === true));
  assert.equal(conceal.length, 2);
  assert.ok(conceal.every((it) => it.bi_dong.an_tuc === 100));
});

test('groupMaItems ignores items that are neither', () => {
  const { capture, conceal } = groupMaItems([{ id: MA_PREFIX + 'x', chieu: { dang: 'cong' } }]);
  assert.equal(capture.length + conceal.length, 0);
});

test('every capture kind has a label', () => {
  for (const it of groupMaItems(shipped).capture) assert.ok(CAPTURE_KINDS[it.ngu_linh.loai], it.ngu_linh.loai);
});
