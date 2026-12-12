// =========================================================================
//  TRAINER - Ý CẢNH (intent)
//  Game: nhanVat.intentPoints = { [key]: points } (kim, moc, …, kiem, the, sat, tu_bi, dao, trong, am_khi,
//  ngu, vo_sac); nhanVat.mainIntent = the leading key. Tiers by points: 100 sơ hiện, 300 tiểu thành,
//  700 đại thành, 1500 viên mãn; three intents at viên mãn make the main one thông thần. An intent only
//  acts from a realm on (core/progress/intent.activeIntent), and at đại thành from a higher realm it
//  splits into two branches (core/progress/intentBranch: intentBranch[key] = 'a' | 'b').
// =========================================================================
import { env } from './env.js';
import { gameModule } from './helper.js';

const INTENT = 'core/progress/intent';
const BRANCH = 'core/progress/intentBranch';
export const INTENT_KEYS = Object.freeze(['kiem', 'the', 'sat', 'tu_bi', 'dao', 'trong', 'am_khi', 'ngu', 'kim', 'moc', 'thuy', 'hoa', 'tho', 'loi', 'bang', 'phong', 'am', 'vo_sac']);
export const TIER_POINTS = Object.freeze([0, 100, 300, 700, 1500]);
export const MAX_POINTS = TIER_POINTS[TIER_POINTS.length - 1];

const call = (path, name, ...args) => {
  const m = gameModule(path);
  try { return m && typeof m[name] === 'function' ? m[name](...args) : undefined; } catch (e) { return undefined; }
};

export const intentName = (key) => call(INTENT, 'intentName', key) || key;
export const tierName = (tier) => call(INTENT, 'intentTierName', tier) || String(tier);
export const tierOf = (points) => call(INTENT, 'intentTier', points) ?? TIER_POINTS.filter((p) => p > 0 && points >= p).length;
export const pointsOf = (n, key) => (n && n.intentPoints && n.intentPoints[key]) || 0;
export const activeIntent = (n) => (n ? call(INTENT, 'activeIntent', n) : undefined);
export const intentBuffText = (key, tier) => call(INTENT, 'intentBuffText', key, tier) || '';

// Lowest great realm at which the intent acts / branches (probed with a copy, so it follows the game).
let gates = null;
export function realmGates(n) {
  if (gates || !n) return gates || { active: 0, branch: 0 };
  const probe = JSON.parse(JSON.stringify(n));
  probe.intentPoints = { kiem: MAX_POINTS };
  probe.mainIntent = 'kiem';
  delete probe.intentBranch;
  let active = 99;
  let branch = 99;
  for (let cg = 0; cg <= 15; cg++) {
    probe.canhGioi = cg;
    if (active === 99 && activeIntent(probe)) active = cg;
    if (branch === 99 && call(BRANCH, 'pendingIntent', probe)) branch = cg;
  }
  gates = { active, branch };
  return gates;
}

// The main intent in words: "Kiếm ý · viên mãn".
export function describeIntent(n) {
  const a = activeIntent(n);
  if (a) return intentName(a.key) + ' · ' + tierName(a.tier);
  const main = n && n.mainIntent;
  return main ? intentName(main) + ' · chưa hiện' : 'Chưa có';
}

// The branch choice open for the main intent: [{ def, kind }] (both sides in def.a / def.b).
export function branchOptions(n) {
  const opts = call(BRANCH, 'intentBranchOptions', n, env.TT.content) || [];
  return opts;
}
export function currentBranch(n) {
  return call(BRANCH, 'intentBranchOf', n, env.TT.content);
}
// Branch definition for key (and familiar kind for ngu), ready or not.
export const branchDef = (key, kind) => call(BRANCH, 'intentBranchDef', env.TT.content, key, kind);

// ---- Mutations (inside actions) -------------------------------------------------
function settleMain(n) {
  const pts = n.intentPoints || {};
  const keep = n.mainIntent && (pts[n.mainIntent] || 0) > 0 ? n.mainIntent : undefined;
  n.mainIntent = call(INTENT, 'bestIntent', pts, keep) ?? keep;
  if (!n.mainIntent) delete n.mainIntent;
}

export function setIntentPoints(n, key, points) {
  if (!INTENT_KEYS.includes(key)) return 'Không có ý cảnh này.';
  const pts = n.intentPoints || (n.intentPoints = {});
  const v = Math.max(0, Math.min(MAX_POINTS, Number(points) || 0));
  if (v > 0) pts[key] = v; else delete pts[key];
  settleMain(n);
  return '';
}

export function setMainIntent(n, key) {
  if (!(pointsOf(n, key) > 0)) return 'Ý cảnh này chưa có điểm.';
  n.mainIntent = key;
  return '';
}

// Thông thần: the main intent and the two strongest others at viên mãn.
export function transcendIntent(n) {
  const pts = n.intentPoints || (n.intentPoints = {});
  const main = n.mainIntent && pts[n.mainIntent] > 0 ? n.mainIntent : 'kiem';
  const others = INTENT_KEYS.filter((k) => k !== main).sort((a, b) => (pts[b] || 0) - (pts[a] || 0)).slice(0, 2);
  [main, ...others].forEach((k) => { pts[k] = MAX_POINTS; });
  n.mainIntent = main;
  return '';
}

// Pick (or switch) the branch of intent key: side 'a' | 'b'. actEnv is the action env (the game logs it).
// The game only picks when no branch is set, so the old one is cleared first; if the new pick is refused,
// the old branch (and its kind) is put back.
export function chooseBranch(actEnv, key, side, kind) {
  const n = actEnv.run.nhanVat;
  const had = n.intentBranch && n.intentBranch[key];
  const hadKind = n.intentBranchKind && n.intentBranchKind[key];
  if (had && had === side && (!kind || kind === hadKind)) return '';
  if (had) call(BRANCH, 'clearIntentBranch', actEnv, key);
  const err = call(BRANCH, 'chooseIntentBranch', actEnv, key, side, kind);
  if (typeof err !== 'string' || !err) return '';
  if (had) {
    (n.intentBranch || (n.intentBranch = {}))[key] = had;
    if (hadKind !== undefined) (n.intentBranchKind || (n.intentBranchKind = {}))[key] = hadKind;
  }
  return err;
}
