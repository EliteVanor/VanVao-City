// Cartoon bodies ("skins"), their proportions, and how each part is drawn.
// Drawn like a kid's crayon picture: grainy wax fills, doubled wobbly outlines.

import { crayon, wobRect, blob, scribbleLine, starPath, wob, INK } from './crayon.js?v=110';

export const SKINS = {
  hocsinh: {
    id: 'hocsinh', name: 'Học sinh', emoji: '🎒',
    torsoW: 1, armW: 1, legW: 1,
    top: '#f4f4f6', sleeve: '#f4f4f6', pants: '#2c3e8f', shoe: '#3a2a20', fullSleeve: false,
  },
  dino: {
    id: 'dino', name: 'Khủng long', emoji: '🦖',
    torsoW: 1.1, armW: 1.05, legW: 1.15,
    top: '#5cb85c', sleeve: '#5cb85c', pants: '#5cb85c', shoe: '#2e7d32', fullSleeve: true, gloves: '#5cb85c',
  },
  bale: {
    id: 'bale', name: 'Múa ba lê', emoji: '🩰',
    torsoW: 0.85, armW: 0.85, legW: 0.8,
    top: '#ff8fc8', sleeve: null, pants: null, shoe: '#ff8fc8', fullSleeve: false, hairyLegs: true,
  },
  lucsi: {
    id: 'lucsi', name: 'Lực sĩ chân gà', emoji: '💪',
    torsoW: 1.65, armW: 1.9, legW: 0.45,
    top: '#e53935', sleeve: null, pants: '#2a2a2a', shoe: '#fafafa', fullSleeve: false,
  },
  chuoi: {
    id: 'chuoi', name: 'Quả chuối', emoji: '🍌',
    torsoW: 1.25, armW: 1, legW: 1,
    top: '#ffe135', sleeve: '#ffe135', pants: '#ffe135', shoe: '#6d4c41', fullSleeve: true, gloves: '#ffe135',
  },
};

export const SKIN_ORDER = ['bale', 'hocsinh', 'dino', 'lucsi', 'chuoi']; // the default first

/** Part sizes and rest positions relative to the hip point, in pixels for unit u. */
export function layout(u, skin) {
  const headR = 1.2 * u;
  const tw = 1.7 * u * skin.torsoW;
  const th = 2.1 * u;
  const aw = 0.5 * u * skin.armW;
  const ua = 1.05 * u, la = 1.05 * u;
  const lw = 0.62 * u * skin.legW;
  const ul = 1.15 * u, ll = 1.15 * u;
  const armX = tw / 2 + aw / 2 - 0.08 * u;
  const shoulderY = -th + 0.18 * u;
  const legX = Math.max(tw * 0.25, lw * 0.6);

  const parts = [
    { name: 'torso', kind: 'torso', cat: 'torso', x: 0, y: -th / 2, w: tw, h: th, seed: 10 },
    { name: 'head', kind: 'head', cat: 'head', x: 0, y: -th - headR * 0.9, r: headR, seed: 20 },
  ];
  const joints = [{ a: 'head', b: 'torso', x: 0, y: -th }];
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    const k = s < 0 ? 0 : 50;
    parts.push(
      { name: `ua${side}`, kind: 'upperArm', cat: 'arm', side: s, x: s * armX, y: shoulderY + ua / 2, w: aw, h: ua, seed: 30 + k },
      { name: `la${side}`, kind: 'lowerArm', cat: 'arm', side: s, x: s * armX, y: shoulderY + ua + la / 2, w: aw * 0.9, h: la, seed: 40 + k },
      { name: `ul${side}`, kind: 'upperLeg', cat: 'leg', side: s, x: s * legX, y: ul / 2 - 0.1 * u, w: lw, h: ul, seed: 60 + k },
      { name: `ll${side}`, kind: 'lowerLeg', cat: 'leg', side: s, x: s * legX, y: ul - 0.1 * u + ll / 2, w: lw * 0.9, h: ll, seed: 70 + k },
    );
    joints.push(
      { a: `ua${side}`, b: 'torso', x: s * armX, y: shoulderY + aw * 0.25 },
      { a: `la${side}`, b: `ua${side}`, x: s * armX, y: shoulderY + ua },
      { a: `ul${side}`, b: 'torso', x: s * legX, y: -0.1 * u + lw * 0.1 },
      { a: `ll${side}`, b: `ul${side}`, x: s * legX, y: ul - 0.1 * u },
    );
  }
  return { parts, joints, headR, height: th + headR * 1.9 + ul + ll };
}

const lineW = (u) => Math.max(2.2, u * 0.085);

function ellipsePath(cx, cy, rx, ry, rot = 0) {
  const p = new Path2D();
  p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  return p;
}

/**
 * Draw one body part (not the head) centred at the origin, already rotated.
 * tone = skin color sampled from the face. bruises = [{x, y, level, color}] in part space (-0.5..0.5).
 */
export function drawPart(g, p, skin, tone, u, bruises) {
  const lw = lineW(u);
  const { w, h, seed } = p;
  switch (p.kind) {
    case 'torso': drawTorso(g, p, skin, tone, u, lw); break;
    case 'upperArm':
      crayon(g, wobRect(w, h, w / 2, seed), skin.sleeve || tone, { lw, id: seed });
      if (skin.id === 'lucsi') crayon(g, blob(-p.side * w * 0.15, 0, w * 0.55, h * 0.32, seed + 5), tone, { lw, id: seed + 5 });
      break;
    case 'lowerArm':
      crayon(g, wobRect(w, h, w / 2, seed), skin.fullSleeve ? skin.sleeve : tone, { lw, id: seed });
      crayon(g, blob(0, h / 2, w * 0.62, w * 0.62, seed + 3), skin.gloves || tone, { lw, id: seed + 3 });
      break;
    case 'upperLeg':
      crayon(g, wobRect(w, h, w / 2, seed), skin.pants || tone, { lw, id: seed });
      if (skin.hairyLegs) hair(g, w, h, lw, seed);
      break;
    case 'lowerLeg': {
      crayon(g, wobRect(w, h, w / 2, seed), skin.pants || tone, { lw, id: seed });
      if (skin.hairyLegs) hair(g, w, h, lw, seed);
      const sw = Math.max(w * 1.5, u * 0.75);
      crayon(g, blob(p.side * w * 0.3, h / 2 + w * 0.05, sw / 2, w * 0.42 + u * 0.06, seed + 9), skin.shoe, { lw, id: seed + 9 });
      if (skin.id === 'dino') claws(g, p.side * w * 0.3, h / 2, sw, lw, seed);
      break;
    }
  }
  if (bruises?.length) drawBodyBruises(g, w, h, bruises);
}

/** Purple-blue bruise spots on clothes or skin. */
function drawBodyBruises(g, w, h, bruises) {
  g.save();
  for (const b of bruises) {
    const r = Math.min(w, h) * (0.25 + b.level * 0.25);
    const x = b.x * w, y = b.y * h;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${b.color},${0.45 + b.level * 0.4})`);
    grad.addColorStop(1, `rgba(${b.color},0)`);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

function hair(g, w, h, lw, seed) {
  for (let i = 0; i < 6; i++) {
    const y = -h / 2 + (h * (i + 0.5)) / 6;
    const x = (i % 2 ? 1 : -1) * w * 0.18;
    scribbleLine(g, [[x, y], [x + w * 0.18, y - h * 0.06]], { lw: lw * 0.45, color: '#3b2a1f', id: seed + i });
  }
}

function claws(g, x, y, sw, lw, seed) {
  for (let i = -1; i <= 1; i++) {
    const p = new Path2D();
    p.moveTo(x + i * sw * 0.25 - 4, y + sw * 0.18);
    p.lineTo(x + i * sw * 0.25, y + sw * 0.34);
    p.lineTo(x + i * sw * 0.25 + 4, y + sw * 0.18);
    p.closePath();
    crayon(g, p, '#fff', { lw: lw * 0.5, id: seed + i + 20, grainy: false });
  }
}

function drawTorso(g, p, skin, tone, u, lw) {
  const { w, h, seed } = p;
  switch (skin.id) {
    case 'hocsinh': {
      crayon(g, wobRect(w, h, u * 0.35, seed), skin.top, { lw, id: seed });
      // collar
      const col = new Path2D();
      col.moveTo(-w * 0.3, -h / 2); col.lineTo(0, -h * 0.3); col.lineTo(w * 0.3, -h / 2);
      crayon(g, col, null, { lw: lw * 0.8, id: seed + 1 });
      // red scarf (khăn quàng đỏ)
      const sc = new Path2D();
      sc.moveTo(-w * 0.28, -h / 2 + 2); sc.quadraticCurveTo(0, -h * 0.32, w * 0.28, -h / 2 + 2);
      sc.lineTo(w * 0.05, -h * 0.28); sc.lineTo(w * 0.16, h * 0.02); sc.lineTo(w * 0.02, h * 0.0);
      sc.lineTo(-w * 0.08, -h * 0.26); sc.closePath();
      crayon(g, sc, '#e5322d', { lw: lw * 0.7, id: seed + 2 });
      // pocket and buttons
      crayon(g, wobRect(w * 0.22, h * 0.14, 3, seed + 3), null, { lw: lw * 0.5, id: seed + 3 });
      for (let i = 0; i < 3; i++) crayon(g, blob(w * 0.0, -h * 0.1 + i * h * 0.17, u * 0.05, u * 0.05, seed + 4 + i, 0.1, 6), INK, { lw: 0, id: 0, grainy: false });
      // pants waist
      crayon(g, wobRect(w * 0.98, h * 0.12, 3, seed + 8), skin.pants, { lw: lw * 0.6, id: seed + 8 });
      break;
    }
    case 'dino': {
      crayon(g, wobRect(w, h, w * 0.45, seed), skin.top, { lw, id: seed });
      crayon(g, blob(0, h * 0.08, w * 0.3, h * 0.36, seed + 1), '#c5e1a5', { lw: lw * 0.6, id: seed + 1 });
      for (let i = -2; i <= 2; i++) scribbleLine(g, [[-w * 0.22, h * (0.08 + i * 0.12)], [w * 0.22, h * (0.08 + i * 0.12)]], { lw: lw * 0.45, color: '#7cb342', id: seed + 10 + i });
      break;
    }
    case 'bale': {
      g.save(); g.translate(0, -h * 0.075);
      crayon(g, wobRect(w, h * 0.85, w * 0.35, seed), skin.top, { lw, id: seed });
      g.restore();
      const tu = new Path2D();
      const ty = h * 0.33, tr = w * 1.05;
      tu.moveTo(-tr, ty);
      for (let i = 0; i <= 12; i++) tu.lineTo(-tr + (2 * tr * i) / 12, ty + (i % 2 ? h * 0.2 : h * 0.06));
      tu.lineTo(tr * 0.6, ty - h * 0.08); tu.lineTo(-tr * 0.6, ty - h * 0.08); tu.closePath();
      crayon(g, tu, '#ffc1e3', { lw, id: seed + 1 });
      for (let i = 0; i < 4; i++) crayon(g, starPath(-tr * 0.55 + i * tr * 0.37, ty + h * 0.06, u * 0.1, seed + i), '#fff59d', { lw: lw * 0.35, id: seed + i });
      break;
    }
    case 'lucsi': {
      const ch = new Path2D();
      ch.moveTo(-w / 2, -h / 2 + u * 0.2);
      ch.quadraticCurveTo(-w / 2, -h / 2, -w * 0.35, -h / 2);
      ch.lineTo(w * 0.35, -h / 2);
      ch.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + u * 0.2);
      ch.lineTo(w * 0.24, h / 2); ch.lineTo(-w * 0.24, h / 2); ch.closePath();
      crayon(g, ch, tone, { lw, id: seed });
      const tank = new Path2D();
      tank.moveTo(-w * 0.28, -h / 2); tank.quadraticCurveTo(0, -h * 0.1, w * 0.28, -h / 2);
      tank.lineTo(w * 0.36, -h * 0.1); tank.lineTo(w * 0.24, h / 2); tank.lineTo(-w * 0.24, h / 2); tank.lineTo(-w * 0.36, -h * 0.1);
      tank.closePath();
      crayon(g, tank, skin.top, { lw, id: seed + 1 });
      // a crayon heart on the tank top instead of a slogan
      const ht = new Path2D();
      const hx = 0, hy = h * 0.12, hs = u * 0.28;
      ht.moveTo(hx, hy + hs * 0.6);
      ht.bezierCurveTo(hx - hs * 1.2, hy - hs * 0.2, hx - hs * 0.5, hy - hs, hx, hy - hs * 0.35);
      ht.bezierCurveTo(hx + hs * 0.5, hy - hs, hx + hs * 1.2, hy - hs * 0.2, hx, hy + hs * 0.6);
      crayon(g, ht, '#fff', { lw: lw * 0.5, id: seed + 2 });
      break;
    }
    case 'chuoi': {
      const b = new Path2D();
      b.moveTo(0, -h / 2 - u * 1.6);
      b.quadraticCurveTo(w * 0.85, -h * 0.2, w * 0.45, h / 2);
      b.lineTo(-w * 0.45, h / 2);
      b.quadraticCurveTo(-w * 0.85, -h * 0.2, 0, -h / 2 - u * 1.6);
      crayon(g, b, skin.top, { lw, id: seed });
      scribbleLine(g, [[w * 0.15, -h * 0.4], [w * 0.3, -h * 0.05], [w * 0.2, h * 0.45]], { lw: lw * 0.6, color: '#d4b106', id: seed + 1 });
      crayon(g, blob(0, -h / 2 - u * 1.55, u * 0.13, u * 0.13, seed + 2), '#6d4c41', { lw: lw * 0.5, id: seed + 2 });
      break;
    }
    default:
      crayon(g, wobRect(w, h, u * 0.3, seed), skin.top || tone, { lw, id: seed });
  }
}

/** Stuff behind the head (hoods). Drawn at head center, head rotation applied. */
export function drawHeadBack(g, skin, r, u) {
  const lw = lineW(u);
  if (skin.id === 'dino') {
    crayon(g, blob(0, 0, r * 1.25, r * 1.4, 200), skin.top, { lw, id: 200 });
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.85 + (i * Math.PI * 0.7) / 4;
      const x = Math.cos(a) * r * 1.25, y = Math.sin(a) * r * 1.4;
      const p = new Path2D();
      p.moveTo(x + Math.cos(a + 1.6) * r * 0.2, y + Math.sin(a + 1.6) * r * 0.2);
      p.lineTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4);
      p.lineTo(x + Math.cos(a - 1.6) * r * 0.2, y + Math.sin(a - 1.6) * r * 0.2);
      p.closePath();
      crayon(g, p, '#ff9800', { lw: lw * 0.7, id: 210 + i });
    }
  }
}

/** Stuff in front of the face (headbands, crowns). */
export function drawHeadFront(g, skin, fw, fh, u) {
  const lw = lineW(u);
  if (skin.id === 'lucsi') {
    crayon(g, wobRect(fw * 0.96, fh * 0.1, 4, 230), '#e53935', { lw: lw * 0.7, id: 230 });
  } else if (skin.id === 'bale') {
    const p = new Path2D();
    const y = -fh * 0.45, s = fw * 0.18;
    p.moveTo(-s, y); p.lineTo(-s * 1.1, y - s * 0.9); p.lineTo(-s * 0.4, y - s * 0.4); p.lineTo(0, y - s * 1.1);
    p.lineTo(s * 0.4, y - s * 0.4); p.lineTo(s * 1.1, y - s * 0.9); p.lineTo(s, y); p.closePath();
    crayon(g, p, '#ffd54f', { lw: lw * 0.6, id: 240 });
  }
}

/** Things attached behind the torso (dino tail). Torso center, torso rotation applied. */
export function drawTorsoBack(g, skin, w, h, u) {
  if (skin.id === 'dino') {
    const p = new Path2D();
    p.moveTo(w * 0.2, h * 0.2);
    p.quadraticCurveTo(w * 1.1, h * 0.35, w * 1.35, h * 0.62);
    p.quadraticCurveTo(w * 0.8, h * 0.6, w * 0.1, h * 0.48);
    p.closePath();
    crayon(g, p, skin.top, { lw: lineW(u), id: 250 });
  }
}

/** Angel wings for the heavenly respawn. */
export function drawWings(g, w, h, u, flap) {
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.rotate(-0.25 - flap * 0.5);
    const p = new Path2D();
    p.moveTo(w * 0.2, -h * 0.3);
    p.bezierCurveTo(w * 1.2, -h * 1.1, w * 2.2, -h * 0.6, w * 2.0, -h * 0.1);
    p.bezierCurveTo(w * 1.8, h * 0.05, w * 1.6, -h * 0.05, w * 1.5, h * 0.1);
    p.bezierCurveTo(w * 1.3, h * 0.2, w * 1.1, h * 0.05, w * 0.95, h * 0.2);
    p.bezierCurveTo(w * 0.7, h * 0.25, w * 0.5, h * 0.1, w * 0.2, h * 0.1);
    p.closePath();
    crayon(g, p, '#ffffff', { lw: Math.max(2, u * 0.07), id: 260 + s });
    g.restore();
  }
}

export { ellipsePath, wob };
