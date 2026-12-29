// Cloudflare deploy (V_34, Workers static assets since V_35): tools/cf-build.sh copies the served files
// into dist/. Cloudflare refuses any file over 25 MiB, and a file the game loads
// from outside the copied folders would 404 on the live site.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MAIN as LIVE, inviteUrl, isCopy, siteName } from '../js/site-logic.js?v=131';

const ROOT = new URL('..', import.meta.url).pathname;
const MAX_BYTES = 25 * 1024 * 1024;
const build = readFileSync(join(ROOT, 'tools/cf-build.sh'), 'utf8');
const copied = (build.match(/^cp -R (.+) dist\/$/m) || [])[1]?.split(/\s+/) || [];

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
}

test('V_34: the build copies index.html, _headers and every folder the game loads', () => {
  assert.match(build, /^cp index\.html manifest\.webmanifest _headers dist\/$/m);
  assert.deepEqual([...copied].sort(), ['assets', 'css', 'js', 'vendor']);
  const sources = [readFileSync(join(ROOT, 'index.html'), 'utf8'),
    ...walk(join(ROOT, 'js')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(f, 'utf8'))];
  for (const src of sources) {
    for (const [, dir] of src.matchAll(/["'`](?:\.\.\/|\.\/)?(docs|tools|tests|node_modules)\/[\w./-]+/g)) {
      assert.fail(`the game loads a file from ${dir}/, which the deploy does not copy`);
    }
  }
});

test('V_34: no served file is over the Cloudflare Pages 25 MiB limit', () => {
  const files = ['index.html', '_headers', ...copied.flatMap((d) => walk(join(ROOT, d)).map((f) => f.slice(ROOT.length)))];
  const big = files.filter((f) => statSync(join(ROOT, f)).size > MAX_BYTES);
  assert.deepEqual(big, [], `over 25 MiB: ${big.join(', ')}`);
});

test('V_34: _headers never caches index.html, and caches only versioned folders for good', () => {
  const headers = readFileSync(join(ROOT, '_headers'), 'utf8');
  const rules = {};
  let path = null;
  for (const line of headers.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (!/^\s/.test(line)) { path = line.trim(); rules[path] = rules[path] || {}; continue; }
    const [k, ...v] = line.trim().split(':');
    rules[path][k.toLowerCase()] = v.join(':').trim();
  }
  assert.equal(rules['/']['cache-control'], 'no-cache');
  assert.equal(rules['/index.html']['cache-control'], 'no-cache');
  const forever = Object.entries(rules).filter(([, r]) => /immutable/.test(r['cache-control'] || '')).map(([p]) => p).sort();
  assert.deepEqual(forever, ['/css/*', '/js/*', '/vendor/*']);
  assert.doesNotMatch(rules['/assets/*']['cache-control'], /immutable/);
});

test('V_35: wrangler.jsonc serves dist/ as static assets for the vanvaocity Worker', () => {
  const raw = readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const cfg = JSON.parse(raw);
  assert.equal(cfg.name, 'vanvaocity');
  assert.equal(cfg.assets?.directory, './dist');
  assert.equal(cfg.main, undefined, 'static site: no Worker script');
  assert.deepEqual(cfg.previews, {}, 'PR preview builds run `wrangler preview`, which needs a previews block');
  assert.equal(cfg.build?.command, 'sh tools/cf-build.sh', 'wrangler builds dist/ itself');
  assert.match(build, /^mkdir dist$/m);
});

test('V_36/V_38: play links point at Cloudflare; GitHub Pages appears only as the labelled fallback', () => {
  assert.doesNotMatch(readFileSync(join(ROOT, 'index.html'), 'utf8'), /elitevanor\.github\.io/);
  for (const [f, word] of [['README.md', 'dự phòng'], ['docs/README.en.md', 'fallback']]) {
    const lines = readFileSync(join(ROOT, f), 'utf8').split('\n').filter((l) => /elitevanor\.github\.io/.test(l));
    assert.equal(lines.length, 1, `${f}: exactly one GitHub Pages link, the fallback`);
    assert.ok(lines[0].includes(word), `${f}: the GitHub Pages link must be labelled as the fallback`);
  }
  assert.match(readFileSync(join(ROOT, 'index.html'), 'utf8'), new RegExp(`og:image" content="${LIVE.replace(/\./g, '\\.')}assets/social\\.png"`));
  assert.match(readFileSync(join(ROOT, 'README.md'), 'utf8'), new RegExp(LIVE.replace(/\./g, '\\.')));
});

test('V_126: a link a player sends leads to the main game, with the room code and nothing else', () => {
  const copy = 'https://elitevanor.github.io/VanVao-City/';
  assert.equal(inviteUrl(copy, 'MEO4K2'), `${LIVE}?room=MEO4K2`);
  assert.equal(inviteUrl(`${copy}index.html?perf=bench&room=OLD111#x`, 'MEO4K2'), `${LIVE}?room=MEO4K2`);
  assert.equal(inviteUrl(`${LIVE}?perf=1&room=OLD111#x`, 'MEO4K2'), `${LIVE}?room=MEO4K2`);
  // A preview or a test server stays itself: a friend must get the same version.
  assert.equal(inviteUrl('http://localhost:8080/?perf=1', 'MEO4K2'), 'http://localhost:8080/?room=MEO4K2');
  assert.equal(inviteUrl('https://abc123-vanvaocity.elitevanor.workers.dev/', 'MEO4K2'), 'https://abc123-vanvaocity.elitevanor.workers.dev/?room=MEO4K2');
  assert.equal(inviteUrl(copy, ''), '', 'no room, no link');
  assert.deepEqual([copy, LIVE, 'http://localhost:8080/'].map(isCopy), [true, false, false]);
  assert.equal(siteName(copy), new URL(LIVE).host, 'a photo taken on the copy names the main game');
});

test('V_126: only site-logic.js knows the address, and the game loads nothing from anywhere else', () => {
  const js = walk(join(ROOT, 'js')).map((f) => [f.slice(ROOT.length), readFileSync(f, 'utf8').replace(/^\s*(\/\/|\/?\*).*$/gm, '')]);
  for (const [f, src] of [...js, ['css/style.css', readFileSync(join(ROOT, 'css/style.css'), 'utf8')]]) {
    if (f === 'js/site-logic.js') continue;
    const urls = (src.match(/(?:https?|wss?):\/\/[^\s'"`)]+/g) || []).filter((u) => !u.startsWith('http://www.w3.org/'));
    assert.deepEqual(urls, [], `${f}: an outside address`);
  }
  for (const [f, src] of js) assert.doesNotMatch(src, /location\.(host|origin)\b/, `${f}: names the address you happen to be on, use site-logic.js`);
  const links = readFileSync(join(ROOT, 'index.html'), 'utf8').match(/https?:\/\/[^\s"']+/g).filter((u) => !u.startsWith(LIVE));
  assert.deepEqual(links, [], 'index.html');
});
