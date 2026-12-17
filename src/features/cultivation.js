// ⚡ Tu luyện: cultivation speed multiplier, set the realm + tu vi bar, jump +X years of cultivation.
import {
  formatCompact, formatNumber, gameModule, getCharacter, getCultivationMultiplier, getCultivationSpeed, getLiveCharacter, getRealmLabel, getRun, round, setNum,
} from '../core/helper.js';
import { runAction } from '../core/actions.js';
import { clamp, LIMITS, MAX } from '../core/limits.js';
import { ownRealmError, setOwnRealm, tuViNeed, tuViPercent } from '../core/realm.js';
import { logRecord, toast } from '../core/env.js';
import { panelMount } from '../ui/kit.js';
import { realmPicker } from '../ui/pickers.js';

export default {
  id: 'tu_luyen',
  title: '⚡ Tu luyện',
  actions: {
    // Game speed = base × (1 + nhanVat.tucTue), a real save field that only affects the player. ×N → tucTue = N - 1.
    tocTuLuyen(actEnv, arg) {
      const n = getCharacter(actEnv);
      if (!n) return undefined;
      n.tucTue = clamp(setNum(arg.x, 1) - 1, LIMITS.tucTue);
      return 'Trainer · Hệ số tu luyện ×' + round(getCultivationMultiplier(n));
    },
    // arg: { great, minor, percent }.
    datCanhGioi(actEnv, arg) {
      const err = setOwnRealm(actEnv, arg.great, arg.minor, arg.percent);
      const n = getCharacter(actEnv);
      return err ? 'Trainer: ' + err : `Trainer · Cảnh giới → ${getRealmLabel(n)}, tu vi ${tuViPercent(n)}%`;
    },
    // +X years at the NATURAL speed (trainer multiplier removed), through the game's addTuVi
    // which advances minor realms, fills the bottleneck and opens kinh mạch like real cultivation.
    themNam(actEnv, arg) {
      const n = getCharacter(actEnv);
      const years = clamp(arg.nam, LIMITS.themNam);
      const ch = gameModule('core/character/character');
      if (!n || years <= 0) return undefined;
      if (!ch || typeof ch.addTuVi !== 'function') { logRecord('themNam: missing character.addTuVi'); return undefined; }
      const rate = getCultivationSpeed(n, actEnv.content);
      if (!(rate > 0)) return undefined;
      // years × rate can pass MAX at high realms: add at most what keeps tu vi a safe number.
      ch.addTuVi(actEnv, Math.max(0, Math.min(years * rate, MAX - setNum(n.tuVi))));
      return `Trainer · Nhảy +${formatCompact(years)} năm tu vi → ${getRealmLabel(n)}`;
    },
  },
  mount: panelMount((el, ui) => {
    const setMultiplier = (x) => runAction('tocTuLuyen', { x },
      (r) => '⚡ Hệ số tu luyện: ×' + round(getCultivationMultiplier(r.nv)));
    const addYears = (nam) => runAction('themNam', { nam: (nam = Math.min(nam, LIMITS.themNam)) },
      (r) => '🚀 +' + formatCompact(nam) + ' năm tu vi → ' + getRealmLabel(r.nv));

    const realmBox = ui.region((box, r) => {
      const n = getLiveCharacter() || {};
      const realm = { great: n.canhGioi ?? 0, minor: n.tieuCanhGioi ?? 0, percent: tuViPercent(n) };
      box.append(realmPicker(r, realm), r.presets(r.button({
        text: 'Đặt cảnh giới & tu vi', kind: 'chinh',
        onClick: () => {
          const err = ownRealmError(getRun(), ui.tt.content, realm.great, realm.minor);
          if (err) { toast('⚠ ' + err); return; }
          runAction('datCanhGioi', { ...realm }, (x) => '⚡ ' + getRealmLabel(x.nv) + ', tu vi ' + tuViPercent(x.nv) + '%');
        },
      })));
    });
    ui.watch(() => { const n = getLiveCharacter(); return n && n.canhGioi + '.' + n.tieuCanhGioi; }, () => realmBox.refresh());

    el.append(
      ui.section({ title: 'Hệ số tu luyện' }),
      ui.charRow('Đang', (n) => {
        const x = getCultivationMultiplier(n);
        return '×' + (x >= 1e6 ? formatCompact(x) : round(x)) + (x > 1 ? '' : ' (bình thường)');
      }),
      ui.note(`Nhân thẳng vào tốc độ tu luyện cuối — ngồi thiền/bế quan lên tu vi nhanh hơn. Lưu vào save, chỉ ảnh hưởng bạn. Tối đa ×${formatCompact(LIMITS.tucTue + 1)}.`),
      ui.amountPicker({
        presets: [2, 5, 10, 50].map((x) => ({ text: '×' + x, value: x })),
        placeholder: 'vd 100', applyText: '⚡ Đặt ×', min: 0, onApply: setMultiplier,
      }),
      ui.line(ui.button({ text: '↺ Về ×1', kind: 'nho', onClick: () => setMultiplier(1) })),

      ui.section({ title: 'Đặt cảnh giới & tu vi' }),
      ui.charRow('Cảnh giới', getRealmLabel),
      ui.charRow('Tu vi', (n) => formatNumber(Math.floor(setNum(n.tuVi))) + ' / ' + formatNumber(tuViNeed(n.canhGioi, n.tieuCanhGioi)) + ' (' + tuViPercent(n) + '%)'),
      realmBox.el,
      ui.note('Nâng: đi qua từng bước đột phá thành công của game (kinh mạch, thọ nguyên…) với phẩm đột phá Hoàn Mỹ, không cần điều kiện, không thất bại. '
        + 'Hạ: mất phẩm đột phá và vùng kinh mạch của cảnh giới đã bỏ, mảnh đặt ở đó về túi.'),

      ui.section({ title: 'Nhảy thẳng tu vi (+năm)' }),
      ui.charRow('Tu vi tự nhiên / năm', (n) => round(getCultivationSpeed(n), 3)),
      ui.note(`Cộng ngay tu vi bằng X năm ngồi thiền tự nhiên — game tự tinh tiến tiểu cảnh giới & dồn bình cảnh. Không giới hạn số năm.`),
      ui.amountPicker({
        presets: [10, 50, 100, 500].map((nam) => ({ text: '+' + nam + ' năm', value: nam })),
        placeholder: 'số năm', applyText: '🚀 Cộng năm', min: 0, onApply: addYears,
      }),
      ui.note('⚠ Đột phá đại cảnh (cửa lớn) vẫn cần tự đột phá — năm dư sẽ dồn vào bình cảnh.'),
    );
  }),
};
