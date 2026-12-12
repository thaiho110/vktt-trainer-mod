// 📊 Chỉ số & thân thể: trait points, heal injuries, reset drug tolerance.
import { CHARACTER_TRAITS } from '../core/enum.js';
import { enumIds, enumLabels, formatCompact, getCharacter, setNum } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { LIMITS, addClamped } from '../core/limits.js';
import { panelMount } from '../ui/kit.js';

const TRAIT_IDS = enumIds(CHARACTER_TRAITS);
const TRAIT_LABEL = enumLabels(CHARACTER_TRAITS);
// "Add to all" skips Tâm ma (high is usually bad).
const TRAITS_ADD_ALL = TRAIT_IDS.filter((k) => k !== 'tam_ma');

export default {
  id: 'chi_so',
  title: '📊 Chỉ số & thân thể',
  actions: {
    congChiSo(actEnv, arg) {
      const n = getCharacter(actEnv);
      if (!n || !n.chiSo || typeof n.chiSo !== 'object') return;
      const keys = arg.khoa ? [arg.khoa] : TRAITS_ADD_ALL;
      keys.forEach((k) => { if (k in n.chiSo) n.chiSo[k] = addClamped(n.chiSo[k], arg.sl, LIMITS.chiSo); });
      return `Trainer · Cộng ${formatCompact(Math.min(setNum(arg.sl), LIMITS.chiSo))} ${arg.khoa ? TRAIT_LABEL[arg.khoa] || arg.khoa : 'mọi chỉ số'}`;
    },
    hoiPhuc(actEnv) {
      const n = getCharacter(actEnv);
      if (!n) return undefined;
      n.thuongThe = 0;
      return 'Trainer · Hồi phục thương thế';
    },
    resetThuoc(actEnv) {
      const n = getCharacter(actEnv);
      if (!n) return undefined;
      n.drugUses = {};
      return 'Trainer · Reset nhờn thuốc';
    },
  },
  mount: panelMount((el, ui) => {
    let trait = TRAIT_IDS[0];
    const amount = ui.numberInput({ value: 10 });

    el.append(
      ui.section({ title: 'Chỉ số' }),
      ...TRAIT_IDS.map((k) => ui.charRow(TRAIT_LABEL[k], (n) => formatCompact(n.chiSo && n.chiSo[k]))),
      ui.presets(
        ...[5, 20].map((sl) => ui.button({
          text: `+${sl} tất cả`,
          onClick: () => runAction('congChiSo', { sl }, () => `Đã cộng ${sl} mọi chỉ số`),
        })),
      ),
      ui.note(`Cộng tất cả bỏ qua Tâm ma. Không giới hạn.`),
      ui.line(ui.select({ options: TRAIT_IDS.map((k) => ({ value: k, label: TRAIT_LABEL[k] })), value: trait, onChange: (v) => { trait = v; } })),
      ui.inputRow(
        amount.el,
        ui.button({
          text: '+ Cộng riêng', kind: 'nho',
          onClick: () => runAction('congChiSo', { khoa: trait, sl: amount.value }, () => 'Đã cộng ' + TRAIT_LABEL[trait]),
        }),
      ),

      ui.section({ title: 'Thân thể' }),
      ui.charRow('Thương thế', (n) => setNum(n.thuongThe)),
      ui.line(
        ui.button({ text: 'Hồi phục thương thế', onClick: () => runAction('hoiPhuc', {}, () => 'Đã hồi phục thương thế') }),
        ui.button({ text: 'Reset nhờn thuốc', onClick: () => runAction('resetThuoc', {}, () => 'Đã reset nhờn thuốc') }),
      ),
    );
  }),
};
