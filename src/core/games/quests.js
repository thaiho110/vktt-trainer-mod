// =========================================================================
//  QUEST GAMES: TRUY TUNG (tracking), TIỀM HÀNH (stealth), ĐIỀU TRA (inquiry), TRANH ĐOẠT (race).
//  Classic kinds: the state is the questMode object itself, and it holds the answer:
//  - tracking: route[] of nodes with arrive[] / leave[] times (the target's whole plan), clock, me.
//  - stealth: stations (params.tram), the hidden rolls[] that add to each pass's exposure.
//  - inquiry: persons[] with role 'killer' and its motives[] (real first).
//  - race: everything, and the dice are seeded by seed|step, so a copy plays out exactly like the game.
//  The plans below are found by playing the game's own act functions on copies of the state.
// =========================================================================
import { gameModule } from '../helper.js';
import { SLICE_MS, clearMarkLayers, hasDom, markLayer, nextTick, now, svgEl } from '../minigame.js';

const TRACKING = 'core/encounter/quest_mode/tracking';
const STEALTH = 'core/encounter/quest_mode/stealth';
const INQUIRY = 'core/encounter/quest_mode/inquiry';
const RACE = 'core/encounter/quest_mode/race';

const GOOD = '#2f7a5c';
const BAD = '#b3322a';
const GOLD = '#9a7322';

const copy = (q) => JSON.parse(JSON.stringify(q));
// Interp / varOf stand-ins for the game's text context: only the end screens use them.
const CTX = Object.freeze({ interp: (s) => String(s ?? ''), varOf: (s) => String(s ?? ''), personOf: () => undefined });
// Strip the game's {placeholder} templates from a name when the real text is not at hand.
const plain = (s) => String(s ?? '').replace(/[{}]/g, '');
const fmtDays = (d) => String(Math.round(d * 10) / 10).replace('.', ',');

// ---- Truy tung ---------------------------------------------------------------------------------
// End keys: hang_o = reach the lair after the target settled (loot, no fight); chan_dau = cut it off on
// the road (a fight with the upper hand); duoi_kip = catch it resting (a fight); mat_dau = lost it.
export const TRACK_GOAL = Object.freeze({ hang_o: 'Tới hang ổ (lấy đồ, không đánh)', chan_dau: 'Chặn đầu (đánh, có ưu thế)' });
const TRACK_RANK = { hang_o: 3, chan_dau: 2, duoi_kip: 1 };
const WAIT = { type: 'wait' };

// Cheapest plan (fewest days) to each ending: { [endKey]: { actions, days } }. Dijkstra on (node, clock).
export function trackingPlans(q) {
  const t = gameModule(TRACKING);
  if (!t || typeof t.actTrackingRaw !== 'function' || typeof t.neighbors !== 'function') return null;
  const found = {};
  const seen = new Set();
  const open = [{ st: copy(q), actions: [], moves: 0 }];
  let guard = 0;
  while (open.length && guard++ < 4000) {
    open.sort((a, b) => a.st.clock - b.st.clock || a.moves - b.moves); // same day: fewer moves (waits are clearer)
    const { st, actions, moves } = open.shift();
    const id = st.me + ':' + st.clock;
    if (seen.has(id)) continue;
    seen.add(id);
    const steps = [...t.neighbors(st, st.me).map((n) => ({ type: 'move', to: n.to })), WAIT];
    for (const act of steps) {
      const next = copy(st);
      let r;
      try { r = t.actTrackingRaw(next, act); } catch (e) { continue; }
      if (!r || r.error) continue;
      const path = [...actions, act];
      if (r.end) {
        const k = r.end.key;
        if (!found[k] || found[k].days > next.days) found[k] = { actions: path, days: next.days };
        continue;
      }
      open.push({ st: next, actions: path, moves: moves + (act.type === 'move' ? 1 : 0) });
    }
  }
  return found;
}

// Where the target is now (node id).
const targetNode = (q) => {
  const t = gameModule(TRACKING);
  try { return t && typeof t.targetNode === 'function' ? t.targetNode(q) : undefined; } catch (e) { return undefined; }
};

function pickTrackPlan(plans, goal) {
  if (!plans) return null;
  if (plans[goal]) return { key: goal, ...plans[goal] };
  const keys = Object.keys(plans).filter((k) => TRACK_RANK[k]).sort((a, b) => TRACK_RANK[b] - TRACK_RANK[a]);
  return keys.length ? { key: keys[0], ...plans[keys[0]] } : null;
}

// Node centres on the map, read from the game's edge lines (they follow q.edges in order).
function trackPoints(svg, q) {
  const lines = svg ? svg.querySelectorAll(':scope > line') : [];
  if (lines.length !== q.edges.length) return null;
  const pts = {};
  q.edges.forEach((e, i) => {
    const l = lines[i];
    pts[e.a] = [Number(l.getAttribute('x1')), Number(l.getAttribute('y1'))];
    pts[e.b] = [Number(l.getAttribute('x2')), Number(l.getAttribute('y2'))];
  });
  return pts;
}

const END_TEXT = { hang_o: 'tới hang ổ, lấy đồ không phải đánh', chan_dau: 'chặn đầu, phải đánh (có ưu thế)', duoi_kip: 'bắt kịp lúc nó nghỉ, phải đánh' };

export const tracking = {
  kind: 'tracking',
  title: 'Truy tung',
  classic: true,
  modes: { off: 'Tắt', reveal: 'Lộ dấu', auto: 'Tự truy' },
  defaultMode: 'reveal',
  window: { side: '.qm-tracking .qm-side', after: '.qm-box' },
  moveDelay: 600,
  options: [{ key: 'goal', label: 'Đích khi tự truy', choices: TRACK_GOAL, def: 'hang_o' }],
  available: () => !!gameModule(TRACKING),
  key: (q) => q.clock + ':' + q.me + ':' + q.scansLeft,
  myTurn: () => true,
  over: (q) => q.days > (q.params.han ?? 99),
  needsAnalysis: () => true,
  analyse: async (q, s) => {
    const plans = trackingPlans(q);
    return { plans, plan: pickTrackPlan(plans, (s && s.goal) || 'hang_o'), target: targetNode(q) };
  },
  decide: (q, goal, a) => (a && a.plan && a.plan.actions.length ? a.plan.actions[0] : null),
  status(q, a, mode) {
    if (!a) return 'Đang tính…';
    const lair = q.route[q.route.length - 1];
    const where = (id) => plain((q.nodes[id] || {}).name);
    const head = 'Hắn đang ở ' + (a.target !== undefined ? where(a.target) : '?') + ', hang ổ: ' + where(lair) + '.';
    if (!a.plan) return head + ' Không còn cách nào bắt kịp trước hạn.';
    const tail = ' Kế hoạch: ' + END_TEXT[a.plan.key] + ', còn ' + fmtDays(a.plan.days - q.days) + ' ngày (' + a.plan.actions.length + ' bước).';
    return (mode === 'auto' ? 'Đang tự truy. ' : 'Đường vàng là lối hắn đi, đường xanh là kế hoạch. ') + head + tail;
  },
  info(q, a) {
    return [['Ngày', fmtDays(q.days) + '/' + (q.params.han ?? '?')], ['Hang ổ', plain((q.nodes[q.route[q.route.length - 1]] || {}).name)]];
  },
  draw(q, a, again) {
    if (!hasDom() || !a) return;
    const svg = document.querySelector('.qm-tracking .qm-map svg');
    const pts = trackPoints(svg, q);
    // The map is laid out again when the window resizes: redraw when the node positions move.
    const layer = pts && markLayer(svg, again, JSON.stringify(pts));
    if (!layer) return;
    const line = (ids, color, dash, w) => layer.append(svgEl('polyline', { points: ids.map((i) => pts[i].join(',')).join(' '), fill: 'none', stroke: color, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0.85, ...(dash && { 'stroke-dasharray': dash }) }));
    line(q.route, GOLD, '10 8', 6);
    if (a.plan) {
      const walk = [q.me];
      a.plan.actions.forEach((s) => { if (s.type === 'move') walk.push(s.to); });
      if (walk.length > 1) line(walk, GOOD, '2 12', 7);
    }
    const lair = pts[q.route[q.route.length - 1]];
    layer.append(svgEl('circle', { cx: lair[0], cy: lair[1], r: 30, fill: 'none', stroke: GOLD, 'stroke-width': 5 }));
    if (a.target !== undefined && pts[a.target]) {
      const [x, y] = pts[a.target];
      layer.append(svgEl('circle', { cx: x, cy: y, r: 24, fill: 'none', stroke: BAD, 'stroke-width': 5, 'stroke-dasharray': '6 5' }));
    }
  },
  clear: clearMarkLayers,
};

// ---- Tiềm hành ---------------------------------------------------------------------------------
// Every pass adds exposure = eyes + scan + a hidden roll per station (rolls[]), all known here, so the
// whole run is tried: way in × each station's (path, hold breath, chest). Best: unseen (vo_hinh), then
// the most chests, then the fewest days.
const PREP_WAIT = { now: 'vào ngay', night: 'chờ đêm', shift: 'đợi đổi gác' };
const PATH_NAME = { sneak: 'Lách bóng', wait: 'Chờ sơ hở' };

function stealthSteps(st) {
  if (st.phase === 'prep') {
    return [[0, 'now'], [0, 'night'], [0, 'shift'], [1, 'now'], [1, 'night']].map(([entry, wait]) => ({ type: 'prep', entry, wait }));
  }
  if (st.phase !== 'station') return [];
  const tram = st.params.tram[st.idx] || {};
  const scan = (tram.tran_nhan ? 1 : 0) + (tram.truong_lao ? 1 : 0) > 0;
  const chest = !!tram.ruong && !st.chestTaken[st.idx];
  const out = [];
  for (const path of ['sneak', 'wait']) {
    for (const breath of scan && st.breath > 0 ? [false, true] : [false]) {
      for (const c of chest ? [false, true] : [false]) out.push({ type: 'pass', path, breath, chest: c });
    }
  }
  return out;
}

// Each simulated pass is counted against STEALTH_BUDGET; the search yields every SLICE_MS so a long run
// (many stations, chests, scans) never freezes the tab. Hitting the budget marks the plan `partial`.
const STEALTH_BUDGET = 200000;

export async function stealthPlan(q) {
  const m = gameModule(STEALTH);
  if (!m || typeof m.actStealth !== 'function') return null;
  let best = null;
  let work = 0;
  let partial = false;
  let sliceAt = now();
  const walk = async (st, actions) => {
    for (const act of stealthSteps(st)) {
      if (work++ > STEALTH_BUDGET) { partial = true; return; }
      if (now() - sliceAt > SLICE_MS) { await nextTick(); sliceAt = now(); }
      const next = copy(st);
      let r;
      try { r = m.actStealth(next, act); } catch (e) { continue; }
      if (!r || r.error) continue;
      const line = [...actions, act];
      if (r.end || next.phase === 'caught') {
        const clean = r.end && r.end.key === 'vo_hinh';
        const score = (clean ? 1000 : r.end && r.end.key === 'bi_lo' ? 500 : 0) + next.chests * 10 - next.days;
        if (!best || score > best.score) best = { score, actions: line, end: r.end ? r.end.key : 'caught', chests: next.chests, days: next.days, maxExposure: next.maxExposure };
        continue;
      }
      await walk(next, line);
    }
  };
  await walk(copy(q), []);
  return best && { ...best, partial };
}

// Auto play only follows a plan that reaches the end unseen or merely spotted; a plan that ends in
// capture stays a hint.
const STEALTH_AUTO = new Set(['vo_hinh', 'bi_lo']);

const stealthStepText = (q, act) => {
  if (act.type === 'prep') return ((q.params.loi_vao || [])[act.entry] || (act.entry ? 'Lối sau' : 'Lối chính')) + ', ' + PREP_WAIT[act.wait];
  return PATH_NAME[act.path] + (act.breath ? ' + Nín khí' : '') + (act.chest ? ' + Ghé rương' : '');
};

export const stealth = {
  kind: 'stealth',
  title: 'Tiềm hành',
  classic: true,
  modes: { off: 'Tắt', reveal: 'Chỉ cách', auto: 'Tự lẻn' },
  defaultMode: 'reveal',
  window: { side: '.qm-stealth .qm-side', after: '.qm-stations' },
  moveDelay: 700,
  available: () => !!gameModule(STEALTH),
  key: (q) => q.phase + ':' + q.idx + ':' + q.days + ':' + q.exposure,
  myTurn: (q) => q.phase === 'prep' || q.phase === 'station',
  over: (q) => q.phase === 'caught',
  needsAnalysis: () => true,
  analyse: async (q) => ({ plan: await stealthPlan(q) }),
  decide: (q, goal, a) => (a && a.plan && a.plan.actions.length && STEALTH_AUTO.has(a.plan.end) ? a.plan.actions[0] : null),
  status(q, a, mode) {
    if (q.phase === 'caught') return 'Đã bị phát hiện: tự chọn Đánh hoặc Rút.';
    if (!a) return 'Đang tính…';
    const p = a.plan;
    if (!p) return 'Không có cách nào qua hết các trạm.';
    const res = p.end === 'vo_hinh' ? 'lọt vào không ai hay' : p.end === 'bi_lo' ? 'tới nơi nhưng bị lộ' : 'không tránh được bị bắt';
    const first = stealthStepText(q, p.actions[0]);
    const head = (mode === 'auto' ? 'Đang tự lẻn: ' : 'Nên: ') + first + '.';
    const rest = p.actions.length > 1 ? ' Sau đó: ' + p.actions.slice(1).map((s) => stealthStepText(q, s)).join(' → ') + '.' : '';
    const stop = mode === 'auto' && !STEALTH_AUTO.has(p.end) ? ' Trainer không tự đi đường này: tự quyết định.' : '';
    return head + rest + ' Kết quả: ' + res + ', ' + p.chests + ' rương, ' + fmtDays(p.days) + ' ngày' + (p.partial ? ' (chưa xét hết mọi cách)' : '') + '.' + stop;
  },
  info(q, a) {
    return [['Lộ', Math.round(q.exposure) + (a && a.plan ? ' (đỉnh ' + Math.round(a.plan.maxExposure) + ')' : '')], ['Ngày', fmtDays(q.days) + (q.params.han !== undefined ? '/' + q.params.han : '')]];
  },
  clear: clearMarkLayers,
};

// ---- Điều tra ---------------------------------------------------------------------------------
// persons[].role: 'killer' | 'scapegoat' | 'liar' | 'outsider'; the killer's motives[0] is the real one.
// Asking witness 0 spreads the rumour that names the killer's real motive, which lets the accusation
// carry it (end 'pha_an', the best).
const killerOf = (q) => q.persons.findIndex((p) => p.role === 'killer');
const suspectName = (q, i) => {
  if (hasDom()) {
    // The "Việc làm" tab lists the suspects in order, as .qm-person cards.
    const el = document.querySelectorAll('.qm-inquiry .qm-people .qm-person .qm-person-t')[i];
    if (el && el.innerText) return el.innerText.trim().split('\n')[0];
  }
  return plain(q.params.nghi_pham[i]);
};

export const inquiry = {
  kind: 'inquiry',
  title: 'Điều tra',
  classic: true,
  modes: { off: 'Tắt', reveal: 'Lộ hung thủ', auto: 'Tự phá án' },
  defaultMode: 'reveal',
  window: { side: '.qm-inquiry .qm-scroll', prepend: true },
  moveDelay: 700,
  available: () => !!gameModule(INQUIRY),
  key: (q) => q.watches + ':' + q.done.length + ':' + q.known.length,
  myTurn: () => true,
  over: (q) => q.watches <= 0,
  needsAnalysis: () => false,
  decide(q) {
    const k = killerOf(q);
    if (k < 0) return null;
    if (q.known.includes(k + ':0')) return { type: 'accuse', who: k, motive: 0 };
    if (!q.done.includes('wit:0') && q.watches >= 1 && q.witnesses[0]) return { type: 'witness', w: 0 };
    return { type: 'accuse', who: k };
  },
  status(q, a, mode) {
    const k = killerOf(q);
    if (k < 0) return 'Không đọc được vụ án.';
    const who = suspectName(q, k);
    if (mode === 'auto') return 'Đang tự phá án: hỏi nhân chứng đầu tiên rồi chỉ mặt ' + who + ' kèm động cơ thật.';
    const known = q.known.includes(k + ':0');
    return 'Hung thủ: ' + who + '. ' + (known ? 'Đã biết động cơ thật: chỉ mặt kèm động cơ đầu tiên.' : 'Hỏi nhân chứng thứ nhất để biết động cơ thật, rồi chỉ mặt kèm động cơ ấy.');
  },
  info: (q) => [['Canh', q.watches + '/' + q.watchesMax]],
  clear: clearMarkLayers,
};

// ---- Tranh đoạt ---------------------------------------------------------------------------------
// The dice are seeded by seed|step|purpose, so a copy of the state rolls exactly what the game will.
// A beam search over the real act function (keeping the most promising states each turn: ahead of the
// rivals, strong, rivals held back) finds the line that takes the treasure alone (doc_doat). Allies are
// never asked (they may turn on you), and a line that ends in a fight is only shown, not played.
const RACE_SCORE = { doc_doat: 100, chia: 60, tro_mat: 50, tay_trang: 0, bi_phan: 0, bai: -10 };
const RACE_BEAM = 150;
const RACE_DEPTH = 30;

function raceSteps(st) {
  if (st.fighting || st.split) return [];
  const peak = st.params.chang.length - 1;
  const live = st.rivals.filter((r) => !r.out && !r.ally);
  const near = live.filter((r) => Math.abs(r.pos - st.pos) <= 1 + 1e-9);
  const out = [];
  if (st.pos >= peak) {
    out.push({ type: 'break' });
    const busy = live.filter((r) => st.peak.breaker === r.idx || st.peak.holder === r.idx);
    if (busy.length) out.push({ type: 'hide' }, ...busy.map((r) => ({ type: 'snipe', rival: r.idx })));
  } else {
    out.push({ type: 'move' });
    if ((st.params.loi_tat || []).some((c) => c.tu === st.pos)) out.push({ type: 'shortcut' });
    near.forEach((r) => out.push({ type: 'block', rival: r.idx }));
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) out.push({ type: 'provoke', a: near[i].idx, b: near[j].idx });
  }
  out.push({ type: 'rest' });
  return out;
}

// How promising a state is: my progress and strength against the rivals' progress.
function raceValue(st) {
  const peak = st.params.chang.length - 1;
  let h = 12 * Math.min(st.pos, peak) + st.power - 0.3 * st.days;
  for (const r of st.rivals) {
    if (r.out) h += 20;
    else if (!r.ally) h -= 8 * Math.min(r.pos, peak) - 1.5 * r.delay;
  }
  if (st.peak.breaker === 'me') h += 5 * st.peak.progress;
  else if (typeof st.peak.breaker === 'number') h -= 6 * st.peak.progress;
  return h;
}

export async function racePlan(q) {
  const m = gameModule(RACE);
  if (!m || typeof m.actRace !== 'function') return null;
  let best = null;
  let beam = [{ st: copy(q), actions: [] }];
  let sliceAt = now();
  for (let d = 0; d < RACE_DEPTH && beam.length; d++) {
    const next = [];
    const seen = new Set();
    for (const { st, actions } of beam) {
      for (const act of raceSteps(st)) {
        if (now() - sliceAt > SLICE_MS) { await nextTick(); sliceAt = now(); }
        const n = copy(st);
        let r;
        try { r = m.actRace(n, act, CTX); } catch (e) { continue; }
        if (!r || r.error) continue;
        const line = [...actions, act];
        if (r.end || r.fight) {
          const val = (r.end ? (RACE_SCORE[r.end.key] ?? 0) : 20) - n.days * 0.5;
          if (!best || val > best.val) best = { val, actions: line, end: r.end ? r.end.key : 'fight', days: n.days };
          continue;
        }
        const sig = JSON.stringify([n.pos, n.power, n.days, n.rivals, n.peak]);
        if (seen.has(sig)) continue;
        seen.add(sig);
        next.push({ st: n, actions: line, h: raceValue(n) });
      }
    }
    next.sort((a, b) => b.h - a.h);
    beam = next.slice(0, RACE_BEAM);
  }
  return best;
}

const rivalName = (q, i) => {
  if (hasDom()) {
    const live = q.rivals.filter((r) => !r.out);
    const el = document.querySelectorAll('.qm-race .qm-rivals .qm-rv .qm-rv-t')[live.findIndex((r) => r.idx === i)];
    if (el && el.innerText) return el.innerText.trim().split('\n')[0];
  }
  return plain((q.params.doi_thu[i] || {}).ai);
};
function raceStepText(q, act) {
  switch (act.type) {
    case 'move': return 'Đi tiếp';
    case 'shortcut': return 'Đi tắt ' + plain(((q.params.loi_tat || []).find((c) => c.tu === q.pos) || {}).ten);
    case 'rest': return 'Nghỉ';
    case 'block': return 'Cản ' + rivalName(q, act.rival);
    case 'provoke': return 'Khích ' + rivalName(q, act.a) + ' với ' + rivalName(q, act.b);
    case 'break': return 'Phá cấm chế';
    case 'hide': return 'Nấp chờ';
    case 'snipe': return 'Đánh lén ' + rivalName(q, act.rival);
    default: return act.type;
  }
}
// Auto play only follows a line that ends with the treasure; others (a loss, betrayal, empty hands,
// a fight) stay a hint.
const RACE_AUTO = new Set(['doc_doat', 'chia', 'tro_mat']);
const RACE_END = { doc_doat: 'một mình đoạt báu vật', chia: 'chia báu vật', tro_mat: 'trở mặt cướp báu vật', tay_trang: 'về tay trắng', bi_phan: 'bị phản', bai: 'thua', fight: 'phải giao chiến' };

export const race = {
  kind: 'race',
  title: 'Tranh đoạt',
  classic: true,
  modes: { off: 'Tắt', hint: 'Gợi ý', auto: 'Tự tranh' },
  defaultMode: 'hint',
  window: { side: '.qm-race .qm-race-body', after: '.qm-rivals' },
  moveDelay: 700,
  available: () => !!gameModule(RACE),
  key: (q) => q.step + ':' + q.days + ':' + q.pos + ':' + q.power,
  myTurn: (q) => !q.fighting && !q.split,
  over: () => false,
  needsAnalysis: () => true,
  analyse: async (q) => ({ plan: await racePlan(q) }),
  decide: (q, goal, a) => (a && a.plan && a.plan.actions.length && RACE_AUTO.has(a.plan.end) ? a.plan.actions[0] : null),
  status(q, a, mode) {
    if (q.fighting) return 'Đang giao chiến.';
    if (q.split) return 'Tự chọn Chia đôi hay Trở mặt.';
    if (!a) return 'Đang tính…';
    const p = a.plan;
    if (!p) return 'Không tìm được nước nào.';
    const line = p.actions.map((s) => raceStepText(q, s)).join(' → ');
    const res = RACE_END[p.end] || p.end;
    if (p.end === 'fight') return 'Không có đường lấy báu vật mà khỏi đánh. Gần nhất: ' + line + ' (rồi ' + res + '). Tự quyết định.';
    if (!RACE_AUTO.has(p.end)) return 'Không có đường nào giành được báu vật. Tốt nhất: ' + line + ' (' + res + ' sau ' + p.days + ' ngày). Tự quyết định.';
    return (mode === 'auto' ? 'Đang tự tranh: ' : 'Nên: ') + line + '. Kết quả: ' + res + ' sau ' + p.days + ' ngày.';
  },
  info: (q) => [['Sức', String(q.power)], ['Chặng', (Math.min(q.pos, q.params.chang.length - 1) + 1) + '/' + q.params.chang.length]],
  clear: clearMarkLayers,
};
