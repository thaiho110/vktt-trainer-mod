// 💎 Tài nguyên: linh thạch, cống hiến, thọ nguyên of the player.
import { getCharacter, getRealmLabel, setNum, formatCompact } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { panelMount } from '../ui/kit.js';
import { LIMITS, MAX, addClamped } from '../core/limits.js';

const FIELDS = Object.freeze([
  ['linhThach', 'Linh thạch'], ['congHien', 'Cống hiến'], ['thoNguyenThem', 'Thọ nguyên (năm)'],
]);

// Add arg.sl to a numeric field, kept in [0, LIMITS[field]]; returns the life-log line.
const addField = (field, label) => (actEnv, arg) => {
  const n = getCharacter(actEnv);
  if (!n) return undefined;
  const before = setNum(n[field]);
  n[field] = addClamped(before, arg.sl, LIMITS[field]);
  const diff = n[field] - before;
  const capped = n[field] === LIMITS[field] ? ' (đã chạm mức tối đa)' : '';
  return `Trainer · ${label} ${diff >= 0 ? '+' : ''}${formatCompact(diff)}${capped}`;
};

export default {
  id: 'tai_nguyen',
  title: '💎 Tài nguyên',
  actions: {
    linhThach: addField('linhThach', 'Linh thạch'),
    congHien: addField('congHien', 'Cống hiến'),
    thoNguyen: addField('thoNguyenThem', 'Thọ nguyên (năm)'),
    // Repair numbers that broke (NaN, Infinity, past MAX), e.g. from an old save or another mod.
    gioiHan(actEnv) {
      const n = getCharacter(actEnv);
      if (!n) return undefined;
      const fixed = [];
      const fix = (obj, key, label, max = MAX) => {
        const v = obj[key];
        if (typeof v !== 'number' || (Number.isFinite(v) && Math.abs(v) <= max)) return;
        obj[key] = Number.isNaN(v) ? 0 : Math.sign(v) * max;
        fixed.push(label);
      };
      FIELDS.forEach(([f, label]) => fix(n, f, label));
      if (n.chiSo && typeof n.chiSo === 'object') Object.keys(n.chiSo).forEach((k) => fix(n.chiSo, k, k));
      fix(n, 'tucTue', 'hệ số tu luyện', LIMITS.tucTue);
      return 'Trainer · Sửa số lỗi: ' + (fixed.length ? fixed.join(', ') : 'không có số nào lỗi');
    },
  },
  mount: panelMount((el, ui) => {
    el.append(
      ui.charRow('Nhân vật', (n) => (n.ten || '?') + ' · ' + getRealmLabel(n)),
      ui.charRow('Tuổi', (n) => setNum(n.tuoi)),

      ui.note(`Không giới hạn: cộng bao nhiêu cũng được, tới tối đa ${formatCompact(MAX)} (số lớn hơn làm game tính sai). Số lớn được viết gọn, ví dụ 1,5 tỷ.`),
      ui.line(ui.button({ text: 'Sửa số lỗi', kind: 'nho', onClick: () => runAction('gioiHan', {}, () => 'Đã kiểm và sửa các số lỗi (xem Nhật ký).') })),

      ui.section({ title: 'Linh thạch' }),
      ui.charRow('Hiện có', (n) => formatCompact(n.linhThach)),
      ui.amountPicker({
        presets: [{ text: '+1.000', value: 1000 }, { text: '+10.000', value: 10000 }, { text: '+100.000', value: 100000 }],
        onApply: (sl) => runAction('linhThach', { sl }, (r) => 'Linh thạch: ' + formatCompact(r.nv.linhThach)),
      }),

      ui.section({ title: 'Cống hiến' }),
      ui.charRow('Hiện có', (n) => formatCompact(n.congHien)),
      ui.amountPicker({
        presets: [{ text: '+100', value: 100 }, { text: '+1.000', value: 1000 }],
        onApply: (sl) => runAction('congHien', { sl }, (r) => 'Cống hiến: ' + formatCompact(r.nv.congHien)),
      }),

      ui.section({ title: 'Thọ nguyên (năm)' }),
      ui.charRow('Đã cộng thêm', (n) => formatCompact(n.thoNguyenThem)),
      ui.amountPicker({
        presets: [{ text: '+100', value: 100 }, { text: '+500', value: 500 }],
        onApply: (sl) => runAction('thoNguyen', { sl }, (r) => 'Thọ nguyên thêm: ' + formatCompact(r.nv.thoNguyenThem)),
      }),
    );
  }),
};
