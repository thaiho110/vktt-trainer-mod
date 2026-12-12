// 🐾 Ngự linh: take any familiar the game knows (best aptitude), raise one to your realm, heal them all,
// widen the familiar pouch.
import { getCharacter, getLiveCharacter } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import {
  KINDS, KIND_LABEL, aptitudeLabel, bagText, familiarName, familiarsOf, healAllFamiliars, injuryText, makeFamiliar,
  belowOwner, maxAptitude, perfectFamiliar, rankLabel, templatesFor, widenFamiliarBag,
} from '../core/familiar.js';
import { getElementLabel } from '../core/spirit_root.js';
import { panelMount } from '../ui/kit.js';

const withChar = (fn) => (actEnv, arg) => {
  const n = getCharacter(actEnv);
  if (!n) return undefined;
  const err = fn(n, arg, actEnv);
  return err ? 'Trainer: ' + err : undefined;
};

export default {
  id: 'ngu_linh',
  title: '🐾 Ngự linh',
  actions: {
    nlThuNhan: withChar((n, arg, actEnv) => makeFamiliar(actEnv, arg.kind, arg.template)),
    nlHoanMy: withChar((n, arg) => perfectFamiliar(n, arg.id)),
    nlChuaHet: withChar((n) => healAllFamiliars(n)),
    nlRongDai: withChar((n) => widenFamiliarBag(n)),
  },
  mount: panelMount((el, ui) => {
    let kind = 'linh_thu';
    let template = '';
    const snapshot = () => {
      const n = getLiveCharacter();
      return n ? JSON.stringify([familiarsOf(n), n.familiarBagLevel, n.canhGioi]) : '';
    };
    const done = (msg) => () => msg;

    const make = ui.region((box, r) => {
      const list = templatesFor(kind);
      if (!list.some((t) => t.id === template)) template = list[0] ? list[0].id : '';
      box.append(
        r.inputRow(r.text('Loại'), r.select({
          options: KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] })),
          value: kind,
          onChange: (v) => { kind = v; make.refresh(); },
        })),
        ...(list.length ? [
          r.line(r.select({
            options: list.map((t) => ({ value: t.id, label: t.ten + ' · cảnh ' + (t.canh_gioi ?? '?') + ' · ' + (t.he || []).map(getElementLabel).join('/') })),
            value: template,
            onChange: (v) => { template = v; },
          })),
          r.presets(r.button({ text: '🐾 Thu nhận', onClick: () => runAction('nlThuNhan', { kind, template }, done('Đã thu nhận một ' + KIND_LABEL[kind].toLowerCase() + '.')) })),
        ] : [r.note('Game không có mẫu nào cho loại này.')]),
      );
    });

    const mine = ui.region((box, r) => {
      const n = getLiveCharacter();
      const list = familiarsOf(n);
      if (!list.length) { box.append(r.note('Chưa có ngự linh nào.')); return; }
      const top = maxAptitude();
      box.append(...list.map((f) => r.listRow(
        r.div('', r.text(familiarName(f) + ' · ' + (KIND_LABEL[f.kind] || f.kind)), r.note([rankLabel(f), aptitudeLabel(f), injuryText(f)].filter(Boolean).join(' · '))),
        f.aptitude >= top && !belowOwner(f, n) && !f.injury
          ? r.badge({ text: 'hoàn mỹ', tone: 'gold' })
          : r.button({ text: 'Hoàn mỹ', kind: 'nho', onClick: () => runAction('nlHoanMy', { id: f.id }, done(familiarName(f) + ': tư chất tối đa, ngang cảnh giới chủ, lành thương.')) }),
      )));
    });
    ui.watch(snapshot, () => mine.refresh());

    el.append(
      ui.charRow('Ngự linh đại', bagText),
      ui.presets(
        ui.button({ text: '👜 Nới rộng tối đa', onClick: () => runAction('nlRongDai', {}, done('Ngự linh đại đã nới rộng tối đa.')) }),
        ui.button({ text: '💊 Chữa lành tất cả', onClick: () => runAction('nlChuaHet', {}, done('Mọi ngự linh đã lành thương.')) }),
      ),
      ui.section({ title: 'Thu nhận ngự linh' }),
      ui.note('Tạo bằng chính hàm của game (chiêu, thiên phú đủ cả), tư chất cao nhất; cảnh giới không vượt chủ.'),
      make.el,
      ui.section({ title: 'Ngự linh của ngươi' }),
      mine.el,
    );
  }),
};
