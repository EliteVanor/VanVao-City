// Phố Mèo street life scene: instanced scooters, plastic-stool cafés, power lines with perched birds,
// plaza pigeons that scatter, ocean sun glints and beach footprints. About 20 draw calls in total.
import * as THREE from '../vendor/three.module.min.js';
import { NearInstances, NearSet } from './world3d-near.js?v=134';
import { PAINT_ORDER } from './world3d-paint-logic.js?v=134';
import { crayonMat, INK_HEX } from './world3d-art.js?v=134';
import {
  planStreetLife, planPigeons, stepPigeon, lively, wireHeight,
  createFootprintTrail, stepFootprints, footprintAlpha, FOOTPRINT_RULES,
} from './world3d-streetlife-logic.js?v=134';

const _m = new THREE.Matrix4();
const _local = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function instanced(geo, mat, count, { shadow = false } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, count));
  mesh.count = count;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Several boxes [x, y, z, width, height, depth] as one shape. */
function boxesGeo(boxes) {
  const parts = boxes.map(([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed());
  const out = new THREE.BufferGeometry();
  for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2]]) out.setAttribute(key, new THREE.Float32BufferAttribute(parts.flatMap((g) => [...g.attributes[key].array]), size));
  for (const g of parts) g.dispose();
  return out;
}

// V_117: how many detail distances (75 m on a laptop) a part is drawn. The thin ones go first.
const FAR = { thin: 1, body: 1.7 };

/** World matrix for a prop at (x, y, z) with yaw, times a local offset/rotation/scale. */
function setPart(mesh, i, x, y, z, yaw, lx, ly, lz, { rx = 0, rz = 0, sx = 1, sy = 1, sz = 1, ryLocal = 0 } = {}) {
  _m.makeRotationY(yaw);
  _m.setPosition(x, y, z);
  _e.set(rx, ryLocal, rz);
  _q.setFromEuler(_e);
  _local.compose(_p.set(lx, ly, lz), _q, _s.set(sx, sy, sz));
  _m.multiply(_local);
  mesh.setMatrixAt(i, _m);
}

/**
 * Build all street life into `parent`. `isClear(x, z, margin)` filters sidewalk spots;
 * `isPlazaClear(x, z)` filters pigeon homes. Returns { update(dt, elapsed, ctx), stats, dispose }.
 */
export function buildStreetLife3D(parent, { isClear, isPlazaClear, nightGlowList = null } = {}) {
  const plan = planStreetLife({ isClear });
  const group = new THREE.Group();
  group.name = 'streetlife';
  parent.add(group);
  const owned = [];
  const own = (...objs) => { owned.push(...objs); return objs[0]; };
  const near = new NearSet();
  const nearby = (geo, mat, count, far, { shadow = false } = {}) => {
    const mesh = near.add(new NearInstances(geo, mat, count), far);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    return mesh;
  };

  // ---------- 1. Parked scooters (xe máy) ----------
  const white = crayonMat('#ffffff', 41, { border: false });
  const S = 1.5; // chunky toy scale to match the cats

  const ink = own(new THREE.MeshBasicMaterial({ color: INK_HEX }));
  const n = plan.scooters.length;
  const bodyGeo = own(new THREE.BoxGeometry(0.46, 0.42, 1.25));
  const shieldGeo = own(new THREE.BoxGeometry(0.5, 0.75, 0.14));
  const seatGeo = own(new THREE.BoxGeometry(0.4, 0.14, 0.7));
  const barGeo = own(new THREE.BoxGeometry(0.78, 0.07, 0.07));
  const wheelGeo = own(new THREE.CylinderGeometry(0.27, 0.27, 0.14, 12));
  const lampGeo = own(new THREE.SphereGeometry(0.1, 6, 5));
  for (const g of [bodyGeo, shieldGeo, seatGeo, barGeo, wheelGeo, lampGeo]) g.scale(S, S, S);
  const scBody = nearby(bodyGeo, white, n, FAR.body, { shadow: true });
  const scShield = nearby(shieldGeo, white, n, FAR.body);
  const scSeat = nearby(seatGeo, crayonMat('#3a2f2a', 42), n, FAR.body);
  const scBar = nearby(barGeo, ink, n, FAR.thin);
  const scWheel = nearby(wheelGeo, ink, n * 2, FAR.body);
  const scLamp = nearby(lampGeo, nightGlowList ? (() => {
    const m = own(new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.4 }));
    m.userData.minOpacity = 0.35; m.userData.maxOpacity = 1;
    nightGlowList.push(m);
    return m;
  })() : white, n, FAR.body);
  // V_26: which instances make up each scooter and café, so a car can knock them away.
  const pieces = { scooters: [], cafes: [] };
  plan.scooters.forEach((sc, i) => {
    pieces.scooters.push([[scBody, i], [scShield, i], [scSeat, i], [scBar, i], [scWheel, i * 2], [scWheel, i * 2 + 1], [scLamp, i]]);
    const { x, z, yaw } = sc;
    const sp = (mesh, idx, lx, ly, lz, o) => setPart(mesh, idx, x, 0, z, yaw, lx * S, ly * S, lz * S, o);
    sp(scBody, i, 0, 0.5, -0.05);
    sp(scShield, i, 0, 0.78, 0.55, { rx: -0.25 });
    sp(scSeat, i, 0, 0.78, -0.25);
    sp(scBar, i, 0, 1.16, 0.6);
    sp(scWheel, i * 2, 0, 0.27, 0.62, { rz: Math.PI / 2 });
    sp(scWheel, i * 2 + 1, 0, 0.27, -0.6, { rz: Math.PI / 2 });
    sp(scLamp, i, 0, 1.0, 0.64);
    _c.set(sc.color);
    scBody.setColorAt(i, _c);
    scShield.setColorAt(i, _c);
  });
  group.add(scBody, scShield, scSeat, scBar, scWheel, scLamp);

  // ---------- 2. Cà phê vỉa hè: low tables + plastic stools + cups ----------
  const stoolCount = plan.cafes.reduce((a, c) => a + c.stools, 0);
  const tableTopGeo = own(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 14));
  const tableLegGeo = own(new THREE.CylinderGeometry(0.06, 0.12, 0.42, 8));
  const stoolGeo = own(new THREE.CylinderGeometry(0.2, 0.24, 0.36, 10));
  const cupGeo = own(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 8));
  const steamGeo = own(new THREE.SphereGeometry(0.08, 6, 5));
  const C = 1.4;
  for (const g of [tableTopGeo, tableLegGeo, stoolGeo, cupGeo, steamGeo]) g.scale(C, C, C);
  const tTop = nearby(tableTopGeo, crayonMat('#8ad0ff', 43), plan.cafes.length, FAR.body);
  const tLeg = nearby(tableLegGeo, crayonMat('#fffdf5', 44), plan.cafes.length, FAR.body);
  const stools = nearby(stoolGeo, white, stoolCount, FAR.body, { shadow: true });
  const cups = nearby(cupGeo, crayonMat('#fffdf5', 45), plan.cafes.length * 2, FAR.thin);
  const steamMat = own(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }));
  const steam = nearby(steamGeo, steamMat, plan.cafes.length * 2, FAR.thin);
  // V_118: a board with stones on every table, one shape for all
  const gameGeo = own(boxesGeo([
    [0, 0, 0, 0.4, 0.03, 0.24],
    ...[[-0.15, -0.06], [-0.08, 0.05], [0, -0.05], [0.02, 0.07], [0.09, -0.06], [0.15, 0.04]].map(([x, z]) => [x, 0.03, z, 0.045, 0.035, 0.045]),
  ]));
  gameGeo.scale(C, C, C);
  const games = nearby(gameGeo, white, plan.cafes.length, FAR.thin);
  let si = 0;
  plan.cafes.forEach((cafe, ci) => {
    const { x, z, yaw } = cafe;
    const cp = (mesh, idx, lx, ly, lz, o) => setPart(mesh, idx, x, 0, z, yaw, lx * C, ly * C, lz * C, o);
    cp(tTop, ci, 0, 0.48, 0);
    cp(tLeg, ci, 0, 0.24, 0);
    cp(cups, ci * 2, 0.27, 0.57, 0.17);
    cp(cups, ci * 2 + 1, -0.27, 0.57, -0.17);
    cp(games, ci, 0, 0.52, 0);
    games.setColorAt(ci, _c.set(ci % 2 ? '#fff3cf' : '#e0a55a'));
    const cafeParts = [[tTop, ci], [tLeg, ci], [cups, ci * 2], [cups, ci * 2 + 1], [games, ci]];
    pieces.cafes.push(cafeParts);
    for (let k = 0; k < cafe.stools; k++) {
      cafeParts.push([stools, si]);
      const a = (k / cafe.stools) * Math.PI * 2 + 0.3;
      cp(stools, si, Math.cos(a) * 0.78, 0.18, Math.sin(a) * 0.78);
      const red = !(cafe.blue ^ (k % 3 === 2));
      stools.setColorAt(si, _c.set(red ? '#ff4d5e' : '#3d8bff'));
      si++;
    }
  });
  group.add(tTop, tLeg, stools, cups, steam, games);

  // ---------- 3. Power poles, sagging wires, tangles and perched birds ----------
  const poleGeo = own(new THREE.CylinderGeometry(0.13, 0.17, 1, 8));
  const armGeo = own(new THREE.BoxGeometry(1.5, 0.12, 0.12));
  const knotGeo = own(new THREE.TorusGeometry(0.34, 0.07, 4, 10));
  const poleMat = crayonMat('#b9b2a6', 46);
  const poles = instanced(poleGeo, poleMat, plan.poles.length, { shadow: true });
  const arms = instanced(armGeo, poleMat, plan.poles.length);
  const knots = nearby(knotGeo, ink, plan.poles.length * 2, FAR.body);
  plan.poles.forEach((p, i) => {
    const yaw = 0;
    setPart(poles, i, p.x, 0, p.z, yaw, 0, p.h / 2, 0, { sy: p.h });
    setPart(arms, i, p.x, 0, p.z, yaw, 0, p.h - 0.3, 0, { ryLocal: (i % 2) * Math.PI / 2 });
    // The famous Saigon wire tangle: two crooked loops near the top of each pole.
    setPart(knots, i * 2, p.x, 0, p.z, yaw, 0.1, p.h - 1.0, 0, { rx: 1.2, rz: 0.4 + i, sx: 1.2, sy: 1, sz: 0.8 });
    setPart(knots, i * 2 + 1, p.x, 0, p.z, yaw, -0.08, p.h - 1.35, 0.05, { rx: 0.4, rz: 1.9 + i, sx: 0.9, sy: 1.1, sz: 1 });
  });
  group.add(poles, arms, knots);

  const SEG = 10;
  const strands = 3;
  const wirePts = new Float32Array(plan.wires.length * strands * SEG * 2 * 3);
  let wp = 0;
  const wireAt = (w, t, strand) => {
    const a = plan.poles[w.a];
    const b = plan.poles[w.b];
    return [a.x + (b.x - a.x) * t, wireHeight(a.h, b.h, t, strand), a.z + (b.z - a.z) * t];
  };
  plan.wires.forEach((w) => {
    for (let st = 0; st < strands; st++) {
      for (let k = 0; k < SEG; k++) {
        const p0 = wireAt(w, k / SEG, st);
        const p1 = wireAt(w, (k + 1) / SEG, st);
        wirePts.set(p0, wp); wp += 3;
        wirePts.set(p1, wp); wp += 3;
      }
    }
  });
  const wireGeo = own(new THREE.BufferGeometry());
  wireGeo.setAttribute('position', new THREE.BufferAttribute(wirePts, 3));
  const wireMat = own(new THREE.LineBasicMaterial({ color: 0x2b2522 }));
  const wires = new THREE.LineSegments(wireGeo, wireMat);
  wires.frustumCulled = false;
  group.add(wires);

  const birdBodyGeo = own(new THREE.SphereGeometry(0.16, 8, 6));
  const birdHeadGeo = own(new THREE.SphereGeometry(0.1, 8, 6));
  const birdMat = crayonMat('#4a4560', 47);
  const birdBodies = nearby(birdBodyGeo, birdMat, plan.birds.length, FAR.thin);
  const birdHeads = nearby(birdHeadGeo, birdMat, plan.birds.length, FAR.thin);
  plan.birds.forEach((b, i) => {
    const w = plan.wires[b.wire];
    const [x, y, z] = wireAt(w, b.t, b.strand);
    const pa = plan.poles[w.a];
    const pb = plan.poles[w.b];
    const yaw = Math.atan2(pb.x - pa.x, pb.z - pa.z) + Math.PI / 2 + (i % 2 ? Math.PI : 0);
    setPart(birdBodies, i, x, y, z, yaw, 0, 0.14, 0, { sx: 0.9, sy: 0.85, sz: 1.25 });
    setPart(birdHeads, i, x, y, z, yaw, 0, 0.3, 0.13);
  });
  group.add(birdBodies, birdHeads);

  // ---------- 4. Plaza pigeons ----------
  let pigeons = planPigeons(isPlazaClear || (() => true));
  const pgBodyGeo = own(new THREE.SphereGeometry(0.2, 8, 6));
  const pgHeadGeo = own(new THREE.SphereGeometry(0.11, 8, 6));
  const pgWingGeo = own(new THREE.BoxGeometry(0.42, 0.03, 0.22));
  const pgMat = crayonMat('#9a9ab8', 48);
  const pgBody = nearby(pgBodyGeo, pgMat, pigeons.length, FAR.thin, { shadow: true });
  const pgHead = nearby(pgHeadGeo, crayonMat('#5f6aa0', 49), pigeons.length, FAR.thin);
  const pgWing = nearby(pgWingGeo, pgMat, pigeons.length * 2, FAR.thin);
  group.add(pgBody, pgHead, pgWing);
  let scattered = 0;
  let pigeonsPlaced = false; // every bird gets its first place, near or far
  let steamPlaced = false;

  // ---------- 5. Ocean sun glints ----------
  const GLINTS = 70;
  const glintGeo = own(new THREE.PlaneGeometry(0.9, 0.18));
  const glintMat = own(new THREE.MeshBasicMaterial({
    color: 0xfffbe0, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const glints = instanced(glintGeo, glintMat, GLINTS);
  const glintSeeds = Array.from({ length: GLINTS }, (_, i) => ({
    dx: ((i * 37) % 70) - 20, dz: ((i * 53) % 90) - 45, ph: (i * 1.618) % (Math.PI * 2), sp: 1.4 + (i % 5) * 0.35,
  }));
  group.add(glints);

  // ---------- 6. Beach footprints ----------
  const fpGeo = own(new THREE.CircleGeometry(0.16, 10));
  const fpMat = own(new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false }));
  const footprints = instanced(fpGeo, fpMat, FOOTPRINT_RULES.pool);
  footprints.renderOrder = PAINT_ORDER.onGround; // V_131: they leave no depth, the sand would cover them
  footprints.count = 0;
  group.add(footprints);
  let trail = createFootprintTrail();
  const sand = new THREE.Color('#ffe28a');
  // V_39: give the instances their colour buffer now. Its first setColorAt mid-play switched the
  // shader to the instance-colour variant and linked a new program on the beach (a hitch).
  footprints.setColorAt(0, sand);
  const wetSand = new THREE.Color('#d9a94f');

  for (const m of [scBody, scShield, stools]) if (m.instanceColor) m.instanceColor.needsUpdate = true;

  function update(dt, elapsed, { playerX = 0, playerZ = 0, player = null, nightFactor = 0, sunUp = true, indoors = false, cam = null, detail = 75 } = {}) {
    group.visible = !indoors;
    if (indoors) return;

    // Pigeons
    let flying = 0;
    let moved = false;
    for (let i = 0; i < pigeons.length; i++) {
      const before = pigeons[i].phase;
      // One in the air is always finished, so none hangs there.
      if (pigeonsPlaced && before !== 'fly' && !lively(pigeons[i].hx, pigeons[i].hz, playerX, playerZ)) continue;
      moved = true;
      const p = stepPigeon(pigeons[i], dt, playerX, playerZ);
      if (before !== 'fly' && p.phase === 'fly') scattered++;
      pigeons[i] = p;
      const fly = p.phase === 'fly';
      if (fly) flying++;
      const peck = !fly ? Math.max(0, Math.sin(elapsed * 5 + p.seed)) * 0.45 : 0;
      setPart(pgBody, i, p.x, p.y, p.z, p.yaw, 0, 0.2, 0, { sx: 0.95, sy: 0.85, sz: 1.3 });
      setPart(pgHead, i, p.x, p.y, p.z, p.yaw, 0, 0.38 - peck * 0.3, 0.2 + peck * 0.1);
      const flap = fly ? Math.sin(elapsed * 22 + p.seed) * 0.9 : 0.1;
      setPart(pgWing, i * 2, p.x, p.y, p.z, p.yaw, 0.2, 0.26, 0, { rz: flap });
      setPart(pgWing, i * 2 + 1, p.x, p.y, p.z, p.yaw, -0.2, 0.26, 0, { rz: -flap });
    }
    pigeonsPlaced = true;
    if (moved) for (const m of [pgBody, pgHead, pgWing]) m.instanceMatrix.needsUpdate = true;

    // Café steam curls up in the morning and evening cool air.
    const steamOn = plan.cafes.length > 0;
    if (steamOn) {
      let steams = false;
      plan.cafes.forEach((cafe, ci) => {
        if (steamPlaced && !cafe.down && !lively(cafe.x, cafe.z, playerX, playerZ)) return;
        steams = true;
        for (let k = 0; k < 2; k++) {
          // V_26: a café knocked over by a car has no steam.
          if (cafe.down) { setPart(steam, ci * 2 + k, cafe.x, -5, cafe.z, 0, 0, 0, 0, { sx: 0.001, sy: 0.001, sz: 0.001 }); continue; }
          const t = (elapsed * 0.6 + ci * 0.37 + k * 0.5) % 1;
          const lx = k ? -0.27 : 0.27;
          const lz = k ? -0.17 : 0.17;
          setPart(steam, ci * 2 + k, cafe.x, 0, cafe.z, cafe.yaw, (lx + Math.sin(t * 6 + ci) * 0.05) * C, (0.66 + t * 0.55) * C, lz * C, {
            sx: 0.6 + t, sy: 0.6 + t, sz: 0.6 + t,
          });
        }
      });
      steamPlaced = true;
      if (steams) steam.instanceMatrix.needsUpdate = true;
      steamMat.opacity = 0.35 * (1 - nightFactor * 0.5);
    }

    if (cam) near.step(cam.x, cam.z, detail); // V_117: after the birds and the steam have their first places

    // Ocean glints follow the player along the coast while the sun is up.
    const nearCoast = playerX > 130;
    glints.visible = nearCoast && sunUp;
    if (glints.visible) {
      const baseX = Math.max(212, playerX + 18);
      for (let i = 0; i < GLINTS; i++) {
        const g = glintSeeds[i];
        const tw = Math.max(0, Math.sin(elapsed * g.sp + g.ph));
        const s = tw * tw;
        setPart(glints, i, baseX + g.dx, 0.08, playerZ + g.dz, 0, 0, 0, 0, { rx: -Math.PI / 2, ryLocal: g.ph, sx: 0.4 + s * 1.4, sy: s + 0.001, sz: 1 });
      }
      glints.instanceMatrix.needsUpdate = true;
    }

    // Footprints
    if (player) trail = stepFootprints(trail, dt, player);
    footprints.count = trail.prints.length;
    trail.prints.forEach((fp, i) => {
      setPart(footprints, i, fp.x, 0.045, fp.z, fp.yaw, 0, 0, 0, { rx: -Math.PI / 2, sx: 0.75, sy: 1.25 });
      footprints.setColorAt(i, _c.copy(wetSand).lerp(sand, 1 - footprintAlpha(fp.age)));
    });
    if (trail.prints.length) {
      footprints.instanceMatrix.needsUpdate = true;
      if (footprints.instanceColor) footprints.instanceColor.needsUpdate = true;
    }
    stats.pigeonsFlying = flying;
    stats.pigeonsScattered = scattered;
    stats.footprints = trail.prints.length;
  }

  const stats = {
    scooters: plan.scooters.length,
    cafes: plan.cafes.length,
    stools: stoolCount,
    poles: plan.poles.length,
    wires: plan.wires.length,
    birds: plan.birds.length,
    pigeons: pigeons.length,
    pigeonsFlying: 0,
    pigeonsScattered: 0,
    footprints: 0,
  };

  function dispose() {
    parent.remove(group);
    for (const o of owned) o.dispose?.();
  }

  return { group, plan, pieces, update, stats, dispose, getPigeons: () => pigeons };
}
