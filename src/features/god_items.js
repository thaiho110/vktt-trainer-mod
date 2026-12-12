// 🔱 Thần khí: grant + auto-place god items (content/items/than_khi.yaml) — single-element pieces for every
// element and multi-element pieces for every grid colour combination — plus built-in grade 8 items.
import { getCharacter, getAllItems, getLiveCharacter } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { getElementLabel, hasSinhPair } from '../core/spirit_root.js';
import {
  GOD_KINDS, bestGodItem, checkItemsLoaded, grantAndPlace, grantAndPlaceAll, grantToBag, gridElements,
  isGodItem, isLegacyItem, isPlaceable, loadGodItems, placeItemAction,
} from '../core/items.js';
import { panelMount } from '../ui/kit.js';

// God items and leftovers from the old JS-defined ids.
const isRemovable = (id) => isGodItem(id) || isLegacyItem(id);

function countGodItems(n) {
  if (!n) return 0;
  const onGrid = ((n.kinhMach && n.kinhMach.manh) || []).filter((m) => m && isRemovable(m.item)).length;
  const inBag = Object.keys(n.tuiDo || {}).filter(isRemovable).length;
  return onGrid + inBag;
}

const elementsText = (he) => (he.length ? he.map(getElementLabel).join(' – ') : 'toàn xám');
const liveGrid = () => gridElements(getLiveCharacter());

export default {
  id: 'than_khi',
  title: '🔱 Thần khí',
  actions: {
    placeItem: placeItemAction,
    // Remove every trainer god item (and old-version leftovers) from the grid and the bag.
    goThanKhi(actEnv) {
      const n = getCharacter(actEnv);
      if (!n) return undefined;
      if (n.kinhMach && Array.isArray(n.kinhMach.manh)) n.kinhMach.manh = n.kinhMach.manh.filter((m) => !(m && isRemovable(m.item)));
      if (n.tuiDo) Object.keys(n.tuiDo).filter(isRemovable).forEach((id) => { delete n.tuiDo[id]; });
      return 'Trainer · Gỡ hết thần khí';
    },
  },
  ready: () => checkItemsLoaded(),
  mount: panelMount((el, ui) => {
    let kind = 'cong';

    // Everything that depends on the kind or on the grid colours.
    const body = ui.region((box, r) => {
      const items = loadGodItems(kind);
      if (!items.length) { box.append(r.empty({ text: 'Chưa nạp được vật phẩm (xem nhật ký mod).' })); return; }
      const colors = liveGrid();
      const best = bestGodItem(items, colors);
      const singles = items.filter((it) => it.he.length === 1);
      const combos = items.filter((it) => it.he.length > 1);
      const singlesForGrid = colors.length
        ? colors.map((c) => singles.find((it) => it.he[0] === c)).filter(Boolean)
        : singles.filter((it) => it.he[0] === 'vo_sac');
      const matches = (it) => colors.length > 0 && colors.every((c) => it.he.includes(c));

      box.append(
        r.section({ title: 'Theo lưới kinh mạch' }),
        r.line(r.button({ text: '🛡 Vô sắc — không bao giờ nghịch', onClick: () => {
          const vo = items.find((it) => it.he.length === 1 && it.he[0] === 'vo_sac');
          if (vo) grantAndPlace(vo.id, vo.ten);
        } })),
        best ? r.line(r.button({ text: '⚡ ' + best.ten, kind: 'chinh', onClick: () => grantAndPlace(best.id, best.ten) })) : null,
        r.note('Một mảnh phủ đủ màu lưới (đa hệ khi lưới nhiều màu).'),
        singlesForGrid.length ? r.line(r.button({
          text: '🧩 Bộ đơn hệ theo màu lưới (' + singlesForGrid.length + ' mảnh)',
          onClick: () => grantAndPlaceAll(singlesForGrid),
        })) : null,
        r.note('Mỗi màu một mảnh 1 ô, đặt đúng màu nên khớp trọn từng ô.'),

        r.section({ title: 'Đơn hệ' }),
        r.line(...singles.map((it) => r.button({ text: getElementLabel(it.he[0]), kind: 'nho', onClick: () => grantAndPlace(it.id, it.ten) }))),
        r.note('Vô sắc không bao giờ sinh nghịch (không khắc ô, không khắc mảnh bên cạnh) nhưng trên ô có màu chỉ khớp nửa; đặt đúng màu mạnh hơn khoảng 20%.'),

        r.section({ title: 'Đa hệ (tổ hợp linh căn)' }),
        r.scrollBox(260, ...combos.map((it) => r.listRow(
          r.div('display:flex;flex-wrap:wrap;align-items:center;gap:6px;',
            r.text(elementsText(it.he)),
            hasSinhPair(it.he) ? r.badge({ text: 'tương sinh ×1,1', tone: 'green' }) : null,
            matches(it) ? r.badge({ text: 'khớp lưới', tone: 'gold' }) : null),
          r.button({ text: 'Đặt', kind: 'nho', onClick: () => grantAndPlace(it.id, it.ten) }),
        ))),
        r.note('Tổ hợp có cặp tương khắc đã kèm hệ trung gian, nên không sinh điểm nghịch (phản phệ).'),
      );
    });
    // Rebuild when the grid colours change (linh căn đổi, tẩy kinh, mở thêm ô…).
    ui.watch(() => liveGrid().join(','), body.refresh);

    const builtInGrade8 = ui.collapse({
      title: '📜 Vật phẩm phẩm 8 có sẵn trong game',
      mount: (box) => {
        const list = getAllItems()
          .filter((it) => it && +it.pham_cap === 8 && !isGodItem(it.id))
          .sort((a, b) => String(a.loai + a.ten).localeCompare(String(b.loai + b.ten)));
        if (!list.length) { box.append(ui.empty({ text: 'Không tìm thấy.' })); return; }
        box.append(ui.scrollBox(260, ...list.map((it) => ui.listRow(
          ui.div('display:flex;align-items:center;gap:6px;', ui.itemIcon({ id: it.id }),
            ui.text(it.ten + '  · ' + it.loai + (it.he && it.he.length ? ' · ' + it.he.map(getElementLabel).join('/') : ''))),
          isPlaceable(it) ? ui.button({ text: 'Đặt', kind: 'nho', onClick: () => grantAndPlace(it.id, it.ten) }) : null,
          ui.button({ text: 'Vào túi', kind: 'nho', onClick: () => grantToBag(it.id, it.ten) }),
        ))));
      },
    });

    el.append(
      ui.note('Thêm vào túi + TỰ ĐẶT vào kinh mạch ở chỗ KHÔNG sinh nghịch, luyện hóa trọn ngay (×1,1), bỏ qua yêu cầu cảnh giới. Nếu chỗ hợp màu đều sinh nghịch thì tự đặt bản Vô sắc.'),
      ui.charRow('Màu lưới (ô đã thông)', (n) => elementsText(gridElements(n))),
      ui.charRow('Đang có', (n) => countGodItems(n) + ' thần khí'),
      ui.radio({
        options: Object.entries(GOD_KINDS).map(([value, k]) => ({ value, label: k.label })),
        value: kind, inline: true,
        onChange: (v) => { kind = v; body.refresh(); },
      }),
      body.el,
      ui.section({ title: 'Khác' }),
      builtInGrade8,
      ui.line(ui.button({
        text: '🧹 Gỡ hết thần khí',
        onClick: () => {
          const before = countGodItems(getLiveCharacter());
          runAction('goThanKhi', {}, () => (before > 0 ? '🧹 Đã gỡ ' + before + ' thần khí (khỏi kinh mạch & túi).' : 'Không có thần khí nào để gỡ.'));
        },
      })),
    );
  }),
};
