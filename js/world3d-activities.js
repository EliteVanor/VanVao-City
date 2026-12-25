// Hệ thống hoạt động 3D phong cách bút sáp tại Thành Phố Mèowami:
// Điểm câu cá + cần câu/phao/biểu tượng ❗, 18 bướm & đom đóm phát sáng ban đêm,
// 4 vòng đón công trình ngắm cảnh + Khinh Khí Cầu sọc màu, Bóng Bay Quà Tặng,
// Thú Cưng Bút Sáp đồng hành (Mèo/Cún/Vịt/Ếch/Heo) & Trạm Pháo Hoa Bãi Biển.

import * as THREE from '../vendor/three.module.min.js';
import { batchStaticMeshes } from './world3d-batch.js?v=121';
import {
  INK_HEX,
  crayonMat,
  addInkOutline,
  badgeSprite,
} from './world3d-art.js?v=121';
import {
  FISHING_SPOTS,
  SCENIC_RIDES,
  FIREWORK_STAND_POS,
  PET_CATALOG,
  spawnCritters,
  stepCritters,
  computeRidePose,
  stepPetFollow,
} from './world3d-activities-logic.js?v=121';

const FISHING_SURFACE_Y = {
  'pier-east': { dockY: 0.45, waterY: 0.04 },
  'beach-north': { dockY: 0.04, waterY: 0.04 },
  'island-south': { dockY: 0.27, waterY: 0.04 },
  'port-dock': { dockY: 0.52, waterY: 0.04 },
  'park-fountain': { dockY: 0.04, waterY: 0.72 },
  'swamp-dock': { dockY: 0.38, waterY: 0.05 },
};

const RIDE_RING_Y = {
  ferris: 0.48,
  coaster: 0.48,
  observatory: 2.46,
  hot_balloon: 0.06,
};

const FIREWORK_PALETTE = [
  '#ff4fd8',
  '#ffe14d',
  '#4df5ff',
  '#7cff6b',
  '#ff944d',
  '#b892ff',
  '#ff7eb6',
];

function createResourceTracker() {
  const geos = new Set();
  const mats = new Set();
  return {
    trackGeo(g) {
      if (g && !g.userData?.shared) geos.add(g);
      return g;
    },
    trackMat(m) {
      if (m && !m.userData?.shared) mats.add(m);
      return m;
    },
    disposeAll() {
      for (const g of geos) g.dispose();
      for (const m of mats) {
        if (m.map && !m.map.userData?.shared) m.map.dispose();
        m.dispose();
      }
      geos.clear();
      mats.clear();
    },
  };
}

function makeBox(w, h, d, color, seed, tracker, outline = true) {
  const geo = tracker.trackGeo(new THREE.BoxGeometry(w, h, d));
  const mesh = new THREE.Mesh(geo, crayonMat(color, seed));
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return outline ? addInkOutline(mesh) : mesh;
}

function makeCyl(rt, rb, h, segs, color, seed, tracker, outline = true) {
  const geo = tracker.trackGeo(new THREE.CylinderGeometry(rt, rb, h, segs));
  const mesh = new THREE.Mesh(geo, crayonMat(color, seed));
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return outline ? addInkOutline(mesh, 35) : mesh;
}

function disposeGroupResources(obj) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.geometry && !child.geometry.userData?.shared) {
      child.geometry.dispose();
    }
    const list = Array.isArray(child.material)
      ? child.material
      : child.material
        ? [child.material]
        : [];
    for (const m of list) {
      if (!m || m.userData?.shared) continue;
      if (m.map && !m.map.userData?.shared) m.map.dispose();
      m.dispose();
    }
  });
}

/**
 * Tạo mô hình Thú Cưng Bút Sáp 3D ngộ nghĩnh ('cat' | 'dog' | 'duck' | 'frog' | 'pig' | 'none').
 */
export function buildPetCompanion3D(petId = 'cat') {
  const root = new THREE.Group();
  root.userData.petId = petId;
  if (!petId || petId === 'none') {
    root.visible = false;
    return root;
  }

  const tracker = createResourceTracker();
  const body = new THREE.Group();
  root.add(body);

  const validIds = new Set(PET_CATALOG.map((p) => p.id));
  const kind = validIds.has(petId) ? petId : 'cat';

  const inkMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: INK_HEX }));
  const whiteMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const eyeGeo = tracker.trackGeo(new THREE.BoxGeometry(0.08, 0.1, 0.06));
  const legGeo = tracker.trackGeo(new THREE.BoxGeometry(0.14, 0.24, 0.14));

  const addEyes = (head, zFront, yPos = 0.04, xSpread = 0.15) => {
    for (const sx of [-xSpread, xSpread]) {
      const eye = new THREE.Mesh(eyeGeo, inkMat);
      eye.position.set(sx, yPos, zFront);
      head.add(eye);
    }
  };

  let tail = null;
  let wingL = null;
  let wingR = null;
  let earL = null;
  let earR = null;
  const legs = [];

  if (kind === 'duck') {
    const torso = makeBox(0.56, 0.44, 0.66, '#ffe14d', 1, tracker);
    torso.position.set(0, 0.36, 0);
    const belly = makeBox(0.42, 0.22, 0.48, '#fff7b2', 2, tracker, false);
    belly.position.set(0, 0.28, 0.05);
    const head = makeBox(0.42, 0.38, 0.42, '#ffe14d', 3, tracker);
    head.position.set(0, 0.72, 0.18);
    addEyes(head, 0.22, 0.04, 0.12);

    const bill = makeBox(0.28, 0.1, 0.22, '#ff8c3a', 4, tracker);
    bill.position.set(0, -0.05, 0.28);
    head.add(bill);

    const wGeo = tracker.trackGeo(new THREE.BoxGeometry(0.1, 0.24, 0.38));
    wingL = new THREE.Mesh(wGeo, crayonMat('#ffd13b', 2));
    wingL.position.set(-0.32, 0.4, 0);
    addInkOutline(wingL);
    wingR = new THREE.Mesh(wGeo, crayonMat('#ffd13b', 3));
    wingR.position.set(0.32, 0.4, 0);
    addInkOutline(wingR);

    tail = makeBox(0.18, 0.16, 0.2, '#ffe14d', 5, tracker);
    tail.position.set(0, 0.48, -0.36);
    tail.rotation.x = 0.55;

    for (const sx of [-0.14, 0.14]) {
      const foot = makeBox(0.16, 0.1, 0.24, '#ff8c3a', 1, tracker);
      foot.position.set(sx, 0.07, 0.04);
      body.add(foot);
      legs.push(foot);
    }
    body.add(torso, belly, head, wingL, wingR, tail);
  } else if (kind === 'frog') {
    const torso = makeBox(0.62, 0.34, 0.62, '#6dd56b', 1, tracker);
    torso.position.set(0, 0.28, 0);
    const belly = makeBox(0.48, 0.2, 0.48, '#e2ffd9', 2, tracker, false);
    belly.position.set(0, 0.22, 0.06);
    const head = makeBox(0.56, 0.28, 0.48, '#6dd56b', 3, tracker);
    head.position.set(0, 0.52, 0.12);

    for (const sx of [-0.17, 0.17]) {
      const eyeBall = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(0.18, 0.18, 0.18)),
        whiteMat,
      );
      eyeBall.position.set(sx, 0.18, 0.1);
      addInkOutline(eyeBall);
      const pupil = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(0.08, 0.1, 0.06)),
        inkMat,
      );
      pupil.position.set(0, 0, 0.08);
      eyeBall.add(pupil);
      head.add(eyeBall);
    }

    const cheekL = makeBox(0.12, 0.08, 0.06, '#ff9ebb', 1, tracker, false);
    cheekL.position.set(-0.22, -0.02, 0.23);
    const cheekR = makeBox(0.12, 0.08, 0.06, '#ff9ebb', 2, tracker, false);
    cheekR.position.set(0.22, -0.02, 0.23);
    head.add(cheekL, cheekR);

    for (const [lx, lz] of [[-0.22, 0.2], [0.22, 0.2], [-0.26, -0.18], [0.26, -0.18]]) {
      const leg = new THREE.Mesh(legGeo, crayonMat('#55ba53', 2));
      leg.position.set(lx, 0.12, lz);
      addInkOutline(leg);
      body.add(leg);
      legs.push(leg);
    }
    body.add(torso, belly, head);
  } else if (kind === 'pig') {
    const torso = makeBox(0.62, 0.46, 0.78, '#ff9ebb', 1, tracker);
    torso.position.set(0, 0.38, 0);
    const head = makeBox(0.54, 0.48, 0.48, '#ff9ebb', 2, tracker);
    head.position.set(0, 0.64, 0.34);
    addEyes(head, 0.25, 0.06, 0.15);

    const snout = makeBox(0.28, 0.18, 0.14, '#ff6fb5', 3, tracker);
    snout.position.set(0, -0.06, 0.28);
    for (const sx of [-0.06, 0.06]) {
      const nos = new THREE.Mesh(
        tracker.trackGeo(new THREE.BoxGeometry(0.05, 0.07, 0.04)),
        inkMat,
      );
      nos.position.set(sx, 0, 0.07);
      snout.add(nos);
    }
    head.add(snout);

    earL = makeBox(0.16, 0.18, 0.08, '#ff7eb6', 4, tracker);
    earL.position.set(-0.22, 0.24, 0.06);
    earL.rotation.z = 0.35;
    earR = makeBox(0.16, 0.18, 0.08, '#ff7eb6', 5, tracker);
    earR.position.set(0.22, 0.24, 0.06);
    earR.rotation.z = -0.35;
    head.add(earL, earR);

    tail = makeBox(0.12, 0.14, 0.16, '#ff6fb5', 1, tracker);
    tail.position.set(0, 0.46, -0.44);
    tail.rotation.z = 0.6;

    for (const [lx, lz] of [[-0.18, 0.22], [0.18, 0.22], [-0.18, -0.24], [0.18, -0.24]]) {
      const leg = new THREE.Mesh(legGeo, crayonMat('#ff7eb6', 2));
      leg.position.set(lx, 0.12, lz);
      addInkOutline(leg);
      body.add(leg);
      legs.push(leg);
    }
    body.add(torso, head, tail);
  } else if (kind === 'dog') {
    const torso = makeBox(0.54, 0.44, 0.8, '#b57b45', 1, tracker);
    torso.position.set(0, 0.38, 0);
    const collar = makeBox(0.56, 0.1, 0.18, '#ff5d73', 2, tracker);
    collar.position.set(0, 0.5, 0.32);
    const tag = makeBox(0.12, 0.12, 0.06, '#ffe14d', 3, tracker);
    tag.position.set(0, 0.42, 0.43);

    const head = makeBox(0.48, 0.44, 0.46, '#c78c52', 4, tracker);
    head.position.set(0, 0.68, 0.36);
    addEyes(head, 0.24, 0.06, 0.14);

    const muzzle = makeBox(0.26, 0.18, 0.18, '#ffe6c7', 5, tracker);
    muzzle.position.set(0, -0.08, 0.27);
    const nose = new THREE.Mesh(
      tracker.trackGeo(new THREE.BoxGeometry(0.1, 0.08, 0.06)),
      inkMat,
    );
    nose.position.set(0, 0.05, 0.08);
    muzzle.add(nose);
    head.add(muzzle);

    earL = makeBox(0.12, 0.28, 0.16, '#7a4b24', 1, tracker);
    earL.position.set(-0.27, 0.06, 0);
    earL.rotation.z = 0.2;
    earR = makeBox(0.12, 0.28, 0.16, '#7a4b24', 2, tracker);
    earR.position.set(0.27, 0.06, 0);
    earR.rotation.z = -0.2;
    head.add(earL, earR);

    tail = makeBox(0.11, 0.12, 0.36, '#b57b45', 3, tracker);
    tail.position.set(0, 0.56, -0.46);
    tail.rotation.x = 0.7;

    for (const [lx, lz] of [[-0.17, 0.24], [0.17, 0.24], [-0.17, -0.24], [0.17, -0.24]]) {
      const leg = new THREE.Mesh(legGeo, crayonMat('#a36b38', 1));
      leg.position.set(lx, 0.12, lz);
      addInkOutline(leg);
      body.add(leg);
      legs.push(leg);
    }
    body.add(torso, collar, tag, head, tail);
  } else {
    // 'cat' — Mèo Cam
    const torso = makeBox(0.5, 0.42, 0.76, '#ff9f43', 1, tracker);
    torso.position.set(0, 0.36, 0);
    const tummy = makeBox(0.36, 0.24, 0.5, '#fff2d6', 2, tracker, false);
    tummy.position.set(0, 0.28, 0.06);

    const head = makeBox(0.5, 0.44, 0.44, '#ff9f43', 3, tracker);
    head.position.set(0, 0.66, 0.32);
    addEyes(head, 0.23, 0.04, 0.14);

    const nose = makeBox(0.1, 0.07, 0.06, '#ff7eb6', 4, tracker, false);
    nose.position.set(0, -0.05, 0.23);
    head.add(nose);

    const earGeo = tracker.trackGeo(new THREE.ConeGeometry(0.11, 0.22, 4));
    for (const sx of [-0.16, 0.16]) {
      const ear = new THREE.Mesh(earGeo, crayonMat('#ff9f43', 2));
      ear.position.set(sx, 0.31, 0.02);
      ear.rotation.y = Math.PI / 4;
      addInkOutline(ear, 30);
      head.add(ear);
    }

    tail = makeBox(0.1, 0.44, 0.1, '#ff851b', 5, tracker);
    tail.position.set(0, 0.56, -0.44);
    tail.rotation.x = -0.48;

    for (const [lx, lz] of [[-0.15, 0.22], [0.15, 0.22], [-0.15, -0.22], [0.15, -0.22]]) {
      const leg = new THREE.Mesh(legGeo, crayonMat('#ffe6c7', 1));
      leg.position.set(lx, 0.12, lz);
      addInkOutline(leg);
      body.add(leg);
      legs.push(leg);
    }
    body.add(torso, tummy, head, tail);
  }

  // V_116: what never moves by itself is one mesh (a cat was 13 draws). The second pass takes the head, free of its nose and ears now.
  const moving = new Set([tail, wingL, wingR, earL, earR, ...legs]);
  for (let i = 0; i < 2; i++) {
    const added = [];
    batchStaticMeshes(body, { skip: moving, oneShadow: true, added });
    for (const o of added) tracker.trackGeo(o.geometry);
  }

  root.userData.body = body;
  root.userData.tail = tail;
  root.userData.wingL = wingL;
  root.userData.wingR = wingR;
  root.userData.earL = earL;
  root.userData.earR = earR;
  root.userData.legs = legs;
  root.userData.disposeOwned = () => tracker.disposeAll();
  return root;
}

/**
 * Tạo mô hình Bóng Bay Quà Tặng sặc sỡ mang hộp quà bên dưới.
 */
export function buildPresentBalloon3D(color = '#ff4fd8', giftColor = '#ffe14d') {
  const g = new THREE.Group();
  const tracker = createResourceTracker();

  const balloon = new THREE.Mesh(
    tracker.trackGeo(new THREE.SphereGeometry(1.15, 14, 10)),
    crayonMat(color, 7),
  );
  balloon.scale.set(0.95, 1.15, 0.95);
  balloon.position.y = 1.45;
  addInkOutline(balloon, 35);

  const band = new THREE.Mesh(
    tracker.trackGeo(new THREE.TorusGeometry(1.06, 0.11, 6, 18)),
    crayonMat('#ffffff', 2),
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 1.45;
  addInkOutline(band, 35);

  const knot = makeCyl(0.16, 0.22, 0.22, 8, '#ffe14d', 3, tracker);
  knot.position.y = 0.14;

  const stringMesh = makeCyl(0.03, 0.03, 1.1, 6, '#fbf7ec', 1, tracker, false);
  stringMesh.position.y = -0.45;

  const gift = makeBox(0.95, 0.85, 0.95, giftColor, 9, tracker);
  gift.position.y = -1.2;
  const ribbonA = makeBox(1.02, 0.92, 0.22, '#ff4fd8', 1, tracker, false);
  ribbonA.position.y = -1.2;
  const ribbonB = makeBox(0.22, 0.92, 1.02, '#ff4fd8', 2, tracker, false);
  ribbonB.position.y = -1.2;

  g.add(balloon, band, knot, stringMesh, gift, ribbonA, ribbonB);
  g.userData.balloon = balloon;
  g.userData.gift = gift;
  g.userData.disposeOwned = () => tracker.disposeAll();
  return g;
}

/**
 * Tạo Khinh Khí Cầu Mèowami sọc cầu vồng kèm giỏ mây & ngọn lửa đêm.
 */
export function buildHotAirBalloon3D(nightGlowList = null) {
  const g = new THREE.Group();
  const tracker = createResourceTracker();

  // Giỏ mây đứng ngắm cảnh (cao ~1.1m)
  const basket = makeBox(2.4, 1.15, 2.4, '#d49a6a', 12, tracker);
  basket.position.y = 0.6;
  const rim = makeBox(2.65, 0.2, 2.65, '#8f5d38', 13, tracker);
  rim.position.y = 1.2;

  // 4 cột dây nối giỏ lên bầu khinh khí cầu
  for (const [px, pz] of [[-1.05, -1.05], [1.05, -1.05], [-1.05, 1.05], [1.05, 1.05]]) {
    const strut = makeCyl(0.06, 0.06, 3.2, 6, '#fbf7ec', 1, tracker);
    strut.position.set(px, 2.75, pz);
    g.add(strut);
  }

  // Ngọn lửa đốt khí nóng phát sáng ban đêm
  const flameMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ff944d',
      transparent: true,
      opacity: 0.78,
    }),
  );
  flameMat.userData.minOpacity = 0.45;
  flameMat.userData.maxOpacity = 1.0;
  if (nightGlowList) nightGlowList.push(flameMat);
  const flame = new THREE.Mesh(tracker.trackGeo(new THREE.ConeGeometry(0.42, 0.95, 8)), flameMat);
  flame.position.y = 3.25;
  g.add(flame);

  // Bầu khinh khí cầu sọc nhiều màu bút sáp rực rỡ
  const envelopeColors = ['#ff4fd8', '#ffe14d', '#4df5ff', '#7cff6b', '#ff944d'];
  const slices = [
    { y: 4.5, rt: 2.3, rb: 1.25, h: 1.7 },
    { y: 6.2, rt: 3.3, rb: 2.3, h: 1.75 },
    { y: 7.95, rt: 3.55, rb: 3.3, h: 1.75 },
    { y: 9.65, rt: 2.65, rb: 3.55, h: 1.7 },
    { y: 11.1, rt: 0.9, rb: 2.65, h: 1.3 },
  ];
  slices.forEach((s, i) => {
    const band = makeCyl(s.rt, s.rb, s.h, 12, envelopeColors[i % envelopeColors.length], i + 3, tracker);
    band.position.y = s.y;
    g.add(band);
  });

  const label = badgeSprite('🎈 KHINH KHÍ CẦU', { bg: '#ffe14d', size: 2.1, fontSize: 32 });
  label.position.set(0, 13.0, 0);

  g.add(basket, rim, label);
  g.userData.flame = flame;
  g.userData.flameMat = flameMat;
  g.userData.disposeOwned = () => tracker.disposeAll();
  return g;
}

/**
 * Tạo hệ thống toàn bộ các hoạt động giải trí 3D gắn vào `exteriorGroup`.
 */
export function buildActivitiesSystem3D(exteriorGroup, { nightGlowList = null } = {}) {
  const root = new THREE.Group();
  root.name = 'activities-system-3d';
  const tracker = createResourceTracker();
  const ownedGlowMats = [];
  const registerGlow = (mat) => {
    if (nightGlowList && mat) {
      nightGlowList.push(mat);
      ownedGlowMats.push(mat);
    }
  };

  // --- 1. ĐIỂM CÂU CÁ + SÓNG NƯỚC + CẦN CÂU / PHAO / BIỂU TƯỢNG ❗ ---
  const fishingRipples = [];
  const fishingRingGeo = tracker.trackGeo(new THREE.RingGeometry(1.15, 1.55, 22));
  const rippleGeo = tracker.trackGeo(new THREE.RingGeometry(0.4, 0.72, 18));

  for (let i = 0; i < FISHING_SPOTS.length; i++) {
    const spot = FISHING_SPOTS[i];
    const surf = FISHING_SURFACE_Y[spot.id] || { dockY: 0.05, waterY: 0.05 };
    const ringMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#4df5ff',
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const boardRing = new THREE.Mesh(fishingRingGeo, ringMat);
    boardRing.rotation.x = -Math.PI / 2;
    boardRing.position.set(spot.x, surf.dockY + 0.06, spot.z);
    root.add(boardRing);

    // Cột gỗ cắm biển báo điểm câu (đặt lệch nhẹ hướng mặt nước)
    const dirX = spot.castX - spot.x;
    const dirZ = spot.castZ - spot.z;
    const len = Math.hypot(dirX, dirZ) || 1;
    const postX = spot.x + (dirX / len) * 1.65;
    const postZ = spot.z + (dirZ / len) * 1.65;

    const pole = makeCyl(0.11, 0.13, 2.2, 8, '#8f5d38', i + 1, tracker);
    pole.position.set(postX, surf.dockY + 1.1, postZ);
    const bucket = makeCyl(0.24, 0.2, 0.38, 8, '#ff7eb6', i + 2, tracker);
    bucket.position.set(postX + 0.45, surf.dockY + 0.19, postZ);
    const sign = badgeSprite(`🎣 ${spot.name}`, { bg: '#d9f7ff', size: 1.5, fontSize: 28 });
    sign.position.set(postX, surf.dockY + 2.85, postZ);
    root.add(pole, bucket, sign);

    const ripMat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const ripple = new THREE.Mesh(rippleGeo, ripMat);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(spot.castX, surf.waterY + 0.05, spot.castZ);
    root.add(ripple);
    fishingRipples.push({ mesh: ripple, mat: ripMat, boardRing, ringMat, phase: i * 1.1 });
  }

  // Cần câu, dây câu (10 điểm cập nhật tại chỗ không cấp phát bộ nhớ) & phao + sprite ❗
  const rodGroup = new THREE.Group();
  rodGroup.visible = false;
  const rodShaft = makeCyl(0.03, 0.055, 2.8, 6, '#ffd166', 3, tracker);
  rodShaft.rotation.x = Math.PI * 0.34;
  rodShaft.position.set(0, 0.72, 1.18);
  const rodHandle = makeCyl(0.06, 0.06, 0.45, 6, '#8f5d38', 4, tracker);
  rodHandle.rotation.x = Math.PI * 0.34;
  rodHandle.position.set(0, 0.16, 0.2);
  rodGroup.add(rodHandle, rodShaft);
  root.add(rodGroup);

  const linePositions = new Float32Array(10 * 3);
  const lineGeo = tracker.trackGeo(new THREE.BufferGeometry());
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const lineMat = tracker.trackMat(new THREE.LineBasicMaterial({ color: '#fbf7ec' }));
  const fishingLine = new THREE.Line(lineGeo, lineMat);
  fishingLine.visible = false;
  fishingLine.frustumCulled = false;
  root.add(fishingLine);

  const bobberGroup = new THREE.Group();
  bobberGroup.visible = false;
  const bobberTop = new THREE.Mesh(
    tracker.trackGeo(new THREE.SphereGeometry(0.18, 8, 6)),
    crayonMat('#e5322d', 1),
  );
  bobberTop.position.y = 0.08;
  addInkOutline(bobberTop, 35);
  const bobberBase = new THREE.Mesh(
    tracker.trackGeo(new THREE.SphereGeometry(0.16, 8, 6)),
    crayonMat('#fbf7ec', 2),
  );
  bobberBase.position.y = -0.04;
  const biteRippleMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffe14d',
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const biteRipple = new THREE.Mesh(rippleGeo, biteRippleMat);
  biteRipple.rotation.x = -Math.PI / 2;
  const biteSprite = badgeSprite('❗ CẮN CÂU!', { bg: '#ffe14d', size: 1.55, fontSize: 38 });
  biteSprite.position.set(0, 1.35, 0);
  biteSprite.visible = false;
  bobberGroup.add(bobberTop, bobberBase, biteRipple, biteSprite);
  root.add(bobberGroup);

  // --- 2. 18 BƯỚM XINH & ĐOM ĐÓM PHÁT SÁNG BAN ĐÊM ---
  let internalCritters = spawnCritters('day');
  const wingGeo = tracker.trackGeo(new THREE.BoxGeometry(0.32, 0.03, 0.36));
  const fireflyBodyGeo = tracker.trackGeo(new THREE.SphereGeometry(0.11, 7, 5));
  const glowOrbGeo = tracker.trackGeo(new THREE.SphereGeometry(0.24, 8, 6));
  const bugBodyGeo = tracker.trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.32));
  const bugBodyMat = tracker.trackMat(new THREE.MeshBasicMaterial({ color: INK_HEX }));

  const critterMeshes = internalCritters.map((c) => {
    const cg = new THREE.Group();
    cg.position.set(c.x, c.y, c.z);

    if (c.isNight) {
      const abdomenMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({ color: c.color, transparent: true, opacity: 0.95 }),
      );
      abdomenMat.userData.minOpacity = 0.65;
      abdomenMat.userData.maxOpacity = 1.0;
      registerGlow(abdomenMat);

      const core = new THREE.Mesh(fireflyBodyGeo, abdomenMat);
      const haloMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: c.color,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        }),
      );
      haloMat.userData.minOpacity = 0.2;
      haloMat.userData.maxOpacity = 0.55;
      registerGlow(haloMat);

      const halo = new THREE.Mesh(glowOrbGeo, haloMat);
      const wingMat = tracker.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
        }),
      );
      const wingL = new THREE.Mesh(wingGeo, wingMat);
      wingL.position.set(-0.18, 0.04, 0);
      const wingR = new THREE.Mesh(wingGeo, wingMat);
      wingR.position.set(0.18, 0.04, 0);
      cg.add(core, halo, wingL, wingR);
      cg.userData = { wingL, wingR, halo, haloMat, isNight: true };
    } else {
      const bodyMesh = new THREE.Mesh(bugBodyGeo, bugBodyMat);
      const wMat = crayonMat(c.color, 3, { side: THREE.DoubleSide });
      const pivotL = new THREE.Group();
      const wingL = new THREE.Mesh(wingGeo, wMat);
      wingL.position.x = -0.18;
      addInkOutline(wingL);
      pivotL.add(wingL);

      const pivotR = new THREE.Group();
      const wingR = new THREE.Mesh(wingGeo, wMat);
      wingR.position.x = 0.18;
      addInkOutline(wingR);
      pivotR.add(wingR);

      cg.add(bodyMesh, pivotL, pivotR);
      cg.userData = { wingL: pivotL, wingR: pivotR, isNight: false };
    }

    cg.visible = c.active;
    root.add(cg);
    return cg;
  });

  // --- 3. 4 VÒNG ĐÓN CÔNG TRÌNH NGẮM CẢNH + BÃI PHÓNG KHINH KHÍ CẦU (-238, 0, 28) ---
  const rideRings = [];
  const rideRingGeo = tracker.trackGeo(new THREE.RingGeometry(1.55, 2.05, 24));
  for (let i = 0; i < SCENIC_RIDES.length; i++) {
    const ride = SCENIC_RIDES[i];
    const ry = RIDE_RING_Y[ride.id] ?? 0.08;
    const mat = tracker.trackMat(
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#ffe14d' : '#ff4fd8',
        transparent: true,
        opacity: 0.76,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const ring = new THREE.Mesh(rideRingGeo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(ride.boardPos.x, ry, ride.boardPos.z);
    const label = badgeSprite(ride.name, { bg: '#fff4c2', size: 1.85, fontSize: 29 });
    label.position.set(ride.boardPos.x, ry + 2.7, ride.boardPos.z);
    root.add(ring, label);
    rideRings.push({ ring, mat, phase: i * 0.9 });
  }

  // Bãi đáp Khinh Khí Cầu tại (-238, 0, 28) — bán kính 2.0m an toàn tuyệt đối cách xa nhà cửa
  const padGroup = new THREE.Group();
  padGroup.position.set(-238, 0, 28);
  const padDeck = makeCyl(2.05, 2.2, 0.24, 10, '#ffe14d', 4, tracker);
  padDeck.position.y = 0.12;
  padGroup.add(padDeck);
  for (const [px, pz] of [[-1.55, -1.55], [1.55, -1.55], [-1.55, 1.55], [1.55, 1.55]]) {
    const post = makeCyl(0.11, 0.12, 1.0, 6, '#ff7eb6', 5, tracker);
    post.position.set(px, 0.5, pz);
    padGroup.add(post);
  }
  root.add(padGroup);

  const hotBalloon = buildHotAirBalloon3D(nightGlowList);
  if (hotBalloon.userData?.flameMat) ownedGlowMats.push(hotBalloon.userData.flameMat);
  hotBalloon.position.set(-238, 2.2, 28);
  root.add(hotBalloon);

  // --- 4. BÓNG BAY QUÀ TẶNG TRÊN KHÔNG ---
  const presentBalloonMesh = buildPresentBalloon3D();
  presentBalloonMesh.visible = false;
  const balloonGroundMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ff4fd8',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const balloonGroundRing = new THREE.Mesh(
    // V_21: the ring is the spot to stand in (radius 2.6 = BALLOON_GROUND_POP.radius).
    tracker.trackGeo(new THREE.RingGeometry(2.2, 2.6, 28)),
    balloonGroundMat,
  );
  balloonGroundRing.rotation.x = -Math.PI / 2;
  balloonGroundRing.visible = false;
  // A disc that fills the ring while you stand in it.
  const balloonHoldDisc = new THREE.Mesh(
    tracker.trackGeo(new THREE.CircleGeometry(2.2, 28)),
    new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  balloonHoldDisc.rotation.x = -Math.PI / 2;
  balloonHoldDisc.visible = false;
  root.add(presentBalloonMesh, balloonGroundRing, balloonHoldDisc);

  // --- 5. THÚ CƯNG BÚT SÁP & HIỆU ỨNG TRÁI TIM ---
  let currentPetId = 'none';
  let petMesh = buildPetCompanion3D('none');
  let petState = { x: 0, y: 0, z: 12, yaw: 0, hopPhase: 0, hopY: 0, moving: false, visible: false };
  root.add(petMesh);

  const heartBursts = [];
  const heartGeo = tracker.trackGeo(new THREE.OctahedronGeometry(0.18, 0));

  const triggerPetHeart = (pos = null) => {
    const hx = pos?.x ?? petState.x ?? 0;
    const hy = (pos?.y ?? petState.y ?? 0) + 1.1;
    const hz = pos?.z ?? petState.z ?? 0;
    for (let i = 0; i < 5; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? '#ff4fd8' : '#ff5d73',
        transparent: true,
        opacity: 0.95,
      });
      const mesh = new THREE.Mesh(heartGeo, mat);
      const a = (i / 5) * Math.PI * 2;
      mesh.position.set(hx + Math.cos(a) * 0.25, hy, hz + Math.sin(a) * 0.25);
      mesh.scale.set(1, 1.2, 0.55);
      root.add(mesh);
      heartBursts.push({
        mesh,
        mat,
        vx: Math.cos(a) * 0.9,
        vy: 1.7 + i * 0.25,
        vz: Math.sin(a) * 0.9,
        age: 0,
        maxAge: 1.05,
      });
    }
  };

  const setPet = (petId = 'none') => {
    const nextId = petId || 'none';
    if (nextId === currentPetId) return petMesh;
    currentPetId = nextId;
    root.remove(petMesh);
    if (petMesh.userData?.disposeOwned) petMesh.userData.disposeOwned();
    else disposeGroupResources(petMesh);
    petMesh = buildPetCompanion3D(nextId);
    root.add(petMesh);
    if (nextId !== 'none') triggerPetHeart();
    return petMesh;
  };

  // --- 6. TRẠM PHÁO HOA BÃI BIỂN & QUẢN LÝ CHÙM PHÁO HOA TỰ DỌN DẸP ---
  const fireworkStand = new THREE.Group();
  fireworkStand.position.set(FIREWORK_STAND_POS.x, 0, FIREWORK_STAND_POS.z);
  const standTable = makeBox(2.2, 0.95, 1.4, '#ff5d73', 1, tracker);
  standTable.position.y = 0.48;
  const standTop = makeBox(2.4, 0.16, 1.6, '#ffe14d', 2, tracker);
  standTop.position.y = 1.02;
  fireworkStand.add(standTable, standTop);
  for (let i = 0; i < 4; i++) {
    const tube = makeCyl(0.11, 0.11, 0.85, 8, FIREWORK_PALETTE[i], i + 2, tracker);
    tube.position.set(-0.65 + i * 0.44, 1.45, 0);
    tube.rotation.z = (i - 1.5) * 0.08;
    const cone = new THREE.Mesh(
      tracker.trackGeo(new THREE.ConeGeometry(0.15, 0.28, 7)),
      crayonMat('#fbf7ec', i + 1),
    );
    cone.position.set(0, 0.56, 0);
    addInkOutline(cone, 35);
    tube.add(cone);
    fireworkStand.add(tube);
  }
  const fwRingMat = tracker.trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ff944d',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const fwRing = new THREE.Mesh(rideRingGeo, fwRingMat);
  fwRing.rotation.x = -Math.PI / 2;
  fwRing.position.y = 0.08;
  const fwLabel = badgeSprite(FIREWORK_STAND_POS.name, { bg: '#ffe14d', size: 1.85, fontSize: 30 });
  fwLabel.position.set(0, 3.1, 0);
  fireworkStand.add(fwRing, fwLabel);
  root.add(fireworkStand);

  const rocketConeGeo = tracker.trackGeo(new THREE.ConeGeometry(0.22, 0.65, 7));
  const starGeo = tracker.trackGeo(new THREE.SphereGeometry(0.26, 7, 5));
  const sparkGeo = tracker.trackGeo(new THREE.SphereGeometry(0.12, 5, 4));
  const rockets = [];
  const bursts = [];

  const spawnBurstAt = (bx, by, bz, primaryColor) => {
    const starCount = 20;
    const particles = [];
    const burstGroup = new THREE.Group();
    burstGroup.position.set(bx, by, bz);

    // Chùm cầu sao pastel tỏa tròn theo lưới cầu vàng (Fibonacci sphere)
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < starCount; i++) {
      const yNorm = 1 - (i / (starCount - 1)) * 2;
      const rXZ = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
      const theta = goldenAngle * i;
      const spd = 8.5 + (i % 4) * 2.1;
      const col = i % 3 === 0 ? primaryColor : FIREWORK_PALETTE[(i + 2) % FIREWORK_PALETTE.length];
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 1.0,
      });
      const star = new THREE.Mesh(starGeo, mat);
      burstGroup.add(star);
      particles.push({
        mesh: star,
        mat,
        vx: Math.cos(theta) * rXZ * spd,
        vy: yNorm * spd + 1.8,
        vz: Math.sin(theta) * rXZ * spd,
      });
    }

    root.add(burstGroup);
    bursts.push({
      group: burstGroup,
      particles,
      age: 0,
      maxAge: 1.45,
      dispose() {
        root.remove(burstGroup);
        for (const p of particles) p.mat.dispose();
      },
    });
  };

  const launchSalvo = (originPos = FIREWORK_STAND_POS) => {
    const ox = originPos?.x ?? FIREWORK_STAND_POS.x;
    const oy = (originPos?.y ?? 0) + 1.2;
    const oz = originPos?.z ?? FIREWORK_STAND_POS.z;
    const count = 6;
    for (let i = 0; i < count; i++) {
      const col = FIREWORK_PALETTE[i % FIREWORK_PALETTE.length];
      const rMat = new THREE.MeshBasicMaterial({ color: col });
      const sMat = new THREE.MeshBasicMaterial({ color: '#fff3a1', transparent: true, opacity: 0.9 });
      const rocketMesh = new THREE.Mesh(rocketConeGeo, rMat);
      const sparkMesh = new THREE.Mesh(sparkGeo, sMat);
      sparkMesh.position.set(0, -0.42, 0);
      rocketMesh.add(sparkMesh);
      rocketMesh.visible = false;
      const sx = ox + (i - 2.5) * 1.1;
      const sz = oz + ((i % 2 === 0 ? 1 : -1) * 0.9);
      rocketMesh.position.set(sx, oy, sz);
      root.add(rocketMesh);

      rockets.push({
        mesh: rocketMesh,
        rMat,
        sMat,
        delay: i * 0.22,
        age: 0,
        x: sx,
        y: oy,
        z: sz,
        vx: (i - 2.5) * 1.35,
        vy: 23 + (i % 3) * 3.2,
        vz: ((i % 2 === 0 ? -1 : 1) * 1.2),
        apexY: 28 + (i % 3) * 5.5,
        color: col,
        dispose() {
          root.remove(rocketMesh);
          rMat.dispose();
          sMat.dispose();
        },
      });
    }
  };

  exteriorGroup.add(root);

  let prevBalloonActive = false;
  let prevBalloonId = '';
  let lastBalloonPos = { x: 0, y: 5, z: 0 };
  let prevHeartSeq = 0;
  let prevFwSeq = 0;
  let prevCaughtSet = new Set();

  const update = (dt = 0.016, elapsed = 0, stateCtx = {}) => {
    const step = Math.max(0, Math.min(Number(dt) || 0, 0.1));
    const timeMode = stateCtx.timeMode || 'day';

    // 1. Sóng gợn điểm câu & cần câu/phao đang thả
    for (const r of fishingRipples) {
      const wave = (elapsed * 0.9 + r.phase) % 1;
      r.mesh.scale.setScalar(0.8 + wave * 1.9);
      r.mat.opacity = Math.max(0, (1 - wave) * 0.65);
      const pulse = 1 + Math.sin(elapsed * 4 + r.phase) * 0.12;
      r.boardRing.scale.set(pulse, pulse, 1);
      r.ringMat.opacity = 0.45 + Math.sin(elapsed * 3.2 + r.phase) * 0.25;
    }

    const fState = stateCtx.fishing;
    if (fState && (fState.phase === 'waiting' || fState.phase === 'bite' || fState.phase === 'fight') && fState.spot) {
      const spot = fState.spot;
      const surf = FISHING_SURFACE_Y[spot.id] || { dockY: 0.05, waterY: 0.05 };
      const px = stateCtx.playerPos?.x ?? spot.x;
      const py = stateCtx.playerPos?.y ?? surf.dockY;
      const pz = stateCtx.playerPos?.z ?? spot.z;
      const dx = spot.castX - px;
      const dz = spot.castZ - pz;
      const yawToWater = Math.atan2(dx, dz);

      rodGroup.visible = true;
      rodGroup.position.set(px, Math.max(py, surf.dockY) + 1.25, pz);
      rodGroup.rotation.y = yawToWater;
      // V_74: in a fight the float comes to you as the fish does, runs sideways, and the rod bends with the line.
      const fight = fState.phase === 'fight' ? fState.fight : null;
      const castX = fight ? spot.castX + (px - spot.castX) * fight.near * 0.6 + Math.cos(yawToWater) * Math.sin(elapsed * 1.7) * 1.6 : spot.castX;
      const castZ = fight ? spot.castZ + (pz - spot.castZ) * fight.near * 0.6 - Math.sin(yawToWater) * Math.sin(elapsed * 1.7) * 1.6 : spot.castZ;
      const tug = fight ? 0.1 + fight.tension * 0.32 + (fight.surging ? Math.sin(elapsed * 26) * 0.08 : 0)
        : fState.phase === 'bite' ? Math.sin(elapsed * 22) * 0.14 + 0.18 : Math.sin(elapsed * 2.2) * 0.03;
      rodGroup.rotation.x = tug;

      // Đầu cần câu trong không gian thế giới
      const rodReach = 2.15;
      const tipX = px + Math.sin(yawToWater) * rodReach;
      const tipY = Math.max(py, surf.dockY) + 2.28 - tug * 0.8;
      const tipZ = pz + Math.cos(yawToWater) * rodReach;

      const isBite = fState.phase === 'bite' || Boolean(fight?.surging);
      const bobY = surf.waterY + (isBite ? -0.14 + Math.sin(elapsed * 26) * 0.12 : Math.sin(elapsed * 3.8) * 0.06);
      bobberGroup.visible = true;
      bobberGroup.position.set(castX, bobY, castZ);
      biteSprite.visible = isBite;
      if (isBite) {
        biteSprite.position.y = 1.35 + Math.abs(Math.sin(elapsed * 12)) * 0.35;
        const bWave = (elapsed * 3.2) % 1;
        biteRipple.scale.setScalar(1 + bWave * 2.4);
        biteRippleMat.opacity = Math.max(0, 0.85 * (1 - bWave));
      } else {
        biteRipple.scale.setScalar(0.9 + Math.sin(elapsed * 3) * 0.15);
        biteRippleMat.opacity = 0.25;
      }

      // Cập nhật dây câu trực tiếp vào BufferAttribute (0 cấp phát)
      fishingLine.visible = true;
      const arr = lineGeo.attributes.position.array;
      for (let i = 0; i < 10; i++) {
        const u = i / 9;
        const sag = Math.sin(u * Math.PI) * (fight ? 0.3 * (1 - fight.tension) : isBite ? 0.08 : 0.32);
        arr[i * 3] = tipX + (castX - tipX) * u;
        arr[i * 3 + 1] = tipY + (bobY - tipY) * u - sag;
        arr[i * 3 + 2] = tipZ + (castZ - tipZ) * u;
      }
      lineGeo.attributes.position.needsUpdate = true;
    } else {
      rodGroup.visible = false;
      fishingLine.visible = false;
      bobberGroup.visible = false;
      biteSprite.visible = false;
    }

    // 2. 18 Bướm & Đom đóm bay lượn
    let critters = stateCtx.critters;
    if (!Array.isArray(critters)) {
      internalCritters = stepCritters(internalCritters, step, elapsed, timeMode);
      critters = internalCritters;
    }
    const len = Math.min(critters.length, critterMeshes.length);
    for (let i = 0; i < len; i++) {
      const c = critters[i];
      const mesh = critterMeshes[i];
      const show = !c.caught && c.active !== false;
      mesh.visible = show;
      if (c.caught && !prevCaughtSet.has(c.id)) {
        prevCaughtSet.add(c.id);
        triggerPetHeart({ x: c.x, y: c.y, z: c.z });
      } else if (!c.caught && prevCaughtSet.has(c.id)) {
        prevCaughtSet.delete(c.id);
      }
      if (!show) continue;
      mesh.position.set(c.x, c.y, c.z);
      mesh.rotation.y = c.yaw || 0;
      const flap = Math.sin(c.wingPhase ?? elapsed * 16) * (c.isNight ? 0.45 : 0.85);
      mesh.userData.wingL.rotation.z = flap;
      mesh.userData.wingR.rotation.z = -flap;
      if (c.isNight && mesh.userData.halo) {
        const pulse = 0.85 + Math.sin(elapsed * 5.2 + i) * 0.25;
        mesh.userData.halo.scale.setScalar(pulse);
      }
    }

    // 3. Vòng đón công trình & Khinh Khí Cầu Mèowami
    for (const r of rideRings) {
      const s = 1 + Math.sin(elapsed * 3.5 + r.phase) * 0.1;
      r.ring.scale.set(s, s, 1);
      r.mat.opacity = 0.55 + Math.sin(elapsed * 3 + r.phase) * 0.22;
    }

    if (stateCtx.activeRide?.id === 'hot_balloon') {
      const pose = computeRidePose('hot_balloon', stateCtx.activeRide.elapsed ?? 0);
      hotBalloon.position.set(pose.seatPos.x, pose.seatPos.y - 0.5, pose.seatPos.z);
      hotBalloon.rotation.y = (stateCtx.activeRide.elapsed ?? 0) * 0.15;
    } else {
      hotBalloon.position.set(-238, 2.2 + Math.sin(elapsed * 1.4) * 0.45, 28);
      hotBalloon.rotation.y = Math.sin(elapsed * 0.4) * 0.2;
    }
    if (hotBalloon.userData?.flame) {
      const fs = 0.88 + Math.sin(elapsed * 14) * 0.18;
      hotBalloon.userData.flame.scale.set(fs, 0.9 + Math.cos(elapsed * 18) * 0.22, fs);
    }

    // 4. Bóng Bay Quà Tặng
    const pb = stateCtx.presentBalloon;
    if (pb?.active && pb.balloon) {
      const b = pb.balloon;
      if (b.id && b.id !== prevBalloonId) {
        prevBalloonId = b.id;
        if (presentBalloonMesh.userData?.balloon && b.color) {
          presentBalloonMesh.userData.balloon.material = crayonMat(b.color, 7);
        }
        if (presentBalloonMesh.userData?.gift && b.giftColor) {
          presentBalloonMesh.userData.gift.material = crayonMat(b.giftColor, 9);
        }
      }
      presentBalloonMesh.visible = true;
      presentBalloonMesh.position.set(b.x, b.y, b.z);
      presentBalloonMesh.rotation.y = elapsed * 0.8;
      presentBalloonMesh.rotation.z = Math.sin(elapsed * 2.1) * 0.08;
      balloonGroundRing.visible = true;
      balloonGroundRing.position.set(b.x, 0.09, b.z);
      const holdP = Math.min(1, (b.hold || 0) / 1.0);
      const bScale = holdP > 0 ? 1 : 1 + Math.sin(elapsed * 4) * 0.08;
      balloonGroundRing.scale.set(bScale, bScale, 1);
      balloonHoldDisc.visible = holdP > 0.01;
      balloonHoldDisc.position.set(b.x, 0.1, b.z);
      balloonHoldDisc.scale.set(holdP, holdP, 1);
      prevBalloonActive = true;
      lastBalloonPos = { x: b.x, y: b.y, z: b.z };
    } else {
      if (prevBalloonActive) {
        prevBalloonActive = false;
        spawnBurstAt(lastBalloonPos.x, lastBalloonPos.y, lastBalloonPos.z, '#ffe14d');
      }
      presentBalloonMesh.visible = false;
      balloonGroundRing.visible = false;
      balloonHoldDisc.visible = false;
    }

    // 5. Thú Cưng Bút Sáp đồng hành + trái tim
    if (stateCtx.petId !== undefined && stateCtx.petId !== currentPetId) {
      setPet(stateCtx.petId);
    }
    if (typeof stateCtx.petHeartSeq === 'number' && stateCtx.petHeartSeq !== prevHeartSeq) {
      prevHeartSeq = stateCtx.petHeartSeq;
      if (currentPetId !== 'none') triggerPetHeart();
    }

    if (currentPetId !== 'none') {
      if (stateCtx.petPos) {
        petState = stateCtx.petPos;
      } else if (stateCtx.playerPos) {
        petState = stepPetFollow(
          petState,
          stateCtx.playerPos,
          stateCtx.playerYaw ?? 0,
          step,
          Boolean(stateCtx.inVehicle),
        );
      }
      petMesh.visible = petState.visible !== false && !stateCtx.indoors;
      if (petMesh.visible) {
        petMesh.position.set(petState.x, (petState.y || 0) + (petState.hopY || 0), petState.z);
        petMesh.rotation.y = petState.yaw || 0;
        const ud = petMesh.userData;
        if (ud.tail) {
          ud.tail.rotation.y = Math.sin(elapsed * (petState.moving ? 16 : 6.5)) * 0.48;
        }
        if (ud.wingL && ud.wingR) {
          const wf = Math.sin(elapsed * (petState.moving ? 14 : 4)) * 0.32;
          ud.wingL.rotation.z = wf;
          ud.wingR.rotation.z = -wf;
        }
        if (ud.earL && ud.earR) {
          const eb = Math.sin(elapsed * 7) * 0.08;
          ud.earL.rotation.z = 0.25 + eb;
          ud.earR.rotation.z = -0.25 - eb;
        }
        if (Array.isArray(ud.legs)) {
          const swing = petState.moving ? Math.sin(elapsed * 14) * 0.45 : 0;
          ud.legs.forEach((leg, li) => {
            leg.rotation.x = li % 2 === 0 ? swing : -swing;
          });
        }
      }
    } else {
      petMesh.visible = false;
    }

    for (let i = heartBursts.length - 1; i >= 0; i--) {
      const h = heartBursts[i];
      h.age += step;
      h.mesh.position.x += h.vx * step;
      h.mesh.position.y += h.vy * step;
      h.mesh.position.z += h.vz * step;
      h.mesh.rotation.y += step * 4;
      h.mat.opacity = Math.max(0, 1 - h.age / h.maxAge);
      if (h.age >= h.maxAge) {
        root.remove(h.mesh);
        h.mat.dispose();
        heartBursts.splice(i, 1);
      }
    }

    // 6. Trạm Pháo Hoa & Chùm Pháo Hoa Bay Lên Nổ Sao Pastel
    const fwPulse = 1 + Math.sin(elapsed * 3.8) * 0.12;
    fwRing.scale.set(fwPulse, fwPulse, 1);
    if (typeof stateCtx.fireworkSalvoSeq === 'number' && stateCtx.fireworkSalvoSeq !== prevFwSeq) {
      prevFwSeq = stateCtx.fireworkSalvoSeq;
      launchSalvo(stateCtx.fireworkOrigin || FIREWORK_STAND_POS);
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const rk = rockets[i];
      if (rk.delay > 0) {
        rk.delay -= step;
        continue;
      }
      rk.mesh.visible = true;
      rk.age += step;
      rk.x += rk.vx * step;
      rk.y += rk.vy * step;
      rk.z += rk.vz * step;
      rk.vy -= 4.2 * step;
      rk.mesh.position.set(rk.x, rk.y, rk.z);
      rk.mesh.rotation.y += step * 10;
      if (rk.y >= rk.apexY || rk.vy <= 2 || rk.age >= 2.2) {
        spawnBurstAt(rk.x, rk.y, rk.z, rk.color);
        rk.dispose();
        rockets.splice(i, 1);
      }
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += step;
      const frac = Math.min(1, b.age / b.maxAge);
      const fade = Math.max(0, 1 - frac * frac);
      for (const p of b.particles) {
        p.vy -= 9.5 * step;
        p.vx *= Math.max(0, 1 - step * 1.4);
        p.vz *= Math.max(0, 1 - step * 1.4);
        p.mesh.position.x += p.vx * step;
        p.mesh.position.y += p.vy * step;
        p.mesh.position.z += p.vz * step;
        p.mesh.scale.setScalar(Math.max(0.15, 1.15 - frac * 0.85));
        p.mat.opacity = fade;
      }
      if (b.age >= b.maxAge) {
        b.dispose();
        bursts.splice(i, 1);
      }
    }
  };

  const dispose = () => {
    for (const rk of rockets) rk.dispose();
    rockets.length = 0;
    for (const b of bursts) b.dispose();
    bursts.length = 0;
    for (const h of heartBursts) {
      root.remove(h.mesh);
      h.mat.dispose();
    }
    heartBursts.length = 0;

    if (Array.isArray(nightGlowList)) {
      for (const m of ownedGlowMats) {
        const idx = nightGlowList.indexOf(m);
        if (idx !== -1) nightGlowList.splice(idx, 1);
      }
    }
    ownedGlowMats.length = 0;

    if (petMesh.userData?.disposeOwned) petMesh.userData.disposeOwned();
    if (hotBalloon.userData?.disposeOwned) hotBalloon.userData.disposeOwned();
    if (presentBalloonMesh.userData?.disposeOwned) presentBalloonMesh.userData.disposeOwned();

    tracker.disposeAll();
    if (root.parent) root.parent.remove(root);
  };

  return {
    group: root,
    fishingRig: { rodGroup, fishingLine, bobberGroup, biteSprite },
    critterMeshes,
    hotBalloon,
    presentBalloon: presentBalloonMesh,
    fireworkStand,
    getPetMesh: () => petMesh,
    setPet,
    triggerPetHeart,
    launchSalvo,
    update,
    dispose,
  };
}
