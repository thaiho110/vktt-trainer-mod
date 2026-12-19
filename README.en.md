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
| 🪟 Separate window (Cửa sổ riêng) | Every panel in its own browser window, beside the game instead of on top of it |
| 💎 Resources (Tài nguyên) | Spirit stones, contribution, lifespan (no limits; big numbers shortened) |
| 📊 Stats & body (Chỉ số & thân thể) | Raise traits, heal injuries, reset pill counters |
| ⚡ Cultivation (Tu luyện) | Cultivation multiplier, set your realm and tu vi, jump years of cultivation |
| ✨ New life (Khởi đầu kiếp) | Choose spirit root and constitution; asked again at every new life |
| 🌱 Spirit root (Linh căn) | Change spirit root, optionally recolour the whole meridian grid |
| 🦴 Constitution (Căn cốt) | Change constitution (thể chất) |
| 🌀 Intent (Ý cảnh) | Set each intent's tier, pick the main one, transcend, choose its branch |
| 🕳️ Meridians (Kinh mạch) | Open meridians, recolour the grid, restore marrow-cleansing turns |
| 🔥 Strange fire (Dị hỏa) | Refine any strange fire at once, max tier, raise grade, add an element, clear toxin |
| 🎁 Add items (Thêm vật phẩm) | Search and add any item |
| 🎒 Storage (Túi chứa đồ) | Equip a storage pouch |
| 🔱 Divine artifacts (Thần khí) | Grade-8 attack / support pieces for every element and every root combination |
| 🧪 Spirit tonics (Linh bổ) | One-cell heart techniques, 15 kinds × every element, each buffs one stat |
| 🌊 Water/Ice treasures (Pháp bảo Thủy/Băng) | Water and ice treasures balanced for their realm |
| 💞 NPC affinity · 💒 Offspring · ⏳ NPC lifespan | NPC helpers |
| 🧙 NPC editor (Chỉnh NPC) | Set the realm, tu vi, talent, spirit root and constitution of everyone you have met (family, friends, disciples, rivals, enemies…); raise a whole group to your realm |
| 🐾 Familiars (Ngự linh) | Take any familiar (top aptitude), perfect one, heal all, widen the pouch; edit realm, aptitude, element, passives, skills, bond |
| 📸 Character snapshot | Save / export the character as JSON and load it back |
| 🎲 Mini-games (Trò chơi nhỏ) | Go, mandarin square capturing: hints, or play to win / to lose; formation and mechanism puzzles: show the answer or auto-solve; fishing, chores, kids' games: done for you; tracking, stealth, inquiry, race: show the answer or play it; casino (opt-in): hints / win for you |

Pieces the trainer places on the meridian grid **never add backlash (nghịch)**, are fully mastered at once and ignore
the realm requirement (`src/core/placement.js`).

## Install

1. Download `tien_trainer.zip` from this repository's **Releases**.
2. In the game open **Settings → Mods**, install the zip and enable the mod.
   Windows build: copy the zip into the mod folder (**Settings → Mods → Open mod folder**); newly found mods start disabled.
3. Open the **Mod** button on the right to use the panels.

### Updates

From 1.0.2 the mod updates itself in the game:

- While you play, it checks for a new version every 6 hours. When there is one, it asks: **Update now**, **Later** or
  **Skip this version**.
- The **⬆️ Cập nhật** panel has a manual check, an update button and **Back to the previous version**.
- The download's size and SHA-256 are checked before installing. If the new version fails to start 3 times, the mod
  rolls back by itself.
- On its first run the mod adds its update link to its record, so the game's own **Kiểm bản mới** button works too.

The Windows build installed from the mod folder still updates by copying the new zip into that folder.

Every release states the game version it was tested with (`game_version` in `mod.yaml`). The web version always
updates itself, so a game update can break the mod. For stable play use the Windows build.

## Wiki

Installation, how to use each panel (with screenshots) and FAQ: <https://github.com/thaiho110/vktt-trainer-mod/wiki/Home-en>.

## Development

Requires Node.js 22 or newer. The two real-game checks also need Google Chrome.

```text
npm install              # js-yaml for the tools
npm test                 # check + unit tests + smoke, with coverage minimums
npm run check            # syntax, imports, item rules, matching versions
npm run smoke            # runs the mod in a fake game: opens every panel, clicks every button
npm run gen              # regenerate content/items/than_khi.yaml and linh_bo.yaml
npm run validate         # the game's REAL content validator on content/items (needs Chrome)
npm run test:placement   # placement rules against the game's real meridian code (needs Chrome)
npm run build            # pack tien_trainer.zip
npm run dev              # install the working tree into the open game and reload it (add -- --watch: again on every save)
```

`npm run dev` talks to Chrome over its debugging port (default 9222, change it with `DEV_PORT`). Start Chrome with
`--remote-debugging-port=9222 --user-data-dir=<a separate profile>` and open the game, or add `-- --launch` to have the
tool start a Chrome with its own profile. Install the mod once by hand; after that every save reloads the game with the new code.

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
| a `Release-As: X.Y.Z` line in the commit body | exactly that version | (unchanged) |
| `feat!: …` or `BREAKING CHANGE` | major (1.0.0 → 2.0.0) | marked Breaking |

Add a `Vi: …` line to the commit body to give the Vietnamese changelog its own sentence. Without it the Vietnamese
changelog reuses the English subject (older commits can be filled in through `docs/changelog-vi.json`).

### Branches and releases

| Branch | Role |
| --- | --- |
| `beta` | default branch: every pull request goes here |
| `main` | release branch: only takes the `beta → main` PR; each merge is a release |

Neither branch accepts direct pushes. Both need CI (`Check (Node 22)`, `Check (Node 24)`) to pass. The `beta → main` PR
must be merged with **Create a merge commit**.

Releasing takes no manual version edits:

1. Merge your PRs into `beta`. After each push, the bot keeps one PR **`chore(release): vX.Y.Z`** (`release/next → beta`)
   up to date: it bumps the version and writes `CHANGELOG.md`, `CHANGELOG.vi.md` and `docs/releases/vX.Y.Z.md`.
2. Merge that PR. The bot then opens **`Release vX.Y.Z`** (`beta → main`).
3. Merge it. The tag `vX.Y.Z` and the GitHub Release with `tien_trainer.zip` are created.

### Automation (GitHub Actions)

| Workflow | When | What |
| --- | --- | --- |
| **CI** (`ci.yml`) | every push to `beta`/`main`, every PR | `check` and `smoke` on Node 22 and 24, generated files up to date, zip build; on PRs into `main`, checks the PR comes from `beta` |
| **Release PR** (`release-pr.yml`) | every push to `beta` | keeps the `chore(release)` PR and then the `Release` PR open (steps 1–2 above) |
| **Publish release** (`publish.yml`) | every push to `main`, or by hand for an existing tag | tags the version and publishes the GitHub Release with the zip |
| **Claude Code** (`claude.yml`) | `@claude` in an issue or PR comment, by someone with write access | Claude answers, reviews or makes the change |
| **Claude Code Review** (`claude-code-review.yml`) | every PR into `beta` | Claude reviews the PR with inline comments |

The Claude workflows need the [Claude GitHub App](https://github.com/apps/claude) on the repository and a
`CLAUDE_CODE_OAUTH_TOKEN` secret (`claude setup-token`). Project notes for Claude are in [CLAUDE.md](CLAUDE.md).

Changelog: [CHANGELOG.md](CHANGELOG.md) · [CHANGELOG.vi.md](CHANGELOG.vi.md) (Vietnamese).
