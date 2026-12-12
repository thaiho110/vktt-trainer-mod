// =========================================================================
//  TRAINER - ENV (tuTien + mod handle, set once in boot)
// =========================================================================

export const env = { TT: null, MOD: null, toastEcho: null };

export function setEnv(tuTien, mod) {
  env.TT = tuTien;
  env.MOD = mod;
}

// Record log through MOD.log (safe if MOD not ready yet).
export function logRecord(message) {
  try {
    if (env.MOD && env.MOD.log) env.MOD.log('[Trainer Mod] ' + message);
  } catch (e) {
    console.error('[Trainer Mod] Error occurred while logging record:', e);
  }
}

// Short game-style notice at the bottom of the screen.
export function toast(text) {
  try {
    env.MOD.ui.toast(text);
    if (typeof env.toastEcho === 'function') env.toastEcho(text); // the separate window shows it too
  } catch (e) {
    logRecord('toast failed: ' + e);
  }
}
