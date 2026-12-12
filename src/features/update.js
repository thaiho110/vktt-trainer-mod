// ⬆️ Cập nhật: check for a new Trainer version and install it in place (src/core/updater.js).
// On ready(): confirm a fresh update started fine. While the game is open, look for a new version in
// the background (on start, then every 6 h) and ask the player in a dialog: update now, later (ask
// again next time the game opens) or skip this version. Works outside a run too.
import { logRecord, toast } from '../core/env.js';
import { panelMount } from '../ui/kit.js';
import {
  RELEASES_URL, RELOAD_DELAY, VERSION, adoptLink, autoCheckOn, backupRecord, bootGuard, cachedLatest, canUpdate, checkLatest,
  confirmBoot, install, installedRecord, isNewer, lastCheck, rollBack, setAutoCheck,
} from '../core/updater.js';

const CHECK_EVERY = 6 * 3600 * 1000;
const FIRST_CHECK_DELAY = 8000;   // let the game finish loading first
const TICK = 15 * 60 * 1000;      // how often to see whether a check is due
const SKIP_KEY = 'mod:tien_trainer:skipVersion';
let gameVersion = '';
let promptedThisSession = '';
let ttRef = null;

const skippedVersion = () => { try { return localStorage.getItem(SKIP_KEY) || ''; } catch (e) { return ''; } };
const skipVersion = (v) => { try { localStorage.setItem(SKIP_KEY, v); } catch (e) { /* ignore */ } };

const when = (t) => (t ? new Date(t).toLocaleString('vi-VN') : 'chưa kiểm');
const reloadSoon = () => setTimeout(() => location.reload(), RELOAD_DELAY);
const errText = (e) => String((e && e.message) || e);

function confirmDialog(tt, title, lines, okText, onOk) {
  const kit = tt.ui && tt.ui.kit;
  if (!kit || typeof kit.modal !== 'function') { onOk(); return; }
  kit.modal({
    title,
    size: 'sm',
    mount: (el) => {
      lines.forEach((l) => { const p = document.createElement('div'); p.style.cssText = 'margin:4px 0;'; p.textContent = l; el.append(p); });
    },
    buttons: [
      { text: okText, kind: 'chinh', onClick: () => onOk() },
      { text: 'Thôi', kind: 'phu' },
    ],
  });
}

async function doInstall(latest, setStatus) {
  setStatus('Đang tải và kiểm tra bản ' + latest.version + '…');
  try {
    const v = await install(latest, gameVersion);
    setStatus('Đã cài bản ' + v + '. Đang tải lại trang…');
    toast('Trainer: đã cài bản ' + v + ', đang tải lại…');
    reloadSoon();
  } catch (e) {
    setStatus('Không cập nhật được: ' + errText(e));
    toast('Trainer: không cập nhật được — ' + errText(e));
  }
}

// "There is a new version" dialog, at most once per version per game session.
function promptUpdate(latest) {
  const kit = ttRef && ttRef.ui && ttRef.ui.kit;
  if (!kit || typeof kit.modal !== 'function') { toast(`Trainer có bản mới ${latest.version} — mở bảng ⬆️ Cập nhật để cài.`); return; }
  if (promptedThisSession === latest.version || skippedVersion() === latest.version) return;
  promptedThisSession = latest.version;
  const notes = ((latest.notes && latest.notes.vi) || []).slice(0, 8);
  kit.modal({
    title: '⬆️ Trainer có bản mới ' + latest.version,
    size: 'md',
    mount: (el) => {
      const line = (t, style) => { const d = document.createElement('div'); d.style.cssText = 'margin:4px 0;' + (style || ''); d.textContent = t; el.append(d); };
      line(`Đang dùng ${VERSION}. Bản mới: ${latest.version}${latest.date ? ' (' + latest.date + ')' : ''}.`);
      if (notes.length) { line('Có gì mới:', 'font-weight:600;margin-top:8px;'); notes.forEach((n) => line('• ' + n)); }
      line('Cập nhật sẽ tải lại trang game; kiếp đang chơi vẫn còn. Bản mới lỗi thì mod tự quay về bản cũ.', 'opacity:.75;margin-top:8px;');
    },
    buttons: [
      { text: '⬆️ Cập nhật ngay', kind: 'chinh', onClick: () => doInstall(latest, (t) => toast('Trainer: ' + t)) },
      { text: 'Để sau', kind: 'phu' },
      { text: 'Bỏ qua bản này', kind: 'phu', onClick: () => { skipVersion(latest.version); toast('Trainer: sẽ không hỏi lại về bản ' + latest.version + '.'); } },
    ],
  });
}

function backgroundCheck() {
  if (!canUpdate() || !autoCheckOn() || Date.now() - lastCheck() < CHECK_EVERY) return;
  checkLatest().then((latest) => {
    if (isNewer(latest.version, VERSION)) promptUpdate(latest);
  }, (e) => logRecord('Update check failed: ' + errText(e)));
}

export default {
  id: 'cap_nhat',
  title: '⬆️ Cập nhật',
  boot() { bootGuard(); },
  ready(tt) {
    gameVersion = tt.gameVersion || '';
    const done = confirmBoot();
    if (done.updatedFrom) toast(`Trainer: đã cập nhật ${done.updatedFrom} → ${VERSION} ✓`);
    if (done.rolledBack) toast(`Trainer: bản ${done.rolledBack.from} lỗi khi khởi động, đã quay về ${VERSION}.`);
    adoptLink().catch((e) => logRecord('Linking the installed copy failed: ' + errText(e)));
    ttRef = tt;
    if (!canUpdate()) return;
    // A version found earlier but not installed yet: ask again on this start.
    const known = cachedLatest();
    setTimeout(() => {
      if (autoCheckOn() && known && isNewer(known.version, VERSION) && Date.now() - lastCheck() < CHECK_EVERY) promptUpdate(known);
      else backgroundCheck();
    }, FIRST_CHECK_DELAY);
    setInterval(backgroundCheck, TICK);
  },
  mount: panelMount((el, ui) => {
    const status = ui.note('');
    const setStatus = (t) => { status.textContent = t; };

    const body = ui.region((box, inner) => {
      const latest = cachedLatest();
      box.append(
        inner.row({ label: 'Bản đang chạy', value: VERSION }),
        inner.row({ label: 'Bản mới nhất', value: latest ? latest.version + (latest.date ? ' (' + latest.date + ')' : '') : '—' }),
        inner.row({ label: 'Kiểm lần cuối', value: when(lastCheck()) }),
      );
      const fresh = latest && isNewer(latest.version, VERSION);
      if (fresh) {
        const notes = (latest.notes && latest.notes.vi) || [];
        if (notes.length) box.append(inner.note('Có gì mới:'), ...notes.slice(0, 12).map((n) => inner.note('• ' + n)));
        if (latest.game_version) box.append(inner.note('Dành cho game ' + latest.game_version + (gameVersion ? ' · đang chạy ' + gameVersion : '')));
      } else if (latest) {
        box.append(inner.note('Đang dùng bản mới nhất.'));
      }
      box.append(inner.line(
        inner.button({
          text: '🔍 Kiểm tra bản mới',
          onClick: () => {
            if (!canUpdate()) { setStatus('Chỉ kiểm được khi chạy trong trình duyệt của game.'); return; }
            setStatus('Đang kiểm…');
            checkLatest().then((l) => {
              setStatus(isNewer(l.version, VERSION) ? 'Có bản mới ' + l.version + '.' : 'Đang dùng bản mới nhất (' + VERSION + ').');
              body.refresh();
            }, (e) => setStatus('Không kiểm được: ' + errText(e)));
          },
        }),
        fresh ? inner.button({
          text: '⬆️ Cập nhật lên ' + latest.version,
          kind: 'chinh',
          onClick: () => confirmDialog(ui.tt, 'Cập nhật Trainer', [
            `Tải bản ${latest.version} và cài đè bản ${VERSION}.`,
            'Trang game sẽ tải lại. Kiếp đang chơi vẫn còn, nhưng việc chưa lưu có thể mất.',
            'Nếu bản mới không khởi động được, mod tự quay về bản cũ.',
          ], 'Cập nhật', () => doInstall(latest, setStatus)),
        }) : null,
      ));
      const extras = inner.div('');
      box.append(extras);
      // The installed record / backup are read asynchronously.
      if (canUpdate()) {
        Promise.all([installedRecord().catch(() => null), backupRecord().catch(() => null)]).then(([rec, prev]) => {
          if (!rec) {
            extras.append(inner.note('Mod này không cài từ menu Mods (đang chạy từ thư mục?), nên không tự cập nhật được. Tải bản mới tại ' + RELEASES_URL));
          } else if (rec.version && rec.version !== VERSION) {
            extras.append(inner.note(`Bản đã cài trong game là ${rec.version}, khác bản đang chạy ${VERSION} (đang chạy từ thư mục dev?).`));
          }
          if (prev && prev.version && prev.version !== VERSION) {
            extras.append(inner.line(inner.button({
              text: '↩ Về bản trước (' + prev.version + ')',
              onClick: () => confirmDialog(ui.tt, 'Về bản trước', [`Cài lại bản ${prev.version} đã lưu trước lần cập nhật gần nhất.`, 'Trang game sẽ tải lại.'], 'Về bản trước', () => {
                rollBack('người chơi chọn').then((v) => { setStatus('Đã về bản ' + v + '. Đang tải lại…'); reloadSoon(); }, (e) => setStatus('Không quay về được: ' + errText(e)));
              }),
            })));
          }
        });
      }
    });

    el.append(
      body.el,
      status,
      ui.checkbox({ label: 'Tự kiểm bản mới khi đang chơi (6 giờ một lần) và hỏi có cập nhật không', checked: autoCheckOn(), onChange: (v) => setAutoCheck(v) }),
      ui.note('Bản phát hành và ghi chú: ' + RELEASES_URL),
    );
  }, { needsRun: false }),
};
