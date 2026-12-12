# Trainer — mod for Vạn Kiếp Tu Tiên

Trainer mod (id `tien_trainer`) for game v0.3.2, built on the game's mod API v1 and its UI kit. Each
feature is its own panel, opened from the floating **Mod** button.

| Panel | What it does |
|---|---|
| 💎 Tài nguyên | Linh thạch, cống hiến, thọ nguyên (with upper limits) |
| 📊 Chỉ số & thân thể | Raise traits, heal, reset pill counters |
| ⚡ Tu luyện | Cultivation multiplier, jump years of cultivation |
| ✨ Khởi đầu kiếp | Choose linh căn + căn cốt; also asked at every new life |
| 🌱 Linh căn | Change spirit root, optionally recolour the whole grid |
| 🦴 Căn cốt | Change thể chất (constitution) |
| 🕳️ Kinh mạch | Open meridians, recolour the grid, restore tẩy tủy turns |
| 🎁 Thêm vật phẩm | Search and add any item |
| 🎒 Túi chứa đồ | Storage ring |
| 🔱 Thần khí | Grade-8 attack / support pieces for every element and combination |
| 🧪 Linh bổ | One-cell tâm pháp, 12 kinds × every element, each buffs one stat |
| 🌊 Pháp bảo Thủy/Băng | Balanced water / ice items |
| 💞 Hào cảm NPC, 💒 Cầu tự, ⏳ Thọ nguyên NPC | NPC helpers |

Pieces the trainer places never add nghịch, are fully mastered at once and ignore the realm requirement
(`src/core/placement.js`).

## Layout

```
mod.yaml, main.js        mod manifest and ES-module entry
src/core/                game access, actions, items, grid helpers
src/features/            one file per panel (listed in src/features/index.js)
src/ui/                  wrappers over the game's ui.kit
content/items/*.yaml     items, loaded and validated by the game
tools/                   dev tools (not shipped)
```

## Develop

```
npm install              # js-yaml for the tools
npm run check            # syntax, imports, offline item rules, manifest versions
npm run gen              # regenerate content/items/than_khi.yaml + linh_bo.yaml
npm run smoke            # fake-game test: every panel and button
npm run validate         # the REAL game validator on content/items (needs Chrome)
npm run test:placement   # placement rules against the real game code (needs Chrome)
npm run build            # tien_trainer.zip to import in the game
```

New content ids must look like `item.tien_trainer_<name>`; one validator error drops the whole content
section, so run `npm run validate` before shipping.

## CI

`.github/workflows/ci.yml` runs on every push / pull request (and weekly):

- **Check** on Node 22 and 24: `npm run check`, `npm run smoke`, generated items up to date, `npm run build`
  (the zip is attached to the run as an artifact).
- **Real game validator**: loads the live game in headless Chrome and runs its own validator and the
  placement test. It depends on the public site, so it reports but never blocks.
