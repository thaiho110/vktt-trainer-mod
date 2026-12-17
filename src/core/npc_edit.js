// =========================================================================
//  TRAINER - NPC editing (run.npc[id])
//  An NPC has far fewer stats than the character: no chỉ số (traits), no kinh mạch. What it has:
//  canhGioi / tieuCanhGioi (realm; its combat strength comes from its enemy template at that realm),
//  tuVi (progress to the next breakthrough), phamChat (talent: pham < kha < thien_tai < thien_kieu,
//  speeds its yearly tu vi and breakthrough chance; 'vo' = no spirit root), spiritRoot { pham, he }
//  (same shape as the character's linhCan; the game rolls it lazily via core/combat/npcRoot), and for
//  children constitution (a thể chất id) used by inheritance. The player sees an NPC's realm through
//  p.seen { year, slot, canhGioi, tieuCanhGioi, via }, the last time they met.
// =========================================================================
import { gameModule } from './helper.js';
import { GREAT_LABELS, MINOR_LABELS, clampRealm, tuViAt } from './realm.js';
import { resolveElements, getSpiritRootLabel, getElementLabel } from './spirit_root.js';
import { getConstitutionLabel, getConstitutionDef } from './constitution.js';
import { RELATION_LABEL, knownNpcIds, lifespanTargetIds } from './npc.js';

export const TALENTS = Object.freeze(['pham', 'kha', 'thien_tai', 'thien_kieu']);
export const TALENT_LABEL = Object.freeze({
  vo: 'không linh căn', pham: 'tư chất thường', kha: 'tư chất khá', thien_tai: 'thiên tài', thien_kieu: 'thiên kiêu',
});

// Friends: the game's own test (core/character/npc.laBan: bằng hữu, tri kỷ, kết nghĩa, đạo lữ).
const FRIEND_RELATIONS = ['bang_huu', 'tri_ky', 'ket_nghia', 'dao_lu'];
function isFriend(p) {
  const m = gameModule('core/character/npc');
  try { if (m && typeof m.laBan === 'function') return !!m.laBan(p); } catch (e) { /* fall back */ }
  return FRIEND_RELATIONS.includes(p.danhPhan);
}

// Everyone alive the player has met can be edited, each in one group (issue #51):
// 'giaDinh' (đạo lữ, con cháu, gia đình) | 'banBe' (bằng hữu, tri kỷ, kết nghĩa) | 'deTu' | 'doiThu' |
// 'keThu' (kẻ thù, tử thù) | 'nguoiQuen' (everyone else met, sư phụ included).
const GROUP_OF_RELATION = Object.freeze({ de_tu: 'deTu', doi_thu: 'doiThu', ke_thu: 'keThu', tu_thu: 'keThu' });
const groupOf = (p) => GROUP_OF_RELATION[p.danhPhan] || (isFriend(p) ? 'banBe' : 'nguoiQuen');
export function npcIds(run, scope) {
  const family = lifespanTargetIds(run, 'giaDinh');
  if (scope === 'giaDinh') return family;
  const fam = new Set(family);
  return knownNpcIds(run).filter((id) => !fam.has(id) && groupOf(run.npc[id]) === scope);
}

// Groups the "raise everyone" button works on: not the player's rivals and enemies.
export const canRaiseGroup = (scope) => scope !== 'doiThu' && scope !== 'keThu';

export const editableNpc = (run, id) => knownNpcIds(run).includes(id) || lifespanTargetIds(run, 'giaDinh').includes(id);

export const realmText = (p) => (GREAT_LABELS[p.canhGioi] || 'CG ' + p.canhGioi) + ' ' + (MINOR_LABELS[p.tieuCanhGioi] || '');
const MORE_RELATIONS = Object.freeze({ quen_biet: 'Quen biết', con: 'Con', chau: 'Cháu', doi_thu: 'Đối thủ', ke_thu: 'Kẻ thù', tu_thu: 'Tử thù' });
export const relationText = (p) => (p.danhPhan ? RELATION_LABEL[p.danhPhan] || MORE_RELATIONS[p.danhPhan] || p.danhPhan : '');
export const rootText = (p) => {
  const r = p.spiritRoot;
  if (!r || !r.pham) return 'chưa rõ';
  const he = (r.he || []).map(getElementLabel).join(', ');
  return getSpiritRootLabel(r.pham) + (he ? ' (' + he + ')' : '');
};
export const constitutionText = (p) => (p.constitution ? getConstitutionLabel(p.constitution) : '—');

// ---- Mutations (inside actions) -------------------------------------------------
const alive = (run, id) => {
  const p = run && run.npc && run.npc[id];
  return p && p.song && editableNpc(run, id) ? p : null;
};

// percent = how full the tu vi bar is at that realm. A full bar makes the NPC advance on its next year.
export function setNpcRealm(run, id, great, minor, percent = 0) {
  const p = alive(run, id);
  if (!p) return 'Không tìm thấy người này.';
  const { great: g, minor: m } = clampRealm(great, minor);
  p.canhGioi = g;
  p.tieuCanhGioi = m;
  p.tuVi = tuViAt(g, m, percent);
  // The game shows an NPC's realm as last seen (p.seen): refresh it, or the change stays hidden.
  if (p.seen && typeof p.seen === 'object') p.seen = { ...p.seen, canhGioi: g, tieuCanhGioi: m, year: run.nam ?? p.seen.year };
  return '';
}

// No spirit root ('vo'): the game never cultivates such an NPC, so talent stays 'vo' until a root is set.
export const hasNoRoot = (p) => p.phamChat === 'vo' || (p.spiritRoot && p.spiritRoot.pham === 'vo');

export function setNpcTalent(run, id, talent) {
  const p = alive(run, id);
  if (!p) return 'Không tìm thấy người này.';
  if (!TALENTS.includes(talent)) return 'Tư chất không hợp lệ.';
  if (hasNoRoot(p)) return 'Người này không có linh căn: hãy đặt linh căn trước.';
  p.phamChat = talent;
  return '';
}

export function setNpcRoot(run, id, pham, he) {
  const p = alive(run, id);
  if (!p) return 'Không tìm thấy người này.';
  const res = resolveElements(pham, he);
  if (res.error) return res.error;
  p.spiritRoot = { pham, he: res.he };
  // Without a spirit root an NPC cannot cultivate ('vo'); with one it needs a real talent.
  if (pham === 'vo') p.phamChat = 'vo';
  else if (!TALENTS.includes(p.phamChat)) p.phamChat = 'pham';
  return '';
}

export function setNpcConstitution(run, id, theChat) {
  const p = alive(run, id);
  if (!p) return 'Không tìm thấy người này.';
  if (!getConstitutionDef(theChat)) return 'Không có thể chất này.';
  p.constitution = theChat;
  return '';
}

// Who the group button changes: everyone in the scope who has a spirit root.
export const groupTargets = (run, scope) => npcIds(run, scope).filter((id) => !hasNoRoot(run.npc[id]));

// The error a setter would give, without changing the live state: it runs on a copy of that NPC.
// apply(runCopy) → '' or an error text.
export function npcEditError(run, id, apply) {
  if (!run || !run.npc || !run.npc[id]) return 'Không tìm thấy người này.';
  const copy = { ...run, npc: { ...run.npc, [id]: JSON.parse(JSON.stringify(run.npc[id])) } };
  try { return apply(copy) || ''; } catch (e) { return String(e); }
}
