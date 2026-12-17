// 🧙 Chỉnh NPC: an NPC's realm, talent, spirit root and constitution (run.npc[id]).
import { formatNumber, getLiveCharacter, getRun } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import {
  TALENTS, TALENT_LABEL, canRaiseGroup, constitutionText, groupTargets, npcEditError, npcIds, realmText, relationText, rootText,
  setNpcConstitution, setNpcRealm, setNpcRoot, setNpcTalent,
} from '../core/npc_edit.js';
import { GREAT_LABELS, clampRealm, tuViNeed, tuViPercent } from '../core/realm.js';
import { resolveElements } from '../core/spirit_root.js';
import { toast } from '../core/env.js';
import { panelMount } from '../ui/kit.js';
import { constitutionPicker, realmPicker, spiritRootPicker } from '../ui/pickers.js';

const SCOPES = {
  giaDinh: 'Gia đình & đạo lữ', banBe: 'Bằng hữu (bằng hữu, tri kỷ, kết nghĩa)', deTu: 'Đệ tử',
  doiThu: 'Đối thủ', keThu: 'Kẻ thù', nguoiQuen: 'Người quen khác',
};
const EMPTY_TEXT = {
  giaDinh: 'Chưa có đạo lữ hay con cháu.', banBe: 'Chưa có bằng hữu, tri kỷ hay huynh đệ kết nghĩa.', deTu: 'Chưa có đệ tử.',
  doiThu: 'Chưa có đối thủ.', keThu: 'Chưa có kẻ thù.', nguoiQuen: 'Chưa quen ai khác.',
};
const name = (run, id) => ((run.npc || {})[id] || {}).ten || 'người này';

export default {
  id: 'chinh_npc',
  title: '🧙 Chỉnh NPC',
  actions: {
    npcCanhGioi(actEnv, arg) {
      const run = actEnv && actEnv.run;
      const err = setNpcRealm(run, arg.id, arg.great, arg.minor, arg.percent);
      return err ? 'Trainer: ' + err : `Trainer · ${name(run, arg.id)} → ${realmText(run.npc[arg.id])}, tu vi ${tuViPercent(run.npc[arg.id])}%`;
    },
    npcTuChat(actEnv, arg) {
      const run = actEnv && actEnv.run;
      const err = setNpcTalent(run, arg.id, arg.talent);
      return err ? 'Trainer: ' + err : `Trainer · ${name(run, arg.id)}: ${TALENT_LABEL[arg.talent]}`;
    },
    npcLinhCan(actEnv, arg) {
      const run = actEnv && actEnv.run;
      const err = setNpcRoot(run, arg.id, arg.pham, arg.he);
      return err ? 'Trainer: ' + err : `Trainer · ${name(run, arg.id)}: ${rootText(run.npc[arg.id])}`;
    },
    npcTheChat(actEnv, arg) {
      const run = actEnv && actEnv.run;
      const err = setNpcConstitution(run, arg.id, arg.theChat);
      return err ? 'Trainer: ' + err : `Trainer · ${name(run, arg.id)}: thể chất ${constitutionText(run.npc[arg.id])}`;
    },
    // Everyone in the scope: the player's realm (never lowered) and thiên kiêu.
    npcCaNhom(actEnv, arg) {
      const run = actEnv && actEnv.run;
      const n = run && run.nhanVat;
      if (!n || !canRaiseGroup(arg.scope)) return undefined;
      const ids = groupTargets(run, arg.scope);
      ids.forEach((id) => {
        const p = run.npc[id];
        if ((p.canhGioi ?? 0) < n.canhGioi || (p.canhGioi === n.canhGioi && (p.tieuCanhGioi ?? 0) < n.tieuCanhGioi)) {
          setNpcRealm(run, id, n.canhGioi, n.tieuCanhGioi);
        }
        setNpcTalent(run, id, 'thien_kieu');
      });
      return ids.length ? `Trainer · Nâng ${ids.length} người lên ngang cảnh giới và thiên kiêu` : undefined;
    },
  },
  mount: panelMount((el, ui) => {
    // The first group that has someone in it.
    let scope = Object.keys(SCOPES).find((s) => npcIds(getRun(), s).length) || 'giaDinh';
    let selected = '';
    const npc = () => { const run = getRun(); return run && run.npc && run.npc[selected]; };
    const ids = () => npcIds(getRun(), scope);
    const after = (text) => () => text;
    // Check on a copy first: a refused change shows why instead of a success message.
    const edit = (id, action, arg, apply, ok) => {
      const err = npcEditError(getRun(), id, apply);
      if (err) { toast('⚠ ' + err); return; }
      runAction(action, arg, after(ok));
    };

    const editor = ui.region((box, r) => {
      const run = getRun();
      const list = ids();
      if (!list.length) { box.append(r.empty({ text: EMPTY_TEXT[scope] })); return; }
      if (!list.includes(selected)) selected = list[0];
      // Short enough for a 300px panel: name · great realm (· relation for family).
      const label = (id) => { const p = run.npc[id]; const rel = relationText(p); return p.ten + ' · ' + (GREAT_LABELS[p.canhGioi] || '') + (rel && p.danhPhan !== 'quen_biet' ? ' · ' + rel : ''); };
      // Filterable: acquaintances can be a long list.
      box.append(r.combobox({ options: list.map((id) => ({ value: id, label: label(id) })), value: selected, onChange: (v) => { selected = v; editor.refresh(); } }));

      const p = run.npc[selected];
      box.append(
        r.liveRow('Quan hệ', () => (npc() ? relationText(npc()) || '—' : '—')),
        r.liveRow('Cảnh giới', () => (npc() ? realmText(npc()) : '—')),
        r.liveRow('Tu vi', () => { const q = npc(); return q ? formatNumber(Math.floor(q.tuVi || 0)) + ' / ' + formatNumber(tuViNeed(q.canhGioi ?? 0, q.tieuCanhGioi ?? 0)) + ' (' + tuViPercent(q) + '%)' : '—'; }),
        r.liveRow('Tư chất', () => (npc() ? TALENT_LABEL[npc().phamChat] || npc().phamChat : '—')),
        r.liveRow('Linh căn', () => (npc() ? rootText(npc()) : '—')),
        r.liveRow('Thể chất', () => (npc() ? constitutionText(npc()) : '—')),
        r.liveRow('Tuổi', () => { const q = npc(); const y = getRun().nam; return q && q.namSinh != null ? String(Math.floor(y - q.namSinh)) : '—'; }),
      );

      // Realm
      const realm = { great: p.canhGioi ?? 0, minor: p.tieuCanhGioi ?? 0, percent: tuViPercent(p) };
      const setRealm = (great, minor, percent) => {
        const to = clampRealm(great, minor);
        edit(selected, 'npcCanhGioi', { id: selected, ...to, percent }, (c) => setNpcRealm(c, selected, to.great, to.minor, percent),
          '🧙 ' + p.ten + ' → ' + realmText({ canhGioi: to.great, tieuCanhGioi: to.minor }) + ', tu vi ' + percent + '%.');
      };
      box.append(
        r.section({ title: 'Cảnh giới & tu vi' }),
        realmPicker(r, realm),
        r.presets(
          r.button({ text: 'Đặt cảnh giới & tu vi', kind: 'chinh', onClick: () => setRealm(realm.great, realm.minor, realm.percent) }),
          r.button({ text: 'Ngang ta', onClick: () => { const n = getLiveCharacter(); if (n) setRealm(n.canhGioi, n.tieuCanhGioi || 0, 0); } }),
        ),
        r.note('Kéo thanh để chọn tu vi. Đầy 100% thì sang năm người đó tự lên tiểu cảnh giới; ở Đại Viên Mãn thì tự đột phá, có thể thất bại hoặc chết. '
          + 'Sức chiến đấu theo cảnh giới. Hạ đại cảnh giới thì thọ nguyên cũng giảm: người đã quá tuổi sẽ chết già.'),
      );

      // Talent
      box.append(
        r.section({ title: 'Tư chất' }),
        r.presets(...TALENTS.map((t) => r.button({
          text: TALENT_LABEL[t], kind: t === p.phamChat ? 'chinh' : undefined,
          onClick: () => edit(selected, 'npcTuChat', { id: selected, talent: t }, (c) => setNpcTalent(c, selected, t), '🧙 ' + p.ten + ': ' + TALENT_LABEL[t] + '.'),
        }))),
        r.note('Tư chất cao thì tu vi mỗi năm nhiều hơn và dễ đột phá hơn. Người không có linh căn cần được đặt linh căn trước.'),
      );

      // Spirit root
      const root = { pham: (p.spiritRoot && p.spiritRoot.pham) || 'thien', he: new Set((p.spiritRoot && p.spiritRoot.he) || []) };
      box.append(
        r.section({ title: 'Linh căn' }),
        spiritRootPicker(r, root),
        r.presets(r.button({
          text: 'Đặt linh căn', kind: 'chinh',
          onClick: () => {
            const res = resolveElements(root.pham, Array.from(root.he));
            if (res.error) { toast('⚠ ' + res.error); return; }
            edit(selected, 'npcLinhCan', { id: selected, pham: root.pham, he: res.he }, (c) => setNpcRoot(c, selected, root.pham, res.he), '🧙 ' + p.ten + ': đã đổi linh căn.');
          },
        })),
      );

      // Constitution
      const con = { theChat: p.constitution };
      box.append(
        r.section({ title: 'Thể chất' }),
        constitutionPicker(r, con),
        r.presets(r.button({ text: 'Đặt thể chất', onClick: () => edit(selected, 'npcTheChat', { id: selected, theChat: con.theChat }, (c) => setNpcConstitution(c, selected, con.theChat), '🧙 ' + p.ten + ': đã đổi thể chất.') })),
        r.note('Linh căn và thể chất của cha mẹ được con cháu thừa hưởng.'),
      );
    });
    // Rebuild when the people in the list change (met, died, realm changed by the game).
    ui.watch(() => { const run = getRun(); return ids().map((id) => id + ':' + run.npc[id].canhGioi + '.' + run.npc[id].tieuCanhGioi + ':' + run.npc[id].phamChat + ':' + JSON.stringify(run.npc[id].spiritRoot || '') + ':' + (run.npc[id].constitution || '')).join('|'); }, () => editor.refresh());

    const groupBox = ui.region((box, r) => {
      if (!canRaiseGroup(scope)) return;
      box.append(r.presets(r.button({
        text: '⬆ Cả nhóm: ngang ta + thiên kiêu',
        onClick: () => {
          const count = groupTargets(getRun(), scope).length;
          if (!count) { toast('⚠ Không có ai trong nhóm có linh căn để nâng.'); return; }
          runAction('npcCaNhom', { scope }, after('🧙 Đã nâng ' + count + ' người (bỏ qua người không có linh căn).'));
        },
      })));
    });

    el.append(
      ui.note('Chỉnh mọi người đã gặp: cảnh giới, tu vi, tư chất, linh căn, thể chất. NPC không có chỉ số riêng như nhân vật chính; sức mạnh của họ theo cảnh giới.'),
      ui.select({ options: Object.entries(SCOPES).map(([value, label]) => ({ value, label })), value: scope, onChange: (v) => { scope = v; editor.refresh(); groupBox.refresh(); } }),
      groupBox.el,
      editor.el,
    );
  }),
};
