// =========================================================================
//  TRAINER - Full concealment (issue #52)
//  Demonic aura (ma khí) = 100 × share of evil cells + tâm ma × 0.5 on the evil path, so it has no upper
//  bound, and liễm tức is only subtracted from it: no fixed an_tuc hides it all. A huge an_tuc is not an
//  option either: the stealth mini-game draws one pip per 5 liễm tức and would hang the page.
//  So the game's demonAura is wrapped: while a trainer concealment piece works on the grid, the aura is 0.
//  The pieces keep an_tuc 100, which covers the other direction (righteous aura, at most 100, in evil lands).
// =========================================================================
import { logRecord } from './env.js';
import { MA_PREFIX } from './items.js';

export const CONCEAL_PREFIX = MA_PREFIX + 'liem_tuc_';

// grid = the game's tinhKinhMach result; manh entries are empty or { item: <item definition>, thong }.
export function hidesAura(grid) {
  return !!(grid && Array.isArray(grid.manh)
    && grid.manh.some((m) => m && m.thong && m.item && String(m.item.id).startsWith(CONCEAL_PREFIX)));
}

// Boot phase only. demonAura(character, content, grid?): callers may leave the grid out.
export function patchDemonAura(tt, mod) {
  if (typeof mod.patch !== 'function') { logRecord('patchDemonAura: mod.patch is missing'); return false; }
  try {
    mod.patch('core/character/path', 'demonAura', (original) => (n, content, grid) => {
      const km = tt.src && tt.src['core/character/kinh_mach'];
      const g = grid || (km && km.tinhKinhMach ? km.tinhKinhMach(n, content) : undefined);
      return hidesAura(g) ? 0 : original(n, content, g);
    });
    return true;
  } catch (e) {
    // Renamed in a newer game: the rest of the trainer still works, the pieces fall back to +100.
    logRecord('patchDemonAura failed: ' + e);
    return false;
  }
}
