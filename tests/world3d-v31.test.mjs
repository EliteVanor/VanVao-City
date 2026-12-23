// V_31: fixes from the full code and gameplay review.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { stepFighter, newFighter } from '../js/world3d-combat-logic.js?v=101';
import { cleanCash, hiddenNpcStep, NPC_HIDDEN_STEP_S, PLAYER_RULES } from '../js/world3d-logic.js?v=101';

const ROOT = new URL('../', import.meta.url);

test('V_31 safe places stop bleeding, burning and poison instead of killing the player', () => {
  const f = { ...newFighter(), hp: 4, bleed: 5, burn: 3, poison: 2 };
  const unsafe = stepFighter(f, 1);
  assert.equal(unsafe.killed, true, 'outside, the damage over time still kills');

  const safe = stepFighter(f, 1, { safe: true });
  assert.equal(safe.killed, false);
  assert.equal(safe.dot, 0);
  assert.equal(safe.f.bleed, 0);
  assert.equal(safe.f.burn, 0);
  assert.equal(safe.f.poison, 0);
  assert.ok(safe.f.hp >= 4, 'no HP lost in a safe place');
  assert.equal(f.bleed, 5, 'the input fighter is not changed');
});

test('V_31 a saved wallet that is not a finite number of 0 or more starts over', () => {
  assert.equal(cleanCash(820), 820);
  assert.equal(cleanCash(12.9), 12);
  assert.equal(cleanCash(0), 0);
  for (const bad of ['500', NaN, Infinity, -5, null, undefined, {}, []]) {
    assert.equal(cleanCash(bad), PLAYER_RULES.startingCash, `cleanCash(${String(bad)})`);
  }
});

test('V_31 a hidden NPC moves only every NPC_HIDDEN_STEP_S, with the time it saved up', () => {
  assert.deepEqual(hiddenNpcStep(0.3, 0.016, false), { run: true, dt: 0.016, saved: 0 }, 'a visible NPC runs every frame');
  let saved = 0;
  let runs = 0;
  let moved = 0;
  for (let i = 0; i < 60; i++) { // one second at 60 fps
    const r = hiddenNpcStep(saved, 1 / 60, true);
    saved = r.saved;
    if (r.run) { runs++; moved += r.dt; }
  }
  assert.equal(runs, Math.floor(1 / NPC_HIDDEN_STEP_S), 'about 5 steps a second');
  assert.ok(Math.abs(moved + saved - 1) < 1e-9, 'no time is lost: it walks as far as a visible NPC');
  assert.equal(hiddenNpcStep(0, 3, true).dt, 0.5, 'a long pause is capped so it never jumps through a wall');
  assert.equal(hiddenNpcStep(0, -1, true).run, false, 'a negative dt counts as 0');
});

test('V_31 every relative module import carries the one cache-bust version', () => {
  const html = readFileSync(new URL('index.html', ROOT), 'utf8');
  const version = html.match(/js\/main\.js\?v=(\d+)/)?.[1];
  assert.ok(version, 'index.html loads main.js with ?v=N');
  assert.ok(html.includes(`css/style.css?v=${version}`), 'the stylesheet uses the same version');
  const bad = [];
  for (const dir of ['js', 'tests']) {
    for (const name of readdirSync(new URL(`${dir}/`, ROOT))) {
      if (!/\.(m?js|cjs)$/.test(name)) continue;
      const src = readFileSync(new URL(`${dir}/${name}`, ROOT), 'utf8');
      const re = /(?:from|import\()\s*['"](\.\.?\/[^'"]+\.js(?:\?[^'"]*)?)['"]/g;
      for (const m of src.matchAll(re)) {
        if (m[1].includes('/vendor/')) continue; // vendor files never change and must load once
        if (!m[1].endsWith(`?v=${version}`)) bad.push(`${dir}/${name}: ${m[1]}`);
      }
    }
  }
  assert.deepEqual(bad, [], `imports without ?v=${version} load stale or twice`);
});
