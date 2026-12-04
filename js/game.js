// The arena: Matter.js ragdoll, input, hit effects, K.O. -> soul -> heaven respawn.

import { TOOLS, createState, applyHit, impactDamage, respawn as respawnState, crossedMilestones } from './game-logic.js';
import { layout, drawPart, drawHeadBack, drawHeadFront, drawTorsoBack, drawWings } from './bodies.js';
import { paintBackground } from './backgrounds.js';
import { FACE_W, FACE_H } from './face.js';
import * as audio from './audio.js';

const { Engine, Bodies, Body, Composite, Constraint, Events, Query } = window.Matter;

const STEP = 1000 / 60;
const POW_WORDS = { punch: ['POW!', 'WHAM!', 'BAM!', 'OOF!'], kick: ['KAPOW!', 'BOOT!', 'YEET!'], slap: ['SLAP!', 'THWACK!', 'DÉP!'], bonk: ['BONK!', 'BONK!', 'HORNY JAIL!'] };
const CRIT_CAPTIONS = ['EMOTIONAL DAMAGE', 'CRITICAL HIT', "IT'S OVER 9000", 'FATALITY (FRIENDLY)', 'SHEESH'];
const SPLAT_WORDS = ['SPLAT!', 'WALL SLAM!', "FLOOR'D", 'THUD!'];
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
  const c = document.createElement('canvas');
  c.width = FACE_W; c.height = FACE_H;
  const g = c.getContext('2d');
  g.drawImage(face, 0, 0);
  try {
    const img = g.getImageData(0, 0, FACE_W, FACE_H);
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
    place(p, () => drawPart(g, p.spec, o.skin, o.tone, u));
  }
}

function drawHead(g, spec, o) {
  const u = o.u;
  const fw = 2.35 * u, fh = fw * (FACE_H / FACE_W);
  drawHeadBack(g, o.skin, spec.r, u);
  const sq = o.squish || { sx: 1, sy: 1 };
  g.save();
  g.scale(sq.sx, sq.sy);
  g.drawImage(o.face, -fw / 2, -fh / 2, fw, fh);
  if (o.hitFlash > 0) {
    g.fillStyle = `rgba(255,40,40,${o.hitFlash * 0.35})`;
    g.beginPath(); g.ellipse(0, 0, fw / 2, fh / 2, 0, 0, Math.PI * 2); g.fill();
  }
  g.lineWidth = Math.max(2, u * 0.09);
  g.strokeStyle = '#111';
  g.beginPath(); g.ellipse(0, 0, fw / 2, fh / 2, 0, 0, Math.PI * 2); g.stroke();
  for (const b of o.bandaids || []) drawBandaid(g, b.x * fw, b.y * fh, u * 0.75, b.rot);
  for (const b of o.bumps || []) {
    g.fillStyle = '#ff8a80';
    g.beginPath(); g.arc(b.x * fw, -fh * 0.47, u * 0.32 * b.s, Math.PI, 0); g.fill();
    g.lineWidth = Math.max(2, u * 0.06); g.stroke();
  }
  drawHeadFront(g, o.skin, fw, fh, u);
  g.restore();
  if (o.halo > 0) {
    g.globalAlpha = o.halo;
    g.lineWidth = u * 0.14;
    g.strokeStyle = '#ffd54f';
    g.shadowColor = '#fff59d'; g.shadowBlur = 16;
    g.beginPath(); g.ellipse(0, -fh * 0.62, fw * 0.32, fw * 0.09, 0, 0, Math.PI * 2); g.stroke();
    g.shadowBlur = 0; g.globalAlpha = 1;
  }
  if (o.dizzy) {
    const t = performance.now() / 300;
    g.font = `${u * 0.5}px serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      const a = t + (i * Math.PI * 2) / 3;
      g.fillText('⭐', Math.cos(a) * fw * 0.55, -fh * 0.5 + Math.sin(a) * fh * 0.1);
    }
  }
}

function drawBandaid(g, x, y, s, rot) {
  g.save();
  g.translate(x, y); g.rotate(rot);
  g.fillStyle = '#f5c99b';
  g.strokeStyle = '#8d6e63';
  g.lineWidth = Math.max(1.5, s * 0.06);
  g.beginPath(); g.roundRect ? g.roundRect(-s / 2, -s / 6, s, s / 3, s / 6) : g.rect(-s / 2, -s / 6, s, s / 3);
  g.fill(); g.stroke();
  g.fillStyle = '#e0a979';
  g.fillRect(-s / 7, -s / 7, (s * 2) / 7, (s * 2) / 7);
  g.restore();
}

// ---- Tools drawn in local space, pointing along +x ----
function drawGlove(g, s) {
  g.lineWidth = Math.max(2, s * 0.07); g.strokeStyle = '#111'; g.lineJoin = 'round';
  g.fillStyle = '#fff'; g.fillRect(-s * 0.95, -s * 0.28, s * 0.35, s * 0.56); g.strokeRect(-s * 0.95, -s * 0.28, s * 0.35, s * 0.56);
  g.fillStyle = '#e53935';
  g.beginPath(); g.roundRect ? g.roundRect(-s * 0.6, -s * 0.42, s * 1.05, s * 0.84, s * 0.38) : g.rect(-s * 0.6, -s * 0.42, s * 1.05, s * 0.84); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(-s * 0.05, -s * 0.42, s * 0.3, s * 0.16, -0.2, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(s * 0.1, -s * 0.12, s * 0.18, s * 0.08, -0.3, 0, Math.PI * 2); g.fill();
}

function drawShoe(g, s) {
  g.lineWidth = Math.max(2, s * 0.07); g.strokeStyle = '#111';
  g.fillStyle = '#1565c0'; g.fillRect(-s * 1.6, -s * 0.25, s * 1.3, s * 0.5); g.strokeRect(-s * 1.6, -s * 0.25, s * 1.3, s * 0.5);
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, s * 0.12, s * 0.62, s * 0.3, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#ff1744'; g.beginPath(); g.ellipse(-s * 0.05, -s * 0.05, s * 0.55, s * 0.33, 0, 0, Math.PI * 2); g.fill(); g.stroke();
}

function drawFlipFlop(g, s) {
  g.lineWidth = Math.max(2, s * 0.07); g.strokeStyle = '#111';
  g.fillStyle = '#1e88e5';
  g.beginPath(); g.ellipse(0, 0, s * 0.8, s * 0.36, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) { g.beginPath(); g.arc(i * s * 0.18, j * s * 0.14, s * 0.04, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = '#fff'; g.lineWidth = s * 0.1;
  g.beginPath(); g.moveTo(s * 0.4, 0); g.lineTo(-s * 0.15, -s * 0.28); g.moveTo(s * 0.4, 0); g.lineTo(-s * 0.15, s * 0.28); g.stroke();
}

function drawHammer(g, s) {
  g.lineWidth = Math.max(2, s * 0.07); g.strokeStyle = '#111';
  g.fillStyle = '#ffca28'; g.fillRect(-s * 1.7, -s * 0.1, s * 1.5, s * 0.2); g.strokeRect(-s * 1.7, -s * 0.1, s * 1.5, s * 0.2);
  g.fillStyle = '#e53935';
  g.beginPath(); g.roundRect ? g.roundRect(-s * 0.3, -s * 0.6, s * 0.6, s * 1.2, s * 0.15) : g.rect(-s * 0.3, -s * 0.6, s * 0.6, s * 1.2); g.fill(); g.stroke();
  g.fillStyle = '#ffca28';
  g.fillRect(-s * 0.3, -s * 0.6, s * 0.6, s * 0.18); g.fillRect(-s * 0.3, s * 0.42, s * 0.6, s * 0.18);
}

function drawHand(g, s) {
  g.font = `${s * 1.4}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('✋', 0, 0);
}

function drawBurst(g, r, fill) {
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const rr = i % 2 ? r * 0.62 : r;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = fill; g.fill();
  g.lineWidth = Math.max(2, r * 0.06); g.strokeStyle = '#111'; g.stroke();
}

function memeText(g, text, size, fill = '#fff') {
  g.font = `${size}px Anton, Impact, "Arial Black", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = Math.max(3, size * 0.14);
  g.strokeStyle = '#000';
  g.strokeText(text, 0, 0);
  g.fillStyle = fill;
  g.fillText(text, 0, 0);
}

export class Game {
  constructor(canvas, hooks = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.hooks = hooks;
    this.engine = Engine.create({ gravity: { x: 0, y: 1.1 } });
    this.parts = null;
    this.tool = 'punch';
    this.fx = [];
    this.anims = [];
    this.shake = 0;
    this.running = false;
    this.punchSide = 1;
    this.lastImpactAt = 0;
    this.rewards = [];
    Events.on(this.engine, 'collisionStart', (ev) => this.onCollision(ev));
    this.bindInput();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
  }

  // ---------- setup ----------
  setup({ face, tone, skin, background, maxHp, rewards }) {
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
    cancelAnimationFrame(this.raf);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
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
    if (this.grab) this.grab.c.pointA = { ...this.pointer };
    this.shake = Math.max(0, this.shake - dt * 40);
    if (this.slowmoUntil && now > this.slowmoUntil) { this.engine.timing.timeScale = 1; this.slowmoUntil = 0; }
    this.updateSequence(dt, now);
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
  startKO(now) {
    this.mode = 'ko';
    this.seqStart = now;
    this.poseStrength = 0;
    this.poseResumeAt = 0;
    this.releaseGrab();
    this.engine.timing.timeScale = 0.35;
    this.slowmoUntil = now + 700;
    this.shake = 22;
    audio.play('ding');
    audio.play('sadTrombone');
    audio.say('ko', { force: true });
    this.addText('K.O.', this.W / 2, this.H * 0.32, { size: Math.min(this.W * 0.3, 160), max: 1.8, color: '#ffeb3b', pop: true });
    this.emitState();
    this.hooks.onEvent?.('ko');
  }

  updateSequence(dt, now) {
    if (this.mode === 'alive') {
      if (this.halo > 0) this.halo = Math.max(0, this.halo - dt * 0.6);
      if (this.wings > 0) this.wings = Math.max(0, this.wings - dt * 1.5);
      return;
    }
    const t = (now - this.seqStart) / 1000;
    if (this.mode === 'ko' && t > 1.9) {
      this.mode = 'soul';
      const h = this.parts.head.position;
      this.soul = { x: h.x, y: h.y, x0: h.x, t: 0 };
      audio.play('slideWhistleUp');
      this.addText('bye bye 👋', h.x, h.y - this.u * 2, { size: this.u * 0.7, max: 1.6, vy: -40 });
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
      for (let i = 0; i < 10; i++) this.addParticle('💨', tp.x + rand(-this.u, this.u), tp.y + rand(-this.u * 2, this.u), { size: this.u * rand(0.8, 1.4), vx: rand(-80, 80), vy: rand(-80, 20), max: 0.9 });
      audio.play('poof');
      this.buildRagdoll(this.W / 2, this.H * 1.1);
      this.wings = 1;
      this.halo = 1;
      this.poseStrength = 1;
      audio.play('choir');
      this.descentStart = now;
    }
    if (this.mode === 'heaven') {
      const d = (now - this.descentStart) / 1000;
      const dur = 3;
      this.beam = Math.min(1, d * 2) * (d > dur - 0.4 ? Math.max(0, 1 - (d - dur + 0.4) / 0.8) : 1);
      this.lift = this.H * 1.1 * (1 - easeOut(Math.min(1, d / dur)));
      if (d > dur) this.finishRespawn(now);
    } else if (this.beam > 0) {
      this.beam = Math.max(0, this.beam - dt * 2);
    }
  }

  finishRespawn() {
    this.mode = 'alive';
    this.lift = 0;
    this.state = respawnState(this.state);
    audio.play('boing');
    audio.say('respawn', { force: true });
    this.addText(`ROUND ${this.state.kos + 1}`, this.W / 2, this.H * 0.3, { size: Math.min(this.W * 0.16, 90), max: 1.4, pop: true });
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
      if (this.tool === 'grab') this.startGrab(this.pointer);
      else this.attack(this.pointer, this.tool);
    });
    c.addEventListener('pointermove', (e) => { this.pointer = pos(e); });
    const end = () => this.releaseGrab(true);
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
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

  attack(p, toolId) {
    const tool = TOOLS[toolId];
    const s = this.u * 0.75;
    let from;
    switch (toolId) {
      case 'kick': from = { x: p.x + rand(-40, 40), y: this.H + s * 2 }; break;
      case 'slap': this.punchSide *= -1; from = { x: p.x + this.punchSide * this.W * 0.45, y: p.y - s }; break;
      case 'bonk': from = { x: p.x + s, y: p.y - this.H * 0.45 }; break;
      default: this.punchSide *= -1; from = { x: this.W / 2 + this.punchSide * this.W * 0.55, y: this.H + s };
    }
    const target = this.partAt(p);
    audio.play('whoosh');
    this.anims.push({
      tool: toolId, from, to: p, t: 0, dur: 0.09, back: 0.16, size: s,
      onImpact: () => {
        if (!target || !this.parts || !Object.values(this.parts).includes(target)) {
          this.addText('MISS', p.x, p.y, { size: this.u * 0.5, max: 0.6, vy: -50, color: '#ccc' });
          return;
        }
        const dir = { x: p.x - from.x, y: p.y - from.y };
        const len = Math.hypot(dir.x, dir.y) || 1;
        this.impact(target, { x: dir.x / len, y: dir.y / len }, tool, p);
      },
    });
  }

  impact(part, dir, tool, p) {
    const now = performance.now();
    const spec = part.plugin.spec;
    // whole-body knockback, plus extra on the part that got hit
    const vBody = tool.force * 85;
    const vPart = tool.force * 130;
    for (const b of Object.values(this.parts)) {
      const k = b === part ? vBody + vPart : vBody;
      Body.setVelocity(b, { x: b.velocity.x + dir.x * k, y: b.velocity.y + dir.y * k });
    }
    Body.setAngularVelocity(part, part.angularVelocity + (dir.x >= 0 ? 1 : -1) * 0.15);
    if (this.mode === 'alive') { this.poseStrength = Math.min(this.poseStrength, 0.25); this.poseResumeAt = performance.now() + 350; }
    // squish
    const sq = this.squish;
    const amount = spec.kind === 'head' ? 1 : 0.4;
    if (tool.id === 'bonk') { sq.sy -= 0.5 * amount; sq.sx += 0.35 * amount; }
    else if (tool.id === 'kick') { sq.sy += 0.35 * amount; sq.sx -= 0.3 * amount; }
    else { sq.sx -= 0.45 * amount; sq.sy += 0.3 * amount; }
    this.hitFlash = 1;
    audio.play(tool.id);

    if (this.mode !== 'alive') {
      this.addPow(p, pick(POW_WORDS[tool.id] || POW_WORDS.punch), 0.7);
      return;
    }
    this.scoreHit({ base: tool.damage, part: spec.cat, p, tool, now });
    if (tool.id === 'bonk' && spec.kind === 'head' && this.bumps.length < 2) this.bumps.push({ x: rand(-0.2, 0.2), s: rand(0.8, 1.2) });
  }

  scoreHit({ base, part, p, tool, now, canCrit = true, word }) {
    const prev = this.state.score;
    const { state, result } = applyHit(this.state, { base, part, now, canCrit });
    this.state = state;
    if (!result.damage) return;
    this.damageTaken += result.damage;
    while (this.bandaids.length < 6 && this.damageTaken >= (this.bandaids.length + 1) * 18) {
      this.bandaids.push({ x: rand(-0.3, 0.3), y: rand(-0.3, 0.3), rot: rand(-1, 1) });
    }
    this.addPow(p, word || pick(POW_WORDS[tool?.id] || POW_WORDS.punch), result.crit ? 1.4 : 1);
    this.addText(`-${result.damage}`, p.x + rand(-20, 20), p.y - this.u, { size: this.u * (result.crit ? 0.8 : 0.55), max: 0.9, vy: -90, color: result.crit ? '#ff1744' : '#fff' });
    for (let i = 0; i < (result.crit ? 8 : 3); i++) {
      this.addParticle(pick(['⭐', '✨', '💫', '💦']), p.x, p.y, { size: this.u * rand(0.3, 0.6), vx: rand(-260, 260), vy: rand(-320, -80), g: 700, max: 0.9, vr: rand(-6, 6) });
    }
    this.shake = Math.max(this.shake, result.crit ? 18 : 6);
    if (result.crit) {
      audio.play('boom');
      audio.say('crit', { force: true });
      this.addText(pick(CRIT_CAPTIONS), this.W / 2, this.H * 0.18, { size: Math.min(this.W * 0.09, 56), max: 1.4, pop: true, color: '#fff' });
      this.engine.timing.timeScale = 0.4;
      this.slowmoUntil = now + 250;
      this.hooks.onEvent?.('crit');
    } else if (!audio.playCustomHit(0.4)) {
      audio.say('hit', { chance: 0.3 });
    }
    if (result.combo >= 3) this.hooks.onEvent?.('combo', result.combo);
    this.emitState();
    for (const m of crossedMilestones(prev, state.score, this.rewards)) this.hooks.onMilestone?.(m);
    if (result.ko) this.startKO(now);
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
    const speed = this.grab.part.speed;
    Composite.remove(this.engine.world, this.grab.c);
    this.grab = null;
    if (this.mode === 'alive') this.poseResumeAt = performance.now() + 1100;
    if (thrown && speed > 10) { audio.say('throw', { force: true }); this.addText('YEET!', this.pointer.x, this.pointer.y - 30, { size: this.u * 0.7, max: 0.8, vy: -60, pop: true }); }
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
      if (this.mode === 'alive') this.scoreHit({ base: dmg, part: part.plugin.spec.cat, p: { x: p.x, y: p.y }, now, canCrit: false, word: pick(SPLAT_WORDS) });
    }
  }

  // ---------- effects ----------
  addText(text, x, y, o = {}) { x = clamp(x, 70, this.W - 70); this.fx.push({ type: 'text', text, x, y, life: 0, max: 1, rot: rand(-0.15, 0.15), ...o }); }
  addParticle(emoji, x, y, o = {}) { this.fx.push({ type: 'emoji', text: emoji, x, y, life: 0, max: 1, rot: 0, ...o }); }
  addPow(p, word, scale) { const m = this.u * 1.1 * scale; this.fx.push({ type: 'pow', text: word, x: clamp(p.x, m, this.W - m), y: clamp(p.y, m + 80, this.H - m), life: 0, max: 0.55, rot: rand(-0.3, 0.3), size: this.u * 1.1 * scale }); }

  // ---------- render ----------
  render(now) {
    const { g, W, H, dpr } = this;
    if (!W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.save();
    if (this.shake > 0) g.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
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
        squish: this.squish, hitFlash: this.hitFlash,
        bandaids: this.bandaids, bumps: this.bumps,
        halo: this.halo || 0, wings: this.wings || 0, flap: Math.sin(now / 90) * 0.5 + 0.5,
        dizzy: this.mode === 'ko' || (this.mode === 'alive' && this.state.hp / this.state.maxHp < 0.3),
      });
    }
    if (this.soul) this.drawSoul(now);
    for (const a of this.anims) this.drawAnim(a);
    if (this.grab) { g.save(); g.translate(this.pointer.x, this.pointer.y); drawHand(g, this.u * 0.6); g.restore(); }
    for (const f of this.fx) this.drawFx(f);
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
    g.font = `${this.u * 0.5}px serif`; g.textAlign = 'center';
    const t = performance.now() / 400;
    for (let i = 0; i < 6; i++) g.fillText('✨', W / 2 + Math.sin(t + i * 1.7) * this.u * 2, ((t * 60 + i * 97) % this.floorY));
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
    g.fillStyle = 'rgba(235,245,255,0.9)';
    g.strokeStyle = '#111'; g.lineWidth = Math.max(2, u * 0.06);
    g.beginPath();
    g.moveTo(-fw * 0.55, 0);
    g.quadraticCurveTo(-fw * 0.6, fh * 0.9, -fw * 0.4, fh * 1.3);
    for (let i = 0; i < 5; i++) {
      const x = -fw * 0.4 + (fw * 0.8 * (i + 1)) / 5;
      g.quadraticCurveTo(x - fw * 0.08, fh * (1.1 + Math.sin(now / 120 + i) * 0.08), x, fh * 1.3);
    }
    g.quadraticCurveTo(fw * 0.6, fh * 0.9, fw * 0.55, 0);
    g.closePath(); g.fill(); g.stroke();
    g.drawImage(this.ghostFace, -fw / 2, -fh / 2, fw, fh);
    g.beginPath(); g.ellipse(0, 0, fw / 2, fh / 2, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = u * 0.12; g.strokeStyle = '#ffd54f';
    g.beginPath(); g.ellipse(0, -fh * 0.65, fw * 0.3, fw * 0.08, 0, 0, Math.PI * 2); g.stroke();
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
      g.strokeStyle = '#111'; g.lineCap = 'round';
      g.lineWidth = a.size * 0.62; g.beginPath(); g.moveTo(a.from.x, a.from.y); g.lineTo(x, y); g.stroke();
      g.strokeStyle = a.tool === 'kick' ? '#1565c0' : '#9e9e9e';
      g.lineWidth = a.size * 0.5; g.beginPath(); g.moveTo(a.from.x, a.from.y); g.lineTo(x, y); g.stroke();
    }
    g.translate(x, y);
    if (a.tool === 'bonk') { g.rotate(-Math.PI / 2 + (out ? -0.9 * (1 - k) : 0)); drawHammer(g, a.size); }
    else if (a.tool === 'slap') { g.rotate(ang + (out ? (1 - k) * 1.5 : 0)); drawFlipFlop(g, a.size); }
    else if (a.tool === 'kick') { g.rotate(ang); drawShoe(g, a.size); }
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
      drawBurst(g, f.size, '#ffeb3b');
      drawBurst(g, f.size * 0.75, '#ff5722');
      memeText(g, f.text, f.size * 0.42);
    } else if (f.type === 'text') {
      const sc = f.pop ? (t < 0.15 ? 0.3 + (t / 0.15) * 0.9 : 1.2 - Math.min(0.2, (t - 0.15) * 0.5)) : 1;
      g.scale(sc, sc);
      memeText(g, f.text, f.size || 40, f.color || '#fff');
    } else {
      g.font = `${f.size}px serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(f.text, 0, 0);
    }
    g.restore();
  }

  // ---------- test / debug helpers ----------
  partScreenPos(name) {
    const b = this.parts?.[name];
    return b ? { x: b.position.x, y: b.position.y } : null;
  }
}
