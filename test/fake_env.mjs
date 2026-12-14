// Shared fakes for unit tests: a minimal game behind env.TT / env.MOD, and localStorage.
import { setEnv } from '../src/core/env.js';

export function fakeStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), map: m };
}

// Install a fake game: src modules, content, a state with `run`, and a game object. Returns handles.
export function fakeGame({ src = {}, content = {}, run = null, game = {} } = {}) {
  const logs = []; const toasts = []; const subs = new Set();
  let state = { run };
  const tt = {
    src, content: { items: new Map(), ...content }, game,
    state: () => state,
    subscribe: (f) => { subs.add(f); return () => subs.delete(f); },
  };
  const mod = { id: 'tien_trainer', log: (m) => logs.push(m), ui: { toast: (t) => toasts.push(t) } };
  setEnv(tt, mod);
  globalThis.localStorage = fakeStorage();
  return { tt, mod, logs, toasts, setRun: (r) => { state = { run: r }; subs.forEach((f) => f(state)); } };
}
