// VFX — GPU point pools (additive embers + normal-blended smoke/debris/gibs),
// tracer streaks, expanding shockwave rings, impact flashes, floor decals
// (blood, scorch, acid, cracks), directional hit embers and per-sector ambient motes.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- textures
function make_dot() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.28, 'rgba(255,255,255,0.92)');
  gr.addColorStop(0.6, 'rgba(255,255,255,0.3)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function make_smoke() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const x = 18 + Math.random() * 28, y = 18 + Math.random() * 28, r = 10 + Math.random() * 12;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.30)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.14)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function make_ring() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 30, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0)');
  gr.addColorStop(0.55, 'rgba(255,255,255,0.05)');
  gr.addColorStop(0.78, 'rgba(255,255,255,0.9)');
  gr.addColorStop(0.9, 'rgba(255,255,255,0.25)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function make_glow() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.28, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.62, 'rgba(255,255,255,0.3)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function make_decal_draw(fn, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  fn(g, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function decal_blood(seed_i) {
  return make_decal_draw((g, S) => {
    const cx = S / 2, cy = S / 2;
    let rs = 1337 + seed_i * 911;
    const R = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
    g.fillStyle = 'rgba(78,4,6,0.86)';
    g.beginPath(); g.arc(cx, cy, S * 0.17, 0, TAU); g.fill();
    for (let i = 0; i < 9; i++) {
      const a = R() * TAU, d = S * (0.14 + R() * 0.27), r = S * (0.025 + R() * 0.085);
      g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r * (1 + R()), r * 0.75, a, 0, TAU); g.fill();
    }
    for (let i = 0; i < 26; i++) {
      const a = R() * TAU, d = S * (0.24 + R() * 0.22), r = 1 + R() * 3.4;
      g.fillStyle = `rgba(${60 + R() * 50 | 0},${2 + R() * 10 | 0},${4 + R() * 8 | 0},${0.5 + R() * 0.4})`;
      g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, TAU); g.fill();
    }
    g.fillStyle = 'rgba(30,0,2,0.55)';
    g.beginPath(); g.arc(cx + 3, cy + 4, S * 0.09, 0, TAU); g.fill();
    g.fillStyle = 'rgba(150,20,20,0.5)';
    g.beginPath(); g.arc(cx - 6, cy - 7, S * 0.035, 0, TAU); g.fill();
  }, 128);
}

function decal_scorch() {
  return make_decal_draw((g, S) => {
    const cx = S / 2, cy = S / 2;
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, S * 0.48);
    gr.addColorStop(0, 'rgba(8,5,4,0.92)');
    gr.addColorStop(0.35, 'rgba(16,10,8,0.78)');
    gr.addColorStop(0.68, 'rgba(34,20,14,0.4)');
    gr.addColorStop(1, 'rgba(30,18,12,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(6,4,3,0.75)'; g.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU + (i % 2) * 0.15;
      const r0 = S * 0.16, r1 = S * (0.3 + (i % 3) * 0.07);
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
    }
    g.fillStyle = 'rgba(255,120,30,0.35)';
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.beginPath(); g.arc(cx + Math.cos(a) * S * 0.13, cy + Math.sin(a) * S * 0.13, 2.2, 0, TAU); g.fill(); }
  }, 128);
}

function decal_crack() {
  return make_decal_draw((g, S) => {
    const cx = S / 2, cy = S / 2;
    g.strokeStyle = 'rgba(8,5,4,0.85)';
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + 0.2;
      let x = cx + Math.cos(a) * 4, y = cy + Math.sin(a) * 4, aa = a;
      g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { aa += (Math.sin(k * 3.1 + i) * 0.4); x += Math.cos(aa) * 8; y += Math.sin(aa) * 8; g.lineTo(x, y); }
      g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(cx, cy, 7, 0, TAU); g.fill();
  }, 128);
}

function decal_acid() {
  return make_decal_draw((g, S) => {
    const cx = S / 2, cy = S / 2;
    let rs = 4242;
    const R = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
    const gr = g.createRadialGradient(cx, cy, 2, cx, cy, S * 0.44);
    gr.addColorStop(0, 'rgba(120,255,90,0.55)');
    gr.addColorStop(0.45, 'rgba(60,190,60,0.28)');
    gr.addColorStop(1, 'rgba(30,120,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 12; i++) {
      const a = R() * TAU, d = S * (0.1 + R() * 0.28), r = S * (0.03 + R() * 0.08);
      g.fillStyle = `rgba(${140 + R() * 80 | 0},255,${80 + R() * 60 | 0},${0.25 + R() * 0.3})`;
      g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, TAU); g.fill();
    }
    g.strokeStyle = 'rgba(210,255,160,0.5)'; g.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) {
      const a = R() * TAU, d = S * (0.06 + R() * 0.18);
      g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3 + R() * 6, 0, TAU); g.stroke();
    }
  }, 128);
}

// ---------------------------------------------------------------- particle pool
const P_VERT = `
attribute float aSize;
attribute float aAlpha;
varying vec3 vColor;
varying float vAlpha;
uniform float uScale;
void main() {
  vColor = color;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = max(1.0, aSize * uScale / max(0.15, -mv.z));
  gl_Position = projectionMatrix * mv;
}`;
const P_FRAG = `
uniform sampler2D uMap;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 t = texture2D(uMap, gl_PointCoord);
  float a = t.a * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor * t.rgb, a);
}`;

class ParticlePool {
  constructor(max, tex, blending, order) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.siz = new Float32Array(max);
    this.alp = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.aSiz = new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage);
    this.aAlp = new THREE.BufferAttribute(this.alp, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('color', this.aCol);
    geo.setAttribute('aSize', this.aSiz);
    geo.setAttribute('aAlpha', this.aAlp);
    geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uScale: { value: 500 } },
      vertexShader: P_VERT, fragmentShader: P_FRAG,
      vertexColors: true, transparent: true, depthWrite: false, blending,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = order;
    this.data = [];
  }
  spawn(x, y, z, vx, vy, vz, life, r, g, b, size, size1, gravity, drag, bounce, fade) {
    if (this.data.length >= this.max) this.data.shift();
    this.data.push({ x, y, z, vx, vy, vz, life, max: life, r, g, b, size, size1: size1 === undefined ? size : size1, gravity, drag, bounce, fade });
  }
  update(dt) {
    const d = this.data, p = this.pos, c = this.col, s = this.siz, a = this.alp;
    let n = 0;
    for (let i = d.length - 1; i >= 0; i--) {
      const q = d[i];
      q.life -= dt;
      if (q.life <= 0) { d.splice(i, 1); continue; }
      q.vy -= q.gravity * dt;
      const damp = Math.exp(-q.drag * dt);
      q.vx *= damp; q.vz *= damp;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < 0.035) {
        q.y = 0.035;
        if (q.bounce > 0 && Math.abs(q.vy) > 0.6) { q.vy = Math.abs(q.vy) * q.bounce; q.vx *= 0.62; q.vz *= 0.62; }
        else { q.vy = 0; q.vx *= 0.8; q.vz *= 0.8; }
      }
      if (n >= this.max) continue;
      const k = q.life / q.max;
      const o = n * 3;
      p[o] = q.x; p[o + 1] = q.y; p[o + 2] = q.z;
      c[o] = q.r; c[o + 1] = q.g; c[o + 2] = q.b;
      s[n] = q.size + (q.size1 - q.size) * (1 - k);
      a[n] = Math.pow(k, q.fade === undefined ? 1 : q.fade);
      n++;
    }
    this.points.geometry.setDrawRange(0, n);
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aSiz.needsUpdate = true; this.aAlp.needsUpdate = true;
  }
  clear() { this.data.length = 0; this.points.geometry.setDrawRange(0, 0); }
}

// ---------------------------------------------------------------- streak pool (tracer / spark lines)
class StreakPool {
  constructor(max) {
    this.max = max;
    this.data = [];
    this.pos = new Float32Array(max * 6);
    this.col = new Float32Array(max * 6);
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('color', this.aCol);
    geo.setDrawRange(0, 0);
    this.mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
    this.lines = new THREE.LineSegments(geo, this.mat);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 8;
  }
  // a line segment flying from (x,y,z) along (dx,dy,dz) with tail length len
  spawn(x, y, z, dx, dy, dz, len, life, r, g, b, speed) {
    if (this.data.length >= this.max) this.data.shift();
    this.data.push({ x, y, z, dx, dy, dz, len, life, max: life, r, g, b, speed: speed || 0, age: 0 });
  }
  update(dt) {
    const d = this.data, p = this.pos, c = this.col;
    let n = 0;
    for (let i = d.length - 1; i >= 0; i--) {
      const q = d[i];
      q.life -= dt; q.age += dt;
      if (q.life <= 0) { d.splice(i, 1); continue; }
      const h = q.age * q.speed;
      const hx = q.x + q.dx * h, hy = q.y + q.dy * h, hz = q.z + q.dz * h;
      const k = Math.pow(q.life / q.max, 0.8);
      const o = n * 6;
      p[o] = hx; p[o + 1] = hy; p[o + 2] = hz;
      p[o + 3] = hx - q.dx * q.len; p[o + 4] = hy - q.dy * q.len; p[o + 5] = hz - q.dz * q.len;
      c[o] = q.r * k; c[o + 1] = q.g * k; c[o + 2] = q.b * k;
      c[o + 3] = 0; c[o + 4] = 0; c[o + 5] = 0;
      n++;
    }
    this.lines.geometry.setDrawRange(0, n * 2);
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true;
  }
  clear() { this.data.length = 0; this.lines.geometry.setDrawRange(0, 0); }
}

// ---------------------------------------------------------------- VFX façade
const AMBIENT_THEMES = {
  ember: { cols: [[1, 0.45, 0.12], [1, 0.7, 0.3], [0.9, 0.25, 0.08]], rise: 0.7, size: 0.075, rate: 16, life: 5.5, drift: 0.35 },
  dust:  { cols: [[0.75, 0.62, 0.5], [0.6, 0.5, 0.42], [0.9, 0.8, 0.68]], rise: 0.12, size: 0.06, rate: 12, life: 6, drift: 0.5 },
  ash:   { cols: [[0.85, 0.82, 0.78], [0.6, 0.56, 0.52], [1, 0.62, 0.3]], rise: -0.35, size: 0.07, rate: 16, life: 6, drift: 0.6 },
  acid:  { cols: [[0.5, 1, 0.4], [0.85, 1, 0.5], [0.3, 0.8, 0.45]], rise: 0.3, size: 0.065, rate: 14, life: 5, drift: 0.4 },
  gold:  { cols: [[1, 0.82, 0.4], [1, 0.95, 0.7], [0.9, 0.6, 0.2]], rise: 0.25, size: 0.06, rate: 12, life: 5.5, drift: 0.3 },
  void:  { cols: [[0.7, 0.5, 1], [0.45, 0.3, 0.9], [1, 0.6, 0.95]], rise: 0.4, size: 0.08, rate: 18, life: 5, drift: 0.5 },
};

export class VFX {
  constructor(scene) {
    this.floor = () => 0; // the game points this at the current sector's ground height
    const dot = make_dot();
    const smoke = make_smoke();
    this.add = new ParticlePool(700, dot, THREE.AdditiveBlending, 9);
    this.smoke = new ParticlePool(420, smoke, THREE.NormalBlending, 4);
    this.amb = new ParticlePool(160, dot, THREE.AdditiveBlending, 2);
    this.streaks = new StreakPool(64);
    scene.add(this.add.points, this.smoke.points, this.amb.points);
    this.streaks.lines.renderOrder = 8;
    scene.add(this.streaks.lines);

    // shockwave rings (flat additive quads)
    const ringTex = make_ring();
    this.rings = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false; mesh.renderOrder = 3;
      scene.add(mesh);
      this.rings.push({ m: mesh, mat: m, active: false, t: 0, dur: 1, delay: 0, r0: 0.5, r1: 4, color: 0xffffff });
    }
    this.ringNext = 0;

    // soft billboard flashes
    const glowTex = make_glow();
    this.flashes = [];
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false; sp.renderOrder = 7;
      scene.add(sp);
      this.flashes.push({ sp, mat, active: false, t: 0, dur: 0.1, size: 1 });
    }
    this.flashNext = 0;

    // floor decals ring buffer
    const decalTex = {
      blood: [decal_blood(0), decal_blood(1), decal_blood(2)],
      scorch: [decal_scorch()],
      crack: [decal_crack()],
      acid: [decal_acid()],
    };
    this.decals = [];
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false; mesh.renderOrder = 1;
      scene.add(mesh);
      this.decals.push({ m: mesh, mat, active: false, t: 0, dur: 12, size: 1 });
    }
    this.decalNext = 0;
    this.decalTex = decalTex;

    this.scale = 500;
    this.ambient = AMBIENT_THEMES.ember;
    this.ambAcc = 0;
    this.now = 0;
    this.last_hit = 0;
  }

  set_viewport(h, fov) {
    this.scale = h / (2 * Math.tan((fov || 76) * Math.PI / 360));
    for (const p of [this.add, this.smoke, this.amb]) p.mat.uniforms.uScale.value = this.scale;
  }
  set_ambient(name) { this.ambient = AMBIENT_THEMES[name] || AMBIENT_THEMES.ember; this.ambAcc = 0; }

  // ---- expanding shock ring on the floor plane (y = 0.06)
  ring(x, z, r0, r1, dur, color, o = {}) {
    const r = this.rings[this.ringNext++ % this.rings.length];
    r.active = true; r.t = 0; r.dur = dur; r.r0 = r0; r.r1 = r1; r.delay = o.delay || 0; r.color = color;
    r.y = o.y === undefined ? 0.08 + this.floor(x, z) : o.y;
    r.m.position.set(x, r.y, z);
    r.m.visible = false;
    r.mat.color.setHex(color); r.mat.opacity = 0;
  }

  // ---- omnidirectional additive point burst
  burst(x, y, z, n, o = {}) {
    const cols = o.cols || [[1, 0.62, 0.2], [1, 0.85, 0.45], [1, 0.32, 0.08]];
    const speed = o.speed ?? 5, life = o.life ?? 0.5, g = o.gravity ?? 4.5, drag = o.drag ?? 2.2;
    const sz = o.size ?? 0.12, sz1 = o.size1 ?? 0.02, up = o.up ?? 1.2, fade = o.fade ?? 1.1;
    const spread = o.spread ?? 0.05, bounce = o.bounce ?? 0;
    const dir = o.dir, ds = o.dirSpread ?? 0.4;
    const h = o.flat ?? 1; // horizontal stretch for rings
    for (let i = 0; i < n; i++) {
      const c = cols[(Math.random() * cols.length) | 0];
      let vx, vy, vz;
      if (dir) {
        const s = speed * rand(0.45, 1), a = Math.random() * TAU, e = rand(-ds, ds), m = rand(-ds, ds);
        const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
        vx = (dir.x / dl + Math.cos(a) * e) * s; vy = (dir.y / dl + rand(-ds, ds) * 0.6) * s + up * 0.4; vz = (dir.z / dl + Math.sin(a) * m) * s;
      } else {
        const a = Math.random() * TAU, r = Math.sqrt(Math.random()), e = rand(0.15, 1);
        const s = speed * rand(0.3, 1);
        vx = Math.cos(a) * s * r * h; vy = e * s + up; vz = Math.sin(a) * s * r * h;
      }
      this.add.spawn(x + rand(-spread, spread), y + rand(-spread, spread), z + rand(-spread, spread), vx, vy, vz, life * rand(0.55, 1.25), c[0], c[1], c[2], sz * rand(0.7, 1.3), sz1, g, drag, bounce, fade);
    }
  }

  // ---- smoke / dust puff (normal blend)
  puff(x, y, z, n, o = {}) {
    const speed = o.speed ?? 1.4, life = o.life ?? 0.9, g = o.gravity ?? -0.3, drag = o.drag ?? 1.6;
    const cols = o.cols || [[0.32, 0.28, 0.26], [0.22, 0.2, 0.19], [0.45, 0.4, 0.36]];
    const size = o.size ?? 0.8, size1 = o.size1 ?? 2.2, alpha = o.alpha ?? 0.5;
    for (let i = 0; i < n; i++) {
      const c = cols[(Math.random() * cols.length) | 0];
      const a = Math.random() * TAU, s = speed * rand(0.2, 1);
      this.smoke.spawn(x + rand(-0.2, 0.2), y + rand(-0.15, 0.2), z + rand(-0.2, 0.2), Math.cos(a) * s, rand(0.2, 1) * (o.up ?? 1), Math.sin(a) * s, life * rand(0.7, 1.3), c[0] * alpha * 2, c[1] * alpha * 2, c[2] * alpha * 2, size, size1, g, drag, 0, 1.2);
    }
  }

  // ---- chunky debris / gibs
  debris(x, y, z, n, cols, speed = 6, o = {}) {
    const life = o.life ?? 1.0, size = o.size ?? 0.12, g = o.gravity ?? 16, bounce = o.bounce ?? 0.35;
    for (let i = 0; i < n; i++) {
      const c = cols[(Math.random() * cols.length) | 0];
      const a = Math.random() * TAU, e = rand(0.1, 1), s = speed * rand(0.3, 1);
      this.smoke.spawn(x + rand(-0.2, 0.2), y + rand(-0.2, 0.2), z + rand(-0.2, 0.2), Math.cos(a) * s, e * s * 0.8 + 1.5, Math.sin(a) * s, life * rand(0.6, 1.2), c[0] * 1.4, c[1] * 1.4, c[2] * 1.4, size * rand(0.7, 1.5), size * 0.3, g, 0.4, bounce, 0.7);
    }
  }

  // ---- gore burst with directional spray + floor trail
  blood(x, y, z, dx, dz, amount = 10) {
    const cols = [[0.85, 0.06, 0.04], [0.55, 0.02, 0.02], [1, 0.25, 0.1], [0.4, 0.01, 0.02]];
    this.burst(x, y, z, amount, { speed: 4.6, life: 0.42, up: 0.9, gravity: 13, drag: 1.2, cols, size: 0.16, size1: 0.04 });
    this.debris(x, y, z, Math.max(2, Math.round(amount * 0.5)), [[0.5, 0.04, 0.04], [0.3, 0.02, 0.02], [0.7, 0.12, 0.08]], 4.5, { life: 0.8, size: 0.1 });
    if (dx !== undefined && amount >= 8) this.burst(x, y, z, 3, { speed: 3, life: 0.3, cols, size: 0.14, dir: { x: dx, y: 0.5, z: dz }, dirSpread: 0.5 });
  }

  // ---- connecting tracer / hot spark line
  streak(x, y, z, dx, dy, dz, rgb = [1, 0.85, 0.5], o = {}) {
    const len = o.len ?? 2.6, life = o.life ?? 0.09, n = o.n ?? 1, speed = o.speed ?? 110, spread = o.spread ?? 0;
    const l = Math.hypot(dx, dy, dz) || 1;
    const nx = dx / l, ny = dy / l, nz = dz / l;
    for (let i = 0; i < n; i++) {
      const jx = spread ? rand(-spread, spread) : 0, jy = spread ? rand(-spread, spread) : 0, jz = spread ? rand(-spread, spread) : 0;
      const ml = Math.hypot(nx + jx, ny + jy, nz + jz) || 1;
      this.streaks.spawn(x, y, z, (nx + jx) / ml, (ny + jy) / ml, (nz + jz) / ml, len * rand(0.7, 1.3), life * rand(0.7, 1.3), rgb[0], rgb[1], rgb[2], speed * rand(0.8, 1.2));
    }
  }

  // ---- hot sparks bouncing off a surface along the surface normal (nx,ny,nz)
  sparks(x, y, z, nx, ny, nz, color = [1, 0.8, 0.4], n = 6) {
    const c2 = [color[0] * 0.75, color[1] * 0.6, color[2] * 0.4];
    this.burst(x, y, z, n, { speed: 6.5, life: 0.28, gravity: 11, drag: 1.6, cols: [color, c2, [1, 1, 0.9]], size: 0.13, size1: 0.02, dir: { x: nx, y: ny, z: nz }, dirSpread: 0.75, up: 0.3, spread: 0.03 });
    // 2-3 bright micro-streaks along the normal
    this.streak(x, y, z, nx, ny, nz, color, { len: 0.9, life: 0.07, n: Math.min(3, Math.max(1, Math.round(n / 3))), speed: 42, spread: 0.55 });
  }

  // ---- hit embers: fast outward ring of glowing motes around an impact (reads at range)
  embers(x, y, z, n = 8, color = [1, 0.75, 0.35], o = {}) {
    const speed = o.speed ?? 6.2, life = o.life ?? 0.36, size = o.size ?? 0.19;
    const c2 = [color[0] * 0.7, color[1] * 0.55, color[2] * 0.45];
    this.burst(x, y, z, n, { speed, life, up: o.up ?? 1.6, gravity: o.gravity ?? 5.5, drag: 2.2, cols: [color, [1, 0.96, 0.82], c2], size, size1: 0.03, flat: 1 });
  }

  // ---- composite hit effect for a bullet/beam/melee impact at (x,y,z) hit along normal n
  hit(x, y, z, nx = 0, ny = 0.5, nz = 0, o = {}) {
    const col = o.color || [1, 0.72, 0.3];
    const hex = o.hex || 0xffb050;
    const s = o.scale ?? 1;
    this.flash(x + nx * 0.08, y + ny * 0.08, z + nz * 0.08, 1.1 * s + (o.flashSize || 0), hex, 0.07);
    this.sparks(x, y, z, nx, ny, nz, col, Math.round(7 * s));
    this.embers(x, y, z, Math.round(9 * s), col, { speed: 5.5 * s + 1.2 });
    this.streak(x, y, z, nx, ny, nz, col, { len: 1.4 * s, life: 0.08, n: 2, speed: 55, spread: 0.5 });
    if (o.gore) this.blood(x, y, z, -nx * 0.5, -nz * 0.5, o.gore);
    this.puff(x, y, z, 1, { speed: 0.9, life: 0.4, size: 0.35, size1: 1.2, up: 0.4, cols: o.puffCols || [[0.42, 0.3, 0.26], [0.3, 0.22, 0.2]], alpha: 0.35 });
  }

  // ---- reticle impact mark: four short ticks + a pinpoint flash at a wall/floor hit
  mark(x, y, z, nx, ny, nz, color = [1, 0.9, 0.6]) {
    this.flash(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05, 0.55, 0xfff0c0, 0.06);
    // two crossed pairs of streaks in the surface plane
    const ux = Math.abs(ny) > 0.8 ? 1 : 0, uy = Math.abs(ny) > 0.8 ? 0 : 1, uz = 0;
    const ax = ny * uz - nz * uy, ay = nz * ux - nx * uz, az = nx * uy - ny * ux;
    const al = Math.hypot(ax, ay, az) || 1;
    const bx = nz * ay - ny * az, by = nx * az - nz * ax, bz = ny * ax - nx * ay;
    const bl = Math.hypot(bx, by, bz) || 1;
    for (const [dx, dy, dz] of [[ax / al, ay / al, az / al], [-ax / al, -ay / al, -az / al], [bx / bl, by / bl, bz / bl], [-bx / bl, -by / bl, -bz / bl]]) {
      this.streak(x, y, z, dx, dy, dz, color, { len: 0.35, life: 0.11, speed: 14 });
    }
  }

  // ---- muzzle blast: directional flare + forward smoke + short streak fan
  muzzle(x, y, z, dx, dy, dz, color = [1, 0.82, 0.45], o = {}) {
    const s = o.scale ?? 1;
    this.flash(x, y, z, 1.5 * s, o.hex ?? 0xffc060, 0.05);
    this.burst(x, y, z, Math.round(5 * s), { speed: 12 * s, life: 0.14, gravity: 2, drag: 3.2, cols: [color, [1, 0.95, 0.8], [color[0] * 0.6, color[1] * 0.4, color[2] * 0.2]], size: 0.12, size1: 0.02, dir: { x: dx, y: dy, z: dz }, dirSpread: 0.28, up: 0.4 });
    this.streak(x, y, z, dx, dy, dz, color, { len: 1.1 * s, life: 0.06, n: 2, speed: 34, spread: 0.35 });
    // a wisp, not a cloud: held fire must never fog the crosshair
    if (Math.random() < 0.35 * s) this.puff(x + dx * 0.3, y + dy * 0.3, z + dz * 0.3, 1, { speed: 0.9, life: 0.3, size: 0.12, size1: 0.5, up: 1.1, cols: [[0.5, 0.48, 0.46], [0.36, 0.34, 0.33]], alpha: 0.16 });
  }

  // ---- dash trail: ground shock ring + horizontal streaks + dust
  dash(x, y, z, dx, dz) {
    this.ring(x, z, 0.3, 2.4, 0.26, 0xff8a3a);
    this.burst(x, y + 0.4, z, 8, { speed: 4, life: 0.3, gravity: 2, drag: 3, cols: [[1, 0.55, 0.2], [1, 0.8, 0.45]], size: 0.14, size1: 0.02, dir: { x: -dx, y: 0.3, z: -dz }, dirSpread: 0.5 });
    this.streak(x, y + 0.6, z, -dx, 0, -dz, [1, 0.6, 0.28], { len: 1.6, life: 0.15, n: 3, speed: 12, spread: 0.25 });
    this.puff(x, 0.35, z, 3, { speed: 2.2, life: 0.6, size: 0.7, size1: 2.0, up: 0.6, cols: [[0.4, 0.3, 0.26], [0.28, 0.22, 0.2]], alpha: 0.4 });
  }

  // ---- floor decal: 'blood' | 'scorch' | 'crack' | 'acid'.
  // Signature matches the original caller contract: (kind, x, z, size, y, opacity).
  decal(kind, x, z, size = 2.2, y = 0.035, opacity = 0.9) {
    const d = this.decals[this.decalNext++ % this.decals.length];
    const set = this.decalTex[kind] || this.decalTex.blood;
    d.mat.map = set[(Math.random() * set.length) | 0];
    d.mat.opacity = opacity;
    d.mat.needsUpdate = true;
    d.active = true; d.t = 0; d.dur = 1;
    d.m.position.set(x, y + this.floor(x, z), z);
    d.m.rotation.z = Math.random() * TAU;
    d.m.scale.set(size, size, 1);
    d.m.visible = true;
  }

  flash(x, y, z, size = 1.2, color = 0xffffff, dur = 0.11) {
    const f = this.flashes[this.flashNext++ % this.flashes.length];
    f.active = true; f.t = 0; f.dur = dur; f.size = size;
    f.sp.position.set(x, y, z); f.sp.visible = true; f.mat.opacity = 1;
    f.mat.color.setHex(color); f.sp.scale.set(size, size, 1);
  }

  // ---- ambient motes drifting around the camera; center = {x, z, wallH} or null
  update(dt, center) {
    this.now += dt;
    this.add.update(dt); this.smoke.update(dt); this.amb.update(dt); this.streaks.update(dt);

    if (center && dt > 0) {
      const th = this.ambient;
      this.ambAcc += dt * th.rate;
      while (this.ambAcc >= 1) {
        this.ambAcc -= 1;
        const a = Math.random() * TAU, r = rand(3, 19);
        const c = th.cols[(Math.random() * th.cols.length) | 0];
        const life = th.life * rand(0.6, 1.3);
        this.amb.spawn(center.x + Math.cos(a) * r, rand(0.15, Math.max(1.2, (center.wallH || 5) - 0.4)), center.z + Math.sin(a) * r,
          rand(-th.drift, th.drift), th.rise * rand(0.5, 1.5), rand(-th.drift, th.drift), life, c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, th.size, th.size * 0.3, 0, 0.2, 0, 1.4);
      }
    }

    for (const r of this.rings) {
      if (!r.active) continue;
      if (r.delay > 0) { r.delay -= dt; if (r.delay > 0) continue; r.m.visible = true; }
      r.t += dt;
      const k = r.t / r.dur;
      if (k >= 1) { r.active = false; r.m.visible = false; continue; }
      const e = 1 - Math.pow(1 - k, 2.4);
      const s = (r.r0 + (r.r1 - r.r0) * e) * 2;
      r.m.scale.set(s, s, 1);
      r.mat.opacity = Math.pow(1 - k, 1.5) * 0.92;
    }
    for (const f of this.flashes) {
      if (!f.active) continue;
      f.t += dt;
      const k = f.t / f.dur;
      if (k >= 1) { f.active = false; f.sp.visible = false; continue; }
      const s = f.size * (0.6 + 0.9 * Math.sqrt(k) * 0.9);
      f.sp.scale.set(s, s, 1);
      f.mat.opacity = Math.pow(1 - k, 1.4);
    }
    for (const d of this.decals) {
      // floor decals persist until the ring buffer overwrites them or the level clears
    }
  }

  clear() {
    this.add.clear(); this.smoke.clear(); this.amb.clear(); this.streaks.clear();
    for (const r of this.rings) { r.active = false; r.m.visible = false; }
    for (const f of this.flashes) { f.active = false; f.sp.visible = false; }
    for (const d of this.decals) { d.active = false; d.m.visible = false; d.mat.opacity = 0; }
    this.ambAcc = 0; this.ringNext = 0; this.flashNext = 0; this.decalNext = 0;
  }
}
