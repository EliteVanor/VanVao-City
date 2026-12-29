// V_126: nothing lies around. A function the game stopped using, but a test still checks, looks covered and is not:
// the old homing rocket had two tests while the real one had none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const dir = new URL('../js/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
const src = Object.fromEntries(files.map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]));
/** The 2D game and what it shares stay as they are (the owner's wish). */
const TWO_D = new Set(['audio.js', 'bgm-ac.js', 'bruises.js', 'crayon.js', 'defaults.js', 'entrance.js', 'face.js', 'game.js', 'game-logic.js', 'morph.js', 'rewards.js', 'storage.js']);
/** Kept for tests: the way back of something the game does, or a list to walk through. Say why when you add one. */
const FOR_TESTS = new Set([
  'worldToLocal', 'worldToMap', // the way back of a place the game works out
  'onBoard', 'oaqMove', 'TOTAL', 'goalById', // rules of a game, written as a player would say them
  'NPC_JOB_IDS', 'FIRE_MODES', 'PERKS', 'DECO_NAMES', 'BODY_NAMES', 'spriteStats', 'INTERIOR_KIND_IDS', 'INTERIOR_THEMES', 'ARCH_TYPES', 'VIETNAM_PRECINCTS',
  'buildingInteriorLayout', 'hasForbiddenNpcPrefix',
]);
const word = (n) => new RegExp(`(?<![\\w$])${n.replace(/\$/g, '\\$')}(?![\\w$])`, 'g');
const count = (text, n) => (text.match(word(n)) || []).length;

test('V_126: every exported name of the 3D game is used by the game', () => {
  const dead = [];
  for (const f of files) {
    if (TWO_D.has(f)) continue;
    for (const [, n] of src[f].matchAll(/^export (?:async )?(?:function\*?|const|let|class) ([\w$]+)/gm)) {
      if (FOR_TESTS.has(n) || count(src[f], n) > 1 || files.some((o) => o !== f && count(src[o], n))) continue;
      dead.push(`${f}: ${n}`);
    }
  }
  assert.deepEqual(dead, []);
});

test('V_126: no file imports a name it does not use', () => {
  const idle = [];
  for (const f of files) {
    for (const m of src[f].matchAll(/^import\s+([^'"]*?)\s+from\s+['"][^'"]+['"];/gm)) {
      const names = m[1].replace(/\/\/.*$/gm, '').replace(/[{}]/g, ',').split(',').map((n) => n.trim().split(/\s+as\s+/).at(-1)).filter(Boolean);
      const rest = src[f].slice(0, m.index) + src[f].slice(m.index + m[0].length);
      for (const n of names) if (!count(rest, n)) idle.push(`${f}: ${n}`);
    }
  }
  assert.deepEqual(idle, []);
});
