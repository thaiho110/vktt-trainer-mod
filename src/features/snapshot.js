// 📸 Ảnh chụp nhân vật: save the character (run.nhanVat) as a slot / JSON text / file, and load it back.
import { getRun } from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { toast } from '../core/env.js';
import {
  makeSnapshot, snapshotText, parseSnapshot, applySnapshot, sameRun,
  listSlots, saveSlot, deleteSlot, MAX_SLOTS,
} from '../core/snapshot.js';
import { panelMount } from '../ui/kit.js';

const when = (at) => (at ? new Date(at).toLocaleString('vi-VN') : 'không rõ');
const label = (s) => [s.name || 'Nhân vật', s.realm].filter(Boolean).join(' · ');

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true, () => copyFallback(text));
  }
  return Promise.resolve(copyFallback(text));
}

function copyFallback(text) {
  try {
    const t = document.createElement('textarea');
    t.value = text; t.style.cssText = 'position:fixed;opacity:0;';
    document.body.append(t); t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  } catch (e) { return false; }
}

function download(snap) {
  try { saveFile(snap); } catch (e) { toast('⚠ Không tải được tệp, dùng Sao chép.'); }
}

function saveFile(snap) {
  const blob = new Blob([JSON.stringify(snap, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `nhan-vat-${(snap.name || 'trainer').replace(/[^\p{L}\p{N}]+/gu, '-')}-${new Date(snap.at).toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function pickFile(onText) {
  try { openFile(onText); } catch (e) { toast('⚠ Không mở được hộp chọn tệp, hãy dán JSON.'); }
}

function openFile(onText) {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,application/json,text/plain';
  input.onchange = () => {
    const f = input.files && input.files[0];
    if (!f) return;
    f.text().then(onText, () => toast('⚠ Không đọc được tệp.'));
  };
  input.click();
}

export default {
  id: 'anh_chup',
  title: '📸 Ảnh chụp nhân vật',
  actions: {
    anhNap(actEnv, arg) {
      const run = actEnv && actEnv.run;
      if (!run || !run.nhanVat) return undefined;
      const { snap } = parseSnapshot(arg.json);
      if (!snap) return undefined;
      applySnapshot(run, snap);
      return `Trainer · Nạp ảnh chụp nhân vật (${label(snap)})`;
    },
  },
  mount: panelMount((el, ui) => {
    const state = { text: '', otherRun: false };

    const load = (text) => {
      const { snap, error } = parseSnapshot(text);
      if (error) { toast('⚠ ' + error); return; }
      if (!sameRun(getRun(), snap) && !state.otherRun) {
        toast('⚠ Ảnh chụp thuộc kiếp khác. Tích "Cho nạp từ kiếp khác" nếu chắc chắn.');
        return;
      }
      runAction('anhNap', { json: snapshotText(snap) }, () => '📸 Đã nạp: ' + label(snap) + '.');
    };

    const slots = ui.region((box, inner) => {
      const list = listSlots();
      if (!list.length) { box.append(inner.note('Chưa có mốc nào.')); return; }
      box.append(inner.scrollBox(260, ...list.map((s) => inner.listRow(
        inner.div('', inner.text(label(s)), inner.note(when(s.at) + (sameRun(getRun(), s) ? '' : ' · kiếp khác'))),
        inner.button({ text: 'Nạp', kind: 'nho', onClick: () => load(snapshotText(s)) }),
        inner.button({ text: '✕', kind: 'nho', onClick: () => { deleteSlot(s.at); slots.refresh(); } }),
      ))));
    });

    const current = () => makeSnapshot(getRun());

    el.append(
      ui.note('Lưu toàn bộ nhân vật (chỉ số, cảnh giới, túi đồ, kinh mạch, linh thú…) để nạp lại sau. Thế giới, NPC và năm tháng không đổi.'),
      ui.section({ title: 'Chụp' }),
      ui.presets(
        ui.button({ text: '💾 Lưu mốc', kind: 'chinh', onClick: () => {
          const s = current();
          if (!s) return;
          toast(saveSlot(s) ? '💾 Đã lưu mốc: ' + label(s) + '.' : '⚠ Không lưu được (bộ nhớ trình duyệt đầy?).');
          slots.refresh();
        } }),
        ui.button({ text: '📋 Sao chép', onClick: () => {
          const s = current();
          if (s) copyText(snapshotText(s)).then((ok) => toast(ok ? '📋 Đã chép JSON nhân vật.' : '⚠ Trình duyệt chặn sao chép, dùng Tải tệp.'));
        } }),
        ui.button({ text: '⬇ Tải tệp', onClick: () => { const s = current(); if (s) download(s); } }),
      ),
      ui.section({ title: `Mốc đã lưu (tối đa ${MAX_SLOTS})` }),
      slots.el,
      ui.section({ title: 'Nạp từ JSON' }),
      ui.textarea({ placeholder: 'Dán JSON nhân vật vào đây', value: '', rows: 4, onChange: (v) => { state.text = v; } }),
      ui.presets(
        ui.button({ text: '📂 Chọn tệp', onClick: () => pickFile((t) => { state.text = t; load(t); }) }),
        ui.button({ text: '⬆ Nạp', kind: 'chinh', onClick: () => load(state.text) }),
      ),
      ui.checkbox({
        label: 'Cho nạp từ kiếp khác', checked: false,
        hint: 'Ảnh chụp từ kiếp khác có thể nhắc tới NPC / vật phẩm không có ở kiếp này.',
        onChange: (on) => { state.otherRun = on; },
      }),
    );
  }),
};
