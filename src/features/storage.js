// 🎒 Túi chứa đồ: equip a storage item in the tru_vat slot at any realm, or the best item in every slot.
import { getBag, getCharacter, getCharacterStorage, getItemDef, getLiveCharacter, setNum } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { SLOTS, equipBest } from '../core/equip.js';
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
    trangBiTotNhat(actEnv) {
      const n = getCharacter(actEnv);
      if (!n) return undefined;
      const changed = equipBest(n, actEnv.content);
      const name = (id) => (getItemDef(id, actEnv.content) || {}).ten || id;
      return changed.length ? 'Trainer · Trang bị: ' + changed.map((c) => name(c.id)).join(', ') : undefined;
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
      ui.section({ title: 'Trang bị' }),
      ...SLOTS.map((s) => ui.charRow(s.ten, (n) => {
        const id = n.trangBi && n.trangBi[s.o];
        return id ? ((getItemDef(id) || {}).ten || id) : '—';
      })),
      ui.charRow('Bản mệnh', (n) => (n.natal && n.natal.item ? ((getItemDef(n.natal.item) || {}).ten || n.natal.item) : '—')),
      ui.button({
        text: '⭐ Đồ tốt nhất cho mọi ô',
        onClick: () => {
          const live = getLiveCharacter();
          const before = { ...((live && live.trangBi) || {}) };
          const hadNatal = !!(live && live.natal);
          runAction('trangBiTotNhat', {}, (r) => {
            const now = (r.nv && r.nv.trangBi) || {};
            const changed = SLOTS.filter((s) => now[s.o] && now[s.o] !== before[s.o]).map((s) => s.ten + ': ' + ((getItemDef(now[s.o]) || {}).ten || now[s.o]));
            const natal = r.nv && r.nv.natal;
            if (!hadNatal && natal) changed.push('Bản mệnh: ' + ((getItemDef(natal.item) || {}).ten || natal.item));
            return changed.length ? '⭐ ' + changed.join(' · ') : 'Mọi ô đã có đồ tốt nhất.';
          });
        },
      }),
      ui.note('Xếp hạng theo cách game tự chọn đồ. Phương tiện chỉ lấy loại hợp cảnh giới (cao hơn thì game không dùng). '
        + 'Dị hỏa đã luyện hóa và bản mệnh đang có được giữ nguyên. Đồ cũ ở lại trong túi. '
        + 'Chưa có bản mệnh (từ Trúc Cơ) thì nhận món tốt nhất mà tế luyện chấp nhận ở cảnh giới hiện tại, như tế luyện thành công nhưng không tốn linh thạch, thọ nguyên.'),
    );
  }),
};
