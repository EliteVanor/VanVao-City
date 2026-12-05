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

  // Wynwood kid-crayon graffiti murals on the lower facade!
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
    const fc = fitOvalFaceToSquare(faceCanvas, tone, 256);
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
  const accessorySlot = new THREE.Group();
  head.add(accessorySlot);
  body.add(head);

  return { root, body, head, armL, armR, legL, legR, accessorySlot };
}

/** Attach a wearable 3D crayon accessory (shades, crown, cowboy, shark, or none) to a player's head! */
export function setPlayerAccessory3D(playerMesh, type = 'none') {
  if (!playerMesh?.accessorySlot) return;
  const slot = playerMesh.accessorySlot;
  while (slot.children.length) slot.remove(slot.children[0]);
  if (!type || type === 'none') return;

  if (type === 'shades') {
    const bridge = box(0.96, 0.22, 0.12, '#26221f', 801);
    bridge.position.set(0, 0.14, 0.45);
    const lensL = box(0.36, 0.2, 0.14, '#4df5ff', 802);
    lensL.position.set(-0.24, 0.14, 0.46);
    const lensR = box(0.36, 0.2, 0.14, '#ff4fd8', 803);
    lensR.position.set(0.24, 0.14, 0.46);
    slot.add(bridge, lensL, lensR);
  } else if (type === 'crown') {
    const band = cyl(0.46, 0.44, 0.22, 8, '#ffd84a', 810);
    band.position.y = 0.62;
    slot.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), crayonMat('#ffe14d', 811 + i));
      tip.position.set(Math.cos(a) * 0.36, 0.85, Math.sin(a) * 0.36);
      addInkOutline(tip, 35);
      slot.add(tip);
    }
  } else if (type === 'cowboy') {
    const brim = cyl(0.88, 0.88, 0.1, 12, '#c98a4b', 820);
    brim.position.y = 0.56;
    const top = cyl(0.42, 0.52, 0.46, 10, '#a86b32', 821);
    top.position.y = 0.82;
    const strap = cyl(0.53, 0.53, 0.1, 10, '#e5322d', 822);
    strap.position.y = 0.64;
    slot.add(brim, top, strap);
  } else if (type === 'shark') {
    const cap = box(1.0, 0.32, 0.94, '#5fa8e8', 830);
    cap.position.y = 0.62;
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.72, 4), crayonMat('#4a90d9', 831));
    fin.position.set(0, 1.05, -0.05);
    fin.rotation.x = -0.25;
    addInkOutline(fin, 35);
    slot.add(cap, fin);
  }
}

/** Repaint a vehicle's primary body meshes live (for Gara Độ Xe + Co-Op sync!). */
export function repaintVehicle3D(vehicleMesh, colorHex) {
  if (!vehicleMesh?.paintTargets?.length || !colorHex) return;
  const mat = crayonMat(colorHex, Math.floor(Math.random() * 50) + 1);
  for (const m of vehicleMesh.paintTargets) m.material = mat;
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
  const paintTargets = [lower];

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

  return { root, chassis, wheels, sirenL, sirenR, paintTargets };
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
 * Smoothly map the oval face canvas onto a full square using elliptical-grid mapping
 * so his face fills all 4 corners of the 3D head cube with zero pink corner gaps!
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
    const scale = 0.88; // stay cleanly inside the opaque face oval

    for (let y = 0; y < size; y++) {
      const v = (y / (size - 1)) * 2 - 1;
      for (let x = 0; x < size; x++) {
        const u = (x / (size - 1)) * 2 - 1;
        // Elliptical grid square -> disk mapping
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

  // Glowing ring on the ground/roof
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

  let lockedLabel = null;
  if (prize.requiresOthers) {
    lockedLabel = badgeSprite(`🔒 QUÀ ${prize.index + 1}`, { bg: '#e5e0d5', size: 1.9, fontSize: 44 });
    lockedLabel.position.y = 4.4;
    group.add(lockedLabel);
  }

  return { group, gift, ring, beam, label, lockedLabel };
}

/**
 * Build a colorful kid-crayon building with awnings, rooftop details, and neon trims that glow at night!
 */
export function buildBuilding3D(b, index, nightGlowList = null) {
  const g = new THREE.Group();
  g.position.set(b.x, 0, b.z);

  const facadeTex = buildingFacadeTexture(b.color, b.accent, b.style, index * 13 + 7);
  const facadeMat = new THREE.MeshToonMaterial({ map: facadeTex });
  const roofMat = crayonMat(b.accent, index * 19 + 3);

  if (b.enterable) {
    // Ground floor (y = 0..5.4): true hollow walk-in room with open south doorway!
    const roomH = 5.4;
    const t = 0.65;
    const doorW = b.doorW || 4.4;
    const sideW = Math.max(0.8, (b.w - doorW) / 2);

    // Warm interior floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(b.w - 0.6, b.d - 0.6),
      new THREE.MeshToonMaterial({ map: crayonTexture(b.floorColor || '#fff7ec', index + 11, { border: false, repeat: 4 }) }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.17;
    floor.receiveShadow = true;
    g.add(floor);

    // Back (North), West, East, and South-Left / South-Right walls
    const backWall = box(b.w, roomH, t, b.color, index * 13 + 1);
    backWall.position.set(0, roomH / 2, -b.d / 2 + t / 2);
    const westWall = box(t, roomH, b.d, b.color, index * 13 + 2);
    westWall.position.set(-b.w / 2 + t / 2, roomH / 2, 0);
    const eastWall = box(t, roomH, b.d, b.color, index * 13 + 3);
    eastWall.position.set(b.w / 2 - t / 2, roomH / 2, 0);
    const frontL = box(sideW, roomH, t, b.color, index * 13 + 4);
    frontL.position.set(-b.w / 2 + sideW / 2, roomH / 2, b.d / 2 - t / 2);
    const frontR = box(sideW, roomH, t, b.color, index * 13 + 5);
    frontR.position.set(b.w / 2 - sideW / 2, roomH / 2, b.d / 2 - t / 2);
    const lintel = box(doorW + 0.2, 1.3, t, b.accent, index * 13 + 6);
    lintel.position.set(0, roomH - 0.65, b.d / 2 - t / 2);
    g.add(backWall, westWall, eastWall, frontL, frontR, lintel);

    // Shop Counter & Interior Furnishings!
    const counter = box(Math.min(b.w * 0.56, 7.2), 1.25, 1.4, b.accent, index * 17 + 2);
    counter.position.set(0, 0.72, -b.d * 0.12);
    g.add(counter);

    // Colorful display shelves / tables inside
    for (const sx of [-b.w * 0.32, b.w * 0.32]) {
      const shelf = box(1.8, 2.2, 1.2, '#ffe14d', index * 19 + (sx > 0 ? 1 : 2));
      shelf.position.set(sx, 1.2, -b.d * 0.34);
      g.add(shelf);
    }

    // Glowing welcome mat + "🚪 VÀO" badge above doorway
    const matGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW - 0.4, 1.8),
      new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.75 }),
    );
    matGlow.rotation.x = -Math.PI / 2;
    matGlow.position.set(0, 0.19, b.d / 2 + 0.4);
    g.add(matGlow);

    const openTag = badgeSprite('🚪 VÀO', { bg: '#ffe14d', size: 1.15, fontSize: 38 });
    openTag.position.set(0, 4.9, b.d / 2 + 0.6);
    g.add(openTag);

    // Upper floors stacked cleanly above the open ground floor (y = 5.4..b.h)
    const upperH = Math.max(2, b.h - roomH);
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, upperH, b.d),
      [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat],
    );
    upper.position.y = roomH + upperH / 2;
    upper.castShadow = true;
    upper.receiveShadow = true;
    addInkOutline(upper);
    g.add(upper);
  } else {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, b.h, b.d),
      [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat],
    );
    mesh.position.y = b.h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addInkOutline(mesh);
    g.add(mesh);
  }

  // Storefront striped awning on front face
  if (b.style !== 'house' && b.id !== 'hotel-meo') {
    const awning = box(Math.min(b.w * 0.72, 10), 0.45, 2.0, b.accent, index * 31 + 1);
    awning.position.set(0, b.enterable ? 5.2 : 3.6, b.d / 2 + 0.9);
    awning.rotation.x = 0.22;
    g.add(awning);
  }

  // Glowing Vice City neon trim strips around building roof edge (lights up at Sunset & Night!)
  if (b.neon) {
    const nMat = new THREE.MeshBasicMaterial({ color: b.neon, transparent: true, opacity: 0.3 });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.3, 0.42, b.d + 0.3), nMat);
    strip.position.y = b.h - 0.35;
    g.add(strip);
    if (nightGlowList) nightGlowList.push(nMat);
  }

  // Cute pitched roof for kid-drawn houses; rooftop billboards & AC details for city towers
  if (b.style === 'house') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(b.w, b.d) * 0.76, 4.5, 4), crayonMat(b.accent, index * 29));
    roof.position.y = b.h + 2.25;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    addInkOutline(roof, 30);
    g.add(roof);
  } else {
    if (b.label) {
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
    if (b.id !== 'hotel-meo') {
      const ac = box(2.4, 1.3, 2.0, '#dcd8cf', index * 37);
      ac.position.set(-b.w * 0.25, b.h + 0.65, -b.d * 0.15);
      g.add(ac);
    }
  }

  return g;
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
      const ramp = box(len, 0.45, d, p.color || '#ffe14d', 400 + i);
      ramp.position.set(cx, (p.y0 + p.y1) / 2 - 0.22, cz);
      ramp.rotation.z = ang;
      g.add(ramp);
    } else {
      const deck = box(w, 0.55, d, p.color || '#ff9ebb', 420 + i);
      deck.position.set(cx, p.y - 0.27, cz);
      g.add(deck);
      const pillar = box(0.65, p.y, 0.65, '#fbf7ec', 440 + i);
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

/**
 * Multi-modal GTA 6 vehicle dispatcher: cars, neon motorcycle, speedboat, swamp airboat, and helicopter!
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

  const frame = box(0.62, 0.62, 2.3, spec.color, 501);
  frame.position.y = 0.75;
  const fairing = box(0.7, 0.45, 0.75, spec.accent, 502);
  fairing.position.set(0, 1.05, 0.78);
  const handle = box(1.05, 0.12, 0.14, '#26221f', 503);
  handle.position.set(0, 1.32, 0.62);
  const hl = box(0.32, 0.24, 0.14, '#fff59d', 504);
  hl.position.set(0, 1.05, 1.18);
  chassis.add(frame, fairing, handle, hl);

  const wheels = [];
  const wGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.26, 12);
  wGeo.rotateZ(Math.PI / 2);
  const wMat = crayonMat('#2b2726', 505);
  for (const wz of [0.95, -0.95]) {
    const w = new THREE.Mesh(wGeo, wMat);
    w.position.set(0, 0.46, wz);
    addInkOutline(w, 35);
    root.add(w);
    wheels.push(w);
  }
  return { root, chassis, wheels };
}

function buildBoat3D(spec) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const hull = box(2.4, 0.75, 4.8, spec.color, 520);
  hull.position.y = 0.35;
  const deck = box(2.1, 0.25, 3.8, spec.accent, 521);
  deck.position.set(0, 0.78, -0.2);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.6, 4), crayonMat(spec.color, 522));
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.42, 3.0);
  addInkOutline(bow, 35);
  chassis.add(hull, deck, bow);

  let rotor = null;
  if (spec.airboat) {
    // Everglades swamp airboat giant rear fan!
    const cage = cyl(1.05, 1.05, 0.35, 12, '#332e2c', 523);
    cage.rotation.x = Math.PI / 2;
    cage.position.set(0, 1.85, -1.9);
    rotor = box(1.75, 0.22, 0.12, '#ffe14d', 524);
    rotor.position.set(0, 1.85, -1.9);
    chassis.add(cage, rotor);
  } else {
    const ws = box(1.85, 0.55, 0.16, '#bfe9ff', 525);
    ws.position.set(0, 1.15, 0.8);
    ws.rotation.x = -0.4;
    chassis.add(ws);
  }
  return { root, chassis, wheels: [], rotor };
}

function buildHeli3D(spec) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const cabin = box(2.3, 1.65, 3.8, spec.color, 540);
  cabin.position.set(0, 1.5, 0.3);
  const glass = box(2.1, 1.0, 1.5, '#bfe9ff', 541);
  glass.position.set(0, 1.7, 1.65);
  const tail = box(0.6, 0.65, 3.8, spec.accent, 542);
  tail.position.set(0, 1.75, -3.2);
  const fin = box(0.24, 1.5, 0.9, spec.color, 543);
  fin.position.set(0, 2.25, -4.9);
  chassis.add(cabin, glass, tail, fin);

  // Landing skids
  for (const sx of [-1.15, 1.15]) {
    const skid = box(0.2, 0.18, 3.6, '#332e2c', 544);
    skid.position.set(sx, 0.12, 0.3);
    const strutF = box(0.16, 0.75, 0.16, '#332e2c', 545);
    strutF.position.set(sx, 0.5, 1.1);
    const strutB = box(0.16, 0.75, 0.16, '#332e2c', 546);
    strutB.position.set(sx, 0.5, -0.6);
    chassis.add(skid, strutF, strutB);
  }

  // Spinning main rotor + tail rotor
  const mast = cyl(0.14, 0.16, 0.7, 8, '#332e2c', 547);
  mast.position.set(0, 2.6, 0.2);
  const rotor = new THREE.Group();
  rotor.position.set(0, 2.95, 0.2);
  const b1 = box(7.4, 0.1, 0.36, '#26221f', 548);
  const b2 = box(0.36, 0.1, 7.4, '#26221f', 549);
  rotor.add(b1, b2);
  chassis.add(mast, rotor);

  return { root, chassis, wheels: [], rotor };
}

/**
 * Giant Vice City Crayon Ferris Wheel overlooking Ocean Beach!
 */
export function buildFerrisWheel3D(nightGlowList = null) {
  const g = new THREE.Group();
  // Support A-frame legs
  for (const sx of [-5.2, 5.2]) {
    const leg1 = box(0.9, 24, 0.9, '#fbf7ec', 601);
    leg1.position.set(sx, 11, -2.5);
    leg1.rotation.x = 0.18;
    const leg2 = box(0.9, 24, 0.9, '#fbf7ec', 602);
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
    const spoke = box(0.28, 30, 0.28, '#fbf7ec', 610 + i);
    spoke.rotation.z = a;
    wheel.add(spoke);

    const pod = box(2.1, 2.1, 2.4, podColors[i % podColors.length], 630 + i);
    pod.position.set(Math.cos(a) * 15, Math.sin(a) * 15, 0);
    wheel.add(pod);
  }

  g.add(wheel);
  return { group: g, wheel };
}

/** Classic Ocean Beach Lifeguard Tower on stilts. */
export function buildLifeguardTower3D() {
  const g = new THREE.Group();
  for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
    const post = box(0.32, 3.6, 0.32, '#d49a6a', 650);
    post.position.set(sx, 1.8, sz);
    g.add(post);
  }
  const hut = box(3.8, 2.6, 3.8, '#4df5ff', 651);
  hut.position.y = 4.9;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.6, 4), crayonMat('#ff5d73', 652));
  roof.position.y = 7.0;
  roof.rotation.y = Math.PI / 4;
  addInkOutline(roof, 30);
  g.add(hut, roof);
  return g;
}

/** Crayon Street Lamp whose lantern glows warmly at Sunset & Night! */
export function buildStreetLamp3D(nightGlowList = null) {
  const g = new THREE.Group();
  const pole = cyl(0.14, 0.18, 6.2, 6, '#3a3538', 660);
  pole.position.y = 3.1;
  const arm = box(1.4, 0.18, 0.18, '#3a3538', 661);
  arm.position.set(0.65, 6.1, 0);
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#fff3a1', transparent: true, opacity: 0.45 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), bulbMat);
  bulb.position.set(1.25, 5.85, 0);
  if (nightGlowList) nightGlowList.push(bulbMat);
  g.add(pole, arm, bulb);
  return g;
}

/** Cute crayon alligator for the Grassrivers Everglades swamp! */
export function buildAlligator3D(seed = 1) {
  const g = new THREE.Group();
  const body = box(1.1, 0.55, 3.2, '#4ea84e', seed);
  body.position.y = 0.28;
  const snout = box(0.85, 0.4, 1.4, '#5cc45c', seed + 1);
  snout.position.set(0, 0.24, 2.1);
  const tail = box(0.6, 0.35, 1.8, '#3d8f3d', seed + 2);
  tail.position.set(0, 0.2, -2.3);
  g.add(body, snout, tail);
  return g;
}

/** Bright pink Vice City Flamingo! */
export function buildFlamingo3D(seed = 1) {
  const g = new THREE.Group();
  const leg = cyl(0.05, 0.05, 1.1, 5, '#ff85b3', seed);
  leg.position.y = 0.55;
  const body = box(0.48, 0.42, 0.72, '#ff6fb5', seed + 1);
  body.position.y = 1.25;
  const neck = cyl(0.08, 0.1, 0.85, 6, '#ff6fb5', seed + 2);
  neck.position.set(0, 1.72, 0.28);
  const head = box(0.26, 0.24, 0.34, '#ff6fb5', seed + 3);
  head.position.set(0, 2.15, 0.4);
  g.add(leg, body, neck, head);
  return g;
}

/** Animated seagull gliding over Ocean Beach! */
export function buildSeagull3D() {
  const g = new THREE.Group();
  const body = box(0.28, 0.22, 0.75, '#fbf7ec', 680);
  const wingL = box(0.95, 0.06, 0.34, '#fbf7ec', 681);
  wingL.position.x = -0.52;
  const wingR = box(0.95, 0.06, 0.34, '#fbf7ec', 682);
  wingR.position.x = 0.52;
  g.add(body, wingL, wingR);
  return { group: g, wingL, wingR };
}

/** Painted Helipad at Ocean Beach for Trực Thăng Vice. */
export function buildHelipad3D() {
  const g = new THREE.Group();
  const pad = cyl(6.2, 6.5, 0.24, 16, '#504e54', 690);
  pad.position.y = 0.12;
  const hBarL = box(0.7, 0.08, 4.4, '#ffe14d', 691);
  hBarL.position.set(-1.5, 0.26, 0);
  const hBarR = box(0.7, 0.08, 4.4, '#ffe14d', 692);
  hBarR.position.set(1.5, 0.26, 0);
  const hMid = box(3.0, 0.08, 0.7, '#ffe14d', 693);
  hMid.position.set(0, 0.26, 0);
  g.add(pad, hBarL, hBarR, hMid);
  return g;
}

/**
 * Dynamic painted sky gradient dome + starry night sky + crescent moon!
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

  // Starfield points (fade in at Sunset & Night)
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

/** Flyable Crayon Airplane (Máy Bay Leonida) for VCI Airport! */
function buildPlane3D(spec) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const fuselage = box(1.9, 1.6, 6.2, spec.color, 710);
  fuselage.position.set(0, 1.4, 0);
  const paintTargets = [fuselage];
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.8, 6), crayonMat(spec.accent, 711));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.4, 3.9);
  addInkOutline(nose, 35);
  const wing = box(10.5, 0.24, 2.2, spec.accent, 712);
  wing.position.set(0, 1.45, 0.6);
  const tailWing = box(4.0, 0.2, 1.2, spec.accent, 713);
  tailWing.position.set(0, 1.75, -2.6);
  const tailFin = box(0.24, 1.9, 1.3, spec.accent, 714);
  tailFin.position.set(0, 2.55, -2.5);
  const cockpit = box(1.5, 0.85, 2.1, '#bfe9ff', 715);
  cockpit.position.set(0, 2.35, 0.9);
  chassis.add(fuselage, nose, wing, tailWing, tailFin, cockpit);

  // Spinning front propeller
  const rotor = box(2.5, 0.22, 0.14, '#26221f', 716);
  rotor.position.set(0, 1.4, 4.85);
  chassis.add(rotor);

  // Landing wheels
  const wheels = [];
  const wGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.24, 10);
  wGeo.rotateZ(Math.PI / 2);
  const wMat = crayonMat('#2b2726', 717);
  for (const [wx, wz] of [[-1.3, 1.2], [1.3, 1.2], [0, -2.3]]) {
    const w = new THREE.Mesh(wGeo, wMat);
    w.position.set(wx, 0.4, wz);
    addInkOutline(w, 35);
    root.add(w);
    wheels.push(w);
  }
  return { root, chassis, wheels, rotor, paintTargets };
}

/** Massive Multi-Deck Vice City Crayon Cruise Ship ("DU THUYỀN MEO") docked at Vice City Port! */
export function buildCruiseShip3D(nightGlowList = null) {
  const g = new THREE.Group();
  const hull = box(16, 6, 44, '#fbf7ec', 730);
  hull.position.y = 3.0;
  const waterline = box(16.4, 1.6, 44.4, '#ff5d73', 731);
  waterline.position.y = 0.8;
  const deck1 = box(14.5, 4.2, 36, '#fff8ee', 732);
  deck1.position.set(0, 8.1, -1);
  const deck2 = box(12.2, 3.6, 26, '#ffe8f3', 733);
  deck2.position.set(0, 12.0, -2);
  const bridge = box(10.5, 2.8, 9, '#bfe9ff', 734);
  bridge.position.set(0, 15.2, 7);
  const funnel = cyl(2.0, 2.5, 6.2, 10, '#ff7eb6', 735);
  funnel.position.set(0, 16.5, -5);
  const funnelBand = cyl(2.2, 2.3, 1.2, 10, '#ffe14d', 736);
  funnelBand.position.set(0, 18.2, -5);
  // Rooftop pool on cruise deck
  const pool = box(5.5, 0.3, 8.0, '#4df5ff', 737);
  pool.position.set(0, 13.9, -11);

  // Glowing night deck strip
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: 0.4 });
  const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.5, 37), glowMat);
  glowStrip.position.set(0, 10.2, -1);
  if (nightGlowList) nightGlowList.push(glowMat);

  const shipSign = badgeSprite('🚢 DU THUYỀN MEO', { bg: '#ffe14d', size: 3.4, fontSize: 40 });
  shipSign.position.set(0, 22, 0);

  g.add(hull, waterline, deck1, deck2, bridge, funnel, funnelBand, pool, glowStrip, shipSign);
  return g;
}

/** Vice City Port Shipping Containers & Yellow Harbor Crane! */
export function buildPortCrane3D() {
  const g = new THREE.Group();
  const colors = ['#ff5d73', '#4da6ff', '#ffe14d', '#7ce8c8', '#b892ff'];
  for (let i = 0; i < 5; i++) {
    const c = box(4.2, 3.2, 9.5, colors[i], 750 + i);
    c.position.set(-8 + (i % 3) * 5.2, 1.6 + Math.floor(i / 3) * 3.25, -4);
    g.add(c);
  }
  // Tall yellow port crane
  for (const sx of [-3, 3]) {
    const leg = box(0.9, 18, 0.9, '#ffd84a', 760);
    leg.position.set(10 + sx, 9, 4);
    g.add(leg);
  }
  const boom = box(16, 1.2, 1.4, '#ffd84a', 761);
  boom.position.set(14, 18, 4);
  g.add(boom);
  return g;
}

/** Giant Hollywood-style "VICE CITY" Hilltop Sign overlooking VCI Airport & Skyline! */
export function buildViceCitySign3D(nightGlowList = null) {
  const g = new THREE.Group();
  const hillMat = new THREE.MeshToonMaterial({ map: crayonTexture('#78c858', 770, { border: false }) });
  const hill = new THREE.Mesh(new THREE.CylinderGeometry(20, 26, 9, 10), hillMat);
  hill.position.y = 4.5;
  addInkOutline(hill, 35);
  g.add(hill);

  const boardTex = signTexture('★ VICE CITY LEONIDA ★', '#ff7eb6', '#fffdf5');
  const boardMat = new THREE.MeshBasicMaterial({ map: boardTex });
  const sideM = crayonMat('#ffe14d', 771);
  const board = new THREE.Mesh(new THREE.BoxGeometry(36, 7.5, 1.2), [sideM, sideM, sideM, sideM, boardMat, boardMat]);
  board.position.set(0, 13.5, 0);
  addInkOutline(board);

  const neonMat = new THREE.MeshBasicMaterial({ color: '#4df5ff', transparent: true, opacity: 0.4 });
  const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(36.8, 0.6, 1.6), neonMat);
  neonTrim.position.set(0, 17.5, 0);
  if (nightGlowList) nightGlowList.push(neonMat);

  for (const sx of [-13, 0, 13]) {
    const post = box(0.9, 6, 0.9, '#fbf7ec', 772);
    post.position.set(sx, 8.5, 0);
    g.add(post);
  }
  g.add(board, neonTrim);
  return g;
}

/** Ocean Beach Boardwalk Upgrade: Outdoor Beach Gym, Basketball Court, Food Stall & Neon Arches! */
export function buildBoardwalkProps3D(nightGlowList = null) {
  const g = new THREE.Group();

  // 1. Beach Basketball Court at (73, 0, -24)
  const court = new THREE.Mesh(new THREE.BoxGeometry(12, 0.18, 18), crayonMat('#ff944d', 780));
  court.position.set(73, 0.12, -24);
  addInkOutline(court);
  g.add(court);
  for (const sz of [-32, -16]) {
    const pole = cyl(0.16, 0.18, 4.4, 6, '#3a3538', 781);
    pole.position.set(73, 2.2, sz);
    const board = box(2.4, 1.5, 0.16, '#fbf7ec', 782);
    board.position.set(73, 4.2, sz + (sz < -24 ? 0.5 : -0.5));
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 6, 12), new THREE.MeshBasicMaterial({ color: '#e5322d' }));
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(73, 3.7, sz + (sz < -24 ? 0.95 : -0.95));
    g.add(pole, board, hoop);
  }

  // 2. Outdoor Beach Gym at (74, 0, 14)
  const gymMat = new THREE.Mesh(new THREE.BoxGeometry(10, 0.16, 10), crayonMat('#7ce8c8', 785));
  gymMat.position.set(74, 0.11, 14);
  g.add(gymMat);
  for (const sx of [71, 77]) {
    const p = cyl(0.14, 0.14, 3.2, 6, '#3a3538', 786);
    p.position.set(sx, 1.6, 11);
    g.add(p);
  }
  const pullBar = box(6.2, 0.18, 0.18, '#ffe14d', 787);
  pullBar.position.set(74, 3.1, 11);
  const bench = box(1.2, 0.7, 3.0, '#ff5d73', 788);
  bench.position.set(74, 0.45, 16);
  const barbell = cyl(0.08, 0.08, 3.2, 6, '#dcd8cf', 789);
  barbell.rotation.z = Math.PI / 2;
  barbell.position.set(74, 1.25, 15.2);
  g.add(pullBar, bench, barbell);

  // 3. Glowing Neon Boardwalk Arches along X = 67
  for (const az of [-36, -6, 22]) {
    const pL = box(0.55, 5.2, 0.55, '#ff7eb6', 790);
    pL.position.set(66.5, 2.6, az - 2.6);
    const pR = box(0.55, 5.2, 0.55, '#ff7eb6', 791);
    pR.position.set(66.5, 2.6, az + 2.6);
    const topMat = new THREE.MeshBasicMaterial({ color: '#4df5ff', transparent: true, opacity: 0.45 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 5.8), topMat);
    top.position.set(66.5, 5.3, az);
    if (nightGlowList) nightGlowList.push(topMat);
    g.add(pL, pR, top);
  }

  return g;
}

/** Working Intersection Traffic Light with cycling Red/Yellow/Green lamps! */
export function buildTrafficLight3D() {
  const g = new THREE.Group();
  const pole = cyl(0.16, 0.2, 6.0, 6, '#3a3538', 840);
  pole.position.y = 3.0;
  const housing = box(0.68, 1.85, 0.68, '#26221f', 841);
  housing.position.y = 5.4;
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3344' }));
  red.position.set(0, 5.9, 0.34);
  const yellow = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe14d' }));
  yellow.position.set(0, 5.4, 0.34);
  const green = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#44ff66' }));
  green.position.set(0, 4.9, 0.34);
  g.add(pole, housing, red, yellow, green);
  return { group: g, red, yellow, green };
}

/** Street-level props: Park Bench, Fire Hydrant, Flowerbed! */
export function buildStreetBench3D(seed = 1) {
  const g = new THREE.Group();
  const seat = box(2.4, 0.22, 0.8, '#d49a6a', seed);
  seat.position.y = 0.62;
  const back = box(2.4, 0.72, 0.18, '#d49a6a', seed + 1);
  back.position.set(0, 1.05, -0.32);
  for (const sx of [-0.95, 0.95]) {
    const leg = box(0.18, 0.6, 0.7, '#3a3538', seed + 2);
    leg.position.set(sx, 0.3, 0);
    g.add(leg);
  }
  g.add(seat, back);
  return g;
}

export function buildHydrant3D(seed = 1) {
  const g = new THREE.Group();
  const body = cyl(0.22, 0.26, 0.85, 8, '#e5322d', seed);
  body.position.y = 0.42;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), crayonMat('#ffe14d', seed + 1));
  cap.position.y = 0.86;
  g.add(body, cap);
  return g;
}

/** Build an animated NPC Shop Worker standing behind the shop counter with a name badge! */
export function buildShopWorker3D(shop, index) {
  const uniforms = [
    ['#ff7eb6', '#26221f', '#ffe14d'],
    ['#8fd3ff', '#3a2a20', '#ffb36b'],
    ['#4da6ff', '#26221f', '#ff5d73'],
    ['#ffb36b', '#2c3e8f', '#ff7eb6'],
    ['#ff4fd8', '#26221f', '#ffe14d'],
  ];
  const [shirt, pants, hat] = uniforms[index % uniforms.length];
  const npc = buildNpc3D(shirt, pants, hat, 900 + index * 13);
  npc.root.position.set(shop.workerPos.x, 0.18, shop.workerPos.z);
  const tag = badgeSprite(shop.workerName, { bg: '#ffe14d', size: 1.25, fontSize: 28 });
  tag.position.set(0, 3.05, 0);
  npc.root.add(tag);
  return npc;
}
