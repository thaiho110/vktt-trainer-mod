// =========================================================================
//  TRAINER - Shared pickers (linh căn, thể chất) used by panels and the new-life dialog.
//  They only edit a plain `state` object; the caller decides when to apply it.
// =========================================================================
import {
  SPIRIT_ROOT_IDS, allowedElements, getElementCountRange, getElementLabel, getSpiritRootDef, getSpiritRootLabel,
} from '../core/spirit_root.js';
import { describeTraits, listConstitutions } from '../core/constitution.js';
import { GREAT_LABELS, MINOR_LABELS, clampRealm, tuViAt, tuViNeed } from '../core/realm.js';
import { formatNumber } from '../core/helper.js';

const rangeText = ([min, max]) => (min === max ? String(min) : min + '–' + max);

export function spiritRootHint(pham) {
  const def = getSpiritRootDef(pham);
  let need;
  if (pham === 'vo') need = 'Không cần chọn hệ.';
  else if (pham === 'ngu_hanh') need = 'Tự dùng đủ 5 hệ (Kim, Mộc, Thủy, Hỏa, Thổ).';
  else if (pham === 'bien_di') need = 'Chọn 1 hệ biến dị (Lôi/Băng/Phong/Ám).';
  else need = 'Chọn ' + rangeText(getElementCountRange(pham)) + ' hệ.';
  return ((def && def.mo_ta) ? def.mo_ta + ' ' : '') + '→ ' + need;
}

export function spiritRootLabelWithSpeed(id) {
  const def = getSpiritRootDef(id);
  return getSpiritRootLabel(id) + (def && def.toc_do != null ? '  (tu luyện ×' + def.toc_do + ')' : '');
}

// Quality select + element checkboxes (only those the quality can draw). state: { pham, he: Set }.
export function spiritRootPicker(ui, state) {
  if (!state.pham) state.pham = SPIRIT_ROOT_IDS[0];
  if (!(state.he instanceof Set)) state.he = new Set(state.he || []);
  const hint = ui.note(spiritRootHint(state.pham));
  const elements = ui.region((box, r) => {
    const allowed = allowedElements(state.pham);
    Array.from(state.he).forEach((e) => { if (!allowed.includes(e)) state.he.delete(e); });
    if (!allowed.length || state.pham === 'ngu_hanh') return;
    box.append(r.line(...allowed.map((e) => r.checkbox({
      label: getElementLabel(e), checked: state.he.has(e),
      onChange: (on) => (on ? state.he.add(e) : state.he.delete(e)),
    }))));
  });
  return ui.div('',
    ui.select({
      options: SPIRIT_ROOT_IDS.map((id) => ({ value: id, label: spiritRootLabelWithSpeed(id) })),
      value: state.pham,
      onChange: (v) => { state.pham = v; hint.textContent = spiritRootHint(v); elements.refresh(); },
    }),
    hint,
    elements.el,
  );
}

// Option label for a thể chất: "Cửu Âm tuyệt mạch (hiếm 4%)".
export function constitutionOptionLabel(def) {
  const rate = Number(def.ti_le) || 0;
  return def.ten + (def.huyet_mach ? ' (huyết mạch)' : rate ? ` (tỉ lệ ${rate}%)` : '');
}

// Thể chất select with its description + traits under it. state: { theChat }.
export function constitutionPicker(ui, state) {
  const { normal, bloodline } = listConstitutions();
  const all = normal.concat(bloodline);
  if (!state.theChat && all.length) state.theChat = all[0].id;
  const info = ui.div('');
  const show = () => {
    const def = all.find((d) => d.id === state.theChat);
    info.replaceChildren(...(def ? [ui.note(def.mo_ta || ''), ui.note(describeTraits(def) || 'Không có đặc tính riêng.')] : []));
  };
  show();
  return ui.div('',
    ui.select({
      options: all.map((d) => ({ value: d.id, label: constitutionOptionLabel(d) })),
      value: state.theChat,
      onChange: (v) => { state.theChat = v; show(); },
    }),
    info,
  );
}

// Great + minor realm selects and a draggable tu vi bar. state: { great, minor, percent }.
export function realmPicker(ui, state) {
  const info = ui.note('');
  const show = () => {
    const r = clampRealm(state.great, state.minor);
    info.textContent = `Tu vi ${formatNumber(tuViAt(r.great, r.minor, state.percent))} / ${formatNumber(tuViNeed(r.great, r.minor))} (${state.percent}%)`;
  };
  show();
  const select = (labels, key) => ui.select({
    options: labels.map((label, value) => ({ value, label })), value: state[key],
    onChange: (v) => { state[key] = Number(v); show(); },
  });
  return ui.div('',
    ui.line(select(GREAT_LABELS, 'great'), select(MINOR_LABELS, 'minor')),
    Object.assign(ui.div('', ui.slider({ value: state.percent, min: 0, max: 100, step: 1, onChange: (v) => { state.percent = Number(v); show(); } })), { className: 'tt-slider' }),
    info,
  );
}
