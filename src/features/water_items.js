// 🌊 Pháp bảo Thủy/Băng (chính đạo): items from content/items/phap_bao_thuy.yaml, grouped by realm.
import { GREAT_REALM } from '../core/enum.js';
import { getElementLabel } from '../core/spirit_root.js';
import { WATER_PREFIX, banMenhRune, grantAndPlace, grantToBag, loadItems } from '../core/items.js';
import { panelMount } from '../ui/kit.js';

const REALM_LABELS = Object.values(GREAT_REALM);

export default {
  id: 'phap_bao_thuy',
  title: '🌊 Pháp bảo Thủy/Băng',
  // Placing uses the 'placeItem' action registered by the Thần khí feature.
  mount: panelMount((el, ui) => {
    const row = (it) => {
      const c = it.chieu || {};
      return ui.listRow(
        ui.div('display:flex;align-items:center;gap:6px;', ui.itemIcon({ id: it.id }),
          ui.text(it.ten + '  · ' + (it.he || []).map(getElementLabel).join('/') + ' · ' + (c.dang || '?')
            + ' · uy ' + (c.uy != null ? c.uy : '?') + ' · BM: ' + banMenhRune(it))),
        ui.button({ text: 'Đặt', kind: 'nho', onClick: () => grantAndPlace(it.id, it.ten) }),
        ui.button({ text: 'Vào túi', kind: 'nho', onClick: () => grantToBag(it.id, it.ten) }),
      );
    };

    const items = loadItems(WATER_PREFIX);
    if (!items.length) {
      el.append(ui.empty({ text: 'Chưa nạp được vật phẩm (xem nhật ký mod).' }));
      return;
    }
    // Highest realm first.
    const realms = Array.from(new Set(items.map((it) => it.canh_gioi || 0))).sort((a, b) => b - a);

    el.append(ui.note('Bộ pháp bảo cân bằng (KHÔNG mạnh như thần khí). Dùng làm BẢN MỆNH (có nội tại văn) lẫn ĐẶT vào kinh mạch.'));
    realms.forEach((cg) => {
      const group = items.filter((it) => (it.canh_gioi || 0) === cg);
      el.append(
        ui.section({ title: (REALM_LABELS[cg] || 'Cảnh giới ' + cg) + ' (phẩm ' + group[0].pham_cap + ')' }),
        ...group.map(row),
      );
    });
    el.append(ui.note('BM = nội tại văn khi làm bản mệnh. "Vào túi" để hiến tế làm bản mệnh; "Đặt" để gắn thẳng vào kinh mạch.'));
  }),
};
