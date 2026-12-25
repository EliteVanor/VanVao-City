// Mèo Thần Tài scene: 16 golden waving lucky cats that bob, spin and sparkle until collected.
// Progress (found ids) is saved in localStorage. Rules and placement: world3d-luckycat-logic.js.
import * as THREE from '../vendor/three.module.min.js';
import { crayonMat, addInkOutline } from './world3d-art.js?v=120';
import {
  LUCKY_CAT_RULES, planLuckyCats, findLuckyCatPickup, nearestLuckyCat,
  radarChimeInterval, luckyCatReward, sanitizeFoundCats,
} from './world3d-luckycat-logic.js?v=120';
import { loadJSON, saveJSON } from './storage.js?v=120';
import { batchStaticMeshes } from './world3d-batch.js?v=120';

const GOLD = '#ffcf33';

function buildLuckyCatMesh() {
  const root = new THREE.Group();
  const gold = crayonMat(GOLD, 41);
  const white = crayonMat('#fffdf5', 42);
  const red = crayonMat('#ff5d73', 43);
  const ink = crayonMat('#2b1d2e', 44);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), gold);
  body.scale.set(1, 1.1, 0.9);
  body.position.y = 0.45;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), gold);
  head.position.y = 1.08;
  const earGeo = new THREE.ConeGeometry(0.12, 0.22, 6);
  const earL = new THREE.Mesh(earGeo, gold);
  earL.position.set(-0.2, 1.38, 0);
  earL.rotation.z = 0.35;
  const earR = earL.clone();
  earR.position.x = 0.2;
  earR.rotation.z = -0.35;
  const bib = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 16), red);
  bib.rotation.x = Math.PI / 2;
  bib.position.y = 0.8;
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 14), white);
  coin.rotation.x = Math.PI / 2;
  coin.position.set(0, 0.5, 0.38);
  const eyeGeo = new THREE.SphereGeometry(0.045, 6, 4);
  const eyeL = new THREE.Mesh(eyeGeo, ink);
  eyeL.position.set(-0.12, 1.12, 0.32);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  // The waving paw (maneki-neko): a pivot so the paw swings from the shoulder.
  const pawPivot = new THREE.Group();
  pawPivot.position.set(0.3, 0.78, 0.05);
  const paw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), gold);
  paw.scale.set(0.9, 1.4, 0.9);
  paw.position.y = 0.2;
  pawPivot.add(paw);

  for (const m of [body, head]) addInkOutline(m, 30);
  root.add(body, head, earL, earR, bib, coin, eyeL, eyeR, pawPivot);
  root.userData.pawPivot = pawPivot;

  // A soft halo ring on the ground so it reads from far away.
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1.05, 24),
    new THREE.MeshBasicMaterial({ color: '#ff9a3c', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.04;
  root.userData.halo = halo;
  return { root, halo };
}

/**
 * Build the lucky cats into `parent`. `isClear(x, z)` filters ground spots.
 * Returns { update(dt, elapsed, player) -> event | null, found, total, dispose }.
 */
export function buildLuckyCats3D(parent, { isClear } = {}) {
  const cats = planLuckyCats({ isClear });
  const found = sanitizeFoundCats(loadJSON(LUCKY_CAT_RULES.storageKey, []), cats);
  const group = new THREE.Group();
  group.name = 'lucky-cats';
  const meshes = new Map();
  for (const c of cats) {
    const { root, halo } = buildLuckyCatMesh();
    batchStaticMeshes(root, { skip: new Set([root.userData.pawPivot]) });
    const holder = new THREE.Group();
    holder.position.set(c.x, c.y, c.z);
    holder.add(root, halo);
    holder.visible = !found.has(c.id);
    group.add(holder);
    meshes.set(c.id, { holder, root, halo });
  }
  parent.add(group);
  let chimeCd = 0;
  let radarDist = null;

  return {
    cats,
    found,
    get total() { return cats.length; },
    /** V_73: where the cats nobody picked up yet are (for the photo album). */
    left() { return cats.filter((c) => !found.has(c.id)).map((c) => ({ x: c.x, y: (c.y || 0) + 0.8, z: c.z })); },
    /** Distance to the nearest uncollected cat in radar range, refreshed every frame (null when none). */
    get radarDist() { return radarDist; },
    /** Animate, ping the radar and collect. Returns { type: 'found' | 'radar', ... } or null. */
    update(dt, elapsed, player, { canCollect = true } = {}) {
      for (const [id, m] of meshes) {
        if (!m.holder.visible) continue;
        const dx = m.holder.position.x - player.x;
        const dz = m.holder.position.z - player.z;
        if (dx * dx + dz * dz > 160 * 160) continue; // far away: skip the animation work
        m.root.position.y = 0.35 + Math.sin(elapsed * 2.2 + id.length) * 0.18;
        m.root.rotation.y = elapsed * 1.3;
        m.root.userData.pawPivot.rotation.x = -0.6 + Math.sin(elapsed * 6) * 0.55;
        m.halo.material.opacity = 0.35 + Math.sin(elapsed * 3) * 0.15;
      }
      if (!canCollect) { radarDist = null; return null; }
      const hit = findLuckyCatPickup(cats, found, player.x, player.y || 0, player.z);
      if (hit) {
        found.add(hit);
        radarDist = null;
        meshes.get(hit).holder.visible = false;
        saveJSON(LUCKY_CAT_RULES.storageKey, [...found]);
        const cat = cats.find((c) => c.id === hit);
        return { type: 'found', cat, count: found.size, total: cats.length, ...luckyCatReward(found.size, cats.length) };
      }
      chimeCd -= dt;
      const near = nearestLuckyCat(cats, found, player.x, player.z);
      radarDist = near ? near.dist : null;
      if (near && chimeCd <= 0) {
        chimeCd = radarChimeInterval(near.dist);
        return { type: 'radar', dist: near.dist };
      }
      if (!near) chimeCd = 0;
      return null;
    },
    dispose() {
      parent.remove(group);
    },
  };
}
