// =========================================================================
//  TRAINER - NGỰ LINH (familiars)
//  Game: nhanVat.familiars = [{ id, kind, template (an enemy id), realm, stage, exp, aptitude, element,
//  skills, traits, injury?, passives?, … }], petSlot / familiarSlots hold the ids taken into battle,
//  familiarBagLevel widens the familiar pouch. Kinds: thu (beast), linh_thu (spirit pet), trung
//  (insect), khoi_loi (puppet), thi (corpse), hon (soul). core/familiar/familiar.createFamiliar(env,
//  { template, kind, aptitude, uncapped }) builds one the game's way (skills, passives) and adds it.
// =========================================================================
import { env } from './env.js';
import { gameModule } from './helper.js';
import { GREAT_REALM, MINOR_REALM } from './enum.js';

const FAM = 'core/familiar/familiar';
const CAP = 'core/familiar/capacity';
export const KIND_LABEL = Object.freeze({
  linh_thu: 'Linh thú', thu: 'Yêu thú', trung: 'Linh trùng', khoi_loi: 'Khôi lỗi', thi: 'Luyện thi', hon: 'Âm hồn',
});
export const KINDS = Object.freeze(Object.keys(KIND_LABEL));

const fam = () => gameModule(FAM);
const call = (path, name, ...args) => {
  const m = gameModule(path);
  try { return m && typeof m[name] === 'function' ? m[name](...args) : undefined; } catch (e) { return undefined; }
};

// Highest aptitude the game knows (Thánh huyết / Thông thần).
export function maxAptitude() {
  return call(FAM, 'rollAptitude', { next: () => 0.999 }, 0, 99) || 6;
}
export const familiarsOf = (n) => (n && Array.isArray(n.familiars) ? n.familiars : []);
export const familiarName = (f) => call(FAM, 'familiarName', env.TT.content, f) || f.template;
export const rankLabel = (f) => call(FAM, 'familiarRankLabel', env.TT.content, f) || ('cảnh ' + f.realm);
export const aptitudeLabel = (f) => call(FAM, 'aptitudeLabel', f) || String(f.aptitude);
export const injuryText = (f) => (f.injury ? call(FAM, 'injuryName', f) || 'bị thương' : '');
export const bagText = (n) => {
  const used = call(CAP, 'familiarBagUsed', n);
  const max = call(CAP, 'familiarBagMax', n);
  return used === undefined || max === undefined ? '—' : used + '/' + max;
};

// Templates a familiar of `kind` can be made from (the game's own list: enemies marked ngu_linh).
export function templatesFor(kind) {
  const out = [];
  try {
    for (const e of env.TT.content.enemies.values()) {
      const kinds = (e.ngu_linh && e.ngu_linh.loai) || [];
      const ok = kinds.includes(kind) || (kind === 'linh_thu' && (e.tag || []).includes('linh_thu'));
      if (ok && e.muc !== 'boss') out.push(e);
    }
  } catch (e) { /* no content */ }
  return out.sort((a, b) => (b.canh_gioi || 0) - (a.canh_gioi || 0) || String(a.ten).localeCompare(String(b.ten)));
}

// ---- Mutations (inside actions) -------------------------------------------------
export function makeFamiliar(actEnv, kind, template) {
  const m = gameModule(FAM);
  if (!m || typeof m.createFamiliar !== 'function') return 'Không gọi được hàm tạo ngự linh của game.';
  if (!KINDS.includes(kind)) return 'Không có loại ngự linh này.';
  if (!templatesFor(kind).some((e) => e.id === template)) return 'Không có mẫu này cho loại ngự linh đã chọn.';
  const n = actEnv.run.nhanVat;
  const room = call(CAP, 'familiarBagRoom', n);
  if (room !== undefined && room <= 0) return 'Ngự linh đại đã đầy: bấm Nới rộng tối đa.';
  // createFamiliar caps the realm at the owner's; the aptitude is given, so no aptitude cap applies.
  m.createFamiliar(actEnv, { template, kind, aptitude: maxAptitude() });
  return '';
}

const find = (n, id) => familiarsOf(n).find((f) => f.id === id);

// Below the owner's realm and stage.
export const belowOwner = (f, n) => (f.realm ?? 0) < n.canhGioi || (f.realm === n.canhGioi && (f.stage ?? 0) < (n.tieuCanhGioi || 0));

// Best aptitude, the owner's realm, healed.
export function perfectFamiliar(n, id) {
  const f = find(n, id);
  if (!f) return 'Không có con này.';
  f.aptitude = maxAptitude();
  if (belowOwner(f, n)) {
    f.realm = n.canhGioi;
    f.stage = n.tieuCanhGioi || 0;
    f.exp = 0;
  }
  const m = fam();
  if (m && typeof m.setFamiliarInjury === 'function') m.setFamiliarInjury(f, 0); else delete f.injury;
  return '';
}

export function healAllFamiliars(n) {
  const m = fam();
  familiarsOf(n).forEach((f) => { if (m && typeof m.setFamiliarInjury === 'function') m.setFamiliarInjury(f, 0); else delete f.injury; });
  return '';
}

// familiarBagLevel counts the upgrades taken: the game adds table.slice(0, level), and its own upgrade
// stops at level === table.length.
export function widenFamiliarBag(n) {
  const table = call(CAP, 'table', 'bag');
  n.familiarBagLevel = Array.isArray(table) ? table.length : (n.familiarBagLevel || 0) + 1;
  return '';
}

// ---- Stats of one familiar --------------------------------------------------------
// Power = base(kind) × aptitude table × realm factor (core/familiar/familiar.familiarPower), so realm and
// aptitude matter most. Passives are [{ id, tier }] (tier 0..maxTier(id), core/familiar/passive), skill
// tiers live in skillTiers { skillId: 1..3 } (core/familiar/awaken), spirit pets (linh_thu) have bond 0..100.
// A familiar above its owner's realm costs more thần thức to take into battle (core/familiar/budget).
const PASSIVE = 'core/familiar/passive';
const AWAKEN = 'core/familiar/awaken';
// Familiars use the owner's realm scale (the game's 6 great realms, 4 stages each).
export const MAX_FAMILIAR_REALM = Object.keys(GREAT_REALM).length - 1;
export const MAX_FAMILIAR_STAGE = Object.keys(MINOR_REALM).length - 1;
export const MAX_SKILL_TIER = 3;
export const FAMILIAR_ELEMENTS = Object.freeze(['kim', 'moc', 'thuy', 'hoa', 'tho', 'loi', 'bang', 'phong', 'am', 'vo_sac']);

export const findFamiliar = (n, id) => familiarsOf(n).find((f) => f.id === id);
export const rankLabelAt = (f, realm, stage) => call(FAM, 'familiarRankLabel', env.TT.content, { ...f, realm, stage }) || ('cảnh ' + realm + '.' + stage);
export const skillName = (id) => { try { const d = env.TT.content.chieuDich.get(id); return (d && d.ten) || id; } catch (e) { return id; } };
export const skillTierOf = (f, id) => (f.skillTiers && f.skillTiers[id]) || 1;
export const passiveText = (x) => call(PASSIVE, 'passiveText', x) || x.id;
export const passiveTierName = (x) => call(PASSIVE, 'passiveTierName', x) || String(x.tier);
// The game's top tier for a passive, or null when it can't be read (never guess: tiers differ by passive).
const maxPassiveTier = (id) => { const t = call(PASSIVE, 'maxTier', id); return Number.isFinite(t) && t >= 0 ? t : null; };
const isBadPassive = (id) => !!call(PASSIVE, 'isBadPassive', id);
export const isPet = (f) => f.kind === 'linh_thu';

export function setFamiliarRealm(n, id, realm, stage) {
  const f = findFamiliar(n, id);
  if (!f) return 'Không có con này.';
  // Never cap below the owner: "Ngang chủ" must reach the owner's realm even past the table.
  const topRealm = Math.max(MAX_FAMILIAR_REALM, n.canhGioi || 0);
  const topStage = Math.max(MAX_FAMILIAR_STAGE, n.tieuCanhGioi || 0);
  f.realm = Math.max(0, Math.min(topRealm, Math.trunc(Number(realm) || 0)));
  f.stage = Math.max(0, Math.min(topStage, Math.trunc(Number(stage) || 0)));
  f.exp = 0;
  return '';
}

export function setFamiliarAptitude(n, id, aptitude) {
  const f = findFamiliar(n, id);
  if (!f) return 'Không có con này.';
  f.aptitude = Math.max(1, Math.min(maxAptitude(), Math.trunc(Number(aptitude) || 1)));
  return '';
}

export function setFamiliarElement(n, id, he) {
  const f = findFamiliar(n, id);
  if (!f) return 'Không có con này.';
  if (!FAMILIAR_ELEMENTS.includes(he)) return 'Hệ không hợp lệ.';
  f.element = he;
  return '';
}

// Drop bad passives and raise every other one to its top tier.
export function maxFamiliarPassives(n, id) {
  const f = findFamiliar(n, id);
  if (!f) return 'Không có con này.';
  const kept = (f.passives || []).filter((x) => !isBadPassive(x.id));
  const tops = kept.map((x) => maxPassiveTier(x.id));
  if (tops.some((t) => t === null)) return 'Không đọc được bậc thiên phú của game, chưa đổi gì.';
  f.passives = kept.map((x, i) => ({ ...x, tier: tops[i] }));
  if (!f.passives.length) delete f.passives;
  return '';
}

export function maxFamiliarSkills(n, id) {
  const f = findFamiliar(n, id);
  if (!f) return 'Không có con này.';
  const m = gameModule(AWAKEN);
  (f.skills || []).forEach((s) => {
    if (m && typeof m.setSkillTier === 'function') m.setSkillTier(f, s, MAX_SKILL_TIER);
    else (f.skillTiers || (f.skillTiers = {}))[s] = MAX_SKILL_TIER;
  });
  return '';
}

export function maxFamiliarBond(n, id) {
  const f = findFamiliar(n, id);
  if (!f) return 'Không có con này.';
  if (!isPet(f)) return 'Chỉ linh thú mới có gắn bó.';
  f.bond = 100;
  return '';
}
