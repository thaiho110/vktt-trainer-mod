// 🧪 Linh bổ: one-cell tâm pháp (content/items/linh_bo.yaml), 12 kinds × every element + Vô sắc,
// each buffing ONE thing. Placed like thần khí: no nghịch, fully mastered, no realm requirement.
import { getCharacter, getLiveCharacter } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { getElementLabel } from '../core/spirit_root.js';
import { BUFF_PREFIX, grantAndPlace, grantAndPlaceAll, gridElements, isBuffItem, loadItems } from '../core/items.js';
import { panelMount } from '../ui/kit.js';

const ELEMENTS = ['vo_sac', 'kim', 'moc', 'thuy', 'hoa', 'tho', 'loi', 'bang', 'phong', 'am'];

const elementOf = (it) => (it.he && it.he[0]) || 'vo_sac';
const buffKey = (it) => it.id.slice(BUFF_PREFIX.length, it.id.length - elementOf(it).length - 1);

function countOnGrid(n) {
  return ((n && n.kinhMach && n.kinhMach.manh) || []).filter((m) => m && isBuffItem(m.item)).length;
}

export default {
  id: 'linh_bo',
  title: '🧪 Linh bổ',
  actions: {
    // Remove every linh bổ from the grid and the bag.
    goLinhBo(actEnv) {
      const n = getCharacter(actEnv);
      if (!n) return undefined;
      if (n.kinhMach && Array.isArray(n.kinhMach.manh)) n.kinhMach.manh = n.kinhMach.manh.filter((m) => !(m && isBuffItem(m.item)));
      if (n.tuiDo) Object.keys(n.tuiDo).filter(isBuffItem).forEach((id) => { delete n.tuiDo[id]; });
      return 'Trainer · Gỡ hết linh bổ';
    },
  },
  mount: panelMount((el, ui) => {
    const all = loadItems(BUFF_PREFIX);
    if (!all.length) { el.append(ui.empty({ text: 'Chưa nạp được linh bổ (xem nhật ký mod).' })); return; }
    // Default element: the grid's most common colour (exact match = strongest), else Vô sắc.
    const grid = gridElements(getLiveCharacter());
    let element = ELEMENTS.includes(grid[0]) ? grid[0] : 'vo_sac';

    const list = ui.region((box, r) => {
      const items = all.filter((it) => elementOf(it) === element);
      const placed = new Set(((getLiveCharacter() || {}).kinhMach || {}).manh?.map((m) => m && m.item) || []);
      box.append(
        r.line(r.button({
          text: `⚡ Đặt cả bộ ${getElementLabel(element)} (${items.length} món)`, kind: 'chinh',
          onClick: () => grantAndPlaceAll(items.filter((it) => !placed.has(it.id))),
        })),
        ...items.map((it) => r.listRow(
          r.div('', r.text(it.ten), r.note(it.goi_y || '')),
          placed.has(it.id)
            ? r.badge({ text: 'đang vận hành', tone: 'green' })
            : r.button({ text: 'Đặt', kind: 'nho', onClick: () => grantAndPlace(it.id, it.ten) }),
        )),
      );
    });
    ui.watch(() => {
      const n = getLiveCharacter();
      return ((n && n.kinhMach && n.kinhMach.manh) || []).map((m) => m && m.item).filter(isBuffItem).join(',');
    }, list.refresh);

    const kinds = new Set(all.map(buffKey)).size;
    el.append(
      ui.note(`${kinds} loại tâm pháp 1 ô, mỗi món bổ MỘT chỉ số, đủ mọi hệ. Tự đặt chỗ không sinh nghịch, luyện hóa trọn ngay, không cần cảnh giới. Đúng màu ô thì mạnh nhất; Vô sắc không bao giờ nghịch.`),
      ui.charRow('Màu lưới (ô đã thông)', (n) => {
        const g = gridElements(n);
        return g.length ? g.map(getElementLabel).join(' – ') : 'toàn xám';
      }),
      ui.charRow('Đang vận hành', (n) => countOnGrid(n) + ' linh bổ'),
      ui.select({
        options: ELEMENTS.map((e) => ({ value: e, label: 'Hệ ' + getElementLabel(e) + (grid.includes(e) ? '  (có trên lưới)' : '') })),
        value: element,
        onChange: (v) => { element = v; list.refresh(); },
      }),
      list.el,
      ui.line(ui.button({
        text: '🧹 Gỡ hết linh bổ',
        onClick: () => runAction('goLinhBo', {}, () => '🧹 Đã gỡ hết linh bổ (khỏi kinh mạch & túi).'),
      })),
    );
  }),
};
