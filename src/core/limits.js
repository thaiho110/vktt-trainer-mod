// =========================================================================
//  TRAINER - Upper bounds for what the trainer writes.
//  Amounts are free: the only bound is MAX = 1 triệu tỷ (1e15). JS stores whole numbers exactly up to
//  ~9e15, so the game still has room to add its own amounts on top. Past that numbers lose precision, and past ~1.8e308 they become Infinity, which breaks the game's maths
//  and save. Affinity keeps the game's own 0–100 scale. Totals are clamped (not only the amount added),
//  so a value that already broke in a save is fixed the next time it is touched, or at once with the
//  "Sửa số lỗi" button.
// =========================================================================
import { setNum } from './helper.js';

export const MAX = 1e15; // 1.000.000.000.000.000, ~1/9 of Number.MAX_SAFE_INTEGER

export const LIMITS = Object.freeze({
  linhThach: MAX,
  congHien: MAX,
  thoNguyenThem: MAX, // years added to lifespan
  chiSo: MAX, // each trait (căn cốt, ngộ tính, ...)
  // Cultivation multiplier - 1. The game multiplies its speed by (1 + tucTue) every tick, so MAX would
  // overflow at once; ×1 tỷ already fills any realm in one tick.
  tucTue: 1e9 - 1,
  themNam: MAX, // years of cultivation per click
  itemStack: MAX, // per item in the bag
  npcLifespan: MAX,
  haoCam: 100, // the game's scale
});

// Integer in [min, max]; non-numbers become min.
export function clamp(value, max, min = 0) {
  const n = Math.trunc(setNum(value, min));
  return Math.min(max, Math.max(min, n));
}

// current + delta, clamped to [0, max].
export function addClamped(current, delta, max) {
  return clamp(setNum(current) + setNum(delta), max);
}
