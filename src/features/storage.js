// 🎒 Túi chứa đồ: equip a storage item in the tru_vat slot at any realm.
import { getBag, getCharacter, getCharacterStorage, getItemDef, setNum } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { panelMount } from '../ui/kit.js';

const BAGS = [
  { id: 'item.can_khon_gioi', name: 'Càn Khôn Giới', text: '🎒 Túi tốt nhất — Càn Khôn Giới (+60)' },
  { id: 'item.tu_bao_bon', name: 'Tụ Bảo Bồn', text: '💰 Túi buôn bán — Tụ Bảo Bồn (+50, mua rẻ/bán đắt)' },
];

const capacityText = (n) => {
  const cap = getCharacterStorage(n);
  return cap != null ? cap + ' ô' : '—';
};

export default {
  id: 'tui_do',
  title: '🎒 Túi chứa đồ',
  actions: {
    deoTui(actEnv, arg) {
      const n = getCharacter(actEnv);
      if (!n) return undefined;
      const id = arg.id || BAGS[0].id;
      const bag = getBag(n);
      if (setNum(bag[id]) < 1) bag[id] = 1;
      const def = getItemDef(id, actEnv.content);
      if (def && def.tru_vat != null) {
        if (!n.trangBi || typeof n.trangBi !== 'object') n.trangBi = {};
        n.trangBi.tru_vat = id;
      }
      return 'Trainer · Đeo ' + ((def && def.ten) || id);
    },
  },
  mount: panelMount((el, ui) => {
    el.append(
      ui.charRow('Sức chứa', capacityText),
      ui.charRow('Đang đeo', (n) => {
        const id = n.trangBi && n.trangBi.tru_vat;
        return id ? ((getItemDef(id) || {}).ten || id) : 'chưa đeo túi';
      }),
      ...BAGS.map((b) => ui.line(
        ui.itemIcon({ id: b.id }),
        ui.button({ text: b.text, onClick: () => runAction('deoTui', { id: b.id }, (r) => '🎒 Đã đeo ' + b.name + ' · sức chứa ' + capacityText(r.nv)) }),
      )),
    );
  }),
};
