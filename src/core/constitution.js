// =========================================================================
//  TRAINER - CĂN CỐT (thể chất / constitution)
//  Game: nhanVat.theChat holds the full id ('the_chat.pham_the'); content.theChat is a Map by id.
//  The thể chất decides the kinh mạch template (khuon) and its dac_tinh / huyet_mach bonuses,
//  so changing it always rebuilds the grid (src/core/meridian.js rebuildGrid).
//  At birth the game itself lets the player pick linh căn grade + thể chất ("Căn cốt" unlocks at
//  the ferry: mo_khoa.chon_the_chat), only among those seen before and paid with gia_chon points.
// =========================================================================
import { env } from './env.js';
import { getElementLabel } from './spirit_root.js';

export const DEFAULT_CONSTITUTION = 'the_chat.pham_the';

function allDefs() {
  try {
    const map = env.TT?.content?.theChat;
    return map ? Array.from(map.values()) : [];
  } catch (e) {
    return [];
  }
}

export function getConstitutionDef(id) {
  try { return env.TT?.content?.theChat?.get(id) ?? null; } catch (e) { return null; }
}

export function getConstitutionLabel(id) {
  return getConstitutionDef(id)?.ten ?? (id ? String(id).replace(/^the_chat\./, '') : 'Chưa rõ');
}

export function describeConstitution(character) {
  return character?.theChat ? getConstitutionLabel(character.theChat) : 'Chưa rõ';
}

// Born constitutions (ti_le > 0 or a gia_chon price) rarest first, then bloodline ones (huyet_mach).
export function listConstitutions() {
  const defs = allDefs();
  const isBlood = (d) => !!d.huyet_mach;
  const rank = (d) => (d.id === DEFAULT_CONSTITUTION ? 1e9 : Number(d.ti_le) || 0);
  return {
    normal: defs.filter((d) => !isBlood(d)).sort((a, b) => rank(a) - rank(b) || (b.gia_chon || 0) - (a.gia_chon || 0)),
    bloodline: defs.filter(isBlood),
  };
}

// ---- Readable traits ---------------------------------------------------------
const TRAIT_LABEL = Object.freeze({
  khi_huyet: 'Khí huyết', toc_do: 'Tốc độ tu luyện', phan_phe: 'Phản phệ', ho_the: 'Hộ thể',
  ho_the_nguong: 'Ngưỡng hộ thể', ho_the_tran: 'Trần hộ thể', the_uy_luc: 'Uy lực thể tu',
  khang_hieu_ung: 'Kháng hiệu ứng', duoc_khang: 'Kháng thuốc', dan_tran: 'Trần đan dược',
  khang_doc: 'Kháng độc', kiem_uy_luc: 'Uy lực kiếm', kinh_lo_toi_da: 'Kinh lộ tối đa',
  hoan_my_khi_huyet: 'Khí huyết hoàn mỹ', tho_pham_nhan: 'Thọ phàm nhân', doc_uy_luc: 'Uy lực độc',
  doc_tang: 'Tầng độc', doc_duong: 'Dưỡng độc', doat_sinh: 'Đoạt sinh', than_am: 'Thân âm',
  power: 'Lực', hp: 'Sinh lực', agility: 'Thân pháp', spirit: 'Thần thức',
});

function fmt(key, v) {
  if (typeof v === 'boolean') return v ? (TRAIT_LABEL[key] || key) : '';
  if (typeof v !== 'number') return '';
  const pct = Math.abs(v) < 2 && !Number.isInteger(v);
  const num = pct ? Math.round(v * 100) + '%' : String(v);
  return (TRAIT_LABEL[key] || key) + ' ' + (v > 0 ? '+' : '') + num;
}

// "Khí huyết +30%, Uy lực Băng +25%, Ép ô Băng 30%" for a thể chất definition.
export function describeTraits(def) {
  if (!def) return '';
  const out = [];
  const add = (obj) => Object.entries(obj || {}).forEach(([k, v]) => {
    if (k === 'uy_luc_he' && v && typeof v === 'object') {
      Object.entries(v).forEach(([he, x]) => out.push('Uy lực ' + getElementLabel(he) + ' +' + Math.round(x * 100) + '%'));
    } else if (/^ep_/.test(k)) {
      out.push('Ép ô ' + getElementLabel(k.slice(3)) + ' ' + Math.round(v * 100) + '%');
    } else if (/^khang_/.test(k) && !TRAIT_LABEL[k]) {
      out.push('Kháng ' + getElementLabel(k.slice(6)) + ' +' + Math.round(v * 100) + '%');
    } else {
      const s = fmt(k, v);
      if (s) out.push(s);
    }
  });
  add(def.dac_tinh);
  if (def.huyet_mach) { add(def.huyet_mach.so_truong); add({ uy_luc_he: def.huyet_mach.uy_luc_he }); }
  return out.join(', ');
}
