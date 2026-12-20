// 🕳️ Kinh mạch: open every cell, recolour the whole grid to the linh căn, reset the tẩy tủy cap.
import { getCharacter, setNum } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { countAcupoints, countForeignCells, fillGridWithRoot, makeAllAcupoints, recalcGrid, tayTurns } from '../core/meridian.js';
import { describeSpiritRoot } from '../core/spirit_root.js';
import { panelMount } from '../ui/kit.js';

function countCells(n) {
  const cells = n && n.kinhMach && n.kinhMach.trangThai;
  if (!Array.isArray(cells)) return { open: 0, total: 0 };
  return { open: cells.filter((s) => s === 'thong').length, total: cells.length };
}
const cellsText = (n) => {
  const c = countCells(n);
  return c.open + (c.total ? ' / ' + c.total : '');
};
const foreignText = (n) => {
  const c = countForeignCells(n);
  return c.foreign ? c.foreign + ' / ' + c.total + ' ô' : 'không còn (kín màu)';
};
const huyetText = (n) => {
  const c = countAcupoints(n);
  return c.huyet + (c.total ? ' / ' + c.total + ' ô' : '');
};
const tayText = (n) => tayTurns(n)
  .map((t) => t.name + ' ' + (t.left == null ? '?' : t.left) + '/' + (t.cap == null ? '?' : t.cap))
  .join(' · ');

const EXTRA_TURNS = 10;

export default {
  id: 'kinh_mach',
  title: '🕳️ Kinh mạch',
  actions: {
    // Every cell -> 'thong', ignoring region / open-count / adjacency limits; then recalc output & passives.
    thongKinhMach(actEnv) {
      const n = getCharacter(actEnv);
      const grid = n && n.kinhMach;
      if (!grid || !Array.isArray(grid.trangThai)) return undefined;
      grid.trangThai.fill('thong');
      recalcGrid(n, actEnv.content);
      return 'Trainer · Thông hết kinh mạch (' + cellsText(n) + ' ô)';
    },
    // Grey / thể chất-forced cells -> nearest linh căn colour. Pieces stay where they are.
    toKinLuoi(actEnv) {
      const n = getCharacter(actEnv);
      if (!n || !n.kinhMach) return undefined;
      const changed = fillGridWithRoot(n, actEnv.content);
      if (!changed) return undefined;
      recalcGrid(n, actEnv.content);
      return `Trainer · Tẩy kinh ${changed} ô sang hệ linh căn`;
    },
    // Every cell (except the đan điền) becomes a huyệt khiếu: pieces on them get hệ số ×2 +0.25/huyệt.
    huyetKhapLuoi(actEnv) {
      const n = getCharacter(actEnv);
      if (!n || !n.kinhMach) return undefined;
      const added = makeAllAcupoints(n, actEnv.content);
      if (!added) return undefined;
      recalcGrid(n, actEnv.content);
      return `Trainer · Khai ${added} huyệt khiếu (${huyetText(n)})`;
    },
    // Forget the used tẩy tủy count (pills work again this life) and give free recolour turns.
    hoiLuotTay(actEnv, arg) {
      const n = getCharacter(actEnv);
      const km = n && n.kinhMach;
      if (!km) return undefined;
      km.daTay = [0, 0, 0];
      if (!km.cho || typeof km.cho !== 'object') km.cho = { mo: 0, doiMau: 0 };
      km.cho.doiMau = setNum(km.cho.doiMau) + Math.max(0, setNum(arg.them, EXTRA_TURNS));
      return 'Trainer · Hồi lượt tẩy tủy (+' + Math.max(0, setNum(arg.them, EXTRA_TURNS)) + ' lượt chuyển hệ)';
    },
  },
  mount: panelMount((el, ui) => {
    el.append(
      ui.section({ title: 'Thông kinh mạch' }),
      ui.charRow('Ô đã thông', cellsText),
      ui.note('Thông HẾT toàn bộ ô — bỏ qua giới hạn vùng/lượt mở để có tối đa chỗ đặt mảnh & thần khí.'),
      ui.line(ui.button({
        text: '🕳️ Thông hết kinh mạch', kind: 'chinh',
        onClick: () => runAction('thongKinhMach', {}, (r) => '🕳️ Đã thông ' + cellsText(r.nv) + ' ô kinh mạch'),
      })),

      ui.section({ title: 'Màu kinh mạch' }),
      ui.charRow('Linh căn', describeSpiritRoot),
      ui.charRow('Ô xám / lệch linh căn', foreignText),
      ui.note('Lưới game sinh ra luôn để một phần ô xám (Thiên 10%, Song/Tạp/Ngũ hành 15%, Biến dị 25%), thể chất có thể ép thêm ô Băng/Ám. '
        + 'Tô kín đổi hết các ô đó sang hệ linh căn gần nhất — mảnh đang đặt giữ nguyên, không tốn lượt tẩy tủy.'),
      ui.line(ui.button({
        text: '🎨 Tô kín lưới theo linh căn', kind: 'chinh',
        onClick: () => runAction('toKinLuoi', {}, (r) => {
          const c = countForeignCells(r.nv);
          return c.foreign ? '⚠ Còn ' + c.foreign + ' ô chưa đổi được.' : '🎨 Lưới đã kín màu linh căn.';
        }),
      })),

      ui.section({ title: 'Huyệt khiếu' }),
      ui.charRow('Ô là huyệt', huyetText),
      ui.note('Mảnh phủ lên huyệt có hệ số ×2, mỗi huyệt phủ thêm +0,25 (mảnh 5 ô phủ toàn huyệt = ×3). '
        + 'Biến MỌI ô (trừ đan điền) thành huyệt. Đổi linh căn / thể chất sẽ dựng lại lưới và mất các huyệt này — bấm lại sau khi đổi.'),
      ui.line(ui.button({
        text: '✨ Biến mọi ô thành huyệt', kind: 'chinh',
        onClick: () => runAction('huyetKhapLuoi', {}, (r) => '✨ Huyệt khiếu: ' + huyetText(r.nv)),
      })),

      ui.section({ title: 'Lượt tẩy tủy (của game)' }),
      ui.charRow('Còn lại kiếp này', tayText),
      ui.note('Game giới hạn mỗi loại đan tẩy tủy theo kiếp (8 / 6 / 3 × hệ số linh căn); hết thì "kinh mạch đã chai". '
        + 'Hồi lượt = xóa số đã dùng (uống đan lại được) và tặng thêm lượt chuyển hệ để tự đổi từng ô bằng giao diện game.'),
      ui.line(ui.button({
        text: '♻️ Hồi lượt tẩy tủy (+' + EXTRA_TURNS + ' lượt chuyển hệ)',
        onClick: () => runAction('hoiLuotTay', { them: EXTRA_TURNS }, (r) => '♻️ ' + tayText(r.nv) + ' · lượt chuyển hệ: ' + setNum(r.nv.kinhMach.cho && r.nv.kinhMach.cho.doiMau)),
      })),
    );
  }),
};
