// =========================================================================
//  TRAINER - VERSION (one place; tools/bump_version.mjs rewrites VERSION, tools/check.mjs checks it)
// =========================================================================
export const MOD_ID = 'tien_trainer'; // must match mod.yaml
export const VERSION = '1.7.0';

// Where released builds are published (branch "dist" of the public repo, written by publish.yml):
//   latest.json      version, game version, size, sha256, release notes
//   tien_trainer.zip the mod package
// raw.githubusercontent.com allows cross-origin reads, so the game page can fetch them.
export const UPDATE_BASE = 'https://raw.githubusercontent.com/thaiho110/vktt-trainer-mod/dist/';
export const RELEASES_URL = 'https://github.com/thaiho110/vktt-trainer-mod/releases/latest';
