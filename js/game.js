// The arena: Matter.js ragdoll, input, hit effects, K.O. -> soul -> heaven respawn.

import {
  TOOLS, SLAP, createState, applyHit, chargeLevel, chargeMultiplier, hitStopS, isTap, impactDamage, respawn as respawnState, crossedMilestones,
} from './game-logic.js?v=117';
import { layout, drawPart, drawHeadBack, drawHeadFront, drawTorsoBack, drawWings } from './bodies.js?v=117';
import { paintBackground } from './backgrounds.js?v=117';
import { FACE_W, FACE_H, OUTSIDE_PAD } from './face.js?v=117';
import { crayon, blob, wobRect, starPath, setBoil, handText, wob, INK } from './crayon.js?v=117';
import { addBruise, bruiseColor, bulgeFace, colorBruises } from './bruises.js?v=117';
import * as audio from './audio.js?v=117';

const { Engine, Bodies, Body, Composite, Constraint, Events, Query } = window.Matter;

const STEP = 1000 / 60;
const POW_WORDS = { punch: ['BỐP!', 'BỤP!', 'HỰ!', 'ÁI!'], kick: ['BỊCH!', 'BAY!', 'HỰ!'], lamp: ['XẸT!', 'CHÓI!', 'BỤP!'], bonk: ['CỐC!', 'CỐP!', 'CỐC CỐC!'], slap: ['CHÁT!', 'BỐP!', 'TÉT!'] };
const CHARGED_WORDS = ['BÙM!', 'BAY MÀU!', 'TRỜI ƠI!', 'HẾT HỒN!'];
const AIR_M = 1.6; // this many body units off the floor counts as in the air
const SPLAT_WORDS = ['RẦM!', 'DÍNH TƯỜNG!', 'ĐO ĐẤT!', 'BỊCH!'];
const BRUISE_POWER = { punch: 0.8, kick: 1, lamp: 0.9, bonk: 0.7, slap: 0.45 };
const ORDER = ['ulL', 'llL', 'ulR', 'llR', 'torso', 'uaL', 'laL', 'uaR', 'laR', 'head'];
const POSE = [
  { part: 'torso', local: (s) => ({ x: 0, y: -s.h / 2 }), k: 0.012 },
  { part: 'torso', local: (s) => ({ x: 0, y: s.h / 2 }), k: 0.012 },
  { part: 'head', local: () => ({ x: 0, y: 0 }), k: 0.004 },
  { part: 'llL', local: (s) => ({ x: 0, y: s.h / 2 }), k: 0.006 },
  { part: 'llR', local: (s) => ({ x: 0, y: s.h / 2 }), k: 0.006 },
];

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOut = (t) => 1 - (1 - t) ** 3;

function rotate(p, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

function tinted(face, mode) {
  if (!face) return null;
  const c = document.createElement('canvas');
  c.width = face.width; c.height = face.height;
  const g = c.getContext('2d');
  g.drawImage(face, 0, 0);
  try {
    const img = g.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const l = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      if (mode === 'ghost') { d[i] = l * 0.7 + 60; d[i + 1] = l * 0.85 + 70; d[i + 2] = l + 90; }
      else { d[i] = d[i + 1] = d[i + 2] = l; }
    }
    g.putImageData(img, 0, 0);
  } catch { /* tainted canvas: keep colors */ }
  return c;
}

/**
 * Draw a whole character from a list of part states [{spec, x, y, angle}].
 * Shared by the live ragdoll and the static body previews.
 */
export function drawCharacter(g, parts, o) {
  const by = Object.fromEntries(parts.map((p) => [p.spec.name, p]));
  const u = o.u;
  const torso = by.torso;
  const place = (p, fn) => { g.save(); g.translate(p.x, p.y); g.rotate(p.angle); fn(); g.restore(); };
  if (torso) {
    place(torso, () => {
      if (o.wings > 0) { g.globalAlpha = o.wings; drawWings(g, torso.spec.w, torso.spec.h, u, o.flap || 0); g.globalAlpha = 1; }
      drawTorsoBack(g, o.skin, torso.spec.w, torso.spec.h, u);
    });
  }
  for (const name of ORDER) {
    const p = by[name];
    if (!p) continue;
    if (name === 'head') { place(p, () => drawHead(g, p.spec, o)); continue; }
    place(p, () => drawPart(g, p.spec, o.skin, o.tone, u, o.partBruises?.[name]));
  }
}

function drawHead(g, spec, o) {
  const u = o.u;
  const fw = 2.35 * u, fh = fw * (FACE_H / FACE_W);
  drawHeadBack(g, o.skin, spec.r, u);
  const sq = o.squish || { sx: 1, sy: 1 };
  g.save();
  g.scale(sq.sx, sq.sy);
  if (o.ears) { // his hair and ears poke out of the head (drawn first, so the head outline covers the seam)
    const ew = fw * (1 + OUTSIDE_PAD.x * 2), eh = fh * (1 + OUTSIDE_PAD.top);
    g.drawImage(o.ears, -ew / 2, fh / 2 - eh, ew, eh);
  }
  const skin = new Path2D();
  skin.ellipse(0, 0, fw / 2 - 1, fh / 2 - 1, 0, 0, Math.PI * 2);
  g.fillStyle = o.tone || '#f2c29b';
  g.fill(skin);
  g.imageSmoothingQuality = 'high';
  g.drawImage(o.face, -fw / 2, -fh / 2, fw, fh);
  if (o.hitFlash > 0) {
    g.fillStyle = `rgba(255,40,40,${o.hitFlash * 0.35})`;
    g.beginPath(); g.ellipse(0, 0, fw / 2, fh / 2, 0, 0, Math.PI * 2); g.fill();
  }
  crayon(g, blob(0, 0, fw / 2, fh / 2, 21, 0.025, 18), null, { lw: Math.max(2.2, u * 0.085), id: 21 });
  for (const b of o.bandaids || []) drawBandaid(g, b.x * fw, b.y * fh, u * 0.75, b.rot);
  for (const b of o.bumps || []) {
    const bump = new Path2D();
    bump.arc(b.x * fw, -fh * 0.47, u * 0.32 * b.s, Math.PI, 0);
    bump.closePath();
    crayon(g, bump, '#e58aa0', { lw: Math.max(2, u * 0.06), id: 25 });
  }
  drawHeadFront(g, o.skin, fw, fh, u);
  g.restore();
  if (o.halo > 0) {
    g.globalAlpha = o.halo;
    const halo = new Path2D();
    halo.ellipse(0, -fh * 0.62, fw * 0.32, fw * 0.09, 0, 0, Math.PI * 2);
    crayon(g, halo, null, { lw: u * 0.14, ink: '#f5c400', id: 27 });
    g.globalAlpha = 1;
  }
  if (o.dizzy) {
    const t = performance.now() / 300;
    for (let i = 0; i < 3; i++) {
      const a = t + (i * Math.PI * 2) / 3;
      crayon(g, starPath(Math.cos(a) * fw * 0.55, -fh * 0.5 + Math.sin(a) * fh * 0.1, u * 0.22, 30 + i), '#ffd84a', { lw: 2, id: 30 + i });
    }
  }
}

function drawBandaid(g, x, y, s, rot) {
  g.save();
  g.translate(x, y); g.rotate(rot);
  crayon(g, wobRect(s, s / 3, s / 6, 40), '#f5c99b', { lw: Math.max(1.5, s * 0.06), ink: '#8d6e63', id: 40 });
  crayon(g, wobRect((s * 2) / 7, (s * 2) / 7, 2, 41), '#e0a979', { lw: 0, id: 41 });
  g.restore();
}

// ---- Tools drawn in local space, pointing along +x, crayon style ----
function drawGlove(g, s) {
  const lw = Math.max(2, s * 0.07);
  const cuff = new Path2D(); cuff.rect(-s * 0.95, -s * 0.28, s * 0.35, s * 0.56);
  crayon(g, cuff, '#ffffff', { lw, id: 51 });
  const fist = new Path2D(); fist.roundRect ? fist.roundRect(-s * 0.6, -s * 0.42, s * 1.05, s * 0.84, s * 0.38) : fist.rect(-s * 0.6, -s * 0.42, s * 1.05, s * 0.84);
  crayon(g, fist, '#e53935', { lw, id: 52 });
  crayon(g, blob(-s * 0.05, -s * 0.42, s * 0.3, s * 0.16, 53), '#e53935', { lw, id: 53 });
}

function drawShoe(g, s) {
  const lw = Math.max(2, s * 0.07);
  const leg = new Path2D(); leg.rect(-s * 1.6, -s * 0.25, s * 1.3, s * 0.5);
  crayon(g, leg, '#2c3e8f', { lw, id: 55 });
  crayon(g, blob(0, s * 0.12, s * 0.62, s * 0.3, 56), '#ffffff', { lw, id: 56 });
  crayon(g, blob(-s * 0.05, -s * 0.05, s * 0.55, s * 0.33, 57), '#ff3d3d', { lw, id: 57 });
}

/** The tube lamp ("đèn cột"): a long black stick light with a warm glowing strip and a strap. */
export function drawLamp(g, s, glow = 1) {
  const lw = Math.max(2, s * 0.06);
  const L = s * 2.6, R = s * 0.26;
  // strap loop at the handle end
  const strap = new Path2D();
  strap.ellipse(-L * 0.62, 0, s * 0.22, s * 0.12, 0, 0, Math.PI * 2);
  crayon(g, strap, null, { lw: lw * 1.2, ink: INK, id: 60 });
  // warm glow around the light strip
  g.save();
  g.globalAlpha = 0.45 * glow;
  const halo = g.createRadialGradient(0, R * 0.6, 0, 0, R * 0.6, L * 0.6);
  halo.addColorStop(0, 'rgba(255,214,140,0.9)');
  halo.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = halo;
  g.fillRect(-L * 0.6, -L * 0.6, L * 1.2, L * 1.2);
  g.restore();
  // black tube
  const tube = new Path2D();
  tube.roundRect ? tube.roundRect(-L / 2, -R, L, R * 2, R) : tube.rect(-L / 2, -R, L, R * 2);
  crayon(g, tube, '#2b2b2e', { lw, id: 61 });
  // glowing strip along one side
  const strip = new Path2D();
  strip.roundRect ? strip.roundRect(-L * 0.42, R * 0.15, L * 0.84, R * 0.7, R * 0.35) : strip.rect(-L * 0.42, R * 0.15, L * 0.84, R * 0.7);
  crayon(g, strip, '#ffe2a8', { lw: lw * 0.5, ink: '#f0a64a', id: 62 });
  // two buttons on the handle
  for (const k of [-0.32, -0.22]) crayon(g, blob(L * k, -R * 0.35, R * 0.18, R * 0.18, 63, 0.1, 8), '#555', { lw: lw * 0.4, id: 63 });
}

function drawHammer(g, s) {
  const lw = Math.max(2, s * 0.07);
  const handle = new Path2D(); handle.rect(-s * 1.7, -s * 0.1, s * 1.5, s * 0.2);
  crayon(g, handle, '#c58a4a', { lw, id: 65 });
  crayon(g, wobRect(s * 0.6, s * 1.2, s * 0.15, 66), '#e53935', { lw, id: 66 });
}

function drawHand(g, s) {
  const lw = Math.max(2, s * 0.08);
  const tone = '#f2c29b';
  for (let i = 0; i < 4; i++) {
    g.save(); g.translate(-s * 0.3 + i * s * 0.2, -s * 0.35); g.rotate((i - 1.5) * 0.12);
    crayon(g, wobRect(s * 0.17, s * 0.55, s * 0.08, 70 + i), tone, { lw, id: 70 + i });
    g.restore();
  }
  g.save(); g.translate(s * 0.42, s * 0.05); g.rotate(0.9);
  crayon(g, wobRect(s * 0.17, s * 0.45, s * 0.08, 75), tone, { lw, id: 75 });
  g.restore();
  crayon(g, blob(0, s * 0.15, s * 0.42, s * 0.38, 76), tone, { lw, id: 76 });
}

/** Draw a tool icon (used by the toolbar buttons too). */
export function drawToolIcon(g, id, s) {
  if (id === 'punch') drawGlove(g, s);
  else if (id === 'kick') { g.scale(0.7, 0.7); g.translate(s * 0.5, 0); drawShoe(g, s); }
  else if (id === 'lamp') { g.rotate(-Math.PI / 4); g.scale(0.55, 0.55); drawLamp(g, s, 0.6); }
  else if (id === 'bonk') { g.rotate(-Math.PI / 4); g.scale(0.7, 0.7); g.translate(s * 0.6, 0); drawHammer(g, s); }
  else drawHand(g, s);
}

function drawBurst(g, r, fill, id) {
  const p = new Path2D();
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rr = (i % 2 ? r * 0.6 : r) * (0.9 + wob(id + i) * 0.2);
    if (i) p.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else p.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  p.closePath();
  crayon(g, p, fill, { lw: Math.max(2, r * 0.05), id });
}

export class Game {
  constructor(canvas, hooks = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.hooks = hooks;
    this.engine = Engine.create({ gravity: { x: 0, y: 1.1 } });
    this.parts = null;
    this.tool = 'grab';
    this.fx = [];
    this.anims = [];
    this.shake = 0;
    this.stopLeft = 0; // hit stop
    this.press = null; // the finger that is down: { id, at, x, y, charge }
    this.calm = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.running = false;
    this.punchSide = 1;
    this.lastImpactAt = 0;
    this.rewards = [];
    this.bruises = [];
    this.partBruises = {};
    Events.on(this.engine, 'collisionStart', (ev) => this.onCollision(ev));
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
  }

  // ---------- setup ----------
  setup({ face, ears, tone, skin, background, maxHp, rewards }) {
    this.ears = ears;
    this.greyEars = tinted(ears, 'grey');
    this.baseFace = face;
    this.face = face;
    this.greyFace = tinted(face, 'grey');
    this.ghostFace = tinted(face, 'ghost');
    this.tone = tone;
    this.skin = skin;
    this.background = background;
    this.rewards = rewards;
    this.state = createState({ maxHp });
    this.mode = 'alive';
    this.fx = [];
    this.anims = [];
    this.soul = null;
    this.beam = 0;
    this.resize(true);
    this.emitState();
  }

  setRewards(rewards) { this.rewards = rewards; }

  /** Change body or arena mid-game without touching HP, score or lives. */
  setLook({ skin, background }) {
    if (skin) this.skin = skin;
    if (background) this.background = background;
    const keep = {
      bruises: this.bruises,
      partBruises: this.partBruises,
      bandaids: this.bandaids,
      bumps: this.bumps,
      damageTaken: this.damageTaken,
      face: this.face,
      bulgedFace: this.bulgedFace,
      faceRenderedAt: this.faceRenderedAt,
    };
    this.resize(true);
    if (this.mode === 'alive') {
      Object.assign(this, keep);
      if (this.bruises.length && this.face === this.baseFace) this.refreshFace(performance.now(), true);
    }
  }

  // ---------- bruises and swelling ----------
  bruise(part, p, power, now) {
    const spec = part.plugin.spec;
    const c = Math.cos(-part.angle), sn = Math.sin(-part.angle);
    const dx = p.x - part.position.x, dy = p.y - part.position.y;
    const lx = dx * c - dy * sn, ly = dx * sn + dy * c;
    if (spec.kind === 'head') {
      const fw = 2.35 * this.u, fh = fw * (FACE_H / FACE_W);
      const x = clamp(lx / fw, -0.38, 0.38), y = clamp(ly / fh, -0.4, 0.4);
      this.bruises = addBruise(this.bruises, { x, y, power, now });
      this.refreshFace(now, true);
    } else {
      const list = this.partBruises[spec.name] || [];
      const x = clamp(lx / spec.w, -0.4, 0.4), y = clamp(ly / spec.h, -0.4, 0.4);
      this.partBruises[spec.name] = addBruise(list, { x, y, power, now }).slice(-3);
    }
  }

  refreshFace(now, rebulge = false) {
    if (rebulge || !this.bulgedFace) this.bulgedFace = bulgeFace(this.baseFace, this.bruises);
    this.face = colorBruises(this.bulgedFace, this.baseFace, this.bruises, now);
    this.faceRenderedAt = now;
  }

  partBruiseView(now) {
    const out = {};
    for (const [name, list] of Object.entries(this.partBruises)) {
      out[name] = list.map((b) => ({ ...b, color: bruiseColor(now - b.born).join(',') }));
    }
    return out;
  }
  setTool(id) { if (TOOLS[id]) this.tool = id; }

  resetScore() {
    this.state = { ...createState({ maxHp: this.state.maxHp }), kos: this.state.kos };
    this.bandaids = []; this.bumps = []; this.damageTaken = 0;
    if (this.mode === 'alive') this.emitState();
  }

  setMaxHp(maxHp) {
    this.state = { ...this.state, maxHp, hp: Math.min(this.state.hp, maxHp) || maxHp };
    this.emitState();
  }

  emitState() { this.hooks.onState?.({ ...this.state, mode: this.mode }); }

  resize(force = false) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = rect.width, H = rect.height;
    const changed = force || Math.abs(W - (this.W || 0)) > 2 || Math.abs(H - (this.H || 0)) > 2;
    if (!changed) return;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.dpr = dpr;
    this.W = W; this.H = H;
    this.floorY = H - Math.max(84, H * 0.12);
    const newU = Math.min((this.floorY - 150) / 7.4, W / 6.5);
    const rebuild = force || !this.u || Math.abs(newU - this.u) / this.u > 0.15;
    this.u = newU;
    if (this.skin) this.bg = paintBackground(this.background, Math.round(W), Math.round(H), this.floorY);
    this.buildWalls();
    if (this.skin && rebuild && (this.mode === 'alive' || !this.parts)) {
      this.buildRagdoll(W / 2, 0);
    } else if (this.parts) {
      this.restHip.x = clamp(this.restHip.x, W * 0.2, W * 0.8);
      this.restHip.y = this.hipRestY();
    }
  }

  hipRestY() {
    const L = layout(this.u, this.skin);
    const ll = L.parts.find((p) => p.name === 'llL');
    return this.floorY - (ll.y + ll.h / 2) - this.u * 0.35;
  }

  buildWalls() {
    if (this.walls) Composite.remove(this.engine.world, this.walls);
    const { W, H, floorY } = this;
    const t = 400;
    const opts = { isStatic: true, label: 'wall', friction: 0.8, restitution: 0.2 };
    this.walls = [
      Bodies.rectangle(W / 2, floorY + t / 2, W * 3, t, { ...opts, label: 'floor' }),
      Bodies.rectangle(-t / 2, H / 2 - H, t, H * 4, opts),
      Bodies.rectangle(W + t / 2, H / 2 - H, t, H * 4, opts),
      Bodies.rectangle(W / 2, -H * 1.2 - t / 2, W * 3, t, opts),
    ];
    Composite.add(this.engine.world, this.walls);
  }

  removeRagdoll() {
    if (!this.parts) return;
    Composite.remove(this.engine.world, [...Object.values(this.parts), ...this.joints, ...this.pose.map((p) => p.c)]);
    this.parts = null;
  }

  /** Build the ragdoll with its hip at x, optionally lifted by `lift` px (for the heaven descent). */
  buildRagdoll(x, lift) {
    this.removeRagdoll();
    const u = this.u;
    const L = layout(u, this.skin);
    const hipY = this.hipRestY();
    this.restHip = { x, y: hipY };
    this.lift = lift;
    const ox = x, oy = hipY - lift;
    const common = { collisionFilter: { group: -1 }, frictionAir: 0.02, restitution: 0.35, friction: 0.15, label: 'part' };
    this.parts = {};
    for (const s of L.parts) {
      const b = s.kind === 'head'
        ? Bodies.circle(ox + s.x, oy + s.y, s.r, { ...common, density: 0.0011 })
        : Bodies.rectangle(ox + s.x, oy + s.y, s.w, s.h, { ...common, chamfer: { radius: Math.min(s.w, s.h) * 0.45 }, density: 0.0015 });
      b.plugin = { spec: s };
      this.parts[s.name] = b;
    }
    this.joints = L.joints.map((j) => {
      const a = this.parts[j.a], b = this.parts[j.b];
      const wp = { x: ox + j.x, y: oy + j.y };
      return Constraint.create({
        bodyA: a, pointA: { x: wp.x - a.position.x, y: wp.y - a.position.y },
        bodyB: b, pointB: { x: wp.x - b.position.x, y: wp.y - b.position.y },
        length: 0, stiffness: 0.95, damping: 0.05, render: { visible: false },
      });
    });
    // keeps the head from spinning around the neck too freely
    this.joints.push(Constraint.create({ bodyA: this.parts.head, bodyB: this.parts.torso, stiffness: 0.25, damping: 0.1, render: { visible: false } }));
    this.pose = POSE.map((p) => {
      const body = this.parts[p.part];
      const local = p.local(body.plugin.spec);
      const offset = { x: body.position.x - ox + local.x, y: body.position.y - oy + local.y };
      const c = Constraint.create({ pointA: { x: ox + offset.x, y: oy + offset.y }, bodyB: body, pointB: local, length: 0, stiffness: p.k, damping: 0.03, render: { visible: false } });
      return { c, offset, k: p.k };
    });
    this.poseStrength = 1;
    this.poseResumeAt = 0;
    Composite.add(this.engine.world, [...Object.values(this.parts), ...this.joints, ...this.pose.map((p) => p.c)]);
    this.squish = { sx: 1, sy: 1, vx: 0, vy: 0 };
    this.hitFlash = 0;
    this.bandaids = [];
    this.bumps = [];
    this.damageTaken = 0;
    this.bruises = [];
    this.partBruises = {};
    if (this.baseFace) { this.face = this.baseFace; this.bulgedFace = this.baseFace; }
  }

  // ---------- loop ----------
  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.acc = 0;
    const tick = (now) => {
      if (!this.running) return;
      this.frame(now);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.running = false;
    this.press = null;
    this.releaseGrab();
    cancelAnimationFrame(this.raf);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.stopLeft > 0) { // everything holds its breath, then goes on where it was
      this.stopLeft -= dt;
      this.render(now);
      return;
    }
    this.update(dt, now);
    this.acc += dt * 1000;
    let steps = 0;
    while (this.acc >= STEP && steps < 4) { Engine.update(this.engine, STEP); this.acc -= STEP; steps++; }
    if (steps === 4) this.acc = 0;
    this.render(now);
  }

  update(dt, now) {
    // pose springs follow restHip (+ lift during the descent)
    if (this.parts) {
      if (this.poseResumeAt && now > this.poseResumeAt && this.mode === 'alive' && !this.grab) {
        if (this.poseStrength < 0.3) this.restHip.x = clamp(this.parts.torso.position.x, this.W * 0.15, this.W * 0.85);
        this.poseStrength = Math.min(1, this.poseStrength + dt * 1.2);
        if (this.poseStrength >= 1) this.poseResumeAt = 0;
      }
      for (const p of this.pose) {
        p.c.pointA.x = this.restHip.x + p.offset.x;
        p.c.pointA.y = this.restHip.y - this.lift + p.offset.y;
        p.c.stiffness = p.k * this.poseStrength;
        p.c.damping = 0.03 * this.poseStrength; // Matter applies damping even at 0 stiffness
      }
      // keep everyone on screen if physics gets wild
      for (const b of Object.values(this.parts)) {
        if (b.position.x < -50 || b.position.x > this.W + 50 || b.position.y > this.floorY + 60) {
          Body.setPosition(b, { x: clamp(b.position.x, 20, this.W - 20), y: Math.min(b.position.y, this.floorY - 30) });
          Body.setVelocity(b, { x: 0, y: 0 });
        }
      }
      const sq = this.squish;
      const k = Math.min(1, dt * 60);
      sq.vx = (sq.vx + (1 - sq.sx) * 0.28 * k) * Math.pow(0.72, k);
      sq.vy = (sq.vy + (1 - sq.sy) * 0.28 * k) * Math.pow(0.72, k);
      sq.sx = clamp(sq.sx + sq.vx * k, 0.4, 1.8);
      sq.sy = clamp(sq.sy + sq.vy * k, 0.4, 1.8);
      this.hitFlash = Math.max(0, this.hitFlash - dt * 3);
    }
    if (this.bruises.length && this.mode === 'alive' && now - (this.faceRenderedAt || 0) > 400 && this.bruises.some((b) => now - b.born < 2700)) this.refreshFace(now);
    if (this.grab) this.grab.c.pointA = { ...this.pointer };
    this.updateCharge(now);
    this.shake = Math.max(0, this.shake - dt * 40);
    if (this.slowmoLeft > 0) {
      this.slowmoLeft -= dt;
      if (this.slowmoLeft <= 0) { this.engine.timing.timeScale = 1; this.slowmoLeft = 0; }
    }
    this.updateSequence(dt);
    for (const a of this.anims) {
      a.t += dt;
      if (!a.done && a.t >= a.dur) { a.done = true; a.onImpact?.(); }
    }
    this.anims = this.anims.filter((a) => a.t < a.dur + a.back);
    for (const f of this.fx) {
      f.life += dt;
      if (f.vx) f.x += f.vx * dt;
      if (f.vy) f.y += f.vy * dt;
      if (f.g) f.vy += f.g * dt;
      if (f.vr) f.rot += f.vr * dt;
    }
    this.fx = this.fx.filter((f) => f.life < f.max);
  }

  // ---------- K.O. -> soul -> heaven ----------
  startKO() {
    this.mode = 'ko';
    this.seqTime = 0;
    this.descentTime = 0;
    this.poseStrength = 0;
    this.poseResumeAt = 0;
    this.releaseGrab();
    this.engine.timing.timeScale = 0.35;
    this.slowmoLeft = 0.7;
    this.shake = 22;
    audio.play('thud');
    this.greyFace = tinted(this.face, 'grey');
    this.addText('K.O.', this.W / 2, this.H * 0.32, { size: Math.min(this.W * 0.3, 160), max: 1.8, color: '#ffeb3b', pop: true });
    this.emitState();
    this.hooks.onEvent?.('ko');
  }

  updateSequence(dt) {
    if (this.mode === 'alive') {
      if (this.halo > 0) this.halo = Math.max(0, this.halo - dt * 0.6);
      if (this.wings > 0) this.wings = Math.max(0, this.wings - dt * 1.5);
      return;
    }
    this.seqTime = (this.seqTime || 0) + dt;
    const t = this.seqTime;
    if (this.mode === 'ko' && t > 1.9) {
      this.mode = 'soul';
      const h = this.parts.head.position;
      this.soul = { x: h.x, y: h.y, x0: h.x, t: 0 };
      audio.play('slideWhistleUp');
      this.addText('bai bai', h.x, h.y - this.u * 2, { size: this.u * 0.7, max: 1.6, vy: -40 });
    }
    if (this.soul) {
      this.soul.t += dt;
      this.soul.y -= dt * (90 + this.soul.t * 160);
      this.soul.x = this.soul.x0 + Math.sin(this.soul.t * 5) * this.u * 0.8;
      if (this.soul.y < -this.u * 4) this.soul = null;
    }
    if (this.mode === 'soul' && t > 3.7) {
      this.mode = 'heaven';
      const tp = this.parts.torso.position;
      for (let i = 0; i < 10; i++) this.addParticle('puff', tp.x + rand(-this.u, this.u), tp.y + rand(-this.u * 2, this.u), { size: this.u * rand(0.8, 1.4), vx: rand(-80, 80), vy: rand(-80, 20), max: 0.9 });
      audio.play('poof');
      this.buildRagdoll(this.W / 2, this.H * 1.1);
      this.wings = 1;
      this.halo = 1;
      this.poseStrength = 1;
      audio.play('choir');
      this.descentTime = 0;
    }
    if (this.mode === 'heaven') {
      this.descentTime = (this.descentTime || 0) + dt;
      const d = this.descentTime;
      const dur = 3;
      this.beam = Math.min(1, d * 2) * (d > dur - 0.4 ? Math.max(0, 1 - (d - dur + 0.4) / 0.8) : 1);
      this.lift = this.H * 1.1 * (1 - easeOut(Math.min(1, d / dur)));
      if (d > dur) this.finishRespawn();
    } else if (this.beam > 0) {
      this.beam = Math.max(0, this.beam - dt * 2);
    }
  }

  finishRespawn() {
    this.mode = 'alive';
    this.lift = 0;
    this.state = respawnState(this.state);
    audio.play('boing');
    this.addText(`văn ngu ${this.state.kos + 1}`, this.W / 2, this.H * 0.3, { size: Math.min(this.W * 0.14, 84), max: 1.6, pop: true });
    this.emitState();
    this.hooks.onEvent?.('respawn');
  }

  // ---------- input ----------
  bindInput() {
    const c = this.canvas;
    const pos = (e) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    this.pointer = { x: 0, y: 0 };
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.unlockAudio();
      this.pointer = pos(e);
      c.setPointerCapture?.(e.pointerId);
      this.press = { id: e.pointerId, at: performance.now(), x: this.pointer.x, y: this.pointer.y, tool: this.tool, level: 0 };
      if (this.tool === 'grab') this.startGrab(this.pointer);
      else this.attack(this.pointer, this.tool);
    });
    c.addEventListener('pointermove', (e) => { this.pointer = pos(e); });
    c.addEventListener('pointerup', (e) => {
      this.releaseGrab(true);
      const pr = this.press;
      if (pr?.id !== e.pointerId) return;
      this.press = null;
      const held = performance.now() - pr.at;
      if (pr.tool === 'grab') {
        if (isTap(held, Math.hypot(this.pointer.x - pr.x, this.pointer.y - pr.y))) this.attack({ ...this.pointer }, 'slap');
      } else if (chargeLevel(held) > 0) this.attack({ ...this.pointer }, pr.tool, chargeLevel(held));
    });
    c.addEventListener('pointercancel', () => { this.press = null; this.releaseGrab(true); });
  }

  /** V_76: a hit is instant; keep pressing and the next one winds up until the finger lifts. */
  updateCharge(now) {
    const pr = this.press;
    if (!pr || pr.tool === 'grab') return;
    const level = chargeLevel(now - pr.at);
    if (level > 0 && !pr.level) audio.play('windup');
    if (level >= 1 && pr.level < 1) audio.play('ding');
    pr.level = level;
  }

  /** Is the body off the floor? Hits up there pay more. */
  inAir() {
    if (!this.parts || this.grab) return false;
    return Object.values(this.parts).every((b) => b.position.y < this.floorY - this.u * AIR_M);
  }

  partAt(p, slack = 1.1) {
    if (!this.parts) return null;
    const list = Object.values(this.parts);
    const hits = Query.point(list, p);
    if (hits.length) return hits.find((b) => b.plugin.spec.kind === 'head') || hits[0];
    let best = null, bd = Infinity;
    for (const b of list) {
      const d = Math.hypot(b.position.x - p.x, b.position.y - p.y);
      if (d < bd) { bd = d; best = b; }
    }
    return bd < this.u * slack + (best.plugin.spec.r || 0) ? best : null;
  }

  attack(p, toolId, level = 0) {
    const tool = toolId === 'slap' ? SLAP : TOOLS[toolId];
    const s = this.u * 0.75 * (1 + level * 0.7);
    let from;
    switch (toolId) {
      case 'slap': this.punchSide *= -1; from = { x: p.x + this.punchSide * this.u * 5, y: p.y - this.u }; break;
      case 'kick': from = { x: p.x + rand(-40, 40), y: this.H + s * 2 }; break;
      case 'lamp': this.punchSide *= -1; from = { x: p.x + this.punchSide * this.W * 0.4, y: p.y - this.H * 0.35 }; break;
      case 'bonk': from = { x: p.x + s, y: p.y - this.H * 0.45 }; break;
      default: this.punchSide *= -1; from = { x: this.W / 2 + this.punchSide * this.W * 0.55, y: this.H + s };
    }
    const target = this.partAt(p);
    audio.play('whoosh');
    this.anims.push({
      tool: toolId, from, to: p, t: 0, dur: 0.09, back: 0.16, size: s,
      onImpact: () => {
        if (!target || !this.parts || !Object.values(this.parts).includes(target)) {
          this.addText('TRƯỢT', p.x, p.y, { size: this.u * 0.5, max: 0.6, vy: -50, color: '#888' });
          return;
        }
        const dir = { x: p.x - from.x, y: p.y - from.y };
        const len = Math.hypot(dir.x, dir.y) || 1;
        this.impact(target, { x: dir.x / len, y: dir.y / len }, tool, p, level);
      },
    });
  }

  impact(part, dir, tool, p, level = 0) {
    const now = performance.now();
    const spec = part.plugin.spec;
    // whole-body knockback, plus extra on the part that got hit
    const vBody = tool.force * 85 * (1 + level * 0.6);
    const vPart = tool.force * 130;
    const up = level * 13; // a wound-up hit sends them flying
    const air = this.inAir();
    for (const b of Object.values(this.parts)) {
      const k = b === part ? vBody + vPart : vBody;
      Body.setVelocity(b, { x: b.velocity.x + dir.x * k, y: b.velocity.y + dir.y * k - up });
    }
    Body.setAngularVelocity(part, part.angularVelocity + (dir.x >= 0 ? 1 : -1) * 0.15);
    if (this.mode === 'alive') { this.poseStrength = Math.min(this.poseStrength, 0.25); this.poseResumeAt = performance.now() + 350 + level * 900; }
    // squish
    const sq = this.squish;
    const amount = spec.kind === 'head' ? 1 : 0.4;
    if (tool.id === 'bonk') { sq.sy -= 0.5 * amount; sq.sx += 0.35 * amount; }
    else if (tool.id === 'kick') { sq.sy += 0.35 * amount; sq.sx -= 0.3 * amount; }
    else { sq.sx -= 0.45 * amount; sq.sy += 0.3 * amount; }
    this.hitFlash = 1;
    audio.play(tool.id);
    if (level > 0.5) audio.play('boom');
    if (tool.id === 'lamp') this.fx.push({ type: 'glow', x: p.x, y: p.y, life: 0, max: 0.45, size: this.u * 4 });

    if (this.mode !== 'alive') {
      this.addPow(p, pick(POW_WORDS[tool.id] || POW_WORDS.punch), 0.7);
      return;
    }
    this.bruise(part, p, Math.min(1.4, (BRUISE_POWER[tool.id] ?? 0.6) * (1 + level * 0.6)), now);
    this.scoreHit({ base: tool.damage * chargeMultiplier(level), part: spec.cat, p, tool, now, air, word: level >= 1 ? pick(CHARGED_WORDS) : undefined });
    if (tool.id === 'bonk' && spec.kind === 'head' && this.bumps.length < 2) this.bumps.push({ x: rand(-0.2, 0.2), s: rand(0.8, 1.2) });
  }

  scoreHit({ base, part, p, tool, now, canCrit = true, word, air = false }) {
    const prev = this.state.score;
    const { state, result } = applyHit(this.state, { base, part, now, canCrit, air });
    this.state = state;
    if (!result.damage) return;
    this.damageTaken += result.damage;
    this.stopLeft = hitStopS(result.damage);
    if (air) this.addText('TRÊN KHÔNG x1.5', p.x, p.y - this.u * 2, { size: this.u * 0.45, max: 0.8, vy: -60, color: '#2f7fd6' });
    this.addPow(p, word || pick(POW_WORDS[tool?.id] || POW_WORDS.punch), result.crit ? 1.4 : 1);
    this.addText(`-${result.damage}`, p.x + rand(-20, 20), p.y - this.u, { size: this.u * (result.crit ? 0.8 : 0.55), max: 0.9, vy: -90, color: result.crit ? '#e5322d' : INK });
    for (let i = 0; i < (result.crit ? 8 : 3); i++) {
      this.addParticle(pick(['star', 'star', 'drop']), p.x, p.y, { size: this.u * rand(0.3, 0.6), vx: rand(-260, 260), vy: rand(-320, -80), g: 700, max: 0.9, vr: rand(-6, 6) });
    }
    this.shake = Math.max(this.shake, result.crit ? 18 : 6);
    if (result.crit) {
      audio.play('boom');
      this.engine.timing.timeScale = 0.4;
      this.slowmoLeft = 0.25;
      this.hooks.onEvent?.('crit');
    } else {
      audio.playCustomHit(0.4);
    }
    this.hooks.onEvent?.('hit', { combo: result.combo, score: state.score });
    if (result.combo >= 3) this.hooks.onEvent?.('combo', result.combo);
    this.emitState();
    for (const m of crossedMilestones(prev, state.score, this.rewards)) this.hooks.onMilestone?.(m);
    if (result.ko) this.startKO();
  }

  startGrab(p) {
    const part = this.partAt(p, 0.6);
    if (!part) return;
    this.grab = {
      part,
      c: Constraint.create({ pointA: { ...p }, bodyB: part, pointB: { x: p.x - part.position.x, y: p.y - part.position.y }, stiffness: 0.2, damping: 0.05, length: 0, render: { visible: false } }),
    };
    Composite.add(this.engine.world, this.grab.c);
    if (this.mode === 'alive') this.poseStrength = 0;
    audio.play('pop');
  }

  releaseGrab(thrown = false) {
    if (!this.grab) return;
    Composite.remove(this.engine.world, this.grab.c);
    this.grab = null;
    if (this.mode === 'alive') this.poseResumeAt = performance.now() + 1100;
  }

  onCollision(ev) {
    if (!this.parts) return;
    const now = performance.now();
    for (const pair of ev.pairs) {
      const [a, b] = [pair.bodyA, pair.bodyB];
      const part = a.label === 'part' ? a : b.label === 'part' ? b : null;
      const other = part === a ? b : a;
      if (!part || other.label === 'part') continue;
      const dmg = impactDamage(part.speed);
      if (!dmg || now - this.lastImpactAt < 300) continue;
      this.lastImpactAt = now;
      const p = pair.collision?.supports?.[0] || part.position;
      audio.play('thud');
      this.shake = Math.max(this.shake, 10);
      if (this.mode === 'alive') this.bruise(part, { x: p.x, y: p.y }, 0.4, now);
      if (this.mode === 'alive') this.scoreHit({ base: dmg, part: part.plugin.spec.cat, p: { x: p.x, y: p.y }, now, canCrit: false, word: pick(SPLAT_WORDS) });
    }
  }

  // ---------- effects ----------
  addText(text, x, y, o = {}) { const m = Math.min(this.W / 2, Math.max(70, text.length * (o.size || 40) * 0.3)); x = clamp(x, m, this.W - m); this.fx.push({ type: 'text', text, x, y, life: 0, max: 1, rot: rand(-0.15, 0.15), ...o }); }
  addParticle(emoji, x, y, o = {}) { this.fx.push({ type: 'emoji', text: emoji, x, y, life: 0, max: 1, rot: 0, ...o }); }
  addPow(p, word, scale) { const m = this.u * 1.1 * scale; this.fx.push({ type: 'pow', text: word, x: clamp(p.x, m, this.W - m), y: clamp(p.y, m + 80, this.H - m), life: 0, max: 0.55, rot: rand(-0.3, 0.3), size: this.u * 1.1 * scale }); }

  // ---------- render ----------
  render(now) {
    const { g, W, H, dpr } = this;
    if (!W) return;
    setBoil(now);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    if (this.shake > 0 && !this.calm?.matches) g.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
    if (this.bg) g.drawImage(this.bg, 0, 0, W, H);
    else { g.fillStyle = '#222'; g.fillRect(0, 0, W, H); }
    if (this.beam > 0) this.drawBeam();
    if (this.parts) {
      const t = this.parts.torso.position;
      const lift = clamp((this.floorY - t.y) / (this.u * 8), 0, 1);
      g.fillStyle = `rgba(0,0,0,${0.25 * (1 - lift)})`;
      g.beginPath(); g.ellipse(t.x, this.floorY + 4, this.u * 1.8 * (1 - lift * 0.5), this.u * 0.25, 0, 0, Math.PI * 2); g.fill();
      const dead = this.mode === 'soul' || (this.mode === 'ko' && (now - this.seqStart) > 1900);
      drawCharacter(g, Object.values(this.parts).map((b) => ({ spec: b.plugin.spec, x: b.position.x, y: b.position.y, angle: b.angle })), {
        u: this.u, skin: this.skin, tone: this.tone,
        face: dead ? this.greyFace : this.face,
        ears: dead ? this.greyEars : this.ears,
        squish: this.squish, hitFlash: this.hitFlash,
        bandaids: this.bandaids, bumps: this.bumps, partBruises: this.partBruiseView(now),
        halo: this.halo || 0, wings: this.wings || 0, flap: Math.sin(now / 90) * 0.5 + 0.5,
        dizzy: this.mode === 'ko' || (this.mode === 'alive' && this.state.hp / this.state.maxHp < 0.3),
      });
    }
    if (this.soul) this.drawSoul(now);
    for (const a of this.anims) this.drawAnim(a);
    if (this.press?.level > 0) this.drawCharge(this.press.level, now);
    if (this.grab) { g.save(); g.translate(this.pointer.x, this.pointer.y); drawHand(g, this.u * 0.6); g.restore(); }
    for (const f of this.fx) if (f.type === 'glow') this.drawGlow(f);
    for (const f of this.fx) if (f.type !== 'glow') this.drawFx(f);
    g.restore();
  }

  drawBeam() {
    const { g, W, H } = this;
    g.save();
    g.globalAlpha = this.beam;
    const grad = g.createLinearGradient(0, 0, 0, this.floorY);
    grad.addColorStop(0, 'rgba(255,250,200,0.95)');
    grad.addColorStop(1, 'rgba(255,240,150,0.25)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(W / 2 - this.u * 1.2, 0); g.lineTo(W / 2 + this.u * 1.2, 0);
    g.lineTo(W / 2 + this.u * 3.2, this.floorY); g.lineTo(W / 2 - this.u * 3.2, this.floorY);
    g.closePath(); g.fill();
    const t = performance.now() / 400;
    for (let i = 0; i < 6; i++) crayon(g, starPath(W / 2 + Math.sin(t + i * 1.7) * this.u * 2, ((t * 60 + i * 97) % this.floorY), this.u * 0.2, 80 + i), '#ffd84a', { lw: 2, id: 80 + i });
    g.restore();
    void H;
  }

  drawSoul(now) {
    const { g, u } = this;
    const s = this.soul;
    const fw = 2 * u, fh = fw * (FACE_H / FACE_W);
    g.save();
    g.translate(s.x, s.y);
    g.globalAlpha = 0.75;
    // ghost sheet
    const sheet = new Path2D();
    sheet.moveTo(-fw * 0.55, 0);
    sheet.quadraticCurveTo(-fw * 0.6, fh * 0.9, -fw * 0.4, fh * 1.3);
    for (let i = 0; i < 5; i++) {
      const x = -fw * 0.4 + (fw * 0.8 * (i + 1)) / 5;
      sheet.quadraticCurveTo(x - fw * 0.08, fh * (1.1 + Math.sin(now / 120 + i) * 0.08), x, fh * 1.3);
    }
    sheet.quadraticCurveTo(fw * 0.6, fh * 0.9, fw * 0.55, 0);
    sheet.closePath();
    crayon(g, sheet, '#eef6ff', { lw: Math.max(2, u * 0.06), id: 90 });
    g.drawImage(this.ghostFace, -fw / 2, -fh / 2, fw, fh);
    crayon(g, blob(0, 0, fw / 2, fh / 2, 91, 0.03), null, { lw: Math.max(2, u * 0.06), id: 91 });
    const halo = new Path2D();
    halo.ellipse(0, -fh * 0.65, fw * 0.3, fw * 0.08, 0, 0, Math.PI * 2);
    crayon(g, halo, null, { lw: u * 0.12, ink: '#f5c400', id: 92 });
    g.restore();
  }

  /** The wound-up tool pulled back from the pointer, in a ring that fills up. */
  drawCharge(level, now) {
    const { g, u } = this;
    const full = level >= 1;
    const r = u * 1.5;
    const jig = this.calm?.matches ? 0 : level * u * 0.08;
    g.save();
    g.translate(this.pointer.x, this.pointer.y);
    g.lineCap = 'round';
    for (const [w, ink, to] of [[0.3, 'rgba(38,34,31,0.35)', 1], [0.2, full ? '#ff4b3e' : '#ffd84a', level]]) {
      g.strokeStyle = ink;
      g.lineWidth = u * w;
      g.beginPath();
      g.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * to);
      g.stroke();
    }
    g.translate(u * (0.6 + level * 0.8) + Math.sin(now / 17) * jig, u * (1 + level) + Math.cos(now / 13) * jig);
    g.scale(1 + level * 0.5, 1 + level * 0.5);
    if (this.press.tool === 'punch' || this.press.tool === 'kick') g.rotate(-2.2);
    drawToolIcon(g, this.press.tool, u * 0.6);
    g.restore();
  }

  drawAnim(a) {
    const { g } = this;
    const out = a.t < a.dur;
    const k = out ? easeOut(a.t / a.dur) : 1 - (a.t - a.dur) / a.back;
    const x = a.from.x + (a.to.x - a.from.x) * k;
    const y = a.from.y + (a.to.y - a.from.y) * k;
    const ang = Math.atan2(a.to.y - a.from.y, a.to.x - a.from.x);
    g.save();
    if (a.tool === 'punch' || a.tool === 'kick') {
      // arm / leg coming from off-screen
      const limb = new Path2D();
      limb.moveTo(a.from.x, a.from.y); limb.lineTo(x, y);
      crayon(g, limb, null, { lw: a.size * 0.62, ink: INK, id: 95 });
      g.lineCap = 'round';
      g.strokeStyle = a.tool === 'kick' ? '#2c3e8f' : '#f2c29b';
      g.lineWidth = a.size * 0.46; g.stroke(limb);
    }
    g.translate(x, y);
    if (a.tool === 'bonk') { g.rotate(-Math.PI / 2 + (out ? -0.9 * (1 - k) : 0)); drawHammer(g, a.size); }
    else if (a.tool === 'lamp') { g.rotate(ang - Math.PI / 2 + (out ? (1 - k) * -1.4 : 0)); g.translate(a.size * 1.1, 0); drawLamp(g, a.size); }
    else if (a.tool === 'kick') { g.rotate(ang); drawShoe(g, a.size); }
    else if (a.tool === 'slap') { g.scale(a.to.x < a.from.x ? -1 : 1, 1); g.rotate(1.1 + (out ? -1.2 * (1 - k) : 0)); drawHand(g, a.size); }
    else { g.rotate(ang); drawGlove(g, a.size); }
    g.restore();
  }

  drawFx(f) {
    const { g } = this;
    const t = f.life / f.max;
    g.save();
    g.translate(f.x, f.y);
    g.rotate(f.rot || 0);
    g.globalAlpha = t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.3) : 1;
    if (f.type === 'pow') {
      const sc = t < 0.2 ? 0.4 + (t / 0.2) * 0.8 : 1.2 - (t - 0.2) * 0.3;
      g.scale(sc, sc);
      drawBurst(g, f.size, '#ffe14d', 100);
      drawBurst(g, f.size * 0.72, '#ff8a3d', 120);
      handText(g, f.text, f.size * 0.4, INK);
    } else if (f.type === 'text') {
      const sc = f.pop ? (t < 0.15 ? 0.3 + (t / 0.15) * 0.9 : 1.2 - Math.min(0.2, (t - 0.15) * 0.5)) : 1;
      g.scale(sc, sc);
      handText(g, f.text, f.size || 40, f.color || INK);
    } else if (f.type === 'emoji') {
      const r = f.size / 2;
      if (f.text === 'star') crayon(g, starPath(0, 0, r, 140), '#ffd84a', { lw: 2, id: 140 });
      else if (f.text === 'drop') {
        const d = new Path2D();
        d.moveTo(0, -r); d.quadraticCurveTo(r * 0.8, r * 0.2, 0, r * 0.7); d.quadraticCurveTo(-r * 0.8, r * 0.2, 0, -r); d.closePath();
        crayon(g, d, '#7cc4f0', { lw: 2, id: 141 });
      } else crayon(g, blob(0, 0, r, r * 0.8, 142, 0.15), '#e6e6e6', { lw: 2, ink: '#999', id: 142 });
    }
    g.restore();
  }

  drawGlow(f) {
    const { g } = this;
    const t = f.life / f.max;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = (1 - t) * 0.8;
    const grad = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size);
    grad.addColorStop(0, 'rgba(255,230,170,1)');
    grad.addColorStop(0.4, 'rgba(255,190,110,0.5)');
    grad.addColorStop(1, 'rgba(255,170,80,0)');
    g.fillStyle = grad;
    g.fillRect(f.x - f.size, f.y - f.size, f.size * 2, f.size * 2);
    g.restore();
  }

  // ---------- test / debug helpers ----------
  partScreenPos(name) {
    const b = this.parts?.[name];
    return b ? { x: b.position.x, y: b.position.y } : null;
  }
}
