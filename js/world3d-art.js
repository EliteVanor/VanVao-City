// Procedural kid-crayon textures and 3D mesh builders for the GTA 6 Crayon World.
// Uses Three.js vendored in vendor/three.module.min.js.

import * as THREE from '../vendor/three.module.min.js';

export const INK_HEX = 0x26221f;
const INK_STR = '#26221f';
const PAPER_STR = '#fbf7ec';

const texCache = new Map();

function seededRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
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

  // Diagonal wax strokes (lighter paper grain + darker wax ridges)
  g.lineCap = 'round';
  for (let i = 0; i < stripes; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 14 + rand() * 34;
    const ang = -0.48 + (rand() - 0.5) * 0.22;
    g.strokeStyle = rand() > 0.45 ? 'rgba(255,253,245,0.26)' : 'rgba(38,34,31,0.09)';
    g.lineWidth = 1.5 + rand() * 2.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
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
      // Crayon window cross + wobbly outline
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
export function badgeSprite(text, { bg = '#fff7d6', size = 2.4, fontSize = 58 } = {}) {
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
  g.roundRect(14, 16, 228, 96, 36);
  g.fill();
  g.stroke();

  g.fillStyle = INK_STR;
  g.font = `bold ${fontSize}px Pangolin, 'Comic Sans MS', cursive`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 66, 206);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(size * 2, size, 1);
  return sprite;
}

/** Add crisp kid-crayon ink outline edges to a mesh. */
export function addInkOutline(mesh, threshold = 24) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: INK_HEX }));
  mesh.add(line);
  return mesh;
}

export function crayonMat(color, seed = 1, extra = {}) {
  return new THREE.MeshToonMaterial({
    map: crayonTexture(color, seed, extra),
    ...extra,
  });
}

/** Build a 3D crayon box with ink outlines. */
function box(w, h, d, color, seed = 1, matOpts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, crayonMat(color, seed, matOpts));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return addInkOutline(mesh);
}

/** Build a 3D crayon cylinder with ink outlines. */
function cyl(rt, rb, h, segs, color, seed = 1) {
  const geo = new THREE.CylinderGeometry(rt, rb, h, segs);
  const mesh = new THREE.Mesh(geo, crayonMat(color, seed));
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
  const legLMesh = box(legW, 0.72, legW, pantsCol, 11);
  legLMesh.position.y = -0.36;
  const shoeL = box(legW * 1.15, 0.22, legW * 1.6, shoeCol, 12);
  shoeL.position.set(0, -0.74, 0.08);
  legL.add(legLMesh, shoeL);

  const legR = new THREE.Group();
  legR.position.set(0.22, 0.85, 0);
  const legRMesh = box(legW, 0.72, legW, pantsCol, 13);
  legRMesh.position.y = -0.36;
  const shoeR = box(legW * 1.15, 0.22, legW * 1.6, shoeCol, 14);
  shoeR.position.set(0, -0.74, 0.08);
  legR.add(legRMesh, shoeR);

  // Torso
  const torso = box(torsoW, 0.95, 0.52, topCol, 21);
  torso.position.y = 1.32;
  body.add(legL, legR, torso);

  // Outfit-specific iconic details from 2D game!
  if (skin?.id === 'bale') {
    // Pink ballet tutu skirt
    const tutu = cyl(0.42, 0.85, 0.3, 12, '#ff8fc8', 22);
    tutu.position.y = 0.92;
    body.add(tutu);
  } else if (skin?.id === 'hocsinh') {
    // Student backpack + red scarf
    const pack = box(0.62, 0.65, 0.26, '#e53935', 23);
    pack.position.set(0, 1.36, -0.36);
    body.add(pack);
  } else if (skin?.id === 'dino') {
    // Dino tail + back spikes
    const tail = box(0.32, 0.28, 0.75, '#5cb85c', 24);
    tail.position.set(0, 0.95, -0.52);
    tail.rotation.x = -0.25;
    body.add(tail);
  } else if (skin?.id === 'chuoi') {
    // Banana tip on top of torso
    const stem = box(0.2, 0.26, 0.2, '#6d4c41', 25);
    stem.position.set(0, 2.75, 0);
    body.add(stem);
  }

  // Arms (pivoted at shoulder y = 1.68)
  const armL = new THREE.Group();
  armL.position.set(-torsoW / 2 - armW / 2 - 0.04, 1.68, 0);
  const armLMesh = box(armW, 0.78, armW, armCol, 31);
  armLMesh.position.y = -0.35;
  armL.add(armLMesh);

  const armR = new THREE.Group();
  armR.position.set(torsoW / 2 + armW / 2 + 0.04, 1.68, 0);
  const armRMesh = box(armW, 0.78, armW, armCol, 32);
  armRMesh.position.y = -0.35;
  armR.add(armRMesh);
  body.add(armL, armR);

  // Head with Văn ngu's actual face photo on the front!
  const head = new THREE.Group();
  head.position.set(0, 2.22, 0);

  const sideMat = crayonMat(tone, 41);
  const hairMat = crayonMat('#2b2320', 42);
  let frontMat = sideMat;
  if (faceCanvas) {
    const fc = document.createElement('canvas');
    fc.width = 256;
    fc.height = 256;
    const fg = fc.getContext('2d');
    fg.fillStyle = tone;
    fg.fillRect(0, 0, 256, 256);
    fg.drawImage(faceCanvas, 4, 2, 248, 252);
    fg.strokeStyle = INK_STR;
    fg.lineWidth = 6;
    fg.strokeRect(3, 3, 250, 250);
    const fTex = new THREE.CanvasTexture(fc);
    fTex.colorSpace = THREE.SRGBColorSpace;
    frontMat = new THREE.MeshBasicMaterial({ map: fTex });
  }

  // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back)
  const headMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 1.02, 0.86),
    [sideMat, sideMat, hairMat, sideMat, frontMat, hairMat],
  );
  headMesh.castShadow = true;
  addInkOutline(headMesh);
  head.add(headMesh);

  // Side ears so front/back head orientation is immediately clear
  for (const sx of [-0.52, 0.52]) {
    const ear = box(0.14, 0.28, 0.18, tone, sx > 0 ? 43 : 44);
    ear.position.set(sx, 0, 0.04);
    head.add(ear);
  }
  body.add(head);

  return { root, body, head, armL, armR, legL, legR };
}

/**
 * Build a chunky kid-crayon GTA 6 Vice City vehicle.
 */
export function buildCar3D(spec) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const len = spec.van ? 4.8 : 4.4;
  const wid = 2.15;
  const bodyH = spec.van ? 1.45 : 0.9;

  // Lower body
  const lower = box(wid, bodyH, len, spec.color, spec.id.length * 13);
  lower.position.y = 0.45 + bodyH / 2;
  chassis.add(lower);

  // Side racing stripe
  const stripe = box(wid + 0.04, 0.18, len - 0.1, spec.accent, spec.id.length * 19);
  stripe.position.y = 0.82;
  chassis.add(stripe);

  // Cabin / Windshield
  if (!spec.convertible) {
    const cabH = spec.van ? 0.65 : 0.72;
    const cabLen = spec.van ? 3.2 : 2.1;
    const cab = box(wid * 0.86, cabH, cabLen, spec.police ? '#ffffff' : spec.color, spec.id.length * 23);
    cab.position.set(0, 0.45 + bodyH + cabH / 2 - 0.02, -0.15);
    chassis.add(cab);

    const glass = box(wid * 0.88, cabH * 0.62, cabLen * 0.86, '#bfe9ff', 88);
    glass.position.set(0, 0.45 + bodyH + cabH * 0.52, -0.15);
    chassis.add(glass);
  } else {
    // Convertible windshield + cozy seat
    const ws = box(wid * 0.82, 0.55, 0.12, '#bfe9ff', 89);
    ws.position.set(0, 1.52, 0.82);
    ws.rotation.x = -0.35;
    chassis.add(ws);
    const seat = box(wid * 0.74, 0.32, 1.4, '#443835', 90);
    seat.position.set(0, 1.32, -0.25);
    chassis.add(seat);
  }

  // Headlights & Taillights
  for (const sx of [-0.68, 0.68]) {
    const hl = box(0.36, 0.24, 0.12, '#fff59d', 91);
    hl.position.set(sx, 0.92, len / 2 + 0.02);
    chassis.add(hl);
    const tl = box(0.38, 0.22, 0.12, '#ff4444', 92);
    tl.position.set(sx, 0.92, -len / 2 - 0.02);
    chassis.add(tl);
  }

  // Special roof accessories
  let sirenL = null, sirenR = null;
  if (spec.police) {
    const bar = box(1.1, 0.14, 0.32, '#26221f', 93);
    bar.position.set(0, 0.45 + bodyH + 0.78, -0.1);
    sirenL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.26), new THREE.MeshBasicMaterial({ color: 0xff2244 }));
    sirenL.position.set(-0.28, 0.45 + bodyH + 0.9, -0.1);
    sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.26), new THREE.MeshBasicMaterial({ color: 0x2288ff }));
    sirenR.position.set(0.28, 0.45 + bodyH + 0.9, -0.1);
    chassis.add(bar, sirenL, sirenR);
  } else if (spec.taxi) {
    const sign = box(0.75, 0.28, 0.34, '#ffe14d', 94);
    sign.position.set(0, 0.45 + bodyH + 0.85, -0.1);
    chassis.add(sign);
  } else if (spec.van) {
    // Cute ice-cream cone on top of the mint van!
    const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), crayonMat('#ff7eb6', 95));
    scoop.position.set(0, 0.45 + bodyH + 1.0, 0);
    chassis.add(scoop);
  }

  // 4 Spinning Wheels
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.34, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = crayonMat('#332e2c', 96);
  for (const [wx, wz] of [[-1.08, 1.32], [1.08, 1.32], [-1.08, -1.32], [1.08, -1.32]]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.44, wz);
    w.castShadow = true;
    addInkOutline(w, 35);
    root.add(w);
    wheels.push(w);
  }

  return { root, chassis, wheels, sirenL, sirenR };
}

/**
 * Build a cute kid-crayon NPC pedestrian.
 */
export function buildNpc3D(shirtColor, pantsColor, hatColor, seed = 1) {
  const root = new THREE.Group();
  const legL = box(0.24, 0.68, 0.24, pantsColor, seed + 1);
  legL.position.set(-0.18, 0.34, 0);
  const legR = box(0.24, 0.68, 0.24, pantsColor, seed + 2);
  legR.position.set(0.18, 0.34, 0);

  const torso = box(0.72, 0.82, 0.44, shirtColor, seed + 3);
  torso.position.y = 1.08;

  const armL = box(0.22, 0.68, 0.22, shirtColor, seed + 4);
  armL.position.set(-0.5, 1.1, 0);
  const armR = box(0.22, 0.68, 0.22, shirtColor, seed + 5);
  armR.position.set(0.5, 1.1, 0);

  // Cute crayon smiley face texture
  const fc = document.createElement('canvas');
  fc.width = fc.height = 128;
  const g = fc.getContext('2d');
  paintCrayonFill(g, 128, 128, '#ffd6b0', seed + 6, { border: true, stripes: 30 });
  g.fillStyle = INK_STR;
  g.beginPath(); g.arc(44, 52, 7, 0, Math.PI * 2); g.arc(84, 52, 7, 0, Math.PI * 2); g.fill();
  g.strokeStyle = INK_STR; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.arc(64, 68, 22, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  // Rosy cheeks
  g.fillStyle = 'rgba(255,110,140,0.45)';
  g.beginPath(); g.arc(28, 70, 10, 0, Math.PI * 2); g.arc(100, 70, 10, 0, Math.PI * 2); g.fill();

  const faceTex = new THREE.CanvasTexture(fc);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const skinMat = crayonMat('#ffd6b0', seed + 7);
  const hairMat = crayonMat(hatColor, seed + 8);
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.68, 0.68),
    [skinMat, skinMat, hairMat, skinMat, new THREE.MeshBasicMaterial({ map: faceTex }), hairMat],
  );
  head.position.y = 1.85;
  head.castShadow = true;
  addInkOutline(head);

  // Fun cap/hat
  const hat = box(0.76, 0.2, 0.76, hatColor, seed + 9);
  hat.position.y = 2.26;

  root.add(legL, legR, torso, armL, armR, head, hat);
  return { root, legL, legR, armL, armR };
}

/**
 * Build a Vice City crayon palm tree.
 */
export function buildPalmTree(seed = 1, height = 7.5) {
  const g = new THREE.Group();
  const segs = 4;
  const segH = height / segs;
  let cx = 0;
  for (let i = 0; i < segs; i++) {
    const t = cyl(0.32 - i * 0.04, 0.4 - i * 0.04, segH + 0.1, 7, '#b57b45', seed + i);
    t.position.set(cx, i * segH + segH / 2, 0);
    t.rotation.z = -0.09 * (i + 1);
    cx += 0.18 * (i + 1);
    g.add(t);
  }
  const topY = height;
  const topX = cx - 0.1;
  // 6 lush crayon palm fronds
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = box(0.95, 0.14, 2.8, i % 2 ? '#59c959' : '#7ae064', seed + 20 + i);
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
  const pole = cyl(0.08, 0.08, 3.2, 6, '#f5deb3', seed);
  pole.position.y = 1.6;
  const top = new THREE.Mesh(new THREE.ConeGeometry(2.2, 0.9, 8), crayonMat(color, seed + 1));
  top.position.y = 3.1;
  top.castShadow = true;
  addInkOutline(top, 35);
  g.add(pole, top);
  return g;
}

/**
 * Build a glowing, unmistakable 3D Prize Pedestal with a tall sky beacon!
 */
export function buildPrize3D(prize) {
  const group = new THREE.Group();
  group.position.set(prize.x, 0, prize.z);

  // Pedestal base
  const base = cyl(1.6, 1.9, 0.45, 10, '#ffe14d', prize.index * 11 + 5);
  base.position.y = 0.22;
  group.add(base);

  // Spinning gift box
  const gift = new THREE.Group();
  gift.position.y = 2.0;
  const cube = box(1.5, 1.5, 1.5, prize.beaconColor, prize.index * 17 + 9);
  const ribbon1 = box(1.58, 1.58, 0.3, '#e5322d', 101);
  const ribbon2 = box(0.3, 1.58, 1.58, '#e5322d', 102);
  gift.add(cube, ribbon1, ribbon2);
  group.add(gift);

  // Glowing ring on the ground
  const ringMat = new THREE.MeshBasicMaterial({ color: prize.beaconColor, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.7, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);

  // Tall sky beacon beam so player can spot it from anywhere in the city!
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

  // Floating emoji + label sprite
  const label = badgeSprite(`${prize.reward.emoji || '🎁'} QUÀ ${prize.index + 1}`, { bg: '#ffe14d', size: 1.9, fontSize: 44 });
  label.position.y = 4.4;
  group.add(label);

  return { group, gift, ring, beam, label };
}

/**
 * Build a colorful kid-crayon building from a BUILDINGS spec.
 */
export function buildBuilding3D(b, index) {
  const g = new THREE.Group();
  g.position.set(b.x, 0, b.z);

  const facadeTex = buildingFacadeTexture(b.color, b.accent, b.style, index * 13 + 7);
  const facadeMat = new THREE.MeshToonMaterial({ map: facadeTex });
  const roofMat = crayonMat(b.accent, index * 19 + 3);

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(b.w, b.h, b.d),
    [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat],
  );
  mesh.position.y = b.h / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  addInkOutline(mesh);
  g.add(mesh);

  // Cute pitched roof for kid-drawn houses
  if (b.style === 'house') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.76, 4.5, 4), crayonMat(b.accent, index * 29));
    roof.position.y = b.h + 2.25;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    addInkOutline(roof, 30);
    g.add(roof);
  } else if (b.label) {
    // Vice City neon-crayon rooftop billboard!
    const signW = Math.min(b.w * 0.92, 14);
    const signH = 2.8;
    const signGeo = new THREE.BoxGeometry(signW, signH, 0.5);
    const sTex = signTexture(b.label, b.accent, INK_STR);
    const sMat = new THREE.MeshBasicMaterial({ map: sTex });
    const sideM = crayonMat(b.accent, index + 40);
    const sign = new THREE.Mesh(signGeo, [sideM, sideM, sideM, sideM, sMat, sMat]);
    sign.position.set(0, b.h + signH / 2 + 0.3, b.d / 2 - 0.6);
    addInkOutline(sign);
    g.add(sign);
  }

  return g;
}

/**
 * Build the Central Park Crayon Fountain at (28, 28).
 */
export function buildFountain3D() {
  const g = new THREE.Group();
  g.position.set(28, 0, 28);
  const rim = cyl(5.6, 6.0, 0.7, 16, '#fbf7ec', 301);
  rim.position.y = 0.35;
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.6, 16), new THREE.MeshToonMaterial({ color: 0x5cd6ff }));
  pool.position.y = 0.42;
  g.add(rim, pool);
  return g;
}
