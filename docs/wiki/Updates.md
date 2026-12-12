# Updates

[Tiếng Việt](Cap-nhat) · **English**

From version **1.0.2** the mod updates itself inside the game. There's no need to download a new zip.

## Background check while you play

About 8 seconds after the game loads, the mod checks for a new version, then every 6 hours while the game stays
open. When there is one, a dialog opens with the **Có gì mới** (what's new) notes:

![The new-version dialog](images/update-prompt.png)

| Button | What it does |
| --- | --- |
| **⬆️ Cập nhật ngay** (update now) | Downloads, checks, installs and reloads the page. Your current run is kept. |
| **Để sau** (later) | Closes the dialog; it asks again next time you open the game. |
| **Bỏ qua bản này** (skip this version) | Never asks about that version again. You can still install it from the ⬆️ Cập nhật panel. |

It asks at most once per version per session.

## The ⬆️ Cập nhật panel

<img src="images/p-update.png" align="right" width="260" alt="Updates panel">

- **Bản đang chạy / Bản mới nhất / Kiểm lần cuối**: running version, latest version, last check.
- **🔍 Kiểm tra bản mới**: check now.
- **⬆️ Cập nhật lên X**: shown when a newer version exists.
- **↩ Về bản trước**: back to the version you had before the last update.
- **Tự kiểm bản mới khi đang chơi…**: untick to turn off both the background check and the dialog.

<br clear="right">

## Safety

- The download's **size** and **SHA-256** are checked before installing; if they don't match, nothing is installed.
- The previous version is kept for **Về bản trước**.
- If the new version **fails to start 3 times**, the mod rolls back by itself.
- The mod only downloads from its own GitHub repository (the `dist` branch) and sends none of your data anywhere.

## The game's own "Kiểm bản mới" button

A mod installed from a link (or one that linked itself on its first run) gets a **Kiểm bản mới** button in
**Settings → Mods**. That button belongs to the game and does the same job as the one in the mod's panel.

## Windows build installed from the mod folder

If the mod sits in the Windows build's mod folder, update it by copying the new `tien_trainer.zip` over the old one.
