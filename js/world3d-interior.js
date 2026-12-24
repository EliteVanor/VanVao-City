// Building interiors (V_20): draw a layout from world3d-interior-logic.js.
// All furniture of a room merges into one toon mesh + one ink-outline mesh, glowing parts into one
// bright mesh and glass into one see-through mesh, so a furnished room costs a handful of draw calls.
// Animated parts (fans, disco balls, lanterns, ...) are small groups moved by animateInterior().
import * as THREE from '../vendor/three.module.min.js';
import { mergePieces } from './world3d-kit.js?v=109';
import { crayonTexture, INK_HEX } from './world3d-art.js?v=109';
import { GLASS_COLORS } from './world3d-interior-logic.js?v=109';

let SOLID_MAT = null;
let GLOW_MAT = null;
let GLASS_MAT = null;
let INK_MAT = null;

function mats() {
  if (!SOLID_MAT) {
    SOLID_MAT = new THREE.MeshToonMaterial({ map: crayonTexture('#f6f4ee', 5, { border: false }), vertexColors: true });
    GLOW_MAT = new THREE.MeshBasicMaterial({ vertexColors: true });
    GLASS_MAT = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35, depthWrite: false });
    INK_MAT = new THREE.LineBasicMaterial({ color: INK_HEX });
    for (const m of [SOLID_MAT, GLOW_MAT, GLASS_MAT, INK_MAT]) m.userData.shared = true;
  }
  return { solid: SOLID_MAT, glow: GLOW_MAT, glass: GLASS_MAT, ink: INK_MAT };
}

function addMerged(parent, pieces, material, { outlines = false, shadows = false } = {}) {
  if (!pieces.length) return;
  const { geometry, edges } = mergePieces(pieces, { outlines, minOutline: 0.25 });
  const mesh = new THREE.Mesh(geometry, material);
  if (shadows) mesh.receiveShadow = true;
  parent.add(mesh);
  if (edges) {
    const lines = new THREE.LineSegments(edges, mats().ink);
    lines.userData.ink = true;
    parent.add(lines);
  }
}

/**
 * Build the furniture of a layout into `group`. Returns the animated parts for animateInterior().
 * `makeSign(text, bg, fg)` returns a material for a wall sign (passed in so signs share the game's cache).
 */
export function buildInteriorLayout3D(group, layout, { makeSign = null } = {}) {
  const m = mats();
  const furniture = new THREE.Group();
  furniture.name = `interior-${layout.kind}`;
  addMerged(furniture, layout.solid, m.solid, { outlines: true, shadows: true });
  const isGlass = (p) => GLASS_COLORS.includes(p[7]);
  addMerged(furniture, layout.glow.filter((p) => !isGlass(p)), m.glow);
  addMerged(furniture, layout.glow.filter(isGlass), m.glass);
  if (makeSign) {
    for (const s of layout.signs) {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, 0.1), makeSign(s.text, s.bg, s.fg));
      sign.position.set(s.x, s.y, s.z);
      sign.rotation.y = s.rot || 0;
      furniture.add(sign);
    }
  }
  const anims = [];
  for (const a of layout.anim) {
    const part = new THREE.Group();
    part.position.set(a.x, a.y, a.z);
    addMerged(part, a.pieces, a.glow ? m.glow : m.solid, { outlines: !a.glow });
    furniture.add(part);
    anims.push({ obj: part, type: a.type, speed: a.speed, amp: a.amp, axis: a.axis, baseY: a.y, phase: (a.x * 1.7 + a.z) % 6.28 });
  }
  group.add(furniture); // freed with the room by disposeTransientGroup (merged geometry is not shared)
  return { furniture, anims };
}

/** Move the animated parts. `t` is the game clock in seconds; reduced motion keeps them still. */
export function animateInterior(anims, t, reducedMotion = false) {
  if (!anims?.length || reducedMotion) return;
  for (const a of anims) {
    const k = t * a.speed + a.phase;
    if (a.type === 'spin') {
      if (a.axis === 'z') a.obj.rotation.z = k;
      else if (a.axis === 'x') a.obj.rotation.x = k;
      else a.obj.rotation.y = k;
    } else if (a.type === 'swing') {
      const v = Math.sin(k) * a.amp;
      if (a.axis === 'x') a.obj.rotation.x = v;
      else a.obj.rotation.z = v;
    } else if (a.type === 'bob') {
      a.obj.position.y = a.baseY + Math.sin(k) * a.amp;
    } else if (a.type === 'pulse') {
      const s = 1 + Math.max(0, Math.sin(k)) * 0.25;
      a.obj.scale.set(s, s, s);
    }
  }
}
