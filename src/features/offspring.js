// 💒 Cầu tự: remove the conceive wait / chance limits, or give birth right away.
// Game limits (core/character/family): conceiveYear wait per partner; conceiveChance by realm,
// +0.03 per fail (conceiveFails), fails ≥ 50 ⇒ 100%.
import { logRecord } from '../core/env.js';
import { gameModule, getRun } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { partnerIds } from '../core/npc.js';
import { panelMount } from '../ui/kit.js';

export default {
  id: 'cau_tu',
  title: '💒 Cầu tự',
  actions: {
    // mode 'moKhoa': no wait + 100% for every partner (use the game's own Cầu Tự button).
    // mode 'sinh': call giveBirth() now with the first partner, skipping every condition.
    cauTu(actEnv, arg) {
      const run = actEnv && actEnv.run;
      if (!run || !run.npc) return undefined;
      const ids = partnerIds(run);
      if (arg.mode === 'sinh') {
        const fam = gameModule('core/character/family');
        if (!fam || typeof fam.giveBirth !== 'function' || !ids.length) { logRecord('cauTu: no giveBirth or no partner'); return undefined; }
        if (!run.family) run.family = { pending: [], members: [] };
        if (!Array.isArray(run.family.pending)) run.family.pending = [];
        if (!Array.isArray(run.family.members)) run.family.members = [];
        fam.giveBirth(actEnv, { partner: ids[0], due: run.nam });
        const p = run.npc[ids[0]];
        if (p) { delete p.conceiveYear; p.conceiveFails = 0; }
        return 'Trainer · Sinh con ngay với ' + ((p && p.ten) || 'đạo lữ');
      }
      ids.forEach((id) => {
        const p = run.npc[id];
        if (p) { delete p.conceiveYear; p.conceiveFails = 50; }
      });
      return ids.length ? `Trainer · Bỏ giới hạn cầu tự cho ${ids.length} đạo lữ` : undefined;
    },
  },
  mount: panelMount((el, ui) => {
    el.append(
      ui.liveRow('Đạo lữ hiện có', () => partnerIds(getRun()).length || 'chưa có'),
      ui.note('Gốc game: phải chờ nhiều năm mới cầu lại, tỉ lệ đậu thấp dần (Kết Đan ~18% · Nguyên Anh ~8% · Hóa Thần ~3%).'),
      ui.line(ui.button({
        text: '♾️ Bỏ giới hạn (không chờ năm · đậu 100%)', kind: 'chinh',
        onClick: () => runAction('cauTu', { mode: 'moKhoa' }, (r) => {
          const count = partnerIds(r.run).length;
          return count ? '♾️ Đã gỡ giới hạn cho ' + count + ' đạo lữ — mở bảng Cầu Tự của game rồi cầu, đậu 100%.' : '⚠ Chưa có đạo lữ để cầu tự.';
        }),
      })),
      ui.line(ui.button({
        text: '👶 Sinh con NGAY',
        onClick: () => runAction('cauTu', { mode: 'sinh' }, (r) => (partnerIds(r.run).length
          ? '👶 Đã thêm một đứa con vào nhân mạch (xem mục người quen / gia đình).'
          : '⚠ Chưa có đạo lữ.')),
      })),
      ui.note('Sinh ngay = dùng khi đạo lữ đang bận / tuổi đã cao. Bỏ qua mọi điều kiện.'),
    );
  }),
};
