// 🐾 Ngự linh: take any familiar the game knows (best aptitude), raise one to your realm, heal them all,
// widen the familiar pouch.
import { getCharacter, getLiveCharacter } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import {
  KINDS, KIND_LABEL, aptitudeLabel, bagText, familiarName, familiarsOf, healAllFamiliars, injuryText, makeFamiliar,
  belowOwner, maxAptitude, perfectFamiliar, rankLabel, templatesFor, widenFamiliarBag,
  FAMILIAR_ELEMENTS, MAX_FAMILIAR_REALM, MAX_FAMILIAR_STAGE, MAX_SKILL_TIER, findFamiliar, isPet,
  maxFamiliarBond, maxFamiliarPassives, maxFamiliarSkills, passiveText, passiveTierName, rankLabelAt,
  setFamiliarAptitude, setFamiliarElement, setFamiliarRealm, skillName, skillTierOf,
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
    nlCanhGioi: withChar((n, arg) => setFamiliarRealm(n, arg.id, arg.realm, arg.stage)),
    nlTuChat: withChar((n, arg) => setFamiliarAptitude(n, arg.id, arg.aptitude)),
    nlHe: withChar((n, arg) => setFamiliarElement(n, arg.id, arg.he)),
    nlThienPhu: withChar((n, arg) => maxFamiliarPassives(n, arg.id)),
    nlChieu: withChar((n, arg) => maxFamiliarSkills(n, arg.id)),
    nlGanBo: withChar((n, arg) => maxFamiliarBond(n, arg.id)),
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
    // Editor for one familiar's stats.
    let selected = '';
    let pick = null; // { id, realm, stage } picked in the realm/stage selects
    const stats = ui.region((box, r) => {
      const n = getLiveCharacter();
      const list = familiarsOf(n);
      if (!list.length) { box.append(r.note('Chưa có ngự linh nào.')); return; }
      if (!list.some((f) => f.id === selected)) selected = list[0].id;
      const f = findFamiliar(n, selected);
      const name = familiarName(f);
      box.append(r.select({
        options: list.map((x) => ({ value: x.id, label: familiarName(x) + ' · ' + (KIND_LABEL[x.kind] || x.kind) })),
        value: selected,
        onChange: (v) => { selected = v; pick = null; stats.refresh(); },
      }));

      // Realm (the familiar's own rank names) and stage.
      // The pick survives a refresh (a realm change rebuilds the stage list) but resets for another familiar.
      if (!pick || pick.id !== f.id) pick = { id: f.id, realm: f.realm ?? 0, stage: f.stage ?? 0 };
      const { realm, stage } = pick;
      // The game's rank label is "<realm words> <stage words>" and both parts differ by kind
      // ("Nhất giai sơ kỳ", "Thần phẩm thượng"): the realm part is what all stages of a realm share.
      const words = (g, st) => rankLabelAt(f, g, st).split(/\s+/);
      const split = (g) => {
        const all = [0, 1, 2, 3].slice(0, MAX_FAMILIAR_STAGE + 1).map((st) => words(g, st));
        let k = 0;
        while (k < all[0].length && all.every((w) => w[k] === all[0][k])) k++;
        return { head: all[0].slice(0, k).join(' ') || String(g), tails: all.map((w) => w.slice(k).join(' ')) };
      };
      const realmOptions = [];
      for (let g = 0; g <= MAX_FAMILIAR_REALM; g++) realmOptions.push({ value: g, label: split(g).head });
      const stageOptions = split(realm).tails.map((t, st) => ({ value: st, label: t || String(st + 1) }));
      box.append(
        r.row({ label: 'Cảnh giới', value: rankLabel(f) }),
        r.line(
          r.select({ options: realmOptions, value: realm, onChange: (v) => { pick.realm = Number(v); stats.refresh(); } }),
          r.select({ options: stageOptions, value: stage, onChange: (v) => { pick.stage = Number(v); } }),
        ),
        r.presets(
          r.button({ text: 'Đặt cảnh giới', kind: 'chinh', onClick: () => runAction('nlCanhGioi', { id: f.id, realm: pick.realm, stage: pick.stage }, done(name + ': ' + rankLabelAt(f, pick.realm, pick.stage) + '.')) }),
          r.button({ text: 'Ngang chủ', onClick: () => runAction('nlCanhGioi', { id: f.id, realm: n.canhGioi, stage: n.tieuCanhGioi || 0 }, done(name + ': ngang cảnh giới chủ.')) }),
        ),
        r.note('Cao hơn cảnh giới chủ thì tốn nhiều thần thức hơn khi mang ra trận.'),
      );

      // Aptitude and element.
      let apt = f.aptitude || 1;
      let he = f.element || 'vo_sac';
      // Aptitude names also differ by kind: ask the game for this familiar's label at each level.
      const names = Array.from({ length: maxAptitude() }, (_, i) => aptitudeLabel({ ...f, aptitude: i + 1 }));
      box.append(
        r.row({ label: 'Tư chất', value: aptitudeLabel(f) }),
        r.inputRow(
          r.select({ options: names.map((t, i) => ({ value: i + 1, label: t })), value: apt, onChange: (v) => { apt = Number(v); } }),
          r.button({ text: 'Đặt', kind: 'nho', onClick: () => runAction('nlTuChat', { id: f.id, aptitude: apt }, done(name + ': tư chất ' + (names[apt - 1] || apt) + '.')) }),
        ),
        r.row({ label: 'Hệ', value: getElementLabel(f.element || 'vo_sac') }),
        r.inputRow(
          r.select({ options: FAMILIAR_ELEMENTS.map((e) => ({ value: e, label: getElementLabel(e) })), value: he, onChange: (v) => { he = v; } }),
          r.button({ text: 'Đặt', kind: 'nho', onClick: () => runAction('nlHe', { id: f.id, he }, done(name + ': hệ ' + getElementLabel(he) + '.')) }),
        ),
      );

      // Passives, skills, bond.
      const passives = f.passives || [];
      const skills = f.skills || [];
      box.append(
        r.section({ title: 'Thiên phú' }),
        ...(passives.length ? passives.map((x) => r.note('• [' + passiveTierName(x) + '] ' + passiveText(x))) : [r.note('Không có thiên phú.')]),
        r.section({ title: 'Chiêu thức' }),
        ...(skills.length ? skills.map((s) => r.note('• ' + skillName(s) + ' · bậc ' + skillTierOf(f, s) + '/' + MAX_SKILL_TIER)) : [r.note('Chưa có chiêu.')]),
        ...(isPet(f) ? [r.row({ label: 'Gắn bó', value: String(f.bond ?? 0) + '/100' })] : []),
        r.presets(
          r.button({ text: '✨ Thiên phú tối đa', onClick: () => runAction('nlThienPhu', { id: f.id }, done(name + ': thiên phú lên bậc cao nhất, bỏ thiên phú xấu.')) }),
          r.button({ text: '⚔ Chiêu tối đa', onClick: () => runAction('nlChieu', { id: f.id }, done(name + ': mọi chiêu lên bậc ' + MAX_SKILL_TIER + '.')) }),
          isPet(f) ? r.button({ text: '💗 Gắn bó tối đa', onClick: () => runAction('nlGanBo', { id: f.id }, done(name + ': gắn bó 100.')) }) : null,
        ),
      );
    });

    ui.watch(snapshot, () => { mine.refresh(); stats.refresh(); });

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
      ui.section({ title: 'Chỉnh chỉ số ngự linh' }),
      stats.el,
    );
  }),
};
