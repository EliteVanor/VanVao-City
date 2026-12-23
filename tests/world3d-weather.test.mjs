import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../vendor/three.module.min.js';
import {
  WEATHER_MODES,
  WEATHER_META,
  createWeatherState,
  setWeatherMode,
  stepWeatherState,
  getWeatherAtmosphere,
} from '../js/world3d-weather-logic.js?v=101';
import { buildWeatherSystem3D } from '../js/world3d-weather.js?v=101';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

test('WEATHER_MODES and WEATHER_META expose all 6 modes and 5 Vietnamese weather definitions', () => {
  assert.deepEqual(WEATHER_MODES, ['auto', 'sunny', 'petals', 'rain', 'fireflies', 'storm']);
  assert.deepEqual(WEATHER_META, {
    sunny: { id: 'sunny', icon: '☀️', label: 'Nắng Đẹp' },
    petals: { id: 'petals', icon: '🌸', label: 'Gió Hoa Đào' },
    rain: { id: 'rain', icon: '🌦️', label: 'Mưa Nhiệt Đới' },
    fireflies: { id: 'fireflies', icon: '✨', label: 'Đêm Đom Đóm' },
    storm: { id: 'storm', icon: '⛈️', label: 'Bão Mèo' },
  });
});

test('createWeatherState initializes defaults, manual modes, night auto mode, and validates invalid modes', () => {
  const autoDay = createWeatherState();
  assert.equal(autoDay.mode, 'auto');
  assert.equal(autoDay.active, 'sunny');
  assert.ok(autoDay.timer >= 70 && autoDay.timer <= 90, `expected timer in 70..90, got ${autoDay.timer}`);
  assert.equal(autoDay.rainbowTimer, 0);
  assert.equal(autoDay.cycleIndex, 0);

  const autoNight = createWeatherState('auto', 'night');
  assert.equal(autoNight.mode, 'auto');
  assert.equal(autoNight.active, 'fireflies');

  for (const mode of ['sunny', 'petals', 'rain', 'fireflies']) {
    const s = createWeatherState(mode);
    assert.equal(s.mode, mode);
    assert.equal(s.active, mode);
    assert.equal(s.rainbowTimer, 0);
  }

  const invalid = createWeatherState('tornado');
  assert.equal(invalid.mode, 'auto');
  assert.equal(invalid.active, 'sunny');
});

test('setWeatherMode validates mode immutably and triggers 45s rainbow only after rain clears to sunny/petals', () => {
  const s0 = createWeatherState('rain');
  const sInvalid = setWeatherMode(s0, 'snowstorm');
  assert.equal(s0.mode, 'rain');
  assert.equal(sInvalid.mode, 'rain');
  assert.equal(sInvalid.active, 'rain');

  const toSunny = setWeatherMode(s0, 'sunny', 'day');
  assert.equal(toSunny.mode, 'sunny');
  assert.equal(toSunny.active, 'sunny');
  assert.equal(toSunny.rainbowTimer, 45);
  assert.equal(s0.rainbowTimer, 0, 'setWeatherMode must not mutate input state');

  const toPetals = setWeatherMode(s0, 'petals', 'sunset');
  assert.equal(toPetals.mode, 'petals');
  assert.equal(toPetals.active, 'petals');
  assert.equal(toPetals.rainbowTimer, 45);

  const toFireflies = setWeatherMode(s0, 'fireflies', 'night');
  assert.equal(toFireflies.mode, 'fireflies');
  assert.equal(toFireflies.active, 'fireflies');
  assert.equal(toFireflies.rainbowTimer, 0);

  // Switching sunny -> petals without prior rain does not grant 45s rainbow
  const sunnyOnly = setWeatherMode(createWeatherState('sunny'), 'petals', 'day');
  assert.equal(sunnyOnly.rainbowTimer, 0);

  // Switching back to rain clears rainbowTimer
  const backToRain = setWeatherMode(toSunny, 'rain', 'day');
  assert.equal(backToRain.active, 'rain');
  assert.equal(backToRain.rainbowTimer, 0);

  // Switching from rain to auto in daytime resolves to sunny and triggers 45s rainbow
  const rainToAutoDay = setWeatherMode(s0, 'auto', 'day');
  assert.equal(rainToAutoDay.mode, 'auto');
  assert.equal(rainToAutoDay.active, 'sunny');
  assert.equal(rainToAutoDay.rainbowTimer, 45);
});

test('stepWeatherState decays rainbowTimer, keeps manual mode active, and handles edge dt safely', () => {
  let s = setWeatherMode(createWeatherState('rain'), 'sunny', 'day');
  assert.equal(s.rainbowTimer, 45);

  s = stepWeatherState(s, 12.5, { timeMode: 'day' });
  assert.equal(s.mode, 'sunny');
  assert.equal(s.active, 'sunny');
  assert.equal(s.rainbowTimer, 32.5);

  s = stepWeatherState(s, 40, { timeMode: 'night' });
  assert.equal(s.rainbowTimer, 0);
  assert.equal(s.active, 'sunny', 'manual mode keeps active matching mode even at night');

  // Invalid / negative / zero dt does not corrupt timers
  const frozen = stepWeatherState(s, -5, { timeMode: 'day' });
  assert.equal(frozen.rainbowTimer, 0);
  const nanStep = stepWeatherState(s, Number.NaN, { timeMode: 'day' });
  assert.equal(Number.isFinite(nanStep.timer), true);
  assert.equal(Number.isFinite(nanStep.rainbowTimer), true);
});

test('stepWeatherState cycles auto day/sunset cleanly: sunny -> petals -> rain -> sunny with post-rain rainbow', () => {
  for (const timeMode of ['day', 'sunset']) {
    let s = createWeatherState('auto');
    assert.equal(s.active, 'sunny');

    // Step halfway through timer -> stays sunny
    s = stepWeatherState(s, 40, { timeMode });
    assert.equal(s.active, 'sunny');
    assert.ok(s.timer > 0);

    // Finish cycle -> rotates to petals
    s = stepWeatherState(s, 55, { timeMode });
    assert.equal(s.active, 'petals');
    assert.equal(s.rainbowTimer, 0);

    // Finish cycle -> rotates to rain
    s = stepWeatherState(s, 95, { timeMode });
    assert.equal(s.active, 'rain');
    assert.equal(s.rainbowTimer, 0);

    // Finish cycle -> rotates back to sunny AND sets rainbowTimer = 45!
    s = stepWeatherState(s, 95, { timeMode });
    assert.equal(s.active, 'sunny');
    assert.equal(s.rainbowTimer, 45);
  }
});

test('stepWeatherState in auto night mode prefers fireflies or rain and adapts out of daytime weather', () => {
  let s = createWeatherState('auto'); // starts sunny
  s = stepWeatherState(s, 1, { timeMode: 'night' });
  assert.equal(s.active, 'fireflies');

  // Night cycle rotates between fireflies and rain
  s = stepWeatherState(s, 95, { timeMode: 'night' });
  assert.equal(s.active, 'rain');

  s = stepWeatherState(s, 95, { timeMode: 'night' });
  assert.equal(s.active, 'fireflies');
  assert.equal(s.rainbowTimer, 45);

  // When day arrives from fireflies, adapts cleanly to sunny
  const dawn = stepWeatherState(s, 1, { timeMode: 'day' });
  assert.equal(dawn.active, 'sunny');
});

test('getWeatherAtmosphere computes exact fog, lightMul, rainbowAlpha, puddleBoost, and Vietnamese labels', () => {
  const sunnyDay = getWeatherAtmosphere(createWeatherState('sunny'), { mode: 'day' });
  assert.deepEqual(sunnyDay, {
    fogNear: 280,
    fogFar: 1180,
    lightMul: 1.0,
    rainbowAlpha: 0.2,
    puddleBoost: 0,
    gloom: 0,
    weatherId: 'sunny',
    weatherIcon: '☀️',
    weatherLabel: 'Nắng Đẹp',
  });

  const sunnySunset = getWeatherAtmosphere(createWeatherState('sunny'), { mode: 'sunset' });
  assert.equal(sunnySunset.rainbowAlpha, 0);

  const postRainSunny = getWeatherAtmosphere(
    setWeatherMode(createWeatherState('rain'), 'sunny'),
    { mode: 'sunset' },
  );
  assert.equal(postRainSunny.rainbowAlpha, 0.85);

  const petalsDay = getWeatherAtmosphere(createWeatherState('petals'), { mode: 'day' });
  assert.deepEqual(petalsDay, {
    fogNear: 260,
    fogFar: 1120,
    lightMul: 0.96,
    rainbowAlpha: 0.15,
    puddleBoost: 0,
    gloom: 0,
    weatherId: 'petals',
    weatherIcon: '🌸',
    weatherLabel: 'Gió Hoa Đào',
  });

  const postRainPetals = getWeatherAtmosphere(
    setWeatherMode(createWeatherState('rain'), 'petals'),
    { mode: 'day' },
  );
  assert.equal(postRainPetals.rainbowAlpha, 0.85);

  const rainAtmo = getWeatherAtmosphere(createWeatherState('rain'), { mode: 'day' });
  assert.deepEqual(rainAtmo, {
    fogNear: 155,
    fogFar: 660,
    lightMul: 0.78,
    rainbowAlpha: 0,
    puddleBoost: 0.42,
    gloom: 0,
    weatherId: 'rain',
    weatherIcon: '🌦️',
    weatherLabel: 'Mưa Nhiệt Đới',
  });

  const firefliesAtmo = getWeatherAtmosphere(createWeatherState('fireflies'), { mode: 'night' });
  assert.deepEqual(firefliesAtmo, {
    fogNear: 220,
    fogFar: 980,
    lightMul: 0.92,
    rainbowAlpha: 0,
    puddleBoost: 0.12,
    gloom: 0,
    weatherId: 'fireflies',
    weatherIcon: '✨',
    weatherLabel: 'Đêm Đom Đóm',
  });

  // At night, rainbowAlpha is ALWAYS 0 even with active rainbowTimer
  for (const active of ['sunny', 'petals', 'rain', 'fireflies']) {
    const atmo = getWeatherAtmosphere({ mode: active, active, rainbowTimer: 45 }, { mode: 'night' });
    assert.equal(atmo.rainbowAlpha, 0, `expected night rainbowAlpha === 0 for ${active}`);
  }
});

test('buildWeatherSystem3D creates pre-allocated InstancedMesh/Points layers, tracks counts, toggles indoors, and disposes cleanly', () => {
  const exteriorGroup = new THREE.Group();
  const desktop = buildWeatherSystem3D(exteriorGroup, { isMobile: false, reducedMotion: false });

  assert.deepEqual(desktop.getCounts(), {
    petals: 140,
    rain: 220,
    splashes: 14,
    motes: 110,
  });
  assert.equal(exteriorGroup.children.length, 1);
  assert.equal(desktop.group.children.length, 4, 'max 4 pre-allocated weather draw calls');
  for (const child of desktop.group.children) {
    assert.equal(child.castShadow, false);
    assert.equal(child.frustumCulled, false);
  }

  // Petals active -> petalsMesh fades in smoothly and wraps around anchor
  desktop.update(0.1, 1.0, { anchorX: 250, anchorY: 10, anchorZ: -120, weather: 'petals', nightFactor: 0, indoors: false });
  assert.equal(desktop.petalsMesh.visible, true);
  assert.ok(desktop.petalsMesh.material.opacity > 0 && desktop.petalsMesh.material.opacity < 0.92);
  assert.equal(desktop.rainMesh.visible, false);
  const pMat = new THREE.Matrix4();
  const pPos = new THREE.Vector3();
  desktop.petalsMesh.getMatrixAt(0, pMat);
  pPos.setFromMatrixPosition(pMat);
  assert.ok(Math.abs(pPos.x - 250) <= 30 && Math.abs(pPos.z - (-120)) <= 30, 'petals must wrap around anchorX/Z');

  // Rain active -> rainMesh + splashMesh visible
  desktop.update(0.5, 1.5, { anchorX: 50, anchorY: 0, anchorZ: -40, weather: 'rain', nightFactor: 0, indoors: false });
  assert.equal(desktop.rainMesh.visible, true);
  assert.equal(desktop.splashMesh.visible, true);

  // Sunny active -> motesMesh visible (sun-motes)
  desktop.update(0.5, 2.0, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'sunny', nightFactor: 0, indoors: false });
  assert.equal(desktop.motesMesh.visible, true);

  // Fireflies at night -> motesMesh visible
  desktop.update(0.5, 2.5, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'fireflies', nightFactor: 1, indoors: false });
  assert.equal(desktop.motesMesh.visible, true);

  // Indoors hides ALL particles immediately
  desktop.update(0.1, 2.6, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'rain', nightFactor: 1, indoors: true });
  assert.equal(desktop.group.visible, false);
  assert.equal(desktop.petalsMesh.visible, false);
  assert.equal(desktop.rainMesh.visible, false);
  assert.equal(desktop.splashMesh.visible, false);
  assert.equal(desktop.motesMesh.visible, false);

  // Track dispose calls on geometries, materials, and glow texture
  let disposedCount = 0;
  const wrapDispose = (obj) => {
    const orig = obj.dispose.bind(obj);
    obj.dispose = () => { disposedCount++; return orig(); };
  };
  wrapDispose(desktop.petalsMesh.geometry);
  wrapDispose(desktop.petalsMesh.material);
  wrapDispose(desktop.rainMesh.geometry);
  wrapDispose(desktop.rainMesh.material);
  wrapDispose(desktop.splashMesh.geometry);
  wrapDispose(desktop.splashMesh.material);
  wrapDispose(desktop.motesMesh.geometry);
  wrapDispose(desktop.motesMesh.material);
  wrapDispose(desktop.motesMesh.material.map);

  desktop.dispose();
  desktop.dispose(); // idempotent
  assert.equal(exteriorGroup.children.length, 0);
  assert.equal(disposedCount, 9, 'dispose() must clean up all 4 geometries, 4 materials, and 1 glow texture once');

  // Mobile counts + reducedMotion speed slowdown check (motes + petals + rain)
  const mobileGroup = new THREE.Group();
  const normalSys = buildWeatherSystem3D(mobileGroup, { isMobile: true, reducedMotion: false });
  const slowSys = buildWeatherSystem3D(mobileGroup, { isMobile: true, reducedMotion: true });
  assert.equal(mobileGroup.children.length, 2);
  assert.deepEqual(normalSys.getCounts(), {
    petals: 75,
    rain: 110,
    splashes: 14,
    motes: 60,
  });

  // Check motes slowdown
  normalSys.update(0.05, 0.05, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'fireflies', nightFactor: 1, indoors: false });
  slowSys.update(0.05, 0.05, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'fireflies', nightFactor: 1, indoors: false });
  const pNorm0 = normalSys.motesMesh.geometry.getAttribute('position').array[0];
  const pSlow0 = slowSys.motesMesh.geometry.getAttribute('position').array[0];
  normalSys.update(0.05, 0.1, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'fireflies', nightFactor: 1, indoors: false });
  slowSys.update(0.05, 0.1, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'fireflies', nightFactor: 1, indoors: false });
  const deltaNorm = Math.abs(normalSys.motesMesh.geometry.getAttribute('position').array[0] - pNorm0);
  const deltaSlow = Math.abs(slowSys.motesMesh.geometry.getAttribute('position').array[0] - pSlow0);
  assert.ok(deltaSlow < deltaNorm, `expected reducedMotion mote displacement (${deltaSlow}) < normal (${deltaNorm})`);

  // Check rain slowdown
  normalSys.update(0.05, 0.15, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'rain', nightFactor: 0, indoors: false });
  slowSys.update(0.05, 0.15, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'rain', nightFactor: 0, indoors: false });
  const rMatN = new THREE.Matrix4();
  const rMatS = new THREE.Matrix4();
  normalSys.rainMesh.getMatrixAt(0, rMatN);
  slowSys.rainMesh.getMatrixAt(0, rMatS);
  const rY0N = new THREE.Vector3().setFromMatrixPosition(rMatN).y;
  const rY0S = new THREE.Vector3().setFromMatrixPosition(rMatS).y;
  normalSys.update(0.05, 0.2, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'rain', nightFactor: 0, indoors: false });
  slowSys.update(0.05, 0.2, { anchorX: 0, anchorY: 0, anchorZ: 0, weather: 'rain', nightFactor: 0, indoors: false });
  normalSys.rainMesh.getMatrixAt(0, rMatN);
  slowSys.rainMesh.getMatrixAt(0, rMatS);
  const rFallN = Math.abs(new THREE.Vector3().setFromMatrixPosition(rMatN).y - rY0N);
  const rFallS = Math.abs(new THREE.Vector3().setFromMatrixPosition(rMatS).y - rY0S);
  assert.ok(rFallS < rFallN, `expected reducedMotion rain speed (${rFallS}) < normal (${rFallN})`);

  normalSys.dispose();
  slowSys.dispose();
});

test('weather modules contain zero forbidden branding leaks and pure logic has zero DOM/Three references', () => {
  const leakPattern = new RegExp(['vi' + 'ce', 'leo' + 'nida', 'g' + 'ta'].join('|'), 'i');
  const logicSrc = fs.readFileSync(path.join(ROOT_DIR, 'js/world3d-weather-logic.js'), 'utf8');
  const weather3dSrc = fs.readFileSync(path.join(ROOT_DIR, 'js/world3d-weather.js'), 'utf8');

  assert.equal(leakPattern.test(logicSrc), false, 'world3d-weather-logic.js has forbidden substring');
  assert.equal(leakPattern.test(weather3dSrc), false, 'world3d-weather.js has forbidden substring');
  assert.equal(/\b(document|window|THREE)\b/.test(logicSrc), false, 'world3d-weather-logic.js must stay pure (no DOM/Three)');
  assert.match(weather3dSrc, /\.\/world3d-weather-logic\.js\?v=101/, 'must use ?v=101 on relative import');
});
