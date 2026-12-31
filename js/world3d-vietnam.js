// V_64: Mô hình 3D phong cách bút sáp cho 10 địa danh nổi tiếng Việt Nam
// (Hồ Hoàn Kiếm/Tháp Rùa/Cầu Thê Húc/Đền Ngọc Sơn, Chùa Một Cột, Khuê Văn Các, Ngọ Môn Huế,
// Chùa Cầu Hội An, Chợ Bến Thành, Landmark 81, Nhà Thờ Đức Bà, Tháp Bitexco, Cầu Vàng & Vịnh Hạ Long).
// Mọi kích thước khớp chính xác với VIETNAM_WORLD_BOXES, VIETNAM_COLLIDERS và VIETNAM_PLATFORMS.

import * as THREE from '../vendor/three.module.min.js';
import {
  crayonMat, crayonTexture, canvasTexture, addInkOutline, addBox, addCyl, badgeSprite, signTexture,
} from './world3d-art.js?v=137';
import { VIETNAM_WORLD_BOXES, VIETNAM_KARSTS, VIETNAM_JUNK_BOATS, VIETNAM_SAMPAN_BOATS } from './world3d-vietnam-logic.js?v=137';
import { batchStaticMeshes } from './world3d-batch.js?v=137';

function makeGlowMat(color, nightGlowList, minOp = 0.28, maxOp = 0.96) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: minOp < 0.99 || maxOp < 0.99,
    opacity: Math.max(0.35, (minOp + maxOp) * 0.5),
  });
  mat.userData.minOpacity = minOp;
  mat.userData.maxOpacity = maxOp;
  if (nightGlowList) nightGlowList.push(mat);
  return mat;
}

function addRamp(parent, x0, x1, z0, z1, y0, y1, axis, mat, outline = true, thick = 0.4) {
  const w = Math.abs(x1 - x0);
  const d = Math.abs(z1 - z0);
  const len = axis === 'x' ? w : d;
  const dy = y1 - y0;
  const slopeLen = Math.hypot(len, dy);
  const ang = Math.atan2(dy, len);
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(axis === 'x' ? slopeLen : w, thick, axis === 'z' ? slopeLen : d),
    mat,
  );
  mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 - thick * 0.5, (z0 + z1) * 0.5);
  if (axis === 'x') mesh.rotation.z = ang;
  else mesh.rotation.x = -ang;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  if (outline) addInkOutline(mesh, 32);
  parent.add(mesh);
  return mesh;
}

// === V_66: Reusable precinct helpers (walls, gates, courtyards, lanterns, benches, stalls) ===

function addWallSeg(parent, x0, z0, x1, z1, h, thick, wallMat, capMat = null, { crenellated = false } = {}) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 0.2) return;
  const horiz = Math.abs(dx) >= Math.abs(dz);
  const w = horiz ? len : thick;
  const d = horiz ? thick : len;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  addBox(parent, w, h, d, wallMat, cx, h * 0.5, cz, { outline: true });
  if (capMat) {
    addBox(parent, horiz ? w + 0.2 : w + 0.35, 0.32, horiz ? d + 0.35 : d + 0.2, capMat, cx, h + 0.16, cz, { outline: false });
  }
  if (crenellated && capMat) {
    const step = 4.2;
    const count = Math.floor(len / step);
    for (let i = 0; i <= count; i++) {
      const t = count ? i / count : 0.5;
      const mx = x0 + dx * t;
      const mz = z0 + dz * t;
      addBox(parent, horiz ? 1.8 : thick + 0.12, 0.65, horiz ? thick + 0.12 : 1.8, wallMat, mx, h + 0.62, mz, { outline: false });
    }
  }
}

/**
 * Cổng tam quan / cổng thành / cổng quảng trường có 2 trụ đối xứng, mái ngói (hoặc dầm hiện đại),
 * và biển hiệu tên cổng rõ ràng. `rotY = 0` hướng dọc trục Z, `Math.PI / 2` hướng dọc trục X.
 */
function addGateArch(parent, x, z, {
  span = 10, h = 5.4, pillarW = 1.6, pillarMat, roofMat, trimMat = null,
  signText = null, signBg = '#ffe14d', signFg = '#9e1f19', rotY = 0,
  style = 'tiled', glowMat = null,
} = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, 0, z);
  grp.rotation.y = rotY;
  const hs = span * 0.5;
  for (const s of [-1, 1]) {
    addBox(grp, pillarW, h, pillarW, pillarMat, s * hs, h * 0.5, 0);
    if (trimMat) addBox(grp, pillarW + 0.45, 0.55, pillarW + 0.45, trimMat, s * hs, 0.28, 0, { outline: false });
    if (glowMat) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 5), glowMat);
      bulb.position.set(s * hs, h * 0.72, pillarW * 0.62);
      grp.add(bulb);
    }
  }
  const beamW = span + pillarW + 1.4;
  if (style === 'modern') {
    addBox(grp, beamW, 1.0, pillarW + 0.5, roofMat, 0, h + 0.45, 0);
    if (trimMat) addBox(grp, beamW + 0.4, 0.26, pillarW + 0.7, trimMat, 0, h + 1.08, 0, { outline: false });
    if (glowMat) addBox(grp, beamW - 0.6, 0.16, 0.2, glowMat, 0, h - 0.05, pillarW * 0.5 + 0.18, { outline: false });
  } else {
    // Mái ngói cong 2 tầng kiểu Tam Quan / Cổng Thành cổ
    addBox(grp, beamW, 0.9, pillarW + 0.6, trimMat || pillarMat, 0, h + 0.2, 0);
    addBox(grp, beamW + 1.6, 0.55, pillarW + 2.2, roofMat, 0, h + 0.95, 0);
    addBox(grp, beamW * 0.66, 0.5, pillarW + 1.4, roofMat, 0, h + 1.55, 0);
    if (trimMat) addBox(grp, beamW * 0.48, 0.34, 0.36, trimMat, 0, h + 1.98, 0, { outline: false });
    if (style === 'triple') {
      for (const s of [-1, 1]) {
        addBox(grp, 1.8, 0.4, 1.8, roofMat, s * hs, h + 1.5, 0, { outline: false });
      }
    }
  }
  if (signText) {
    const sMat = new THREE.MeshBasicMaterial({ map: signTexture(signText, signBg, signFg) });
    const sW = Math.min(beamW * 0.72, 7.6);
    const sH = 1.45;
    for (const dir of [1, -1]) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sW, sH), sMat);
      plane.position.set(0, style === 'modern' ? h + 0.48 : h - 0.08, dir * (pillarW * 0.5 + 0.42));
      if (dir < 0) plane.rotation.y = Math.PI;
      grp.add(plane);
    }
  }
  parent.add(grp);
}

function addLanternString(parent, x0, z0, x1, z1, y, lMats, count = 7) {
  const ropeMat = crayonMat('#2b2320', 601, { border: false });
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const rope = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.06), ropeMat);
  rope.position.set((x0 + x1) * 0.5, y, (z0 + z1) * 0.5);
  rope.rotation.y = -Math.atan2(dz, dx);
  parent.add(rope);
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const lx = x0 + dx * t;
    const lz = z0 + dz * t;
    const sag = Math.sin(t * Math.PI) * 0.65;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 7, 5), lMats[i % lMats.length]);
    orb.position.set(lx, y - 0.38 - sag, lz);
    parent.add(orb);
  }
}

function addCourtyardTree(parent, x, z, trunkMat, leafMat, scale = 1.0, kind = 'round') {
  addCyl(parent, 0.26 * scale, 0.38 * scale, 3.2 * scale, 6, trunkMat, x, 1.6 * scale, z, { outline: true });
  if (kind === 'palm') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      addBox(parent, 0.72 * scale, 0.14 * scale, 2.5 * scale, leafMat,
        x + Math.sin(a) * 1.15 * scale, 3.25 * scale, z + Math.cos(a) * 1.15 * scale,
        { ry: a, rx: 0.38, outline: false });
    }
  } else {
    addCyl(parent, 1.45 * scale, 2.25 * scale, 2.6 * scale, 7, leafMat, x, 3.9 * scale, z, { outline: true });
  }
}

function addParkBench(parent, x, z, woodMat, legMat, rotY = 0) {
  const b = new THREE.Group();
  b.position.set(x, 0, z);
  b.rotation.y = rotY;
  addBox(b, 2.6, 0.14, 0.65, woodMat, 0, 0.62, 0, { outline: false });
  addBox(b, 2.6, 0.55, 0.14, woodMat, 0, 0.96, -0.26, { outline: false });
  for (const sx of [-1.0, 1.0]) addBox(b, 0.16, 0.62, 0.58, legMat, sx, 0.31, 0, { outline: false });
  parent.add(b);
}

function addIncenseBurner(parent, x, z, bronzeMat, glowMat) {
  addCyl(parent, 0.95, 1.25, 0.38, 8, crayonMat('#b5aa98', 602), x, 0.25, z, { outline: false });
  addCyl(parent, 0.65, 0.55, 0.95, 8, bronzeMat, x, 0.92, z, { outline: true });
  const ember = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 5), glowMat);
  ember.position.set(x, 1.5, z);
  parent.add(ember);
}

function addMarketStall(parent, x, z, woodMat, roofMat, glowMat, rotY = 0) {
  const s = new THREE.Group();
  s.position.set(x, 0, z);
  s.rotation.y = rotY;
  addBox(s, 4.4, 0.95, 2.1, woodMat, 0, 0.55, 0);
  for (const [px, pz] of [[-2.0, -0.85], [2.0, -0.85], [-2.0, 0.85], [2.0, 0.85]]) {
    addBox(s, 0.16, 2.8, 0.16, woodMat, px, 1.4, pz, { outline: false });
  }
  addBox(s, 4.9, 0.32, 2.8, roofMat, 0, 2.95, 0, { rx: 0.14 });
  if (glowMat) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), glowMat);
    bulb.position.set(0, 2.55, 0.9);
    s.add(bulb);
  }
  parent.add(s);
}

function addBollardRow(parent, x0, z0, x1, z1, count, mat, glowMat = null) {
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const bx = x0 + (x1 - x0) * t;
    const bz = z0 + (z1 - z0) * t;
    addCyl(parent, 0.16, 0.2, 0.85, 6, mat, bx, 0.45, bz, { outline: false });
    if (glowMat) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 4), glowMat);
      cap.position.set(bx, 0.95, bz);
      parent.add(cap);
    }
  }
}

function createClockFaceTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fff9e6';
  g.fillRect(0, 0, 128, 128);
  g.beginPath();
  g.arc(64, 64, 56, 0, Math.PI * 2);
  g.fillStyle = '#fffdf5';
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = '#26221f';
  g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.strokeStyle = i % 3 === 0 ? '#c0392b' : '#26221f';
    g.lineWidth = i % 3 === 0 ? 5 : 3;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40);
    g.lineTo(64 + Math.cos(a) * 49, 64 + Math.sin(a) * 49);
    g.stroke();
  }
  g.strokeStyle = '#26221f';
  g.lineCap = 'round';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(64, 64);
  g.lineTo(64, 34);
  g.stroke();
  g.lineWidth = 4.5;
  g.beginPath();
  g.moveTo(64, 64);
  g.lineTo(90, 58);
  g.stroke();
  g.fillStyle = '#c0392b';
  g.beginPath();
  g.arc(64, 64, 5.5, 0, Math.PI * 2);
  g.fill();
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoseWindowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#2b1e3a';
  g.fillRect(0, 0, 128, 128);
  const cols = ['#ff5d73', '#ffe14d', '#4df5ff', '#b892ff', '#ff944d', '#7ce8c8'];
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2;
    const a1 = ((i + 1) / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(64, 64);
    g.arc(64, 64, 52, a0, a1);
    g.closePath();
    g.fillStyle = cols[i % cols.length];
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#26221f';
    g.stroke();
  }
  g.beginPath();
  g.arc(64, 64, 16, 0, Math.PI * 2);
  g.fillStyle = '#ffe875';
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = '#26221f';
  g.stroke();
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHelipadHTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#3d4554';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#ffe14d';
  g.lineWidth = 14;
  g.beginPath();
  g.arc(128, 128, 102, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = '#ffffff';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(128, 128, 118, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#ffe14d';
  g.fillRect(86, 68, 22, 120);
  g.fillRect(148, 68, 22, 120);
  g.fillRect(86, 118, 84, 22);
  const tex = canvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 1. Hồ Hoàn Kiếm, Tháp Rùa, Cầu Thê Húc, Đền Ngọc Sơn & Tháp Bút */
function buildHoanKiem(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const L = VIETNAM_WORLD_BOXES.hoanKiemLake;
  const cx = (L.minX + L.maxX) * 0.5;
  const cz = (L.minZ + L.maxZ) * 0.5;
  const lw = L.maxX - L.minX;
  const ld = L.maxZ - L.minZ;

  // Mặt hồ ngọc lục bảo
  const waterMat = new THREE.MeshToonMaterial({ map: crayonTexture('#2f9e84', 411, { border: false, repeat: 12 }) });
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(lw, ld), waterMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(cx, 0.045, cz);
  lake.receiveShadow = true;
  g.add(lake);

  // Bờ kè đá dạo quanh hồ
  const curbMat = crayonMat('#dcd5c7', 412);
  addBox(g, lw + 3.2, 0.5, 1.6, curbMat, cx, 0.25, L.minZ - 0.8);
  addBox(g, lw + 3.2, 0.5, 1.6, curbMat, cx, 0.25, L.maxZ + 0.8);
  addBox(g, 1.6, 0.5, ld, curbMat, L.minX - 0.8, 0.25, cz);
  addBox(g, 1.6, 0.5, ld, curbMat, L.maxX + 0.8, 0.25, cz);

  // Hàng liễu rủ ven hồ
  const trunkMat = crayonMat('#7a5438', 413);
  const willowMat = crayonMat('#64c957', 414);
  for (const [wx, wz] of [[-274, 355], [-242, 355], [-200, 355], [-164, 355], [-270, 433], [-216, 433], [-170, 433]]) {
    addCyl(g, 0.35, 0.52, 4.4, 6, trunkMat, wx, 2.2, wz, { outline: true });
    addCyl(g, 1.6, 2.8, 3.2, 7, willowMat, wx, 4.8, wz, { outline: true });
  }

  // Đảo Tháp Rùa & Tháp Rùa cổ kính (-232, 398)
  const grassMat = crayonMat('#7ec85c', 415);
  const turtleWallMat = crayonMat('#d4b986', 416);
  const turtleRoofMat = crayonMat('#b56b4d', 417);
  const darkArchMat = crayonMat('#26221f', 418);
  const warmGlow = makeGlowMat('#ffe17a', nightGlowList, 0.25, 0.95);

  addBox(g, 20, 0.55, 20, curbMat, -232, 0.22, 398);
  addBox(g, 18.2, 0.16, 18.2, grassMat, -232, 0.54, 398, { outline: false });
  // Tầng 1, 2, 3 của Tháp Rùa
  addBox(g, 8.2, 4.2, 7.6, turtleWallMat, -232, 2.6, 398);
  addBox(g, 6.4, 3.2, 5.8, turtleWallMat, -232, 6.3, 398);
  addBox(g, 4.4, 2.6, 4.0, turtleWallMat, -232, 9.2, 398);
  // Mái cong 3 tầng
  addBox(g, 9.6, 0.55, 9.0, turtleRoofMat, -232, 4.85, 398);
  addBox(g, 7.8, 0.5, 7.2, turtleRoofMat, -232, 8.05, 398);
  const topRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.2, 4), turtleRoofMat);
  topRoof.position.set(-232, 11.4, 398);
  topRoof.rotation.y = Math.PI / 4;
  addInkOutline(topRoof, 28);
  g.add(topRoof);
  // Đỉnh tháp + ô cửa vòm phát sáng
  addCyl(g, 0.12, 0.35, 1.4, 6, crayonMat('#ffe14d', 419), -232, 13.0, 398);
  for (const s of [-1, 1]) {
    addBox(g, 1.8, 2.2, 0.3, darkArchMat, -232, 2.1, 398 + s * 3.85, { outline: false });
    addBox(g, 1.1, 1.6, 0.3, warmGlow, -232, 6.2, 398 + s * 2.95, { outline: false });
    addBox(g, 0.3, 2.2, 1.8, darkArchMat, -232 + s * 4.15, 2.1, 398, { outline: false });
    addBox(g, 0.3, 1.6, 1.1, warmGlow, -232 + s * 3.25, 6.2, 398, { outline: false });
  }

  // Đảo Đền Ngọc Sơn (-190, 392)
  const vermilion = crayonMat('#e03a2e', 420);
  const goldMat = crayonMat('#ffd84a', 421);
  const jadeRoof = crayonMat('#c04a36', 422);
  addBox(g, 28, 0.55, 32, curbMat, -190, 0.22, 392);
  addBox(g, 26, 0.16, 30, grassMat, -190, 0.54, 392, { outline: false });
  // Thân đền Ngọc Sơn
  addBox(g, 12, 4.6, 12, vermilion, -190, 2.8, 392);
  addBox(g, 14.4, 0.7, 14.4, jadeRoof, -190, 5.4, 392);
  const ngocSonRoof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 3.2, 4), jadeRoof);
  ngocSonRoof.position.set(-190, 7.2, 392);
  ngocSonRoof.rotation.y = Math.PI / 4;
  addInkOutline(ngocSonRoof, 28);
  g.add(ngocSonRoof);
  addBox(g, 5.0, 0.45, 0.4, goldMat, -190, 8.9, 392);
  const nsSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 1.6),
    new THREE.MeshBasicMaterial({ map: signTexture('ĐỀN NGỌC SƠN', '#ffe14d', '#b8251e') }),
  );
  nsSign.position.set(-183.9, 4.2, 392);
  nsSign.rotation.y = Math.PI / 2;
  g.add(nsSign);

  // Cầu Thê Húc đỏ son (khớp vn-the-huc-east / mid / west)
  const deckMat = crayonMat('#c9342b', 423);
  addRamp(g, -158, -148, 389, 395, 1.5, 0, 'x', deckMat);
  addBox(g, 10, 0.42, 6, deckMat, -163, 1.29, 392);
  addRamp(g, -178, -168, 389, 395, 0, 1.5, 'x', deckMat);
  // Trụ cầu dưới nước + lan can son đỏ + đèn lồng nhỏ
  for (const px of [-172, -166, -160, -154]) {
    for (const pz of [389.25, 394.75]) {
      addBox(g, 0.48, 1.8, 0.48, vermilion, px, 2.1, pz);
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), warmGlow);
      l.position.set(px, 3.15, pz);
      g.add(l);
    }
    addBox(g, 0.65, 1.5, 0.65, darkArchMat, px, 0.65, 392);
  }
  addBox(g, 10.4, 0.25, 0.28, goldMat, -163, 2.5, 389.25);
  addBox(g, 10.4, 0.25, 0.28, goldMat, -163, 2.5, 394.75);

  // Tháp Bút (Pen Tower) bên bờ Đông (-142, 380)
  const penStone = crayonMat('#c4b9a8', 424);
  addBox(g, 4.4, 1.6, 4.4, penStone, -142, 0.8, 380);
  addBox(g, 3.2, 3.2, 3.2, penStone, -142, 3.2, 380);
  addBox(g, 2.3, 3.0, 2.3, penStone, -142, 6.2, 380);
  addBox(g, 1.6, 2.2, 1.6, penStone, -142, 8.8, 380);
  const nib = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.4, 6), penStone);
  nib.position.set(-142, 11.1, 380);
  addInkOutline(nib, 30);
  g.add(nib);

  // V_66: Lát đá dạo quanh bờ Đông & Bắc/Nam + Cổng Tam Quan Đền Ngọc Sơn + ghế đá
  const paveMat = crayonMat('#dfd7c8', 603, { border: false });
  const benchWood = crayonMat('#8c5a36', 604);
  const ironMat = crayonMat('#2e2b2b', 605);
  addBox(g, 14, 0.14, 72, paveMat, -142, 0.06, 394, { outline: false });
  addBox(g, lw + 12, 0.14, 9, paveMat, cx, 0.06, L.minZ - 5, { outline: false });
  addBox(g, lw + 12, 0.14, 9, paveMat, cx, 0.06, L.maxZ + 5, { outline: false });
  addGateArch(g, -146, 392, {
    span: 10, h: 4.8, pillarW: 1.5, pillarMat: vermilion, roofMat: jadeRoof, trimMat: goldMat,
    signText: 'ĐỀN NGỌC SƠN', signBg: '#ffe14d', signFg: '#b8251e', rotY: Math.PI / 2,
    style: 'triple', glowMat: warmGlow,
  });
  for (const [bx, bz, ry] of [[-256, 353, 0], [-222, 353, 0], [-182, 353, 0], [-256, 435, Math.PI], [-200, 435, Math.PI]]) {
    addParkBench(g, bx, bz, benchWood, ironMat, ry);
  }
  for (const [lx, lz] of [[-266, 357.5], [-216, 357.5], [-164, 357.5], [-266, 430.5], [-216, 430.5], [-164, 430.5]]) {
    addCyl(g, 0.08, 0.11, 3.6, 5, ironMat, lx, 1.8, lz, { outline: false });
    const lOrb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 5), warmGlow);
    lOrb.position.set(lx, 3.7, lz);
    g.add(lOrb);
  }

  const badge = badgeSprite('🐢 THÁP RÙA • HỒ GƯƠM', { bg: '#c8ffd8', size: 3.4, fontSize: 32, depthTest: true });
  badge.position.set(-232, 16.5, 398);
  g.add(badge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

/** 2. Chùa Một Cột (-272, 504) */
function buildOnePillarPagoda(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const cx = -272;
  const cz = 504;

  // Hồ sen vuông (nâng mặt nước lên 0.145 để nổi rõ trên nền sân đá 0.08)
  addBox(g, 41, 0.14, 45, crayonMat('#e2d7c2', 606, { border: false }), -271, 0.04, 505.5, { outline: false });
  const pondMat = new THREE.MeshToonMaterial({ map: crayonTexture('#46b8b0', 430, { border: false, repeat: 5 }) });
  const pond = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), pondMat);
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(cx, 0.145, cz);
  g.add(pond);

  const curbMat = crayonMat('#dcd5c7', 431);
  addBox(g, 28, 0.5, 1.2, curbMat, cx, 0.25, cz - 13.6);
  addBox(g, 28, 0.5, 1.2, curbMat, cx, 0.25, cz + 13.6);
  addBox(g, 1.2, 0.5, 26, curbMat, cx - 13.6, 0.25, cz);
  addBox(g, 1.2, 0.5, 26, curbMat, cx + 13.6, 0.25, cz);

  // Lá sen & hoa sen hồng
  const leafMat = crayonMat('#4ea84e', 432);
  const lotusMat = crayonMat('#ff7eb6', 433);
  for (const [ox, oz] of [[-8, -7], [8, -6], [-9, 7], [7, 8], [-2, 9], [9, 1], [-8, 0], [3, -9]]) {
    addCyl(g, 1.2, 1.2, 0.08, 8, leafMat, cx + ox, 0.17, cz + oz, { outline: false, shadow: false });
    if (ox % 2 === 0) addCyl(g, 0.25, 0.55, 0.45, 6, lotusMat, cx + ox, 0.38, cz + oz, { outline: true, shadow: false });
  }

  // Trụ đá trung tâm & kèo gỗ tỏa cánh hoa sen
  const stoneMat = crayonMat('#9a968e', 434);
  const redWood = crayonMat('#c9342b', 435);
  const roofMat = crayonMat('#9e3b2e', 436);
  const goldMat = crayonMat('#ffd84a', 437);
  addCyl(g, 1.85, 2.05, 3.8, 12, stoneMat, cx, 1.9, cz);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addBox(g, 0.5, 4.6, 0.5, redWood, cx + Math.cos(a) * 2.5, 2.2, cz + Math.sin(a) * 2.5, {
      rx: Math.sin(a) * 0.65, rz: -Math.cos(a) * 0.65,
    });
  }

  // Sàn gỗ Đài Liên Hoa (y = 3.8, khớp vn-mot-cot-deck) + bậc thang phía Bắc (khớp vn-mot-cot-stair)
  addBox(g, 10, 0.45, 12, redWood, cx, 3.58, cz);
  addRamp(g, cx - 3, cx + 3, 490, 498, 0, 3.8, 'z', redWood);
  // Gian thờ gỗ
  addBox(g, 7.2, 3.6, 7.2, redWood, cx, 5.6, cz);
  const warmGlow = makeGlowMat('#ffe17a', nightGlowList, 0.3, 0.96);
  addBox(g, 2.2, 2.4, 0.35, warmGlow, cx, 5.1, cz - 3.65, { outline: false });
  // Mái cong 2 tầng
  addBox(g, 10.6, 0.65, 10.6, roofMat, cx, 7.65, cz);
  addBox(g, 8.2, 0.55, 8.2, roofMat, cx, 8.5, cz);
  const spireRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.6, 4), roofMat);
  spireRoof.position.set(cx, 10.0, cz);
  spireRoof.rotation.y = Math.PI / 4;
  addInkOutline(spireRoof, 28);
  g.add(spireRoof);
  addCyl(g, 0.14, 0.42, 1.3, 6, goldMat, cx, 11.8, cz);

  // V_66: Tường bao chùa + Cổng Tam Quan + Lư hương đồng + 2 cây bồ đề
  const wallMat = crayonMat('#f0dfb8', 607);
  addWallSeg(g, -291, 483.5, -291, 527.5, 2.2, 0.95, wallMat, roofMat);
  addWallSeg(g, -251, 483.5, -251, 527.5, 2.2, 0.95, wallMat, roofMat);
  addWallSeg(g, -291, 527.5, -251, 527.5, 2.2, 0.95, wallMat, roofMat);
  addWallSeg(g, -291, 483.5, -277, 483.5, 2.2, 0.95, wallMat, roofMat);
  addWallSeg(g, -267, 483.5, -251, 483.5, 2.2, 0.95, wallMat, roofMat);
  addGateArch(g, -272, 483.5, {
    span: 10, h: 4.6, pillarW: 1.4, pillarMat: redWood, roofMat, trimMat: goldMat,
    signText: 'CHÙA MỘT CỘT', signBg: '#ffe14d', signFg: '#9e1f19',
    style: 'triple', glowMat: warmGlow,
  });
  addIncenseBurner(g, -272, 487.8, crayonMat('#7c5a36', 608), warmGlow);
  addCourtyardTree(g, -286, 520, crayonMat('#6d4c32', 609), crayonMat('#4e9e4a', 610), 1.15);
  addCourtyardTree(g, -256, 520, crayonMat('#6d4c32', 609), crayonMat('#4e9e4a', 610), 1.15);

  const badge = badgeSprite('🪷 CHÙA MỘT CỘT', { bg: '#ffe6f2', size: 3.1, fontSize: 32, depthTest: true });
  badge.position.set(cx, 14.5, cz);
  g.add(badge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

/** 3. Khuê Văn Các — Văn Miếu (-168, 504) */
function buildKhueVanCac(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const cx = -168;
  const cz = 504;

  // Sân gạch cổ & Giếng Thiên Quang
  addBox(g, 55, 0.16, 59, crayonMat('#d8ccb8', 440), cx, 0.08, 510.5, { outline: false });
  const poolMat = new THREE.MeshToonMaterial({ map: crayonTexture('#3baea0', 441, { border: false, repeat: 6 }) });
  const well = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), poolMat);
  well.rotation.x = -Math.PI / 2;
  well.position.set(cx, 0.18, cz + 20);
  g.add(well);

  const curbMat = crayonMat('#b5aa98', 442);
  addBox(g, 15.6, 0.45, 0.9, curbMat, cx, 0.25, cz + 13.6);
  addBox(g, 15.6, 0.45, 0.9, curbMat, cx, 0.25, cz + 26.4);
  addBox(g, 0.9, 0.45, 12, curbMat, cx - 7.4, 0.25, cz + 20);
  addBox(g, 0.9, 0.45, 12, curbMat, cx + 7.4, 0.25, cz + 20);

  // 8 Bia Tiến Sĩ trên lưng rùa đá hai bên giếng Thiên Quang
  const steleMat = crayonMat('#7d7770', 443);
  const turtleBaseMat = crayonMat('#68645d', 444);
  for (const [sx, sz] of [[-14, 14], [-14, 18.5], [-14, 23], [-14, 27.5], [14, 14], [14, 18.5], [14, 23], [14, 27.5]]) {
    addBox(g, 2.1, 0.65, 2.6, turtleBaseMat, cx + sx, 0.42, cz + sz);
    addBox(g, 1.4, 2.4, 0.42, steleMat, cx + sx, 1.9, cz + sz);
  }

  // 4 trụ gạch trắng phía dưới (mở thông thoáng)
  const brickWhite = crayonMat('#efe9dc', 445);
  const redLacquer = crayonMat('#d43428', 446);
  const roofMat = crayonMat('#9e3b2e', 447);
  const goldMat = crayonMat('#ffd84a', 448);
  const glowGold = makeGlowMat('#ffe47a', nightGlowList, 0.3, 0.96);

  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-4.2, 4.2]) {
      addBox(g, 2.1, 4.6, 2.1, brickWhite, cx + sx, 2.3, cz + sz);
    }
  }
  // Tầng gác gỗ son đỏ
  addBox(g, 10.6, 0.55, 10.6, redLacquer, cx, 4.85, cz);
  addBox(g, 8.6, 4.4, 8.6, redLacquer, cx, 7.3, cz);

  // 4 cửa sổ tròn mặt trời tỏa tia sáng (biểu tượng Khuê Văn Các!)
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2);
    const holder = new THREE.Group();
    holder.position.set(cx + Math.sin(a) * 4.38, 7.35, cz + Math.cos(a) * 4.38);
    holder.rotation.y = a;
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.16, 16), glowGold);
    disc.rotation.x = Math.PI / 2;
    holder.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.22, 6, 18), goldMat);
    holder.add(ring);
    for (let r = 0; r < 8; r++) {
      const ra = (r / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.9, 0.18), redLacquer);
      spoke.rotation.z = ra;
      spoke.position.z = 0.08;
      holder.add(spoke);
    }
    g.add(holder);
  }

  // Mái ngói cong 2 tầng
  addBox(g, 12.6, 0.7, 12.6, roofMat, cx, 9.8, cz);
  addBox(g, 9.8, 0.6, 9.8, roofMat, cx, 10.6, cz);
  const peak = new THREE.Mesh(new THREE.ConeGeometry(6.8, 3.0, 4), roofMat);
  peak.position.set(cx, 12.3, cz);
  peak.rotation.y = Math.PI / 4;
  addInkOutline(peak, 28);
  g.add(peak);
  addBox(g, 4.0, 0.45, 0.45, goldMat, cx, 13.8, cz);

  // V_66: Tường gạch đỏ son Văn Miếu + Cổng Văn Miếu Môn + Bia Hạ Mã + Lư hương + Cây sân
  const vmWallMat = crayonMat('#b54b3a', 611);
  addWallSeg(g, -195.5, 481.5, -195.5, 539.5, 2.6, 1.0, vmWallMat, roofMat);
  addWallSeg(g, -141.5, 481.5, -141.5, 539.5, 2.6, 1.0, vmWallMat, roofMat);
  addWallSeg(g, -195.5, 539.5, -141.5, 539.5, 2.6, 1.0, vmWallMat, roofMat);
  addWallSeg(g, -195.5, 481.5, -173, 481.5, 2.6, 1.0, vmWallMat, roofMat);
  addWallSeg(g, -163, 481.5, -141.5, 481.5, 2.6, 1.0, vmWallMat, roofMat);
  addGateArch(g, -168, 481.5, {
    span: 10, h: 5.2, pillarW: 1.5, pillarMat: redLacquer, roofMat, trimMat: goldMat,
    signText: 'VĂN MIẾU MÔN', signBg: '#ffe14d', signFg: '#8c1d18',
    style: 'triple', glowMat: glowGold,
  });
  // Hai bia Hạ Mã bên ngoài cổng
  for (const hx of [-178, -158]) {
    addBox(g, 1.1, 2.1, 0.45, steleMat, hx, 1.1, 478.2);
  }
  addIncenseBurner(g, -168, 490.5, crayonMat('#7c5a36', 612), glowGold);
  addCourtyardTree(g, -189, 491, crayonMat('#6d4c32', 613), crayonMat('#4e9e4a', 614), 1.1);
  addCourtyardTree(g, -148, 491, crayonMat('#6d4c32', 613), crayonMat('#4e9e4a', 614), 1.1);

  const badge = badgeSprite('📜 KHUÊ VĂN CÁC • VĂN MIẾU', { bg: '#fff0cc', size: 3.3, fontSize: 30, depthTest: true });
  badge.position.set(cx, 16.5, cz);
  g.add(badge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

/** 4. Ngọ Môn — Kinh Thành Huế (-56, 392) */
function buildNgoMonHue(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const cx = -56;
  const cz = 392;

  const brickMat = crayonMat('#b55343', 450);
  const stoneMat = crayonMat('#a89f92', 451);
  const redCol = crayonMat('#c9342b', 452);
  const yellowTile = crayonMat('#f1c40f', 453);
  const greenTile = crayonMat('#2e9e63', 454);
  const goldMat = crayonMat('#ffd84a', 455);
  const darkGate = crayonMat('#26221f', 456);
  const warmGlow = makeGlowMat('#ffe17a', nightGlowList, 0.25, 0.95);

  // Nền gạch Hoàng Thành hai cánh (chừa cổng giữa x = -60..-52 rộng 8m đi xuyên qua!)
  addBox(g, 18, 5.6, 20, brickMat, -69, 2.8, cz);
  addBox(g, 18, 5.6, 20, brickMat, -43, 2.8, cz);
  // Vòm nối trên cổng giữa
  addBox(g, 8, 2.0, 20, brickMat, cx, 4.6, cz);
  addBox(g, 45, 0.45, 20.6, stoneMat, cx, 5.62, cz);

  // 4 cổng phụ hình vòm 2 bên
  for (const gx of [-72, -64, -48, -40]) {
    addBox(g, 3.0, 3.4, 20.3, darkGate, gx, 1.7, cz, { outline: false });
  }
  // Lan can đá quanh sân đài
  addBox(g, 44, 0.75, 0.5, stoneMat, cx, 6.2, cz - 9.8);
  addBox(g, 44, 0.75, 0.5, stoneMat, cx, 6.2, cz + 9.8);
  // Cầu thang hai bên (khớp vn-ngo-mon-stair-w / e)
  addRamp(g, -82, -78, 390, 402, 0, 5.6, 'z', stoneMat);
  addRamp(g, -34, -30, 390, 402, 0, 5.6, 'z', stoneMat);

  // Hồ sen nhỏ phía Bắc (cao hơn mặt vỉa hè 0.14m!) + cầu đá Hoàng Đạo
  const moatMat = new THREE.MeshToonMaterial({ map: crayonTexture('#3ca898', 457, { border: false, repeat: 8 }) });
  const moat = new THREE.Mesh(new THREE.PlaneGeometry(50, 9.4), moatMat);
  moat.rotation.x = -Math.PI / 2;
  moat.position.set(cx, 0.165, cz - 17);
  g.add(moat);
  addBox(g, 51.4, 0.42, 0.9, stoneMat, cx, 0.25, cz - 21.8);
  addBox(g, 51.4, 0.42, 0.9, stoneMat, cx, 0.25, cz - 12.2);
  addBox(g, 0.9, 0.42, 10.4, stoneMat, cx - 25.2, 0.25, cz - 17);
  addBox(g, 0.9, 0.42, 10.4, stoneMat, cx + 25.2, 0.25, cz - 17);
  addBox(g, 8, 0.46, 10.4, stoneMat, cx, 0.24, cz - 17);
  const moatLotus = crayonMat('#ff7eb6', 458);
  for (const [lx, lz] of [[-16, -16], [-10, -18.5], [11, -16], [17, -18.2]]) {
    addCyl(g, 0.28, 0.52, 0.36, 6, moatLotus, cx + lx, 0.34, cz + lz, { outline: true, shadow: false });
  }

  // Lầu Ngũ Phụng rực rỡ: mái giữa Hoàng Lưu Ly (vàng), 2 mái cánh Thanh Lưu Ly (xanh ngọc)
  addBox(g, 14, 4.4, 9.0, redCol, cx, 8.0, cz);
  addBox(g, 10, 2.2, 9.2, warmGlow, cx, 7.6, cz, { outline: false });
  for (const px of [-5.8, -2.0, 2.0, 5.8]) {
    addCyl(g, 0.34, 0.38, 4.4, 8, redCol, cx + px, 8.0, cz - 4.7);
  }
  addBox(g, 17.6, 0.85, 11.4, yellowTile, cx, 10.45, cz);
  const centerRoof = new THREE.Mesh(new THREE.ConeGeometry(9.4, 3.6, 4), yellowTile);
  centerRoof.position.set(cx, 12.6, cz);
  centerRoof.rotation.y = Math.PI / 4;
  centerRoof.scale.set(1.25, 1, 0.82);
  addInkOutline(centerRoof, 28);
  g.add(centerRoof);
  addBox(g, 6.2, 0.5, 0.45, goldMat, cx, 14.3, cz);

  for (const side of [-1, 1]) {
    const wx = cx + side * 14.2;
    addBox(g, 10.4, 3.6, 8.2, redCol, wx, 7.6, cz);
    addBox(g, 12.4, 0.75, 10.0, greenTile, wx, 9.6, cz);
    const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 2.8, 4), greenTile);
    wingRoof.position.set(wx, 11.3, cz);
    wingRoof.rotation.y = Math.PI / 4;
    addInkOutline(wingRoof, 28);
    g.add(wingRoof);
  }

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.8),
    new THREE.MeshBasicMaterial({ map: signTexture('NGỌ MÔN HUẾ', '#ffe14d', '#9e1f19') }),
  );
  sign.position.set(cx, 4.8, cz - 10.15);
  sign.rotation.y = Math.PI;
  g.add(sign);

  // V_66: Quần thể Hoàng Thành Huế — sân gạch cung đình, tường thành răng cưa, 4 lầu canh góc,
  // Cổng Bắc / Cổng Nam, Kỳ Đài cờ hoàng gia và dãy Cửu Đỉnh đồng
  addBox(g, 55, 0.04, 79, crayonMat('#d4a782', 615, { border: false }), cx, 0.15, 393, { outline: false });
  addBox(g, 9.2, 0.05, 78, crayonMat('#dfd2bc', 616, { border: false }), cx, 0.158, 393, { outline: false });
  // Tường thành gạch đỏ có răng cưa (chừa cổng Bắc & Nam 10m tại x = -61..-51)
  addWallSeg(g, -83.5, 353.5, -83.5, 432.5, 3.0, 1.1, brickMat, stoneMat, { crenellated: true });
  addWallSeg(g, -28.5, 353.5, -28.5, 432.5, 3.0, 1.1, brickMat, stoneMat, { crenellated: true });
  addWallSeg(g, -83.5, 353.5, -61, 353.5, 3.0, 1.1, brickMat, stoneMat, { crenellated: true });
  addWallSeg(g, -51, 353.5, -28.5, 353.5, 3.0, 1.1, brickMat, stoneMat, { crenellated: true });
  addWallSeg(g, -83.5, 432.5, -61, 432.5, 3.0, 1.1, brickMat, stoneMat, { crenellated: true });
  addWallSeg(g, -51, 432.5, -28.5, 432.5, 3.0, 1.1, brickMat, stoneMat, { crenellated: true });
  // 4 chòi canh góc Hoàng Thành
  for (const [tx, tz] of [[-83.5, 353.5], [-28.5, 353.5], [-83.5, 432.5], [-28.5, 432.5]]) {
    addBox(g, 3.6, 4.8, 3.6, brickMat, tx, 2.4, tz);
    addBox(g, 4.6, 0.55, 4.6, yellowTile, tx, 5.0, tz);
    const tCap = new THREE.Mesh(new THREE.ConeGeometry(3.0, 1.8, 4), yellowTile);
    tCap.position.set(tx, 6.1, tz);
    tCap.rotation.y = Math.PI / 4;
    addInkOutline(tCap, 28);
    g.add(tCap);
  }
  // Cổng Hoàng Thành Bắc & Cổng Điện Thái Hòa Nam
  addGateArch(g, cx, 353.5, {
    span: 10, h: 5.4, pillarW: 1.8, pillarMat: brickMat, roofMat: yellowTile, trimMat: goldMat,
    signText: 'HOÀNG THÀNH HUẾ', signBg: '#9e1f19', signFg: '#ffe14d',
    style: 'triple', glowMat: warmGlow,
  });
  addGateArch(g, cx, 432.5, {
    span: 10, h: 5.2, pillarW: 1.7, pillarMat: brickMat, roofMat: greenTile, trimMat: goldMat,
    signText: 'ĐIỆN THÁI HÒA', signBg: '#9e1f19', signFg: '#ffe14d',
    style: 'tiled', glowMat: warmGlow,
  });
  // Kỳ Đài cờ vàng đỏ bên sân Nam & Cửu Đỉnh đồng tượng trưng
  const bronzeMat = crayonMat('#6e5538', 617);
  addBox(g, 3.8, 1.4, 3.8, stoneMat, cx, 0.7, 421.5);
  addCyl(g, 0.16, 0.24, 14, 7, goldMat, cx, 8.2, 421.5, { outline: false });
  addBox(g, 4.2, 2.4, 0.14, crayonMat('#e02f28', 618), cx + 2.2, 13.6, 421.5, { outline: false });
  addBox(g, 1.1, 1.1, 0.18, goldMat, cx + 2.2, 13.6, 421.5, { outline: false });
  for (const ix of [-68, -62, -50, -44]) {
    addIncenseBurner(g, ix, 410.5, bronzeMat, warmGlow);
  }
  // Cờ phướn đỏ vàng dọc Hoàng Đạo
  for (const bz of [363, 416]) {
    for (const bx of [-63, -49]) {
      addCyl(g, 0.08, 0.1, 5.2, 5, redCol, bx, 2.6, bz, { outline: false });
      addBox(g, 1.1, 2.4, 0.08, yellowTile, bx + (bx < cx ? -0.6 : 0.6), 4.1, bz, { outline: false });
    }
  }

  const badge = badgeSprite('🏯 NGỌ MÔN • KINH THÀNH HUẾ', { bg: '#fff3b8', size: 3.6, fontSize: 30, depthTest: true });
  badge.position.set(cx, 17.5, cz);
  g.add(badge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

/** 5. Chùa Cầu Hội An & Kênh Đèn Lồng Sông Hoài (-56, 504) */
function buildHoiAnBridge(staticGroup, animatedGroup, nightGlowList) {
  const g = new THREE.Group();
  const cx = -56;
  const cz = 504;

  // Kênh Sông Hoài thơ mộng (y = 0.165 để nổi rõ trên mặt vỉa hè y = 0.14!)
  const canalMat = new THREE.MeshToonMaterial({ map: crayonTexture('#2b9ec2', 460, { border: false, repeat: 12 }) });
  const canal = new THREE.Mesh(new THREE.PlaneGeometry(78, 14), canalMat);
  canal.rotation.x = -Math.PI / 2;
  canal.position.set(cx, 0.165, cz);
  g.add(canal);

  const stoneMat = crayonMat('#cfc4b2', 461);
  addBox(g, 79, 0.58, 1.5, stoneMat, cx, 0.35, cz - 7.6);
  addBox(g, 79, 0.58, 1.5, stoneMat, cx, 0.35, cz + 7.6);

  // Thân Chùa Cầu (khớp vn-chua-cau-n / mid / s)
  const woodMat = crayonMat('#c94d38', 462);
  const ochreMat = crayonMat('#f0c467', 463);
  const roofMat = crayonMat('#ad4334', 464);

  addRamp(g, -60, -52, 491, 499, 0.14, 1.8, 'z', woodMat);
  addBox(g, 8, 0.45, 10, woodMat, cx, 1.58, cz);
  addRamp(g, -60, -52, 509, 517, 1.8, 0.14, 'z', woodMat);
  // Thành lan can hai bên cầu dẫn (đáy ăn khít xuống mặt dốc gỗ)
  for (const sx of [-3.75, 3.75]) {
    addRamp(g, cx + sx - 0.22, cx + sx + 0.22, 491, 499, 0.94, 2.6, 'z', ochreMat, true, 0.95);
    addRamp(g, cx + sx - 0.22, cx + sx + 0.22, 509, 517, 2.6, 0.94, 'z', ochreMat, true, 0.95);
  }

  // Hai mố đá vòm & hàng cột gỗ mái che
  addBox(g, 8.6, 1.65, 3.0, stoneMat, cx, 0.82, cz - 5.2);
  addBox(g, 8.6, 1.65, 3.0, stoneMat, cx, 0.82, cz + 5.2);
  for (const sx of [-3.6, 3.6]) {
    for (const sz of [-4.2, -1.4, 1.4, 4.2]) {
      addBox(g, 0.42, 3.6, 0.42, woodMat, cx + sx, 3.6, cz + sz);
    }
    addBox(g, 0.4, 0.9, 10, ochreMat, cx + sx, 2.25, cz);
  }
  // Mái ngói cong + gian chùa phụ phía Tây
  addBox(g, 9.6, 0.65, 12.2, roofMat, cx, 5.55, cz);
  addBox(g, 7.6, 1.1, 10.8, roofMat, cx, 6.25, cz);
  addBox(g, 3.4, 3.2, 4.4, ochreMat, cx - 5.2, 3.4, cz);
  const shrineRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.4, 4), roofMat);
  shrineRoof.position.set(cx - 5.2, 6.3, cz);
  shrineRoof.rotation.y = Math.PI / 4;
  addInkOutline(shrineRoof, 28);
  g.add(shrineRoof);

  // Đèn lồng lụa Hội An dọc hai bờ kênh & trên Chùa Cầu
  const lanternCols = ['#ff3b5c', '#ffe14d', '#ff944d', '#ff7eb6', '#4df5ff', '#b892ff'];
  const lMats = lanternCols.map((c) => makeGlowMat(c, nightGlowList, 0.4, 1.0));
  for (let i = 0; i < 12; i++) {
    const lx = cx - 32 + i * 5.8;
    const mat = lMats[i % lMats.length];
    const orbN = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), mat);
    orbN.position.set(lx, 3.2, cz - 7.8);
    const orbS = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), lMats[(i + 2) % lMats.length]);
    orbS.position.set(lx, 3.2, cz + 7.8);
    g.add(orbN, orbS);
    if (i % 2 === 0) {
      addCyl(g, 0.08, 0.1, 3.4, 5, crayonMat('#3a3538', 465), lx, 1.7, cz - 7.8, { outline: false });
      addCyl(g, 0.08, 0.1, 3.4, 5, crayonMat('#3a3538', 465), lx, 1.7, cz + 7.8, { outline: false });
    }
  }

  // Hoa đăng trôi lững lờ trên mặt Sông Hoài (baseY = 0.21 để nổi rõ trên mặt nước 0.165)
  const floatingLanterns = [];
  for (let i = 0; i < 12; i++) {
    const side = i < 6 ? -1 : 1;
    const x = cx + side * (12 + (i % 6) * 4.5);
    const z = cz + ((i % 3) - 1) * 3.4;
    const holder = new THREE.Group();
    const petal = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.32, 0.18, 6), lMats[i % lMats.length]);
    petal.position.y = 0.09;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), lMats[(i + 1) % lMats.length]);
    core.position.y = 0.28;
    holder.add(petal, core);
    holder.position.set(x, 0.21, z);
    animatedGroup.add(holder);
    floatingLanterns.push({ mesh: holder, baseY: 0.21, baseZ: z, phase: i * 0.9 });
  }

  // V_66: Lát đá cuội phố cổ vàng ấm + Cổng Phố Cổ + lan can gỗ đầu phố Bắc
  // + dây đèn lồng chéo trên cao + 4 sạp Chợ Đêm Hội An phía Nam
  addBox(g, 82, 0.03, 76, crayonMat('#e6c98a', 619, { border: false }), cx, 0.148, 504, { outline: false });
  addWallSeg(g, -82, 463, -62, 463, 1.5, 0.9, ochreMat, roofMat);
  addWallSeg(g, -50, 463, -30, 463, 1.5, 0.9, ochreMat, roofMat);
  addGateArch(g, cx, 463, {
    span: 12, h: 4.9, pillarW: 1.4, pillarMat: woodMat, roofMat, trimMat: ochreMat,
    signText: 'PHỐ CỔ HỘI AN', signBg: '#ffe14d', signFg: '#8c2d19',
    glowMat: lMats[1],
  });
  // Dây đèn lồng lụa chéo rực rỡ phía trên đại lộ từ cổng vào Chùa Cầu và bên Chợ Đêm
  for (const lz of [473, 482, 521, 532]) {
    for (const sx of [-70, -42]) {
      addCyl(g, 0.09, 0.12, 5.4, 5, woodMat, sx, 2.7, lz, { outline: false });
    }
    addLanternString(g, -70, lz, -42, lz, 5.3, lMats, 8);
  }
  addLanternString(g, -70, 473, -42, 482, 5.6, lMats, 7);
  addLanternString(g, -42, 473, -70, 482, 5.6, lMats, 7);
  // 4 sạp gỗ mái ngói Chợ Đêm Hội An phía Nam Sông Hoài + ghế gỗ
  for (const [sx, sz, ry] of [[-78, 532, Math.PI / 2], [-34, 532, -Math.PI / 2], [-66, 544, Math.PI], [-46, 544, Math.PI]]) {
    addMarketStall(g, sx, sz, woodMat, roofMat, lMats[Math.abs(sx) % lMats.length], ry);
  }
  addParkBench(g, -64, 517, woodMat, stoneMat, Math.PI);
  addParkBench(g, -48, 517, woodMat, stoneMat, Math.PI);

  const badge = badgeSprite('🏮 CHÙA CẦU HỘI AN', { bg: '#ffe1cc', size: 3.3, fontSize: 32, depthTest: true });
  badge.position.set(cx, 10.5, cz);
  g.add(badge);

  batchStaticMeshes(g);
  staticGroup.add(g);
  return floatingLanterns;
}

/** 6. Chợ Bến Thành Sài Gòn (56, 392) */
function buildBenThanhMarket(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const cx = 56;
  const cz = 392;

  const creamWall = crayonMat('#f5dca0', 470);
  const roofMat = crayonMat('#c9523b', 471);
  const greenLouver = crayonMat('#2e8b57', 472);
  const darkArch = crayonMat('#2c2624', 473);
  const goldMat = crayonMat('#ffd84a', 474);

  // Sảnh chợ chính 40x28x11
  addBox(g, 40, 11, 28, creamWall, cx, 5.5, cz);
  addBox(g, 42, 0.85, 30, roofMat, cx, 11.2, cz);
  // Mái ngói đỏ 2 dốc sạch sẽ (không bị nhăn chéo cạnh tháp đồng hồ)
  addBox(g, 41.2, 0.45, 16.5, roofMat, cx, 13.6, cz - 7.1, { rx: -0.32 });
  addBox(g, 41.2, 0.45, 16.5, roofMat, cx, 13.6, cz + 7.1, { rx: 0.32 });
  addBox(g, 41.4, 0.85, 1.4, roofMat, cx, 16.2, cz);

  // Tháp đồng hồ biểu tượng ở cửa Nam (cz + 13)
  addBox(g, 9.2, 19.5, 7.6, creamWall, cx, 9.75, cz + 12.2);
  addBox(g, 10.4, 0.8, 8.8, roofMat, cx, 19.8, cz + 12.2);
  const clockCap = new THREE.Mesh(new THREE.ConeGeometry(5.8, 3.6, 4), roofMat);
  clockCap.position.set(cx, 21.8, cz + 12.2);
  clockCap.rotation.y = Math.PI / 4;
  addInkOutline(clockCap, 28);
  g.add(clockCap);

  // Mặt đồng hồ tương phản cao
  const clockTex = createClockFaceTexture();
  const clockMat = new THREE.MeshBasicMaterial({ map: clockTex });
  for (const [ox, oz, ry] of [[0, 3.9, 0], [0, -3.9, Math.PI], [4.7, 0, Math.PI / 2], [-4.7, 0, -Math.PI / 2]]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(2.3, 18), clockMat);
    face.position.set(cx + ox, 15.8, cz + 12.2 + oz);
    face.rotation.y = ry;
    g.add(face);
  }
  addBox(g, 6.2, 2.2, 0.4, darkArch, cx, 3.2, cz + 16.05, { outline: false });
  addBox(g, 4.4, 2.8, 0.35, greenLouver, cx, 10.6, cz + 16.05, { outline: false });

  // Biển hiệu CHỢ BẾN THÀNH đỏ vàng
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 2.1),
    new THREE.MeshBasicMaterial({ map: signTexture('CHỢ BẾN THÀNH', '#c9342b', '#ffe14d') }),
  );
  sign.position.set(cx, 7.6, cz + 16.18);
  g.add(sign);

  // Dãy sạp bạt sọc màu sắc phía trước quảng trường Nam
  const awningMats = [crayonMat('#e5322d', 475), crayonMat('#2e8b57', 476), crayonMat('#4da6ff', 477), crayonMat('#ffe14d', 478)];
  for (let i = 0; i < 4; i++) {
    const ax = cx - 13.5 + i * 9;
    addBox(g, 6.2, 0.35, 3.2, awningMats[i], ax, 4.2, cz + 16.2, { rx: 0.25 });
  }
  const lantern = makeGlowMat('#ffe17a', nightGlowList, 0.2, 0.9);
  for (const lx of [cx - 12, cx - 4, cx + 4, cx + 12]) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 7, 6), lantern);
    bulb.position.set(lx, 5.2, cz + 15.8);
    g.add(bulb);
  }
  addCyl(g, 0.2, 0.35, 1.4, 6, goldMat, cx, 24.0, cz + 12.2);

  // V_66: Quảng trường Chợ Bến Thành — nền đá cát, bùng binh hoa, Cổng Bắc/Nam và sạp hàng sọc màu
  addBox(g, 56, 0.04, 80, crayonMat('#e6d7b8', 620, { border: false }), cx, 0.148, 392, { outline: false });
  // Bùng binh hoa nhỏ phía Nam tháp đồng hồ
  addCyl(g, 4.4, 4.8, 0.28, 12, crayonMat('#dfd7c8', 621), cx, 0.26, 419.5, { outline: false });
  addCyl(g, 3.3, 3.5, 0.32, 12, crayonMat('#5eb555', 622), cx, 0.34, 419.5, { outline: false });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addCyl(g, 0.45, 0.45, 0.38, 6, awningMats[i % awningMats.length], cx + Math.cos(a) * 1.9, 0.48, 419.5 + Math.sin(a) * 1.9, { outline: false });
  }
  addGateArch(g, cx, 431, {
    span: 14, h: 5.4, pillarW: 1.5, pillarMat: creamWall, roofMat, trimMat: goldMat,
    signText: 'CHỢ BẾN THÀNH', signBg: '#c9342b', signFg: '#ffe14d', glowMat: lantern,
  });
  addGateArch(g, cx, 353, {
    span: 14, h: 5.4, pillarW: 1.5, pillarMat: creamWall, roofMat, trimMat: goldMat,
    signText: 'CHỢ BẾN THÀNH', signBg: '#c9342b', signFg: '#ffe14d', glowMat: lantern,
  });
  // 4 sạp chợ nhỏ hai bên hông sân chợ (tránh cửa Bắc/Nam & bùng binh)
  for (const [sx, sz, col, ry] of [
    [39, 418, awningMats[0], 0], [73, 418, awningMats[1], 0],
    [39, 366, awningMats[2], Math.PI], [73, 366, awningMats[3], Math.PI],
  ]) {
    addMarketStall(g, sx, sz, crayonMat('#b57b45', 623), col, lantern, ry);
  }

  const badge = badgeSprite('🕰️ CHỢ BẾN THÀNH', { bg: '#fff0c2', size: 3.4, fontSize: 32, depthTest: true });
  badge.position.set(cx, 26.8, cz + 12.2);
  g.add(badge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

/** 7. Landmark 81 — Tòa nhà cao nhất Việt Nam (56, 508) */
function buildLandmark81(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const cx = 56;
  const cz = 508;

  // Bãi cỏ Central Park & hồ phun nước
  addBox(g, 36, 0.2, 36, crayonMat('#85cf69', 480), cx, 0.1, cz, { outline: false });
  addBox(g, 28, 0.45, 28, crayonMat('#dfe4ec', 481), cx, 0.32, cz);

  // Cụm 25 ống bó tre 5x5 vươn cao dần (tới SkyView y = 66.2 và đỉnh 81m!)
  const glassMat = crayonMat('#7fc8f0', 482, { border: false });
  const glassDark = crayonMat('#5ba4d9', 483, { border: false });
  const mullionMat = crayonMat('#eef5fa', 484, { border: false });
  const ledCyan = makeGlowMat('#4df5ff', nightGlowList, 0.45, 1.0);
  const ledGold = makeGlowMat('#ffe14d', nightGlowList, 0.35, 1.0);
  const ledPink = makeGlowMat('#ff4fd8', nightGlowList, 0.35, 0.95);
  const heights = [
    [28, 34, 42, 36, 30],
    [38, 48, 56, 50, 40],
    [46, 60, 72, 62, 48],
    [36, 52, 64, 54, 38],
    [26, 38, 46, 40, 28],
  ];
  const cellW = 5.1;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      const h = heights[r][c];
      const tx = cx + (c - 2) * cellW;
      const tz = cz + (r - 2) * cellW;
      const mat = (r + c) % 2 === 0 ? glassMat : glassDark;
      addBox(g, cellW - 0.18, h, cellW - 0.18, mat, tx, h * 0.5, tz, { outline: true });
      // Sàn kính SkyView trên đỉnh khối 66m
      addBox(g, cellW + 0.08, 0.42, cellW + 0.08, mullionMat, tx, h + 0.15, tz, { outline: false });
      // Đèn LED sọc đứng đổi sắc ban đêm
      if (r === 0 || r === 4 || c === 0 || c === 4) {
        const lMat = (r + c) % 3 === 0 ? ledCyan : (r + c) % 3 === 1 ? ledGold : ledPink;
        const offZ = r === 0 ? -cellW * 0.5 - 0.05 : r === 4 ? cellW * 0.5 + 0.05 : 0;
        const offX = c === 0 ? -cellW * 0.5 - 0.05 : c === 4 ? cellW * 0.5 + 0.05 : 0;
        addBox(g, offX ? 0.22 : 0.45, h * 0.72, offZ ? 0.22 : 0.45, lMat, tx + offX, h * 0.56, tz + offZ, { outline: false, shadow: false });
      }
    }
  }

  // Sàn đáp / đài ngắm SkyView phẳng tại y = 66.2 (khớp vn-landmark81-sky)
  addBox(g, 26, 0.4, 26, crayonMat('#dceeff', 485), cx, 66.0, cz, { outline: false });
  // Chóp kim nhọn phát sáng lên đúng 81m
  addCyl(g, 0.18, 0.9, 10.5, 8, ledCyan, cx, 77.0, cz, { outline: false });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), ledPink);
  beacon.position.set(cx, 82.2, cz);
  g.add(beacon);

  // V_66: Công viên SkyPark Landmark 81 — cổng thép hiện đại, hai hồ phản chiếu LED cyan, hàng dừa & trụ đèn
  addBox(g, 56, 0.04, 72, crayonMat('#85cf69', 624, { border: false }), cx, 0.146, 502, { outline: false });
  addBox(g, 14, 0.05, 36, crayonMat('#e4eaf2', 625, { border: false }), cx, 0.154, 482, { outline: false });
  addGateArch(g, cx, 466, {
    span: 14, h: 6.0, pillarW: 1.5, pillarMat: crayonMat('#354559', 626), roofMat: crayonMat('#e8f4ff', 627),
    trimMat: crayonMat('#4df5ff', 628), signText: 'LANDMARK 81 • SKYPARK', signBg: '#1c2b4a', signFg: '#4df5ff',
    style: 'modern', glowMat: ledCyan,
  });
  for (const px of [38, 74]) {
    const curbMat = crayonMat('#e8eef5', 630);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(10, 16), new THREE.MeshToonMaterial({ map: crayonTexture('#46c6ea', 629, { border: false, repeat: 4 }) }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(px, 0.195, 480);
    g.add(pool);
    addBox(g, 11.2, 0.36, 0.6, curbMat, px, 0.28, 472, { outline: false });
    addBox(g, 11.2, 0.36, 0.6, curbMat, px, 0.28, 488, { outline: false });
    addBox(g, 0.6, 0.36, 15.4, curbMat, px - 5.3, 0.28, 480, { outline: false });
    addBox(g, 0.6, 0.36, 15.4, curbMat, px + 5.3, 0.28, 480, { outline: false });
  }
  const trunkM = crayonMat('#7a5438', 631);
  const palmM = crayonMat('#58c456', 632);
  for (const [tx, tz] of [[32, 470], [80, 470], [32, 526], [80, 526], [42, 536], [70, 536]]) {
    addCourtyardTree(g, tx, tz, trunkM, palmM, 1.25, 'palm');
  }
  addBollardRow(g, 34, 466, 46, 466, 4, crayonMat('#354559', 626), ledCyan);
  addBollardRow(g, 66, 466, 78, 466, 4, crayonMat('#354559', 626), ledCyan);

  const badge = badgeSprite('🏙️ LANDMARK 81', { bg: '#d6f5ff', size: 4.2, fontSize: 34, depthTest: true });
  badge.position.set(cx, 86, cz);
  g.add(badge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

/** 8. Nhà Thờ Đức Bà Sài Gòn (140, 392) */
function buildNotreDameSaigon(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const cx = 140;
  const cz = 392;

  const brickRed = crayonMat('#b84432', 490);
  const trimStone = crayonMat('#f0e5d2', 491);
  const spireGrey = crayonMat('#5d6572', 492);
  const darkPortal = crayonMat('#2b2320', 493);
  const goldMat = crayonMat('#ffd84a', 494);

  // Gian chính thánh đường 22x34x16
  addBox(g, 20, 16, 30, brickRed, cx, 8, cz - 1);
  addBox(g, 21.2, 0.85, 31.2, trimStone, cx, 16.1, cz - 1);
  const naveRoof = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 12.2, 30, 3), crayonMat('#9e3c2d', 495));
  naveRoof.rotation.x = Math.PI / 2;
  naveRoof.rotation.y = Math.PI;
  naveRoof.position.set(cx, 19.2, cz - 1);
  addInkOutline(naveRoof, 28);
  g.add(naveRoof);

  // Hai tháp chuông đôi + chóp nhọn sắt xám đặc trưng vươn tới 39m
  for (const sx of [-6.8, 6.8]) {
    addBox(g, 6.6, 25.0, 6.6, brickRed, cx + sx, 12.5, cz + 12.5);
    addBox(g, 7.3, 0.8, 7.3, trimStone, cx + sx, 16.2, cz + 12.5);
    addBox(g, 7.4, 0.9, 7.4, trimStone, cx + sx, 25.1, cz + 12.5);
    addBox(g, 2.2, 4.2, 6.9, darkPortal, cx + sx, 20.5, cz + 12.5, { outline: false });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.5, 13.0, 4), spireGrey);
    spire.position.set(cx + sx, 31.8, cz + 12.5);
    spire.rotation.y = Math.PI / 4;
    addInkOutline(spire, 30);
    g.add(spire);
    addBox(g, 0.3, 2.1, 0.3, goldMat, cx + sx, 39.1, cz + 12.5, { outline: false });
    addBox(g, 1.3, 0.28, 0.3, goldMat, cx + sx, 39.3, cz + 12.5, { outline: false });
  }

  // Cửa sổ hoa hồng kính màu phát sáng + 3 cổng vòm chính
  const roseTex = createRoseWindowTexture();
  const roseMat = new THREE.MeshBasicMaterial({ map: roseTex, transparent: true, opacity: 0.95 });
  roseMat.userData.minOpacity = 0.72;
  roseMat.userData.maxOpacity = 1.0;
  if (nightGlowList) nightGlowList.push(roseMat);
  const rose = new THREE.Mesh(new THREE.CircleGeometry(3.1, 20), roseMat);
  rose.position.set(cx, 12.2, cz + 14.3);
  g.add(rose);

  for (const px of [-6.4, 0, 6.4]) {
    addBox(g, 3.0, 5.2, 0.45, darkPortal, cx + px, 2.6, cz + 15.85, { outline: false });
  }

  // V_66: Công Trường Công Xã Paris — lát gạch đỏ kem, hàng rào sắt uốn trụ gạch chừa cổng Bắc/Nam/Tây,
  // bồn hoa & tượng đài đá cẩm thạch (140, 420), đèn cổ & ghế công viên
  const fenceIron = crayonMat('#353940', 633);
  const warmLamp = makeGlowMat('#ffe9a8', nightGlowList, 0.3, 0.96);
  addBox(g, 31, 0.04, 78, crayonMat('#d8b29c', 634, { border: false }), cx, 0.146, 392, { outline: false });
  addBox(g, 16, 0.05, 16, crayonMat('#efe5d2', 635, { border: false }), cx, 0.152, 420, { outline: false });
  // Hàng rào bao quanh (thấp 1.7m, chừa cổng Tây z=388..396, Bắc x=136..144, Nam x=135..145)
  addWallSeg(g, 124.5, 353, 124.5, 388, 1.5, 0.45, fenceIron, trimStone);
  addWallSeg(g, 124.5, 396, 124.5, 431, 1.5, 0.45, fenceIron, trimStone);
  addWallSeg(g, 155.5, 353, 155.5, 431, 1.5, 0.45, fenceIron, trimStone);
  addWallSeg(g, 124.5, 353, 136, 353, 1.5, 0.45, fenceIron, trimStone);
  addWallSeg(g, 144, 353, 155.5, 353, 1.5, 0.45, fenceIron, trimStone);
  addWallSeg(g, 124.5, 431, 135, 431, 1.5, 0.45, fenceIron, trimStone);
  addWallSeg(g, 145, 431, 155.5, 431, 1.5, 0.45, fenceIron, trimStone);
  addGateArch(g, cx, 431, {
    span: 10, h: 4.8, pillarW: 1.3, pillarMat: brickRed, roofMat: spireGrey, trimMat: trimStone,
    signText: 'CÔNG TRƯỜNG ĐỨC BÀ', signBg: '#fff5e0', signFg: '#8c2d19', glowMat: warmLamp,
  });
  // Đài kỷ niệm đá cẩm thạch chính giữa bồn hoa trước nhà thờ (140, 420 — chừa vòng r=2.8m cho đàn bồ câu)
  addCyl(g, 2.1, 2.4, 0.45, 10, crayonMat('#58b55c', 636), cx, 0.35, 420, { outline: false });
  addBox(g, 1.8, 2.2, 1.8, trimStone, cx, 1.45, 420);
  addCyl(g, 0.55, 0.72, 1.6, 8, crayonMat('#f7f2e6', 637), cx, 3.35, 420);
  addParkBench(g, 129, 419, crayonMat('#7c5234', 638), fenceIron, Math.PI / 2);
  addParkBench(g, 151, 419, crayonMat('#7c5234', 638), fenceIron, -Math.PI / 2);
  for (const [lx, lz] of [[129, 412], [151, 412], [129, 427], [151, 427]]) {
    addCyl(g, 0.08, 0.1, 3.8, 5, fenceIron, lx, 1.9, lz, { outline: false });
    const lOrb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 7, 5), warmLamp);
    lOrb.position.set(lx, 3.9, lz);
    g.add(lOrb);
  }

  const badge = badgeSprite('⛪ NHÀ THỜ ĐỨC BÀ', { bg: '#ffdcd6', size: 3.4, fontSize: 32, depthTest: true });
  badge.position.set(cx, 42.2, cz + 12.5);
  g.add(badge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

/** 9. Tháp Bitexco Financial Tower & Sân Đỗ Trực Thăng vươn ngang (140, 504) */
function buildBitexcoTower(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const cx = 140;
  const cz = 504;

  const glassMat = crayonMat('#4f9fe0', 500, { border: false });
  const finMat = crayonMat('#e8f4ff', 501, { border: false });
  const crownGlow = makeGlowMat('#4df5ff', nightGlowList, 0.45, 1.0);
  const beaconRed = makeGlowMat('#ff4f6d', nightGlowList, 0.4, 1.0);

  // Thân tháp hình búp sen vuốt nhọn 3 tầng + gân thép trắng ôm sát thân (tránh xuyên sân trực thăng phía Tây!)
  addCyl(g, 7.2, 8.6, 20, 12, glassMat, cx, 10, cz, { outline: true });
  addCyl(g, 6.2, 7.3, 18, 12, glassMat, cx, 29, cz, { outline: true });
  addCyl(g, 4.4, 6.3, 16, 12, glassMat, cx, 46, cz, { outline: true });
  for (const ry of [12, 20, 28, 36, 44]) {
    const rad = 8.4 - (ry / 54) * 3.1;
    const band = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.16, 5, 18), finMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(cx, ry, cz);
    g.add(band);
  }
  for (const deg of [-65, -20, 25, 65, 115, -115]) {
    const a = (deg * Math.PI) / 180;
    addBox(g, 0.55, 48, 0.72, finMat, cx + Math.cos(a) * 6.5, 24, cz + Math.sin(a) * 6.5, { ry: -a, outline: false });
  }
  const crown = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.42, 8, 18), crownGlow);
  crown.rotation.x = Math.PI / 2;
  crown.position.set(cx, 54.1, cz);
  g.add(crown);

  // Sân đỗ trực thăng biểu tượng vươn ra hướng Tây (x = 128, y = 36.2, z = 504 — khớp vn-bitexco-helipad)
  const padTex = createHelipadHTexture();
  const padTopMat = new THREE.MeshBasicMaterial({ map: padTex });
  const padCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(9.0, 8.4, 0.9, 20),
    [crayonMat('#dce4f0', 502), padTopMat, crayonMat('#8a96a8', 503)],
  );
  padCyl.position.set(128, 35.75, cz);
  padCyl.castShadow = true;
  padCyl.receiveShadow = true;
  g.add(padCyl);

  // Hai thanh chống chéo từ thân tháp ra sân đỗ
  for (const dz of [-3.6, 3.6]) {
    addBox(g, 11.2, 0.85, 0.85, finMat, 132.4, 32.0, cz + dz, { rz: 0.62 });
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), beaconRed);
    b.position.set(128 + Math.cos(a) * 8.4, 36.35, cz + Math.sin(a) * 8.4);
    g.add(b);
  }

  // V_66: Phố Đi Bộ Nguyễn Huệ — Bitexco: nền đá hoa cương sáng, dải đèn cyan, cổng chào hiện đại,
  // đài phun nước hoa sen ánh sáng (140, 479), trụ chắn và ghế gỗ
  const steelMat = crayonMat('#354559', 639);
  addBox(g, 32, 0.04, 78, crayonMat('#dce3ec', 640, { border: false }), cx, 0.146, 502, { outline: false });
  for (const sx of [130, 150]) {
    addBox(g, 0.28, 0.05, 58, crownGlow, sx, 0.172, 496, { outline: false });
  }
  addGateArch(g, cx, 465, {
    span: 12, h: 5.4, pillarW: 1.4, pillarMat: steelMat, roofMat: finMat,
    trimMat: crayonMat('#4df5ff', 641), signText: 'PHỐ ĐI BỘ • BITEXCO', signBg: '#1c2b4a', signFg: '#4df5ff',
    style: 'modern', glowMat: crownGlow,
  });
  // Đài phun nước hoa sen ánh sáng
  addCyl(g, 4.6, 5.0, 0.55, 14, finMat, cx, 0.35, 479, { outline: false });
  addCyl(g, 3.8, 3.8, 0.12, 14, new THREE.MeshToonMaterial({ map: crayonTexture('#46c6ea', 642, { border: false, repeat: 4 }) }), cx, 0.65, 479, { outline: false });
  addCyl(g, 0.9, 1.5, 1.2, 8, crayonMat('#ff9ebb', 643), cx, 1.1, 479, { outline: true });
  const fGlow = new THREE.Mesh(new THREE.SphereGeometry(0.45, 7, 5), crownGlow);
  fGlow.position.set(cx, 1.95, 479);
  g.add(fGlow);
  addBollardRow(g, 126, 465, 132, 465, 3, steelMat, crownGlow);
  addBollardRow(g, 148, 465, 154, 465, 3, steelMat, crownGlow);
  addParkBench(g, 129, 479, crayonMat('#8c5a36', 644), steelMat, Math.PI / 2);
  addParkBench(g, 151, 479, crayonMat('#8c5a36', 644), steelMat, -Math.PI / 2);

  const badge = badgeSprite('🪷 THÁP BITEXCO • HELIPAD', { bg: '#d4ecff', size: 3.8, fontSize: 32, depthTest: true });
  badge.position.set(cx, 58.5, cz);
  g.add(badge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

/** 10. Cầu Vàng Đà Nẵng (Đôi Bàn Tay Khổng Lồ) & Vịnh Hạ Long (Đảo Ti Tốp, Hòn Trống Mái, Thuyền Buồm) */
function buildGiantHand(parent, x, z, side, stoneMat, mossMat) {
  const hand = new THREE.Group();
  hand.position.set(x, 0, z);
  // side = -1 (tay Bắc ôm từ mặt Bắc), +1 (tay Nam ôm từ mặt Nam) — ngón tay đặt NGOÀI lan can vàng!
  hand.rotation.y = side < 0 ? 0 : Math.PI;
  // Cẳng tay đá rêu phong trồi lên từ mặt biển
  addCyl(hand, 2.4, 3.5, 6.4, 8, stoneMat, 0, 2.7, -3.6, { rx: 0.42 });
  // Lòng bàn tay đỡ dưới mép cầu vàng (y = 5.0)
  addBox(hand, 8.2, 1.8, 5.8, stoneMat, 0, 4.95, 0.2);
  addBox(hand, 4.4, 0.9, 3.2, mossMat, -1.0, 5.65, -1.2, { outline: false });
  // 4 ngón tay đá cong vươn ôm BÊN NGOÀI lan can vàng (không đâm vào lối đi!)
  for (let i = 0; i < 4; i++) {
    const fx = -2.8 + i * 1.85;
    addBox(hand, 1.2, 3.8, 1.25, stoneMat, fx, 6.9, 0.95, { rx: 0.14 });
    addBox(hand, 1.08, 2.0, 1.15, stoneMat, fx, 9.2, 1.35, { rx: 0.36 });
  }
  // Ngón cái đá đặt ngoài rìa bàn tay
  addBox(hand, 1.35, 3.0, 1.35, stoneMat, -4.5, 6.8, 0.35, { rz: -0.35 });
  // Vòng bọt trắng quanh chân bàn tay
  const foam = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 5.4, 16),
    new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.68, depthWrite: false }),
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, 0.05, -3.2);
  hand.add(foam);
  parent.add(hand);
}

function buildGoldenBridgeAndHaLong(staticGroup, animatedGroup, nightGlowList) {
  const g = new THREE.Group();

  // --- CẦU VÀNG ĐÀ NẴNG (khớp vn-golden-bridge-w / mid / e) ---
  const goldDeck = crayonMat('#f5c542', 510);
  const goldRail = crayonMat('#ffd84a', 511);
  const stoneHand = crayonMat('#9a9688', 512);
  const mossMat = crayonMat('#4e9a54', 513);
  const flowerMat = crayonMat('#b86bff', 514);
  const globeMat = makeGlowMat('#fff4a3', nightGlowList, 0.35, 1.0);

  addRamp(g, 198, 212, 394, 406, 0.1, 6.2, 'x', goldDeck);
  addBox(g, 36, 0.55, 12, goldDeck, 230, 5.93, 400);
  addRamp(g, 248, 262, 394, 406, 6.2, 0.1, 'x', goldDeck);

  // Lan can vàng liền mạch suốt cầu & hai dốc dẫn + chậu hoa cẩm tú cầu tím
  for (const rz of [394.4, 405.6]) {
    addBox(g, 36.2, 1.0, 0.45, goldRail, 230, 6.7, rz);
    addRamp(g, 198, 212, rz - 0.22, rz + 0.22, 1.1, 7.2, 'x', goldRail, true, 1.18);
    addRamp(g, 248, 262, rz - 0.22, rz + 0.22, 7.2, 1.1, 'x', goldRail, true, 1.18);
    for (let px = 214; px <= 246; px += 8) {
      addBox(g, 0.5, 2.3, 0.5, goldRail, px, 7.2, rz);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 6), globeMat);
      lamp.position.set(px, 8.5, rz);
      g.add(lamp);
      addBox(g, 2.6, 0.55, 0.9, flowerMat, px + 3.2, 6.45, rz + (rz < 400 ? 0.65 : -0.65), { outline: false });
    }
  }
  // ĐÔI BÀN TAY ĐÁ KHỔNG LỒ đặt ở mép ngoài (z = 392.4 và 407.6), đỡ dưới cầu và ôm ngoài lan can vàng!
  buildGiantHand(g, 224, 392.4, -1, stoneHand, mossMat);
  buildGiantHand(g, 238, 407.6, 1, stoneHand, mossMat);

  const gbBadge = badgeSprite('🙌 CẦU VÀNG ĐÀ NẴNG', { bg: '#fff3b0', size: 3.5, fontSize: 32, depthTest: true });
  gbBadge.position.set(230, 12.8, 400);
  g.add(gbBadge);

  // --- ĐẢO HẠ LONG / ĐẢO TI TỐP (258..356, 364..444) ---
  const I = VIETNAM_WORLD_BOXES.haLongIsland;
  const icx = (I.minX + I.maxX) * 0.5;
  const icz = (I.minZ + I.maxZ) * 0.5;
  addBox(g, I.maxX - I.minX, 0.5, I.maxZ - I.minZ, crayonMat('#ffe599', 515), icx, 0.02, icz);
  addBox(g, I.maxX - I.minX - 14, 0.16, I.maxZ - I.minZ - 14, crayonMat('#84d168', 516), icx, 0.29, icz, { outline: false });

  // Cầu tàu Vịnh Hạ Long (286..318, 442..458)
  const D = VIETNAM_WORLD_BOXES.haLongDock;
  addBox(g, D.maxX - D.minX, 0.5, D.maxZ - D.minZ, crayonMat('#b57b45', 517), (D.minX + D.maxX) * 0.5, 0.22, (D.minZ + D.maxZ) * 0.5);

  // Đồi Đá Ti Tốp & Đình Ti Tốp lục giác mái đỏ (324, 384)
  addCyl(g, 9.5, 14.5, 4.2, 10, crayonMat('#6b7a6d', 518), 324, 2.1, 384);
  addCyl(g, 5.2, 5.2, 4.0, 6, crayonMat('#c9342b', 519), 324, 6.2, 384);
  const tiTopRoof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 3.2, 6), crayonMat('#b53d2e', 520));
  tiTopRoof.position.set(324, 9.6, 384);
  addInkOutline(tiTopRoof, 28);
  g.add(tiTopRoof);

  // V_66: Cổng Bà Nà Hills (phía Tây Cầu Vàng) + Cổng Đảo Ti Tốp + đường gỗ nối cầu tàu +
  // cổng bến thuyền Hạ Long + hàng dừa & chòi lá bãi biển + phao đèn dẫn luồng
  const limeStone = crayonMat('#e2dac8', 645);
  const teakWood = crayonMat('#9a6235', 646);
  const tileRed = crayonMat('#b53d2e', 647);
  // Quảng trường vào Cầu Vàng (x = 182..198, z = 386..414)
  addBox(g, 16, 0.14, 28, limeStone, 190, 0.06, 400, { outline: false });
  addGateArch(g, 194, 400, {
    span: 14, h: 5.4, pillarW: 1.5, pillarMat: limeStone, roofMat: goldRail, trimMat: flowerMat,
    signText: 'CẦU VÀNG • BÀ NÀ HILLS', signBg: '#fff3b0', signFg: '#7d4d0a', rotY: Math.PI / 2,
    style: 'tiled', glowMat: globeMat,
  });
  for (const bz of [389.5, 410.5]) {
    addBox(g, 7.2, 0.75, 2.2, mossMat, 187.5, 0.45, bz, { outline: false });
    addBox(g, 6.2, 0.48, 1.4, flowerMat, 187.5, 0.92, bz, { outline: false });
  }
  // Quầy vé nhỏ phía Tây Nam cổng
  addBox(g, 3.2, 2.8, 3.2, limeStone, 182.5, 1.4, 411.5);
  addBox(g, 4.0, 0.45, 4.0, goldDeck, 182.5, 3.0, 411.5);
  // Cổng chào Đảo Ti Tốp phía Đông Cầu Vàng (x = 264, z = 400)
  addGateArch(g, 264, 400, {
    span: 14, h: 4.8, pillarW: 1.4, pillarMat: teakWood, roofMat: tileRed, trimMat: goldDeck,
    signText: 'ĐẢO TI TỐP • HẠ LONG', signBg: '#c8f8ff', signFg: '#1c4d5e', rotY: Math.PI / 2,
    style: 'triple', glowMat: globeMat,
  });
  // Đường lát gỗ nối đầu cầu -> trung tâm đảo -> cầu tàu (ghép sát cạnh, không đè nhau)
  addBox(g, 42, 0.08, 6.5, teakWood, 285, 0.39, 400, { outline: false });
  addBox(g, 6.5, 0.08, 38.75, teakWood, 302, 0.39, 422.625, { outline: false });
  // Cổng bến thuyền Cầu Tàu Hạ Long (302, 442)
  addGateArch(g, 302, 442, {
    span: 12, h: 4.5, pillarW: 1.2, pillarMat: teakWood, roofMat: tileRed, trimMat: goldDeck,
    signText: 'BẾN VỊNH HẠ LONG', signBg: '#c8f8ff', signFg: '#1c4d5e',
    glowMat: globeMat,
  });
  // Hàng dừa nhiệt đới & ghế nghỉ trên Đảo Ti Tốp
  const hlPalmLeaf = crayonMat('#4fb550', 648);
  for (const [tx, tz] of [[274, 424], [286, 430], [340, 430], [344, 384], [298, 376]]) {
    addCourtyardTree(g, tx, tz, teakWood, hlPalmLeaf, 1.2, 'palm');
  }
  addParkBench(g, 294, 412, teakWood, limeStone, Math.PI / 2);
  addParkBench(g, 310, 412, teakWood, limeStone, -Math.PI / 2);
  // Phao đèn dẫn luồng vịnh Hạ Long
  for (const [bx, bz] of [[284, 466], [320, 466], [284, 488], [320, 488]]) {
    addCyl(g, 0.55, 0.72, 0.9, 6, crayonMat('#e5322d', 649), bx, 0.35, bz, { outline: false });
    const bOrb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 5), globeMat);
    bOrb.position.set(bx, 1.05, bz);
    g.add(bOrb);
  }

  // --- CÁC ĐẢO ĐÁ VÔI & HÒN TRỐNG MÁI ---
  const rockMat = crayonMat('#7d827e', 521, { border: false });
  const capGreen = crayonMat('#4ca852', 522, { border: false });
  const foamRingMat = new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.62, depthWrite: false });
  for (const k of VIETNAM_KARSTS) {
    const karst = new THREE.Group();
    karst.position.set(k.x, 0, k.z);
    if (k.id.startsWith('trong-mai')) {
      // Hòn Trống Mái: chân đá thắt eo sóng vỗ, thân trên vươn chụm vào nhau đầy biểu cảm!
      const dir = k.id === 'trong-mai-a' ? 1 : -1;
      addCyl(karst, k.r * 0.42, k.r * 0.78, k.h * 0.34, 8, rockMat, 0, k.h * 0.17, 0);
      addCyl(karst, k.r * 0.65, k.r * 0.45, k.h * 0.56, 8, rockMat, dir * 1.1, k.h * 0.58, 0, { rz: -dir * 0.24 });
      addCyl(karst, k.r * 0.32, k.r * 0.68, 2.8, 7, capGreen, dir * 2.2, k.h * 0.88, 0, { outline: false });
    } else {
      if (k.tiltZ) karst.rotation.z = k.tiltZ;
      addCyl(karst, k.r * 0.72, k.r, k.h, 8, rockMat, 0, k.h * 0.5, 0);
      if (k.cap) addCyl(karst, k.r * 0.35, k.r * 0.8, 3.2, 8, capGreen, 0, k.h + 1.1, 0, { outline: false });
    }
    const foam = new THREE.Mesh(new THREE.RingGeometry(k.r - 0.5, k.r + 3.2, 16), foamRingMat);
    foam.rotation.x = -Math.PI / 2;
    foam.position.y = 0.05;
    karst.add(foam);
    g.add(karst);
  }

  const hlBadge = badgeSprite('🐓 HÒN TRỐNG MÁI • VỊNH HẠ LONG', { bg: '#c8f8ff', size: 3.8, fontSize: 32, depthTest: true });
  hlBadge.position.set(302, 24, 506);
  g.add(hlBadge);

  batchStaticMeshes(g);
  staticGroup.add(g);

  // --- 2 THUYỀN BUỒM GỖ CÁNH DƠI VỊNH HẠ LONG (animatedGroup) ---
  const hullMat = crayonMat('#7a4424', 523);
  const cabinMat = crayonMat('#a86336', 524);
  const sailMat = crayonMat('#c9342b', 525);
  const sailRibMat = crayonMat('#26221f', 526);
  const junkBoats = [];
  for (const jb of VIETNAM_JUNK_BOATS) {
    const boat = new THREE.Group();
    addBox(boat, 4.4, 1.5, 11.5, hullMat, 0, 0.75, 0);
    addBox(boat, 3.4, 1.8, 4.8, cabinMat, 0, 2.2, -1.2);
    for (const mz of [2.6, -2.8]) {
      addCyl(boat, 0.16, 0.22, 10.5, 6, hullMat, 0, 5.4, mz, { outline: false });
      const sail = addBox(boat, 0.22, 7.2, 4.6, sailMat, 0, 6.2, mz - 0.4, { ry: 0.22 });
      sail.castShadow = true;
      for (const ry of [-2.0, 0, 2.0]) {
        addBox(boat, 0.3, 0.16, 4.7, sailRibMat, 0, 6.2 + ry, mz - 0.4, { ry: 0.22, outline: false });
      }
    }
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), globeMat);
    lantern.position.set(0, 3.5, 1.8);
    boat.add(lantern);
    boat.position.set(jb.x, 0.08, jb.z);
    boat.rotation.y = jb.yaw;
    boat.scale.setScalar(jb.scale);
    animatedGroup.add(boat);
    junkBoats.push({ mesh: boat, baseY: 0.08, baseYaw: jb.yaw, phase: jb.x * 0.1 });
  }
  return junkBoats;
}

// === V_137: 4 NEW ICONIC VIETNAMESE BIOME REGIONS (VN-05..VN-08) ===

function buildSaPaFansipan(staticGroup, animatedGroup, nightGlowList) {
  const g = new THREE.Group();
  const stoneMat = crayonMat('#7e857d', 701);
  const darkSlate = crayonMat('#4e5852', 702);
  const woodMat = crayonMat('#8a5a36', 703);
  const bambooMat = crayonMat('#c99e4e', 704);
  const earthBund = crayonMat('#947448', 705);
  const riceLow = crayonMat('#64c254', 706, { border: false });
  const riceMid = crayonMat('#a9d152', 707, { border: false });
  const riceGold = crayonMat('#ebd058', 708, { border: false });
  const pagodaRed = crayonMat('#b53328', 709);
  const goldTrim = crayonMat('#f0c430', 710);
  const globeMat = makeGlowMat('#ffe4a0', nightGlowList, 0.35, 1.0);

  // 1. Mù Cang Chải stepped rice terraces (walkable y = 0.6, 1.4, 2.2)
  addRamp(g, -202, -194, 608, 624, 0.6, 0, 'x', stoneMat);
  addBox(g, 20, 0.6, 56, earthBund, -212, 0.3, 616);
  addBox(g, 18.6, 0.06, 54.6, riceLow, -212, 0.61, 616, { outline: false });

  addRamp(g, -228, -222, 608, 624, 1.4, 0.6, 'x', stoneMat);
  addBox(g, 22, 1.4, 48, earthBund, -239, 0.7, 616);
  addBox(g, 20.6, 0.06, 46.6, riceMid, -239, 1.41, 616, { outline: false });

  addRamp(g, -256, -250, 608, 624, 2.2, 1.4, 'x', stoneMat);
  addBox(g, 26, 2.2, 40, earthBund, -269, 1.1, 616);
  addBox(g, 24.6, 0.06, 38.6, riceGold, -269, 2.21, 616, { outline: false });

  // Stilt lookout hut overlooking the terraces
  addBox(g, 6, 0.3, 6, woodMat, -274, 4.2, 602);
  for (const [sx, sz] of [[-276.4, 599.6], [-271.6, 599.6], [-276.4, 604.4], [-271.6, 604.4]]) {
    addBox(g, 0.45, 2.2, 0.45, woodMat, sx, 3.1, sz);
  }
  const hutRoof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.8, 4), darkSlate);
  hutRoof.position.set(-274, 7.2, 602);
  hutRoof.rotation.y = Math.PI / 4;
  addInkOutline(hutRoof, 28);
  g.add(hutRoof);

  const mccBadge = badgeSprite('🌾 RUỘNG BẬC THANG MÙ CANG CHẢI', { bg: '#fff3b0', size: 3.4, fontSize: 30, depthTest: true });
  mccBadge.position.set(-244, 8.8, 616);
  g.add(mccBadge);

  // Rotating bamboo waterwheels in animatedGroup
  const waterwheels = [];
  for (const [wx, wy, wz, sp] of [[-198, 2.3, 594, 0.9], [-198, 2.3, 638, -0.8]]) {
    addBox(g, 0.5, 4.4, 0.5, woodMat, wx, 2.2, wz - 0.8);
    addBox(g, 0.5, 4.4, 0.5, woodMat, wx, 2.2, wz + 0.8);
    const wheel = new THREE.Group();
    wheel.position.set(wx, wy, wz);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.14, 6, 16), bambooMat);
    wheel.add(rim);
    for (let i = 0; i < 6; i++) {
      const spk = addBox(wheel, 4.1, 0.16, 0.16, woodMat, 0, 0, 0, { rz: (i * Math.PI) / 6, outline: false });
      spk.castShadow = false;
    }
    animatedGroup.add(wheel);
    waterwheels.push({ mesh: wheel, speed: sp });
  }

  // 2. Bản Cát Cát courtyard, stone wall, timber gate & brocade stalls
  addBox(g, 32, 0.08, 68, crayonMat('#d8d2c6', 711, { border: false }), -174, 0.08, 616, { outline: false });
  addWallSeg(g, -190, 582, -190, 650, 2.4, 1.1, stoneMat, darkSlate);
  addWallSeg(g, -190, 650, -158, 650, 2.4, 1.1, stoneMat, darkSlate);
  addWallSeg(g, -190, 582, -179, 582, 2.4, 1.1, stoneMat, darkSlate);
  addWallSeg(g, -169, 582, -158, 582, 2.4, 1.1, stoneMat, darkSlate);
  addGateArch(g, -174, 582, {
    span: 10, h: 4.8, pillarW: 1.4, pillarMat: woodMat, roofMat: darkSlate, trimMat: pagodaRed,
    signText: 'BẢN CÁT CÁT', signBg: '#ffe8cc', signFg: '#4a2614', style: 'tiled', glowMat: globeMat,
  });
  for (const [sx, sz, col] of [[-182, 604, '#c94338'], [-182, 628, '#2d7a5a'], [-166, 618, '#d98a2b']]) {
    addBox(g, 3.8, 0.9, 2.0, woodMat, sx, 0.55, sz);
    addBox(g, 4.4, 0.3, 2.6, crayonMat(col, 712 + Math.abs(sz)), sx, 2.8, sz, { outline: false });
    addBox(g, 0.22, 2.3, 0.22, woodMat, sx - 1.7, 1.65, sz, { outline: false });
    addBox(g, 0.22, 2.3, 0.22, woodMat, sx + 1.7, 1.65, sz, { outline: false });
  }
  const pineLeaf = crayonMat('#387a4e', 715);
  for (const [px, pz] of [[-184, 590], [-184, 642], [-164, 642]]) {
    addCourtyardTree(g, px, pz, woodMat, pineLeaf, 1.15);
  }

  // 3. Đỉnh Fansipan 3.143m — stepped alpine cliff flanks, walkable grand stairs, mid terrace & summit plaza
  addBox(g, 72, 13.8, 22, darkSlate, -242, 6.9, 721);
  addBox(g, 72, 13.8, 22, darkSlate, -242, 6.9, 775);
  const alpineGrass = crayonMat('#5d9e59', 716, { border: false });
  const alpinePine = crayonMat('#356e48', 717);
  addBox(g, 72.4, 0.8, 22.4, alpineGrass, -242, 13.8, 721, { outline: false });
  addBox(g, 72.4, 0.8, 22.4, alpineGrass, -242, 13.8, 775, { outline: false });
  // Stepped mossy cliff shoulders & alpine pines so the flanks read as layered mountains
  addBox(g, 48, 3.2, 14, stoneMat, -252, 15.6, 718);
  addBox(g, 48, 3.2, 14, stoneMat, -252, 15.6, 778);
  addBox(g, 48.4, 0.7, 14.4, alpineGrass, -252, 17.3, 718, { outline: false });
  addBox(g, 48.4, 0.7, 14.4, alpineGrass, -252, 17.3, 778, { outline: false });
  for (const [px, pz, py] of [
    [-218, 716, 14.2], [-234, 716, 17.5], [-264, 716, 17.5],
    [-218, 780, 14.2], [-234, 780, 17.5], [-264, 780, 17.5],
  ]) {
    addCyl(g, 0.22, 0.34, 2.2, 6, woodMat, px, py + 1.1, pz);
    addCyl(g, 0.14, 1.85, 3.4, 7, alpinePine, px, py + 3.4, pz);
  }
  // Rocky backdrop ridge behind summit
  const peakCone = new THREE.Mesh(new THREE.ConeGeometry(20, 22, 7), stoneMat);
  peakCone.position.set(-274, 11, 748);
  addInkOutline(peakCone, 26);
  g.add(peakCone);

  // Entrance stone gate at x=-176, z=748
  addGateArch(g, -176, 748, {
    span: 14, h: 5.4, pillarW: 1.5, pillarMat: stoneMat, roofMat: darkSlate, trimMat: goldTrim,
    signText: 'ĐỈNH FANSIPAN 3.143M', signBg: '#dcf7e2', signFg: '#144726', rotY: Math.PI / 2,
    style: 'triple', glowMat: globeMat,
  });

  // Grand stairway -> mid station (y=6.5) -> summit (y=14.0)
  addRamp(g, -206, -184, 740, 756, 6.5, 0, 'x', stoneMat);
  addBox(g, 14, 6.5, 24, darkSlate, -213, 3.25, 748);
  addBox(g, 14.2, 0.25, 24.2, crayonMat('#dad4c8', 718), -213, 6.38, 748, { outline: false });
  addRamp(g, -236, -220, 740, 756, 14.0, 6.5, 'x', stoneMat);
  addBox(g, 32, 14.0, 32, darkSlate, -252, 7.0, 748);
  addBox(g, 32.2, 0.3, 32.2, crayonMat('#e6dfd0', 719), -252, 13.86, 748, { outline: false });

  // Stone lantern railings along the grand stairway
  for (const rz of [740.4, 755.6]) {
    for (let x = -204; x <= -186; x += 6) {
      const ly = ((x - -184) / (-206 - -184)) * 6.5;
      addBox(g, 0.6, 1.3, 0.6, stoneMat, x, ly + 0.65, rz);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 5), globeMat);
      orb.position.set(x, ly + 1.45, rz);
      g.add(orb);
    }
  }

  // Summit steel pyramid landmark (Cột Mốc Fansipan 3.143m)
  const inoxMat = crayonMat('#cfd8dc', 720);
  addBox(g, 4.6, 1.2, 4.6, stoneMat, -244, 14.6, 748);
  const pyramid = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.6, 3), inoxMat);
  pyramid.position.set(-244, 17.5, 748);
  addInkOutline(pyramid, 24);
  g.add(pyramid);
  const markerSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.0),
    new THREE.MeshBasicMaterial({ map: signTexture('FANSIPAN 3.143M', '#c9342b', '#ffe14d') }),
  );
  markerSign.position.set(-241.6, 14.8, 748);
  markerSign.rotation.y = Math.PI / 2;
  g.add(markerSign);

  // Vietnam flag mast on summit
  addCyl(g, 0.14, 0.22, 10.5, 6, inoxMat, -252, 19.2, 740, { outline: false });
  addBox(g, 4.2, 2.6, 0.18, pagodaRed, -249.9, 23.0, 740, { outline: false });
  addBox(g, 0.85, 0.85, 0.24, goldTrim, -249.9, 23.0, 740, { outline: false });

  // Chùa Kim Sơn Bảo Thắng (summit highland pagoda)
  addBox(g, 11, 4.2, 9, pagodaRed, -260, 16.1, 756);
  const pagRoof = new THREE.Mesh(new THREE.ConeGeometry(9.2, 3.6, 4), darkSlate);
  pagRoof.position.set(-260, 20.0, 756);
  pagRoof.rotation.y = Math.PI / 4;
  addInkOutline(pagRoof, 24);
  g.add(pagRoof);

  const fpBadge = badgeSprite('⛰️ ĐỈNH FANSIPAN 3.143M', { bg: '#dcf7e2', size: 3.8, fontSize: 32, depthTest: true });
  fpBadge.position.set(-248, 28.5, 748);
  g.add(fpBadge);

  batchStaticMeshes(g);
  staticGroup.add(g);

  // Drifting summit clouds in animatedGroup
  const summitClouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: '#f7fcff', transparent: true, opacity: 0.72, depthWrite: false });
  for (const [cx, cy, cz, sx, ph] of [
    [-254, 15.8, 728, 1.3, 0.0],
    [-232, 16.5, 770, 1.1, 1.7],
    [-268, 20.2, 760, 1.5, 3.1],
    [-218, 13.5, 734, 1.0, 4.5],
  ]) {
    const cl = new THREE.Group();
    const s1 = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), cloudMat);
    const s2 = new THREE.Mesh(new THREE.SphereGeometry(2.0, 8, 6), cloudMat);
    s2.position.set(2.2, -0.3, 0.4);
    const s3 = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 6), cloudMat);
    s3.position.set(-2.1, -0.4, -0.3);
    cl.add(s1, s2, s3);
    cl.scale.set(sx * 1.4, sx * 0.55, sx);
    cl.position.set(cx, cy, cz);
    animatedGroup.add(cl);
    summitClouds.push({ mesh: cl, baseX: cx, baseY: cy, phase: ph });
  }

  return { waterwheels, summitClouds };
}

function buildDaLatHighland(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const creamStone = crayonMat('#efe9dc', 731);
  const railStone = crayonMat('#d4cab8', 732);
  const pinkArch = crayonMat('#f082b8', 733);
  const emeraldGlass = crayonMat('#2eb87e', 748);
  const artichokeRim = crayonMat('#247551', 734);
  const sunflowerGold = crayonMat('#ffd438', 747);
  const sunflowerCore = crayonMat('#6e4020', 735);
  const pineTrunk = crayonMat('#7d5436', 736);
  const pineLeaf = crayonMat('#3b8a5a', 737);
  const ochreMat = crayonMat('#ebb844', 738);
  const tileRed = crayonMat('#b54232', 739);
  const ironDark = crayonMat('#353942', 740);
  const windowGlass = crayonMat('#8fd3ff', 749);
  const globeMat = makeGlowMat('#fff2b3', nightGlowList, 0.35, 1.0);

  // 1. Quảng Trường Lâm Viên (x = -92..-20, z = 598..648)
  addBox(g, 72, 0.09, 50, creamStone, -56, 0.09, 623, { outline: false });
  addWallSeg(g, -92, 598, -92, 648, 1.5, 0.9, railStone, creamStone);
  addWallSeg(g, -20, 598, -20, 648, 1.5, 0.9, railStone, creamStone);
  addWallSeg(g, -92, 598, -62, 598, 1.5, 0.9, railStone, creamStone);
  addWallSeg(g, -50, 598, -20, 598, 1.5, 0.9, railStone, creamStone);
  addWallSeg(g, -92, 648, -62, 648, 1.5, 0.9, railStone, creamStone);
  addWallSeg(g, -50, 648, -20, 648, 1.5, 0.9, railStone, creamStone);
  addGateArch(g, -56, 598, {
    span: 12, h: 4.9, pillarW: 1.4, pillarMat: creamStone, roofMat: pinkArch, trimMat: artichokeRim,
    signText: 'QUẢNG TRƯỜNG LÂM VIÊN', signBg: '#ffe2f1', signFg: '#631840', style: 'modern', glowMat: globeMat,
  });

  // Giant Emerald Artichoke Bud Dome (Nụ Hoa Atisô) at (-76, 616)
  addCyl(g, 8.2, 8.6, 1.2, 12, creamStone, -76, 0.6, 616);
  const bud = new THREE.Mesh(new THREE.SphereGeometry(7.2, 10, 8), emeraldGlass);
  bud.position.set(-76, 6.8, 616);
  bud.scale.set(1.0, 1.38, 1.0);
  addInkOutline(bud, 26);
  g.add(bud);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    addBox(g, 1.15, 10.6, 1.15, artichokeRim, -76 + Math.cos(a) * 6.5, 5.8, 616 + Math.sin(a) * 6.5, { rz: Math.cos(a) * 0.14, rx: -Math.sin(a) * 0.14, outline: true });
  }

  // Giant Wild Sunflower Pavilion (Bông Hoa Dã Quỳ) at (-36, 616) — opaque crayon gold petals
  addCyl(g, 8.2, 8.6, 1.2, 12, creamStone, -36, 0.6, 616);
  const stem = addCyl(g, 4.6, 5.2, 7.2, 10, artichokeRim, -36, 4.2, 616);
  stem.castShadow = true;
  const flowerHead = new THREE.Group();
  flowerHead.position.set(-36, 9.8, 616);
  flowerHead.rotation.x = 0.42;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 1.2, 12), sunflowerCore);
  disc.rotation.x = Math.PI / 2;
  addInkOutline(disc, 24);
  flowerHead.add(disc);
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10;
    addBox(flowerHead, 2.2, 5.0, 0.72, sunflowerGold, Math.cos(a) * 5.1, Math.sin(a) * 5.1, 0, { rz: a - Math.PI / 2, outline: true });
  }
  g.add(flowerHead);

  // Grounded stone-curbed hydrangea flower beds & highland pines
  const hydroA = crayonMat('#7fb8f5', 741, { border: false });
  const hydroB = crayonMat('#d194f0', 742, { border: false });
  for (const [hx, hz, hm] of [[-82, 638, hydroA], [-70, 640, hydroB], [-42, 640, hydroA], [-30, 638, hydroB]]) {
    addBox(g, 6.9, 0.48, 3.1, railStone, hx, 0.34, hz, { outline: true });
    addBox(g, 6.2, 0.65, 2.4, hm, hx, 0.85, hz, { outline: false });
  }
  for (const [px, pz] of [[-84, 604], [-28, 604], [-86, 634], [-26, 634]]) {
    addCyl(g, 0.24, 0.38, 2.8, 6, pineTrunk, px, 1.4, pz);
    addCyl(g, 0.2, 2.0, 3.2, 7, pineLeaf, px, 3.8, pz);
    addCyl(g, 0.14, 1.4, 2.4, 7, pineLeaf, px, 5.6, pz);
  }
  const lvBadge = badgeSprite('🌸 QUẢNG TRƯỜNG LÂM VIÊN', { bg: '#ffe2f1', size: 3.6, fontSize: 30, depthTest: true });
  lvBadge.position.set(-56, 18.2, 616);
  g.add(lvBadge);

  // 2. Ga Đà Lạt 1938 (x = -86..-26, z = 696..760)
  addBox(g, 60, 0.09, 64, crayonMat('#e6dfd0', 743, { border: false }), -56, 0.09, 728, { outline: false });
  addWallSeg(g, -86, 696, -86, 760, 2.0, 0.9, ochreMat, tileRed);
  addWallSeg(g, -26, 696, -26, 760, 2.0, 0.9, ochreMat, tileRed);
  addWallSeg(g, -86, 760, -26, 760, 2.0, 0.9, ochreMat, tileRed);
  addWallSeg(g, -86, 696, -62, 696, 2.0, 0.9, ochreMat, tileRed);
  addWallSeg(g, -50, 696, -26, 696, 2.0, 0.9, ochreMat, tileRed);
  addGateArch(g, -56, 696, {
    span: 12, h: 4.8, pillarW: 1.4, pillarMat: ochreMat, roofMat: tileRed, trimMat: creamStone,
    signText: 'GA ĐÀ LẠT 1938', signBg: '#fff3b0', signFg: '#5e2b14', style: 'tiled', glowMat: globeMat,
  });

  // Main art-deco 3-peaked station building (Langbiang silhouette) with windows, canopy & cornice
  addBox(g, 36, 7.2, 16, ochreMat, -56, 3.6, 721);
  addBox(g, 36.8, 0.55, 16.8, creamStone, -56, 7.1, 721, { outline: false });
  addBox(g, 36.6, 0.9, 16.6, railStone, -56, 0.45, 721, { outline: false });
  for (const sz of [712.85, 729.15]) {
    addBox(g, 11.2, 0.55, 2.4, tileRed, -56, 4.1, sz + (sz > 721 ? 1.1 : -1.1));
    for (const wx of [-68, -62, -50, -44]) {
      addBox(g, 3.2, 3.6, 0.25, windowGlass, wx, 4.0, sz, { outline: true });
    }
    addBox(g, 4.6, 3.4, 0.28, pineTrunk, -56, 1.9, sz, { outline: true });
  }
  for (const px of [-66, -56, -46]) {
    const gable = new THREE.Mesh(new THREE.ConeGeometry(6.8, px === -56 ? 8.2 : 6.4, 4), tileRed);
    gable.position.set(px, px === -56 ? 11.2 : 10.3, 721);
    gable.rotation.y = Math.PI / 4;
    addInkOutline(gable, 24);
    g.add(gable);
  }
  const dialMat = new THREE.MeshBasicMaterial({ color: '#fff8dc' });
  const roseClock = new THREE.Mesh(new THREE.CircleGeometry(1.75, 16), dialMat);
  roseClock.position.set(-56, 5.65, 712.7);
  roseClock.rotation.y = Math.PI;
  g.add(roseClock);
  const frontClock = new THREE.Mesh(new THREE.CircleGeometry(1.75, 16), dialMat);
  frontClock.position.set(-56, 5.65, 729.3);
  g.add(frontClock);

  // Railway tracks + wooden sleepers along z = 748
  addBox(g, 48, 0.14, 0.25, ironDark, -56, 0.18, 746.4, { outline: false });
  addBox(g, 48, 0.14, 0.25, ironDark, -56, 0.18, 749.6, { outline: false });
  for (let tx = -78; tx <= -34; tx += 2.6) {
    addBox(g, 0.5, 0.12, 4.4, pineTrunk, tx, 0.14, 748, { outline: false });
  }

  // Vintage steam locomotive + wooden passenger car ("ĐÀ LẠT EXPRESS") with windows
  addBox(g, 14, 1.4, 5.2, ironDark, -67, 1.0, 748);
  addCyl(g, 1.5, 1.5, 8.2, 10, ironDark, -68.5, 2.8, 748, { rz: Math.PI / 2 });
  addCyl(g, 0.45, 0.35, 1.6, 8, ironDark, -71.5, 4.6, 748, { outline: false });
  addBox(g, 4.2, 3.2, 4.8, crayonMat('#b53328', 744), -62.5, 3.2, 748);
  addBox(g, 18, 3.4, 4.8, crayonMat('#a86b3a', 745), -46, 2.9, 748);
  addBox(g, 18.6, 0.55, 5.4, tileRed, -46, 4.85, 748);
  for (const cz of [745.5, 750.5]) {
    for (const wx of [-52, -48, -44, -40]) {
      addBox(g, 2.2, 1.3, 0.2, windowGlass, wx, 3.4, cz, { outline: false });
    }
  }
  for (const wx of [-72, -68, -64, -52, -46, -40]) {
    addCyl(g, 0.65, 0.65, 0.35, 8, crayonMat('#f0c430', 746), wx, 0.72, 745.4, { rx: Math.PI / 2, outline: false });
    addCyl(g, 0.65, 0.65, 0.35, 8, crayonMat('#f0c430', 746), wx, 0.72, 750.6, { rx: Math.PI / 2, outline: false });
  }

  const dlBadge = badgeSprite('🚂 GA ĐÀ LẠT 1938', { bg: '#fff3b0', size: 3.4, fontSize: 30, depthTest: true });
  dlBadge.position.set(-56, 17.5, 721);
  g.add(dlBadge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

function buildMekongFloatingMarket(staticGroup, animatedGroup, nightGlowList) {
  const g = new THREE.Group();
  const riverMat = new THREE.MeshToonMaterial({ map: crayonTexture('#3c9e9a', 751, { border: false, repeat: 10 }) });
  const swampDuckweed = new THREE.MeshToonMaterial({ map: crayonTexture('#2d9164', 752, { border: false, repeat: 12 }) });
  const timberMat = crayonMat('#9e6b3d', 753);
  const bambooMat = crayonMat('#d4a65a', 754);
  const bridgeWhite = crayonMat('#fbf7ec', 755);
  const lotusPink = crayonMat('#ff7eb6', 763);
  const goldMat = crayonMat('#f2c43a', 756);
  const cajeputTrunk = crayonMat('#c8b69a', 757);
  const cajeputLeaf = crayonMat('#2d8c52', 758);
  const globeMat = makeGlowMat('#ffe4a0', nightGlowList, 0.35, 1.0);

  // 1. Sông Hậu — Chợ Nổi Cái Răng (x = 20..92, z = 588..648)
  const river = new THREE.Mesh(new THREE.PlaneGeometry(72, 60), riverMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(56, 0.055, 618);
  g.add(river);

  // Bến Ninh Kiều timber wharf (24..88, 578..590)
  addBox(g, 64, 0.35, 12, timberMat, 56, 0.175, 584);
  addGateArch(g, 56, 576, {
    span: 12, h: 4.9, pillarW: 1.4, pillarMat: timberMat, roofMat: goldMat, trimMat: crayonMat('#2e8b57', 759),
    signText: 'CHỢ NỔI CÁI RĂNG', signBg: '#d9fae4', signFg: '#0e4f28', style: 'tiled', glowMat: globeMat,
  });

  // Cầu Đi Bộ Cần Thơ (arched pedestrian bridge across Sông Hậu) with bright opaque lotus arches
  addRamp(g, 52, 60, 588, 604, 0.35, 2.4, 'z', bridgeWhite);
  addBox(g, 8, 0.42, 28, bridgeWhite, 56, 2.19, 618);
  addRamp(g, 52, 60, 632, 648, 2.4, 0.1, 'z', bridgeWhite);
  for (const rz of [608, 628]) {
    addBox(g, 0.55, 4.4, 0.55, bridgeWhite, 52.3, 4.3, rz, { outline: true });
    addBox(g, 0.55, 4.4, 0.55, bridgeWhite, 59.7, 4.3, rz, { outline: true });
    const lotusArch = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.3, 6, 16, Math.PI), lotusPink);
    lotusArch.position.set(56, 6.2, rz);
    addInkOutline(lotusArch, 24);
    g.add(lotusArch);
  }
  const mkBadge = badgeSprite('🛶 CHỢ NỔI CÁI RĂNG', { bg: '#d9fae4', size: 3.6, fontSize: 30, depthTest: true });
  mkBadge.position.set(56, 12.6, 618);
  g.add(mkBadge);

  // 2. Rừng Tràm Trà Sư (emerald duckweed wetland x = 20..92, z = 700..768) with wooden shore curb
  const canal = new THREE.Mesh(new THREE.PlaneGeometry(72, 68), swampDuckweed);
  canal.rotation.x = -Math.PI / 2;
  canal.position.set(56, 0.055, 734);
  g.add(canal);
  addBox(g, 73.2, 0.32, 0.9, timberMat, 56, 0.16, 700, { outline: false });
  addBox(g, 73.2, 0.32, 0.9, timberMat, 56, 0.16, 768, { outline: false });
  addBox(g, 0.9, 0.32, 68.8, timberMat, 20, 0.16, 734, { outline: false });
  addBox(g, 0.9, 0.32, 68.8, timberMat, 92, 0.16, 734, { outline: false });

  addGateArch(g, 56, 694, {
    span: 12, h: 4.6, pillarW: 1.3, pillarMat: timberMat, roofMat: cajeputLeaf, trimMat: bambooMat,
    signText: 'RỪNG TRÀM TRÀ SƯ', signBg: '#d9fae4', signFg: '#0e4f28', style: 'tiled', glowMat: globeMat,
  });

  // Walkable bamboo boardwalk & watchtower deck (matches traSuDecks)
  addBox(g, 12, 0.65, 28, bambooMat, 56, 0.325, 712);
  addBox(g, 24, 0.65, 20, bambooMat, 56, 0.325, 734);
  addBox(g, 12, 0.65, 28, bambooMat, 56, 0.325, 756);
  // Handrails on outer bamboo walkway edges
  for (const rx of [50.3, 61.7]) {
    addBox(g, 0.3, 0.9, 27, timberMat, rx, 1.05, 712, { outline: false });
    addBox(g, 0.3, 0.9, 27, timberMat, rx, 1.05, 756, { outline: false });
  }
  // Wooden watchtower on west side of central deck (keeps walkway open!)
  for (const [tx, tz] of [[45.5, 726], [49.5, 726], [45.5, 732], [49.5, 732]]) {
    addBox(g, 0.45, 7.6, 0.45, timberMat, tx, 4.1, tz);
  }
  addBox(g, 5.6, 0.4, 7.4, bambooMat, 47.5, 7.8, 729);
  for (const [rx, rz, rw, rd] of [[47.5, 725.5, 5.4, 0.28], [47.5, 732.5, 5.4, 0.28], [44.9, 729, 0.28, 7.2], [50.1, 729, 0.28, 7.2]]) {
    addBox(g, rw, 0.85, rd, timberMat, rx, 8.4, rz, { outline: false });
  }
  addBox(g, 6.2, 0.6, 8.0, cajeputLeaf, 47.5, 9.8, 729);
  addBox(g, 4.2, 0.8, 5.6, cajeputLeaf, 47.5, 10.5, 729);
  addBox(g, 2.0, 0.7, 3.0, goldMat, 47.5, 11.2, 729, { outline: false });

  // Cajeput trees & floating lotus flowers
  for (const [tx, tz] of [
    [28, 712], [36, 726], [28, 746], [38, 758],
    [82, 712], [74, 728], [84, 748], [76, 760],
  ]) {
    addCourtyardTree(g, tx, tz, cajeputTrunk, cajeputLeaf, 1.25);
  }
  for (const [lx, lz] of [[34, 710], [42, 744], [72, 714], [78, 744]]) {
    const lt = new THREE.Mesh(new THREE.SphereGeometry(0.68, 7, 5), lotusPink);
    lt.position.set(lx, 0.35, lz);
    g.add(lt);
  }
  const tsBadge = badgeSprite('🌿 RỪNG TRÀM TRÀ SƯ', { bg: '#d9fae4', size: 3.4, fontSize: 30, depthTest: true });
  tsBadge.position.set(56, 13.0, 734);
  g.add(tsBadge);

  batchStaticMeshes(g);
  staticGroup.add(g);

  // 8 bobbing wooden sampans with fruit piles & bamboo cây bẹo poles (animatedGroup)
  const sampanBoats = [];
  for (const sb of VIETNAM_SAMPAN_BOATS) {
    const boat = new THREE.Group();
    addBox(boat, 2.4, 0.72, 6.2, timberMat, 0, 0.36, 0);
    addBox(boat, 2.1, 0.25, 2.2, crayonMat(sb.awning, 760), 0, 1.55, -0.8, { outline: false });
    // Fruit mound
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.95, 7, 5), crayonMat(sb.fruit, 761));
    mound.position.set(0, 0.85, 1.35);
    mound.scale.set(1.0, 0.65, 1.25);
    boat.add(mound);
    // Tall bamboo cây bẹo pole with sample fruit hanging at top
    addCyl(boat, 0.08, 0.1, 3.8, 5, bambooMat, 0.55, 2.3, 1.8, { rz: -0.18, outline: false });
    const hang = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 5), crayonMat(sb.pole, 762));
    hang.position.set(0.9, 3.9, 1.8);
    boat.add(hang);

    boat.position.set(sb.x, 0.08, sb.z);
    boat.rotation.y = sb.yaw;
    animatedGroup.add(boat);
    sampanBoats.push({ mesh: boat, baseY: 0.08, phase: sb.x * 0.23 + sb.z * 0.07 });
  }
  return sampanBoats;
}

function buildPhuQuocKissBridge(staticGroup, nightGlowList) {
  const g = new THREE.Group();
  const coralDeck = crayonMat('#f0825a', 771);
  const sunsetGold = crayonMat('#ffcf66', 772);
  const brickRed = crayonMat('#b84432', 773);
  const medCream = crayonMat('#f5e8cf', 774);
  const sandGold = crayonMat('#ffe599', 775);
  const sandWhite = crayonMat('#fff3d4', 776);
  const teakWood = crayonMat('#9a6235', 777);
  const palmLeaf = crayonMat('#48b550', 778);
  const dialCream = new THREE.MeshBasicMaterial({ color: '#fff8dc' });
  const dialInk = crayonMat('#26221f', 783);
  const globeMat = makeGlowMat('#ffe9a3', nightGlowList, 0.35, 1.0);
  const beaconMat = makeGlowMat('#fff7c2', nightGlowList, 0.65, 1.0);

  // 1. Cầu Hôn (Kiss Bridge) — sweeping coral & gold deck over open sea (198..264, 620..632)
  addRamp(g, 198, 214, 620, 632, 0.1, 5.2, 'x', coralDeck);
  addBox(g, 34, 0.5, 12, coralDeck, 231, 4.95, 626);
  addRamp(g, 248, 264, 620, 632, 5.2, 0.1, 'x', coralDeck);
  for (const rz of [620.4, 631.6]) {
    addBox(g, 34.2, 0.9, 0.42, sunsetGold, 231, 5.65, rz);
    addRamp(g, 198, 214, rz - 0.2, rz + 0.2, 1.0, 6.1, 'x', sunsetGold, true, 1.05);
    addRamp(g, 248, 264, rz - 0.2, rz + 0.2, 6.1, 1.0, 'x', sunsetGold, true, 1.05);
    // Decorative twin arch tips meeting over sea center
    addBox(g, 0.6, 3.8, 0.6, sunsetGold, 231, 7.1, rz, { outline: true });
    const tipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 6), sunsetGold);
    tipOrb.position.set(231, 9.3, rz);
    g.add(tipOrb);
  }
  addGateArch(g, 194, 626, {
    span: 14, h: 5.2, pillarW: 1.5, pillarMat: brickRed, roofMat: sunsetGold, trimMat: medCream,
    signText: 'CẦU HÔN PHÚ QUỐC', signBg: '#ffe6da', signFg: '#6b240c', rotY: Math.PI / 2,
    style: 'modern', glowMat: globeMat,
  });
  addGateArch(g, 266, 626, {
    span: 14, h: 5.0, pillarW: 1.4, pillarMat: medCream, roofMat: brickRed, trimMat: sunsetGold,
    signText: 'THỊ TRẤN HOÀNG HÔN', signBg: '#ffe6da', signFg: '#6b240c', rotY: Math.PI / 2,
    style: 'modern', glowMat: globeMat,
  });
  const kbBadge = badgeSprite('🌅 CẦU HÔN PHÚ QUỐC', { bg: '#ffe6da', size: 3.6, fontSize: 30, depthTest: true });
  kbBadge.position.set(231, 12.2, 626);
  g.add(kbBadge);

  // 2. Đảo Ngọc Phú Quốc — Sunset Town (260..358, 586..668)
  const PQ = VIETNAM_WORLD_BOXES.phuQuocIsland;
  addBox(g, PQ.maxX - PQ.minX, 0.5, PQ.maxZ - PQ.minZ, sandGold, (PQ.minX + PQ.maxX) * 0.5, 0.02, (PQ.minZ + PQ.maxZ) * 0.5);
  addBox(g, PQ.maxX - PQ.minX - 12, 0.16, PQ.maxZ - PQ.minZ - 12, crayonMat('#f2d6b6', 779, { border: false }), (PQ.minX + PQ.maxX) * 0.5, 0.29, (PQ.minZ + PQ.maxZ) * 0.5, { outline: false });

  // Red-brick Sunset Town Clock Tower (324, 604, matches pq-clock-tower) with crisp opaque dials
  addBox(g, 10, 2.4, 10, medCream, 324, 1.2, 604);
  addBox(g, 8.2, 20.5, 8.2, brickRed, 324, 12.6, 604);
  addBox(g, 8.6, 4.6, 8.6, medCream, 324, 24.4, 604);
  const clockSpire = new THREE.Mesh(new THREE.ConeGeometry(5.6, 5.2, 4), sunsetGold);
  clockSpire.position.set(324, 29.2, 604);
  clockSpire.rotation.y = Math.PI / 4;
  addInkOutline(clockSpire, 24);
  g.add(clockSpire);
  for (const [cx, cz, ry, nx, nz] of [
    [324, 608.22, 0, 0, 1],
    [324, 599.78, Math.PI, 0, -1],
    [328.22, 604, Math.PI / 2, 1, 0],
    [319.78, 604, -Math.PI / 2, -1, 0],
  ]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.9, 14), dialCream);
    face.position.set(cx, 20.2, cz);
    face.rotation.y = ry;
    g.add(face);
    addBox(g, 0.22, 1.2, 0.12, dialInk, cx + nx * 0.06, 20.65, cz + nz * 0.06, { ry, outline: false });
    addBox(g, 0.95, 0.22, 0.12, dialInk, cx + nx * 0.06 + nz * 0.35, 20.2, cz + nz * 0.06 - nx * 0.35, { ry, outline: false });
  }
  const pqBadge = badgeSprite('🕰️ THÁP ĐỒNG HỒ PHÚ QUỐC', { bg: '#ffe6da', size: 3.4, fontSize: 30, depthTest: true });
  pqBadge.position.set(324, 34.5, 604);
  g.add(pqBadge);

  // 3. Cầu Gỗ Bãi Sao (300..314, 664..702)
  addRamp(g, 300, 314, 664, 676, 0.25, 2.4, 'z', teakWood);
  addBox(g, 14, 0.4, 14, teakWood, 307, 2.2, 683);
  addRamp(g, 300, 314, 690, 702, 2.4, 0.25, 'z', teakWood);

  // 4. Đảo Bãi Sao & Miếu Dinh Cậu (264..354, 698..774)
  const BS = VIETNAM_WORLD_BOXES.baiSaoIsland;
  addBox(g, BS.maxX - BS.minX, 0.5, BS.maxZ - BS.minZ, sandWhite, (BS.minX + BS.maxX) * 0.5, 0.02, (BS.minZ + BS.maxZ) * 0.5);
  addBox(g, BS.maxX - BS.minX - 16, 0.16, BS.maxZ - BS.minZ - 16, crayonMat('#8ad67a', 780, { border: false }), (BS.minX + BS.maxX) * 0.5, 0.29, (BS.minZ + BS.maxZ) * 0.5, { outline: false });

  // Cầu Tàu Phú Quốc (292..320, 772..786)
  const PD = VIETNAM_WORLD_BOXES.phuQuocDock;
  addBox(g, PD.maxX - PD.minX, 0.5, PD.maxZ - PD.minZ, teakWood, (PD.minX + PD.maxX) * 0.5, 0.22, (PD.minZ + PD.maxZ) * 0.5);

  // Miếu Dinh Cậu coastal rock shrine + red-white lighthouse (326, 748, matches dinh-cau-shrine)
  addCyl(g, 8.2, 10.2, 3.6, 8, crayonMat('#7d776e', 781), 327, 1.8, 748);
  addBox(g, 7.6, 4.2, 6.4, crayonMat('#f5d08a', 782), 324, 5.6, 748);
  const shrineRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.8, 4), brickRed);
  shrineRoof.position.set(324, 9.0, 748);
  shrineRoof.rotation.y = Math.PI / 4;
  addInkOutline(shrineRoof, 24);
  g.add(shrineRoof);
  // Lighthouse beside shrine
  addCyl(g, 1.5, 2.1, 8.5, 10, medCream, 333, 7.8, 748);
  addCyl(g, 1.62, 1.85, 2.2, 10, brickRed, 333, 8.2, 748, { outline: false });
  const lhLight = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 6), beaconMat);
  lhLight.position.set(333, 12.8, 748);
  g.add(lhLight);

  // Coconut palms around Sunset Town & Bai Sao
  for (const [tx, tz] of [
    [270, 650], [346, 616], [344, 656], [274, 712], [338, 716], [342, 762], [274, 762],
  ]) {
    addCourtyardTree(g, tx, tz, teakWood, palmLeaf, 1.25, 'palm');
  }
  const dcBadge = badgeSprite('🏝️ BÃI SAO & MIẾU DINH CẬU', { bg: '#fff3d4', size: 3.4, fontSize: 30, depthTest: true });
  dcBadge.position.set(327, 16.5, 748);
  g.add(dcBadge);

  batchStaticMeshes(g);
  staticGroup.add(g);
}

/** Dựng toàn bộ 18 địa danh Việt Nam. Tách staticGroup (đóng băng + gộp) và animatedGroup (dập dềnh). */
export function buildVietnamWorld3D(nightGlowList = null) {
  const staticGroup = new THREE.Group();
  staticGroup.name = 'vietnam-landmarks-static';
  const animatedGroup = new THREE.Group();
  animatedGroup.name = 'vietnam-landmarks-anim';

  buildHoanKiem(staticGroup, nightGlowList);
  buildOnePillarPagoda(staticGroup, nightGlowList);
  buildKhueVanCac(staticGroup, nightGlowList);
  buildNgoMonHue(staticGroup, nightGlowList);
  const floatingLanterns = buildHoiAnBridge(staticGroup, animatedGroup, nightGlowList);
  buildBenThanhMarket(staticGroup, nightGlowList);
  buildLandmark81(staticGroup, nightGlowList);
  buildNotreDameSaigon(staticGroup, nightGlowList);
  buildBitexcoTower(staticGroup, nightGlowList);
  const junkBoats = buildGoldenBridgeAndHaLong(staticGroup, animatedGroup, nightGlowList);
  const { waterwheels, summitClouds } = buildSaPaFansipan(staticGroup, animatedGroup, nightGlowList);
  buildDaLatHighland(staticGroup, nightGlowList);
  const sampanBoats = buildMekongFloatingMarket(staticGroup, animatedGroup, nightGlowList);
  buildPhuQuocKissBridge(staticGroup, nightGlowList);

  return { staticGroup, animatedGroup, junkBoats, floatingLanterns, sampanBoats, waterwheels, summitClouds };
}
