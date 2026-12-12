// =========================================================================
//  TRAINER - HELPERS
// =========================================================================
import { env, logRecord } from './env.js';
import { GREAT_REALM, MINOR_REALM } from './enum.js';

// Return number; return d (default 0) if invalid.
export function setNum(v, d) {
  const n = Number(v);
  return isFinite(n) ? n : (d || 0);
}

// Internalization search helper (Strip Vietnamese diacritics and convert to lowercase).
export function setInternalizationPhrase(phrase) {
  phrase = String(phrase == null ? '' : phrase).toLowerCase();
  try { phrase = phrase.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
  return phrase.replace(/đ/g, 'd');
}

// Run a function safely, return undefined if error occurs.
export function runFunction(functionName, fn) {
  try { return fn(); } catch (e) { logRecord(`Error occurred while running function "${functionName}": ${e}`); return undefined; }
}

// ---- Enum <-> game id -------------------------------------------------------
export const enumId = (key) => key.toLowerCase();
export const enumIds = (enumObj) => Object.freeze(Object.keys(enumObj).map(enumId));
export const enumLabels = (enumObj) => Object.freeze(Object.fromEntries(
  Object.entries(enumObj).map(([key, label]) => [enumId(key), label])
));

const GREAT_REALM_LABELS = Object.values(GREAT_REALM);
const MINOR_REALM_LABELS = Object.values(MINOR_REALM);

// ---- Game access ------------------------------------------------------------
// Internal game module, e.g. gameModule('core/character/kinh_mach'); null if missing.
export function gameModule(path) {
  return (env.TT && env.TT.src && env.TT.src[path]) || null;
}

// Current run from live state (UI side); null outside a run.
export function getRun() {
  try { return env.TT.state().run || null; } catch (e) { return null; }
}

// Character from live state (UI side).
export function getLiveCharacter() {
  const run = getRun();
  return (run && run.nhanVat) || null;
}

// Character from an action handler's env (env.run.nhanVat); null if not found.
export function getCharacter(e) {
  if (!e || !e.run || !e.run.nhanVat) return null;
  return e.run.nhanVat;
}

// Ensure n.tuiDo is an object and return it.
export function getBag(n) {
  if (!n.tuiDo || typeof n.tuiDo !== 'object') n.tuiDo = {};
  return n.tuiDo;
}

export function getItemDef(id, content) {
  try { return (content || env.TT.content).items.get(id) || null; } catch (e) { return null; }
}

// All item definitions in game content as an array.
export function getAllItems() {
  try {
    const items = env.TT.content.items;
    return typeof items.values === 'function' ? Array.from(items.values()) : Object.values(items);
  } catch (e) { return []; }
}

// Bag capacity via the game's own sucChua; null if unavailable.
export function getCharacterStorage(n) {
  const td = gameModule('core/character/tui_do');
  try { return td && typeof td.sucChua === 'function' ? td.sucChua(n, env.TT.content) : null; } catch (e) { return null; }
}

export function getCurrentSpiritRoot(e) {
  const n = getCharacter(e);
  return n ? n.linhCan : null;
}

// Trainer cultivation multiplier: the game's final speed is base × (1 + nhanVat.tucTue).
export function getCultivationMultiplier(n) {
  return 1 + (n ? setNum(n.tucTue) : 0);
}

// Natural cultivation speed (tu vi / year) without the trainer multiplier; 0 if unavailable.
export function getCultivationSpeed(n, content) {
  const ch = gameModule('core/character/character');
  if (!n || !ch || typeof ch.tocDoTuLuyen !== 'function') return 0;
  try {
    const rate = setNum(ch.tocDoTuLuyen(n, content || env.TT.content));
    const natural = rate / getCultivationMultiplier(n);
    return natural > 0 ? natural : rate;
  } catch (e) { return 0; }
}

// "Trúc Cơ Trung Kỳ".
export function getRealmLabel(n) {
  if (!n) return '—';
  const great = GREAT_REALM_LABELS[n.canhGioi] || ('CG ' + n.canhGioi);
  return great + ' ' + (MINOR_REALM_LABELS[n.tieuCanhGioi] || '');
}

export const round = (v, digits = 2) => Math.round(v * 10 ** digits) / 10 ** digits;
export const formatNumber = (v) => setNum(v).toLocaleString('vi-VN');
// Short form for big numbers so they fit a panel row: 999.999 as is, then "1,23 triệu", "45,6 tỷ", "9.007,2 nghìn tỷ".
const COMPACT = new Intl.NumberFormat('vi-VN', { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 2, roundingMode: 'trunc', useGrouping: 'always' });
export const formatCompact = (v) => {
  const n = setNum(v);
  return Math.abs(n) < 1e6 ? n.toLocaleString('vi-VN') : COMPACT.format(n);
};
