// Dev tool (not shipped in the mod zip): writes content/items/than_khi.yaml and content/items/linh_bo.yaml.
//   node tools/gen_god_items.mjs
//
// Element rules, checked against the game (core/character/kinh_mach, content/player/linh_can.yaml):
//   - A piece's cell element = he[letter], with X/A = he[0], B = he[1] … E = he[4].
//   - Cell fit: exact element 1, same base element or grey cell 0.5, otherwise 0 (Vô sắc piece: 0.5 on colour).
//   - A piece with a tương sinh pair in its he gets ×1.1 (TUONG_SINH_NOI_TAI).
//   - A piece with a tương khắc pair a→b and no mediator (the element a generates) adds a
//     "điểm nghịch" → chance of phản phệ in combat. Combos are closed under mediators to avoid it.
//   - Validator: multi-element pieces need pham_cap ≥ 3 (2 hệ) / ≥ 5 (3+ hệ), max 5 hệ, no vo_sac, no repeats.
//   - Song / Tạp / Ngũ hành roll only the 5 base elements; Biến dị grids hold the mutant element
//     plus cells of its base element (loi/phong→moc, bang/am→thuy); Vô = all grey.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ITEMS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'content', 'items');
const OUT = path.join(ITEMS_DIR, 'than_khi.yaml');
const OUT_BUFF = path.join(ITEMS_DIR, 'linh_bo.yaml');

const LABEL = { kim: 'Kim', moc: 'Mộc', thuy: 'Thủy', hoa: 'Hỏa', tho: 'Thổ', loi: 'Lôi', bang: 'Băng', phong: 'Phong', am: 'Ám', vo_sac: 'Vô Sắc' };
const CYCLE = ['moc', 'hoa', 'tho', 'kim', 'thuy'];                      // tương sinh order
const SINH = { moc: 'hoa', hoa: 'tho', tho: 'kim', kim: 'thuy', thuy: 'moc' };
const KHAC = { kim: 'moc', moc: 'tho', tho: 'thuy', thuy: 'hoa', hoa: 'kim' };
const BASE_OF = { loi: 'moc', phong: 'moc', bang: 'thuy', am: 'thuy' };
const MUTANTS = Object.keys(BASE_OF);
const SINGLES = ['vo_sac', 'kim', 'moc', 'thuy', 'hoa', 'tho', ...MUTANTS];

// Add the mediator of every unmediated khắc pair until none is left.
function closeUnderMediators(set) {
  const s = new Set(set);
  let changed = true;
  while (changed) {
    changed = false;
    for (const a of [...s]) {
      if (s.has(KHAC[a]) && !s.has(SINH[a])) { s.add(SINH[a]); changed = true; }
    }
  }
  return CYCLE.filter((e) => s.has(e));
}

function subsets(list, min) {
  const out = [];
  for (let mask = 1; mask < 1 << list.length; mask++) {
    const pick = list.filter((_, i) => mask & (1 << i));
    if (pick.length >= min) out.push(pick);
  }
  return out;
}

// Every element set a multi-element grid can have, closed under mediators, deduplicated.
const combos = new Map();
for (const root of subsets(CYCLE, 2)) {
  const he = closeUnderMediators(root);
  combos.set(he.join('_'), he);
}
for (const m of MUTANTS) combos.set(m + '_' + BASE_OF[m], [m, BASE_OF[m]]);

// Compact shapes; letters follow the he order (neighbours on the sinh cycle sit side by side).
const SHAPES = { 1: ['X'], 2: ['AB'], 3: ['AB', 'C.'], 4: ['AB', 'DC'], 5: ['ABC', 'ED.'] };

const label = (he) => he.map((e) => LABEL[e]).join('–');
const hasSinhPair = (he) => he.some((a) => he.includes(SINH[BASE_OF[a] || a]));

function attack(he) {
  const name = label(he);
  return {
    id: 'item.tien_trainer_than_khi_' + he.join('_'),
    ten: 'Thần Khí · ' + name,
    loai: 'phap_khi', pham_cap: 8, canh_gioi: 2, he, gia: 3000, hinh: SHAPES[he.length], tag: ['di_bao'],
    mo_ta: (he.length > 1 ? `Thần khí đa hệ ${name} — mỗi ô một hệ, đặt khớp màu lưới của linh căn. ` : 'Thần khí Trainer rèn — một mảnh nhỏ đặt vào kinh mạch là đủ nghiêng trời. ')
      + 'Ra chiêu không tốn linh lực, không phải chờ hồi, quét sạch toàn trận.',
    goi_y: 'Thần khí do Trainer rèn — đặt vào kinh mạch là quét sạch toàn trận.',
    bi_dong: { khi_huyet: 3 },
    // Phẩm 8 is exempt from the uy / phí balance check; effects still follow the validator caps
    // (harmful chance ≤ 0.85, sunder ratio 0.05–0.15, turns 2–3).
    chieu: { dang: 'cong', ten: 'Diệt Thế · ' + name, uy: 99, phi: 0, hoi: 0, scope: 'all',
      effects: [{ chance: 0.85, kind: 'sunder', ratio: 0.15, turns: 3 }] },
  };
}

function support(he) {
  const name = label(he);
  return {
    id: 'item.tien_trainer_truyen_linh_' + he.join('_'),
    ten: 'Thần Khí · ' + name + ' · Truyền Linh',
    loai: 'phap_khi', pham_cap: 8, canh_gioi: 2, he, gia: 3000, hinh: SHAPES[he.length], tag: ['di_bao'],
    mo_ta: 'Thần khí truyền linh — mỗi lượt rót linh khí ra CẢ PHE (kể cả linh thú): '
      + 'hồi khí huyết mạnh và tăng uy lực chiêu thức.',
    goi_y: 'Thần khí truyền linh do Trainer rèn — hồi máu và tăng lực cho cả phe.',
    bi_dong: { khi_huyet: 3 },
    // Validator: at most 2 effects; haste needs hoi ≥ 2 and endure hoi ≥ 3, so with hoi 0 only
    // regen (ratio 0.2–0.4) and empower (ratio ≤ 0.5) are allowed.
    chieu: { dang: 'hoi_phuc', ten: 'Truyền Linh · ' + name, uy: 99, phi: 0, hoi: 0, scope: 'allies',
      effects: [
        { kind: 'regen', scope: 'allies', turns: 3, ratio: 0.4, chance: 1 },
        { kind: 'empower', scope: 'allies', turns: 3, ratio: 0.5, chance: 1 },
      ] },
  };
}

// ---- tiny YAML writer (flow style for nested values) ----------------------------
const scalar = (v) => (typeof v === 'string' ? (/^[a-z_][\w.]*$/i.test(v) ? v : JSON.stringify(v)) : String(v));
const flow = (v, key) => {
  if (Array.isArray(v)) return '[' + v.map((x) => (key === 'hinh' ? JSON.stringify(x) : flow(x))).join(', ') + ']';
  if (v && typeof v === 'object') return '{ ' + Object.entries(v).map(([k, x]) => k + ': ' + flow(x, k)).join(', ') + ' }';
  return scalar(v);
};
function entry(it) {
  const lines = [];
  for (const [k, v] of Object.entries(it)) {
    if (k !== 'chieu') { lines.push('  ' + k + ': ' + flow(v, k)); continue; }
    lines.push('  chieu:');
    for (const [ck, cv] of Object.entries(v)) {
      if (ck === 'effects') { lines.push('    effects:'); cv.forEach((e) => lines.push('      - ' + flow(e))); } else lines.push('    ' + ck + ': ' + flow(cv, ck));
    }
  }
  lines[0] = '- ' + lines[0].slice(2);
  return lines.join('\n');
}

const sets = [...SINGLES.map((e) => [e]), ...combos.values()];
const items = [...sets.map(attack), ...sets.map(support)];
const header = [
  'GENERATED by tools/gen_god_items.mjs — edit the generator, then re-run: node tools/gen_god_items.mjs',
  'Thần khí của Trainer (phẩm 8, canh_gioi 2, chiêu chỉ có hiệu lực khi mảnh nằm trên lưới kinh mạch).',
  '  item.tien_trainer_than_khi_<hệ…>    : chiêu công, phí 0, hồi 0, đánh toàn trận.',
  '  item.tien_trainer_truyen_linh_<hệ…> : chiêu hồi phục cho cả phe (hồi máu + tăng uy lực).',
  'Đơn hệ: 1 ô, mọi hệ + Vô sắc (Vô sắc chỉ khớp trọn trên lưới xám — Vô linh căn).',
  'Đa hệ: mỗi tổ hợp màu lưới có thể có (Song / Tạp / Ngũ hành / Biến dị + hệ gốc), mỗi hệ một ô.',
  'Tổ hợp có cặp tương khắc được thêm hệ trung gian để không sinh "điểm nghịch" (phản phệ).',
  `Tổng: ${sets.length} bộ hệ × 2 loại = ${items.length} vật.`,
];
const summary = [...combos.values()].map((he) => `#   ${label(he).padEnd(28)} ${hasSinhPair(he) ? 'tương sinh ×1.1' : ''}`);
fs.writeFileSync(OUT, header.map((l) => '# ' + l).join('\n') + '\n# Tổ hợp đa hệ:\n' + summary.join('\n') + '\n\n' + items.map(entry).join('\n\n') + '\n');
console.log(`wrote ${items.length} items (${SINGLES.length} single + ${combos.size} combos, ×2) to ${OUT}`);

// ---- Linh bổ: one-cell tâm pháp per element, each buffs ONE thing ------------------------------
// Game facts: bi_dong keys = STAT_DEFS (toc_do, khi_huyet, phap_luc, ho_the, dot_pha, khang_tam_ma, an_tuc,
// chi_so.<than_thuc|ngo_tinh|khi_van|than_phap|can_cot|dao_tam|tam_ma>, vu_khi_uy.<kiem|dao|trong_binh|am_khi>,
// the weapon kinds of item.vu_khi); pct units are fractions
// (khi_huyet 0.3 = +30%). Real grade-7 tops: toc_do 1, khi_huyet 0.34, ho_the 0.18, dot_pha 0.1,
// khang_tam_ma 0.24, chi_so 8–14. Grade 8 skips the passive budget check; ho_the / khang_tam_ma are
// soft-capped and dot_pha hard-capped by the game itself. A cong_phap without chieu is a tâm pháp and
// needs linh_luc; tâm pháp also carry the "thông" chain from the đan điền, so they never block
// pháp khí. One cell, so they fit anywhere.
export const BUFFS = [
  { key: 'tu_luyen', ten: 'Tụ Linh Quyết', mo: '+200% tốc độ tu luyện', bi_dong: { toc_do: 2 } },
  { key: 'khi_huyet', ten: 'Huyết Nguyên Kinh', mo: '+200% khí huyết khi giao chiến', bi_dong: { khi_huyet: 2 } },
  { key: 'ho_the', ten: 'Kim Cương Hộ Thể', mo: '+50% hộ thể (giảm sát thương nhận vào)', bi_dong: { ho_the: 0.5 } },
  { key: 'dot_pha', ten: 'Phá Cảnh Tâm Pháp', mo: '+50% tỉ lệ đột phá đại cảnh (game kẹp tổng)', bi_dong: { dot_pha: 0.5 } },
  { key: 'tam_ma', ten: 'Thanh Tâm Chú', mo: '+90% kháng tâm ma', bi_dong: { khang_tam_ma: 0.9 } },
  { key: 'linh_luc', ten: 'Linh Hải Quyết', mo: '+50 linh lực (pháp lực ra chiêu)', linh_luc: 50 },
  // Base linh lực is only 1–16 per turn (by realm); the game sums linh_luc linearly with no cap, max = 3× per turn.
  { key: 'linh_luc_dai', ten: 'Vạn Linh Hải Quyết', mo: '+1000 linh lực (pháp lực ra chiêu, gần như vô tận)', linh_luc: 1000 },
  { key: 'phap_luc', ten: 'Pháp Hải Kinh', mo: '+200% pháp lực', bi_dong: { phap_luc: 2 } },
  // vu_khi_uy: the validator allows at most 0.3 per weapon kind, even at grade 8.
  { key: 'vu_khi', ten: 'Binh Hồn Quyết', mo: '+30% uy chiêu của kiếm, đao, trọng binh, ám khí (mức trần của game)', bi_dong: { vu_khi_uy: { kiem: 0.3, dao: 0.3, trong_binh: 0.3, am_khi: 0.3 } } },
  { key: 'ngo_tinh', ten: 'Ngộ Đạo Kinh', mo: '+30 Ngộ tính', bi_dong: { chi_so: { ngo_tinh: 30 } } },
  { key: 'than_thuc', ten: 'Minh Thần Quyết', mo: '+30 Thần thức', bi_dong: { chi_so: { than_thuc: 30 } } },
  { key: 'than_phap', ten: 'Lưu Ảnh Bộ', mo: '+30 Thân pháp', bi_dong: { chi_so: { than_phap: 30 } } },
  { key: 'can_cot', ten: 'Luyện Cốt Kinh', mo: '+30 Căn cốt', bi_dong: { chi_so: { can_cot: 30 } } },
  { key: 'khi_van', ten: 'Phúc Vận Chú', mo: '+30 Khí vận', bi_dong: { chi_so: { khi_van: 30 } } },
  { key: 'dao_tam', ten: 'Kiên Đạo Tâm Kinh', mo: '+30 Đạo tâm', bi_dong: { chi_so: { dao_tam: 30 } } },
];

function buffItem(b, e) {
  return {
    id: 'item.tien_trainer_bo_' + b.key + '_' + e,
    ten: b.ten + ' · ' + LABEL[e],
    loai: 'cong_phap', pham_cap: 8, canh_gioi: 2, he: [e], gia: 3000, hinh: ['X'],
    mo_ta: `Tâm pháp hệ ${LABEL[e]} do Trainer soạn — chỉ bổ một việc: ${b.mo}. Một ô, đặt chỗ nào cũng vừa.`,
    goi_y: `Tâm pháp Trainer: ${b.mo}.`,
    linh_luc: b.linh_luc ?? 1,
    ...(b.bi_dong ? { bi_dong: b.bi_dong } : {}),
  };
}

const buffs = SINGLES.flatMap((e) => BUFFS.map((b) => buffItem(b, e)));
fs.writeFileSync(OUT_BUFF, [
  '# GENERATED by tools/gen_god_items.mjs — edit the generator, then re-run: node tools/gen_god_items.mjs',
  '# Linh bổ của Trainer: tâm pháp 1 ô (phẩm 8), mỗi món bổ MỘT chỉ số, đủ mọi hệ + Vô sắc.',
  '#   item.tien_trainer_bo_<chỉ số>_<hệ>',
  `# ${BUFFS.length} loại × ${SINGLES.length} hệ = ${buffs.length} vật.`,
  ...BUFFS.map((b) => `#   ${b.key.padEnd(10)} ${b.ten.padEnd(20)} ${b.mo}`),
].join('\n') + '\n\n' + buffs.map(entry).join('\n\n') + '\n');
console.log(`wrote ${buffs.length} buff items (${BUFFS.length} × ${SINGLES.length}) to ${OUT_BUFF}`);

// How many items the mod ships, so it can tell when the game dropped some (an old or broken install).
const shipped = fs.readdirSync(ITEMS_DIR).filter((f) => f.endsWith('.yaml'))
  .reduce((n, f) => n + (fs.readFileSync(path.join(ITEMS_DIR, f), 'utf8').match(/^- id: /mg) || []).length, 0);
const OUT_COUNT = path.join(ITEMS_DIR, '../../src/core/item_count.js');
fs.writeFileSync(OUT_COUNT, [
  '// GENERATED by tools/gen_god_items.mjs — do not edit.',
  '// Number of items in content/items/*.yaml. Fewer in the game means the validator dropped some',
  '// (usually an outdated copy of the mod is installed).',
  `export const EXPECTED_ITEMS = ${shipped};`,
].join('\n') + '\n');
console.log(`wrote item count ${shipped} to ${OUT_COUNT}`);
