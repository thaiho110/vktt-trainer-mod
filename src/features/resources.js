// 💎 Tài nguyên: linh thạch, cống hiến, thọ nguyên of the player.
import { getCharacter, getRealmLabel, setNum, formatNumber } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { panelMount } from '../ui/kit.js';
import { LIMITS, addClamped, clamp } from '../core/limits.js';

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
  const capped = n[field] === LIMITS[field] ? ' (đã chạm giới hạn)' : '';
  return `Trainer · ${label} ${diff >= 0 ? '+' : ''}${formatNumber(diff)}${capped}`;
};

export default {
  id: 'tai_nguyen',
  title: '💎 Tài nguyên',
  actions: {
    linhThach: addField('linhThach', 'Linh thạch'),
    congHien: addField('congHien', 'Cống hiến'),
    thoNguyen: addField('thoNguyenThem', 'Thọ nguyên (năm)'),
    // Bring every resource / trait back under its limit (fixes saves that already overflowed).
    gioiHan(actEnv) {
      const n = getCharacter(actEnv);
      if (!n) return undefined;
      const fixed = [];
      FIELDS.forEach(([f, label]) => {
        if (n[f] == null) return;
        const v = clamp(n[f], LIMITS[f]);
        if (v !== n[f]) { n[f] = v; fixed.push(label); }
      });
      if (n.chiSo && typeof n.chiSo === 'object') {
        Object.keys(n.chiSo).forEach((k) => {
          const v = n.chiSo[k];
          if (typeof v === 'number' && (v > LIMITS.chiSo || !isFinite(v))) { n.chiSo[k] = clamp(v, LIMITS.chiSo); fixed.push(k); }
        });
      }
      if (typeof n.tucTue === 'number' && (n.tucTue > LIMITS.tucTue || !isFinite(n.tucTue))) { n.tucTue = clamp(n.tucTue, LIMITS.tucTue); fixed.push('hệ số tu luyện'); }
      return 'Trainer · Đưa về giới hạn: ' + (fixed.length ? fixed.join(', ') : 'không có gì vượt');
    },
  },
  mount: panelMount((el, ui) => {
    el.append(
      ui.charRow('Nhân vật', (n) => (n.ten || '?') + ' · ' + getRealmLabel(n)),
      ui.charRow('Tuổi', (n) => setNum(n.tuoi)),

      ui.note(`Giới hạn: linh thạch ${formatNumber(LIMITS.linhThach)}, cống hiến ${formatNumber(LIMITS.congHien)}, thọ nguyên +${formatNumber(LIMITS.thoNguyenThem)} năm, chỉ số ${LIMITS.chiSo}.`),
      ui.line(ui.button({ text: 'Đưa về giới hạn', kind: 'nho', onClick: () => runAction('gioiHan', {}, () => 'Đã đưa các số quá lớn về giới hạn.') })),

      ui.section({ title: 'Linh thạch' }),
      ui.charRow('Hiện có', (n) => formatNumber(n.linhThach)),
      ui.amountPicker({
        presets: [{ text: '+1.000', value: 1000 }, { text: '+10.000', value: 10000 }, { text: '+100.000', value: 100000 }],
        onApply: (sl) => runAction('linhThach', { sl }, (r) => 'Linh thạch: ' + formatNumber(r.nv.linhThach)),
      }),

      ui.section({ title: 'Cống hiến' }),
      ui.charRow('Hiện có', (n) => formatNumber(n.congHien)),
      ui.amountPicker({
        presets: [{ text: '+100', value: 100 }, { text: '+1.000', value: 1000 }],
        onApply: (sl) => runAction('congHien', { sl }, (r) => 'Cống hiến: ' + formatNumber(r.nv.congHien)),
      }),

      ui.section({ title: 'Thọ nguyên (năm)' }),
      ui.charRow('Đã cộng thêm', (n) => formatNumber(n.thoNguyenThem)),
      ui.amountPicker({
        presets: [{ text: '+100', value: 100 }, { text: '+500', value: 500 }],
        onApply: (sl) => runAction('thoNguyen', { sl }, (r) => 'Thọ nguyên thêm: ' + formatNumber(r.nv.thoNguyenThem)),
      }),
    );
  }),
};
