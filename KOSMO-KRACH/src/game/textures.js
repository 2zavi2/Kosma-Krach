import * as THREE from 'three';
import { makeRng } from './utils.js';

const cache = new Map();

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(c, { repeat = false, srgb = true, aniso = 4 } = {}) {
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  if (repeat) { tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping; }
  tex.needsUpdate = true;
  return tex;
}

export function getGlowTexture() {
  if (cache.has('glow')) return cache.get('glow');
  const c = canvas(128, 128);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = toTexture(c, { srgb: false });
  cache.set('glow', tex);
  return tex;
}

export function getParticleTexture() {
  if (cache.has('particle')) return cache.get('particle');
  const c = canvas(64, 64);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = toTexture(c, { srgb: false });
  cache.set('particle', tex);
  return tex;
}

export function getStarTexture() {
  if (cache.has('star')) return cache.get('star');
  const c = canvas(64, 64);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.42, 'rgba(190,220,255,0.35)');
  grad.addColorStop(1, 'rgba(160,200,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(32, 8); g.lineTo(32, 56); g.moveTo(8, 32); g.lineTo(56, 32); g.stroke();
  const tex = toTexture(c, { srgb: false });
  cache.set('star', tex);
  return tex;
}

export function getCloudTexture(seed = 3) {
  const key = `cloud${seed}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(256, 256);
  const g = c.getContext('2d');
  const rng = makeRng(seed * 971 + 13);
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 22; i++) {
    const x = 128 + (rng() - 0.5) * 150;
    const y = 128 + (rng() - 0.5) * 120;
    const r = 28 + rng() * 56;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.32)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const tex = toTexture(c, { srgb: false });
  cache.set(key, tex);
  return tex;
}

export function getDetailTexture() {
  if (cache.has('detail')) return cache.get('detail');
  const c = canvas(256, 256);
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  const rng = makeRng(771);
  // Layered value noise look built from random speckles for organic ground grain.
  const base = new Float32Array(256 * 256).fill(0.5);
  for (const [scale, amp] of [[4, 0.22], [10, 0.16], [24, 0.12], [64, 0.08]]) {
    const grid = new Float32Array((scale + 1) * (scale + 1));
    for (let i = 0; i < grid.length; i++) grid[i] = rng() * 2 - 1;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const gx = (x / 256) * scale, gy = (y / 256) * scale;
        const x0 = Math.floor(gx), y0 = Math.floor(gy);
        const fx = gx - x0, fy = gy - y0;
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const v00 = grid[y0 * (scale + 1) + x0], v10 = grid[y0 * (scale + 1) + x0 + 1];
        const v01 = grid[(y0 + 1) * (scale + 1) + x0], v11 = grid[(y0 + 1) * (scale + 1) + x0 + 1];
        const v = (v00 * (1 - sx) + v10 * sx) * (1 - sy) + (v01 * (1 - sx) + v11 * sx) * sy;
        base[y * 256 + x] += v * amp;
      }
    }
  }
  for (let i = 0; i < 256 * 256; i++) {
    const v = Math.max(0, Math.min(1, base[i]));
    const b = Math.round(175 + v * 80);
    img.data[i * 4] = b; img.data[i * 4 + 1] = b; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = toTexture(c, { repeat: true, srgb: true });
  tex.repeat.set(14, 14);
  cache.set('detail', tex);
  return tex;
}

export function getHazardTexture() {
  if (cache.has('hazard')) return cache.get('hazard');
  const c = canvas(256, 64);
  const g = c.getContext('2d');
  g.fillStyle = '#1c2230'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#ffc83d';
  for (let x = -64; x < 288; x += 56) {
    g.beginPath();
    g.moveTo(x, 64); g.lineTo(x + 28, 64); g.lineTo(x + 64, 0); g.lineTo(x + 36, 0); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(0, 0, 256, 5); g.fillRect(0, 59, 256, 5);
  const tex = toTexture(c, { repeat: true });
  cache.set('hazard', tex);
  return tex;
}

export function getDeckTexture(aniso = 8) {
  if (cache.has('deck')) return cache.get('deck');
  const S = 1024;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  g.fillStyle = '#1c2638';
  g.fillRect(0, 0, S, S);

  // Subtle large plate variations
  const rng = makeRng(4242);
  for (let i = 0; i < 42; i++) {
    const r = 40 + rng() * 470;
    const a0 = rng() * Math.PI * 2;
    const a1 = a0 + 0.25 + rng() * 0.5;
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, r, a0, a1);
    g.closePath();
    g.fillStyle = rng() > 0.5 ? 'rgba(70,95,130,0.10)' : 'rgba(8,12,20,0.14)';
    g.fill();
  }

  // Radial sector seams
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.strokeStyle = 'rgba(6,10,18,0.65)';
    g.lineWidth = i % 3 === 0 ? 5 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 84, cy + Math.sin(a) * 84);
    g.lineTo(cx + Math.cos(a) * 505, cy + Math.sin(a) * 505);
    g.stroke();
    g.strokeStyle = 'rgba(130,170,210,0.12)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90);
    g.lineTo(cx + Math.cos(a) * 495, cy + Math.sin(a) * 495);
    g.stroke();
  }

  // Concentric panel rings
  const rings = [90, 168, 258, 342, 428, 488];
  rings.forEach((r, i) => {
    g.strokeStyle = 'rgba(5,9,16,0.85)';
    g.lineWidth = i === rings.length - 1 ? 10 : 5;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = i % 2 === 0 ? 'rgba(86,220,255,0.55)' : 'rgba(255,200,90,0.35)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(cx, cy, r - 6, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(170,200,230,0.14)';
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx, cy, r + 5, 0, Math.PI * 2); g.stroke();
  });

  // Breaks in the inner rings to create plates
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    g.strokeStyle = '#26344c';
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 170, cy + Math.sin(a) * 170);
    g.lineTo(cx + Math.cos(a) * 490, cy + Math.sin(a) * 490);
    g.stroke();
    g.strokeStyle = 'rgba(130,165,205,0.25)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 175, cy + Math.sin(a) * 175);
    g.lineTo(cx + Math.cos(a) * 485, cy + Math.sin(a) * 485);
    g.stroke();
  }

  // Inset technical panels
  for (let i = 0; i < 48; i++) {
    const ring = i % 3;
    const r0 = [96, 180, 350][ring];
    const len = [64, 70, 64][ring];
    const a = (i / 48) * Math.PI * 2 + (i % 2 ? 0.06 : -0.03);
    g.save();
    g.translate(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.rotate(a + Math.PI / 2);
    g.fillStyle = 'rgba(10,16,26,0.38)';
    g.fillRect(-len / 2, -12, len, 22);
    g.strokeStyle = 'rgba(140,180,220,0.25)';
    g.lineWidth = 1.2;
    g.strokeRect(-len / 2, -12, len, 22);
    // tiny indicator LEDs
    for (let k = 0; k < 3; k++) {
      g.fillStyle = k === i % 3 ? 'rgba(255,205,90,0.85)' : 'rgba(90,225,255,0.75)';
      g.fillRect(-len / 2 + 6 + k * 9, -8, 4, 4);
    }
    g.restore();
  }

  // Vents / grates
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.38;
    const r = 300;
    g.save();
    g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.rotate(a + Math.PI / 2);
    g.fillStyle = 'rgba(6,10,18,0.6)';
    g.fillRect(-32, -20, 64, 40);
    g.strokeStyle = 'rgba(140,170,200,0.28)'; g.lineWidth = 1.5; g.strokeRect(-32, -20, 64, 40);
    for (let k = 0; k < 5; k++) {
      g.fillStyle = 'rgba(75,105,140,0.5)';
      g.fillRect(-25, -14 + k * 6, 50, 2.5);
    }
    g.restore();
  }

  // Bolts
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2 + 0.02;
    const r = rings[i % 5];
    g.fillStyle = 'rgba(6,10,16,0.75)';
    g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(160,190,220,0.35)';
    g.beginPath(); g.arc(cx + Math.cos(a) * r - 0.8, cy + Math.sin(a) * r - 0.8, 1.4, 0, Math.PI * 2); g.fill();
  }

  // Center medallion
  const med = g.createRadialGradient(cx, cy, 10, cx, cy, 88);
  med.addColorStop(0, '#3a4f6b');
  med.addColorStop(0.75, '#1d2a3f');
  med.addColorStop(1, '#101927');
  g.fillStyle = med;
  g.beginPath(); g.arc(cx, cy, 86, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#ffc83d'; g.lineWidth = 4;
  g.beginPath(); g.arc(cx, cy, 82, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#43d8ff'; g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, 70, 0, Math.PI * 2); g.stroke();
  // emblem: stylized orbit + star
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = 'rgba(110,235,255,0.9)'; g.lineWidth = 5;
  g.beginPath(); g.ellipse(0, 0, 52, 20, -0.45, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#ffcf4a';
  g.beginPath(); g.arc(0, 0, 18, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#162132';
  g.beginPath(); g.arc(-5, -5, 4, 0, Math.PI * 2); g.fill();
  g.restore();
  g.fillStyle = 'rgba(205,228,245,0.78)';
  g.font = '700 21px Orbitron, Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText('AURORA BASIS', cx, cy + 124);
  g.font = '600 13px Arial, sans-serif';
  g.fillStyle = 'rgba(120,220,250,0.75)';
  g.fillText('SEKTOR 7  ·  DECK 01', cx, cy + 144);

  // Subtle top-left arc labels
  g.save();
  g.translate(cx, cy);
  g.fillStyle = 'rgba(160,195,225,0.35)';
  g.font = '700 16px Arial, sans-serif';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.26;
    g.save();
    g.rotate(a + Math.PI / 2);
    g.fillText(String(i + 1).padStart(2, '0'), 0, -452);
    g.restore();
  }
  g.restore();

  // Grunge scuffs kept subtle
  for (let i = 0; i < 360; i++) {
    const x = rng() * S, y = rng() * S;
    g.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
    g.fillRect(x, y, 1 + rng() * 16, 1 + rng() * 2);
  }

  const tex = toTexture(c, { srgb: true, aniso });
  cache.set('deck', tex);
  return tex;
}

export function getPadTexture(label = 'PAD 01', accent = '#4fe3ff', aniso = 8) {
  const key = `pad_${label}_${accent}`;
  if (cache.has(key)) return cache.get(key);
  const S = 512;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  g.fillStyle = '#1a2333'; g.fillRect(0, 0, S, S);
  // hazard outer ring
  g.save();
  g.translate(cx, cy);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = i % 2 ? '#ffc83d' : '#1c2230';
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 250, (i / 40) * Math.PI * 2, ((i + 1) / 40) * Math.PI * 2);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#222f45';
  g.beginPath(); g.arc(0, 0, 222, 0, Math.PI * 2); g.fill();
  g.strokeStyle = accent; g.lineWidth = 6;
  g.beginPath(); g.arc(0, 0, 210, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(160,200,235,0.35)'; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, 178, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(160,200,235,0.22)'; g.lineWidth = 2;
  g.beginPath(); g.arc(0, 0, 124, 0, Math.PI * 2); g.stroke();
  // crosshair arms
  g.strokeStyle = accent; g.lineWidth = 7; g.globalAlpha = 0.8;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    g.beginPath(); g.moveTo(Math.cos(a) * 140, Math.sin(a) * 140); g.lineTo(Math.cos(a) * 200, Math.sin(a) * 200); g.stroke();
  }
  g.globalAlpha = 1;
  // landing chevrons
  g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 6;
  g.beginPath(); g.arc(0, 0, 92, 0.3, 1.25); g.stroke();
  g.beginPath(); g.arc(0, 0, 92, Math.PI + 0.3, Math.PI + 1.25); g.stroke();
  g.fillStyle = 'rgba(230,244,255,0.9)';
  g.font = '900 52px Orbitron, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, 0, -4);
  g.font = '700 18px Arial, sans-serif';
  g.fillStyle = accent;
  g.fillText('LANDEPLATZ · AURORA', 0, 46);
  g.restore();
  const tex = toTexture(c, { srgb: true, aniso });
  cache.set(key, tex);
  return tex;
}

export function getSignTexture(text, { width = 1024, height = 256, bg = '#081422', fg = '#e8fbff', accent = '#4fe3ff', sub = '', border = true } = {}) {
  const key = `sign_${text}_${sub}_${bg}_${accent}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(width, height);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#12253a');
  g.fillStyle = grad; g.fillRect(0, 0, width, height);
  // scanlines
  g.globalAlpha = 0.08; g.fillStyle = accent;
  for (let y = 0; y < height; y += 6) g.fillRect(0, y, width, 2);
  g.globalAlpha = 1;
  if (border) {
    g.strokeStyle = accent; g.lineWidth = 8; g.strokeRect(8, 8, width - 16, height - 16);
    g.fillStyle = accent;
    g.fillRect(8, 8, 90, 8); g.fillRect(width - 98, height - 16, 90, 8);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = accent; g.shadowBlur = 24;
  g.fillStyle = fg;
  const fs = sub ? height * 0.42 : height * 0.5;
  g.font = `900 ${fs}px Orbitron, Arial, sans-serif`;
  g.fillText(text, width / 2, sub ? height * 0.43 : height * 0.52);
  if (sub) {
    g.shadowBlur = 8;
    g.font = `700 ${height * 0.15}px Arial, sans-serif`;
    g.fillStyle = accent;
    g.fillText(sub, width / 2, height * 0.78);
  }
  const tex = toTexture(c, { srgb: true });
  cache.set(key, tex);
  return tex;
}

export function getFacadeTexture(seed = 1, tint = '#ffd27a') {
  const key = `facade_${seed}_${tint}`;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(256, 512);
  const g = c.getContext('2d');
  const rng = makeRng(seed * 53 + 7);
  g.fillStyle = '#1a2434'; g.fillRect(0, 0, 256, 512);
  // panel lines
  g.strokeStyle = 'rgba(6,10,18,0.6)'; g.lineWidth = 3;
  for (let y = 0; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  g.strokeStyle = 'rgba(120,160,200,0.14)'; g.lineWidth = 1;
  for (let y = 2; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 4; col++) {
      const x = 18 + col * 58, y = 14 + row * 64;
      const lit = rng() > 0.3;
      g.fillStyle = lit ? tint : '#101827';
      g.globalAlpha = lit ? 0.65 + rng() * 0.3 : 0.9;
      g.fillRect(x, y, 42, 30);
      g.globalAlpha = 1;
      g.strokeStyle = '#0a111d'; g.lineWidth = 3; g.strokeRect(x, y, 42, 30);
      if (lit) {
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 4, y + 4, 34, 4);
        g.fillStyle = 'rgba(10,16,26,0.45)'; g.fillRect(x + 20, y, 2, 30);
      }
    }
  }
  // vertical trims
  g.fillStyle = 'rgba(120,160,200,0.15)';
  g.fillRect(0, 0, 5, 512); g.fillRect(251, 0, 5, 512);
  const tex = toTexture(c, { srgb: true });
  cache.set(key, tex);
  return tex;
}

export function getHoloGridTexture() {
  if (cache.has('hologrid')) return cache.get('hologrid');
  const c = canvas(512, 512);
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 512);
  g.strokeStyle = 'rgba(90,225,255,0.45)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 16; i++) {
    g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i * 32); g.lineTo(512, i * 32); g.stroke();
  }
  g.strokeStyle = 'rgba(160,245,255,0.7)'; g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 509, 509);
  const tex = toTexture(c, { repeat: true, srgb: true });
  tex.repeat.set(3, 3);
  cache.set('hologrid', tex);
  return tex;
}

export function getCrystalTexture() {
  if (cache.has('crystal')) return cache.get('crystal');
  const c = canvas(128, 128);
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(140,190,255,0.55)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(64, 6); g.lineTo(112, 48); g.lineTo(92, 122); g.lineTo(36, 122); g.lineTo(16, 48); g.closePath(); g.stroke();
  g.fillStyle = 'rgba(200,230,255,0.4)';
  g.beginPath(); g.moveTo(64, 6); g.lineTo(64, 122); g.lineTo(36, 122); g.lineTo(16, 48); g.closePath(); g.fill();
  const tex = toTexture(c, { srgb: true });
  cache.set('crystal', tex);
  return tex;
}
