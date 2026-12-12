// =========================================================================
//  TRAINER - SPIRIT ROOT (Linh Căn) & ELEMENTS
// =========================================================================
import { env } from './env.js';
import { FIVE_ELEMENTS, MUTATION_TYPES, OTHER_ELEMENTS, SPIRIT_ROOT } from './enum.js';
import { enumIds, enumLabels } from './helper.js';

// Game ids, e.g. ['kim', 'moc', 'thuy', 'hoa', 'tho'].
export const FIVE_ELEMENT_IDS = enumIds(FIVE_ELEMENTS);
export const MUTATION_IDS = enumIds(MUTATION_TYPES);
// Best first, the order the UI lists them in.
export const SPIRIT_ROOT_IDS = Object.freeze(enumIds(SPIRIT_ROOT).slice().reverse());

// Game id -> display name for every element, root and item-only alike.
const ELEMENT_LABEL = enumLabels({ ...FIVE_ELEMENTS, ...MUTATION_TYPES, ...OTHER_ELEMENTS });

// Spirit root definition from game content ({ ten, toc_do, mo_ta, so_he, ... }); null if unavailable.
export function getSpiritRootDef(id) {
  try {
    return env.TT?.content?.linhCan?.get('linh_can.' + id) ?? null;
  } catch (e) {
    return null;
  }
}

export function getElementLabel(id) {
  return ELEMENT_LABEL[id] ?? id;
}

// Name from game content, then the enum label, then the raw id.
export function getSpiritRootLabel(id) {
  return getSpiritRootDef(id)?.ten ?? SPIRIT_ROOT[String(id).toUpperCase()] ?? id;
}

// "Thiên Linh Căn (Hỏa)" for a character; 'Chưa rõ' when it has no linh căn.
export function describeSpiritRoot(character) {
  const root = character?.linhCan;
  if (!root) return 'Chưa rõ';
  const elements = (root.he || []).map(getElementLabel).join(' – ');
  return getSpiritRootLabel(root.pham) + (elements ? ` (${elements})` : '');
}

// ---- Element relations (same tables as the game's core/character/kinh_mach) ------------
const BASE_OF = Object.freeze({ loi: 'moc', phong: 'moc', bang: 'thuy', am: 'thuy' }); // HE_GOC
const SINH = Object.freeze({ moc: 'hoa', hoa: 'tho', tho: 'kim', kim: 'thuy', thuy: 'moc' });

// Base element of a mutant element (loi -> moc); itself otherwise.
export const baseElement = (e) => BASE_OF[e] || e;

// Does the element list hold a tương sinh pair? (the game gives such a piece ×1.1)
export function hasSinhPair(he) {
  return he.some((a) => he.some((b) => a !== 'vo_sac' && b !== 'vo_sac' && SINH[baseElement(a)] === baseElement(b)));
}

// Elements the game can roll / draw on the grid for a quality: Biến dị only mutants, Vô none,
// the rest only the 5 base elements (a mutant in a Song / Tạp root gets no grid cells at all).
export function allowedElements(pham) {
  if (pham === 'vo') return [];
  if (pham === 'bien_di') return MUTATION_IDS.slice();
  return FIVE_ELEMENT_IDS.slice();
}

// [min, max] number of elements a quality needs, from content.so_he with sane fallbacks.
export function getElementCountRange(id) {
  if (id === 'vo') return [0, 0];
  if (id === 'ngu_hanh') return [5, 5];
  if (id === 'bien_di') return [1, 1];
  const soHe = getSpiritRootDef(id)?.so_he;
  return Array.isArray(soHe) ? [soHe[0], soHe[1] ?? soHe[0]] : [1, 5];
}

// Elements to apply for a quality from the player's picks: { he } or { error } (Vietnamese text).
export function resolveElements(pham, picked) {
  if (pham === 'vo') return { he: [] };
  if (pham === 'ngu_hanh') return { he: FIVE_ELEMENT_IDS.slice() };
  const allowed = allowedElements(pham);
  const he = Array.from(new Set(picked || [])).filter((e) => allowed.includes(e));
  const [min, max] = getElementCountRange(pham);
  if (he.length < min || he.length > max) {
    const n = min === max ? String(min) : min + '–' + max;
    return { error: 'Cần chọn ' + n + ' hệ cho ' + getSpiritRootLabel(pham) + '.' };
  }
  return { he };
}
