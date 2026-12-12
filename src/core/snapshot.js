// =========================================================================
//  TRAINER - Character snapshots: run.nhanVat as JSON, to copy / save / load back.
//  A snapshot is { format, v, at, seed, name, realm, nhanVat }. Loading merges the snapshot's fields
//  over the live character (fields the snapshot lacks, e.g. ones a newer game added, stay as they are).
//  Every number is clamped to ±MAX on the way in, and prototype keys are dropped.
//  Saved slots live in localStorage (not in the save), newest first.
// =========================================================================
import { getRealmLabel } from './helper.js';
import { MAX } from './limits.js';

export const FORMAT = 'tien_trainer.snapshot';
const VERSION = 1;
const SLOTS_KEY = 'tien_trainer.snapshots';
export const MAX_SLOTS = 10;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function makeSnapshot(run) {
  const n = run && run.nhanVat;
  if (!n) return null;
  return {
    format: FORMAT, v: VERSION, at: Date.now(), seed: run.seed || '',
    name: n.ten || '', realm: getRealmLabel(n).trim(),
    nhanVat: JSON.parse(JSON.stringify(n)),
  };
}

export const snapshotText = (snap) => JSON.stringify(snap);

// Deep copy of plain JSON with numbers in [-MAX, MAX] (non-finite → 0) and no prototype keys.
export function sanitize(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.max(-MAX, Math.min(MAX, v)) : 0;
  if (v === null || typeof v !== 'object') return typeof v === 'function' || typeof v === 'undefined' ? null : v;
  if (Array.isArray(v)) return v.map(sanitize);
  const out = {};
  for (const k of Object.keys(v)) if (!BAD_KEYS.has(k)) out[k] = sanitize(v[k]);
  return out;
}

// Text (a snapshot, or a bare nhanVat object) → { snap } or { error }.
export function parseSnapshot(text) {
  let data;
  try { data = JSON.parse(String(text || '').trim()); } catch (e) { return { error: 'Không đọc được JSON.' }; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { error: 'Không phải ảnh chụp nhân vật.' };
  const snap = data.format === FORMAT ? data : { format: FORMAT, v: VERSION, at: 0, seed: '', name: data.ten || '', realm: '', nhanVat: data };
  const n = snap.nhanVat;
  if (!n || typeof n !== 'object' || Array.isArray(n)) return { error: 'Thiếu dữ liệu nhân vật.' };
  if (typeof n.canhGioi !== 'number' || !n.chiSo || typeof n.chiSo !== 'object') return { error: 'Dữ liệu nhân vật không hợp lệ (thiếu cảnh giới / chỉ số).' };
  return { snap: { ...snap, nhanVat: sanitize(n) } };
}

// Merge the snapshot's character over run.nhanVat (inside an action). Returns the number of fields written.
export function applySnapshot(run, snap) {
  const n = run.nhanVat;
  const src = sanitize(snap.nhanVat);
  const keys = Object.keys(src);
  for (const k of keys) n[k] = src[k];
  return keys.length;
}

// Only a snapshot that names this life's seed counts as this life: a bare nhanVat or JSON without a seed
// could come from anywhere, so it needs the "other life" tick too.
export const sameRun = (run, snap) => !!(run && run.seed && snap.seed) && snap.seed === run.seed;

// ---- Saved slots -----------------------------------------------------------------
export function listSlots() {
  try {
    const list = JSON.parse(localStorage.getItem(SLOTS_KEY) || '[]');
    return Array.isArray(list) ? list.filter((s) => s && s.format === FORMAT && s.nhanVat) : [];
  } catch (e) { return []; }
}

function writeSlots(list) {
  try { localStorage.setItem(SLOTS_KEY, JSON.stringify(list.slice(0, MAX_SLOTS))); return true; } catch (e) { return false; }
}

export function saveSlot(snap) {
  return writeSlots([snap, ...listSlots()]);
}

export function deleteSlot(at) {
  return writeSlots(listSlots().filter((s) => s.at !== at));
}
