// 😈 Ma Đạo (issue #40): items from content/items/ma_dao.yaml — capture seals per familiar kind and liễm tức gear.
import { CAPTURE_KINDS, MA_PREFIX, grantAndPlace, grantToBag, groupMaItems, loadItems } from '../core/items.js';
import { panelMount } from '../ui/kit.js';

export default {
  id: 'ma_dao',
  title: '😈 Ma Đạo',
  // Placing uses the 'placeItem' action registered by the Thần khí feature.
  mount: panelMount((el, ui) => {
    const row = (it, label) => ui.listRow(
      ui.div('display:flex;align-items:center;gap:6px;', ui.itemIcon({ id: it.id }), ui.text(it.ten + '  · ' + label)),
      ui.button({ text: 'Đặt', kind: 'nho', onClick: () => grantAndPlace(it.id, it.ten) }),
      ui.button({ text: 'Vào túi', kind: 'nho', onClick: () => grantToBag(it.id, it.ten) }),
    );

    const { capture, conceal } = groupMaItems(loadItems(MA_PREFIX));
    if (!capture.length && !conceal.length) {
      el.append(ui.empty({ text: 'Chưa nạp được vật phẩm (xem nhật ký mod).' }));
      return;
    }
    el.append(
      ui.section({ title: 'Ấn thu phục' }),
      ui.note('Hạ gục địch bằng chiêu của ấn thì thu phục nó (đúng loại). Tỉ lệ thu do game tính theo độ khó của địch; '
        + 'địch cảnh giới quá cao so với bậc Ngự Linh của bạn thì không thu được.'),
      ...capture.map((it) => row(it, CAPTURE_KINDS[it.ngu_linh.loai] || it.ngu_linh.loai)),
      ui.section({ title: 'Liễm tức' }),
      ui.note('Liễm tức trừ thẳng vào ma khí tỏa ra (tối đa 100): giấu ma khí trước chính đạo, khó bị truy đuổi.'),
      ...conceal.map((it) => row(it, '+' + it.bi_dong.an_tuc + ' liễm tức')),
    );
  }),
};
