// =========================================================================
//  TRAINER - Upper limits for everything the trainer adds.
//  Totals are clamped (not only the amount added), so a value that already overflowed in a save is
//  brought back the next time it is touched, or at once with the "Đưa về giới hạn" button.
//  Numbers past ~9e15 lose integer precision in JS and break the game's own formatting / math.
// =========================================================================
import { setNum } from './helper.js';

export const LIMITS = Object.freeze({
  linhThach: 999_999_999_999, // < 1.000 tỷ
  congHien: 99_999_999,
  thoNguyenThem: 100_000, // years added to lifespan
  chiSo: 999, // each trait (căn cốt, ngộ tính, ...)
  tucTue: 999, // cultivation multiplier ×1000 at most
  themNam: 10_000, // years of cultivation per click
  itemStack: 99_999, // per item in the bag
  npcLifespan: 100_000,
  haoCam: 100,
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
