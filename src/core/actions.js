// =========================================================================
//  TRAINER - ACTIONS
//  Handlers run inside the game: handler(env, arg, h) mutates env.run.nhanVat; the game commits it.
//  game.modAction() returns undefined, so results are read back from state() afterwards.
//
//  Events a trainer action triggers:
//   - Life log + game event: a handler that returns a string (or { log }) writes that line to the life
//     log through the game's own core/kernel/context.log, which also emits the `notice` event
//     (tt.on('notice') in any mod, e.g. text triggers of a cutscene mod).
//   - Mod event: after a successful action, window gets a CustomEvent 'tien_trainer:action' with
//     detail { action, arg } (UI side, for other mods / scripts).
//   - Game encounter: a handler can open a content encounter with h.openEncounter(id, vars) (the third
//     argument); the encounter must exist in content/encounters/ with an id ev.tien_trainer_<name>.
// =========================================================================
import { env, logRecord, toast } from './env.js';
import { UPDATE_TICK } from './enum.js';
import { gameModule, getRun } from './helper.js';

export const ACTION_EVENT = 'tien_trainer:action';

// Write a line to the life log (inside an action only); the game emits `notice` for it.
export function logToLife(actEnv, text, kind = 'system') {
  const context = gameModule('core/kernel/context');
  if (!context || typeof context.log !== 'function') { logRecord('logToLife: missing core/kernel/context.log'); return; }
  context.log(actEnv, text, kind);
}

// Wrap a feature handler: never throws into the game, logs the returned line, always returns 'khong_tick'.
export function safeHandler(name, fn) {
  return function (actEnv, arg, h) {
    try {
      const result = fn(actEnv, arg || {}, h);
      const line = typeof result === 'string' ? result : result && result.log;
      if (line) logToLife(actEnv, line);
    } catch (e) {
      logRecord(`Action "${name}" failed: ${e}`);
    }
    return UPDATE_TICK.ZERO;
  };
}

function emitActionEvent(action, arg) {
  try {
    window.dispatchEvent(new CustomEvent(ACTION_EVENT, { detail: { action, arg } }));
  } catch (e) {
    logRecord('emitActionEvent failed: ' + e);
  }
}

// Run a registered action. Returns { ok:true, nv, run } (state after the action) or { ok:false, loi }.
export function callAction(name, arg) {
  const before = getRun();
  if (!before || !before.nhanVat) return { ok: false, loi: 'Chưa vào kiếp chơi' };
  if (before.ketThuc) return { ok: false, loi: 'Kiếp đã kết thúc' };
  try {
    env.TT.game.modAction(env.MOD.id, name, arg || {});
  } catch (e) {
    logRecord(`callAction ${name} failed: ${e}`);
    return { ok: false, loi: String(e) };
  }
  const run = getRun();
  if (!run || !run.nhanVat) return { ok: false, loi: 'Chưa vào kiếp chơi' };
  emitActionEvent(name, arg || {});
  return { ok: true, nv: run.nhanVat, run };
}

// callAction + toast. `message(result)` builds the success toast (return falsy for none).
export function runAction(name, arg, message) {
  const r = callAction(name, arg);
  if (!r.ok) { toast('Lỗi: ' + r.loi); return null; }
  const text = message ? message(r) : '';
  if (text) toast(text);
  return r;
}
