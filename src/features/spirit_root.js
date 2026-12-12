// 🌱 Linh căn: change spirit root and rebuild the kinh mạch grid to match.
import { toast } from '../core/env.js';
import { getCharacter, getLiveCharacter } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { FIVE_ELEMENT_IDS, MUTATION_IDS, describeSpiritRoot, getElementLabel, resolveElements } from '../core/spirit_root.js';
import { applyRoots } from '../core/roots.js';
import { panelMount } from '../ui/kit.js';
import { spiritRootPicker } from '../ui/pickers.js';

export default {
  id: 'linh_can',
  title: '🌱 Linh căn',
  actions: {
    // Keeps the thể chất; rebuilds the grid (src/core/meridian.js rebuildGrid): regions for the current
    // realm reopened, recolour turns / tẩy count kept, placed pieces put back where they fit.
    // arg.fill: recolour the grey / foreign cells the game leaves on purpose.
    doiLinhCan(actEnv, arg) {
      if (!arg.pham) return undefined;
      return applyRoots(actEnv, getCharacter(actEnv), { pham: arg.pham, he: arg.he, fill: arg.fill });
    },
  },
  mount: panelMount((el, ui) => {
    let fill = true;
    const apply = (pham, he) => runAction('doiLinhCan', { pham, he, fill }, (r) => 'Đã đổi: ' + describeSpiritRoot(r.nv));

    // Custom picker, rebuilt whenever the root changes so the checkboxes match it.
    const custom = ui.region((box, r) => {
      const root = (getLiveCharacter() || {}).linhCan || {};
      const state = { pham: root.pham, he: new Set(root.he || []) };
      box.append(
        spiritRootPicker(r, state),
        r.button({
          text: 'Đổi linh căn', kind: 'chinh',
          onClick: () => {
            const res = resolveElements(state.pham, Array.from(state.he));
            if (res.error) { toast(res.error); return; }
            apply(state.pham, res.he);
          },
        }),
      );
    });
    ui.watch(() => JSON.stringify((getLiveCharacter() || {}).linhCan || null), custom.refresh);

    el.append(
      ui.charRow('Hiện tại', describeSpiritRoot),
      ui.note('Đổi linh căn sẽ dựng lại lưới kinh mạch; các mảnh đang đặt được tự đặt lại nếu còn vừa, mảnh không vừa nằm lại trong túi.'),
      ui.checkbox({
        label: 'Tô kín màu linh căn', checked: fill,
        hint: 'Game luôn để một phần ô xám (10–25%) và ô thể chất ép; bật thì đổi hết sang hệ linh căn.',
        onChange: (on) => { fill = on; },
      }),

      ui.section({ title: 'Thiên linh căn đơn hệ (×1,3)' }),
      ui.line(
        ...FIVE_ELEMENT_IDS.map((e) => ui.button({ text: getElementLabel(e), kind: 'nho', onClick: () => apply('thien', [e]) })),
        ui.button({ text: 'Ngũ hành', kind: 'nho', onClick: () => apply('ngu_hanh', FIVE_ELEMENT_IDS.slice()) }),
      ),

      ui.section({ title: 'Biến dị linh căn (×1,2)' }),
      ui.line(...MUTATION_IDS.map((e) => ui.button({ text: getElementLabel(e), kind: 'nho', onClick: () => apply('bien_di', [e]) }))),

      ui.section({ title: 'Tự chọn' }),
      custom.el,
    );
  }),
};
