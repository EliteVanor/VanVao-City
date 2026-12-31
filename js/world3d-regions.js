// V_67: 3D Regional Biomes, 12 Threshold Border Gates, Regional Signature Props,
// and 16 Interactive Waypoint / Protocol Beacons across all 16 districts.
// Keeps VanVao-City's kid-crayon toon aesthetic while giving every region its own
// unmistakable ground tone, entry silhouette, landmarks, and draw-call-frugal beacons (3 draws!).

import * as THREE from '../vendor/three.module.min.js';
import {
  crayonMat, crayonTexture, addBox, addCyl, signTexture,
} from './world3d-art.js?v=137';
import {
  REGION_THEMES, REGION_BORDER_GATES, REGION_BEACONS, getRegionTheme,
} from './world3d-regions-logic.js?v=137';
import { batchStaticMeshes } from './world3d-batch.js?v=137';

function makeGlowMat(color, nightGlowList, minOp = 0.35, maxOp = 0.98) {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: minOp < 0.99 || maxOp < 0.99,
    opacity: Math.max(0.45, (minOp + maxOp) * 0.5),
  });
  mat.userData.minOpacity = minOp;
  mat.userData.maxOpacity = maxOp;
  if (nightGlowList) nightGlowList.push(mat);
  return mat;
}

/**
 * Build one themed threshold road portal spanning `gate.span` (18.8m) with height `gate.h` (7.4m).
 * Pillars sit outside the 16m road surface so traffic and vehicles pass cleanly underneath.
 */
function buildBorderGate3D(gate, nightGlowList, seed) {
  const theme = getRegionTheme(gate.regionId);
  const g = new THREE.Group();
  g.position.set(gate.x, 0, gate.z);
  if (gate.axis === 'x') g.rotation.y = Math.PI / 2;

  const half = gate.span * 0.5;
  const h = gate.h;
  const style = gate.style;
  const isTech = style === 'aero' || style === 'saigon' || style === 'race';
  const isHeritage = style === 'lantern' || style === 'hue' || style === 'hanoi' || style === 'sapa' || style === 'mekong';

  const pillarColor = style === 'hue' ? '#9e2620'
    : style === 'hanoi' ? '#2d6b45'
    : style === 'lantern' ? '#b53a2a'
    : style === 'race' ? '#2d3138'
    : style === 'aero' ? '#364a63'
    : style === 'saigon' ? '#2b3d54'
    : style === 'swamp' ? '#4f6d4a'
    : style === 'halong' ? '#7d5230'
    : style === 'sapa' ? '#5c6b5e'
    : style === 'dalat' ? '#c988a4'
    : style === 'mekong' ? '#7d5432'
    : style === 'phuquoc' ? '#c95c3c'
    : style === 'sunset' ? '#c97e38'
    : style === 'beach' ? '#d4a35d'
    : style === 'campus' ? '#8c3c35'
    : '#4e5b6e';

  const roofColor = style === 'hue' ? '#f0c430'
    : style === 'hanoi' ? '#c94a38'
    : style === 'lantern' ? '#a62620'
    : style === 'race' ? '#ff4d6d'
    : style === 'aero' ? '#dfefff'
    : style === 'saigon' ? '#1c2b4a'
    : style === 'swamp' ? '#367557'
    : style === 'halong' ? '#2ec5c9'
    : style === 'sapa' ? '#3f524a'
    : style === 'dalat' ? '#ff94c2'
    : style === 'mekong' ? '#4cd97b'
    : style === 'phuquoc' ? '#ff9e64'
    : style === 'sunset' ? '#ff9d5c'
    : style === 'beach' ? '#ffd84a'
    : style === 'campus' ? '#f5e8cc'
    : '#e4eaf2';

  const pillarMat = crayonMat(pillarColor, seed + 1);
  const roofMat = crayonMat(roofColor, seed + 2);
  const stoneBaseMat = crayonMat('#e2d8c5', seed + 3);
  const glowMat = makeGlowMat(theme.accent, nightGlowList, 0.45, 1.0);

  // Twin side pillars + plinth bases (outside 16m road)
  for (const dir of [-1, 1]) {
    const px = dir * half;
    addBox(g, 2.0, 0.85, 2.0, stoneBaseMat, px, 0.425, 0);
    if (isTech) {
      addBox(g, 1.45, h + 0.8, 1.45, pillarMat, px, (h + 0.8) * 0.5, 0);
      // Endfield diagonal brace & vertical glowing beacon strip
      addBox(g, 0.35, 3.4, 0.4, pillarMat, px - dir * 0.9, h - 1.2, 0, { rz: dir * 0.58, outline: false });
      addBox(g, 0.22, h * 0.72, 1.56, glowMat, px, h * 0.5, 0, { outline: false, shadow: false });
      // Sector beacon cap
      addBox(g, 1.75, 0.4, 1.75, glowMat, px, h + 1.0, 0, { outline: false, shadow: false });
    } else {
      addBox(g, 1.5, h, 1.5, pillarMat, px, h * 0.5, 0);
      addBox(g, 1.95, 0.45, 1.95, roofMat, px, h + 0.22, 0);
      // Side hanging glowing lanterns / lamps on heritage & coastal gates
      if (isHeritage) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 6), makeGlowMat(style === 'hanoi' ? '#ffe14d' : '#ff5544', nightGlowList, 0.45, 1.0));
        orb.position.set(px - dir * 1.35, h - 0.85, 0);
        g.add(orb);
      } else {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 6), glowMat);
        cap.position.set(px, h + 0.72, 0);
        g.add(cap);
      }
    }
  }

  // Main overhead lintel beam (underside clears 7.0m — well above cars, buses & fire trucks)
  addBox(g, gate.span + 2.6, 1.15, 1.75, pillarMat, 0, h + 0.45, 0);
  addBox(g, gate.span + 3.4, 0.32, 2.15, glowMat, 0, h - 0.08, 0, { outline: false, shadow: false });

  if (isHeritage) {
    // Tiered tiled crest roof
    addBox(g, gate.span + 4.4, 0.55, 2.6, roofMat, 0, h + 1.25, 0);
    addBox(g, gate.span * 0.62, 0.65, 2.35, roofMat, 0, h + 1.8, 0);
    addBox(g, gate.span * 0.38, 0.45, 2.0, glowMat, 0, h + 2.25, 0, { outline: false, shadow: false });
  } else if (style === 'race') {
    // Red-white gantry squares across top
    const whiteMat = crayonMat('#fbf7ec', seed + 4);
    for (let i = -4; i <= 4; i++) {
      addBox(g, 1.8, 0.6, 1.85, i % 2 === 0 ? roofMat : whiteMat, i * 2.1, h + 1.25, 0, { outline: false });
    }
  } else {
    // Clean Endfield steel overhang & top cap
    addBox(g, gate.span + 4.2, 0.52, 2.3, roofMat, 0, h + 1.25, 0);
    addBox(g, gate.span * 0.55, 0.36, 1.8, roofMat, 0, h + 1.65, 0);
  }

  // Double-sided sector signboard placed cleanly forward of eaves (never clipped!)
  const signText = `${theme.code} • ${gate.label}`;
  const signBg = isTech ? '#142033' : theme.badgeBg;
  const signFg = isTech ? theme.accent : theme.badgeFg;
  const signMat = new THREE.MeshBasicMaterial({ map: signTexture(signText, signBg, signFg) });
  for (const dir of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 1.25), signMat);
    sign.position.set(0, h + 0.45, dir * 1.18);
    if (dir < 0) sign.rotation.y = Math.PI;
    g.add(sign);
  }

  return g;
}

/**
 * Scatter lightweight regional signature props (2-3 curated spots per district)
 * strictly checking `isSpotClear` so nothing blocks roads, doors, or buildings.
 */
function buildRegionalProps(staticGroup, nightGlowList, isSpotClear) {
  const specs = [
    // Ha Noi: weeping willows + vintage jade-gold lamps
    { x: -136, z: 368, style: 'willow', color: '#68b566' },
    { x: -136, z: 422, style: 'willow', color: '#5ea864' },
    { x: -244, z: 458, style: 'lamp_jade', color: '#e6b422' },
    { x: -196, z: 458, style: 'lamp_jade', color: '#e6b422' },
    // Hue & Hoi An: palace lantern poles
    { x: -96, z: 348, style: 'lantern_pole', color: '#e5483a' },
    { x: -16, z: 348, style: 'lantern_pole', color: '#e5483a' },
    { x: -96, z: 458, style: 'lantern_pole', color: '#ff944d' },
    // Sai Gon: cyan LED metro pylons
    { x: 14, z: 348, style: 'tech_pylon', color: '#00d9ff' },
    { x: 98, z: 348, style: 'tech_pylon', color: '#00d9ff' },
    { x: 14, z: 462, style: 'tech_pylon', color: '#ff4fd8' },
    { x: 98, z: 462, style: 'tech_pylon', color: '#00d9ff' },
    // Ha Long: coastal pines & timber lantern posts
    { x: 184, z: 372, style: 'pine', color: '#398a6d' },
    { x: 184, z: 428, style: 'pine', color: '#2e7d63' },
    // Trung Tam: neon prism bollards
    { x: 14, z: 14, style: 'tech_pylon', color: '#4df5ff' },
    { x: 98, z: 14, style: 'tech_pylon', color: '#ff4fd8' },
    // Khu Bu Sap: giant pastel crayon art totems
    { x: -14, z: -14, style: 'crayon_totem', color: '#ff7eb6' },
    { x: -98, z: 14, style: 'crayon_totem', color: '#ffd166' },
    { x: -14, z: 98, style: 'crayon_totem', color: '#7ce8c8' },
    // Pho Dem: warm lantern poles
    { x: 14, z: -126, style: 'lantern_pole', color: '#ff6b4a' },
    { x: -14, z: -126, style: 'lantern_pole', color: '#ffe14d' },
    // San Bay: aero chevron pylons
    { x: -98, z: -236, style: 'tech_pylon', color: '#6ec6ff' },
    { x: 98, z: -236, style: 'tech_pylon', color: '#6ec6ff' },
    // San Dua: racing flag poles
    { x: -126, z: -126, style: 'flag_pole', color: '#ff4d6d' },
    { x: -126, z: -198, style: 'flag_pole', color: '#ffe14d' },
    // Doi Hoang Hon: golden star lamps
    { x: -236, z: -14, style: 'star_lamp', color: '#ffb347' },
    { x: -236, z: 14, style: 'star_lamp', color: '#ffb347' },
    // Dam Lay: glowing emerald marsh lanterns
    { x: -126, z: 126, style: 'marsh_lamp', color: '#4de89a' },
    { x: -134, z: 138, style: 'marsh_lamp', color: '#4de89a' },
    // Dai Hoc: campus crest pillars
    { x: 14, z: 126, style: 'campus_pillar', color: '#5ad17a' },
    { x: -14, z: 126, style: 'campus_pillar', color: '#ffd166' },
    // Beach / Amusement / Islands / Port
    { x: 184, z: -32, style: 'star_lamp', color: '#ffd84a' },
    { x: 224, z: -148, style: 'lantern_pole', color: '#ff7eb6' },
    { x: 274, z: 14, style: 'pine', color: '#3fd9a8' },
    { x: 224, z: 158, style: 'tech_pylon', color: '#ff9f43' },
    // V_137: Sa Pa highland pines & stone lanterns
    { x: -128, z: 582, style: 'pine', color: '#3b8c58' },
    { x: -128, z: 652, style: 'pine', color: '#2f7a4d' },
    { x: -128, z: 696, style: 'lamp_jade', color: '#ffd166' },
    // Da Lat highland flower planters & pastel star lamps
    { x: -98, z: 658, style: 'star_lamp', color: '#ff94c2' },
    { x: -14, z: 658, style: 'star_lamp', color: '#c59bff' },
    // Mekong river lantern posts
    { x: 14, z: 582, style: 'lantern_pole', color: '#ffcf4d' },
    { x: 98, z: 582, style: 'lantern_pole', color: '#4cd97b' },
    // Phu Quoc coastal approach sunset lamps
    { x: 184, z: 602, style: 'star_lamp', color: '#ff8a5c' },
    { x: 184, z: 650, style: 'pine', color: '#46b87a' },
  ];

  const trunkMat = crayonMat('#7d5436', 901);
  const darkMetal = crayonMat('#35404d', 902);
  const stoneMat = crayonMat('#dfd5c3', 903);

  specs.forEach((sp, i) => {
    if (isSpotClear && !isSpotClear(sp.x, sp.z, { margin: 1.2, avoidRoads: true, avoidDoors: true })) return;
    const g = new THREE.Group();
    g.position.set(sp.x, 0, sp.z);
    const colMat = crayonMat(sp.color, 910 + i);
    const glowMat = makeGlowMat(sp.color, nightGlowList, 0.45, 1.0);

    if (sp.style === 'willow') {
      addCyl(g, 0.3, 0.48, 3.8, 6, trunkMat, 0, 1.9, 0);
      addCyl(g, 1.6, 2.5, 2.8, 8, colMat, 0, 4.4, 0, { outline: true });
      addCyl(g, 0.9, 1.7, 1.5, 7, colMat, 0, 5.9, 0, { outline: false });
    } else if (sp.style === 'pine') {
      addCyl(g, 0.24, 0.38, 2.6, 6, trunkMat, 0, 1.3, 0);
      addCyl(g, 0.2, 2.1, 2.8, 7, colMat, 0, 3.4, 0);
      addCyl(g, 0.15, 1.5, 2.2, 7, colMat, 0, 5.0, 0);
    } else if (sp.style === 'crayon_totem') {
      addBox(g, 1.3, 0.5, 1.3, stoneMat, 0, 0.25, 0);
      addCyl(g, 0.5, 0.5, 3.6, 8, colMat, 0, 2.3, 0);
      addCyl(g, 0.08, 0.5, 1.35, 8, crayonMat('#fbf7ec', 950 + i), 0, 4.77, 0);
    } else if (sp.style === 'tech_pylon') {
      addBox(g, 1.0, 0.5, 1.0, darkMetal, 0, 0.25, 0);
      addBox(g, 0.48, 4.6, 0.48, darkMetal, 0, 2.55, 0);
      addBox(g, 0.2, 3.8, 0.58, glowMat, 0, 2.75, 0, { outline: false, shadow: false });
      addBox(g, 0.72, 0.35, 0.72, glowMat, 0, 5.0, 0, { outline: false, shadow: false });
    } else if (sp.style === 'lantern_pole' || sp.style === 'lamp_jade') {
      const poleM = sp.style === 'lamp_jade' ? crayonMat('#2d6b45', 904) : darkMetal;
      addCyl(g, 0.12, 0.18, 4.6, 6, poleM, 0, 2.3, 0);
      addBox(g, 1.35, 0.14, 0.14, poleM, 0, 4.4, 0, { outline: false });
      const orb1 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), glowMat);
      orb1.position.set(-0.62, 3.95, 0);
      const orb2 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), glowMat);
      orb2.position.set(0.62, 3.95, 0);
      g.add(orb1, orb2);
    } else if (sp.style === 'flag_pole') {
      addCyl(g, 0.08, 0.12, 5.4, 6, darkMetal, 0, 2.7, 0);
      addBox(g, 1.8, 1.0, 0.1, colMat, 0.9, 4.85, 0, { outline: false });
      addBox(g, 0.6, 0.5, 0.12, crayonMat('#fbf7ec', 960), 0.3, 5.1, 0, { outline: false });
    } else if (sp.style === 'marsh_lamp' || sp.style === 'star_lamp') {
      addCyl(g, 0.1, 0.16, 3.8, 6, trunkMat, 0, 1.9, 0);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), glowMat);
      orb.position.set(0, 4.2, 0);
      g.add(orb);
    } else {
      addBox(g, 1.25, 0.7, 1.25, stoneMat, 0, 0.35, 0);
      addBox(g, 0.85, 3.6, 0.85, colMat, 0, 2.5, 0);
      addBox(g, 1.05, 0.4, 1.05, stoneMat, 0, 4.5, 0);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 5), glowMat);
      top.position.set(0, 5.0, 0);
      g.add(top);
    }
    staticGroup.add(g);
  });
}

/**
 * Build all 16 regional biomes, 12 border gateways, regional signature props,
 * and 16 Waypoint / Protocol Beacons (animated visuals batched into just 3 InstancedMeshes!).
 */
export function buildRegionWorld3D(nightGlowList, { getGroundHeight = () => 0, isSpotClear = null } = {}) {
  const staticGroup = new THREE.Group();
  staticGroup.name = 'regionStaticGroup';
  const animatedGroup = new THREE.Group();
  animatedGroup.name = 'regionAnimatedGroup';

  // 1. Subtle per-region biome ground overlays (y = 0.015: above grass 0, below beach 0.03 & roads 0.04)
  for (let i = 0; i < REGION_THEMES.length; i++) {
    const t = REGION_THEMES[i];
    if (!t.groundColor || !t.groundRect) continue;
    const r = t.groundRect;
    const slab = new THREE.Mesh(
      new THREE.PlaneGeometry(r.w, r.d),
      new THREE.MeshToonMaterial({ map: crayonTexture(t.groundColor, 710 + i, { border: false, repeat: Math.max(4, Math.round(Math.max(r.w, r.d) / 14)) }) }),
    );
    slab.rotation.x = -Math.PI / 2;
    slab.position.set(r.x, 0.015, r.z);
    slab.receiveShadow = true;
    staticGroup.add(slab);
  }

  // 2. 12 Physical Threshold Border Gates spanning main regional avenues
  REGION_BORDER_GATES.forEach((gate, i) => {
    staticGroup.add(buildBorderGate3D(gate, nightGlowList, 800 + i * 8));
  });

  // 3. Curated regional signature props
  buildRegionalProps(staticGroup, nightGlowList, isSpotClear);

  // 4. 16 Waypoint / Protocol Beacons (static octagonal pedestals + 3 instanced animated layers)
  const pedStone = crayonMat('#e6dfd0', 970);
  const pedDark = crayonMat('#303a48', 971);
  const baseYs = [];
  REGION_BEACONS.forEach((b, i) => {
    const gy = getGroundHeight(b.x, b.z) || 0;
    baseYs.push(gy);
    const theme = getRegionTheme(b.district);
    const ped = new THREE.Group();
    ped.position.set(b.x, gy, b.z);
    addCyl(ped, 1.85, 2.2, 0.36, 8, pedStone, 0, 0.18, 0);
    addCyl(ped, 1.15, 1.4, 0.56, 8, pedDark, 0, 0.64, 0);
    addCyl(ped, 0.72, 0.9, 0.28, 8, crayonMat(theme.accent, 980 + i), 0, 1.06, 0, { outline: false });
    staticGroup.add(ped);
  });

  // Batch all static geometry in this module cleanly
  batchStaticMeshes(staticGroup);

  // Animated beacons: 3 InstancedMeshes total (crystals + halo rings + tall sky-beams)
  const count = REGION_BEACONS.length;
  const crystalGeo = new THREE.OctahedronGeometry(0.68, 0);
  const crystalMat = new THREE.MeshToonMaterial({ color: '#ffffff' });
  const crystalInst = new THREE.InstancedMesh(crystalGeo, crystalMat, count);
  crystalInst.castShadow = false;
  crystalInst.frustumCulled = false;

  const ringGeo = new THREE.TorusGeometry(1.18, 0.11, 6, 18);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const ringInst = new THREE.InstancedMesh(ringGeo, ringMat, count);
  ringInst.castShadow = false;
  ringInst.frustumCulled = false;

  const beamGeo = new THREE.CylinderGeometry(0.28, 0.62, 28, 8, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamInst = new THREE.InstancedMesh(beamGeo, beamMat, count);
  beamInst.castShadow = false;
  beamInst.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  const accentCols = REGION_BEACONS.map((b) => new THREE.Color(getRegionTheme(b.district).accent));
  const dormantCol = new THREE.Color('#d2dbe6');
  const dormantBeamCol = new THREE.Color('#dce6f2');
  const unlockedMask = new Uint8Array(count);

  const syncBeaconColors = (unlockedSet) => {
    let changed = false;
    for (let i = 0; i < count; i++) {
      const on = unlockedSet && unlockedSet.has(REGION_BEACONS[i].id) ? 1 : 0;
      if (unlockedMask[i] !== on) {
        unlockedMask[i] = on;
        changed = true;
      }
      colorTmp.copy(on ? accentCols[i] : dormantCol);
      crystalInst.setColorAt(i, colorTmp);
      ringInst.setColorAt(i, colorTmp);
      colorTmp.copy(on ? accentCols[i] : dormantBeamCol);
      beamInst.setColorAt(i, colorTmp);
    }
    if (crystalInst.instanceColor) crystalInst.instanceColor.needsUpdate = true;
    if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
    if (beamInst.instanceColor) beamInst.instanceColor.needsUpdate = true;
    return changed;
  };

  // Initialize instance matrices and colors immediately so warmShaders links USE_INSTANCING_COLOR!
  syncBeaconColors(null);
  const updateBeacons = (elapsed = 0, unlockedSet = null, reducedMotion = false) => {
    if (unlockedSet) {
      let needsColor = false;
      for (let i = 0; i < count; i++) {
        const on = unlockedSet.has(REGION_BEACONS[i].id) ? 1 : 0;
        if (on !== unlockedMask[i]) { needsColor = true; break; }
      }
      if (needsColor) syncBeaconColors(unlockedSet);
    }
    const t = reducedMotion ? 0 : elapsed;
    for (let i = 0; i < count; i++) {
      const b = REGION_BEACONS[i];
      const by = baseYs[i];
      const on = unlockedMask[i] === 1;
      const bob = Math.sin(t * 2.1 + i * 0.7) * (on ? 0.34 : 0.16);

      dummy.position.set(b.x, by + 2.55 + bob, b.z);
      dummy.rotation.set(0, t * (on ? 1.5 : 0.6) + i * 0.5, 0);
      const cs = on ? 1.15 : 0.86;
      dummy.scale.set(cs, cs * 1.25, cs);
      dummy.updateMatrix();
      crystalInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(b.x, by + 2.0 + bob * 0.4, b.z);
      dummy.rotation.set(Math.sin(t * 1.2 + i) * 0.18, -t * (on ? 1.2 : 0.45), 0);
      const rs = on ? 1.18 + Math.sin(t * 3 + i) * 0.08 : 0.92;
      dummy.scale.set(rs, rs, rs);
      dummy.updateMatrix();
      ringInst.setMatrixAt(i, dummy.matrix);

      const bs = on ? 1.1 : 0.58;
      const bh = on ? 1.25 : 0.62;
      dummy.position.set(b.x, by + 1.0 + 14 * bh, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(bs, bh, bs);
      dummy.updateMatrix();
      beamInst.setMatrixAt(i, dummy.matrix);
    }
    crystalInst.instanceMatrix.needsUpdate = true;
    ringInst.instanceMatrix.needsUpdate = true;
    beamInst.instanceMatrix.needsUpdate = true;
  };
  updateBeacons(0, null, false);

  animatedGroup.add(crystalInst, ringInst, beamInst);

  return {
    staticGroup,
    animatedGroup,
    updateBeacons,
    syncBeaconColors,
  };
}
