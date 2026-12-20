// =========================================================================
//  TRAINER - Kinh mạch grid colours
//  Game rules (core/character/kinh_mach):
//   - taoKinhMach paints the root's elements, then turns a share of cells grey on purpose
//     (linh căn `xam`: Thiên 10%, Song/Tạp/Ngũ hành 15%, Biến dị 25%) and some thể chất force bang/am cells.
//   - The only way to recolour in-game is a tẩy tủy pill turn (cho.doiMau), one cell per turn, capped
//     per life by tranTay = ceil([8, 6, 3][tier] × linh căn tay_he_so), used count in kinhMach.daTay.
// =========================================================================
import { env } from './env.js';
import { gameModule } from './helper.js';
import { placeSafely } from './placement.js';

export const TAY_TIERS = Object.freeze([
  { tier: 1, item: 'item.tay_tuy_dan', name: 'Tẩy Tủy Đan' },
  { tier: 2, item: 'item.cai_menh_dan', name: 'Cải Mệnh Đan' },
  { tier: 3, item: 'item.dich_cot_dan', name: 'Dịch Cốt Đan' },
]);

// Grid template { vung, rong, cao, danDien } of the character's body (game's khuonCua); null if unavailable.
function template(n, content) {
  const km = gameModule('core/character/kinh_mach');
  try { return km && typeof km.khuonCua === 'function' ? km.khuonCua(content || env.TT.content, n) : null; } catch (e) { return null; }
}

// Indexes of real cells (inside the body, not the đan điền).
function validCells(t) {
  return t.vung.map((v, i) => i).filter((i) => t.vung[i] >= 0 && i !== t.danDien);
}

// Cells whose colour is not one of the root's elements (grey or forced by thể chất).
export function countForeignCells(n, content) {
  const t = template(n, content);
  const mau = n && n.kinhMach && n.kinhMach.mau;
  const root = (n && n.linhCan && n.linhCan.he) || [];
  if (!t || !Array.isArray(mau) || !root.length) return { foreign: 0, total: t ? validCells(t).length : 0 };
  const cells = validCells(t);
  return { foreign: cells.filter((i) => !root.includes(mau[i])).length, total: cells.length };
}

// Recolour every cell outside the root's elements with the nearest root-coloured cell (grid distance,
// like the game's own seeded fill). Placed pieces stay. Returns the number of cells changed.
// Vô linh căn (no element) is all grey by design and is left alone.
export function fillGridWithRoot(n, content) {
  const t = template(n, content);
  const km = n && n.kinhMach;
  const root = (n && n.linhCan && n.linhCan.he) || [];
  if (!t || !km || !Array.isArray(km.mau) || !root.length) return 0;

  const cells = validCells(t);
  const isCell = new Set(cells);
  const queue = cells.filter((i) => root.includes(km.mau[i]));
  const targets = cells.filter((i) => !root.includes(km.mau[i]));
  if (!targets.length) return 0;

  // Multi-source BFS from the root-coloured cells.
  const color = new Map(queue.map((i) => [i, km.mau[i]]));
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    const x = i % t.rong;
    const next = [x > 0 ? i - 1 : -1, x < t.rong - 1 ? i + 1 : -1, i - t.rong, i + t.rong];
    for (const j of next) {
      if (j >= 0 && isCell.has(j) && !color.has(j)) { color.set(j, color.get(i)); queue.push(j); }
    }
  }
  // Cells not reachable from any root colour (or a grid with none at all): spread the elements evenly.
  targets.forEach((i, k) => { km.mau[i] = color.get(i) || root[k % root.length]; });
  return targets.length;
}

// Huyệt khiếu (game: kinhMach.huyetGoc from the thể chất template + kinhMach.huyetThem extras).
// A piece covering huyệt gets hệ số ×2, +0.25 per further huyệt it covers, no cap.
function acupointSet(t, km) {
  const base = Array.isArray(km.huyetGoc) ? km.huyetGoc
    : (Array.isArray(t.huyet) ? t.huyet.flatMap((h, i) => (h ? [i] : [])) : []);
  return new Set([...base, ...(Array.isArray(km.huyetThem) ? km.huyetThem : [])]);
}

export function countAcupoints(n, content) {
  const t = template(n, content);
  const km = n && n.kinhMach;
  if (!t || !km) return { huyet: 0, total: 0 };
  const cells = validCells(t);
  const set = acupointSet(t, km);
  return { huyet: cells.filter((i) => set.has(i)).length, total: cells.length };
}

// Turn every real cell (not the đan điền, like the game's add_acupoint) into a huyệt by adding it to
// huyetThem. Returns the number of cells added. A grid rebuild (linh căn / thể chất change) drops them.
export function makeAllAcupoints(n, content) {
  const t = template(n, content);
  const km = n && n.kinhMach;
  if (!t || !km) return 0;
  if (!Array.isArray(km.huyetThem)) km.huyetThem = [];
  const set = acupointSet(t, km);
  const add = validCells(t).filter((i) => !set.has(i));
  km.huyetThem.push(...add);
  return add.length;
}

// Rebuild the grid for the character's current linh căn + thể chất (inside an action).
// Game parts: taoKinhMach(theChatDef, linhCan, rng, phamDef) + moVung for every realm already reached.
// Never nangCapKinhMach (it overwrites theChat). Kept from the old grid: recolour turns, tẩy count,
// enlightenment / mastery progress; old pieces are put back where they fit without nghịch (placement.js)
// (they never left the bag). opts.fill: recolour grey / foreign cells to the linh căn.
// Returns { filled, replaced, pieces }.
export function rebuildGrid(actEnv, n, opts = {}) {
  const km = gameModule('core/character/kinh_mach');
  const lc = gameModule('core/character/linh_can');
  if (!km || !lc || typeof km.taoKinhMach !== 'function') throw new Error('missing core kinh_mach / linh_can');
  const body = actEnv.content.theChat.get(n.theChat);
  if (!body) throw new Error('unknown thể chất ' + n.theChat);
  const def = lc.linhCanDef(actEnv.content, n.linhCan.pham); // throws on an invalid quality

  const old = n.kinhMach || {};
  const pieces = Array.from(new Set((old.manh || []).map((m) => m && m.item).filter(Boolean)));
  n.kinhMach = km.taoKinhMach(body, n.linhCan, actEnv.rng, def);
  const grid = n.kinhMach;
  if (old.cho) grid.cho = { ...grid.cho, doiMau: Number(old.cho.doiMau) || 0 };
  if (Array.isArray(old.daTay)) grid.daTay = old.daTay.slice();
  if (Array.isArray(old.daLinhNgo)) grid.daLinhNgo = old.daLinhNgo.slice();
  if (old.mastery) grid.mastery = { ...old.mastery };
  if (old.wornYears) grid.wornYears = { ...old.wornYears };
  if (typeof km.moVung === 'function') {
    for (let o = 1; o <= (Number(n.canhGioi) || 0); o++) km.moVung(n, actEnv.content, o, 'trung', actEnv.rng);
  }
  const filled = opts.fill ? fillGridWithRoot(n, actEnv.content) : 0;
  let replaced = 0;
  // Same rules as the trainer's placeItem: no new nghịch, realm requirement ignored, kept mastered.
  pieces.forEach((id) => {
    try { if (placeSafely(n, actEnv.content, id).placed) replaced++; } catch (e) { /* stays in the bag */ }
  });
  recalcGrid(n, actEnv.content);
  return { filled, replaced, pieces: pieces.length };
}

// " (tô kín 5 ô, đặt lại 3/4 mảnh)" for log lines.
export function rebuildSummary(r) {
  const parts = [];
  if (r.filled) parts.push(`tô kín ${r.filled} ô`);
  if (r.pieces) parts.push(`đặt lại ${r.replaced}/${r.pieces} mảnh`);
  return parts.length ? ` (${parts.join(', ')})` : '';
}

// Recalculate output / passives after the grid changed.
export function recalcGrid(n, content) {
  const km = gameModule('core/character/kinh_mach');
  if (km && typeof km.tinhKinhMach === 'function') {
    try { km.tinhKinhMach(n, content); } catch (e) { /* recalculated next tick anyway */ }
  }
}

// Remaining / cap of tẩy tủy turns per tier: [{ tier, name, left, cap }].
export function tayTurns(n, content) {
  const km = gameModule('core/character/kinh_mach');
  return TAY_TIERS.map((t) => {
    let left = null;
    let cap = null;
    try {
      if (km && typeof km.tayConLai === 'function') left = km.tayConLai(n, content || env.TT.content, t.tier);
      if (km && typeof km.tranTay === 'function') cap = km.tranTay(n, content || env.TT.content, t.tier);
    } catch (e) { /* unknown */ }
    return { ...t, left, cap };
  });
}
