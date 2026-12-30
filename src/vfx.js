// VFX — GPU point particle pools (additive embers + normal-blended smoke/debris/gibs),
// expanding shockwave rings, floor decals (blood, scorch, acid), hit flashes and ambient motes.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- textures
function make_dot(col) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(col ? 0.35 : 0.25, 'rgba(255,255,255,0.8)');
  gr.addColorStop(col ? 0.75 : 0.6, 'rgba(255,255,255,0.18)');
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
  gr.addColorStop(0.9, 'rgba(255,255,255,0.35)');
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

// ---------------------------------------------------------------- VFX façade
const AMBIENT_THEMES = {
  ember: { cols: [[1, 0.45, 0.12], [1, 0.7, 0.3], [0.9, 0.25, 0.08]], rise: 0.7, size: 0.075, rate: 16, life: 5.5, additive: true },
  dust:  { cols: [[0.75, 0.62, 0.5], [0.6, 0.5, 0.42], [0.9, 0.8, 0.68]], rise: 0.08, size: 0.05, rate: 10, life: 7, additive: false },
  ash:   { cols: [[0.85, 0.8, 0.78], [0.55, 0.5, 0.5], [1, 0.62, 0.35]], rise: -0.35, size: 0.07, rate: 14, life: 6.5, additive: false },
  spore: { cols: [[0.45, 1, 0.3], [0.75, 1, 0.5], [0.2, 0.75, 0.3]], rise: 0.16, size: 0.075, rate: 16, life: 5.5, additive: true },
  gold:  { cols: [[1, 0.84, 0.4], [1, 0.95, 0.7], [0.9, 0.6, 0.2]], rise: 0.14, size: 0.065, rate: 12, life: 6, additive: true },
  void:  { cols: [[0.72, 0.4, 1], [0.95, 0.6, 1], [0.45, 0.2, 0.9]], rise: 0.22, size: 0.08, rate: 14, life: 5.5, additive: true },
};

export class VFX {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.dot = make_dot(false);
    this.smokeTex = make_smoke();
    this.ringTex = make_ring();
    this.glowTex = make_glow();
    this.add = new ParticlePool(1400, this.dot, THREE.AdditiveBlending, 6);
    this.smoke = new ParticlePool(520, this.smokeTex, THREE.NormalBlending, 3);
    this.group.add(this.add.points, this.smoke.points);

    // shock rings (flat on the floor)
    this.rings = [];
    const rgeo = new THREE.PlaneGeometry(1, 1);
    this.ringGeo = rgeo;
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this.ringTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(rgeo, mat);
      m.rotation.x = -Math.PI / 2;
      m.visible = false; m.renderOrder = 5;
      this.group.add(m);
      this.rings.push({ m, mat, active: false, t: 0, dur: 0.4, r0: 0, r1: 1, delay: 0, breakaway: 0 });
    }
    this.ringNext = 0;

    // hit flashes (billboard glow pops)
    this.flashes = [];
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      sp.visible = false; sp.renderOrder = 6;
      this.group.add(sp);
      this.flashes.push({ sp, mat, active: false, t: 0, dur: 0.12, size: 1 });
    }
    this.flashNext = 0;

    // floor decals
    const dgeo = new THREE.PlaneGeometry(1, 1);
    this.decalGeo = dgeo;
    this.decalTex = {
      blood: [decal_blood(0), decal_blood(1), decal_blood(2)],
      scorch: [decal_scorch()],
      crack: [decal_crack()],
    };
    this.decals = [];
    for (let i = 0; i < 46; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this.decalTex.blood[0], transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const m = new THREE.Mesh(dgeo, mat);
      m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 1;
      this.group.add(m);
      this.decals.push({ m, mat, idx: i });
    }
    this.decalNext = 0;

    // ambient motes
    this.amb = new ParticlePool(260, this.dot, THREE.AdditiveBlending, 2);
    this.group.add(this.amb.points);
    this.ambTheme = 'ember';
    this.ambAcc = 0;
    this._v = new THREE.Vector3();
  }

  set_viewport(h, fovDeg) {
    const s = h / (2 * Math.tan((fovDeg * Math.PI / 180) * 0.5));
    this.add.mat.uniforms.uScale.value = s;
    this.smoke.mat.uniforms.uScale.value = s;
    this.amb.mat.uniforms.uScale.value = s;
  }

  // ---- generic burst on the additive pool
  burst(x, y, z, n, o = {}) {
    const speed = o.speed ?? 5, life = o.life ?? 0.4, g = o.gravity ?? 9, drag = o.drag ?? 1.4;
    const cols = o.cols || [[1, 0.5, 0.15], [1, 0.8, 0.35], [1, 0.25, 0.08]];
    const sz = o.size ?? 0.22, sz1 = o.size1 ?? 0.05;
    const up = o.up ?? 1.2, bounce = o.bounce ?? 0.0, fade = o.fade ?? 1;
    const sx = o.spread ?? 0.1, sy = o.spread ?? 0.15;
    const dir = o.dir || null;
    for (let i = 0; i < n; i++) {
      const c = cols[(Math.random() * cols.length) | 0];
      let vx, vy, vz;
      if (dir) {
        const j = o.dirSpread ?? 0.55;
        vx = (dir.x + rand(-j, j)) * speed * rand(0.35, 1);
        vy = (dir.y + rand(-j, j)) * speed * rand(0.35, 1);
        vz = (dir.z + rand(-j, j)) * speed * rand(0.35, 1);
      } else {
        const a = Math.random() * TAU, e = rand(-1, 1), s = speed * rand(0.25, 1);
        const h = Math.sqrt(Math.max(0, 1 - e * e * 0.55));
        vx = Math.cos(a) * s * h; vy = e * s + up; vz = Math.sin(a) * s * h;
      }
      this.add.spawn(x + rand(-sx, sx), y + rand(-sy, sy), z + rand(-sx, sx), vx, vy, vz, life * rand(0.55, 1.25), c[0], c[1], c[2], sz * rand(0.7, 1.3), sz1, g, drag, bounce, fade);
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

  blood(x, y, z, dx, dz, amount = 10) {
    const cols = [[0.85, 0.06, 0.04], [0.55, 0.02, 0.02], [1, 0.25, 0.1], [0.4, 0.01, 0.02]];
    this.burst(x, y, z, amount, { speed: 4.6, life: 0.42, up: 0.9, gravity: 13, drag: 1.2, cols, size: 0.16, size1: 0.04 });
    this.debris(x, y, z, Math.max(2, Math.round(amount * 0.5)), [[0.5, 0.04, 0.04], [0.3, 0.02, 0.02], [0.7, 0.12, 0.08]], 4.5, { life: 0.8, size: 0.1 });
    if (dx !== undefined && amount >= 8) this.burst(x, y, z, 3, { speed: 3, life: 0.3, cols, size: 0.14, dir: { x: dx, y: 0.5, z: dz }, dirSpread: 0.5 });
  }

  sparks(x, y, z, nx, ny, nz, color = [1, 0.8, 0.4], n = 6) {
    const c2 = [color[0] * 0.75, color[1] * 0.6, color[2] * 0.4];
    this.burst(x, y, z, n, { speed: 6.5, life: 0.28, gravity: 11, drag: 1.6, cols: [color, c2, [1, 1, 0.9]], size: 0.13, size1: 0.02, dir: { x: nx, y: ny, z: nz }, dirSpread: 0.75, up: 0.3, spread: 0.03 });
  }

  flash(x, y, z, size = 1.2, color = 0xffffff, dur = 0.11) {
    const f = this.flashes[this.flashNext++ % this.flashes.length];
    f.active = true; f.t = 0; f.dur = dur; f.size = size;
    f.sp.position.set(x, y, z); f.sp.visible = true; f.mat.opacity = 1;
    f.mat.color.setHex(color); f.sp.scale.set(size, size, 1);
  }

  ring(x, z, r0, r1, dur, color = 0xffa040, o = {}) {
    const r = this.rings[this.ringNext++ % this.rings.length];
    r.active = true; r.t = 0; r.dur = dur; r.r0 = r0; r.r1 = r1; r.y = o.y ?? 0.08; r.delay = o.delay || 0;
    r.m.position.set(x, r.y, z);
    r.mat.color.setHex(color);
    r.mat.opacity = 0;
    const s = Math.max(0.01, r0 * 2);
    r.m.scale.set(s, s, 1);
    r.m.visible = false;
  }

  decal(kind, x, z, size = 2.2, y = 0.035, opacity = 0.9) {
    const set = this.decalTex[kind] || this.decalTex.blood;
    const d = this.decals[this.decalNext++ % this.decals.length];
    d.mat.map = set[(Math.random() * set.length) | 0];
    d.mat.opacity = opacity;
    d.mat.rotation = Math.random() * TAU;
    d.mat.needsUpdate = true;
    d.m.position.set(x, y, z);
    d.m.scale.set(size, size, 1);
    d.m.visible = true;
  }

  // ---- ambient motes drifting around the player, themed per sector
  set_ambient(theme) { this.ambTheme = AMBIENT_THEMES[theme] ? theme : 'ember'; this.amb.clear(); }
  update_ambient(dt, px, pz, wallH) {
    const th = AMBIENT_THEMES[this.ambTheme];
    const dirty = th.additive ? this.add : this.smoke;
    this.ambAcc += dt * th.rate;
    while (this.ambAcc >= 1) {
      this.ambAcc -= 1;
      const a = Math.random() * TAU, r = rand(2, 20);
      const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r;
      const y = th.rise < 0 ? rand(wallH * 0.5, wallH - 0.3) : rand(0.1, wallH - 0.6);
      const c = th.cols[(Math.random() * th.cols.length) | 0];
      this.amb.spawn(x, y, z, rand(-0.35, 0.35), th.rise * rand(0.4, 1), rand(-0.35, 0.35), th.life * rand(0.6, 1.2), c[0], c[1], c[2], th.size * rand(0.6, 1.5), th.size * 0.4, 0, 0.25, 0, 1.4);
    }
  }

  update(dt, amb = null) {
    this.add.update(dt);
    this.smoke.update(dt);
    this.amb.update(dt);
    if (amb) this.update_ambient(dt, amb.x, amb.z, amb.wallH);
    // rings
    for (const r of this.rings) {
      if (!r.active) continue;
      if (r.delay > 0) { r.delay -= dt; continue; }
      if (!r.m.visible) r.m.visible = true;
      r.t += dt;
      const k = clamp01(r.t / r.dur);
      const e = 1 - Math.pow(1 - k, 2.4);
      const rad = r.r0 + (r.r1 - r.r0) * e;
      r.m.scale.set(rad * 2, rad * 2, 1);
      r.mat.opacity = Math.pow(1 - k, 1.5) * 0.95;
      if (k >= 1) { r.active = false; r.m.visible = false; }
    }
    // flashes
    for (const f of this.flashes) {
      if (!f.active) continue;
      f.t += dt;
      const k = f.t / f.dur;
      if (k >= 1) { f.active = false; f.sp.visible = false; continue; }
      const s = f.size * (0.6 + 0.9 * Math.sqrt(k) * 0.9);
      f.sp.scale.set(s, s, 1);
      f.mat.opacity = Math.pow(1 - k, 1.4);
    }
  }

  clear() {
    this.add.clear(); this.smoke.clear(); this.amb.clear();
    for (const r of this.rings) { r.active = false; r.m.visible = false; }
    for (const f of this.flashes) { f.active = false; f.sp.visible = false; }
    for (const d of this.decals) { d.m.visible = false; d.mat.opacity = 0; }
    this.ambAcc = 0; this.ringNext = 0; this.flashNext = 0; this.decalNext = 0;
  }
}

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
