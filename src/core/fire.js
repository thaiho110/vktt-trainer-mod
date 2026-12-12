// =========================================================================
//  TRAINER - DỊ HỎA (strange fire)
//  Game: a fire is an item (loai 'di_hoa', pham_cap = grade, he = elements, kieu_di_hoa = its combat
//  style). The fire in the body is nhanVat.fire = { id, refined: true, tier, exp, grade?, extraHe?,
//  extraStyle? } with the item kept in the bag (tuiDo[id] > 0) and trangBi.di_hoa = id; fire toxin is
//  nhanVat.fireToxin. The game refines a fire through a fight with its fire spirit (and backlash on a
//  loss); the trainer sets the same state directly. core/character/fire.describeFire gives the tier
//  cap and fit for a state.
// =========================================================================
import { env } from './env.js';
import { gameModule, getAllItems, getBag, getItemDef } from './helper.js';
import { getElementLabel } from './spirit_root.js';

const FIRE = 'core/character/fire';
export const MAX_FIRE_GRADE = 9;
// Elements a fire can take on (the game's own fires use these).
export const FIRE_ELEMENTS = Object.freeze(['hoa', 'kim', 'moc', 'thuy', 'tho', 'bang', 'loi', 'phong', 'am']);
const STYLE_LABEL = Object.freeze({
  burn: 'Thiêu đốt', cleanse: 'Tịnh hóa', soul: 'Đốt hồn', exorcise: 'Trừ tà', frost: 'Băng hỏa', breach: 'Phá giáp',
});
const FIT_LABEL = Object.freeze({ match: 'hợp thân', half: 'nửa hợp', clash: 'khắc thân', other: 'bình thường' });

export const styleLabel = (s) => STYLE_LABEL[s] || s || '';
export const elementsText = (he) => (he || []).map(getElementLabel).join(' + ');

// The game's fires, lowest grade first.
export function listFires() {
  return getAllItems().filter((i) => i && i.loai === 'di_hoa').sort((a, b) => (a.pham_cap || 0) - (b.pham_cap || 0) || String(a.ten).localeCompare(String(b.ten)));
}

// describeFire for the character's fire (refined or not): { item, grade, elements, cap, fit, tier } or null.
export function describeFire(n, content) {
  const f = gameModule(FIRE);
  if (!n || !n.fire || !f || typeof f.describeFire !== 'function') return null;
  try { return f.describeFire(n, content || env.TT.content, n.fire) || null; } catch (e) { return null; }
}

export function fireSummary(n) {
  if (!n || !n.fire) return 'Chưa có';
  const d = describeFire(n);
  if (!d) return String(n.fire.id);
  return d.item.ten + ' · phẩm ' + d.grade + ' · ' + elementsText(d.elements) + ' · bậc ' + d.tier + '/' + d.cap + ' · ' + (FIT_LABEL[d.fit] || d.fit);
}

// ---- Mutations (inside actions) -------------------------------------------------
// Put fire `id` in the body at tier 1, like a won refining fight (the previous fire goes away).
export function refineFire(n, id) {
  const def = getItemDef(id);
  if (!def || def.loai !== 'di_hoa') return 'Không có ngọn lửa này.';
  const bag = getBag(n);
  if (!(bag[id] > 0)) bag[id] = 1;
  n.fire = { id, refined: true, tier: 1, exp: 0 };
  (n.trangBi || (n.trangBi = {})).di_hoa = id;
  return '';
}

// Raise the fire to its tier cap.
export function maxFireTier(n, content) {
  const d = describeFire(n, content);
  if (!d) return 'Chưa có ngọn lửa nào nhập thân.';
  n.fire.tier = d.cap;
  n.fire.exp = 0;
  return '';
}

export function setFireGrade(n, grade, content) {
  const d = describeFire(n, content);
  if (!d) return 'Chưa có ngọn lửa nào nhập thân.';
  const g = Math.max(Number(d.item.pham_cap) || 1, Math.min(MAX_FIRE_GRADE, Math.round(Number(grade) || 0)));
  n.fire.grade = g;
  const after = describeFire(n, content);
  if (after && n.fire.tier > after.cap) n.fire.tier = after.cap;
  return '';
}

// Fuse a second element into a one-element fire (the game does it by devouring another fire).
// No element (or the fire's own) removes the second one. Either way the tier is kept within the new cap.
export function setFireExtraElement(n, he, content) {
  const d = describeFire(n, content);
  if (!d) return 'Chưa có ngọn lửa nào nhập thân.';
  if (he && !FIRE_ELEMENTS.includes(he)) return 'Hệ không hợp lệ.';
  const base = d.item.he && d.item.he.length ? d.item.he : ['hoa'];
  if (!he || base.includes(he)) {
    delete n.fire.extraHe;
    delete n.fire.extraStyle; // belongs to the fused element
  } else {
    if (base.length >= 2) return 'Ngọn này đã có hai hệ.';
    n.fire.extraHe = he;
  }
  const after = describeFire(n, content);
  if (after && n.fire.tier > after.cap) n.fire.tier = after.cap;
  return '';
}

export function clearFireToxin(n) { delete n.fireToxin; }

export function disperseFire(n) {
  if (!n.fire) return 'Chưa có ngọn lửa nào nhập thân.';
  delete n.fire;
  if (n.trangBi) delete n.trangBi.di_hoa;
  return '';
}
