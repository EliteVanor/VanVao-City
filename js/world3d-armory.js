// V_24: the armory both gun vendors open. Layout and look reverse-engineered from the owner's
// Pixel Gun 3D screenshot (docs/COMBAT_PLAN.md "Armory shop"): category tabs, a grid of cards,
// the player holding the selected gun on the right, a brown info panel and an orange button.
// Phones in portrait: the right side opens as a bottom sheet when a card is tapped.

import * as THREE from '../vendor/three.module.min.js';

const STAT_ROWS = [
  ['damage', 'Sát thương', '<path d="M12 2l2.6 6.4L21 9l-5 4.4L17.6 20 12 16.6 6.4 20 8 13.4 3 9l6.4-.6z"/>'],
  ['fireRate', 'Tốc độ bắn', '<path d="M3 7h10v3H3zM3 14h14v3H3zM15 6l6 5.5-6 5.5z"/>'],
  ['capacity', 'Băng đạn', '<path d="M5 4h4v16H5zM10 4h4v16h-4zM15 4h4v16h-4z"/>'],
  ['mobility', 'Cơ động', '<path d="M13 3a2 2 0 110 4 2 2 0 010-4zM9 8l4 1 2 4 3 1-1 2-4-1-1-2-2 3 2 3v4h-2v-3l-3-3-2 4H3l3-7z"/>'],
  ['range', 'Tầm bắn', '<path d="M12 3a9 9 0 110 18 9 9 0 010-18zm0 3a6 6 0 100 12 6 6 0 000-12zm0 3a3 3 0 110 6 3 3 0 010-6z"/>'],
];
const svg = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${p}</svg>`;
const OTHER_VENDOR = { park: '🎪 Lều Mặt Nạ (bến tàu)', pier: '🏮 Quầy Đèn Lồng (công viên)' };

export function createArmory({ $, getWorld, getLogic, toast }) {
  const dlg = $('w3d-armory');
  if (!dlg) return { open() {} };
  let kind = 'park';
  let cat = 'primary';
  let selected = null;
  let preview = null;
  let raf = 0;

  const W = () => getWorld();
  const L = () => getLogic();

  function owned(id) { return W().combat.lo.owned.includes(id); }
  function equipped(id) { const lo = W().combat.lo; return lo.slots[L().WEAPON_BY_ID[id].cat] === id; }

  function renderTabs() {
    const C = L();
    const tabs = $('armory-tabs');
    tabs.replaceChildren(...C.CATEGORIES.map((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `armory-tab${c === cat ? ' on' : ''}`;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(c === cat));
      const rep = C.WEAPONS.filter((w) => w.cat === c).sort((a, z) => z.price - a.price)[0];
      b.innerHTML = `<img alt="" src="${W().combat.iconUrl(rep.id, 3)}"><span>${C.CATEGORY_NAMES[c]}</span>`;
      b.addEventListener('click', () => { cat = c; selected = null; render(); });
      return b;
    }));
  }

  function renderGrid() {
    const C = L();
    const list = C.WEAPONS.filter((w) => w.cat === cat);
    const grid = $('armory-grid');
    grid.replaceChildren(...list.map((w) => {
      const b = document.createElement('button');
      b.type = 'button';
      const own = owned(w.id);
      const here = w.price <= 0 || C.vendorFor(w) === kind;
      b.className = `armory-card r-${w.rarity}${w.id === selected ? ' on' : ''}${own ? ' owned' : ''}${!own && !here ? ' elsewhere' : ''}`;
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', String(w.id === selected));
      b.dataset.id = w.id;
      const price = own ? (equipped(w.id) ? 'Đang dùng' : 'Đã có') : w.price <= 0 ? 'Miễn phí' : here ? `💵 ${w.price}` : 'Quầy khác';
      b.innerHTML = `<span class="armory-tri" aria-hidden="true"></span><img alt="" src="${W().combat.iconUrl(w.id, 4)}"><span class="armory-price">${price}</span>${own ? '<span class="armory-check" aria-hidden="true">✓</span>' : ''}`;
      b.setAttribute('aria-label', `${w.name}, ${C.RARITY_NAMES[w.rarity]}, ${price}`);
      b.addEventListener('click', () => { selected = w.id; dlg.classList.add('sheet-open'); render(); });
      return b;
    }));
  }

  function renderSide() {
    const C = L();
    const w = C.WEAPON_BY_ID[selected];
    const side = $('armory-side');
    side.classList.toggle('empty', !w);
    if (!w) return;
    $('armory-name').textContent = w.name;
    const rar = $('armory-rarity');
    rar.textContent = `${C.RARITY_NAMES[w.rarity]} · ${C.CATEGORY_NAMES[w.cat]}`;
    rar.style.color = C.RARITY_COLORS[w.rarity];
    const st = C.weaponStats(w);
    const cur = C.weaponStats(C.WEAPON_BY_ID[W().combat.lo.slots[w.cat]] || w);
    $('armory-stats').replaceChildren(...STAT_ROWS.map(([k, label, icon], i) => {
      const li = document.createElement('li');
      const better = i === 0 && st[k] > cur[k];
      li.className = better ? 'better' : '';
      li.innerHTML = `${svg(icon)}<span class="armory-stat-name">${label}</span><span class="armory-bar"><i style="width:${st[k]}%"></i></span><b>${st[k]}${better ? ' ▲' : ''}</b>`;
      return li;
    }));
    const attrs = w.attrs.filter((a) => C.ATTRIBUTE_NAMES[a]);
    if (w.scope) attrs.push('scope');
    $('armory-attrs').replaceChildren(...attrs.map((a) => {
      const li = document.createElement('li');
      li.textContent = a === 'scope' ? `Ống ngắm x${w.scope}` : C.ATTRIBUTE_NAMES[a];
      return li;
    }));
    const btn = $('armory-action');
    const ammoBtn = $('armory-ammo');
    const own = owned(w.id);
    const here = w.price <= 0 || C.vendorFor(w) === kind;
    btn.disabled = false;
    if (own) {
      btn.textContent = equipped(w.id) ? 'Đang dùng' : 'Trang bị';
      btn.onclick = () => { if (W().equipWeapon(w.id)) { toast?.(`🔫 Đang cầm ${w.name}`); render(); } };
    } else if (here) {
      btn.textContent = `Mua 💵 ${w.price}`;
      btn.onclick = () => { if (W().buyShopItem(vendorId(), `buy:${w.id}`)) render(); };
    } else {
      btn.textContent = `Bán ở ${OTHER_VENDOR[kind]}`;
      btn.onclick = null;
      btn.disabled = true;
    }
    if (own && w.mag > 0) {
      ammoBtn.hidden = false;
      const price = C.ammoPrice(w);
      const a = W().combat.lo.ammo[w.id];
      ammoBtn.textContent = `Đạn +${w.reserve} · 💵 ${price} (${a ? a.mag + a.reserve : 0})`;
      ammoBtn.onclick = () => { if (W().buyShopItem(vendorId(), `ammo:${w.id}`)) render(); };
    } else {
      ammoBtn.hidden = true;
      ammoBtn.onclick = null;
    }
    showPreview(w);
  }

  function vendorId() { return kind === 'pier' ? 'gun-vendor-pier' : 'gun-vendor'; }

  function render() {
    $('armory-wallet').textContent = `💵 ${W().cash}`;
    renderTabs();
    renderGrid();
    renderSide();
  }

  // ---- the turning preview: your character holding the selected gun ----

  function ensurePreview() {
    if (preview) return preview;
    const canvas = $('armory-preview');
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return null;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight('#ffffff', 1.4));
    const sun = new THREE.DirectionalLight('#ffffff', 1.6);
    sun.position.set(2, 4, 3);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(32, canvas.width / canvas.height, 0.1, 30);
    camera.position.set(0, 1.55, 4.6);
    camera.lookAt(0, 1.15, 0);
    const holder = new THREE.Group();
    scene.add(holder);
    preview = { renderer, scene, camera, holder, body: null, gun: null, armR: null, id: null };
    return preview;
  }

  function cloneBody() {
    const src = W().playerMesh;
    if (!src?.root || !src.armR) return null;
    const path = [];
    for (let o = src.armR; o && o !== src.root; o = o.parent) path.unshift(o.parent.children.indexOf(o));
    const root = src.root.clone(true);
    let armR = root;
    for (const i of path) armR = armR?.children[i];
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.scale.set(1, 1, 1);
    root.visible = true;
    return { root, armR };
  }

  function showPreview(w) {
    const p = ensurePreview();
    if (!p) return;
    if (!p.body) {
      const b = cloneBody();
      if (b) {
        p.body = b.root; p.armR = b.armR; p.holder.add(b.root);
        // frame the whole body, head included, whatever the character's size
        const box = new THREE.Box3().setFromObject(b.root);
        const h = Math.max(0.5, box.max.y - box.min.y);
        const cy = (box.max.y + box.min.y) / 2;
        const dist = (h * 0.62) / Math.tan((p.camera.fov * Math.PI) / 360) + 0.6;
        p.camera.position.set(0, cy + h * 0.08, dist);
        p.camera.lookAt(0, cy, 0);
      }
    }
    if (p.id === w.id) return;
    p.id = w.id;
    if (p.gun) { p.gun.parent?.remove(p.gun); p.gun = null; }
    const g = W().combat.previewModel(w.id);
    if (g && p.armR) {
      g.rotation.x = Math.PI / 2;
      g.position.set(0, -0.82, 0.04);
      p.armR.add(g);
      p.armR.rotation.x = w.mode === 'melee' ? -0.6 : -1.5;
      p.gun = g;
    } else if (p.armR) p.armR.rotation.x = -0.4;
  }

  function loop() {
    raf = 0;
    if (!dlg.open || !preview) return;
    preview.holder.rotation.y = Math.sin(performance.now() / 1600) * 0.9 - 0.5;
    preview.renderer.render(preview.scene, preview.camera);
    raf = requestAnimationFrame(loop);
  }

  dlg.addEventListener('close', () => { if (raf) cancelAnimationFrame(raf); raf = 0; dlg.classList.remove('sheet-open'); });
  $('armory-sheet-close')?.addEventListener('click', () => dlg.classList.remove('sheet-open'));

  return {
    open(interaction) {
      if (!W()?.combat) return;
      kind = interaction.armory || 'park';
      $('armory-title').textContent = `${interaction.name} · ${interaction.workerName}:`;
      $('armory-quote').textContent = `"${interaction.workerQuote}"`;
      const C = L();
      if (!selected || !C.WEAPON_BY_ID[selected]) {
        const firstHere = C.WEAPONS.find((w) => w.cat === cat && C.vendorFor(w) === kind) || C.WEAPONS.find((w) => C.vendorFor(w) === kind);
        cat = firstHere.cat;
        selected = firstHere.id;
      }
      render();
      if (!dlg.open) dlg.showModal();
      if (!raf) raf = requestAnimationFrame(loop);
    },
    get isOpen() { return dlg.open; },
    select(id) { const w = L().WEAPON_BY_ID[id]; if (!w) return; cat = w.cat; selected = id; render(); },
  };
}
