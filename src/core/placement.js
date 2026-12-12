// =========================================================================
//  TRAINER - Place a piece on the kinh mạch grid without nghịch, usable right away.
//
//  Game rules (core/character/kinh_mach, tinhKinhMach → diemNghich, each point = phản phệ chance):
//   1. a placed piece next to another whose element khắc it (kim→mộc, mộc→thổ, thổ→thủy, thủy→hỏa, hỏa→kim);
//   2. more than half of a piece's cells sitting on cells whose colour khắc the piece's element;
//   3. a khắc pair inside the piece with no mediating element.
//   `khac` is always false when either side is vo_sac, so a Vô sắc piece can never cause nghịch.
//  Other limits the game puts on a fresh piece:
//   - itemPlaceError: realm below canhGioiDungManh (grade 8 → realm 2) refuses the placement;
//   - masteryMult: a piece being comprehended (mastery < 1) works at 50–100%, perfect mastery
//     (mastery 1 and 500 worn years) gives ×1.1.
//  The game's own tuDatManh only maximises output minus nghịch, it still accepts a nghịch spot.
// =========================================================================
import { gameModule } from './helper.js';

const PERFECT_WORN_YEARS = 500; // game: UHt
const ROTATIONS = [0, 1, 2, 3];

function km() {
  return gameModule('core/character/kinh_mach');
}

function nghichOf(n, content) {
  try { return Number(km().tinhKinhMach(n, content).diemNghich) || 0; } catch (e) { return 0; }
}

// Same score the game's auto-placer uses.
function scoreOf(out) {
  return out.linhLuc + out.biDong.toc_do * 5 + out.chieu.reduce((s, c) => s + c.uyLuc / 10, 0) - out.diemNghich;
}

// Skip comprehension: fully mastered + perfect (×1.1) from the start.
export function masterPiece(n, id) {
  const grid = n.kinhMach;
  if (!grid) return;
  if (!Array.isArray(grid.daLinhNgo)) grid.daLinhNgo = [];
  if (!grid.daLinhNgo.includes(id)) grid.daLinhNgo.push(id);
  grid.mastery = { ...(grid.mastery || {}), [id]: 1 };
  grid.wornYears = { ...(grid.wornYears || {}), [id]: Math.max(PERFECT_WORN_YEARS, Number((grid.wornYears || {})[id]) || 0) };
}

// Place one copy of `id` (must be in the bag). Returns
//   { placed: true, already? } or { placed: false, reason: 'no_api' | 'no_room' | 'nghich' }.
// Never adds nghịch; ignores the realm requirement.
export function placeSafely(n, content, id) {
  const k = km();
  if (!k || typeof k.validPlacements !== 'function' || typeof k.tinhKinhMach !== 'function') return { placed: false, reason: 'no_api' };
  const grid = n.kinhMach;
  if (!grid || !Array.isArray(grid.manh)) return { placed: false, reason: 'no_api' };
  if (grid.manh.some((m) => m && m.item === id)) { masterPiece(n, id); return { placed: true, already: true }; }

  // The realm check is the only thing in itemPlaceError we want to skip: lift the realm while listing spots.
  const item = content.items.get(id);
  const realm = n.canhGioi;
  let spots = [];
  try {
    const need = typeof k.canhGioiDungManh === 'function' ? Number(k.canhGioiDungManh(item)) || 0 : 0;
    if ((Number(realm) || 0) < need) n.canhGioi = need;
    spots = k.validPlacements(n, content, id, ROTATIONS) || [];
  } finally {
    n.canhGioi = realm;
  }
  if (!spots.length) return { placed: false, reason: 'no_room' };

  const base = nghichOf(n, content);
  let best = null;
  let sawLive = false;
  for (const spot of spots) {
    grid.manh.push(spot);
    try {
      const out = k.tinhKinhMach(n, content);
      const mine = out.manh[out.manh.length - 1];
      if (mine && mine.thong) {
        sawLive = true;
        if ((Number(out.diemNghich) || 0) <= base) {
          const score = scoreOf(out);
          if (!best || score > best.score + 1e-9) best = { spot, score };
        }
      }
    } catch (e) { /* skip this spot */ }
    grid.manh.pop();
  }
  if (!best) return { placed: false, reason: sawLive ? 'nghich' : 'no_room' };
  grid.manh.push(best.spot);
  masterPiece(n, id);
  return { placed: true };
}

export const PLACE_REASON = Object.freeze({
  no_api: 'không đọc được kinh mạch',
  no_room: 'không còn chỗ thông vừa mảnh',
  nghich: 'mọi chỗ còn trống đều sinh nghịch',
});
