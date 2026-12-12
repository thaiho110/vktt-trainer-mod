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
  'button', 'select', 'combobox', 'checkbox', 'radio', 'input', 'toggle', 'textarea',
  'stepper', 'slider', 'tabs', 'collapse', 'section', 'row', 'richText', 'icon',
  'itemIcon', 'itemTile', 'itemCard', 'badge', 'progress', 'empty', 'price',
];

const FLEX_ROW = 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0;';
const LIST_ROW = 'display:flex;align-items:center;gap:8px;padding:4px 0;border-bottom:1px solid var(--vien-trong,rgba(43,43,43,.18));';

export function createScope() {
  let disposers = [];
  const scope = {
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
      const c = createScope();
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

function safeRead(fn) {
  try { return fn(); } catch (e) { return undefined; }
}

export function createUi(tt, scope) {
  const kit = tt.ui.kit;
  const ui = { tt, kit, scope };

  // Tracked kit wrappers: ui.button({...}), ui.select({...}), ...
  KIT_FUNCTIONS.forEach((name) => {
    ui[name] = (props) => scope.track(kit[name](props));
  });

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
  ui.numberInput = (props = {}) => {
    let value = props.value ?? '';
    const p = { ...props, type: 'number', value, onChange: (v) => { value = v; if (props.onChange) props.onChange(v); } };
    if (props.onEnter) p.onEnter = (v) => { value = v; props.onEnter(setNum(v)); };
    const el = ui.input(p);
    return { el, get value() { return setNum(value, setNum(props.value)); } };
  };

  // Preset buttons + "custom amount" input: onApply(amount).
  ui.amountPicker = ({ presets, onApply, placeholder = 'tuỳ chọn', applyText = '+ Cộng', min = -Infinity }) => {
    const valid = (v) => v && v > min;
    const custom = ui.numberInput({ placeholder, onEnter: (v) => valid(v) && onApply(v) });
    return ui.div('',
      ui.line(...presets.map((p) => ui.button({ text: p.text, onClick: () => onApply(p.value) }))),
      ui.line(custom.el, ui.button({ text: applyText, kind: 'nho', onClick: () => valid(custom.value) && onApply(custom.value) })),
    );
  };

  return ui;
}

// Panel mount: (el, tt) => cleanup. The body is rebuilt when a run starts / ends.
export function panelMount(build, { needsRun = true } = {}) {
  return function mount(el, tt) {
    const scope = createScope();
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
    return () => scope.dispose();
  };
}
