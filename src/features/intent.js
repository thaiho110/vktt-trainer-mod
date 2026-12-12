// 🌀 Ý cảnh: set the points of every intent (tiers sơ hiện … viên mãn), pick the main one, make it
// thông thần, and choose its branch.
import { getCharacter, getLiveCharacter } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { GREAT_REALM } from '../core/enum.js';
import {
  INTENT_KEYS, MAX_POINTS, TIER_POINTS, activeIntent, branchOptions, chooseBranch, currentBranch, describeIntent,
  intentBuffText, intentName, pointsOf, realmGates, setIntentPoints, setMainIntent, tierName, tierOf, transcendIntent,
} from '../core/intent.js';
import { panelMount } from '../ui/kit.js';

const realmName = (cg) => Object.values(GREAT_REALM)[cg] || String(cg);

const withChar = (fn) => (actEnv, arg) => {
  const n = getCharacter(actEnv);
  if (!n) return undefined;
  const err = fn(n, arg, actEnv);
  return err ? 'Trainer: ' + err : undefined;
};

export default {
  id: 'y_canh',
  title: '🌀 Ý cảnh',
  actions: {
    ycDiem: withChar((n, arg) => setIntentPoints(n, arg.key, arg.points)),
    ycChinh: withChar((n, arg) => setMainIntent(n, arg.key)),
    ycThongThan: withChar((n) => transcendIntent(n)),
    ycNhanh: withChar((n, arg, actEnv) => chooseBranch(actEnv, arg.key, arg.side, arg.kind)),
  },
  mount: panelMount((el, ui) => {
    const snapshot = () => {
      const n = getLiveCharacter();
      return n ? JSON.stringify([n.intentPoints, n.mainIntent, n.intentBranch, n.canhGioi]) : '';
    };
    const done = (msg) => () => msg;

    const head = ui.region((box, r) => {
      const n = getLiveCharacter();
      const gates = realmGates(n);
      const a = activeIntent(n);
      if (a) box.append(r.note(intentBuffText(a.key, a.tier)));
      else if (n && n.canhGioi < gates.active) box.append(r.note('Ý cảnh chỉ phát huy từ cảnh giới ' + realmName(gates.active) + '; điểm vẫn được giữ.'));
      box.append(r.presets(r.button({ text: '✴️ Thông thần', onClick: () => runAction('ycThongThan', {}, done('Ý cảnh chính thông thần.')) })));
      box.append(r.note('Thông thần: ý chính và hai ý mạnh nhất kế đó lên viên mãn (cần ba ý viên mãn).'));
    });

    const branch = ui.region((box, r) => {
      const n = getLiveCharacter();
      const gates = realmGates(n);
      const cur = currentBranch(n);
      const open = branchOptions(n);
      const def = (cur && cur.def) || open[0];
      if (!def) {
        const a = activeIntent(n);
        box.append(r.note(a && a.tier >= 3 && n.canhGioi < gates.branch
          ? 'Nhánh ý cảnh mở từ cảnh giới ' + realmName(gates.branch) + '.'
          : 'Nhánh mở khi ý chính đạt đại thành.'));
        return;
      }
      const picked = cur && cur.pick;
      ['a', 'b'].forEach((side) => box.append(r.listRow(
        r.div('', r.text(def[side].ten), r.note(def[side].mo_ta || '')),
        picked === side
          ? r.badge({ text: 'đang theo', tone: 'gold' })
          : r.button({ text: 'Chọn', kind: 'nho', onClick: () => runAction('ycNhanh', { key: def.y_canh, side, kind: def.loai }, done('Đã chọn nhánh ' + def[side].ten + '.')) }),
      )));
    });

    const list = ui.region((box, r) => {
      const n = getLiveCharacter();
      box.append(...INTENT_KEYS.map((key) => {
        const pts = pointsOf(n, key);
        const tier = tierOf(pts);
        const isMain = n && n.mainIntent === key;
        return r.listRow(
          r.div('', r.text(intentName(key) + (isMain ? ' ★' : '')), r.note(tierName(tier) + ' · ' + Math.round(pts) + ' điểm')),
          tier < TIER_POINTS.length - 1 ? r.button({ text: 'Viên mãn', kind: 'nho', onClick: () => runAction('ycDiem', { key, points: MAX_POINTS }, done(intentName(key) + ' viên mãn.')) }) : null,
          pts > 0 && !isMain ? r.button({ text: 'Làm chính', kind: 'nho', onClick: () => runAction('ycChinh', { key }, done(intentName(key) + ' thành ý chính.')) }) : null,
          pts > 0 ? r.button({ text: 'Xóa', kind: 'nho', onClick: () => runAction('ycDiem', { key, points: 0 }, done('Đã xóa ' + intentName(key) + '.')) }) : null,
        );
      }));
    });
    ui.watch(snapshot, () => { head.refresh(); branch.refresh(); list.refresh(); });

    el.append(
      ui.charRow('Ý cảnh chính', describeIntent),
      head.el,
      ui.section({ title: 'Nhánh của ý chính' }),
      branch.el,
      ui.section({ title: 'Các đạo ý (★ = ý chính)' }),
      list.el,
    );
  }),
};
