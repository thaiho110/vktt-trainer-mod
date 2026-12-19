// =========================================================================
//  ĐI DIỄN (performance): playing the zither / flute at a tavern, the lantern festival, or Hợp tấu (duet)
//  with a music-loving NPC. The game's window records the notes the player plays and reports them with
//  { type: 'perform_finish', notes: [{ t, n, d }], duration }; the game scores them again itself
//  (core/encounter/quest_mode/performance/score: key, stepwise melody, steady beat, variety, length).
//  A tune the audience already heard this year (same opening, `tuneFingerprint`) scores less, so auto
//  mode composes a fresh one each time: a stepwise walk on a major scale over a steady beat, checked
//  with the game's own scorer when it is there.
// =========================================================================
import { gameModule } from '../helper.js';
import { clearMarkLayers, hashOf, makeRng } from '../minigame.js';

const PERF = 'core/encounter/quest_mode/performance';
const SCORE = 'core/encounter/quest_mode/performance/score';

const VENUE = Object.freeze({ tavern: 'Diễn ở tửu lâu', lantern_fest: 'Diễn ở hội hoa đăng', duet: 'Hợp tấu' });
export const VENUES = Object.keys(VENUE);
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const SECONDS = 90;     // past the length the audience wants (full marks from 60 s), under the 180 s cap
const TRIES = 12;       // tunes composed per performance; the best one is played

// A tune of `secs` seconds: scale degrees 0–14 (two octaves from `root`), moving by one or two degrees,
// one or two beats a note.
export function composeTune(seed, { secs = SECONDS, beat = 0.4, root = 60 } = {}) {
  const r = makeRng(seed);
  const notes = [];
  let deg = 7;
  let t = 0;
  while (t < secs - 1) {
    let step;
    do step = [-2, -1, -1, 1, 1, 2][Math.floor(r.next() * 6)]; while (deg + step < 0 || deg + step > 14);
    deg += step;
    const len = r.next() < 0.7 ? 1 : 2;
    notes.push({ t: Math.round(t * 1000) / 1000, n: root + 12 * Math.floor(deg / 7) + MAJOR[deg % 7], d: Math.round(beat * len * 900) / 1000 });
    t += beat * len;
  }
  return notes;
}

const instrumentOf = (q) => (q.data && q.data.instrument) || null;
const heardOf = (q) => (q.data && q.data.heard) || {};

// The game's score for a tune (0–100, before skill and instrument), or null without its scorer.
export function tuneScore(q, notes, secs = SECONDS) {
  const sc = gameModule(SCORE);
  const pf = gameModule(PERF);
  if (!sc || typeof sc.analyzePerformance !== 'function') return null;
  const play = sc.analyzePerformance(notes, secs).play;
  const fp = typeof sc.tuneFingerprint === 'function' ? sc.tuneFingerprint(notes) : '';
  const times = fp ? heardOf(q)[fp] || 0 : 0;
  const rep = pf && typeof pf.repeatFactor === 'function' ? pf.repeatFactor(times) : times ? 0 : 1;
  return play * rep;
}

// The best of a few fresh tunes for this performance.
export function bestTune(q, salt = Date.now()) {
  let best = null;
  for (let i = 0; i < TRIES; i++) {
    const notes = composeTune(hashOf(String(q.seed) + ':' + q.moves + ':' + salt + ':' + i), { beat: [0.35, 0.4, 0.5][i % 3] });
    const score = tuneScore(q, notes);
    if (score === null) return { notes, score: null };
    if (!best || score > best.score) best = { notes, score };
    if (score >= 100) break;
  }
  return best;
}

export const perform = {
  kind: 'performance',
  title: 'Đi diễn (tửu lâu, hội hoa đăng, hợp tấu)',
  modes: { off: 'Tắt', auto: 'Diễn hộ' },
  defaultMode: 'off',
  window: { side: '.qm-perf .ins-main', after: '.ins-perf' },
  moveDelay: 800,
  available: () => !!gameModule(PERF),
  key: (q) => String(q.seed) + ':' + q.moves,
  myTurn: (q) => !!instrumentOf(q),
  over: () => false,
  needsAnalysis: () => false,
  decide(q, goal) {
    if (goal !== 'auto' || !instrumentOf(q)) return null;
    const tune = bestTune(q);
    return { type: 'perform_finish', notes: tune.notes, duration: SECONDS };
  },
  status(q, a, mode) {
    const where = VENUE[q.params && q.params.venue] || 'Đi diễn';
    if (!instrumentOf(q)) return where + ': cần mang đàn hoặc sáo (chỉ Bỏ qua được).';
    if (mode !== 'auto') return where + ': chọn Diễn hộ để Trainer chơi một khúc mới, đủ điểm Tốt.';
    return where + ': đang diễn hộ một khúc mới…';
  },
  info(q) {
    const ins = instrumentOf(q);
    return [
      ['Nơi diễn', VENUE[q.params && q.params.venue] || '—'],
      ['Nhạc cụ', ins ? ins.name + ' · bậc ' + ins.tier : 'không có'],
      ['Tay nghề', Math.round((q.data.skill || 0) * 10) + '/10'],
    ];
  },
  clear: clearMarkLayers,
};

export default perform;
