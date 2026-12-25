// Procedural canvas textures: everything is drawn in code, no image assets to ship or license.
// Each function documents the real-world size its canvas represents, so set .repeat from real metres.
import * as THREE from 'three';

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function toTexture(c, { color = true, repeat = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace; // bump/roughness maps must stay linear
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  return t;
}

// Deterministic random numbers, so textures look the same on every load.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Wood (or wood-effect porcelain) planks + bump map. The canvas covers 1.2 × 1.2 m; planks run along u.
// rgb: base colour of a plank. Light oak ≈ [176,146,110], walnut ≈ [96,76,60], grey-washed ≈ [150,144,136].
export function floorTextures({ rgb = [96, 76, 60], rows = 6, seed = 7 } = {}) {
  const S = 1024;
  const [c, g] = makeCanvas(S);
  const [b, bg] = makeCanvas(S);
  const r = rng(seed);
  const rh = S / rows;
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, S, S);
  for (let i = 0; i < rows; i++) {
    const off = ((i * 0.41) % 1) * S;
    for (let k = -1; k < 2; k++) {
      const x0 = off + k * S;
      const tone = 0.86 + r() * 0.22;
      g.fillStyle = `rgb(${rgb.map((v) => Math.round(v * tone)).join(',')})`;
      g.fillRect(x0, i * rh, S, rh);
      for (let n = 0; n < 70; n++) {
        const y = i * rh + r() * rh;
        const d = r() < 0.5 ? 0 : 255;
        g.strokeStyle = `rgba(${d},${d * 0.85},${d * 0.7},${0.025 + r() * 0.05})`;
        g.lineWidth = 0.6 + r() * 2.2;
        g.beginPath();
        g.moveTo(x0, y);
        const amp = 1 + r() * 5;
        const ph = r() * 6;
        for (let x = 0; x <= S; x += 32) g.lineTo(x0 + x, y + Math.sin(x / 140 + ph) * amp);
        g.stroke();
      }
      for (let n = 0; n < 2; n++) {
        const kx = x0 + r() * S;
        const ky = i * rh + rh * (0.25 + r() * 0.5);
        const gr = g.createRadialGradient(kx, ky, 0, kx, ky, 18);
        gr.addColorStop(0, 'rgba(40,28,20,0.35)');
        gr.addColorStop(1, 'rgba(40,28,20,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(kx, ky, 30, 9, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(25,18,14,0.75)';
      g.fillRect(x0 - 1, i * rh, 2, rh);
      bg.fillStyle = '#303030';
      bg.fillRect(x0 - 1.5, i * rh, 3, rh);
    }
    g.fillStyle = 'rgba(25,18,14,0.8)';
    g.fillRect(0, i * rh - 1, S, 2);
    bg.fillStyle = '#303030';
    bg.fillRect(0, i * rh - 1.5, S, 3);
  }
  return { map: toTexture(c), bump: toTexture(b, { color: false }) };
}

// Square tiles with grout. The canvas covers tile × 4 cm on each side.
export function tileTextures({ base = '#d9d6cf', grout = '#a9a59d', seed = 4 } = {}) {
  const S = 512;
  const [c, g] = makeCanvas(S);
  const [b, bg] = makeCanvas(S);
  const r = rng(seed);
  const n = 4;
  const t = S / n;
  bg.fillStyle = '#909090';
  bg.fillRect(0, 0, S, S);
  g.fillStyle = grout;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      g.fillStyle = base;
      g.globalAlpha = 0.9 + r() * 0.1;
      g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
      g.globalAlpha = 1;
      bg.fillStyle = '#3a3a3a';
      bg.fillRect(i * t, j * t, t, 2);
      bg.fillRect(i * t, j * t, 2, t);
    }
  return { map: toTexture(c), bump: toTexture(b, { color: false }) };
}

// Quilted duvet with scallop stitching. Canvas ≈ 40 cm.
export function duvetTextures(base = '#f3f2ee') {
  const S = 512;
  const [c, g] = makeCanvas(S);
  const [b, bg] = makeCanvas(S);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  bg.fillStyle = '#9a9a9a';
  bg.fillRect(0, 0, S, S);
  const R = S / 4;
  for (let row = -1; row < 9; row++) {
    for (let col = -1; col < 5; col++) {
      const cx = col * (S / 4) + (row % 2 ? S / 8 : 0) + R / 2;
      const cy = row * (S / 8);
      const gr = bg.createRadialGradient(cx, cy + R * 0.35, 4, cx, cy + R * 0.2, R * 0.75);
      gr.addColorStop(0, '#d8d8d8');
      gr.addColorStop(1, '#8a8a8a');
      bg.fillStyle = gr;
      bg.beginPath();
      bg.arc(cx, cy, R * 0.62, 0, Math.PI);
      bg.fill();
      for (const [ctx, col2, w] of [
        [g, 'rgba(120,115,105,0.22)', 2.2],
        [bg, '#404040', 3.5],
      ]) {
        ctx.strokeStyle = col2;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.62, 0, Math.PI);
        ctx.stroke();
      }
    }
  }
  return { map: toTexture(c), bump: toTexture(b, { color: false }) };
}

// Plain fabric with a faint stripe (sheets, throws).
export function stripeTexture(base = '#c9c5be', line = 'rgba(255,255,255,0.18)') {
  const [c, g] = makeCanvas(256);
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = line;
  g.lineWidth = 1.5;
  for (let x = 0; x < 256; x += 6) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 256);
    g.stroke();
  }
  return toTexture(c, { repeat: [3, 3] });
}

// Woven upholstery (sofas, armchairs, headboards). base = rgb.
export function fabricTextures(base = [112, 112, 110], seed = 3) {
  const S = 256;
  const [c, g] = makeCanvas(S);
  const [b, bg] = makeCanvas(S);
  const r = rng(seed);
  const img = g.createImageData(S, S);
  const bimg = bg.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const weave = ((x >> 1) + (y >> 1)) % 2 ? 1 : -1;
      const n = (r() - 0.5) * 16 + weave * 5;
      const i = (y * S + x) * 4;
      img.data[i] = base[0] + n;
      img.data[i + 1] = base[1] + n;
      img.data[i + 2] = base[2] + n;
      img.data[i + 3] = 255;
      const v = 128 + weave * 40 + (r() - 0.5) * 40;
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = v;
      bimg.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  bg.putImageData(bimg, 0, 0);
  return { map: toTexture(c, { repeat: [4, 4] }), bump: toTexture(b, { color: false, repeat: [4, 4] }) };
}

// Wood / melamine for furniture boards. Grain runs along v.
export function woodTexture(base = '#a99b86', seed = 11) {
  const S = 512;
  const [c, g] = makeCanvas(S);
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  for (let n = 0; n < 220; n++) {
    const x = r() * S;
    const d = r() < 0.5 ? 60 : 230;
    g.strokeStyle = `rgba(${d},${d * 0.92},${d * 0.82},${0.04 + r() * 0.08})`;
    g.lineWidth = 0.5 + r() * 2.5;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= S; y += 32) g.lineTo(x + Math.sin(y / 90 + n) * 3, y);
    g.stroke();
  }
  return toTexture(c);
}

// Roller blind slats.
export function blindTexture(base = '#3c3e40') {
  const [c, g] = makeCanvas(64, 256);
  g.fillStyle = base;
  g.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 8) {
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.fillRect(0, y, 64, 3);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, y + 7, 64, 1);
  }
  return toTexture(c, { repeat: [1, 6] });
}

// Egg-crate ventilation / AC grille: dark cells behind light bars.
export function grilleTexture({ cols = 15, rows = 5, w = 336, h = 112 } = {}) {
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = '#f3f3f1';
  g.fillRect(0, 0, w, h);
  const b = 8;
  g.fillStyle = '#3c3d3f';
  g.fillRect(b, b, w - 2 * b, h - 2 * b);
  const cw = (w - 2 * b) / cols;
  const rh = (h - 2 * b) / rows;
  g.fillStyle = '#eeeeec';
  for (let i = 0; i <= cols; i++) g.fillRect(b + i * cw - 2, b, 4, h - 2 * b);
  for (let j = 0; j <= rows; j++) {
    g.fillStyle = '#eeeeec';
    g.fillRect(b, b + j * rh - 2, w - 2 * b, 4);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(b, b + j * rh + 2, w - 2 * b, 2);
  }
  return toTexture(c);
}

// Abstract "photo" for picture frames: a landscape-ish gradient with a few blobs.
export function photoTexture(seed) {
  const [c, g] = makeCanvas(96, 96);
  const r = rng(seed * 97 + 13);
  const palettes = [
    ['#7fb2d9', '#e8eef2', '#55745a'],
    ['#2f3b4f', '#e2b38d', '#a54d3c'],
    ['#9cc6e8', '#d9c9a8', '#384a36'],
    ['#d6dfe6', '#5a6f86', '#cfb594'],
    ['#4a6fa0', '#f1d5b8', '#2c2c2c'],
  ];
  const p = palettes[Math.floor(r() * palettes.length)];
  const gr = g.createLinearGradient(0, 0, 0, 96);
  gr.addColorStop(0, p[0]);
  gr.addColorStop(0.55, p[1]);
  gr.addColorStop(1, p[2]);
  g.fillStyle = gr;
  g.fillRect(0, 0, 96, 96);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `hsla(${r() * 360},35%,${25 + r() * 40}%,0.9)`;
    g.beginPath();
    g.ellipse(10 + r() * 76, 50 + r() * 30, 4 + r() * 4, 8 + r() * 10, 0, 0, Math.PI * 2);
    g.fill();
  }
  return toTexture(c);
}

// Typographic poster: title lines + simple shapes. Swap the drawing for whatever the real poster shows.
export function posterTexture({ lines = ['POSTER'], bg = '#f7f6f2', ink = '#1a1a1a', accent = '#e0b48c', seed = 5 } = {}) {
  const W = 500;
  const H = 700;
  const [c, g] = makeCanvas(W, H);
  const r = rng(seed);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.fillStyle = accent;
  g.beginPath();
  g.arc(W * 0.62, H * 0.42, 120, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = ink;
  let x = 60;
  while (x < W - 60) {
    const w = 14 + r() * 26;
    const hh = 30 + r() * 140;
    g.fillRect(x, H * 0.62 - hh, w, hh);
    x += w;
  }
  g.fillRect(40, H * 0.62, W - 80, 3);
  g.font = '600 38px Futura, "Avenir Next", Helvetica, sans-serif';
  g.textAlign = 'center';
  lines.forEach((l, i) => g.fillText(l, W / 2, H * 0.75 + i * 46));
  return toTexture(c);
}

// Silvery glass with soft diagonal highlights, so a mirror reads as a mirror (real reflections are costly).
export function mirrorTexture() {
  const [c, g] = makeCanvas(128, 384);
  const gr = g.createLinearGradient(0, 0, 128, 384);
  gr.addColorStop(0, '#9aa4ab');
  gr.addColorStop(0.5, '#7d878e');
  gr.addColorStop(1, '#8d979e');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 384);
  g.save();
  g.translate(64, 192);
  g.rotate(-0.5);
  for (const [x, w, a] of [[-30, 26, 0.35], [14, 8, 0.25], [40, 4, 0.2]]) {
    g.fillStyle = `rgba(255,255,255,${a})`;
    g.fillRect(x, -300, w, 600);
  }
  g.restore();
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// Small label / card / book spine with text.
export function cardTexture(text, bg = '#f4f1e8', fg = '#2f8a3b') {
  const [c, g] = makeCanvas(128, 96);
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 96);
  g.fillStyle = fg;
  g.font = 'bold 34px Helvetica, sans-serif';
  g.textAlign = 'center';
  g.fillText(text, 64, 58);
  return toTexture(c);
}
