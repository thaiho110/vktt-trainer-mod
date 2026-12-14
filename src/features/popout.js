// 🪟 Cửa sổ riêng: open every trainer panel in a separate browser window, beside the game instead of on it.
import { toast } from '../core/env.js';
import { closePopout, onPopoutChange, openPopout, popoutOpen } from '../core/popout.js';
import { panelMount } from '../ui/kit.js';

export const POPOUT_ID = 'cua_so';

// The panels the window can show: every feature except this one. index.js hands the list over, so this file
// never imports index.js: the game cannot load a mod whose imports go round in a cycle.
let features = [];
export const setFeatureList = (list) => { features = list; };
const panels = () => features.filter((f) => f.id !== POPOUT_ID);

export default {
  id: POPOUT_ID,
  title: '🪟 Cửa sổ riêng',
  mount: panelMount((el, ui) => {
    const status = ui.region((box, r) => {
      box.append(
        r.row({ label: 'Cửa sổ riêng', value: popoutOpen() ? 'đang mở' : 'chưa mở' }),
        r.presets(
          r.button({
            text: popoutOpen() ? '🪟 Đưa lên trước' : '🪟 Mở cửa sổ riêng',
            kind: 'chinh',
            onClick: () => { const err = openPopout(panels()); if (err) toast('⚠ ' + err); },
          }),
          popoutOpen() ? r.button({ text: '✕ Đóng', onClick: () => closePopout() }) : null,
        ),
      );
    });
    const off = onPopoutChange(() => status.refresh());
    ui.scope.add(off);
    el.append(
      ui.note('Mở mọi bảng Trainer trong một cửa sổ trình duyệt riêng, để kê cạnh game (hoặc sang màn hình khác) thay vì che lên game. Chọn bảng ở ô trên cùng của cửa sổ. Thông báo hiện cả ở dòng cuối cửa sổ.'),
      status.el,
      ui.note('Cửa sổ tự đóng khi tải lại game. Trình duyệt chặn popup thì hãy cho phép popup cho trang game. Trên điện thoại cửa sổ mở thành thẻ mới nên không tiện bằng.'),
    );
  }, { needsRun: false }),
};
