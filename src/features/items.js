// 🎁 Thêm vật phẩm: search any item in content (diacritics-insensitive) and add it to the bag.
import { getAllItems, getBag, getCharacter, getItemDef, setInternalizationPhrase, setNum, formatNumber } from '../core/helper.js';
import { grantToBag } from '../core/items.js';
import { LIMITS, addClamped } from '../core/limits.js';
import { panelMount } from '../ui/kit.js';

const MAX_RESULTS = 40;

function search(query) {
  const q = setInternalizationPhrase(query.trim());
  if (q.length < 2) return null;
  const out = [];
  for (const it of getAllItems()) {
    if (it && it.ten && setInternalizationPhrase(it.ten).includes(q)) {
      out.push(it);
      if (out.length >= MAX_RESULTS) break;
    }
  }
  return out;
}

export default {
  id: 'vat_pham',
  title: '🎁 Thêm vật phẩm',
  actions: {
    // Add arg.sl (negative removes) of arg.id to the bag.
    themVatPham(actEnv, arg) {
      const n = getCharacter(actEnv);
      if (!n || !arg.id) return undefined;
      const bag = getBag(n);
      const sl = setNum(arg.sl, 1);
      const next = addClamped(bag[arg.id], sl, LIMITS.itemStack);
      if (next <= 0) delete bag[arg.id]; else bag[arg.id] = next;
      return `Trainer · Nhận ${(getItemDef(arg.id, actEnv.content) || {}).ten || arg.id} ×${sl}`;
    },
  },
  mount: panelMount((el, ui) => {
    let query = '';
    let qty = 1;
    const results = ui.region((box, r) => {
      const found = search(query);
      if (!found) { box.append(r.note('Nhập ≥ 2 ký tự để tìm.')); return; }
      if (!found.length) { box.append(r.empty({ text: 'Không tìm thấy.' })); return; }
      box.append(r.scrollBox(280, ...found.map((it) => r.listRow(
        r.div('display:flex;align-items:center;gap:6px;',
          r.itemIcon({ id: it.id }),
          r.text(it.ten + '  (phẩm ' + (it.pham_cap || '?') + (it.gia ? ', giá ' + formatNumber(it.gia) : '') + ')')),
        r.button({ text: 'Thêm', kind: 'nho', onClick: () => grantToBag(it.id, it.ten, qty) }),
      ))));
    });

    el.append(
      ui.line(
        ui.input({ placeholder: 'Tìm theo tên...', onChange: (v) => { query = String(v || ''); results.refresh(); } }),
        ui.text('SL'),
        ui.stepper({ value: qty, min: 1, max: 999, onChange: (v) => { qty = setNum(v, 1); } }),
      ),
      results.el,
    );
  }),
};
