// 360-degree Painterly Crayon Outside Vista for Thành Phố Mèowami 3D.
// Builds camera-tracking sky dome, twin starfields + shooting stars, dynamic sun/moon arc,
// seamless endless ocean & meadow skirts, animated shore foam & water reflections,
// 3-ring layered crayon mountains + instanced pine forest + "Thác Cầu Vồng" waterfall,
// outer tropical archipelago ("Đảo Núi Lửa Mèo", "Hải Đăng Mèowami", islets, bay skyline),
// and living sky/ocean wonders (sailboats, dolphins, whale, clouds, seagulls, blimp, balloons, rainbow, sky-jet, monorail).

import * as THREE from '../vendor/three.module.min.js';
import { PAINT_ORDER } from './world3d-paint-logic.js?v=132';
import { behindAll } from './world3d-shade.js?v=132';
import {
  canvasTexture,
  INK_HEX,
  crayonTexture,
  crayonMat,
  addInkOutline,
  badgeSprite,
  signTexture,
  buildSeagull3D,
} from './world3d-art.js?v=132';

const INK_STR = '#26221f';
const PAPER_STR = '#fbf7ec';

function seededRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function disableShadowRec(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });
  return obj;
}

/** Merge multiple indexed/non-indexed BufferGeometries (position, normal, uv) into a single BufferGeometry. */
function mergeBufferGeos(geos) {
  let vertCount = 0;
  let idxCount = 0;
  for (const g of geos) {
    vertCount += g.attributes.position.count;
    idxCount += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(vertCount * 3);
  const norm = new Float32Array(vertCount * 3);
  const uv = new Float32Array(vertCount * 2);
  const idx = new Uint32Array(idxCount);
  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    pos.set(p.array, vOff * 3);
    norm.set(n.array, vOff * 3);
    uv.set(u.array, vOff * 2);
    if (g.index) {
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i++) idx[iOff + i] = gi[i] + vOff;
      iOff += gi.length;
    } else {
      for (let i = 0; i < p.count; i++) idx[iOff + i] = vOff + i;
      iOff += p.count;
    }
    vOff += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  for (const g of geos) g.dispose();
  return out;
}

function createRadialGlowTexture(innerCol, midCol, outerCol, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const half = size * 0.5;
  const grad = g.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerCol);
  grad.addColorStop(0.45, midCol);
  grad.addColorStop(1, outerCol);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFoamStripTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d');
  const rand = seededRand(404);
  g.clearRect(0, 0, 64, 256);

  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.28, 'rgba(235,253,255,0.72)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.84, 'rgba(215,248,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 256);

  // Crayon foam bubbles & wax streaks (tiled seamlessly in Y)
  for (let i = 0; i < 65; i++) {
    const x = 14 + rand() * 36;
    const y = rand() * 256;
    const r = 3 + rand() * 8;
    g.fillStyle = rand() > 0.35 ? 'rgba(255,255,255,0.68)' : 'rgba(180,245,255,0.55)';
    for (const oy of [0, -256, 256]) {
      g.beginPath();
      g.ellipse(x, y + oy, r * 0.65, r * 1.3, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 24);
  return tex;
}

function createStripedCylinderTexture(colA, colB, bands = 8, seed = 11) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const g = c.getContext('2d');
  const rand = seededRand(seed);
  const bandH = 512 / bands;
  for (let b = 0; b < bands; b++) {
    g.fillStyle = b % 2 === 0 ? colA : colB;
    g.fillRect(0, b * bandH, 256, bandH + 1);
    g.fillStyle = INK_STR;
    g.fillRect(0, b * bandH, 256, 3);
  }
  // Crayon wax grain
  g.lineCap = 'round';
  for (let i = 0; i < 180; i++) {
    const x = rand() * 256;
    const y = rand() * 512;
    const len = 14 + rand() * 30;
    g.strokeStyle = rand() > 0.5 ? 'rgba(255,253,245,0.22)' : 'rgba(38,34,31,0.1)';
    g.lineWidth = 2;
    for (const ox of [0, -256, 256]) {
      g.beginPath();
      g.moveTo(x + ox, y);
      g.lineTo(x + ox + len * 0.8, y - len * 0.4);
      g.stroke();
    }
  }
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createVerticalStripeTexture(colA, colB, stripes = 12, seed = 21) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const rand = seededRand(seed);
  const sw = 256 / stripes;
  for (let s = 0; s < stripes; s++) {
    g.fillStyle = s % 2 === 0 ? colA : colB;
    g.fillRect(s * sw, 0, sw + 1, 256);
    g.fillStyle = 'rgba(38,34,31,0.25)';
    g.fillRect(s * sw, 0, 2, 256);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 120; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 12 + rand() * 24;
    g.strokeStyle = rand() > 0.45 ? 'rgba(255,253,245,0.25)' : 'rgba(38,34,31,0.08)';
    g.lineWidth = 2;
    for (const ox of [0, -256, 256]) {
      g.beginPath();
      g.moveTo(x + ox, y);
      g.lineTo(x + ox + len * 0.7, y - len * 0.5);
      g.stroke();
    }
  }
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createCascadeTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  const rand = seededRand(909);

  const grad = g.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(77,245,255,0.25)');
  grad.addColorStop(0.2, 'rgba(130,248,255,0.88)');
  grad.addColorStop(0.5, 'rgba(245,255,255,0.95)');
  grad.addColorStop(0.8, 'rgba(130,248,255,0.88)');
  grad.addColorStop(1, 'rgba(77,245,255,0.25)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 256);

  g.lineCap = 'round';
  for (let i = 0; i < 80; i++) {
    const x = 10 + rand() * 108;
    const y = rand() * 256;
    const len = 24 + rand() * 54;
    g.strokeStyle = rand() > 0.35 ? 'rgba(255,255,255,0.72)' : 'rgba(77,225,255,0.52)';
    g.lineWidth = 2 + rand() * 3.5;
    for (const oy of [0, -256, 256]) {
      g.beginPath();
      g.moveTo(x, y + oy);
      g.lineTo(x, y + oy + len);
      g.stroke();
    }
  }
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createCrescentMoonGeometry(outerR = 16, innerR = 12.6, offsetX = 6.2, offsetY = 2.8, depth = 2.2) {
  const shape = new THREE.Shape();
  const segs = 28;
  // Outer arc (counter-clockwise around right/top/bottom? Let's trace closed crescent cleanly via points)
  const pts = [];
  // Find intersections of circle (0,0,outerR) and circle (offsetX, offsetY, innerR)
  const d = Math.hypot(offsetX, offsetY);
  const a = (outerR * outerR - innerR * innerR + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, outerR * outerR - a * a));
  const cx = (a * offsetX) / d;
  const cy = (a * offsetY) / d;
  const p1x = cx - (h * offsetY) / d;
  const p1y = cy + (h * offsetX) / d;
  const p2x = cx + (h * offsetY) / d;
  const p2y = cy - (h * offsetX) / d;

  const angOut1 = Math.atan2(p1y, p1x);
  let angOut2 = Math.atan2(p2y, p2x);
  // Go from p1 to p2 along the long outer arc (away from offsetX)
  if (angOut2 > angOut1) angOut2 -= Math.PI * 2;
  const midOut = (angOut1 + angOut2) * 0.5;
  // Ensure midpoint is on the opposite side of (offsetX, offsetY)
  if (Math.cos(midOut) * offsetX + Math.sin(midOut) * offsetY > 0) {
    angOut2 += Math.PI * 2;
  }
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = angOut1 + (angOut2 - angOut1) * t;
    pts.push(new THREE.Vector2(Math.cos(ang) * outerR, Math.sin(ang) * outerR));
  }

  const angIn2 = Math.atan2(p2y - offsetY, p2x - offsetX);
  let angIn1 = Math.atan2(p1y - offsetY, p1x - offsetX);
  let diffIn = angIn1 - angIn2;
  while (diffIn > Math.PI) diffIn -= Math.PI * 2;
  while (diffIn < -Math.PI) diffIn += Math.PI * 2;
  // Choose arc facing the crescent side (toward -offsetX)
  const midIn = angIn2 + diffIn * 0.5;
  if (Math.cos(midIn) * offsetX + Math.sin(midIn) * offsetY > 0) {
    diffIn = diffIn > 0 ? diffIn - Math.PI * 2 : diffIn + Math.PI * 2;
  }
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const ang = angIn2 + diffIn * t;
    pts.push(new THREE.Vector2(offsetX + Math.cos(ang) * innerR, offsetY + Math.sin(ang) * innerR));
  }

  shape.setFromPoints(pts);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.35,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

/** Build a sculpted low-poly crayon peak (unit height y=0..1, unit radius ~1 at base). */
function createCrayonPeakGeo(seed = 1, radialSegs = 7, topRatio = 0.08) {
  const geo = new THREE.CylinderGeometry(topRatio, 1.0, 1.0, radialSegs, 3);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position;
  const rand = seededRand(seed);
  // Deterministic angular wobble keyed by radial angle so seams weld cleanly
  const angleWeights = [];
  for (let k = 0; k < radialSegs; k++) {
    angleWeights.push(0.84 + rand() * 0.34);
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.02 && y > 0.02 && y < 0.98) {
      const ang = ((Math.atan2(z, x) / (Math.PI * 2)) + 1) % 1;
      const idx = Math.round(ang * radialSegs) % radialSegs;
      const w = angleWeights[idx];
      const midBoost = Math.sin(y * Math.PI) * 0.14;
      pos.setX(i, x * (w + midBoost));
      pos.setZ(i, z * (w + midBoost));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Build a jagged snow-cap collar geometry (y=0..1, unit base radius). */
function createSnowCapGeo(seed = 2, radialSegs = 7) {
  const geo = new THREE.ConeGeometry(1.0, 1.0, radialSegs, 2);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position;
  const rand = seededRand(seed);
  const baseDrops = [];
  for (let k = 0; k < radialSegs; k++) {
    baseDrops.push((rand() - 0.5) * 0.24);
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y < 0.15 && Math.hypot(x, z) > 0.1) {
      const ang = ((Math.atan2(z, x) / (Math.PI * 2)) + 1) % 1;
      const idx = Math.round(ang * radialSegs) % radialSegs;
      pos.setY(i, Math.max(-0.18, y + baseDrops[idx]));
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Build merged trunk & frond BufferGeometries for lightweight instanced outer-island palms. */
function createMergedPalmGeos() {
  const trunkParts = [];
  let cx = 0;
  for (let i = 0; i < 4; i++) {
    const s = 1 - i * 0.11;
    const seg = new THREE.CylinderGeometry(0.28 * s, 0.36 * s, 2.2, 6);
    seg.rotateZ(-0.09 * (i + 1));
    seg.translate(cx, i * 2.1 + 1.05, 0);
    cx += 0.36 * (i + 1);
    trunkParts.push(seg);
  }
  const topX = cx - 0.2;
  const frondParts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const f = new THREE.BoxGeometry(1.05, 0.16, 3.2);
    f.rotateX(0.36);
    f.rotateY(a);
    f.translate(topX + Math.sin(a) * 1.7, 8.35, Math.cos(a) * 1.7);
    frondParts.push(f);
  }
  return {
    trunkGeo: mergeBufferGeos(trunkParts),
    frondGeo: mergeBufferGeos(frondParts),
  };
}

// ============================================================================
// 1. Camera-Tracking Painterly Sky Dome & Starfields
// ============================================================================
function buildSkyAndStars(scene, isMobile) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const tex = canvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;

  const tmpTop = new THREE.Color();
  const tmpHor = new THREE.Color();
  const tmpMid1 = new THREE.Color();
  const tmpMid2 = new THREE.Color();
  const tmpBot = new THREE.Color();
  const rand = seededRand(1337);

  // Pre-generate seamless crayon strokes & distant horizon cloud silhouettes
  const strokes = [];
  for (let i = 0; i < 95; i++) {
    strokes.push({
      x: rand() * 64,
      y: 12 + rand() * 255,
      len: 10 + rand() * 20,
      light: rand() > 0.45,
      lw: 1.2 + rand() * 1.6,
    });
  }
  const horizonPuffs = [];
  for (let i = 0; i < 14; i++) {
    horizonPuffs.push({
      x: (i / 14) * 64 + (rand() - 0.5) * 3,
      y: 248 + (rand() - 0.5) * 8,
      rx: 4.5 + rand() * 5.5,
      ry: 5 + rand() * 7,
    });
  }
  const auroraWisps = [
    { col: '#c0392b', y: 126, amp: 14, freq: 1, phase: 0.4, lw: 9 },
    { col: '#7d3c98', y: 108, amp: 18, freq: 2, phase: 1.5, lw: 11 },
    { col: '#4df5ff', y: 92, amp: 12, freq: 1, phase: 2.8, lw: 7 },
  ];

  let lastGradKey = '';

  const updateGradient = (topHex, horizonHex, pal = null) => {
    const mode = pal?.mode || null;
    const fogHex = pal?.fog || horizonHex;
    const key = `${topHex}|${horizonHex}|${fogHex}|${mode || ''}`;
    if (key === lastGradKey) return;
    lastGradKey = key;

    tmpTop.set(topHex);
    tmpHor.set(horizonHex);
    tmpBot.set(fogHex);

    const isNight = mode === 'night' || (mode === null && tmpTop.getHSL({ h: 0, s: 0, l: 0 }).l < 0.18);
    const isSunset = !isNight && (mode === 'sunset' || (mode === null && tmpHor.r - tmpHor.b > 0.18));

    tmpMid1.copy(tmpTop).lerp(tmpHor, 0.36);
    tmpMid2.copy(tmpTop).lerp(tmpHor, 0.72);
    if (isSunset) {
      tmpMid2.lerp(tmpBot.set('#ffb86c'), 0.42);
      tmpBot.set(fogHex);
    }

    // 5-stop smooth sky gradient (y=0 zenith -> y=256 horizon -> y=512 nadir)
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, `#${tmpTop.getHexString()}`);
    grad.addColorStop(0.21, `#${tmpMid1.getHexString()}`);
    grad.addColorStop(0.39, `#${tmpMid2.getHexString()}`);
    grad.addColorStop(0.5, horizonHex);
    grad.addColorStop(1.0, fogHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 512);

    // Sunset golden glow band just above horizon
    if (isSunset) {
      const sunGlow = ctx.createLinearGradient(0, 185, 0, 265);
      sunGlow.addColorStop(0, 'rgba(255, 210, 110, 0)');
      sunGlow.addColorStop(0.55, 'rgba(255, 198, 92, 0.42)');
      sunGlow.addColorStop(1, 'rgba(255, 141, 161, 0)');
      ctx.fillStyle = sunGlow;
      ctx.fillRect(0, 185, 64, 80);
    }

    // Nighttime pastel crayon aurora/nebula wisps (#c0392b, #7d3c98, #4df5ff)
    if (isNight) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const w of auroraWisps) {
        ctx.strokeStyle = w.col;
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = w.lw;
        ctx.beginPath();
        for (let px = -4; px <= 68; px += 4) {
          const py = w.y + Math.sin((px / 64) * Math.PI * 2 * w.freq + w.phase) * w.amp;
          if (px === -4) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.globalAlpha = 0.14;
        ctx.lineWidth = w.lw * 1.9;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Soft distant painted horizon cloud silhouettes
    ctx.save();
    ctx.fillStyle = isNight ? 'rgba(84, 58, 136, 0.28)' : isSunset ? 'rgba(255, 206, 178, 0.36)' : 'rgba(255, 253, 245, 0.34)';
    for (const p of horizonPuffs) {
      for (const ox of [0, -64, 64]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Subtle crayon paper grain across sky
    ctx.save();
    ctx.lineCap = 'round';
    for (const s of strokes) {
      ctx.strokeStyle = s.light
        ? (isNight ? 'rgba(255,253,245,0.05)' : 'rgba(255,253,245,0.13)')
        : (isNight ? 'rgba(15,10,30,0.08)' : 'rgba(38,34,31,0.035)');
      ctx.lineWidth = s.lw;
      for (const ox of [0, -64, 64]) {
        ctx.beginPath();
        ctx.moveTo(s.x + ox, s.y);
        ctx.lineTo(s.x + ox + s.len * 0.72, s.y - s.len * 0.42);
        ctx.stroke();
      }
    }
    ctx.restore();

    tex.needsUpdate = true;
  };

  updateGradient('#6bb8f5', '#c9ecff', { mode: 'day', fog: '#c8e8ff' });

  const domeSegW = isMobile ? 20 : 28;
  const domeSegH = isMobile ? 14 : 18;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(960, domeSegW, domeSegH),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  // V_131: last of all solid things, and as far as it goes: only where nothing else is. It was painted under everything.
  dome.renderOrder = PAINT_ORDER.sky;
  dome.material.onBeforeCompile = behindAll;
  dome.frustumCulled = false;

  const starTex = createRadialGlowTexture('rgba(255,255,245,1)', 'rgba(255,246,195,0.58)', 'rgba(255,246,195,0)', 64);

  const buildStarLayer = (count, radius, seedBase, palette) => {
    const pos = new Float32Array(count * 3);
    const cols = new Float32Array(count * 3);
    const sRand = seededRand(seedBase);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const theta = sRand() * Math.PI * 2;
      const phi = 0.04 + sRand() * Math.PI * 0.43;
      pos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = radius * Math.cos(phi) + 18;
      pos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
      c.set(palette[i % palette.length]);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return geo;
  };

  const count1 = isMobile ? 210 : 320;
  const count2 = isMobile ? 110 : 180;
  const starGeo1 = buildStarLayer(count1, 860, 777, ['#fff8c8', '#ffffff', '#cfefff']);
  const starGeo2 = buildStarLayer(count2, 820, 991, ['#ffe3b8', '#a8f5ff', '#ffd6f2']);

  const starMat = new THREE.PointsMaterial({
    map: starTex,
    size: 13.5,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const starMat2 = new THREE.PointsMaterial({
    map: starTex,
    size: 18.0,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const stars = new THREE.Points(starGeo1, starMat);
  stars.renderOrder = -18;
  stars.frustumCulled = false;

  const stars2 = new THREE.Points(starGeo2, starMat2);
  stars2.renderOrder = -17;
  stars2.frustumCulled = false;
  stars.add(stars2);

  // 2 Pre-allocated animated Shooting Stars streaking diagonally across night sky
  const shootingGroup = new THREE.Group();
  shootingGroup.frustumCulled = false;
  const headGeo = new THREE.SphereGeometry(2.6, 8, 6);
  const tailGeo = new THREE.ConeGeometry(2.2, 46, 6);
  tailGeo.rotateX(Math.PI / 2);
  tailGeo.translate(0, 0, -23);

  const shootingStars = [];
  for (let i = 0; i < 2; i++) {
    const sg = new THREE.Group();
    const hMat = new THREE.MeshBasicMaterial({
      color: '#fffbe0',
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    const tMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? '#9ef7ff' : '#ffd88a',
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const head = new THREE.Mesh(headGeo, hMat);
    const tail = new THREE.Mesh(tailGeo, tMat);
    sg.add(head, tail);
    sg.visible = false;
    sg.renderOrder = -16;
    shootingGroup.add(sg);
    shootingStars.push({
      group: sg,
      hMat,
      tMat,
      timer: i === 0 ? 1.8 : 6.2,
      cooldown: i === 0 ? 7.5 : 10.5,
      active: false,
      age: 0,
      duration: 1.25,
      theta0: i === 0 ? 0.6 : 3.5,
      phi0: 0.36,
      dTheta: i === 0 ? 0.42 : -0.45,
      dPhi: 0.24,
      p0: new THREE.Vector3(),
      p1: new THREE.Vector3(),
    });
  }

  if (scene) {
    scene.add(dome, stars, shootingGroup);
  }

  return {
    skyDome: { dome, stars, starMat, updateGradient },
    starMat2,
    totalStarCount: count1 + count2,
    shootingGroup,
    shootingStars,
  };
}

// ============================================================================
// 2. Dynamic Celestial Arc (Sun + 12 Rays + Corona + Crescent Moon)
// ============================================================================
function buildCelestialArc(scene) {
  // Rotating Crayon Sun
  const sunGroup = new THREE.Group();
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(18, 16, 12),
    new THREE.MeshBasicMaterial({ color: '#ffd84a', fog: false }),
  );
  const sunDisc = new THREE.Group();
  const rayGeo = new THREE.ConeGeometry(3.5, 11.5, 5);
  const rayMat = new THREE.MeshBasicMaterial({ color: '#f0a000', fog: false });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const ray = new THREE.Mesh(rayGeo, rayMat);
    ray.position.set(Math.cos(a) * 25, Math.sin(a) * 25, 0);
    ray.rotation.z = a - Math.PI / 2;
    sunDisc.add(ray);
  }
  const coronaTex = createRadialGlowTexture(
    'rgba(255, 244, 160, 0.92)',
    'rgba(255, 194, 72, 0.46)',
    'rgba(255, 150, 40, 0)',
    128,
  );
  const corona = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: coronaTex,
      transparent: true,
      opacity: 0.85,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  corona.scale.set(112, 112, 1);

  sunGroup.add(corona, sunCore, sunDisc);
  sunGroup.position.set(420, 260, -240);
  sunGroup.renderOrder = -15;

  // Crayon Crescent Moon
  const moonGroup = new THREE.Group();
  const moonGeo = createCrescentMoonGeometry(17.5, 13.8, 6.8, 3.0, 2.2);
  const moonMat = new THREE.MeshBasicMaterial({ color: '#f4d03f', transparent: true, opacity: 1, fog: false });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  const moonInk = new THREE.Mesh(
    moonGeo,
    new THREE.MeshBasicMaterial({ color: INK_HEX, side: THREE.BackSide, transparent: true, opacity: 0.45, fog: false }),
  );
  moonInk.scale.set(1.045, 1.045, 1.04);

  const haloTex = createRadialGlowTexture(
    'rgba(232, 206, 255, 0.72)',
    'rgba(155, 118, 224, 0.34)',
    'rgba(120, 82, 198, 0)',
    128,
  );
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      opacity: 0.78,
      fog: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  moonHalo.scale.set(86, 86, 1);

  moonGroup.add(moonHalo, moonInk, moonMesh);
  moonGroup.visible = false;
  moonGroup.renderOrder = -15;

  if (scene) {
    scene.add(sunGroup, moonGroup);
  }

  return { sunGroup, sunCore, sunDisc, corona, rayMat, moonGroup, moonMat, moonHalo };
}

// ============================================================================
// 3. Seamless Endless Horizon Terrain & Living Ocean
// ============================================================================
function buildOceanAndTerrain(targetGroup) {
  const oceanSkirtMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#1f88b8', 12, { border: false, repeat: 88 }),
  });
  const oceanSkirt = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), oceanSkirtMat);
  oceanSkirt.rotation.x = -Math.PI / 2;
  oceanSkirt.position.set(350, -0.35, 125);
  oceanSkirt.receiveShadow = false;
  targetGroup.add(oceanSkirt);

  const oceanMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#46c7f0', 3, { border: false, repeat: 44 }),
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(460, 1400), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(425, -0.05, 125);
  ocean.receiveShadow = false;
  targetGroup.add(ocean);

  // Outer Meadow & Valley Skirt seamlessly wrapping West, North, South (at y=-0.04)
  const meadowMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#82c85e', 14, { border: false, repeat: 46 }),
  });
  const meadowNorthSouthMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#82c85e', 15, { border: false, repeat: 32 }),
  });

  // West (-1050..-320, z=-1075..1325)
  const westMeadow = new THREE.Mesh(new THREE.PlaneGeometry(730, 2400), meadowMat);
  westMeadow.rotation.x = -Math.PI / 2;
  westMeadow.position.set(-685, -0.04, 125);
  targetGroup.add(westMeadow);

  // North (-320..180, z=-1050..-310)
  const northMeadow = new THREE.Mesh(new THREE.PlaneGeometry(500, 740), meadowNorthSouthMat);
  northMeadow.rotation.x = -Math.PI / 2;
  northMeadow.position.set(-70, -0.04, -680);
  targetGroup.add(northMeadow);

  // South (-320..180, z=560..1300)
  const southMeadow = new THREE.Mesh(new THREE.PlaneGeometry(500, 740), meadowNorthSouthMat);
  southMeadow.rotation.x = -Math.PI / 2;
  southMeadow.position.set(-70, -0.04, 930);
  targetGroup.add(southMeadow);

  // Seamless sandy coastline extension North & South of playable beach (x=180..205)
  const sandSkirtMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#ffe28a', 2, { border: false, repeat: 20 }),
  });
  const sandY = 0.02; // V_131: the sea goes up to 0.01 (see `ocean.position.y`). It was -0.01, and the far beach blinked with the waves
  const sandSkirtGeo = new THREE.PlaneGeometry(25, 740);
  const sandNorth = new THREE.Mesh(sandSkirtGeo, sandSkirtMat);
  sandNorth.rotation.x = -Math.PI / 2;
  sandNorth.position.set(192.5, sandY, -680);
  const sandSouth = new THREE.Mesh(sandSkirtGeo, sandSkirtMat);
  sandSouth.rotation.x = -Math.PI / 2;
  sandSouth.position.set(192.5, sandY, 930);
  targetGroup.add(sandNorth, sandSouth);

  // Multi-layer Animated Shore Foam (3 staggered translucent wave strips at x=204..207)
  const foamTex = createFoamStripTexture();
  const shoreFoam = new THREE.Group();
  shoreFoam.position.set(205, 0, 125);
  const shoreWaveStrips = [];
  const waveConfigs = [
    { width: 3.4, baseX: -0.2, y: 0.056, baseOp: 0.78, phase: 0.0 },
    { width: 2.6, baseX: 0.6, y: 0.062, baseOp: 0.62, phase: 2.1 },
    { width: 2.1, baseX: 1.4, y: 0.068, baseOp: 0.48, phase: 4.2 },
  ];
  const waveGeo = new THREE.PlaneGeometry(1, 1180);
  for (const wc of waveConfigs) {
    const mat = new THREE.MeshBasicMaterial({
      map: foamTex,
      color: '#ffffff',
      transparent: true,
      opacity: wc.baseOp,
      depthWrite: false,
    });
    const strip = new THREE.Mesh(waveGeo, mat);
    strip.rotation.x = -Math.PI / 2;
    strip.scale.x = wc.width;
    strip.position.set(wc.baseX, wc.y, 0);
    shoreFoam.add(strip);
    shoreWaveStrips.push({ mesh: strip, mat, ...wc });
  }
  targetGroup.add(shoreFoam);

  // Foam Collars around Đảo Đôi Mèo Con & Đảo Hạ Long
  const islandFoamGroup = new THREE.Group();
  const islandFoamStrips = [];
  const collarMat = new THREE.MeshBasicMaterial({
    color: '#e8fbff',
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const addRectFoamCollar = (minX, maxX, minZ, maxZ, skipSouthGap = false, skipNorthGap = false) => {
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const w = maxX - minX;
    const d = maxZ - minZ;
    const stripGeoX = new THREE.PlaneGeometry(w + 4.5, 2.2);
    const stripGeoZ = new THREE.PlaneGeometry(2.2, d + 4.5);

    if (!skipNorthGap) {
      const n = new THREE.Mesh(stripGeoX, collarMat);
      n.rotation.x = -Math.PI / 2;
      n.position.set(cx, 0.042, minZ - 0.8);
      islandFoamGroup.add(n);
      islandFoamStrips.push({ mesh: n, axis: 'z', dir: -1, base: minZ - 0.8 });
    }
    if (!skipSouthGap) {
      const s = new THREE.Mesh(stripGeoX, collarMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(cx, 0.042, maxZ + 0.8);
      islandFoamGroup.add(s);
      islandFoamStrips.push({ mesh: s, axis: 'z', dir: 1, base: maxZ + 0.8 });
    }
    const e = new THREE.Mesh(stripGeoZ, collarMat);
    e.rotation.x = -Math.PI / 2;
    e.position.set(maxX + 0.8, 0.042, cz);
    islandFoamGroup.add(e);
    islandFoamStrips.push({ mesh: e, axis: 'x', dir: 1, base: maxX + 0.8 });

    const wMesh = new THREE.Mesh(stripGeoZ, collarMat);
    wMesh.rotation.x = -Math.PI / 2;
    wMesh.position.set(minX - 0.8, 0.042, cz);
    islandFoamGroup.add(wMesh);
    islandFoamStrips.push({ mesh: wMesh, axis: 'x', dir: -1, base: minX - 0.8 });
  };
  addRectFoamCollar(248, 348, -58, 22, false, false);
  addRectFoamCollar(256, 352, 48, 120, false, false);
  addRectFoamCollar(258, 356, 364, 444, false, false);
  targetGroup.add(islandFoamGroup);

  // Shimmering Sun/Moon Water Reflections (InstancedMesh of 28 translucent horizontal shimmer bars)
  const SHIMMER_COUNT = 28;
  const shimmerGeo = new THREE.PlaneGeometry(1, 1);
  shimmerGeo.rotateX(-Math.PI / 2);
  const shimmerMat = new THREE.MeshBasicMaterial({
    color: '#fff8d4',
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const shimmerInst = new THREE.InstancedMesh(shimmerGeo, shimmerMat, SHIMMER_COUNT);
  shimmerInst.frustumCulled = false;
  shimmerInst.receiveShadow = false;
  shimmerInst.castShadow = false;

  const shimmerItems = [];
  const sRand = seededRand(515);
  for (let i = 0; i < SHIMMER_COUNT; i++) {
    const t = i / (SHIMMER_COUNT - 1);
    shimmerItems.push({
      dist: 24 + t * 320,
      lateral: (sRand() - 0.5) * (28 + t * 68),
      baseW: 3.5 + t * 14,
      baseD: 0.85 + t * 1.8,
      phase: sRand() * Math.PI * 2,
      speed: 1.8 + sRand() * 1.9,
    });
  }
  targetGroup.add(shimmerInst);

  return {
    oceanSkirt,
    oceanSkirtMat,
    ocean,
    oceanMat,
    meadowMat,
    meadowNorthSouthMat,
    shoreFoam,
    shoreWaveStrips,
    foamTex,
    collarMat,
    islandFoamStrips,
    shimmerInst,
    shimmerMat,
    shimmerItems,
  };
}

// ============================================================================
// 4. 360-degree Layered Crayon Mountain Range & Rainbow Waterfall ("Thác Cầu Vồng")
// ============================================================================
function buildMountainsAndWaterfall(targetGroup) {
  const peakGeo = createCrayonPeakGeo(42, 7, 0.1);
  const hillGeo = createCrayonPeakGeo(88, 8, 0.24);
  const snowGeo = createSnowCapGeo(104, 7);

  const nearMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#ffffff', 16, { border: false, repeat: 4 }),
    color: '#78c858',
  });
  const midMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#ffffff', 17, { border: false, repeat: 5 }),
    color: '#5bb38a',
  });
  const farMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#ffffff', 18, { border: false, repeat: 6 }),
    color: '#98b6e8',
  });
  const snowMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#ffffff', 19, { border: false, repeat: 2 }),
    color: '#fbf7ec',
  });

  const mRand = seededRand(2026);
  const nearSpecs = [];
  const midSpecs = [];
  const farSpecs = [];

  // Helper to place mountain chains strictly outside WORLD bounds (x < -348 or z < -352 or z > 595) and west of ocean (x + r < 172)
  const isClearForMountain = (x, z, r) => {
    if (x + r * 0.85 > 172) return false;
    if (x + r * 0.85 > -348 && z + r * 0.85 > -352 && z - r * 0.85 < 595) return false;
    if (Math.hypot(x + 356, z + 90) < 34 + r * 0.45) return false;
    if (Math.hypot(x + 35, z + 315) < 30 + r * 0.55) return false;
    return true;
  };

  const pushArcRing = (list, count, rxBase, rzBase, xOff, zOff, jitter, minH, maxH, minR, maxR) => {
    for (let i = 0; i < count; i++) {
      // Wrap South (0.42*PI) -> SW -> West (PI) -> NW -> North (1.58*PI)
      const u = i / Math.max(1, count - 1);
      const ang = Math.PI * (0.42 + u * 1.16);
      const dJit = (mRand() - 0.5) * jitter;
      const x = Math.cos(ang) * (rxBase + dJit) + xOff;
      const z = Math.sin(ang) * (rzBase + dJit) + zOff;
      const h = minH + mRand() * (maxH - minH);
      const rad = minR + mRand() * (maxR - minR);
      if (!isClearForMountain(x, z, rad)) continue;

      const yaw = mRand() * Math.PI * 2;
      list.push({ x, z, h, r: rad, rxScale: 0.85 + mRand() * 0.42, rzScale: 0.85 + mRand() * 0.42, yaw });
    }
  };

  pushArcRing(nearSpecs, 40, 360, 540, -75, 125, 28, 20, 44, 34, 50);
  pushArcRing(midSpecs, 36, 480, 645, -90, 125, 44, 46, 92, 52, 78);
  pushArcRing(farSpecs, 32, 630, 785, -105, 125, 58, 88, 155, 76, 112);

  // Extra scenic foothills framing Sunset Hills, North Runway & Southern Vietnam expansion
  for (const [x, z, h, r] of [
    [-405, -240, 34, 40], [-415, 35, 36, 42], [-405, 210, 32, 40], [-405, 430, 34, 42],
    [-210, -405, 36, 42], [55, -408, 32, 40], [-220, 655, 34, 42], [45, 655, 28, 36],
  ]) {
    if (isClearForMountain(x, z, r)) {
      nearSpecs.push({ x, z, h, r, rxScale: 1.0, rzScale: 0.9, yaw: mRand() * 6 });
    }
  }

  const dummy = new THREE.Object3D();
  const buildPeakInst = (geo, mat, specs, snowOut = null) => {
    const inst = new THREE.InstancedMesh(geo, mat, specs.length);
    inst.frustumCulled = false;
    specs.forEach((p, idx) => {
      dummy.position.set(p.x, -2.2, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(p.r * p.rxScale, p.h, p.r * p.rzScale);
      dummy.updateMatrix();
      inst.setMatrixAt(idx, dummy.matrix);
      if (snowOut) {
        const f = 0.34;
        const capH = p.h * f + 0.4;
        const capBaseY = (p.h - 2.2) - p.h * f;
        dummy.position.set(p.x, capBaseY, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(p.r * p.rxScale * f * 1.07, capH, p.r * p.rzScale * f * 1.07);
        dummy.updateMatrix();
        snowOut.setMatrixAt(idx, dummy.matrix);
      }
    });
    inst.instanceMatrix.needsUpdate = true;
    targetGroup.add(inst);
    return inst;
  };

  buildPeakInst(hillGeo, nearMat, nearSpecs);
  buildPeakInst(peakGeo, midMat, midSpecs);
  const snowInst = new THREE.InstancedMesh(snowGeo, snowMat, farSpecs.length);
  snowInst.frustumCulled = false;
  buildPeakInst(peakGeo, farMat, farSpecs, snowInst);
  snowInst.instanceMatrix.needsUpdate = true;
  targetGroup.add(snowInst);

  // Instanced Crayon Pine Forest (~160 2-tier pine cones + trunks, 2 draw calls)
  const PINE_COUNT = 160;
  const coneLow = new THREE.ConeGeometry(2.6, 5.2, 7);
  coneLow.translate(0, 4.6, 0);
  const coneHigh = new THREE.ConeGeometry(1.9, 4.4, 7);
  coneHigh.translate(0, 7.2, 0);
  const twoTierPineGeo = mergeBufferGeos([coneLow, coneHigh]);
  const trunkGeo = new THREE.CylinderGeometry(0.45, 0.65, 2.8, 6);
  trunkGeo.translate(0, 1.4, 0);

  const pineMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#ffffff', 25, { border: false, repeat: 2 }),
  });
  const trunkMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#8a5a36', 26, { border: false, repeat: 1 }),
  });

  const pineInst = new THREE.InstancedMesh(twoTierPineGeo, pineMat, PINE_COUNT);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, PINE_COUNT);
  pineInst.frustumCulled = false;
  trunkInst.frustumCulled = false;

  const pRand = seededRand(818);
  const pinePalette = ['#4eb848', '#3fa34d', '#64c957', '#55b868'];
  const pCol = new THREE.Color();
  let placedPines = 0;
  let tries = 0;
  while (placedPines < PINE_COUNT && tries < 1400) {
    tries++;
    const u = pRand();
    const ang = Math.PI * (0.43 + u * 1.14);
    const distX = 335 + pRand() * 105;
    const distZ = 490 + pRand() * 105;
    const x = Math.cos(ang) * distX - 55;
    const z = Math.sin(ang) * distZ + 125;
    // Stay strictly outside WORLD bounds, west of coast, and clear of waterfall / sign
    if (x > 160) continue;
    if (x > -340 && z > -352 && z < 595) continue;
    if (Math.hypot(x + 356, z + 90) < 28) continue;
    if (Math.hypot(x + 35, z + 315) < 36) continue;

    const sc = 0.85 + pRand() * 0.72;
    const yaw = pRand() * Math.PI * 2;
    dummy.position.set(x, -0.05, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    pineInst.setMatrixAt(placedPines, dummy.matrix);
    trunkInst.setMatrixAt(placedPines, dummy.matrix);
    pCol.set(pinePalette[placedPines % pinePalette.length]);
    pineInst.setColorAt(placedPines, pCol);
    placedPines++;
  }
  pineInst.count = placedPines;
  trunkInst.count = placedPines;
  pineInst.instanceMatrix.needsUpdate = true;
  trunkInst.instanceMatrix.needsUpdate = true;
  if (pineInst.instanceColor) pineInst.instanceColor.needsUpdate = true;
  targetGroup.add(pineInst, trunkInst);

  // Animated Waterfall Cliff ("Thác Cầu Vồng") at (-356, 0, -90)
  const wfGroup = new THREE.Group();
  wfGroup.position.set(-356, 0, -90);

  const rockMatA = crayonMat('#7d7570', 31, { border: false });
  const rockMatB = crayonMat('#69635f', 32, { border: false });
  const ledgeGreenMat = crayonMat('#78c858', 33, { border: false });

  const cliffSpecs = [
    [-4, 17, 0, 14, 34, 28, rockMatA],
    [-11, 21, -8, 12, 42, 18, rockMatB],
    [-10, 19, 10, 11, 38, 16, rockMatB],
    [2, 10, -11, 9, 20, 12, rockMatA],
    [2, 11, 11, 9, 22, 12, rockMatA],
    [-4, 34.4, 0, 14.8, 1.4, 29, ledgeGreenMat],
  ];
  for (const [rx, ry, rz, rw, rh, rd, rmat] of cliffSpecs) {
    const rMesh = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, rd), rmat);
    rMesh.position.set(rx, ry, rz);
    rMesh.castShadow = false;
    addInkOutline(rMesh);
    wfGroup.add(rMesh);
  }

  // Animated cyan-white cascade strips facing +X toward Sunset Hills Observatory
  const cascadeTex = createCascadeTexture();
  const cascadeMat = new THREE.MeshBasicMaterial({
    map: cascadeTex,
    color: '#e8feff',
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const cascadeMain = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 32.5), cascadeMat);
  cascadeMain.position.set(3.4, 16.5, 0);
  cascadeMain.rotation.y = Math.PI / 2;
  cascadeMain.rotation.z = -0.05;

  const cascadeLip = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 11.4, 8), cascadeMat);
  cascadeLip.rotation.x = Math.PI / 2;
  cascadeLip.position.set(2.5, 32.8, 0);

  const cascadeInnerMat = new THREE.MeshBasicMaterial({
    map: cascadeTex,
    color: '#7ef8ff',
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  const cascadeSide = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 30), cascadeInnerMat);
  cascadeSide.position.set(3.8, 15.2, 0.4);
  cascadeSide.rotation.y = Math.PI / 2;

  wfGroup.add(cascadeMain, cascadeLip, cascadeSide);

  // Splash pool & expanding foam rings
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(13.5, 18),
    new THREE.MeshBasicMaterial({ color: '#4df5ff', transparent: true, opacity: 0.72 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(11, 0.14, 0);
  wfGroup.add(pool);

  const splashRingMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const splashRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 6.2, 20), splashRingMat);
  splashRing.rotation.x = -Math.PI / 2;
  splashRing.position.set(7.5, 0.22, 0);
  wfGroup.add(splashRing);

  // Mini rainbow shimmer arc right above waterfall mist
  const miniRbCols = ['#ff8aa8', '#ffe14d', '#7ce8c8', '#7fd8ff'];
  miniRbCols.forEach((col, i) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(9.5 + i * 0.75, 0.34, 6, 18, Math.PI),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.48, depthWrite: false }),
    );
    arc.position.set(9.5, 1.5, 0);
    arc.rotation.y = Math.PI / 2;
    wfGroup.add(arc);
  });

  // Rising mist puffs
  const mistPuffs = [];
  const mistGeo = new THREE.SphereGeometry(2.2, 8, 6);
  for (let i = 0; i < 8; i++) {
    const mMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? '#ffffff' : '#d6fbff',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(mistGeo, mMat);
    wfGroup.add(puff);
    mistPuffs.push({
      mesh: puff,
      mat: mMat,
      phase: i / 8,
      xOff: 5.5 + (i % 3) * 2.2,
      zOff: ((i % 4) - 1.5) * 3.1,
    });
  }

  const wfBadge = badgeSprite('🌈 THÁC CẦU VỒNG', { bg: '#c8f8ff', size: 3.6, fontSize: 32, depthTest: true });
  wfBadge.position.set(0, 41, 0);
  wfGroup.add(wfBadge);

  targetGroup.add(wfGroup);

  return {
    nearMat,
    midMat,
    farMat,
    snowMat,
    mountainPeakCount: nearSpecs.length + midSpecs.length + farSpecs.length,
    nearHillCount: nearSpecs.length,
    midPeakCount: midSpecs.length,
    farPeakCount: farSpecs.length,
    pineCount: placedPines,
    cascadeTex,
    splashRing,
    splashRingMat,
    mistPuffs,
  };
}

// ============================================================================
// 5. Outer Tropical Archipelago & Coastal Landmarks
// ============================================================================
function buildArchipelago(targetGroup, nightGlowList) {
  const palmGeos = createMergedPalmGeos();
  const palmTrunkMat = crayonMat('#b57b45', 61, { border: false });
  const palmFrondMat = crayonMat('#56c459', 62, { border: false });
  const palmPlacements = [];

  // 1) Volcanic Island ("Đảo Núi Lửa Mèo") at (585, 0, -175)
  const volcanoGroup = new THREE.Group();
  volcanoGroup.position.set(585, 0, -175);

  const volSand = new THREE.Mesh(
    new THREE.CylinderGeometry(36, 42, 2.2, 16),
    crayonMat('#ffe28a', 41, { border: false }),
  );
  volSand.position.y = 0.9;
  const volFoam = new THREE.Mesh(
    new THREE.RingGeometry(41.5, 45.5, 22),
    new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.62, depthWrite: false }),
  );
  volFoam.rotation.x = -Math.PI / 2;
  volFoam.position.y = 0.04;

  const terrace1 = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 34, 4.5, 14),
    crayonMat('#78c858', 42, { border: false }),
  );
  terrace1.position.y = 3.8;
  const terrace2 = new THREE.Mesh(
    new THREE.CylinderGeometry(21, 27, 5.2, 14),
    crayonMat('#4ea84e', 43, { border: false }),
  );
  terrace2.position.y = 8.4;

  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 24, 38, 14),
    crayonMat('#6e5563', 44, { border: false }),
  );
  cone.position.y = 28;
  addInkOutline(cone, 32);

  // Glowing lava crater pool & rim at night
  const lavaPoolMat = new THREE.MeshBasicMaterial({
    color: '#ff5d22',
    transparent: true,
    opacity: 0.55,
  });
  lavaPoolMat.userData.minOpacity = 0.45;
  lavaPoolMat.userData.maxOpacity = 1.0;
  if (nightGlowList) nightGlowList.push(lavaPoolMat);

  const lavaPool = new THREE.Mesh(new THREE.CircleGeometry(7.6, 14), lavaPoolMat);
  lavaPool.rotation.x = -Math.PI / 2;
  lavaPool.position.y = 47.18;

  const lavaRimMat = new THREE.MeshBasicMaterial({
    color: '#ff9033',
    transparent: true,
    opacity: 0.35,
  });
  lavaRimMat.userData.minOpacity = 0.25;
  lavaRimMat.userData.maxOpacity = 0.96;
  if (nightGlowList) nightGlowList.push(lavaRimMat);

  const lavaRim = new THREE.Mesh(new THREE.TorusGeometry(8.3, 0.85, 6, 16), lavaRimMat);
  lavaRim.rotation.x = Math.PI / 2;
  lavaRim.position.y = 47.3;

  const lavaTrickle = new THREE.Mesh(new THREE.BoxGeometry(2.2, 24, 1.4), lavaRimMat);
  lavaTrickle.position.set(-14.2, 33.5, 0);
  lavaTrickle.rotation.z = -0.39;

  volcanoGroup.add(volSand, volFoam, terrace1, terrace2, cone, lavaPool, lavaRim, lavaTrickle);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const r = 28 + (i % 2) * 4;
    palmPlacements.push({
      x: 585 + Math.cos(a) * r,
      y: 2.0,
      z: -175 + Math.sin(a) * r,
      scale: (8.2 + (i % 3) * 1.3) / 8.5,
      yaw: a,
    });
  }

  // 4 slow-rising smoke ring puffs from volcano crater
  const smokeRingGeo = new THREE.TorusGeometry(4.2, 1.45, 7, 14);
  const smokePuffs = [];
  for (let i = 0; i < 4; i++) {
    const sMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? '#dcd4d8' : '#f2e8eb',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const puff = new THREE.Mesh(smokeRingGeo, sMat);
    puff.rotation.x = Math.PI / 2;
    volcanoGroup.add(puff);
    smokePuffs.push({ mesh: puff, mat: sMat, phase: i / 4 });
  }

  const volBadge = badgeSprite('🌋 ĐẢO NÚI LỬA MÈO', { bg: '#ffd2b3', size: 4.6, fontSize: 32, depthTest: true });
  volBadge.position.set(0, 58, 0);
  volcanoGroup.add(volBadge);
  targetGroup.add(volcanoGroup);

  // 2) Towering Striped Crayon Lighthouse ("Hải Đăng Mèowami") on rocky islet at (448, 0, 145)
  const lhGroup = new THREE.Group();
  lhGroup.position.set(448, 0, 145);

  const rockMat = crayonMat('#8a827d', 51, { border: false });
  const lhRockBase = new THREE.Mesh(new THREE.CylinderGeometry(13, 17, 3.2, 10), rockMat);
  lhRockBase.position.y = 1.4;
  addInkOutline(lhRockBase, 30);
  const lhRockB = new THREE.Mesh(new THREE.DodecahedronGeometry(6.2, 0), crayonMat('#736c68', 52, { border: false }));
  lhRockB.position.set(-9.5, 2.0, 4.5);
  const lhRockC = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8, 0), crayonMat('#9b928b', 53, { border: false }));
  lhRockC.position.set(8.5, 1.8, -5.5);
  const lhFoam = new THREE.Mesh(
    new THREE.RingGeometry(16.5, 19.8, 20),
    new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.65, depthWrite: false }),
  );
  lhFoam.rotation.x = -Math.PI / 2;
  lhFoam.position.y = 0.04;

  // 34m red-and-cream striped tower
  const lhTex = createStripedCylinderTexture('#e5322d', '#fbf7ec', 8, 55);
  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 4.5, 34, 14),
    new THREE.MeshToonMaterial({ map: lhTex }),
  );
  lhTower.position.y = 19.5;
  addInkOutline(lhTower, 30);

  const lhPlinth = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 5.2, 2.6, 12), crayonMat('#26221f', 54));
  lhPlinth.position.y = 3.2;

  // Gallery deck at y = 36.5m
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 3.4, 1.1, 14), crayonMat('#ffe14d', 55));
  gallery.position.y = 36.8;
  addInkOutline(gallery, 30);

  const rail = new THREE.Mesh(new THREE.TorusGeometry(3.9, 0.22, 6, 16), crayonMat('#26221f', 56));
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 38.0;

  // Glowing lantern dome
  const lanternGlassMat = new THREE.MeshBasicMaterial({
    color: '#fff494',
    transparent: true,
    opacity: 0.45,
  });
  lanternGlassMat.userData.minOpacity = 0.45;
  lanternGlassMat.userData.maxOpacity = 1.0;
  if (nightGlowList) nightGlowList.push(lanternGlassMat);

  const lanternRoom = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.4, 12), lanternGlassMat);
  lanternRoom.position.y = 39.0;

  const cupola = new THREE.Mesh(new THREE.ConeGeometry(2.9, 3.6, 12), crayonMat('#e5322d', 57));
  cupola.position.y = 42.2;
  addInkOutline(cupola, 30);

  // Rotating translucent golden searchlight beam sweeping the bay
  const searchBeamPivot = new THREE.Group();
  searchBeamPivot.position.set(0, 39.2, 0);
  const beamConeGeo = new THREE.ConeGeometry(16, 138, 16, 1, true);
  beamConeGeo.rotateX(-Math.PI / 2);
  beamConeGeo.translate(0, 0, 69);
  const searchBeamMat = new THREE.MeshBasicMaterial({
    color: '#ffe975',
    transparent: true,
    opacity: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const searchBeam1 = new THREE.Mesh(beamConeGeo, searchBeamMat);
  const searchBeam2 = new THREE.Mesh(beamConeGeo, searchBeamMat);
  searchBeam2.rotation.y = Math.PI;
  searchBeamPivot.add(searchBeam1, searchBeam2);

  const lhBadge = badgeSprite('🚨 HẢI ĐĂNG MÈOWAMI', { bg: '#fff3b0', size: 4.2, fontSize: 32, depthTest: true });
  lhBadge.position.set(0, 48, 0);

  lhGroup.add(lhRockBase, lhRockB, lhRockC, lhFoam, lhPlinth, lhTower, gallery, rail, lanternRoom, cupola, searchBeamPivot, lhBadge);
  targetGroup.add(lhGroup);

  // 3) Two Distant Crayon Islets at (515, 0, 20) and (495, 0, -340)
  const isletSpecs = [
    { x: 515, z: 20, r: 22, seed: 71 },
    { x: 495, z: -340, r: 25, seed: 72 },
  ];
  for (const sp of isletSpecs) {
    const ig = new THREE.Group();
    ig.position.set(sp.x, 0, sp.z);
    const sand = new THREE.Mesh(new THREE.CylinderGeometry(sp.r * 0.85, sp.r, 1.8, 14), crayonMat('#ffe28a', sp.seed, { border: false }));
    sand.position.y = 0.7;
    const grass = new THREE.Mesh(new THREE.CylinderGeometry(sp.r * 0.58, sp.r * 0.72, 1.2, 12), crayonMat('#78c858', sp.seed + 1, { border: false }));
    grass.position.y = 1.9;
    const foam = new THREE.Mesh(
      new THREE.RingGeometry(sp.r - 0.5, sp.r + 3.0, 18),
      new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.6, depthWrite: false }),
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.y = 0.04;

    // Sea stacks beside islet
    const stack1 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 5.2, 16, 7), crayonMat('#8b837d', sp.seed + 2, { border: false }));
    stack1.position.set(-sp.r * 0.75, 7.5, sp.r * 0.45);
    addInkOutline(stack1, 30);
    const stack2 = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 3.8, 11, 6), crayonMat('#736c68', sp.seed + 3, { border: false }));
    stack2.position.set(sp.r * 0.82, 5.2, -sp.r * 0.42);
    addInkOutline(stack2, 30);

    ig.add(sand, grass, foam, stack1, stack2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      palmPlacements.push({
        x: sp.x + Math.cos(a) * (sp.r * 0.36),
        y: 2.3,
        z: sp.z + Math.sin(a) * (sp.r * 0.36),
        scale: (8.8 + (i % 2) * 1.8) / 8.5,
        yaw: a,
      });
    }
    targetGroup.add(ig);
  }

  // Render all 14 outer island palms in 2 InstancedMesh draw calls
  const palmDummy = new THREE.Object3D();
  const palmTrunkInst = new THREE.InstancedMesh(palmGeos.trunkGeo, palmTrunkMat, palmPlacements.length);
  const palmFrondInst = new THREE.InstancedMesh(palmGeos.frondGeo, palmFrondMat, palmPlacements.length);
  palmTrunkInst.frustumCulled = false;
  palmFrondInst.frustumCulled = false;
  palmPlacements.forEach((pp, i) => {
    palmDummy.position.set(pp.x, pp.y, pp.z);
    palmDummy.rotation.set(0, pp.yaw, 0);
    palmDummy.scale.setScalar(pp.scale);
    palmDummy.updateMatrix();
    palmTrunkInst.setMatrixAt(i, palmDummy.matrix);
    palmFrondInst.setMatrixAt(i, palmDummy.matrix);
  });
  palmTrunkInst.instanceMatrix.needsUpdate = true;
  palmFrondInst.instanceMatrix.needsUpdate = true;
  targetGroup.add(palmTrunkInst, palmFrondInst);

  // 4) Distant Bay City Skyline Silhouette across far southern bay (x=230..540, z=740..810)
  const bayLand = new THREE.Mesh(
    new THREE.BoxGeometry(360, 1.4, 95),
    crayonMat('#6ea87e', 81, { border: false }),
  );
  bayLand.position.set(385, 0.3, 778);
  targetGroup.add(bayLand);

  const skyTowers = [];
  const skRand = seededRand(9090);
  const skylineCols = ['#9eb8e2', '#b8a8de', '#e2b2cf', '#8ecbd8', '#c6b4e6'];
  for (let x = 236; x <= 536; x += 16) {
    const z = 746 + skRand() * 58;
    const w = 10 + skRand() * 11;
    const d = 10 + skRand() * 11;
    const h = 28 + skRand() * 56;
    skyTowers.push({ x, z, w, d, h, col: skylineCols[skyTowers.length % skylineCols.length] });
  }

  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towerMat = new THREE.MeshToonMaterial({
    map: crayonTexture('#ffffff', 82, { border: false, repeat: 2 }),
  });
  const towerInst = new THREE.InstancedMesh(towerGeo, towerMat, skyTowers.length);
  towerInst.frustumCulled = false;

  const winGeo = new THREE.PlaneGeometry(1, 1);
  const winMat = new THREE.MeshBasicMaterial({
    color: '#ffe885',
    transparent: true,
    opacity: 0.15,
  });
  winMat.userData.minOpacity = 0.08;
  winMat.userData.maxOpacity = 0.92;
  if (nightGlowList) nightGlowList.push(winMat);
  const winInst = new THREE.InstancedMesh(winGeo, winMat, skyTowers.length * 4);
  winInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const tCol = new THREE.Color();
  let winIdx = 0;
  skyTowers.forEach((tw, i) => {
    dummy.position.set(tw.x, tw.h * 0.5 + 0.8, tw.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(tw.w, tw.h, tw.d);
    dummy.updateMatrix();
    towerInst.setMatrixAt(i, dummy.matrix);
    tCol.set(tw.col);
    towerInst.setColorAt(i, tCol);

    // 4 lit window bands on North face (facing the city across the bay!)
    for (let k = 0; k < 4; k++) {
      const wy = 9 + ((k + 0.6) / 4.2) * (tw.h - 12);
      dummy.position.set(tw.x, wy, tw.z - tw.d * 0.5 - 0.12);
      dummy.rotation.set(0, Math.PI, 0);
      dummy.scale.set(tw.w * 0.66, 2.2, 1);
      dummy.updateMatrix();
      winInst.setMatrixAt(winIdx++, dummy.matrix);
    }
  });
  towerInst.instanceMatrix.needsUpdate = true;
  if (towerInst.instanceColor) towerInst.instanceColor.needsUpdate = true;
  winInst.instanceMatrix.needsUpdate = true;
  targetGroup.add(towerInst, winInst);

  return {
    smokePuffs,
    searchBeamPivot,
    searchBeamMat,
    towerMat,
    skylineTowerCount: skyTowers.length,
    palmGeos,
    palmTrunkMat,
    palmFrondMat,
  };
}

// ============================================================================
// 6. Living Ocean & Sky Wonders
// ============================================================================
function buildLivingWonders(targetGroup, nightGlowList, isMobile) {
  // 1) 6 Gliding Pastel Sailboats cruising gentle routes in outer bay (x=395..535, z=-250..270)
  const boatConfigs = [
    { cx: 425, cz: -195, rx: 22, rz: 42, speed: 0.16, col: '#ff7eb6', sail: '#fbf7ec', phase: 0.2 },
    { cx: 505, cz: -105, rx: 24, rz: 42, speed: -0.14, col: '#4df5ff', sail: '#fff6c4', phase: 1.4 },
    { cx: 425, cz: -45, rx: 20, rz: 36, speed: 0.15, col: '#ffe14d', sail: '#ffffff', phase: 2.6 },
    { cx: 425, cz: 65, rx: 20, rz: 32, speed: -0.15, col: '#7ce8c8', sail: '#ffe8f2', phase: 3.8 },
    { cx: 510, cz: 105, rx: 18, rz: 32, speed: 0.13, col: '#b892ff', sail: '#fbf7ec', phase: 4.7 },
    { cx: 448, cz: 232, rx: 32, rz: 28, speed: -0.14, col: '#ff944d', sail: '#fff8d4', phase: 5.5 },
  ];
  const boatHullGeo = new THREE.BoxGeometry(2.8, 1.3, 7.2);
  const boatBowGeo = new THREE.ConeGeometry(1.5, 2.6, 4);
  boatBowGeo.rotateX(Math.PI / 2);
  boatBowGeo.rotateZ(Math.PI / 4);
  const mastGeo = new THREE.CylinderGeometry(0.14, 0.16, 8.6, 6);
  const sailGeo = new THREE.ConeGeometry(2.8, 7.2, 3);
  sailGeo.scale(0.15, 1, 1);

  const sailboats = boatConfigs.map((bc, idx) => {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(boatHullGeo, crayonMat(bc.col, 100 + idx));
    hull.position.y = 0.45;
    addInkOutline(hull);
    const bow = new THREE.Mesh(boatBowGeo, crayonMat(bc.col, 100 + idx));
    bow.position.set(0, 0.55, 4.8);
    const mast = new THREE.Mesh(mastGeo, crayonMat('#8f5d38', 1));
    mast.position.set(0, 4.8, 0.2);
    const sail = new THREE.Mesh(sailGeo, crayonMat(bc.sail, 110 + idx, { side: THREE.DoubleSide }));
    sail.position.set(0, 5.2, -0.8);
    sail.rotation.y = Math.PI * 0.08;
    addInkOutline(sail, 35);
    g.add(hull, bow, mast, sail);
    disableShadowRec(g);
    targetGroup.add(g);
    return { group: g, ...bc };
  });

  // 2) Leaping Dolphin Pod (3 dolphins at 405, 0, -45) & Breaching Whale (465, 0, 55)
  const dolphinBodyGeo = new THREE.CapsuleGeometry(0.46, 1.75, 4, 8);
  dolphinBodyGeo.rotateX(Math.PI / 2);
  const dolphinFinGeo = new THREE.ConeGeometry(0.32, 0.72, 4);
  const dolphinTailGeo = new THREE.BoxGeometry(1.1, 0.14, 0.55);
  const dolphinMat = crayonMat('#4da6ff', 121, { border: false });
  const dolphinBellyMat = crayonMat('#eefaff', 122, { border: false });
  const rippleGeo = new THREE.RingGeometry(0.95, 1.45, 16);

  const dolphins = [];
  for (let i = 0; i < 3; i++) {
    const dg = new THREE.Group();
    const body = new THREE.Mesh(dolphinBodyGeo, dolphinMat);
    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 1.7), dolphinBellyMat);
    belly.position.y = -0.28;
    const fin = new THREE.Mesh(dolphinFinGeo, dolphinMat);
    fin.position.set(0, 0.56, -0.1);
    fin.rotation.x = -0.35;
    const tail = new THREE.Mesh(dolphinTailGeo, dolphinMat);
    tail.position.set(0, 0.05, -1.38);
    dg.add(body, belly, fin, tail);
    disableShadowRec(dg);

    const rMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ripple = new THREE.Mesh(rippleGeo, rMat);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(405, 0.05, -45);
    targetGroup.add(dg, ripple);

    dolphins.push({
      group: dg,
      ripple,
      rMat,
      phase: i * 2.1,
      orbitR: 6.5 + i * 2.2,
      rippleAge: 99,
      wasAbove: false,
    });
  }

  // Friendly Breaching Crayon Whale at (465, 0, 55)
  const whaleRoot = new THREE.Group();
  const whaleBody = new THREE.Mesh(
    new THREE.CapsuleGeometry(2.3, 7.6, 5, 10),
    crayonMat('#4d80d6', 131, { border: false }),
  );
  whaleBody.rotation.x = Math.PI / 2;
  addInkOutline(whaleBody, 35);
  const whaleBelly = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.4, 7.4),
    crayonMat('#fbf7ec', 132, { border: false }),
  );
  whaleBelly.position.set(0, -1.35, 0.4);
  const whaleFinL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 1.6), crayonMat('#4d80d6', 131, { border: false }));
  whaleFinL.position.set(-2.5, -0.6, 1.4);
  whaleFinL.rotation.z = -0.32;
  const whaleFinR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 1.6), crayonMat('#4d80d6', 131, { border: false }));
  whaleFinR.position.set(2.5, -0.6, 1.4);
  whaleFinR.rotation.z = 0.32;
  const whaleTail = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.4, 2.2), crayonMat('#3d6ac0', 133, { border: false }));
  whaleTail.position.set(0, 0.2, -5.8);
  whaleRoot.add(whaleBody, whaleBelly, whaleFinL, whaleFinR, whaleTail);
  disableShadowRec(whaleRoot);

  const whaleRippleMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const whaleRipple = new THREE.Mesh(new THREE.RingGeometry(2.8, 4.2, 20), whaleRippleMat);
  whaleRipple.rotation.x = -Math.PI / 2;
  whaleRipple.position.set(465, 0.06, 55);

  const whaleSpoutMat = new THREE.MeshBasicMaterial({
    color: '#e8fbff',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const whaleSpout = new THREE.Mesh(new THREE.ConeGeometry(1.8, 5.5, 8), whaleSpoutMat);
  whaleSpout.rotation.x = Math.PI;
  targetGroup.add(whaleRoot, whaleRipple, whaleSpout);

  const whaleState = {
    group: whaleRoot,
    ripple: whaleRipple,
    rMat: whaleRippleMat,
    spout: whaleSpout,
    spoutMat: whaleSpoutMat,
    rippleAge: 99,
    wasAbove: false,
  };

  // 3) 34 Multi-layer Fluffy Crayon Clouds (merged puff geometry = 1 draw call per cloud)
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#fbf7ec' });
  const cSegW = isMobile ? 7 : 9;
  const cSegH = isMobile ? 5 : 7;
  const puffSpecs = [
    [0, 0, 0, 6.2],
    [5.0, -0.6, 0.7, 4.4],
    [-5.0, -0.5, -0.6, 4.4],
    [1.6, 2.2, 0.2, 4.2],
    [-2.4, 1.5, 1.4, 3.4],
  ];
  const cloudGeo = mergeBufferGeos(
    puffSpecs.map(([cx, cy, cz, r]) => {
      const sg = new THREE.SphereGeometry(r, cSegW, cSegH);
      sg.translate(cx, cy, cz);
      return sg;
    }),
  );
  const clouds = [];
  const cRand = seededRand(3434);
  for (let i = 0; i < 34; i++) {
    const cg = new THREE.Mesh(cloudGeo, cloudMat);
    const sc = 0.85 + cRand() * 1.15;
    cg.scale.set(sc * 1.25, sc * 0.9, sc);
    cg.position.set(-720 + (i / 34) * 1440 + (cRand() - 0.5) * 40, 66 + (i % 4) * 16, -680 + ((i * 197) % 1360));
    targetGroup.add(cg);
    clouds.push(cg);
  }

  // 4) 14 Circling Seagulls over beach, pier, islands, and lighthouse
  const gullCenters = [
    [195, -62, 18, 20],
    [198, 42, 20, 22],
    [226, 0, 19, 18],
    [255, -125, 24, 24],
    [298, -18, 22, 26],
    [304, 84, 20, 24],
    [282, 182, 22, 24],
    [324, 186, 21, 20],
    [448, 145, 30, 24],
    [448, 145, 36, 32],
    [448, 145, 42, 18],
    [515, 20, 20, 22],
    [585, -175, 38, 36],
    [495, -340, 24, 25],
  ];
  const seagulls = gullCenters.map(([cx, cz, height, radius], i) => {
    const gull = buildSeagull3D();
    disableShadowRec(gull.group);
    targetGroup.add(gull.group);
    return {
      ...gull,
      angle: i * 0.95,
      radius,
      height,
      cx,
      cz,
      speed: 0.36 + (i % 3) * 0.08,
    };
  });

  // 5) Giant "MÈOWAMI AIRSHIP" Crayon Blimp cruising at y=78m
  const blimpGroup = new THREE.Group();
  blimpGroup.position.set(120, 78, -60);

  const hullGeo = new THREE.SphereGeometry(5.6, 18, 14);
  hullGeo.scale(1, 1, 2.85);
  const blimpHull = new THREE.Mesh(hullGeo, crayonMat('#fbf7ec', 141, { border: false }));

  const hullStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(5.72, 5.72, 18, 16, 1, true),
    crayonMat('#ff7eb6', 142, { border: false, side: THREE.DoubleSide }),
  );
  hullStripe.rotation.x = Math.PI / 2;

  // Tail fins (4 fins)
  const finMat = crayonMat('#ff5d73', 143);
  const vFinGeo = new THREE.BoxGeometry(0.45, 5.4, 5.8);
  const hFinGeo = new THREE.BoxGeometry(5.4, 0.45, 5.8);
  const finTop = new THREE.Mesh(vFinGeo, finMat);
  finTop.position.set(0, 4.4, -12.5);
  addInkOutline(finTop);
  const finBot = new THREE.Mesh(vFinGeo, finMat);
  finBot.position.set(0, -4.2, -12.5);
  addInkOutline(finBot);
  const finL = new THREE.Mesh(hFinGeo, finMat);
  finL.position.set(-4.3, 0, -12.5);
  addInkOutline(finL);
  const finR = new THREE.Mesh(hFinGeo, finMat);
  finR.position.set(4.3, 0, -12.5);
  addInkOutline(finR);

  // Gondola & spinning propellers
  const gondola = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 9.5), crayonMat('#4df5ff', 144));
  gondola.position.set(0, -6.2, 0.5);
  addInkOutline(gondola);

  const propBladeGeo = new THREE.BoxGeometry(2.4, 0.28, 0.12);
  const propMat = crayonMat('#ffe14d', 145);
  const propHubL = new THREE.Group();
  propHubL.position.set(-2.3, -6.2, -2.5);
  const propHubR = new THREE.Group();
  propHubR.position.set(2.3, -6.2, -2.5);
  for (const hub of [propHubL, propHubR]) {
    const b1 = new THREE.Mesh(propBladeGeo, propMat);
    const b2 = new THREE.Mesh(propBladeGeo, propMat);
    b2.rotation.z = Math.PI / 2;
    hub.add(b1, b2);
  }

  // Night light strip along hull
  const blimpGlowMat = new THREE.MeshBasicMaterial({
    color: '#4df5ff',
    transparent: true,
    opacity: 0.35,
  });
  blimpGlowMat.userData.minOpacity = 0.25;
  blimpGlowMat.userData.maxOpacity = 1.0;
  if (nightGlowList) nightGlowList.push(blimpGlowMat);
  const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.55, 19.5), blimpGlowMat);
  lightStrip.position.set(0, -1.6, 0);

  // Two side billboard planes updated by applyFriendFace(faceCanvas)
  const blimpCanvas = document.createElement('canvas');
  blimpCanvas.width = 512;
  blimpCanvas.height = 256;
  const blimpTex = canvasTexture(blimpCanvas);
  blimpTex.colorSpace = THREE.SRGBColorSpace;
  const blimpBoardMat = new THREE.MeshBasicMaterial({ map: blimpTex });

  const paintBlimpCanvas = (faceCanvas = null) => {
    const g = blimpCanvas.getContext('2d');
    g.fillStyle = PAPER_STR;
    g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#ffe14d';
    g.globalAlpha = 0.9;
    g.fillRect(0, 0, 512, 256);
    g.globalAlpha = 1;

    g.strokeStyle = INK_STR;
    g.lineWidth = 8;
    g.strokeRect(6, 6, 500, 244);
    g.strokeStyle = '#ff4fd8';
    g.lineWidth = 8;
    g.strokeRect(16, 16, 480, 224);

    // Starburst frame on left
    const cx = 96;
    const cy = 128;
    g.fillStyle = '#fffdf5';
    g.strokeStyle = INK_STR;
    g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = i % 2 === 0 ? 74 : 60;
      if (i === 0) g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();

    g.save();
    g.beginPath();
    g.arc(cx, cy, 52, 0, Math.PI * 2);
    g.fillStyle = '#ff9ebb';
    g.fill();
    if (faceCanvas) {
      g.clip();
      try {
        g.drawImage(faceCanvas, cx - 52, cy - 52, 104, 104);
      } catch {}
    } else {
      // Cute crayon cat face emblem fallback before photo loads
      g.fillStyle = INK_STR;
      g.font = "bold 54px Pangolin, 'Comic Sans MS', cursive";
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('🐱', cx, cy + 4);
    }
    g.restore();

    g.strokeStyle = INK_STR;
    g.lineWidth = 5;
    g.beginPath();
    g.arc(cx, cy, 52, 0, Math.PI * 2);
    g.stroke();

    g.fillStyle = INK_STR;
    g.font = "bold 36px Pangolin, 'Comic Sans MS', cursive";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('MÈOWAMI AIRSHIP ★', 332, 98, 288);

    g.fillStyle = '#e5322d';
    g.font = "bold 25px Pangolin, 'Comic Sans MS', cursive";
    g.fillText(faceCanvas ? 'ĐẠI SỨ BẦU TRỜI!' : 'CHILL TRÊN TẦNG MÂY!', 332, 160, 288);

    blimpTex.needsUpdate = true;
  };
  paintBlimpCanvas(null);

  const boardGeo = new THREE.PlaneGeometry(16, 6.4);
  const boardR = new THREE.Mesh(boardGeo, blimpBoardMat);
  boardR.position.set(5.85, 0.6, 0);
  boardR.rotation.y = Math.PI / 2;
  const boardL = new THREE.Mesh(boardGeo, blimpBoardMat);
  boardL.position.set(-5.85, 0.6, 0);
  boardL.rotation.y = -Math.PI / 2;

  blimpGroup.add(
    blimpHull, hullStripe, finTop, finBot, finL, finR,
    gondola, propHubL, propHubR, lightStrip, boardR, boardL,
  );
  disableShadowRec(blimpGroup);
  targetGroup.add(blimpGroup);

  // 6) 6 Striped Crayon Hot-Air Balloons drifting above Sunset Hills & the bay (y=44..72m)
  const balloonSpecs = [
    { cx: -255, cz: -85, y: 54, rx: 32, rz: 44, colA: '#ff7eb6', colB: '#fff6c4', phase: 0.0 },
    { cx: -245, cz: 35, y: 64, rx: 28, rz: 36, colA: '#4df5ff', colB: '#ffe14d', phase: 1.1 },
    { cx: -285, cz: -18, y: 48, rx: 24, rz: 38, colA: '#b892ff', colB: '#fbf7ec', phase: 2.3 },
    { cx: 285, cz: -75, y: 58, rx: 36, rz: 48, colA: '#ff944d', colB: '#fff6c4', phase: 3.1 },
    { cx: 365, cz: 55, y: 70, rx: 42, rz: 52, colA: '#7ce8c8', colB: '#ff7eb6', phase: 4.2 },
    { cx: 330, cz: 190, y: 46, rx: 34, rz: 40, colA: '#ffe14d', colB: '#ff5d73', phase: 5.1 },
  ];
  const envGeo = new THREE.SphereGeometry(5.8, 14, 12);
  envGeo.scale(1, 1.24, 1);
  const envNeckGeo = new THREE.CylinderGeometry(2.8, 1.4, 2.4, 10);
  const basketGeo = new THREE.BoxGeometry(2.6, 2.0, 2.6);
  const ropeClusterGeo = mergeBufferGeos(
    [[-1.0, -1.0], [1.0, -1.0], [-1.0, 1.0], [1.0, 1.0]].map(([rx, rz]) => {
      const rg = new THREE.CylinderGeometry(0.08, 0.08, 3.8, 4);
      rg.translate(rx, -1.9, rz);
      return rg;
    }),
  );
  const ropeMat = crayonMat('#7d522d', 1);
  const flameGeo = new THREE.ConeGeometry(0.85, 2.1, 6);
  const flameMat = new THREE.MeshBasicMaterial({
    color: '#ffaa22',
    transparent: true,
    opacity: 0.45,
  });
  flameMat.userData.minOpacity = 0.32;
  flameMat.userData.maxOpacity = 1.0;
  if (nightGlowList) nightGlowList.push(flameMat);

  const balloons = balloonSpecs.map((bs, idx) => {
    const bg = new THREE.Group();
    const stripeTex = createVerticalStripeTexture(bs.colA, bs.colB, 10, 150 + idx);
    const env = new THREE.Mesh(envGeo, new THREE.MeshToonMaterial({ map: stripeTex }));
    env.position.y = 6.2;
    const neck = new THREE.Mesh(envNeckGeo, crayonMat(bs.colA, 160 + idx));
    neck.position.y = -0.2;
    const basket = new THREE.Mesh(basketGeo, crayonMat('#c88b4b', 165 + idx));
    basket.position.y = -4.2;
    addInkOutline(basket);
    const ropes = new THREE.Mesh(ropeClusterGeo, ropeMat);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = -1.65;
    bg.add(env, neck, basket, ropes, flame);
    disableShadowRec(bg);
    bg.position.set(bs.cx, bs.y, bs.cz);
    targetGroup.add(bg);
    return { group: bg, flame, ...bs };
  });

  // 7) Giant Pastel 6-Arc Rainbow Arch spanning across the northern bay / horizon
  const rainbowGroup = new THREE.Group();
  rainbowGroup.position.set(275, -14, -220);
  rainbowGroup.rotation.y = -0.55;
  const rainbowColors = ['#ff8aa8', '#ffb878', '#fff07c', '#8ee898', '#7fd8ff', '#c59cff'];
  const rainbowGeo = mergeBufferGeos(rainbowColors.map((_, i) => new THREE.TorusGeometry(248 + i * 7.2, 3.6, 8, 48, Math.PI)));
  const bandVerts = rainbowGeo.attributes.position.count / rainbowColors.length;
  const bandPaint = new Float32Array(rainbowGeo.attributes.position.count * 3);
  rainbowColors.forEach((col, i) => { const c = new THREE.Color(col); for (let v = i * bandVerts; v < (i + 1) * bandVerts; v++) c.toArray(bandPaint, v * 3); });
  rainbowGeo.setAttribute('color', new THREE.BufferAttribute(bandPaint, 3));
  // V_127: one mesh with painted bands, not six: the rainbow was six draws in most pictures.
  const rainbowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false });
  rainbowGroup.add(new THREE.Mesh(rainbowGeo, rainbowMat));
  rainbowGroup.visible = false;
  targetGroup.add(rainbowGroup);

  // 8) High-Altitude Sky-Jet crossing periodically at y=118m with a contrail ribbon
  const jetGroup = new THREE.Group();
  const jetBody = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 15, 10), crayonMat('#fbf7ec', 171));
  jetBody.rotation.x = Math.PI / 2;
  const jetNose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.2, 10), crayonMat('#ff5d73', 172));
  jetNose.rotation.x = Math.PI / 2;
  jetNose.position.z = 9.5;
  const jetWing = new THREE.Mesh(new THREE.BoxGeometry(16, 0.35, 3.6), crayonMat('#ff5d73', 173));
  jetWing.position.set(0, -0.2, 0.5);
  const jetTail = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 2.8), crayonMat('#4df5ff', 174));
  jetTail.position.set(0, 2.1, -6.2);

  const contrailMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const contrailL = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 145), contrailMat);
  contrailL.rotation.x = -Math.PI / 2;
  contrailL.position.set(-3.2, -0.2, -80);
  const contrailR = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 145), contrailMat);
  contrailR.rotation.x = -Math.PI / 2;
  contrailR.position.set(3.2, -0.2, -80);

  jetGroup.add(jetBody, jetNose, jetWing, jetTail, contrailL, contrailR);
  disableShadowRec(jetGroup);
  jetGroup.position.set(-700, 118, -700);
  targetGroup.add(jetGroup);

  // 9) Elevated Scenic Sky-Monorail ("Tàu Điện Trên Không") centered over x=168 (y=13.5m)
  const monorailGroup = new THREE.Group();
  const beamMat = crayonMat('#ece6d8', 181, { border: false, repeat: 8 });
  const railBeam = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.35, 444), beamMat);
  railBeam.position.set(168, 13.0, 0);
  addInkOutline(railBeam);
  monorailGroup.add(railBeam);

  const trackTopStripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 444), crayonMat('#ffe14d', 182, { border: false }));
  trackTopStripe.position.set(168, 13.75, 0);
  monorailGroup.add(trackTopStripe);

  const monoGlowMat = new THREE.MeshBasicMaterial({
    color: '#4df5ff',
    transparent: true,
    opacity: 0.35,
  });
  monoGlowMat.userData.minOpacity = 0.25;
  monoGlowMat.userData.maxOpacity = 1.0;
  if (nightGlowList) nightGlowList.push(monoGlowMat);

  for (const sx of [-1.45, 1.45]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 444), monoGlowMat);
    strip.position.set(168 + sx, 13.1, 0);
    monorailGroup.add(strip);
  }

  // Portal pillars straddling curbs at x=159.5 & x=176.5, strictly clear of all intersections & props!
  const portalZs = [-206, -168, -130, -92, -60, -30, 30, 60, 92, 130, 168, 206];
  const legGeo = new THREE.BoxGeometry(1.15, 13.4, 1.15);
  const footGeo = new THREE.BoxGeometry(1.85, 0.8, 1.85);
  const crossGeo = new THREE.BoxGeometry(18.2, 1.1, 1.2);
  const legMat = crayonMat('#7ce8c8', 183, { border: false });
  const footMat = crayonMat('#5a555e', 184, { border: false });
  const crossMat = crayonMat('#ff9ebb', 185, { border: false });

  const legInst = new THREE.InstancedMesh(legGeo, legMat, portalZs.length * 2);
  const footInst = new THREE.InstancedMesh(footGeo, footMat, portalZs.length * 2);
  const crossInst = new THREE.InstancedMesh(crossGeo, crossMat, portalZs.length);
  legInst.frustumCulled = false;
  footInst.frustumCulled = false;
  crossInst.frustumCulled = false;

  const mDummy = new THREE.Object3D();
  portalZs.forEach((pz, i) => {
    [159.5, 176.5].forEach((px, j) => {
      const idx = i * 2 + j;
      mDummy.position.set(px, 6.7, pz);
      mDummy.rotation.set(0, 0, 0);
      mDummy.scale.set(1, 1, 1);
      mDummy.updateMatrix();
      legInst.setMatrixAt(idx, mDummy.matrix);

      mDummy.position.set(px, 0.4, pz);
      mDummy.updateMatrix();
      footInst.setMatrixAt(idx, mDummy.matrix);
    });
    mDummy.position.set(168, 12.85, pz);
    mDummy.updateMatrix();
    crossInst.setMatrixAt(i, mDummy.matrix);
  });
  legInst.instanceMatrix.needsUpdate = true;
  footInst.instanceMatrix.needsUpdate = true;
  crossInst.instanceMatrix.needsUpdate = true;
  monorailGroup.add(legInst, footInst, crossInst);

  // Elevated Vietnamese Station Signboard gantry arch high above train clearance at z = -168 & z = +168
  const monoSignMat = new THREE.MeshBasicMaterial({
    map: signTexture('TÀU ĐIỆN TRÊN KHÔNG', '#4df5ff', INK_STR),
  });
  const monoSignSide = crayonMat('#ffe14d', 186);
  const monoSignGeo = new THREE.BoxGeometry(13.2, 2.4, 0.55);
  const gantryPostGeo = new THREE.BoxGeometry(0.65, 6.4, 0.65);
  for (const sz of [-168, 168]) {
    const sign = new THREE.Mesh(monoSignGeo, [monoSignSide, monoSignSide, monoSignSide, monoSignSide, monoSignMat, monoSignMat]);
    sign.position.set(168, 19.2, sz);
    addInkOutline(sign);
    const gpL = new THREE.Mesh(gantryPostGeo, crossMat);
    gpL.position.set(160.2, 16.2, sz);
    const gpR = new THREE.Mesh(gantryPostGeo, crossMat);
    gpR.position.set(175.8, 16.2, sz);
    monorailGroup.add(sign, gpL, gpR);
  }

  // Smooth 3-car pastel crayon monorail train
  const monorailTrain = new THREE.Group();
  monorailTrain.position.set(168, 14.7, 0);
  const carColors = ['#ff7eb6', '#7ce8c8', '#b892ff'];
  const winGlowMat = new THREE.MeshBasicMaterial({
    color: '#fff6b8',
    transparent: true,
    opacity: 0.45,
  });
  winGlowMat.userData.minOpacity = 0.35;
  winGlowMat.userData.maxOpacity = 0.96;
  if (nightGlowList) nightGlowList.push(winGlowMat);

  const monorailCars = [];
  for (let c = 0; c < 3; c++) {
    const cg = new THREE.Group();
    const cz = (1 - c) * 11.4;
    cg.position.set(0, 0, cz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.7, 9.8), crayonMat(carColors[c], 190 + c));
    addInkOutline(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 9.2), crayonMat('#fbf7ec', 193));
    roof.position.y = 1.5;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.4, 9.9), crayonMat('#ffe14d', 194));
    stripe.position.y = -0.35;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.9, 7.6), winGlowMat);
    winBand.position.y = 0.42;
    cg.add(body, roof, stripe, winBand);

    if (c === 0 || c === 2) {
      const nose = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.4, 6), crayonMat(carColors[c], 190 + c));
      nose.rotation.x = c === 0 ? Math.PI / 2 : -Math.PI / 2;
      nose.position.set(0, -0.1, c === 0 ? 6.0 : -6.0);
      cg.add(nose);
    }
    monorailTrain.add(cg);
    monorailCars.push(cg);
  }
  disableShadowRec(monorailGroup);
  disableShadowRec(monorailTrain);
  monorailGroup.add(monorailTrain);
  targetGroup.add(monorailGroup);

  return {
    sailboats,
    dolphins,
    whaleState,
    cloudMat,
    clouds,
    seagulls,
    blimpGroup,
    propHubL,
    propHubR,
    paintBlimpCanvas,
    balloons,
    rainbowGroup,
    rainbowMat,
    rainbowBands: rainbowColors.length,
    jetGroup,
    monorailTrain,
    monorailCars,
    monorailPortalCount: portalZs.length,
  };
}

// ============================================================================
// Main Builder Export
// ============================================================================
export function buildOutsideVista3D({
  scene = null,
  exteriorGroup = null,
  nightGlowList = null,
  isMobile = false,
  reducedMotion = false,
} = {}) {
  const targetGroup = exteriorGroup || scene || new THREE.Group();
  const glowArr = Array.isArray(nightGlowList) ? nightGlowList : null;

  const skyParts = buildSkyAndStars(scene || targetGroup, isMobile);
  const celestial = buildCelestialArc(scene || targetGroup);
  const terrain = buildOceanAndTerrain(targetGroup);
  const mountains = buildMountainsAndWaterfall(targetGroup);
  const arch = buildArchipelago(targetGroup, glowArr);
  const wonders = buildLivingWonders(targetGroup, glowArr, isMobile);

  // Pre-allocated state & scratch objects (ZERO per-frame allocations in update!)
  let currentPhase = 0.14;
  let currentMode = 'day';
  let currentNightFactor = 0;
  let currentRainbowAlpha = 0;
  let lastAppliedTimeKey = '';

  const _dummy = new THREE.Object3D();
  const _lookTarget = new THREE.Vector3();
  const _jetLook = new THREE.Vector3();
  const _colA = new THREE.Color();
  const _colB = new THREE.Color();

  const applyTimeOfDay = (pal = {}, timePhase = currentPhase) => {
    if (typeof timePhase === 'number' && Number.isFinite(timePhase)) {
      currentPhase = ((timePhase % 1) + 1) % 1;
    }
    const mode = pal?.mode || (currentPhase < 0.45 ? 'day' : currentPhase < 0.68 ? 'sunset' : 'night');
    const nf = typeof pal?.nightFactor === 'number' ? pal.nightFactor : (mode === 'night' ? 1 : mode === 'sunset' ? 0.55 : 0);
    currentMode = mode;
    currentNightFactor = clamp(nf, 0, 1);

    const skyTop = pal?.skyTop || (mode === 'night' ? '#161436' : mode === 'sunset' ? '#7b68ee' : '#6bb8f5');
    const skyHor = pal?.skyHorizon || (mode === 'night' ? '#3a2468' : mode === 'sunset' ? '#ff8da1' : '#c9ecff');
    const fogHex = pal?.fog || skyHor;
    skyParts.skyDome.updateGradient(skyTop, skyHor, { mode, fog: fogHex });

    const timeKey = `${mode}|${skyTop}|${skyHor}|${nf.toFixed(2)}`;
    if (timeKey === lastAppliedTimeKey) return;
    lastAppliedTimeKey = timeKey;

    skyParts.skyDome.starMat.opacity = currentNightFactor * 0.9;
    skyParts.starMat2.opacity = currentNightFactor * 0.85;

    // Cloud tint: warm peach at sunset, cool violet-indigo at night, paper cream in day
    if (mode === 'sunset') {
      _colA.set('#fbf7ec').lerp(_colB.set('#ffb899'), 0.82);
    } else if (mode === 'night') {
      _colA.set('#4c437a');
    } else {
      _colA.set('#fbf7ec');
    }
    wonders.cloudMat.color.copy(_colA);

    // Mountain atmospheric depth tinting with time of day
    if (mode === 'sunset') {
      mountains.nearMat.color.set('#6da856');
      mountains.midMat.color.set('#6e7c94');
      mountains.farMat.color.set('#b88cc6');
      mountains.snowMat.color.set('#ffd4c2');
      terrain.oceanSkirtMat.color.set('#287ba8');
      terrain.oceanMat.color.set('#56aad8');
      terrain.shimmerMat.color.set('#ffb36b');
    } else if (mode === 'night') {
      mountains.nearMat.color.set('#2e4b38');
      mountains.midMat.color.set('#293d58');
      mountains.farMat.color.set('#37396e');
      mountains.snowMat.color.set('#98aad8');
      terrain.oceanSkirtMat.color.set('#143c64');
      terrain.oceanMat.color.set('#1d5e8a');
      terrain.shimmerMat.color.set('#cce0ff');
    } else {
      mountains.nearMat.color.set('#78c858');
      mountains.midMat.color.set('#5bb38a');
      mountains.farMat.color.set('#98b6e8');
      mountains.snowMat.color.set('#fbf7ec');
      terrain.oceanSkirtMat.color.set('#ffffff');
      terrain.oceanMat.color.set('#ffffff');
      terrain.shimmerMat.color.set('#fff8d4');
    }

    // Distant skyline tower night tint
    if (mode === 'night') {
      arch.towerMat.color.set('#44406e');
    } else if (mode === 'sunset') {
      arch.towerMat.color.set('#d8b0c8');
    } else {
      arch.towerMat.color.set('#ffffff');
    }

    // Lighthouse golden searchlight sweeps dramatically at sunset & night
    arch.searchBeamMat.opacity = mode === 'night' ? 0.30 : mode === 'sunset' ? 0.22 : 0.03;
  };

  const setRainbowAlpha = (alpha = 0) => {
    const a = clamp(Number(alpha) || 0, 0, 1);
    currentRainbowAlpha = a;
    const vis = a > 0.005;
    wonders.rainbowGroup.visible = vis;
    if (vis) wonders.rainbowMat.opacity = a * 0.62;
  };

  const applyFriendFace = (faceCanvas) => {
    wonders.paintBlimpCanvas(faceCanvas || null);
  };

  // Update celestial positions from currentPhase & camera XZ
  let sunAzimuth = 0.2;
  let moonAzimuth = 0.2;

  const updateCelestials = (camX, camY, camZ, elapsed, animScale) => {
    const p = currentPhase;
    // Sun orbits smoothly: p=0 (East) -> p=0.22 (high overhead) -> p=0.45..0.68 (dramatic West sunset!)
    const sunActive = p < 0.69 && currentMode !== 'night';
    celestial.sunGroup.visible = sunActive;
    if (sunActive) {
      const u = clamp(p / 0.68, 0, 1);
      // Angle from East (0.14 rad) across zenith (PI*0.5) to dramatic low West sunset (PI - 0.10)
      const elev = 0.14 + u * (Math.PI - 0.24);
      const R = 680;
      const sunOffX = Math.cos(elev) * R;
      const sunY = Math.pow(Math.max(0.01, Math.sin(elev)), 1.4) * 380;
      const sunOffZ = -180 + Math.sin(u * Math.PI) * 55;
      celestial.sunGroup.position.set(camX + sunOffX, sunY, camZ + sunOffZ);
      celestial.sunGroup.rotation.y = Math.atan2(-sunOffX, -sunOffZ);
      celestial.sunDisc.rotation.z = elapsed * 0.28 * animScale;
      sunAzimuth = Math.atan2(sunOffZ, sunOffX);

      // Warm sun color shift toward deep orange-coral at sunset
      const sunsetMix = p > 0.42 ? clamp((p - 0.42) / 0.24, 0, 1) : 0;
      _colA.set('#ffd84a').lerp(_colB.set('#ff8844'), sunsetMix);
      celestial.sunCore.material.color.copy(_colA);
      celestial.corona.material.opacity = 0.85 + sunsetMix * 0.15;
    }

    // Moon rises cleanly during sunset (0.45..0.68) and arcs high through night (0.68..1.0)
    const moonActive = p >= 0.46 || currentMode === 'night';
    celestial.moonGroup.visible = moonActive;
    if (moonActive) {
      const mu = p >= 0.46 ? clamp((p - 0.46) / 0.54, 0, 1) : 0.72;
      const elev = 0.16 + mu * (Math.PI - 0.36);
      const R = 670;
      const moonOffX = Math.cos(elev) * R;
      const moonY = Math.sin(elev) * 355;
      const moonOffZ = -130 - Math.sin(mu * Math.PI) * 90;
      celestial.moonGroup.position.set(camX + moonOffX, moonY, camZ + moonOffZ);
      _lookTarget.set(camX, camY, camZ);
      celestial.moonGroup.lookAt(_lookTarget);
      const fadeIn = clamp((p - 0.46) / 0.1, 0, 1);
      celestial.moonMat.opacity = currentMode === 'night' ? 1 : fadeIn;
      celestial.moonHalo.material.opacity = (currentMode === 'night' ? 0.82 : 0.7 * fadeIn);
      moonAzimuth = Math.atan2(moonOffZ, moonOffX);
    }
  };

  const update = (dt = 0.016, elapsed = 0, ctx = {}) => {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    const isReduced = Boolean(reducedMotion || ctx?.reducedMotion);
    const animScale = isReduced ? 0.18 : 1.0;

    if (typeof ctx?.timePhase === 'number' && Number.isFinite(ctx.timePhase)) {
      currentPhase = ((ctx.timePhase % 1) + 1) % 1;
    }
    if (typeof ctx?.rainbowAlpha === 'number') {
      setRainbowAlpha(ctx.rainbowAlpha);
    }

    const camX = ctx?.camera?.position?.x ?? ctx?.camX ?? ctx?.player?.x ?? 0;
    const camY = ctx?.camera?.position?.y ?? ctx?.camY ?? 6;
    const camZ = ctx?.camera?.position?.z ?? ctx?.camZ ?? ctx?.player?.z ?? 0;

    // 1) Camera-tracking sky dome, starfields, shooting stars & celestial arc
    skyParts.skyDome.dome.position.set(camX, 0, camZ);
    skyParts.skyDome.stars.position.set(camX, 0, camZ);
    skyParts.shootingGroup.position.set(camX, 0, camZ);

    if (currentNightFactor > 0.05) {
      const tw1 = isReduced ? 0.92 : 0.84 + 0.16 * Math.sin(elapsed * 1.9);
      const tw2 = isReduced ? 0.88 : 0.78 + 0.22 * Math.cos(elapsed * 2.7);
      skyParts.skyDome.starMat.opacity = currentNightFactor * 0.95 * tw1;
      skyParts.starMat2.opacity = currentNightFactor * 0.92 * tw2;
    }

    // 2 pre-allocated Shooting Stars at night
    const showShooting = currentNightFactor > 0.35 && !isReduced;
    for (let i = 0; i < skyParts.shootingStars.length; i++) {
      const st = skyParts.shootingStars[i];
      if (!showShooting) {
        st.group.visible = false;
        st.active = false;
        continue;
      }
      if (!st.active) {
        st.timer -= safeDt;
        if (st.timer <= 0) {
          st.active = true;
          st.age = 0;
          st.timer = st.cooldown + ((elapsed * 1.3 + i * 3.7) % 4.5);
          st.theta0 = ((elapsed * 0.7 + i * 2.9) % (Math.PI * 2));
          st.phi0 = 0.25 + ((i * 0.14 + (elapsed % 0.18)));
          const R = 790;
          st.p0.set(
            R * Math.sin(st.phi0) * Math.cos(st.theta0),
            R * Math.cos(st.phi0) + 18,
            R * Math.sin(st.phi0) * Math.sin(st.theta0),
          );
          const th1 = st.theta0 + st.dTheta;
          const ph1 = st.phi0 + st.dPhi;
          st.p1.set(
            R * Math.sin(ph1) * Math.cos(th1),
            R * Math.cos(ph1) + 18,
            R * Math.sin(ph1) * Math.sin(th1),
          );
        }
      }
      if (st.active) {
        st.age += safeDt;
        const t = st.age / st.duration;
        if (t >= 1) {
          st.active = false;
          st.group.visible = false;
        } else {
          st.group.visible = true;
          st.group.position.lerpVectors(st.p0, st.p1, t);
          _lookTarget.copy(st.p1);
          st.group.lookAt(_lookTarget);
          const fade = Math.sin(t * Math.PI);
          st.hMat.opacity = fade * currentNightFactor;
          st.tMat.opacity = fade * 0.85 * currentNightFactor;
        }
      }
    }

    updateCelestials(camX, camY, camZ, elapsed, animScale);

    // If exteriorGroup is hidden (player indoors), skip offscreen exterior world updates
    if (exteriorGroup && !exteriorGroup.visible) return;

    // 2) Ocean, multi-layer shore foam, island foam collars & water shimmer reflections
    terrain.ocean.position.y = -0.05 + Math.sin(elapsed * 1.8 * animScale) * 0.06;
    terrain.foamTex.offset.y = -(elapsed * 0.12 * animScale) % 1;

    for (let i = 0; i < terrain.shoreWaveStrips.length; i++) {
      const ws = terrain.shoreWaveStrips[i];
      const wave = Math.sin(elapsed * 2.1 * animScale + ws.phase);
      ws.mesh.position.x = ws.baseX + wave * 0.72;
      ws.mat.opacity = ws.baseOp * (0.65 + 0.35 * (wave * 0.5 + 0.5));
    }

    const collarPulse = Math.sin(elapsed * 2.0 * animScale);
    terrain.collarMat.opacity = 0.45 + 0.25 * (collarPulse * 0.5 + 0.5);
    for (let i = 0; i < terrain.islandFoamStrips.length; i++) {
      const fs = terrain.islandFoamStrips[i];
      if (fs.axis === 'x') fs.mesh.position.x = fs.base + fs.dir * collarPulse * 0.42;
      else fs.mesh.position.z = fs.base + fs.dir * collarPulse * 0.42;
    }

    // Water shimmer bars aligned softly toward East sun/moon azimuth
    const refAz = currentMode === 'night' ? moonAzimuth : sunAzimuth;
    const dirX = Math.max(0.35, Math.abs(Math.cos(refAz)));
    const dirZ = Math.sin(refAz) * 0.55;
    for (let i = 0; i < terrain.shimmerItems.length; i++) {
      const sb = terrain.shimmerItems[i];
      const s = Math.sin(elapsed * sb.speed * animScale + sb.phase);
      const sx = 225 + sb.dist * dirX + s * 3.5;
      const sz = sb.dist * dirZ + sb.lateral + Math.cos(elapsed * 1.1 * animScale + sb.phase) * 2.2;
      _dummy.position.set(sx, 0.045, sz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(sb.baseW * (0.72 + 0.38 * (s * 0.5 + 0.5)), 1, sb.baseD);
      _dummy.updateMatrix();
      terrain.shimmerInst.setMatrixAt(i, _dummy.matrix);
    }
    terrain.shimmerInst.instanceMatrix.needsUpdate = true;

    // 3) Waterfall ("Thác Cầu Vồng") cascade scroll, splash & rising mist
    mountains.cascadeTex.offset.y = (elapsed * 1.35 * animScale) % 1;
    const spCycle = (elapsed * 0.75 * animScale) % 1;
    mountains.splashRing.scale.setScalar(0.85 + spCycle * 1.5);
    mountains.splashRingMat.opacity = 0.72 * (1 - spCycle);
    for (let i = 0; i < mountains.mistPuffs.length; i++) {
      const mp = mountains.mistPuffs[i];
      const t = (elapsed * 0.35 * animScale + mp.phase) % 1;
      mp.mesh.position.set(mp.xOff + t * 4.2, 1.0 + t * 9.5, mp.zOff + Math.sin(elapsed + i) * 1.1);
      mp.mesh.scale.setScalar(0.7 + t * 1.45);
      mp.mat.opacity = Math.sin(t * Math.PI) * 0.45;
    }

    // 4) Volcanic Island smoke rings & Lighthouse rotating searchlight
    for (let i = 0; i < arch.smokePuffs.length; i++) {
      const sp = arch.smokePuffs[i];
      const t = (elapsed * 0.14 * animScale + sp.phase) % 1;
      sp.mesh.position.set(Math.sin(t * 4 + i) * 3.5, 48 + t * 38, Math.cos(t * 3 + i) * 2.8);
      sp.mesh.scale.setScalar(0.8 + t * 2.4);
      sp.mat.opacity = Math.sin(t * Math.PI) * 0.52;
    }
    arch.searchBeamPivot.rotation.y = elapsed * 0.48 * animScale;

    // 5) 6 Gliding Sailboats
    for (let i = 0; i < wonders.sailboats.length; i++) {
      const b = wonders.sailboats[i];
      const ang = elapsed * b.speed * animScale + b.phase;
      const bx = b.cx + Math.cos(ang) * b.rx;
      const bz = b.cz + Math.sin(ang) * b.rz;
      const vx = -Math.sin(ang) * b.rx * b.speed;
      const vz = Math.cos(ang) * b.rz * b.speed;
      b.group.position.set(bx, Math.sin(elapsed * 2.2 * animScale + b.phase) * 0.22, bz);
      b.group.rotation.y = Math.atan2(vx, vz);
      b.group.rotation.z = Math.sin(elapsed * 1.7 * animScale + b.phase) * 0.08;
      b.group.rotation.x = Math.cos(elapsed * 2.1 * animScale + b.phase) * 0.04;
    }

    // 6) Leaping Dolphin Pod (3 dolphins at 405, 0, -45)
    for (let i = 0; i < wonders.dolphins.length; i++) {
      const d = wonders.dolphins[i];
      const ang = elapsed * 0.52 * animScale + d.phase;
      const dx = 405 + Math.cos(ang) * d.orbitR;
      const dz = -45 + Math.sin(ang) * d.orbitR;
      const leapPhase = elapsed * 1.65 * animScale + d.phase;
      const dy = Math.sin(leapPhase) * 3.4 - 0.35;
      const vy = Math.cos(leapPhase) * 3.4 * 1.65;
      const vx = -Math.sin(ang) * d.orbitR * 0.52;
      const vz = Math.cos(ang) * d.orbitR * 0.52;
      const horiz = Math.hypot(vx, vz) || 1;
      d.group.position.set(dx, dy, dz);
      d.group.rotation.y = Math.atan2(vx, vz);
      d.group.rotation.x = -Math.atan2(vy, horiz) * 0.72;

      const isAbove = dy > 0;
      if (isAbove !== d.wasAbove) {
        d.ripple.position.set(dx, 0.05, dz);
        d.rippleAge = 0;
      }
      d.wasAbove = isAbove;
      if (d.rippleAge < 1.4) {
        d.rippleAge += safeDt;
        const rt = d.rippleAge / 1.4;
        d.ripple.scale.setScalar(0.8 + rt * 2.6);
        d.rMat.opacity = (1 - rt) * 0.65;
      } else {
        d.rMat.opacity = 0;
      }
    }

    // 7) Friendly Breaching Crayon Whale at (465, 0, 55)
    {
      const w = wonders.whaleState;
      const cycle = (elapsed * 0.14 * animScale) % 1;
      const ang = elapsed * 0.16 * animScale;
      const wx = 465 + Math.cos(ang) * 14;
      const wz = 55 + Math.sin(ang) * 18;
      // Breaches during cycle 0.25..0.65, cruises just beneath surface otherwise
      let wy = -1.6;
      let pitch = 0;
      let spoutOp = 0;
      if (cycle >= 0.25 && cycle <= 0.65) {
        const u = (cycle - 0.25) / 0.40;
        wy = -1.8 + Math.sin(u * Math.PI) * 8.4;
        pitch = -Math.cos(u * Math.PI) * 0.65;
      } else {
        wy = -1.35 + Math.sin(elapsed * 1.4 * animScale) * 0.55;
        if (cycle > 0.72 && cycle < 0.86) {
          spoutOp = Math.sin(((cycle - 0.72) / 0.14) * Math.PI) * 0.68;
        }
      }
      w.group.position.set(wx, wy, wz);
      w.group.rotation.y = Math.atan2(-Math.sin(ang) * 14, Math.cos(ang) * 18);
      w.group.rotation.x = pitch;

      w.spout.position.set(wx, wy + 4.4, wz);
      w.spoutMat.opacity = spoutOp;
      w.spout.scale.setScalar(0.9 + spoutOp * 0.5);

      const isAbove = wy > 0.2;
      if (isAbove !== w.wasAbove) {
        w.ripple.position.set(wx, 0.06, wz);
        w.rippleAge = 0;
      }
      w.wasAbove = isAbove;
      if (w.rippleAge < 2.2) {
        w.rippleAge += safeDt;
        const rt = w.rippleAge / 2.2;
        w.ripple.scale.setScalar(1.0 + rt * 3.4);
        w.rMat.opacity = (1 - rt) * 0.62;
      } else {
        w.rMat.opacity = 0;
      }
    }

    // 8) 34 Clouds drifting cleanly
    for (let i = 0; i < wonders.clouds.length; i++) {
      const c = wonders.clouds[i];
      c.position.x += safeDt * (1.4 + (i % 3) * 0.35) * animScale;
      if (c.position.x > 780) c.position.x = -780;
    }

    // 9) 14 Circling Seagulls
    for (let i = 0; i < wonders.seagulls.length; i++) {
      const g = wonders.seagulls[i];
      g.angle += safeDt * g.speed * animScale;
      g.group.position.set(
        g.cx + Math.cos(g.angle) * g.radius,
        g.height + Math.sin(elapsed * 2.0 * animScale + g.angle) * 1.2,
        g.cz + Math.sin(g.angle) * g.radius,
      );
      g.group.rotation.y = -g.angle;
      const flap = isReduced ? 0.1 : Math.sin(elapsed * 9.0 + g.angle) * 0.45;
      g.wingL.rotation.z = flap;
      g.wingR.rotation.z = -flap;
    }

    // 10) Giant "MÈOWAMI AIRSHIP" Crayon Blimp cruising at y=78m
    {
      const bAng = elapsed * 0.075 * animScale;
      const bx = Math.sin(bAng) * 235 + 40;
      const bz = Math.sin(bAng * 2) * 145;
      const vx = Math.cos(bAng) * 235 * 0.075;
      const vz = Math.cos(bAng * 2) * 2 * 145 * 0.075;
      wonders.blimpGroup.position.set(bx, 78 + Math.sin(elapsed * 0.9 * animScale) * 2.2, bz);
      wonders.blimpGroup.rotation.y = Math.atan2(vx, vz);
      wonders.blimpGroup.rotation.z = -Math.sin(bAng * 2) * 0.06;
      wonders.propHubL.rotation.z = elapsed * 14 * animScale;
      wonders.propHubR.rotation.z = -elapsed * 14 * animScale;
    }

    // 11) 6 Striped Hot-Air Balloons drifting above Sunset Hills & the bay
    for (let i = 0; i < wonders.balloons.length; i++) {
      const b = wonders.balloons[i];
      const ba = elapsed * 0.11 * animScale + b.phase;
      b.group.position.set(
        b.cx + Math.cos(ba) * b.rx,
        b.y + Math.sin(elapsed * 0.85 * animScale + b.phase) * 2.4,
        b.cz + Math.sin(ba * 0.85) * b.rz,
      );
      b.group.rotation.y = elapsed * 0.14 * animScale + b.phase;
      const fPulse = 0.88 + 0.25 * Math.sin(elapsed * 11 + i);
      b.flame.scale.set(fPulse, 0.85 + 0.3 * Math.cos(elapsed * 9 + i), fPulse);
    }

    // 12) High-Altitude Sky-Jet crossing periodically at y=118m
    {
      const jetCycle = (elapsed * 0.042 * animScale) % 1;
      if (jetCycle < 0.72) {
        const ju = jetCycle / 0.72;
        const jx = -680 + ju * 1440;
        const jz = 520 - ju * 1120;
        wonders.jetGroup.visible = true;
        wonders.jetGroup.position.set(jx, 118, jz);
        _jetLook.set(jx + 144, 118, jz - 112);
        wonders.jetGroup.lookAt(_jetLook);
      } else {
        wonders.jetGroup.visible = false;
      }
    }

    // 13) Elevated Scenic Sky-Monorail 3-car shuttle gliding smoothly along x=168, z=-204..204
    {
      // Smooth harmonic shuttle between -200 and +200 with natural station slowdowns at ends
      const monoZ = Math.sin(elapsed * 0.16 * animScale) * 198;
      wonders.monorailTrain.position.set(168, 14.7, monoZ);
    }
  };

  // Initialize day state cleanly
  applyTimeOfDay({
    mode: 'day',
    skyTop: '#6bb8f5',
    skyHorizon: '#c9ecff',
    fog: '#c8e8ff',
    nightFactor: 0,
  }, 0.14);
  update(0, 0, { camX: 0, camY: 6, camZ: 14, timePhase: 0.14 });

  const getStats = () => ({
    skyDomeRadius: 960,
    starCount: skyParts.totalStarCount,
    shootingStars: skyParts.shootingStars.length,
    sunRays: 12,
    shoreFoamLayers: terrain.shoreWaveStrips.length,
    shimmerBars: terrain.shimmerItems.length,
    mountainPeaks: mountains.mountainPeakCount,
    nearHills: mountains.nearHillCount,
    midPeaks: mountains.midPeakCount,
    farPeaks: mountains.farPeakCount,
    pineTrees: mountains.pineCount,
    waterfalls: 1,
    volcanicIslands: 1,
    lighthouses: 1,
    distantIslets: 2,
    skylineTowers: arch.skylineTowerCount,
    sailboats: wonders.sailboats.length,
    dolphins: wonders.dolphins.length,
    whales: 1,
    clouds: wonders.clouds.length,
    seagulls: wonders.seagulls.length,
    airships: 1,
    hotAirBalloons: wonders.balloons.length,
    rainbowArcs: wonders.rainbowBands,
    rainbowAlpha: currentRainbowAlpha,
    skyJets: 1,
    monorailPortals: wonders.monorailPortalCount,
    monorailCars: wonders.monorailCars.length,
  });

  return {
    skyDome: skyParts.skyDome,
    sunGroup: celestial.sunGroup,
    moonGroup: celestial.moonGroup,
    ocean: terrain.ocean,
    shoreFoam: terrain.shoreFoam,
    clouds: wonders.clouds,
    seagulls: wonders.seagulls,
    update,
    applyTimeOfDay,
    applyFriendFace,
    setRainbowAlpha,
    getStats,
  };
}
