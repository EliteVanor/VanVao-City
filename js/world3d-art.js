// Procedural kid-crayon textures and 3D mesh builders for Mèowami City 3D World.
// Uses Three.js vendored in vendor/three.module.min.js.

import * as THREE from '../vendor/three.module.min.js';
import { NPC_FACE_VARIANTS, pickNpcFaceVariant } from './world3d-logic.js?v=14';

export const INK_HEX = 0x26221f;
const INK_STR = '#26221f';
const PAPER_STR = '#fbf7ec';

const texCache = new Map();
const matCache = new Map();
const geoCache = new Map();
const edgesCache = new WeakMap();
const npcPhotoPromises = new Map();
const INK_LINE_MAT = new THREE.LineBasicMaterial({ color: INK_HEX });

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
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeat) tex.repeat.set(opts.repeat, opts.repeat);
  texCache.set(key, tex);
  return tex;
}

/** Building facade texture: crayon wall + wobbly hand-drawn windows + pastel Art-Deco trim. */
export function buildingFacadeTexture(color, accent, style = 'deco', seed = 7) {
  const key = `facade|${color}|${accent}|${style}|${seed}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  paintCrayonFill(g, 256, 256, color, seed, { border: true, stripes: 140 });

  // Pastel Art-Deco stripes
  g.fillStyle = accent;
  g.globalAlpha = 0.85;
  g.fillRect(6, 12, 244, 16);
  g.fillRect(6, 224, 244, 18);
  g.globalAlpha = 1;
  g.strokeStyle = INK_STR;
  g.lineWidth = 3;
  g.strokeRect(6, 12, 244, 16);

  // Hand-drawn windows
  const cols = style === 'house' ? 2 : 3;
  const rows = style === 'house' ? 2 : 4;
  const padX = 24, padY = 44;
  const cellW = (256 - padX * 2) / cols;
  const cellH = (220 - padY) / rows;
  const rand = seededRand(seed + 99);

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = padX + col * cellW + 8 + (rand() - 0.5) * 3;
      const wy = padY + r * cellH + 6 + (rand() - 0.5) * 2;
      const ww = cellW - 18;
      const wh = cellH - 14;
      g.fillStyle = rand() > 0.25 ? '#dff4ff' : '#fff4b8';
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

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, tex);
  return tex;
}

/** Hand-lettered crayon rooftop / storefront sign texture. */
export function signTexture(text, bg = '#ffe14d', fg = '#26221f') {
  const key = `sign|${text}|${bg}|${fg}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  paintCrayonFill(g, 512, 128, bg, text.length * 17 + 3, { border: true, stripes: 90 });
  g.fillStyle = fg;
  g.font = "bold 46px Pangolin, 'Comic Sans MS', cursive";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 66, 470);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, tex);
  return tex;
}

/** Floating sprite badge (for emojis, speech bubbles, landmarks). */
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

    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(texKey, tex);
  }
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest });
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
    perGeo.set(threshold, edges);
  }
  const line = new THREE.LineSegments(edges, INK_LINE_MAT);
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
  if (canCache) matCache.set(key, mat);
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

/** Build a 3D crayon cylinder with ink outlines. */
function cyl(rt, rb, h, segs, color, seed = 1, matOpts = {}) {
  const geo = getCylGeo(rt, rb, h, segs);
  const mesh = new THREE.Mesh(geo, crayonMat(color, seed, matOpts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return addInkOutline(mesh, 35);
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
    const fc = fitOvalFaceToSquare(faceCanvas, tone, 256);
    const fTex = new THREE.CanvasTexture(fc);
    fTex.colorSpace = THREE.SRGBColorSpace;
    frontMat = new THREE.MeshBasicMaterial({ map: fTex });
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
 * ('shades', 'crown', 'cowboy', 'shark', 'halo', 'jetpack', 'cat_ears', or 'none')!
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
 * Build a chunky kid-crayon Mèowami City multi-seat vehicle (car, SUV, van, limo, jeep, or bus).
 */
export function buildCar3D(spec) {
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

  const len = isBus ? 7.6 : isLimo ? 7.0 : isSuv ? 5.2 : isVan ? 5.2 : isJeep ? 4.9 : is4Seat ? 5.1 : 4.5;
  const wid = isBus ? 2.55 : isSuv || isJeep || isVan ? 2.38 : isLimo || is4Seat ? 2.3 : 2.2;
  const bodyH = isBus ? 0.88 : isVan ? 0.92 : isSuv || isJeep ? 0.84 : 0.76;
  const cabH = isBus ? 1.72 : isVan ? 1.62 : isSuv ? 1.62 : isJeep ? 1.56 : isLimo ? 1.62 : is4Seat ? 1.62 : 1.56;
  const cabLen = isBus ? 6.25 : isLimo ? 4.55 : isVan ? 3.45 : isSuv ? 3.55 : isJeep ? 2.85 : is4Seat ? 3.15 : 2.25;
  const cabZ = isBus ? 0.1 : isLimo ? -0.25 : -0.15;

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

  // Side racing / accent stripe
  const stripe = box(wid + 0.05, 0.16, len - 0.1, spec.accent || '#ffe14d', accentSeed);
  stripe.position.y = 0.82;
  chassis.add(stripe);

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

  // Headlights & Taillights (glowing quads + ink border boxes)
  for (const sx of [-wid * 0.31, wid * 0.31]) {
    const hl = new THREE.Mesh(getBoxGeo(0.36, 0.24, 0.12), getBasicMat('#fff59d'));
    hl.position.set(sx, 0.88, len / 2 + 0.02);
    addInkOutline(hl);
    const tl = new THREE.Mesh(getBoxGeo(0.38, 0.22, 0.12), getBasicMat('#ff4444'));
    tl.position.set(sx, 0.88, -len / 2 - 0.02);
    addInkOutline(tl);
    chassis.add(hl, tl);
  }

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

  return { root, chassis, wheels, sirenL, sirenR, paintTargets };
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
      faceTex = new THREE.CanvasTexture(fc);
      faceTex.colorSpace = THREE.SRGBColorSpace;
      texCache.set(faceKey, faceTex);
    }
    const faceMatKey = `npcFaceMat|${faceBucket}`;
    let faceMat = matCache.get(faceMatKey);
    if (!faceMat) {
      faceMat = new THREE.MeshBasicMaterial({ map: faceTex });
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

  const tex = new THREE.CanvasTexture(fc);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(texKey, tex);

  const mat = new THREE.MeshBasicMaterial({ map: tex });
  matCache.set(matKey, mat);

  if (!npcPhotoPromises.has(variant.id)) {
    const url = new URL(`../${variant.src}`, import.meta.url).href;
    const promise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        g.clearRect(0, 0, 256, 256);
        g.drawImage(img, 0, 0, 256, 256);
        g.strokeStyle = INK_STR;
        g.lineWidth = 6;
        g.strokeRect(3, 3, 250, 250);
        tex.needsUpdate = true;
        resolve(true);
      };
      img.onerror = () => resolve(false);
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
  const root = new THREE.Group();
  const s = propSeed(seed, 5);
  const legL = box(0.24, 0.68, 0.24, pantsColor, s);
  legL.position.set(-0.18, 0.34, 0);
  const legR = box(0.24, 0.68, 0.24, pantsColor, propSeed(seed + 1, 5));
  legR.position.set(0.18, 0.34, 0);

  const torso = box(0.72, 0.82, 0.44, shirtColor, propSeed(seed + 2, 5));
  torso.position.y = 1.08;

  const armL = box(0.22, 0.68, 0.22, shirtColor, propSeed(seed + 3, 5));
  armL.position.set(-0.5, 1.1, 0);
  const armR = box(0.22, 0.68, 0.22, shirtColor, propSeed(seed + 4, 5));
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
  head.castShadow = true;
  addInkOutline(head);

  const hat = box(0.76, 0.2, 0.76, hatColor, propSeed(seed + 1, 4));
  hat.position.y = 2.26;

  root.userData.faceId = variant.id;
  root.add(legL, legR, torso, armL, armR, head, hat);
  return { root, legL, legR, armL, armR, faceId: variant.id };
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
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.7, 24), ringMat);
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
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.25, 48, 12, 1, true), beamMat);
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
 * Build a colorful kid-crayon building:
 * - `b.enterable`: open walk-in ground-floor shop with counter, shelves, welcome mat, and `🚪 VÀO` sprite
 * - `b.doorEnterable`: solid stylized building + appealing 3D south front door, awning, mat & `🚪 VÀO` sprite
 * Supports both `(b, index, nightGlowList)` and `(b, nightGlowList)`.
 */
export function buildBuilding3D(b, indexOrGlow = 0, nightGlowList = null) {
  let index = 0;
  let glowList = nightGlowList;
  if (Array.isArray(indexOrGlow)) {
    glowList = indexOrGlow;
    index = [...String(b?.id || 'b')].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  } else {
    index = Number(indexOrGlow) || 0;
  }

  const g = new THREE.Group();
  g.position.set(b.x, 0, b.z);

  const wallSeed = propSeed(index + 1, 6);
  const roofSeed = propSeed(index + 2, 4);
  const facadeTex = buildingFacadeTexture(b.color, b.accent, b.style, wallSeed * 7);
  const facadeMatKey = `fmat|${b.color}|${b.accent}|${b.style}|${wallSeed}`;
  let facadeMat = matCache.get(facadeMatKey);
  if (!facadeMat) {
    facadeMat = new THREE.MeshToonMaterial({ map: facadeTex });
    matCache.set(facadeMatKey, facadeMat);
  }
  const roofMat = crayonMat(b.accent, roofSeed);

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
    const lintel = box(doorW + 0.2, 1.3, t, b.accent, roofSeed);
    lintel.position.set(0, roomH - 0.65, b.d / 2 - t / 2);
    g.add(backWall, westWall, eastWall, frontL, frontR, lintel);

    const counter = box(Math.min(b.w * 0.56, 7.2), 1.25, 1.4, b.accent, roofSeed);
    counter.position.set(0, 0.72, -b.d * 0.12);
    g.add(counter);

    for (const sx of [-b.w * 0.32, b.w * 0.32]) {
      const shelf = box(1.8, 2.2, 1.2, '#ffe14d', sx > 0 ? 1 : 2);
      shelf.position.set(sx, 1.2, -b.d * 0.34);
      g.add(shelf);
    }

    const matGlow = new THREE.Mesh(
      getPlaneGeo(doorW - 0.4, 1.8),
      getBasicMat('#ffe14d', { transparent: true, opacity: 0.75 }),
    );
    matGlow.rotation.x = -Math.PI / 2;
    matGlow.position.set(0, 0.19, b.d / 2 + 0.4);
    g.add(matGlow);

    const openTag = badgeSprite('🚪 VÀO', { bg: '#ffe14d', size: 1.15, fontSize: 38 });
    openTag.position.set(0, 4.9, b.d / 2 + 0.6);
    g.add(openTag);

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

    if (b.doorEnterable) {
      // 3D South front doorway: frame, door panel, doorknob, canopy, warm mat, & 🚪 VÀO badge
      const fz = b.d / 2;
      const frame = box(2.8, 3.45, 0.3, b.accent || '#ffe14d', roofSeed);
      frame.position.set(0, 1.72, fz + 0.12);

      const doorColor = b.style === 'house' ? '#c97b4b' : '#6ec6ff';
      const door = box(2.15, 3.05, 0.2, doorColor, 1);
      door.position.set(0, 1.54, fz + 0.24);

      const doorWin = box(1.15, 0.9, 0.08, '#dff4ff', 2);
      doorWin.position.set(0, 2.25, fz + 0.34);

      const knob = new THREE.Mesh(getSphereGeo(0.12, 8, 6), crayonMat('#ffd84a', 1));
      knob.position.set(0.75, 1.48, fz + 0.4);
      addInkOutline(knob, 35);

      const canopy = box(3.5, 0.34, 1.55, b.accent || '#ff7eb6', roofSeed);
      canopy.position.set(0, 3.62, fz + 0.78);
      canopy.rotation.x = 0.22;

      const matGlow = new THREE.Mesh(
        getPlaneGeo(2.8, 1.7),
        getBasicMat('#ffe14d', { transparent: true, opacity: 0.65 }),
      );
      matGlow.rotation.x = -Math.PI / 2;
      matGlow.position.set(0, 0.19, fz + 0.95);

      const doorBadge = badgeSprite('🚪 VÀO', { bg: '#ffe14d', size: 1.05, fontSize: 36, depthTest: true });
      doorBadge.position.set(0, 4.45, fz + 0.85);

      g.add(frame, door, doorWin, knob, canopy, matGlow, doorBadge);
    }
  }

  // Storefront striped awning on front face (for enterable / legacy solid shops)
  if (!b.doorEnterable && b.style !== 'house' && b.id !== 'hotel-meo') {
    const awning = box(Math.min(b.w * 0.72, 10), 0.45, 2.0, b.accent, roofSeed);
    awning.position.set(0, b.enterable ? 5.2 : 3.6, b.d / 2 + 0.9);
    awning.rotation.x = 0.22;
    g.add(awning);
  }

  // Glowing neon trim strips around building roof edge (lights up at Sunset & Night!)
  if (b.neon) {
    const nMat = new THREE.MeshBasicMaterial({ color: b.neon, transparent: true, opacity: 0.3 });
    const strip = new THREE.Mesh(getBoxGeo(b.w + 0.3, 0.42, b.d + 0.3), nMat);
    strip.position.y = b.h - 0.35;
    g.add(strip);
    if (glowList) glowList.push(nMat);
  }

  // Cute pitched roof for kid-drawn houses; rooftop billboards & AC details for city towers
  if (b.style === 'house') {
    const roof = new THREE.Mesh(getConeGeo(Math.max(b.w, b.d) * 0.76, 4.5, 4), crayonMat(b.accent, roofSeed));
    roof.position.y = b.h + 2.25;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    addInkOutline(roof, 30);
    g.add(roof);
  } else {
    if (b.label) {
      const signW = Math.min(b.w * 0.92, 14);
      const signH = 2.8;
      const signGeo = getBoxGeo(signW, signH, 0.5);
      const sTex = signTexture(b.label, b.accent, INK_STR);
      const sMat = new THREE.MeshBasicMaterial({ map: sTex });
      const sideM = crayonMat(b.accent, roofSeed);
      const sign = new THREE.Mesh(signGeo, [sideM, sideM, sideM, sideM, sMat, sMat]);
      sign.position.set(0, b.h + signH / 2 + 0.3, b.d / 2 - 0.6);
      addInkOutline(sign);
      g.add(sign);
    }
    if (b.id !== 'hotel-meo') {
      const ac = box(2.4, 1.3, 2.0, '#dcd8cf', 1);
      ac.position.set(-b.w * 0.25, b.h + 0.65, -b.d * 0.15);
      g.add(ac);
    }
  }

  return g;
}

/**
 * Build a cozy self-contained 16m × 14m × 5.8m 3D interior room for any door-enterable building!
 * Supports 8 distinct themes: 'cafe', 'shop', 'home', 'office', 'arcade', 'civic', 'beach', 'observatory'.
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
  };
  const pal = THEME_PALETTES[theme] || THEME_PALETTES.shop;

  // Floor
  const floorMat = crayonMat(pal.floor, 1, { border: false, repeat: theme === 'arcade' ? 1 : 4 });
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
  const bulbMat = new THREE.MeshBasicMaterial({ color: pal.lamp, transparent: true, opacity: 0.9 });
  const bulb = new THREE.Mesh(getSphereGeo(0.28, 8, 6), bulbMat);
  bulb.position.set(0, H - 1.22, 0);
  if (nightGlowList) nightGlowList.push(bulbMat);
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
  const exitTex = signTexture('🚪 RA NGOÀI', '#a3ff9e', '#26221f');
  const exitSignMesh = new THREE.Mesh(
    getPlaneGeo(3.4, 0.85),
    new THREE.MeshBasicMaterial({ map: exitTex }),
  );
  exitSignMesh.position.set(0, 4.25, 6.72);
  exitSignMesh.rotation.y = Math.PI;
  addInkOutline(exitSignMesh);
  group.add(frameL, frameR, frameTop, exitDoor, exitMat, exitSignMesh);

  // Back wall title banner
  if (b?.label) {
    const banner = new THREE.Mesh(
      getBoxGeo(6.4, 1.35, 0.14),
      new THREE.MeshBasicMaterial({ map: signTexture(b.label, pal.trim, INK_STR) }),
    );
    banner.position.set(0, 4.5, -D / 2 + 0.12);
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
      new THREE.MeshBasicMaterial({ map: signTexture('☕ MENU TRÀ SỮA & CÀ PHÊ', '#26221f', '#ffe14d') }),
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
      new THREE.MeshBasicMaterial({ map: signTexture('🛍️ SIÊU SALE BÚT SÁP ★', '#ff5d73', '#fffdf5') }),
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
      new THREE.MeshBasicMaterial({ map: signTexture('📊 TRỤ SỞ MÈOWAMI', '#2d6a4f', '#fffdf5') }),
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
      const scrMat = new THREE.MeshBasicMaterial({ color: cabCols[(i + 1) % 4], transparent: true, opacity: 0.85 });
      const scr = new THREE.Mesh(getPlaneGeo(0.95, 0.75), scrMat);
      scr.position.set(0, 1.8, 0.59);
      if (nightGlowList) nightGlowList.push(scrMat);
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
      new THREE.MeshBasicMaterial({ map: signTexture('★ CỜ MÈOWAMI CITY ★', '#ff7eb6', '#ffe14d') }),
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
export function buildVehicle3D(spec) {
  if (spec.kind === 'bike') return buildBike3D(spec);
  if (spec.kind === 'boat') return buildBoat3D(spec);
  if (spec.kind === 'heli') return buildHeli3D(spec);
  if (spec.kind === 'plane') return buildPlane3D(spec);
  return buildCar3D(spec);
}

function buildBike3D(spec) {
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
  const hl = new THREE.Mesh(getBoxGeo(0.34, 0.24, 0.14), getBasicMat('#fff59d'));
  hl.position.set(0, 1.05, 1.38);
  addInkOutline(hl);

  // Glowing rear neon strip + taillight
  const neonStrip = new THREE.Mesh(getBoxGeo(0.56, 0.1, 0.45), getBasicMat('#ff4fd8'));
  neonStrip.position.set(0, 0.95, -1.28);
  const tl = new THREE.Mesh(getBoxGeo(0.34, 0.16, 0.12), getBasicMat('#ff3344'));
  tl.position.set(0, 0.84, -1.44);
  addInkOutline(tl);

  chassis.add(frame, fairing, handle, hl, neonStrip, tl);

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
  return { root, chassis, wheels, paintTargets };
}

function buildBoat3D(spec) {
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
  return { root, chassis, wheels: [], rotor, paintTargets };
}

function buildHeli3D(spec) {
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

  chassis.add(baseFloor, roof, backBulk, frontGlass, sideL, sideR, tail, fin);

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

  return { root, chassis, wheels: [], rotor, paintTargets };
}

/** Flyable 4-seat Wide-Cabin Twin-Prop Crayon Airplane for Sân Bay Meo Air! */
function buildPlane3D(spec) {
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

  // Twin wing-mounted engine nacelles
  for (const ex of [-2.6, 2.6]) {
    const eng = cyl(0.36, 0.38, 1.25, 8, '#3a3538', 1);
    eng.rotation.x = Math.PI / 2;
    eng.position.set(ex, 1.42, 1.45);
    const prop = box(1.35, 0.14, 0.08, '#ffe14d', 2);
    prop.position.set(ex, 1.42, 2.12);
    chassis.add(eng, prop);
  }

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

  chassis.add(cabinFloor, rearFuse, cabinTop, nose, wing, tailWing, tailFin, frontGlass, sideL, sideR);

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
  return { root, chassis, wheels, rotor, paintTargets };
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
  const rimMat = new THREE.MeshBasicMaterial({ color: '#ff4fd8' });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(15, 0.45, 8, 24), rimMat);
  wheel.add(rim);
  if (nightGlowList) nightGlowList.push(rimMat);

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
  const pole = cyl(0.14, 0.18, 6.2, 6, '#3a3538', 1);
  pole.position.y = 3.1;
  const arm = box(1.4, 0.18, 0.18, '#3a3538', 1);
  arm.position.set(0.65, 6.1, 0);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff3a1', transparent: true, opacity: 0.45 });
  const bulb = new THREE.Mesh(getSphereGeo(0.42, 8, 6), bulbMat);
  bulb.position.set(1.25, 5.85, 0);
  if (nightGlowList) nightGlowList.push(bulbMat);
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
  hMid.position.set(0, 0.26, 0);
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
  const tex = new THREE.CanvasTexture(canvas);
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

export const buildViceCitySign3D = buildMeowamiSign3D;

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
  for (const az of [-36, -6, 22]) {
    const pL = box(0.55, 5.2, 0.55, '#ff7eb6', 1);
    pL.position.set(66.5, 2.6, az - 2.6);
    const pR = box(0.55, 5.2, 0.55, '#ff7eb6', 1);
    pR.position.set(66.5, 2.6, az + 2.6);
    const topMat = new THREE.MeshBasicMaterial({ color: '#4df5ff', transparent: true, opacity: 0.45 });
    const top = new THREE.Mesh(getBoxGeo(0.7, 0.6, 5.8), topMat);
    top.position.set(66.5, 5.3, az);
    if (nightGlowList) nightGlowList.push(topMat);
    g.add(pL, pR, top);
  }

  return g;
}

/** Working Intersection Traffic Light with cycling Red/Yellow/Green lamps! */
export function buildTrafficLight3D() {
  const g = new THREE.Group();
  const pole = cyl(0.16, 0.2, 6.0, 6, '#3a3538', 1);
  pole.position.y = 3.0;
  const housing = box(0.68, 1.85, 0.68, '#26221f', 1);
  housing.position.y = 5.4;
  const lampGeo = getSphereGeo(0.22, 8, 6);
  const red = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: '#ff3344' }));
  red.position.set(0, 5.9, 0.34);
  const yellow = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: '#ffe14d' }));
  yellow.position.set(0, 5.4, 0.34);
  const green = new THREE.Mesh(lampGeo, new THREE.MeshBasicMaterial({ color: '#44ff66' }));
  green.position.set(0, 4.9, 0.34);
  g.add(pole, housing, red, yellow, green);
  return { group: g, red, yellow, green };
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
        const inward = loopCenter.clone().sub(tmpPt);
        inward.z = 0;
        if (inward.lengthSq() > 0.01) {
          cars[i].up.copy(inward.normalize());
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
      const beaconMat = new THREE.MeshBasicMaterial({ color: '#4df5ff', transparent: true, opacity: 0.45 });
      const beacon = new THREE.Mesh(getSphereGeo(0.45, 8, 6), beaconMat);
      beacon.position.set(tx, 15.2, tz);
      if (nightGlowList) nightGlowList.push(beaconMat);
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
  const redMat = new THREE.MeshBasicMaterial({ color: '#ff3b5c', transparent: true, opacity: 0.72 });
  const goldMat = new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.72 });
  if (nightGlowList) nightGlowList.push(redMat, goldMat);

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

  // White pitch markings
  const lineMat = getBasicMat('#fffdf5');
  const markY = 0.22;
  const lineN = new THREE.Mesh(getPlaneGeo(31, 0.32), lineMat);
  lineN.rotation.x = -Math.PI / 2; lineN.position.set(0, markY, -9.5);
  const lineS = new THREE.Mesh(getPlaneGeo(31, 0.32), lineMat);
  lineS.rotation.x = -Math.PI / 2; lineS.position.set(0, markY, 9.5);
  const lineW = new THREE.Mesh(getPlaneGeo(0.32, 19.3), lineMat);
  lineW.rotation.x = -Math.PI / 2; lineW.position.set(-15.5, markY, 0);
  const lineE = new THREE.Mesh(getPlaneGeo(0.32, 19.3), lineMat);
  lineE.rotation.x = -Math.PI / 2; lineE.position.set(15.5, markY, 0);
  const midLine = new THREE.Mesh(getPlaneGeo(0.32, 19.0), lineMat);
  midLine.rotation.x = -Math.PI / 2; midLine.position.set(0, markY, 0);
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.3, 24), lineMat);
  centerCircle.rotation.x = -Math.PI / 2; centerCircle.position.set(0, markY, 0);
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
  for (const [fx, fz] of [[-18.5, -13.5], [18.5, -13.5], [-18.5, 13.5], [18.5, 13.5]]) {
    const pole = cyl(0.28, 0.42, 13.5, 6, '#504e54', 1);
    pole.position.set(fx, 6.75, fz);
    const head = box(2.8, 1.2, 0.5, '#26221f', 1);
    head.position.set(fx, 13.6, fz);
    head.lookAt(0, 0, 0);
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff8c8', transparent: true, opacity: 0.45 });
    const bulb = new THREE.Mesh(getBoxGeo(2.4, 0.85, 0.16), bulbMat);
    bulb.position.set(0, 0, 0.28);
    head.add(bulb);
    if (nightGlowList) nightGlowList.push(bulbMat);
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
    chevronTex = new THREE.CanvasTexture(c);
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
    new THREE.RingGeometry(1.1, 1.5, 20),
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
