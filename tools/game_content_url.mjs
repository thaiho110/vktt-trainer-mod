// The game's content bundle has a hashed name (content-<hash>.json) that changes with every game release.
// CONTENT_URL_JS is the source of an async function, run inside the game page, that finds the current one:
// first among the resources the page already loaded, then by reading the game's own scripts.
// Translated bundles (content-en-…, content-zh-…) are skipped.
export const CONTENT_URL_JS = `async () => {
  const re = /content-(?![a-z]{2}-)[\\w-]+\\.json/;
  const seen = performance.getEntriesByType('resource').map((e) => e.name).find((n) => re.test(n.split('?')[0].split('/').pop()));
  if (seen) return seen.split('?')[0];
  for (const s of document.querySelectorAll('script[src]')) {
    const m = (await (await fetch(s.src)).text()).match(re);
    if (m) return new URL(m[0], s.src).href;
  }
  throw new Error('game content bundle (content-<hash>.json) not found');
}`;
