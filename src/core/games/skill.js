// =========================================================================
//  SKILL GAMES: CÂU CÁ (fishing), VIỆC VẶT (chores), ĐÁM TRẺ (children's games).
//  These are played in real time inside the game's window, which then reports only the outcome to the
//  game: fishing { type: 'fishing_cast', outcome, clean }, chores { type: 'chore_finish', score, found? },
//  kite / shuttlecock { type: 'kids_result', score }. Auto mode reports the best outcome directly.
//  The turn-based children's games are played for real:
//   - ô ăn quan (data.oaq.st): the mancala search (mancala.js);
//   - trốn tìm (data.hide): every child's hiding spot is in the state; open those spots;
//   - bắn bi (data.marbles): the shot is simulated with the game's own physics for many aims.
// =========================================================================
import { gameModule } from '../helper.js';
import { SLICE_MS, clearMarkLayers, hasDom, markLayer, nextTick, now, svgEl } from '../minigame.js';
import { drawMancala, leadText, moveName, rankMoves as rankMancala } from './mancala.js';

const FISHING = 'core/encounter/quest_mode/fishing';
const CHORE = 'core/encounter/quest_mode/chore';
const KIDS = 'core/encounter/quest_mode/kids';
const MARBLES = 'core/encounter/quest_mode/kids/marbles';
const HIDE_BODY = 'hud/quest_mode/kids/HideSeekBody';

// ---- Câu cá ----------------------------------------------------------------------------------
export const CASTS = Object.freeze({ 1: '1 mẻ', 3: '3 mẻ', 6: '6 mẻ', 12: '12 mẻ' });
const fishTable = (q) => (q.params && Array.isArray(q.params.bang_ca) ? q.params.bang_ca : []);
// The fish on the line now, or null: no fish here, or the fish demon (which starts a fight).
const fishNow = (q) => fishTable(q)[q.data.fish] || null;
// The fish demon is on the line. The game's castOf gives nothing when there is no fish (fish -2), and a
// 'spirit' shadow for the demon (fish -1).
const demonNow = (q) => {
  const f = gameModule(FISHING);
  try {
    if (f && typeof f.castOf === 'function') { const c = f.castOf(q); return !!c && c.shadow === 'spirit'; }
  } catch (e) { /* fall through */ }
  return q.data.fish === -1;
};

export const fishing = {
  kind: 'fishing',
  title: 'Câu cá',
  modes: { off: 'Tắt', auto: 'Tự câu' },
  defaultMode: 'off',
  window: { side: '.qm-fish .qm-fish-info' },
  moveDelay: 700,
  options: [{ key: 'casts', label: 'Số mẻ tự câu mỗi lần ngồi', choices: CASTS, def: '6' }],
  available: () => !!gameModule(FISHING),
  key: (q) => q.data.cast + ':' + q.data.fish,
  myTurn: () => true,
  over: (q) => !fishNow(q),
  needsAnalysis: () => false,
  decide(q, goal, a, s) {
    if (goal !== 'auto' || !fishNow(q) || q.data.cast >= Number(s.casts || 6)) return null;
    return { type: 'fishing_cast', outcome: 'landed', clean: true };
  },
  status(q, a, mode) {
    const caught = (q.data.catches || []).filter((c) => c.kept).length;
    if (!fishNow(q)) return demonNow(q) ? 'Có vật lạ cắn câu: tự quyết định (Trainer không kéo hộ).' : 'Hết cá ở chỗ này.';
    if (mode !== 'auto') return 'Đã câu ' + q.data.cast + ' mẻ, giữ ' + caught + ' con.';
    return 'Tự câu: mỗi mẻ kéo trọn vẹn · đã câu ' + q.data.cast + ' mẻ, giữ ' + caught + ' con. Đủ số mẻ thì dừng, bấm Thu cần để về.';
  },
  info: (q) => [['Mẻ', String(q.data.cast)], ['Giữ', String((q.data.catches || []).filter((c) => c.kept).length) + ' con']],
  clear: clearMarkLayers,
};

// ---- Việc vặt ---------------------------------------------------------------------------------
// Three jobs hide a bonus the player can turn up while working; the game takes it with chore_finish
// ({ found }) and the job's event gives an item for it. Auto mode reports it like a careful player would.
export const CHORE_FIND = Object.freeze({ tru_sau: 'linh_thao', do_quang: 'quang_hiem', quet_kinh_cac: 'quyen_la' });
const FIND_NAME = Object.freeze({ linh_thao: 'gốc linh thảo dại', quang_hiem: 'khối quặng hiếm', quyen_la: 'quyển lạ ngoài mục lục' });
export const FINDS = Object.freeze({ 1: 'Có', 0: 'Không' });
const findOf = (q, s) => {
  if (q.data && q.data.found) return q.data.found;
  if (s && String(s.finds) === '0') return '';
  const f = CHORE_FIND[q.params && q.params.viec] || '';
  const c = gameModule(CHORE);
  return f && (!c || typeof c.validFind !== 'function' || c.validFind(f)) ? f : '';
};

export const chore = {
  kind: 'chore',
  title: 'Việc vặt',
  modes: { off: 'Tắt', auto: 'Làm hộ' },
  defaultMode: 'off',
  window: { side: '.qm-chore .qm-chore-side', after: '.qm-chore-info' },
  moveDelay: 800,
  available: () => !!gameModule(CHORE),
  key: (q) => String(q.data.pace ?? '') + ':' + q.moves,
  myTurn: () => true,
  over: () => false,
  needsAnalysis: () => false,
  options: [{ key: 'finds', label: 'Nhặt cả đồ hiếm (linh thảo dại, quặng hiếm, quyển lạ)', choices: FINDS, def: '1' }],
  decide(q, goal, a, s) {
    if (goal !== 'auto') return null;
    const found = findOf(q, s);
    return { type: 'chore_finish', score: 100, ...(found && { found }) };
  },
  status(q, a, mode) {
    const f = mode === 'auto' ? findOf(q, null) : CHORE_FIND[q.params && q.params.viec];
    const extra = f ? ', nhặt thêm ' + FIND_NAME[f] : '';
    return mode === 'auto' ? 'Làm hộ: xong việc với điểm tối đa' + extra + '.' : 'Chọn Làm hộ để xong việc ngay với điểm tối đa' + extra + '.';
  },
  clear: clearMarkLayers,
};

// ---- Đám trẻ ----------------------------------------------------------------------------------
const GAME_NAME = Object.freeze({ o_an_quan: 'Ô ăn quan', tron_tim: 'Trốn tìm', ban_bi: 'Bắn bi', da_cau: 'Đá cầu', tha_dieu: 'Thả diều' });
const finished = (q) => {
  const k = gameModule(KIDS);
  try { return !!(k && k.finishedKey && k.finishedKey(q)); } catch (e) { return false; }
};
const hideLeft = (h) => h.kids.filter((k) => !k.found);
// The map's own name for a hiding spot ("Gốc đa").
const spotName = (spot) => {
  const b = gameModule(HIDE_BODY);
  try { return b && b.spotName ? b.spotName(spot) : 'chỗ ' + (spot + 1); } catch (e) { return 'chỗ ' + (spot + 1); }
};

// Best shot for the player: try aims and strengths on a copy with the game's own physics
// (the shot is deterministic for a given state). Score: marbles knocked out, minus hitting the
// player's own marble out of the ring, never a breaking (over-strength) shot.
export async function bestShot(q, budgetMs = 1200) {
  const mb = gameModule(MARBLES);
  if (!mb || typeof mb.marblesShoot !== 'function') return null;
  const m = q.data.marbles;
  const safe = typeof mb.marblesSafe === 'function' ? mb.marblesSafe(q.data.realm) : 0.6;
  let best = null;
  const start = now();
  let slice = now();
  for (let step = 0; step < 6; step++) {
    const aims = best ? 24 : 180;
    for (let i = 0; i < aims; i++) {
      const ang = best ? best.ang + (i - aims / 2) * (Math.PI / 180) / (step + 1) : (i / aims) * Math.PI * 2;
      for (const f of [0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
        const power = Math.min(safe, 1) * f;
        const c = JSON.parse(JSON.stringify(m));
        let r;
        try { r = mb.marblesShoot(c, ang, power, q.data.realm, q.seed); } catch (e) { continue; }
        const score = r.eaten * 10 + (r.took ? 8 : 0) - r.broken * 50 - (r.cue === 'lost' ? 3 : 0) - (r.cue === 'ring' ? 1 : 0) - power;
        if (!best || score > best.score) best = { ang, power, score, eaten: r.eaten };
        if (now() - slice > SLICE_MS) { await nextTick(); slice = now(); }
      }
    }
    if (now() - start > budgetMs) break;
  }
  return best;
}

export const kids = {
  kind: 'kids',
  title: 'Đám trẻ',
  modes: { off: 'Tắt', hint: 'Gợi ý', win: 'Chơi thắng', lose: 'Nhường' },
  defaultMode: 'hint',
  window: { side: '.qm-kids .qm-kids-side' },
  moveDelay: 700,
  nudgeAfter: 6000,
  available: () => !!gameModule(KIDS),
  key(q) {
    const d = q.data;
    if (d.oaq) return 'oaq:' + d.oaq.st.ply + ':' + d.oaq.st.turn + ':' + d.oaq.st.b.join(',');
    if (d.hide) return 'hide:' + (d.hide.mode || '') + ':' + d.hide.left + ':' + d.hide.kids.map((k) => k.spot + (k.found ? 'f' : '')).join(',');
    if (d.marbles) return 'bi:' + d.marbles.seq + ':' + d.marbles.turn;
    return d.game + ':' + (d.started ? 's' : '');
  },
  myTurn(q) {
    const d = q.data;
    if (d.oaq) return d.oaq.st.turn === 0;
    if (d.marbles) return d.marbles.turn === 0;
    return true;
  },
  over(q) {
    const d = q.data;
    if (d.oaq) return !!d.oaq.st.over;
    if (d.marbles) return !!d.marbles.over;
    if (d.hide) return hideLeft(d.hide).length === 0 || d.hide.left <= 0;
    return finished(q);
  },
  needsAnalysis: () => true,
  async analyse(q) {
    const d = q.data;
    if (d.oaq) return rankMancala(d.oaq.st, 1500);
    if (d.marbles) return { shot: await bestShot(q) };
    return {};
  },
  decide(q, goal, a) {
    const d = q.data;
    if (goal === 'lose' && !d.oaq) return { type: 'kids_yield' };
    if (d.oaq) {
      if (!a || !a.moves || !a.moves.length) return null;
      const pick = goal === 'lose' ? a.moves[a.moves.length - 1] : a.moves[0];
      return { type: 'mancala_sow', cell: pick.cell, dir: pick.dir };
    }
    if (d.hide) {
      if (!d.hide.mode) return { type: 'hide_mode', mode: 'plain' };
      const kid = hideLeft(d.hide)[0];
      return kid ? { type: 'hide_open', spot: kid.spot } : null;
    }
    if (d.marbles) return a && a.shot ? { type: 'marbles_shoot', ang: a.shot.ang, power: a.shot.power } : null;
    if (d.game === 'da_cau' || d.game === 'tha_dieu') {
      const rec = (d.shuttle && d.shuttle.rec) || (d.kite && d.kite.rec) || 1;
      return d.started ? { type: 'kids_result', score: rec + 1 } : [{ type: 'kids_start' }, { type: 'kids_result', score: rec + 1 }];
    }
    return null;
  },
  nudge(q) {
    const d = q.data;
    if (d.oaq && d.oaq.st.turn !== 0) return { type: 'mancala_ai' };
    if (d.marbles && d.marbles.turn !== 0) return { type: 'marbles_ai' };
    return null;
  },
  status(q, a, mode) {
    const d = q.data;
    const name = GAME_NAME[d.game] || d.game;
    if (kids.over(q)) return name + ': xong. Bấm nút kết thúc để nhận kết quả.';
    if (mode === 'lose') return name + ': nhường bọn trẻ.';
    if (d.oaq) {
      if (d.oaq.st.turn !== 0) return name + ': chờ đối thủ · ' + leadText(d.oaq.st);
      if (!a || !a.moves) return name + ': đang tính…';
      return name + (mode === 'win' ? ': đang chơi hộ · ' : ': nên rải ' + moveName(a.moves[0]) + ' · ') + leadText(d.oaq.st);
    }
    if (d.hide) {
      const left = hideLeft(d.hide);
      return name + ': còn ' + left.length + ' đứa' + (mode === 'win' ? ', đang tìm hộ.' : ' (khoanh xanh trên bản đồ): ' + left.map((k) => spotName(k.spot)).join(', ') + '.');
    }
    if (d.marbles) {
      if (d.marbles.turn !== 0) return name + ': chờ đối thủ bắn.';
      if (!a || !a.shot) return name + ': đang ngắm…';
      return name + ': ' + (mode === 'win' ? 'đang bắn hộ' : 'cú tốt nhất') + ' bắn ra ' + a.shot.eaten + ' bi, góc ' + Math.round(((a.shot.ang * 180) / Math.PI + 360) % 360) + '°, lực ' + Math.round(a.shot.power * 100) + '%.';
    }
    return name + (mode === 'win' ? ': báo kết quả hơn kỷ lục.' : ': chọn Chơi thắng để vượt kỷ lục ngay.');
  },
  draw(q, a, again) {
    if (q.data.oaq && a && a.moves) drawMancala(a, again, '.qm-kids');
    if (q.data.hide && hasDom()) {
      // The map's spots are drawn in spot order (g.qm-kids-spot > circle).
      const svg = document.querySelector('.qm-kids-map svg');
      const spots = svg ? svg.querySelectorAll('g.qm-kids-spot > circle') : [];
      const layer = markLayer(svg, again);
      if (!layer) return;
      hideLeft(q.data.hide).forEach((k) => {
        const c = spots[k.spot];
        if (c) layer.append(svgEl('circle', { cx: c.getAttribute('cx'), cy: c.getAttribute('cy'), r: 30, fill: 'none', stroke: '#2f7a5c', 'stroke-width': 5, 'stroke-dasharray': '7 4' }));
      });
    }
  },
  clear: clearMarkLayers,
};

