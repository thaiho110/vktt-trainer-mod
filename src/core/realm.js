// =========================================================================
//  TRAINER - Set a realm + tu vi directly (issue #51)
//  The tu vi bar: core/kernel/realms.tuViCan(great, minor) is the amount that fills it.
//  The player's realm is more than two numbers, so going up runs the game's own steps:
//   - minor realm: addTuVi with a full bar and bottleneck (căn cốt / thần thức +1, meridian openings);
//   - great realm: dot_pha.thanhCong, the game's "breakthrough succeeded" (grade, kim đan, grid region,
//     titles, log line), without its requirements, chance or cost.
//  Going down has no game counterpart past one minor realm: drop what belongs to the lost realms and let
//  kinh_mach.syncGridShape close their grid regions (pieces on them go back to the bag).
// =========================================================================
import { GREAT_REALM, MINOR_REALM } from './enum.js';
import { gameModule, setNum } from './helper.js';
import { recalcGrid } from './meridian.js';

export const GREAT_LABELS = Object.values(GREAT_REALM);
export const MINOR_LABELS = Object.values(MINOR_REALM);
export const MAX_GREAT = GREAT_LABELS.length - 1;
export const MAX_MINOR = MINOR_LABELS.length - 1;

const within = (v, max) => Math.max(0, Math.min(max, Math.trunc(setNum(v))));
// A valid { great, minor }; a mortal (Phàm Nhân) has no minor realms.
export function clampRealm(great, minor) {
  const g = within(great, MAX_GREAT);
  return { great: g, minor: g === 0 ? 0 : within(minor, MAX_MINOR) };
}

// Tu vi that fills the bar at a realm; 0 if the game module is missing.
export function tuViNeed(great, minor) {
  const realms = gameModule('core/kernel/realms');
  try { return realms && typeof realms.tuViCan === 'function' ? setNum(realms.tuViCan(great, minor)) : 0; } catch (e) { return 0; }
}
export const tuViAt = (great, minor, percent) => Math.round(tuViNeed(great, minor) * Math.max(0, Math.min(100, setNum(percent))) / 100);
// How full the bar is, 0–100.
export function tuViPercent(p) {
  const need = p ? tuViNeed(p.canhGioi ?? 0, p.tieuCanhGioi ?? 0) : 0;
  return need > 0 ? Math.max(0, Math.min(100, Math.round(setNum(p.tuVi) / need * 100))) : 0;
}

// ---- The player ------------------------------------------------------------------
// Some thể chất give a mortal another lifespan (tho_pham_nhan), kept in thoNguyenThem until Luyện Khí.
function mortalLifespanShift(n, content) {
  const realms = gameModule('core/kernel/realms');
  const body = content && content.theChat && content.theChat.get(n.theChat);
  const own = body && body.dac_tinh && body.dac_tinh.tho_pham_nhan;
  return own && realms && realms.canhGioi ? own - realms.canhGioi(0).thoNguyen : 0;
}

// Why the player's realm can't be set ('' = fine). Reads only.
export function ownRealmError(run, content, great, minor) {
  const n = run && run.nhanVat;
  if (!n) return 'Chưa vào kiếp chơi.';
  if (run.tran) return 'Đang giao chiến: đánh xong rồi đổi cảnh giới.';
  const to = clampRealm(great, minor);
  const ch = gameModule('core/character/character');
  if (to.great < n.canhGioi && ch && typeof ch.thoNguyenToiDa === 'function') {
    const shift = to.great === 0 ? mortalLifespanShift(n, content) : 0;
    const max = ch.thoNguyenToiDa({ ...n, canhGioi: to.great, thoNguyenThem: setNum(n.thoNguyenThem) + shift });
    if (setNum(n.tuoi) >= max) {
      return `${Math.floor(n.tuoi)} tuổi đã vượt thọ nguyên ${GREAT_LABELS[to.great]} (${Math.floor(max)} năm): cộng thọ nguyên ở bảng Tài nguyên trước.`;
    }
  }
  return '';
}

// The breakthrough grade is 1 + spirit root + pills' dot_pha.pham − penalties ± 1 luck, capped at 3 (Hoàn Mỹ).
// Without pills it is mostly Hạ, the worst, for the rest of the life: grade it as if the best pills were taken
// (thanhCong only reads the list, the bag is not touched). 6 covers every penalty.
export function bestPills(content) {
  let best = null;
  let most = 0;
  for (const it of (content && content.items ? content.items.values() : [])) {
    const grade = setNum(it && it.dot_pha && it.dot_pha.pham);
    if (grade > most) { most = grade; best = it.id; }
  }
  return best ? Array(Math.ceil(6 / most)).fill(best) : [];
}

function raiseMinor(actEnv, n, target) {
  const ch = gameModule('core/character/character');
  while (n.tieuCanhGioi < target) {
    const before = n.tieuCanhGioi;
    n.tuVi = tuViNeed(n.canhGioi, before);
    n.binhCanh = setNum(ch.binhCanhThreshold(n));
    ch.addTuVi(actEnv, 0);
    if (n.tieuCanhGioi <= before) throw new Error('minor realm did not advance');
  }
}

function lowerGreat(actEnv, n, great) {
  if (great === 0) n.thoNguyenThem = setNum(n.thoNguyenThem) + mortalLifespanShift(n, actEnv.content);
  n.canhGioi = great;
  n.tieuCanhGioi = 0;
  n.peakStage = 0;
  n.peakCleared = undefined;
  if (!n.pendingEnlightenment) n.obstacle = undefined;
  // Breakthrough grades by realm (phamChat[2..5]); kim đan from Kết Đan, dị tượng from Nguyên Anh.
  if (n.phamChat && typeof n.phamChat === 'object') Object.keys(n.phamChat).forEach((k) => { if (Number(k) > great) delete n.phamChat[k]; });
  if (great < 3) delete n.kimDan;
  if (great < 4) delete n.diTuong;
  const km = gameModule('core/character/kinh_mach');
  if (km && typeof km.syncGridShape === 'function') km.syncGridShape(n, actEnv.content);
  recalcGrid(n, actEnv.content);
}

// Inside an action. percent = how full the tu vi bar is at the new realm. Returns '' or an error text.
export function setOwnRealm(actEnv, great, minor, percent = 0) {
  const run = actEnv && actEnv.run;
  const err = ownRealmError(run, actEnv && actEnv.content, great, minor);
  if (err) return err;
  const n = run.nhanVat;
  const to = clampRealm(great, minor);
  const from = { great: n.canhGioi, minor: n.tieuCanhGioi };
  const ch = gameModule('core/character/character');
  const dp = gameModule('core/progress/dot_pha');
  const missing = !ch || typeof ch.addTuVi !== 'function' || typeof ch.binhCanhThreshold !== 'function'
    || !dp || typeof dp.thanhCong !== 'function';
  if (missing && (to.great > from.great || (to.great === from.great && to.minor > from.minor))) {
    return 'Bản game này chưa hỗ trợ nâng cảnh giới trực tiếp.';
  }

  if (to.great < from.great) lowerGreat(actEnv, n, to.great);
  while (n.canhGioi < to.great) {
    const before = n.canhGioi;
    // Through the peak first, like real cultivation: its rewards count too.
    if (before > 0) raiseMinor(actEnv, n, MAX_MINOR);
    dp.thanhCong(actEnv, { dan: bestPills(actEnv.content) });
    if (n.canhGioi <= before) throw new Error('great realm did not advance');
  }
  if (n.tieuCanhGioi > to.minor) {
    // Remember the peak, as the game does: climbing back gives no second reward.
    n.peakStage = Math.max(setNum(n.peakStage), n.tieuCanhGioi);
    n.tieuCanhGioi = to.minor;
    n.peakCleared = undefined;
  } else if (n.tieuCanhGioi < to.minor) {
    if (missing) n.tieuCanhGioi = to.minor; else raiseMinor(actEnv, n, to.minor);
  }
  if (n.canhGioi !== from.great || n.tieuCanhGioi !== from.minor) n.binhCanh = 0;
  n.tuVi = tuViAt(n.canhGioi, n.tieuCanhGioi, percent);
  return '';
}
