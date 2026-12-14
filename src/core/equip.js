// =========================================================================
//  TRAINER - best item in every equipment slot (Trang bị), ranked like the game's own auto-equip.
//  Uses core/character/tui_do (oTrangBiCua = slot of an item, doTot = the game's goodness score) when the
//  game exposes it, and the same rules by hand otherwise. Bản mệnh is not a slot here: it needs the ritual.
// =========================================================================
import { gameModule, getBag } from './helper.js';
import { refineFire } from './fire.js';

export const SLOTS = Object.freeze([
  { o: 'tru_vat', ten: 'Trữ vật' }, { o: 'di_hoa', ten: 'Dị hỏa' }, { o: 'luyen_dan', ten: 'Đan lô' },
  { o: 'che_phu', ten: 'Phù bút' }, { o: 'luyen_bao', ten: 'Đỉnh' }, { o: 'tran_phap', ten: 'Trận bút' },
  { o: 'di_lai', ten: 'Phương tiện' },
]);

const tuiDo = () => gameModule('core/character/tui_do') || {};

function slotOf(content, id) {
  const m = tuiDo();
  if (typeof m.oTrangBiCua === 'function') return m.oTrangBiCua(content, id);
  const t = content.items.get(id);
  if (!t) return undefined;
  return t.tru_vat ? 'tru_vat' : t.di_hoa ? 'di_hoa' : t.di_lai ? 'di_lai' : t.dung_cu;
}

function score(n, content, id) {
  const m = tuiDo();
  if (typeof m.doTot === 'function') return m.doTot(n, content, id);
  const t = content.items.get(id) || {};
  return (t.tru_vat ?? 0) * 1e4 + (t.di_hoa ?? 0) * 100 + (t.di_lai ?? 0) * 1e3 + (t.pham_cap ?? 0);
}

// The game only uses a vehicle of the player's realm or lower.
const usable = (n, content, slot, id) => slot !== 'di_lai' || ((content.items.get(id) || {}).canh_gioi ?? 0) <= (n.canhGioi ?? 0);

export function bestForSlot(n, content, slot) {
  let best; let bestScore = -Infinity;
  for (const id of content.items.keys()) {
    if (slotOf(content, id) !== slot || !usable(n, content, slot, id)) continue;
    const s = score(n, content, id);
    if (s > bestScore) { best = id; bestScore = s; }
  }
  return best;
}

// Equip the best item in every slot that holds something worse (or nothing). The replaced item stays in the
// bag; a refined fire is never replaced. Returns [{ slot, id }] for the slots that changed.
export function equipBest(n, content) {
  const bag = getBag(n);
  const trangBi = n.trangBi && typeof n.trangBi === 'object' ? n.trangBi : (n.trangBi = {});
  const changed = [];
  for (const { o: slot } of SLOTS) {
    if (slot === 'di_hoa' && n.fire && n.fire.refined) continue;
    const id = bestForSlot(n, content, slot);
    if (!id) continue;
    const cur = trangBi[slot];
    if (cur === id && bag[id] > 0) continue;
    if (cur && bag[cur] > 0 && score(n, content, cur) >= score(n, content, id)) continue;
    if (slot === 'di_hoa') refineFire(n, id);
    else { if (!(bag[id] > 0)) bag[id] = 1; trangBi[slot] = id; }
    changed.push({ slot, id });
  }
  return changed;
}
