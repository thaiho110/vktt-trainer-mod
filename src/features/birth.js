// ✨ Khởi đầu kiếp: pick linh căn + thể chất (căn cốt) for the life in one go.
// On every new life (game event `runStart`) a dialog asks for them, unless turned off here.
// The setting lives in localStorage (not in the save), as the mod docs ask for settings.
import { env, logRecord, toast } from '../core/env.js';
import { getLiveCharacter } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { describeSpiritRoot, resolveElements } from '../core/spirit_root.js';
import { describeConstitution } from '../core/constitution.js';
import { createScope, createUi, panelMount } from '../ui/kit.js';
import { constitutionPicker, spiritRootPicker } from '../ui/pickers.js';

const PROMPT_KEY = 'mod:tien_trainer:birthPrompt';

function promptEnabled() {
  try { return localStorage.getItem(PROMPT_KEY) !== '0'; } catch (e) { return true; }
}
function setPromptEnabled(on) {
  try { localStorage.setItem(PROMPT_KEY, on ? '1' : '0'); } catch (e) { /* private mode */ }
}

// Picker state seeded from the live character.
function stateFromCharacter() {
  const n = getLiveCharacter() || {};
  const root = n.linhCan || {};
  return { pham: root.pham, he: new Set(root.he || []), theChat: n.theChat, fill: true };
}

// Body of the chooser (panel and dialog). Returns apply() → true when applied.
function buildChooser(box, ui, state) {
  box.append(
    ui.section({ title: '🌱 Linh căn' }),
    spiritRootPicker(ui, state),
    ui.section({ title: '🦴 Căn cốt (thể chất)' }),
    constitutionPicker(ui, state),
    ui.checkbox({
      label: 'Tô kín màu linh căn', checked: state.fill,
      hint: 'Đổi cả ô xám và ô thể chất ép sang hệ linh căn.',
      onChange: (on) => { state.fill = on; },
    }),
  );
  return () => {
    const res = resolveElements(state.pham, Array.from(state.he));
    if (res.error) { toast(res.error); return false; }
    const r = runAction('datCanCot', { pham: state.pham, he: res.he, theChat: state.theChat, fill: state.fill },
      (x) => 'Khởi đầu: ' + describeSpiritRoot(x.nv) + ' · ' + describeConstitution(x.nv));
    return !!r;
  };
}

let dialog = null;

export function openBirthDialog(tt = env.TT) {
  if (dialog || !getLiveCharacter()) return;
  const kit = tt && tt.ui && tt.ui.kit;
  if (!kit || typeof kit.modal !== 'function') { logRecord('kit.modal unavailable'); return; }
  const state = stateFromCharacter();
  let apply = () => false;
  let scope = null;
  dialog = kit.modal({
    title: '✨ Chọn linh căn & căn cốt cho kiếp này',
    size: 'md',
    closeOnBackdrop: false,
    mount: (el) => {
      scope = createScope();
      const ui = createUi(tt, scope);
      const now = ui.note('Trời ban: ' + describeSpiritRoot(getLiveCharacter()) + ' · ' + describeConstitution(getLiveCharacter()));
      el.append(now);
      apply = buildChooser(el, ui, state);
      el.append(ui.checkbox({
        label: 'Hỏi lại ở kiếp sau', checked: promptEnabled(),
        hint: 'Tắt / bật lại ở bảng ✨ Khởi đầu kiếp.',
        onChange: setPromptEnabled,
      }));
      return () => scope.dispose();
    },
    buttons: [
      { text: 'Áp dụng', kind: 'chinh', onClick: () => apply() },
      { text: 'Giữ như trời ban', kind: 'phu' },
    ],
  });
  Promise.resolve(dialog && dialog.closed).finally(() => { dialog = null; });
}

export default {
  id: 'khoi_dau',
  title: '✨ Khởi đầu kiếp',
  ready(tt) {
    // A throwing listener disables the mod, so guard it; wait a tick so the new life is on screen.
    tt.on('runStart', () => {
      try {
        if (promptEnabled()) setTimeout(() => { try { openBirthDialog(tt); } catch (e) { logRecord('birth dialog failed: ' + e); } }, 0);
      } catch (e) { logRecord('runStart handler failed: ' + e); }
    });
  },
  mount: panelMount((el, ui) => {
    const body = ui.region((box, r) => {
      const apply = buildChooser(box, r, stateFromCharacter());
      box.append(r.button({ text: 'Áp dụng', kind: 'chinh', onClick: apply }));
    });
    // Reseed the pickers when root / body change elsewhere.
    ui.watch(() => {
      const n = getLiveCharacter() || {};
      return JSON.stringify([n.linhCan || null, n.theChat || null]);
    }, body.refresh);

    el.append(
      ui.charRow('Linh căn', describeSpiritRoot),
      ui.charRow('Thể chất', describeConstitution),
      ui.checkbox({
        label: 'Hỏi khi vào kiếp mới', checked: promptEnabled(),
        hint: 'Mỗi lần bắt đầu kiếp mới sẽ hiện hộp chọn linh căn và căn cốt.',
        onChange: setPromptEnabled,
      }),
      ui.line(ui.button({ text: 'Mở hộp chọn', kind: 'nho', onClick: () => openBirthDialog(ui.tt) })),
      body.el,
    );
  }),
};
