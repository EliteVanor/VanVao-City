// Xây Bút Sáp scene: instanced crayon blocks (1 draw call), a ghost preview of the target cell,
// and a small palette bar. Blocks are saved in localStorage. Rules: world3d-build-logic.js.
import * as THREE from '../vendor/three.module.min.js';
import { crayonMat, INK_HEX } from './world3d-art.js?v=19';
import {
  BUILD_RULES, BUILD_COLORS, buildTargetCell, cellCenter, columnHeight, placeBlock, removeTopBlock,
  buildPlatforms, resolveBlockCollisions, serializeBuild, deserializeBuild,
} from './world3d-build-logic.js?v=19';
import { loadJSON, saveJSON } from './storage.js';

const _m = new THREE.Matrix4();
const _c = new THREE.Color();

/**
 * Build the block system into `parent`. `canPlaceAt(x, z)` checks the ground. `hudRoot` gets the bar.
 * Returns the controller used by World3D.
 */
export function buildBlockSystem3D(parent, { canPlaceAt = () => true, hudRoot = null } = {}) {
  const state = deserializeBuild(loadJSON(BUILD_RULES.storageKey, []));
  const s = BUILD_RULES.cell;
  const geo = new THREE.BoxGeometry(s, s, s);
  const mat = crayonMat('#ffffff', 77);
  const mesh = new THREE.InstancedMesh(geo, mat, BUILD_RULES.maxBlocks);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.name = 'build-blocks';
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({ color: INK_HEX ?? 0x2b1d2e }),
  );
  // Ink outlines: one InstancedMesh cannot carry lines, so a small pool follows the nearest blocks.
  const outlinePool = [];
  const OUTLINES = 120;
  for (let i = 0; i < OUTLINES; i++) {
    const l = edges.clone();
    l.visible = false;
    outlinePool.push(l);
    parent.add(l);
  }
  parent.add(mesh);

  const ghostMat = new THREE.MeshBasicMaterial({ color: BUILD_COLORS[0], transparent: true, opacity: 0.38, depthWrite: false });
  const ghost = new THREE.Mesh(geo, ghostMat);
  const ghostEdges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xfffdf5 }));
  ghost.add(ghostEdges);
  ghost.visible = false;
  parent.add(ghost);

  let platforms = buildPlatforms(state);
  let colorIndex = 0;
  let active = false;
  let target = null;

  // Palette bar: shows the colour, block count and the keys. Hidden outside build mode.
  let bar = null;
  if (hudRoot && typeof document !== 'undefined') {
    bar = document.createElement('div');
    bar.id = 'w3d-build-bar';
    bar.className = 'w3d-build-bar';
    bar.hidden = true;
    bar.innerHTML = `
      <span class="w3d-build-title">🧱 Xây Bút Sáp</span>
      <span class="w3d-build-swatches" role="radiogroup" aria-label="Màu khối">${BUILD_COLORS.map((c, i) => (
        `<button type="button" class="w3d-build-swatch" data-ci="${i}" role="radio" aria-label="Màu ${i + 1}" style="background:${c}"></button>`
      )).join('')}</span>
      <span class="w3d-build-count" aria-live="polite"></span>
      <button type="button" class="touch-btn w3d-build-act" data-act="place" aria-label="Đặt khối">➕</button>
      <button type="button" class="touch-btn w3d-build-act" data-act="remove" aria-label="Gỡ khối">➖</button>
      <span class="w3d-build-keys">Chuột trái: đặt · Chuột phải / X: gỡ · 1-8: màu · B: thoát</span>`;
    hudRoot.appendChild(bar);
    bar.addEventListener('click', (e) => {
      const sw = e.target.closest('[data-ci]');
      if (sw) api.setColor(Number(sw.dataset.ci));
      const act = e.target.closest('[data-act]');
      if (act) api.onAction?.(act.dataset.act);
    });
  }

  function syncBar() {
    if (!bar) return;
    bar.hidden = !active;
    bar.querySelectorAll('[data-ci]').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.ci) === colorIndex)));
    bar.querySelector('.w3d-build-count').textContent = `${state.blocks.length}/${BUILD_RULES.maxBlocks}`;
  }

  function rebuild() {
    state.blocks.forEach((b, i) => {
      const c = cellCenter(b.ix, b.iz);
      _m.makeTranslation(c.x, b.iy * s + s / 2, c.z);
      mesh.setMatrixAt(i, _m);
      mesh.setColorAt(i, _c.set(b.c));
    });
    mesh.count = state.blocks.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    platforms = buildPlatforms(state);
    saveJSON(BUILD_RULES.storageKey, serializeBuild(state));
    syncBar();
    lastOutlineKey = '';
  }

  let lastOutlineKey = '';
  function updateOutlines(px, pz) {
    const key = `${Math.round(px / 6)}|${Math.round(pz / 6)}|${state.blocks.length}`;
    if (key === lastOutlineKey) return;
    lastOutlineKey = key;
    const near = state.blocks
      .map((b) => { const c = cellCenter(b.ix, b.iz); return { b, c, d: (c.x - px) ** 2 + (c.z - pz) ** 2 }; })
      .sort((a, b) => a.d - b.d)
      .slice(0, OUTLINES);
    outlinePool.forEach((l, i) => {
      const n = near[i];
      l.visible = Boolean(n);
      if (n) l.position.set(n.c.x, n.b.iy * s + s / 2, n.c.z);
    });
  }

  rebuild();

  const api = {
    state,
    onAction: null,
    get active() { return active; },
    get color() { return BUILD_COLORS[colorIndex]; },
    get count() { return state.blocks.length; },
    platforms: () => platforms,
    collide: (x, z, r, y) => resolveBlockCollisions(x, z, r, y, platforms),
    setActive(on) {
      active = Boolean(on);
      ghost.visible = false;
      syncBar();
      return active;
    },
    setColor(i) {
      colorIndex = ((Math.floor(i) % BUILD_COLORS.length) + BUILD_COLORS.length) % BUILD_COLORS.length;
      ghostMat.color.set(BUILD_COLORS[colorIndex]);
      syncBar();
      return BUILD_COLORS[colorIndex];
    },
    cycleColor() { return api.setColor(colorIndex + 1); },
    /** Place on the target cell. Returns { ok, reason }. */
    place() {
      if (!target) return { ok: false, reason: 'none' };
      const res = placeBlock(state, target.ix, target.iz, BUILD_COLORS[colorIndex], canPlaceAt);
      if (res.ok) rebuild();
      return res;
    },
    remove() {
      if (!target) return { ok: false };
      const b = removeTopBlock(state, target.ix, target.iz);
      if (b) rebuild();
      return { ok: Boolean(b) };
    },
    clearAll() {
      while (state.blocks.length) {
        const b = state.blocks[state.blocks.length - 1];
        removeTopBlock(state, b.ix, b.iz);
      }
      rebuild();
    },
    /** Move the ghost to the cell in front of the camera. */
    update(player, cameraYaw) {
      updateOutlines(player.x, player.z);
      if (!active) { target = null; return; }
      target = buildTargetCell(player.x, player.z, cameraYaw);
      const h = columnHeight(state, target.ix, target.iz);
      const c = cellCenter(target.ix, target.iz);
      const okGround = h > 0 || canPlaceAt(c.x, c.z);
      ghost.visible = h < BUILD_RULES.maxLayers;
      ghost.position.set(c.x, h * s + s / 2, c.z);
      ghostMat.opacity = okGround ? 0.42 : 0.12;
    },
    get target() { return target; },
    dispose() {
      parent.remove(mesh, ghost, ...outlinePool);
      bar?.remove();
    },
  };
  return api;
}
