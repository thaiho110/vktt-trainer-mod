// =========================================================================
//  TRAINER - NPC queries (run.npc)
// =========================================================================
import { setNum } from './helper.js';

export const RELATION_LABEL = Object.freeze({
  bang_huu: 'Bằng hữu', tri_ky: 'Tri kỷ', dao_lu: 'Đạo lữ', ket_duyen: 'Đạo lữ',
  ket_nghia: 'Kết nghĩa', su_phu: 'Sư phụ', de_tu: 'Đệ tử', consort: 'Đạo lữ',
});

// Same thresholds as the game's tenHaoCam.
export function affinityLabel(v) {
  v = setNum(v);
  if (v >= 60) return 'Thân thiết';
  if (v >= 20) return 'Có thiện cảm';
  if (v > -20) return 'Bình thường';
  if (v > -50) return 'Có hiềm khích';
  return 'Thù hằn';
}

const isKnown = (p) => p && p.song && !p.chuaGap;

// Ids of alive NPCs already met.
export function knownNpcIds(run) {
  if (!run || !run.npc) return [];
  return Object.keys(run.npc).filter((id) => isKnown(run.npc[id]));
}

// Ids of alive dao lu (spouses).
export function partnerIds(run) {
  if (!run || !run.npc) return [];
  return Object.keys(run.npc).filter((id) => {
    const p = run.npc[id];
    return p && p.song && p.danhPhan === 'dao_lu';
  });
}

// scope 'all' = every known NPC; otherwise family: dao lu + descendants + family.members.
export function lifespanTargetIds(run, scope) {
  if (!run || !run.npc) return [];
  if (scope === 'all') return knownNpcIds(run);
  const out = new Set();
  const add = (id) => { const p = run.npc[id]; if (p && p.song) out.add(id); };
  Object.keys(run.npc).forEach((id) => {
    const p = run.npc[id];
    if (p && p.song && (p.danhPhan === 'dao_lu' || p.parents || p.generation != null)) add(id);
  });
  if (run.family && Array.isArray(run.family.members)) run.family.members.forEach(add);
  return Array.from(out);
}
