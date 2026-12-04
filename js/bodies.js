// Cartoon bodies ("skins"), their proportions, and how each part is drawn.
// Everything is drawn with thick black outlines and flat colors: MS Paint meme energy.

export const SKINS = {
  boss: {
    id: 'boss', name: 'Office Boss', emoji: '💼',
    torsoW: 1, armW: 1, legW: 1,
    top: '#23305e', sleeve: '#23305e', pants: '#3b3f4a', shoe: '#151515', fullSleeve: true,
  },
  dino: {
    id: 'dino', name: 'Dino Onesie', emoji: '🦖',
    torsoW: 1.1, armW: 1.05, legW: 1.15,
    top: '#4caf50', sleeve: '#4caf50', pants: '#4caf50', shoe: '#2e7d32', fullSleeve: true, gloves: '#4caf50',
  },
  ballerina: {
    id: 'ballerina', name: 'Ballerina', emoji: '🩰',
    torsoW: 0.85, armW: 0.85, legW: 0.8,
    top: '#ff8fc8', sleeve: null, pants: null, shoe: '#ff8fc8', fullSleeve: false, hairyLegs: true,
  },
  gymbro: {
    id: 'gymbro', name: 'Gym Bro (skips leg day)', emoji: '💪',
    torsoW: 1.65, armW: 1.9, legW: 0.45,
    top: '#e53935', sleeve: null, pants: '#1e1e1e', shoe: '#fafafa', fullSleeve: false,
  },
  banana: {
    id: 'banana', name: 'Banana Suit', emoji: '🍌',
    torsoW: 1.25, armW: 1, legW: 1,
    top: '#ffe135', sleeve: '#ffe135', pants: '#ffe135', shoe: '#6d4c41', fullSleeve: true, gloves: '#ffe135',
  },
};

export const SKIN_ORDER = ['boss', 'dino', 'ballerina', 'gymbro', 'banana'];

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
    { name: 'torso', kind: 'torso', cat: 'torso', x: 0, y: -th / 2, w: tw, h: th },
    { name: 'head', kind: 'head', cat: 'head', x: 0, y: -th - headR * 0.9, r: headR },
  ];
  const joints = [{ a: 'head', b: 'torso', x: 0, y: -th }];
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R';
    parts.push(
      { name: `ua${side}`, kind: 'upperArm', cat: 'arm', side: s, x: s * armX, y: shoulderY + ua / 2, w: aw, h: ua },
      { name: `la${side}`, kind: 'lowerArm', cat: 'arm', side: s, x: s * armX, y: shoulderY + ua + la / 2, w: aw * 0.9, h: la },
      { name: `ul${side}`, kind: 'upperLeg', cat: 'leg', side: s, x: s * legX, y: ul / 2 - 0.1 * u, w: lw, h: ul },
      { name: `ll${side}`, kind: 'lowerLeg', cat: 'leg', side: s, x: s * legX, y: ul - 0.1 * u + ll / 2, w: lw * 0.9, h: ll },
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

const INK = '#111';

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
}

function fillStroke(g, fill, lw) {
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = lw;
  g.strokeStyle = INK;
  g.stroke();
}

/**
 * Draw one body part (not the head) centred at the origin, already rotated.
 * tone = skin color sampled from the face.
 */
export function drawPart(g, p, skin, tone, u) {
  const lw = Math.max(2, u * 0.08);
  const { w, h } = p;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  switch (p.kind) {
    case 'torso': drawTorso(g, p, skin, tone, u, lw); break;
    case 'upperArm':
      rr(g, -w / 2, -h / 2, w, h, w / 2);
      fillStroke(g, skin.sleeve || tone, lw);
      if (skin.id === 'gymbro') { // bicep bulge
        g.beginPath();
        g.ellipse(-p.side * w * 0.15, 0, w * 0.55, h * 0.32, 0, 0, Math.PI * 2);
        fillStroke(g, tone, lw);
      }
      break;
    case 'lowerArm': {
      rr(g, -w / 2, -h / 2, w, h, w / 2);
      fillStroke(g, skin.fullSleeve ? skin.sleeve : tone, lw);
      g.beginPath();
      g.arc(0, h / 2, w * 0.62, 0, Math.PI * 2);
      fillStroke(g, skin.gloves || tone, lw);
      break;
    }
    case 'upperLeg':
      rr(g, -w / 2, -h / 2, w, h, w / 2);
      fillStroke(g, skin.pants || tone, lw);
      if (skin.hairyLegs) hair(g, w, h, lw);
      break;
    case 'lowerLeg': {
      rr(g, -w / 2, -h / 2, w, h, w / 2);
      fillStroke(g, skin.pants || tone, lw);
      if (skin.hairyLegs) hair(g, w, h, lw);
      // shoe, pointing outward
      const sw = Math.max(w * 1.5, u * 0.75);
      g.beginPath();
      g.ellipse(p.side * w * 0.3, h / 2 + w * 0.05, sw / 2, w * 0.42 + u * 0.06, 0, 0, Math.PI * 2);
      fillStroke(g, skin.shoe, lw);
      if (skin.id === 'dino') claws(g, p.side * w * 0.3, h / 2, sw, lw);
      break;
    }
  }
}

function hair(g, w, h, lw) {
  g.lineWidth = lw * 0.5;
  g.strokeStyle = '#3b2a1f';
  for (let i = 0; i < 6; i++) {
    const y = -h / 2 + (h * (i + 0.5)) / 6;
    const x = (i % 2 ? 1 : -1) * w * 0.18;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.18, y - h * 0.06); g.stroke();
  }
}

function claws(g, x, y, sw, lw) {
  g.fillStyle = '#fff';
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.moveTo(x + i * sw * 0.25 - 4, y + sw * 0.18);
    g.lineTo(x + i * sw * 0.25, y + sw * 0.34);
    g.lineTo(x + i * sw * 0.25 + 4, y + sw * 0.18);
    g.closePath();
    g.fill();
    g.lineWidth = lw * 0.5;
    g.stroke();
  }
}

function drawTorso(g, p, skin, tone, u, lw) {
  const { w, h } = p;
  switch (skin.id) {
    case 'boss': {
      rr(g, -w / 2, -h / 2, w, h, u * 0.35);
      fillStroke(g, skin.top, lw);
      // shirt V + tie
      g.beginPath();
      g.moveTo(-w * 0.22, -h / 2); g.lineTo(0, -h * 0.05); g.lineTo(w * 0.22, -h / 2); g.closePath();
      fillStroke(g, '#fff', lw * 0.7);
      g.beginPath();
      g.moveTo(-w * 0.07, -h / 2 + 2); g.lineTo(w * 0.07, -h / 2 + 2); g.lineTo(w * 0.1, h * 0.15);
      g.lineTo(0, h * 0.28); g.lineTo(-w * 0.1, h * 0.15); g.closePath();
      fillStroke(g, '#d32f2f', lw * 0.6);
      // buttons
      g.fillStyle = '#c9a227';
      [0.15, 0.32].forEach((y) => { g.beginPath(); g.arc(w * 0.2, h * y, u * 0.07, 0, Math.PI * 2); g.fill(); });
      // belt
      g.fillStyle = '#111'; g.fillRect(-w / 2 + lw / 2, h * 0.38, w - lw, h * 0.08);
      break;
    }
    case 'dino': {
      rr(g, -w / 2, -h / 2, w, h, w * 0.45);
      fillStroke(g, skin.top, lw);
      g.beginPath(); g.ellipse(0, h * 0.08, w * 0.3, h * 0.36, 0, 0, Math.PI * 2);
      fillStroke(g, '#c5e1a5', lw * 0.6);
      g.strokeStyle = '#8bc34a'; g.lineWidth = lw * 0.5;
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-w * 0.22, h * (0.08 + i * 0.12)); g.lineTo(w * 0.22, h * (0.08 + i * 0.12)); g.stroke(); }
      break;
    }
    case 'ballerina': {
      rr(g, -w / 2, -h / 2, w, h * 0.85, w * 0.35);
      fillStroke(g, skin.top, lw);
      // tutu
      g.beginPath();
      const ty = h * 0.33, tr = w * 1.05;
      g.moveTo(-tr, ty);
      for (let i = 0; i <= 12; i++) {
        const x = -tr + (2 * tr * i) / 12;
        g.lineTo(x, ty + (i % 2 ? h * 0.2 : h * 0.06));
      }
      g.lineTo(tr * 0.6, ty - h * 0.08);
      g.lineTo(-tr * 0.6, ty - h * 0.08);
      g.closePath();
      fillStroke(g, '#ffc1e3', lw);
      g.fillStyle = '#fff';
      for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(-tr * 0.7 + i * tr * 0.23, ty + h * 0.05, u * 0.05, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'gymbro': {
      // huge V-shaped chest
      g.beginPath();
      g.moveTo(-w / 2, -h / 2 + u * 0.2);
      g.quadraticCurveTo(-w / 2, -h / 2, -w * 0.35, -h / 2);
      g.lineTo(w * 0.35, -h / 2);
      g.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + u * 0.2);
      g.lineTo(w * 0.24, h / 2);
      g.lineTo(-w * 0.24, h / 2);
      g.closePath();
      fillStroke(g, tone, lw);
      // tank top
      g.beginPath();
      g.moveTo(-w * 0.28, -h / 2); g.quadraticCurveTo(0, -h * 0.1, w * 0.28, -h / 2);
      g.lineTo(w * 0.36, -h * 0.1); g.lineTo(w * 0.24, h / 2); g.lineTo(-w * 0.24, h / 2); g.lineTo(-w * 0.36, -h * 0.1);
      g.closePath();
      fillStroke(g, skin.top, lw);
      g.fillStyle = '#fff';
      g.font = `${Math.round(u * 0.3)}px Anton, Impact, sans-serif`;
      g.textAlign = 'center';
      g.fillText('NO PAIN', 0, h * 0.12);
      g.fillText('NO BRAIN', 0, h * 0.3);
      break;
    }
    case 'banana': {
      g.beginPath();
      g.moveTo(0, -h / 2 - u * 1.6);
      g.quadraticCurveTo(w * 0.85, -h * 0.2, w * 0.45, h / 2);
      g.lineTo(-w * 0.45, h / 2);
      g.quadraticCurveTo(-w * 0.85, -h * 0.2, 0, -h / 2 - u * 1.6);
      fillStroke(g, skin.top, lw);
      g.strokeStyle = '#d4b106'; g.lineWidth = lw * 0.6;
      g.beginPath(); g.moveTo(w * 0.15, -h * 0.4); g.quadraticCurveTo(w * 0.35, h * 0.05, w * 0.2, h * 0.45); g.stroke();
      // brown tip
      g.fillStyle = '#6d4c41';
      g.beginPath(); g.arc(0, -h / 2 - u * 1.55, u * 0.12, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#6d4c41';
      g.font = `${Math.round(u * 0.28)}px Anton, Impact, sans-serif`;
      g.textAlign = 'center';
      g.fillText('A-PEEL-ING', 0, h * 0.25);
      break;
    }
    default:
      rr(g, -w / 2, -h / 2, w, h, u * 0.3);
      fillStroke(g, skin.top || tone, lw);
  }
}

/** Stuff behind the head (hoods, tails). Drawn at head center, head rotation applied. */
export function drawHeadBack(g, skin, r, u) {
  const lw = Math.max(2, u * 0.08);
  if (skin.id === 'dino') {
    // hood with spikes
    g.beginPath();
    g.ellipse(0, 0, r * 1.25, r * 1.4, 0, 0, Math.PI * 2);
    fillStroke(g, skin.top, lw);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.85 + (i * Math.PI * 0.7) / 4;
      const x = Math.cos(a) * r * 1.25, y = Math.sin(a) * r * 1.4;
      g.beginPath();
      g.moveTo(x + Math.cos(a + 1.6) * r * 0.2, y + Math.sin(a + 1.6) * r * 0.2);
      g.lineTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4);
      g.lineTo(x + Math.cos(a - 1.6) * r * 0.2, y + Math.sin(a - 1.6) * r * 0.2);
      g.closePath();
      fillStroke(g, '#ff9800', lw * 0.7);
    }
  }
}

/** Stuff in front of the face (headbands, tiaras). */
export function drawHeadFront(g, skin, fw, fh, u) {
  const lw = Math.max(2, u * 0.08);
  if (skin.id === 'gymbro') {
    rr(g, -fw * 0.48, -fh * 0.3, fw * 0.96, fh * 0.1, 4);
    fillStroke(g, '#e53935', lw * 0.7);
  } else if (skin.id === 'ballerina') {
    g.font = `${Math.round(fw * 0.35)}px serif`;
    g.textAlign = 'center';
    g.fillText('👑', 0, -fh * 0.42);
  } else if (skin.id === 'boss') {
    // tiny sunglasses pushed up on the head
    g.fillStyle = '#111';
    g.beginPath(); g.ellipse(-fw * 0.16, -fh * 0.4, fw * 0.12, fh * 0.05, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(fw * 0.16, -fh * 0.4, fw * 0.12, fh * 0.05, 0, 0, Math.PI * 2); g.fill();
    g.lineWidth = lw * 0.6; g.strokeStyle = '#111';
    g.beginPath(); g.moveTo(-fw * 0.05, -fh * 0.4); g.lineTo(fw * 0.05, -fh * 0.4); g.stroke();
  }
}

/** Things attached behind the torso (dino tail). Torso center, torso rotation applied. */
export function drawTorsoBack(g, skin, w, h, u) {
  const lw = Math.max(2, u * 0.08);
  if (skin.id === 'dino') {
    g.beginPath();
    g.moveTo(w * 0.2, h * 0.2);
    g.quadraticCurveTo(w * 1.1, h * 0.35, w * 1.35, h * 0.62);
    g.quadraticCurveTo(w * 0.8, h * 0.6, w * 0.1, h * 0.48);
    g.closePath();
    fillStroke(g, skin.top, lw);
  }
}

/** Angel wings for the heavenly respawn. */
export function drawWings(g, w, h, u, flap) {
  const lw = Math.max(2, u * 0.07);
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.rotate(-0.25 - flap * 0.5);
    g.beginPath();
    g.moveTo(w * 0.2, -h * 0.3);
    g.bezierCurveTo(w * 1.2, -h * 1.1, w * 2.2, -h * 0.6, w * 2.0, -h * 0.1);
    g.bezierCurveTo(w * 1.8, h * 0.05, w * 1.6, -h * 0.05, w * 1.5, h * 0.1);
    g.bezierCurveTo(w * 1.3, h * 0.2, w * 1.1, h * 0.05, w * 0.95, h * 0.2);
    g.bezierCurveTo(w * 0.7, h * 0.25, w * 0.5, h * 0.1, w * 0.2, h * 0.1);
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    g.lineWidth = lw;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();
  }
}
