// Arena backdrops. Each one is painted once into an offscreen canvas per resize.

export const BACKGROUNDS = {
  sunset: { id: 'sunset', name: 'Chúc Ngày Mới 🌅' },
  classroom: { id: 'classroom', name: 'Detention 📚' },
  deepfried: { id: 'deepfried', name: 'Deep Fried 😂' },
};
export const BG_ORDER = ['sunset', 'classroom', 'deepfried'];

export function paintBackground(id, w, h, floorY) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  (PAINTERS[id] || PAINTERS.sunset)(g, w, h, floorY);
  return c;
}

function emoji(g, ch, x, y, size, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.font = `${size}px serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, 0, 0);
  g.restore();
}

const PAINTERS = {
  // Homage to the classic Vietnamese "good morning" boomer greeting card.
  sunset(g, w, h, floorY) {
    const sky = g.createLinearGradient(0, 0, 0, floorY);
    sky.addColorStop(0, '#5b6a8a');
    sky.addColorStop(0.35, '#e9a15b');
    sky.addColorStop(0.75, '#ffcf6e');
    sky.addColorStop(1, '#ff9d3c');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, floorY);
    // sun with glow
    const sx = w * 0.62, sy = floorY * 0.72;
    const glow = g.createRadialGradient(sx, sy, 0, sx, sy, h * 0.35);
    glow.addColorStop(0, 'rgba(255,255,230,1)');
    glow.addColorStop(0.08, 'rgba(255,240,180,0.9)');
    glow.addColorStop(1, 'rgba(255,200,100,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, w, floorY);
    // clouds
    g.fillStyle = 'rgba(120,80,90,0.35)';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.ellipse(((i * 0.23 + 0.05) % 1) * w, floorY * (0.18 + (i % 3) * 0.12), w * 0.18, floorY * 0.025, 0, 0, Math.PI * 2);
      g.fill();
    }
    // mountains
    g.fillStyle = '#5a3d3a';
    g.beginPath();
    g.moveTo(w * 0.45, floorY * 0.86);
    g.quadraticCurveTo(w * 0.7, floorY * 0.68, w, floorY * 0.74);
    g.lineTo(w, floorY * 0.86);
    g.fill();
    // sea
    const sea = g.createLinearGradient(0, floorY * 0.85, 0, floorY);
    sea.addColorStop(0, '#f2a04b');
    sea.addColorStop(1, '#8a4b2a');
    g.fillStyle = sea;
    g.fillRect(0, floorY * 0.85, w, floorY * 0.15);
    g.strokeStyle = 'rgba(255,240,200,0.6)';
    g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const y = floorY * (0.87 + (i % 5) * 0.025);
      const x = sx + (i - 7) * w * 0.03;
      g.beginPath(); g.moveTo(x - 15, y); g.lineTo(x + 15, y); g.stroke();
    }
    // glowing cursive title
    const fs = Math.min(w * 0.12, h * 0.1);
    g.save();
    g.font = `${fs}px Pacifico, cursive`;
    g.textAlign = 'left';
    g.shadowColor = '#fff';
    g.shadowBlur = 12;
    g.lineWidth = fs * 0.12;
    g.strokeStyle = '#fff';
    g.fillStyle = '#7cb518';
    ['Chúc', 'Ngày', 'Mới'].forEach((t, i) => {
      const x = w * 0.04 + i * fs * 0.35, y = Math.max(150, h * 0.2) + i * fs * 0.95;
      g.strokeText(t, x, y);
      g.fillText(t, x, y);
    });
    g.restore();
    // flowers + birds
    const fsz = Math.min(w, h) * 0.13;
    emoji(g, '🌹', fsz * 0.6, floorY - fsz * 0.2, fsz * 1.4, -0.2);
    emoji(g, '🌼', fsz * 1.5, floorY - fsz * 0.1, fsz, 0.1);
    emoji(g, '🌹', w - fsz * 0.7, floorY - fsz * 0.3, fsz * 1.3, 0.2);
    emoji(g, '🐦', w - fsz * 1.2, h * 0.12, fsz * 0.7, 0);
    emoji(g, '🐦', w - fsz * 0.55, h * 0.13, fsz * 0.6, 0);
    emoji(g, '🌸', w - fsz * 0.3, h * 0.05, fsz * 0.6, 0);
    emoji(g, '✨', w * 0.48, h * 0.1, fsz * 0.5, 0);
    floor(g, w, h, floorY, '#3b2a20', '#5c4033');
  },

  classroom(g, w, h, floorY) {
    g.fillStyle = '#f3e5c0';
    g.fillRect(0, 0, w, floorY);
    // chalkboard
    const bx = w * 0.08, by = h * 0.08, bw = w * 0.84, bh = floorY * 0.5;
    g.fillStyle = '#7b4a24';
    g.fillRect(bx - 12, by - 12, bw + 24, bh + 24);
    g.fillStyle = '#2f5d3a';
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    const fs = Math.max(12, Math.min(bw / 22, bh / 7));
    g.font = `${fs}px "Comic Sans MS", "Comic Neue", cursive`;
    g.textAlign = 'left';
    for (let i = 0; i < 5; i++) g.fillText('I will not punch my friends', bx + fs, by + fs * 1.4 + i * fs * 1.25);
    emoji(g, '🍎', w * 0.85, floorY * 0.65, Math.min(w, h) * 0.07);
    emoji(g, '🕐', w * 0.92, h * 0.04 + 20, Math.min(w, h) * 0.06);
    floor(g, w, h, floorY, '#9c6b3c', '#b9854f');
  },

  deepfried(g, w, h, floorY) {
    const rg = g.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, Math.max(w, h) * 0.8);
    rg.addColorStop(0, '#fff200');
    rg.addColorStop(0.35, '#ff7b00');
    rg.addColorStop(0.75, '#e00000');
    rg.addColorStop(1, '#5a0000');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
    // rays
    g.save();
    g.translate(w / 2, h * 0.4);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    for (let i = 0; i < 16; i++) {
      g.rotate(Math.PI / 8);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.max(w, h), -40); g.lineTo(Math.max(w, h), 40); g.fill();
    }
    g.restore();
    const s = Math.min(w, h) * 0.1;
    const items = ['😂', '👌', '💯', '🔥', '😂', '🅱️', '👀', '💯'];
    items.forEach((e, i) => emoji(g, e, ((i * 0.137 + 0.06) % 0.95) * w + s * 0.5, ((i * 0.29 + 0.08) % 0.6) * floorY + s, s * (0.8 + (i % 3) * 0.3), (i % 2 ? 0.3 : -0.3)));
    // jpeg noise
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 50;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
    floor(g, w, h, floorY, '#3a0d00', '#6b1a00');
  },
};

function floor(g, w, h, floorY, dark, light) {
  g.fillStyle = light;
  g.fillRect(0, floorY, w, h - floorY);
  g.fillStyle = dark;
  g.fillRect(0, floorY, w, 6);
  g.strokeStyle = 'rgba(0,0,0,0.15)';
  g.lineWidth = 2;
  for (let x = 0; x < w; x += 60) {
    g.beginPath(); g.moveTo(x, floorY + 6); g.lineTo(x - 30, h); g.stroke();
  }
}
