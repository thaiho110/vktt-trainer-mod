// 💞 Hào cảm NPC: raise affinity of one / all known NPCs (never lowers it).
import { getRun, setNum } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { RELATION_LABEL, affinityLabel, knownNpcIds } from '../core/npc.js';
import { LIMITS, clamp } from '../core/limits.js';
import { panelMount } from '../ui/kit.js';

// Changes when the set of known NPCs or any of their affinity changes.
function npcKey() {
  const run = getRun();
  return knownNpcIds(run).map((id) => id + ':' + setNum(run.npc[id].haoCam)).join('|');
}

export default {
  id: 'hao_cam',
  title: '💞 Hào cảm NPC',
  actions: {
    haoCam(actEnv, arg) {
      const run = actEnv && actEnv.run;
      if (!run || !run.npc) return undefined;
      const value = clamp(setNum(arg.value, 100), LIMITS.haoCam);
      const ids = arg.id ? [arg.id] : knownNpcIds(run);
      ids.forEach((id) => {
        const p = run.npc[id];
        if (p && p.song) p.haoCam = Math.max(setNum(p.haoCam), value);
      });
      const who = arg.id ? ((run.npc[arg.id] || {}).ten || 'người quen') : ids.length + ' người quen';
      return `Trainer · Nâng hào cảm ${who} → ${affinityLabel(value)}`;
    },
  },
  mount: panelMount((el, ui) => {
    const points = ui.numberInput({ value: 100 });

    const list = ui.region((box, r) => {
      const run = getRun();
      const ids = knownNpcIds(run).sort((a, b) => setNum(run.npc[b].haoCam) - setNum(run.npc[a].haoCam));
      if (!ids.length) {
        box.append(r.empty({ text: 'Chưa quen ai. Ra ngoài gặp gỡ NPC rồi quay lại.' }));
        return;
      }
      box.append(r.scrollBox(260, ...ids.map((id) => {
        const p = run.npc[id];
        const name = p.ten || 'người quen';
        const rel = p.danhPhan ? ' · ' + (RELATION_LABEL[p.danhPhan] || p.danhPhan) : '';
        return r.listRow(
          name + '  · ' + affinityLabel(p.haoCam) + ' (' + setNum(p.haoCam) + ')' + rel,
          r.button({ text: 'Nâng', kind: 'nho', onClick: () => runAction('haoCam', { id, value: points.value }, () => '💞 ' + name + ' → ' + affinityLabel(points.value)) }),
        );
      })));
    });
    ui.watch(npcKey, list.refresh);

    el.append(
      ui.note('Đặt thẳng thiện cảm (Thân thiết ≥60, Có thiện cảm ≥20). Chỉ nâng, không hạ. Thân thiết là nền để tỏ tình → cầu hôn.'),
      ui.inputRow(ui.text('Điểm (0–100)'), points.el),
      ui.line(
        ui.button({
          text: '💞 Tất cả người đã quen', kind: 'chinh',
          onClick: () => {
            const count = knownNpcIds(getRun()).length;
            runAction('haoCam', { value: points.value }, () => '💞 Đã nâng hào cảm ' + count + ' người quen → ' + affinityLabel(points.value));
          },
        }),
      ),
      ui.section({ title: 'Từng người' }),
      list.el,
    );
  }),
};
