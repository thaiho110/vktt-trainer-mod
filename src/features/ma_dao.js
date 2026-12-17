// 😈 Ma Đạo (issue #40): items from content/items/ma_dao.yaml — capture seals per familiar kind and liễm tức gear.
import { patchDemonAura } from '../core/conceal.js';
import { CAPTURE_KINDS, MA_PREFIX, grantAndPlace, grantToBag, groupMaItems, loadItems } from '../core/items.js';
import { panelMount } from '../ui/kit.js';

export default {
  id: 'ma_dao',
  title: '😈 Ma Đạo',
  boot: (tt, mod) => patchDemonAura(tt, mod),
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
      ui.note('Đặt một món lên kinh mạch (đang thông) là che 100% ma khí, dù tâm ma cao tới đâu: đất chính đạo không soi ra, kẻ truy đuổi khó bám dấu. '
        + 'Mỗi món còn cộng 100 liễm tức.'),
      ...conceal.map((it) => row(it, 'che 100% ma khí')),
    );
  }),
};
