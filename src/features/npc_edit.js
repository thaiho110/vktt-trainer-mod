// 🧙 Chỉnh NPC: an NPC's realm, talent, spirit root and constitution (run.npc[id]).
import { getLiveCharacter, getRun } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import {
  GREAT_LABELS, MINOR_LABELS, TALENTS, TALENT_LABEL, constitutionText, groupTargets, npcEditError, npcIds, realmText, relationText, rootText,
  setNpcConstitution, setNpcRealm, setNpcRoot, setNpcTalent,
} from '../core/npc_edit.js';
import { resolveElements } from '../core/spirit_root.js';
import { toast } from '../core/env.js';
import { panelMount } from '../ui/kit.js';
import { constitutionPicker, spiritRootPicker } from '../ui/pickers.js';

const SCOPES = { giaDinh: 'Gia đình & đạo lữ', banBe: 'Bằng hữu (bằng hữu, tri kỷ, kết nghĩa)' };
const name = (run, id) => ((run.npc || {})[id] || {}).ten || 'người này';

export default {
  id: 'chinh_npc',
  title: '🧙 Chỉnh NPC',
  actions: {
    npcCanhGioi(actEnv, arg) {
      const run = actEnv && actEnv.run;
      const err = setNpcRealm(run, arg.id, arg.great, arg.minor);
      return err ? 'Trainer: ' + err : `Trainer · ${name(run, arg.id)} → ${realmText(run.npc[arg.id])}`;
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
      if (!n) return undefined;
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
    // Family first; everyone known when there is no family yet.
    let scope = npcIds(getRun(), 'giaDinh').length ? 'giaDinh' : 'banBe';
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
      if (!list.length) { box.append(r.empty({ text: scope === 'banBe' ? 'Chưa có bằng hữu, tri kỷ hay huynh đệ kết nghĩa.' : 'Chưa có đạo lữ hay con cháu.' })); return; }
      if (!list.includes(selected)) selected = list[0];
      // Short enough for a 300px panel: name · great realm (· relation for family).
      const label = (id) => { const p = run.npc[id]; const rel = relationText(p); return p.ten + ' · ' + (GREAT_LABELS[p.canhGioi] || '') + (rel && p.danhPhan !== 'quen_biet' ? ' · ' + rel : ''); };
      box.append(r.select({ options: list.map((id) => ({ value: id, label: label(id) })), value: selected, onChange: (v) => { selected = v; editor.refresh(); } }));

      const p = run.npc[selected];
      box.append(
        r.liveRow('Quan hệ', () => (npc() ? relationText(npc()) || '—' : '—')),
        r.liveRow('Cảnh giới', () => (npc() ? realmText(npc()) : '—')),
        r.liveRow('Tư chất', () => (npc() ? TALENT_LABEL[npc().phamChat] || npc().phamChat : '—')),
        r.liveRow('Linh căn', () => (npc() ? rootText(npc()) : '—')),
        r.liveRow('Thể chất', () => (npc() ? constitutionText(npc()) : '—')),
        r.liveRow('Tuổi', () => { const q = npc(); const y = getRun().nam; return q && q.namSinh != null ? String(Math.floor(y - q.namSinh)) : '—'; }),
      );

      // Realm
      let great = p.canhGioi ?? 0;
      let minor = p.tieuCanhGioi ?? 0;
      const setRealm = (g, m) => edit(selected, 'npcCanhGioi', { id: selected, great: g, minor: m }, (c) => setNpcRealm(c, selected, g, m), '🧙 ' + p.ten + ' → ' + GREAT_LABELS[g] + ' ' + MINOR_LABELS[m] + '.');
      box.append(
        r.section({ title: 'Cảnh giới' }),
        r.line(
          r.select({ options: GREAT_LABELS.map((t, i) => ({ value: i, label: t })), value: great, onChange: (v) => { great = Number(v); } }),
          r.select({ options: MINOR_LABELS.map((t, i) => ({ value: i, label: t })), value: minor, onChange: (v) => { minor = Number(v); } }),
        ),
        r.presets(
          r.button({ text: 'Đặt cảnh giới', kind: 'chinh', onClick: () => setRealm(great, minor) }),
          r.button({ text: 'Ngang ta', onClick: () => { const n = getLiveCharacter(); if (n) setRealm(n.canhGioi, n.tieuCanhGioi || 0); } }),
        ),
        r.note('Đặt lại tu vi về 0 ở cảnh giới mới. Sức chiến đấu của NPC theo cảnh giới.'),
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

    el.append(
      ui.note('Chỉnh người thân và bạn bè: cảnh giới, tư chất, linh căn, thể chất. Chỉ áp dụng cho gia đình, đạo lữ và bằng hữu (không cho người lạ hay kẻ thù). NPC không có chỉ số riêng như nhân vật chính; sức mạnh của họ theo cảnh giới.'),
      ui.select({ options: Object.entries(SCOPES).map(([value, label]) => ({ value, label })), value: scope, onChange: (v) => { scope = v; editor.refresh(); } }),
      ui.presets(ui.button({
        text: '⬆ Cả nhóm: ngang ta + thiên kiêu',
        onClick: () => {
          const count = groupTargets(getRun(), scope).length;
          if (!count) { toast('⚠ Không có ai trong nhóm có linh căn để nâng.'); return; }
          runAction('npcCaNhom', { scope }, after('🧙 Đã nâng ' + count + ' người (bỏ qua người không có linh căn).'));
        },
      })),
      editor.el,
    );
  }),
};
