// Hệ thống hạt Thời Tiết 3D Bút Sáp cho Thành Phố Mèowami 3D.
// Tối ưu hiệu năng: tối đa 4 draw calls (InstancedMesh & Points), 0 cấp phát bộ nhớ trong update().

import * as THREE from '../vendor/three.module.min.js';
import { WEATHER_META, isWet } from './world3d-weather-logic.js?v=114';

const PETAL_COLORS = ['#ffb3d9', '#ffd1e8', '#ffe4f2', '#fbf7ec', '#ffd6ba', '#ff99c8'];
const RAIN_COLORS = ['#e8fbff', '#cff5ff', '#b3edff', '#ffffff'];

const FIREFLY_COLORS = [
  [1.0, 0.9, 0.34],  // Vàng đom đóm ấm
  [0.44, 1.0, 0.68], // Bạc hà phát sáng
  [0.82, 1.0, 0.42], // Vàng chanh dịu
];

const SUN_MOTE_COLORS = [
  [1.0, 0.96, 0.72], // Nắng kem dịu
  [1.0, 0.88, 0.56], // Vàng phấn ấm
  [1.0, 1.0, 0.92],  // Lấp lánh trắng kem
];

function createPetalGeometry() {
  const geo = new THREE.BufferGeometry();
  // Cánh hoa đào uốn cong nhẹ với khía hình tim đặc trưng (6 đỉnh, 4 tam giác)
  const positions = new Float32Array([
    0.0, -0.15, 0.02,    // 0: cuống cánh
    -0.12, 0.01, -0.022, // 1: mép trái
    -0.065, 0.14, 0.024, // 2: thùy trái
    0.0, 0.09, 0.012,    // 3: khía đỉnh
    0.065, 0.14, 0.024,  // 4: thùy phải
    0.12, 0.01, -0.022,  // 5: mép phải
  ]);
  const indices = [
    0, 1, 3,
    1, 2, 3,
    0, 3, 5,
    3, 4, 5,
  ];
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSoftGlowTexture() {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.28, 'rgba(255, 255, 240, 0.82)');
      grad.addColorStop(0.65, 'rgba(255, 255, 210, 0.24)');
      grad.addColorStop(1, 'rgba(255, 255, 200, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
  }

  // Dự phòng khi chạy trong môi trường không có DOM (Node test)
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  const half = (size - 1) * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const d = Math.min(1, Math.hypot(dx, dy));
      const falloff = Math.pow(1 - d, 2.2);
      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 240;
      data[idx + 3] = Math.round(falloff * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function wrapAround(val, anchor, span) {
  const half = span * 0.5;
  let d = (val - (anchor - half)) % span;
  if (d < 0) d += span;
  return anchor - half + d;
}

function stepAlpha(cur, target, dtSec) {
  if (dtSec <= 0) return cur;
  const diff = target - cur;
  const maxDelta = dtSec * 2.4;
  if (Math.abs(diff) <= maxDelta) return target;
  return cur + Math.sign(diff) * maxDelta;
}

/**
 * Tạo hệ thống hạt thời tiết 3D (hoa đào, mưa nhiệt đới + vệt nước bắn, đom đóm & hạt nắng).
 * @param {THREE.Object3D} exteriorGroup
 * @param {{ isMobile?: boolean, reducedMotion?: boolean }} [options]
 */
export function buildWeatherSystem3D(exteriorGroup, { isMobile = false, reducedMotion = false } = {}) {
  const petalCount = isMobile ? 75 : 140;
  const rainCount = isMobile ? 110 : 220;
  const splashCount = 14;
  const moteCount = isMobile ? 60 : 110;

  let rngState = 20260417;
  const nextRand = () => {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  // Biến tái sử dụng cho mỗi frame (0 cấp phát bên trong update)
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _scale = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  const _color = new THREE.Color();

  const weatherGroup = new THREE.Group();
  weatherGroup.name = 'weather-system';

  // === 1. HOA ĐÀO BAY TRONG GIÓ (InstancedMesh) ===
  const petalGeo = createPetalGeometry();
  const petalMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const petalsMesh = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  petalsMesh.name = 'weather-petals';
  petalsMesh.castShadow = false;
  petalsMesh.receiveShadow = false;
  petalsMesh.frustumCulled = false;
  petalsMesh.visible = false;
  petalsMesh.renderOrder = 2;

  const petalSpanXZ = 52;
  const petalSpanY = 16;
  const petalX = new Float32Array(petalCount);
  const petalY = new Float32Array(petalCount);
  const petalZ = new Float32Array(petalCount);
  const petalSeed = new Float32Array(petalCount);
  const petalSpin = new Float32Array(petalCount);
  const petalScale = new Float32Array(petalCount);

  for (let i = 0; i < petalCount; i++) {
    petalX[i] = (nextRand() - 0.5) * petalSpanXZ;
    petalY[i] = nextRand() * petalSpanY;
    petalZ[i] = (nextRand() - 0.5) * petalSpanXZ;
    petalSeed[i] = nextRand() * Math.PI * 2;
    petalSpin[i] = 1.2 + nextRand() * 1.8;
    petalScale[i] = 0.78 + nextRand() * 0.55;
    _color.set(PETAL_COLORS[i % PETAL_COLORS.length]);
    petalsMesh.setColorAt(i, _color);
  }
  if (petalsMesh.instanceColor) petalsMesh.instanceColor.needsUpdate = true;

  // === 2. MƯA NHIỆT ĐỚI & VÒNG NƯỚC BẮN (2 InstancedMesh) ===
  const rainGeo = new THREE.CylinderGeometry(0.013, 0.024, 1.45, 4, 1, true);
  const rainMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.name = 'weather-rain';
  rainMesh.castShadow = false;
  rainMesh.receiveShadow = false;
  rainMesh.frustumCulled = false;
  rainMesh.visible = false;
  rainMesh.renderOrder = 2;

  const rainVx = 3.2;
  const rainVy = -28.0;
  const rainVz = 1.3;
  const _upVec = new THREE.Vector3(0, 1, 0);
  const _rainDir = new THREE.Vector3(-rainVx, -rainVy, -rainVz).normalize();
  const _rainQuat = new THREE.Quaternion().setFromUnitVectors(_upVec, _rainDir);

  // V_79: storm wind leans the rain; the mix goes from 0 (rain) to 1 (storm).
  const STORM_WIND = 11;
  let stormMix = 0;

  const rainSpanXZ = 46;
  const rainSpanY = 24;
  const rainX = new Float32Array(rainCount);
  const rainY = new Float32Array(rainCount);
  const rainZ = new Float32Array(rainCount);
  const rainSpeed = new Float32Array(rainCount);
  const rainLen = new Float32Array(rainCount);

  for (let i = 0; i < rainCount; i++) {
    rainX[i] = (nextRand() - 0.5) * rainSpanXZ;
    rainY[i] = nextRand() * rainSpanY;
    rainZ[i] = (nextRand() - 0.5) * rainSpanXZ;
    rainSpeed[i] = 0.85 + nextRand() * 0.38;
    rainLen[i] = 0.82 + nextRand() * 0.48;
    _color.set(RAIN_COLORS[i % RAIN_COLORS.length]);
    rainMesh.setColorAt(i, _color);
  }
  if (rainMesh.instanceColor) rainMesh.instanceColor.needsUpdate = true;

  // 14 vòng nước loang trên mặt đất khi trời mưa
  const splashGeo = new THREE.RingGeometry(0.2, 0.34, 16);
  splashGeo.rotateX(-Math.PI / 2);
  const splashMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const splashMesh = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  splashMesh.name = 'weather-rain-splashes';
  splashMesh.castShadow = false;
  splashMesh.receiveShadow = false;
  splashMesh.frustumCulled = false;
  splashMesh.visible = false;
  splashMesh.renderOrder = 2;

  const splashSpanXZ = 34;
  const splashX = new Float32Array(splashCount);
  const splashZ = new Float32Array(splashCount);
  const splashPhase = new Float32Array(splashCount);
  const splashRate = new Float32Array(splashCount);
  const _splashQuat = new THREE.Quaternion();

  for (let i = 0; i < splashCount; i++) {
    splashX[i] = (nextRand() - 0.5) * splashSpanXZ;
    splashZ[i] = (nextRand() - 0.5) * splashSpanXZ;
    splashPhase[i] = i / splashCount;
    splashRate[i] = 1.45 + nextRand() * 0.9;
    _color.setRGB(0.5, 0.85, 0.95);
    splashMesh.setColorAt(i, _color);
  }
  if (splashMesh.instanceColor) splashMesh.instanceColor.needsUpdate = true;

  // === 3. ĐOM ĐÓM & HẠT NẮNG LẤP LÁNH (Points) ===
  const moteTex = createSoftGlowTexture();
  const moteGeo = new THREE.BufferGeometry();
  const motePosArray = new Float32Array(moteCount * 3);
  const moteColArray = new Float32Array(moteCount * 3);
  const motePosAttr = new THREE.BufferAttribute(motePosArray, 3);
  const moteColAttr = new THREE.BufferAttribute(moteColArray, 3);
  motePosAttr.setUsage(THREE.DynamicDrawUsage);
  moteColAttr.setUsage(THREE.DynamicDrawUsage);
  moteGeo.setAttribute('position', motePosAttr);
  moteGeo.setAttribute('color', moteColAttr);

  const motesMat = new THREE.PointsMaterial({
    size: isMobile ? 0.72 : 0.58,
    map: moteTex,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    toneMapped: false,
  });
  const motesMesh = new THREE.Points(moteGeo, motesMat);
  motesMesh.name = 'weather-motes';
  motesMesh.castShadow = false;
  motesMesh.receiveShadow = false;
  motesMesh.frustumCulled = false;
  motesMesh.visible = false;
  motesMesh.renderOrder = 2;

  const moteSpanXZ = 46;
  const moteSpanY = 8.5;
  const moteBaseX = new Float32Array(moteCount);
  const moteBaseY = new Float32Array(moteCount);
  const moteBaseZ = new Float32Array(moteCount);
  const motePhase = new Float32Array(moteCount);
  const moteFreq = new Float32Array(moteCount);
  const moteFireflyR = new Float32Array(moteCount);
  const moteFireflyG = new Float32Array(moteCount);
  const moteFireflyB = new Float32Array(moteCount);
  const moteSunR = new Float32Array(moteCount);
  const moteSunG = new Float32Array(moteCount);
  const moteSunB = new Float32Array(moteCount);

  for (let i = 0; i < moteCount; i++) {
    moteBaseX[i] = (nextRand() - 0.5) * moteSpanXZ;
    moteBaseY[i] = 0.4 + nextRand() * moteSpanY;
    moteBaseZ[i] = (nextRand() - 0.5) * moteSpanXZ;
    motePhase[i] = nextRand() * Math.PI * 2;
    moteFreq[i] = 1.6 + nextRand() * 2.1;

    const fc = FIREFLY_COLORS[i % FIREFLY_COLORS.length];
    moteFireflyR[i] = fc[0];
    moteFireflyG[i] = fc[1];
    moteFireflyB[i] = fc[2];

    const sc = SUN_MOTE_COLORS[i % SUN_MOTE_COLORS.length];
    moteSunR[i] = sc[0];
    moteSunG[i] = sc[1];
    moteSunB[i] = sc[2];
  }

  weatherGroup.add(petalsMesh, rainMesh, splashMesh, motesMesh);
  exteriorGroup?.add?.(weatherGroup);

  let petalAlpha = 0;
  let rainAlpha = 0;
  let motesAlpha = 0;
  let fireflyMix = 0;
  let moteClock = 0;
  let disposed = false;

  const baseMoteSize = isMobile ? 0.72 : 0.58;

  const update = (dt = 0.016, elapsed = 0, ctx = {}) => {
    if (disposed) return;

    const indoors = Boolean(ctx?.indoors);
    if (indoors) {
      weatherGroup.visible = false;
      petalsMesh.visible = false;
      rainMesh.visible = false;
      splashMesh.visible = false;
      motesMesh.visible = false;
      petalAlpha = 0;
      rainAlpha = 0;
      motesAlpha = 0;
      return;
    }

    weatherGroup.visible = true;

    const fadeStep = Math.max(0, Number.isFinite(dt) ? dt : 0.016);
    const simStep = Math.min(0.1, fadeStep);
    const timeSec = Number.isFinite(elapsed) ? elapsed : 0;
    const motionScale = (ctx?.reducedMotion ?? reducedMotion) ? 0.25 : 1.0;

    const ax = Number.isFinite(ctx?.anchorX) ? ctx.anchorX : 0;
    const ay = Number.isFinite(ctx?.anchorY) ? ctx.anchorY : 0;
    const az = Number.isFinite(ctx?.anchorZ) ? ctx.anchorZ : 0;
    const nightFactor = Math.max(0, Math.min(1, Number(ctx?.nightFactor) || 0));

    const rawWeather = typeof ctx?.weather === 'string'
      ? ctx.weather
      : (ctx?.weather?.active || 'sunny');
    const weatherId = WEATHER_META[rawWeather] ? rawWeather : 'sunny';

    const petalTarget = weatherId === 'petals' ? 1 : 0;
    const rainTarget = isWet(weatherId) ? 1 : 0;
    const stormTarget = weatherId === 'storm' ? 1 : 0;
    const fireflyTarget = weatherId === 'fireflies'
      ? 1
      : (!isWet(weatherId) ? Math.max(0, (nightFactor - 0.35) / 0.65) : 0);
    const sunMoteTarget = weatherId === 'sunny'
      ? Math.max(0, 1 - Math.max(0, (nightFactor - 0.25) / 0.45))
      : 0;
    const motesTarget = Math.min(1, Math.max(fireflyTarget, sunMoteTarget));
    const mixTarget = fireflyTarget + sunMoteTarget > 0.001
      ? fireflyTarget / (fireflyTarget + sunMoteTarget)
      : (nightFactor > 0.45 ? 1 : 0);

    petalAlpha = stepAlpha(petalAlpha, petalTarget, fadeStep);
    rainAlpha = stepAlpha(rainAlpha, rainTarget, fadeStep);
    motesAlpha = stepAlpha(motesAlpha, motesTarget, fadeStep);
    fireflyMix = stepAlpha(fireflyMix, mixTarget, fadeStep);

    // 1. Cập nhật cánh hoa đào bay
    if (petalAlpha > 0.001) {
      petalsMesh.visible = true;
      petalMat.opacity = petalAlpha * 0.92;
      const basePetalY = Math.max(0.15, ay - 2.0);
      const tumbleScale = motionScale * (0.55 + 0.45 * motionScale);

      for (let i = 0; i < petalCount; i++) {
        const seed = petalSeed[i];
        const spin = petalSpin[i];
        const swayX = Math.sin(timeSec * 1.15 * motionScale + seed) * 1.4;
        const swayZ = Math.cos(timeSec * 0.95 * motionScale + seed * 1.3) * 1.1;

        petalX[i] = wrapAround(
          petalX[i] + (1.65 + swayX * 0.45) * simStep * motionScale,
          ax,
          petalSpanXZ,
        );
        petalY[i] = wrapAround(
          petalY[i] - (1.05 + (i % 5) * 0.12) * simStep * motionScale,
          basePetalY + petalSpanY * 0.5,
          petalSpanY,
        );
        petalZ[i] = wrapAround(
          petalZ[i] + (0.7 + swayZ * 0.45) * simStep * motionScale,
          az,
          petalSpanXZ,
        );

        _pos.set(petalX[i], petalY[i], petalZ[i]);
        _euler.set(
          Math.sin(timeSec * spin * tumbleScale + seed) * 1.15,
          timeSec * spin * 0.9 * tumbleScale + seed,
          Math.cos(timeSec * spin * 0.85 * tumbleScale + seed) * 0.95,
        );
        _quat.setFromEuler(_euler);
        const s = petalScale[i];
        _scale.set(s, s, s);
        _mat4.compose(_pos, _quat, _scale);
        petalsMesh.setMatrixAt(i, _mat4);
      }
      petalsMesh.instanceMatrix.needsUpdate = true;
    } else {
      petalAlpha = 0;
      petalsMesh.visible = false;
    }

    // 2. Cập nhật mưa nhiệt đới + vòng nước loang trên mặt đất
    if (rainAlpha > 0.001) {
      rainMesh.visible = true;
      if (stormMix !== stormTarget) {
        stormMix = stepAlpha(stormMix, stormTarget, fadeStep * 0.4);
        _rainDir.set(-rainVx - STORM_WIND * stormMix, -rainVy, -rainVz - STORM_WIND * 0.4 * stormMix).normalize();
        _rainQuat.setFromUnitVectors(_upVec, _rainDir);
      }
      rainMat.opacity = rainAlpha * (0.64 + 0.2 * stormMix);
      splashMesh.visible = true;
      splashMat.opacity = rainAlpha * 0.85;

      const rainMotion = (ctx?.reducedMotion ?? reducedMotion) ? 0.3 : 1.0;
      const baseRainY = Math.max(0.25, ay - 2.0);

      for (let i = 0; i < rainCount; i++) {
        const spd = rainSpeed[i] * rainMotion;
        rainX[i] = wrapAround(rainX[i] + (rainVx + STORM_WIND * stormMix) * spd * simStep, ax, rainSpanXZ);
        rainY[i] = wrapAround(
          rainY[i] + rainVy * spd * simStep,
          baseRainY + rainSpanY * 0.5,
          rainSpanY,
        );
        rainZ[i] = wrapAround(rainZ[i] + (rainVz + STORM_WIND * 0.4 * stormMix) * spd * simStep, az, rainSpanXZ);

        _pos.set(rainX[i], rainY[i], rainZ[i]);
        _scale.set(1 + 0.7 * stormMix, rainLen[i] * (1 + 1.2 * stormMix), 1 + 0.7 * stormMix);
        _mat4.compose(_pos, _rainQuat, _scale);
        rainMesh.setMatrixAt(i, _mat4);
      }
      rainMesh.instanceMatrix.needsUpdate = true;

      const groundY = ay < 3.2 ? Math.max(0.09, ay + 0.09) : 0.09;
      for (let i = 0; i < splashCount; i++) {
        splashPhase[i] += simStep * splashRate[i] * rainMotion;
        if (splashPhase[i] >= 1) {
          splashPhase[i] -= Math.floor(splashPhase[i]);
          splashX[i] = ax + (nextRand() - 0.5) * splashSpanXZ;
          splashZ[i] = az + (nextRand() - 0.5) * splashSpanXZ;
        } else {
          splashX[i] = wrapAround(splashX[i], ax, splashSpanXZ);
          splashZ[i] = wrapAround(splashZ[i], az, splashSpanXZ);
        }

        const p = splashPhase[i];
        const ringScale = 0.38 + p * 2.15;
        const fade = (1 - p) * (1 - p) * 0.78;
        _pos.set(splashX[i], groundY, splashZ[i]);
        _scale.set(ringScale, 1, ringScale);
        _mat4.compose(_pos, _splashQuat, _scale);
        splashMesh.setMatrixAt(i, _mat4);

        _color.setRGB(0.7 * fade, 0.94 * fade, fade);
        splashMesh.setColorAt(i, _color);
      }
      splashMesh.instanceMatrix.needsUpdate = true;
      if (splashMesh.instanceColor) splashMesh.instanceColor.needsUpdate = true;
    } else {
      rainAlpha = 0;
      rainMesh.visible = false;
      splashMesh.visible = false;
    }

    // 3. Cập nhật đom đóm đêm & hạt nắng lấp lánh
    if (motesAlpha > 0.001) {
      motesMesh.visible = true;
      motesMat.size = baseMoteSize * (0.68 + 0.32 * fireflyMix);
      motesMat.opacity = motesAlpha * (0.56 + 0.38 * fireflyMix);

      moteClock += simStep * motionScale;
      const baseMoteY = Math.max(0.35, ay - 0.4);
      const wanderAmp = 0.8 + 0.75 * fireflyMix;

      for (let i = 0; i < moteCount; i++) {
        const phase = motePhase[i];
        const freq = moteFreq[i];

        moteBaseX[i] = wrapAround(
          moteBaseX[i] + Math.sin(moteClock * 0.35 + phase) * 0.45 * simStep * motionScale,
          ax,
          moteSpanXZ,
        );
        moteBaseY[i] = wrapAround(
          moteBaseY[i] + (0.12 * (1 - fireflyMix) + Math.cos(moteClock * 0.5 + phase) * 0.25) * simStep * motionScale,
          baseMoteY + moteSpanY * 0.5,
          moteSpanY,
        );
        moteBaseZ[i] = wrapAround(
          moteBaseZ[i] + Math.cos(moteClock * 0.32 + phase * 1.4) * 0.45 * simStep * motionScale,
          az,
          moteSpanXZ,
        );

        const idx = i * 3;
        motePosArray[idx] = moteBaseX[i] + Math.sin(moteClock * 1.1 + phase) * wanderAmp;
        motePosArray[idx + 1] = moteBaseY[i] + Math.sin(moteClock * 1.45 + phase * 1.7) * 0.55;
        motePosArray[idx + 2] = moteBaseZ[i] + Math.cos(moteClock * 0.95 + phase * 0.8) * wanderAmp;

        const wave = 0.5 + 0.5 * Math.sin(moteClock * freq + phase);
        const fireflyGlow = 0.18 + 0.82 * wave * wave;
        const sunGlow = 0.38 + 0.62 * wave;
        const glow = sunGlow + (fireflyGlow - sunGlow) * fireflyMix;

        let rr = moteSunR[i] + (moteFireflyR[i] - moteSunR[i]) * fireflyMix;
        let rg = moteSunG[i] + (moteFireflyG[i] - moteSunG[i]) * fireflyMix;
        let rb = moteSunB[i] + (moteFireflyB[i] - moteSunB[i]) * fireflyMix;
        const rm = ctx?.regionMoteRgb;
        if (rm && rm.length === 3) {
          rr += (rm[0] - rr) * 0.4;
          rg += (rm[1] - rg) * 0.4;
          rb += (rm[2] - rb) * 0.4;
        }
        moteColArray[idx] = rr * glow;
        moteColArray[idx + 1] = rg * glow;
        moteColArray[idx + 2] = rb * glow;
      }

      motePosAttr.needsUpdate = true;
      moteColAttr.needsUpdate = true;
    } else {
      motesAlpha = 0;
      motesMesh.visible = false;
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    exteriorGroup?.remove?.(weatherGroup);
    weatherGroup.clear();
    petalsMesh.dispose?.();
    rainMesh.dispose?.();
    splashMesh.dispose?.();
    petalGeo.dispose();
    rainGeo.dispose();
    splashGeo.dispose();
    moteGeo.dispose();
    moteTex.dispose();
    petalMat.dispose();
    rainMat.dispose();
    splashMat.dispose();
    motesMat.dispose();
  };

  const getCounts = () => ({
    petals: petalCount,
    rain: rainCount,
    splashes: splashCount,
    motes: moteCount,
  });

  return {
    group: weatherGroup,
    petalsMesh,
    rainMesh,
    splashMesh,
    motesMesh,
    update,
    dispose,
    getCounts,
  };
}
