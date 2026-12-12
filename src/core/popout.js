// =========================================================================
//  TRAINER - Separate window ("Cửa sổ riêng")
//  Opens a browser popup (same origin, about:blank) and builds the trainer panels inside it, so they
//  no longer cover the game. The panels still run in the game window: their kit elements are made by
//  the game's kit and only their host nodes live in the popup, which works because the popup shares
//  the game's origin. The game's stylesheets are copied (and kept in sync) into the popup, and the
//  panel sits in the same .hud-khung.mod-panel frame as in the game, so it looks the same.
//  The popup closes when the game page goes away (its panels would be dead).
// =========================================================================
import { env, logRecord } from './env.js';
import { nativeSelect } from '../ui/kit.js';

const WINDOW_NAME = 'tien_trainer_window';
const TAB_KEY = 'tien_trainer.popout.tab';
const FEATURES = 'width=460,height=860';

let state = null; // { win, dispose, setNotice }
const listeners = new Set();

export const popoutOpen = () => !!(state && state.win && !state.win.closed);

// Called when the popup opens or closes.
export function onPopoutChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const changed = () => listeners.forEach((fn) => { try { fn(popoutOpen()); } catch (e) { /* ignore */ } });

// Show a notice line in the popup (toasts appear in the game window, which may be behind it).
export function popoutNotice(text) {
  if (popoutOpen() && state.setNotice) state.setNotice(text);
}
env.toastEcho = popoutNotice;

export function closePopout() {
  if (!state) return;
  const s = state;
  state = null;
  try { s.dispose(); } catch (e) { /* ignore */ }
  try { if (!s.win.closed) s.win.close(); } catch (e) { /* ignore */ }
  changed();
}

const readTab = () => { try { return localStorage.getItem(TAB_KEY) || ''; } catch (e) { return ''; } };
const writeTab = (id) => { try { localStorage.setItem(TAB_KEY, id); } catch (e) { /* ignore */ } };

function copyStyles(doc) {
  const copies = new Map();
  const add = (node) => {
    if (copies.has(node)) return;
    const c = doc.importNode(node, true);
    copies.set(node, c);
    doc.head.append(c);
  };
  const isStyle = (n) => n.nodeType === 1 && (n.tagName === 'STYLE' || (n.tagName === 'LINK' && /stylesheet/i.test(n.rel)));
  document.querySelectorAll('style, link[rel~="stylesheet"]').forEach(add);
  // The game and other mods add styles later (and edit inline ones): mirror them.
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      r.addedNodes.forEach((n) => { if (isStyle(n)) add(n); });
      r.removedNodes.forEach((n) => { const c = copies.get(n); if (c) { c.remove(); copies.delete(n); } });
      if (r.type === 'characterData' || (r.type === 'childList' && r.target.tagName === 'STYLE')) {
        const host = r.target.nodeType === 1 ? r.target : r.target.parentNode;
        const c = host && copies.get(host);
        if (c) c.textContent = host.textContent;
      }
    }
  });
  mo.observe(document.head, { childList: true, subtree: true, characterData: true });
  return () => mo.disconnect();
}

// Open (or focus) the window with `features` (each { id, title, mount(el, tt) }).
// Must run from a click: browsers block popups opened without one. Returns '' or an error text.
export function openPopout(features) {
  if (popoutOpen()) { state.win.focus(); return ''; }
  if (typeof window === 'undefined' || typeof window.open !== 'function') return 'Trình duyệt này không mở được cửa sổ riêng.';
  const win = window.open('', WINDOW_NAME, FEATURES);
  if (!win) return 'Trình duyệt đã chặn cửa sổ bật lên: hãy cho phép popup cho trang game.';
  try {
    build(win, features);
  } catch (e) {
    logRecord('popout failed: ' + e);
    try { win.close(); } catch (x) { /* ignore */ }
    state = null;
    return 'Không mở được cửa sổ riêng.';
  }
  changed();
  return '';
}

function build(win, features) {
  const tt = env.TT;
  const doc = win.document;
  doc.open();
  doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Trainer · Vạn Kiếp Tu Tiên</title></head><body></body></html>');
  doc.close();
  doc.documentElement.lang = document.documentElement.lang || 'vi';
  const rootStyle = document.documentElement.getAttribute('style');
  if (rootStyle) doc.documentElement.setAttribute('style', rootStyle); // the game's text/icon size settings
  const stopStyles = copyStyles(doc);
  const own = doc.createElement('style');
  own.textContent = `
html,body{margin:0;height:100%}
body{display:flex;flex-direction:column}
.tt-pop-frame.hud-khung.mod-panel{position:relative;inset:auto;transform:none;width:auto;max-width:none;height:auto;max-height:none;flex:1 1 auto;min-height:0;margin:0;display:flex;flex-direction:column;box-sizing:border-box;overflow:hidden}
.tt-pop-bar{flex:0 0 auto;display:flex;gap:6px;align-items:center;padding:6px 8px;border-bottom:1px solid var(--vien-trong,rgba(43,43,43,.18))}
.tt-pop-bar>.mod-kit-select{flex:1 1 auto;min-width:0}
.tt-pop-bar>.mod-kit-select select{width:100%}
.tt-pop-body.mod-mount{flex:1 1 auto;min-height:0;overflow:auto;padding:6px 10px}
.tt-native-select select{width:100%;max-width:100%;box-sizing:border-box;font:inherit;padding:5px 8px;color:inherit;background:var(--nen-o,rgba(255,255,255,.55));border:1px solid var(--vien,rgba(43,43,43,.45));border-radius:3px}
.tt-pop-notice{flex:0 0 auto;padding:4px 10px;min-height:1.4em;border-top:1px solid var(--vien-trong,rgba(43,43,43,.18))}
`;
  doc.head.append(own);

  const frame = doc.createElement('div');
  frame.className = 'tt-pop-frame hud-khung mod-panel';
  const bar = doc.createElement('div');
  bar.className = 'tt-pop-bar';
  const body = doc.createElement('div');
  body.className = 'tt-pop-body mod-mount';
  const notice = doc.createElement('div');
  notice.className = 'tt-pop-notice hud-phu';
  frame.append(bar, body, notice);
  doc.body.append(frame);

  const list = features.filter((f) => f && typeof f.mount === 'function');
  let current = list.find((f) => f.id === readTab()) || list[0];
  let unmount = null;
  const show = (f) => {
    if (unmount) { try { unmount(); } catch (e) { /* ignore */ } unmount = null; }
    body.replaceChildren();
    current = f;
    writeTab(f.id);
    doc.title = f.title + ' · Trainer';
    try {
      const r = f.mount(body, tt);
      unmount = typeof r === 'function' ? r : null;
    } catch (e) {
      logRecord('popout mount ' + f.id + ' failed: ' + e);
      body.textContent = 'Không mở được bảng này.';
    }
    body.scrollTop = 0;
  };
  const picker = nativeSelect(doc, {
    options: list.map((f) => ({ value: f.id, label: f.title })),
    value: current.id,
    onChange: (id) => { const f = list.find((x) => x.id === id); if (f) show(f); },
  });
  bar.append(picker);
  show(current);

  let noticeTimer = null;
  const setNotice = (text) => {
    notice.textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { notice.textContent = ''; }, 6000);
  };

  // The game page going away kills the panels' code: close the popup with it.
  const onGameGone = () => closePopout();
  window.addEventListener('pagehide', onGameGone);
  // The user closing the popup.
  const onPopupGone = () => { if (state && state.win === win) { state.win = null; closePopout(); } };
  win.addEventListener('pagehide', onPopupGone);
  const poll = setInterval(() => { if (win.closed) onPopupGone(); }, 1000);

  state = {
    win,
    setNotice,
    dispose() {
      clearInterval(poll);
      clearTimeout(noticeTimer);
      window.removeEventListener('pagehide', onGameGone);
      try { win.removeEventListener('pagehide', onPopupGone); } catch (e) { /* closed */ }
      if (unmount) { try { unmount(); } catch (e) { /* ignore */ } unmount = null; }
      try { picker.destroy && picker.destroy(); } catch (e) { /* ignore */ }
      stopStyles();
    },
  };
  win.focus();
}
