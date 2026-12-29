// V_93: what three.js looks through to draw the city. It walks the scene twice a frame (view and shadows), and in a
// car, a walker or a house nearly every object is drawn by the city batch: 3,600 looked at, a few hundred drew.
// Each root keeps a short list of the objects in it that draw themselves; only those go to three.js.
import * as THREE from '../vendor/three.module.min.js';

const draws = (o) => (o.isMesh || o.isLine || o.isPoints || o.isSprite || o.isLight) && (o.layers.mask !== 0 || !o.inBatch);

// Something came or went in a listed root (a hat, a flame, a name tag): that root is walked whole until its list is made again.
for (const change of ['add', 'remove']) {
  const real = THREE.Object3D.prototype[change];
  THREE.Object3D.prototype[change] = function changeAndTell(...things) {
    if (this.listedIn) this.listedIn.drawers = null;
    return real.apply(this, things);
  };
}

/** Make the list of a root: the topmost objects in it that draw themselves, hidden ones too. */
export function listDrawers(root) {
  const list = [];
  const look = (o) => {
    o.listedIn = root;
    if (draws(o) || (o.isGroup && o.renderOrder !== 0)) { list.push(o); o.traverse((k) => { k.listedIn = root; }); return; }
    for (const c of o.children) look(c);
  };
  look(root);
  root.drawers = list;
  return list;
}

function shows(o, root) {
  for (let q = o; q !== root; q = q.parent) if (!q || !q.visible) return false;
  return true;
}

/** The short list for one picture, into `out`. A root without a list goes in whole. `drawnItself`: how many of a root's own drew. */
export function toWalk(children, out) {
  let n = 0;
  for (const root of children) {
    const list = root.drawers;
    if (!list) { out[n++] = root; root.drawnItself = 1; continue; }
    let k = 0;
    if (root.visible) for (const o of list) if (o.count !== 0 && shows(o, root)) { out[n++] = o; k++; } // V_127: a mesh with room for many and none in it cost a whole draw
    root.drawnItself = k;
  }
  out.length = n;
  return out;
}
