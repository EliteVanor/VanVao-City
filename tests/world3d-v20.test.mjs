// V_20: every building has an interior furnished for what it is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS } from '../js/world3d-logic.js?v=104';
import { NPC_JOBS } from '../js/world3d-city-logic.js?v=104';
import {
  INTERIOR_KINDS, INTERIOR_KIND_IDS, interiorKindFor, interiorLayout, buildingInteriorLayout, seedFromId,
  resolveInteriorMove, ROOM, AISLE_HALF, COUNTER_FRONT, BANNER_BOTTOM, PLAYER_RADIUS,
} from '../js/world3d-interior-logic.js?v=104';

const DOOR = BUILDINGS.filter((b) => b.doorEnterable);
const byLabel = (label) => BUILDINGS.find((b) => b.label === label);

/** World-space box of a piece (rotated boxes use their rotated footprint). */
function pieceBounds(p, ox = 0, oy = 0, oz = 0) {
  const [shape, x, y, z, sx, sy, sz, , rot = 0] = p;
  let hx; let hy; let hz;
  if (shape === 'cx') [hx, hy, hz] = [sx / 2, sy / 2, sz / 2];
  else if (shape === 'co') [hx, hy, hz] = [sx / 2, sz / 2, sy / 2];
  else [hx, hy, hz] = [sx / 2, sy / 2, sz / 2];
  const c = Math.abs(Math.cos(rot));
  const s = Math.abs(Math.sin(rot));
  const fx = hx * c + hz * s;
  const fz = hx * s + hz * c;
  return { minX: ox + x - fx, maxX: ox + x + fx, minY: oy + y - hy, maxY: oy + y + hy, minZ: oz + z - fz, maxZ: oz + z + fz };
}

function allBounds(layout) {
  const out = [...layout.solid, ...layout.glow].map((p) => pieceBounds(p));
  for (const a of layout.anim) {
    for (const p of a.pieces) {
      const b = pieceBounds(p, a.x, a.y, a.z);
      // spinning parts sweep a circle around their pivot
      if (a.type === 'spin' && !a.axis) {
        const r = Math.max(Math.hypot(b.minX - a.x, b.minZ - a.z), Math.hypot(b.maxX - a.x, b.maxZ - a.z));
        out.push({ ...b, minX: a.x - r, maxX: a.x + r, minZ: a.z - r, maxZ: a.z + r });
      } else out.push(b);
    }
  }
  return out;
}

const overlaps = (a, b) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

test('V_20 kinds: every door building gets a kind, and almost every kind is used', () => {
  const used = new Set();
  for (const b of DOOR) {
    const k = interiorKindFor(b);
    assert.ok(INTERIOR_KINDS[k], `${b.id} → ${k}`);
    used.add(k);
  }
  assert.ok(INTERIOR_KIND_IDS.length >= 30, `${INTERIOR_KIND_IDS.length} kinds`);
  assert.ok(used.size >= INTERIOR_KIND_IDS.length - 2, `${used.size} kinds used`);
});

test('V_20 kinds: the sign decides the room', () => {
  const expect = {
    'BỆNH VIỆN MEO': 'hospital', 'TIỆM THUỐC TRĂNG': 'pharmacy', 'TIỆM NAIL CHANH': 'nail_spa',
    'SALON TÓC MỎ NEO': 'salon', 'SPA NHIỆT ĐỚI NAM': 'spa', 'TRỤ SỞ CẢNH SÁT': 'police',
    'TRẠM CỨU HỎA 114': 'fire', 'BƯU ĐIỆN MÈOWAMI': 'post', 'NGÂN HÀNG MEO': 'bank',
    'TRƯỜNG TIỂU HỌC MEO': 'school', 'THƯ VIỆN SÁP MÀU': 'library', 'PHỞ BÉO ĐÈN LỒNG': 'restaurant',
    'KARAOKE ĐÈN LỒNG': 'karaoke', 'VÕ ĐƯỜNG NGỌC BÍCH': 'dojo', 'CÀ PHÊ VĂN NGU': 'cafe',
    'TRÀ SỮA MEO': 'tea', 'RẠP PHIM 6D': 'cinema', 'KÝ TÚC XÁ MEO': 'dorm', 'KHÁCH SẠN MEO': 'hotel',
    'PHÒNG Y TẾ XÓM': 'clinic', 'CÀ PHÊ GIẢNG ĐƯỜNG': 'cafe', 'ĐỒN CẢNH SÁT ĐẠI HỌC': 'police',
  };
  for (const [label, kind] of Object.entries(expect)) {
    const b = byLabel(label);
    assert.ok(b, `building ${label} exists`);
    assert.equal(interiorKindFor(b), kind, label);
  }
});

test('V_20 kinds: each has a Vietnamese name, a shell palette and a real worker job', () => {
  const palettes = ['cafe', 'shop', 'home', 'office', 'arcade', 'civic', 'beach', 'observatory', 'bakery', 'gym', 'cinema', 'studio', 'rooftop_lounge', 'clinic'];
  for (const [id, k] of Object.entries(INTERIOR_KINDS)) {
    assert.ok(k.name && k.tagline, id);
    assert.ok(palettes.includes(k.palette), `${id} palette ${k.palette}`);
    assert.ok(k.job === null || NPC_JOBS[k.job], `${id} job ${k.job}`);
  }
});

test('V_20 layouts: detailed, deterministic, and lighter on phones', () => {
  for (const kind of INTERIOR_KIND_IDS) {
    const a = interiorLayout(kind, 42);
    const b = interiorLayout(kind, 42);
    assert.deepEqual(a, b, `${kind} is the same for the same seed`);
    assert.ok(a.solid.length >= 40, `${kind}: ${a.solid.length} pieces`);
    assert.ok(a.colliders.length >= 5, `${kind}: ${a.colliders.length} colliders`);
    const lite = interiorLayout(kind, 42, { lite: true });
    assert.ok(lite.solid.length <= a.solid.length);
    assert.ok(lite.solid.every((p) => !p.fine));
  }
  assert.equal(seedFromId('meo-hospital'), seedFromId('meo-hospital'));
  assert.notEqual(seedFromId('meo-hospital'), seedFromId('meo-boba'));
});

test('V_20 layouts: every piece stays inside the room shell', () => {
  const eps = 0.05;
  for (const kind of INTERIOR_KIND_IDS) {
    for (const bb of allBounds(interiorLayout(kind, 7))) {
      assert.ok(bb.minX >= -ROOM.halfW - eps && bb.maxX <= ROOM.halfW + eps, `${kind}: x ${bb.minX}..${bb.maxX}`);
      assert.ok(bb.minZ >= -ROOM.halfD - eps && bb.maxZ <= ROOM.halfD + eps, `${kind}: z ${bb.minZ}..${bb.maxZ}`);
      assert.ok(bb.minY >= -eps && bb.maxY <= ROOM.height + eps, `${kind}: y ${bb.minY}..${bb.maxY}`);
    }
  }
});

test('V_20 layouts: the back wall under the title banner stays clear', () => {
  for (const kind of INTERIOR_KIND_IDS) {
    for (const bb of allBounds(interiorLayout(kind, 7))) {
      if (bb.minZ > -ROOM.halfD + 0.5 || bb.maxX < -3.3 || bb.minX > 3.3) continue;
      assert.ok(bb.maxY <= BANNER_BOTTOM + 0.05 || bb.maxY > ROOM.height - 0.3, `${kind}: piece reaches ${bb.maxY} under the banner`);
    }
  }
});

test('V_20 layouts: the aisle, the door and the worker spot have no furniture', () => {
  const aisle = { minX: -AISLE_HALF, maxX: AISLE_HALF, minZ: COUNTER_FRONT, maxZ: ROOM.halfD };
  const door = { minX: -1.6, maxX: 1.6, minZ: 4.4, maxZ: ROOM.halfD };
  const worker = { minX: -0.55, maxX: 0.55, minZ: -3.0, maxZ: -2.0 };
  for (const kind of INTERIOR_KIND_IDS) {
    for (const c of interiorLayout(kind, 7).colliders) {
      for (const [name, zone] of [['aisle', aisle], ['door', door], ['worker', worker]]) {
        assert.ok(!overlaps(c, zone), `${kind}: collider ${JSON.stringify(c)} blocks the ${name}`);
      }
    }
  }
});

test('V_20 layouts: from the door you can reach the counter and most of the room', () => {
  const step = 0.25;
  for (const kind of INTERIOR_KIND_IDS) {
    const { colliders } = interiorLayout(kind, 7);
    const free = (x, z) => colliders.every((c) => {
      const nx = Math.max(c.minX, Math.min(c.maxX, x));
      const nz = Math.max(c.minZ, Math.min(c.maxZ, z));
      return (x - nx) ** 2 + (z - nz) ** 2 >= PLAYER_RADIUS ** 2;
    });
    const key = (i, j) => `${i},${j}`;
    const nx = Math.round((ROOM.walk.maxX - ROOM.walk.minX) / step);
    const nz = Math.round((ROOM.walk.maxZ - ROOM.walk.minZ) / step);
    const toXZ = (i, j) => [ROOM.walk.minX + i * step, ROOM.walk.minZ + j * step];
    const start = [Math.round((ROOM.exit.x - ROOM.walk.minX) / step), Math.round((ROOM.exit.z - ROOM.walk.minZ) / step)];
    const seen = new Set([key(...start)]);
    const queue = [start];
    let freeCells = 0;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (free(...toXZ(i, j))) freeCells++;
    while (queue.length) {
      const [i, j] = queue.shift();
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di; const b = j + dj;
        if (a < 0 || b < 0 || a > nx || b > nz || seen.has(key(a, b))) continue;
        if (!free(...toXZ(a, b))) continue;
        seen.add(key(a, b));
        queue.push([a, b]);
      }
    }
    const counterFront = [Math.round((0 - ROOM.walk.minX) / step), Math.round((-0.25 - ROOM.walk.minZ) / step)];
    assert.ok(seen.has(key(...counterFront)), `${kind}: counter reachable from the door`);
    assert.ok(seen.size >= freeCells * 0.85, `${kind}: ${seen.size}/${freeCells} free cells reachable`);
    assert.ok(freeCells >= (nx + 1) * (nz + 1) * 0.35, `${kind}: room is not packed solid (${freeCells} free)`);
  }
});

test('V_20 collision: the player slides around furniture and stays in the room', () => {
  const box = { minX: -1, maxX: 1, minZ: -1, maxZ: 1 };
  const out = resolveInteriorMove(1.1, 0, [box]);
  assert.ok(out.x >= 1 + PLAYER_RADIUS - 1e-9, `pushed out east (${out.x})`);
  assert.equal(out.z, 0);
  const inside = resolveInteriorMove(0.2, 0.9, [box]);
  assert.ok(inside.z >= 1 + PLAYER_RADIUS - 1e-9, `centre inside leaves by the nearest side (${inside.z})`);
  const clamped = resolveInteriorMove(20, -20, []);
  assert.deepEqual(clamped, { x: ROOM.walk.maxX, z: ROOM.walk.minZ });
  for (const kind of INTERIOR_KIND_IDS) {
    const { colliders } = interiorLayout(kind, 3);
    for (let i = 0; i < 200; i++) {
      const x = -7 + ((i * 37) % 140) / 10;
      const z = -6 + ((i * 53) % 120) / 10;
      const p = resolveInteriorMove(x, z, colliders);
      const deep = colliders.some((c) => p.x > c.minX + 0.05 && p.x < c.maxX - 0.05 && p.z > c.minZ + 0.05 && p.z < c.maxZ - 0.05);
      assert.ok(!deep || colliders.length > 30, `${kind}: (${x},${z}) → (${p.x},${p.z}) is inside furniture`);
    }
  }
});

test('V_20 pieces: cylinders lying along x take their length first', () => {
  const { solid } = interiorLayout('gym', 1);
  const dumbbells = solid.filter((p) => p[0] === 'cx');
  assert.ok(dumbbells.length > 0);
  for (const p of dumbbells) assert.ok(p[4] >= 0.05 && p[5] > 0, 'cx piece has [length, diameter, diameter]');
  const hospital = buildingInteriorLayout(byLabel('BỆNH VIỆN MEO'));
  const wheels = hospital.solid.filter((p) => p[0] === 'cx' && p[7] === '#26221f');
  assert.equal(wheels.length, 2, 'wheelchair has two wheels');
  for (const w of wheels) assert.ok(w[4] < w[5], 'wheels are thin discs');
});
