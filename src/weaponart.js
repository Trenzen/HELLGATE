// First-person weapon sprites, drawn large and chunky (240x150, upscaled 3x by the HUD).
import { make_canvas, rng } from './textures.js';

const OL = '#08090b';
const OLIVE = '#4c5c33', OLIVE_H = '#70884c', OLIVE_D = '#2c3a1e';

function r(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function ell(g, cx, cy, rx, ry, c) { g.fillStyle = c; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); }
function poly(g, pts, fill, ol = OL, lw = 2) {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (ol) { g.strokeStyle = ol; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); }
}
function grad(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}
// armored glove wrapped around a grip; dir = +1 fingers point right, -1 left
function glove(g, cx, cy, dir = 1, scale = 1) {
  const s = scale;
  g.save(); g.translate(cx, cy); g.scale(dir * s, s);
  // wrist / back of hand
  ell(g, 0, 0, 26, 21, OL);
  ell(g, 0, 0, 24, 19, OLIVE);
  ell(g, -4, -5, 15, 10, OLIVE_H);
  // fingers wrapping right
  for (let i = 0; i < 4; i++) {
    const fy = -15 + i * 9;
    ell(g, 15, fy, 12, 6, OL);
    ell(g, 15, fy, 10.5, 4.6, i < 2 ? '#5d7140' : '#485a30');
    r(g, 10, fy - 4, 8, 2, 'rgba(255,255,255,0.12)');
    r(g, 23, fy - 3, 2, 6, '#2a361d');
  }
  // knuckle plate
  r(g, -14, -8, 4, 16, '#2c3a1e');
  r(g, -10, -6, 2, 12, '#93ab68');
  g.restore();
}

// ------------------------------------------------------------------ RIPPER
function art_ripper() {
  const c = make_canvas(240, 150), g = c.getContext('2d');
  // rear body / stock
  poly(g, [[78, 150], [164, 150], [150, 96], [94, 96]], '#14181c');
  // receiver
  poly(g, [[92, 150], [150, 150], [140, 86], [102, 86]], grad(g, 92, 0, 150, 0, [[0, '#3b444e'], [0.25, '#586573'], [0.6, '#333b44'], [1, '#1e242a']]));
  // receiver panel lines
  r(g, 104, 102, 34, 2, '#161a1f'); r(g, 106, 110, 30, 1, '#6f7f8e'); r(g, 102, 128, 38, 2, '#161a1f');
  // ejection port
  r(g, 124, 112, 14, 6, OL); r(g, 126, 114, 10, 3, '#0c0f12'); r(g, 126, 114, 10, 1, '#6d7b89');
  // LED
  r(g, 110, 118, 5, 5, '#2a0c08'); r(g, 111, 119, 3, 3, '#ff4620'); r(g, 112, 119, 1, 1, '#ffd2a0');
  // hazard mark
  for (let i = 0; i < 3; i++) r(g, 126 + i * 5, 130, 3, 8, '#c79a2e');
  // handguard
  poly(g, [[101, 86], [141, 86], [134, 48], [108, 48]], grad(g, 101, 0, 141, 0, [[0, '#2e363e'], [0.3, '#596673'], [0.65, '#38424c'], [1, '#1f252b']]));
  // vents
  for (let i = 0; i < 4; i++) {
    const y = 56 + i * 7;
    r(g, 111 - i, y, 18 + i * 2, 3, '#0b0e11');
    r(g, 111 - i, y, 18 + i * 2, 1, '#7b8b9a');
  }
  // top rail + rear sight
  poly(g, [[110, 86], [132, 86], [130, 62], [112, 62]], '#20262c', OL, 2);
  for (let i = 0; i < 4; i++) r(g, 114, 65 + i * 5, 14, 2, '#4f5c68');
  // barrel
  poly(g, [[113, 62], [127, 62], [126, 26], [114, 26]], grad(g, 113, 0, 127, 0, [[0, '#2a323a'], [0.35, '#6b7a88'], [1, '#1c2228']]), OL, 2);
  // muzzle brake
  poly(g, [[108, 30], [132, 30], [130, 16], [110, 16]], '#1a1f25', OL, 2);
  r(g, 110, 22, 20, 2, '#0a0c0f'); r(g, 110, 27, 20, 2, '#0a0c0f');
  r(g, 108, 16, 22, 2, '#7d8c9b');
  // muzzle bore
  ell(g, 120, 15, 8, 4, '#050607');
  ell(g, 120, 14, 9, 4, '#3c4650');
  ell(g, 120, 15, 7, 3, '#040506');
  // front sight
  poly(g, [[117, 16], [123, 16], [122, 8], [118, 8]], '#2c343c', OL, 2);
  r(g, 119, 9, 2, 5, '#93a3b3');
  // charge handle
  r(g, 140, 90, 8, 5, '#5a6673'); r(g, 146, 88, 4, 9, '#22282e');
  // gloves
  glove(g, 88, 112, 1, 1.0);
  glove(g, 172, 138, -1, 0.9);
  // barrel reflections
  r(g, 116, 34, 2, 24, 'rgba(210,230,245,0.35)');
  return { canvas: c, muzzle: [120, 15], flash: 'bullet' };
}

// ------------------------------------------------------------------ SCATTERGUN
function art_scattergun() {
  const c = make_canvas(240, 150), g = c.getContext('2d');
  // wooden stock / fore-end
  poly(g, [[86, 150], [154, 150], [146, 84], [94, 84]], '#1c100a');
  poly(g, [[90, 150], [150, 150], [142, 88], [98, 88]], grad(g, 90, 0, 150, 0, [[0, '#5b3620'], [0.3, '#8a5632'], [0.7, '#5d3822'], [1, '#3a2214']]), OL, 2);
  // wood grain
  g.strokeStyle = 'rgba(40,20,10,0.55)'; g.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    g.beginPath(); g.moveTo(100 + i * 9, 150); g.quadraticCurveTo(106 + i * 8, 122, 100 + i * 8, 94); g.stroke();
  }
  // steel receiver plate
  poly(g, [[108, 150], [138, 150], [134, 104], [112, 104]], '#2a3138', OL, 2);
  r(g, 113, 112, 20, 2, '#6c7a88'); r(g, 116, 122, 14, 4, '#12161a');
  for (const [x, y] of [[114, 140], [130, 140], [114, 108], [130, 108]]) { r(g, x, y, 4, 4, '#0c0f12'); r(g, x, y, 2, 2, '#95a4b3'); }
  // barrels: left & right
  for (const bx of [103, 124]) {
    const w = 14;
    // barrel body
    poly(g, [[bx + 1, 96], [bx + w + 1, 96], [bx + w, 22], [bx, 22]], grad(g, bx, 0, bx + w, 0, [[0, '#252c33'], [0.3, '#7e8d9c'], [0.55, '#4e5a66'], [1, '#1b2127']]), OL, 2);
    // muzzle rim
    ell(g, bx + w / 2 + 0.5, 21, 9, 7, '#141920');
    ell(g, bx + w / 2 + 0.5, 21, 7, 5, '#596572');
    ell(g, bx + w / 2 + 0.5, 21, 5.5, 3.6, '#040506');
    // highlight
    r(g, bx + 4, 32, 2, 56, 'rgba(215,235,250,0.4)');
    // heat band
    r(g, bx + 1, 66, w, 3, '#1a2026');
  }
  // rib between barrels
  poly(g, [[119, 24], [123, 24], [123, 92], [119, 92]], '#3a444e', OL, 1.5);
  r(g, 120, 30, 2, 50, '#8796a5');
  // bead sight
  r(g, 119, 13, 4, 5, '#171c21'); ell(g, 121, 12, 3, 3, '#ffcf4a'); ell(g, 120, 11, 1, 1, '#fff4c8');
  // fore-end metal band
  poly(g, [[92, 94], [148, 94], [146, 84], [95, 84]], '#2b333b', OL, 2);
  r(g, 97, 87, 46, 2, 'rgba(180,200,220,0.35)');
  // gloves
  glove(g, 84, 116, 1, 1.08);
  glove(g, 174, 140, -1, 0.88);
  return { canvas: c, muzzle: [112, 20], flash: 'double' };
}

// ------------------------------------------------------------------ VULCAN
function art_vulcan() {
  const c = make_canvas(240, 150), g = c.getContext('2d');
  // housing
  poly(g, [[76, 150], [166, 150], [154, 76], [88, 76]], '#12161a');
  poly(g, [[80, 150], [162, 150], [150, 80], [92, 80]], grad(g, 80, 0, 162, 0, [[0, '#2c343c'], [0.25, '#525f6c'], [0.6, '#333c45'], [1, '#1d2329']]), OL, 2);
  // cooling fins on housing
  for (let i = 0; i < 5; i++) {
    const y = 92 + i * 10;
    const sp = (y - 80) * 0.14;
    r(g, 94 - sp, y, 54 + sp * 2, 4, '#14191e');
    r(g, 94 - sp, y, 54 + sp * 2, 1, '#7a8998');
  }
  // side warning plate
  r(g, 98, 134, 20, 8, '#c79a2e'); for (let i = 0; i < 3; i++) r(g, 101 + i * 6, 136, 3, 4, '#1b1b1b');
  r(g, 138, 134, 10, 8, '#a5301f'); r(g, 140, 136, 6, 4, '#ff6a40');
  // barrel cluster: body
  ell(g, 120, 76, 36, 14, '#101418');
  poly(g, [[90, 78], [150, 78], [136, 28], [104, 28]], grad(g, 90, 0, 150, 0, [[0, '#1d2329'], [0.25, '#4d5965'], [0.55, '#343e47'], [0.8, '#586572'], [1, '#1a2025']]), OL, 2);
  // individual barrels (vertical highlight stripes converging upward)
  const barrel_x_bottom = [98, 110, 122, 134, 143];
  for (let i = 0; i < 5; i++) {
    const xb = barrel_x_bottom[i], xt = 104 + i * 7.5;
    const pts = [[xb - 3.5, 78], [xb + 3.5, 78], [xt + 2.5, 30], [xt - 2.5, 30]];
    poly(g, pts, '#232a31', '#0b0e11', 1.5);
    // highlight
    g.strokeStyle = i % 2 === 0 ? 'rgba(200,220,238,0.5)' : 'rgba(140,160,180,0.4)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(xb - 1, 76); g.lineTo(xt - 0.5, 32); g.stroke();
  }
  // cluster face with six bores
  ell(g, 120, 30, 22, 15, '#3a444e'); ell(g, 120, 30, 20, 13.5, '#141a1f');
  const bores = [[-11, 0], [-5.5, -7.5], [5.5, -7.5], [11, 0], [5.5, 7.5], [-5.5, 7.5]];
  for (const [dx, dy] of bores) {
    ell(g, 120 + dx, 30 + dy, 6, 5, '#0a0e12');
    ell(g, 120 + dx, 30 + dy, 4.5, 3.6, '#566370');
    ell(g, 120 + dx, 30 + dy, 3.2, 2.5, '#030405');
    ell(g, 120 + dx - 1.5, 30 + dy - 1.5, 1, 1, 'rgba(220,240,255,0.6)');
  }
  // front collar
  ell(g, 120, 80, 37, 12, '#39444e');
  ell(g, 120, 77, 37, 12, '#242c34');
  r(g, 88, 77, 64, 3, 'rgba(170,195,215,0.3)');
  // ammo belt + box (left)
  poly(g, [[58, 150], [88, 150], [88, 112], [64, 118]], '#33402a', OL, 2);
  r(g, 64, 120, 20, 2, '#66794d'); r(g, 68, 132, 14, 6, '#c79a2e');
  // linked rounds
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x = 62 + t * 38, y = 118 - t * 22 + Math.sin(t * Math.PI) * 4;
    poly(g, [[x, y], [x + 8, y - 4], [x + 11, y + 3], [x + 3, y + 7]], i % 2 ? '#c9a13a' : '#e0b84a', OL, 1.5);
    r(g, x + 2, y + 1, 5, 2, '#fff0b0');
    r(g, x + 8, y - 2, 2, 6, '#8d6a1e');
  }
  // handles + gloves
  glove(g, 66, 134, 1, 0.95);
  glove(g, 186, 136, -1, 0.95);
  r(g, 96, 86, 48, 3, 'rgba(0,0,0,0.5)');
  return { canvas: c, muzzle: [120, 24], flash: 'minigun' };
}

// ------------------------------------------------------------------ THUMPER
function art_thumper() {
  const c = make_canvas(240, 150), g = c.getContext('2d');
  // rear frame
  poly(g, [[82, 150], [158, 150], [152, 108], [88, 108]], '#171c21');
  poly(g, [[86, 150], [154, 150], [148, 112], [92, 112]], grad(g, 86, 0, 154, 0, [[0, '#333c45'], [0.3, '#5b6875'], [0.65, '#3a444e'], [1, '#20262c']]), OL, 2);
  // hazard band
  for (let i = 0; i < 8; i++) {
    poly(g, [[90 + i * 8, 146], [96 + i * 8, 146], [100 + i * 8, 136], [94 + i * 8, 136]], i % 2 ? '#1c1c1c' : '#d6a62c', null);
  }
  r(g, 90, 135, 62, 2, OL); r(g, 90, 147, 62, 2, OL);
  // fat barrel
  poly(g, [[98, 108], [142, 108], [138, 30], [102, 30]], grad(g, 98, 0, 142, 0, [[0, '#20262c'], [0.25, '#576471'], [0.5, '#77869a'], [0.75, '#3b4550'], [1, '#1a2025']]), OL, 2);
  // barrel bands
  for (const y of [50, 72]) { poly(g, [[100, y], [140, y], [139, y + 7], [101, y + 7]], '#1c2228', OL, 1.5); r(g, 103, y + 1, 34, 2, 'rgba(190,210,230,0.35)'); }
  // muzzle: big bore ring at top
  ell(g, 120, 30, 21, 10, '#0b0e11');
  ell(g, 120, 30, 19, 8.5, '#57636f');
  ell(g, 120, 31, 16, 6.5, '#07090b');
  ell(g, 111, 27, 5, 2, 'rgba(190,210,230,0.5)');
  // bore inner rim
  ell(g, 120, 32, 13, 4.5, '#1a1f25'); ell(g, 120, 32, 11.5, 3.4, '#040506');
  // grenade cylinder in center
  // (cylinder replaces region over barrel bottom / frame)
  ell(g, 120, 104, 37, 25, OL);
  ell(g, 120, 102, 35, 23, '#2a3138');
  ell(g, 120, 99, 33, 20, '#3c4752');
  ell(g, 120, 98, 24, 13, '#2b333c');
  // chambers
  const ch = [[0, -13], [17, -6], [17, 8], [0, 14], [-17, 8], [-17, -6]];
  for (let i = 0; i < ch.length; i++) {
    const [dx, dy] = ch[i];
    const cx = 120 + dx, cy = 100 + dy;
    ell(g, cx, cy, 7.5, 7.5, '#0a0d10');
    ell(g, cx, cy, 6, 6, '#1d2329');
    if (i === 0 || i === 3) {
      // loaded grenade tips visible
      ell(g, cx, cy, 4.6, 4.6, '#20261c');
      ell(g, cx, cy - 1, 3.4, 3.4, '#8b9a4e');
      ell(g, cx - 1, cy - 2, 1.4, 1.4, '#e9f0b0');
    } else {
      ell(g, cx, cy, 4.3, 4.3, '#050607');
    }
  }
  // hub
  ell(g, 120, 99, 8, 7, '#586573'); ell(g, 120, 99, 5, 4.5, '#101418'); ell(g, 119, 98, 2, 1.5, '#9db0c2');
  // cylinder notches + shine
  r(g, 100, 88, 12, 2, 'rgba(210,230,250,0.35)'); r(g, 132, 108, 14, 2, 'rgba(10,12,14,0.6)');
  // side struts
  poly(g, [[82, 114], [92, 114], [96, 92], [88, 84]], '#2c343c', OL, 2);
  poly(g, [[158, 114], [148, 114], [144, 92], [152, 84]], '#2c343c', OL, 2);
  // gloves
  glove(g, 72, 128, 1, 0.95);
  glove(g, 178, 142, -1, 0.9);
  return { canvas: c, muzzle: [120, 26], flash: 'thump' };
}

// ------------------------------------------------------------------ NOVA LANCE
function art_nova() {
  const c = make_canvas(240, 150), g = c.getContext('2d');
  // chassis
  poly(g, [[88, 150], [152, 150], [144, 80], [96, 80]], '#100c1c');
  poly(g, [[92, 150], [148, 150], [140, 84], [100, 84]], grad(g, 92, 0, 148, 0, [[0, '#2a2148'], [0.3, '#57459a'], [0.55, '#3a2d6b'], [1, '#1a1433']]), OL, 2);
  // side panels
  poly(g, [[96, 142], [108, 142], [106, 104], [98, 100]], '#6a57b8', OL, 1.5);
  poly(g, [[144, 142], [132, 142], [134, 104], [142, 100]], '#4a3a8a', OL, 1.5);
  r(g, 99, 108, 2, 28, 'rgba(210,190,255,0.5)');
  // glowing vent core (lower)
  ell(g, 120, 130, 14, 12, '#0d1a2a'); ell(g, 120, 130, 10, 9, '#1f5c8a'); ell(g, 120, 130, 6, 5.5, '#4fd4ff'); ell(g, 119, 129, 2.5, 2.5, '#e8feff');
  for (let i = 0; i < 3; i++) { r(g, 104, 112 + i * 4, 8, 2, '#7a66d0'); r(g, 128, 112 + i * 4, 8, 2, '#5b49a8'); }
  // twin rails barrel
  for (const [x0, x1] of [[101, 112], [128, 139]]) {
    poly(g, [[x0, 84], [x1, 84], [x1 - 1, 26], [x0 + 1, 26]], grad(g, x0, 0, x1, 0, [[0, '#2c3450'], [0.35, '#8b9bc2'], [0.6, '#5a6a94'], [1, '#1f2740']]), OL, 2);
    r(g, x0 + 4, 32, 2, 46, 'rgba(220,235,255,0.45)');
  }
  // rails gap with energy channel
  poly(g, [[113, 84], [127, 84], [127, 26], [113, 26]], '#080c1a', OL, 2);
  const eg = grad(g, 113, 0, 127, 0, [[0, 'rgba(40,130,220,0.2)'], [0.5, '#5fe0ff'], [1, 'rgba(40,130,220,0.2)']]);
  r(g, 115, 30, 10, 52, eg);
  r(g, 119, 30, 2, 52, '#f0ffff');
  // energy pulses
  for (const y of [38, 54, 70]) { r(g, 114, y, 12, 2, '#c8f8ff'); r(g, 116, y - 1, 8, 4, 'rgba(120,230,255,0.4)'); }
  // coil rings across the rails
  for (const y of [44, 62]) {
    poly(g, [[98, y], [142, y], [141, y + 6], [99, y + 6]], '#3d4a6e', OL, 2);
    r(g, 100, y + 1, 40, 2, '#9bb0dd');
    r(g, 116, y + 2, 8, 2, '#6ff0ff'); r(g, 104, y + 2, 3, 2, '#ffb03a'); r(g, 133, y + 2, 3, 2, '#ffb03a');
  }
  // prongs at muzzle
  poly(g, [[101, 28], [104, 28], [98, 8], [92, 6]], '#7b8cb5', OL, 2);
  poly(g, [[139, 28], [136, 28], [142, 8], [148, 6]], '#7b8cb5', OL, 2);
  r(g, 96, 8, 2, 14, 'rgba(255,255,255,0.5)');
  // emitter orb between prongs
  ell(g, 120, 20, 11, 11, 'rgba(80,210,255,0.28)');
  ell(g, 120, 20, 8, 8, '#2a7db8'); ell(g, 120, 20, 5.5, 5.5, '#6fe6ff'); ell(g, 119, 19, 2.2, 2.2, '#ffffff');
  // collar between chassis & rails
  poly(g, [[96, 86], [144, 86], [140, 74], [100, 74]], '#221b40', OL, 2);
  r(g, 100, 77, 40, 2, '#8c7ae0'); r(g, 101, 80, 38, 2, '#14102a');
  // side handles + gloves
  glove(g, 82, 128, 1, 0.95);
  glove(g, 172, 140, -1, 0.9);
  return { canvas: c, muzzle: [120, 20], flash: 'nova' };
}

// ------------------------------------------------------------------ RAILGUN: one long square barrel, green coil light
function art_railgun() {
  const c = make_canvas(240, 150), g = c.getContext('2d');
  poly(g, [[86, 150], [156, 150], [146, 88], [96, 88]], '#11161a');
  poly(g, [[90, 150], [150, 150], [142, 90], [100, 90]], grad(g, 90, 0, 150, 0, [[0, '#26302c'], [0.3, '#56685f'], [0.6, '#35423c'], [1, '#171d1a']]), OL, 2);
  r(g, 104, 104, 34, 2, '#0c100e'); r(g, 104, 126, 38, 2, '#0c100e');
  // charge window
  r(g, 110, 110, 20, 12, OL); r(g, 112, 112, 16, 8, '#0c3a1e'); for (let i = 0; i < 4; i++) r(g, 113 + i * 4, 113, 2, 6, i < 3 ? '#8dffa8' : '#2b7a45');
  // side rails around an open slot
  for (const [x0, x1] of [[104, 114], [126, 136]]) {
    poly(g, [[x0, 92], [x1, 92], [x1 - 1, 12], [x0 + 1, 12]], grad(g, x0, 0, x1, 0, [[0, '#202a26'], [0.4, '#8fa69b'], [0.7, '#4c5d54'], [1, '#161c19']]), OL, 2);
    r(g, x0 + 3, 18, 2, 68, 'rgba(225,255,235,0.4)');
  }
  poly(g, [[114, 92], [126, 92], [126, 12], [114, 12]], '#06110a', OL, 1.5);
  r(g, 118, 14, 4, 76, 'rgba(110,255,150,0.45)'); r(g, 119, 14, 2, 76, '#d8ffe2');
  // coils
  for (let i = 0; i < 6; i++) {
    const y = 22 + i * 11;
    poly(g, [[100, y], [140, y], [140, y + 5], [100, y + 5]], '#2a3530', OL, 1.5);
    r(g, 102, y + 1, 36, 1, '#a8c2b5'); r(g, 116, y + 1, 8, 3, '#8dffa8');
  }
  // muzzle shroud and scope
  poly(g, [[101, 18], [139, 18], [136, 6], [104, 6]], '#1a211e', OL, 2); r(g, 106, 8, 28, 2, '#9fb8ab'); r(g, 116, 10, 8, 6, '#06110a');
  poly(g, [[142, 100], [156, 100], [154, 64], [144, 64]], '#20282a', OL, 2); ell(g, 149, 64, 6, 4, '#0a0d0c'); ell(g, 149, 64, 4, 2.4, '#7dffa0');
  glove(g, 84, 118, 1, 1.0); glove(g, 172, 138, -1, 0.9);
  return { canvas: c, muzzle: [120, 8], flash: 'rail' };
}

// ------------------------------------------------------------------ HELLBOUNCER: stubby drum launcher
function art_bouncer() {
  const c = make_canvas(240, 150), g = c.getContext('2d');
  poly(g, [[84, 150], [156, 150], [148, 100], [92, 100]], grad(g, 84, 0, 156, 0, [[0, '#3a2016'], [0.3, '#7a4327'], [0.65, '#4e2a19'], [1, '#22120b']]), OL, 2);
  r(g, 98, 138, 44, 3, '#1a0d08'); r(g, 98, 136, 44, 1, '#b57145');
  // drum with grenades showing
  ell(g, 120, 104, 40, 22, OL); ell(g, 120, 102, 38, 20, '#33291f'); ell(g, 120, 99, 34, 16, '#4b3c2c');
  for (let i = 0; i < 5; i++) { const x = 96 + i * 12, y = 100 + Math.abs(i - 2) * -2 + 4; ell(g, x, y, 5.5, 6, OL); ell(g, x, y, 4.2, 4.8, '#c8401e'); ell(g, x - 1, y - 2, 1.6, 1.6, '#ffc36a'); }
  // short wide barrel
  poly(g, [[96, 88], [144, 88], [140, 44], [100, 44]], grad(g, 96, 0, 144, 0, [[0, '#262b30'], [0.3, '#6d7a86'], [0.6, '#444e58'], [1, '#1a1e22']]), OL, 2);
  for (const y of [54, 70]) { r(g, 98, y, 44, 4, '#1a1e22'); r(g, 100, y, 40, 1, '#b1c0cc'); }
  ell(g, 120, 44, 23, 12, OL); ell(g, 120, 44, 21, 10.5, '#5a6772'); ell(g, 120, 45, 17, 8, '#050607'); ell(g, 120, 47, 9, 4, '#7a2412');
  // flip-up leaf sight
  poly(g, [[115, 34], [125, 34], [124, 18], [116, 18]], '#20262b', OL, 2); r(g, 118, 21, 4, 8, '#ff9a3a');
  glove(g, 76, 124, 1, 1.0); glove(g, 174, 140, -1, 0.92);
  return { canvas: c, muzzle: [120, 42], flash: 'thump' };
}

// ------------------------------------------------------------------ PYRE: a furnace with a beast's mouth for a nozzle
function art_pyre() {
  const c = make_canvas(240, 150), g = c.getContext('2d');
  // twin fuel bottles
  for (const [x, k] of [[70, 1], [150, -1]]) { poly(g, [[x, 150], [x + 24, 150], [x + 24, 92], [x + 18, 84], [x + 6, 84], [x, 92]], grad(g, x, 0, x + 24, 0, [[0, '#4a120a'], [0.35, '#b8361a'], [0.6, '#7a2010'], [1, '#2a0a06']]), OL, 2); r(g, x + 2, 104, 20, 5, '#e0a030'); r(g, x + 2, 126, 20, 5, '#e0a030'); r(g, x + 9, 78, 6, 7, '#8d99a5'); }
  // body: riveted boiler with a hot window
  poly(g, [[90, 150], [150, 150], [144, 78], [96, 78]], grad(g, 90, 0, 150, 0, [[0, '#1c1a1a'], [0.3, '#5a4a40'], [0.6, '#372c28'], [1, '#141010']]), OL, 2);
  ell(g, 120, 118, 17, 14, OL); ell(g, 120, 118, 14, 11, '#ff5a14'); ell(g, 120, 120, 10, 7, '#ffb030'); ell(g, 120, 122, 5, 3, '#fff2b0'); for (const x of [111, 119, 127]) r(g, x, 106, 2, 24, OL);
  for (const y of [84, 98, 138]) { r(g, 95, y, 50, 3, '#0d0a0a'); for (let i = 0; i < 5; i++) r(g, 98 + i * 10, y, 2, 2, '#a08a78'); }
  // the skull nozzle, jaws open upward
  poly(g, [[98, 82], [142, 82], [150, 48], [138, 26], [102, 26], [90, 48]], '#d8c49a', OL, 2.5);
  poly(g, [[126, 80], [140, 80], [147, 48], [137, 30], [128, 30]], '#a48c62', null);
  poly(g, [[98, 60], [112, 66], [110, 74], [99, 70]], '#160806', OL, 1); poly(g, [[142, 60], [128, 66], [130, 74], [141, 70]], '#160806', OL, 1); r(g, 102, 65, 6, 4, '#ff7a1e'); r(g, 132, 65, 6, 4, '#ff7a1e');
  ell(g, 120, 34, 22, 13, OL); ell(g, 120, 35, 19, 10, '#3a0e06'); ell(g, 120, 37, 13, 6, '#ff6a18'); ell(g, 120, 38, 7, 3, '#ffd060');
  for (let i = 0; i < 6; i++) { const x = 102 + i * 7; poly(g, [[x - 3, 30], [x, 16 + Math.abs(i - 2.5) * 2], [x + 3, 30]], '#fff0cc', OL, 1.5); }
  for (const s of [-1, 1]) poly(g, [[120 + s * 28, 48], [120 + s * 48, 30], [120 + s * 44, 12], [120 + s * 38, 30], [120 + s * 26, 38]], '#b8a076', OL, 2); // horns
  glove(g, 78, 134, 1, 1.0); glove(g, 172, 140, -1, 0.95);
  return { canvas: c, muzzle: [120, 24], flash: 'flame' };
}

// ------------------------------------------------------------------ SAWMILL: a sprung fork that holds a circular saw (the blade itself is drawn live)
function art_sawmill() {
  const c = make_canvas(240, 150), g = c.getContext('2d');
  poly(g, [[88, 150], [152, 150], [146, 86], [94, 86]], grad(g, 88, 0, 152, 0, [[0, '#4a2a16'], [0.3, '#8a5632'], [0.65, '#5d3822'], [1, '#2a170d']]), OL, 2);
  for (let i = 0; i < 4; i++) r(g, 100 + i * 12, 100, 2, 50, 'rgba(30,14,8,0.5)');
  poly(g, [[106, 150], [134, 150], [131, 96], [109, 96]], '#39434c', OL, 2); r(g, 111, 106, 18, 2, '#93a4b4'); r(g, 114, 118, 12, 10, '#b01e14'); r(g, 116, 120, 8, 2, '#ff7a50');
  // fork arms
  for (const s of [-1, 1]) { poly(g, [[120 + s * 14, 92], [120 + s * 32, 84], [120 + s * 38, 40], [120 + s * 34, 12], [120 + s * 28, 14], [120 + s * 30, 42], [120 + s * 22, 74], [120 + s * 10, 82]], grad(g, 82, 0, 158, 0, [[0, '#2a3138'], [0.4, '#8d9ba8'], [0.6, '#4e5a66'], [1, '#1a2026']]), OL, 2); for (const y of [34, 56]) ell(g, 120 + s * 34, y, 2.5, 2.5, '#0c0f12'); poly(g, [[120 + s * 34, 14], [120 + s * 26, 2], [120 + s * 28, 16]], '#d8dfe6', OL, 1.5); }
  ell(g, 120, 86, 24, 9, OL); ell(g, 120, 84, 22, 7.5, '#4e5a66'); r(g, 104, 80, 32, 2, '#a5b3bf');
  // coil springs and dried blood
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ell(g, 120 + s * 20, 104 + i * 7, 6, 2.6, i % 2 ? '#93a4b4' : '#2a3138');
  for (const [x, y, w] of [[92, 60, 5], [150, 48, 4], [100, 92, 9], [138, 98, 6]]) { r(g, x, y, w, 3, '#7a1410'); r(g, x + 1, y + 3, 2, 6, '#5a0e0a'); }
  glove(g, 78, 128, 1, 1.0); glove(g, 172, 140, -1, 0.92);
  return { canvas: c, muzzle: [120, 40], flash: 'saw' };
}

export function build_weapon_art() {
  return {
    pyre: art_pyre(),
    sawmill: art_sawmill(),
    railgun: art_railgun(),
    bouncer: art_bouncer(),
    ripper: art_ripper(),
    scattergun: art_scattergun(),
    vulcan: art_vulcan(),
    thumper: art_thumper(),
    nova: art_nova(),
  };
}

// flash palettes drawn on the HUD canvas
export const FLASH_COLORS = {
  bullet: ['#fff4c2', '#ffd24a', '#ff9a22'],
  double: ['#fff6d8', '#ffcf5a', '#ff7a1e'],
  minigun: ['#fff4c2', '#ffd24a', '#ff8a1e'],
  thump: ['#fff6da', '#ffc04a', '#ff6a1c'],
  nova: ['#ffffff', '#9ef2ff', '#3b9cff'],
  rail: ['#ffffff', '#b8ffc8', '#3bff7a'],
  flame: ['#fff2b0', '#ffa030', '#ff4a10'],
  saw: ['#ffffff', '#ffe0a0', '#ff9a30'],
};
