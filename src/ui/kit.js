// =========================================================================
//  TRAINER - UI on top of the game's component kit (tt.ui.kit)
//
//  Every panel is built once in mount(); values that change are kept fresh by
//  ui.watch / ui.liveRow (tt.subscribe) instead of re-rendering the whole panel.
//  Parts that must be rebuilt (lists) live in a ui.region. Kit elements and
//  subscriptions are tracked in a scope and destroyed when the panel closes or
//  the region rebuilds (the game only auto-removes kit elements made in mount).
// =========================================================================
import { logRecord } from '../core/env.js';
import { getLiveCharacter, setNum } from '../core/helper.js';

const KIT_FUNCTIONS = [
  'button', 'select', 'combobox', 'segmented', 'multiSelect', 'checkbox', 'radio', 'input', 'toggle', 'textarea',
  'stepper', 'slider', 'tabs', 'card', 'actionBar', 'collapse', 'section', 'row', 'richText', 'icon',
  'itemIcon', 'itemTile', 'itemCard', 'badge', 'progress', 'empty', 'price',
];

const FLEX_ROW = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0;';
const LIST_ROW = 'display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid var(--vien-trong,rgba(43,43,43,.18));';

// A scope can belong to another document (the separate window, see core/popout.js): children inherit it.
export function createScope(doc) {
  let disposers = [];
  const scope = {
    doc: doc || null,
    // Register a cleanup; returns a function that unregisters it.
    add(fn) {
      disposers.push(fn);
      return () => { disposers = disposers.filter((d) => d !== fn); };
    },
    track(kitEl) {
      if (kitEl && typeof kitEl.destroy === 'function') scope.add(() => kitEl.destroy());
      return kitEl;
    },
    child() {
      const c = createScope(scope.doc);
      const off = scope.add(() => c.dispose());
      const dispose = c.dispose;
      c.dispose = () => { off(); dispose(); };
      return c;
    },
    dispose() {
      const list = disposers;
      disposers = [];
      for (let i = list.length - 1; i >= 0; i--) {
        try { list[i](); } catch (e) { /* already gone */ }
      }
    },
  };
  return scope;
}

// "1.000.000", "1 000 000", "1,000,000" → 1000000 (groups of 3 digits); "1,5", "1.5", "0,500" → decimals.
export function parseAmount(v, fallback = 0) {
  const t = String(v ?? '').trim();
  if (/^-?[1-9]\d{0,2}([.,\s_]\d{3})+$/.test(t)) return setNum(t.replace(/[.,\s_]/g, ''), fallback);
  return setNum(t.replace(',', '.'), fallback);
}

// Layout for amount boxes, as a stylesheet: the game rebuilds kit buttons, which drops inline styles.
// .tt-presets: preset buttons share each line evenly and wrap whole (the game's 104px min-width and wide
// padding removed so three fit a 300px panel). .tt-input-row: [label] [input grows] [button], one line.
const LAYOUT_CSS = `
.mod-panel:has(.tt-panel){overflow-x:hidden}
.tt-presets{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}
.tt-presets>.mod-kit{flex:1 1 0;min-width:fit-content;margin:0}
.tt-presets>.mod-kit>button{width:100%;min-width:0;padding-left:8px;padding-right:8px}
.tt-input-row{display:flex;flex-wrap:nowrap;gap:6px;align-items:center;margin:4px 0}
.tt-input-row>.mod-kit-input{flex:1 1 0;min-width:0}
.tt-input-row>.mod-kit-input>input{width:100%;min-width:0;box-sizing:border-box}
.tt-input-row>.mod-kit-button,.tt-input-row>span:not(.mod-kit){flex:0 0 auto;white-space:nowrap}
.tt-slider>.mod-kit{display:block;width:100%}
.tt-slider>.mod-kit>*{width:100%}
.tt-slider input[type=range]{flex:1 1 100%;width:100%;max-width:none;box-sizing:border-box}
`;
function ensureLayoutCss() {
  if (typeof document === 'undefined' || !document.head || document.getElementById('tt-trainer-layout')) return;
  const st = document.createElement('style');
  st.id = 'tt-trainer-layout';
  st.textContent = LAYOUT_CSS;
  document.head.append(st);
}
function numericKeyboard(el) {
  const input = el && (el.tagName === 'INPUT' ? el : el.querySelector && el.querySelector('input'));
  if (input) { input.inputMode = 'numeric'; input.autocomplete = 'off'; }
}

// <select> with the kit's props ({ options: [{ value, label }], value, onChange }) and update()/destroy().
export function nativeSelect(doc, props = {}) {
  const wrap = doc.createElement('span');
  wrap.className = 'mod-kit mod-kit-select tt-native-select';
  const sel = doc.createElement('select');
  const fill = (p) => {
    sel.replaceChildren(...(p.options || []).map((o) => {
      const opt = doc.createElement('option');
      opt.value = String(o.value);
      opt.textContent = o.label ?? String(o.value);
      return opt;
    }));
    if (p.value !== undefined) sel.value = String(p.value);
  };
  let cur = { ...props };
  fill(cur);
  sel.addEventListener('change', () => {
    const o = (cur.options || []).find((x) => String(x.value) === sel.value);
    if (cur.onChange) cur.onChange(o ? o.value : sel.value);
  });
  wrap.append(sel);
  wrap.update = (p) => { cur = { ...cur, ...p }; fill(cur); };
  wrap.destroy = () => wrap.remove();
  return wrap;
}

function safeRead(fn) {
  try { return fn(); } catch (e) { return undefined; }
}

export function createUi(tt, scope) {
  ensureLayoutCss();
  const kit = tt.ui.kit;
  const ui = { tt, kit, scope };

  // Tracked kit wrappers: ui.button({...}), ui.select({...}), ...
  KIT_FUNCTIONS.forEach((name) => {
    ui[name] = (props) => scope.track(kit[name](props));
  });
  // In the separate window the kit's dropdown list would open in the game window: use a native select.
  const foreign = typeof document !== 'undefined' && scope.doc && scope.doc !== document;
  if (foreign) { ui.select = (props) => nativeSelect(scope.doc, props); ui.combobox = ui.select; }

  // ---- Plain DOM ------------------------------------------------------------
  ui.div = (style, ...kids) => {
    const d = document.createElement('div');
    if (style) d.style.cssText = style;
    d.append(...kids.filter((k) => k != null));
    return d;
  };
  ui.line = (...kids) => ui.div(FLEX_ROW, ...kids);
  ui.text = (text, style) => {
    const s = document.createElement('span');
    s.textContent = text;
    if (style) s.style.cssText = style;
    return s;
  };
  // Secondary (faded) text, the game's own class.
  ui.note = (text) => {
    const d = document.createElement('div');
    d.className = 'hud-phu';
    d.style.cssText = 'margin:2px 0;font-size:calc(12px * var(--co-chu, 1));';
    d.textContent = text;
    return d;
  };
  // A list row: main content grows, trailing kids (buttons) stay on the right.
  ui.listRow = (main, ...trailing) => {
    const left = typeof main === 'string' ? ui.text(main) : main;
    left.style.flex = '1';
    left.style.minWidth = '0';
    return ui.div(LIST_ROW, left, ...trailing);
  };
  ui.scrollBox = (maxHeight, ...kids) => ui.div(`max-height:${maxHeight}px;overflow:auto;margin-top:6px;`, ...kids);

  // ---- Live state -----------------------------------------------------------
  // Call onChange(value) whenever select(state) gives a different value.
  ui.watch = (select, onChange) => {
    let last = safeRead(select);
    const unsub = tt.subscribe(() => {
      const v = safeRead(select);
      if (v === last) return;
      last = v;
      try { onChange(v); } catch (e) { logRecord('watch callback failed: ' + e); }
    });
    if (typeof unsub === 'function') scope.add(unsub);
    return last;
  };
  // kit.row whose value follows get().
  ui.liveRow = (label, get) => {
    const show = () => String(safeRead(get) ?? '—');
    const r = ui.row({ label, value: show() });
    ui.watch(show, (value) => r.update({ value }));
    return r;
  };
  // Shorthand for getters on the live character.
  ui.charRow = (label, get) => ui.liveRow(label, () => {
    const n = getLiveCharacter();
    return n ? get(n) : '—';
  });

  // A block rebuilt by refresh(): its kit elements are destroyed first.
  ui.region = (build) => {
    const box = ui.div('');
    let child = null;
    const refresh = () => {
      if (child) child.dispose();
      box.replaceChildren();
      child = scope.child();
      try { build(box, createUi(tt, child)); } catch (e) { logRecord('region build failed: ' + e); }
    };
    refresh();
    return { el: box, refresh };
  };

  // ---- Composite widgets ------------------------------------------------------
  // Number input that remembers its latest value: { el, get value() }.
  // A text box with a numeric keyboard (not type=number): no spinner that changes its width, and
  // "1.000.000" / "1 000 000" are read as one million. The box fills the space it is given.
  ui.numberInput = (props = {}) => {
    let value = props.value ?? '';
    const p = { ...props, type: 'text', value, onChange: (v) => { value = v; if (props.onChange) props.onChange(v); } };
    if (props.onEnter) p.onEnter = (v) => { value = v; props.onEnter(parseAmount(v)); };
    const el = ui.input(p);
    numericKeyboard(el);
    return { el, get value() { return parseAmount(value, setNum(props.value)); } };
  };

  // [leading…] [input grows] [button]: one line at every panel width, so nothing jumps between lines.
  ui.inputRow = (...kids) => {
    const d = ui.div('', ...kids.filter((k) => k != null));
    d.className = 'tt-input-row';
    return d;
  };

  // Buttons that share each line evenly (see .tt-presets).
  ui.presets = (...buttons) => Object.assign(ui.div('', ...buttons), { className: 'tt-presets' });

  // Preset buttons in an even grid + "custom amount" row: onApply(amount).
  ui.amountPicker = ({ presets, onApply, placeholder = 'tuỳ chọn', applyText = '+ Cộng', min = -Infinity }) => {
    const valid = (v) => v && v > min;
    const custom = ui.numberInput({ placeholder, onEnter: (v) => valid(v) && onApply(v) });
    return ui.div('',
      ui.presets(...presets.map((p) => ui.button({ text: p.text, onClick: () => onApply(p.value) }))),
      ui.inputRow(custom.el, ui.button({ text: applyText, kind: 'nho', onClick: () => valid(custom.value) && onApply(custom.value) })),
    );
  };

  return ui;
}

// Panel mount: (el, tt) => cleanup. The body is rebuilt when a run starts / ends.
export function panelMount(build, { needsRun = true } = {}) {
  return function mount(el, tt) {
    const scope = createScope(el && el.ownerDocument);
    const ui = createUi(tt, scope);
    const inRun = () => !!getLiveCharacter();
    const body = ui.region((box, inner) => {
      if (needsRun && !inRun()) {
        box.append(inner.empty({ text: 'Chưa vào kiếp chơi.' }));
        return;
      }
      build(box, inner);
    });
    ui.watch(inRun, () => body.refresh());
    el.append(body.el);
    body.el.className = 'tt-panel';
    steadyPanel(el, scope);
    return () => scope.dispose();
  };
}

// Keep the panel steady on small screens:
// - no sideways scrollbar (the game's frame corners stick out a few px): .tt-panel in LAYOUT_CSS;
// - when a phone keyboard opens or closes (the visible height changes), the game resizes the panel;
//   put the focused box back in view once, instead of letting the browser bounce it up and down.
function steadyPanel(el, scope) {
  if (typeof window === 'undefined') return;
  const keepFocusInView = () => {
    const a = document.activeElement;
    if (a && a !== document.body && el.contains(a) && a.scrollIntoView) a.scrollIntoView({ block: 'nearest' });
  };
  // The panel's height follows the window: watch the panel itself, so this runs after the game resized it.
  if (typeof ResizeObserver === 'function' && el.addEventListener) {
    const ro = new ResizeObserver(keepFocusInView);
    let watched = null;
    const onFocus = () => {
      const frame = (el.closest && el.closest('.mod-panel')) || el.parentElement;
      if (frame && frame !== watched) { ro.observe(frame); watched = frame; }
    };
    el.addEventListener('focusin', onFocus);
    scope.add(() => { el.removeEventListener('focusin', onFocus); ro.disconnect(); });
  }
  const vv = window.visualViewport;
  if (!vv) return;
  let timer = 0;
  const onResize = () => { clearTimeout(timer); timer = setTimeout(keepFocusInView, 150); };
  vv.addEventListener('resize', onResize);
  scope.add(() => { clearTimeout(timer); vv.removeEventListener('resize', onResize); });
}
