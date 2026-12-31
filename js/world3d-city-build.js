// V_121 (out of world3d.js): the ground, the roads, the houses and everything that stands in the city, in the order it is
// built. A generator: the opening screen draws between two slices (runSliced).
import * as THREE from '../vendor/three.module.min.js';
import {
  addInkOutline, buildAlligator3D, buildBoardwalkProps3D, buildBuilding3D, buildCafePatio3D, buildCruiseShip3D,
  buildFerrisWheel3D, buildFlamingo3D, buildFoodKiosk3D, buildFountain3D, buildHelipad3D, buildHotelClimb3D,
  buildHydrant3D, buildLanternGarland3D, buildLifeguardTower3D, buildMeowamiSign3D, buildObservatory3D, buildPalmTree,
  buildPortCrane3D, buildRollerCoaster3D, buildShopWorker3D, buildSoccerBall3D, buildStadium3D, buildStreetBench3D,
  buildStreetLamp3D, buildStuntRamp3D, buildSuspensionBridge3D, buildTrafficLight3D, buildUmbrella, crayonMat,
  crayonTexture,
} from './world3d-art.js?v=137';
import { batchStaticMeshes, compactMaterialGroups, freezeStatic } from './world3d-batch.js?v=137';
import { INTERSECTIONS, doorPoint, roadSegments } from './world3d-city-logic.js?v=137';
import { CROWD } from './world3d-crowd-logic.js?v=137';
import { SOCCER_PITCH } from './world3d-events.js?v=137';
import {
  BUILDINGS, HOTEL_PLATFORMS, PLATFORMS, SHOPS, STUNT_RAMPS, WORLD, getGroundHeight, isWaterPoint,
  resolveBuildingCollisions,
} from './world3d-logic.js?v=137';
import { buildRegionWorld3D } from './world3d-regions.js?v=137';
import { buildingExteriorSeats, landmarkWorldSeats, propSeatsFor } from './world3d-seats-logic.js?v=137';
import { isInVietnamLandmark, resolveVietnamCollisions } from './world3d-vietnam-logic.js?v=137';
import { buildVietnamWorld3D } from './world3d-vietnam.js?v=137';

/** Check whether a world (x, z) point is free of roads, water, all 200 buildings, doorways, and landmarks. */
export function isWorldSpotClear(x, z, {
  margin = 2.4,
  avoidRoads = true,
  avoidDoors = true,
  placed = null,
  minPlacedGap = 4.5,
} = {}) {
  if (x < WORLD.minX + 6 || x > WORLD.oceanMaxX - 10 || z < WORLD.minZ + 6 || z > WORLD.maxZ - 6) return false;
  if (isWaterPoint(x, z)) return false;

  if (avoidRoads) {
    for (const seg of roadSegments(WORLD)) {
      if (seg.axis === 'x') {
        if (z >= seg.min - 2 && z <= seg.max + 2 && Math.abs(x - seg.at) < 8.4 + margin) return false;
      } else if (x >= seg.min - 2 && x <= seg.max + 2 && Math.abs(z - seg.at) < 8.4 + margin) {
        return false;
      }
    }
  }

  // Spawn clearing, Fountain, Observatory Hill, Runway, Stadium, Boardwalk Props, Amusement Rides, Port Cranes, Helipad
  if (Math.hypot(x - 0, z - 14) < 9.0) return false;
  if (Math.hypot(x - 56, z - 56) < 11.5) return false;
  if (Math.hypot(x + 252, z + 88) < 22.0) return false;
  if (Math.hypot(x - 186, z - 70) < 9.5) return false;
  if (Math.hypot(x - 282, z - 182) < 13.0 || Math.hypot(x - 222, z - 206) < 13.0) return false;
  if (x >= -188 && x <= 118 && z >= -295 && z <= -248) return false; // Runway
  if (x >= 34 && x <= 78 && z >= 162 && z <= 198) return false; // Stadium at (56, 180)
  if (x >= 286 && x <= 314 && z >= 14 && z <= 56) return false; // Suspension Bridge
  if (x >= 177 && x <= 196 && z >= -44 && z <= 24) return false; // Boardwalk court & gym
  if (x >= 208 && x <= 288 && z >= -128 && z <= -96) return false; // Roller Coaster + Ferris Wheel
  if (Math.hypot(x - 194, z - 42) < 5.5 || Math.hypot(x - 194, z + 56) < 5.5) return false; // Lifeguard towers
  if (isInVietnamLandmark(x, z, margin)) return false;

  for (const p of PLATFORMS) {
    if (p.roof) continue; // V_18 roofs: props near buildings are fine
    if (x >= p.minX - (margin + 1.5) && x <= p.maxX + (margin + 1.5) && z >= p.minZ - (margin + 1.5) && z <= p.maxZ + (margin + 1.5)) {
      return false;
    }
  }

  const col = resolveBuildingCollisions(x, z, margin, BUILDINGS, 0, { solidEnterable: true });
  if (col.hit) return false;
  if (resolveVietnamCollisions(x, z, margin + 0.6, 0).hit) return false;

  if (avoidDoors) {
    for (const b of BUILDINGS) {
      const dp = doorPoint(b, 1.9);
      if (Math.abs(x - dp.x) < 3.4 && Math.abs(z - dp.z) < 3.4) return false;
    }
  }

  if (placed) {
    for (const [px, pz] of placed) {
      if (Math.hypot(x - px, z - pz) < minPlacedGap) return false;
    }
  }
  return true;
}

export function* buildCity(world) {
  world._propItems = [];
  const ext = world.exteriorGroup;

  // 1. Expanded Mainland Grass (500m x 1120m: x = -320..180, z = -310..810)
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(500, 1120),
    new THREE.MeshToonMaterial({ map: crayonTexture('#8fd16a', 1, { border: false, repeat: 56 }) }),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(-70, 0, 250);
  grass.receiveShadow = true;
  ext.add(grass);

  yield;
  // 2. Đầm Lầy Cá Sấu Xanh (SW: x = -320..-120, z = 120..310)
  const swampWater = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 190),
    new THREE.MeshToonMaterial({ map: crayonTexture('#3b8f6e', 18, { border: false, repeat: 18 }) }),
  );
  swampWater.rotation.x = -Math.PI / 2;
  swampWater.position.set(-220, 0.04, 215);
  ext.add(swampWater);

  // Wooden swamp decks & docks so swamp buildings and airboat sit cleanly above the marsh
  for (const [dx, dz, dw, dd] of [
    [-166, 148, 22, 20],
    [-166, 190, 24, 20],
    [-268, 166, 22, 20],
    [-142, 132, 18, 12],
  ]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(dw, 0.38, dd), crayonMat('#b57b45', 71));
    deck.position.set(dx, 0.19, dz);
    deck.receiveShadow = true;
    addInkOutline(deck);
    ext.add(deck);
  }

  for (const [gx, gz, yaw] of [
    [-145, 185, 0.8], [-195, 165, -1.2], [-210, 210, 2.3],
    [-240, 235, 0.2], [-160, 250, -0.7], [-285, 220, 1.5],
  ]) {
    const gator = buildAlligator3D(Math.abs(gx));
    gator.position.set(gx, 0.05, gz);
    gator.rotation.y = yaw;
    ext.add(gator);
  }

  yield;
  // 3. Đồi Hoàng Hôn (Sunset Hills, Far West) + Raised Hill Terrace + Rotating Observatory!
  const hillBase = new THREE.Mesh(
    new THREE.CylinderGeometry(13, 17, 2.4, 14),
    crayonMat('#78c858', 770, { border: false }),
  );
  hillBase.position.set(-252, 1.2, -88);
  hillBase.receiveShadow = true;
  addInkOutline(hillBase, 35);
  ext.add(hillBase);

  world.observatory = buildObservatory3D(world.nightGlowList);
  world.observatory.position.set(-252, 2.4, -88);
  ext.add(world.observatory);

  for (const [hx, hz, r, h] of [[-312, -92, 16, 7], [-312, 12, 18, 8], [-312, 92, 15, 6]]) {
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.65, r, h, 12), crayonMat('#78c858', 770, { border: false }));
    mound.position.set(hx, h / 2, hz);
    mound.receiveShadow = true;
    addInkOutline(mound, 35);
    ext.add(mound);
  }

  yield;
  // 4. Meo Air Runway (North: x = -175..105, z = -296..-248) + Giant Hilltop Sign!
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 34),
    new THREE.MeshToonMaterial({ map: crayonTexture('#4a4850', 22, { border: false, repeat: 18 }) }),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(-35, 0.06, -272);
  runway.receiveShadow = true;
  ext.add(runway);

  const whiteMat = new THREE.MeshBasicMaterial({ color: '#fbf7ec' });
  const whiteQuads = [];
  for (let rx = -162; rx <= 92; rx += 12) {
    whiteQuads.push([rx, 0.08, -272, 6.0, 0.75]);
  }
  for (const tx of [-170, 100]) {
    for (let tz = -284; tz <= -260; tz += 6) {
      whiteQuads.push([tx, 0.08, tz, 5.5, 1.4]);
    }
  }

  // Giant "★ MÈOWAMI CITY ★" Hilltop Sign behind Meo Air Runway
  const meowamiSign = buildMeowamiSign3D(world.nightGlowList);
  meowamiSign.position.set(-35, 0, -315);
  ext.add(meowamiSign);

  yield;
  // 5. Golden Ocean Beach (x = 178..208; ocean & animated shore foam are provided by outsideVista)
  const beach = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 1120),
    new THREE.MeshToonMaterial({ map: crayonTexture('#ffe28a', 2, { border: false, repeat: 30 }) }),
  );
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(193, 0.03, 250);
  beach.receiveShadow = true;
  ext.add(beach);

  yield;
  // 6. Bến Tàu Giải Trí (Amusement Pier: x = 200..292, z = -158..-96) + Ferris Wheel + Roller Coaster!
  const amuseDeck = new THREE.Mesh(new THREE.BoxGeometry(96, 0.6, 62), crayonMat('#f2b5d4', 86));
  amuseDeck.position.set(246, 0.15, -127);
  amuseDeck.receiveShadow = true;
  addInkOutline(amuseDeck);
  ext.add(amuseDeck);

  world.rollerCoaster = buildRollerCoaster3D(world.nightGlowList);
  world.rollerCoaster.position.set(232, 0.45, -112);
  ext.add(world.rollerCoaster);

  world.ferris = buildFerrisWheel3D(world.nightGlowList);
  world.ferris.group.position.set(274, 0.45, -112);
  world.ferris.group.rotation.y = Math.PI / 2;
  ext.add(world.ferris.group);

  yield;
  // 7. Cầu Gỗ + Đảo Đôi Mèo Con (North & South Islands + Suspension Bridge!)
  const pierDeck = new THREE.Mesh(new THREE.BoxGeometry(52, 0.45, 12), crayonMat('#d49a6a', 55));
  pierDeck.position.set(226, 0.22, 0);
  pierDeck.receiveShadow = true;
  addInkOutline(pierDeck);
  ext.add(pierDeck);

  const pierPostGeo = new THREE.BoxGeometry(0.5, 1.9, 0.5);
  const pierPostMat = crayonMat('#8f5d38', 1);
  for (let px = 202; px <= 248; px += 6) {
    for (const pz of [-5.4, 5.4]) {
      const post = new THREE.Mesh(pierPostGeo, pierPostMat);
      post.position.set(px, 0.72, pz);
      addInkOutline(post);
      ext.add(post);
    }
  }

  // North Island (keysNorth: x = 248..348, z = -58..22)
  const northSand = new THREE.Mesh(new THREE.BoxGeometry(100, 0.5, 80), crayonMat('#ffe599', 82));
  northSand.position.set(298, 0.02, -18);
  northSand.receiveShadow = true;
  addInkOutline(northSand);
  const northGrass = new THREE.Mesh(new THREE.BoxGeometry(84, 0.14, 64), crayonMat('#8fd16a', 83));
  northGrass.position.set(298, 0.28, -18);
  ext.add(northSand, northGrass);

  // Suspension Bridge (keysBridge: x = 292..308, z = 18..52)
  const bridge = buildSuspensionBridge3D(world.nightGlowList);
  bridge.position.set(300, 0, 35);
  ext.add(bridge);

  // South Island (keysSouth: x = 256..352, z = 48..120)
  const southSand = new THREE.Mesh(new THREE.BoxGeometry(96, 0.5, 72), crayonMat('#ffe599', 84));
  southSand.position.set(304, 0.02, 84);
  southSand.receiveShadow = true;
  addInkOutline(southSand);
  const southGrass = new THREE.Mesh(new THREE.BoxGeometry(80, 0.14, 56), crayonMat('#8fd16a', 85));
  southGrass.position.set(304, 0.28, 84);
  ext.add(southSand, southGrass);

  yield;
  // 8. Cảng Mèowami (portPier: x = 200..296, z = 148..218) + Harbor Cranes + Cruise Ship ("DU THUYỀN MEO")!
  const portDeck = new THREE.Mesh(new THREE.BoxGeometry(100, 0.6, 70), crayonMat('#c9c5bc', 88));
  portDeck.position.set(246, 0.22, 183);
  portDeck.receiveShadow = true;
  addInkOutline(portDeck);
  ext.add(portDeck);

  const crane1 = buildPortCrane3D();
  crane1.position.set(282, 0.52, 182);
  ext.add(crane1);

  const crane2 = buildPortCrane3D();
  crane2.position.set(222, 0.52, 206);
  crane2.rotation.y = -Math.PI / 2;
  ext.add(crane2);

  world.cruiseShip = buildCruiseShip3D(world.nightGlowList);
  world.cruiseShip.position.set(324, 0.1, 183);
  ext.add(world.cruiseShip);

  yield;
  // 9. Sân Đua & Công Viên Nhào Lộn + 4 Stunt Ramps + Khu Đại Học Stadium!
  const stuntPad = new THREE.Mesh(
    new THREE.PlaneGeometry(93, 93),
    new THREE.MeshToonMaterial({ map: crayonTexture('#68646e', 24, { border: false, repeat: 8 }) }),
  );
  stuntPad.rotation.x = -Math.PI / 2;
  stuntPad.position.set(-168.5, 0.05, -168.5);
  stuntPad.receiveShadow = true;
  ext.add(stuntPad);

  for (const ramp of STUNT_RAMPS) {
    ext.add(buildStuntRamp3D(ramp));
  }

  const stadium = buildStadium3D(world.nightGlowList);
  stadium.position.set(56, 0, 180);
  ext.add(stadium);

  world.soccerBallMesh = buildSoccerBall3D();
  world.soccerBallMesh.position.set(SOCCER_PITCH.cx, 0.52, SOCCER_PITCH.cz);
  ext.add(world.soccerBallMesh);

  yield;
  // 10. Expanded City Road Grid + Raised Sidewalk Curbs + Instanced Dashes & Crosswalks + Dual-Axis Traffic Lights!
  const roadMat = new THREE.MeshToonMaterial({ map: crayonTexture('#58555c', 4, { border: false, repeat: 28 }) });
  const dashMat = new THREE.MeshBasicMaterial({ color: '#ffe14d' });
  const sidewalkMat = new THREE.MeshToonMaterial({ map: crayonTexture('#ece6d8', 5, { border: false, repeat: 12 }) });
  const curbMat = new THREE.MeshToonMaterial({ map: crayonTexture('#fff7e8', 6, { border: false, repeat: 4 }) });
  const swGeo = new THREE.BoxGeometry(92, 0.14, 92);

  const curbSpecs = [];
  const pushBlockCurb = (cx, cz, bw, bd) => {
    curbSpecs.push([cx, 0.1, cz - bd / 2 + 0.55, bw, 0.2, 1.1]);
    curbSpecs.push([cx, 0.1, cz + bd / 2 - 0.55, bw, 0.2, 1.1]);
    curbSpecs.push([cx - bw / 2 + 0.55, 0.1, cz, 1.1, 0.2, bd - 2.2]);
    curbSpecs.push([cx + bw / 2 - 0.55, 0.1, cz, 1.1, 0.2, bd - 2.2]);
  };

  for (const bx of [-168, -56, 56]) {
    for (const bz of [-168, -56, 56, 168, 392, 504]) {
      if ((bx === 56 && bz === 56) || (bx === 56 && bz === 168)) continue;
      if (bx === -168 && (bz === -168 || bz === 168)) continue;
      if (bx === -168 && bz >= 392) continue; // Hồ Hoàn Kiếm & Chùa Một Cột / Khuê Văn Các keep their own paved stone shores
      const sw = new THREE.Mesh(swGeo, sidewalkMat);
      sw.position.set(bx, 0.07, bz);
      sw.receiveShadow = true;
      ext.add(sw);
      pushBlockCurb(bx, bz, 92, 92);
    }
  }
  const swEastGeo = new THREE.BoxGeometry(36, 0.14, 92);
  for (const bz of [-168, -56, 56, 168, 392, 504, 616, 736]) {
    const swEast = new THREE.Mesh(swEastGeo, sidewalkMat);
    swEast.position.set(140, 0.07, bz);
    swEast.receiveShadow = true;
    ext.add(swEast);
    pushBlockCurb(140, bz, 36, 92);
  }

  // Instanced raised pastel crayon curb strips along block edges (1 draw call!)
  if (curbSpecs.length) {
    const curbGeo = new THREE.BoxGeometry(1, 1, 1);
    const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, curbSpecs.length);
    const dummy = new THREE.Object3D();
    curbSpecs.forEach(([x, y, z, w, h, d], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      curbInst.setMatrixAt(i, dummy.matrix);
    });
    curbInst.instanceMatrix.needsUpdate = true;
    curbInst.receiveShadow = true;
    ext.add(curbInst);
  }

  const dashQuads = [];

  // Road Grid (single source of truth: roadSegments(WORLD))
  for (const seg of roadSegments(WORLD)) {
    const len = seg.max - seg.min;
    const mid = (seg.min + seg.max) / 2;
    if (seg.axis === 'x') {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.roadWidth, len), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(seg.at, 0.04, mid);
      road.receiveShadow = true;
      ext.add(road);

      for (let z = seg.min + 6; z <= seg.max - 6; z += 9) {
        if (WORLD.roadsZ.some((rz) => Math.abs(z - rz) < 10)) continue;
        dashQuads.push([seg.at, 0.06, z, 0.45, 3.6]);
      }
    } else {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(len, WORLD.roadWidth), roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(mid, 0.05, seg.at);
      road.receiveShadow = true;
      ext.add(road);

      for (let x = seg.min + 6; x <= seg.max - 6; x += 9) {
        if (WORLD.roadsX.some((rx) => Math.abs(x - rx) < 10)) continue;
        dashQuads.push([x, 0.07, seg.at, 3.6, 0.45]);
      }
    }
  }

  // V_64 / V_137: 18 Iconic Vietnamese Popular Places (static group frozen, animated group skipped from batching/cull)
  const vn = buildVietnamWorld3D(world.nightGlowList);
  world._vietnamAnimGroup = vn.animatedGroup;
  world._vietnamJunkBoats = vn.junkBoats;
  world._vietnamLanterns = vn.floatingLanterns;
  world._vietnamSampanBoats = vn.sampanBoats;
  world._vietnamWaterwheels = vn.waterwheels;
  world._vietnamClouds = vn.summitClouds;
  world._frozenRoots = world._frozenRoots || [];
  freezeStatic(vn.staticGroup);
  world._frozenRoots.push(vn.staticGroup);
  ext.add(vn.staticGroup, vn.animatedGroup);

  // V_67: All 16 regional biomes, 12 threshold border gates, signature props & 16 Waypoint Beacons
  world._regionsSys = buildRegionWorld3D(world.nightGlowList, {
    getGroundHeight: (x, z) => getGroundHeight(x, 0, z, PLATFORMS),
    isSpotClear: (x, z, o) => isWorldSpotClear(x, z, o),
  });
  world._regionsSys.syncBeaconColors(world.unlockedBeacons);
  world._regionsSys.updateBeacons(0, world.unlockedBeacons, world._reducedMotion);
  freezeStatic(world._regionsSys.staticGroup);
  world._frozenRoots.push(world._regionsSys.staticGroup);
  ext.add(world._regionsSys.staticGroup, world._regionsSys.animatedGroup);

  // White Crosswalks + Synced Dual-Axis Traffic Lights at Major Intersections!
  // V_57: a zebra on all four sides, on the sidewalk line where walkers cross (CROWD.sidewalkM).
  for (const [ix, iz] of INTERSECTIONS) {
    for (const side of [-1, 1]) {
      for (let k = -6; k <= 6; k += 2) {
        whiteQuads.push([ix + k, 0.075, iz + side * CROWD.sidewalkM, 1.1, 3.0]);
        whiteQuads.push([ix + side * CROWD.sidewalkM, 0.075, iz + k, 3.0, 1.1]);
      }
    }
    const tlNS = buildTrafficLight3D();
    tlNS.group.position.set(ix + 9.2, 0, iz - 9.2);
    tlNS.axis = 'ns';
    ext.add(tlNS.group);
    world.trafficLights.push(tlNS);
    world._propItems.push({ kind: 'signal', x: ix + 9.2, z: iz - 9.2, obj: tlNS.group });

    const tlEW = buildTrafficLight3D();
    tlEW.group.position.set(ix - 9.2, 0, iz + 9.2);
    tlEW.group.rotation.y = Math.PI / 2;
    tlEW.axis = 'ew';
    ext.add(tlEW.group);
    world.trafficLights.push(tlEW);
    world._propItems.push({ kind: 'signal', x: ix - 9.2, z: iz + 9.2, obj: tlEW.group });
  }

  const addInstancedQuads = (quads, mat) => {
    if (!quads.length) return;
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const inst = new THREE.InstancedMesh(geo, mat, quads.length);
    const dummy = new THREE.Object3D();
    quads.forEach(([x, y, z, w, d], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, 1, d);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    ext.add(inst);
  };
  addInstancedQuads(dashQuads, dashMat);
  addInstancedQuads(whiteQuads, whiteMat);

  // Glowing Night Puddles across Central, Lantern Market & Beach Avenues
  const puddleGeo = new THREE.CircleGeometry(2.8, 12);
  const puddleCoords = [
    [4, -14, '#ff4fd8'], [-4, 18, '#4df5ff'], [108, -32, '#ff4fd8'],
    [116, 12, '#4df5ff'], [-108, -16, '#ffe14d'], [4, -152, '#ff4fd8'],
    [164, -16, '#4df5ff'], [4, 152, '#7cff6b'], [-112, 64, '#ff4fd8'],
    [56, -112, '#4df5ff'],
  ];
  for (const [px, pz, col] of puddleCoords) {
    const pMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08 });
    const puddle = new THREE.Mesh(puddleGeo, pMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(px, 0.072, pz);
    ext.add(puddle);
    world.nightPuddles.push(pMat);
  }

  // Phố Đêm Đèn Lồng Overhead Red/Gold Lantern Garlands!
  for (const [lx, lz, rot] of [
    [0, -196, 0], [0, -168, 0], [0, -140, 0],
    [-56, -168, 0], [56, -168, 0], [-56, -112, Math.PI / 2], [56, -112, Math.PI / 2],
  ]) {
    const garland = buildLanternGarland3D(18, world.nightGlowList);
    garland.position.set(lx, 0, lz);
    garland.rotation.y = rot;
    ext.add(garland);
  }

  yield;
  // 11. VIP Pink Carpet, Central Park Fountain, ALL 180 Layered Buildings (with Distance LOD) + Shop Workers + Hotel Climb!
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(18, 16), crayonMat('#ff8fc8', 77));
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(28, 0.16, -26);
  ext.add(carpet);

  ext.add(buildFountain3D(56, 56));

  world.buildingLodItems = [];
  world.friendBillboards = [];
  world._frozenRoots = world._frozenRoots || [];
  world._worldSpots = landmarkWorldSeats();
  world._batchStats = { before: 0, after: 0 };
  for (const [i, b] of BUILDINGS.entries()) {
    yield 0.08 + 0.3 * (i / BUILDINGS.length);
    const mesh = buildBuilding3D(b, i, world.nightGlowList);
    world._worldSpots.push(...buildingExteriorSeats(b, mesh.userData?.roofInfo));
    // V_21: one draw per material instead of ~110 small meshes and outlines per building.
    const skip = new Set([mesh.userData?.detailGroup].filter(Boolean));
    const st = batchStaticMeshes(mesh, { skip, transparent: true });
    if (mesh.userData?.detailGroup) batchStaticMeshes(mesh.userData.detailGroup); // V_72: nothing in it moves
    world._batchStats.before += st.before;
    world._batchStats.after += st.after;
    world._batchStats.groupsSaved = (world._batchStats.groupsSaved || 0) + compactMaterialGroups(mesh);
    ext.add(mesh);
    // V_44: buildings never move: freeze their matrices (frozenAudit in e2e checks nothing moves later).
    freezeStatic(mesh);
    world._frozenRoots.push(mesh);
    if (mesh.userData?.detailGroup) {
      mesh.userData.detailGroup.userData.lodDetail = true; // V_87: shown and hidden by _updateBuildingLod only
      world.buildingLodItems.push({
        x: b.x,
        z: b.z,
        root: mesh,
        detailGroup: mesh.userData.detailGroup,
        kitWork: mesh.userData.kitWork || null,
        setNear: mesh.userData.setNear || null,
        kit: null,
        near: false,
      });
    }
    if (mesh.userData?.friendBillboard) {
      world.friendBillboards.push(mesh.userData.friendBillboard);
    }
  }
  ext.add(buildHotelClimb3D(HOTEL_PLATFORMS));

  world.shopWorkers = SHOPS.map((shop, i) => {
    const w = buildShopWorker3D(shop, i);
    ext.add(w.root);
    return { shop, mesh: w };
  });

  // 12. Beach Boardwalk Props (shifted onto Bãi Biển Mèo Vàng), Lifeguard Towers & Helipad!
  const bw = buildBoardwalkProps3D(world.nightGlowList);
  bw.position.set(112, 0, -6);
  ext.add(bw);

  for (const [lx, lz] of [[194, 42], [194, -56]]) {
    const lg = buildLifeguardTower3D();
    lg.position.set(lx, 0, lz);
    ext.add(lg);
  }

  const hpad = buildHelipad3D();
  hpad.position.set(186, 0, 70);
  ext.add(hpad);

  // 13. Street Vibrancy Props (Collision-Verified Against ALL 180 Buildings & Roads!):
  //     18+ Street-Food Kiosks, 24+ Café Patios, Street Lamps, Benches, Hydrants, Palm Clusters, Flamingos & Umbrellas!
  const placedProps = [];

  // 13a. Street-Food / Boba Kiosks (target 18+ across avenues, night market, boardwalk, park, campus, pier, islands)
  const kioskCandidates = [
    [13, -46, Math.PI / 2], [13, 46, Math.PI / 2], [-13, -46, -Math.PI / 2], [-13, 46, -Math.PI / 2],
    [99, -46, -Math.PI / 2], [99, 46, -Math.PI / 2], [125, -46, Math.PI / 2], [125, 46, Math.PI / 2],
    [13, -158, Math.PI / 2], [-13, -158, -Math.PI / 2], [56, -126, 0], [-56, -126, 0],
    [13, 158, Math.PI / 2], [-13, 158, -Math.PI / 2], [99, 158, -Math.PI / 2], [125, 158, Math.PI / 2],
    [182, -62, -Math.PI / 2], [182, 46, -Math.PI / 2], [218, -142, 0], [268, -142, 0],
    [272, -32, 0], [318, 66, Math.PI], [230, 166, 0], [-126, -46, -Math.PI / 2],
    [-126, 46, -Math.PI / 2], [-98, -46, Math.PI / 2], [-98, 46, Math.PI / 2], [-238, -28, -Math.PI / 2],
    [38, 40, 0.7], [74, 40, -0.7], [38, 72, 2.4], [74, 72, -2.4],
    [-56, -98, 0], [56, -98, 0], [-56, 98, Math.PI], [56, 98, Math.PI],
  ];
  world.kiosks = [];
  let kioskCount = 0;
  for (const [kx, kz, rot] of kioskCandidates) {
    if (kioskCount >= 18) break;
    if (!isWorldSpotClear(kx, kz, { margin: 2.4, placed: placedProps, minPlacedGap: 8.0 })) continue;
    const kiosk = buildFoodKiosk3D(kioskCount + 1, world.nightGlowList);
    kiosk.position.set(kx, 0, kz);
    const kioskItem = { kind: 'kiosk', x: kx, z: kz, obj: kiosk };
    world._propItems.push(kioskItem);
    world._worldSpots.push(...propSeatsFor('kiosk', kx, kz, rot, kioskItem));
    kiosk.rotation.y = rot;
    ext.add(kiosk);
    world.kiosks.push({ x: kx, z: kz });
    placedProps.push([kx, kz]);
    kioskCount++;
  }
  // Avenue-edge fallback sweep if needed to guarantee >= 18 kiosks
  if (kioskCount < 18) {
    for (const rx of [-112, 0, 112]) {
      for (const side of [-12.2, 12.2]) {
        for (let z = -196; z <= 196 && kioskCount < 18; z += 28) {
          const kx = rx + side;
          if (!isWorldSpotClear(kx, z, { margin: 2.4, placed: placedProps, minPlacedGap: 10.0 })) continue;
          const kiosk = buildFoodKiosk3D(kioskCount + 1, world.nightGlowList);
          kiosk.position.set(kx, 0, z);
          const rot = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          const kioskItem = { kind: 'kiosk', x: kx, z: z, obj: kiosk };
          world._propItems.push(kioskItem);
          world._worldSpots.push(...propSeatsFor('kiosk', kx, z, rot, kioskItem));
          kiosk.rotation.y = rot;
          ext.add(kiosk);
          world.kiosks.push({ x: kx, z });
          placedProps.push([kx, z]);
          kioskCount++;
        }
      }
    }
  }

  // 13b. Outdoor Sidewalk Café Patio Sets (target 24+ across plazas, parks, boardwalk, night market, campus, islands)
  world._patioSpots = [];
  const patioCandidates = [
    [40, 50], [72, 50], [40, 62], [72, 62], [56, 40], [56, 72],
    [182, -74], [182, -48], [182, 32], [182, 56], [190, -14], [190, 26],
    [212, -138], [244, -138], [276, -138],
    [268, -16], [286, -16], [316, -14], [284, 72], [312, 72], [296, 98],
    [226, 174], [254, 168],
    [14, -74], [-14, -74], [14, 74], [-14, 74], [98, -74], [126, -74], [98, 74], [126, 74],
    [14, -142], [-14, -142], [14, -184], [-14, -184], [44, -126], [-44, -126],
    [14, 142], [-14, 142], [14, 184], [-14, 184], [98, 142], [126, 142],
    [-98, -74], [-126, -74], [-98, 74], [-126, 74], [-238, 28], [-238, -42],
  ];
  let patioCount = 0;
  for (const [px, pz] of patioCandidates) {
    if (patioCount >= 24) break;
    if (!isWorldSpotClear(px, pz, { margin: 2.0, placed: placedProps, minPlacedGap: 5.2 })) continue;
    const patio = buildCafePatio3D(patioCount + 1);
    patio.position.set(px, 0, pz);
    const rot = (patioCount * 0.8) % (Math.PI * 2);
    const patioItem = { kind: 'cafe', x: px, z: pz, obj: patio };
    world._propItems.push(patioItem);
    world._worldSpots.push(...propSeatsFor('patio', px, pz, rot, patioItem));
    patio.rotation.y = rot;
    ext.add(patio);
    placedProps.push([px, pz]);
    world._patioSpots.push([px, pz]);
    patioCount++;
  }
  if (patioCount < 24) {
    for (const rz of [-112, 0, 112]) {
      for (const side of [-12.0, 12.0]) {
        for (let x = -196; x <= 152 && patioCount < 24; x += 24) {
          const pz = rz + side;
          if (!isWorldSpotClear(x, pz, { margin: 2.0, placed: placedProps, minPlacedGap: 6.5 })) continue;
          const patio = buildCafePatio3D(patioCount + 1);
          patio.position.set(x, 0, pz);
          const patioItem = { kind: 'cafe', x: x, z: pz, obj: patio };
          world._propItems.push(patioItem);
          world._worldSpots.push(...propSeatsFor('patio', x, pz, 0, patioItem));
          ext.add(patio);
          placedProps.push([x, pz]);
          world._patioSpots.push([x, pz]);
          patioCount++;
        }
      }
    }
  }

  // 13c. Street Lamps, Park Benches, Fire Hydrants, Palms, Flamingos & Beach Umbrellas (all collision-checked!)
  const lampSpots = [
    [9.2, -56], [-9.2, -56], [9.2, 56], [-9.2, 56],
    [102.8, -56], [121.2, -56], [102.8, 56], [121.2, 56],
    [158.8, -40], [158.8, 40], [9.2, -168], [-9.2, -168],
    [9.2, 168], [-9.2, 168], [-121.2, -56], [-121.2, 56],
    [-102.8, -56], [-102.8, 56], [9.2, -26], [-9.2, 26],
    [102.8, -168], [102.8, 168], [158.8, -156], [158.8, 156],
  ];
  for (const [lx, lz] of lampSpots) {
    if (!isWorldSpotClear(lx, lz, { margin: 0.7, avoidRoads: false, avoidDoors: true })) continue;
    const lamp = buildStreetLamp3D(world.nightGlowList);
    lamp.position.set(lx, 0, lz);
    world._propItems.push({ kind: 'lamp', x: lx, z: lz });
    if (lx > 0) lamp.rotation.y = Math.PI;
    ext.add(lamp);
  }

  const benchCoords = [
    [44, 44, 0.8], [68, 44, -0.8], [44, 68, 2.3], [68, 68, -2.3],
    [178, -28, -Math.PI / 2], [178, 30, -Math.PI / 2], [290, -10, 0.4], [296, 68, -0.4],
    [11, -28, Math.PI / 2], [-11, 28, -Math.PI / 2], [101, 28, -Math.PI / 2], [123, -28, Math.PI / 2],
    [11, -138, Math.PI / 2], [-11, 138, -Math.PI / 2],
  ];
  for (const [bx, bz, rot] of benchCoords) {
    if (!isWorldSpotClear(bx, bz, { margin: 1.2, avoidRoads: false, placed: placedProps, minPlacedGap: 3.0 })) continue;
    const bench = buildStreetBench3D(Math.abs(bx) + Math.abs(bz));
    bench.position.set(bx, 0, bz);
    const benchItem = { kind: 'bench', x: bx, z: bz, obj: bench };
    world._propItems.push(benchItem);
    world._worldSpots.push(...propSeatsFor('bench', bx, bz, rot, benchItem));
    bench.rotation.y = rot;
    ext.add(bench);
    placedProps.push([bx, bz]);
  }

  const hydrantCoords = [
    [9.5, -18], [-9.5, 18], [102.5, -18], [-102.5, 18],
    [9.5, 86], [158.5, -24], [9.5, -134], [-9.5, 134],
    [-121.5, -18], [121.5, 18], [9.5, 194], [-9.5, -194],
  ];
  for (const [hx, hz] of hydrantCoords) {
    if (!isWorldSpotClear(hx, hz, { margin: 0.6, avoidRoads: false, avoidDoors: true })) continue;
    const hyd = buildHydrant3D(Math.abs(hx) + Math.abs(hz));
    hyd.position.set(hx, 0, hz);
    world._propItems.push({ kind: 'hydrant', x: hx, z: hz, obj: hyd });
    ext.add(hyd);
  }

  const palmCoords = [
    // Bãi Biển Mèo Vàng Promenade
    [176, -84], [176, -52], [176, -18], [176, 18], [176, 52], [176, 84],
    [194, -84], [194, -22], [194, 88], [178, -96], [178, 96],
    // Đảo Đôi Mèo Con (North & South)
    [256, -46], [284, -48], [340, -46], [260, 8], [336, 8],
    [264, 58], [340, 58], [266, 108], [340, 108], [330, -24], [332, 84],
    // Đầm Lầy Cá Sấu Xanh
    [-136, 138], [-192, 134], [-224, 154], [-146, 224], [-244, 210],
    // Công Viên Bút Sáp & Đại Lộ Thành Phố
    [34, 34], [78, 34], [34, 78], [78, 78],
    [12, -40], [44, -40], [-14, 14], [-100, -14], [-242, -52], [-242, 52],
    [101, -96], [101, 96], [-101, -96], [-101, 96], [11, -96], [-11, 96],
    [123, -96], [123, 96], [11, 126], [-11, -126], [101, 126], [101, -126],
  ];
  palmCoords.forEach(([px, pz], i) => {
    // Swamp palms intentionally sit in marshland, so only reject building/road/door overlaps for non-swamp
    const inSwamp = px < -120 && pz > 120;
    if (!inSwamp && !isWorldSpotClear(px, pz, { margin: 1.4, avoidRoads: true, avoidDoors: true, placed: placedProps, minPlacedGap: 3.4 })) {
      return;
    }
    const palm = buildPalmTree(i * 7 + 3, 6.8 + (i % 3) * 1.1);
    palm.position.set(px, 0, pz);
    world._propItems.push({ kind: 'palm', x: px, z: pz });
    palm.rotation.y = i * 1.3;
    ext.add(palm);
    placedProps.push([px, pz]);
  });

  for (const [fx, fz, rot] of [
    [196, -16, 0.5], [198, -12, -0.4],
    [256, -8, 1.1], [258, -4, -0.9],
    [318, 96, 0.6], [322, 100, -0.8],
  ]) {
    const fl = buildFlamingo3D(Math.abs(fx));
    fl.position.set(fx, 0, fz);
    fl.rotation.y = rot;
    ext.add(fl);
  }

  const umbrellaColors = ['#ff7eb6', '#ffe14d', '#7ce8c8', '#ff6b6b', '#b892ff'];
  [[196, -70], [196, -34], [196, 10], [196, 56], [284, -8], [292, 98]].forEach(([ux, uz], i) => {
    const umb = buildUmbrella(umbrellaColors[i % umbrellaColors.length], i * 11 + 2);
    umb.position.set(ux, 0, uz);
    ext.add(umb);
    world._worldSpots.push(...propSeatsFor('umbrella', ux, uz, 0, null));
  });
}
