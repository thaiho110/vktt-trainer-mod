// 🔥 Dị hỏa: put any strange fire in the body without the refining fight, raise its tier / grade,
// fuse a second element, clear fire toxin.
import { getCharacter, getLiveCharacter } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import {
  FIRE_ELEMENTS, MAX_FIRE_GRADE, clearFireToxin, describeFire, disperseFire, elementsText, fireSummary,
  listFires, maxFireTier, refineFire, setFireExtraElement, setFireGrade, styleLabel,
} from '../core/fire.js';
import { getElementLabel } from '../core/spirit_root.js';
import { panelMount } from '../ui/kit.js';

const withChar = (fn) => (actEnv, arg) => {
  const n = getCharacter(actEnv);
  if (!n) return undefined;
  const err = fn(n, arg, actEnv.content);
  return err ? 'Trainer: ' + err : undefined;
};

export default {
  id: 'di_hoa',
  title: '🔥 Dị hỏa',
  actions: {
    hoaNhapThan: withChar((n, arg) => refineFire(n, arg.id)),
    hoaBacToiDa: withChar((n, arg, c) => maxFireTier(n, c)),
    hoaNangPham: withChar((n, arg, c) => setFireGrade(n, arg.grade, c)),
    hoaThemHe: withChar((n, arg, c) => setFireExtraElement(n, arg.he, c)),
    hoaXoaDoc: withChar((n) => { clearFireToxin(n); }),
    hoaTan: withChar((n) => disperseFire(n)),
  },
  mount: panelMount((el, ui) => {
    const fires = listFires();
    const current = () => {
      const n = getLiveCharacter();
      return n && n.fire ? JSON.stringify([n.fire, n.fireToxin]) : '';
    };
    const done = (msg) => () => msg;

    const controls = ui.region((box, r) => {
      const n = getLiveCharacter();
      const d = describeFire(n);
      if (!d) { box.append(r.note('Chưa có ngọn lửa nào nhập thân: chọn một ngọn ở danh sách dưới.')); return; }
      const base = d.item.he && d.item.he.length ? d.item.he : ['hoa'];
      let grade = String(d.grade);
      let he = n.fire.extraHe || '';
      box.append(
        r.presets(
          r.button({ text: '⏫ Bậc tối đa', onClick: () => runAction('hoaBacToiDa', {}, done('Lửa lên bậc tối đa.')) }),
          r.button({ text: '🧊 Xóa hỏa độc', onClick: () => runAction('hoaXoaDoc', {}, done('Đã xóa hỏa độc.')) }),
          r.button({ text: 'Tán lửa', onClick: () => runAction('hoaTan', {}, done('Đã tán lửa ra khỏi thân.')) }),
        ),
        r.inputRow(
          r.text('Phẩm'),
          r.select({
            options: Array.from({ length: MAX_FIRE_GRADE - (d.item.pham_cap || 1) + 1 }, (_, i) => String((d.item.pham_cap || 1) + i)).map((g) => ({ value: g, label: 'Phẩm ' + g })),
            value: grade,
            onChange: (v) => { grade = v; },
          }),
          r.button({ text: 'Đặt', kind: 'nho', onClick: () => runAction('hoaNangPham', { grade: Number(grade) }, done('Đã đổi phẩm lửa.')) }),
        ),
        base.length < 2 ? r.inputRow(
          r.text('Hệ thứ hai'),
          r.select({
            options: [{ value: '', label: '(không)' }, ...FIRE_ELEMENTS.filter((e) => !base.includes(e)).map((e) => ({ value: e, label: getElementLabel(e) }))],
            value: he,
            onChange: (v) => { he = v; },
          }),
          r.button({ text: 'Dung hợp', kind: 'nho', onClick: () => runAction('hoaThemHe', { he }, done(he ? 'Lửa nhận thêm hệ ' + getElementLabel(he) + '.' : 'Đã bỏ hệ thứ hai.')) }),
        ) : null,
        r.note('Phẩm cao hơn thì trần bậc cao hơn; lửa hai hệ có thêm chiêu dung diễm và trần bậc +1.'),
      );
    });

    const list = ui.region((box, r) => {
      if (!fires.length) { box.append(r.empty({ text: 'Không đọc được danh sách dị hỏa.' })); return; }
      const n = getLiveCharacter();
      const mine = n && n.fire && n.fire.id;
      box.append(...fires.map((def) => r.listRow(
        r.div('', r.text(def.ten + ' · phẩm ' + (def.pham_cap || '?')), r.note(elementsText(def.he && def.he.length ? def.he : ['hoa']) + (def.kieu_di_hoa ? ' · ' + styleLabel(def.kieu_di_hoa) : ''))),
        def.id === mine
          ? r.badge({ text: 'trong thân', tone: 'gold' })
          : r.button({ text: 'Nhập thân', kind: 'nho', onClick: () => runAction('hoaNhapThan', { id: def.id }, done(def.ten + ' đã nhập thân.')) }),
      )));
    });
    ui.watch(current, () => { controls.refresh(); list.refresh(); });

    el.append(
      ui.charRow('Lửa trong thân', fireSummary),
      ui.charRow('Hỏa độc', (n) => String(n.fireToxin || 0)),
      ui.note('Nhập thân ngay, không phải đánh hỏa linh, không bị phản phệ. Ngọn cũ (nếu có) bị thay.'),
      controls.el,
      ui.section({ title: 'Các ngọn dị hỏa' }),
      list.el,
    );
  }),
};
