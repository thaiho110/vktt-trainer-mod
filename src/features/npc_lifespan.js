// ⏳ Thọ nguyên NPC: raise npc.extraLifespan (the field the game uses for lifespan pills)
// so family / known NPCs don't die of old age. Does not prevent tribulation / breakthrough deaths.
import { getRun, setNum } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { lifespanTargetIds } from '../core/npc.js';
import { LIMITS, clamp } from '../core/limits.js';
import { panelMount } from '../ui/kit.js';

const DEFAULT_YEARS = 100000;

export default {
  id: 'tho_npc',
  title: '⏳ Thọ nguyên NPC',
  actions: {
    khoTho(actEnv, arg) {
      const run = actEnv && actEnv.run;
      if (!run || !run.npc) return undefined;
      const years = clamp(setNum(arg.x, DEFAULT_YEARS) > 0 ? setNum(arg.x, DEFAULT_YEARS) : DEFAULT_YEARS, LIMITS.npcLifespan);
      const ids = lifespanTargetIds(run, arg.scope || 'giaDinh');
      ids.forEach((id) => {
        const p = run.npc[id];
        if (p) p.extraLifespan = clamp(Math.max(setNum(p.extraLifespan), years), LIMITS.npcLifespan);
      });
      return ids.length ? `Trainer · Kéo dài thọ nguyên cho ${ids.length} NPC` : undefined;
    },
  },
  mount: panelMount((el, ui) => {
    const extend = (scope, label) => runAction('khoTho', { scope }, (r) => {
      const count = lifespanTargetIds(r.run, scope).length;
      return count ? '⏳ Đã kéo dài thọ nguyên cho ' + count + ' ' + label + '.' : '⚠ Không có ' + label + ' để kéo dài.';
    });
    el.append(
      ui.note('Nâng thọ nguyên (+10 vạn năm) để người thân / đạo lữ không chết già. Không chặn chết do kiếp nạn/đột phá (hiếm).'),
      ui.liveRow('Gia đình & đạo lữ', () => lifespanTargetIds(getRun(), 'giaDinh').length),
      ui.liveRow('NPC đã quen', () => lifespanTargetIds(getRun(), 'all').length),
      ui.line(
        ui.button({ text: '👪 Gia đình & đạo lữ', kind: 'chinh', onClick: () => extend('giaDinh', 'người thân/đạo lữ') }),
        ui.button({ text: '🌍 Tất cả NPC đã quen', onClick: () => extend('all', 'NPC đã quen') }),
      ),
    );
  }),
};
