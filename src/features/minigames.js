// 🎲 Trò chơi nhỏ: helpers for the game's mini-games (Cờ vây, Ô ăn quan, …).
// Each game has its own mode (off / hint / play to win / play to lose …), remembered, and a small
// "Trainer" box inside the game's own window to switch it while playing (that window covers mod
// panels). The games are played for real through the game's own move call, not the "Bỏ qua" roll.
// The helper runs from ready(), so it keeps working with this panel closed.
// Adding a game: write src/core/games/<kind>.js (see src/core/minigame.js) and list it in GAMES.
import { toast } from '../core/env.js';
import { MODE_HELP, analyse, games, helperOf, onChange, openGame, playOnce, registerGame, setMode, setOption, setWeaken, startHelper, weakenHandler } from '../core/minigame.js';
import casino from '../core/games/casino.js';
import go from '../core/games/go.js';
import mancala from '../core/games/mancala.js';
import { formation, mechanism } from '../core/games/puzzles.js';
import perform from '../core/games/performance.js';
import { chore, fishing, kids } from '../core/games/skill.js';
import { inquiry, race, stealth, tracking } from '../core/games/quests.js';
import { panelMount } from '../ui/kit.js';

export const GAMES = [go, mancala, formation, mechanism, fishing, chore, kids, perform, tracking, stealth, inquiry, race, casino];
GAMES.forEach(registerGame);

// The goal "do one move for me" uses in each mode.
const ONE_MOVE_GOAL = { off: 'win', hint: 'win', win: 'win', lose: 'lose', auto: 'auto', reveal: 'auto' };

export default {
  id: 'tro_choi',
  title: '🎲 Trò chơi nhỏ',
  actions: {
    mgYeuDoiThu: weakenHandler,
  },
  ready(tt) {
    startHelper(tt);
  },
  mount: panelMount((el, ui) => {
    const current = ui.region((box, r) => {
      const o = openGame();
      if (!o) {
        box.append(r.note('Chưa có trò nào đang mở. Vào trò chơi (bàn cờ, ô ăn quan…) là trợ thủ tự chạy theo chế độ đã chọn bên dưới, kể cả khi đóng bảng này.'));
        return;
      }
      const { game, q, s } = o;
      const a = s.analysis && s.analysis.key === game.key(q) ? s.analysis : null;
      box.append(r.row({ label: 'Đang chơi', value: game.title + (game.over(q) ? ' · đã xong' : game.myTurn(q) ? ' · lượt ngươi' : ' · lượt đối thủ') }));
      try { (game.info ? game.info(q, a) : []).forEach(([label, value]) => box.append(r.row({ label, value }))); } catch (e) { /* half-drawn window */ }
      if (game.over(q)) {
        box.append(r.note('Bấm nút kết thúc trong cửa sổ trò chơi để nhận kết quả.'));
        return;
      }
      box.append(r.line(
        game.decide ? r.button({ text: '▶ Làm hộ một nước', kind: 'nho', onClick: async () => {
          const now = openGame();
          if (!now || !now.game.myTurn(now.q)) { toast('Chưa tới lượt ngươi.'); return; }
          const err = await playOnce(ONE_MOVE_GOAL[now.s.mode] || 'win');
          if (err) toast('Lỗi: ' + err);
        } }) : null,
        game.analyse ? r.button({ text: '🔍 Phân tích', kind: 'nho', onClick: async () => {
          const now = openGame();
          if (!now || !now.game.myTurn(now.q)) { toast('Chưa tới lượt ngươi.'); return; }
          const res = await analyse(now);
          const again = openGame();
          if (res && again && now.game.draw) now.game.draw(again.q, res);
        } }) : null,
      ));
    });
    ui.scope.add(onChange(current.refresh));

    const settings = games().map((game) => {
      const s = helperOf(game.kind);
      return ui.div('',
        ui.section({ title: game.title }),
        ui.radio({
          options: Object.entries(game.modes).map(([value, label]) => ({ value, label: MODE_HELP[value] ? label + ' (' + MODE_HELP[value].toLowerCase() + ')' : label })),
          value: s.mode,
          onChange: (v) => setMode(game.kind, v),
        }),
        ...(game.options || []).map((opt) => ui.line(ui.text(opt.label), ui.select({
          options: Object.entries(opt.choices).map(([value, label]) => ({ value, label })),
          value: String(s.settings[opt.key]),
          onChange: (v) => setOption(game.kind, opt.key, v),
        }))),
        !game.weaken ? null : ui.checkbox({
          label: 'Hạ đối thủ xuống mức yếu nhất khi vào ván (dễ thắng hơn, nhưng không tính là thắng cao thủ)',
          checked: s.weaken,
          onChange: (v) => setWeaken(game.kind, v),
        }),
      );
    });

    el.append(
      ui.note('Chọn chế độ cho từng trò. Ván vẫn chơi thật, không phải tung xúc xắc như nút Bỏ qua. Trong cửa sổ trò chơi cũng có ô "🎲 Trainer" để đổi chế độ ngay khi đang chơi.'),
      ui.section({ title: 'Trò đang mở' }),
      current.el,
      ...settings,
    );
  }),
};
