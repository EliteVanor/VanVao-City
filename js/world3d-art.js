// Procedural kid-crayon textures and 3D mesh builders for Mèowami City 3D World.
// Uses Three.js vendored in vendor/three.module.min.js.

import * as THREE from '../vendor/three.module.min.js';
import { NPC_FACE_VARIANTS, pickNpcFaceVariant } from './world3d-logic.js?v=26';
import { FACING_YAW, localDims, bayWallSpans, canopyPosts, NPC_JOBS } from './world3d-city-logic.js?v=26';
import { facadePieces, shade } from './world3d-facade-logic.js?v=26';
import { mergePieces } from './world3d-kit.js?v=26';

export const INK_HEX = 0x26221f;
const INK_STR = '#26221f';
const PAPER_STR = '#fbf7ec';

const texCache = new Map();

/**
 * Every crayon canvas texture goes through here (V_19). Anisotropic filtering keeps roads, sidewalks
 * and facades seen at a slant from smearing into blocky pixels; three.js clamps it to what the GPU allows.
 */
export function canvasTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}
const matCache = new Map();
const geoCache = new Map();
const edgesCache = new WeakMap();
const playerFaceCache = new WeakMap();
const npcPhotoPromises = new Map();
const BADGE_CACHE_MAX = 96;
const badgeCacheOrder = [];
const INK_LINE_MAT = new THREE.LineBasicMaterial({ color: INK_HEX });
INK_LINE_MAT.userData.shared = true;

function seededRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function roundDim(v) {
  return Math.round(v * 1000) / 1000;
}

function getBoxGeo(w, h, d) {
  const rw = roundDim(w), rh = roundDim(h), rd = roundDim(d);
  const key = `box|${rw}|${rh}|${rd}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(rw, rh, rd);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function getCylGeo(rt, rb, h, segs) {
  const r1 = roundDim(rt), r2 = roundDim(rb), rh = roundDim(h);
  const key = `cyl|${r1}|${r2}|${rh}|${segs}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(r1, r2, rh, segs);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function getOpenCylGeo(rt, rb, h, segs = 12) {
  const r1 = roundDim(rt), r2 = roundDim(rb), rh = roundDim(h);
  const key = `ocyl|${r1}|${r2}|${rh}|${segs}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(r1, r2, rh, segs, 1, true);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function getPlaneGeo(w, h) {
  const rw = roundDim(w), rh = roundDim(h);
  const key = `plane|${rw}|${rh}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.PlaneGeometry(rw, rh);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function getRingGeo(inner, outer, segs = 20) {
  const ri = roundDim(inner), ro = roundDim(outer);
  const key = `ring|${ri}|${ro}|${segs}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.RingGeometry(ri, ro, segs);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function getConeGeo(r, h, segs) {
  const rr = roundDim(r), rh = roundDim(h);
  const key = `cone|${rr}|${rh}|${segs}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.ConeGeometry(rr, rh, segs);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function getSphereGeo(r, ws = 10, hs = 8) {
  const rr = roundDim(r);
  const key = `sph|${rr}|${ws}|${hs}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.SphereGeometry(rr, ws, hs);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function getDomeGeo(r, ws = 10, hs = 8, thetaLen = Math.PI * 0.55) {
  const rr = roundDim(r), tl = roundDim(thetaLen);
  const key = `dome|${rr}|${ws}|${hs}|${tl}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.SphereGeometry(rr, ws, hs, 0, Math.PI * 2, 0, tl);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function getWheelGeo(radius, width, segs = 12) {
  const rr = roundDim(radius), rw = roundDim(width);
  const key = `wheel|${rr}|${rw}|${segs}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.CylinderGeometry(rr, rr, rw, segs);
    geo.rotateZ(Math.PI / 2);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

function getTorusGeo(r, tube, rSegs = 8, tSegs = 16) {
  const rr = roundDim(r), rt = roundDim(tube);
  const key = `torus|${rr}|${rt}|${rSegs}|${tSegs}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new THREE.TorusGeometry(rr, rt, rSegs, tSegs);
    geo.userData.shared = true;
    geoCache.set(key, geo);
  }
  return geo;
}

/** Bucket seeds for repeated architectural/prop pieces so GPU textures stay lean. */
function propSeed(seed = 1, buckets = 4) {
  return (Math.abs(Math.trunc(seed)) % buckets) + 1;
}

/** Draw wax-crayon hatching & paper grain onto a 2D canvas. */
function paintCrayonFill(g, w, h, baseColor, seed = 1, { border = true, stripes = 90 } = {}) {
  const rand = seededRand(seed);
  g.fillStyle = PAPER_STR;
  g.fillRect(0, 0, w, h);

  // Base color with slight transparency so paper warmth shows through
  g.fillStyle = baseColor;
  g.globalAlpha = 0.88;
  g.fillRect(0, 0, w, h);

  // Diagonal wax strokes (wrap horizontally & vertically when border=false for seamless tiling / cylinders)
  g.lineCap = 'round';
  const wrapOffsets = border ? [[0, 0]] : [
    [0, 0], [-w, 0], [w, 0], [0, -h], [0, h],
  ];
  for (let i = 0; i < stripes; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 14 + rand() * 34;
    const ang = -0.48 + (rand() - 0.5) * 0.22;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    g.strokeStyle = rand() > 0.45 ? 'rgba(255,253,245,0.26)' : 'rgba(38,34,31,0.09)';
    g.lineWidth = 1.5 + rand() * 2.5;
    for (const [ox, oy] of wrapOffsets) {
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.lineTo(x + ox + dx, y + oy + dy);
      g.stroke();
    }
  }
  g.globalAlpha = 1;

  if (border) {
    g.strokeStyle = INK_STR;
    g.lineWidth = 5;
    g.strokeRect(3, 3, w - 6, h - 6);
  }
}

/** Cached procedural crayon CanvasTexture. */
export function crayonTexture(color, seed = 1, opts = {}) {
  const key = `${color}|${seed}|${opts.border !== false}|${opts.repeat || 1}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  paintCrayonFill(c.getContext('2d'), 128, 128, color, seed, opts);
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) tex.repeat.set(opts.repeat, opts.repeat);
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Building facade texture: crayon wall + wobbly hand-drawn windows + archetype styling. */
export function buildingFacadeTexture(color, accent, style = 'deco', seed = 7, opts = {}) {
  const tintable = !!opts.tintable;
  const wallCol = tintable ? '#ffffff' : color;
  const key = tintable ? `facadeTint|${style}|${seed}` : `facade|${color}|${accent}|${style}|${seed}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const rand = seededRand(seed + 99);

  if (style === 'glass') {
    // Sleek glass skyscraper curtain wall with glossy crayon diagonal sky reflections
    paintCrayonFill(g, 256, 256, wallCol, seed, { border: true, stripes: 90 });
    g.fillStyle = tintable ? '#f5fbff' : '#bfe9ff';
    g.globalAlpha = 0.42;
    g.fillRect(8, 8, 240, 240);
    g.globalAlpha = 1;

    const cols = 4;
    const rows = 5;
    const padX = 12, padY = 14;
    const cellW = (256 - padX * 2) / cols;
    const cellH = (256 - padY * 2) / rows;
    const glassTints = tintable
      ? ['#eef9ff', '#ffffff', '#f3efff', '#fff8d8']
      : ['#9be4ff', '#b8f2eb', '#d2c8ff', '#dff6ff'];

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const wx = padX + col * cellW + 3;
        const wy = padY + r * cellH + 3;
        const ww = cellW - 6;
        const wh = cellH - 6;
        g.fillStyle = rand() > 0.18 ? glassTints[(r + col + seed) % glassTints.length] : '#fff4b8';
        g.fillRect(wx, wy, ww, wh);

        // Diagonal glossy crayon highlight
        g.strokeStyle = 'rgba(255,255,255,0.72)';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(wx + 5, wy + wh - 6);
        g.lineTo(wx + ww - 6, wy + 5);
        g.stroke();

        g.strokeStyle = INK_STR;
        g.lineWidth = 2.5;
        g.strokeRect(wx, wy, ww, wh);
      }
    }

    if (!tintable) {
      g.fillStyle = accent;
      g.globalAlpha = 0.78;
      g.fillRect(6, 8, 244, 12);
      g.fillRect(6, 236, 244, 12);
      g.globalAlpha = 1;
    } else {
      g.strokeStyle = INK_STR;
      g.lineWidth = 2.5;
      g.strokeRect(6, 8, 244, 10);
      g.strokeRect(6, 238, 244, 10);
    }
  } else if (style === 'industrial') {
    // Corrugated pastel warehouse ribs + high clerestory factory windows
    paintCrayonFill(g, 256, 256, wallCol, seed, { border: true, stripes: 110 });
    g.strokeStyle = 'rgba(38,34,31,0.22)';
    g.lineWidth = 2;
    for (let x = 16; x < 244; x += 14) {
      g.beginPath();
      g.moveTo(x, 10);
      g.lineTo(x, 246);
      g.stroke();
    }
    // High warehouse strip windows
    for (let col = 0; col < 4; col++) {
      const wx = 18 + col * 56;
      g.fillStyle = rand() > 0.3 ? '#f2fbff' : '#fff2ba';
      g.fillRect(wx, 28, 44, 34);
      g.strokeStyle = INK_STR;
      g.lineWidth = 3;
      g.strokeRect(wx, 28, 44, 34);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(wx + 22, 28); g.lineTo(wx + 22, 62);
      g.stroke();
    }
    if (!tintable) {
      g.fillStyle = accent;
      g.globalAlpha = 0.85;
      g.fillRect(6, 212, 244, 22);
      g.globalAlpha = 1;
    }
    g.strokeStyle = INK_STR;
    g.lineWidth = 3;
    g.strokeRect(6, 212, 244, 22);
  } else {
    paintCrayonFill(g, 256, 256, wallCol, seed, { border: true, stripes: 140 });

    if (!tintable) {
      g.fillStyle = accent;
      g.globalAlpha = 0.85;
      g.fillRect(6, 12, 244, 16);
      g.fillRect(6, 224, 244, 18);
      g.globalAlpha = 1;
    } else {
      g.fillStyle = 'rgba(255,253,245,0.45)';
      g.fillRect(6, 12, 244, 16);
      g.fillRect(6, 224, 244, 18);
    }
    g.strokeStyle = INK_STR;
    g.lineWidth = 3;
    g.strokeRect(6, 12, 244, 16);

    if (style === 'art_deco') {
      // Art Deco geometric chevron frieze & vertical corner pilasters
      g.strokeStyle = INK_STR;
      g.lineWidth = 2.5;
      g.beginPath();
      for (let x = 14; x < 238; x += 24) {
        g.moveTo(x, 26); g.lineTo(x + 12, 14); g.lineTo(x + 24, 26);
      }
      g.stroke();
      g.fillStyle = tintable ? 'rgba(255,253,245,0.4)' : accent;
      g.globalAlpha = tintable ? 1 : 0.55;
      g.fillRect(8, 30, 12, 192);
      g.fillRect(236, 30, 12, 192);
      g.globalAlpha = 1;
    }

    // Hand-drawn windows
    const cols = style === 'house' ? 2 : 3;
    const rows = style === 'house' ? 2 : 4;
    const padX = 24, padY = 44;
    const cellW = (256 - padX * 2) / cols;
    const cellH = (220 - padY) / rows;

    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const wx = padX + col * cellW + 8 + (rand() - 0.5) * 3;
        const wy = padY + r * cellH + 6 + (rand() - 0.5) * 2;
        const ww = cellW - 18;
        const wh = cellH - 14;
        g.fillStyle = rand() > 0.25 ? (tintable ? '#f0faff' : '#dff4ff') : '#fff6c6';
        g.fillRect(wx, wy, ww, wh);
        g.strokeStyle = INK_STR;
        g.lineWidth = 3;
        g.strokeRect(wx, wy, ww, wh);
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh);
        g.moveTo(wx, wy + wh / 2); g.lineTo(wx + ww, wy + wh / 2);
        g.stroke();
      }
    }

    // Kid-crayon graffiti murals on the lower facade!
    if (style === 'graffiti') {
      const colors = ['#ff4fd8', '#ffe14d', '#4df5ff', '#7cff6b', '#ff5d73'];
      for (let k = 0; k < 7; k++) {
        g.fillStyle = colors[(k + seed) % colors.length];
        g.globalAlpha = 0.72;
        g.beginPath();
        g.arc(36 + rand() * 184, 150 + rand() * 72, 12 + rand() * 20, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      g.strokeStyle = INK_STR;
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(26, 206); g.lineTo(68, 178); g.lineTo(106, 210); g.lineTo(156, 174); g.lineTo(222, 208);
      g.stroke();
    }
  }

  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Cached procedural crayon street-art mural texture (6 joyful compositions, ZERO logos/text!). */
export function muralTexture(seed = 1) {
  const bucket = propSeed(seed, 6);
  const key = `mural|${bucket}`;
  if (texCache.has(key)) return texCache.get(key);

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const bgs = ['#fff4d2', '#d9f8ff', '#ffe0f2', '#e4ffde', '#ece0ff', '#ffe9d6'];
  paintCrayonFill(g, 256, 256, bgs[bucket - 1], bucket * 13 + 7, { border: true, stripes: 120 });

  const drawStar = (cx, cy, r, col) => {
    g.fillStyle = col;
    g.strokeStyle = INK_STR;
    g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.stroke();
  };

  if (bucket === 1) {
    // Smiling crayon cat with neon pastel shades & stars
    g.fillStyle = '#4df5ff';
    g.beginPath(); g.arc(128, 138, 86, 0, Math.PI * 2); g.fill();
    // Cat ears
    g.fillStyle = '#ff944d';
    g.strokeStyle = INK_STR;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(64, 108); g.lineTo(74, 48); g.lineTo(116, 86);
    g.moveTo(192, 108); g.lineTo(182, 48); g.lineTo(140, 86);
    g.fill(); g.stroke();
    // Cat face
    g.beginPath(); g.arc(128, 144, 66, 0, Math.PI * 2); g.fill(); g.stroke();
    // Sunglasses
    g.fillStyle = '#ff4fd8';
    g.fillRect(78, 120, 44, 28);
    g.fillStyle = '#ffe14d';
    g.fillRect(134, 120, 44, 28);
    g.strokeRect(78, 120, 44, 28);
    g.strokeRect(134, 120, 44, 28);
    g.beginPath(); g.moveTo(122, 132); g.lineTo(134, 132); g.stroke();
    // Smile & whiskers
    g.beginPath();
    g.arc(116, 168, 12, 0.1 * Math.PI, 0.9 * Math.PI);
    g.arc(140, 168, 12, 0.1 * Math.PI, 0.9 * Math.PI);
    g.stroke();
    drawStar(44, 52, 22, '#ffe14d');
    drawStar(212, 206, 20, '#ff4fd8');
  } else if (bucket === 2) {
    // Tropical rainbow waves & sunset orb
    g.fillStyle = '#ff7eb6';
    g.strokeStyle = INK_STR;
    g.lineWidth = 5;
    g.beginPath(); g.arc(128, 104, 62, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#ffe14d';
    g.fillRect(66, 98, 124, 14);
    g.fillRect(76, 120, 104, 12);
    const waveCols = ['#4df5ff', '#4da6ff', '#7ce8c8'];
    waveCols.forEach((col, wi) => {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(8, 152 + wi * 30);
      for (let x = 8; x <= 248; x += 40) {
        g.quadraticCurveTo(x + 20, 124 + wi * 30, x + 40, 152 + wi * 30);
      }
      g.lineTo(248, 248); g.lineTo(8, 248); g.closePath();
      g.fill(); g.stroke();
    });
    drawStar(48, 48, 18, '#ffe14d');
    drawStar(210, 56, 16, '#7cff6b');
  } else if (bucket === 3) {
    // Rainbow lightning bolts & floating pastel clouds
    const stripes = ['#ff5d73', '#ffb36b', '#ffe14d', '#7cff6b', '#4df5ff', '#b892ff'];
    stripes.forEach((col, i) => {
      g.strokeStyle = col;
      g.lineWidth = 18;
      g.beginPath();
      g.arc(128, 210, 146 - i * 16, Math.PI, 0);
      g.stroke();
    });
    // Lightning bolt
    g.fillStyle = '#ffe14d';
    g.strokeStyle = INK_STR;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(148, 34); g.lineTo(96, 126); g.lineTo(132, 126);
    g.lineTo(106, 218); g.lineTo(174, 110); g.lineTo(136, 110);
    g.closePath();
    g.fill(); g.stroke();
    drawStar(54, 186, 20, '#ff4fd8');
    drawStar(204, 178, 22, '#4df5ff');
  } else if (bucket === 4) {
    // Giant smiling crayon boba cup with floating pearls & hearts
    g.fillStyle = '#ff9ebb';
    g.strokeStyle = INK_STR;
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(74, 88); g.lineTo(182, 88); g.lineTo(166, 224); g.lineTo(90, 224);
    g.closePath();
    g.fill(); g.stroke();
    // Straw
    g.fillStyle = '#4df5ff';
    g.fillRect(118, 26, 22, 66);
    g.strokeRect(118, 26, 22, 66);
    // Lid
    g.fillStyle = '#ffe14d';
    g.fillRect(66, 76, 124, 18);
    g.strokeRect(66, 76, 124, 18);
    // Pearls
    g.fillStyle = INK_STR;
    for (const [px, py] of [[104, 204], [128, 208], [152, 202], [116, 188], [142, 186]]) {
      g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2); g.fill();
    }
    // Cute eyes & smile
    g.beginPath(); g.arc(108, 134, 6, 0, Math.PI * 2); g.arc(148, 134, 6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(128, 146, 14, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    drawStar(42, 92, 18, '#ffe14d');
    drawStar(214, 118, 20, '#7cff6b');
  } else if (bucket === 5) {
    // Pastel music wave boombox doodle & colorful equalizer bars
    const eqCols = ['#ff4fd8', '#4df5ff', '#ffe14d', '#7cff6b', '#ff944d', '#b892ff'];
    for (let i = 0; i < 6; i++) {
      const h = 44 + ((i * 37) % 90);
      g.fillStyle = eqCols[i];
      g.strokeStyle = INK_STR;
      g.lineWidth = 4;
      g.fillRect(22 + i * 36, 228 - h, 28, h);
      g.strokeRect(22 + i * 36, 228 - h, 28, h);
    }
    // Floating musical notes
    g.fillStyle = '#ff5d73';
    g.strokeStyle = INK_STR;
    g.lineWidth = 6;
    for (const [nx, ny] of [[78, 86], [174, 72]]) {
      g.beginPath(); g.arc(nx, ny, 16, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(nx + 14, ny); g.lineTo(nx + 14, ny - 46); g.lineTo(nx + 38, ny - 36); g.stroke();
    }
    drawStar(128, 70, 22, '#ffe14d');
  } else {
    // Whimsical crayon space cat rocket & pastel ringed planet
    g.fillStyle = '#b892ff';
    g.strokeStyle = INK_STR;
    g.lineWidth = 5;
    g.beginPath(); g.arc(182, 82, 34, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = '#ffe14d';
    g.lineWidth = 8;
    g.beginPath(); g.ellipse(182, 84, 58, 16, -0.35, 0, Math.PI * 2); g.stroke();
    // Rocket body
    g.save();
    g.translate(106, 146);
    g.rotate(-0.55);
    g.fillStyle = '#ff5d73';
    g.strokeStyle = INK_STR;
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, -68); g.lineTo(30, -20); g.lineTo(30, 44); g.lineTo(-30, 44); g.lineTo(-30, -20);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#4df5ff';
    g.beginPath(); g.arc(0, -4, 16, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#ffe14d';
    g.beginPath(); g.moveTo(-18, 44); g.lineTo(0, 82); g.lineTo(18, 44); g.closePath(); g.fill(); g.stroke();
    g.restore();
    drawStar(50, 56, 18, '#ffe14d');
    drawStar(206, 198, 22, '#4df5ff');
  }

  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Cached striped crayon awning texture for shophouses, kiosks & café umbrellas. */
function stripedAwningTexture(colorA = '#ff7eb6', colorB = '#fffdf5', seed = 1) {
  const s = propSeed(seed, 3);
  const key = `awning|${colorA}|${colorB}|${s}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  paintCrayonFill(g, 128, 128, colorB, s * 5, { border: false, stripes: 40 });
  const stripeW = 16;
  for (let x = 0; x < 128; x += stripeW * 2) {
    g.fillStyle = colorA;
    g.globalAlpha = 0.9;
    g.fillRect(x, 0, stripeW, 128);
  }
  g.globalAlpha = 1;
  g.strokeStyle = INK_STR;
  g.lineWidth = 4;
  g.strokeRect(2, 2, 124, 124);
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Cached vertical neon blade sign texture for Art Deco / downtown facades (64x128). */
function verticalSignTexture(text, bg = '#241c3b', fg = '#fffdf5', neon = '#4df5ff') {
  const key = `vsign|${text}|${bg}|${fg}|${neon}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  paintCrayonFill(g, 64, 128, bg, text.length * 11 + 5, { border: true, stripes: 32 });

  g.strokeStyle = neon;
  g.lineWidth = 3.5;
  g.strokeRect(6, 6, 52, 116);

  const clean = String(text || 'MEO').trim().toUpperCase();
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  const chars = [...clean.replace(/\s+/g, '')].slice(0, 8);
  const step = 102 / Math.max(chars.length, 1);
  const fontSize = Math.min(18, Math.max(11, Math.floor(step * 0.85)));
  g.font = `bold ${fontSize}px Pangolin, 'Comic Sans MS', cursive`;
  chars.forEach((ch, i) => {
    g.fillText(ch, 32, 14 + step * (i + 0.5), 44);
  });

  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

const FRIEND_BILLBOARD_SPECS = {
  'crayon-mart': { title: 'SIÊU SAO BÚT SÁP ★', sub: 'VĂN NGU ĐẠI SỨ MÈOWAMI', bg: '#ffe14d', fg: '#26221f', accent: '#ff5d73' },
  'cinema-6d': { title: 'PHIM 6D MÈOWAMI ★', sub: 'BOM TẤN HÈ NÀY!', bg: '#271e4c', fg: '#4df5ff', accent: '#ff4fd8' },
  'ocean-mall': { title: 'BIỂN VÀNG CHILL ★', sub: 'CHECK-IN MÈOGRAM!', bg: '#4da6ff', fg: '#fffdf5', accent: '#ffe14d' },
  'night-market-mall': { title: 'CHỢ ĐÊM ĐÈN LỒNG ★', sub: 'TRÀ SỮA & PHỞ 24H', bg: '#ff7eb6', fg: '#fffdf5', accent: '#ffe14d' },
  'stadium-gate': { title: 'SIÊU TIỀN ĐẠO ★', sub: 'SÚT BÓNG +💵 50!', bg: '#7ce8c8', fg: '#26221f', accent: '#ff5d73' },
};

/** Paint the player's own 2D face photo onto signature Mèowami City rooftop billboards! */
export function applyFriendBillboardFace(slots = [], faceCanvas = null) {
  if (!faceCanvas || !Array.isArray(slots) || !slots.length) return;
  slots.forEach((slot, idx) => {
    if (!slot?.mat || !slot?.spec) return;
    const sp = slot.spec;
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d');
    paintCrayonFill(g, 512, 256, sp.bg, (idx + 1) * 31, { border: true, stripes: 95 });

    g.strokeStyle = sp.accent;
    g.lineWidth = 9;
    g.strokeRect(14, 14, 484, 228);

    // Yellow starburst frame behind portrait on left
    const cx = 98;
    const cy = 128;
    g.fillStyle = '#fffdf5';
    g.strokeStyle = INK_STR;
    g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = i % 2 === 0 ? 80 : 66;
      if (i === 0) g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();

    // Circular friend face portrait
    g.save();
    g.beginPath();
    g.arc(cx, cy, 58, 0, Math.PI * 2);
    g.fillStyle = '#f2c29b';
    g.fill();
    g.clip();
    try {
      g.drawImage(faceCanvas, cx - 58, cy - 58, 116, 116);
    } catch {}
    g.restore();

    g.strokeStyle = INK_STR;
    g.lineWidth = 5.5;
    g.beginPath();
    g.arc(cx, cy, 58, 0, Math.PI * 2);
    g.stroke();

    // Vietnamese headline & slogan on right
    g.fillStyle = sp.fg;
    g.font = "bold 35px Pangolin, 'Comic Sans MS', cursive";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(sp.title, 330, 96, 286);

    g.fillStyle = sp.accent;
    g.font = "bold 24px Pangolin, 'Comic Sans MS', cursive";
    g.fillText(sp.sub, 330, 162, 286);

    if (slot.customTex) slot.customTex.dispose();
    const tex = canvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.shared = true;
    slot.customTex = tex;
    slot.mat.map = tex;
    slot.mat.needsUpdate = true;
  });
}

/** Cached Mèowami neon rooftop billboard texture (100% original Mèowami artwork). */
function billboardTexture(seed = 1) {
  const bucket = propSeed(seed, 6);
  const key = `billboard|${bucket}`;
  if (texCache.has(key)) return texCache.get(key);

  const specs = [
    { title: 'TRÀ SỮA MÈO ★', sub: 'NGON XỈU 24H', bg: '#ff7eb6', fg: '#fffdf5', accent: '#ffe14d' },
    { title: 'MÈOWAMI NIGHT', sub: 'PHỐ SÁP RỰC RỠ', bg: '#271e4c', fg: '#4df5ff', accent: '#ff4fd8' },
    { title: 'SÁP MÀU VIP', sub: 'VẼ CẢ THÀNH PHỐ', bg: '#ffe14d', fg: '#26221f', accent: '#ff5d73' },
    { title: 'PHỞ BÉO 24H', sub: 'NÓNG HỔI THƠM LỪNG', bg: '#ff944d', fg: '#fffdf5', accent: '#ffe14d' },
    { title: 'MEO AIR SKY', sub: 'BAY KHẮP ĐẢO MÈO', bg: '#4da6ff', fg: '#fffdf5', accent: '#ffe14d' },
    { title: 'BÁNH KEM MEO', sub: 'NGỌT NGÀO MỖI NGÀY', bg: '#7ce8c8', fg: '#26221f', accent: '#ff7eb6' },
  ];
  const sp = specs[bucket - 1];
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  paintCrayonFill(g, 512, 256, sp.bg, bucket * 23, { border: true, stripes: 110 });

  g.strokeStyle = sp.accent;
  g.lineWidth = 10;
  g.strokeRect(16, 16, 480, 224);

  g.fillStyle = sp.fg;
  g.font = "bold 54px Pangolin, 'Comic Sans MS', cursive";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(sp.title, 256, 102, 448);

  g.fillStyle = sp.accent;
  g.font = "bold 32px Pangolin, 'Comic Sans MS', cursive";
  g.fillText(sp.sub, 256, 174, 448);

  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Cached checkered crayon tile floor texture (bakery & café interiors). */
function checkerFloorTexture(colorA = '#ffd9e8', colorB = '#fff9ef', seed = 1) {
  const key = `checker|${colorA}|${colorB}|${seed}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  paintCrayonFill(g, 128, 128, colorB, seed, { border: false, stripes: 35 });
  g.fillStyle = colorA;
  g.globalAlpha = 0.88;
  g.fillRect(0, 0, 64, 64);
  g.fillRect(64, 64, 64, 64);
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(38,34,31,0.22)';
  g.lineWidth = 2;
  g.strokeRect(0, 0, 64, 64);
  g.strokeRect(64, 64, 64, 64);
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Cached pastel crayon cinema movie screen texture (astronaut cat + rainbow comet!). */
function cinemaScreenTexture() {
  const key = 'cinemaScreen|1';
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  paintCrayonFill(g, 512, 256, '#1f2354', 42, { border: true, stripes: 70 });

  // Twinkling pastel stars
  const rand = seededRand(88);
  const starCols = ['#ffe14d', '#4df5ff', '#ff7eb6', '#fffdf5'];
  for (let i = 0; i < 36; i++) {
    g.fillStyle = starCols[i % starCols.length];
    g.beginPath();
    g.arc(24 + rand() * 464, 22 + rand() * 168, 2.5 + rand() * 4, 0, Math.PI * 2);
    g.fill();
  }

  // Rainbow comet arc
  const rCols = ['#ff5d73', '#ffe14d', '#7cff6b', '#4df5ff'];
  rCols.forEach((col, i) => {
    g.strokeStyle = col;
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(46, 178 + i * 7);
    g.quadraticCurveTo(220, 60 + i * 7, 378, 108 + i * 5);
    g.stroke();
  });

  // Crescent moon
  g.fillStyle = '#ffe14d';
  g.beginPath(); g.arc(108, 86, 36, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1f2354';
  g.beginPath(); g.arc(124, 78, 30, 0, Math.PI * 2); g.fill();

  // Smiling crayon cat astronaut head on right
  g.fillStyle = '#ffd84a';
  g.strokeStyle = INK_STR;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(348, 88); g.lineTo(356, 46); g.lineTo(384, 74);
  g.moveTo(426, 88); g.lineTo(418, 46); g.lineTo(390, 74);
  g.fill(); g.stroke();
  g.beginPath(); g.arc(387, 114, 42, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = INK_STR;
  g.beginPath(); g.arc(372, 108, 5, 0, Math.PI * 2); g.arc(402, 108, 5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(387, 120, 12, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
  // Glass helmet ring
  g.strokeStyle = '#4df5ff';
  g.lineWidth = 5;
  g.beginPath(); g.arc(387, 110, 54, 0, Math.PI * 2); g.stroke();

  g.fillStyle = '#fffdf5';
  g.font = "bold 36px Pangolin, 'Comic Sans MS', cursive";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('★ PHIM MÈO 6D ★', 240, 214);

  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Cached glowing neon soundwave wall-art texture for music studio interior. */
function soundwaveTexture() {
  const key = 'soundwave|1';
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d');
  paintCrayonFill(g, 512, 160, '#1e1638', 19, { border: true, stripes: 45 });
  const cols = ['#ff4fd8', '#4df5ff', '#ffe14d', '#7cff6b', '#b892ff'];
  const heights = [26, 54, 92, 68, 114, 82, 46, 104, 122, 76, 58, 112, 94, 62, 88, 42, 74, 34];
  heights.forEach((h, i) => {
    g.fillStyle = cols[i % cols.length];
    g.fillRect(22 + i * 26, (160 - h) / 2, 18, h);
    g.strokeStyle = INK_STR;
    g.lineWidth = 2;
    g.strokeRect(22 + i * 26, (160 - h) / 2, 18, h);
  });
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Cached adorable golden smiling crayon cat face texture for buildGoldenCat3D. */
function catFaceTexture() {
  const key = 'goldenCatFace|1';
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  paintCrayonFill(g, 128, 128, '#ffe05c', 33, { border: true, stripes: 40 });
  // Sparkling eyes
  g.fillStyle = INK_STR;
  g.beginPath(); g.arc(42, 52, 9, 0, Math.PI * 2); g.arc(86, 52, 9, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(45, 49, 3.5, 0, Math.PI * 2); g.arc(89, 49, 3.5, 0, Math.PI * 2); g.fill();
  // Rosy cheeks
  g.fillStyle = 'rgba(255,110,150,0.55)';
  g.beginPath(); g.arc(24, 68, 10, 0, Math.PI * 2); g.arc(104, 68, 10, 0, Math.PI * 2); g.fill();
  // Cute pink nose & :3 cat smile
  g.fillStyle = '#ff7eb6';
  g.beginPath(); g.moveTo(58, 64); g.lineTo(70, 64); g.lineTo(64, 72); g.closePath(); g.fill();
  g.strokeStyle = INK_STR;
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(54, 78, 10, 0.1 * Math.PI, 0.9 * Math.PI);
  g.arc(74, 78, 10, 0.1 * Math.PI, 0.9 * Math.PI);
  g.stroke();
  // Whiskers
  g.lineWidth = 3.5;
  for (const wy of [64, 74]) {
    g.beginPath(); g.moveTo(12, wy - 2); g.lineTo(34, wy + 2); g.stroke();
    g.beginPath(); g.moveTo(116, wy - 2); g.lineTo(94, wy + 2); g.stroke();
  }
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Cached pastel neon racing-stripe deck texture for buildHoverSkate3D. */
function hoverDeckTexture() {
  const key = 'hoverDeck|1';
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  paintCrayonFill(g, 128, 256, '#ff4fd8', 51, { border: true, stripes: 55 });
  g.fillStyle = '#ffe14d';
  g.fillRect(42, 8, 44, 240);
  g.fillStyle = '#4df5ff';
  g.fillRect(54, 8, 20, 240);
  g.strokeStyle = INK_STR;
  g.lineWidth = 4;
  g.strokeRect(42, 8, 44, 240);
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

/** Hand-lettered crayon rooftop / storefront sign texture. */
export function signTexture(text, bg = '#ffe14d', fg = '#26221f') {
  const key = `sign|${text}|${bg}|${fg}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  paintCrayonFill(g, 256, 64, bg, text.length * 17 + 3, { border: true, stripes: 55 });
  g.fillStyle = fg;
  g.font = "bold 23px Pangolin, 'Comic Sans MS', cursive";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 33, 235);
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(key, tex);
  return tex;
}

function touchBadgeLru(texKey) {
  const idx = badgeCacheOrder.indexOf(texKey);
  if (idx >= 0) badgeCacheOrder.splice(idx, 1);
  badgeCacheOrder.push(texKey);
  while (badgeCacheOrder.length > BADGE_CACHE_MAX) {
    const oldKey = badgeCacheOrder.shift();
    const oldTex = texCache.get(oldKey);
    if (oldTex) {
      oldTex.dispose();
      texCache.delete(oldKey);
    }
    for (const dt of [true, false]) {
      const mKey = `smat|${oldKey}|${dt}`;
      const oldMat = matCache.get(mKey);
      if (oldMat) {
        oldMat.dispose();
        matCache.delete(mKey);
      }
    }
  }
}

/** Floating sprite badge (for emojis, speech bubbles, landmarks), bounded by 96-entry LRU. */
export function badgeSprite(text, { bg = '#fff7d6', size = 2.4, fontSize = 58, depthTest = false } = {}) {
  const texKey = `badge|${text}|${bg}|${fontSize}`;
  let tex = texCache.get(texKey);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 128);

    // Wobbly pill bubble
    g.fillStyle = bg;
    g.strokeStyle = INK_STR;
    g.lineWidth = 7;
    g.beginPath();
    if (typeof g.roundRect === 'function') {
      g.roundRect(14, 16, 228, 96, 36);
    } else {
      g.rect(14, 16, 228, 96);
    }
    g.fill();
    g.stroke();

    g.fillStyle = INK_STR;
    g.font = `bold ${fontSize}px Pangolin, 'Comic Sans MS', cursive`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 66, 206);

    tex = canvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.shared = true;
    texCache.set(texKey, tex);
  }
  const matKey = `smat|${texKey}|${depthTest}`;
  let mat = matCache.get(matKey);
  if (!mat) {
    mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest });
    mat.userData.shared = true;
    matCache.set(matKey, mat);
  }
  touchBadgeLru(texKey);
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size * 2, size, 1);
  return sprite;
}

/** Add crisp kid-crayon ink outline edges to a mesh (reusing cached EdgesGeometry & shared ink mat). */
export function addInkOutline(mesh, threshold = 24) {
  let perGeo = edgesCache.get(mesh.geometry);
  if (!perGeo) {
    perGeo = new Map();
    edgesCache.set(mesh.geometry, perGeo);
  }
  let edges = perGeo.get(threshold);
  if (!edges) {
    edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
    edges.userData.shared = true;
    perGeo.set(threshold, edges);
  }
  const line = new THREE.LineSegments(edges, INK_LINE_MAT);
  line.userData.ink = true;
  mesh.add(line);
  return mesh;
}

export function crayonMat(color, seed = 1, extra = {}) {
  const border = extra.border !== false;
  const repeat = extra.repeat || 1;
  const transparent = !!extra.transparent;
  const opacity = extra.opacity ?? 1;
  const side = extra.side ?? THREE.FrontSide;
  const depthWrite = extra.depthWrite !== false;

  const canCache = !extra.map && !extra.emissive && !extra.alphaMap;
  const key = `cmat|${color}|${seed}|${border}|${repeat}|${transparent}|${opacity}|${side}|${depthWrite}`;
  if (canCache && matCache.has(key)) return matCache.get(key);

  const matOpts = {
    map: crayonTexture(color, seed, { border, repeat }),
    transparent,
    opacity,
    side,
    depthWrite,
  };
  if (extra.color !== undefined) matOpts.color = extra.color;
  const mat = new THREE.MeshToonMaterial(matOpts);
  if (canCache) {
    mat.userData.shared = true;
    matCache.set(key, mat);
  }
  return mat;
}

function getGlassMat(color = '#bfe9ff', opacity = 0.42) {
  const key = `glass|${color}|${opacity}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshToonMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    mat.userData.shared = true;
    matCache.set(key, mat);
  }
  return mat;
}

function getBasicMat(color, opts = {}) {
  const transparent = !!opts.transparent;
  const opacity = opts.opacity ?? 1;
  const side = opts.side ?? THREE.FrontSide;
  const depthWrite = opts.depthWrite !== false;
  const key = `basic|${color}|${transparent}|${opacity}|${side}|${depthWrite}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color, transparent, opacity, side, depthWrite });
    mat.userData.shared = true;
    matCache.set(key, mat);
  }
  return mat;
}

/** Shared exterior/toy neon glow material with configurable day/night opacity bounds. */
function getNightGlowMat(color, glowList = null, optsOrOpacity = 0.35) {
  const isObj = optsOrOpacity && typeof optsOrOpacity === 'object';
  const baseOpacity = isObj ? (optsOrOpacity.opacity ?? 0.35) : (Number(optsOrOpacity) || 0.35);
  const minOpacity = isObj ? (optsOrOpacity.minOpacity ?? 0.25) : 0.25;
  const maxOpacity = isObj ? (optsOrOpacity.maxOpacity ?? 1.0) : 1.0;
  const key = `nglow|${color}|${minOpacity}|${maxOpacity}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: baseOpacity });
    mat.userData.minOpacity = minOpacity;
    mat.userData.maxOpacity = maxOpacity;
    mat.userData.shared = true;
    matCache.set(key, mat);
  }
  if (glowList && !glowList.includes(mat)) glowList.push(mat);
  return mat;
}

/** Cached sign MeshBasicMaterial helper. */
function getSignMat(text, bg = '#ffe14d', fg = '#26221f') {
  const key = `signMat|${text}|${bg}|${fg}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ map: signTexture(text, bg, fg) });
    mat.userData.shared = true;
    matCache.set(key, mat);
  }
  return mat;
}

/** Cached striped awning material helper. */
function getAwningMat(colorA = '#ff7eb6', colorB = '#fffdf5', seed = 1) {
  const s = propSeed(seed, 3);
  const key = `awningMat|${colorA}|${colorB}|${s}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshToonMaterial({ map: stripedAwningTexture(colorA, colorB, s) });
    mat.userData.shared = true;
    matCache.set(key, mat);
  }
  return mat;
}

/** Build a 3D crayon box with ink outlines. */
function box(w, h, d, color, seed = 1, matOpts = {}) {
  const geo = getBoxGeo(w, h, d);
  const mesh = new THREE.Mesh(geo, crayonMat(color, seed, matOpts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return addInkOutline(mesh);
}

/** Build a lightweight detail 3D crayon box (castShadow = false for high-density 60 FPS!). */
function detailBox(w, h, d, color, seed = 1, matOpts = {}, outline = true) {
  const geo = getBoxGeo(w, h, d);
  const mesh = new THREE.Mesh(geo, crayonMat(color, seed, matOpts));
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return outline ? addInkOutline(mesh) : mesh;
}

/** Build a 3D crayon cylinder with ink outlines. */
function cyl(rt, rb, h, segs, color, seed = 1, matOpts = {}) {
  const geo = getCylGeo(rt, rb, h, segs);
  const mesh = new THREE.Mesh(geo, crayonMat(color, seed, matOpts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return addInkOutline(mesh, 35);
}

/** Build a lightweight detail 3D crayon cylinder (castShadow = false for high-density 60 FPS!). */
function detailCyl(rt, rb, h, segs, color, seed = 1, matOpts = {}, outline = true) {
  const geo = getCylGeo(rt, rb, h, segs);
  const mesh = new THREE.Mesh(geo, crayonMat(color, seed, matOpts));
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return outline ? addInkOutline(mesh, 35) : mesh;
}

/**
 * Build playable 3D Văn Ngu wearing the selected 2D skin + his actual face photo!
 */
export function buildPlayer3D(skin, faceCanvas, tone = '#f2c29b') {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const topCol = skin?.top || '#ff8fc8';
  const pantsCol = skin?.pants || tone;
  const shoeCol = skin?.shoe || '#ff8fc8';
  const armCol = skin?.sleeve || tone;
  const torsoW = 0.85 * (skin?.torsoW || 1);
  const armW = 0.26 * (skin?.armW || 1);
  const legW = 0.28 * (skin?.legW || 1);

  // Legs (pivoted at hip y = 0.85)
  const legL = new THREE.Group();
  legL.position.set(-0.22, 0.85, 0);
  const legLMesh = box(legW, 0.72, legW, pantsCol, 1);
  legLMesh.position.y = -0.36;
  const shoeL = box(legW * 1.15, 0.22, legW * 1.6, shoeCol, 2);
  shoeL.position.set(0, -0.74, 0.08);
  legL.add(legLMesh, shoeL);

  const legR = new THREE.Group();
  legR.position.set(0.22, 0.85, 0);
  const legRMesh = box(legW, 0.72, legW, pantsCol, 3);
  legRMesh.position.y = -0.36;
  const shoeR = box(legW * 1.15, 0.22, legW * 1.6, shoeCol, 4);
  shoeR.position.set(0, -0.74, 0.08);
  legR.add(legRMesh, shoeR);

  // Torso (plus dedicated slot for back accessories like jetpack)
  const torso = box(torsoW, 0.95, 0.52, topCol, 1);
  torso.position.y = 1.32;
  const torsoSlot = new THREE.Group();
  torso.add(torsoSlot);
  body.add(legL, legR, torso);

  // Outfit-specific iconic details from 2D game!
  if (skin?.id === 'bale') {
    const tutu = cyl(0.42, 0.85, 0.3, 12, '#ff8fc8', 2);
    tutu.position.y = 0.92;
    body.add(tutu);
  } else if (skin?.id === 'hocsinh') {
    const pack = box(0.62, 0.65, 0.26, '#e53935', 3);
    pack.position.set(0, 1.36, -0.36);
    body.add(pack);
  } else if (skin?.id === 'dino') {
    const tail = box(0.32, 0.28, 0.75, '#5cb85c', 4);
    tail.position.set(0, 0.95, -0.52);
    tail.rotation.x = -0.25;
    body.add(tail);
  } else if (skin?.id === 'chuoi') {
    const stem = box(0.2, 0.26, 0.2, '#6d4c41', 1);
    stem.position.set(0, 2.75, 0);
    body.add(stem);
  }

  // Arms (pivoted at shoulder y = 1.68)
  const armL = new THREE.Group();
  armL.position.set(-torsoW / 2 - armW / 2 - 0.04, 1.68, 0);
  const armLMesh = box(armW, 0.78, armW, armCol, 1);
  armLMesh.position.y = -0.35;
  armL.add(armLMesh);

  const armR = new THREE.Group();
  armR.position.set(torsoW / 2 + armW / 2 + 0.04, 1.68, 0);
  const armRMesh = box(armW, 0.78, armW, armCol, 2);
  armRMesh.position.y = -0.35;
  armR.add(armRMesh);
  body.add(armL, armR);

  // Head with Văn ngu's actual face photo on the front!
  const head = new THREE.Group();
  head.position.set(0, 2.22, 0);

  const sideMat = crayonMat(tone, 1);
  const hairMat = crayonMat('#2b2320', 2);
  let frontMat = sideMat;
  if (faceCanvas) {
    let byTone = playerFaceCache.get(faceCanvas);
    if (!byTone) {
      byTone = new Map();
      playerFaceCache.set(faceCanvas, byTone);
    }
    frontMat = byTone.get(tone);
    if (!frontMat) {
      const fc = fitOvalFaceToSquare(faceCanvas, tone, 256);
      const fTex = canvasTexture(fc);
      fTex.colorSpace = THREE.SRGBColorSpace;
      fTex.userData.shared = true;
      frontMat = new THREE.MeshBasicMaterial({ map: fTex });
      frontMat.userData.shared = true;
      byTone.set(tone, frontMat);
    }
  }

  const headMesh = new THREE.Mesh(
    getBoxGeo(0.92, 1.02, 0.86),
    [sideMat, sideMat, hairMat, sideMat, frontMat, hairMat],
  );
  headMesh.castShadow = true;
  addInkOutline(headMesh);
  head.add(headMesh);

  for (const sx of [-0.52, 0.52]) {
    const ear = box(0.14, 0.28, 0.18, tone, sx > 0 ? 3 : 4);
    ear.position.set(sx, 0, 0.04);
    head.add(ear);
  }
  const accessorySlot = new THREE.Group();
  head.add(accessorySlot);
  body.add(head);

  return { root, body, torso, torsoSlot, head, armL, armR, legL, legR, accessorySlot };
}

/**
 * Attach a wearable 3D crayon accessory
 * ('shades', 'crown', 'cowboy', 'shark', 'halo', 'jetpack', 'cat_ears', 'butterfly_crown', 'star_wings', or 'none')!
 */
export function setPlayerAccessory3D(playerMesh, type = 'none') {
  if (!playerMesh?.accessorySlot) return;
  const slot = playerMesh.accessorySlot;
  while (slot.children.length) slot.remove(slot.children[0]);

  if (playerMesh.torsoSlot) {
    while (playerMesh.torsoSlot.children.length) {
      playerMesh.torsoSlot.remove(playerMesh.torsoSlot.children[0]);
    }
  }
  if (playerMesh.torso) {
    for (let i = playerMesh.torso.children.length - 1; i >= 0; i--) {
      if (playerMesh.torso.children[i].userData?.isTorsoAccessory) {
        playerMesh.torso.remove(playerMesh.torso.children[i]);
      }
    }
  }

  if (!type || type === 'none') return;

  if (type === 'shades') {
    const bridge = box(0.96, 0.22, 0.12, '#26221f', 1);
    bridge.position.set(0, 0.14, 0.45);
    const lensL = box(0.36, 0.2, 0.14, '#4df5ff', 2);
    lensL.position.set(-0.24, 0.14, 0.46);
    const lensR = box(0.36, 0.2, 0.14, '#ff4fd8', 3);
    lensR.position.set(0.24, 0.14, 0.46);
    slot.add(bridge, lensL, lensR);
  } else if (type === 'crown') {
    const band = cyl(0.46, 0.44, 0.22, 8, '#ffd84a', 1);
    band.position.y = 0.62;
    slot.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(getConeGeo(0.14, 0.34, 4), crayonMat('#ffe14d', propSeed(i)));
      tip.position.set(Math.cos(a) * 0.36, 0.85, Math.sin(a) * 0.36);
      addInkOutline(tip, 35);
      slot.add(tip);
    }
  } else if (type === 'cowboy') {
    const brim = cyl(0.88, 0.88, 0.1, 12, '#c98a4b', 1);
    brim.position.y = 0.56;
    const top = cyl(0.42, 0.52, 0.46, 10, '#a86b32', 2);
    top.position.y = 0.82;
    const strap = cyl(0.53, 0.53, 0.1, 10, '#e5322d', 3);
    strap.position.y = 0.64;
    slot.add(brim, top, strap);
  } else if (type === 'shark') {
    const cap = box(1.0, 0.32, 0.94, '#5fa8e8', 1);
    cap.position.y = 0.62;
    const fin = new THREE.Mesh(getConeGeo(0.28, 0.72, 4), crayonMat('#4a90d9', 2));
    fin.position.set(0, 1.05, -0.05);
    fin.rotation.x = -0.25;
    addInkOutline(fin, 35);
    slot.add(cap, fin);
  } else if (type === 'halo') {
    // Floating bright golden ring hovering above head (world y ≈ 2.95)
    const ring = new THREE.Mesh(getTorusGeo(0.42, 0.075, 8, 20), getBasicMat('#ffe14d'));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.74;
    addInkOutline(ring, 40);
    const glow = new THREE.Mesh(
      getTorusGeo(0.42, 0.13, 8, 20),
      getBasicMat('#fff7a8', { transparent: true, opacity: 0.32, depthWrite: false }),
    );
    glow.rotation.x = Math.PI / 2;
    glow.position.y = 0.74;
    slot.add(ring, glow);
  } else if (type === 'jetpack') {
    const jet = new THREE.Group();
    jet.userData.isTorsoAccessory = true;
    const mount = box(0.68, 0.52, 0.14, '#dcd8cf', 1);
    mount.position.set(0, 0.04, -0.3);
    jet.add(mount);

    for (const sx of [-0.21, 0.21]) {
      const tank = cyl(0.14, 0.15, 0.7, 10, '#ff5d73', sx > 0 ? 1 : 2);
      tank.position.set(sx, 0.06, -0.44);
      const cap = new THREE.Mesh(getConeGeo(0.14, 0.22, 10), crayonMat('#e2e5ec', 2));
      cap.position.set(sx, 0.52, -0.44);
      addInkOutline(cap, 35);
      const nozzle = cyl(0.1, 0.13, 0.14, 8, '#3a3538', 3);
      nozzle.position.set(sx, -0.35, -0.44);
      const flameOuter = new THREE.Mesh(getConeGeo(0.12, 0.42, 7), getBasicMat('#ff8c3a'));
      flameOuter.rotation.x = Math.PI;
      flameOuter.position.set(sx, -0.6, -0.44);
      const flameCore = new THREE.Mesh(getConeGeo(0.065, 0.28, 6), getBasicMat('#ffe866'));
      flameCore.rotation.x = Math.PI;
      flameCore.position.set(sx, -0.54, -0.44);
      jet.add(tank, cap, nozzle, flameOuter, flameCore);
    }

    if (playerMesh.torsoSlot) {
      playerMesh.torsoSlot.add(jet);
    } else if (playerMesh.torso) {
      playerMesh.torso.add(jet);
    } else {
      jet.position.set(0, -0.9, 0);
      slot.add(jet);
    }
  } else if (type === 'cat_ears') {
    const band = box(0.96, 0.11, 0.22, '#26221f', 1);
    band.position.set(0, 0.54, 0.05);
    slot.add(band);

    for (const sx of [-0.3, 0.3]) {
      const outer = new THREE.Mesh(getConeGeo(0.18, 0.42, 4), crayonMat('#ff4fd8', sx > 0 ? 1 : 2));
      outer.position.set(sx, 0.76, 0.05);
      outer.rotation.y = Math.PI / 4;
      addInkOutline(outer, 30);

      const inner = new THREE.Mesh(getConeGeo(0.11, 0.27, 4), getBasicMat('#4df5ff'));
      inner.position.set(sx, 0.72, 0.11);
      inner.rotation.y = Math.PI / 4;
      slot.add(outer, inner);
    }
  } else if (type === 'butterfly_crown') {
    const band = box(0.98, 0.11, 0.2, '#b892ff', 2);
    band.position.set(0, 0.54, 0.05);
    slot.add(band);

    for (const sx of [-0.34, 0.34]) {
      const petal = box(0.18, 0.16, 0.08, sx > 0 ? '#7ce8c8' : '#ff9ebb', sx > 0 ? 1 : 2);
      petal.position.set(sx, 0.58, 0.13);
      const center = box(0.08, 0.08, 0.1, '#ffe14d', 3);
      center.position.set(sx, 0.58, 0.14);
      slot.add(petal, center);
    }

    const bodyStem = cyl(0.045, 0.04, 0.32, 6, '#ffe14d', 4);
    bodyStem.position.set(0, 0.73, 0.08);
    bodyStem.rotation.x = 0.32;
    slot.add(bodyStem);

    for (const sx of [-1, 1]) {
      const upperWing = box(0.36, 0.28, 0.055, '#ff7eb6', sx > 0 ? 1 : 2);
      upperWing.position.set(sx * 0.24, 0.84, 0.05);
      upperWing.rotation.z = -sx * 0.32;
      upperWing.rotation.y = sx * 0.28;

      const upperSpot = box(0.16, 0.13, 0.07, '#4df5ff', sx > 0 ? 3 : 4);
      upperSpot.position.set(sx * 0.25, 0.85, 0.05);
      upperSpot.rotation.z = -sx * 0.32;
      upperSpot.rotation.y = sx * 0.28;

      const lowerWing = box(0.24, 0.19, 0.05, '#b892ff', sx > 0 ? 2 : 3);
      lowerWing.position.set(sx * 0.18, 0.67, 0.07);
      lowerWing.rotation.z = sx * 0.22;
      lowerWing.rotation.y = sx * 0.22;

      slot.add(upperWing, upperSpot, lowerWing);
    }
  } else if (type === 'star_wings') {
    const wings = new THREE.Group();
    wings.userData.isTorsoAccessory = true;

    const mount = detailBox(0.42, 0.34, 0.1, '#ffe14d', 1);
    mount.position.set(0, 0.06, -0.3);
    const core = new THREE.Mesh(
      getSphereGeo(0.13, 8, 6),
      getBasicMat('#fff7a8', { transparent: true, opacity: 0.85 }),
    );
    core.position.set(0, 0.06, -0.36);
    wings.add(mount, core);

    for (const sx of [-1, 1]) {
      const upperMat = crayonMat('#a8f5ff', sx > 0 ? 1 : 2, {
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const upperWing = new THREE.Mesh(getBoxGeo(0.84, 0.54, 0.055), upperMat);
      upperWing.position.set(sx * 0.6, 0.24, -0.44);
      upperWing.rotation.set(-0.12, -sx * 0.32, sx * 0.36);
      addInkOutline(upperWing, 35);

      const lowerMat = crayonMat('#ffb3e6', sx > 0 ? 3 : 4, {
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const lowerWing = new THREE.Mesh(getBoxGeo(0.56, 0.38, 0.05), lowerMat);
      lowerWing.position.set(sx * 0.44, -0.16, -0.42);
      lowerWing.rotation.set(-0.08, -sx * 0.26, -sx * 0.28);
      addInkOutline(lowerWing, 35);

      const starTop = new THREE.Mesh(
        getBoxGeo(0.19, 0.19, 0.07),
        getBasicMat('#ffe866', { transparent: true, opacity: 0.88 }),
      );
      starTop.position.set(sx * 0.74, 0.34, -0.46);
      starTop.rotation.set(-0.12, -sx * 0.32, Math.PI / 4);

      const starLow = new THREE.Mesh(
        getBoxGeo(0.13, 0.13, 0.065),
        getBasicMat('#fff7a8', { transparent: true, opacity: 0.88 }),
      );
      starLow.position.set(sx * 0.5, -0.2, -0.44);
      starLow.rotation.set(-0.08, -sx * 0.26, Math.PI / 4);

      wings.add(upperWing, lowerWing, starTop, starLow);
    }

    if (playerMesh.torsoSlot) {
      playerMesh.torsoSlot.add(wings);
    } else if (playerMesh.torso) {
      playerMesh.torso.add(wings);
    } else {
      wings.position.set(0, -0.9, 0);
      slot.add(wings);
    }
  }
}

/** Repaint a vehicle's primary body meshes live (for Gara Độ Xe + Co-Op sync!). */
export function repaintVehicle3D(vehicleMesh, colorHex) {
  if (!vehicleMesh?.paintTargets?.length || !colorHex) return;
  const mat = crayonMat(colorHex, 2);
  for (const m of vehicleMesh.paintTargets) m.material = mat;
}

function defaultSeatsForSpec(spec = {}) {
  const kind = spec.kind || 'car';
  if (kind === 'bike') {
    return [
      { role: 'driver', x: 0, y: 0.65, z: 0.18 },
      { role: 'passenger', x: 0, y: 0.68, z: -0.58 },
    ];
  }
  if (kind === 'boat') {
    if (spec.yacht || spec.id === 'island-yacht') {
      return [
        { role: 'driver', x: -0.58, y: 0.62, z: 0.75 },
        { role: 'passenger', x: 0.58, y: 0.62, z: 0.75 },
        { role: 'passenger', x: -0.58, y: 0.62, z: -0.65 },
        { role: 'passenger', x: 0.58, y: 0.62, z: -0.65 },
      ];
    }
    return [
      { role: 'driver', x: -0.45, y: 0.55, z: 0.35 },
      { role: 'passenger', x: 0.45, y: 0.55, z: 0.35 },
    ];
  }
  if (kind === 'heli') {
    return [
      { role: 'driver', x: -0.56, y: 0.85, z: 0.85 },
      { role: 'passenger', x: 0.56, y: 0.85, z: 0.85 },
      { role: 'passenger', x: -0.56, y: 0.85, z: -0.35 },
      { role: 'passenger', x: 0.56, y: 0.85, z: -0.35 },
    ];
  }
  if (kind === 'plane') {
    return [
      { role: 'driver', x: -0.52, y: 1.15, z: 0.95 },
      { role: 'passenger', x: 0.52, y: 1.15, z: 0.95 },
      { role: 'passenger', x: -0.52, y: 1.15, z: -0.3 },
      { role: 'passenger', x: 0.52, y: 1.15, z: -0.3 },
    ];
  }
  if (spec.bus || spec.id === 'meowami-bus') {
    return [
      { role: 'driver', x: -0.58, y: 0.48, z: 1.95 },
      { role: 'passenger', x: 0.58, y: 0.48, z: 1.95 },
      { role: 'passenger', x: -0.58, y: 0.48, z: 0.15 },
      { role: 'passenger', x: 0.58, y: 0.48, z: 0.15 },
      { role: 'passenger', x: -0.58, y: 0.48, z: -1.65 },
      { role: 'passenger', x: 0.58, y: 0.48, z: -1.65 },
    ];
  }
  if (spec.taxi || spec.police || spec.van || spec.suv || spec.limo || spec.jeep) {
    return [
      { role: 'driver', x: -0.52, y: 0.38, z: 0.55 },
      { role: 'passenger', x: 0.52, y: 0.38, z: 0.55 },
      { role: 'passenger', x: -0.52, y: 0.38, z: -0.68 },
      { role: 'passenger', x: 0.52, y: 0.38, z: -0.68 },
    ];
  }
  return [
    { role: 'driver', x: -0.48, y: 0.42, z: 0.15 },
    { role: 'passenger', x: 0.48, y: 0.42, z: 0.15 },
  ];
}

function addSeatCushionsAndWheel(chassis, seats, {
  seatW = 0.56,
  backH = 0.52,
  cushionColor = '#6b4c3b',
  backColor = '#845f4b',
  addWheel = true,
  wheelOffsetZ = 0.44,
  minCushionY = 0.88,
} = {}) {
  seats.forEach((s, i) => {
    const sy = Math.max(minCushionY, (s.y ?? 0.38) + 0.54);
    const cushion = box(seatW, 0.18, 0.52, cushionColor, propSeed(i + 1));
    cushion.position.set(s.x || 0, sy, s.z || 0);
    chassis.add(cushion);

    if (backH > 0) {
      const back = box(seatW, backH, 0.16, backColor, propSeed(i + 2));
      back.position.set(s.x || 0, sy + backH / 2 + 0.03, (s.z || 0) - 0.22);
      chassis.add(back);
    }
  });

  if (addWheel && seats[0]) {
    const s0 = seats[0];
    const sy = Math.max(minCushionY, (s0.y ?? 0.38) + 0.54);
    const col = cyl(0.05, 0.05, 0.42, 6, '#26221f', 1);
    col.position.set(s0.x || 0, sy + 0.25, (s0.z || 0) + wheelOffsetZ);
    col.rotation.x = 0.45;
    const rim = new THREE.Mesh(getTorusGeo(0.21, 0.04, 6, 12), crayonMat('#26221f', 2));
    rim.position.set(s0.x || 0, sy + 0.43, (s0.z || 0) + wheelOffsetZ - 0.08);
    rim.rotation.x = Math.PI / 2 - 0.45;
    addInkOutline(rim, 40);
    chassis.add(col, rim);
  }
}

/**
 * Build a twin (or single) tapered orange+cyan Nitro exhaust flame group anchored at z = 0 pointing toward -Z.
 * Hidden (`visible = false`) by default so world3d.js can flare & pulse `.scale.z` during Nitro boost!
 */
function createNitroFlamesGroup({
  offsetsX = [-0.46, 0.46],
  y = 0.56,
  z = -2.3,
  outerRadius = 0.19,
  outerLen = 1.45,
  innerRadius = 0.105,
  innerLen = 0.95,
} = {}) {
  const flames = new THREE.Group();
  flames.position.set(0, y, z);
  flames.visible = false;

  const outerMat = getBasicMat('#ff7a18', { transparent: true, opacity: 0.88, depthWrite: false });
  const innerMat = getBasicMat('#4df5ff', { transparent: true, opacity: 0.95, depthWrite: false });
  const outerGeo = getConeGeo(outerRadius, outerLen, 8);
  const innerGeo = getConeGeo(innerRadius, innerLen, 7);

  for (const ox of offsetsX) {
    const outer = new THREE.Mesh(outerGeo, outerMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(ox, 0, -outerLen / 2);

    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(ox, 0, -innerLen / 2);

    flames.add(outer, inner);
  }
  return flames;
}

/**
 * Build a chunky kid-crayon Mèowami City multi-seat vehicle (car, SUV, van, limo, jeep, or bus).
 */
export function buildCar3D(spec, nightGlowList = null) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const seats = Array.isArray(spec.seats) && spec.seats.length ? spec.seats : defaultSeatsForSpec(spec);
  const seatCount = seats.length;
  const id = spec.id || '';

  const isBus = !!(spec.bus || id === 'meowami-bus' || seatCount >= 5);
  const isLimo = !!(spec.limo || id === 'pink-limo');
  const isJeep = !!(spec.jeep || id === 'hills-jeep');
  const isSuv = !!((spec.suv && !isJeep) || id === 'family-suv');
  const isVan = !!((spec.van && !isBus) || id === 'icecream');
  const is4Seat = seatCount >= 4 && !isBus && !isLimo && !isSuv && !isJeep && !isVan;
  const isFire = Boolean(spec.firetruck);
  const isAmb = Boolean(spec.ambulance);

  const len = isFire ? 7.4 : isBus ? 7.6 : isLimo ? 7.0 : isSuv ? 5.2 : isVan ? 5.2 : isJeep ? 4.9 : is4Seat ? 5.1 : 4.5;
  const wid = isFire ? 2.5 : isBus ? 2.55 : isSuv || isJeep || isVan ? 2.38 : isLimo || is4Seat ? 2.3 : 2.2;
  const bodyH = isFire ? 0.95 : isBus ? 0.88 : isVan ? 0.92 : isSuv || isJeep ? 0.84 : 0.76;
  const cabH = isFire ? 1.62 : isBus ? 1.72 : isVan ? 1.62 : isSuv ? 1.62 : isJeep ? 1.56 : isLimo ? 1.62 : is4Seat ? 1.62 : 1.56;
  const cabLen = isFire ? 2.9 : isBus ? 6.25 : isLimo ? 4.55 : isVan ? 3.45 : isSuv ? 3.55 : isJeep ? 2.85 : is4Seat ? 3.15 : 2.25;
  const cabZ = isFire ? 1.9 : isBus ? 0.1 : isLimo ? -0.25 : -0.15;

  const paintSeed = propSeed(id.length * 13 + 1);
  const accentSeed = propSeed(id.length * 19 + 2);
  const paintTargets = [];

  // Hollow cabin chassis: floor pan + front hood + rear trunk + side lower door rails
  const floorPan = box(wid, 0.34, len, '#3a3538', 1);
  floorPan.position.y = 0.6;
  chassis.add(floorPan);

  const cabFrontZ = cabZ + cabLen / 2;
  const cabBackZ = cabZ - cabLen / 2;
  const hoodLen = Math.max(0.45, len / 2 - cabFrontZ);
  const trunkLen = Math.max(0.45, cabBackZ + len / 2);

  const hood = box(wid, bodyH, hoodLen, spec.color, paintSeed);
  hood.position.set(0, 0.45 + bodyH / 2, cabFrontZ + hoodLen / 2);
  chassis.add(hood);
  paintTargets.push(hood);

  const trunk = box(wid, bodyH, trunkLen, spec.color, paintSeed);
  trunk.position.set(0, 0.45 + bodyH / 2, -len / 2 + trunkLen / 2);
  chassis.add(trunk);
  paintTargets.push(trunk);

  const doorH = Math.max(0.48, bodyH * 0.88);
  for (const sx of [-wid / 2 + 0.13, wid / 2 - 0.13]) {
    const sideWall = box(0.26, doorH, cabLen, spec.color, paintSeed);
    sideWall.position.set(sx, 0.56 + doorH / 2, cabZ);
    chassis.add(sideWall);
    paintTargets.push(sideWall);
  }

  // Side racing / accent stripes (exterior sides only so cabin & seats stay clear)
  for (const sx of [-(wid / 2 + 0.01), wid / 2 + 0.01]) {
    const stripe = detailBox(0.06, 0.16, len - 0.1, spec.accent || '#ffe14d', accentSeed);
    stripe.position.set(sx, 0.82, 0);
    chassis.add(stripe);
  }

  // Dashboard inside front of cabin
  const dash = box(wid - 0.52, 0.32, 0.38, '#3a3538', 2);
  dash.position.set(0, 0.45 + bodyH * 0.72, cabFrontZ - 0.18);
  chassis.add(dash);

  // Seats & Steering Wheel
  addSeatCushionsAndWheel(chassis, seats, {
    seatW: isBus ? 0.58 : 0.54,
    backH: isBus ? 0.62 : 0.5,
    cushionColor: isBus ? '#ff944d' : isLimo ? '#ff7eb6' : '#6b4c3b',
    backColor: isBus ? '#ffb36b' : isLimo ? '#ff9ebb' : '#845f4b',
    addWheel: true,
    wheelOffsetZ: 0.42,
    minCushionY: 0.86,
  });

  // Cabin / Windshield / Roof / Large Clear Pastel Windows
  const roofY = 0.45 + bodyH + cabH;
  const glassMat = getGlassMat('#bfe9ff', 0.42);
  const cabWid = wid * 0.88;

  if (spec.convertible) {
    const ws = new THREE.Mesh(getBoxGeo(cabWid, 0.56, 0.12), glassMat);
    ws.position.set(0, 0.45 + bodyH + 0.25, cabFrontZ - 0.08);
    ws.rotation.x = -0.38;
    addInkOutline(ws);
    chassis.add(ws);

    const rollBar = box(cabWid, 0.14, 0.16, spec.accent || '#ffe14d', accentSeed);
    rollBar.position.set(0, 0.45 + bodyH + 0.55, cabBackZ + 0.12);
    chassis.add(rollBar);
  } else if (isJeep) {
    // Open-air jeep frame + canvas top so passengers are totally visible
    const ws = new THREE.Mesh(getBoxGeo(cabWid, cabH * 0.65, 0.12), glassMat);
    ws.position.set(0, 0.45 + bodyH + cabH * 0.35, cabFrontZ - 0.08);
    ws.rotation.x = -0.18;
    addInkOutline(ws);
    chassis.add(ws);

    for (const px of [-cabWid / 2 + 0.1, cabWid / 2 - 0.1]) {
      for (const pz of [cabFrontZ - 0.12, 0, cabBackZ + 0.12]) {
        const post = box(0.14, cabH, 0.14, '#26221f', 1);
        post.position.set(px, 0.45 + bodyH + cabH / 2, pz);
        chassis.add(post);
      }
    }
    const canopy = box(cabWid + 0.06, 0.18, cabLen, spec.accent || '#f4e8c1', accentSeed);
    canopy.position.set(0, roofY, cabZ);
    chassis.add(canopy);
  } else {
    // Closed cabin with thin pillars + large transparent pastel windows + painted roof
    const roofColor = spec.police ? '#ffffff' : spec.color;
    const roof = box(cabWid, 0.18, cabLen, roofColor, paintSeed);
    roof.position.set(0, roofY, cabZ);
    chassis.add(roof);
    if (!spec.police) paintTargets.push(roof);

    const pillarZs = isBus
      ? [cabFrontZ - 0.1, cabZ + cabLen * 0.16, cabZ - cabLen * 0.16, cabBackZ + 0.1]
      : isLimo
        ? [cabFrontZ - 0.1, cabZ, cabBackZ + 0.1]
        : [cabFrontZ - 0.1, cabBackZ + 0.1];
    for (const px of [-cabWid / 2 + 0.09, cabWid / 2 - 0.09]) {
      for (const pz of pillarZs) {
        const pillar = box(0.16, cabH, 0.16, spec.police ? '#ffffff' : spec.color, paintSeed);
        pillar.position.set(px, 0.45 + bodyH + cabH / 2, pz);
        chassis.add(pillar);
        if (!spec.police) paintTargets.push(pillar);
      }
    }

    // Large clear pastel windows (front, rear, left, right)
    const winH = cabH - 0.18;
    const winY = 0.45 + bodyH + winH / 2;
    const frontWin = new THREE.Mesh(getPlaneGeo(cabWid - 0.24, winH), glassMat);
    frontWin.position.set(0, winY, cabFrontZ - 0.06);
    const backWin = new THREE.Mesh(getPlaneGeo(cabWid - 0.24, winH), glassMat);
    backWin.position.set(0, winY, cabBackZ + 0.06);
    backWin.rotation.y = Math.PI;
    const leftWin = new THREE.Mesh(getPlaneGeo(cabLen - 0.26, winH), glassMat);
    leftWin.position.set(-cabWid / 2 + 0.05, winY, cabZ);
    leftWin.rotation.y = -Math.PI / 2;
    const rightWin = new THREE.Mesh(getPlaneGeo(cabLen - 0.26, winH), glassMat);
    rightWin.position.set(cabWid / 2 - 0.05, winY, cabZ);
    rightWin.rotation.y = Math.PI / 2;
    chassis.add(frontWin, backWin, leftWin, rightWin);
  }

  // Headlights, Taillights, Exhaust Tips & Nitro Boost Flames
  const headlights = [];
  const taillights = [];
  const hlMat = new THREE.MeshBasicMaterial({ color: '#fff59d' });
  const tlMat = new THREE.MeshBasicMaterial({ color: '#ff3344' });
  const hlGlowMat = nightGlowList ? getNightGlowMat('#fff8b8', nightGlowList, 0.25) : null;

  for (const sx of [-wid * 0.31, wid * 0.31]) {
    const hl = new THREE.Mesh(getBoxGeo(0.36, 0.24, 0.12), hlMat);
    hl.position.set(sx, 0.88, len / 2 + 0.02);
    addInkOutline(hl);
    headlights.push(hl);

    if (hlGlowMat) {
      const halo = new THREE.Mesh(getSphereGeo(0.22, 6, 5), hlGlowMat);
      halo.position.set(sx, 0.88, len / 2 + 0.1);
      chassis.add(halo);
    }

    const tl = new THREE.Mesh(getBoxGeo(0.38, 0.22, 0.12), tlMat);
    tl.position.set(sx, 0.88, -len / 2 - 0.02);
    addInkOutline(tl);
    taillights.push(tl);

    // Rear twin exhaust tips
    const pipe = detailCyl(0.085, 0.095, 0.22, 7, '#3a3538', 1);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx * 0.72, 0.56, -len / 2 - 0.06);
    chassis.add(hl, tl, pipe);
  }

  const nitroFlames = createNitroFlamesGroup({
    offsetsX: [-wid * 0.22, wid * 0.22],
    y: 0.56,
    z: -len / 2 - 0.12,
    outerRadius: 0.2,
    outerLen: 1.55,
    innerRadius: 0.11,
    innerLen: 1.0,
  });
  chassis.add(nitroFlames);

  // Special model accessories
  let sirenL = null, sirenR = null;
  if (spec.police) {
    const bar = box(1.15, 0.14, 0.34, '#26221f', 1);
    bar.position.set(0, roofY + 0.14, cabZ + 0.15);
    sirenL = new THREE.Mesh(getBoxGeo(0.44, 0.22, 0.28), new THREE.MeshBasicMaterial({ color: 0xff2244 }));
    sirenL.position.set(-0.3, roofY + 0.26, cabZ + 0.15);
    sirenR = new THREE.Mesh(getBoxGeo(0.44, 0.22, 0.28), new THREE.MeshBasicMaterial({ color: 0x2288ff }));
    sirenR.position.set(0.3, roofY + 0.26, cabZ + 0.15);
    chassis.add(bar, sirenL, sirenR);
  } else if (isFire || isAmb) {
    // red (and blue on the ambulance) light bar over the cab
    const bar = box(1.5, 0.14, 0.36, '#26221f', 1);
    bar.position.set(0, roofY + 0.14, cabZ + cabLen / 2 - 0.4);
    sirenL = new THREE.Mesh(getBoxGeo(0.6, 0.24, 0.3), new THREE.MeshBasicMaterial({ color: 0xff2244 }));
    sirenL.position.set(-0.4, roofY + 0.27, cabZ + cabLen / 2 - 0.4);
    sirenR = new THREE.Mesh(getBoxGeo(0.6, 0.24, 0.3), new THREE.MeshBasicMaterial({ color: isAmb ? 0x2288ff : 0xff2244 }));
    sirenR.position.set(0.4, roofY + 0.27, cabZ + cabLen / 2 - 0.4);
    chassis.add(bar, sirenL, sirenR);
    if (isFire) {
      // equipment body with silver lockers, a ladder on top and a hose reel at the back
      const bodyLen = len / 2 + (cabZ - cabLen / 2) - 0.1;
      const bodyZ = -len / 2 + bodyLen / 2;
      const equip = box(wid, 1.45, bodyLen, spec.color, paintSeed);
      equip.position.set(0, 0.45 + bodyH + 0.72, bodyZ);
      chassis.add(equip);
      paintTargets.push(equip);
      for (const sx of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const locker = detailBox(0.05, 1.0, bodyLen / 3 - 0.18, '#dfe3e8', 1);
          locker.position.set(sx * (wid / 2 + 0.03), 0.45 + bodyH + 0.62, bodyZ - bodyLen / 2 + (bodyLen / 3) * (k + 0.5));
          chassis.add(locker);
        }
        const stripe = detailBox(0.06, 0.18, len - 0.2, '#ffd84a', 1, {}, false);
        stripe.position.set(sx * (wid / 2 + 0.05), 0.5 + bodyH * 0.5, 0);
        chassis.add(stripe);
      }
      const ladderY = 0.45 + bodyH + 1.5;
      for (const rx of [-0.42, 0.42]) {
        const rail = detailBox(0.1, 0.12, len - 0.6, '#dfe3e8', 1, {}, false);
        rail.position.set(rx, ladderY + 0.1, -0.3);
        chassis.add(rail);
      }
      for (let k = 0; k < 12; k++) {
        const rung = detailBox(0.84, 0.06, 0.06, '#dfe3e8', 1, {}, false);
        rung.position.set(0, ladderY + 0.1, -len / 2 + 0.5 + k * ((len - 1.2) / 11));
        chassis.add(rung);
      }
      const reel = detailCyl(0.42, 0.42, wid * 0.7, 12, '#ffd84a', 1);
      reel.rotation.z = Math.PI / 2;
      reel.position.set(0, 0.45 + bodyH + 0.55, -len / 2 - 0.1);
      chassis.add(reel);
    } else {
      // red band and crosses on both sides and the roof
      for (const sx of [-1, 1]) {
        const band = detailBox(0.05, 0.26, len - 0.3, '#e5322d', 1, {}, false);
        band.position.set(sx * (wid / 2 + 0.03), 0.45 + bodyH + 0.12, 0);
        const crossV = detailBox(0.05, 0.6, 0.2, '#e5322d', 1, {}, false);
        crossV.position.set(sx * (wid / 2 + 0.04), 0.45 + bodyH + cabH * 0.55, cabZ - cabLen * 0.15);
        const crossH = detailBox(0.05, 0.2, 0.6, '#e5322d', 1, {}, false);
        crossH.position.copy(crossV.position);
        chassis.add(band, crossV, crossH);
      }
      const roofV = detailBox(0.3, 0.05, 0.9, '#e5322d', 1, {}, false);
      roofV.position.set(0, roofY + 0.06, cabZ - 0.5);
      const roofH = detailBox(0.9, 0.05, 0.3, '#e5322d', 1, {}, false);
      roofH.position.copy(roofV.position);
      chassis.add(roofV, roofH);
    }
  } else if (spec.taxi) {
    const sign = box(0.85, 0.28, 0.36, '#ffe14d', 1);
    sign.position.set(0, roofY + 0.22, cabZ + 0.25);
    chassis.add(sign);
  } else if (isBus) {
    const marqueeTex = signTexture('★ XE BUÝT MÈOWAMI ★', '#26221f', '#ffe14d');
    const marquee = new THREE.Mesh(getBoxGeo(1.8, 0.34, 0.16), new THREE.MeshBasicMaterial({ map: marqueeTex }));
    marquee.position.set(0, roofY + 0.22, cabFrontZ - 0.15);
    addInkOutline(marquee);
    chassis.add(marquee);
  } else if (isVan) {
    // Cute giant ice-cream scoop & cone on top of the mint van!
    const cone = new THREE.Mesh(getConeGeo(0.34, 0.65, 8), crayonMat('#e6b87d', 2));
    cone.rotation.z = -0.35;
    cone.rotation.x = Math.PI;
    cone.position.set(0.15, roofY + 0.34, cabZ);
    addInkOutline(cone, 35);
    const scoop = new THREE.Mesh(getSphereGeo(0.48, 10, 8), crayonMat('#ff7eb6', 1));
    scoop.position.set(0, roofY + 0.56, cabZ);
    addInkOutline(scoop, 35);
    chassis.add(cone, scoop);
  } else if (isSuv) {
    for (const rx of [-0.75, 0.75]) {
      const rail = box(0.1, 0.14, cabLen * 0.75, '#3a3538', 1);
      rail.position.set(rx, roofY + 0.16, cabZ);
      chassis.add(rail);
    }
    const bag = box(0.95, 0.36, 1.15, '#ffe14d', 2);
    bag.position.set(-0.2, roofY + 0.28, cabZ - 0.3);
    chassis.add(bag);
  } else if (isJeep) {
    const spare = new THREE.Mesh(getWheelGeo(0.44, 0.28, 10), crayonMat('#332e2c', 2));
    spare.rotation.y = Math.PI / 2;
    spare.position.set(0, 0.95, -len / 2 - 0.16);
    addInkOutline(spare, 35);
    chassis.add(spare);
  } else if (isLimo) {
    const vipStar = badgeSprite('★ VIP', { bg: '#ffe14d', size: 0.75, fontSize: 38 });
    vipStar.position.set(0, roofY + 0.55, cabZ);
    chassis.add(vipStar);
  } else if (id === 'stunt-racer') {
    const wing = box(wid * 0.94, 0.12, 0.45, spec.accent || '#ffe14d', accentSeed);
    wing.position.set(0, 0.45 + bodyH + 0.36, -len / 2 + 0.32);
    for (const sx of [-0.65, 0.65]) {
      const strut = box(0.12, 0.36, 0.25, '#26221f', 1);
      strut.position.set(sx, 0.45 + bodyH + 0.18, -len / 2 + 0.32);
      chassis.add(strut);
    }
    chassis.add(wing);
  }

  // Spinning Wheels
  const wheels = [];
  const wR = isJeep ? 0.5 : 0.44;
  const wW = isJeep ? 0.38 : 0.34;
  const wheelGeo = getWheelGeo(wR, wW, 12);
  const wheelMat = crayonMat('#332e2c', 1);
  const wheelX = wid / 2 - 0.04;
  const wheelZs = isBus
    ? [len * 0.32, -len * 0.14, -len * 0.34]
    : [len * 0.31, -len * 0.31];
  for (const wz of wheelZs) {
    for (const wx of [-wheelX, wheelX]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, wR, wz);
      w.castShadow = true;
      addInkOutline(w, 35);
      root.add(w);
      wheels.push(w);
    }
  }

  root.userData.headlights = headlights;
  root.userData.taillights = taillights;
  root.userData.nitroFlames = nitroFlames;
  return {
    root,
    chassis,
    wheels,
    sirenL,
    sirenR,
    paintTargets,
    headlights,
    taillights,
    nitroFlames,
    userData: root.userData,
  };
}

function drawDefaultNpcFace(g, size, faceBucket) {
  g.save();
  if (size !== 128) g.scale(size / 128, size / 128);
  paintCrayonFill(g, 128, 128, '#ffd6b0', faceBucket + 6, { border: true, stripes: 30 });
  g.fillStyle = INK_STR;
  g.beginPath(); g.arc(44, 52, 7, 0, Math.PI * 2); g.arc(84, 52, 7, 0, Math.PI * 2); g.fill();
  g.strokeStyle = INK_STR; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.arc(64, 68, 22, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  g.fillStyle = 'rgba(255,110,140,0.45)';
  g.beginPath(); g.arc(28, 70, 10, 0, Math.PI * 2); g.arc(100, 70, 10, 0, Math.PI * 2); g.fill();
  g.restore();
}

function getNpcFaceMaterial(variant, seed = 1) {
  if (!variant?.src) {
    const faceBucket = propSeed(seed, 6);
    const faceKey = `npcface|${faceBucket}`;
    let faceTex = texCache.get(faceKey);
    if (!faceTex) {
      const fc = document.createElement('canvas');
      fc.width = fc.height = 128;
      drawDefaultNpcFace(fc.getContext('2d'), 128, faceBucket);
      faceTex = canvasTexture(fc);
      faceTex.colorSpace = THREE.SRGBColorSpace;
      faceTex.userData.shared = true;
      texCache.set(faceKey, faceTex);
    }
    const faceMatKey = `npcFaceMat|${faceBucket}`;
    let faceMat = matCache.get(faceMatKey);
    if (!faceMat) {
      faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
      faceMat.userData.shared = true;
      matCache.set(faceMatKey, faceMat);
    }
    return faceMat;
  }

  const texKey = `npcPhotoTex|${variant.id}`;
  const matKey = `npcPhotoMat|${variant.id}`;
  if (matCache.has(matKey)) return matCache.get(matKey);

  const fc = document.createElement('canvas');
  fc.width = fc.height = 256;
  const g = fc.getContext('2d');
  drawDefaultNpcFace(g, 256, propSeed(seed, 6));

  const tex = canvasTexture(fc);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  texCache.set(texKey, tex);

  const mat = new THREE.MeshBasicMaterial({ map: tex });
  mat.userData.shared = true;
  matCache.set(matKey, mat);

  if (!npcPhotoPromises.has(variant.id)) {
    const url = new URL(`../${variant.src}`, import.meta.url).href;
    const promise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        g.clearRect(0, 0, 256, 256);
        const sq = Math.min(img.width, img.height);
        g.drawImage(
          img,
          (img.width - sq) / 2,
          (img.height - sq) / 2,
          sq,
          sq,
          0,
          0,
          256,
          256,
        );
        g.strokeStyle = INK_STR;
        g.lineWidth = 6;
        g.strokeRect(3, 3, 250, 250);
        tex.needsUpdate = true;
        resolve(true);
      };
      img.onerror = () => {
        npcPhotoPromises.delete(variant.id);
        resolve(false);
      };
      img.src = url;
    });
    npcPhotoPromises.set(variant.id, promise);
  }
  return mat;
}

/** Preload all NPC friend photo textures into the shared cache. */
export function preloadNpcFaces() {
  NPC_FACE_VARIANTS.forEach((v, i) => {
    if (v.src) getNpcFaceMaterial(v, i + 1);
  });
  return Promise.all(npcPhotoPromises.values());
}

/**
 * Build a cute kid-crayon NPC pedestrian.
 */
export function buildNpc3D(shirtColor, pantsColor, hatColor, seed = 1, opts = {}) {
  // V_16: a job (police, firefighter, student, …) sets the outfit colors and adds its gear.
  const job = opts?.job ? NPC_JOBS[opts.job] : null;
  if (job) {
    shirtColor = job.shirt;
    pantsColor = job.pants;
    hatColor = job.hat;
  }
  const root = new THREE.Group();
  const s = propSeed(seed, 5);
  const legL = detailBox(0.24, 0.68, 0.24, pantsColor, s);
  legL.position.set(-0.18, 0.34, 0);
  const legR = detailBox(0.24, 0.68, 0.24, pantsColor, propSeed(seed + 1, 5));
  legR.position.set(0.18, 0.34, 0);

  const torso = box(0.72, 0.82, 0.44, shirtColor, propSeed(seed + 2, 5));
  torso.position.y = 1.08;

  const armL = detailBox(0.22, 0.68, 0.22, shirtColor, propSeed(seed + 3, 5));
  armL.position.set(-0.5, 1.1, 0);
  const armR = detailBox(0.22, 0.68, 0.22, shirtColor, propSeed(seed + 4, 5));
  armR.position.set(0.5, 1.1, 0);

  const variant = opts?.faceVariant !== undefined
    ? pickNpcFaceVariant(opts.faceVariant)
    : (opts?.faceIndex !== undefined ? pickNpcFaceVariant(opts.faceIndex) : pickNpcFaceVariant(seed));
  const isPhoto = Boolean(variant?.src);

  const skinMat = crayonMat(isPhoto ? (variant.tone || '#f2c29b') : '#ffd6b0', 1);
  const hairMat = isPhoto ? crayonMat('#2b2320', 2) : crayonMat(hatColor, propSeed(seed, 4));
  const faceMat = getNpcFaceMaterial(variant, seed);

  const head = new THREE.Mesh(
    getBoxGeo(0.68, 0.68, 0.68),
    [skinMat, skinMat, hairMat, skinMat, faceMat, hairMat],
  );
  head.position.y = 1.85;
  head.castShadow = false;
  addInkOutline(head);

  root.userData.faceId = variant.id;
  root.add(legL, legR, torso, armL, armR, head);
  if (job) {
    addJobGear(root, armR, job, hatColor);
    root.userData.job = opts.job;
  } else {
    const hat = detailBox(0.76, 0.2, 0.76, hatColor, propSeed(seed + 1, 4));
    hat.position.y = 2.26;
    root.add(hat);
  }
  return { root, legL, legR, armL, armR, faceId: variant.id, job: opts?.job || null };
}

/** Hats and gear for NPC jobs. Small parts skip ink outlines to keep draw calls low. */
function addJobGear(root, armR, job, hatColor) {
  const add = (mesh, x, y, z, parent = root) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };
  const tiny = (w, h, d, c) => detailBox(w, h, d, c, 1, {}, false);
  switch (job.hatShape) {
    case 'cap':
      add(detailBox(0.74, 0.2, 0.74, hatColor, 1), 0, 2.27, 0);
      add(tiny(0.62, 0.06, 0.3, hatColor), 0, 2.2, 0.48);
      if (job === NPC_JOBS.police) add(tiny(0.18, 0.14, 0.04, '#ffd84a'), 0, 2.3, 0.38);
      break;
    case 'helmet':
    case 'hardhat': {
      const dome = new THREE.Mesh(getSphereGeo(0.42, 10, 6), crayonMat(hatColor, 1));
      dome.scale.set(1, 0.62, 1.05);
      addInkOutline(dome, 35);
      add(dome, 0, 2.22, 0);
      add(tiny(job.hatShape === 'helmet' ? 0.92 : 0.84, 0.05, job.hatShape === 'helmet' ? 1.0 : 0.88, hatColor), 0, 2.2, job.hatShape === 'helmet' ? -0.06 : 0.04);
      if (job.hatShape === 'helmet') add(tiny(0.22, 0.26, 0.05, '#e5322d'), 0, 2.36, 0.42);
      break;
    }
    case 'chef':
      add(detailCyl(0.32, 0.28, 0.6, 10, '#fbf7ec', 1), 0, 2.48, 0);
      add(new THREE.Mesh(getSphereGeo(0.36, 8, 6), crayonMat('#fbf7ec', 2)), 0, 2.8, 0);
      break;
    case 'conical': {
      const cone = new THREE.Mesh(getConeGeo(0.78, 0.5, 14), crayonMat(hatColor, 2));
      addInkOutline(cone, 35);
      add(cone, 0, 2.42, 0);
      break;
    }
    default:
      break;
  }
  for (const extra of job.extras || []) {
    switch (extra) {
      case 'badge': add(tiny(0.14, 0.16, 0.04, '#ffd84a'), -0.2, 1.3, 0.24); break;
      case 'belt': add(tiny(0.76, 0.12, 0.48, '#26221f'), 0, 0.72, 0); break;
      case 'radio': add(tiny(0.1, 0.2, 0.1, '#26221f'), 0.3, 1.42, 0.2); break;
      case 'stripes':
        add(tiny(0.76, 0.1, 0.48, '#ffd84a'), 0, 0.96, 0);
        add(tiny(0.76, 0.1, 0.48, '#ffd84a'), 0, 1.28, 0);
        break;
      case 'coat': add(tiny(0.8, 1.0, 0.5, '#fbf7ec'), 0, 1.0, -0.01); break;
      case 'cross':
        add(tiny(0.22, 0.07, 0.03, '#e5322d'), 0.18, 1.3, 0.27);
        add(tiny(0.07, 0.22, 0.03, '#e5322d'), 0.18, 1.3, 0.27);
        break;
      case 'stethoscope': add(tiny(0.42, 0.05, 0.05, '#3a3538'), 0, 1.46, 0.25); break;
      case 'vest':
        add(tiny(0.78, 0.7, 0.5, '#ff944d'), 0, 1.1, 0);
        add(tiny(0.8, 0.08, 0.52, '#fff4c2'), 0, 1.0, 0);
        add(tiny(0.8, 0.08, 0.52, '#fff4c2'), 0, 1.25, 0);
        break;
      case 'backpack': add(detailBox(0.56, 0.62, 0.26, '#e5322d', 2), 0, 1.12, -0.36); break;
      case 'scarf': add(tiny(0.42, 0.1, 0.48, '#e5322d'), 0, 1.47, 0.02); break;
      case 'satchel':
        add(detailBox(0.42, 0.36, 0.18, '#8b5e3c', 1), 0.42, 0.82, 0.12);
        add(tiny(0.06, 0.8, 0.46, '#5a3c26'), 0.1, 1.18, 0);
        break;
      case 'apron': add(tiny(0.62, 0.9, 0.04, '#fbf7ec'), 0, 0.98, 0.24); break;
      case 'tie': add(tiny(0.1, 0.5, 0.03, '#e5322d'), 0, 1.2, 0.24); break;
      case 'briefcase': add(detailBox(0.5, 0.36, 0.14, '#5a3c26', 1), 0, -0.48, 0.05, armR); break;
      case 'cane': add(detailCyl(0.04, 0.04, 1.0, 5, '#8b5e3c', 1, {}, false), 0, -0.6, 0.12, armR); break;
      default: break;
    }
  }
}

/**
 * Build a Mèowami pastel crayon palm tree (reusing shared trunk/frond geos & mats!).
 */
export function buildPalmTree(seed = 1, height = 7.5) {
  const g = new THREE.Group();
  const hBucket = Math.round(height * 2) / 2;
  const segs = 4;
  const segH = hBucket / segs;
  let cx = 0;
  for (let i = 0; i < segs; i++) {
    const t = cyl(0.32 - i * 0.04, 0.4 - i * 0.04, segH + 0.1, 7, '#b57b45', propSeed(seed + i));
    t.position.set(cx, i * segH + segH / 2, 0);
    t.rotation.z = -0.09 * (i + 1);
    cx += 0.18 * (i + 1);
    g.add(t);
  }
  const topY = hBucket;
  const topX = cx - 0.1;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = box(0.95, 0.14, 2.8, i % 2 ? '#59c959' : '#7ae064', propSeed(i + 1, 2));
    frond.position.set(topX + Math.sin(a) * 1.4, topY - 0.1, Math.cos(a) * 1.4);
    frond.rotation.y = a;
    frond.rotation.x = 0.35;
    g.add(frond);
  }
  return g;
}

/**
 * Build a beach umbrella with crayon stripes.
 */
export function buildUmbrella(color, seed = 1) {
  const g = new THREE.Group();
  const pole = cyl(0.08, 0.08, 3.2, 6, '#f5deb3', 1);
  pole.position.y = 1.6;
  const top = new THREE.Mesh(getConeGeo(2.2, 0.9, 8), crayonMat(color, propSeed(seed)));
  top.position.y = 3.1;
  top.castShadow = true;
  addInkOutline(top, 35);
  g.add(pole, top);
  return g;
}

/**
 * Smoothly map the oval face canvas onto a full square using elliptical-grid mapping
 * so his face fills all 4 corners of the 3D head cube with zero corner gaps!
 */
function fitOvalFaceToSquare(faceCanvas, tone = '#f2c29b', size = 256) {
  const out = document.createElement('canvas');
  out.width = out.height = size;
  const g = out.getContext('2d');
  g.fillStyle = tone;
  g.fillRect(0, 0, size, size);

  try {
    const sw = faceCanvas.width;
    const sh = faceCanvas.height;
    const src = faceCanvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, sw, sh).data;
    const dstImg = g.getImageData(0, 0, size, size);
    const dst = dstImg.data;
    const scale = 0.88;

    for (let y = 0; y < size; y++) {
      const v = (y / (size - 1)) * 2 - 1;
      for (let x = 0; x < size; x++) {
        const u = (x / (size - 1)) * 2 - 1;
        const su = u * Math.sqrt(Math.max(0, 1 - 0.5 * v * v)) * scale;
        const sv = v * Math.sqrt(Math.max(0, 1 - 0.5 * u * u)) * scale;
        const fx = (su * 0.5 + 0.5) * (sw - 1);
        const fy = (sv * 0.5 + 0.5) * (sh - 1);
        const x0 = Math.max(0, Math.min(sw - 2, Math.floor(fx)));
        const y0 = Math.max(0, Math.min(sh - 2, Math.floor(fy)));
        const tx = fx - x0;
        const ty = fy - y0;

        const i00 = (y0 * sw + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + sw * 4;
        const i11 = i01 + 4;
        const w00 = (1 - tx) * (1 - ty);
        const w10 = tx * (1 - ty);
        const w01 = (1 - tx) * ty;
        const w11 = tx * ty;

        const a = (src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11) / 255;
        if (a > 0.02) {
          const r = src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11;
          const gr = src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11;
          const b = src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11;
          const di = (y * size + x) * 4;
          dst[di] = Math.round(r * a + dst[di] * (1 - a));
          dst[di + 1] = Math.round(gr * a + dst[di + 1] * (1 - a));
          dst[di + 2] = Math.round(b * a + dst[di + 2] * (1 - a));
          dst[di + 3] = 255;
        }
      }
    }
    g.putImageData(dstImg, 0, 0);
  } catch {
    g.drawImage(faceCanvas, 0, 0, size, size);
  }

  g.strokeStyle = INK_STR;
  g.lineWidth = 6;
  g.strokeRect(3, 3, size - 6, size - 6);
  return out;
}

/**
 * Build a glowing, unmistakable 3D Prize Pedestal with a tall sky beacon!
 */
export function buildPrize3D(prize) {
  const group = new THREE.Group();
  group.position.set(prize.x, prize.y || 0, prize.z);

  const base = cyl(1.6, 1.9, 0.45, 10, '#ffe14d', propSeed(prize.index + 1));
  base.position.y = 0.22;
  group.add(base);

  const gift = new THREE.Group();
  gift.position.y = 2.0;
  const cube = box(1.5, 1.5, 1.5, prize.beaconColor, propSeed(prize.index + 2));
  const ribbon1 = box(1.58, 1.58, 0.3, '#e5322d', 1);
  const ribbon2 = box(0.3, 1.58, 1.58, '#e5322d', 2);
  gift.add(cube, ribbon1, ribbon2);
  group.add(gift);

  const ringMat = new THREE.MeshBasicMaterial({ color: prize.beaconColor, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(getRingGeo(2.1, 2.7, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  const beamMat = new THREE.MeshBasicMaterial({
    color: prize.beaconColor,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(getOpenCylGeo(0.45, 1.25, 48, 12), beamMat);
  beam.position.y = 24;
  group.add(beam);

  const label = badgeSprite(`${prize.reward?.emoji || '🎁'} QUÀ ${prize.index + 1}`, { bg: '#ffe14d', size: 1.9, fontSize: 44 });
  label.position.y = 4.4;
  group.add(label);

  let lockedLabel = null;
  if (prize.requiresOthers) {
    lockedLabel = badgeSprite(`🔒 QUÀ ${prize.index + 1}`, { bg: '#e5e0d5', size: 1.9, fontSize: 44 });
    lockedLabel.position.y = 4.4;
    group.add(lockedLabel);
  }

  return { group, gift, ring, beam, label, lockedLabel };
}

/**
 * Build a colorful layered kid-crayon building optimized for 176+ high-density urban blocks:
 * - `b.enterable`: open walk-in ground-floor shop with counter, shelves, welcome mat & `🚪 VÀO` sprite
 * - `b.doorEnterable`: solid stylized building + appealing 3D south front door, awning, mat & `🚪 VÀO` sprite
 * - `b.arch`: 'art_deco' | 'glass_tower' | 'shophouse' | 'villa' | 'loft' | 'civic' | 'industrial' | 'kiosk'
 * - `b.verticalSign`, `b.hasBalcony`, `b.hasPatio`, `b.roofFeature`, `b.muralSeed`
 * - Exposes `g.userData.detailGroup` for smooth distance-based LOD toggling in world3d.js!
 * Supports both `(b, index, nightGlowList)` and `(b, nightGlowList)`.
 */
/**
 * Civic station body (V_16): a back block, an upper floor over open garage bays, pillars between
 * the bays, rolled-up doors, ceiling lights and a concrete apron. Fire, police and ambulance
 * vehicles park inside the bays (they are real vehicles in VEHICLE_SPECS). The gas station uses
 * the same layout as an open canopy over two pump islands.
 */
function buildStationBody(g, detailGroup, b, { facadeMat, roofMat, accent, glowList, wallSeed }) {
  const { depth, width, count, wall = 0.8 } = b.bays;
  const isGas = b.civic === 'gas';
  const bayH = isGas ? b.h - 0.3 : 5.2;
  const frontZ = b.d / 2 - depth;
  const backD = b.d - depth;
  const backH = isGas ? 4.4 : b.h;
  const mats = [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat];

  const back = new THREE.Mesh(getBoxGeo(b.w, backH, backD), mats);
  back.position.set(0, backH / 2, -b.d / 2 + backD / 2);
  back.castShadow = true;
  back.receiveShadow = true;
  addInkOutline(back);
  g.add(back);

  if (!isGas) {
    const upperH = b.h - bayH;
    const upper = new THREE.Mesh(getBoxGeo(b.w, upperH, depth), mats);
    upper.position.set(0, bayH + upperH / 2, frontZ + depth / 2);
    upper.castShadow = true;
    addInkOutline(upper);
    g.add(upper);
    const wallMat = crayonMat(b.color, wallSeed, { border: false, repeat: 2 });
    const near = [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat];
    g.userData.setNear = (n) => {
      back.material = n ? near : mats;
      upper.material = n ? near : mats;
    };
  }

  // pillars and side walls between bays, or slim canopy posts (same shapes as the colliders)
  if (b.bays.posts) {
    for (const p of canopyPosts(b)) {
      const post = cyl(0.3, 0.3, b.h, 10, '#fbf7ec', 1);
      post.position.set(p.lx, b.h / 2, p.lz);
      g.add(post);
      const stripe = detailCyl(0.32, 0.32, 0.5, 10, '#e5322d', 1, {}, false);
      stripe.position.set(p.lx, 1.2, p.lz);
      detailGroup.add(stripe);
    }
  } else {
    for (const [a, c] of bayWallSpans(b)) {
      const pw = c - a;
      const pillar = box(pw, bayH, depth, b.color, wallSeed);
      pillar.position.set((a + c) / 2, bayH / 2, frontZ + depth / 2);
      g.add(pillar);
    }
  }

  // concrete garage floor with yellow parking lines, inner back wall, lights and rolled doors
  const total = count * width + (count + 1) * wall;
  const start = -total / 2;
  const floor = new THREE.Mesh(getPlaneGeo(b.w - 0.2, depth), crayonMat('#c9c4ba', 2, { border: false, repeat: 3 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.06, frontZ + depth / 2);
  floor.receiveShadow = true;
  g.add(floor);
  const innerWall = new THREE.Mesh(getPlaneGeo(b.w - 0.2, bayH - 0.1), crayonMat('#ece6d8', 1, { border: false }));
  innerWall.position.set(0, bayH / 2, frontZ + 0.02);
  g.add(innerWall);

  const lightMat = getNightGlowMat('#fff4c2', glowList, { opacity: 0.6, minOpacity: 0.45, maxOpacity: 1 });
  for (let i = 0; i < count; i++) {
    const cx = start + wall + i * (width + wall) + width / 2;
    for (const s of [-1, 1]) {
      const line = new THREE.Mesh(getPlaneGeo(0.14, depth - 0.6), getBasicMat('#ffd84a'));
      line.rotation.x = -Math.PI / 2;
      line.position.set(cx + s * (width / 2 - 0.25), 0.08, frontZ + depth / 2);
      detailGroup.add(line);
    }
    const lamp = new THREE.Mesh(getBoxGeo(width * 0.5, 0.12, 0.6), lightMat);
    lamp.position.set(cx, bayH - 0.12, frontZ + depth / 2);
    detailGroup.add(lamp);
    if (!isGas) {
      // rolled-up door drum and side rails
      const drum = detailBox(width + 0.2, 0.55, 0.6, shade(accent, 0.9), 1);
      drum.position.set(cx, bayH - 0.3, b.d / 2 - 0.35);
      detailGroup.add(drum);
      for (const s of [-1, 1]) {
        const rail = detailBox(0.12, bayH - 0.6, 0.16, '#8a8a90', 1, {}, false);
        rail.position.set(cx + s * (width / 2 + 0.02), (bayH - 0.6) / 2, b.d / 2 - 0.2);
        detailGroup.add(rail);
      }
      // painted bay number dots above the door
      for (let k = 0; k <= i; k++) {
        const dot = new THREE.Mesh(getSphereGeo(0.16, 6, 4), getBasicMat('#fbf7ec'));
        dot.position.set(cx - i * 0.22 + k * 0.44, bayH + 0.45, b.d / 2 + 0.05);
        detailGroup.add(dot);
      }
    } else {
      // pump island with two fuel pumps under the canopy
      const island = detailBox(1.1, 0.3, depth * 0.55, '#e8e2d4', 1);
      island.position.set(cx, 0.15, frontZ + depth / 2);
      detailGroup.add(island);
      for (const s of [-1, 1]) {
        const pump = detailBox(0.7, 1.7, 0.55, '#e5322d', 1);
        pump.position.set(cx, 1.15, frontZ + depth / 2 + s * depth * 0.16);
        const screen = new THREE.Mesh(getBoxGeo(0.5, 0.36, 0.04), getNightGlowMat('#7cff6b', glowList, 0.6));
        screen.position.set(cx, 1.6, frontZ + depth / 2 + s * depth * 0.16 + s * 0.3);
        const hose = detailCyl(0.05, 0.05, 1.0, 5, '#26221f', 1, {}, false);
        hose.position.set(cx + 0.42, 1.0, frontZ + depth / 2 + s * depth * 0.16);
        detailGroup.add(pump, screen, hose);
      }
    }
  }

  if (b.civic === 'fire') {
    // red and white chevron band above the bays, a hose-drying tower and a brass bell
    for (let k = 0; k < 10; k++) {
      const chev = detailBox(b.w / 10 - 0.05, 0.5, 0.08, k % 2 ? '#fbf7ec' : '#e5322d', 1, {}, false);
      chev.position.set(-b.w / 2 + b.w / 20 + (b.w / 10) * k, bayH + 0.95, b.d / 2 + 0.05);
      detailGroup.add(chev);
    }
    const towerH = b.h + 6;
    const tower = box(2.6, towerH, 2.6, b.color, wallSeed);
    tower.position.set(-b.w / 2 + 1.3, towerH / 2, -b.d / 2 + 1.3);
    g.add(tower);
    for (let k = 0; k < 3; k++) {
      const louver = detailBox(2.7, 0.14, 2.7, '#fbf7ec', 1, {}, false);
      louver.position.set(-b.w / 2 + 1.3, towerH - 0.8 - k * 0.45, -b.d / 2 + 1.3);
      detailGroup.add(louver);
    }
    const cap = new THREE.Mesh(getConeGeo(2.2, 1.4, 4), crayonMat('#3a3538', 1));
    cap.rotation.y = Math.PI / 4;
    cap.position.set(-b.w / 2 + 1.3, towerH + 0.7, -b.d / 2 + 1.3);
    addInkOutline(cap, 30);
    g.add(cap);
    const bell = detailCyl(0.35, 0.55, 0.7, 10, '#ffd84a', 1);
    bell.position.set(b.w * 0.25, bayH + 2.2, b.d / 2 + 0.45);
    const bracket = detailBox(0.1, 0.1, 0.6, '#26221f', 1, {}, false);
    bracket.position.set(b.w * 0.25, bayH + 2.65, b.d / 2 + 0.2);
    detailGroup.add(bell, bracket);
  } else if (b.civic === 'police') {
    // blue and red light bar over the bays, a blue lamp and a radio mast
    for (let k = 0; k < 8; k++) {
      const light = new THREE.Mesh(
        getBoxGeo(b.w / 8 - 0.1, 0.32, 0.12),
        getNightGlowMat(k % 2 ? '#2288ff' : '#ff2244', glowList, { opacity: 0.55, minOpacity: 0.4, maxOpacity: 1 }),
      );
      light.position.set(-b.w / 2 + b.w / 16 + (b.w / 8) * k, bayH + 0.5, b.d / 2 + 0.07);
      detailGroup.add(light);
    }
    const mast = detailCyl(0.12, 0.16, 8, 6, '#dfe3e8', 1, {}, false);
    mast.position.set(b.w / 2 - 1.2, b.h + 4, -b.d / 2 + 1.2);
    const tip = new THREE.Mesh(getSphereGeo(0.25, 6, 4), getNightGlowMat('#ff2244', glowList, 0.6));
    tip.position.set(b.w / 2 - 1.2, b.h + 8.1, -b.d / 2 + 1.2);
    detailGroup.add(mast, tip);
  } else if (b.civic === 'ambulance') {
    const band = detailBox(b.w + 0.1, 0.45, 0.06, '#e5322d', 1, {}, false);
    band.position.set(0, bayH + 0.5, b.d / 2 + 0.04);
    detailGroup.add(band);
  } else if (isGas) {
    // tall price pylon at the front corner
    const pole = detailBox(0.4, 7.4, 0.4, '#3a3538', 1);
    pole.position.set(b.w / 2 - 0.5, 3.7, b.d / 2 - 0.5);
    const board = new THREE.Mesh(getBoxGeo(2.6, 1.6, 0.3), [
      crayonMat('#e5322d', 1), crayonMat('#e5322d', 1), crayonMat('#e5322d', 1), crayonMat('#e5322d', 1),
      getSignMat('XĂNG', '#e5322d', '#fbf7ec'), getSignMat('XĂNG', '#e5322d', '#fbf7ec'),
    ]);
    board.position.set(b.w / 2 - 0.5, 7.6, b.d / 2 - 0.5);
    addInkOutline(board);
    const prices = new THREE.Mesh(getBoxGeo(2.4, 1.0, 0.32), getNightGlowMat('#7cff6b', glowList, 0.5));
    prices.position.set(b.w / 2 - 0.5, 6.3, b.d / 2 - 0.5);
    g.add(pole, board, prices);
  }
}

// Shared materials for merged facade kits (V_16): crayon grain tinted by vertex colors.
let KIT_MAT = null;
const KIT_GLOW_MATS = new WeakMap();
function getKitMat() {
  if (!KIT_MAT) {
    KIT_MAT = new THREE.MeshToonMaterial({ map: crayonTexture('#f6f4ee', 3, { border: false }), vertexColors: true });
    KIT_MAT.userData.shared = true;
  }
  return KIT_MAT;
}
function getKitGlowMat(glowList) {
  const key = glowList || KIT_GLOW_MATS;
  let mat = KIT_GLOW_MATS.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false });
    mat.userData.minOpacity = 0.12;
    mat.userData.maxOpacity = 0.95;
    mat.userData.shared = true;
    KIT_GLOW_MATS.set(key, mat);
    if (Array.isArray(glowList) && !glowList.includes(mat)) glowList.push(mat);
  }
  return mat;
}

/**
 * Build the merged facade detail kit for one building (windows, frames, shutters, balconies,
 * AC units, pipes, roof clutter). `lite` drops the smallest pieces for phones.
 * Returns a Group in the building's local frame, or null when there is nothing to draw.
 */
export function buildFacadeKit3D(b, glowList = null, { lite = false } = {}) {
  const { solid, glow } = facadePieces(b);
  const pieces = lite ? solid.filter((p) => Math.max(p[4], p[5], p[6]) >= 0.35) : solid;
  if (!pieces.length && !glow.length) return null;
  const group = new THREE.Group();
  group.name = 'facade-kit';
  if (pieces.length) {
    const { geometry, edges } = mergePieces(pieces, { outlines: true, minOutline: lite ? 0.6 : 0.3 });
    const mesh = new THREE.Mesh(geometry, getKitMat());
    mesh.receiveShadow = true;
    group.add(mesh);
    if (edges) {
      const kitLines = new THREE.LineSegments(edges, INK_LINE_MAT);
      kitLines.userData.ink = true;
      group.add(kitLines);
    }
  }
  if (glow.length) {
    const { geometry } = mergePieces(glow, { outlines: false });
    group.add(new THREE.Mesh(geometry, getKitGlowMat(glowList)));
  }
  group.userData.dispose = () => {
    group.traverse((o) => { if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose(); });
  };
  return group;
}

export function buildBuilding3D(bWorld, indexOrGlow = 0, nightGlowList = null) {
  let index = 0;
  let glowList = nightGlowList;
  if (Array.isArray(indexOrGlow)) {
    glowList = indexOrGlow;
    index = [...String(bWorld?.id || 'b')].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  } else {
    index = Number(indexOrGlow) || 0;
  }

  // V_16: draw in the building's local frame (front = +z), then turn the group to its facing.
  const { lw, ld } = localDims(bWorld);
  const b = (lw === bWorld.w && ld === bWorld.d) ? bWorld : { ...bWorld, w: lw, d: ld };

  const g = new THREE.Group();
  g.position.set(b.x, 0, b.z);
  g.rotation.y = FACING_YAW[bWorld.facing || 'S'] || 0;
  g.userData.kitFactory = (lite = false) => buildFacadeKit3D(bWorld, glowList, { lite });

  const detailGroup = new THREE.Group();
  g.add(detailGroup);
  g.userData.detailGroup = detailGroup;

  const isHotel = b.id === 'hotel-meo';
  const arch = b.arch || (b.style === 'house' ? 'villa' : 'default');
  const wallSeed = propSeed(index + 1, 6);
  const roofSeed = propSeed(index + 2, 4);
  const accent = b.accent || '#ffe14d';

  let facadeStyle = b.style || 'deco';
  if (arch === 'glass_tower') facadeStyle = 'glass';
  else if (arch === 'industrial') facadeStyle = 'industrial';
  else if (arch === 'art_deco' && facadeStyle !== 'graffiti') facadeStyle = 'art_deco';
  const singleBucket = facadeStyle === 'glass' || facadeStyle === 'industrial' || facadeStyle === 'house';
  const facadeBucket = propSeed(wallSeed, singleBucket ? 1 : 2);
  const facadeTex = buildingFacadeTexture('#ffffff', '#ffe14d', facadeStyle, facadeBucket, { tintable: true });
  const facadeMatKey = `fmat|${b.color}|${facadeStyle}|${facadeBucket}`;
  let facadeMat = matCache.get(facadeMatKey);
  if (!facadeMat) {
    facadeMat = new THREE.MeshToonMaterial({ map: facadeTex, color: b.color });
    facadeMat.userData.shared = true;
    matCache.set(facadeMatKey, facadeMat);
  }
  const roofMat = crayonMat(accent, roofSeed);

  if (b.enterable) {
    // Ground floor (y = 0..5.4): true hollow walk-in room with open south doorway!
    const roomH = 5.4;
    const t = 0.65;
    const doorW = b.doorW || 4.4;
    const sideW = Math.max(0.8, (b.w - doorW) / 2);

    const floor = new THREE.Mesh(
      getPlaneGeo(b.w - 0.6, b.d - 0.6),
      crayonMat(b.floorColor || '#fff7ec', 1, { border: false, repeat: 4 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.17;
    floor.receiveShadow = true;
    g.add(floor);

    const backWall = box(b.w, roomH, t, b.color, wallSeed);
    backWall.position.set(0, roomH / 2, -b.d / 2 + t / 2);
    const westWall = box(t, roomH, b.d, b.color, wallSeed);
    westWall.position.set(-b.w / 2 + t / 2, roomH / 2, 0);
    const eastWall = box(t, roomH, b.d, b.color, wallSeed);
    eastWall.position.set(b.w / 2 - t / 2, roomH / 2, 0);
    const frontL = box(sideW, roomH, t, b.color, wallSeed);
    frontL.position.set(-b.w / 2 + sideW / 2, roomH / 2, b.d / 2 - t / 2);
    const frontR = box(sideW, roomH, t, b.color, wallSeed);
    frontR.position.set(b.w / 2 - sideW / 2, roomH / 2, b.d / 2 - t / 2);
    const lintel = detailBox(doorW + 0.2, 1.3, t, accent, roofSeed);
    lintel.position.set(0, roomH - 0.65, b.d / 2 - t / 2);
    g.add(backWall, westWall, eastWall, frontL, frontR, lintel);

    const counter = detailBox(Math.min(b.w * 0.56, 7.2), 1.25, 1.4, accent, roofSeed);
    counter.position.set(0, 0.72, -b.d * 0.12);
    detailGroup.add(counter);

    for (const sx of [-b.w * 0.32, b.w * 0.32]) {
      const shelf = detailBox(1.8, 2.2, 1.2, '#ffe14d', sx > 0 ? 1 : 2);
      shelf.position.set(sx, 1.2, -b.d * 0.34);
      detailGroup.add(shelf);
    }

    const matGlow = new THREE.Mesh(
      getPlaneGeo(doorW - 0.4, 1.8),
      getBasicMat('#ffe14d', { transparent: true, opacity: 0.75 }),
    );
    matGlow.rotation.x = -Math.PI / 2;
    matGlow.position.set(0, 0.19, b.d / 2 + 0.4);
    detailGroup.add(matGlow);

    const openTag = badgeSprite('🚪 VÀO', { bg: '#ffe14d', size: 1.15, fontSize: 38, depthTest: true });
    openTag.position.set(0, 4.9, b.d / 2 + 0.6);
    detailGroup.add(openTag);

    const upperH = Math.max(2, b.h - roomH);
    const upper = new THREE.Mesh(
      getBoxGeo(b.w, upperH, b.d),
      [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat],
    );
    upper.position.y = roomH + upperH / 2;
    upper.castShadow = true;
    upper.receiveShadow = true;
    addInkOutline(upper);
    g.add(upper);
    const farUpper = upper.material;
    const upperWall = crayonMat(b.color, wallSeed, { border: false, repeat: 2 });
    const nearUpper = [upperWall, upperWall, roofMat, roofMat, upperWall, upperWall];
    g.userData.setNear = (near) => { upper.material = near ? nearUpper : farUpper; };
  } else if (b.bays) {
    buildStationBody(g, detailGroup, b, { facadeMat, roofMat, accent, glowList, wallSeed, roofSeed });
  } else {
    const mesh = new THREE.Mesh(
      getBoxGeo(b.w, b.h, b.d),
      [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat],
    );
    mesh.position.y = b.h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addInkOutline(mesh);
    g.add(mesh);
    // Up close the 3D facade kit draws real windows, so the walls switch to plain crayon paint.
    const farMats = mesh.material;
    const wallMat = crayonMat(b.color, wallSeed, { border: false, repeat: 2 });
    const nearMats = [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat];
    g.userData.setNear = (near) => { mesh.material = near ? nearMats : farMats; };

    if (b.doorEnterable) {
      // 3D South front doorway: frame, door panel, doorknob, canopy, warm mat, & depthTest:true 🚪 VÀO badge
      const fz = b.d / 2;
      const frame = detailBox(2.8, 3.45, 0.28, accent, roofSeed);
      frame.position.set(0, 1.72, fz + 0.12);

      const doorColor = (b.style === 'house' || arch === 'villa') ? '#c97b4b' : '#6ec6ff';
      const door = detailBox(2.15, 3.05, 0.18, doorColor, 1);
      door.position.set(0, 1.54, fz + 0.23);

      const doorWin = detailBox(1.15, 0.9, 0.08, '#dff4ff', 2);
      doorWin.position.set(0, 2.25, fz + 0.33);

      const knob = new THREE.Mesh(getSphereGeo(0.12, 8, 6), crayonMat('#ffd84a', 1));
      knob.position.set(0.75, 1.48, fz + 0.39);
      addInkOutline(knob, 35);

      const useStriped = arch === 'shophouse' || arch === 'kiosk';
      const canopyW = arch === 'shophouse' ? Math.min(b.w * 0.86, 9.4) : 3.5;
      const canopyGeo = getBoxGeo(canopyW, 0.34, 1.55);
      const canopy = new THREE.Mesh(
        canopyGeo,
        useStriped ? getAwningMat(accent, '#fffdf5', roofSeed) : crayonMat(accent || '#ff7eb6', roofSeed),
      );
      canopy.castShadow = false;
      canopy.receiveShadow = true;
      canopy.position.set(0, 3.62, fz + 0.78);
      canopy.rotation.x = 0.22;
      addInkOutline(canopy);

      const matGlow = new THREE.Mesh(
        getPlaneGeo(2.8, 1.7),
        getBasicMat('#ffe14d', { transparent: true, opacity: 0.65 }),
      );
      matGlow.rotation.x = -Math.PI / 2;
      matGlow.position.set(0, 0.19, fz + 0.95);

      const doorBadge = badgeSprite('🚪 VÀO', { bg: '#ffe14d', size: 1.05, fontSize: 36, depthTest: true });
      doorBadge.position.set(0, 4.45, fz + 0.85);

      g.add(frame, door, canopy);
      detailGroup.add(doorWin, knob, matGlow, doorBadge);
    }
  }

  // Storefront striped awning on front face (for enterable / legacy solid shops)
  if (!b.doorEnterable && b.style !== 'house' && arch !== 'villa' && !isHotel) {
    const awningW = Math.min(b.w * 0.78, 10.2);
    const awning = new THREE.Mesh(
      getBoxGeo(awningW, 0.42, 1.9),
      arch === 'shophouse' || arch === 'kiosk'
        ? getAwningMat(accent, '#fffdf5', roofSeed)
        : crayonMat(accent, roofSeed),
    );
    awning.castShadow = false;
    awning.receiveShadow = true;
    awning.position.set(0, b.enterable ? 5.2 : 3.6, b.d / 2 + 0.9);
    awning.rotation.x = 0.22;
    addInkOutline(awning);
    g.add(awning);
  }

  // =========================================================================
  // ARCHETYPE-SPECIFIC LAYERED CRAYON ARCHITECTURE
  // =========================================================================
  let roofBaseY = b.h;
  let roofW = b.w;
  let roofD = b.d;
  const flatRoofFeatures = new Set(['pool', 'helipad', 'garden', 'billboard', 'ac_units', 'water_tower', 'neon_crown']);
  const needsFlatRoof = !!(b.roofFeature && flatRoofFeatures.has(b.roofFeature));

  if (arch === 'art_deco' && !isHotel) {
    // Horizontal turquoise & coral neon accent bands wrapping upper facade
    const bandA = new THREE.Mesh(
      getBoxGeo(b.w + 0.24, 0.34, b.d + 0.24),
      getNightGlowMat('#4df5ff', glowList, 0.38),
    );
    bandA.position.y = Math.max(3.9, b.h - 1.35);
    const bandB = new THREE.Mesh(
      getBoxGeo(b.w + 0.24, 0.3, b.d + 0.24),
      getNightGlowMat(b.neon || '#ff7eb6', glowList, 0.38),
    );
    bandB.position.y = Math.max(3.2, b.h - 0.55);
    g.add(bandA, bandB);

    // Stepped pastel Art Deco crown/parapet (front & back stepped ziggurat crest when rooftop is used, else full stepped crown)
    if (needsFlatRoof) {
      const crest1 = detailBox(b.w * 0.86, 1.15, 0.55, accent, roofSeed);
      crest1.position.set(0, b.h + 0.58, b.d / 2 - 0.28);
      const crest2 = detailBox(b.w * 0.52, 1.0, 0.55, b.color, wallSeed);
      crest2.position.set(0, b.h + 1.55, b.d / 2 - 0.28);
      g.add(crest1, crest2);
    } else {
      const tier1 = detailBox(b.w * 0.84, 1.2, b.d * 0.84, accent, roofSeed);
      tier1.position.y = b.h + 0.6;
      const tier2 = detailBox(b.w * 0.54, 1.15, b.d * 0.54, b.color, wallSeed);
      tier2.position.y = b.h + 1.75;
      const finial = detailCyl(0.12, 0.28, 1.4, 6, '#ffe14d', 1);
      finial.position.y = b.h + 2.95;
      g.add(tier1, tier2, finial);
      roofBaseY = b.h + 2.32;
      roofW = b.w * 0.54;
      roofD = b.d * 0.54;
    }
  } else if (arch === 'glass_tower' && !isHotel) {
    // Sleek stepped modern podium belt + corner piers (clears walk-in doorway!)
    const podiumY = b.enterable ? 5.55 : Math.min(3.85, b.h * 0.35);
    const belt = detailBox(b.w + 0.42, 0.44, b.d + 0.42, '#eef5fa', 1);
    belt.position.y = podiumY;
    g.add(belt);

    for (const [cx, cz] of [
      [-b.w / 2 - 0.04, -b.d / 2 - 0.04],
      [b.w / 2 + 0.04, -b.d / 2 - 0.04],
      [-b.w / 2 - 0.04, b.d / 2 + 0.04],
      [b.w / 2 + 0.04, b.d / 2 + 0.04],
    ]) {
      const pier = detailBox(0.56, podiumY, 0.56, '#dce8f2', 2);
      pier.position.set(cx, podiumY / 2, cz);
      g.add(pier);
    }

    // Recessed glossy penthouse tier on top
    if (b.h >= 12) {
      const pentW = b.w * 0.76;
      const pentD = b.d * 0.76;
      const pentH = 2.2;
      const pent = new THREE.Mesh(
        getBoxGeo(pentW, pentH, pentD),
        [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat],
      );
      pent.castShadow = false;
      pent.receiveShadow = true;
      pent.position.y = b.h + pentH / 2;
      addInkOutline(pent);
      g.add(pent);
      roofBaseY = b.h + pentH;
      roofW = pentW;
      roofD = pentD;
    }
  } else if (arch === 'shophouse' && !isHotel) {
    // Lit pastel shopfront display windows flanking the front entrance
    if (b.w >= 7.5) {
      const winW = Math.min(2.4, (b.w - 3.6) * 0.44);
      if (winW >= 0.9) {
        const winMat = getBasicMat('#fff4c2');
        for (const sx of [-(b.w / 2 - winW / 2 - 0.45), (b.w / 2 - winW / 2 - 0.45)]) {
          const disp = new THREE.Mesh(getBoxGeo(winW, 2.0, 0.16), winMat);
          disp.position.set(sx, 1.55, b.d / 2 + 0.06);
          addInkOutline(disp);
          const sill = detailBox(winW + 0.2, 0.22, 0.3, accent, roofSeed);
          sill.position.set(sx, 0.52, b.d / 2 + 0.12);
          detailGroup.add(disp, sill);
        }
      }
    }
    // Crisp parapet top lip
    const lip = detailBox(b.w + 0.22, 0.48, b.d + 0.22, accent, roofSeed);
    lip.position.y = b.h + 0.24;
    g.add(lip);
    roofBaseY = b.h + 0.48;
  } else if (arch === 'villa') {
    if (needsFlatRoof) {
      // Mediterranean warm terracotta rimmed flat roof terrace so rooftop features sit flush
      const rim = detailBox(b.w + 0.4, 0.55, b.d + 0.4, accent, roofSeed);
      rim.position.y = b.h + 0.27;
      g.add(rim);
      roofBaseY = b.h + 0.55;
    } else {
      // Warm angled pitched crayon roof
      const pitchH = Math.min(4.6, Math.max(2.6, Math.min(b.w, b.d) * 0.42));
      const roof = new THREE.Mesh(
        getConeGeo(Math.max(b.w, b.d) * 0.75, pitchH, 4),
        crayonMat(accent, roofSeed),
      );
      roof.position.y = b.h + pitchH / 2;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = false;
      roof.receiveShadow = true;
      addInkOutline(roof, 30);
      g.add(roof);
      roofBaseY = b.h + pitchH;
    }
    // Cute front window planter boxes
    if (b.w >= 7 && !isHotel) {
      for (const sx of [-b.w * 0.32, b.w * 0.32]) {
        const boxP = detailBox(1.5, 0.34, 0.42, '#d49a6a', 1);
        boxP.position.set(sx, 2.35, b.d / 2 + 0.22);
        const bush = new THREE.Mesh(getSphereGeo(0.32, 7, 5), crayonMat('#59c959', 2));
        bush.position.set(sx, 2.68, b.d / 2 + 0.24);
        const flw = new THREE.Mesh(getSphereGeo(0.11, 6, 4), getBasicMat('#ff7eb6'));
        flw.position.set(sx + 0.22, 2.86, b.d / 2 + 0.34);
        detailGroup.add(boxP, bush, flw);
      }
    }
  } else if (arch === 'loft' && !isHotel) {
    // Warm brick/studio loft parapet + skylight glass panel + planter boxes
    const cornice = detailBox(b.w + 0.32, 0.5, b.d + 0.32, '#c97b4b', 1);
    cornice.position.y = b.h + 0.25;
    g.add(cornice);
    roofBaseY = b.h + 0.5;
    if (!needsFlatRoof) {
      const skyFrame = detailBox(b.w * 0.45, 0.45, b.d * 0.42, '#3a3538', 1);
      skyFrame.position.set(b.w * 0.14, roofBaseY + 0.22, -b.d * 0.1);
      const skyGlass = new THREE.Mesh(getPlaneGeo(b.w * 0.4, b.d * 0.36), getGlassMat('#bfe9ff', 0.65));
      skyGlass.rotation.x = -Math.PI / 2;
      skyGlass.position.set(b.w * 0.14, roofBaseY + 0.47, -b.d * 0.1);
      detailGroup.add(skyFrame, skyGlass);
    }
  } else if (arch === 'civic' && !isHotel && !b.bays) {
    // Monumental front portico columns + classical cornice band & triangular pediment
    const cornice = detailBox(b.w + 0.55, 0.65, b.d + 0.55, '#fbf7ec', 1);
    cornice.position.y = b.h - 0.1;
    g.add(cornice);

    const colH = Math.min(b.h - 0.8, 7.2);
    const colXs = b.w >= 12
      ? [-b.w * 0.42, -b.w * 0.24, b.w * 0.24, b.w * 0.42]
      : [-Math.max(2.1, b.w * 0.36), Math.max(2.1, b.w * 0.36)];
    for (const cx of colXs) {
      const col = detailCyl(0.32, 0.36, colH, 8, '#fbf7ec', 1);
      col.position.set(cx, colH / 2, b.d / 2 + 0.45);
      const cap = detailBox(0.88, 0.28, 0.88, accent, roofSeed);
      cap.position.set(cx, colH + 0.14, b.d / 2 + 0.45);
      g.add(col, cap);
    }
    const lintelBar = detailBox(Math.min(b.w * 0.92, (Math.abs(colXs[0]) * 2) + 1.2), 0.55, 0.95, '#fbf7ec', 2);
    lintelBar.position.set(0, colH + 0.52, b.d / 2 + 0.45);
    const emblem = new THREE.Mesh(getSphereGeo(0.38, 8, 6), crayonMat('#ffe14d', 1));
    emblem.position.set(0, colH + 0.54, b.d / 2 + 0.95);
    g.add(lintelBar);
    detailGroup.add(emblem);
    roofBaseY = b.h + 0.22;
  } else if (arch === 'industrial' && !isHotel) {
    // Corrugated pastel warehouse roof ridges + loading bay door + side vent duct
    const ridgeCount = Math.max(2, Math.min(3, Math.floor(b.d / 5)));
    const ridgeSpan = (b.d - 1.2) / ridgeCount;
    if (!needsFlatRoof) {
      for (let r = 0; r < ridgeCount; r++) {
        const rz = -b.d / 2 + 0.6 + ridgeSpan * (r + 0.5);
        const ridge = detailBox(b.w - 0.5, 0.85, ridgeSpan * 0.72, accent, propSeed(r + 1));
        ridge.position.set(0, b.h + 0.42, rz);
        ridge.rotation.x = 0.18;
        g.add(ridge);
      }
      roofBaseY = b.h + 0.85;
    }
    // Side rolled loading bay door (opposite mural side if mural exists)
    const baySide = b.muralSeed && (b.muralSeed % 2 !== 0) ? -1 : 1;
    const bayW = Math.min(b.d * 0.45, 4.2);
    const bayDoor = detailBox(0.18, 3.2, bayW, '#cfd6de', 2);
    bayDoor.position.set(baySide * (b.w / 2 + 0.08), 1.6, 0);
    const bayTop = detailBox(0.28, 0.36, bayW + 0.4, '#ffe14d', 1);
    bayTop.position.set(baySide * (b.w / 2 + 0.1), 3.35, 0);
    detailGroup.add(bayDoor, bayTop);
  } else if (arch === 'kiosk' && !isHotel) {
    // Compact colorful street-food / boba stall overhanging striped roof + glowing signboard
    const roof = new THREE.Mesh(
      getBoxGeo(b.w + 1.3, 0.48, b.d + 1.3),
      getAwningMat(accent, '#fffdf5', roofSeed),
    );
    roof.castShadow = false;
    roof.receiveShadow = true;
    roof.position.set(0, b.h + 0.28, 0.18);
    roof.rotation.x = 0.1;
    addInkOutline(roof);
    g.add(roof);

    const glowRim = new THREE.Mesh(
      getBoxGeo(b.w + 1.36, 0.2, b.d + 1.36),
      getNightGlowMat(b.neon || '#ffe14d', glowList, 0.48),
    );
    glowRim.position.set(0, b.h + 0.05, 0.18);
    g.add(glowRim);

    if (b.doorEnterable) {
      const ledge = detailBox(0.65, 0.24, Math.min(b.d * 0.72, 3.6), '#ffe14d', 1, {}, false);
      ledge.position.set(b.w / 2 + 0.32, 1.05, 0);
      detailGroup.add(ledge);
    } else {
      const ledge = detailBox(Math.min(b.w * 0.82, 4.6), 0.24, 0.65, '#ffe14d', 1, {}, false);
      ledge.position.set(0, 1.05, b.d / 2 + 0.35);
      detailGroup.add(ledge);
    }
    roofBaseY = b.h + 0.56;
  } else if (b.style === 'house' && !isHotel) {
    // Legacy fallback for house style without explicit arch
    const roof = new THREE.Mesh(getConeGeo(Math.max(b.w, b.d) * 0.76, 4.5, 4), crayonMat(accent, roofSeed));
    roof.position.y = b.h + 2.25;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = false;
    addInkOutline(roof, 30);
    g.add(roof);
    roofBaseY = b.h + 4.5;
  }

  // =========================================================================
  // MODULAR URBAN ADD-ONS: VERTICAL SIGN, BALCONIES, PATIO, MURALS, NEON & ROOF FEATURES
  // =========================================================================

  // Glowing neon trim strips around building roof edge (art_deco already has dual bands)
  if (b.neon && arch !== 'art_deco') {
    const nMat = getNightGlowMat(b.neon, glowList, 0.34);
    const strip = new THREE.Mesh(getBoxGeo(b.w + 0.3, 0.4, b.d + 0.3), nMat);
    strip.position.y = b.h - 0.35;
    g.add(strip);
  }

  // Glowing vertical neon blade sign projecting out on front-right corner!
  if (b.verticalSign && !isHotel) {
    const vsH = Math.min(5.6, Math.max(2.6, b.h * 0.42));
    const vsW = 1.1;
    const vsY = Math.max(vsH / 2 + 2.6, Math.min(b.h - vsH / 2 - 0.3, b.h * 0.6));
    const vsNeon = b.neon || '#4df5ff';
    const vsTex = verticalSignTexture(b.verticalSign, '#241c3b', '#fffdf5', vsNeon);
    const vsMatKey = `vsignMat|${b.verticalSign}|${vsNeon}`;
    let vsFaceMat = matCache.get(vsMatKey);
    if (!vsFaceMat) {
      vsFaceMat = new THREE.MeshBasicMaterial({ map: vsTex });
      vsFaceMat.userData.shared = true;
      matCache.set(vsMatKey, vsFaceMat);
    }
    const vsBorderMat = getNightGlowMat(vsNeon, glowList, 0.5);
    const blade = new THREE.Mesh(
      getBoxGeo(vsW, vsH, 0.28),
      [vsBorderMat, vsBorderMat, vsBorderMat, vsBorderMat, vsFaceMat, vsFaceMat],
    );
    blade.position.set(b.w / 2 + vsW / 2 + 0.22, vsY, b.d / 2 - 0.55);
    addInkOutline(blade);

    // Neon glow halo frame around vertical blade sign
    const glowBorder = new THREE.Mesh(getBoxGeo(vsW + 0.16, vsH + 0.16, 0.14), vsBorderMat);
    glowBorder.position.copy(blade.position);

    // Twin iron mounting struts
    for (const dy of [-vsH * 0.32, vsH * 0.32]) {
      const strut = detailBox(0.32, 0.14, 0.14, '#26221f', 1, {}, false);
      strut.position.set(b.w / 2 + 0.14, vsY + dy, b.d / 2 - 0.55);
      g.add(strut);
    }
    g.add(blade, glowBorder);
  }

  // Upper balconies with crisp ink railings & planter boxes (in LOD detailGroup; skip civic portico!)
  if (b.hasBalcony && !isHotel && arch !== 'civic' && b.h >= 7.0) {
    const balW = Math.min(b.w * 0.64, 7.2);
    const balD = 0.85;
    const startY = b.enterable ? 6.1 : 5.6;
    const balLevels = b.h >= 13.5 ? [startY, startY + 4.0] : [startY];
    for (const by of balLevels) {
      if (by + 1.4 > b.h) continue;
      const slab = detailBox(balW, 0.22, balD, '#fbf7ec', 1);
      slab.position.set(0, by, b.d / 2 + balD / 2);
      const railTop = detailBox(balW, 0.1, 0.1, '#26221f', 1, {}, false);
      railTop.position.set(0, by + 0.88, b.d / 2 + balD - 0.06);
      const railGlass = new THREE.Mesh(getPlaneGeo(balW - 0.2, 0.72), getGlassMat('#bfe9ff', 0.38));
      railGlass.position.set(0, by + 0.48, b.d / 2 + balD - 0.06);
      detailGroup.add(slab, railTop, railGlass);

      for (const px of [-balW / 2 + 0.08, 0, balW / 2 - 0.08]) {
        const post = detailBox(0.1, 0.84, 0.1, '#26221f', 1, {}, false);
        post.position.set(px, by + 0.46, b.d / 2 + balD - 0.06);
        detailGroup.add(post);
      }
      // Cute balcony planter box
      const planter = detailBox(Math.min(1.6, balW * 0.32), 0.26, 0.28, '#d49a6a', 2, {}, false);
      planter.position.set(-balW * 0.26, by + 0.24, b.d / 2 + balD - 0.24);
      const shrub = new THREE.Mesh(getSphereGeo(0.24, 6, 5), crayonMat('#59c959', 1));
      shrub.position.set(-balW * 0.26, by + 0.48, b.d / 2 + balD - 0.24);
      detailGroup.add(planter, shrub);
    }
  }

  // Outdoor sidewalk café patio: 1–2 tiny crayon umbrella tables + chairs flanking doorway (in LOD detailGroup!)
  if (b.hasPatio && !isHotel) {
    const patioZ = b.d / 2 + 1.38;
    const minDoorClear = b.enterable ? ((b.doorW || 4.4) / 2 + 0.95) : 2.35;
    if (b.w >= minDoorClear * 2 + 1.8) {
      const px = Math.min(b.w / 2 - 0.85, Math.max(minDoorClear, b.w * 0.36));
      for (let pi = 0; pi < 2; pi++) {
        const patio = buildCafePatio3D(index + pi + 1);
        patio.scale.setScalar(0.66);
        patio.position.set(pi === 0 ? -px : px, 0, patioZ);
        detailGroup.add(patio);
      }
    } else if (b.w >= 5.6) {
      const patio = buildCafePatio3D(index + 1);
      patio.scale.setScalar(0.6);
      patio.position.set(-(b.w * 0.36), 0, patioZ);
      detailGroup.add(patio);
    }
  }

  // Crayon Street-Art Graffiti Mural flush on one side wall (in LOD detailGroup!)
  if (b.muralSeed && !isHotel) {
    const side = (b.muralSeed % 2 === 0) ? -1 : 1;
    const mW = Math.min(b.d * 0.72, 9.4);
    const mH = Math.min(b.h * 0.56, 6.2);
    const mTex = muralTexture(b.muralSeed);
    const mKey = `muralMat|${propSeed(b.muralSeed, 6)}`;
    let mMat = matCache.get(mKey);
    if (!mMat) {
      mMat = new THREE.MeshToonMaterial({ map: mTex });
      mMat.userData.shared = true;
      matCache.set(mKey, mMat);
    }
    const mural = new THREE.Mesh(getPlaneGeo(mW, mH), mMat);
    mural.position.set(
      side * (b.w / 2 + 0.06),
      Math.min(b.h - mH / 2 - 0.35, Math.max(mH / 2 + 0.45, 3.6)),
      0,
    );
    mural.rotation.y = side * (Math.PI / 2);
    detailGroup.add(mural);
  }

  // Rooftop Label Signboard (kept visible on root for clear landmark navigation)
  if (b.label && b.style !== 'house' && arch !== 'villa') {
    const signW = Math.min(b.w * 0.92, 14);
    const signH = arch === 'kiosk' ? 1.55 : 2.65;
    const signGeo = getBoxGeo(signW, signH, 0.46);
    const sMat = getSignMat(b.label, accent, INK_STR);
    const sideM = crayonMat(accent, roofSeed);
    const sign = new THREE.Mesh(signGeo, [sideM, sideM, sideM, sideM, sMat, sMat]);
    sign.castShadow = false;
    const signZ = (arch === 'art_deco' && needsFlatRoof) ? b.d / 2 + 0.16 : b.d / 2 - 0.52;
    sign.position.set(0, b.h + signH / 2 + (arch === 'kiosk' ? 0.62 : 0.35), signZ);
    addInkOutline(sign);
    g.add(sign);
  }

  // =========================================================================
  // ROOFTOP DETAILS (b.roofFeature)
  // =========================================================================
  if (!isHotel && b.roofFeature) {
    const rMaxW = Math.max(3.0, roofW - 1.4);
    const rMaxD = Math.max(3.0, roofD - 1.4);

    if (b.roofFeature === 'pool') {
      const pW = Math.min(rMaxW * 0.72, 6.4);
      const pD = Math.min(rMaxD * 0.56, 4.6);
      const rim = detailBox(pW + 0.7, 0.36, pD + 0.7, '#fbf7ec', 1);
      rim.position.set(0, roofBaseY + 0.18, -0.3);
      const water = new THREE.Mesh(
        getPlaneGeo(pW, pD),
        getBasicMat('#4df5ff', { transparent: true, opacity: 0.9 }),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, roofBaseY + 0.38, -0.3);
      // Pink inflatable float ring
      const floatRing = new THREE.Mesh(getTorusGeo(0.55, 0.18, 7, 14), crayonMat('#ff7eb6', 1));
      floatRing.rotation.x = Math.PI / 2;
      floatRing.position.set(pW * 0.16, roofBaseY + 0.44, -0.2);
      addInkOutline(floatRing, 40);
      detailGroup.add(rim, water, floatRing);
      // Tiny rooftop loungers
      for (const lx of [-pW * 0.3, pW * 0.3]) {
        const lng = detailBox(0.85, 0.24, 1.75, '#ffe14d', lx > 0 ? 1 : 2);
        lng.position.set(lx, roofBaseY + 0.14, pD / 2 + 0.75);
        detailGroup.add(lng);
      }
    } else if (b.roofFeature === 'garden') {
      const lawn = new THREE.Mesh(
        getBoxGeo(rMaxW * 0.88, 0.24, rMaxD * 0.82),
        crayonMat('#6ad464', 1, { border: false }),
      );
      lawn.position.set(0, roofBaseY + 0.12, -0.2);
      detailGroup.add(lawn);
      const palmOffsets = [
        [-rMaxW * 0.28, -rMaxD * 0.2],
        [rMaxW * 0.28, -rMaxD * 0.2],
        [0, -rMaxD * 0.26],
      ];
      palmOffsets.forEach(([px, pz], pi) => {
        const pot = detailCyl(0.42, 0.32, 0.55, 7, '#d49a6a', propSeed(pi + 1));
        pot.position.set(px, roofBaseY + 0.42, pz);
        const trunk = detailCyl(0.12, 0.16, 1.5, 6, '#b57b45', 1);
        trunk.position.set(px, roofBaseY + 1.35, pz);
        const crown = new THREE.Mesh(getConeGeo(1.05, 0.95, 6), crayonMat('#59c959', propSeed(pi + 2)));
        crown.position.set(px, roofBaseY + 2.25, pz);
        addInkOutline(crown, 35);
        detailGroup.add(pot, trunk, crown);
      });
      const bench = detailBox(2.0, 0.42, 0.65, '#ffe14d', 1);
      bench.position.set(0, roofBaseY + 0.34, rMaxD * 0.2);
      detailGroup.add(bench);
    } else if (b.roofFeature === 'billboard') {
      const bbW = Math.min(rMaxW * 0.96, 10.6);
      const bbH = Math.min(4.6, bbW * 0.48);
      const bbZ = b.label ? -roofD * 0.16 : 0;
      const bbTex = billboardTexture(index + 1);
      const friendSpec = FRIEND_BILLBOARD_SPECS[b.id] || null;
      let bbMat;
      if (friendSpec) {
        bbMat = new THREE.MeshBasicMaterial({ map: bbTex });
        g.userData.friendBillboard = { mat: bbMat, spec: friendSpec, tex: bbTex };
      } else {
        const bbKey = `bbMat|${propSeed(index + 1, 6)}`;
        bbMat = matCache.get(bbKey);
        if (!bbMat) {
          bbMat = new THREE.MeshBasicMaterial({ map: bbTex });
          bbMat.userData.shared = true;
          matCache.set(bbKey, bbMat);
        }
      }
      const frameMat = crayonMat('#26221f', 1);
      const board = new THREE.Mesh(
        getBoxGeo(bbW, bbH, 0.42),
        [frameMat, frameMat, frameMat, frameMat, bbMat, bbMat],
      );
      board.position.set(0, roofBaseY + bbH / 2 + 1.5, bbZ);
      addInkOutline(board);
      const neonBar = new THREE.Mesh(
        getBoxGeo(bbW + 0.25, 0.24, 0.55),
        getNightGlowMat(b.neon || '#ffe14d', glowList, 0.52),
      );
      neonBar.position.set(0, roofBaseY + bbH + 1.65, bbZ);
      g.add(board, neonBar);
      for (const sx of [-bbW * 0.34, bbW * 0.34]) {
        const leg = detailBox(0.32, 1.75, 0.32, '#3a3538', 1, {}, false);
        leg.position.set(sx, roofBaseY + 0.85, bbZ);
        detailGroup.add(leg);
      }
    } else if (b.roofFeature === 'ac_units') {
      for (let k = 0; k < 2; k++) {
        const ux = (k === 0 ? -1 : 1) * Math.min(1.6, rMaxW * 0.24);
        const unit = detailBox(1.85, 1.1, 1.55, '#dcd8cf', k + 1);
        unit.position.set(ux, roofBaseY + 0.55, -rMaxD * 0.14);
        const vent = detailBox(1.3, 0.65, 0.1, '#4c494d', 1, {}, false);
        vent.position.set(ux, roofBaseY + 0.58, -rMaxD * 0.14 + 0.78);
        detailGroup.add(unit, vent);
      }
    } else if (b.roofFeature === 'water_tower') {
      const tx = -rMaxW * 0.2;
      const tz = -rMaxD * 0.16;
      for (const [lx, lz] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) {
        const leg = detailBox(0.22, 2.2, 0.22, '#8b5e3c', 1, {}, false);
        leg.position.set(tx + lx, roofBaseY + 1.1, tz + lz);
        detailGroup.add(leg);
      }
      const barrel = detailCyl(1.15, 1.15, 2.1, 10, '#c98a4b', 2);
      barrel.position.set(tx, roofBaseY + 3.15, tz);
      const hoop = detailCyl(1.2, 1.2, 0.16, 10, '#3a3538', 1, {}, false);
      hoop.position.set(tx, roofBaseY + 3.15, tz);
      const cap = new THREE.Mesh(getConeGeo(1.35, 1.1, 10), crayonMat('#504e54', 1));
      cap.position.set(tx, roofBaseY + 4.75, tz);
      addInkOutline(cap, 35);
      detailGroup.add(barrel, hoop, cap);
    } else if (b.roofFeature === 'neon_crown') {
      const crownColor = b.neon || '#4df5ff';
      const crownMat = getNightGlowMat(crownColor, glowList, 0.45);
      const halo = new THREE.Mesh(getBoxGeo(roofW + 0.45, 0.48, roofD + 0.45), crownMat);
      halo.position.y = roofBaseY + 0.26;
      const topHalo = new THREE.Mesh(getBoxGeo(roofW * 0.72, 0.38, roofD * 0.72), getNightGlowMat('#ff4fd8', glowList, 0.45));
      topHalo.position.y = roofBaseY + 1.45;
      g.add(halo, topHalo);
      for (const [cx, cz] of [
        [-roofW * 0.44, -roofD * 0.44],
        [roofW * 0.44, -roofD * 0.44],
        [-roofW * 0.44, roofD * 0.44],
        [roofW * 0.44, roofD * 0.44],
      ]) {
        const fin = new THREE.Mesh(getBoxGeo(0.32, 1.9, 0.32), crownMat);
        fin.position.set(cx, roofBaseY + 0.95, cz);
        g.add(fin);
      }
    } else if (b.roofFeature === 'helipad') {
      const padR = Math.min(rMaxW, rMaxD) * 0.44;
      const pad = detailCyl(padR, padR + 0.15, 0.22, 14, '#504e54', 1);
      pad.position.set(0, roofBaseY + 0.11, -0.15);
      const hScale = Math.min(1.0, padR / 3.4);
      const hMat = getBasicMat('#ffe14d');
      const hL = new THREE.Mesh(getPlaneGeo(0.45 * hScale, 2.8 * hScale), hMat);
      hL.rotation.x = -Math.PI / 2; hL.position.set(-0.95 * hScale, roofBaseY + 0.24, -0.15);
      const hR = new THREE.Mesh(getPlaneGeo(0.45 * hScale, 2.8 * hScale), hMat);
      hR.rotation.x = -Math.PI / 2; hR.position.set(0.95 * hScale, roofBaseY + 0.24, -0.15);
      const hMid = new THREE.Mesh(getPlaneGeo(1.9 * hScale, 0.45 * hScale), hMat);
      hMid.rotation.x = -Math.PI / 2; hMid.position.set(0, roofBaseY + 0.246, -0.15);
      g.add(pad, hL, hR, hMid);
      const bMat = getNightGlowMat('#4df5ff', glowList, 0.55);
      for (const [bx, bz] of [[-padR * 0.72, -padR * 0.72], [padR * 0.72, -padR * 0.72], [-padR * 0.72, padR * 0.72], [padR * 0.72, padR * 0.72]]) {
        const dot = new THREE.Mesh(getSphereGeo(0.22, 6, 5), bMat);
        dot.position.set(bx, roofBaseY + 0.34, bz - 0.15);
        detailGroup.add(dot);
      }
    }
  } else if (!isHotel && b.style !== 'house' && arch !== 'villa' && arch !== 'kiosk') {
    // Default lightweight rooftop AC unit (LOD-culled in detailGroup)
    const ac = detailBox(2.2, 1.15, 1.85, '#dcd8cf', 1);
    ac.position.set(-roofW * 0.24, roofBaseY + 0.58, -roofD * 0.15);
    detailGroup.add(ac);
  } else if (isHotel && b.roofFeature === 'neon_crown') {
    // Hotel Meo keeps flat walkable rooftop; neon_crown wraps only the outer rim!
    const halo = new THREE.Mesh(
      getBoxGeo(b.w + 0.45, 0.42, b.d + 0.45),
      getNightGlowMat(b.neon || '#4df5ff', glowList, 0.45),
    );
    halo.position.y = b.h - 0.1;
    g.add(halo);
  }

  return g;
}

/**
 * Build a cozy self-contained 16m × 14m × 5.8m 3D interior room for any door-enterable building!
 * Supports 14 distinct themes:
 *   'cafe', 'shop', 'home', 'office', 'arcade', 'civic', 'beach', 'observatory',
 *   'bakery', 'gym', 'cinema', 'studio', 'rooftop_lounge', 'clinic'.
 */
export function buildInteriorRoom3D(theme, b = {}, interaction = {}, nightGlowList = null) {
  const group = new THREE.Group();
  const W = 16;
  const D = 14;
  const H = 5.8;

  const THEME_PALETTES = {
    cafe: { floor: '#fff3db', wall: '#ffe0c8', trim: '#ff9ebb', ceil: '#fff9ef', lamp: '#fff3a1' },
    shop: { floor: '#e9fff6', wall: '#ffeab8', trim: '#7ce8c8', ceil: '#fffdf5', lamp: '#fff3a1' },
    home: { floor: '#f5dec0', wall: '#e8f3ff', trim: '#ff9ebb', ceil: '#fff8f0', lamp: '#ffe6a3' },
    office: { floor: '#e6eef5', wall: '#dceeff', trim: '#4da6ff', ceil: '#f7fbff', lamp: '#e8f7ff' },
    arcade: { floor: '#2b2248', wall: '#392963', trim: '#ff4fd8', ceil: '#231942', lamp: '#4df5ff' },
    civic: { floor: '#f6f2e6', wall: '#d8ecff', trim: '#ffe14d', ceil: '#fbf7ec', lamp: '#fff7c2' },
    beach: { floor: '#ffe8a3', wall: '#b8f2eb', trim: '#ff944d', ceil: '#fff7df', lamp: '#fff1a8' },
    observatory: { floor: '#222452', wall: '#191a40', trim: '#ffe14d', ceil: '#121330', lamp: '#ffe885' },
    bakery: { floor: '#fff5e6', wall: '#ffd9e8', trim: '#ffb36b', ceil: '#fffaf2', lamp: '#ffe89c' },
    gym: { floor: '#4f5561', wall: '#c7f9e5', trim: '#ffe14d', ceil: '#f4fff9', lamp: '#fffbe0' },
    cinema: { floor: '#2b182e', wall: '#1e2144', trim: '#ff4d6d', ceil: '#14152b', lamp: '#ff9ebb' },
    studio: { floor: '#241c3b', wall: '#312456', trim: '#4df5ff', ceil: '#1a1330', lamp: '#ff4fd8' },
    rooftop_lounge: { floor: '#3b3252', wall: '#2c2547', trim: '#ff7eb6', ceil: '#13183b', lamp: '#ffe14d' },
    clinic: { floor: '#eefcf7', wall: '#d6f7ec', trim: '#5cd6ff', ceil: '#fbfffd', lamp: '#fffbe6' },
  };
  const pal = THEME_PALETTES[theme] || THEME_PALETTES.shop;

  // Floor (checkered crayon tile for bakery, cached!)
  let floorMat;
  if (theme === 'bakery') {
    floorMat = matCache.get('bakeryFloorMat');
    if (!floorMat) {
      floorMat = new THREE.MeshToonMaterial({ map: checkerFloorTexture('#ffd4e5', '#fff9ef', 1) });
      floorMat.userData.shared = true;
      matCache.set('bakeryFloorMat', floorMat);
    }
  } else {
    floorMat = crayonMat(pal.floor, 1, { border: false, repeat: theme === 'arcade' ? 1 : 4 });
  }
  const floor = new THREE.Mesh(getPlaneGeo(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Inward-facing walls (FrontSide) so third-person camera near any wall never gets occluded!
  const wallMat = crayonMat(pal.wall, 2, { border: true, repeat: 1 });
  const northWall = new THREE.Mesh(getPlaneGeo(W, H), wallMat);
  northWall.position.set(0, H / 2, -D / 2);

  const southWall = new THREE.Mesh(getPlaneGeo(W, H), wallMat);
  southWall.position.set(0, H / 2, D / 2);
  southWall.rotation.y = Math.PI;

  const westWall = new THREE.Mesh(getPlaneGeo(D, H), wallMat);
  westWall.position.set(-W / 2, H / 2, 0);
  westWall.rotation.y = Math.PI / 2;

  const eastWall = new THREE.Mesh(getPlaneGeo(D, H), wallMat);
  eastWall.position.set(W / 2, H / 2, 0);
  eastWall.rotation.y = -Math.PI / 2;

  const ceiling = new THREE.Mesh(getPlaneGeo(W, D), crayonMat(pal.ceil, 3, { border: false }));
  ceiling.position.set(0, H, 0);
  ceiling.rotation.x = Math.PI / 2;

  group.add(northWall, southWall, westWall, eastWall, ceiling);

  // Baseboards along walls
  const trimN = box(W - 0.1, 0.36, 0.16, pal.trim, 1);
  trimN.position.set(0, 0.18, -D / 2 + 0.08);
  const trimW = box(0.16, 0.36, D - 0.1, pal.trim, 2);
  trimW.position.set(-W / 2 + 0.08, 0.18, 0);
  const trimE = box(0.16, 0.36, D - 0.1, pal.trim, 2);
  trimE.position.set(W / 2 - 0.08, 0.18, 0);
  group.add(trimN, trimW, trimE);

  // Warm hanging ceiling lamp
  const cord = cyl(0.05, 0.05, 0.9, 6, '#3a3538', 1);
  cord.position.set(0, H - 0.45, 0);
  const shade = new THREE.Mesh(getConeGeo(0.95, 0.55, 10), crayonMat(pal.trim, 2));
  shade.position.set(0, H - 0.95, 0);
  addInkOutline(shade, 35);
  const bulbMat = getNightGlowMat(pal.lamp, nightGlowList, { opacity: 0.9, minOpacity: 0.72, maxOpacity: 1.0 });
  const bulb = new THREE.Mesh(getSphereGeo(0.28, 8, 6), bulbMat);
  bulb.position.set(0, H - 1.22, 0);
  group.add(cord, shade, bulb);

  // South exit doorway frame at z = 6.4..6.85 + glowing green exit mat at z = 5.4
  const frameL = box(0.38, 3.4, 0.38, pal.trim, 1);
  frameL.position.set(-1.45, 1.7, 6.65);
  const frameR = box(0.38, 3.4, 0.38, pal.trim, 1);
  frameR.position.set(1.45, 1.7, 6.65);
  const frameTop = box(3.3, 0.45, 0.42, pal.trim, 2);
  frameTop.position.set(0, 3.45, 6.65);
  const exitDoor = new THREE.Mesh(
    getPlaneGeo(2.55, 3.15),
    crayonMat('#c97b4b', 1),
  );
  exitDoor.position.set(0, 1.58, 6.82);
  exitDoor.rotation.y = Math.PI;
  const exitMat = new THREE.Mesh(
    getPlaneGeo(3.2, 1.8),
    getBasicMat('#7cff6b', { transparent: true, opacity: 0.78 }),
  );
  exitMat.rotation.x = -Math.PI / 2;
  exitMat.position.set(0, 0.03, 5.4);
  const exitSignMesh = new THREE.Mesh(
    getPlaneGeo(3.4, 0.85),
    getSignMat('🚪 RA NGOÀI', '#a3ff9e', '#26221f'),
  );
  exitSignMesh.position.set(0, 4.25, 6.72);
  exitSignMesh.rotation.y = Math.PI;
  addInkOutline(exitSignMesh);
  group.add(frameL, frameR, frameTop, exitDoor, exitMat, exitSignMesh);

  // Back wall title banner (raised cleanly above lower wall boards & cinema screen)
  if (b?.label) {
    const isCinema = theme === 'cinema';
    const banner = new THREE.Mesh(
      getBoxGeo(isCinema ? 5.6 : 6.4, isCinema ? 0.9 : 1.15, 0.14),
      getSignMat(b.label, pal.trim, INK_STR),
    );
    banner.position.set(0, isCinema ? 5.15 : 5.05, -D / 2 + 0.12);
    addInkOutline(banner);
    group.add(banner);
  }

  // Shared counter/desk helper placed cleanly in front of NPC worker at (0, 0, -2.5)
  const addCounter = (color = pal.trim, w = 4.2, z = -1.35) => {
    const counter = box(w, 1.15, 0.95, color, 1);
    counter.position.set(0, 0.58, z);
    group.add(counter);
    return counter;
  };

  // Theme-specific 3D furniture & props!
  if (theme === 'cafe') {
    addCounter('#d49a6a', 4.4, -1.35);
    const machine = box(0.95, 0.85, 0.65, '#ff7eb6', 2);
    machine.position.set(-1.1, 1.58, -1.35);
    const shaker = cyl(0.18, 0.15, 0.55, 8, '#7ce8c8', 1);
    shaker.position.set(0.8, 1.44, -1.35);
    group.add(machine, shaker);

    const menuBoard = new THREE.Mesh(
      getBoxGeo(4.6, 1.4, 0.16),
      getSignMat('☕ MENU TRÀ SỮA & CÀ PHÊ', '#26221f', '#ffe14d'),
    );
    menuBoard.position.set(0, 3.25, -D / 2 + 0.14);
    addInkOutline(menuBoard);
    group.add(menuBoard);

    for (const [tx, tz] of [[-4.8, 0.8], [-4.8, 3.6], [4.8, 1.8]]) {
      const leg = cyl(0.14, 0.24, 0.88, 8, '#5c463c', 1);
      leg.position.set(tx, 0.44, tz);
      const top = cyl(0.95, 0.95, 0.14, 12, '#ffe14d', 2);
      top.position.set(tx, 0.92, tz);
      const cup = cyl(0.14, 0.11, 0.36, 8, '#7ce8c8', 3);
      cup.position.set(tx + 0.2, 1.17, tz);
      const straw = cyl(0.03, 0.03, 0.24, 6, '#ff4fd8', 4);
      straw.position.set(tx + 0.2, 1.42, tz);
      group.add(leg, top, cup, straw);
      for (const sx of [-1.25, 1.25]) {
        const chair = box(0.55, 0.58, 0.55, '#ff9ebb', sx > 0 ? 1 : 2);
        chair.position.set(tx + sx, 0.29, tz);
        group.add(chair);
      }
    }
  } else if (theme === 'shop') {
    addCounter('#ff9ebb', 4.0, -1.35);
    const reg = box(0.8, 0.48, 0.65, '#ffe14d', 2);
    reg.position.set(0.9, 1.38, -1.35);
    group.add(reg);

    const promo = new THREE.Mesh(
      getBoxGeo(4.4, 1.3, 0.16),
      getSignMat('🛍️ SIÊU SALE BÚT SÁP ★', '#ff5d73', '#fffdf5'),
    );
    promo.position.set(0, 3.15, -D / 2 + 0.14);
    addInkOutline(promo);
    group.add(promo);

    const itemCols = ['#ff4fd8', '#4df5ff', '#ffe14d', '#7cff6b', '#b892ff'];
    for (const [sx, sz, rot] of [[-6.5, -1.2, Math.PI / 2], [-6.5, 2.5, Math.PI / 2], [6.5, -1.2, -Math.PI / 2], [6.5, 2.5, -Math.PI / 2]]) {
      const shelf = box(2.8, 2.8, 0.9, '#f4c7ab', 1);
      shelf.position.set(sx, 1.4, sz);
      shelf.rotation.y = rot;
      group.add(shelf);
      for (let k = 0; k < 3; k++) {
        const toy = box(0.55, 0.55, 0.55, itemCols[(k + (sx > 0 ? 2 : 0)) % itemCols.length], k + 1);
        toy.position.set(sx + (sx > 0 ? -0.45 : 0.45), 3.08, sz - 0.8 + k * 0.8);
        group.add(toy);
      }
    }
  } else if (theme === 'home') {
    addCounter('#d49a6a', 3.4, -1.35);
    const rug = new THREE.Mesh(getPlaneGeo(7.5, 5.2), crayonMat('#ff9ebb', 2, { border: true }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.02, 1.8);
    group.add(rug);

    // Cozy bed in back-left corner
    const bedFrame = box(2.8, 0.65, 3.8, '#d49a6a', 1);
    bedFrame.position.set(-5.6, 0.33, -4.2);
    const mattress = box(2.6, 0.35, 3.6, '#7ce8c8', 2);
    mattress.position.set(-5.6, 0.82, -4.2);
    const pillow = box(1.8, 0.25, 0.75, '#fffdf5', 3);
    pillow.position.set(-5.6, 1.1, -5.4);
    group.add(bedFrame, mattress, pillow);

    // Pastel sofa + coffee table + flat crayon TV
    const sofa = box(3.6, 0.95, 1.35, '#b892ff', 1);
    sofa.position.set(-4.6, 0.48, 2.2);
    sofa.rotation.y = Math.PI / 2;
    const sofaBack = box(3.6, 0.75, 0.35, '#9d74eb', 2);
    sofaBack.position.set(-5.15, 1.15, 2.2);
    sofaBack.rotation.y = Math.PI / 2;
    const coffeeTbl = box(1.8, 0.5, 2.2, '#ffe14d', 3);
    coffeeTbl.position.set(-2.2, 0.25, 2.2);

    const tvStand = box(1.1, 0.85, 2.8, '#5c463c', 1);
    tvStand.position.set(5.9, 0.43, 2.0);
    const tv = box(0.24, 1.65, 2.5, '#26221f', 2);
    tv.position.set(6.05, 1.72, 2.0);
    const screen = new THREE.Mesh(getPlaneGeo(2.2, 1.35), getBasicMat('#6ec6ff'));
    screen.position.set(5.91, 1.72, 2.0);
    screen.rotation.y = -Math.PI / 2;

    const pot = cyl(0.45, 0.32, 0.7, 8, '#ff7eb6', 1);
    pot.position.set(5.8, 0.35, -4.8);
    const leaf = new THREE.Mesh(getSphereGeo(0.7, 8, 6), crayonMat('#59c959', 2));
    leaf.position.set(5.8, 1.15, -4.8);
    group.add(sofa, sofaBack, coffeeTbl, tvStand, tv, screen, pot, leaf);
  } else if (theme === 'office') {
    addCounter('#8fd3ff', 4.8, -1.35);
    const monitor = box(1.1, 0.78, 0.14, '#26221f', 1);
    monitor.position.set(-0.6, 1.62, -1.35);
    const monScreen = new THREE.Mesh(getPlaneGeo(0.95, 0.62), getBasicMat('#4df5ff'));
    monScreen.position.set(-0.6, 1.62, -1.27);
    group.add(monitor, monScreen);

    const board = new THREE.Mesh(
      getBoxGeo(4.8, 1.8, 0.16),
      getSignMat('📊 TRỤ SỞ MÈOWAMI', '#2d6a4f', '#fffdf5'),
    );
    board.position.set(0, 3.05, -D / 2 + 0.14);
    addInkOutline(board);
    group.add(board);

    // Golden vault safe on right & bookshelf on left
    const vault = box(2.4, 2.8, 2.0, '#ffd84a', 2);
    vault.position.set(5.8, 1.4, -4.2);
    const dial = cyl(0.42, 0.42, 0.22, 10, '#e2e5ec', 1);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(5.8, 1.5, -3.15);

    const shelf = box(2.6, 3.2, 0.9, '#b57b45', 3);
    shelf.position.set(-5.8, 1.6, -4.4);
    const bookColors = ['#ff5d73', '#4da6ff', '#ffe14d', '#7ce8c8'];
    for (let k = 0; k < 4; k++) {
      const book = box(0.45, 0.75, 0.65, bookColors[k], k + 1);
      book.position.set(-6.5 + k * 0.48, 3.55, -4.4);
      group.add(book);
    }
    group.add(vault, dial, shelf);
  } else if (theme === 'arcade') {
    // Neon checkerboard tiles across floor
    for (let ix = -3; ix <= 3; ix++) {
      for (let iz = -2; iz <= 2; iz++) {
        if ((ix + iz) % 2 !== 0) continue;
        const tile = new THREE.Mesh(getPlaneGeo(2.0, 2.0), getBasicMat('#4df5ff', { transparent: true, opacity: 0.35 }));
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(ix * 2.0, 0.02, iz * 2.2);
        group.add(tile);
      }
    }
    addCounter('#ff4fd8', 3.8, -1.35);

    // 4 glowing arcade cabinets
    const cabCols = ['#ff4fd8', '#4df5ff', '#ffe14d', '#7cff6b'];
    const cabPos = [[-6.4, -1.6, Math.PI / 2], [-6.4, 2.2, Math.PI / 2], [6.4, -1.6, -Math.PI / 2], [6.4, 2.2, -Math.PI / 2]];
    cabPos.forEach(([cx, cz, rot], i) => {
      const cab = new THREE.Group();
      cab.position.set(cx, 0, cz);
      cab.rotation.y = rot;
      const body = box(1.3, 2.6, 1.15, cabCols[i], i + 1);
      body.position.y = 1.3;
      const scrMat = getBasicMat(cabCols[(i + 1) % 4], { transparent: true, opacity: 0.92 });
      const scr = new THREE.Mesh(getPlaneGeo(0.95, 0.75), scrMat);
      scr.position.set(0, 1.8, 0.59);
      const joy = cyl(0.05, 0.05, 0.25, 6, '#ffe14d', 1);
      joy.position.set(-0.2, 1.25, 0.65);
      cab.add(body, scr, joy);
      group.add(cab);
    });

    // Prize claw machine in back-left
    const clawBase = box(1.6, 1.2, 1.6, '#ff7eb6', 1);
    clawBase.position.set(-5.4, 0.6, -4.8);
    const clawGlass = new THREE.Mesh(getBoxGeo(1.5, 1.6, 1.5), getGlassMat('#bfe9ff', 0.42));
    clawGlass.position.set(-5.4, 2.0, -4.8);
    addInkOutline(clawGlass);
    const clawTop = box(1.65, 0.4, 1.65, '#ffe14d', 2);
    clawTop.position.set(-5.4, 3.0, -4.8);
    group.add(clawBase, clawGlass, clawTop);
  } else if (theme === 'civic') {
    addCounter('#4da6ff', 4.6, -1.35);
    const flag = new THREE.Mesh(
      getBoxGeo(4.4, 1.5, 0.14),
      getSignMat('★ CỜ MÈOWAMI CITY ★', '#ff7eb6', '#ffe14d'),
    );
    flag.position.set(-2.5, 3.15, -D / 2 + 0.14);
    addInkOutline(flag);

    const cork = box(3.6, 1.8, 0.16, '#d49a6a', 1);
    cork.position.set(3.2, 3.05, -D / 2 + 0.14);
    for (let k = 0; k < 4; k++) {
      const note = box(0.55, 0.62, 0.08, k % 2 ? '#ffe14d' : '#7ce8c8', k + 1);
      note.position.set(2.0 + k * 0.78, 3.1 + (k % 2 ? 0.15 : -0.15), -D / 2 + 0.26);
      group.add(note);
    }

    for (const bx of [-5.2, 5.2]) {
      const bench = buildStreetBench3D(bx > 0 ? 1 : 2);
      bench.position.set(bx, 0, 2.4);
      bench.rotation.y = bx > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(bench);
    }
    group.add(flag, cork);
  } else if (theme === 'beach') {
    // Tiki straw canopy bar
    addCounter('#f4a261', 4.4, -1.35);
    for (const px of [-2.0, 2.0]) {
      const post = cyl(0.14, 0.16, 2.8, 6, '#b57b45', 1);
      post.position.set(px, 2.4, -1.35);
      group.add(post);
    }
    const strawRoof = new THREE.Mesh(getConeGeo(3.2, 1.2, 4), crayonMat('#ffd166', 2));
    strawRoof.position.set(0, 4.1, -1.35);
    strawRoof.rotation.y = Math.PI / 4;
    addInkOutline(strawRoof, 30);
    group.add(strawRoof);

    // Surfboard rack on left
    const surfCols = ['#ff4fd8', '#4df5ff', '#ffe14d'];
    surfCols.forEach((col, i) => {
      const board = box(0.62, 2.6, 0.14, col, i + 1);
      board.position.set(-6.5, 1.35, -2.5 + i * 1.1);
      board.rotation.y = Math.PI / 2;
      board.rotation.x = -0.15;
      group.add(board);
    });

    // Beach loungers + palm planters
    for (const lx of [-4.4, 4.4]) {
      const lounger = box(1.3, 0.42, 2.6, '#ff7eb6', lx > 0 ? 1 : 2);
      lounger.position.set(lx, 0.22, 2.6);
      const back = box(1.3, 0.65, 0.22, '#ffe14d', 3);
      back.position.set(lx, 0.6, 1.45);
      back.rotation.x = 0.45;
      group.add(lounger, back);
    }
    const planter = cyl(0.65, 0.5, 0.8, 8, '#d49a6a', 1);
    planter.position.set(5.8, 0.4, -4.5);
    const frond = new THREE.Mesh(getConeGeo(1.4, 1.6, 6), crayonMat('#59c959', 2));
    frond.position.set(5.8, 1.7, -4.5);
    addInkOutline(frond, 35);
    group.add(planter, frond);
  } else if (theme === 'observatory') {
    addCounter('#4a3580', 4.0, -1.35);
    // Starry decorations on walls
    for (let i = 0; i < 14; i++) {
      const star = new THREE.Mesh(
        getSphereGeo(0.18 + (i % 2) * 0.08, 6, 5),
        getBasicMat(i % 3 === 0 ? '#4df5ff' : '#ffe14d'),
      );
      star.position.set(-6.8 + (i * 1.05) % 13.6, 2.2 + (i % 4) * 0.85, -D / 2 + 0.1);
      group.add(star);
    }
    const moon = new THREE.Mesh(getSphereGeo(0.55, 8, 8), getBasicMat('#ffe14d'));
    moon.position.set(-5.2, 4.4, -D / 2 + 0.14);
    group.add(moon);

    // Raised pedestal + giant crayon Telescope!
    const ped = cyl(2.2, 2.6, 0.75, 10, '#dcd8cf', 1);
    ped.position.set(4.5, 0.38, -2.5);
    const mount = cyl(0.32, 0.45, 1.8, 8, '#26221f', 2);
    mount.position.set(4.5, 1.6, -2.5);
    const scope = cyl(0.55, 0.38, 3.6, 10, '#ffd84a', 3);
    scope.position.set(4.5, 2.8, -2.5);
    scope.rotation.z = -0.65;
    scope.rotation.x = 0.25;
    const lens = new THREE.Mesh(getCylGeo(0.52, 0.52, 0.14, 10), getBasicMat('#4df5ff'));
    lens.position.set(5.55, 3.9, -2.1);
    lens.rotation.z = -0.65;
    lens.rotation.x = 0.25;

    // Globe on stand
    const gStand = cyl(0.22, 0.5, 1.25, 8, '#d49a6a', 1);
    gStand.position.set(-4.8, 0.62, -2.8);
    const globe = new THREE.Mesh(getSphereGeo(0.85, 12, 10), crayonMat('#4da6ff', 2));
    globe.position.set(-4.8, 1.95, -2.8);
    addInkOutline(globe, 35);
    group.add(ped, mount, scope, lens, gStand, globe);
  } else if (theme === 'bakery') {
    // Glass pastry showcase counter with colorful crayon cakes & donuts!
    addCounter('#ffd9e8', 4.8, -1.35);
    const showcase = new THREE.Mesh(getBoxGeo(4.5, 0.95, 0.85), getGlassMat('#e0f7ff', 0.36));
    showcase.position.set(0, 1.62, -1.35);
    addInkOutline(showcase);
    group.add(showcase);

    // Tiered pastel birthday cake inside showcase
    const cake1 = cyl(0.38, 0.4, 0.32, 10, '#ff9ebb', 1);
    cake1.position.set(-1.25, 1.32, -1.35);
    const cake2 = cyl(0.25, 0.27, 0.24, 10, '#ffe14d', 2);
    cake2.position.set(-1.25, 1.6, -1.35);
    const berry = new THREE.Mesh(getSphereGeo(0.08, 6, 5), getBasicMat('#ff4d6d'));
    berry.position.set(-1.25, 1.78, -1.35);
    group.add(cake1, cake2, berry);

    // Colorful frosted crayon donuts on display tray
    const donutCols = ['#ff7eb6', '#4df5ff', '#ffe14d', '#b892ff'];
    donutCols.forEach((col, i) => {
      const donut = new THREE.Mesh(getTorusGeo(0.18, 0.08, 6, 12), crayonMat(col, i + 1));
      donut.rotation.x = Math.PI / 2;
      donut.position.set(-0.2 + i * 0.56, 1.28, -1.35);
      addInkOutline(donut, 40);
      group.add(donut);
    });

    // Warm glowing brick bakery oven in back-left corner
    const ovenBase = box(2.8, 1.3, 2.2, '#e07a5f', 1);
    ovenBase.position.set(-5.6, 0.65, -4.8);
    const ovenDome = new THREE.Mesh(
      getDomeGeo(1.3, 10, 8, Math.PI * 0.55),
      crayonMat('#d46a4e', 2),
    );
    ovenDome.position.set(-5.6, 1.28, -4.8);
    addInkOutline(ovenDome, 35);
    const chimney = cyl(0.28, 0.32, 2.6, 8, '#c95e42', 1);
    chimney.position.set(-5.6, 3.6, -4.8);
    const fireMat = getBasicMat('#ff8c2b', { transparent: true, opacity: 0.94 });
    const fireGlow = new THREE.Mesh(getBoxGeo(1.05, 0.72, 0.16), fireMat);
    fireGlow.position.set(-5.6, 1.55, -3.65);
    group.add(ovenBase, ovenDome, chimney, fireGlow);

    // Back-wall menu sign + right pastry display shelf
    const menu = new THREE.Mesh(
      getBoxGeo(4.6, 1.25, 0.16),
      getSignMat('🥐 TIỆM BÁNH MÈO NGỌT', '#ffb36b', INK_STR),
    );
    menu.position.set(0, 3.1, -D / 2 + 0.14);
    addInkOutline(menu);
    group.add(menu);

    const rack = box(2.6, 2.8, 0.9, '#f4c7ab', 2);
    rack.position.set(5.6, 1.4, -4.8);
    group.add(rack);
    for (let k = 0; k < 3; k++) {
      const loaf = box(0.62, 0.34, 0.46, k % 2 ? '#f4a261' : '#ffe14d', k + 1);
      loaf.position.set(4.85 + k * 0.75, 2.98, -4.75);
      group.add(loaf);
    }

    // Two cozy pink café tables on the sides
    for (const tx of [-4.8, 4.8]) {
      const leg = cyl(0.14, 0.24, 0.85, 8, '#d49a6a', 1);
      leg.position.set(tx, 0.43, 2.2);
      const top = cyl(0.95, 0.95, 0.14, 12, '#ff9ebb', 2);
      top.position.set(tx, 0.9, 2.2);
      const stool = cyl(0.32, 0.32, 0.56, 8, '#ffe14d', 1);
      stool.position.set(tx + (tx < 0 ? 1.15 : -1.15), 0.28, 2.2);
      group.add(leg, top, stool);
    }
  } else if (theme === 'gym') {
    // Bright mint & yellow studio rubber-mat zones + reception counter
    const matL = new THREE.Mesh(getPlaneGeo(4.6, 8.6), crayonMat('#7ce8c8', 1, { border: true }));
    matL.rotation.x = -Math.PI / 2;
    matL.position.set(-4.8, 0.02, 1.5);
    const matR = new THREE.Mesh(getPlaneGeo(4.6, 8.6), crayonMat('#ffe14d', 2, { border: true }));
    matR.rotation.x = -Math.PI / 2;
    matR.position.set(4.8, 0.02, 1.5);
    group.add(matL, matR);

    addCounter('#ffe14d', 4.0, -1.35);
    const gymSign = new THREE.Mesh(
      getBoxGeo(4.6, 1.2, 0.16),
      getSignMat('💪 PHÒNG TẬP SÁP MÀU ★', '#26221f', '#ffe14d'),
    );
    gymSign.position.set(0, 3.1, -D / 2 + 0.14);
    addInkOutline(gymSign);
    group.add(gymSign);

    // 2 detailed crayon treadmills on West side
    for (const tz of [0.2, 3.1]) {
      const belt = box(2.4, 0.24, 1.15, '#2b2726', 1);
      belt.position.set(-5.0, 0.14, tz);
      const deckTrim = box(2.5, 0.14, 1.24, '#ffe14d', 2);
      deckTrim.position.set(-5.0, 0.08, tz);
      for (const hz of [-0.52, 0.52]) {
        const post = box(0.14, 1.35, 0.14, '#3a3538', 1);
        post.position.set(-6.05, 0.85, tz + hz);
        group.add(post);
      }
      const consoleBox = box(0.45, 0.6, 1.18, '#ff5d73', 2);
      consoleBox.position.set(-6.0, 1.55, tz);
      consoleBox.rotation.z = -0.35;
      const scr = new THREE.Mesh(getPlaneGeo(0.9, 0.36), getBasicMat('#4df5ff'));
      scr.position.set(-5.76, 1.62, tz);
      scr.rotation.y = Math.PI / 2;
      group.add(belt, deckTrim, consoleBox, scr);
    }

    // Colorful dumbbell rack on East side
    const rack = box(0.95, 1.15, 3.6, '#3a3538', 1);
    rack.position.set(6.2, 0.58, -0.4);
    group.add(rack);
    const dbCols = ['#ff4fd8', '#4df5ff', '#ffe14d', '#7cff6b', '#ff5d73'];
    for (let i = 0; i < 5; i++) {
      const dz = -1.75 + i * 0.68;
      const bar = cyl(0.05, 0.05, 0.52, 6, '#dcd8cf', 1);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(6.1, 1.32, dz);
      for (const dx of [-0.22, 0.22]) {
        const wt = cyl(0.16, 0.16, 0.12, 8, dbCols[i], i + 1);
        wt.rotation.z = Math.PI / 2;
        wt.position.set(6.1 + dx, 1.32, dz);
        group.add(wt);
      }
      group.add(bar);
    }

    // Hanging red punching bag in front-right gym corner
    const chain = cyl(0.05, 0.05, 2.2, 6, '#3a3538', 1);
    chain.position.set(4.8, H - 1.1, 3.6);
    const bag = cyl(0.42, 0.44, 1.85, 10, '#e5322d', 1);
    bag.position.set(4.8, 2.65, 3.6);
    const bagBand = cyl(0.45, 0.45, 0.24, 10, '#ffe14d', 2);
    bagBand.position.set(4.8, 2.85, 3.6);
    group.add(chain, bag, bagBand);

    // Wide studio wall mirror on West wall
    const mirrorFrame = box(0.16, 2.6, 5.8, '#ffe14d', 1);
    mirrorFrame.position.set(-W / 2 + 0.1, 2.2, 1.6);
    const mirrorGlass = new THREE.Mesh(getPlaneGeo(5.4, 2.25), getBasicMat('#dff6ff'));
    mirrorGlass.position.set(-W / 2 + 0.2, 2.2, 1.6);
    mirrorGlass.rotation.y = Math.PI / 2;
    group.add(mirrorFrame, mirrorGlass);
  } else if (theme === 'cinema') {
    // Crimson aisle carpet down center
    const aisle = new THREE.Mesh(getPlaneGeo(2.8, D - 1.4), crayonMat('#c92a49', 1, { border: false }));
    aisle.rotation.x = -Math.PI / 2;
    aisle.position.set(0, 0.02, 0.4);
    group.add(aisle);

    // Giant glowing crayon movie screen on north back wall with velvet crimson curtains!
    const screenFrame = box(10.6, 3.55, 0.18, '#26221f', 1);
    screenFrame.position.set(0, 2.75, -D / 2 + 0.12);
    let scrMat = matCache.get('cinemaScreenMat');
    if (!scrMat) {
      scrMat = new THREE.MeshBasicMaterial({ map: cinemaScreenTexture(), transparent: true, opacity: 0.96 });
      scrMat.userData.shared = true;
      matCache.set('cinemaScreenMat', scrMat);
    }
    const movieScreen = new THREE.Mesh(getPlaneGeo(10.1, 3.15), scrMat);
    movieScreen.position.set(0, 2.75, -D / 2 + 0.24);
    group.add(screenFrame, movieScreen);

    for (const cx of [-5.85, 5.85]) {
      const curtain = box(1.15, 4.4, 0.36, '#b82442', cx > 0 ? 1 : 2);
      curtain.position.set(cx, 2.6, -D / 2 + 0.28);
      group.add(curtain);
    }

    // Popcorn kiosk counter at front-center in front of worker
    addCounter('#ff4d6d', 3.8, -1.35);
    const popperBase = box(0.9, 0.5, 0.72, '#ffe14d', 1);
    popperBase.position.set(1.1, 1.4, -1.35);
    const popperGlass = new THREE.Mesh(getBoxGeo(0.84, 0.72, 0.66), getGlassMat('#e0f7ff', 0.4));
    popperGlass.position.set(1.1, 2.0, -1.35);
    addInkOutline(popperGlass);
    const popcornHeap = new THREE.Mesh(getSphereGeo(0.28, 7, 5), crayonMat('#fff099', 2));
    popcornHeap.position.set(1.1, 1.82, -1.35);
    const bucket = cyl(0.22, 0.16, 0.44, 8, '#ff5d73', 2);
    bucket.position.set(-0.9, 1.38, -1.35);
    group.add(popperBase, popperGlass, popcornHeap, bucket);

    // 2 stepped rows of plush red cinema seats flanking the central aisle
    const rows = [
      { z: 1.0, rise: 0.22 },
      { z: 3.1, rise: 0.58 },
    ];
    for (const row of rows) {
      for (const side of [-1, 1]) {
        const riser = box(4.6, row.rise, 1.75, '#3b243f', 1);
        riser.position.set(side * 4.4, row.rise / 2, row.z);
        group.add(riser);
        for (let k = 0; k < 3; k++) {
          const sx = side * (2.9 + k * 1.45);
          const seat = box(1.05, 0.44, 0.92, '#d92647', k + 1);
          seat.position.set(sx, row.rise + 0.24, row.z);
          const seatBack = box(1.05, 0.92, 0.24, '#ff4d6d', k + 2);
          seatBack.position.set(sx, row.rise + 0.78, row.z + 0.36);
          group.add(seat, seatBack);
        }
      }
    }
  } else if (theme === 'studio') {
    // Neon purple & cyan acoustic foam panels lining West & East walls
    const panelCols = ['#7e4df5', '#4df5ff', '#ff4fd8', '#9d6bff'];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const pz = -3.4 + i * 2.25;
        const panel = box(0.18, 2.2, 1.55, panelCols[(i + (side > 0 ? 1 : 0)) % panelCols.length], i + 1);
        panel.position.set(side * (W / 2 - 0.12), 2.5, pz);
        group.add(panel);
      }
    }

    // Music mixing desk counter + glowing rainbow EQ faders + twin studio monitors
    addCounter('#26221f', 4.8, -1.35);
    const consoleTop = box(4.3, 0.18, 0.85, '#3b2e5e', 2);
    consoleTop.position.set(0, 1.24, -1.35);
    consoleTop.rotation.x = 0.18;
    group.add(consoleTop);
    const eqCols = ['#4df5ff', '#ff4fd8', '#ffe14d', '#7cff6b'];
    for (let i = 0; i < 6; i++) {
      const eqMat = getBasicMat(eqCols[i % eqCols.length], { transparent: true, opacity: 0.92 });
      const slider = new THREE.Mesh(getBoxGeo(0.32, 0.08, 0.48), eqMat);
      slider.position.set(-1.5 + i * 0.6, 1.34, -1.35);
      group.add(slider);
    }
    for (const sx of [-2.85, 2.85]) {
      const stand = cyl(0.08, 0.24, 1.6, 6, '#26221f', 1);
      stand.position.set(sx, 0.8, -1.55);
      const spk = box(0.68, 0.95, 0.62, '#3a3538', 2);
      spk.position.set(sx, 2.05, -1.55);
      const woofer = cyl(0.22, 0.22, 0.08, 10, '#ffe14d', 1);
      woofer.rotation.x = Math.PI / 2;
      woofer.position.set(sx, 1.92, -1.22);
      group.add(stand, spk, woofer);
    }

    // Glowing soundwave wall art on north back wall
    let swMat = matCache.get('studioSwMat');
    if (!swMat) {
      swMat = new THREE.MeshBasicMaterial({ map: soundwaveTexture(), transparent: true, opacity: 0.96 });
      swMat.userData.shared = true;
      matCache.set('studioSwMat', swMat);
    }
    const swArt = new THREE.Mesh(getBoxGeo(5.8, 1.65, 0.14), swMat);
    swArt.position.set(0, 3.05, -D / 2 + 0.14);
    addInkOutline(swArt);
    group.add(swArt);

    // Synth keyboard on stand on West side
    const kbStand = box(1.2, 1.05, 2.6, '#26221f', 1);
    kbStand.position.set(-5.4, 0.53, 1.6);
    const kbBody = box(0.95, 0.22, 2.8, '#ff4fd8', 2);
    kbBody.position.set(-5.4, 1.15, 1.6);
    const keys = box(0.52, 0.08, 2.55, '#fffdf5', 1);
    keys.position.set(-5.2, 1.28, 1.6);
    group.add(kbStand, kbBody, keys);

    // Colorful crayon guitar stand on East side (2 pastel electric guitars!)
    const gRack = box(0.85, 0.55, 2.6, '#26221f', 1);
    gRack.position.set(5.6, 0.28, 1.6);
    group.add(gRack);
    const gCols = ['#4df5ff', '#ff7eb6'];
    gCols.forEach((col, i) => {
      const gz = 1.0 + i * 1.25;
      const gBody = box(0.22, 0.92, 0.68, col, i + 1);
      gBody.position.set(5.55, 0.92, gz);
      gBody.rotation.z = 0.14;
      const gNeck = box(0.12, 1.15, 0.16, '#ffe14d', 2);
      gNeck.position.set(5.72, 1.85, gz);
      gNeck.rotation.z = 0.14;
      group.add(gBody, gNeck);
    });
  } else if (theme === 'rooftop_lounge') {
    // Open-feel starry skylight ceiling + perimeter beams
    const skyPanel = new THREE.Mesh(getPlaneGeo(W - 2.6, D - 2.6), getBasicMat('#0f1333'));
    skyPanel.rotation.x = Math.PI / 2;
    skyPanel.position.set(0, H - 0.03, 0);
    group.add(skyPanel);
    for (let i = 0; i < 20; i++) {
      const star = new THREE.Mesh(
        getSphereGeo(0.12 + (i % 3) * 0.05, 6, 4),
        getBasicMat(i % 3 === 0 ? '#4df5ff' : i % 3 === 1 ? '#ffe14d' : '#ff9ebb'),
      );
      star.position.set(-5.8 + ((i * 2.3) % 11.6), H - 0.12, -4.8 + ((i * 1.9) % 9.6));
      group.add(star);
    }

    // Glowing crisscrossed string lights overhead (stay warm & bright!)
    const stringBulbMat = getBasicMat('#ffe885', { transparent: true, opacity: 0.92 });
    for (const [x0, z0, x1, z1] of [[-6.8, -5.0, 6.8, 5.0], [6.8, -5.0, -6.8, 5.0]]) {
      for (let s = 1; s < 8; s++) {
        const u = s / 8;
        const bx = x0 + (x1 - x0) * u;
        const bz = z0 + (z1 - z0) * u;
        const sag = Math.sin(u * Math.PI) * 0.45;
        const fairy = new THREE.Mesh(getSphereGeo(0.13, 6, 5), stringBulbMat);
        fairy.position.set(bx, H - 0.55 - sag, bz);
        group.add(fairy);
      }
    }

    // Glowing neon cocktail / boba sky bar counter
    addCounter('#4a3573', 4.8, -1.35);
    const barNeonMat = getBasicMat('#4df5ff', { transparent: true, opacity: 0.92 });
    const barNeon = new THREE.Mesh(getBoxGeo(4.86, 0.18, 1.02), barNeonMat);
    barNeon.position.set(0, 1.12, -1.35);
    group.add(barNeon);
    const drinkCols = ['#ff4fd8', '#4df5ff', '#ffe14d', '#7cff6b'];
    drinkCols.forEach((col, i) => {
      const glass = cyl(0.12, 0.08, 0.38, 7, col, i + 1);
      glass.position.set(-1.35 + i * 0.9, 1.38, -1.35);
      group.add(glass);
    });

    // Pastel lounge sofas & glowing glass coffee tables on West & East sides
    for (const side of [-1, 1]) {
      const sofa = box(1.35, 0.85, 4.2, side < 0 ? '#ff9ebb' : '#7ce8c8', side < 0 ? 1 : 2);
      sofa.position.set(side * 5.6, 0.44, 1.6);
      const sBack = box(0.32, 0.72, 4.2, side < 0 ? '#ff7eb6' : '#58d4b0', 3);
      sBack.position.set(side * 6.18, 1.02, 1.6);
      const tbl = new THREE.Mesh(getBoxGeo(1.15, 0.44, 2.2), getGlassMat('#bfe9ff', 0.52));
      tbl.position.set(side * 3.8, 0.24, 1.6);
      addInkOutline(tbl);
      group.add(sofa, sBack, tbl);
    }

    // 4 lush potted corner palms
    for (const [px, pz] of [[-6.2, -5.2], [6.2, -5.2], [-6.2, 5.0], [6.2, 5.0]]) {
      const pot = cyl(0.52, 0.38, 0.78, 8, '#ff7eb6', 1);
      pot.position.set(px, 0.4, pz);
      const trunk = cyl(0.14, 0.18, 1.5, 6, '#b57b45', 1);
      trunk.position.set(px, 1.38, pz);
      const leaves = new THREE.Mesh(getConeGeo(1.25, 1.35, 6), crayonMat('#59c959', 2));
      leaves.position.set(px, 2.55, pz);
      addInkOutline(leaves, 35);
      group.add(pot, trunk, leaves);
    }
  } else if (theme === 'clinic') {
    // Clean mint/white wellness reception desk + pastel monitor & flower vase
    addCounter('#fffdf5', 4.6, -1.35);
    const deskTrim = box(4.68, 0.16, 1.0, '#5cd6ff', 1);
    deskTrim.position.set(0, 1.15, -1.35);
    const pc = box(0.85, 0.62, 0.12, '#26221f', 1);
    pc.position.set(-0.9, 1.56, -1.35);
    const pcScr = new THREE.Mesh(getPlaneGeo(0.72, 0.48), getBasicMat('#7ce8c8'));
    pcScr.position.set(-0.9, 1.56, -1.28);
    const vase = cyl(0.14, 0.18, 0.34, 8, '#ff9ebb', 1);
    vase.position.set(1.2, 1.4, -1.35);
    const flower = new THREE.Mesh(getSphereGeo(0.18, 7, 5), crayonMat('#ffe14d', 2));
    flower.position.set(1.2, 1.68, -1.35);
    group.add(deskTrim, pc, pcScr, vase, flower);

    // Cheerful crayon heart-plus banner + mint cross medallion on north back wall
    const heartBanner = new THREE.Mesh(
      getBoxGeo(5.2, 1.3, 0.16),
      getSignMat('💚 CHĂM SÓC & SPA MÈO ➕', '#fffdf5', '#2d9d78'),
    );
    heartBanner.position.set(0, 3.05, -D / 2 + 0.14);
    addInkOutline(heartBanner);
    const crossH = box(1.15, 0.34, 0.14, '#ff5d73', 1);
    crossH.position.set(-4.6, 3.1, -D / 2 + 0.14);
    const crossV = box(0.34, 1.15, 0.14, '#ff5d73', 1);
    crossV.position.set(-4.6, 3.1, -D / 2 + 0.16);
    group.add(heartBanner, crossH, crossV);

    // Cozy pet / chill beds on West & East sides
    for (const [bx, bz, col] of [[-5.0, 0.6, '#ff9ebb'], [-5.0, 3.2, '#ffe14d'], [5.0, 0.6, '#7ce8c8'], [5.0, 3.2, '#b892ff']]) {
      const base = box(2.3, 0.36, 1.75, '#fffdf5', 1);
      base.position.set(bx, 0.18, bz);
      const cushion = box(2.05, 0.24, 1.5, col, 2);
      cushion.position.set(bx, 0.44, bz);
      const pillow = box(0.62, 0.22, 1.1, '#fffdf5', 3);
      pillow.position.set(bx + (bx < 0 ? -0.62 : 0.62), 0.62, bz);
      group.add(base, cushion, pillow);
    }

    // Wellness supply cabinet + lush potted plants in corners
    const cabinet = box(2.2, 2.7, 0.85, '#fffdf5', 1);
    cabinet.position.set(5.4, 1.35, -4.8);
    const cabGlass = new THREE.Mesh(getPlaneGeo(1.75, 1.6), getGlassMat('#bfe9ff', 0.48));
    cabGlass.position.set(5.4, 1.6, -4.36);
    group.add(cabinet, cabGlass);

    for (const [px, pz] of [[-6.2, -5.0], [6.2, 5.2], [-6.2, 5.2]]) {
      const pot = cyl(0.46, 0.34, 0.68, 8, '#7ce8c8', 1);
      pot.position.set(px, 0.34, pz);
      const foliage = new THREE.Mesh(getSphereGeo(0.68, 8, 6), crayonMat('#59c959', 2));
      foliage.position.set(px, 1.12, pz);
      addInkOutline(foliage, 35);
      group.add(pot, foliage);
    }
  }

  // Animated NPC worker behind/near the desk at (0, 0, -2.5)
  const workerName = interaction?.workerName || b?.label || 'Chủ quán';
  const workerSeed = Math.abs([...String(b?.id || theme || 'room')].reduce((acc, ch) => acc + ch.charCodeAt(0), 0));
  const worker = buildShopWorker3D(workerName, workerSeed);
  worker.root.position.set(0, 0, -2.5);
  group.add(worker.root);

  return {
    group,
    worker,
    bounds: { minX: -7.0, maxX: 7.0, minZ: -6.0, maxZ: 6.0 },
    exitPos: { x: 0, z: 5.4 },
    npcPos: { x: 0, z: -2.0 },
  };
}

/**
 * Build the zigzag crayon ramps, balconies, and entrance sign on Khách Sạn Meo so Văn ngu can climb to the roof!
 */
export function buildHotelClimb3D(platforms) {
  const g = new THREE.Group();
  platforms.forEach((p, i) => {
    if (p.id === 'hotel-rooftop') return;
    const w = p.maxX - p.minX;
    const d = p.maxZ - p.minZ;
    const cx = (p.minX + p.maxX) / 2;
    const cz = (p.minZ + p.maxZ) / 2;

    if (p.axis === 'x') {
      const dy = p.y1 - p.y0;
      const len = Math.hypot(w, dy);
      const ang = Math.atan2(dy, w);
      const ramp = box(len, 0.45, d, p.color || '#ffe14d', propSeed(i + 1));
      ramp.position.set(cx, (p.y0 + p.y1) / 2 - 0.22, cz);
      ramp.rotation.z = ang;
      g.add(ramp);
    } else {
      const deck = box(w, 0.55, d, p.color || '#ff9ebb', propSeed(i + 2));
      deck.position.set(cx, p.y - 0.27, cz);
      g.add(deck);
      const pillar = box(0.65, p.y, 0.65, '#fbf7ec', 1);
      pillar.position.set(cx, p.y / 2, p.maxZ - 0.45);
      g.add(pillar);
    }
  });

  const arrowSign = badgeSprite('⬆️ LÊN SÂN THƯỢNG', { bg: '#ffe14d', size: 1.7, fontSize: 30 });
  arrowSign.position.set(15.5, 3.2, -33.5);
  g.add(arrowSign);

  return g;
}

/**
 * Build the Central Park Crayon Fountain.
 */
export function buildFountain3D(x = 28, z = 28) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const rim = cyl(5.6, 6.0, 0.7, 16, '#fbf7ec', 1);
  rim.position.y = 0.35;
  const pool = new THREE.Mesh(getCylGeo(5.1, 5.1, 0.6, 16), new THREE.MeshToonMaterial({ color: 0x5cd6ff }));
  pool.position.y = 0.42;
  const spout = cyl(0.7, 1.0, 1.8, 10, '#ffe14d', 2);
  spout.position.y = 1.0;
  g.add(rim, pool, spout);
  return g;
}

/**
 * Multi-modal Mèowami City vehicle dispatcher:
 * cars/vans/buses/SUV/limo/jeep, neon tandem bike, boats/yacht/airboat, bubble helicopter, and twin-prop airplane!
 */
export function buildVehicle3D(spec, nightGlowList = null) {
  if (spec.kind === 'bike') return buildBike3D(spec, nightGlowList);
  if (spec.kind === 'boat') return buildBoat3D(spec, nightGlowList);
  if (spec.kind === 'heli') return buildHeli3D(spec, nightGlowList);
  if (spec.kind === 'plane') return buildPlane3D(spec, nightGlowList);
  return buildCar3D(spec, nightGlowList);
}

function buildBike3D(spec, nightGlowList = null) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const seats = Array.isArray(spec.seats) && spec.seats.length ? spec.seats : defaultSeatsForSpec(spec);

  const frame = box(0.64, 0.58, 2.75, spec.color, 1);
  frame.position.set(0, 0.72, -0.05);
  const paintTargets = [frame];

  const fairing = box(0.74, 0.48, 0.85, spec.accent || '#ff4fd8', 2);
  fairing.position.set(0, 1.06, 0.92);
  const handle = box(1.12, 0.12, 0.14, '#26221f', 1);
  handle.position.set(0, 1.35, 0.76);
  const hl = new THREE.Mesh(getBoxGeo(0.34, 0.24, 0.14), new THREE.MeshBasicMaterial({ color: '#fff59d' }));
  hl.position.set(0, 1.05, 1.38);
  addInkOutline(hl);
  if (nightGlowList) {
    const halo = new THREE.Mesh(getSphereGeo(0.2, 6, 5), getNightGlowMat('#fff8b8', nightGlowList, 0.28));
    halo.position.set(0, 1.05, 1.46);
    chassis.add(halo);
  }

  // Glowing rear neon strip + taillight + twin exhaust nitro flames
  const neonStrip = new THREE.Mesh(getBoxGeo(0.56, 0.1, 0.45), getBasicMat('#ff4fd8'));
  neonStrip.position.set(0, 0.95, -1.28);
  const tl = new THREE.Mesh(getBoxGeo(0.34, 0.16, 0.12), new THREE.MeshBasicMaterial({ color: '#ff3344' }));
  tl.position.set(0, 0.84, -1.44);
  addInkOutline(tl);

  const nitroFlames = createNitroFlamesGroup({
    offsetsX: [-0.18, 0.18],
    y: 0.58,
    z: -1.45,
    outerRadius: 0.14,
    outerLen: 1.25,
    innerRadius: 0.08,
    innerLen: 0.8,
  });
  chassis.add(frame, fairing, handle, hl, neonStrip, tl, nitroFlames);

  // Visible tandem seat cushions
  addSeatCushionsAndWheel(chassis, seats, {
    seatW: 0.48,
    backH: 0.22,
    cushionColor: '#26221f',
    backColor: '#ff4fd8',
    addWheel: false,
    minCushionY: 1.02,
  });

  const wheels = [];
  const wGeo = getWheelGeo(0.46, 0.26, 12);
  const wMat = crayonMat('#2b2726', 1);
  for (const wz of [1.1, -1.1]) {
    const w = new THREE.Mesh(wGeo, wMat);
    w.position.set(0, 0.46, wz);
    addInkOutline(w, 35);
    root.add(w);
    wheels.push(w);
  }

  const headlights = [hl];
  const taillights = [tl];
  root.userData.headlights = headlights;
  root.userData.taillights = taillights;
  root.userData.nitroFlames = nitroFlames;
  return { root, chassis, wheels, paintTargets, headlights, taillights, nitroFlames, userData: root.userData };
}

function buildBoat3D(spec, nightGlowList = null) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const seats = Array.isArray(spec.seats) && spec.seats.length ? spec.seats : defaultSeatsForSpec(spec);
  const isYacht = !!(spec.yacht || spec.id === 'island-yacht' || seats.length >= 4 && !spec.airboat);
  const wid = isYacht ? 3.05 : spec.airboat ? 2.65 : 2.4;
  const len = isYacht ? 6.6 : 4.8;

  const hull = box(wid, 0.78, len, spec.color, 1);
  hull.position.y = 0.35;
  const paintTargets = [hull];

  const deck = box(wid - 0.32, 0.24, len - 1.0, spec.accent || '#ffe14d', 2);
  deck.position.set(0, 0.78, -0.2);

  const bow = new THREE.Mesh(getConeGeo(wid * 0.62, 1.75, 4), crayonMat(spec.color, 1));
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.42, len / 2 + 0.65);
  addInkOutline(bow, 35);
  paintTargets.push(bow);
  chassis.add(hull, deck, bow);

  // Navigation bow headlights & stern taillights + water-jet nitro flames
  const headlights = [];
  const taillights = [];
  const hlMat = new THREE.MeshBasicMaterial({ color: '#fff59d' });
  const tlMat = new THREE.MeshBasicMaterial({ color: '#ff3344' });
  for (const sx of [-wid * 0.3, wid * 0.3]) {
    const hl = new THREE.Mesh(getBoxGeo(0.28, 0.18, 0.12), hlMat);
    hl.position.set(sx, 0.72, len / 2 - 0.1);
    const tl = new THREE.Mesh(getBoxGeo(0.28, 0.18, 0.12), tlMat);
    tl.position.set(sx, 0.68, -len / 2 - 0.04);
    headlights.push(hl);
    taillights.push(tl);
    chassis.add(hl, tl);
  }
  if (nightGlowList) {
    const navGlow = new THREE.Mesh(getSphereGeo(0.22, 6, 5), getNightGlowMat('#fff8b8', nightGlowList, 0.25));
    navGlow.position.set(0, 0.78, len / 2 + 1.25);
    chassis.add(navGlow);
  }
  const nitroFlames = createNitroFlamesGroup({
    offsetsX: [-wid * 0.2, wid * 0.2],
    y: 0.42,
    z: -len / 2 - 0.1,
    outerRadius: 0.22,
    outerLen: 1.7,
    innerRadius: 0.12,
    innerLen: 1.1,
  });
  chassis.add(nitroFlames);

  // Visible seat cushions at each spec.seats[i]
  addSeatCushionsAndWheel(chassis, seats, {
    seatW: isYacht ? 0.62 : 0.54,
    backH: 0.44,
    cushionColor: isYacht ? '#fffdf5' : '#ff9ebb',
    backColor: isYacht ? '#ff7eb6' : '#f4a261',
    addWheel: !spec.airboat,
    wheelOffsetZ: 0.46,
    minCushionY: 0.96,
  });

  let rotor = null;
  if (spec.airboat) {
    const cage = cyl(1.05, 1.05, 0.35, 12, '#332e2c', 1);
    cage.rotation.x = Math.PI / 2;
    cage.position.set(0, 1.9, -len / 2 + 0.4);
    rotor = box(1.75, 0.22, 0.12, '#ffe14d', 2);
    rotor.position.set(0, 1.9, -len / 2 + 0.4);
    chassis.add(cage, rotor);
  } else if (isYacht) {
    // Luxury yacht sun-deck canopy + clear curved windshield + glowing front rail
    const ws = new THREE.Mesh(getBoxGeo(wid - 0.55, 0.68, 0.14), getGlassMat('#bfe9ff', 0.42));
    ws.position.set(0, 1.35, 1.55);
    ws.rotation.x = -0.35;
    addInkOutline(ws);
    const archL = box(0.22, 1.4, 0.28, '#fbf7ec', 1);
    archL.position.set(-wid / 2 + 0.25, 1.55, -0.2);
    const archR = box(0.22, 1.4, 0.28, '#fbf7ec', 1);
    archR.position.set(wid / 2 - 0.25, 1.55, -0.2);
    const canopy = box(wid - 0.2, 0.18, 2.4, '#ff7eb6', 2);
    canopy.position.set(0, 2.28, -0.3);
    chassis.add(ws, archL, archR, canopy);
  } else {
    const ws = new THREE.Mesh(getBoxGeo(wid - 0.5, 0.55, 0.16), getGlassMat('#bfe9ff', 0.42));
    ws.position.set(0, 1.18, 1.15);
    ws.rotation.x = -0.4;
    addInkOutline(ws);
    chassis.add(ws);
  }

  root.userData.headlights = headlights;
  root.userData.taillights = taillights;
  root.userData.nitroFlames = nitroFlames;
  return { root, chassis, wheels: [], rotor, paintTargets, headlights, taillights, nitroFlames, userData: root.userData };
}

function buildHeli3D(spec, nightGlowList = null) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const seats = Array.isArray(spec.seats) && spec.seats.length ? spec.seats : defaultSeatsForSpec(spec);

  // Wide 4-seat floor & lower fuselage + clear bubble glass + generous-headroom roof cap
  const baseFloor = box(2.55, 0.42, 4.3, spec.color, 1);
  baseFloor.position.set(0, 0.85, 0.25);
  const paintTargets = [baseFloor];

  const roof = box(2.4, 0.32, 3.8, spec.color, 1);
  roof.position.set(0, 3.35, 0.15);
  paintTargets.push(roof);

  const backBulk = box(2.45, 2.25, 0.65, spec.accent || '#ff5d8f', 2);
  backBulk.position.set(0, 2.08, -1.5);

  // Wide bubble glass so all 4 passengers inside are clearly visible!
  const glassMat = getGlassMat('#bfe9ff', 0.42);
  const frontGlass = new THREE.Mesh(getBoxGeo(2.35, 2.15, 0.14), glassMat);
  frontGlass.position.set(0, 2.1, 2.1);
  frontGlass.rotation.x = -0.18;
  addInkOutline(frontGlass);

  const sideL = new THREE.Mesh(getPlaneGeo(3.2, 2.1), glassMat);
  sideL.position.set(-1.24, 2.1, 0.3);
  sideL.rotation.y = -Math.PI / 2;
  const sideR = new THREE.Mesh(getPlaneGeo(3.2, 2.1), glassMat);
  sideR.position.set(1.24, 2.1, 0.3);
  sideR.rotation.y = Math.PI / 2;

  const tail = box(0.6, 0.65, 3.9, spec.accent || '#ff5d8f', 2);
  tail.position.set(0, 2.05, -3.55);
  const fin = box(0.24, 1.5, 0.9, spec.color, 1);
  fin.position.set(0, 2.55, -5.25);
  paintTargets.push(fin);

  const hl = new THREE.Mesh(getSphereGeo(0.2, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff59d' }));
  hl.position.set(0, 0.86, 2.42);
  const tl = new THREE.Mesh(getSphereGeo(0.18, 6, 5), new THREE.MeshBasicMaterial({ color: '#ff3344' }));
  tl.position.set(0, 3.35, -5.3);
  if (nightGlowList) {
    const glow = new THREE.Mesh(getSphereGeo(0.26, 6, 5), getNightGlowMat('#fff8b8', nightGlowList, 0.3));
    glow.position.set(0, 0.86, 2.5);
    chassis.add(glow);
  }
  const nitroFlames = createNitroFlamesGroup({
    offsetsX: [-0.48, 0.48],
    y: 2.1,
    z: -1.85,
    outerRadius: 0.22,
    outerLen: 1.65,
    innerRadius: 0.12,
    innerLen: 1.05,
  });

  chassis.add(baseFloor, roof, backBulk, frontGlass, sideL, sideR, tail, fin, hl, tl, nitroFlames);

  // Visible 4-seat cushions + cyclic stick
  addSeatCushionsAndWheel(chassis, seats, {
    seatW: 0.54,
    backH: 0.48,
    cushionColor: '#443835',
    backColor: '#5c463c',
    addWheel: true,
    wheelOffsetZ: 0.42,
    minCushionY: 1.15,
  });

  // Landing skids
  for (const sx of [-1.25, 1.25]) {
    const skid = box(0.2, 0.18, 3.8, '#332e2c', 1);
    skid.position.set(sx, 0.12, 0.3);
    const strutF = box(0.16, 0.72, 0.16, '#332e2c', 2);
    strutF.position.set(sx, 0.48, 1.15);
    const strutB = box(0.16, 0.72, 0.16, '#332e2c', 2);
    strutB.position.set(sx, 0.48, -0.65);
    chassis.add(skid, strutF, strutB);
  }

  // Spinning main rotor
  const mast = cyl(0.14, 0.16, 0.5, 8, '#332e2c', 1);
  mast.position.set(0, 3.72, 0.15);
  const rotor = new THREE.Group();
  rotor.position.set(0, 3.98, 0.15);
  const b1 = box(7.8, 0.1, 0.36, '#26221f', 1);
  const b2 = box(0.36, 0.1, 7.8, '#26221f', 1);
  rotor.add(b1, b2);
  chassis.add(mast, rotor);

  const headlights = [hl];
  const taillights = [tl];
  root.userData.headlights = headlights;
  root.userData.taillights = taillights;
  root.userData.nitroFlames = nitroFlames;
  return { root, chassis, wheels: [], rotor, paintTargets, headlights, taillights, nitroFlames, userData: root.userData };
}

/** Flyable 4-seat Wide-Cabin Twin-Prop Crayon Airplane for Sân Bay Meo Air! */
function buildPlane3D(spec, nightGlowList = null) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const seats = Array.isArray(spec.seats) && spec.seats.length ? spec.seats : defaultSeatsForSpec(spec);

  // Hollow wide cabin floor + rear fuselage + nose cone so 4 passengers inside are clearly seen!
  const cabinFloor = box(2.45, 0.48, 4.2, spec.color, 1);
  cabinFloor.position.set(0, 1.05, 0.35);
  const rearFuse = box(2.1, 1.75, 2.5, spec.color, 1);
  rearFuse.position.set(0, 1.72, -2.55);
  const cabinTop = box(2.25, 0.24, 3.4, spec.color, 1);
  cabinTop.position.set(0, 3.62, 0.15);
  const paintTargets = [cabinFloor, rearFuse, cabinTop];

  const nose = new THREE.Mesh(getConeGeo(1.18, 1.85, 6), crayonMat(spec.accent || '#ff5d8f', 2));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.48, 3.35);
  addInkOutline(nose, 35);

  const wing = box(11.4, 0.24, 2.3, spec.accent || '#ff5d8f', 2);
  wing.position.set(0, 1.38, 0.55);
  const tailWing = box(4.2, 0.2, 1.2, spec.accent || '#ff5d8f', 2);
  tailWing.position.set(0, 1.95, -3.1);
  const tailFin = box(0.24, 1.95, 1.3, spec.accent || '#ff5d8f', 2);
  tailFin.position.set(0, 2.85, -3.0);

  // Twin wing-mounted engine nacelles + wingtip lights
  const headlights = [];
  const taillights = [];
  const hlMat = new THREE.MeshBasicMaterial({ color: '#fff59d' });
  const tlMat = new THREE.MeshBasicMaterial({ color: '#ff3344' });
  for (const ex of [-2.6, 2.6]) {
    const eng = cyl(0.36, 0.38, 1.25, 8, '#3a3538', 1);
    eng.rotation.x = Math.PI / 2;
    eng.position.set(ex, 1.42, 1.45);
    const prop = box(1.35, 0.14, 0.08, '#ffe14d', 2);
    prop.position.set(ex, 1.42, 2.12);
    const hl = new THREE.Mesh(getSphereGeo(0.2, 6, 5), hlMat);
    hl.position.set(ex * 2.15, 1.42, 1.65);
    const tl = new THREE.Mesh(getSphereGeo(0.18, 6, 5), tlMat);
    tl.position.set(ex * 2.15, 1.42, -0.55);
    headlights.push(hl);
    taillights.push(tl);
    chassis.add(eng, prop, hl, tl);
  }
  if (nightGlowList) {
    const noseGlow = new THREE.Mesh(getSphereGeo(0.28, 6, 5), getNightGlowMat('#fff8b8', nightGlowList, 0.3));
    noseGlow.position.set(0, 1.48, 4.4);
    chassis.add(noseGlow);
  }
  const nitroFlames = createNitroFlamesGroup({
    offsetsX: [-2.6, 2.6],
    y: 1.42,
    z: 0.78,
    outerRadius: 0.28,
    outerLen: 2.2,
    innerRadius: 0.15,
    innerLen: 1.4,
  });

  // Clear wide cockpit canopy windows
  const glassMat = getGlassMat('#bfe9ff', 0.42);
  const frontGlass = new THREE.Mesh(getBoxGeo(2.15, 2.15, 0.14), glassMat);
  frontGlass.position.set(0, 2.42, 2.05);
  frontGlass.rotation.x = -0.24;
  addInkOutline(frontGlass);
  const sideL = new THREE.Mesh(getPlaneGeo(3.4, 2.1), glassMat);
  sideL.position.set(-1.12, 2.42, 0.2);
  sideL.rotation.y = -Math.PI / 2;
  const sideR = new THREE.Mesh(getPlaneGeo(3.4, 2.1), glassMat);
  sideR.position.set(1.12, 2.42, 0.2);
  sideR.rotation.y = Math.PI / 2;

  chassis.add(cabinFloor, rearFuse, cabinTop, nose, wing, tailWing, tailFin, frontGlass, sideL, sideR, nitroFlames);

  // 4 visible seats + flight yoke
  addSeatCushionsAndWheel(chassis, seats, {
    seatW: 0.5,
    backH: 0.5,
    cushionColor: '#4da6ff',
    backColor: '#2c3e8f',
    addWheel: true,
    wheelOffsetZ: 0.42,
    minCushionY: 1.42,
  });

  // Spinning nose propeller
  const rotor = box(2.65, 0.24, 0.14, '#26221f', 1);
  rotor.position.set(0, 1.48, 4.32);
  chassis.add(rotor);

  // Landing wheels
  const wheels = [];
  const wGeo = getWheelGeo(0.4, 0.24, 10);
  const wMat = crayonMat('#2b2726', 1);
  for (const [wx, wz] of [[-1.4, 1.2], [1.4, 1.2], [0, -2.8]]) {
    const w = new THREE.Mesh(wGeo, wMat);
    w.position.set(wx, 0.4, wz);
    addInkOutline(w, 35);
    root.add(w);
    wheels.push(w);
  }

  root.userData.headlights = headlights;
  root.userData.taillights = taillights;
  root.userData.nitroFlames = nitroFlames;
  return { root, chassis, wheels, rotor, paintTargets, headlights, taillights, nitroFlames, userData: root.userData };
}

/**
 * Giant Mèowami Crayon Ferris Wheel overlooking Golden Cat Beach & Pier!
 */
export function buildFerrisWheel3D(nightGlowList = null) {
  const g = new THREE.Group();
  for (const sx of [-5.2, 5.2]) {
    const leg1 = box(0.9, 24, 0.9, '#fbf7ec', 1);
    leg1.position.set(sx, 11, -2.5);
    leg1.rotation.x = 0.18;
    const leg2 = box(0.9, 24, 0.9, '#fbf7ec', 2);
    leg2.position.set(sx, 11, 2.5);
    leg2.rotation.x = -0.18;
    g.add(leg1, leg2);
  }

  const wheel = new THREE.Group();
  wheel.position.set(0, 22, 0);
  const rimMat = getNightGlowMat('#ff4fd8', nightGlowList, { opacity: 0.85, minOpacity: 0.45, maxOpacity: 1.0 });
  const rim = new THREE.Mesh(getTorusGeo(15, 0.45, 8, 24), rimMat);
  wheel.add(rim);

  const podColors = ['#ffe14d', '#4df5ff', '#ff7eb6', '#7cff6b', '#ffb36b', '#b892ff'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = box(0.28, 30, 0.28, '#fbf7ec', 1);
    spoke.rotation.z = a;
    wheel.add(spoke);

    const pod = box(2.1, 2.1, 2.4, podColors[i % podColors.length], propSeed(i));
    pod.position.set(Math.cos(a) * 15, Math.sin(a) * 15, 0);
    wheel.add(pod);
  }

  g.add(wheel);
  return { group: g, wheel };
}

/** Classic Beach Lifeguard Tower on stilts. */
export function buildLifeguardTower3D() {
  const g = new THREE.Group();
  for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
    const post = box(0.32, 3.6, 0.32, '#d49a6a', 1);
    post.position.set(sx, 1.8, sz);
    g.add(post);
  }
  const hut = box(3.8, 2.6, 3.8, '#4df5ff', 2);
  hut.position.y = 4.9;
  const roof = new THREE.Mesh(getConeGeo(3.2, 1.6, 4), crayonMat('#ff5d73', 1));
  roof.position.y = 7.0;
  roof.rotation.y = Math.PI / 4;
  addInkOutline(roof, 30);
  g.add(hut, roof);
  return g;
}

/** Crayon Street Lamp whose lantern glows warmly at Sunset & Night! */
export function buildStreetLamp3D(nightGlowList = null) {
  const g = new THREE.Group();
  const pole = detailCyl(0.14, 0.18, 6.2, 6, '#3a3538', 1, {}, false);
  pole.position.y = 3.1;
  const arm = detailBox(1.4, 0.18, 0.18, '#3a3538', 1, {}, false);
  arm.position.set(0.65, 6.1, 0);
  const bulbMat = getNightGlowMat('#fff3a1', nightGlowList, 0.45);
  const bulb = new THREE.Mesh(getSphereGeo(0.42, 8, 6), bulbMat);
  bulb.position.set(1.25, 5.85, 0);
  g.add(pole, arm, bulb);
  return g;
}

/** Cute crayon alligator for Đầm Lầy Cá Sấu Xanh! */
export function buildAlligator3D(seed = 1) {
  const g = new THREE.Group();
  const s = propSeed(seed);
  const body = box(1.1, 0.55, 3.2, '#4ea84e', s);
  body.position.y = 0.28;
  const snout = box(0.85, 0.4, 1.4, '#5cc45c', s);
  snout.position.set(0, 0.24, 2.1);
  const tail = box(0.6, 0.35, 1.8, '#3d8f3d', s);
  tail.position.set(0, 0.2, -2.3);
  g.add(body, snout, tail);
  return g;
}

/** Bright pink Mèowami Flamingo! */
export function buildFlamingo3D(seed = 1) {
  const g = new THREE.Group();
  const s = propSeed(seed);
  const leg = cyl(0.05, 0.05, 1.1, 5, '#ff85b3', s);
  leg.position.y = 0.55;
  const body = box(0.48, 0.42, 0.72, '#ff6fb5', s);
  body.position.y = 1.25;
  const neck = cyl(0.08, 0.1, 0.85, 6, '#ff6fb5', s);
  neck.position.set(0, 1.72, 0.28);
  const head = box(0.26, 0.24, 0.34, '#ff6fb5', s);
  head.position.set(0, 2.15, 0.4);
  g.add(leg, body, neck, head);
  return g;
}

/** Animated seagull gliding over Bãi Biển Mèo Vàng! */
export function buildSeagull3D() {
  const g = new THREE.Group();
  const body = box(0.28, 0.22, 0.75, '#fbf7ec', 1);
  const wingL = box(0.95, 0.06, 0.34, '#fbf7ec', 1);
  wingL.position.x = -0.52;
  const wingR = box(0.95, 0.06, 0.34, '#fbf7ec', 1);
  wingR.position.x = 0.52;
  g.add(body, wingL, wingR);
  return { group: g, wingL, wingR };
}

/** Painted Helipad at Beach for Trực Thăng Meo. */
export function buildHelipad3D() {
  const g = new THREE.Group();
  const pad = cyl(6.2, 6.5, 0.24, 16, '#504e54', 1);
  pad.position.y = 0.12;
  const hBarL = box(0.7, 0.08, 4.4, '#ffe14d', 1);
  hBarL.position.set(-1.5, 0.26, 0);
  const hBarR = box(0.7, 0.08, 4.4, '#ffe14d', 1);
  hBarR.position.set(1.5, 0.26, 0);
  const hMid = box(3.0, 0.08, 0.7, '#ffe14d', 1);
  hMid.position.set(0, 0.268, 0);
  g.add(pad, hBarL, hBarR, hMid);
  return g;
}

/**
 * Dynamic painted sky gradient dome + starry night sky!
 */
export function buildSkyDome3D() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const tex = canvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const updateGradient = (topHex, horizonHex) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, topHex);
    grad.addColorStop(0.55, horizonHex);
    grad.addColorStop(1, horizonHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 128);
    tex.needsUpdate = true;
  };
  updateGradient('#6bb8f5', '#c9ecff');

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(260, 20, 14),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }),
  );

  const starPos = [];
  const rand = seededRand(777);
  for (let i = 0; i < 240; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = rand() * Math.PI * 0.42;
    const r = 235;
    starPos.push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) + 12, r * Math.sin(phi) * Math.sin(theta));
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#fff8c8', size: 2.6, transparent: true, opacity: 0, fog: false });
  const stars = new THREE.Points(starGeo, starMat);

  return { dome, stars, starMat, updateGradient };
}

/** Massive Multi-Deck Crayon Cruise Ship ("DU THUYỀN MEO") docked at Cảng Mèowami! */
export function buildCruiseShip3D(nightGlowList = null) {
  const g = new THREE.Group();
  const hull = box(16, 6, 44, '#fbf7ec', 1);
  hull.position.y = 3.0;
  const waterline = box(16.4, 1.6, 44.4, '#ff5d73', 2);
  waterline.position.y = 0.8;
  const deck1 = box(14.5, 4.2, 36, '#fff8ee', 1);
  deck1.position.set(0, 8.1, -1);
  const deck2 = box(12.2, 3.6, 26, '#ffe8f3', 2);
  deck2.position.set(0, 12.0, -2);
  const bridge = box(10.5, 2.8, 9, '#bfe9ff', 1);
  bridge.position.set(0, 15.2, 7);
  const funnel = cyl(2.0, 2.5, 6.2, 10, '#ff7eb6', 1);
  funnel.position.set(0, 16.5, -5);
  const funnelBand = cyl(2.2, 2.3, 1.2, 10, '#ffe14d', 2);
  funnelBand.position.set(0, 18.2, -5);
  const pool = box(5.5, 0.3, 8.0, '#4df5ff', 1);
  pool.position.set(0, 13.9, -11);

  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.4 });
  const glowStrip = new THREE.Mesh(getBoxGeo(15.2, 0.5, 37), glowMat);
  glowStrip.position.set(0, 10.2, -1);
  if (nightGlowList) nightGlowList.push(glowMat);

  const shipSign = badgeSprite('🚢 DU THUYỀN MEO', { bg: '#ffe14d', size: 3.4, fontSize: 40 });
  shipSign.position.set(0, 22, 0);

  g.add(hull, waterline, deck1, deck2, bridge, funnel, funnelBand, pool, glowStrip, shipSign);
  return g;
}

/** Mèowami Port Shipping Containers & Yellow Harbor Crane! */
export function buildPortCrane3D() {
  const g = new THREE.Group();
  const colors = ['#ff5d73', '#4da6ff', '#ffe14d', '#7ce8c8', '#b892ff'];
  for (let i = 0; i < 5; i++) {
    const c = box(4.2, 3.2, 9.5, colors[i], propSeed(i + 1));
    c.position.set(-8 + (i % 3) * 5.2, 1.6 + Math.floor(i / 3) * 3.25, -4);
    g.add(c);
  }
  for (const sx of [-3, 3]) {
    const leg = box(0.9, 18, 0.9, '#ffd84a', 1);
    leg.position.set(10 + sx, 9, 4);
    g.add(leg);
  }
  const boom = box(16, 1.2, 1.4, '#ffd84a', 2);
  boom.position.set(14, 18, 4);
  g.add(boom);
  return g;
}

/** Giant Hollywood-style "★ MÈOWAMI CITY ★" Hilltop Sign overlooking Meo Air & Skyline! */
export function buildMeowamiSign3D(nightGlowList = null) {
  const g = new THREE.Group();
  const hillMat = crayonMat('#78c858', 770, { border: false });
  const hill = new THREE.Mesh(getCylGeo(20, 26, 9, 14), hillMat);
  hill.position.y = 4.5;
  hill.castShadow = true;
  hill.receiveShadow = true;
  addInkOutline(hill, 35);
  g.add(hill);

  const boardTex = signTexture('★ MÈOWAMI CITY ★', '#ff7eb6', '#fffdf5');
  const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });
  const sideM = crayonMat('#ffe14d', 1);
  const board = new THREE.Mesh(getBoxGeo(36, 7.5, 1.2), [sideM, sideM, sideM, sideM, boardMat, boardMat]);
  board.position.set(0, 15.2, 0);
  addInkOutline(board);

  const neonMat = new THREE.MeshBasicMaterial({ color: '#4df5ff', transparent: true, opacity: 0.4 });
  const neonTrim = new THREE.Mesh(getBoxGeo(36.8, 0.6, 1.6), neonMat);
  neonTrim.position.set(0, 19.2, 0);
  if (nightGlowList) nightGlowList.push(neonMat);

  for (const sx of [-13, 0, 13]) {
    const post = box(0.9, 7, 0.9, '#fbf7ec', 1);
    post.position.set(sx, 9.5, 0);
    g.add(post);
  }
  g.add(board, neonTrim);
  return g;
}

/** Beach Boardwalk Upgrade: Outdoor Beach Gym, Basketball Court & Neon Arches! */
export function buildBoardwalkProps3D(nightGlowList = null) {
  const g = new THREE.Group();

  // 1. Beach Basketball Court
  const court = new THREE.Mesh(getBoxGeo(12, 0.18, 18), crayonMat('#ff944d', 1));
  court.position.set(73, 0.12, -24);
  addInkOutline(court);
  g.add(court);
  for (const sz of [-32, -16]) {
    const pole = cyl(0.16, 0.18, 4.4, 6, '#3a3538', 1);
    pole.position.set(73, 2.2, sz);
    const board = box(2.4, 1.5, 0.16, '#fbf7ec', 1);
    board.position.set(73, 4.2, sz + (sz < -24 ? 0.5 : -0.5));
    const hoop = new THREE.Mesh(getTorusGeo(0.45, 0.08, 6, 12), getBasicMat('#e5322d'));
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(73, 3.7, sz + (sz < -24 ? 0.95 : -0.95));
    g.add(pole, board, hoop);
  }

  // 2. Outdoor Beach Gym
  const gymMat = new THREE.Mesh(getBoxGeo(10, 0.16, 10), crayonMat('#7ce8c8', 1));
  gymMat.position.set(74, 0.11, 14);
  g.add(gymMat);
  for (const sx of [71, 77]) {
    const p = cyl(0.14, 0.14, 3.2, 6, '#3a3538', 1);
    p.position.set(sx, 1.6, 11);
    g.add(p);
  }
  const pullBar = box(6.2, 0.18, 0.18, '#ffe14d', 1);
  pullBar.position.set(74, 3.1, 11);
  const bench = box(1.2, 0.7, 3.0, '#ff5d73', 1);
  bench.position.set(74, 0.45, 16);
  const barbell = cyl(0.08, 0.08, 3.2, 6, '#dcd8cf', 1);
  barbell.rotation.z = Math.PI / 2;
  barbell.position.set(74, 1.25, 15.2);
  g.add(pullBar, bench, barbell);

  // 3. Glowing Neon Boardwalk Arches
  const topMat = getNightGlowMat('#4df5ff', nightGlowList, 0.45);
  for (const az of [-36, -6, 22]) {
    const pL = box(0.55, 5.2, 0.55, '#ff7eb6', 1);
    pL.position.set(66.5, 2.6, az - 2.6);
    const pR = box(0.55, 5.2, 0.55, '#ff7eb6', 1);
    pR.position.set(66.5, 2.6, az + 2.6);
    const top = new THREE.Mesh(getBoxGeo(0.7, 0.6, 5.8), topMat);
    top.position.set(66.5, 5.3, az);
    g.add(pL, pR, top);
  }

  return g;
}

/** Working Intersection Traffic Light with cycling Red/Yellow/Green lamps on both faces! */
export function buildTrafficLight3D() {
  const g = new THREE.Group();
  const pole = detailCyl(0.16, 0.2, 6.0, 6, '#3a3538', 1, {}, false);
  pole.position.y = 3.0;
  const housing = detailBox(0.72, 1.9, 0.68, '#26221f', 1);
  housing.position.y = 5.4;
  const capTrim = detailBox(0.8, 0.14, 0.76, '#ffe14d', 1, {}, false);
  capTrim.position.y = 6.38;

  const lampGeo = getSphereGeo(0.22, 8, 6);
  const redMat = new THREE.MeshBasicMaterial({ color: '#ff3344' });
  const yellowMat = new THREE.MeshBasicMaterial({ color: '#ffe14d' });
  const greenMat = new THREE.MeshBasicMaterial({ color: '#44ff66' });

  let red = null;
  let yellow = null;
  let green = null;
  for (const zDir of [1, -1]) {
    const r = new THREE.Mesh(lampGeo, redMat);
    r.position.set(0, 5.9, zDir * 0.34);
    const y = new THREE.Mesh(lampGeo, yellowMat);
    y.position.set(0, 5.4, zDir * 0.34);
    const gr = new THREE.Mesh(lampGeo, greenMat);
    gr.position.set(0, 4.9, zDir * 0.34);
    g.add(r, y, gr);
    if (zDir === 1) { red = r; yellow = y; green = gr; }

    for (const ly of [6.1, 5.6, 5.1]) {
      const visor = detailBox(0.5, 0.08, 0.28, '#26221f', 1, {}, false);
      visor.position.set(0, ly, zDir * 0.44);
      g.add(visor);
    }
  }

  g.add(pole, housing, capTrim);
  g.userData.lights = { redMat, yellowMat, greenMat };
  return { group: g, red, yellow, green, lights: g.userData.lights, userData: g.userData };
}

/** Street-level props: Park Bench & Fire Hydrant (sharing cached geos/mats!). */
export function buildStreetBench3D(seed = 1) {
  const g = new THREE.Group();
  const s = propSeed(seed, 3);
  const seat = box(2.4, 0.22, 0.8, '#d49a6a', s);
  seat.position.y = 0.62;
  const back = box(2.4, 0.72, 0.18, '#d49a6a', s);
  back.position.set(0, 1.05, -0.32);
  for (const sx of [-0.95, 0.95]) {
    const leg = box(0.18, 0.6, 0.7, '#3a3538', 1);
    leg.position.set(sx, 0.3, 0);
    g.add(leg);
  }
  g.add(seat, back);
  return g;
}

export function buildHydrant3D(seed = 1) {
  const g = new THREE.Group();
  const s = propSeed(seed, 2);
  const body = cyl(0.22, 0.26, 0.85, 8, '#e5322d', s);
  body.position.y = 0.42;
  const cap = new THREE.Mesh(getSphereGeo(0.24, 8, 6), crayonMat('#ffe14d', s));
  cap.position.y = 0.86;
  addInkOutline(cap, 35);
  g.add(body, cap);
  return g;
}

/**
 * Build an animated NPC Shop/Room Worker standing behind the counter with a name badge!
 * Accepts either a shop object `{ workerName, workerPos }` or a string `workerName`.
 */
export function buildShopWorker3D(shopOrName, index = 0) {
  const uniforms = [
    ['#ff7eb6', '#26221f', '#ffe14d'],
    ['#8fd3ff', '#3a2a20', '#ffb36b'],
    ['#4da6ff', '#26221f', '#ff5d73'],
    ['#ffb36b', '#2c3e8f', '#ff7eb6'],
    ['#ff4fd8', '#26221f', '#ffe14d'],
  ];
  const [shirt, pants, hat] = uniforms[Math.abs(index) % uniforms.length];
  const isStr = typeof shopOrName === 'string';
  const name = isStr ? shopOrName : (shopOrName?.workerName || shopOrName?.label || 'Chủ quán');
  const pos = isStr ? { x: 0, z: -2.5 } : (shopOrName?.workerPos || { x: 0, z: -2.5 });
  const py = isStr || !shopOrName?.workerPos ? 0 : 0.18;

  const npc = buildNpc3D(shirt, pants, hat, propSeed(index + 1, 6), {
    faceVariant: pickNpcFaceVariant(index),
  });
  npc.root.position.set(pos.x, py, pos.z);
  if (typeof pos.yaw === 'number') npc.root.rotation.y = pos.yaw;
  const tag = badgeSprite(name, { bg: '#ffe14d', size: 1.25, fontSize: 28 });
  tag.position.set(0, 3.05, 0);
  npc.root.add(tag);
  return npc;
}

/* =========================================================================
 * NEW MÈOWAMI CITY LANDMARKS & TASK / MULTIPLAYER VFX
 * ========================================================================= */

/**
 * Roller Coaster for Amusement Pier (Bến Tàu Giải Trí):
 * undulating loop track + colorful support pillars + 3-car animated crayon train (`update(t)`).
 */
export function buildRollerCoaster3D(nightGlowList = null) {
  const group = new THREE.Group();

  const controlPts = [
    new THREE.Vector3(-14, 2.2, 9.0),
    new THREE.Vector3(0, 2.2, 9.0),
    new THREE.Vector3(14, 2.8, 8.6),
    new THREE.Vector3(19.5, 8.2, 2.5),
    new THREE.Vector3(17.5, 15.2, -5.5),
    new THREE.Vector3(10.5, 16.5, -9.0),
    new THREE.Vector3(4.5, 4.2, -9.0),
    new THREE.Vector3(0, 2.4, -9.0),
    new THREE.Vector3(-4.6, 7.2, -8.5),
    new THREE.Vector3(0, 12.2, -7.8),
    new THREE.Vector3(4.6, 7.2, -7.2),
    new THREE.Vector3(0, 2.5, -6.8),
    new THREE.Vector3(-9.5, 3.8, -6.8),
    new THREE.Vector3(-17.0, 6.8, -6.5),
    new THREE.Vector3(-20.5, 3.6, 0.5),
    new THREE.Vector3(-17.5, 2.4, 7.6),
  ];
  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.5);

  // Track body & glowing neon top rail
  const trackGeo = new THREE.TubeGeometry(curve, 110, 0.42, 6, true);
  const trackMesh = new THREE.Mesh(trackGeo, crayonMat('#ff4fd8', 1));
  trackMesh.castShadow = true;
  addInkOutline(trackMesh, 35);
  group.add(trackMesh);

  const neonMat = new THREE.MeshBasicMaterial({ color: '#4df5ff', transparent: true, opacity: 0.72 });
  const neonGeo = new THREE.TubeGeometry(curve, 90, 0.16, 5, true);
  const neonTrack = new THREE.Mesh(neonGeo, neonMat);
  neonTrack.position.y = 0.28;
  group.add(neonTrack);
  if (nightGlowList) nightGlowList.push(neonMat);

  // Colorful support pillars around the track (keeping the vertical loop interior clear!)
  const pillarColors = ['#ffe14d', '#4df5ff', '#ff7eb6', '#7cff6b'];
  const pillarCount = 16;
  for (let i = 0; i < pillarCount; i++) {
    const pt = curve.getPointAt(i / pillarCount);
    if (pt.y < 1.2) continue;
    if (pt.z < -6.2 && Math.abs(pt.x) < 5.5 && pt.y > 4.0) continue;
    const h = pt.y - 0.1;
    const col = pillarColors[i % pillarColors.length];
    const pil = box(0.65, h, 0.65, col, propSeed(i + 1));
    pil.position.set(pt.x, h / 2, pt.z);
    group.add(pil);
  }
  for (const sx of [-5.2, 5.2]) {
    const brace = box(0.6, 8.2, 0.6, '#ffe14d', sx > 0 ? 1 : 2);
    brace.position.set(sx, 4.1, -7.8);
    group.add(brace);
  }

  // Boarding station deck + sign
  const station = box(14, 0.6, 4.6, '#ffe14d', 1);
  station.position.set(-2, 0.9, 9.0);
  const sign = badgeSprite('🎢 TÀU LƯỢN MÈOWAMI', { bg: '#ff7eb6', size: 2.2, fontSize: 34 });
  sign.position.set(-2, 5.2, 9.0);
  group.add(station, sign);

  // 3-Car Animated Crayon Train
  const carColors = ['#ffe14d', '#ff4fd8', '#4df5ff'];
  const cars = carColors.map((col, idx) => {
    const cg = new THREE.Group();
    const hull = box(1.45, 0.85, 2.2, col, idx + 1);
    hull.position.y = 0.55;
    const trim = box(1.52, 0.2, 2.24, '#26221f', 1);
    trim.position.y = 0.28;
    cg.add(hull, trim);
    if (idx === 0) {
      const hl = new THREE.Mesh(getBoxGeo(0.8, 0.25, 0.16), getBasicMat('#fff59d'));
      hl.position.set(0, 0.55, 1.15);
      cg.add(hl);
    }
    group.add(cg);
    return cg;
  });

  const tmpPt = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  const tmpInward = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const loopCenter = new THREE.Vector3(0, 7.3, -8.0);

  const update = (t = 0) => {
    const baseU = ((t * 0.085) % 1 + 1) % 1;
    for (let i = 0; i < cars.length; i++) {
      const u = ((baseU - i * 0.028) % 1 + 1) % 1;
      curve.getPointAt(u, tmpPt);
      curve.getTangentAt(u, tmpTan);

      const inLoop = tmpPt.z < -6.4 && tmpPt.x > -5.5 && tmpPt.x < 5.5 && tmpPt.y > 3.2;
      if (inLoop) {
        tmpInward.copy(loopCenter).sub(tmpPt);
        tmpInward.z = 0;
        if (tmpInward.lengthSq() > 0.01) {
          cars[i].up.copy(tmpInward.normalize());
        } else {
          cars[i].up.copy(worldUp);
        }
      } else {
        cars[i].up.copy(worldUp);
      }

      cars[i].position.copy(tmpPt);
      tmpLook.copy(tmpPt).add(tmpTan);
      cars[i].lookAt(tmpLook);
    }
  };
  update(0);

  group.group = group;
  group.cars = cars;
  group.update = update;
  return group;
}

/**
 * Pastel Crayon Observatory Building & Rotating White/Gold Telescope Dome for Đồi Hoàng Hôn!
 */
export function buildObservatory3D(nightGlowList = null) {
  const group = new THREE.Group();

  const base = cyl(8.6, 9.8, 2.0, 14, '#ece6d8', 1);
  base.position.y = 1.0;
  const rotunda = cyl(6.6, 7.0, 6.2, 14, '#d8c8ff', 2);
  rotunda.position.y = 5.1;
  const cornice = cyl(7.1, 7.1, 0.55, 14, '#ffe14d', 1);
  cornice.position.y = 8.2;

  const doorFrame = box(2.6, 3.2, 0.5, '#ffe14d', 2);
  doorFrame.position.set(0, 3.4, 6.8);
  const door = box(2.0, 2.8, 0.35, '#6ec6ff', 1);
  door.position.set(0, 3.2, 6.95);

  const neonMat = new THREE.MeshBasicMaterial({ color: '#4df5ff', transparent: true, opacity: 0.4 });
  const ringGlow = new THREE.Mesh(getTorusGeo(7.1, 0.18, 6, 20), neonMat);
  ringGlow.rotation.x = Math.PI / 2;
  ringGlow.position.y = 8.48;
  if (nightGlowList) nightGlowList.push(neonMat);

  // Rotating white/gold telescope dome
  const dome = new THREE.Group();
  dome.position.set(0, 8.4, 0);

  const domeShell = new THREE.Mesh(
    new THREE.SphereGeometry(6.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    crayonMat('#fbf7ec', 1),
  );
  domeShell.castShadow = true;
  addInkOutline(domeShell, 35);

  const slit = box(1.6, 3.8, 1.4, '#26221f', 1);
  slit.position.set(0, 3.2, 4.4);
  slit.rotation.x = -0.55;

  const scope = cyl(0.75, 0.95, 6.4, 10, '#ffd84a', 2);
  scope.position.set(0, 3.7, 4.6);
  scope.rotation.x = 0.88;
  const scopeLens = new THREE.Mesh(getCylGeo(0.72, 0.72, 0.18, 10), getBasicMat('#4df5ff'));
  scopeLens.position.set(0, 3.22, 0);
  scope.add(scopeLens);
  dome.add(domeShell, slit, scope);

  const label = badgeSprite('🔭 ĐÀI THIÊN VĂN', { bg: '#ffe14d', size: 2.1, fontSize: 34 });
  label.position.set(0, 16.4, 0);

  group.add(base, rotunda, cornice, doorFrame, door, ringGlow, dome, label);

  group.group = group;
  group.dome = dome;
  group.update = (t = 0) => {
    dome.rotation.y = t * 0.22;
  };
  return group;
}

/**
 * Twin pink/yellow crayon Suspension Bridge spanning 34m along Z between North & South Mèo Con Islands!
 */
export function buildSuspensionBridge3D(nightGlowList = null) {
  const group = new THREE.Group();
  const spanLen = 34;
  const deckW = 14;

  // Walkable crayon deck
  const deck = box(deckW, 0.45, spanLen, '#d49a6a', 1);
  deck.position.set(0, 0.22, 0);
  group.add(deck);

  const road = new THREE.Mesh(getPlaneGeo(deckW - 2.6, spanLen - 0.4), crayonMat('#58555c', 2, { border: false, repeat: 4 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.46, 0);
  group.add(road);

  const dashMat = getBasicMat('#ffe14d');
  for (let z = -14; z <= 14; z += 4.5) {
    const dash = new THREE.Mesh(getPlaneGeo(0.4, 2.2), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.47, z);
    group.add(dash);
  }

  // Side curbs & railings
  for (const sx of [-deckW / 2 + 0.45, deckW / 2 - 0.45]) {
    const curb = box(0.7, 0.55, spanLen, '#ffe14d', 1);
    curb.position.set(sx, 0.65, 0);
    group.add(curb);
  }

  // Twin Pink/Yellow Bridge Towers at z = -9.5 and +9.5
  const towerXs = [-6.4, 6.4];
  const towerZs = [-9.5, 9.5];
  for (const tz of towerZs) {
    for (const tx of towerXs) {
      const col = box(1.1, 14.2, 1.1, '#ff7eb6', 1);
      col.position.set(tx, 7.1, tz);
      const cap = box(1.35, 0.85, 1.35, '#ffe14d', 2);
      cap.position.set(tx, 14.4, tz);
      const beaconMat = getNightGlowMat('#4df5ff', nightGlowList, 0.45);
      const beacon = new THREE.Mesh(getSphereGeo(0.45, 8, 6), beaconMat);
      beacon.position.set(tx, 15.2, tz);
      group.add(col, cap, beacon);
    }
    const crossTop = box(13.6, 1.0, 0.9, '#ffe14d', 1);
    crossTop.position.set(0, 12.6, tz);
    const crossMid = box(13.2, 0.75, 0.75, '#ff7eb6', 2);
    crossMid.position.set(0, 8.6, tz);
    group.add(crossTop, crossMid);
  }

  // Catenary cables + vertical suspender rods along both sides
  const cableMat = crayonMat('#ffe14d', 1);
  for (const sx of towerXs) {
    const catCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 1.2, -17),
      new THREE.Vector3(sx, 13.8, -9.5),
      new THREE.Vector3(sx, 5.2, 0),
      new THREE.Vector3(sx, 13.8, 9.5),
      new THREE.Vector3(sx, 1.2, 17),
    ]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(catCurve, 28, 0.16, 6, false), cableMat);
    addInkOutline(cable, 35);
    group.add(cable);

    for (let z = -14; z <= 14; z += 3.5) {
      if (Math.abs(Math.abs(z) - 9.5) < 1.0) continue;
      const u = (z + 17) / 34;
      const topY = catCurve.getPointAt(u).y;
      const h = Math.max(0.6, topY - 0.8);
      const rod = cyl(0.06, 0.06, h, 5, '#fbf7ec', 1);
      rod.position.set(sx, 0.8 + h / 2, z);
      group.add(rod);
    }
  }

  return group;
}

/**
 * Red/Gold Glowing Paper Lantern Garland strung across Phố Đêm Đèn Lồng!
 */
export function buildLanternGarland3D(width = 16, nightGlowList = null) {
  const group = new THREE.Group();
  const halfW = width / 2;

  for (const sx of [-halfW, halfW]) {
    const post = cyl(0.14, 0.18, 6.0, 6, '#3a3538', 1);
    post.position.set(sx, 3.0, 0);
    group.add(post);
  }

  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-halfW, 5.6, 0),
    new THREE.Vector3(0, 4.45, 0),
    new THREE.Vector3(halfW, 5.6, 0),
  ]);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 16, 0.06, 5, false), getBasicMat('#26221f'));
  group.add(cord);

  const count = Math.max(5, Math.round(width / 2.6));
  const redMat = getNightGlowMat('#ff3b5c', nightGlowList, 0.72);
  const goldMat = getNightGlowMat('#ffe14d', nightGlowList, 0.72);

  for (let i = 1; i < count; i++) {
    const u = i / count;
    const pt = cordCurve.getPointAt(u);
    const lMat = i % 2 === 0 ? goldMat : redMat;
    const lantern = new THREE.Mesh(getCylGeo(0.36, 0.36, 0.68, 8), lMat);
    lantern.position.set(pt.x, pt.y - 0.42, 0);
    addInkOutline(lantern, 35);
    const capTop = box(0.44, 0.08, 0.44, '#26221f', 1);
    capTop.position.set(pt.x, pt.y - 0.06, 0);
    const tassel = box(0.08, 0.28, 0.08, '#ffe14d', 2);
    tassel.position.set(pt.x, pt.y - 0.88, 0);
    group.add(lantern, capTop, tassel);
  }

  return group;
}

/**
 * Pastel Crayon Stadium for Khu Đại Học & Sân Vận Động:
 * green pitch with white lines, 2 soccer goals, colorful bleacher stands, 4 tall floodlight towers!
 */
export function buildStadium3D(nightGlowList = null) {
  const group = new THREE.Group();

  // Lush green pitch
  const pitch = new THREE.Mesh(getBoxGeo(34, 0.2, 22), crayonMat('#59c959', 1, { border: false, repeat: 4 }));
  pitch.position.y = 0.1;
  pitch.receiveShadow = true;
  addInkOutline(pitch);
  group.add(pitch);

  // White pitch markings (staggered slightly in Y to prevent coplanar Z-fighting)
  const lineMat = getBasicMat('#fffdf5');
  const markY = 0.22;
  const lineN = new THREE.Mesh(getPlaneGeo(31, 0.32), lineMat);
  lineN.rotation.x = -Math.PI / 2; lineN.position.set(0, markY, -9.5);
  const lineS = new THREE.Mesh(getPlaneGeo(31, 0.32), lineMat);
  lineS.rotation.x = -Math.PI / 2; lineS.position.set(0, markY, 9.5);
  const lineW = new THREE.Mesh(getPlaneGeo(0.32, 19.3), lineMat);
  lineW.rotation.x = -Math.PI / 2; lineW.position.set(-15.5, markY + 0.002, 0);
  const lineE = new THREE.Mesh(getPlaneGeo(0.32, 19.3), lineMat);
  lineE.rotation.x = -Math.PI / 2; lineE.position.set(15.5, markY + 0.002, 0);
  const midLine = new THREE.Mesh(getPlaneGeo(0.32, 19.0), lineMat);
  midLine.rotation.x = -Math.PI / 2; midLine.position.set(0, markY + 0.005, 0);
  const centerCircle = new THREE.Mesh(getRingGeo(3.0, 3.3, 24), lineMat);
  centerCircle.rotation.x = -Math.PI / 2; centerCircle.position.set(0, markY + 0.008, 0);
  group.add(lineN, lineS, lineW, lineE, midLine, centerCircle);

  // 2 Soccer Goals
  const netMat = getGlassMat('#ffffff', 0.38);
  for (const gx of [-15.8, 15.8]) {
    const dir = gx < 0 ? -1 : 1;
    for (const gz of [-2.6, 2.6]) {
      const post = cyl(0.12, 0.12, 2.4, 6, '#fbf7ec', 1);
      post.position.set(gx, 1.3, gz);
      group.add(post);
    }
    const bar = box(0.24, 0.24, 5.4, '#fbf7ec', 1);
    bar.position.set(gx, 2.45, 0);
    const net = new THREE.Mesh(getBoxGeo(1.4, 2.2, 5.1), netMat);
    net.position.set(gx + dir * 0.75, 1.3, 0);
    group.add(bar, net);
  }

  // Colorful stepped bleacher stands (North & South sidelines)
  const tierCols = ['#ff7eb6', '#ffe14d', '#4df5ff'];
  for (const side of [-1, 1]) {
    for (let t = 0; t < 3; t++) {
      const tier = box(32, 0.9 + t * 0.9, 1.8, tierCols[t], t + 1);
      tier.position.set(0, (0.9 + t * 0.9) / 2, side * (12.2 + t * 1.65));
      group.add(tier);
    }
  }

  // 4 Tall Floodlight Towers
  const bulbMat = getNightGlowMat('#fff8c8', nightGlowList, 0.45);
  for (const [fx, fz] of [[-18.5, -13.5], [18.5, -13.5], [-18.5, 13.5], [18.5, 13.5]]) {
    const pole = cyl(0.28, 0.42, 13.5, 6, '#504e54', 1);
    pole.position.set(fx, 6.75, fz);
    const head = box(2.8, 1.2, 0.5, '#26221f', 1);
    head.position.set(fx, 13.6, fz);
    head.lookAt(0, 0, 0);
    const bulb = new THREE.Mesh(getBoxGeo(2.4, 0.85, 0.16), bulbMat);
    bulb.position.set(0, 0, 0.28);
    head.add(bulb);
    group.add(pole, head);
  }

  const label = badgeSprite('⚽ SÂN VẬN ĐỘNG', { bg: '#a3ff9e', size: 2.2, fontSize: 34 });
  label.position.set(0, 12.5, 0);
  group.add(label);

  return group;
}

/**
 * Striped Crayon Jump Ramp (`ramp.w`, `ramp.d`, `ramp.y0`, `ramp.y1`, `ramp.axis`) with neon chevrons!
 */
export function buildStuntRamp3D(ramp = {}) {
  const group = new THREE.Group();
  const w = ramp.w ?? (ramp.maxX != null && ramp.minX != null ? ramp.maxX - ramp.minX : 8);
  const d = ramp.d ?? (ramp.maxZ != null && ramp.minZ != null ? ramp.maxZ - ramp.minZ : 12);
  const cx = ramp.x ?? (ramp.minX != null && ramp.maxX != null ? (ramp.minX + ramp.maxX) / 2 : 0);
  const cz = ramp.z ?? (ramp.minZ != null && ramp.maxZ != null ? (ramp.minZ + ramp.maxZ) / 2 : 0);
  const y0 = ramp.y0 ?? 0;
  const y1 = ramp.y1 ?? 4.5;
  const axis = ramp.axis || 'z';
  const baseCol = ramp.color || '#ff7eb6';

  group.position.set(cx, 0, cz);

  // Cached neon-chevron striped ramp texture
  const texKey = `rampChevron|${baseCol}`;
  let chevronTex = texCache.get(texKey);
  if (!chevronTex) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    paintCrayonFill(g, 128, 256, baseCol, 3, { border: true, stripes: 90 });
    g.strokeStyle = '#ffe14d';
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (const cy of [64, 128, 192]) {
      g.beginPath();
      g.moveTo(26, cy + 20);
      g.lineTo(64, cy - 18);
      g.lineTo(102, cy + 20);
      g.stroke();
    }
    chevronTex = canvasTexture(c);
    chevronTex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(texKey, chevronTex);
  }
  const deckMatKey = `rampDeckMat|${baseCol}`;
  let deckMat = matCache.get(deckMatKey);
  if (!deckMat) {
    deckMat = new THREE.MeshBasicMaterial({ map: chevronTex, transparent: true });
    matCache.set(deckMatKey, deckMat);
  }

  const dy = y1 - y0;
  const span = axis === 'x' ? w : d;
  const deckLen = Math.hypot(span, dy);
  const ang = Math.atan2(dy, span);

  const slopeGroup = new THREE.Group();
  slopeGroup.position.set(0, (y0 + y1) / 2 - 0.18, 0);

  if (axis === 'x') {
    const deck = box(deckLen, 0.42, d, baseCol, 1);
    const chevronW = Math.max(1, d - 0.6);
    const chevronL = Math.max(1, deckLen - 0.6);
    const overlay = new THREE.Mesh(getPlaneGeo(chevronW, chevronL), deckMat);
    overlay.rotation.x = -Math.PI / 2;
    overlay.rotation.z = dy >= 0 ? -Math.PI / 2 : Math.PI / 2;
    overlay.position.y = 0.22;
    slopeGroup.add(deck, overlay);
    slopeGroup.rotation.z = ang;
    group.add(slopeGroup);

    const endH = Math.max(0.5, Math.max(y0, y1) - 0.2);
    const endX = (dy >= 0 ? 1 : -1) * (w / 2 - 0.45);
    const pil = box(0.8, endH, d * 0.9, '#ffe14d', 2);
    pil.position.set(endX, endH / 2, 0);
    group.add(pil);
  } else {
    const deck = box(w, 0.42, deckLen, baseCol, 1);
    const chevronW = Math.max(1, w - 0.6);
    const chevronL = Math.max(1, deckLen - 0.6);
    const overlay = new THREE.Mesh(getPlaneGeo(chevronW, chevronL), deckMat);
    overlay.rotation.x = -Math.PI / 2;
    overlay.rotation.z = dy >= 0 ? Math.PI : 0;
    overlay.position.y = 0.22;
    slopeGroup.add(deck, overlay);
    slopeGroup.rotation.x = -ang;
    group.add(slopeGroup);

    const endH = Math.max(0.5, Math.max(y0, y1) - 0.2);
    const endZ = (dy >= 0 ? 1 : -1) * (d / 2 - 0.45);
    const pil = box(w * 0.9, endH, 0.8, '#ffe14d', 2);
    pil.position.set(0, endH / 2, endZ);
    group.add(pil);
  }

  return group;
}

/**
 * Glowing spinning crayon ring for checkpoint race/flight tasks!
 */
export function buildCheckpointRing3D(color = '#4df5ff') {
  const group = new THREE.Group();

  const ringMat = getBasicMat(color, { transparent: true, opacity: 0.9 });
  const ring = new THREE.Mesh(getTorusGeo(3.2, 0.34, 8, 24), ringMat);
  addInkOutline(ring, 40);

  const innerMat = getBasicMat('#ffe14d', { transparent: true, opacity: 0.55 });
  const inner = new THREE.Mesh(getTorusGeo(2.55, 0.14, 6, 18), innerMat);

  const beacon = new THREE.Mesh(
    getCylGeo(0.35, 0.9, 18, 10),
    getBasicMat(color, { transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  );
  beacon.position.y = 9;

  group.add(ring, inner, beacon);
  group.group = group;
  group.ring = ring;
  group.update = (t = 0) => {
    ring.rotation.y = t * 2.2;
    inner.rotation.y = -t * 1.6;
  };
  return group;
}

/**
 * Floating golden crayon treasure briefcase with star badge!
 */
export function buildBriefcase3D() {
  const group = new THREE.Group();
  const caseMesh = new THREE.Group();
  caseMesh.position.y = 1.4;

  const body = box(1.5, 1.05, 0.48, '#ffd84a', 1);
  const handle = box(0.55, 0.22, 0.16, '#26221f', 1);
  handle.position.y = 0.62;
  const claspL = box(0.18, 0.18, 0.54, '#e2e5ec', 2);
  claspL.position.set(-0.42, 0.32, 0);
  const claspR = box(0.18, 0.18, 0.54, '#e2e5ec', 2);
  claspR.position.set(0.42, 0.32, 0);

  const star = badgeSprite('★', { bg: '#ff7eb6', size: 0.55, fontSize: 54 });
  star.position.set(0, 0, 0.32);

  caseMesh.add(body, handle, claspL, claspR, star);

  const halo = new THREE.Mesh(
    getRingGeo(1.1, 1.5, 20),
    getBasicMat('#ffe14d', { transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.08;

  group.add(caseMesh, halo);
  group.group = group;
  group.caseMesh = caseMesh;
  group.update = (t = 0) => {
    caseMesh.rotation.y = t * 1.8;
    caseMesh.position.y = 1.4 + Math.sin(t * 3.2) * 0.26;
  };
  return group;
}

/**
 * Lightweight multi-colored confetti celebration burst group!
 * Call `burst.reset()` to re-trigger and `burst.update(dt)` each frame.
 */
export function buildConfettiBurst3D() {
  const group = new THREE.Group();
  const colors = ['#ff4fd8', '#ffe14d', '#4df5ff', '#7cff6b', '#ff5d73', '#b892ff'];
  const geo = getPlaneGeo(0.28, 0.18);
  const pieces = [];
  const rand = seededRand(909);

  for (let i = 0; i < 30; i++) {
    const mat = getBasicMat(colors[i % colors.length], { side: THREE.DoubleSide });
    const p = new THREE.Mesh(geo, mat);
    const angle = (i / 30) * Math.PI * 2 + rand() * 0.4;
    const spd = 2.8 + rand() * 4.4;
    p.userData.init = {
      vx: Math.cos(angle) * spd,
      vy: 5.5 + rand() * 5.0,
      vz: Math.sin(angle) * spd,
      rx: (rand() - 0.5) * 14,
      ry: (rand() - 0.5) * 14,
      rz: (rand() - 0.5) * 14,
    };
    p.userData.vel = { ...p.userData.init };
    p.position.set(0, 0.8, 0);
    group.add(p);
    pieces.push(p);
  }

  let age = 0;
  const reset = () => {
    age = 0;
    group.visible = true;
    for (const p of pieces) {
      p.position.set(0, 0.8, 0);
      p.rotation.set(0, 0, 0);
      Object.assign(p.userData.vel, p.userData.init);
    }
  };

  const update = (dt = 0.016) => {
    const step = Math.min(dt, 0.05);
    age += step;
    for (const p of pieces) {
      const v = p.userData.vel;
      v.vy -= 13.5 * step;
      p.position.x += v.vx * step;
      p.position.y = Math.max(0.05, p.position.y + v.vy * step);
      p.position.z += v.vz * step;
      p.rotation.x += v.rx * step;
      p.rotation.y += v.ry * step;
      p.rotation.z += v.rz * step;
    }
    if (age > 2.4) group.visible = false;
    return age <= 2.4;
  };

  group.group = group;
  group.pieces = pieces;
  group.reset = reset;
  group.update = update;
  return group;
}

/* =========================================================================
 * HIGH-DENSITY STREET PROPS, DYNAMIC STREET EVENTS & TOY WHEEL 3D BUILDERS
 * ========================================================================= */

/**
 * Vibrant street-food / trà sữa sidewalk stall with striped awning, glowing sign, lantern & 2 stools!
 */
export function buildFoodKiosk3D(seed = 1, nightGlowList = null) {
  const g = new THREE.Group();
  const s = propSeed(seed, 4);
  const palettes = [
    { body: '#ff9ebb', awning: '#ff5d73', label: '🧋 TRÀ SỮA MÈO', glow: '#ffe14d' },
    { body: '#ffe14d', awning: '#ff944d', label: '🥖 BÁNH MÌ NÓNG', glow: '#4df5ff' },
    { body: '#7ce8c8', awning: '#4da6ff', label: '🍧 KEM SÁP MÀU', glow: '#ff7eb6' },
    { body: '#b892ff', awning: '#ff4fd8', label: '🍜 XÚC XÍCH 24H', glow: '#ffe14d' },
  ];
  const pal = palettes[s - 1];

  // Base counter body + serving shelf
  const base = detailBox(2.9, 1.15, 1.75, pal.body, s);
  base.position.set(0, 0.58, 0);
  const counterTop = detailBox(3.15, 0.16, 2.05, '#fffdf5', 1);
  counterTop.position.set(0, 1.2, 0.08);
  g.add(base, counterTop);

  // 4 corner awning posts
  for (const [px, pz] of [[-1.35, -0.78], [1.35, -0.78], [-1.35, 0.78], [1.35, 0.78]]) {
    const post = detailCyl(0.08, 0.09, 2.55, 6, '#d49a6a', 1);
    post.position.set(px, 1.95, pz);
    g.add(post);
  }

  // Tilted vibrant striped awning roof
  const awning = new THREE.Mesh(
    getBoxGeo(3.55, 0.28, 2.55),
    getAwningMat(pal.awning, '#fffdf5', s),
  );
  awning.castShadow = false;
  awning.receiveShadow = true;
  awning.position.set(0, 3.22, 0.12);
  awning.rotation.x = 0.14;
  addInkOutline(awning);
  g.add(awning);

  // Glowing storefront signboard on roof front
  const signMat = getSignMat(pal.label, '#26221f', '#ffe14d');
  const sideM = crayonMat(pal.awning, s);
  const sign = new THREE.Mesh(getBoxGeo(2.85, 0.72, 0.22), [sideM, sideM, sideM, sideM, signMat, signMat]);
  sign.position.set(0, 3.74, 0.92);
  addInkOutline(sign);
  const signGlow = new THREE.Mesh(getBoxGeo(2.96, 0.14, 0.3), getNightGlowMat(pal.glow, nightGlowList, 0.55));
  signGlow.position.set(0, 4.14, 0.92);
  g.add(sign, signGlow);

  // Hanging glowing paper lantern under front-right corner
  const lanternMat = getNightGlowMat('#ff3b5c', nightGlowList, 0.72);
  const lantern = new THREE.Mesh(getCylGeo(0.22, 0.22, 0.42, 8), lanternMat);
  lantern.position.set(1.38, 2.65, 1.05);
  addInkOutline(lantern, 35);
  g.add(lantern);

  // Cute boba cups & steamer on counter
  const cup1 = detailCyl(0.12, 0.09, 0.32, 7, '#4df5ff', 1);
  cup1.position.set(-0.65, 1.44, 0.45);
  const cup2 = detailCyl(0.12, 0.09, 0.32, 7, '#ff7eb6', 2);
  cup2.position.set(-0.28, 1.44, 0.48);
  const jar = detailBox(0.56, 0.48, 0.42, '#ffe14d', 1);
  jar.position.set(0.68, 1.52, 0.35);
  g.add(cup1, cup2, jar);

  // 2 colorful round crayon stools in front
  for (const [sx, ci] of [[-0.78, 1], [0.78, 2]]) {
    const leg = detailCyl(0.08, 0.12, 0.56, 6, '#3a3538', 1, {}, false);
    leg.position.set(sx, 0.28, 1.48);
    const seat = detailCyl(0.32, 0.32, 0.14, 8, ci === 1 ? '#ffe14d' : '#7ce8c8', ci);
    seat.position.set(sx, 0.58, 1.48);
    g.add(leg, seat);
  }

  return g;
}

/**
 * Striped umbrella + round crayon table + 2 bistro chairs for sidewalk & café patios!
 */
export function buildCafePatio3D(seed = 1) {
  const g = new THREE.Group();
  const s = propSeed(seed, 4);
  const umbCols = ['#ff7eb6', '#4df5ff', '#ff944d', '#7ce8c8'];
  const chairCols = ['#ffe14d', '#ff9ebb', '#7ce8c8', '#b892ff'];
  const umbCol = umbCols[s - 1];
  const chairCol = chairCols[s - 1];

  // Round crayon table + pedestal
  const leg = detailCyl(0.1, 0.28, 0.86, 8, '#5c463c', 1, {}, false);
  leg.position.y = 0.43;
  const top = detailCyl(0.86, 0.86, 0.12, 12, '#fffdf5', 1);
  top.position.y = 0.9;
  // Tiny tabletop drink cup
  const cup = detailCyl(0.09, 0.07, 0.24, 7, umbCol, 1, {}, false);
  cup.position.set(0.28, 1.08, 0.14);
  g.add(leg, top, cup);

  // Striped pastel crayon umbrella
  const pole = detailCyl(0.06, 0.06, 2.45, 6, '#d49a6a', 1, {}, false);
  pole.position.y = 1.65;
  const canopy = new THREE.Mesh(
    getConeGeo(1.55, 0.62, 8),
    getAwningMat(umbCol, '#fffdf5', s),
  );
  canopy.castShadow = false;
  canopy.receiveShadow = true;
  canopy.position.y = 2.86;
  addInkOutline(canopy, 35);
  g.add(pole, canopy);

  // 2 cute crayon bistro chairs
  for (const sx of [-1.1, 1.1]) {
    const seat = detailBox(0.52, 0.12, 0.52, chairCol, sx > 0 ? 1 : 2, {}, false);
    seat.position.set(sx, 0.54, 0);
    const back = detailBox(0.12, 0.54, 0.52, chairCol, sx > 0 ? 1 : 2, {}, false);
    back.position.set(sx + (sx > 0 ? 0.22 : -0.22), 0.84, 0);
    const cLeg = detailCyl(0.08, 0.14, 0.52, 6, '#3a3538', 1, {}, false);
    cLeg.position.set(sx, 0.26, 0);
    g.add(seat, back, cLeg);
  }

  return g;
}

/**
 * Pastel glowing street-food truck for Dynamic Street Event ('food_truck')!
 */
export function buildFoodTruck3D(nightGlowList = null) {
  const g = new THREE.Group();

  // Mint & strawberry van hull
  const body = box(2.5, 2.25, 5.2, '#7ce8c8', 1);
  body.position.set(0, 1.55, -0.1);
  const stripe = detailBox(2.56, 0.45, 5.26, '#ff7eb6', 2);
  stripe.position.set(0, 1.12, -0.1);
  const cabGlass = new THREE.Mesh(getBoxGeo(2.2, 0.85, 0.12), getGlassMat('#bfe9ff', 0.48));
  cabGlass.position.set(0, 2.02, 2.52);
  addInkOutline(cabGlass);

  // Serving window cutout + counter ledge + striped fold-up awning on right (+X) side
  const windowPanel = new THREE.Mesh(getPlaneGeo(2.5, 1.05), getBasicMat('#fff4c2'));
  windowPanel.rotation.y = Math.PI / 2;
  windowPanel.position.set(1.27, 1.85, -0.4);
  const ledge = detailBox(0.55, 0.14, 2.65, '#ffe14d', 1);
  ledge.position.set(1.5, 1.3, -0.4);
  const awning = new THREE.Mesh(getBoxGeo(1.45, 0.14, 2.85), getAwningMat('#ff5d73', '#fffdf5', 1));
  awning.position.set(1.82, 2.48, -0.4);
  awning.rotation.z = -0.32;
  addInkOutline(awning);

  // Glowing neon marquee sign + giant cute rooftop boba cup mascot!
  const signMat = getSignMat('🚚 XE ĐỒ ĂN MÈO ★', '#26221f', '#ffe14d');
  const sideM = crayonMat('#ff7eb6', 1);
  const sign = new THREE.Mesh(getBoxGeo(0.24, 0.78, 3.3), [signMat, signMat, sideM, sideM, sideM, sideM]);
  sign.position.set(1.22, 3.05, -0.3);
  addInkOutline(sign);

  const neonRail = new THREE.Mesh(getBoxGeo(2.62, 0.18, 5.3), getNightGlowMat('#ffe14d', nightGlowList, 0.65));
  neonRail.position.set(0, 2.74, -0.1);

  const mascot = new THREE.Group();
  mascot.position.set(-0.2, 2.75, -0.6);
  const cupBody = detailCyl(0.62, 0.46, 1.35, 10, '#ff9ebb', 1);
  cupBody.position.y = 0.68;
  const cupLid = detailCyl(0.66, 0.66, 0.18, 10, '#ffe14d', 2);
  cupLid.position.y = 1.4;
  const straw = detailCyl(0.11, 0.11, 0.85, 8, '#4df5ff', 1);
  straw.position.set(0.14, 1.85, 0);
  straw.rotation.z = -0.18;
  mascot.add(cupBody, cupLid, straw);

  // 4 chunky wheels + headlights
  const wGeo = getWheelGeo(0.45, 0.34, 12);
  const wMat = crayonMat('#332e2c', 1);
  for (const wz of [1.55, -1.65]) {
    for (const wx of [-1.22, 1.22]) {
      const w = new THREE.Mesh(wGeo, wMat);
      w.position.set(wx, 0.45, wz);
      addInkOutline(w, 35);
      g.add(w);
    }
  }
  for (const sx of [-0.78, 0.78]) {
    const hl = new THREE.Mesh(getBoxGeo(0.36, 0.24, 0.12), getBasicMat('#fff59d'));
    hl.position.set(sx, 0.92, 2.54);
    g.add(hl);
  }

  // Cheerful sky event beacon & ground halo ring
  const halo = new THREE.Mesh(
    getRingGeo(3.4, 4.1, 24),
    getBasicMat('#ffe14d', { transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.08;
  const beam = new THREE.Mesh(
    getOpenCylGeo(0.45, 1.3, 40, 12),
    getBasicMat('#ffe14d', { transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = 20;

  const badge = badgeSprite('🚚 XE ĐỒ ĂN +💵', { bg: '#ffe14d', size: 1.8, fontSize: 36 });
  badge.position.set(0, 5.6, 0);

  g.add(body, stripe, cabGlass, windowPanel, ledge, awning, sign, neonRail, mascot, halo, beam, badge);
  g.userData.mascot = mascot;
  g.userData.beacon = beam;
  g.userData.halo = halo;
  g.update = (t = 0) => {
    mascot.rotation.y = t * 1.4;
    halo.scale.setScalar(1 + Math.sin(t * 4) * 0.06);
  };
  return g;
}

/**
 * Adorable sparkling golden crayon cat with orbiting sparkles & tall golden sky beam ('golden_cat')!
 */
export function buildGoldenCat3D() {
  const g = new THREE.Group();
  const cat = new THREE.Group();
  cat.position.y = 0.6;
  g.add(cat);

  // Chubby golden seated body
  const body = cyl(0.58, 0.72, 1.15, 10, '#ffd84a', 1);
  body.position.y = 0.58;
  const collar = cyl(0.52, 0.54, 0.16, 10, '#ff4d6d', 1);
  collar.position.y = 1.12;
  const bell = new THREE.Mesh(getSphereGeo(0.14, 8, 6), getBasicMat('#fff3a1'));
  bell.position.set(0, 1.04, 0.54);
  addInkOutline(bell, 35);

  // Cute golden head with smiling cat face texture on +Z front!
  const sideMat = crayonMat('#ffd84a', 2);
  let faceMat = matCache.get('goldenCatFaceMat');
  if (!faceMat) {
    faceMat = new THREE.MeshBasicMaterial({ map: catFaceTexture() });
    faceMat.userData.shared = true;
    matCache.set('goldenCatFaceMat', faceMat);
  }
  const head = new THREE.Mesh(
    getBoxGeo(1.06, 0.96, 0.98),
    [sideMat, sideMat, sideMat, sideMat, faceMat, sideMat],
  );
  head.position.set(0, 1.66, 0.06);
  head.castShadow = true;
  addInkOutline(head);

  // Twin pointed golden cat ears + pink inner ears
  for (const sx of [-0.34, 0.34]) {
    const ear = new THREE.Mesh(getConeGeo(0.24, 0.48, 4), crayonMat('#ffd84a', 1));
    ear.position.set(sx, 2.34, 0.06);
    ear.rotation.y = Math.PI / 4;
    addInkOutline(ear, 30);
    const earIn = new THREE.Mesh(getConeGeo(0.13, 0.28, 4), getBasicMat('#ff7eb6'));
    earIn.position.set(sx, 2.3, 0.14);
    earIn.rotation.y = Math.PI / 4;
    cat.add(ear, earIn);
  }

  // Front paws & curled waving tail
  for (const px of [-0.28, 0.28]) {
    const paw = detailBox(0.26, 0.24, 0.36, '#ffe873', 1);
    paw.position.set(px, 0.14, 0.58);
    cat.add(paw);
  }
  const tail = detailCyl(0.12, 0.14, 1.05, 7, '#ffd84a', 2);
  tail.position.set(0, 0.72, -0.76);
  tail.rotation.x = -0.65;

  cat.add(body, collar, bell, head, tail);

  // Orbiting sparkle stars around the golden cat
  const sparkles = new THREE.Group();
  sparkles.position.y = 1.9;
  const spCols = ['#fff8b8', '#ffe14d', '#4df5ff', '#ff7eb6'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sp = new THREE.Mesh(getSphereGeo(0.15, 6, 5), getBasicMat(spCols[i % spCols.length]));
    sp.position.set(Math.cos(a) * 1.45, Math.sin(i * 1.3) * 0.55, Math.sin(a) * 1.45);
    sparkles.add(sp);
  }
  g.add(sparkles);

  // Glowing golden ground aura ring & tall golden sky beam
  const halo = new THREE.Mesh(
    getRingGeo(1.5, 2.3, 24),
    getBasicMat('#ffe14d', { transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.08;

  const beam = new THREE.Mesh(
    getOpenCylGeo(0.45, 1.45, 44, 12),
    getBasicMat('#ffd84a', { transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = 22;

  const label = badgeSprite('🐱 MÈO VÀNG +💵', { bg: '#ffe14d', size: 1.75, fontSize: 38 });
  label.position.set(0, 4.3, 0);

  g.add(halo, beam, label);
  g.userData.cat = cat;
  g.userData.sparkles = sparkles;
  g.userData.beam = beam;
  g.update = (t = 0) => {
    cat.rotation.y = t * 1.5;
    cat.position.y = 0.6 + Math.sin(t * 3.5) * 0.28;
    sparkles.rotation.y = -t * 2.4;
    halo.scale.setScalar(1 + Math.sin(t * 4.5) * 0.08);
  };
  return g;
}

/**
 * Glowing neon disco-floor ring & spinning disco ball for Dynamic Street Event ('dance_flashmob')!
 */
export function buildDanceRing3D(nightGlowList = null) {
  const g = new THREE.Group();
  const radius = 5.6;

  // Dark disco dancefloor disc
  const pad = detailCyl(radius, radius + 0.25, 0.16, 20, '#241c3b', 1);
  pad.position.y = 0.08;
  g.add(pad);

  // Colorful glowing disco tiles in radial pattern (stay vivid in daylight!)
  const tileCols = ['#ff4fd8', '#4df5ff', '#ffe14d', '#7cff6b', '#b892ff'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tMat = getNightGlowMat(tileCols[i % tileCols.length], nightGlowList, { opacity: 0.78, minOpacity: 0.78, maxOpacity: 1.0 });
    const tile = new THREE.Mesh(getPlaneGeo(1.75, 1.75), tMat);
    tile.rotation.x = -Math.PI / 2;
    tile.rotation.z = a;
    tile.position.set(Math.cos(a) * 3.2, 0.18, Math.sin(a) * 3.2);
    g.add(tile);
  }
  const centerStar = new THREE.Mesh(
    getRingGeo(0.9, 1.55, 16),
    getNightGlowMat('#ffe14d', nightGlowList, { opacity: 0.82, minOpacity: 0.78, maxOpacity: 1.0 }),
  );
  centerStar.rotation.x = -Math.PI / 2;
  centerStar.position.y = 0.19;
  g.add(centerStar);

  // Outer glowing neon torus ring
  const outerRingMat = getNightGlowMat('#ff4fd8', nightGlowList, { opacity: 0.85, minOpacity: 0.78, maxOpacity: 1.0 });
  const outerRing = new THREE.Mesh(getTorusGeo(radius + 0.05, 0.22, 8, 28), outerRingMat);
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = 0.28;
  g.add(outerRing);

  // 4 neon corner disco light posts + overhead spinning disco ball
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const px = Math.cos(a) * (radius + 0.1);
    const pz = Math.sin(a) * (radius + 0.1);
    const post = detailCyl(0.12, 0.15, 4.6, 6, '#3a3538', 1);
    post.position.set(px, 2.3, pz);
    const bulb = new THREE.Mesh(
      getSphereGeo(0.28, 7, 5),
      getNightGlowMat(tileCols[i % tileCols.length], nightGlowList, { opacity: 0.88, minOpacity: 0.78, maxOpacity: 1.0 }),
    );
    bulb.position.set(px, 4.72, pz);
    g.add(post, bulb);
  }

  const discoBall = new THREE.Group();
  discoBall.position.set(0, 5.2, 0);
  const ball = new THREE.Mesh(getSphereGeo(0.88, 12, 10), crayonMat('#e6f7ff', 1));
  addInkOutline(ball, 18);
  const ballHalo = new THREE.Mesh(
    getTorusGeo(1.18, 0.1, 6, 18),
    getNightGlowMat('#4df5ff', nightGlowList, { opacity: 0.84, minOpacity: 0.78, maxOpacity: 1.0 }),
  );
  ballHalo.rotation.x = Math.PI / 2;
  discoBall.add(ball, ballHalo);

  const beam = new THREE.Mesh(
    getOpenCylGeo(0.45, 1.5, 38, 12),
    getBasicMat('#ff4fd8', { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }),
  );
  beam.position.y = 19;

  const label = badgeSprite('💃 SÀN NHẢY NEON!', { bg: '#ff9ebb', size: 1.85, fontSize: 36 });
  label.position.set(0, 7.2, 0);

  g.add(discoBall, beam, label);
  g.userData.discoBall = discoBall;
  g.userData.ring = outerRing;
  g.update = (t = 0) => {
    discoBall.rotation.y = t * 2.2;
    ballHalo.rotation.x = Math.PI / 2 + Math.sin(t * 2.5) * 0.35;
    outerRing.scale.setScalar(1 + Math.sin(t * 5) * 0.03);
  };
  return g;
}

/**
 * Chunky retro crayon boombox + pulsing speakers for Toy Wheel ('boombox')!
 */
export function buildBoombox3D(nightGlowList = null) {
  const g = new THREE.Group();

  const body = detailBox(1.38, 0.72, 0.48, '#ff4fd8', 1);
  body.position.y = 0.4;
  const trim = detailBox(1.44, 0.14, 0.52, '#26221f', 1);
  trim.position.y = 0.76;

  // Carry handle on top
  const handleTop = detailBox(0.84, 0.1, 0.12, '#ffe14d', 1);
  handleTop.position.set(0, 1.06, 0);
  for (const hx of [-0.38, 0.38]) {
    const hLeg = detailBox(0.1, 0.24, 0.12, '#ffe14d', 1);
    hLeg.position.set(hx, 0.92, 0);
    g.add(hLeg);
  }

  // Center cassette deck window & glowing EQ strip
  const deck = detailBox(0.44, 0.32, 0.08, '#241c3b', 1);
  deck.position.set(0, 0.4, 0.24);
  const eqMat = getNightGlowMat('#4df5ff', nightGlowList, { opacity: 0.85, minOpacity: 0.78, maxOpacity: 1.0 });
  const eqStrip = new THREE.Mesh(getBoxGeo(0.42, 0.1, 0.06), eqMat);
  eqStrip.position.set(0, 0.62, 0.25);

  // Twin chunky pulsing woofer speakers
  const speakers = [];
  for (const sx of [-0.44, 0.44]) {
    const spk = new THREE.Group();
    spk.position.set(sx, 0.4, 0.25);
    const rim = new THREE.Mesh(getTorusGeo(0.21, 0.045, 7, 14), getBasicMat('#ffe14d'));
    addInkOutline(rim, 40);
    const cone = detailCyl(0.19, 0.12, 0.08, 12, '#26221f', 1, {}, false);
    cone.rotation.x = Math.PI / 2;
    const cap = new THREE.Mesh(getSphereGeo(0.08, 7, 5), getBasicMat('#4df5ff'));
    cap.position.z = 0.04;
    spk.add(rim, cone, cap);
    g.add(spk);
    speakers.push(spk);
  }

  // Glowing ground groove ring
  const pulseRing = new THREE.Mesh(
    getRingGeo(0.95, 1.32, 20),
    getNightGlowMat('#ffe14d', nightGlowList, { opacity: 0.68, minOpacity: 0.62, maxOpacity: 1.0 }),
  );
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = 0.05;

  g.add(body, trim, handleTop, deck, eqStrip, pulseRing);
  g.userData.speakers = speakers;
  g.userData.pulseRing = pulseRing;
  g.update = (t = 0) => {
    const beat = 1 + Math.abs(Math.sin(t * 8.5)) * 0.22;
    for (const spk of speakers) spk.scale.set(beat, beat, 1 + (beat - 1) * 1.4);
    pulseRing.scale.setScalar(0.92 + Math.abs(Math.sin(t * 4.25)) * 0.32);
  };
  return g;
}

/**
 * Bright cyan/pink kid-crayon water balloon projectile for Toy Wheel ('balloon')!
 */
export function buildWaterBalloon3D(color = '#4df5ff') {
  const g = new THREE.Group();
  const main = new THREE.Mesh(getSphereGeo(0.32, 10, 8), crayonMat(color, 1));
  main.scale.set(0.94, 1.12, 0.94);
  addInkOutline(main, 35);

  const knot = new THREE.Mesh(getConeGeo(0.11, 0.16, 7), crayonMat('#ff7eb6', 2));
  knot.position.y = 0.39;
  knot.rotation.x = Math.PI;
  addInkOutline(knot, 35);

  // Glossy white highlight dot
  const shine = new THREE.Mesh(getSphereGeo(0.085, 6, 5), getBasicMat('#ffffff'));
  shine.position.set(-0.12, 0.1, 0.23);

  g.add(main, knot, shine);
  return g;
}

/**
 * Bright cyan/pink expanding water splash ring & arcing droplet burst for Toy Wheel ('balloon')!
 * Call `burst.reset()` to re-trigger and `burst.update(dt)` each frame.
 */
export function buildSplashBurst3D() {
  const group = new THREE.Group();
  const dropCols = ['#4df5ff', '#9beeff', '#ff7eb6', '#ffffff'];
  const dropGeo = getSphereGeo(0.14, 7, 5);
  const drops = [];
  const rand = seededRand(404);

  const ringMat = new THREE.MeshBasicMaterial({
    color: '#4df5ff',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(getRingGeo(0.45, 0.85, 20), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;
  group.add(ring);

  for (let i = 0; i < 18; i++) {
    const d = new THREE.Mesh(dropGeo, getBasicMat(dropCols[i % dropCols.length]));
    const a = (i / 18) * Math.PI * 2 + rand() * 0.35;
    const spd = 2.6 + rand() * 3.8;
    d.userData.init = {
      vx: Math.cos(a) * spd,
      vy: 3.4 + rand() * 3.8,
      vz: Math.sin(a) * spd,
    };
    d.userData.vel = { ...d.userData.init };
    d.position.set(0, 0.35, 0);
    group.add(d);
    drops.push(d);
  }

  let age = 0;
  const reset = () => {
    age = 0;
    group.visible = true;
    ring.scale.setScalar(0.5);
    ring.material.opacity = 0.85;
    for (const d of drops) {
      d.position.set(0, 0.35, 0);
      d.scale.setScalar(1);
      Object.assign(d.userData.vel, d.userData.init);
    }
  };

  const update = (dt = 0.016) => {
    const step = Math.min(dt, 0.05);
    age += step;
    const tNorm = Math.min(1, age / 0.95);
    ring.scale.setScalar(0.5 + tNorm * 3.4);
    ring.material.opacity = Math.max(0, 0.85 * (1 - tNorm));

    for (const d of drops) {
      const v = d.userData.vel;
      v.vy -= 14.0 * step;
      d.position.x += v.vx * step;
      d.position.y = Math.max(0.06, d.position.y + v.vy * step);
      d.position.z += v.vz * step;
      d.scale.setScalar(Math.max(0.08, 1 - tNorm * 0.85));
    }
    if (age > 0.95) group.visible = false;
    return age <= 0.95;
  };

  group.group = group;
  group.ring = ring;
  group.drops = drops;
  group.reset = reset;
  group.update = update;
  return group;
}

/**
 * Neon pastel crayon hover-skateboard attached under player's feet for Toy Wheel ('skate')!
 */
export function buildHoverSkate3D(nightGlowList = null) {
  const g = new THREE.Group();

  // Main hover-deck with pastel neon racing stripe top (cached shared material)
  let deckTopMat = matCache.get('hoverDeckMat');
  if (!deckTopMat) {
    deckTopMat = new THREE.MeshToonMaterial({ map: hoverDeckTexture() });
    deckTopMat.userData.shared = true;
    matCache.set('hoverDeckMat', deckTopMat);
  }
  const deckSideMat = crayonMat('#ff4fd8', 1);
  const deck = new THREE.Mesh(
    getBoxGeo(0.72, 0.11, 1.56),
    [deckSideMat, deckSideMat, deckTopMat, deckSideMat, deckSideMat, deckSideMat],
  );
  deck.position.y = 0.14;
  addInkOutline(deck);

  // Curved nose & tail kick-flips
  const nose = detailBox(0.66, 0.1, 0.34, '#ffe14d', 1);
  nose.position.set(0, 0.2, 0.9);
  nose.rotation.x = -0.35;
  const tail = detailBox(0.66, 0.1, 0.34, '#4df5ff', 2);
  tail.position.set(0, 0.2, -0.9);
  tail.rotation.x = 0.35;

  // Twin glowing cyan hover-thruster rings underneath deck (stay bright even in daytime!)
  const thrusters = [];
  const thrMat = getNightGlowMat('#4df5ff', nightGlowList, { opacity: 0.88, minOpacity: 0.78, maxOpacity: 1.0 });
  for (const tz of [0.46, -0.46]) {
    const pad = detailCyl(0.24, 0.28, 0.08, 10, '#26221f', 1, {}, false);
    pad.position.set(0, 0.06, tz);
    const glow = new THREE.Mesh(getTorusGeo(0.25, 0.055, 6, 14), thrMat);
    glow.rotation.x = Math.PI / 2;
    glow.position.set(0, 0.03, tz);
    g.add(pad, glow);
    thrusters.push(glow);
  }

  // Pair of neon cyan/magenta rear jet boost cones
  const jets = createNitroFlamesGroup({
    offsetsX: [-0.2, 0.2],
    y: 0.13,
    z: -1.04,
    outerRadius: 0.12,
    outerLen: 0.78,
    innerRadius: 0.065,
    innerLen: 0.5,
  });
  jets.visible = true;

  g.add(deck, nose, tail, jets);
  g.userData.thrusters = thrusters;
  g.userData.jets = jets;
  g.update = (t = 0) => {
    const pulse = 0.92 + Math.sin(t * 14) * 0.16;
    for (const tr of thrusters) tr.scale.setScalar(pulse);
    jets.scale.z = 0.85 + Math.sin(t * 28) * 0.3;
  };
  return g;
}

/**
 * Chunky kid-crayon soccer ball (0.44m radius) with pentagonal spots for Sân Vận Động!
 */
export function buildSoccerBall3D() {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(getSphereGeo(0.44, 12, 10), crayonMat('#fffdf5', 1, { border: false }));
  ball.castShadow = true;
  ball.receiveShadow = true;
  addInkOutline(ball, 28);
  g.add(ball);

  const patchGeo = getCylGeo(0.14, 0.14, 0.06, 5);
  const patchMat = crayonMat('#26221f', 1, { border: false });
  const spots = [
    [0, 0.42, 0, 0, 0],
    [0, -0.42, 0, 0, 0],
    [0.42, 0, 0, 0, Math.PI / 2],
    [-0.42, 0, 0, 0, Math.PI / 2],
    [0, 0, 0.42, Math.PI / 2, 0],
    [0, 0, -0.42, Math.PI / 2, 0],
  ];
  for (const [x, y, z, rx, rz] of spots) {
    const patch = new THREE.Mesh(patchGeo, patchMat);
    patch.position.set(x, y, z);
    patch.rotation.set(rx, 0, rz);
    g.add(patch);
  }
  return g;
}
