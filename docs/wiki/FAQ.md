# FAQ

[Tiếng Việt](Hoi-dap) · **English**

### A panel only says "Chưa vào kiếp chơi." (no run yet)

Panels that edit your character need a run in progress. Click **Khởi đầu** (start), or continue a run, then open
the panel again.

### I can't see the Mod button

Check **Settings → Mods**: the switch next to **Trainer** must be on, and **Ẩn nút Mod** (hide Mod button) must be
unticked. After enabling the mod, click **Tải lại** (reload). The button may also be tucked against a screen edge:
drag it out.

### Why is Tỉ thí (duels) locked?

The game marks Trainer as a **Đổi luật** (rule-changing) mod: while it is enabled, **Tỉ thí** is locked. Turn the mod
off and reload to duel.

### A toast says "chỉ nạp được …/… vật phẩm" (only N of M items loaded)

The game dropped some of the mod's items, usually because an old version doesn't fit a new game version. Update the
mod (see [Updates](Updates)) or reinstall it from the link on [Installation](Installation).

### After a game update the mod breaks, or the game won't start

The web version of the game updates itself and sometimes gets ahead of the mod. To recover:

1. Open the game with `?nomods` at the end of the address
   (`https://van-kiep-tu-tien.vuhaiquan2k1.workers.dev/?nomods`) to start without any mods.
2. In **Settings → Mods**, turn Trainer off, or click **Kiểm bản mới** to get the latest version.
3. Report it in [Issues](https://github.com/thaiho110/vktt-trainer-mod/issues) with the game and mod versions.

For a stable setup, use the Windows build with **Tự cập nhật** (auto-update) set to **Tắt** (off).

### An update broke something; I want the old version back

**⬆️ Cập nhật → ↩ Về bản trước**. If the new version fails to start 3 times, the mod rolls back by itself.

### I changed something by mistake

The mod edits the run's data directly and has no undo. Before experimenting, take a snapshot in
**Settings → Mods → Bản chụp save** and restore it if needed.

### Placing an artifact or tonic says it only went to the bag

Your meridian grid has no free cell of a fitting colour. Use **🕳️ Kinh mạch → Thông hết kinh mạch**, or remove some
pieces, then place it again.

### Does the mod send my data anywhere?

No. When checking for updates it only reads `latest.json` and downloads `tien_trainer.zip` from the mod's GitHub
repository. You can turn the check off in the **⬆️ Cập nhật** panel.
