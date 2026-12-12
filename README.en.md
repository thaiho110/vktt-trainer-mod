# Trainer — a mod for Myriad Fates: Path to Immortality (Vạn Kiếp Tu Tiên)

[Tiếng Việt](README.md) · **English**

Trainer (mod id `tien_trainer`) is a cheat and editing toolkit for **Myriad Fates: Path to Immortality**
(*Vạn Kiếp Tu Tiên*), built on the game's mod API v1 and its UI kit. Each feature is its own panel, opened from the
floating **Mod** button on the right of the screen.

> This is a fan-made mod, **not an official product**, and is not affiliated with the game's developer.
> It edits your character's data directly during a run: back up your save before using it.

## Acknowledgements

Many thanks to **Hải Quân** ([vuhaiquan2001](https://vuhaiquan2001.itch.io/myriad-fates-path-to-immortality)),
the developer of Myriad Fates: Path to Immortality. He built a remarkably detailed cultivation world on his own and opened
it to modders with a documented mod API and a sample mod. This mod is only possible because of that work.

- Play in the browser: <https://van-kiep-tu-tien.vuhaiquan2k1.workers.dev/>
- Game wiki: <https://wiki-myriad-fate.vuhaiquan2k1.workers.dev>
- Windows build (itch.io): <https://vuhaiquan2001.itch.io/myriad-fates-path-to-immortality>
- Discord community: <https://discord.gg/4F8G4uQbUX>

If you enjoy the game, please support the developer on itch.io or through the Support section in the game.

## Features

| Panel | What it does |
| --- | --- |
| 💎 Resources (Tài nguyên) | Spirit stones, contribution, lifespan (with upper limits) |
| 📊 Stats & body (Chỉ số & thân thể) | Raise traits, heal injuries, reset pill counters |
| ⚡ Cultivation (Tu luyện) | Cultivation multiplier, jump years of cultivation |
| ✨ New life (Khởi đầu kiếp) | Choose spirit root and constitution; asked again at every new life |
| 🌱 Spirit root (Linh căn) | Change spirit root, optionally recolour the whole meridian grid |
| 🦴 Constitution (Căn cốt) | Change constitution (thể chất) |
| 🕳️ Meridians (Kinh mạch) | Open meridians, recolour the grid, restore marrow-cleansing turns |
| 🎁 Add items (Thêm vật phẩm) | Search and add any item |
| 🎒 Storage (Túi chứa đồ) | Equip a storage pouch |
| 🔱 Divine artifacts (Thần khí) | Grade-8 attack / support pieces for every element and every root combination |
| 🧪 Spirit tonics (Linh bổ) | One-cell heart techniques, 12 kinds × every element, each buffs one stat |
| 🌊 Water/Ice treasures (Pháp bảo Thủy/Băng) | Water and ice treasures balanced for their realm |
| 💞 NPC affinity · 💒 Offspring · ⏳ NPC lifespan | NPC helpers |

Pieces the trainer places on the meridian grid **never add backlash (nghịch)**, are fully mastered at once and ignore
the realm requirement (`src/core/placement.js`).

## Install

1. Download `tien_trainer.zip` from this repository's **Releases**.
2. In the game open **Settings → Mods**, install the zip and enable the mod.
   Windows build: copy the zip into the mod folder (**Settings → Mods → Open mod folder**); newly found mods start disabled.
3. Open the **Mod** button on the right to use the panels.

Every release states the game version it was tested with (`game_version` in `mod.yaml`). The web version always
updates itself, so a game update can break the mod. For stable play use the Windows build.

## Development

Requires Node.js 22 or newer. The two real-game checks also need Google Chrome.

```text
npm install              # js-yaml for the tools
npm test                 # check + smoke
npm run check            # syntax, imports, item rules, matching versions
npm run smoke            # runs the mod in a fake game: opens every panel, clicks every button
npm run gen              # regenerate content/items/than_khi.yaml and linh_bo.yaml
npm run validate         # the game's REAL content validator on content/items (needs Chrome)
npm run test:placement   # placement rules against the game's real meridian code (needs Chrome)
npm run build            # pack tien_trainer.zip
```

Layout:

```text
mod.yaml, main.js        mod manifest and ES-module entry
src/core/                game access, actions, items, meridian grid
src/features/            one file per panel (listed in src/features/index.js)
src/ui/                  wrappers over the game's ui.kit
content/items/*.yaml     items, loaded and validated by the game
tools/                   dev, test and release tools (not packed into the zip)
docs/releases/           notes for each version
```

New item ids must look like `item.tien_trainer_<name>`. A single validator error makes the game drop the mod's whole
content section, so run `npm run validate` before releasing.

### Commit convention

The repository uses [Conventional Commits](https://www.conventionalcommits.org/). Versions and changelogs are
generated from the commits:

| Commit | Version | Changelog section |
| --- | --- | --- |
| `feat: …` | minor (1.0.0 → 1.1.0) | Added |
| `fix: …` | patch (1.0.0 → 1.0.1) | Fixed |
| any other type (`docs:`, `ci:`, `refactor:`…) | patch | Changed |
| `feat!: …` or `BREAKING CHANGE` | major (1.0.0 → 2.0.0) | marked Breaking |

Add a `Vi: …` line to the commit body to give the Vietnamese changelog its own sentence. Without it the Vietnamese
changelog reuses the English subject (older commits can be filled in through `docs/changelog-vi.json`). Put
`[skip release]` in a commit message to skip releasing it.

### Automation (GitHub Actions)

| Workflow | When | What |
| --- | --- | --- |
| **CI** (`ci.yml`) | every push / pull request, and weekly | `check` and `smoke` on Node 22 and 24, generated files up to date, zip build; plus a job running the live game's validator (reports, never blocks) |
| **Version bump** (`version-bump.yml`) | after CI passes on `main`, or by hand | bumps the version in `mod.yaml`, `main.js` and `package.json` from the commits, commits and tags `vX.Y.Z` |
| **Release docs** (`release-docs.yml`) | after Version bump, or when a `v*` tag is pushed | writes `CHANGELOG.md`, `CHANGELOG.vi.md` and `docs/releases/vX.Y.Z.md`, publishes the GitHub Release with `tien_trainer.zip` |

Changelog: [CHANGELOG.md](CHANGELOG.md) · [CHANGELOG.vi.md](CHANGELOG.vi.md) (Vietnamese).
