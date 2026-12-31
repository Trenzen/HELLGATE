// Procedural pixel textures for HELLGATE — walls, floors, ceilings, lava, glows.
import * as THREE from 'three';
import { build_murals, sheet } from './menace.js';

export function make_canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
export const rgba = (r, g, b, a = 1) => `rgba(${cl(r)},${cl(g)},${cl(b)},${a})`;

export function canvas_texture(canvas, opts = {}) {
  const { repeat = true, nearest = true, mip = true } = opts;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (nearest) {
    t.magFilter = THREE.NearestFilter;
    t.minFilter = mip ? THREE.NearestMipmapLinearFilter : THREE.NearestFilter;
    t.generateMipmaps = mip;
  } else {
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
  }
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function noise_fill(g, w, h, fn) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const c = fn(x, y);
      d[i] = cl(c[0]); d[i + 1] = cl(c[1]); d[i + 2] = cl(c[2]); d[i + 3] = c[3] === undefined ? 255 : cl(c[3]);
    }
  }
  g.putImageData(img, 0, 0);
}

function cracks(g, R, count, color = 'rgba(10,7,6,0.85)', len = 14) {
  g.fillStyle = color;
  for (let k = 0; k < count; k++) {
    let x = R() * 64, y = R() * 64;
    let ang = R() * Math.PI * 2;
    for (let i = 0; i < len; i++) {
      g.fillRect((x + 64) % 64, (y + 64) % 64, 1, 1);
      x += Math.cos(ang) * 1.4; y += Math.sin(ang) * 1.4;
      ang += (R() - 0.5) * 1.1;
    }
  }
}

// ---------------------------------------------------------------- walls

function tex_stone() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(101);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 30;
    return [68 + n, 56 + n, 49 + n * 0.9];
  });
  // four courses of rough-cut blocks
  for (let ry = 0; ry < 4; ry++) {
    const y = ry * 16;
    g.fillStyle = 'rgba(13,8,7,0.92)'; g.fillRect(0, y, 64, 2);
    g.fillStyle = 'rgba(190,165,140,0.16)'; g.fillRect(0, y + 2, 64, 1);
    g.fillStyle = 'rgba(10,6,5,0.35)'; g.fillRect(0, y + 15, 64, 1);
    const off = (ry % 2) * 16 + [0, 5, 11, 3][ry];
    for (let bx = off - 32; bx < 64; bx += 32) {
      g.fillStyle = 'rgba(11,7,6,0.9)'; g.fillRect(bx, y, 2, 16);
      g.fillStyle = 'rgba(200,175,150,0.14)'; g.fillRect(bx + 2, y + 2, 1, 13);
      const tint = (R() - 0.5) * 26;
      g.fillStyle = rgba(80 + tint, 40 + tint * 0.5, 30, 0.16);
      g.fillRect(bx + 2, y + 2, 30, 13);
      // chipped corners
      if (R() < 0.6) {
        g.fillStyle = 'rgba(20,13,11,0.7)';
        g.fillRect(bx + 2 + (R() * 24 | 0), y + 13, 3, 2);
      }
    }
  }
  cracks(g, R, 6, 'rgba(10,7,6,0.8)', 12);
  // soot flecks
  for (let i = 0; i < 120; i++) {
    g.fillStyle = R() < 0.5 ? 'rgba(20,14,12,0.35)' : 'rgba(150,130,110,0.22)';
    g.fillRect(R() * 64 | 0, R() * 64 | 0, 1, 1);
  }
  return c;
}

function tex_brick() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(202);
  g.fillStyle = '#4a4038'; g.fillRect(0, 0, 64, 64);
  // mortar noise
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 22;
    return [86 + n, 74 + n, 64 + n];
  });
  const bw = 16, bh = 8;
  for (let row = 0; row < 8; row++) {
    const y = row * bh;
    const off = (row % 2) * 8;
    for (let bx = off - 16; bx < 64; bx += bw) {
      const v = R();
      const r = 112 + v * 34, gr = 44 + v * 20 + (R() - 0.5) * 10, b = 32 + v * 12;
      g.fillStyle = rgba(r, gr, b);
      g.fillRect(bx + 1, y + 1, bw - 2, bh - 2);
      // bevel highlight / shade
      g.fillStyle = rgba(r + 52, gr + 38, b + 26, 0.75);
      g.fillRect(bx + 1, y + 1, bw - 2, 1);
      g.fillRect(bx + 1, y + 1, 1, bh - 2);
      g.fillStyle = rgba(r * 0.5, gr * 0.5, b * 0.5, 0.85);
      g.fillRect(bx + 1, y + bh - 2, bw - 2, 1);
      g.fillRect(bx + bw - 2, y + 1, 1, bh - 2);
      // speckle
      for (let s = 0; s < 5; s++) {
        const sx = bx + 2 + (R() * (bw - 4) | 0), sy = y + 2 + (R() * (bh - 4) | 0);
        g.fillStyle = R() < 0.5 ? 'rgba(40,14,10,0.5)' : 'rgba(230,140,100,0.3)';
        g.fillRect(sx, sy, 1, 1);
      }
      // occasional chipped brick
      if (R() < 0.14) {
        g.fillStyle = 'rgba(30,18,14,0.85)';
        g.fillRect(bx + 3 + (R() * 8 | 0), y + 2, 4, 3);
      }
    }
  }
  // soot wash
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.18)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return c;
}

function tex_tech() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(303);
  // base steel
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 14 + Math.sin(x * 0.2) * 5;
    return [52 + n, 60 + n, 68 + n];
  });
  // border frame
  g.strokeStyle = '#1b2026'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 61, 61);
  g.strokeStyle = 'rgba(140,165,185,0.35)'; g.lineWidth = 1; g.strokeRect(4.5, 4.5, 55, 55);
  // upper vent block
  g.fillStyle = '#222a32'; g.fillRect(8, 8, 48, 20);
  g.fillStyle = 'rgba(150,175,195,0.25)'; g.fillRect(8, 8, 48, 1);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = '#0c1014'; g.fillRect(11, 11 + i * 3, 42, 2);
    g.fillStyle = 'rgba(120,150,170,0.35)'; g.fillRect(11, 13 + i * 3, 42, 1);
  }
  // amber indicator strip
  g.fillStyle = '#2a1c08'; g.fillRect(8, 32, 48, 8);
  g.fillStyle = '#0f0b05'; g.fillRect(10, 34, 44, 4);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 === 0 ? '#ffb43a' : '#ff7a1c';
    g.fillRect(12 + i * 7, 35, 5, 2);
    g.fillStyle = 'rgba(255,220,150,0.8)';
    g.fillRect(12 + i * 7 + 1, 35, 2, 1);
  }
  g.fillStyle = 'rgba(255,150,40,0.15)'; g.fillRect(8, 31, 48, 10);
  // lower panel with hazard notch
  g.fillStyle = '#2d3740'; g.fillRect(8, 44, 48, 12);
  g.fillStyle = 'rgba(160,185,200,0.25)'; g.fillRect(8, 44, 48, 1);
  g.fillStyle = '#0e1216'; g.fillRect(8, 54, 48, 2);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#c9a227'; g.fillRect(11 + i * 12, 47, 7, 3);
    g.fillStyle = '#1b1b1b'; g.fillRect(14 + i * 12, 47, 3, 3);
  }
  // bolts
  for (const [bx, by] of [[5, 5], [58, 5], [5, 58], [58, 58]]) {
    g.fillStyle = '#0c1013'; g.fillRect(bx, by, 3, 3);
    g.fillStyle = '#8fa5b5'; g.fillRect(bx, by, 1, 1);
  }
  // grime
  for (let i = 0; i < 60; i++) {
    g.fillStyle = 'rgba(10,12,14,0.35)';
    g.fillRect(R() * 64 | 0, R() * 64 | 0, 1, 1);
  }
  return c;
}

function tex_metal() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(404);
  const grad = g.createLinearGradient(0, 0, 64, 64);
  grad.addColorStop(0, '#4b545f'); grad.addColorStop(0.45, '#353d47'); grad.addColorStop(1, '#252b33');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 12;
    const base = 55 + (x + y) * 0.12;
    return [base + n, base + 8 + n, base + 16 + n, 0];
  });
  // restore base after noise? noise fill overwrote gradient; re-draw translucent gradient
  const grad2 = g.createLinearGradient(0, 0, 64, 64);
  grad2.addColorStop(0, 'rgba(255,255,255,0.10)'); grad2.addColorStop(1, 'rgba(0,0,0,0.30)');
  g.fillStyle = grad2; g.fillRect(0, 0, 64, 64);
  // plate seams
  g.fillStyle = '#12161a'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64);
  g.fillRect(0, 62, 64, 2); g.fillRect(62, 0, 2, 64);
  g.fillStyle = '#0f1317'; g.fillRect(0, 31, 64, 2);
  g.fillStyle = 'rgba(180,200,220,0.25)'; g.fillRect(0, 2, 64, 1); g.fillRect(2, 0, 1, 64);
  // rivets
  for (const [bx, by] of [[6, 7], [56, 7], [6, 38], [56, 38], [6, 54], [56, 54], [31, 7], [31, 54]]) {
    g.fillStyle = '#0d1114'; g.fillRect(bx, by, 4, 4);
    g.fillStyle = '#8998a8'; g.fillRect(bx, by, 2, 2);
    g.fillStyle = '#4e5a66'; g.fillRect(bx + 2, by + 2, 2, 2);
  }
  // diagonal scratch marks
  g.strokeStyle = 'rgba(190,205,220,0.28)'; g.lineWidth = 1;
  for (let i = 0; i < 7; i++) {
    const x = 8 + R() * 44, y = 10 + R() * 40;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5 + R() * 8, y + 2 + R() * 5); g.stroke();
  }
  // hazard strip
  g.fillStyle = '#15181c'; g.fillRect(0, 56, 64, 8);
  g.save();
  g.beginPath(); g.rect(0, 56, 64, 8); g.clip();
  g.fillStyle = '#d6a41f';
  for (let x = -16; x < 80; x += 12) {
    g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 6, 64); g.lineTo(x + 14, 56); g.lineTo(x + 8, 56); g.closePath(); g.fill();
  }
  g.restore();
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 56, 64, 1);
  // rust
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(${120 + R() * 40},70,30,${0.1 + R() * 0.2})`;
    g.fillRect(R() * 64 | 0, R() * 64 | 0, 1 + (R() * 2 | 0), 1);
  }
  return c;
}

function tex_flesh() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(505);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 26;
    const w = Math.sin(x * 0.35 + Math.sin(y * 0.15) * 2) * 10;
    return [96 + n + w, 28 + n * 0.5, 34 + n * 0.5];
  });
  // sinuous muscle fibers (tile vertically)
  for (let k = 0; k < 9; k++) {
    const x0 = k * 7 + R() * 4;
    g.strokeStyle = k % 2 ? 'rgba(190,80,86,0.55)' : 'rgba(60,12,18,0.6)';
    g.lineWidth = 1 + (k % 2);
    g.beginPath();
    for (let y = -4; y <= 68; y += 4) {
      const x = x0 + Math.sin(y * 0.22 + k * 1.7) * 3.2;
      if (y === -4) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // blisters / pustules
  for (let k = 0; k < 7; k++) {
    const x = R() * 64, y = R() * 64, r = 2 + R() * 3;
    const rg = g.createRadialGradient(x - 1, y - 1, 0, x, y, r);
    rg.addColorStop(0, 'rgba(240,150,140,0.9)'); rg.addColorStop(0.5, 'rgba(170,50,55,0.9)'); rg.addColorStop(1, 'rgba(60,10,16,0)');
    g.fillStyle = rg;
    for (const [ox, oy] of [[0, 0], [-64, 0], [64, 0], [0, -64], [0, 64]]) {
      g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill();
    }
  }
  // pale bone ribs
  for (const rx of [14, 32, 50]) {
    g.fillStyle = 'rgba(214,190,160,0.5)'; g.fillRect(rx - 2, 6, 4, 52);
    g.fillStyle = 'rgba(70,40,30,0.55)'; g.fillRect(rx + 2, 6, 1, 52);
    g.fillStyle = 'rgba(255,240,215,0.35)'; g.fillRect(rx - 2, 6, 1, 52);
    g.fillStyle = 'rgba(60,14,16,0.8)';
    for (let y = 4; y < 64; y += 16) g.fillRect(rx - 3, y, 6, 2);
  }
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4);
  return c;
}

function tex_rune() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(606);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 20;
    return [46 + n, 36 + n, 38 + n];
  });
  // carved slab seams
  g.fillStyle = 'rgba(12,8,9,0.9)'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 31, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(31, 0, 2, 64);
  g.fillStyle = 'rgba(180,150,150,0.12)'; g.fillRect(2, 2, 29, 29); g.fillRect(33, 33, 29, 29);
  // glowing cracks fed from the bottom
  const glow = (fn) => {
    g.save();
    g.shadowColor = 'rgba(255,110,25,0.95)'; g.shadowBlur = 6;
    fn('rgba(255,150,40,0.95)');
    g.restore();
    fn('rgba(255,232,170,0.95)');
  };
  glow((col) => {
    g.strokeStyle = col; g.lineWidth = 1.4;
    for (const [sx, ang0, len] of [[10, 0.9, 22], [50, 1.9, 26], [30, 2.6, 16]]) {
      let x = sx, y = 64, a = -ang0;
      g.beginPath(); g.moveTo(x, y);
      for (let i = 0; i < len; i++) {
        a += (R() - 0.5) * 0.9;
        x += Math.cos(a) * 2.4; y += Math.sin(a) * 2.4;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  });
  // carved sigils
  g.save();
  g.shadowColor = 'rgba(255,90,20,0.9)'; g.shadowBlur = 5;
  g.strokeStyle = '#ff8c2a'; g.lineWidth = 2;
  // glyph 1: trident-ish
  g.beginPath();
  g.moveTo(11, 24); g.lineTo(20, 24); g.moveTo(15.5, 24); g.lineTo(15.5, 10);
  g.moveTo(11, 10); g.lineTo(15.5, 16); g.lineTo(20, 10);
  g.stroke();
  // glyph 2: eye diamond
  g.beginPath();
  g.moveTo(41, 14); g.lineTo(50, 21); g.lineTo(41, 28); g.lineTo(32, 21); g.closePath();
  g.moveTo(36, 21); g.lineTo(46, 21);
  g.stroke();
  // glyph 3: hook
  g.beginPath();
  g.moveTo(44, 38); g.lineTo(52, 38); g.lineTo(52, 47); g.moveTo(46, 42); g.lineTo(52, 47);
  g.stroke();
  g.restore();
  cracks(g, R, 4, 'rgba(8,5,6,0.7)', 10);
  return c;
}

function tex_bone() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(7070);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 18;
    return [196 + n, 184 + n, 158 + n];
  });
  // skull niches — two rows of recessed skulls
  for (let row = 0; row < 2; row++) {
    const oy = 4 + row * 30;
    for (let i = 0; i < 3; i++) {
      const ox = 6 + i * 20 + (row % 2) * 6;
      g.fillStyle = 'rgba(30,22,16,0.85)'; g.beginPath(); g.ellipse(ox + 8, oy + 8, 8, 9, 0, 0, 7); g.fill();
      g.fillStyle = '#d8cbb0'; g.beginPath(); g.ellipse(ox + 8, oy + 7, 6, 7, 0, 0, 7); g.fill();
      g.fillStyle = '#f0e6d0'; g.beginPath(); g.ellipse(ox + 6, oy + 4, 2, 2, 0, 0, 7); g.fill();
      g.fillStyle = '#1a100c'; g.beginPath(); g.ellipse(ox + 5, oy + 7, 1.8, 2.2, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(ox + 11, oy + 7, 1.8, 2.2, 0, 0, 7); g.fill();
      g.fillStyle = '#3a2a1c'; g.fillRect(ox + 7, oy + 11, 3, 2);
      g.fillStyle = 'rgba(20,14,10,0.9)'; g.fillRect(ox + 1, oy + 16, 14, 1);
    }
  }
  // horizontal bone courses
  for (const y of [0, 28, 56]) {
    g.fillStyle = 'rgba(40,30,20,0.75)'; g.fillRect(0, y, 64, 2);
    g.fillStyle = 'rgba(255,248,230,0.35)'; g.fillRect(0, y + 2, 64, 1);
  }
  cracks(g, R, 5, 'rgba(60,45,30,0.55)', 10);
  for (let i = 0; i < 90; i++) { g.fillStyle = R() < 0.5 ? 'rgba(60,45,30,0.3)' : 'rgba(255,245,220,0.35)'; g.fillRect(R() * 64 | 0, R() * 64 | 0, 1, 1); }
  return c;
}

function tex_toxic() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(8080);
  noise_fill(g, 64, 64, (x, y) => { const n = (R() - 0.5) * 14; return [34 + n, 48 + n, 38 + n]; });
  // containment tank windows
  g.fillStyle = '#0c1410'; g.fillRect(8, 8, 48, 30);
  g.fillStyle = '#173a22'; g.fillRect(10, 10, 44, 26);
  const lg = g.createLinearGradient(0, 10, 0, 36);
  lg.addColorStop(0, 'rgba(120,255,120,0.25)'); lg.addColorStop(0.5, 'rgba(60,220,90,0.65)'); lg.addColorStop(1, 'rgba(20,120,60,0.85)');
  g.fillStyle = lg; g.fillRect(12, 16, 40, 20);
  // bubbles
  for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(200,255,170,0.6)'; g.beginPath(); g.arc(14 + R() * 36, 18 + R() * 16, 1 + R() * 2.2, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(180,255,180,0.5)'; g.fillRect(10, 10, 44, 2);
  // frame bars
  g.fillStyle = '#141c18'; g.fillRect(20, 8, 3, 30); g.fillRect(41, 8, 3, 30);
  g.fillStyle = '#3d5246'; g.fillRect(21, 9, 1, 28); g.fillRect(42, 9, 1, 28);
  // hazard chevrons
  g.fillStyle = '#10170f'; g.fillRect(8, 42, 48, 14);
  g.save(); g.beginPath(); g.rect(8, 42, 48, 14); g.clip();
  for (let x = -10; x < 70; x += 14) { g.fillStyle = '#b8d62a'; g.beginPath(); g.moveTo(x, 56); g.lineTo(x + 6, 56); g.lineTo(x + 14, 42); g.lineTo(x + 8, 42); g.closePath(); g.fill(); }
  g.restore();
  g.fillStyle = 'rgba(120,255,110,0.35)'; g.fillRect(8, 42, 48, 1);
  g.fillStyle = 'rgba(10,16,12,0.8)'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(62, 0, 2, 64);
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(140,255,130,0.22)'; g.fillRect(R() * 64 | 0, R() * 64 | 0, 1, 1); }
  return c;
}

function tex_gold() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(9090);
  const bg = g.createLinearGradient(0, 0, 64, 64);
  bg.addColorStop(0, '#6a4a16'); bg.addColorStop(0.5, '#3e2a0d'); bg.addColorStop(1, '#241708');
  g.fillStyle = bg; g.fillRect(0, 0, 64, 64);
  noise_fill(g, 64, 64, (x, y) => { const n = (R() - 0.5) * 10; return [90 + n + (Math.sin(x * 0.4) * 12), 64 + n, 22 + n * 0.5, 0]; });
  // gold frame border
  g.strokeStyle = '#2a1a08'; g.lineWidth = 4; g.strokeRect(2, 2, 60, 60);
  g.strokeStyle = '#e0b24a'; g.lineWidth = 2; g.strokeRect(5, 5, 54, 54);
  g.strokeStyle = '#fff0b0'; g.lineWidth = 1; g.strokeRect(6.5, 6.5, 51, 51);
  // relief diamond with crimson gem
  g.fillStyle = '#1a1006'; g.beginPath(); g.moveTo(32, 12); g.lineTo(52, 32); g.lineTo(32, 52); g.lineTo(12, 32); g.closePath(); g.fill();
  g.fillStyle = '#4a320e'; g.beginPath(); g.moveTo(32, 16); g.lineTo(48, 32); g.lineTo(32, 48); g.lineTo(16, 32); g.closePath(); g.fill();
  g.save(); g.shadowColor = 'rgba(255,40,30,0.9)'; g.shadowBlur = 8;
  g.fillStyle = '#a81a1a'; g.beginPath(); g.moveTo(32, 21); g.lineTo(43, 32); g.lineTo(32, 43); g.lineTo(21, 32); g.closePath(); g.fill();
  g.fillStyle = '#ff5a3a'; g.beginPath(); g.moveTo(32, 24); g.lineTo(39, 32); g.lineTo(32, 40); g.lineTo(25, 32); g.closePath(); g.fill();
  g.restore();
  g.fillStyle = 'rgba(255,230,160,0.8)'; g.fillRect(29, 25, 3, 3);
  // corner studs
  for (const [x, y] of [[9, 9], [53, 9], [9, 53], [53, 53]]) { g.fillStyle = '#2a1a08'; g.fillRect(x, y, 4, 4); g.fillStyle = '#ffe08a'; g.fillRect(x, y, 2, 2); }
  cracks(g, R, 3, 'rgba(24,14,5,0.6)', 8);
  return c;
}

function tex_obsidian() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(10101);
  noise_fill(g, 64, 64, (x, y) => { const n = (R() - 0.5) * 12 + Math.sin(x * 0.3) * 4; return [20 + n, 16 + n, 30 + n]; });
  // glossy angular facets
  for (let k = 0; k < 7; k++) {
    const x = R() * 64, y = R() * 64, w = 10 + R() * 18, h = 8 + R() * 16;
    g.fillStyle = k % 2 ? 'rgba(70,50,110,0.28)' : 'rgba(6,4,12,0.6)';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h * 0.3); g.lineTo(x + w * 0.7, y + h); g.lineTo(x - w * 0.2, y + h * 0.7); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(150,120,220,0.22)'; g.lineWidth = 1; g.stroke();
  }
  // violet glowing fissures
  const glowLine = (col, blur) => {
    g.save(); g.shadowColor = 'rgba(150,70,255,0.95)'; g.shadowBlur = blur; g.strokeStyle = col; g.lineWidth = 1.6;
    let x = 8, y = 58, a = -1.15;
    g.beginPath(); g.moveTo(x, y);
    for (let i = 0; i < 18; i++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 3; y += Math.sin(a) * 3; g.lineTo(x, y); }
    g.stroke();
    let x2 = 50, y2 = 8, a2 = 2.1;
    g.beginPath(); g.moveTo(x2, y2);
    for (let i = 0; i < 12; i++) { a2 += (R() - 0.5) * 0.8; x2 += Math.cos(a2) * 2.6; y2 += Math.sin(a2) * 2.6; g.lineTo(x2, y2); }
    g.stroke();
    g.restore();
  };
  glowLine('rgba(170,90,255,0.95)', 6);
  glowLine('rgba(235,210,255,0.95)', 0);
  g.fillStyle = 'rgba(4,2,8,0.8)'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2);
  return c;
}

// ---------------------------------------------------------------- floors & ceilings

function floor_ivory() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(7171);
  g.fillStyle = '#161310'; g.fillRect(0, 0, 64, 64);
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const x = tx * 32, y = ty * 32, dark = (tx + ty) % 2 === 0;
    const v = (R() - 0.5) * 14;
    g.fillStyle = dark ? rgba(86 + v, 78 + v, 66 + v) : rgba(178 + v, 166 + v, 140 + v);
    g.fillRect(x + 1, y + 1, 30, 30);
    g.fillStyle = dark ? 'rgba(255,240,210,0.15)' : 'rgba(255,250,235,0.4)';
    g.fillRect(x + 1, y + 1, 30, 1); g.fillRect(x + 1, y + 1, 1, 30);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 1, y + 30, 30, 1); g.fillRect(x + 30, y + 1, 1, 30);
    // hairline veining
    g.strokeStyle = dark ? 'rgba(20,16,12,0.5)' : 'rgba(110,95,72,0.4)'; g.lineWidth = 1;
    for (let k = 0; k < 2; k++) { let px = x + 4 + R() * 24, py = y + 3; g.beginPath(); g.moveTo(px, py); for (let s = 0; s < 5; s++) { px += (R() - 0.5) * 8; py += 5; g.lineTo(px, py); } g.stroke(); }
  }
  return c;
}

function floor_grate() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(7272);
  // glowing sludge below
  const gr = g.createLinearGradient(0, 0, 64, 64);
  gr.addColorStop(0, '#0c2412'); gr.addColorStop(0.5, '#1f5a22'); gr.addColorStop(1, '#0a1c10');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(150,255,120,${0.2 + R() * 0.3})`; g.beginPath(); g.arc(R() * 64, R() * 64, 2 + R() * 4, 0, 7); g.fill(); }
  // grate bars
  for (let i = 0; i < 8; i++) {
    g.fillStyle = '#1c2420'; g.fillRect(0, i * 8, 64, 3);
    g.fillStyle = 'rgba(120,150,130,0.35)'; g.fillRect(0, i * 8, 64, 1);
    g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, i * 8 + 3, 64, 1);
  }
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#161d1a'; g.fillRect(i * 16 + 6, 0, 4, 64);
    g.fillStyle = 'rgba(110,140,120,0.4)'; g.fillRect(i * 16 + 6, 0, 1, 64);
  }
  g.fillStyle = '#0e1412'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(0, 62, 64, 2); g.fillRect(62, 0, 2, 64);
  return c;
}

function floor_marble() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(7373);
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const x = tx * 32, y = ty * 32, gold = (tx + ty) % 2 === 0;
    const grad = g.createLinearGradient(x, y, x + 32, y + 32);
    if (gold) { grad.addColorStop(0, '#8a6a24'); grad.addColorStop(1, '#4a3410'); }
    else { grad.addColorStop(0, '#241a12'); grad.addColorStop(1, '#120b08'); }
    g.fillStyle = grad; g.fillRect(x, y, 32, 32);
    g.strokeStyle = gold ? '#ffe08a' : '#6a4a20'; g.lineWidth = 1; g.strokeRect(x + 2.5, y + 2.5, 27, 27);
    // inlaid star
    g.save(); g.translate(x + 16, y + 16); g.rotate(Math.PI / 4);
    g.fillStyle = gold ? 'rgba(255,240,180,0.55)' : 'rgba(255,180,80,0.5)'; g.fillRect(-5, -5, 10, 10);
    g.restore();
    for (let k = 0; k < 24; k++) { g.fillStyle = 'rgba(255,240,200,0.12)'; g.fillRect(x + R() * 30 | 0, y + R() * 30 | 0, 1, 1); }
  }
  g.fillStyle = '#0a0605'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 32, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(32, 0, 2, 64);
  return c;
}

function floor_glass() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(7474);
  noise_fill(g, 64, 64, (x, y) => { const n = (R() - 0.5) * 10; return [16 + n, 13 + n, 26 + n]; });
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const x = tx * 32, y = ty * 32;
    g.fillStyle = 'rgba(60,44,100,0.25)'; g.fillRect(x + 2, y + 2, 28, 28);
    g.strokeStyle = 'rgba(160,120,240,0.35)'; g.lineWidth = 1; g.strokeRect(x + 2.5, y + 2.5, 27, 27);
    const lx = x + 6 + R() * 14, ly = y + 6 + R() * 14;
    g.fillStyle = 'rgba(220,190,255,0.35)'; g.fillRect(lx, ly, 10, 1); g.fillRect(lx + 4, ly - 4, 1, 9);
  }
  g.fillStyle = '#05040a'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 32, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(32, 0, 2, 64);
  // violet veins
  g.strokeStyle = 'rgba(170,90,255,0.55)'; g.lineWidth = 1.2;
  for (let k = 0; k < 3; k++) { let x = R() * 64, y = R() * 64, a = R() * 6; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 9; i++) { a += (R() - 0.5) * 1.2; x += Math.cos(a) * 3; y += Math.sin(a) * 3; g.lineTo(x, y); } g.stroke(); }
  return c;
}

function ceil_ribs() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(7575);
  noise_fill(g, 64, 64, (x, y) => { const n = (R() - 0.5) * 14; return [22 + n, 16 + n, 14 + n]; });
  // arched bone ribs
  for (let k = 0; k < 3; k++) {
    const y0 = 8 + k * 22;
    g.strokeStyle = '#1a110c'; g.lineWidth = 8; g.beginPath(); g.arc(32, y0 + 34, 34, Math.PI * 1.18, Math.PI * 1.82); g.stroke();
    g.strokeStyle = '#c9bca0'; g.lineWidth = 5; g.beginPath(); g.arc(32, y0 + 34, 34, Math.PI * 1.18, Math.PI * 1.82); g.stroke();
    g.strokeStyle = 'rgba(255,248,225,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.arc(32, y0 + 33, 34, Math.PI * 1.2, Math.PI * 1.8); g.stroke();
  }
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, 64, 4);
  return c;
}

function ceil_toxic() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(7676);
  noise_fill(g, 64, 64, (x, y) => { const n = (R() - 0.5) * 10; return [22 + n, 30 + n, 26 + n]; });
  g.fillStyle = '#0c100e'; g.fillRect(0, 0, 64, 4); g.fillRect(0, 60, 64, 4); g.fillRect(0, 0, 4, 64); g.fillRect(60, 0, 4, 64);
  // pipe runs
  g.fillStyle = '#28362e'; g.fillRect(10, 14, 44, 5); g.fillRect(10, 42, 44, 5);
  g.fillStyle = 'rgba(140,200,150,0.3)'; g.fillRect(10, 14, 44, 1); g.fillRect(10, 42, 44, 1);
  // green lamps
  for (const x of [22, 42]) {
    g.save(); g.shadowColor = 'rgba(120,255,110,0.95)'; g.shadowBlur = 7; g.fillStyle = '#9dff7a'; g.fillRect(x - 3, 28, 6, 6); g.restore();
    g.fillStyle = '#1a241c'; g.fillRect(x - 5, 26, 10, 2); g.fillRect(x - 5, 34, 10, 2);
  }
  return c;
}

function ceil_star() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(7777);
  const gr = g.createLinearGradient(0, 0, 0, 64);
  gr.addColorStop(0, '#0a1028'); gr.addColorStop(0.5, '#141a3a'); gr.addColorStop(1, '#0a0c1e');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 40; i++) {
    const x = R() * 64, y = R() * 64, s = R() < 0.15 ? 2 : 1;
    g.fillStyle = R() < 0.3 ? 'rgba(255,215,120,0.95)' : 'rgba(220,230,255,0.8)';
    g.fillRect(x | 0, y | 0, s, s);
  }
  // gold vault ribs
  for (const y of [0, 31]) {
    g.fillStyle = '#2a1c08'; g.fillRect(0, y, 64, 3);
    g.fillStyle = '#c9973a'; g.fillRect(0, y + 1, 64, 1);
  }
  for (const x of [0, 31]) { g.fillStyle = '#2a1c08'; g.fillRect(x, 0, 3, 64); g.fillStyle = '#c9973a'; g.fillRect(x + 1, 0, 1, 64); }
  g.fillStyle = '#ffe08a'; g.fillRect(30, 30, 4, 4);
  return c;
}

function ceil_void() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(7878);
  noise_fill(g, 64, 64, (x, y) => { const n = (R() - 0.5) * 6; return [8 + n, 6 + n, 14 + n]; });
  // faint watching eyes / stars
  for (let i = 0; i < 5; i++) {
    const x = 8 + R() * 48, y = 8 + R() * 48;
    g.fillStyle = 'rgba(150,80,255,0.5)'; g.beginPath(); g.ellipse(x, y, 3, 1.6, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(240,220,255,0.8)'; g.fillRect(x - 1, y - 1, 1, 1);
  }
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(180,150,255,${0.15 + R() * 0.4})`; g.fillRect(R() * 64 | 0, R() * 64 | 0, 1, 1); }
  g.strokeStyle = 'rgba(90,50,160,0.35)'; g.lineWidth = 1;
  g.beginPath(); g.arc(32, 32, 22, 0, 7); g.stroke(); g.beginPath(); g.arc(32, 32, 12, 0, 7); g.stroke();
  return c;
}

function tex_lava_acid() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(1414);
  noise_fill(g, 64, 64, (x, y) => {
    const v = Math.sin(x * 0.35 + Math.sin(y * 0.2) * 2.5) * Math.cos(y * 0.32 + Math.sin(x * 0.21) * 2.5);
    const heat = Math.max(0, v), n = (R() - 0.5) * 14;
    return [18 + heat * 70 + n, 90 + heat * 150 + n, 30 + heat * 70 + n * 0.5];
  });
  for (let k = 0; k < 20; k++) {
    const x = R() * 64, y = R() * 64;
    g.fillStyle = 'rgba(8,26,10,0.75)';
    for (const [ox, oy] of [[0, 0], [-64, 0], [64, 0], [0, -64], [0, 64]]) { g.beginPath(); g.ellipse(x + ox, y + oy, 2 + R() * 4, 1.5 + R() * 2.5, R() * 3, 0, 7); g.fill(); }
  }
  for (let k = 0; k < 12; k++) {
    const x = R() * 64, y = R() * 64;
    g.fillStyle = 'rgba(210,255,170,0.85)'; g.beginPath(); g.arc(x, y, 1 + R() * 2, 0, 7); g.fill();
  }
  return c;
}

function tex_lava_plasma() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(1515);
  noise_fill(g, 64, 64, (x, y) => {
    const v = Math.sin(x * 0.32 + Math.sin(y * 0.22) * 2.5) * Math.cos(y * 0.3 + Math.sin(x * 0.19) * 2.5);
    const heat = Math.max(0, v), n = (R() - 0.5) * 12;
    return [40 + heat * 110 + n, 16 + heat * 40 + n, 90 + heat * 150 + n];
  });
  for (let k = 0; k < 22; k++) {
    const x = R() * 64, y = R() * 64;
    g.fillStyle = 'rgba(10,4,26,0.75)';
    for (const [ox, oy] of [[0, 0], [-64, 0], [64, 0], [0, -64], [0, 64]]) { g.beginPath(); g.ellipse(x + ox, y + oy, 2 + R() * 5, 1.5 + R() * 2.5, R() * 3, 0, 7); g.fill(); }
  }
  for (let k = 0; k < 10; k++) {
    const x = R() * 64, y = R() * 64;
    g.strokeStyle = 'rgba(230,210,255,0.85)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + (R() - 0.5) * 6, y - 6, x + (R() - 0.5) * 10, y - 10); g.stroke();
  }
  return c;
}

function floor_stone() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(707);
  g.fillStyle = '#15100e'; g.fillRect(0, 0, 64, 64);
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const x = tx * 32, y = ty * 32;
    const v = (R() - 0.5) * 24;
    const grad = g.createLinearGradient(x, y, x + 32, y + 32);
    grad.addColorStop(0, rgba(88 + v, 76 + v, 69 + v));
    grad.addColorStop(1, rgba(54 + v, 46 + v, 42 + v));
    g.fillStyle = grad; g.fillRect(x + 1, y + 1, 30, 30);
    // bevel
    g.fillStyle = 'rgba(200,180,160,0.18)'; g.fillRect(x + 1, y + 1, 30, 1); g.fillRect(x + 1, y + 1, 1, 30);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + 1, y + 30, 30, 1); g.fillRect(x + 30, y + 1, 1, 30);
    // grain
    for (let i = 0; i < 40; i++) {
      g.fillStyle = R() < 0.5 ? 'rgba(20,14,12,0.35)' : 'rgba(160,140,125,0.18)';
      g.fillRect(x + 2 + (R() * 28 | 0), y + 2 + (R() * 28 | 0), 1, 1);
    }
  }
  cracks(g, R, 5, 'rgba(8,6,5,0.8)', 16);
  return c;
}

function floor_metal() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(808);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 12;
    return [40 + n, 46 + n, 52 + n];
  });
  // plate seam grid 32px
  g.fillStyle = '#0e1216';
  g.fillRect(0, 0, 64, 2); g.fillRect(0, 32, 64, 2); g.fillRect(0, 0, 2, 64); g.fillRect(32, 0, 2, 64);
  g.fillStyle = 'rgba(150,175,195,0.28)'; g.fillRect(2, 2, 30, 1); g.fillRect(34, 34, 28, 1);
  // diamond tread pattern
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const ox = tx * 32, oy = ty * 32;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const px = ox + 5 + i * 7 + (j % 2) * 2, py = oy + 5 + j * 7;
      if ((i + j) % 2 === 0) {
        g.fillStyle = 'rgba(130,150,170,0.55)'; g.fillRect(px, py, 3, 1); g.fillRect(px + 1, py - 1, 1, 3);
        g.fillStyle = 'rgba(8,10,12,0.6)'; g.fillRect(px + 1, py + 1, 3, 1);
      } else {
        g.fillStyle = 'rgba(130,150,170,0.45)'; g.fillRect(px, py, 1, 3); g.fillRect(px - 1, py + 1, 3, 1);
      }
    }
  }
  // bolts
  for (const [bx, by] of [[5, 5], [27, 5], [5, 27], [27, 27], [37, 37], [59, 37], [37, 59], [59, 59]]) {
    g.fillStyle = '#0b0e11'; g.fillRect(bx, by, 2, 2);
    g.fillStyle = '#93a5b5'; g.fillRect(bx, by, 1, 1);
  }
  for (let i = 0; i < 50; i++) {
    g.fillStyle = R() < 0.5 ? 'rgba(20,16,12,0.4)' : `rgba(120,70,35,${0.15 + R() * 0.2})`;
    g.fillRect(R() * 64 | 0, R() * 64 | 0, 1, 1);
  }
  return c;
}

function floor_ash() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(909);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 30;
    return [62 + n, 46 + n, 44 + n];
  });
  // cobble / flagstone irregular cracks
  g.fillStyle = 'rgba(12,8,8,0.85)';
  for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 2);
  for (let row = 0; row < 4; row++) {
    const off = [0, 12, 24, 6][row];
    g.fillRect(off, row * 16, 2, 16); g.fillRect((off + 30) % 64, row * 16, 2, 16);
  }
  // ash drifts
  for (let i = 0; i < 260; i++) {
    const a = R();
    g.fillStyle = a < 0.55 ? `rgba(170,160,155,${0.15 + R() * 0.3})` : `rgba(25,15,14,${0.2 + R() * 0.3})`;
    g.fillRect(R() * 64 | 0, R() * 64 | 0, 1 + (R() * 2 | 0), 1);
  }
  // old blood pools
  for (let k = 0; k < 4; k++) {
    const x = R() * 64, y = R() * 64, r = 3 + R() * 5;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(110,14,14,0.75)'); rg.addColorStop(0.7, 'rgba(70,8,10,0.45)'); rg.addColorStop(1, 'rgba(50,6,8,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  return c;
}

function ceil_rock() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(1010);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 26;
    const p = Math.sin(x * 0.3 + y * 0.17) * 6;
    return [34 + n + p, 28 + n + p, 28 + n + p * 0.8];
  });
  cracks(g, R, 7, 'rgba(6,4,4,0.8)', 18);
  cracks(g, R, 4, 'rgba(90,78,72,0.35)', 10);
  return c;
}

function ceil_metal() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(1111);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 10;
    return [30 + n, 34 + n, 38 + n];
  });
  g.fillStyle = '#0d1013'; g.fillRect(0, 0, 64, 3); g.fillRect(0, 61, 64, 3); g.fillRect(0, 0, 3, 64); g.fillRect(61, 0, 3, 64);
  g.fillStyle = 'rgba(140,160,180,0.22)'; g.fillRect(3, 3, 58, 1); g.fillRect(3, 3, 1, 58);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#0b0e11'; g.fillRect(10, 10 + i * 7, 44, 2); g.fillStyle = 'rgba(110,130,150,0.25)'; g.fillRect(10, 12 + i * 7, 44, 1); }
  for (const [bx, by] of [[6, 6], [54, 6], [6, 54], [54, 54]]) { g.fillStyle = '#0b0e11'; g.fillRect(bx, by, 4, 4); g.fillStyle = '#8ea0b0'; g.fillRect(bx, by, 2, 2); }
  return c;
}

function ceil_flesh() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(1212);
  noise_fill(g, 64, 64, (x, y) => {
    const n = (R() - 0.5) * 20;
    const w = Math.sin(x * 0.25 + y * 0.3) * 8;
    return [42 + n + w, 18 + n * 0.5, 22 + n * 0.5];
  });
  for (let k = 0; k < 6; k++) {
    g.strokeStyle = k % 2 ? 'rgba(120,40,44,0.55)' : 'rgba(16,6,8,0.7)';
    g.lineWidth = 1 + (k % 2) * 1.5;
    g.beginPath();
    const y0 = k * 11 + R() * 4;
    for (let x = -4; x <= 68; x += 4) {
      const y = y0 + Math.sin(x * 0.25 + k * 2.1) * 4;
      if (x === -4) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  return c;
}

export function tex_lava() {
  const c = make_canvas(64, 64), g = c.getContext('2d'), R = rng(1313);
  noise_fill(g, 64, 64, (x, y) => {
    const v = Math.sin(x * 0.35 + Math.sin(y * 0.2) * 2.5) * Math.cos(y * 0.32 + Math.sin(x * 0.21) * 2.5);
    const heat = Math.max(0, v);
    const n = (R() - 0.5) * 14;
    return [70 + heat * 190 + n, 14 + heat * 120 + n * 0.5, 4 + heat * 20];
  });
  // dark crust islands
  for (let k = 0; k < 22; k++) {
    const x = R() * 64, y = R() * 64;
    g.fillStyle = 'rgba(30,8,6,0.7)';
    for (const [ox, oy] of [[0, 0], [-64, 0], [64, 0], [0, -64], [0, 64]]) {
      g.beginPath(); g.ellipse(x + ox, y + oy, 2 + R() * 4, 1.5 + R() * 2.5, R() * 3, 0, 7); g.fill();
    }
  }
  // hot veins
  for (let k = 0; k < 10; k++) {
    const x = R() * 64, y = R() * 64;
    g.strokeStyle = 'rgba(255,228,130,0.85)'; g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + (R() - 0.5) * 24, y + (R() - 0.5) * 24, x + (R() - 0.5) * 30, y + (R() - 0.5) * 30);
    g.stroke();
  }
  return c;
}

// ---------------------------------------------------------------- glows

export function tex_glow(inner = 'rgba(255,255,255,1)', mid = 'rgba(255,170,60,0.6)', size = 64) {
  const c = make_canvas(size, size), g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(0.35, mid);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return c;
}

// radial soft disc for sprite shadows
function tex_shadow() {
  const c = make_canvas(64, 64), g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.75)');
  gr.addColorStop(0.6, 'rgba(0,0,0,0.35)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return c;
}

// Plain stone. Two cells wide so it does not repeat like wallpaper, and there is nothing on it to look at:
// what stands in front of it is what matters. The old ornate tiles are kept for the odd panel.
const PLAIN = { // colour, block width, block height, mortar, how rough
  stone: [[92, 78, 66], 32, 16, 0.3, 16], brick: [[104, 44, 34], 16, 8, 0.32, 16], tech: [[62, 56, 60], 64, 32, 0.25, 7], metal: [[84, 78, 74], 42.667, 64, 0.22, 7],
  flesh: [[92, 30, 30], 0, 0, 0, 20], rune: [[58, 48, 48], 42.667, 21.333, 0.24, 13], bone: [[134, 122, 102], 32, 21.333, 0.34, 13], toxic: [[58, 68, 54], 64, 42.667, 0.28, 12],
  gold: [[76, 56, 36], 64, 64, 0.2, 9], obsidian: [[46, 38, 62], 0, 0, 0, 12],
};
function tex_plain(name, natural) {
  const [col, bw, bh, mortar, rough] = PLAIN[name], S = 128, c = make_canvas(S, S), g = c.getContext('2d'), R = rng(name.length * 977 + col[0] * 31 + (natural ? 7 : 0));
  // slow stains, tiling: a few waves that fit the sheet exactly
  const wv = [...Array(7)].map(() => [1 + (R() * 4 | 0), 1 + (R() * 4 | 0), R() * 6.28, R() < 0.5 ? -1 : 1]), k = Math.PI * 2 / S;
  const slow = (x, y) => wv.reduce((a, [p, q, o, s]) => a + Math.sin(x * p * k + s * y * q * k + o), 0) / 7;
  const rock = natural || !bw, cells = rock ? [...Array(26)].map(() => [R() * S, R() * S, R()]) : null, tone = new Map();
  const wrap = (a) => Math.min(Math.abs(a), S - Math.abs(a));
  noise_fill(g, S, S, (x, y) => {
    let v = 1 + slow(x, y) * 0.3, edge = 0, n = (R() - 0.5) * rough;
    if (rock) { // broken faces
      let a = 1e9, b = 1e9, q = 0; for (const [cx, cy, z] of cells) { const dx = wrap(x - cx), dy = wrap(y - cy) * 1.25, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; q = z; } else if (d < b) b = d; }
      const gap = Math.sqrt(b) - Math.sqrt(a); v *= 0.78 + q * 0.4; edge = gap < 1.5 ? 0.5 : gap < 3.2 ? 0.18 : 0;
    } else {
      const row = Math.floor(y / bh + 1e-3), ox = (row % 2) * bw / 2, bx = Math.floor(((x + ox) % S) / bw + 1e-3), id = row * 97 + bx; if (!tone.has(id)) tone.set(id, 0.82 + R() * 0.32); v *= tone.get(id);
      const u = ((x + ox) % S) - bx * bw, q = y - row * bh; edge = u < 1.5 || q < 1.5 ? 1 - mortar : 0; if (!edge && (u < 2.8 || q < 2.8)) v *= 1.22; else if (!edge && (u > bw - 2 || q > bh - 2)) v *= 0.74;
    }
    v *= 1 - edge; return [col[0] * v + n, col[1] * v + n, col[2] * v + n];
  });
  cracks(g, R, rock ? 7 : 5, 'rgba(8,5,5,0.6)', 16);
  return c;
}

// ---------------------------------------------------------------- build

export function build_textures() {
  const wall_canvases = {
    stone: tex_stone(),
    brick: tex_brick(),
    tech: tex_tech(),
    metal: tex_metal(),
    flesh: tex_flesh(),
    rune: tex_rune(),
    bone: tex_bone(),
    toxic: tex_toxic(),
    gold: tex_gold(),
    obsidian: tex_obsidian(),
  };
  const wall = {};
  for (const k of Object.keys(wall_canvases)) wall[k] = canvas_texture(wall_canvases[k]);

  const plain_canvases = {}, plain = {}, cave = {};
  for (const k of Object.keys(PLAIN)) { plain_canvases[k] = tex_plain(k, false); plain[k] = canvas_texture(plain_canvases[k]); cave[k] = canvas_texture(tex_plain(k, true)); }
  const murals = build_murals(plain_canvases, (c) => canvas_texture(c));
  const grim = (c, kind, seed) => { const t = canvas_texture(sheet(c, 4, seed, kind)); t.userData.span = 4; return t; };
  const floor = {
    stone: grim(floor_stone(), 'floor', 522),
    metal: grim(floor_metal(), 'floor', 516),
    ash: grim(floor_ash(), 'floor', 430),
    ivory: grim(floor_ivory(), 'floor', 512),
    grate: grim(floor_grate(), 'floor', 510),
    marble: grim(floor_marble(), 'floor', 553),
    glass: grim(floor_glass(), 'floor', 510),
  };
  const ceil = {
    rock: grim(ceil_rock(), 'ceil', 483),
    metal: grim(ceil_metal(), 'ceil', 519),
    flesh: grim(ceil_flesh(), 'ceil', 512),
    ribs: grim(ceil_ribs(), 'ceil', 483),
    toxic: grim(ceil_toxic(), 'ceil', 526),
    star: canvas_texture(ceil_star()),
    void: canvas_texture(ceil_void()),
  };
  const lava = canvas_texture(tex_lava());
  const lava_variants = {
    lava,
    acid: canvas_texture(tex_lava_acid()),
    plasma: canvas_texture(tex_lava_plasma()),
  };

  const glow = {
    orange: canvas_texture(tex_glow(), { repeat: false, nearest: false }),
    yellow: canvas_texture(tex_glow('rgba(255,255,240,1)', 'rgba(255,215,90,0.7)'), { repeat: false, nearest: false }),
    green: canvas_texture(tex_glow('rgba(240,255,220,1)', 'rgba(90,255,70,0.65)'), { repeat: false, nearest: false }),
    cyan: canvas_texture(tex_glow('rgba(240,255,255,1)', 'rgba(70,190,255,0.65)'), { repeat: false, nearest: false }),
    red: canvas_texture(tex_glow('rgba(255,230,220,1)', 'rgba(255,50,30,0.65)'), { repeat: false, nearest: false }),
    white: canvas_texture(tex_glow('rgba(255,255,255,1)', 'rgba(255,240,210,0.5)'), { repeat: false, nearest: false }),
    purple: canvas_texture(tex_glow('rgba(250,235,255,1)', 'rgba(180,80,255,0.65)'), { repeat: false, nearest: false }),
  };
  const shadow = canvas_texture(tex_shadow(), { repeat: false, nearest: false });
  return { wall, plain, cave, murals, floor, ceil, lava, lava_variants, glow, shadow };
}
