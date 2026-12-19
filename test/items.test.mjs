import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as yaml from 'js-yaml';

const DIR = new URL('../content/items/', import.meta.url);
const items = fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).flatMap((f) => yaml.load(fs.readFileSync(new URL(f, DIR), 'utf8')));

// The game logs one "Cảnh báo nội dung" line per Nghịch Thiên (grade 8) item whose canh_gioi is not the grade's realm.
test('grade 8 items declare realm 2', () => {
  const grade8 = items.filter((it) => it.pham_cap === 8);
  assert.ok(grade8.length > 0);
  assert.deepEqual(grade8.filter((it) => it.canh_gioi !== undefined && it.canh_gioi !== 2).map((it) => it.id), []);
});
