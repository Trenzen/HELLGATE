// What each gun looks like when it goes off: thick beams and travelling bolts, painted projectiles, and muzzle flash shapes.
import * as THREE from 'three';
import { make_canvas } from './textures.js';

const TAU = Math.PI * 2;
const _d = new THREE.Vector3(), _e = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// camera-facing strips with a white-hot core. Lines are one pixel wide in WebGL; these have real thickness.
export class Ribbons {
  constructor(scene, max = 260) {
    this.max = max; this.data = [];
    const n = max * 4;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.uv = new Float32Array(n * 2);
    const idx = new Uint16Array(max * 6);
    for (let i = 0; i < max; i++) {
      this.uv.set([0, 0, 0, 1, 1, 1, 1, 0], i * 8);
      idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    }
    const geo = this.geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos); geo.setAttribute('tint', this.aCol); geo.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute vec4 tint; varying vec4 c; varying vec2 v; void main(){ c = tint; v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec4 c; varying vec2 v; void main(){ float e = abs(v.y * 2.0 - 1.0); float body = pow(1.0 - e, 1.5), core = smoothstep(0.42, 0.0, e);
        gl_FragColor = vec4(mix(c.rgb, vec3(1.0), core * 0.75) * (body + core * 0.6) * c.a, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh);
  }
  // a standing beam from a to b. o: hex, life, w (start width), w1 (end width), bright
  beam(a, b, o = {}) { this._add({ a: { ...a }, b: { ...b }, bolt: false, life: o.life ?? 0.2, w: o.w ?? 0.1, w1: o.w1 ?? 0, hex: o.hex ?? 0xffffff, bright: o.bright ?? 1 }); }
  // a slug that flies from a to b. o: speed, len
  bolt(a, b, o = {}) {
    const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (L < 0.5) return;
    const speed = o.speed ?? 150, len = Math.min(o.len ?? 2.4, L);
    this._add({ a: { ...a }, b: { ...b }, bolt: true, L, len, speed, life: (L + len) / speed, w: o.w ?? 0.06, w1: o.w ?? 0.06, hex: o.hex ?? 0xffffff, bright: o.bright ?? 1 });
  }
  _add(q) { q.max = q.life; q.age = 0; if (this.data.length >= this.max) this.data.shift(); this.data.push(q); }
  update(dt, cam) {
    const d = this.data; let n = 0;
    for (let i = d.length - 1; i >= 0; i--) { d[i].life -= dt; d[i].age += dt; if (d[i].life <= 0) d.splice(i, 1); }
    for (const q of d) {
      const k = Math.min(1, q.life / q.max);
      let t0 = 0, t1 = 1;
      if (q.bolt) { const h = q.age * q.speed; t1 = Math.min(1, h / q.L); t0 = Math.max(0, Math.min(1, (h - q.len) / q.L)); if (t1 - t0 < 1e-3) continue; }
      const ax = q.a.x + (q.b.x - q.a.x) * t0, ay = q.a.y + (q.b.y - q.a.y) * t0, az = q.a.z + (q.b.z - q.a.z) * t0;
      const bx = q.a.x + (q.b.x - q.a.x) * t1, by = q.a.y + (q.b.y - q.a.y) * t1, bz = q.a.z + (q.b.z - q.a.z) * t1;
      const w = q.bolt ? q.w : q.w1 + (q.w - q.w1) * k, br = q.bright * (q.bolt ? 1 : Math.min(1, k * 1.8));
      _d.set(bx - ax, by - ay, bz - az);
      _c.setHex(q.hex);
      const o = n * 12, p = this.pos;
      for (let end = 0; end < 2; end++) {
        const x = end ? bx : ax, y = end ? by : ay, z = end ? bz : az;
        _e.set(cam.x - x, cam.y - y, cam.z - z); const near = Math.min(1, _e.length() / 5); _s.crossVectors(_d, _e).normalize().multiplyScalar(w * near * near + 0.004);
        const j = o + (end ? 6 : 0), s = end ? -1 : 1; // winding: a-, a+, b+, b-
        p[j] = x - _s.x * s; p[j + 1] = y - _s.y * s; p[j + 2] = z - _s.z * s;
        p[j + 3] = x + _s.x * s; p[j + 4] = y + _s.y * s; p[j + 5] = z + _s.z * s;
        const a = br * (q.bolt && !end ? 0.05 : 1), c = n * 16 + (end ? 8 : 0);
        for (let v = 0; v < 2; v++) { this.col[c + v * 4] = _c.r; this.col[c + v * 4 + 1] = _c.g; this.col[c + v * 4 + 2] = _c.b; this.col[c + v * 4 + 3] = a; }
      }
      n++;
    }
    this.geo.setDrawRange(0, n * 6); this.aPos.needsUpdate = this.aCol.needsUpdate = true;
  }
  clear() { this.data.length = 0; this.geo.setDrawRange(0, 0); }
}

// jagged lightning between two points
export function arc(rib, a, b, hex, o = {}) {
  const n = o.n ?? 6, amp = o.amp ?? 0.5; let p = a;
  for (let i = 1; i <= n; i++) {
    const t = i / n, j = i === n ? 0 : amp, q = { x: a.x + (b.x - a.x) * t + (Math.random() - 0.5) * j, y: a.y + (b.y - a.y) * t + (Math.random() - 0.5) * j, z: a.z + (b.z - a.z) * t + (Math.random() - 0.5) * j };
    rib.beam(p, q, { hex, w: o.w ?? 0.05, life: o.life ?? 0.16, bright: 1.5 }); p = q;
  }
}

// ---------------------------------------------------------------- painted projectiles
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; }
function halo(g, x, y, r, cols) { const gr = g.createRadialGradient(x, y, 0, x, y, r); cols.forEach((c, i) => gr.addColorStop(i / (cols.length - 1), c)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
function disc(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
export function draw_saw(g, x, y, r, a, hot = false) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.fillStyle = '#08090b'; g.beginPath(); for (let i = 0; i < 12; i++) { const p = i / 12 * TAU; g.lineTo(Math.cos(p) * (r + 2), Math.sin(p) * (r + 2)); g.lineTo(Math.cos(p + 0.42) * r * 0.74, Math.sin(p + 0.42) * r * 0.74); } g.fill();
  g.fillStyle = hot ? '#ffd08a' : '#c4ced8'; g.beginPath(); for (let i = 0; i < 12; i++) { const p = i / 12 * TAU; g.lineTo(Math.cos(p) * r, Math.sin(p) * r); g.lineTo(Math.cos(p + 0.42) * r * 0.76, Math.sin(p + 0.42) * r * 0.76); } g.fill();
  disc(g, 0, 0, r * 0.68, hot ? '#e0702a' : '#6d7a86'); disc(g, 0, 0, r * 0.5, '#39434c'); g.fillStyle = '#b01e14'; g.fillRect(-r * 0.44, -r * 0.1, r * 0.88, r * 0.2); g.fillRect(-r * 0.1, -r * 0.44, r * 0.2, r * 0.88);
  disc(g, 0, 0, r * 0.18, '#08090b'); g.restore();
}
export function build_projectile_art() {
  const shell = make_canvas(48, 48), s = shell.getContext('2d');
  halo(s, 24, 24, 24, ['rgba(255,170,60,0.75)', 'rgba(255,90,20,0.3)', 'rgba(255,60,0,0)']);
  disc(s, 24, 24, 13, '#0a0b0c'); disc(s, 24, 24, 11, '#5d6b3c'); disc(s, 21, 20, 6, '#92a55e'); s.fillStyle = '#ffb23a'; s.fillRect(13, 25, 22, 4); s.fillStyle = '#c23018'; s.fillRect(13, 29, 22, 2); disc(s, 24, 20, 3, '#fff2b0');
  const ball = make_canvas(48, 48), b = ball.getContext('2d');
  halo(b, 24, 24, 24, ['rgba(255,220,120,0.9)', 'rgba(255,110,20,0.45)', 'rgba(255,40,0,0)']);
  disc(b, 24, 24, 12, '#1a0806'); disc(b, 24, 24, 10, '#e0461a'); disc(b, 22, 21, 6, '#ffb03a');
  b.fillStyle = '#1a0806'; b.fillRect(17, 20, 4, 4); b.fillRect(27, 20, 4, 4); b.fillRect(17, 28, 14, 3); b.fillStyle = '#fff2c0'; for (let i = 0; i < 4; i++) b.fillRect(18 + i * 3.4, 28, 2, 2); // a grinning skull-coal
  const saws = []; for (let i = 0; i < 2; i++) { const c = make_canvas(64, 64), g = c.getContext('2d'); if (i) halo(g, 32, 32, 32, ['rgba(255,200,90,0.7)', 'rgba(255,110,20,0.3)', 'rgba(255,60,0,0)']); draw_saw(g, 32, 32, 25, 0, !!i); saws.push(tex(c)); }
  return { shell: tex(shell), ball: tex(ball), saw: saws[0], sawHot: saws[1] };
}

// ---------------------------------------------------------------- muzzle flashes, each a different shape
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
function bloom(g, x, y, r, cols, a = 1) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(cols[0], a)); gr.addColorStop(0.3, rgba(cols[1], 0.85 * a)); gr.addColorStop(0.7, rgba(cols[2], 0.35 * a)); gr.addColorStop(1, rgba(cols[2], 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function spike(g, x, y, a, len, w, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x + Math.cos(a + 1.57) * w, y + Math.sin(a + 1.57) * w); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.lineTo(x - Math.cos(a + 1.57) * w, y - Math.sin(a + 1.57) * w); g.fill(); }
export const MUZZLES = {
  // Ripper: three hot claws
  bullet(g, x, y, k, c) { bloom(g, x, y, 15 * k, c); const t = (Math.random() - 0.5) * 0.5; for (const a of [-2.5, -1.57, -0.64]) { spike(g, x, y, a + t, 58 * k, 6, rgba(c[2], 0.9)); spike(g, x, y, a + t, 40 * k, 3.4, rgba(c[0], 1)); } },
  // Scattergun: two fat fireballs that roll out sideways
  double(g, x, y, k, c) { for (const s of [-1, 1]) { bloom(g, x + 9 + s * 12, y - 6, 34 * k, c); for (let i = 0; i < 5; i++) { const a = -1.57 + s * (0.15 + i * 0.26) + (Math.random() - 0.5) * 0.2; bloom(g, x + 9 + s * 12 + Math.cos(a) * 26 * k, y - 4 + Math.sin(a) * 26 * k, 13 * k, c, 0.8); } } spike(g, x + 9, y, -1.57, 74 * k, 8, rgba(c[1], 0.7)); },
  // Vulcan: a turning flower of flame, one petal per barrel
  minigun(g, x, y, k, c, spin) { bloom(g, x, y, 17 * k, c); for (let i = 0; i < 6; i++) { const a = spin * 9 + i / 6 * TAU; spike(g, x + Math.cos(a) * 8, y + Math.sin(a) * 6, a, (i % 2 ? 34 : 22) * k, 4.5, rgba(c[i % 2 ? 1 : 2], 0.9)); } },
  // Thumper: a round belch and a smoke ring
  thump(g, x, y, k, c) { bloom(g, x, y - 6, 36 * k, c); g.strokeStyle = rgba(c[1], 0.8); g.lineWidth = 5 * k; g.beginPath(); g.ellipse(x, y - 10, 44 * (1.5 - k), 20 * (1.5 - k), 0, 0, TAU); g.stroke(); },
  // Nova: a cold cross with rays
  nova(g, x, y, k, c) { bloom(g, x, y, 42 * k, c); for (let i = 0; i < 4; i++) spike(g, x, y, i * 1.5708, (i % 2 ? 78 : 56) * k, 4, rgba(c[0], 0.95)); for (let i = 0; i < 6; i++) spike(g, x, y, Math.random() * TAU, 40 * k, 1.5, rgba(c[1], 0.8)); },
  // Railgun: a wide lens flare and two rings
  rail(g, x, y, k, c) { bloom(g, x, y, 26 * k, c); for (const s of [0, Math.PI]) spike(g, x, y, s, 118 * k, 3.2, rgba(c[1], 0.95)); spike(g, x, y, -1.57, 80 * k, 3, rgba(c[0], 1)); g.strokeStyle = rgba(c[1], k); g.lineWidth = 2; for (const r of [18, 32]) { g.beginPath(); g.ellipse(x, y - r * 0.4, r * (1.6 - k), r * 0.42 * (1.6 - k), 0, 0, TAU); g.stroke(); } },
  // Pyre: tongues of fire licking away
  flame(g, x, y, k, c) { for (let i = 0; i < 7; i++) { const a = -1.57 + (Math.random() - 0.5) * 0.7, l = 12 + i * 9; bloom(g, x + Math.cos(a) * l, y + Math.sin(a) * l, (22 - i * 1.6), c, 0.55); } },
  // Sawmill: grinding sparks
  saw(g, x, y, k, c) { bloom(g, x, y, 14 * k, c); for (let i = 0; i < 14; i++) { const a = -1.57 + (Math.random() - 0.5) * 2.6; spike(g, x, y, a, (18 + Math.random() * 40) * k, 1.2, rgba(c[i % 2], 1)); } },
};
