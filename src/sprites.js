// Pixel-art sprites: demons (frames + corpses) and pickups. Everything is drawn
// procedurally onto small canvases and rendered as crisp nearest-filtered sprites.
import * as THREE from 'three';
import { make_canvas, rng } from './textures.js';

const OUT = '#130a0a';

function r(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function ell(g, cx, cy, rx, ry, c, rot = 0) {
  g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); g.fill();
}
function oell(g, cx, cy, rx, ry, fill, ol = OUT, ow = 1.6) {
  ell(g, cx, cy, rx + ow, ry + ow, ol); ell(g, cx, cy, rx, ry, fill);
}
function poly(g, pts, c) {
  g.fillStyle = c; g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath(); g.fill();
}
function limb(g, x1, y1, x2, y2, w, c, ol = OUT, ow = 2) {
  g.lineCap = 'round';
  g.strokeStyle = ol; g.lineWidth = w + ow * 2;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  g.strokeStyle = c; g.lineWidth = w;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}
function curve(g, pts, w, c, ol = null) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (ol) {
    g.strokeStyle = ol; g.lineWidth = w + 3;
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  }
  g.strokeStyle = c; g.lineWidth = w;
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
}
function glow_ball(g, x, y, r0, cols) {
  for (let i = 0; i < cols.length; i++) {
    const rr = r0 * (1 - i / cols.length * 0.72);
    g.fillStyle = cols[i];
    g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
}
function star_flash(g, x, y, size, seed = 1) {
  const R = rng(seed);
  // radial glow
  const gr = g.createRadialGradient(x, y, 0, x, y, size);
  gr.addColorStop(0, 'rgba(255,250,220,0.95)');
  gr.addColorStop(0.4, 'rgba(255,190,70,0.8)');
  gr.addColorStop(1, 'rgba(255,90,10,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.fill();
  // spikes
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + R() * 0.5;
    const len = size * (0.55 + R() * 0.55);
    const w = 2 + R() * 2.5;
    const nx = Math.cos(a + Math.PI / 2) * w, ny = Math.sin(a + Math.PI / 2) * w;
    poly(g, [[x + Math.cos(a) * len, y + Math.sin(a) * len], [x + nx, y + ny], [x - nx, y - ny]], i % 2 ? '#ffd24a' : '#ff8a1e');
  }
  g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(x, y, size * 0.28, 0, Math.PI * 2); g.fill();
}

function sprite_tex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

// ============================================================ GRUNT (armored undead trooper)
function grunt_frame(mode) {
  const c = make_canvas(64, 80), g = c.getContext('2d');
  const sw = mode === 'walkB' ? 3 : -3;
  const bob = 0;
  // legs
  for (const side of [-1, 1]) {
    const o = side < 0 ? -sw : sw;
    const lx = side < 0 ? 20 : 35;
    r(g, lx + o, 60, 9, 17, OUT);
    r(g, lx + 1 + o, 60, 7, 15, '#39432b');
    r(g, lx + 1 + o, 60, 2, 14, '#55633c');
    r(g, lx + o - 2, 73, 13, 7, OUT);
    r(g, lx - 1 + o, 74, 11, 5, '#1a1512');
    r(g, lx - 1 + o, 74, 5, 2, '#3c3630');
    // knee pad
    r(g, lx + o, 66, 9, 4, '#6a747c'); r(g, lx + 1 + o, 66, 7, 1, '#a5b2ba');
  }
  // torso
  r(g, 17, 34, 30, 28, OUT);
  r(g, 19, 35, 26, 25, '#3b462b');
  r(g, 21, 36, 22, 22, '#4d5a35');
  // chest plate
  r(g, 22, 37, 20, 10, '#627243'); r(g, 23, 38, 18, 2, '#899b60'); r(g, 23, 45, 18, 1, '#3a4528');
  // abs plates
  r(g, 24, 49, 7, 5, '#3b462b'); r(g, 33, 49, 7, 5, '#3b462b');
  r(g, 24, 49, 7, 1, '#5d6b46'); r(g, 33, 49, 7, 1, '#5d6b46');
  // belt
  r(g, 19, 56, 26, 5, OUT); r(g, 20, 57, 24, 3, '#1f1a14'); r(g, 29, 56, 6, 5, '#c29a32'); r(g, 31, 57, 2, 3, '#6b5218');
  // shoulder pads
  oell(g, 16, 42, 8, 7.5, '#55633c'); oell(g, 48, 42, 8, 7.5, '#55633c');
  ell(g, 14, 39, 5, 3, '#73844e'); ell(g, 46, 39, 5, 3, '#73844e');
  r(g, 9, 45, 14, 2, '#2c351f'); r(g, 41, 45, 14, 2, '#2c351f');
  // arms
  limb(g, 14, 48, 14, 52, 5, '#3f4a2c');
  limb(g, 50, 48, 50, 52, 5, '#3f4a2c');
  // head
  r(g, 27, 30, 10, 6, OUT); r(g, 28, 30, 8, 5, '#2b2a24');
  ell(g, 32, 23, 12.5, 11.5, OUT);
  ell(g, 32, 23, 10.5, 9.8, '#57653f');
  ell(g, 30, 19, 7, 4, '#6f8050');
  // helmet ridge
  r(g, 30, 13, 4, 6, '#73844e');
  // visor
  r(g, 21, 22, 22, 6, '#0a0c0a');
  r(g, 31, 22, 2, 6, '#2a2d26');
  const eye_col = mode === 'attack' ? '#ffd27a' : '#ff4a1e';
  r(g, 23, 23, 6, 4, eye_col); r(g, 35, 23, 6, 4, eye_col);
  r(g, 25, 23, 2, 2, '#fff1c8'); r(g, 37, 23, 2, 2, '#fff1c8');
  // gas mask
  r(g, 27, 28, 10, 7, '#2c2c28');
  r(g, 29, 29, 6, 5, '#191916'); r(g, 30, 30, 2, 2, '#4b4b44');
  r(g, 21, 28, 5, 4, '#3d3d36'); r(g, 38, 28, 5, 4, '#3d3d36');
  r(g, 25, 33, 3, 5, '#22221e'); r(g, 36, 33, 3, 5, '#22221e');
  r(g, 26, 37, 2, 2, '#0f0f0d'); r(g, 36, 37, 2, 2, '#0f0f0d');
  // rifle across belly (pointing to viewer's right)
  r(g, 6, 45, 52, 6, OUT);
  r(g, 8, 47, 30, 3, '#23282d'); r(g, 8, 47, 26, 1, '#7b858e');
  r(g, 38, 46, 14, 4, '#40474f'); r(g, 40, 46, 10, 1, '#95a1ab');
  r(g, 52, 47, 10, 2, '#6a747d'); r(g, 61, 46, 2, 4, '#2b3036');
  r(g, 34, 44, 3, 2, '#1a1e22'); r(g, 26, 51, 4, 7, '#252a2f'); r(g, 26, 51, 4, 1, '#4d565e');
  r(g, 8, 48, 9, 4, '#5d4026'); r(g, 9, 49, 7, 1, '#86603c');
  // hands (gloved)
  oell(g, 12, 51, 4.5, 4, '#4a5732'); oell(g, 52, 51, 4.5, 4, '#4a5732');
  r(g, 10, 51, 4, 1, '#6e7f4e'); r(g, 50, 51, 4, 1, '#6e7f4e');
  // some blood / grime
  r(g, 40, 52, 2, 4, 'rgba(120,20,16,0.7)'); r(g, 28, 43, 3, 1, 'rgba(120,20,16,0.6)');
  // attack muzzle flash
  if (mode === 'attack') {
    star_flash(g, 62, 47, 11, 7);
  }
  return c;
}

function grunt_corpse() {
  const c = make_canvas(80, 40), g = c.getContext('2d');
  ell(g, 40, 32, 34, 7, 'rgba(70,8,8,0.85)');
  ell(g, 30, 31, 20, 5, 'rgba(110,14,12,0.9)');
  // helmet on its side
  oell(g, 56, 28, 10, 8, '#4c5938'); r(g, 52, 26, 11, 4, '#0a0c0a'); r(g, 53, 26, 4, 2, '#5a1a10');
  // torso wreck
  poly(g, [[8, 32], [16, 18], [38, 20], [44, 32]], OUT);
  poly(g, [[10, 31], [17, 20], [36, 22], [41, 31]], '#44512f');
  r(g, 18, 23, 12, 2, '#657547'); r(g, 24, 26, 8, 3, 'rgba(110,16,12,0.9)');
  // arm and rifle
  limb(g, 14, 30, 28, 36, 4, '#3f4a2c');
  r(g, 30, 34, 34, 3, '#1c2126'); r(g, 32, 34, 22, 1, '#6c7680'); r(g, 36, 37, 4, 3, '#23282d');
  // leg
  limb(g, 40, 31, 52, 36, 6, '#36412a');
  // blood splats
  for (const [x, y, w] of [[20, 36, 5], [46, 35, 4], [64, 33, 5], [10, 35, 3]]) r(g, x, y, w, 2, '#7d0f0f');
  return c;
}

// ============================================================ IMP (horned fire-throwing demon)
function imp_frame(mode) {
  const c = make_canvas(64, 80), g = c.getContext('2d');
  const sw = mode === 'walkB' ? 1 : -1;
  const attack = mode === 'attack';
  // legs (digitigrade)
  const hipL = [26, 57], hipR = [38, 57];
  const kneeL = [18 - sw * 2, 66], footL = [17 - sw * 3, 76];
  const kneeR = [46 + sw * 2, 66], footR = [47 + sw * 3, 76];
  limb(g, hipL[0], hipL[1], kneeL[0], kneeL[1], 6, '#6a2f1c');
  limb(g, kneeL[0], kneeL[1], footL[0], footL[1], 4.5, '#7d3a22');
  limb(g, hipR[0], hipR[1], kneeR[0], kneeR[1], 6, '#6a2f1c');
  limb(g, kneeR[0], kneeR[1], footR[0], footR[1], 4.5, '#7d3a22');
  // clawed feet
  for (const [fx, fy] of [footL, footR]) {
    oell(g, fx, fy + 1, 6.5, 3, '#8a4226');
    poly(g, [[fx - 5, fy + 2], [fx - 9, fy + 4], [fx - 4, fy + 4]], '#e0cfa8');
    poly(g, [[fx - 1, fy + 3], [fx - 3, fy + 6], [fx + 2, fy + 4]], '#e0cfa8');
  }
  // tail
  curve(g, [[38, 58], [50, 62], [56, 54 + sw * 3], [60, 58 - sw * 2]], 3.5, '#6a2f1c', OUT);
  poly(g, [[59, 52 - sw * 2], [64, 56 - sw * 2], [58, 58 - sw * 2]], '#e0cfa8');
  // back spikes behind torso
  poly(g, [[17, 38], [8, 31], [21, 34]], '#d8c7a3');
  poly(g, [[48, 38], [57, 31], [44, 34]], '#d8c7a3');
  // torso
  ell(g, 32, 47, 14.5, 14, OUT);
  ell(g, 32, 47, 12.5, 12.4, '#7d3a22');
  ell(g, 30, 43, 8, 8.5, '#96482a');
  ell(g, 34, 52, 8, 6, '#632a19');
  // ribs / muscle lines
  curve(g, [[25, 44], [31, 46], [38, 44]], 1.4, '#4f1f12');
  curve(g, [[26, 49], [32, 51], [38, 49]], 1.4, '#4f1f12');
  // shoulder spikes
  poly(g, [[15, 40], [11, 31], [22, 36]], '#e0cfa8');
  poly(g, [[49, 40], [53, 31], [42, 36]], '#e0cfa8');
  // arms
  if (attack) {
    // left arm forward-low
    limb(g, 19, 43, 10, 52, 5.5, '#7d3a22'); limb(g, 10, 52, 13, 60, 5, '#8a4226');
    oell(g, 14, 61, 4.5, 4, '#8a4226');
    for (let i = 0; i < 3; i++) poly(g, [[11 + i * 3, 62], [9 + i * 3, 68], [14 + i * 3, 64]], '#e0cfa8');
    // right arm raised with fireball
    limb(g, 45, 43, 53, 48, 5.5, '#7d3a22'); limb(g, 53, 48, 52, 34, 5.5, '#8a4226');
    glow_ball(g, 52, 26, 15, ['rgba(255,90,10,0.25)', 'rgba(255,120,20,0.55)', '#ff9a22', '#ffc93e', '#ffe9a0']);
    oell(g, 52, 33, 5.5, 4.5, '#96482a');
    for (const dx of [-4, 0, 4]) poly(g, [[52 + dx - 2, 31], [52 + dx, 25], [52 + dx + 2, 31]], '#e0cfa8');
  } else {
    const a = sw * 3;
    limb(g, 19, 43, 11, 51 + a, 5.5, '#7d3a22'); limb(g, 11, 51 + a, 13, 59 + a, 5, '#8a4226');
    oell(g, 14, 61 + a, 4.5, 4, '#8a4226');
    for (let i = 0; i < 3; i++) poly(g, [[11 + i * 3, 62 + a], [9 + i * 3, 68 + a], [14 + i * 3, 64 + a]], '#e0cfa8');
    limb(g, 45, 43, 53, 51 - a, 5.5, '#7d3a22'); limb(g, 53, 51 - a, 51, 59 - a, 5, '#8a4226');
    oell(g, 50, 61 - a, 4.5, 4, '#8a4226');
    for (let i = 0; i < 3; i++) poly(g, [[47 + i * 3, 62 - a], [45 + i * 3, 68 - a], [50 + i * 3, 64 - a]], '#e0cfa8');
  }
  // neck
  r(g, 28, 32, 8, 7, OUT); r(g, 29, 32, 6, 6, '#6a2f1c');
  // head
  oell(g, 32, 26, 10.5, 9.5, '#8a4226');
  ell(g, 30, 22, 6, 4, '#a55731');
  // horns
  curve(g, [[24, 21], [18, 16], [15, 8]], 3.5, '#e0cfa8', OUT);
  curve(g, [[40, 21], [46, 16], [49, 8]], 3.5, '#e0cfa8', OUT);
  // brow ridge
  poly(g, [[22, 23], [32, 26], [42, 23], [42, 25], [32, 28], [22, 25]], '#4f1f12');
  // eyes
  const eye = attack ? '#fff4b0' : '#ffe34a';
  r(g, 23, 25, 5, 3, '#2a0c08'); r(g, 36, 25, 5, 3, '#2a0c08');
  r(g, 24, 25, 3, 2, eye); r(g, 37, 25, 3, 2, eye);
  r(g, 25, 25, 1, 1, '#fffbe0'); r(g, 38, 25, 1, 1, '#fffbe0');
  // mouth
  if (attack) {
    ell(g, 32, 33, 6.5, 4.5, '#1c0707');
    ell(g, 32, 33, 4, 2.5, '#ff8a1e');
    for (const dx of [-4, 0, 4]) {
      poly(g, [[31 + dx, 28.5], [33 + dx, 31], [35 + dx, 28.5]].map(([x, y]) => [x - 1, y]), '#f3e6c4');
      poly(g, [[30 + dx, 36.5], [32 + dx, 34], [34 + dx, 36.5]].map(([x, y]) => [x - 1, y]), '#f3e6c4');
    }
  } else {
    r(g, 25, 31, 14, 3, '#1c0707');
    poly(g, [[27, 31], [29, 34], [31, 31]], '#f3e6c4');
    poly(g, [[33, 31], [35, 34], [37, 31]], '#f3e6c4');
    r(g, 29, 29, 1, 2, '#2a0c08'); r(g, 35, 29, 1, 2, '#2a0c08');
  }
  return c;
}

function imp_corpse() {
  const c = make_canvas(80, 40), g = c.getContext('2d');
  ell(g, 40, 32, 35, 7, 'rgba(80,16,8,0.85)');
  ell(g, 32, 31, 22, 5, 'rgba(150,50,20,0.9)');
  oell(g, 22, 26, 11, 8, '#7d3a22'); r(g, 16, 27, 12, 2, '#3a1208');
  // horn
  curve(g, [[14, 22], [8, 17], [5, 10]], 3.5, '#e0cfa8', OUT);
  // limbs
  limb(g, 34, 28, 50, 34, 5, '#6a2f1c'); limb(g, 50, 34, 60, 31, 4, '#7d3a22');
  limb(g, 30, 32, 22, 37, 5, '#6a2f1c');
  // gore
  ell(g, 42, 30, 8, 4, '#8a1010'); ell(g, 64, 34, 7, 3, '#5e0c0c');
  r(g, 36, 26, 3, 6, '#e0cfa8'); r(g, 48, 28, 2, 5, '#e0cfa8');
  return c;
}

// ============================================================ BRUTE (fast melee berserker)
function brute_frame(mode) {
  const c = make_canvas(72, 72), g = c.getContext('2d');
  const attack = mode === 'attack';
  const sw = mode === 'walkB' ? 3 : -3;
  const B = '#a83a3e', L = '#cf5f57', D = '#7a262e', DD = '#4c1219', BONE = '#eadcbc';
  // legs
  for (const side of [-1, 1]) {
    const o = side < 0 ? sw : -sw;
    const lx = side < 0 ? 21 : 39;
    r(g, lx + o - 1, 55, 14, 14, OUT);
    r(g, lx + o, 55, 12, 12, D);
    r(g, lx + o + 1, 56, 4, 10, B);
    // hoof
    r(g, lx - 2 + o, 65, 18, 7, OUT);
    r(g, lx - 1 + o, 66, 16, 5, '#1f1513');
    r(g, lx + 6 + o, 66, 2, 5, '#3c2a24');
  }
  // body
  oell(g, 36, 42, 25, 20, B, OUT, 2);
  ell(g, 32, 34, 17, 10, L);
  ell(g, 36, 53, 17, 8, D);
  // pecs / abs
  curve(g, [[20, 40], [30, 45], [35, 42]], 1.6, DD);
  curve(g, [[52, 40], [42, 45], [37, 42]], 1.6, DD);
  curve(g, [[28, 50], [36, 53], [44, 50]], 1.6, DD);
  curve(g, [[31, 56], [36, 58], [41, 56]], 1.4, DD);
  // scars
  curve(g, [[46, 30], [52, 36]], 1.3, '#f0c9b8');
  curve(g, [[24, 32], [21, 38]], 1.3, '#f0c9b8');
  // shoulders
  oell(g, 14, 35, 10, 9, B);
  oell(g, 58, 35, 10, 9, B);
  ell(g, 12, 31, 6, 4, L); ell(g, 56, 31, 6, 4, L);
  // arms
  if (attack) {
    // arms raised, claws spread
    limb(g, 12, 36, 6, 26, 8, B); limb(g, 6, 26, 8, 17, 7, L);
    limb(g, 60, 36, 66, 26, 8, B); limb(g, 66, 26, 64, 17, 7, L);
    for (const [hx, hy, dir] of [[8, 15, -1], [64, 15, 1]]) {
      oell(g, hx, hy, 6.5, 5.5, L);
      for (let i = 0; i < 3; i++) {
        const a = (i - 1) * 0.5;
        const len = 11;
        poly(g, [[hx - 3 + i * 3, hy], [hx - 3 + i * 3 + Math.sin(a) * len + dir * 1.5, hy - Math.cos(a) * len - 2], [hx + 1 + i * 3, hy]], BONE);
      }
    }
  } else {
    const a = sw;
    limb(g, 12, 36, 7, 49 + a, 8, B); limb(g, 7, 49 + a, 10, 61 + a, 7, L);
    limb(g, 60, 36, 65, 49 - a, 8, B); limb(g, 65, 49 - a, 62, 61 - a, 7, L);
    for (const [hx, hy] of [[10, 63 + a], [62, 63 - a]]) {
      oell(g, hx, hy, 6.5, 5.5, L);
      for (let i = 0; i < 3; i++) poly(g, [[hx - 5 + i * 4, hy + 2], [hx - 6 + i * 4, hy + 11], [hx - 1 + i * 4, hy + 5]], BONE);
    }
  }
  // head
  curve(g, [[27, 17], [17, 11], [11, 3]], 4.5, BONE, OUT);
  curve(g, [[45, 17], [55, 11], [61, 3]], 4.5, BONE, OUT);
  oell(g, 36, 23, 12.5, 11.5, B);
  ell(g, 34, 18, 7, 4, L);
  // brow
  poly(g, [[24, 21], [36, 25], [48, 21], [48, 24], [36, 28], [24, 24]], DD);
  // eyes
  r(g, 28, 23, 6, 3, '#2a0a0a'); r(g, 38, 23, 6, 3, '#2a0a0a');
  r(g, 29, 23, 4, 2, attack ? '#fff6c0' : '#ffe45c'); r(g, 39, 23, 4, 2, attack ? '#fff6c0' : '#ffe45c');
  // snout
  ell(g, 36, 29, 7, 4.5, D);
  r(g, 33, 29, 2, 2, '#2a0808'); r(g, 38, 29, 2, 2, '#2a0808');
  if (attack) {
    ell(g, 36, 34, 9, 5, '#260707');
    ell(g, 36, 35, 5, 2.5, '#7d1b1b');
    for (let i = 0; i < 5; i++) {
      poly(g, [[28 + i * 3.4, 30], [30 + i * 3.4, 35], [32 + i * 3.4, 30]], '#fff1d0');
      poly(g, [[28 + i * 3.4, 39], [30 + i * 3.4, 34.5], [32 + i * 3.4, 39]], '#fff1d0');
    }
  } else {
    r(g, 27, 32, 18, 3, '#260707');
    for (const tx of [29, 39]) poly(g, [[tx, 33], [tx + 2, 29], [tx + 4, 33]], '#fff1d0');
    for (const tx of [32, 37]) poly(g, [[tx, 34], [tx + 1.5, 37], [tx + 3, 34]], '#fff1d0');
  }
  return c;
}

function brute_corpse() {
  const c = make_canvas(84, 44), g = c.getContext('2d');
  ell(g, 42, 36, 39, 8, 'rgba(78,10,12,0.88)');
  ell(g, 36, 34, 24, 6, 'rgba(140,20,22,0.9)');
  oell(g, 36, 28, 24, 12, '#982f34');
  ell(g, 32, 24, 14, 6, '#bf4e4c');
  curve(g, [[18, 28], [12, 24], [6, 12]], 4.5, '#eadcbc', OUT);
  limb(g, 14, 30, 6, 38, 6, '#8e2a31'); limb(g, 58, 30, 70, 36, 6, '#8e2a31');
  for (const x of [66, 71, 76]) poly(g, [[x, 36], [x + 2, 42], [x + 4, 35]], '#eadcbc');
  ell(g, 48, 28, 7, 4, '#4c1219');
  r(g, 40, 34, 5, 2, '#c93a3a'); r(g, 24, 37, 6, 2, '#c93a3a');
  return c;
}

// ============================================================ TYRANT (boss demon)
function tyrant_frame(mode) {
  const c = make_canvas(96, 120), g = c.getContext('2d');
  const attack = mode === 'attack';
  const sw = mode === 'walkB' ? 4 : -4;
  const B = '#8c2226', L = '#b23a34', D = '#5c1519', DD = '#381014', BONE = '#e6d6b0', IRON = '#3c414a', IRON_L = '#6b737f';
  // legs (hooved, backward knee)
  for (const side of [-1, 1]) {
    const o = side < 0 ? sw : -sw;
    const hx = side < 0 ? 36 : 60;
    const kx = side < 0 ? 25 : 71;
    const fx = side < 0 ? 24 : 72;
    limb(g, hx + o * 0.5, 78, kx + o * 0.3, 97, 13, D, OUT, 2.5);
    limb(g, kx + o * 0.3, 97, fx + o, 111, 10, B, OUT, 2.5);
    ell(g, kx + o * 0.3, 97, 7, 6, L);
    // hoof
    r(g, fx - 10 + o, 110, 22, 10, OUT);
    r(g, fx - 9 + o, 111, 20, 8, '#201614');
    r(g, fx - 9 + o, 111, 20, 2, '#3f2f28');
    r(g, fx - 1 + o, 111, 3, 8, '#0d0808');
    // ankle bone spike
    poly(g, [[kx + o, 100], [kx + 9 + o, 104], [kx + 1 + o, 107]], BONE);
  }
  // tassets / war skirt
  r(g, 28, 77, 40, 14, OUT);
  r(g, 30, 78, 36, 11, '#2b2f36');
  for (let i = 0; i < 4; i++) { r(g, 32 + i * 9, 79, 6, 9, '#3e444e'); r(g, 32 + i * 9, 79, 6, 1, '#77808d'); r(g, 36 + i * 9, 83, 2, 2, '#c79a2e'); }
  // tail
  curve(g, [[60, 74], [76, 82], [86, 74], [92, 62]], 6, D, OUT);
  poly(g, [[86, 66], [95, 52], [92, 68]], BONE);
  // torso
  oell(g, 48, 60, 27, 26, B, OUT, 2.4);
  ell(g, 44, 51, 18, 13, L);
  ell(g, 48, 72, 18, 10, D);
  // abs shading
  for (const y of [64, 70, 76]) curve(g, [[38, y], [48, y + 2.5], [58, y]], 1.8, DD);
  curve(g, [[48, 62], [48, 78]], 1.8, DD);
  // glowing core
  ell(g, 48, 57, 10, 10, '#14300c');
  ell(g, 48, 57, 8, 8, '#5fcf2e');
  ell(g, 48, 57, 5, 5, '#b9ff7a');
  ell(g, 47, 56, 2, 2, '#f4ffe0');
  // rune marks across chest
  for (const [x, y] of [[34, 52], [62, 52], [36, 64], [60, 64], [48, 46]]) r(g, x, y, 3, 2, '#9dff55');
  // pauldrons (iron + spikes)
  oell(g, 21, 42, 14, 11, IRON, OUT, 2.2);
  oell(g, 75, 42, 14, 11, IRON, OUT, 2.2);
  ell(g, 19, 38, 9, 5, IRON_L); ell(g, 73, 38, 9, 5, IRON_L);
  r(g, 12, 47, 18, 2, '#22262c'); r(g, 66, 47, 18, 2, '#22262c');
  for (const [rx, ry] of [[12, 42], [26, 42], [70, 42], [84, 42]]) r(g, rx, ry, 3, 3, '#9aa5b3');
  // spikes on pauldrons
  poly(g, [[12, 35], [2, 20], [21, 32]], BONE);
  poly(g, [[84, 35], [94, 20], [75, 32]], BONE);
  // arms
  if (attack) {
    // left arm thrust forward
    limb(g, 20, 46, 10, 60, 10, D, OUT, 2.4); limb(g, 10, 60, 16, 72, 9, B, OUT, 2.4);
    oell(g, 17, 74, 7.5, 6.5, L);
    for (const dx of [-5, 0, 5]) poly(g, [[17 + dx - 2, 76], [17 + dx, 84], [17 + dx + 2, 76]], BONE);
    // right arm raised wreathed in hellfire
    limb(g, 76, 46, 86, 55, 10, D, OUT, 2.4); limb(g, 86, 55, 82, 36, 9, B, OUT, 2.4);
    const gr = g.createRadialGradient(82, 25, 0, 82, 25, 26);
    gr.addColorStop(0, 'rgba(200,255,150,0.75)'); gr.addColorStop(0.4, 'rgba(110,255,60,0.55)'); gr.addColorStop(1, 'rgba(50,160,20,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(82, 25, 26, 0, Math.PI * 2); g.fill();
    glow_ball(g, 82, 25, 14, ['#2f7a14', '#6ee83a', '#b6ff7c', '#f2ffe0']);
    oell(g, 82, 35, 7, 6, L);
    for (const dx of [-5, 0, 5]) poly(g, [[82 + dx - 2, 34], [82 + dx - 1, 27], [82 + dx + 2, 34]], BONE);
  } else {
    const a = sw * 0.6;
    limb(g, 20, 46, 12, 62 + a, 10, D, OUT, 2.4); limb(g, 12, 62 + a, 16, 78 + a, 9, B, OUT, 2.4);
    oell(g, 17, 80 + a, 7.5, 6.5, L);
    for (const dx of [-5, 0, 5]) poly(g, [[17 + dx - 2, 82 + a], [17 + dx, 90 + a], [17 + dx + 2, 82 + a]], BONE);
    limb(g, 76, 46, 84, 62 - a, 10, D, OUT, 2.4); limb(g, 84, 62 - a, 80, 78 - a, 9, B, OUT, 2.4);
    oell(g, 79, 80 - a, 7.5, 6.5, L);
    for (const dx of [-5, 0, 5]) poly(g, [[79 + dx - 2, 82 - a], [79 + dx, 90 - a], [79 + dx + 2, 82 - a]], BONE);
  }
  // neck + head
  r(g, 41, 34, 14, 9, OUT); r(g, 43, 34, 10, 8, D);
  // great horns
  curve(g, [[38, 24], [26, 16], [14, 18], [7, 7]], 5.5, BONE, OUT);
  curve(g, [[58, 24], [70, 16], [82, 18], [89, 7]], 5.5, BONE, OUT);
  // horn ridges
  for (const [x, y] of [[30, 19], [20, 17], [12, 13], [66, 19], [76, 17], [84, 13]]) r(g, x - 1, y - 3, 2, 4, '#a89372');
  // crown spikes
  for (const [x, h] of [[40, 8], [48, 11], [56, 8]]) poly(g, [[x - 3, 18], [x, 18 - h], [x + 3, 18]], BONE);
  // skull
  oell(g, 48, 28, 13.5, 13.5, '#9a2c2a', OUT, 2.2);
  ell(g, 46, 22, 9, 5, '#bc4a3c');
  // brow
  poly(g, [[35, 26], [48, 30], [61, 26], [61, 30], [48, 34], [35, 30]], '#3c0f12');
  // eyes — burning green
  r(g, 39, 28, 7, 4, '#10260a'); r(g, 50, 28, 7, 4, '#10260a');
  r(g, 40, 28, 5, 3, attack ? '#eaffc8' : '#7dff3e'); r(g, 51, 28, 5, 3, attack ? '#eaffc8' : '#7dff3e');
  r(g, 42, 29, 1, 1, '#ffffff'); r(g, 53, 29, 1, 1, '#ffffff');
  // snout / jaw
  ell(g, 48, 37, 9, 6, '#7c1e24');
  r(g, 44, 36, 2, 2, '#2a0808'); r(g, 50, 36, 2, 2, '#2a0808');
  if (attack) {
    ell(g, 48, 42, 9, 6, '#220808');
    ell(g, 48, 43, 6, 3.5, '#7dff3e');
    ell(g, 48, 43, 3, 1.8, '#f2ffe0');
    for (let i = 0; i < 5; i++) {
      poly(g, [[41 + i * 3.4, 38], [43 + i * 3.4, 43], [45 + i * 3.4, 38]], '#fff3d4');
      poly(g, [[41 + i * 3.4, 47.5], [43 + i * 3.4, 43.5], [45 + i * 3.4, 47.5]], '#fff3d4');
    }
  } else {
    r(g, 41, 41, 14, 3, '#220808');
    for (const tx of [42, 53]) poly(g, [[tx, 42], [tx + 2, 46], [tx + 4, 42]], '#fff3d4');
    for (const tx of [46, 49]) poly(g, [[tx, 42], [tx + 1.5, 39], [tx + 3, 42]], '#fff3d4');
  }
  return c;
}

function tyrant_corpse() {
  const c = make_canvas(110, 56), g = c.getContext('2d');
  ell(g, 55, 46, 52, 9, 'rgba(30,60,14,0.85)');
  ell(g, 50, 44, 34, 7, 'rgba(80,150,40,0.75)');
  oell(g, 48, 34, 30, 15, '#7c1e23');
  ell(g, 44, 28, 18, 7, '#9e332f');
  // broken horns
  curve(g, [[28, 24], [16, 16], [6, 20]], 6, '#e6d6b0', OUT);
  curve(g, [[68, 24], [80, 14], [92, 8]], 6, '#e6d6b0', OUT);
  // iron plate + core
  oell(g, 20, 34, 11, 8, '#3c414a'); ell(g, 56, 40, 7, 6, '#3a5c22'); ell(g, 56, 40, 3, 3, '#9dff55');
  limb(g, 72, 34, 88, 44, 9, '#6e1c21'); limb(g, 70, 38, 62, 50, 8, '#851f26');
  for (const x of [88, 94, 100]) poly(g, [[x, 42], [x + 2, 52], [x + 5, 42]], '#e6d6b0');
  ell(g, 34, 46, 10, 4, '#2f7a14');
  return c;
}

function warden_frame(mode) {
  const c = make_canvas(104, 120), g = c.getContext('2d');
  const attack = mode === 'attack', sw = mode === 'walkB' ? 4 : -4;
  const B = '#d9cba6', L = '#f4ebcf', D = '#9a8a66', DD = '#4a3f2e', IN = '#16141a', F1 = '#2f7fd0', F2 = '#7fe0ff', F3 = '#eaffff';
  // legs: long bones, knee caps, clawed feet
  for (const s of [-1, 1]) {
    const o = s < 0 ? sw : -sw, hx = 52 + s * 11, kx = 52 + s * 18 + o * 0.4, fx = 52 + s * 19 + o;
    limb(g, hx, 78, kx, 95, 9, D, OUT, 2.4); limb(g, kx, 96, fx, 111, 7, B, OUT, 2.4);
    oell(g, kx, 95, 6, 5, L);
    r(g, fx - 11, 110, 22, 9, OUT); r(g, fx - 10, 111, 20, 6, D);
    for (const t of [-8, -1, 6]) poly(g, [[fx + t - 2, 112], [fx + t + 1, 119], [fx + t + 4, 112]], L);
  }
  // tattered shroud
  poly(g, [[30, 72], [74, 72], [80, 98], [70, 92], [62, 102], [52, 93], [42, 102], [34, 92], [24, 98]], OUT);
  poly(g, [[33, 73], [71, 73], [76, 93], [69, 88], [61, 97], [52, 89], [43, 97], [35, 88], [28, 93]], '#2c2440');
  poly(g, [[46, 73], [58, 73], [60, 92], [52, 87], [45, 92]], '#43366a');
  // chest cavity with a fire burning behind the ribs
  oell(g, 52, 56, 25, 23, IN, OUT, 2.6);
  glow_ball(g, 52, 57, attack ? 20 : 16, [F1, '#4bb0f0', F2, F3]);
  for (let i = 0; i < 4; i++) {
    const y = 42 + i * 8, w = 23 - Math.abs(i - 1) * 2.5;
    curve(g, [[52 - w, y + 3], [52 - w * 0.55, y - 1], [52, y + 3], [52 + w * 0.55, y - 1], [52 + w, y + 3]], 3.6, i % 2 ? B : L, OUT);
  }
  r(g, 49, 38, 6, 38, OUT); r(g, 50, 38, 4, 37, B); for (let y = 40; y < 74; y += 5) r(g, 50, y, 4, 1, DD);
  // tombstone pauldrons
  for (const s of [-1, 1]) {
    const x = 52 + s * 31;
    poly(g, [[x - 14, 50], [x - 13, 28], [x - 6, 21], [x + 6, 21], [x + 13, 28], [x + 14, 50]], OUT);
    poly(g, [[x - 12, 48], [x - 11, 29], [x - 5, 23], [x + 5, 23], [x + 11, 29], [x + 12, 48]], '#565a66');
    poly(g, [[x - 11, 29], [x - 5, 23], [x + 5, 23], [x + 7, 26], [x - 6, 27]], '#8d93a3');
    r(g, x - 1, 29, 3, 13, F2); r(g, x - 5, 33, 11, 3, F2);
  }
  // arms ending in maul fists; both go overhead to strike
  for (const s of [-1, 1]) {
    const x = 52 + s * 34, a = s * sw * 0.7;
    const [ex, ey, hx, hy] = attack ? [52 + s * 42, 30, 52 + s * 22, 13] : [52 + s * 40, 62 + a, 52 + s * 37, 80 + a];
    limb(g, x, 46, ex, ey, 7, D, OUT, 2.4); limb(g, ex, ey, hx, hy, 7, B, OUT, 2.4);
    r(g, hx - 12, hy - 9, 24, 19, OUT); r(g, hx - 10, hy - 7, 20, 15, '#6a6e7c'); r(g, hx - 10, hy - 7, 20, 3, '#a4aabc'); r(g, hx - 10, hy + 5, 20, 3, '#3a3d48');
    for (const t of [-7, 0, 7]) r(g, hx + t - 1, hy - 2, 3, 3, attack ? F3 : F2);
  }
  // ram skull
  const hy = attack ? 34 : 28;
  for (const s of [-1, 1]) curve(g, [[52 + s * 9, hy - 7], [52 + s * 22, hy - 16], [52 + s * 29, hy - 5], [52 + s * 23, hy + 6], [52 + s * 17, hy + 2]], 5.5, B, OUT);
  poly(g, [[39, hy - 10], [65, hy - 10], [66, hy + 2], [59, hy + 17], [45, hy + 17], [38, hy + 2]], OUT);
  poly(g, [[41, hy - 8], [63, hy - 8], [64, hy + 1], [57, hy + 15], [47, hy + 15], [40, hy + 1]], L);
  poly(g, [[56, hy - 8], [63, hy - 8], [64, hy + 1], [57, hy + 15], [54, hy + 15]], D);
  poly(g, [[42, hy - 2], [50, hy + 1], [49, hy + 5], [43, hy + 4]], IN); poly(g, [[62, hy - 2], [54, hy + 1], [55, hy + 5], [61, hy + 4]], IN);
  r(g, 45, hy + 1, 3, 2, attack ? F3 : F2); r(g, 56, hy + 1, 3, 2, attack ? F3 : F2);
  poly(g, [[50, hy + 11], [52, hy + 6], [54, hy + 11]], IN);
  for (const x of [47, 50, 53, 56]) r(g, x, hy + 13, 1, 4, DD);
  return c;
}

function warden_corpse() {
  const c = make_canvas(110, 56), g = c.getContext('2d');
  ell(g, 55, 46, 50, 8, 'rgba(30,60,110,0.7)');
  oell(g, 50, 38, 30, 11, '#2c2440');
  for (let i = 0; i < 6; i++) curve(g, [[26 + i * 9, 46], [30 + i * 9, 26], [36 + i * 9, 44]], 3, i % 2 ? '#d9cba6' : '#f4ebcf', OUT);
  poly(g, [[78, 28], [96, 30], [100, 42], [86, 48], [76, 40]], OUT); poly(g, [[80, 30], [95, 32], [98, 41], [86, 46], [78, 39]], '#f4ebcf');
  r(g, 84, 35, 4, 3, '#16141a'); r(g, 91, 36, 4, 3, '#16141a');
  curve(g, [[80, 30], [72, 20], [64, 26]], 4.5, '#d9cba6', OUT);
  r(g, 6, 34, 20, 15, OUT); r(g, 8, 36, 16, 11, '#6a6e7c'); r(g, 8, 36, 16, 3, '#a4aabc');
  glow_ball(g, 50, 42, 5, ['#2f7fd0', '#7fe0ff', '#eaffff']);
  return c;
}

// ============================================================ pickup icons
// VOID SERAPH: six ragged wings folded round a single burning eye
function seraph_frame(mode) {
  const c = make_canvas(132, 122), g = c.getContext('2d'), attack = mode === 'attack', f = mode === 'walkB' ? 1 : 0, cx = 66, cy = 60;
  const D = '#120a1e', M = '#2a1744', L = '#4d2b7a', H = '#8a5fd0', V = '#b06bff', W = '#f3e4ff', G1 = '#d9b45a', G2 = '#fff0b0';
  // halo of blades
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + f * 0.1, r1 = 40, r2 = i % 2 ? 50 : 57; poly(g, [[cx + Math.cos(a - 0.06) * r1, cy - 14 + Math.sin(a - 0.06) * r1], [cx + Math.cos(a) * r2, cy - 14 + Math.sin(a) * r2], [cx + Math.cos(a + 0.06) * r1, cy - 14 + Math.sin(a + 0.06) * r1]], i % 2 ? G1 : G2); }
  g.strokeStyle = OUT; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy - 14, 38, 0, 7); g.stroke(); g.strokeStyle = G1; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy - 14, 38, 0, 7); g.stroke();
  // wings: three pairs, layered feathers
  const wings = attack ? [[-1.05, 62], [-0.25, 64], [0.6, 56]] : [[-0.8 + f * 0.16, 60], [-0.05 + f * 0.12, 62], [0.75 - f * 0.12, 54]];
  for (const s of [-1, 1]) for (const [ang, len] of wings.slice().reverse()) {
    const ax = Math.cos(ang) * s, ay = Math.sin(ang), px = -ay * s, py = ax * s;
    for (let k = 5; k >= 0; k--) {
      const t = 0.34 + k * 0.13, x0 = cx + ax * len * t * 0.8, y0 = cy + ay * len * t * 0.8, l = 27 - k * 2.4, tx = x0 + ax * l * 0.62 + px * l * 0.62, ty = y0 + ay * l * 0.62 + py * l * 0.62 + 5;
      poly(g, [[x0 - ax * 6, y0 - ay * 6 - 2], [x0 + ax * 6, y0 + ay * 6 - 2], [tx + 2, ty + 2], [tx - 3, ty + 1]], OUT);
      poly(g, [[x0 - ax * 4, y0 - ay * 4], [x0 + ax * 4, y0 + ay * 4], [tx, ty]], k % 2 ? M : L); poly(g, [[x0 + ax * 1, y0 + ay * 1], [x0 + ax * 4, y0 + ay * 4], [tx, ty]], k % 2 ? L : H);
    }
    curve(g, [[cx + ax * 12, cy + ay * 12], [cx + ax * len * 0.55, cy + ay * len * 0.55 - 3], [cx + ax * len * 0.88, cy + ay * len * 0.88]], 4.5, '#6a4aa0', OUT);
  }
  // robe tapering to nothing
  poly(g, [[cx - 19, cy + 6], [cx + 19, cy + 6], [cx + 11, cy + 38], [cx + 5, cy + 48 + f * 4], [cx, cy + 40], [cx - 6, cy + 54 - f * 4], [cx - 12, cy + 36]], OUT);
  poly(g, [[cx - 16, cy + 8], [cx + 16, cy + 8], [cx + 9, cy + 36], [cx + 4, cy + 44], [cx, cy + 37], [cx - 6, cy + 49], [cx - 10, cy + 34]], D);
  poly(g, [[cx - 5, cy + 10], [cx + 5, cy + 10], [cx + 2, cy + 36], [cx - 3, cy + 38]], M);
  // the eye
  oell(g, cx, cy - 4, 23, 21, M, OUT, 3); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; curve(g, [[cx + Math.cos(a) * 22, cy - 4 + Math.sin(a) * 20], [cx + Math.cos(a) * 15, cy - 4 + Math.sin(a) * 13]], 2, G1); }
  poly(g, [[cx - 19, cy - 4], [cx, cy - 4 - (attack ? 17 : 11)], [cx + 19, cy - 4], [cx, cy - 4 + (attack ? 17 : 11)]], '#0a0512');
  glow_ball(g, cx, cy - 4, attack ? 14 : 10, [V, '#d59bff', W, '#ffffff']);
  r(g, cx - 1, cy - 4 - (attack ? 12 : 8), 3, attack ? 24 : 16, '#1a0830');
  // crown shard
  poly(g, [[cx - 7, cy - 26], [cx, cy - 46], [cx + 7, cy - 26], [cx, cy - 22]], OUT); poly(g, [[cx - 5, cy - 27], [cx, cy - 42], [cx + 5, cy - 27], [cx, cy - 24]], G2); poly(g, [[cx, cy - 42], [cx + 5, cy - 27], [cx, cy - 24]], G1);
  return c;
}
function seraph_corpse() {
  const c = make_canvas(118, 56), g = c.getContext('2d');
  ell(g, 59, 44, 54, 10, 'rgba(70,20,120,0.6)');
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = 59 + s * (12 + i * 6); poly(g, [[x, 34], [x + s * 6, 30], [x + s * 12, 48 - (i % 3) * 3]], OUT); poly(g, [[x + s, 35], [x + s * 6, 32], [x + s * 10, 45 - (i % 3) * 3]], i % 2 ? '#2a1744' : '#4d2b7a'); }
  oell(g, 59, 36, 17, 11, '#2a1744'); poly(g, [[46, 36], [59, 31], [72, 36], [59, 41]], '#0a0512'); r(g, 52, 35, 14, 2, '#8a5fd0');
  g.strokeStyle = '#d9b45a'; g.lineWidth = 3; g.beginPath(); g.arc(24, 38, 13, 0.4, 3.6); g.stroke(); g.beginPath(); g.arc(92, 40, 12, 3, 5.8); g.stroke();
  return c;
}

function icon_medkit(big) {
  const c = make_canvas(32, 32), g = c.getContext('2d');
  // glow halo
  const gr = g.createRadialGradient(16, 17, 2, 16, 17, 16);
  gr.addColorStop(0, 'rgba(255,240,220,0.35)'); gr.addColorStop(1, 'rgba(255,200,160,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const x0 = big ? 4 : 6, y0 = big ? 9 : 11, w = big ? 24 : 20, h = big ? 20 : 17;
  r(g, x0 - 1, y0 - 1, w + 2, h + 2, '#1a1614');
  r(g, x0, y0, w, h, '#d9d5c8');
  r(g, x0, y0, w, 3, '#f6f3e8'); r(g, x0, y0 + h - 3, w, 3, '#9e9a8d');
  // latch / handle
  r(g, 12, y0 - 5, 8, 5, '#1a1614'); r(g, 13, y0 - 4, 6, 4, '#565049');
  // red cross
  const cx = x0 + w / 2, cy = y0 + h / 2 + 1;
  r(g, cx - 2, cy - 7, 4, 14, '#b3141a'); r(g, cx - 7, cy - 2, 14, 4, '#b3141a');
  r(g, cx - 2, cy - 7, 2, 14, '#e02a2a'); r(g, cx - 7, cy - 2, 14, 2, '#e02a2a');
  if (big) { r(g, x0 + 2, y0 + 2, 3, 2, '#fff'); r(g, x0 + w - 5, y0 + h - 5, 3, 2, '#7d7a70'); }
  return c;
}

function icon_armor() {
  const c = make_canvas(32, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  gr.addColorStop(0, 'rgba(140,255,170,0.35)'); gr.addColorStop(1, 'rgba(80,255,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  // vest silhouette
  poly(g, [[9, 7], [14, 5], [16, 9], [18, 5], [23, 7], [26, 11], [24, 16], [22, 15], [23, 27], [9, 27], [10, 15], [8, 16], [6, 11]], OUT);
  poly(g, [[10, 8], [14, 7], [16, 10], [18, 7], [22, 8], [24, 11], [23, 14], [21, 14], [22, 26], [10, 26], [11, 14], [9, 14], [8, 11]], '#2f9a45');
  // shoulder highlights
  poly(g, [[11, 9], [14, 8], [13, 14], [10, 14]], '#58c66a');
  poly(g, [[21, 9], [18, 8], [19, 14], [22, 14]], '#3cb454');
  // chest plate
  poly(g, [[12, 14], [20, 14], [21, 23], [11, 23]], '#1d7434');
  r(g, 15, 16, 2, 5, '#8effa6'); r(g, 13, 18, 6, 2, '#8effa6');
  r(g, 11, 24, 10, 2, '#124d23');
  return c;
}

function icon_ammo() {
  const c = make_canvas(32, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,220,120,0.3)'); gr.addColorStop(1, 'rgba(255,180,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  r(g, 5, 11, 22, 17, OUT); r(g, 6, 12, 20, 15, '#4b5230');
  r(g, 6, 12, 20, 3, '#6f7a47'); r(g, 6, 24, 20, 3, '#2f3520');
  r(g, 8, 16, 16, 6, '#1a1c12');
  // bullets
  for (let i = 0; i < 4; i++) {
    r(g, 9 + i * 4, 17, 3, 4, '#d6a637'); r(g, 9 + i * 4, 16, 3, 2, '#f0c24a'); r(g, 10 + i * 4, 15, 1, 1, '#fff0b0');
  }
  r(g, 14, 8, 4, 4, '#3a3f28'); r(g, 15, 7, 2, 1, '#6f7a47');
  return c;
}

function icon_belt() {
  const c = make_canvas(32, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,160,70,0.35)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  // ammo can, orange hazard livery
  r(g, 4, 12, 24, 15, OUT); r(g, 5, 13, 22, 13, '#6a4a1e');
  r(g, 5, 13, 22, 3, '#a8762c'); r(g, 5, 23, 22, 3, '#3e2a10');
  r(g, 6, 17, 20, 5, '#1d1408');
  // linked belt of brass rounds
  for (let i = 0; i < 5; i++) {
    const x = 7 + i * 4;
    r(g, x, 17, 3, 5, '#d6a637'); r(g, x, 16, 3, 2, '#f0c24a'); r(g, x + 1, 15, 1, 1, '#fff0b0');
  }
  r(g, 13, 9, 6, 4, '#3a2a14'); r(g, 14, 8, 4, 1, '#c08a3a');
  r(g, 7, 20, 18, 1, '#5a421e');
  return c;
}

function icon_shells() {
  const c = make_canvas(32, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,120,90,0.3)'); gr.addColorStop(1, 'rgba(255,80,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  for (let i = 0; i < 4; i++) {
    const x = 6 + i * 5;
    r(g, x, 7, 4, 12, OUT); r(g, x + 1, 8, 2, 10, '#c2201f'); r(g, x + 1, 8, 1, 8, '#f04a3a');
    r(g, x, 17, 4, 4, '#c99a2e'); r(g, x + 1, 17, 2, 1, '#ffe48a');
  }
  r(g, 4, 20, 24, 8, OUT); r(g, 5, 21, 22, 6, '#7d1d1b'); r(g, 5, 21, 22, 2, '#b3322c'); r(g, 9, 24, 14, 2, '#f0d090');
  return c;
}

function icon_rockets() {
  const c = make_canvas(32, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,180,90,0.3)'); gr.addColorStop(1, 'rgba(255,140,50,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  // rocket diagonal
  g.save(); g.translate(16, 16); g.rotate(-0.5);
  r(g, -5, -12, 10, 24, OUT);
  r(g, -4, -9, 8, 18, '#65705a'); r(g, -4, -9, 3, 18, '#8b987d');
  // warhead
  poly(g, [[-5, -9], [0, -15], [5, -9]], '#c8301e'); poly(g, [[-5, -9], [0, -15], [0, -9]], '#f04a32');
  // fins
  poly(g, [[-4, 7], [-9, 13], [-4, 11]], '#3a4134'); poly(g, [[4, 7], [9, 13], [4, 11]], '#3a4134');
  r(g, -2, 9, 4, 3, '#1a1c16');
  // band
  r(g, -4, -1, 8, 2, '#d6a22c');
  g.restore();
  // second rocket behind
  g.save(); g.translate(10, 20); g.rotate(-0.5); g.globalAlpha = 0.85;
  r(g, -3, -6, 6, 14, OUT); r(g, -2, -5, 4, 11, '#4f5947'); poly(g, [[-3, -5], [0, -9], [3, -5]], '#a82618');
  g.restore();
  return c;
}

function icon_cells() {
  const c = make_canvas(32, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  gr.addColorStop(0, 'rgba(90,220,255,0.45)'); gr.addColorStop(1, 'rgba(40,160,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  r(g, 9, 4, 14, 25, OUT); r(g, 10, 5, 12, 23, '#1d3d5c');
  r(g, 12, 3, 8, 3, '#677486'); r(g, 12, 3, 8, 1, '#a9b7c6');
  r(g, 12, 8, 8, 17, '#0d2036');
  r(g, 13, 9, 6, 15, '#2f9fe0'); r(g, 14, 10, 3, 13, '#9be9ff'); r(g, 15, 11, 1, 9, '#eefcff');
  // lightning bolt
  g.fillStyle = '#fff6a8';
  poly(g, [[17, 11], [13, 18], [16, 18], [14, 24], [20, 16], [17, 16]], '#fff38c');
  // brackets
  r(g, 10, 10, 2, 3, '#7f8fa3'); r(g, 20, 10, 2, 3, '#7f8fa3'); r(g, 10, 21, 2, 3, '#7f8fa3'); r(g, 20, 21, 2, 3, '#7f8fa3');
  r(g, 10, 26, 12, 2, '#0d1a26');
  return c;
}

function icon_slugs() {
  const c = make_canvas(32, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  gr.addColorStop(0, 'rgba(130,255,160,0.4)'); gr.addColorStop(1, 'rgba(60,200,100,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  for (const [x, y] of [[6, 9], [13, 5], [20, 9]]) {
    r(g, x, y, 7, 19, OUT); r(g, x + 1, y + 5, 5, 13, '#3c4b44'); r(g, x + 1, y + 5, 2, 13, '#8fa69b');
    poly(g, [[x + 1, y + 6], [x + 3.5, y], [x + 6, y + 6]], '#d8ffe2'); r(g, x + 1, y + 12, 5, 2, '#5dff8c');
  }
  return c;
}

function icon_fuel() {
  const c = make_canvas(32, 32), g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 2, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,130,40,0.45)'); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  r(g, 8, 8, 16, 21, OUT); r(g, 9, 9, 14, 19, '#a32e16'); r(g, 9, 9, 4, 19, '#e0562a'); r(g, 19, 9, 4, 19, '#5a180c'); r(g, 13, 4, 6, 5, OUT); r(g, 14, 5, 4, 3, '#8d99a5'); r(g, 9, 13, 14, 2, '#ffb03a'); r(g, 9, 24, 14, 2, '#ffb03a');
  poly(g, [[16, 14], [20, 20], [18, 23], [14, 23], [12, 20]], '#ffb030'); poly(g, [[16, 17], [18, 21], [16, 23], [14, 21]], '#fff2b0');
  return c;
}
function icon_saws() {
  const c = make_canvas(32, 32), g = c.getContext('2d');
  for (const [x, y] of [[19, 19], [13, 13]]) { g.fillStyle = OUT; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.lineTo(x + Math.cos(a) * 12.5, y + Math.sin(a) * 12.5); g.lineTo(x + Math.cos(a + 0.4) * 9, y + Math.sin(a + 0.4) * 9); } g.fill(); g.fillStyle = '#c4ced8'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); g.lineTo(x + Math.cos(a + 0.4) * 8.4, y + Math.sin(a + 0.4) * 8.4); } g.fill(); ell(g, x, y, 7, 7, '#6d7a86'); r(g, x - 5, y - 1, 10, 2, '#b01e14'); r(g, x - 1, y - 5, 2, 10, '#b01e14'); ell(g, x, y, 1.8, 1.8, OUT); }
  return c;
}

function weapon_icon(kind) {
  const c = make_canvas(40, 32), g = c.getContext('2d');
  const gr = g.createRadialGradient(20, 16, 2, 20, 16, 20);
  gr.addColorStop(0, 'rgba(255,230,160,0.32)'); gr.addColorStop(1, 'rgba(255,180,80,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 40, 32);
  if (kind === 'S') {
    // scattergun
    g.save(); g.translate(20, 17); g.rotate(-0.25);
    r(g, -18, -4, 16, 7, '#2a1a10'); r(g, -17, -3, 15, 4, '#7a4e2a'); r(g, -15, -3, 10, 1, '#a87040');
    r(g, -4, -6, 24, 9, OUT); r(g, -3, -5, 22, 3, '#59636d'); r(g, -3, -1, 22, 3, '#39414a');
    r(g, -3, -5, 22, 1, '#a5b3bf'); r(g, 15, -6, 5, 9, '#2e353d');
    r(g, 19, -5, 2, 3, '#0b0e11'); r(g, 19, -1, 2, 3, '#0b0e11');
    g.restore();
  } else if (kind === 'V') {
    // vulcan
    g.save(); g.translate(20, 17); g.rotate(-0.12);
    r(g, -19, -7, 14, 14, '#2b323a'); r(g, -17, -5, 10, 10, '#4c5762'); r(g, -14, -2, 6, 4, '#1b2025');
    for (let i = 0; i < 3; i++) { r(g, -6, -7 + i * 4.5, 26, 4, OUT); r(g, -5, -6 + i * 4.5, 24, 2, '#77838f'); r(g, -5, -6 + i * 4.5, 20, 1, '#c2ced8'); }
    r(g, 14, -7, 4, 13, '#333b44'); r(g, 17, -7, 2, 13, '#1a1f24');
    r(g, -2, 6, 8, 6, '#3a2a1a');
    g.restore();
  } else if (kind === 'J') {
    // railgun
    g.save(); g.translate(20, 17); g.rotate(-0.18);
    r(g, -19, -4, 13, 11, OUT); r(g, -18, -3, 11, 6, '#4c5d54'); r(g, -16, 3, 5, 5, '#26302c');
    r(g, -7, -6, 27, 4, OUT); r(g, -6, -5, 25, 2, '#a8c2b5'); r(g, -7, 2, 27, 4, OUT); r(g, -6, 3, 25, 2, '#6f867b');
    r(g, -6, -2, 25, 4, '#0c3a1e'); r(g, -5, -1, 24, 2, '#9dffb0');
    for (let i = 0; i < 4; i++) r(g, -3 + i * 6, -7, 2, 14, '#26302c');
    g.restore();
  } else if (kind === 'R') {
    // ripper
    g.save(); g.translate(20, 17); g.rotate(-0.2);
    r(g, -19, -3, 11, 8, OUT); r(g, -18, -2, 9, 5, '#4a5560'); r(g, -9, -6, 17, 11, OUT); r(g, -8, -5, 15, 8, '#5b6772'); r(g, -8, -5, 15, 2, '#a5b3bf');
    r(g, 7, -4, 13, 5, OUT); r(g, 8, -3, 11, 2, '#8c99a5'); r(g, 17, -6, 2, 4, '#2e353d'); r(g, -4, 4, 6, 9, OUT); r(g, -3, 4, 4, 8, '#c28a2c'); r(g, -5, -2, 6, 2, '#ffb03a');
    g.restore();
  } else if (kind === 'Y') {
    // pyre
    g.save(); g.translate(20, 17); g.rotate(-0.15);
    r(g, -19, -2, 10, 7, OUT); r(g, -18, -1, 8, 5, '#5a4a40'); r(g, -10, -7, 15, 13, OUT); r(g, -9, -6, 13, 11, '#4a3a32'); r(g, -7, -3, 7, 5, '#ff7a1e'); r(g, -5, -2, 3, 3, '#ffe08a'); r(g, -8, 6, 11, 6, OUT); r(g, -7, 7, 9, 4, '#b8361a');
    poly(g, [[4, -6], [16, -9], [19, -4], [13, -1], [19, 3], [16, 7], [4, 4]], OUT); poly(g, [[5, -5], [15, -7], [17, -4], [11, -1], [17, 3], [15, 5], [5, 3]], '#d8c49a'); r(g, 8, -4, 2, 2, '#ff5a14'); for (const x of [13, 16]) { r(g, x, -4, 1, 2, '#fff'); r(g, x, 1, 1, 2, '#fff'); }
    g.restore();
  } else if (kind === 'W') {
    // sawmill
    g.save(); g.translate(20, 17); g.rotate(-0.12);
    r(g, -19, -3, 14, 8, OUT); r(g, -18, -2, 12, 5, '#7a4e2a'); r(g, -7, -5, 10, 10, OUT); r(g, -6, -4, 8, 8, '#59636d'); r(g, 2, -8, 14, 3, OUT); r(g, 2, 5, 14, 3, OUT); r(g, 3, -7, 12, 1, '#a5b3bf'); r(g, 3, 6, 12, 1, '#77838f');
    g.fillStyle = OUT; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.lineTo(10 + Math.cos(a) * 9.5, Math.sin(a) * 9.5); g.lineTo(10 + Math.cos(a + 0.4) * 7, Math.sin(a + 0.4) * 7); } g.fill(); ell(g, 10, 0, 6.6, 6.6, '#c4ced8'); ell(g, 10, 0, 4, 4, '#6d7a86'); r(g, 7, -1, 6, 2, '#b01e14');
    g.restore();
  } else if (kind === 'T') {
    // thumper
    g.save(); g.translate(20, 17); g.rotate(-0.15);
    r(g, -19, -6, 36, 12, OUT); r(g, -18, -5, 34, 9, '#4b5a3a'); r(g, -18, -5, 34, 2, '#8a9c68'); r(g, 13, -8, 7, 16, OUT); r(g, 14, -7, 5, 14, '#6d7a56'); r(g, 18, -5, 2, 10, '#050607');
    r(g, -8, -5, 3, 9, '#e0562a'); r(g, -6, 5, 5, 8, OUT); r(g, -5, 5, 3, 7, '#7a4327');
    g.restore();
  } else if (kind === 'B') {
    // hellbouncer
    g.save(); g.translate(20, 17); g.rotate(-0.15);
    r(g, -18, -3, 12, 7, OUT); r(g, -17, -2, 10, 5, '#7a4327');
    ell(g, 0, 2, 10, 9, OUT); ell(g, 0, 2, 8.5, 7.5, '#4b3c2c'); for (const [x, y] of [[-4, 0], [4, 0], [0, 6], [0, -3]]) ell(g, x, y, 2.2, 2.2, '#e0562a');
    r(g, 5, -7, 14, 11, OUT); r(g, 6, -6, 12, 9, '#6d7a86'); r(g, 6, -6, 12, 2, '#b1c0cc'); r(g, 17, -5, 2, 7, '#050607');
    g.restore();
  } else {
    // nova lance
    g.save(); g.translate(20, 17); g.rotate(-0.15);
    r(g, -19, -5, 22, 10, OUT); r(g, -18, -4, 20, 8, '#3d2a63'); r(g, -18, -4, 20, 2, '#7a5fc0');
    r(g, -6, -7, 14, 14, '#232838'); r(g, 8, -7, 12, 4, OUT); r(g, 8, 3, 12, 4, OUT);
    r(g, 9, -6, 10, 2, '#8091ad'); r(g, 9, 4, 10, 2, '#8091ad');
    r(g, 2, -2, 18, 4, '#5ee6ff'); r(g, 4, -1, 14, 2, '#d5fbff');
    r(g, -13, -2, 6, 4, '#5ee6ff'); r(g, -14, -1, 3, 2, '#e6ffff');
    g.restore();
  }
  return c;
}

// ============================================================ HELLHOUND (fast flanker)
function hound_frame(mode) {
  const c = make_canvas(84, 66), g = c.getContext('2d');
  const attack = mode === 'attack';
  const sw = mode === 'walkB' ? 5 : -5;
  const H = '#5c1a12', L = '#8e2f1a', D = '#3a0f0c', DD = '#240909', GLOW = '#ffb03a', EYE = '#fff08a', BONE = '#f4e6c8';
  // tail (flaming)
  const ty = attack ? 6 : 10;
  curve(g, [[62, 28], [74, 22], [79, ty]], 5, D, OUT);
  curve(g, [[65, 26], [75, 21], [80, ty - 1]], 2.4, GLOW);
  glow_ball(g, 80, ty - 1, 6, ['rgba(255,110,30,0.45)', 'rgba(255,190,70,0.85)', '#fff2c0']);
  // hind hump
  oell(g, 50, 30, 20, 17, D, OUT, 2);
  ell(g, 48, 24, 14, 8, H);
  // spine spikes
  for (let i = 0; i < 5; i++) poly(g, [[36 + i * 7, 15 - i], [39 + i * 7, 4 - i * 0.5], [43 + i * 7, 15 - i]], i % 2 ? GLOW : L);
  // front legs
  for (const side of [-1, 1]) {
    const o = side < 0 ? sw : -sw;
    const lx = side < 0 ? 25 : 55;
    const raise = attack ? 9 : 0;
    limb(g, lx, 38, lx + o, 52 - raise, 7, D);
    const px = lx + o, py = 54 - raise;
    oell(g, px, py, 6, 4, H);
    for (let i = 0; i < 3; i++) poly(g, [[px - 5 + i * 4, py + 1], [px - 7 + i * 4, py + 8], [px - 1 + i * 4, py + 3]], BONE);
  }
  // head (low, front)
  const hy = attack ? 34 : 30;
  poly(g, [[26, hy - 10], [19, hy - 25], [34, hy - 13]], D);
  poly(g, [[50, hy - 10], [57, hy - 25], [42, hy - 13]], D);
  poly(g, [[27, hy - 11], [22, hy - 21], [32, hy - 13]], L);
  poly(g, [[49, hy - 11], [54, hy - 21], [44, hy - 13]], L);
  oell(g, 38, hy, 17, 14, H, OUT, 2);
  ell(g, 38, hy - 5, 11, 6, L);
  // brow + eyes
  poly(g, [[24, hy - 3], [37, hy + 1], [51, hy - 3], [51, hy + 1], [37, hy + 5], [24, hy + 1]], DD);
  r(g, 28, hy, 6, 3, '#1a0505'); r(g, 42, hy, 6, 3, '#1a0505');
  r(g, 29, hy, 4, 2, attack ? '#ffffff' : EYE); r(g, 43, hy, 4, 2, attack ? '#ffffff' : EYE);
  // snout
  ell(g, 38, hy + 9, 9, 6, D);
  r(g, 34, hy + 6, 3, 2, '#1a0404'); r(g, 40, hy + 6, 3, 2, '#1a0404');
  if (attack) {
    ell(g, 38, hy + 15, 12, 7, '#220606');
    ell(g, 38, hy + 17, 7, 3.5, '#8a1c1c');
    for (let i = 0; i < 6; i++) {
      poly(g, [[28 + i * 4, hy + 11], [30 + i * 4, hy + 18], [32 + i * 4, hy + 11]], BONE);
      poly(g, [[28 + i * 4, hy + 21], [30 + i * 4, hy + 15], [32 + i * 4, hy + 21]], BONE);
    }
  } else {
    r(g, 28, hy + 12, 20, 3, '#220606');
    for (const tx of [30, 41]) poly(g, [[tx, hy + 14], [tx + 2, hy + 9], [tx + 5, hy + 14]], BONE);
    for (const tx of [34, 38]) poly(g, [[tx, hy + 13], [tx + 1.6, hy + 17], [tx + 3.4, hy + 13]], BONE);
  }
  return c;
}

function hound_corpse() {
  const c = make_canvas(84, 34), g = c.getContext('2d');
  ell(g, 42, 27, 38, 6, 'rgba(70,8,10,0.88)');
  ell(g, 40, 25, 24, 5, 'rgba(140,22,20,0.9)');
  oell(g, 40, 20, 26, 9, '#4a1410');
  ell(g, 38, 16, 15, 5, '#6e2116');
  for (let i = 0; i < 4; i++) poly(g, [[28 + i * 7, 10], [31 + i * 7, 2], [34 + i * 7, 10]], '#8a2a18');
  oell(g, 16, 19, 10, 7, '#5c1a12');
  r(g, 10, 21, 5, 2, '#7d1b1b');
  for (const tx of [9, 13]) poly(g, [[tx, 23], [tx + 1.5, 28], [tx + 3, 23]], '#f4e6c8');
  curve(g, [[62, 20], [72, 24], [80, 18]], 3, '#3a0f0c');
  r(g, 30, 28, 8, 2, '#c93a3a'); r(g, 50, 29, 6, 2, '#c93a3a');
  return c;
}

// ============================================================ WISP (flying caster — the ground is no longer safe)
function wisp_frame(mode) {
  const c = make_canvas(84, 68), g = c.getContext('2d');
  const attack = mode === 'attack';
  const flap = mode === 'walkB' ? 1 : -1;
  const H = '#17263c', L = '#2c4d78', D = '#0c1524', CY = '#5ee6ff', CL = '#d5fbff', HOT = '#ffffff';
  // cold flame halo behind the body
  const gr = g.createRadialGradient(42, 34, 2, 42, 34, 32);
  gr.addColorStop(0, 'rgba(110,230,255,0.55)'); gr.addColorStop(0.55, 'rgba(40,120,200,0.28)'); gr.addColorStop(1, 'rgba(10,30,80,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 84, 68);
  // bat wings: membrane + bone strut, flap swaps tip height
  for (const side of [-1, 1]) {
    const ox = side < 0 ? 0 : 84;
    const tipX = 42 + side * 40, tipY = attack ? 10 : (flap > 0 ? 14 : 34);
    const midY = flap > 0 ? 26 : 40;
    poly(g, [[42 + side * 8, 30], [tipX, tipY], [42 + side * 33, midY + 6], [42 + side * 28, midY + 16], [42 + side * 16, midY + 10], [42 + side * 10, 40]], D);
    poly(g, [[42 + side * 10, 31], [tipX - side * 3, tipY + 3], [42 + side * 30, midY + 8], [42 + side * 24, midY + 13]], L);
    curve(g, [[42 + side * 8, 30], [tipX - side * 6, tipY + 2]], 2.2, H, OUT);
    curve(g, [[42 + side * 14, midY + 8], [42 + side * 30, midY + 15]], 1.4, H);
  }
  // trailing tatters
  for (let i = 0; i < 3; i++) {
    const bx = 36 + i * 6, len = 10 + (i % 2) * 5 + (flap > 0 ? 3 : 0);
    poly(g, [[bx, 46], [bx + 3, 46], [bx + 1 + (i - 1) * 3, 46 + len]], i % 2 ? H : D);
  }
  // hooded skull body
  poly(g, [[42, 12], [56, 26], [55, 42], [42, 50], [29, 42], [28, 26]], OUT);
  poly(g, [[42, 14], [54, 27], [53, 41], [42, 48], [31, 41], [30, 27]], H);
  poly(g, [[42, 15], [49, 25], [42, 30], [35, 25]], L);
  // burning core
  glow_ball(g, 42, 34, attack ? 12 : 9, ['rgba(90,220,255,0.55)', 'rgba(94,230,255,0.85)', CL, HOT]);
  // eyes
  const ecol = attack ? HOT : CY;
  r(g, 35, 28, 5, 3, attack ? ecol : '#081018'); r(g, 44, 28, 5, 3, attack ? ecol : '#081018');
  r(g, 36, 28, 3, 2, ecol); r(g, 45, 28, 3, 2, ecol);
  // crown of ice spikes
  for (const [sx, sy] of [[34, 14], [42, 8], [50, 14]]) poly(g, [[sx - 3, sy + 6], [sx, sy], [sx + 3, sy + 6]], CY);
  // mouth / cast
  if (attack) {
    oell(g, 42, 41, 6, 5, '#0a1420', OUT, 1.4);
    glow_ball(g, 42, 41, 5, ['rgba(120,240,255,0.8)', CL, HOT]);
  } else {
    r(g, 39, 41, 6, 2, '#081018');
    r(g, 38, 42, 8, 1, CY);
  }
  // motes around it
  for (const [mx, my, mr] of [[18, 22, 2], [66, 30, 2], [24, 50, 1.6], [62, 50, 1.6], [42, 62, 1.8]]) {
    g.fillStyle = 'rgba(140,240,255,0.75)'; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.fill();
  }
  return c;
}

function wisp_corpse() {
  const c = make_canvas(84, 34), g = c.getContext('2d');
  ell(g, 42, 27, 36, 6, 'rgba(30,70,110,0.55)');
  ell(g, 40, 25, 22, 5, 'rgba(50,110,170,0.6)');
  // shattered hood + scorched wing bones
  poly(g, [[28, 24], [42, 12], [56, 24], [50, 26], [42, 20], [34, 26]], '#1a2c44');
  curve(g, [[30, 22], [12, 12], [6, 20]], 2.6, '#2c4d78', OUT);
  curve(g, [[54, 22], [72, 12], [78, 20]], 2.6, '#2c4d78', OUT);
  glow_ball(g, 42, 23, 6, ['rgba(90,220,255,0.4)', 'rgba(94,230,255,0.7)', '#d5fbff']);
  for (const [sx, sy] of [[20, 26], [60, 28], [70, 24], [14, 24]]) r(g, sx, sy, 2, 2, '#5ee6ff');
  return c;
}

// ============================================================ export
// ============================================================ keepers of the lower sectors
// HIVE MATRON: a swollen brood-mother on six legs, sacs full of things that want out
function matron_frame(mode) {
  const c = make_canvas(136, 116), g = c.getContext('2d'), attack = mode === 'attack', f = mode === 'walkB' ? 1 : -1;
  const D = '#241322', M = '#5c2a44', L = '#9a4a5e', H = '#d98a84', A1 = '#4f8a1e', A2 = '#a8f03c', A3 = '#f2ffc0', B = '#efe0b8', BD = '#a08c5e';
  // back legs, jointed high like a spider's
  for (const s of [-1, 1]) for (const [kx, ky, fx, i] of [[50, 26, 62, 0], [44, 46, 54, 1], [32, 60, 40, 2]]) {
    const o = (i % 2 ? f : -f) * 3; curve(g, [[68 + s * 18, 66], [68 + s * kx, ky + o], [68 + s * fx, 110 - i]], 6, i === 1 ? L : M, OUT); poly(g, [[68 + s * (fx - 4), 104], [68 + s * (fx + 4), 104], [68 + s * (fx + 3), 116]], B); ell(g, 68 + s * kx, ky + o, 4.5, 4.5, OUT); ell(g, 68 + s * kx, ky + o, 3, 3, H);
  }
  // abdomen
  oell(g, 68, 74, 34, 33, D, OUT, 3); ell(g, 66, 70, 30, 28, M); ell(g, 60, 60, 19, 14, L); ell(g, 55, 54, 9, 6, H);
  for (let i = 0; i < 4; i++) curve(g, [[40 + i * 2, 66 + i * 10], [68, 72 + i * 10], [96 - i * 2, 66 + i * 10]], 2, D);
  // egg sacs, something curled in each
  for (const [x, y, q] of [[50, 78, 9], [68, 86, 11], [87, 77, 9], [57, 96, 7], [80, 97, 7]]) { oell(g, x, y, q, q + 1, A1, OUT, 2); ell(g, x, y, q - 1.5, q - 1, attack ? A2 : '#7cc22a'); ell(g, x - 2, y - 3, q * 0.4, q * 0.35, A3); curve(g, [[x - 2, y + 3], [x + 2, y + 1], [x + 1, y - 2]], 1.8, '#274a0c'); }
  // torso and arms: two hooked scythes
  poly(g, [[52, 58], [84, 58], [79, 32], [57, 32]], OUT); poly(g, [[55, 56], [81, 56], [76, 34], [60, 34]], M); for (let i = 0; i < 3; i++) curve(g, [[60, 40 + i * 6], [68, 43 + i * 6], [76, 40 + i * 6]], 2.4, B, OUT);
  for (const s of [-1, 1]) {
    const [ex, ey, hx, hy] = attack ? [68 + s * 34, 18, 68 + s * 22, 2] : [68 + s * 32, 44 + f, 68 + s * 26, 60 + f];
    limb(g, 68 + s * 13, 38, ex, ey, 6, L, OUT, 2.4); limb(g, ex, ey, hx, hy, 5, M, OUT, 2.4);
    const up = attack ? -1 : 1; poly(g, [[hx - 4, hy], [hx + 5, hy], [hx - s * 6, hy + up * 26], [hx - s * 14, hy + up * 30]], OUT); poly(g, [[hx - 2, hy], [hx + 3, hy], [hx - s * 7, hy + up * 24], [hx - s * 12, hy + up * 27]], B);
  }
  // head: a horned skull split by mandibles, six eyes
  const y = attack ? 26 : 24;
  for (const s of [-1, 1]) { curve(g, [[68 + s * 8, y - 6], [68 + s * 18, y - 14], [68 + s * 15, y - 23]], 4, BD, OUT); curve(g, [[68 + s * 5, y - 9], [68 + s * 7, y - 20]], 3, BD, OUT); }
  poly(g, [[55, y - 8], [62, y - 13], [74, y - 13], [81, y - 8], [79, y + 6], [68, y + 14], [57, y + 6]], OUT); poly(g, [[57, y - 7], [63, y - 11], [73, y - 11], [79, y - 7], [77, y + 5], [68, y + 12], [59, y + 5]], B); poly(g, [[72, y - 11], [79, y - 7], [77, y + 5], [70, y + 11]], BD);
  for (const s of [-1, 1]) { for (const [ox, oy, q] of [[6, -2, 3.2], [9, 3, 1.8], [3.5, -7, 1.6]]) { ell(g, 68 + s * ox, y + oy, q + 1, q + 1, '#120a10'); ell(g, 68 + s * ox, y + oy, q, q, A2); ell(g, 68 + s * ox - 0.5, y + oy - 0.5, q * 0.45, q * 0.45, A3); } const w = attack ? 9 : 4; curve(g, [[68 + s * 6, y + 8], [68 + s * (w + 5), y + 14], [68 + s * w, y + 21]], 3.4, B, OUT); }
  if (attack) { ell(g, 68, y + 11, 4.5, 6, '#120a10'); ell(g, 68, y + 12, 2.5, 4, A2); } r(g, 67, y + 16, 1, 8, A2); r(g, 71, y + 15, 1, 5, A2);
  return c;
}
function matron_corpse() {
  const c = make_canvas(124, 58), g = c.getContext('2d');
  ell(g, 62, 49, 56, 8, 'rgba(90,150,30,0.65)'); oell(g, 62, 38, 34, 15, '#5c2a44'); ell(g, 54, 33, 18, 7, '#9a4a5e');
  for (const s of [-1, 1]) for (const i of [0, 1, 2]) curve(g, [[62 + s * 24, 38], [62 + s * (34 + i * 7), 14 + i * 6], [62 + s * (30 + i * 9), 24 + i * 7]], 4, i % 2 ? '#9a4a5e' : '#5c2a44', OUT);
  for (const [x, y] of [[48, 42], [66, 45], [80, 41]]) { oell(g, x, y, 7, 6, '#4f8a1e'); poly(g, [[x - 5, y - 2], [x, y + 2], [x + 5, y - 3], [x + 2, y - 6]], '#16240a'); }
  poly(g, [[96, 34], [112, 34], [114, 46], [104, 53], [94, 46]], OUT); poly(g, [[98, 36], [110, 36], [112, 45], [104, 51], [96, 45]], '#efe0b8'); r(g, 99, 40, 4, 3, '#120a10'); r(g, 106, 40, 4, 3, '#120a10');
  return c;
}
// IRON JUDGE: a hooded executioner behind a door-sized shield
function judge_frame(mode) {
  const c = make_canvas(120, 126), g = c.getContext('2d'), attack = mode === 'attack', o = mode === 'walkB' ? 4 : -4;
  const K = '#15171c', D = '#2b3038', M = '#545e6b', L = '#93a1b1', H = '#dbe6f0', R1 = '#7a120c', R2 = '#c62a18', E = '#ff4a1e', E2 = '#ffe08a', G1 = '#c99a3a', C = '#3a1212';
  // robe and boots
  for (const s of [-1, 1]) { const x = 64 + s * 13 + (s < 0 ? o : -o); limb(g, 64 + s * 10, 84, x, 112, 11, D, OUT, 2.4); r(g, x - 11, 112, 23, 12, OUT); r(g, x - 9, 113, 19, 9, M); r(g, x - 9, 113, 19, 2, L); for (const t of [-6, 0, 6]) poly(g, [[x + t - 2, 121], [x + t + 1, 126], [x + t + 4, 121]], H); }
  poly(g, [[40, 50], [88, 50], [96, 100], [86, 94], [76, 106], [64, 96], [52, 106], [43, 94], [33, 100]], OUT); poly(g, [[43, 52], [85, 52], [92, 95], [85, 90], [76, 101], [64, 91], [52, 101], [43, 90], [37, 95]], R1); poly(g, [[58, 52], [70, 52], [73, 92], [64, 86], [55, 92]], R2);
  // plate chest with rivets and a chained scale
  poly(g, [[40, 40], [88, 40], [92, 58], [80, 74], [48, 74], [36, 58]], OUT); poly(g, [[43, 42], [85, 42], [89, 57], [78, 71], [50, 71], [39, 57]], M); poly(g, [[43, 42], [64, 42], [60, 71], [50, 71], [39, 57]], L); poly(g, [[62, 42], [66, 42], [66, 71], [62, 71]], K);
  for (const [x, y] of [[46, 47], [82, 47], [48, 64], [80, 64]]) { ell(g, x, y, 2, 2, K); ell(g, x - 0.5, y - 0.5, 1, 1, H); }
  curve(g, [[52, 54], [64, 50], [76, 54]], 2, G1, OUT); for (const x of [52, 76]) { r(g, x - 1, 54, 1, 6, G1); poly(g, [[x - 5, 60], [x + 5, 60], [x, 65]], G1); }
  // pauldrons with spikes
  for (const s of [-1, 1]) { const x = 64 + s * 31; oell(g, x, 44, 13, 11, D, OUT, 2.4); ell(g, x - 2, 41, 9, 6, M); for (const t of [-7, 0, 7]) poly(g, [[x + t - 3, 36], [x + t + s * 2, 22 + Math.abs(t) * 0.6], [x + t + 3, 36]], H); }
  // hood and iron mask: one burning slit
  const y = attack ? 24 : 27;
  poly(g, [[64, y - 27], [82, y - 8], [86, y + 18], [42, y + 18], [46, y - 8]], OUT); poly(g, [[64, y - 23], [79, y - 7], [82, y + 16], [46, y + 16], [49, y - 7]], C); poly(g, [[64, y - 23], [68, y - 12], [60, y - 12]], R1);
  poly(g, [[52, y - 8], [76, y - 8], [77, y + 8], [70, y + 17], [58, y + 17], [51, y + 8]], K); poly(g, [[54, y - 6], [74, y - 6], [75, y + 7], [69, y + 15], [59, y + 15], [53, y + 7]], L); poly(g, [[66, y - 6], [74, y - 6], [75, y + 7], [69, y + 15], [66, y + 15]], M);
  r(g, 54, y - 1, 20, 6, K); r(g, 56, y, 16, 4, E); r(g, 58, y + 1, 5, 2, E2); r(g, 66, y + 1, 5, 2, E2); for (let i = 0; i < 4; i++) r(g, 58 + i * 4, y + 8, 1, 6, K);
  // right arm: a guillotine blade on a pole
  if (attack) { limb(g, 94, 44, 104, 26, 9, D, OUT, 2.4); limb(g, 104, 26, 96, 10, 8, M, OUT, 2.4); limb(g, 116, 30, 72, 4, 4, '#5a3a20', OUT, 2); poly(g, [[62, -2], [94, 2], [86, 22], [56, 12]], OUT); poly(g, [[65, 0], [91, 4], [84, 19], [59, 10]], L); poly(g, [[84, 19], [59, 10], [60, 7], [86, 15]], R2); }
  else { limb(g, 95, 46, 106, 66, 9, D, OUT, 2.4); limb(g, 106, 66, 104, 80, 8, M, OUT, 2.4); limb(g, 105, 104, 105, 22, 4, '#5a3a20', OUT, 2); poly(g, [[92, 8], [119, 8], [119, 34], [92, 24]], OUT); poly(g, [[94, 10], [117, 10], [117, 31], [94, 22]], L); poly(g, [[94, 22], [117, 31], [117, 27], [94, 18]], R2); }
  // left arm: the shield, a door with a screaming face
  const sx = attack ? 18 : 24, sy = attack ? 74 : 68;
  poly(g, [[sx - 20, sy - 32], [sx + 20, sy - 32], [sx + 22, sy + 24], [sx, sy + 44], [sx - 22, sy + 24]], OUT); poly(g, [[sx - 17, sy - 29], [sx + 17, sy - 29], [sx + 19, sy + 22], [sx, sy + 40], [sx - 19, sy + 22]], D); poly(g, [[sx - 13, sy - 25], [sx + 13, sy - 25], [sx + 15, sy + 20], [sx, sy + 34], [sx - 15, sy + 20]], M); poly(g, [[sx - 13, sy - 25], [sx, sy - 25], [sx - 4, sy + 30], [sx - 15, sy + 20]], L);
  poly(g, [[sx - 10, sy - 10], [sx - 2, sy - 6], [sx - 3, sy], [sx - 9, sy - 2]], K); poly(g, [[sx + 10, sy - 10], [sx + 2, sy - 6], [sx + 3, sy], [sx + 9, sy - 2]], K); r(g, sx - 7, sy - 6, 3, 2, E); r(g, sx + 4, sy - 6, 3, 2, E); ell(g, sx, sy + 12, 7, 10, K); ell(g, sx, sy + 15, 4, 6, R1); for (const t of [-4, 0, 4]) { poly(g, [[sx + t - 1.5, sy + 3], [sx + t, sy + 8], [sx + t + 1.5, sy + 3]], H); poly(g, [[sx + t - 1.5, sy + 21], [sx + t, sy + 17], [sx + t + 1.5, sy + 21]], H); }
  for (const [x, yy] of [[-13, -27], [13, -27], [-16, 20], [16, 20]]) ell(g, sx + x, sy + yy, 1.8, 1.8, G1);
  return c;
}
function judge_corpse() {
  const c = make_canvas(116, 54), g = c.getContext('2d');
  ell(g, 58, 46, 52, 7, 'rgba(110,14,8,0.7)'); poly(g, [[14, 40], [40, 24], [86, 26], [100, 42], [70, 50], [30, 50]], OUT); poly(g, [[18, 40], [41, 27], [84, 29], [95, 41], [70, 47], [31, 47]], '#7a120c');
  poly(g, [[44, 28], [74, 26], [80, 40], [50, 44]], OUT); poly(g, [[47, 30], [72, 28], [77, 38], [52, 41]], '#93a1b1'); poly(g, [[84, 24], [102, 26], [106, 42], [90, 46], [80, 36]], OUT); poly(g, [[86, 27], [100, 29], [103, 40], [90, 43], [83, 35]], '#545e6b'); r(g, 87, 33, 14, 3, '#1a0a08');
  poly(g, [[4, 22], [30, 14], [40, 34], [20, 48], [6, 42]], OUT); poly(g, [[7, 24], [29, 17], [37, 33], [20, 45], [9, 40]], '#545e6b'); ell(g, 20, 33, 5, 6, '#15171c');
  return c;
}
// what keepers hide behind
function tomb_frame(mode) {
  const c = make_canvas(56, 76), g = c.getContext('2d'), k = mode === 'walkB' ? 1 : 0;
  poly(g, [[4, 76], [6, 26], [16, 8], [40, 8], [50, 26], [52, 76]], OUT); poly(g, [[7, 74], [9, 27], [18, 11], [38, 11], [47, 27], [49, 74]], '#565a66'); poly(g, [[9, 27], [18, 11], [30, 11], [22, 30], [18, 74], [7, 74]], '#8d93a3');
  for (const [x, y] of [[14, 44], [38, 36], [34, 60]]) curve(g, [[x, y], [x + 4, y + 6], [x + 1, y + 12]], 1.4, '#2a2c34');
  ell(g, 28, 36, 13, 14, OUT); ell(g, 28, 35, 11, 12, '#f4ebcf'); ell(g, 32, 37, 7, 9, '#d9cba6'); ell(g, 23, 35, 3.6, 4, '#16141a'); ell(g, 33, 35, 3.6, 4, '#16141a'); ell(g, 23, 35, 2, 2.2, k ? '#eaffff' : '#7fe0ff'); ell(g, 33, 35, 2, 2.2, k ? '#eaffff' : '#7fe0ff'); poly(g, [[28, 39], [26, 43], [30, 43]], '#16141a'); for (let i = 0; i < 5; i++) r(g, 21 + i * 3, 46, 2, 5, '#f4ebcf');
  curve(g, [[8, 60], [20, 54], [36, 56], [48, 50]], 2.6, '#d9cba6', OUT); for (const x of [12, 24, 36, 44]) poly(g, [[x - 3, 8 + (x % 5)], [x, -2 + (x % 7)], [x + 3, 9]], '#d9cba6');
  return c;
}
function eye_frame(mode) {
  const c = make_canvas(64, 56), g = c.getContext('2d'), a = mode === 'attack', f = mode === 'walkB' ? 5 : 0;
  for (const s of [-1, 1]) { poly(g, [[32 + s * 10, 26], [32 + s * 30, 8 + f], [32 + s * 27, 22 + f], [32 + s * 31, 28 + f], [32 + s * 24, 32], [32 + s * 26, 42 - f], [32 + s * 10, 36]], OUT); poly(g, [[32 + s * 12, 27], [32 + s * 27, 12 + f], [32 + s * 24, 23 + f], [32 + s * 27, 28 + f], [32 + s * 20, 31], [32 + s * 22, 38 - f], [32 + s * 11, 34]], '#4d2b7a'); }
  oell(g, 32, 30, 15, 15, '#f3e4ff', OUT, 2.4); for (let i = 0; i < 6; i++) { const q = i * 1.05; curve(g, [[32 + Math.cos(q) * 14, 30 + Math.sin(q) * 14], [32 + Math.cos(q + 0.2) * 9, 30 + Math.sin(q + 0.2) * 9]], 1.2, '#c0304a'); }
  ell(g, 32, 30, 8.5, 8.5, '#6a1fb0'); ell(g, 32, 30, 6, 6, a ? '#ffe0ff' : '#b06bff'); ell(g, 32, 30, a ? 1.6 : 2.6, 6, '#120a1e'); ell(g, 29, 27, 1.8, 1.8, '#fff'); poly(g, [[16, 26], [32, a ? 10 : 15], [48, 26], [32, a ? 14 : 21]], '#2a1744');
  for (const t of [-6, 0, 6]) curve(g, [[32 + t, 45], [32 + t * 1.3, 51 + (f ? 2 : 0)]], 2, '#c0304a', OUT);
  return c;
}
function egg_frame(mode) {
  const c = make_canvas(44, 48), g = c.getContext('2d'), k = mode === 'walkB' ? 2 : 0;
  for (const s of [-1, 0, 1]) curve(g, [[22 + s * 8, 40], [22 + s * 18, 46]], 4, '#5c2a44', OUT);
  oell(g, 22, 26 - k / 2, 14 + k / 2, 18 + k / 2, '#4f8a1e', OUT, 2.2); ell(g, 22, 26, 11.5 + k / 2, 15, k ? '#a8f03c' : '#7cc22a'); ell(g, 17, 18, 4, 5, '#f2ffc0');
  curve(g, [[19, 34], [27, 32], [28, 24], [21, 22], [20, 27]], 3.6, '#274a0c'); ell(g, 26, 23, 1.5, 1.5, '#ff4a1e'); curve(g, [[12, 38], [14, 28], [11, 20]], 1.6, '#5c2a44'); curve(g, [[33, 36], [31, 28], [34, 18]], 1.6, '#5c2a44');
  return c;
}
function rubble_corpse(col) { const c = make_canvas(60, 26), g = c.getContext('2d'); ell(g, 30, 20, 27, 5, 'rgba(10,6,8,0.6)'); for (let i = 0; i < 8; i++) { const x = 7 + i * 6, y = 14 - (i % 3) * 3; poly(g, [[x - 5, 22], [x - 3, y], [x + 4, y - 2], [x + 7, 22]], OUT); poly(g, [[x - 3, 21], [x - 2, y + 2], [x + 3, y], [x + 5, 21]], col[i % col.length]); } return c; }

// ============================================================ altars, the Collector, remnants
function altar_icon(kind) {
  const c = make_canvas(80, 80), g = c.getContext('2d'), A = { gun: ['#ff8a3a', '#ffd08a'], fury: ['#ff2a1a', '#ff9a6a'], bones: ['#e8d8a0', '#ffffff'], curse: ['#9a40e0', '#e0b0ff'] }[kind];
  poly(g, [[10, 80], [14, 62], [66, 62], [70, 80]], OUT); poly(g, [[13, 79], [17, 64], [63, 64], [67, 79]], '#3a3038'); r(g, 17, 64, 46, 3, '#6a5a66');
  poly(g, [[20, 64], [24, 40], [56, 40], [60, 64]], OUT); poly(g, [[23, 63], [27, 42], [53, 42], [57, 63]], '#4a3e48'); poly(g, [[23, 63], [27, 42], [36, 42], [33, 63]], '#6a5a66');
  // a screaming face in the stone
  ell(g, 40, 52, 9, 10, '#1a1216'); ell(g, 36, 49, 2.4, 3, A[0]); ell(g, 44, 49, 2.4, 3, A[0]); ell(g, 40, 57, 3.4, 4.5, '#050304'); for (const x of [38, 41]) r(g, x, 54, 1, 2, '#efe0b8');
  poly(g, [[12, 42], [18, 32], [62, 32], [68, 42]], OUT); poly(g, [[15, 41], [20, 34], [60, 34], [65, 41]], '#5a4c58'); r(g, 20, 34, 40, 2, '#8a7888');
  for (const [x, h] of [[22, 16], [34, 9], [47, 20], [58, 12]]) { r(g, x, 38, 3, h, '#7a0e0a'); ell(g, x + 1.5, 38 + h, 2.2, 2.8, '#b01810'); }
  for (const s of [-1, 1]) curve(g, [[40 + s * 24, 34], [40 + s * 33, 24], [40 + s * 27, 10]], 5, '#cdb98a', OUT);
  for (const s of [-1, 1]) { r(g, 40 + s * 21 - 2, 26, 5, 8, '#efe0b8'); poly(g, [[40 + s * 21 - 2, 26], [40 + s * 21 + 0.5, 17], [40 + s * 21 + 3, 26]], '#ffb030'); }
  if (kind === 'gun') { r(g, 26, 20, 26, 7, OUT); r(g, 27, 21, 24, 5, '#93a1b1'); r(g, 44, 17, 12, 4, OUT); r(g, 45, 18, 11, 2, '#c4ced8'); poly(g, [[28, 26], [35, 26], [32, 33], [26, 33]], OUT); poly(g, [[29, 26], [34, 26], [31, 32], [28, 32]], '#8a5632'); }
  else if (kind === 'fury') { poly(g, [[40, 2], [50, 16], [47, 30], [33, 30], [30, 16]], OUT); poly(g, [[40, 5], [48, 17], [45, 29], [35, 29], [32, 17]], A[0]); poly(g, [[40, 14], [44, 22], [41, 29], [38, 29], [36, 22]], '#ffe08a'); }
  else if (kind === 'bones') { for (const [x, y, q] of [[28, 20, 0.3], [44, 17, -0.2]]) { g.save(); g.translate(x + 5, y + 5); g.rotate(q); r(g, -7, -7, 14, 14, OUT); r(g, -6, -6, 12, 12, '#f4ebcf'); r(g, -6, 3, 12, 3, '#b8a67c'); for (const [a, b] of [[-3, -3], [2, 1], [-1, -1]]) r(g, a, b, 2, 2, '#7a120c'); g.restore(); } }
  else { oell(g, 40, 18, 11, 11, '#2a1744', OUT, 2); ell(g, 40, 18, 7, 7, A[0]); ell(g, 40, 18, 2, 6, '#120a1e'); for (let i = 0; i < 5; i++) { const x = 30 + i * 5; poly(g, [[x - 2, 9], [x, 1 + Math.abs(i - 2)], [x + 2, 9]], '#d9b45a'); } }
  return c;
}
function collector_icon(near) {
  const c = make_canvas(96, 128), g = c.getContext('2d'), G1 = '#40ffd0', G2 = '#d8fff4';
  poly(g, [[48, 4], [66, 18], [72, 44], [84, 70], [80, 112], [70, 100], [62, 126], [52, 106], [42, 128], [34, 104], [22, 118], [14, 72], [24, 44], [30, 18]], OUT);
  poly(g, [[48, 8], [63, 20], [69, 46], [80, 71], [77, 104], [70, 94], [62, 119], [52, 100], [42, 121], [34, 97], [24, 110], [18, 72], [27, 45], [33, 20]], '#14202a'); poly(g, [[48, 8], [38, 22], [34, 50], [28, 74], [30, 98], [24, 110], [18, 72], [27, 45], [33, 20]], '#24404a');
  for (const [x, y, l] of [[40, 70, 30], [52, 64, 36], [62, 74, 26]]) curve(g, [[x, y], [x + 1, y + l]], 1.6, '#0a1218');
  // hood: only teeth and eyes
  poly(g, [[48, 12], [60, 24], [60, 42], [48, 52], [36, 42], [36, 24]], '#040608'); for (const s of [-1, 1]) { ell(g, 48 + s * 5.5, 29, near ? 3.4 : 2.4, near ? 4 : 2.6, G1); ell(g, 48 + s * 5.5, 29, 1.2, 1.4, G2); }
  const my = near ? 44 : 40; ell(g, 48, my, 8, near ? 8 : 3, '#1a0406'); for (let i = 0; i < 6; i++) { const x = 42 + i * 2.4; poly(g, [[x - 1, my - (near ? 7 : 3)], [x, my - (near ? 1 : 0)], [x + 1.2, my - (near ? 7 : 3)]], '#efe0b8'); poly(g, [[x - 1, my + (near ? 7 : 3)], [x, my + 1], [x + 1.2, my + (near ? 7 : 3)]], '#efe0b8'); }
  // arms: ledger-chain and lantern
  const ax = near ? 6 : 14, ay = near ? 40 : 66; limb(g, 28, 48, ax + 6, ay - 4, 5, '#24404a', OUT, 2.4); for (let i = 0; i < 4; i++) limb(g, ax + 5, ay, ax - 3 + i * 5, ay + 13 - (i % 2) * 2, 1.6, '#cfd8c8', OUT, 1.2);
  limb(g, 69, 50, 82, 60, 5, '#24404a', OUT, 2.4); curve(g, [[82, 60], [84, 70]], 2, '#c99a3a', OUT); poly(g, [[76, 70], [92, 70], [90, 90], [78, 90]], OUT); poly(g, [[78, 72], [90, 72], [88, 88], [80, 88]], '#c99a3a'); poly(g, [[80, 74], [88, 74], [87, 86], [81, 86]], G1); ell(g, 84, 80, 2.4, 3.6, G2);
  for (let i = 0; i < 6; i++) { ell(g, 30 + i * 6, 58 + Math.sin(i) * 3 + 4, 3, 3, OUT); ell(g, 30 + i * 6, 58 + Math.sin(i) * 3 + 4, 1.8, 1.8, i % 2 ? '#c99a3a' : '#efe0b8'); }
  return c;
}
function remnant_icon() {
  const c = make_canvas(44, 56), g = c.getContext('2d'), gr = g.createRadialGradient(22, 28, 2, 22, 28, 26); gr.addColorStop(0, 'rgba(140,255,230,0.7)'); gr.addColorStop(1, 'rgba(40,220,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, 44, 56);
  poly(g, [[22, 4], [34, 20], [32, 40], [36, 54], [26, 46], [20, 55], [14, 46], [8, 52], [12, 38], [10, 20]], 'rgba(150,255,232,0.75)'); poly(g, [[22, 9], [30, 21], [28, 38], [22, 44], [15, 38], [14, 21]], '#e8fffa'); ell(g, 18, 23, 2.6, 3.6, '#0a3a34'); ell(g, 26, 23, 2.6, 3.6, '#0a3a34'); ell(g, 22, 32, 2.8, 4, '#0a3a34'); return c;
}
export function build_risk_art() { return { altar: Object.fromEntries(['gun', 'fury', 'bones', 'curse'].map((k) => [k, sprite_tex(altar_icon(k))])), collector: [sprite_tex(collector_icon(false)), sprite_tex(collector_icon(true))], remnant: sprite_tex(remnant_icon()) }; }

function frame_set(fn, name) {
  return {
    walkA: sprite_tex(fn('walkA')),
    walkB: sprite_tex(fn('walkB')),
    attack: sprite_tex(fn('attack')),
  };
}

export function build_enemy_art() {
  return {
    grunt: { frames: frame_set(grunt_frame), corpse: sprite_tex(grunt_corpse()) },
    imp: { frames: frame_set(imp_frame), corpse: sprite_tex(imp_corpse()) },
    brute: { frames: frame_set(brute_frame), corpse: sprite_tex(brute_corpse()) },
    tyrant: { frames: frame_set(tyrant_frame), corpse: sprite_tex(tyrant_corpse()) },
    warden: { frames: frame_set(warden_frame), corpse: sprite_tex(warden_corpse()) },
    seraph: { frames: frame_set(seraph_frame), corpse: sprite_tex(seraph_corpse()) },
    matron: { frames: frame_set(matron_frame), corpse: sprite_tex(matron_corpse()) },
    judge: { frames: frame_set(judge_frame), corpse: sprite_tex(judge_corpse()) },
    tomb: { frames: frame_set(tomb_frame), corpse: sprite_tex(rubble_corpse(['#565a66', '#8d93a3', '#d9cba6'])) },
    eye: { frames: frame_set(eye_frame), corpse: sprite_tex(rubble_corpse(['#4d2b7a', '#f3e4ff', '#c0304a'])) },
    egg: { frames: frame_set(egg_frame), corpse: sprite_tex(rubble_corpse(['#4f8a1e', '#5c2a44', '#7cc22a'])) },
    hound: { frames: frame_set(hound_frame), corpse: sprite_tex(hound_corpse()) },
    wisp: { frames: frame_set(wisp_frame), corpse: sprite_tex(wisp_corpse()) },
  };
}

export function build_pickup_art() {
  const mk = (canvas) => sprite_tex(canvas);
  return {
    medkit: { tex: mk(icon_medkit(false)), w: 1.35 },
    medkit_big: { tex: mk(icon_medkit(true)), w: 1.65 },
    armor: { tex: mk(icon_armor()), w: 1.55 },
    ammo: { tex: mk(icon_ammo()), w: 1.55 },
    belt: { tex: mk(icon_belt()), w: 1.55 },
    shells: { tex: mk(icon_shells()), w: 1.45 },
    rockets: { tex: mk(icon_rockets()), w: 1.7 },
    cells: { tex: mk(icon_cells()), w: 1.6 },
    ripper: { tex: mk(weapon_icon('R')), w: 2.2 },
    thumper: { tex: mk(weapon_icon('T')), w: 2.3 },
    scattergun: { tex: mk(weapon_icon('S')), w: 2.2 },
    vulcan: { tex: mk(weapon_icon('V')), w: 2.3 },
    nova: { tex: mk(weapon_icon('N')), w: 2.4 },
    railgun: { tex: mk(weapon_icon('J')), w: 2.4 },
    bouncer: { tex: mk(weapon_icon('B')), w: 2.2 },
    slugs: { tex: mk(icon_slugs()), w: 1.45 },
    pyre: { tex: mk(weapon_icon('Y')), w: 2.3 }, sawmill: { tex: mk(weapon_icon('W')), w: 2.3 }, fuel: { tex: mk(icon_fuel()), w: 1.45 }, saws: { tex: mk(icon_saws()), w: 1.4 },
  };
}
