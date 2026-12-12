// Release tool: write latest.json for the in-game updater (src/core/updater.js).
//   node tools/dist_manifest.mjs <zip> <out.json> [X.Y.Z]
// Version and game version come from mod.yaml (or the argument); notes from the version's section
// in CHANGELOG.md / CHANGELOG.vi.md, without commit hashes.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { currentVersion } from './bump_version.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [zipPath, outPath, versionArg] = process.argv.slice(2);
if (!zipPath || !outPath) { console.error('usage: dist_manifest.mjs <zip> <out.json> [X.Y.Z]'); process.exit(1); }

const version = (versionArg || currentVersion()).replace(/^v/, '');
const zip = fs.readFileSync(zipPath);
const modYaml = fs.readFileSync(path.join(ROOT, 'mod.yaml'), 'utf8');
const game = ((modYaml.match(/^game_version:\s*['"]?([\d.]+)/m) || [])[1]) || '';

// "- **scope:** Text (abc1234)" lines of the section "## X.Y.Z — date".
function notes(file) {
  const abs = path.join(ROOT, file);
  if (!fs.existsSync(abs)) return { date: '', lines: [] };
  const body = fs.readFileSync(abs, 'utf8');
  const start = body.search(new RegExp(`^## ${version.replace(/\./g, '\\.')} `, 'm'));
  if (start < 0) return { date: '', lines: [] };
  const rest = body.slice(start);
  const end = rest.slice(3).search(/^## /m);
  const section = end >= 0 ? rest.slice(0, end + 3) : rest;
  const date = (section.match(/^## [\d.]+ — (\S+)/) || [])[1] || '';
  const lines = section.split('\n').filter((l) => l.startsWith('- '))
    .map((l) => l.slice(2).replace(/\s*\([0-9a-f]{7}\)\s*$/, '').replace(/\*\*/g, '').trim());
  return { date, lines };
}

const en = notes('CHANGELOG.md');
const vi = notes('CHANGELOG.vi.md');
const manifest = {
  version,
  game_version: game,
  date: en.date || vi.date || new Date().toISOString().slice(0, 10),
  zip: 'tien_trainer.zip',
  size: zip.length,
  sha256: crypto.createHash('sha256').update(zip).digest('hex'),
  notes: { vi: vi.lines, en: en.lines },
  release_url: `https://github.com/thaiho110/vktt-trainer-mod/releases/tag/v${version}`,
};
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n');
console.error(`latest.json: v${version}, ${zip.length} bytes, ${en.lines.length} notes`);
