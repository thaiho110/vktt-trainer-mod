// Dev tool / CI: static checks that need no game. Usage: npm run check
//  1. every .js / .mjs parses (node --check) and main.js loads as an ES module graph
//  2. content/items/*.yaml parse, ids follow item.tien_trainer_<name> and are unique, and the offline
//     subset of the game's item rules holds (the full validator is tools/validate_items.mjs)
//  3. mod.yaml / src/core/version.js / package.json agree on id and version
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as yaml from 'js-yaml';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const fail = (msg) => problems.push(msg);

// ---- 1. syntax ------------------------------------------------------------------
function walk(dir) {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) => {
    const rel = dir + '/' + d.name;
    if (d.isDirectory()) return d.name === 'node_modules' ? [] : walk(rel);
    return /\.m?js$/.test(d.name) ? [rel] : [];
  });
}
const scripts = ['main.js', ...walk('src'), ...walk('tools')];
for (const f of scripts) {
  try { execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' }); } catch (e) { fail(`syntax ${f}: ${String(e.stderr).trim().split('\n').slice(0, 4).join(' | ')}`); }
}
// Every relative import must resolve to a file (the game loader needs the .js extension).
for (const f of ['main.js', ...walk('src')]) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  for (const m of src.matchAll(/^\s*import[^'"]*['"](\.{1,2}\/[^'"]+)['"]/gm)) {
    const target = path.join(ROOT, path.dirname(f), m[1]);
    if (!m[1].endsWith('.js')) fail(`${f}: import "${m[1]}" needs the .js extension`);
    else if (!fs.existsSync(target)) fail(`${f}: import "${m[1]}" not found`);
  }
}
// No import cycles: a mod stored in the game without a base URL is loaded by inlining each import, which
// cannot be done around a cycle; the game then leaves "./x.js" unresolved and the whole mod fails to load.
{
  const deps = new Map();
  for (const f of ['main.js', ...walk('src')]) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    deps.set(f, [...src.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.{1,2}\/[^'"\n]+)['"]/g)]
      .map((m) => path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1]))));
  }
  const done = new Set();
  const visit = (f, stack) => {
    if (stack.includes(f)) { fail(`import cycle: ${[...stack.slice(stack.indexOf(f)), f].join(' → ')}`); return; }
    if (done.has(f)) return;
    for (const d of deps.get(f) || []) visit(d, [...stack, f]);
    done.add(f);
  };
  visit('main.js', []);
}

// ---- 2. content -----------------------------------------------------------------
const ID = /^item\.tien_trainer_[a-z0-9_]+$/;
const ELEMENTS = ['kim', 'moc', 'thuy', 'hoa', 'tho', 'loi', 'bang', 'phong', 'am', 'vo_sac'];
const LETTERS = 'ABCDE';
const EFFECTS = ['poison', 'burn', 'bleed', 'mark', 'empower', 'chill', 'haste', 'sunder', 'decay', 'regen', 'shieldBreak', 'cleanse', 'endure', 'detonate', 'steal'];
const BUFF_EFFECTS = ['empower', 'haste', 'regen', 'cleanse', 'endure'];
const PASSIVE = ['toc_do', 'khi_huyet', 'phap_luc', 'ho_the', 'dot_pha', 'khang_tam_ma', 'an_tuc', 'chi_so', 'vu_khi_uy'];
const WEAPONS = ['kiem', 'dao', 'trong_binh', 'am_khi']; // item.vu_khi kinds
const STATS = ['than_thuc', 'ngo_tinh', 'khi_van', 'than_phap', 'can_cot', 'dao_tam', 'tam_ma'];
const seen = new Set();
let itemCount = 0;
for (const file of fs.readdirSync(path.join(ROOT, 'content/items')).filter((f) => f.endsWith('.yaml'))) {
  let list;
  try { list = yaml.load(fs.readFileSync(path.join(ROOT, 'content/items', file), 'utf8')); } catch (e) { fail(`${file}: YAML ${e.message}`); continue; }
  if (!Array.isArray(list)) { fail(`${file}: must be a list of items`); continue; }
  for (const it of list) {
    itemCount++;
    const at = `${file} ${it && it.id}`;
    if (!it || !ID.test(it.id)) { fail(`${at}: id must match ${ID}`); continue; }
    if (seen.has(it.id)) fail(`${at}: duplicate id`);
    seen.add(it.id);
    if (!it.ten) fail(`${at}: missing ten`);
    if (!Number.isInteger(it.pham_cap) || it.pham_cap < 1 || it.pham_cap > 8) fail(`${at}: pham_cap 1–8`);
    if (it.pham_cap === 8 && !it.goi_y) fail(`${at}: grade 8 needs goi_y`);
    if ((it.tag || []).includes('di_bao') && it.pham_cap !== 8) fail(`${at}: tag di_bao only on grade 8`);
    if (it.loai !== 'phap_khi' && it.loai !== 'cong_phap') continue;
    const he = it.he || [];
    if (!he.length || he.some((e) => !ELEMENTS.includes(e))) fail(`${at}: he must list known elements`);
    if (he.length > 1) {
      if (new Set(he).size !== he.length) fail(`${at}: repeated element`);
      if (he.includes('vo_sac')) fail(`${at}: multi-element piece without vo_sac`);
      if (it.pham_cap < 3 || (he.length > 2 && it.pham_cap < 5)) fail(`${at}: too many elements for its grade`);
    }
    const letters = he.length > 1 ? LETTERS.slice(0, he.length) : 'X';
    if (!Array.isArray(it.hinh) || !it.hinh.length || !it.hinh.every((r) => new RegExp(`^[${letters}.]+$`).test(r))) fail(`${at}: hinh rows use ${[...letters].join(',')} and .`);
    else for (const l of letters) if (!it.hinh.join('').includes(l)) fail(`${at}: element ${l} has no cell`);
    if (it.loai === 'cong_phap' && !it.chieu && typeof it.linh_luc !== 'number') fail(`${at}: tâm pháp needs linh_luc`);
    for (const k of Object.keys(it.bi_dong || {})) {
      if (!PASSIVE.includes(k)) fail(`${at}: bi_dong key "${k}" unknown`);
      if (k === 'chi_so') for (const s of Object.keys(it.bi_dong.chi_so || {})) if (!STATS.includes(s)) fail(`${at}: chi_so "${s}" unknown`);
      if (k === 'vu_khi_uy') {
        for (const [w, v] of Object.entries(it.bi_dong.vu_khi_uy || {})) {
          if (!WEAPONS.includes(w)) fail(`${at}: vu_khi_uy "${w}" unknown`);
          if (!(v > 0 && v <= 0.3)) fail(`${at}: vu_khi_uy.${w} must be in (0, 0.3]`);
        }
      }
    }
    const c = it.chieu;
    if (!c) continue;
    if (typeof c.phi !== 'number' || typeof c.hoi !== 'number' || typeof c.uy !== 'number' || !c.ten) fail(`${at}: chieu needs ten, phi, hoi, uy`);
    if (!['cong', 'thu', 'khong_che', 'hoi_phuc'].includes(c.dang)) fail(`${at}: chieu.dang invalid`);
    if (c.dang === 'khong_che' && c.controlChance === undefined) fail(`${at}: khống chế needs controlChance`);
    const effects = c.effects || [];
    if (effects.length > 2) fail(`${at}: at most 2 effects`);
    for (const e of effects) {
      if (!EFFECTS.includes(e.kind)) { fail(`${at}: effect kind ${e.kind}`); continue; }
      if (!BUFF_EFFECTS.includes(e.kind) && e.kind !== 'detonate' && e.chance > 0.85) fail(`${at}: harmful ${e.kind} chance > 0.85`);
      if (e.kind === 'mark' && !e.mark) fail(`${at}: mark needs a mark code`);
      if (['sunder', 'chill'].includes(e.kind) && !(e.ratio >= 0.05 && e.ratio <= 0.15)) fail(`${at}: ${e.kind}.ratio 0.05–0.15`);
      if (e.kind === 'regen' && !(e.ratio >= 0.2 && e.ratio <= 0.4)) fail(`${at}: regen.ratio 0.2–0.4`);
      if (e.kind === 'haste' && c.hoi < 2) fail(`${at}: haste needs hoi ≥ 2`);
      if (e.kind === 'endure' && c.hoi < 3) fail(`${at}: endure needs hoi ≥ 3`);
    }
  }
}

// ---- 3. manifest ----------------------------------------------------------------
const manifest = yaml.load(fs.readFileSync(path.join(ROOT, 'mod.yaml'), 'utf8'));
const versionJs = fs.readFileSync(path.join(ROOT, 'src/core/version.js'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
if (!versionJs.includes(`MOD_ID = '${manifest.id}'`)) fail(`src/core/version.js MOD_ID differs from mod.yaml id ${manifest.id}`);
if (!versionJs.includes(`VERSION = '${manifest.version}'`)) fail(`src/core/version.js VERSION differs from mod.yaml ${manifest.version}`);
if (pkg.version !== String(manifest.version)) fail(`package.json version ${pkg.version} differs from mod.yaml ${manifest.version}`);

if (problems.length) {
  console.error(`FAIL (${problems.length}):\n  ` + problems.join('\n  '));
  process.exit(1);
}
console.log(`OK: ${scripts.length} scripts parse, ${itemCount} items pass the offline rules, manifest consistent`);
