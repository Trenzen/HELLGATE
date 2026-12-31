// Murals and filth. Takes the plain painted walls, floors and ceilings and carves things into them.
// Same 64-pixel, hard-outlined painting as the rest; what glows is kept on a second canvas so it burns in the dark.
import { make_canvas, rng } from './textures.js';

const OUT = '#0b0606', TAU = Math.PI * 2, H = 88;
// stone face light / mid / dark, and the colour of what burns inside
const TONE = {
  stone: ['#a48d7a', '#6e5b4e', '#3a2d27', '#ff7a2a'], brick: ['#b8705a', '#7c3c2c', '#3f1a13', '#ff4a1e'], tech: ['#93a7b8', '#566673', '#28323b', '#ff3a20'], metal: ['#a3b1be', '#5d6a77', '#2b343d', '#ffb02a'], flesh: ['#d98a80', '#9a3f44', '#4c1620', '#ffe05a'],
  rune: ['#9a8086', '#5f484d', '#2f2226', '#ff8a2a'], bone: ['#f4ead2', '#c9b78f', '#786545', '#ff3018'], toxic: ['#93b39c', '#4a6a54', '#1f3527', '#8cff4a'], gold: ['#ffe08a', '#c08a2c', '#5c3c10', '#ff3a2a'], obsidian: ['#7a62a8', '#3c2c5c', '#191228', '#b060ff'],
};
const poly = (g, p, c) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const ell = (g, x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill(); };
const line = (g, p, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const lit = (G, fn) => { for (const g of G) fn(g); }; // drawn on both canvases: seen in light, and glowing without it

function drips(g, R, n, y0, max, c = '#6e0d09') { for (let i = 0; i < n; i++) { const x = 2 + R() * 60 | 0, h = 5 + R() * max | 0, w = 1 + (R() * 2.4 | 0); g.fillStyle = c; g.fillRect(x, y0, w, h); g.fillRect(x - 1, y0 + h - 2, w + 2, 3); g.fillStyle = 'rgba(210,40,26,.75)'; g.fillRect(x, y0, 1, h * 0.6 | 0); } }
function splat(g, R, x, y, r) { ell(g, x, y, r, r * 0.7, '#4c0806'); ell(g, x - r * 0.2, y - r * 0.15, r * 0.6, r * 0.4, '#8a120c'); for (let i = 0; i < 9; i++) { const a = R() * TAU, d = r * (1 + R() * 0.9); ell(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 0.7 + R() * 1.6, 0.7 + R() * 1.4, '#660c08'); } }
function skull(g, x, y, s, T, e, G2) { ell(g, x, y, 6.4 * s, 6.6 * s, OUT); g.fillStyle = OUT; g.fillRect(x - 4 * s, y + 3 * s, 8 * s, 6 * s); ell(g, x, y, 5.2 * s, 5.4 * s, T[0]); g.fillStyle = T[0]; g.fillRect(x - 3 * s, y + 3 * s, 6 * s, 4.6 * s); ell(g, x + 2.3 * s, y + s, 2.6 * s, 4 * s, T[1]); for (const q of [-1, 1]) ell(g, x + q * 2.3 * s, y + 0.6 * s, 1.7 * s, 2 * s, OUT); for (let i = -1; i < 2; i++) { g.fillStyle = OUT; g.fillRect(x + i * 2 * s - 0.4, y + 5 * s, 1, 2.6 * s); } if (e) lit([g, G2], (k) => { for (const q of [-1, 1]) ell(k, x + q * 2.3 * s, y + 0.8 * s, 0.9 * s, 1 * s, e); }); }
function spikes(g, y, h, T, dir = 1) { for (let i = 0; i < 8; i++) { const x = 4 + i * 8, l = h * (0.7 + ((i * 7) % 5) * 0.1); poly(g, [[x - 4, y], [x, y - l * dir - dir], [x + 4, y]], OUT); poly(g, [[x - 2.6, y], [x, y - l * dir], [x + 0.4, y]], T[0]); poly(g, [[x + 0.4, y], [x, y - l * dir], [x + 2.6, y]], T[2]); } }
function chain(g, x, y0, y1) { for (let y = y0; y < y1; y += 5) { ell(g, x, y + 2, 2.4, 3.2, OUT); ell(g, x, y + 2, 1.5, 2.3, '#8c949c'); ell(g, x, y + 2, 0.7, 1.3, OUT); } }

const MURALS = {
  // a demon's face pushing out of the wall
  face(g, G2, T, R) {
    for (const s of [-1, 1]) { line(g, [[32 + s * 13, 27], [32 + s * 25, 19], [32 + s * 27, 5]], 8, OUT); line(g, [[32 + s * 13, 27], [32 + s * 25, 19], [32 + s * 27, 5]], 5, T[1]); line(g, [[32 + s * 13, 25], [32 + s * 24, 17], [32 + s * 26, 6]], 1.5, T[0]); }
    poly(g, [[12, 26], [32, 17], [52, 26], [55, 46], [46, 68], [32, 78], [18, 68], [9, 46]], OUT); poly(g, [[14, 27], [32, 19], [50, 27], [53, 46], [44, 66], [32, 75], [20, 66], [11, 46]], T[1]); poly(g, [[14, 27], [32, 19], [32, 40], [20, 44], [11, 46]], T[0]); poly(g, [[53, 46], [44, 66], [32, 75], [34, 62], [44, 50]], T[2]);
    poly(g, [[12, 34], [30, 43], [28, 48], [13, 42]], OUT); poly(g, [[52, 34], [34, 43], [36, 48], [51, 42]], OUT); lit([g, G2], (k) => { poly(k, [[16, 39], [27, 44], [25, 46], [17, 42]], T[3]); poly(k, [[48, 39], [37, 44], [39, 46], [47, 42]], T[3]); }); ell(g, 22, 43, 1, 2, OUT); ell(g, 42, 43, 1, 2, OUT);
    poly(g, [[32, 44], [28, 53], [36, 53]], T[2]); poly(g, [[17, 57], [32, 54], [47, 57], [43, 69], [32, 72], [21, 69]], OUT); lit([g, G2], (k) => ell(k, 32, 65, 8, 4, T[3])); for (let i = 0; i < 6; i++) { const x = 19.5 + i * 5; poly(g, [[x - 2, 56], [x, 65 - (i % 2) * 2], [x + 2, 56]], '#efe3c4'); poly(g, [[x, 71], [x + 2, 63], [x + 4, 71]], '#c9b78f'); }
    drips(g, R, 4, 72, 10);
  },
  // what they did to the last one
  hanged(g, G2, T, R) {
    poly(g, [[8, 88], [8, 24], [32, 6], [56, 24], [56, 88]], OUT); poly(g, [[11, 88], [11, 26], [32, 10], [53, 26], [53, 88]], '#0f0a0c'); for (let i = 0; i < 4; i++) { line(g, [[8, 34 + i * 16], [4, 34 + i * 16]], 3, T[0]); line(g, [[56, 34 + i * 16], [60, 34 + i * 16]], 3, T[0]); }
    chain(g, 20, 8, 34); chain(g, 44, 8, 34); lit([G2], (k) => ell(k, 32, 82, 18, 5, T[3] + '55')); ell(g, 32, 84, 18, 5, '#3a0806');
    for (const s of [-1, 1]) { line(g, [[32 + s * 5, 36], [32 + s * 12, 34]], 4.4, OUT); line(g, [[32 + s * 5, 36], [32 + s * 12, 34]], 2.4, '#d9cba6'); line(g, [[32 + s * 3, 60], [32 + s * 6, 70], [32 + s * 4, 80]], 4.4, OUT); line(g, [[32 + s * 3, 60], [32 + s * 6, 70], [32 + s * 4, 80]], 2.4, '#d9cba6'); }
    line(g, [[32, 34], [32, 60]], 4, OUT); line(g, [[32, 34], [32, 60]], 2, '#d9cba6'); for (let i = 0; i < 4; i++) { line(g, [[25 + i * 0.6, 41 + i * 4.5], [32, 39 + i * 4.5], [39 - i * 0.6, 41 + i * 4.5]], 3.6, OUT); line(g, [[25 + i * 0.6, 41 + i * 4.5], [32, 39 + i * 4.5], [39 - i * 0.6, 41 + i * 4.5]], 1.8, '#f0e4c4'); }
    skull(g, 34, 26, 1, ['#f0e4c4', '#c9b78f'], T[3], G2); drips(g, R, 3, 62, 14);
  },
  // a mouth where a door should be
  maw(g, G2, T) {
    poly(g, [[32, 8], [54, 26], [58, 50], [48, 76], [32, 84], [16, 76], [6, 50], [10, 26]], OUT); poly(g, [[32, 11], [52, 28], [55, 50], [46, 74], [32, 81], [18, 74], [9, 50], [12, 28]], T[1]); poly(g, [[32, 11], [32, 18], [18, 32], [15, 50], [9, 50], [12, 28]], T[0]);
    ell(g, 32, 49, 16, 27, OUT); ell(g, 32, 52, 12, 22, '#4a0a0a'); lit([g, G2], (k) => { ell(k, 32, 58, 8, 14, T[3]); ell(k, 32, 62, 4, 8, '#fff0b0'); });
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = 32 + Math.cos(a) * 16, y = 49 + Math.sin(a) * 27, u = 32 + Math.cos(a) * 8, v = 49 + Math.sin(a) * 16; poly(g, [[x + Math.sin(a) * 3.4, y - Math.cos(a) * 3.4], [u, v], [x - Math.sin(a) * 3.4, y + Math.cos(a) * 3.4]], OUT); poly(g, [[x + Math.sin(a) * 2.2, y - Math.cos(a) * 2.2], [u + Math.cos(a) * 2, v + Math.sin(a) * 2], [x - Math.sin(a) * 2.2, y + Math.cos(a) * 2.2]], '#efe3c4'); }
    for (const [x, y, q] of [[16, 20, 4], [48, 20, 4], [32, 14, 3]]) { ell(g, x, y, q + 1.4, q + 1.4, OUT); lit([g, G2], (k) => ell(k, x, y, q, q, T[3])); ell(g, x, y, 1, q * 0.8, OUT); }
  },
  // shelves of heads, spikes under them
  trophies(g, G2, T, R) {
    for (const y of [30, 62]) { g.fillStyle = OUT; g.fillRect(0, y, 64, 6); g.fillStyle = T[1]; g.fillRect(0, y + 1, 64, 3); g.fillStyle = T[0]; g.fillRect(0, y + 1, 64, 1); }
    for (const [x, y, s, e] of [[12, 21, 1.15, 0], [33, 19, 1.35, 1], [53, 22, 1, 0], [10, 53, 1, 1], [28, 54, 0.95, 0], [48, 51, 1.3, 0]]) skull(g, x, y, s, ['#efe3c4', '#bda97e'], e ? T[3] : null, G2);
    for (const s of [-1, 1]) { line(g, [[33 + s * 7, 13], [33 + s * 14, 8], [33 + s * 13, 2]], 4.4, OUT); line(g, [[33 + s * 7, 13], [33 + s * 14, 8], [33 + s * 13, 2]], 2.4, T[0]); }
    spikes(g, 88, 14, T); drips(g, R, 5, 35, 12); drips(g, R, 4, 67, 9);
  },
  // the sign over everything, painted by hand
  sigil(g, G2, T, R) {
    const p = [...Array(5)].map((_, i) => [32 + Math.sin(i * 0.8 * Math.PI) * 21, 40 + Math.cos(i * 0.8 * Math.PI) * 21]); g.save(); ell(g, 32, 40, 27, 27, 'rgba(8,3,3,.62)'); g.restore();
    lit([g, G2], (k) => { k.strokeStyle = T[3]; k.lineWidth = 2.6; k.beginPath(); k.arc(32, 40, 24, 0, TAU); k.stroke(); line(k, [...p, p[0]], 2, T[3]); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.3; line(k, [[32 + Math.cos(a) * 26, 40 + Math.sin(a) * 26], [32 + Math.cos(a) * 29, 40 + Math.sin(a) * 29]], 1.6, T[3]); } });
    ell(g, 32, 40, 8, 5.4, OUT); lit([g, G2], (k) => ell(k, 32, 40, 6.4, 4, '#fff0b0')); ell(g, 32, 40, 1.6, 4, OUT); drips(g, R, 7, 62, 18);
    for (const x of [8, 20, 45, 56]) { g.fillStyle = OUT; g.fillRect(x - 3, 77, 6, 11); g.fillStyle = '#e6dab8'; g.fillRect(x - 2, 78, 4, 10); lit([g, G2], (k) => { poly(k, [[x - 2, 77], [x, 70], [x + 2, 77]], '#ffb030'); }); }
  },
};
export const MURAL_KINDS = Object.keys(MURALS);

// one wall-high panel: the plain wall behind, the horror in front
function mural(base, name, kind, seed) {
  const c = make_canvas(64, H), e = make_canvas(64, H), g = c.getContext('2d'), k = e.getContext('2d'), R = rng(seed); k.fillStyle = '#000'; k.fillRect(0, 0, 64, H);
  g.drawImage(base, 0, H - 64); g.drawImage(base, 0, H - 128); g.fillStyle = 'rgba(6,2,3,.3)'; g.fillRect(0, 0, 64, H); MURALS[kind](g, k, TONE[name], R); shade(g, H); return { c, e };
}
function shade(g, h) { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, 'rgba(0,0,0,.5)'); a.addColorStop(0.28, 'rgba(0,0,0,0)'); a.addColorStop(0.75, 'rgba(0,0,0,0)'); a.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = a; g.fillRect(0, 0, 64, h); }
// the same wall after something happened to it
function filthy(base, name, seed, v) {
  const c = make_canvas(64, H), e = make_canvas(64, H), g = c.getContext('2d'), k = e.getContext('2d'), R = rng(seed), T = TONE[name]; k.fillStyle = '#000'; k.fillRect(0, 0, 64, H); g.drawImage(base, 0, H - 64); g.drawImage(base, 0, H - 128);
  if (v === 0) { splat(g, R, 20 + R() * 24, 40, 9); drips(g, R, 6, 44, 26); for (let i = 0; i < 4; i++) line(g, [[40 + i * 4, 26], [36 + i * 4, 44 + i * 2]], 1.6, '#7a100a'); }
  else if (v === 1) { for (let i = 0; i < 4; i++) { const x = 10 + R() * 44, y = 14 + R() * 56, q = 2.4 + R() * 2.4; ell(g, x, y, q * 1.9, q * 1.3, OUT); lit([g, k], (m) => ell(m, x, y, q * 1.4, q * 0.85, T[3])); ell(g, x, y, 0.9, q * 0.8, OUT); } }
  else { for (let i = 0; i < 4; i++) line(g, [[14 + i * 9, 12], [10 + i * 9, 40], [16 + i * 9, 66]], 3.4, OUT); for (let i = 0; i < 4; i++) line(g, [[15 + i * 9, 13], [11 + i * 9, 40], [17 + i * 9, 65]], 1, T[0]); chain(g, 54, 0, 40); poly(g, [[50, 40], [58, 40], [57, 50], [52, 54]], OUT); poly(g, [[52, 42], [56, 42], [55, 49], [53, 51]], '#8c949c'); drips(g, R, 3, 60, 12); }
  spikes(g, H, 6, T); shade(g, H); return { c, e };
}
export function build_murals(walls, tex) {
  const out = {}; let s = 11;
  for (const name in walls) { const pack = (q) => ({ map: tex(q.c), glow: tex(q.e) }); out[name] = { mural: Object.fromEntries(MURAL_KINDS.map((k) => [k, pack(mural(walls[name], name, k, s++ * 97))])), filth: [0, 1, 2].map((v) => pack(filthy(walls[name], name, s++ * 131, v))) }; }
  return out;
}

// floors and ceilings: a big sheet of the plain tile with things lying in it here and there
export function sheet(base, n, seed, kind) {
  const S = 64, c = make_canvas(S * n, S * n), g = c.getContext('2d'), R = rng(seed); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) g.drawImage(base, x * S, y * S);
  const at = () => [24 + R() * (S * n - 48), 24 + R() * (S * n - 48)];
  if (kind === 'floor') {
    for (let i = 0; i < 5; i++) { const [x, y] = at(); splat(g, R, x, y, 7 + R() * 9); if (R() < 0.6) line(g, [[x, y], [x + (R() - 0.5) * 60, y + (R() - 0.5) * 60]], 5, 'rgba(84,10,7,.55)'); }
    for (let i = 0; i < 5; i++) { const [x, y] = at(); for (let k = 0; k < 4; k++) { const a = R() * TAU, u = x + (R() - 0.5) * 16, v = y + (R() - 0.5) * 16; line(g, [[u, v], [u + Math.cos(a) * 9, v + Math.sin(a) * 9]], 4.4, OUT); line(g, [[u, v], [u + Math.cos(a) * 9, v + Math.sin(a) * 9]], 2.4, '#d9cba6'); } if (R() < 0.7) skull(g, x, y, 0.9, ['#efe3c4', '#bda97e'], null, g); }
    const [x, y] = at(); ell(g, x, y, 21, 21, OUT); ell(g, x, y, 18.5, 18.5, '#38332f'); for (let i = -3; i < 4; i++) { const w = Math.sqrt(Math.max(0, 320 - (i * 5) ** 2)); g.fillStyle = OUT; g.fillRect(x - w, y + i * 5 - 1.5, w * 2, 3); } ell(g, x + 4, y + 3, 3, 1.4, '#ff4a1e'); ell(g, x + 11, y + 3, 3, 1.4, '#ff4a1e'); // a drain, and something in it
    for (let i = 0; i < 7; i++) { let [u, v] = at(), a = R() * TAU; const p = []; for (let k = 0; k < 7; k++) { p.push([u, v]); a += (R() - 0.5) * 1.3; u += Math.cos(a) * 6; v += Math.sin(a) * 6; } line(g, p, 2.2, 'rgba(6,3,3,.8)'); }
  } else for (let i = 0; i < 6; i++) { const [x, y] = at(); if (i % 2) { ell(g, x, y, 11, 8, OUT); ell(g, x, y, 8.6, 6, '#e8d9c4'); ell(g, x, y, 4, 4.4, '#b01e14'); ell(g, x, y, 1.2, 3.6, OUT); } else for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; poly(g, [[x + Math.cos(a - 0.3) * 6, y + Math.sin(a - 0.3) * 6], [x + Math.cos(a) * 17, y + Math.sin(a) * 17], [x + Math.cos(a + 0.3) * 6, y + Math.sin(a + 0.3) * 6]], k % 2 ? '#15100f' : '#3d3532'); } }
  return c;
}
