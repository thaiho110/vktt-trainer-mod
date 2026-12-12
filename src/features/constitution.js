// 🦴 Căn cốt: change thể chất (constitution). It sets the kinh mạch template and the body traits,
// so the grid is rebuilt for the new body (src/core/meridian.js rebuildGrid).
import { getCharacter, getLiveCharacter, setNum } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { applyRoots } from '../core/roots.js';
import { describeConstitution, describeTraits, listConstitutions } from '../core/constitution.js';
import { describeSpiritRoot } from '../core/spirit_root.js';
import { panelMount } from '../ui/kit.js';

export default {
  id: 'can_cot',
  title: '🦴 Căn cốt',
  actions: {
    // arg: { theChat, fill }. Linh căn kept.
    doiTheChat(actEnv, arg) {
      if (!arg.theChat) return undefined;
      return applyRoots(actEnv, getCharacter(actEnv), { theChat: arg.theChat, fill: arg.fill });
    },
    // arg: { theChat?, pham?, he?, fill } — both in one rebuild (new-life dialog).
    datCanCot(actEnv, arg) {
      return applyRoots(actEnv, getCharacter(actEnv), arg);
    },
  },
  mount: panelMount((el, ui) => {
    let fill = true;
    const { normal, bloodline } = listConstitutions();
    const current = () => (getLiveCharacter() || {}).theChat;
    const apply = (def) => runAction('doiTheChat', { theChat: def.id, fill }, (r) => 'Thể chất: ' + describeConstitution(r.nv));

    const row = (r, def) => r.listRow(
      r.div('', r.text(def.ten + (def.ti_le ? `  · tỉ lệ ${def.ti_le}%` : '')), r.note(describeTraits(def) || def.mo_ta || '')),
      def.id === current()
        ? r.badge({ text: 'đang dùng', tone: 'gold' })
        : r.button({ text: 'Chọn', kind: 'nho', onClick: () => apply(def) }),
    );
    const list = ui.region((box, r) => {
      if (!normal.length) { box.append(r.empty({ text: 'Không đọc được danh sách thể chất.' })); return; }
      box.append(...normal.map((def) => row(r, def)));
    });
    const blood = ui.region((box, r) => {
      if (!bloodline.length) return;
      box.append(r.collapse({
        title: `🩸 Huyết mạch (${bloodline.length})`,
        mount: (inner) => { inner.append(r.scrollBox(260, ...bloodline.map((def) => row(r, def)))); },
      }));
    });
    ui.watch(current, () => { list.refresh(); blood.refresh(); });

    el.append(
      ui.charRow('Thể chất', describeConstitution),
      ui.charRow('Linh căn', describeSpiritRoot),
      ui.charRow('Chỉ số Căn cốt', (n) => setNum(n.chiSo && n.chiSo.can_cot)),
      ui.note('Đổi thể chất sẽ dựng lại lưới kinh mạch theo khuôn của thể chất mới (linh căn giữ nguyên); mảnh đang đặt được đặt lại nếu còn vừa. Chỉ số Căn cốt tăng ở bảng 📊 Chỉ số & thân thể.'),
      ui.checkbox({
        label: 'Tô kín màu linh căn', checked: fill,
        hint: 'Thể chất như Cửu Âm / Cửu U ép ô Băng / Ám; bật thì đổi hết sang hệ linh căn.',
        onChange: (on) => { fill = on; },
      }),
      ui.section({ title: 'Thể chất' }),
      list.el,
      blood.el,
    );
  }),
};
