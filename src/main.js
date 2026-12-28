// HELLGATE — browser FPS engine.
// Three.js renderer, grid-world levels, sprite demons, synthesized audio, procedural art.
import * as THREE from 'three';
import { LEVELS, CELL } from './levels.js';
import { build_textures } from './textures.js';
import { build_enemy_art, build_pickup_art } from './sprites.js';
import { build_weapon_art, FLASH_COLORS } from './weaponart.js';
import { AudioEngine } from './audio.js';
import { World } from './world.js';

// ------------------------------------------------------------------ helpers
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;
const NO_LOCK = new URLSearchParams(location.search).has('nolock');

// ------------------------------------------------------------------ tuning
const PLAYER = {
  radius: 0.62, eye: 2.02, speed: 11.6, accel: 15, friction: 14,
  gravity: 27, jumpV: 8.6, dashSpeed: 34, dashTime: 0.17, dashCd: 1.15,
  maxHp: 100, maxArmor: 100, lavaDps: 20,
};
const AMMO_CAP = { bullets: 300, shells: 80, rockets: 40, cells: 120 };

// rate in seconds between shots; pellets/spread in radians from aim cone.
const WEAPONS = {
  ripper: { id: 'ripper', name: 'RIPPER', cat: 'primary', ammo: 'bullets', label: 'BULLETS', rate: 0.092, auto: true, dmg: 15, pellets: 1, spread: 0.012, kick: 0.011, sfx: 'ripper', vol: 0.8, alert: 12, tracer: 0xffe08a, flash: 'bullet' },
  scattergun: { id: 'scattergun', name: 'SCATTERGUN', cat: 'primary', ammo: 'shells', label: 'SHELLS', rate: 0.8, auto: false, dmg: 11, pellets: 9, spread: 0.105, kick: 0.058, sfx: 'scatter', vol: 1.0, alert: 26, tracer: 0xffc46a, flash: 'double', range: 50 },
  vulcan: { id: 'vulcan', name: 'VULCAN', cat: 'primary', ammo: 'bullets', label: 'BULLETS', rate: 0.048, auto: true, dmg: 9, pellets: 1, spread: 0.03, kick: 0.008, sfx: 'vulcan', vol: 0.62, alert: 15, tracer: 0xffdc8a, flash: 'minigun', spinup: 0.34 },
  thumper: { id: 'thumper', name: 'THUMPER', cat: 'secondary', ammo: 'rockets', label: 'ROCKETS', rate: 0.9, auto: false, kick: 0.07, sfx: 'thump', vol: 1.0, alert: 28, flash: 'thump', fire: 'rocket' },
  nova: { id: 'nova', name: 'NOVA LANCE', cat: 'secondary', ammo: 'cells', label: 'CELLS', rate: 1.12, auto: false, dmg: 165, kick: 0.095, sfx: 'nova', vol: 1.0, alert: 34, flash: 'nova', fire: 'nova' },
};
const PRIMARY_ORDER = ['ripper', 'scattergun', 'vulcan'];
const SECONDARY_ORDER = ['thumper', 'nova'];
const PRIMARY_NAMES = { ripper: 'RIPPER', scattergun: 'SCATTERGUN', vulcan: 'VULCAN' };
const SECONDARY_NAMES = { thumper: 'THUMPER', nova: 'NOVA LANCE' };

const ENEMY_DEFS = {
  grunt: { type: 'grunt', label: 'HELL GRUNT', hp: 30, speed: 6.2, radius: 0.55, height: 2.55, keep: 9, aggro: 26, ranged: true, range: 26, windup: 0.36, recover: 0.12, cd: [1.25, 1.95], pain: 0.65, pitch: 1.18, corpseW: 3.1, drop: 'ammo', dropCh: 0.3 },
  imp: { type: 'imp', label: 'CINDER IMP', hp: 55, speed: 5.6, radius: 0.55, height: 2.55, keep: 8.5, aggro: 27, ranged: true, range: 27, windup: 0.46, recover: 0.16, cd: [1.7, 2.35], pain: 0.5, pitch: 1.0, corpseW: 3.1, drop: 'shells', dropCh: 0.32 },
  brute: { type: 'brute', label: 'BLOOD BRUTE', hp: 95, speed: 7.3, radius: 0.8, height: 2.8, keep: 2.1, melee: 2.5, aggro: 22, ranged: false, windup: 0.3, recover: 0.2, cd: [0.72, 1.0], pain: 0.22, pitch: 0.9, corpseW: 3.3, drop: 'rockets', dropCh: 0.42 },
  tyrant: { type: 'tyrant', label: 'ASH TYRANT', hp: 320, speed: 4.6, radius: 1.2, height: 4.65, keep: 10, melee: 3.4, aggro: 40, ranged: true, range: 34, windup: 0.62, recover: 0.3, cd: [1.9, 2.3], pain: 0, pitch: 0.55, corpseW: 4.2, drop: 'cells', dropCh: 1 },
};

const DEATH_LINES = [
  'The gate is still hungry.',
  'Your blood joins the foundry floor.',
  'Something on the other side just smiled.',
  'The demons will be here when you get back.',
];

// ------------------------------------------------------------------ DOM refs
const canvas = $('game');
const weaponCanvas = $('weapon');
const wctx = weaponCanvas.getContext('2d');
weaponCanvas.width = 720; weaponCanvas.height = 450;

const dom = {
  hud: $('hud'), menu: $('menu'), pause: $('pause'), clear: $('clear'), dead: $('dead'), victory: $('victory'),
  fade: $('fade'), hurt: $('hurt'), pickflash: $('pickflash'), lavaflash: $('lavaflash'),
  crosshair: $('crosshair'), feed: $('feed'), banner: $('banner'), bannerCode: $('banner-code'), bannerName: $('banner-name'), bannerSub: $('banner-sub'),
  bossbar: $('bossbar'), bossName: $('boss-name'), bossFill: $('boss-fill'),
  lockhint: $('lockhint'), statusbar: $('statusbar'), primarySlots: $('primary-slots'), secondarySlots: $('secondary-slots'),
  hpNum: $('hp-num'), armorNum: $('armor-num'), ammoNum: $('ammo-num'), ammoLabel: $('ammo-label'), weaponName: $('weapon-name'),
  lvlCode: $('lvl-code'), lvlName: $('lvl-name'), killsNum: $('kills-num'), killsTotal: $('kills-total'),
};

// ------------------------------------------------------------------ renderer / scene
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.06, 180);
camera.rotation.order = 'YXZ';
scene.add(camera);

const ambient = new THREE.AmbientLight(0xffffff, 1.0);
scene.add(ambient);
// lights whose count never changes during play (avoids shader recompiles)
const playerLight = new THREE.PointLight(0xffc089, 34, 26, 1.5);
playerLight.position.set(0, 30, 0);
scene.add(playerLight);
const muzzleLight = new THREE.PointLight(0xffa850, 0, 30, 1.6);
muzzleLight.position.set(0, 30, 0);
scene.add(muzzleLight);
const explosionLights = [];
for (let i = 0; i < 2; i++) {
  const l = new THREE.PointLight(0xff8a3a, 0, 26, 1.6);
  l.position.set(0, 30, 0);
  scene.add(l);
  explosionLights.push(l);
}
const projLights = [];
for (let i = 0; i < 2; i++) {
  const l = new THREE.PointLight(0xff8a3a, 0, 16, 1.7);
  l.position.set(0, 30, 0);
  scene.add(l);
  projLights.push(l);
}

// ------------------------------------------------------------------ assets
const textures = build_textures();
const enemyArt = build_enemy_art();
const pickupArt = build_pickup_art();
const weaponArt = build_weapon_art();
const audio = new AudioEngine();

const entityGroup = new THREE.Group();
const fxGroup = new THREE.Group();
scene.add(entityGroup);
scene.add(fxGroup);

// ------------------------------------------------------------------ FX pools
// soft round dot for particle points (white; vertex colors tint it)
function make_dot_texture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.3, 'rgba(255,255,255,0.85)');
  gr.addColorStop(0.65, 'rgba(255,255,255,0.28)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
const dotTex = make_dot_texture();
dotTex.colorSpace = THREE.SRGBColorSpace;

// jagged explosion star (white-hot core, orange arms) for the blast sprite
function make_blast_texture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 64);
  gr.addColorStop(0, 'rgba(255,255,245,1)');
  gr.addColorStop(0.22, 'rgba(255,230,150,0.95)');
  gr.addColorStop(0.45, 'rgba(255,140,45,0.6)');
  gr.addColorStop(0.75, 'rgba(200,50,10,0.22)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 64, 0, TAU); g.fill();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + (i % 2 ? 0.12 : -0.08);
    const len = 46 + (i % 3) * 9;
    const w = 0.055 + (i % 2) * 0.035;
    const lgr = g.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    lgr.addColorStop(0, 'rgba(255,240,190,0.95)');
    lgr.addColorStop(0.55, 'rgba(255,140,40,0.65)');
    lgr.addColorStop(1, 'rgba(180,30,0,0)');
    g.fillStyle = lgr; g.beginPath(); g.moveTo(0, 0);
    g.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len);
    g.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len);
    g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const blastTex = make_blast_texture();

const tmpColor = new THREE.Color();
const tmpV = new THREE.Vector3();

class BeamPool {
  constructor(maxBeams = 40) {
    this.max = maxBeams;
    this.pos = new Float32Array(maxBeams * 6);
    this.col = new Float32Array(maxBeams * 6);
    const geo = new THREE.BufferGeometry();
    this.pAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.cAttr = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.pAttr);
    geo.setAttribute('color', this.cAttr);
    geo.setDrawRange(0, 0);
    const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.mesh = new THREE.LineSegments(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    fxGroup.add(this.mesh);
    this.beams = [];
  }
  add(ax, ay, az, bx, by, bz, hex, life, width = 0.018, color3 = 1) {
    this.beams.push({ ax, ay, az, bx, by, bz, hex, life, max: life, width, color3 });
  }
  update(dt) {
    for (const b of this.beams) b.life -= dt;
    this.beams = this.beams.filter((b) => b.life > 0);
    const p = this.pos, c = this.col;
    let n = 0;
    for (const b of this.beams) {
      if (n >= this.max) break;
      const k = clamp(b.life / b.max, 0, 1);
      const bright = Math.min(1, k * 2.2);
      tmpColor.setHex(b.hex);
      const r = tmpColor.r * bright * b.color3, g = tmpColor.g * bright * b.color3, bl = tmpColor.b * bright * b.color3;
      let dx = b.bx - b.ax, dy = b.by - b.ay, dz = b.bz - b.az;
      const len = Math.hypot(dx, dz) || 1;
      const px = -dz / len * b.width, pz = dx / len * b.width;
      const py = b.width * 0.7;
      const offs = [[0, 0, 0]];
      if (b.width > 0.001) offs.push([px, py * 0.4, pz], [-px, -py * 0.4, -pz], [0, py * 1.5, 0]);
      for (const [ox, oy, oz] of offs) {
        if (n >= this.max) break;
        const o = n * 6;
        p[o] = b.ax + ox; p[o + 1] = b.ay + oy; p[o + 2] = b.az + oz;
        p[o + 3] = b.bx + ox; p[o + 4] = b.by + oy; p[o + 5] = b.bz + oz;
        c[o] = r; c[o + 1] = g; c[o + 2] = bl; c[o + 3] = r; c[o + 4] = g; c[o + 5] = bl;
        n++;
      }
    }
    this.pAttr.needsUpdate = true;
    this.cAttr.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, n * 2);
  }
  clear() { this.beams = []; this.mesh.geometry.setDrawRange(0, 0); }
}

class Particles {
  constructor(max = 520) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    const geo = new THREE.BufferGeometry();
    this.pAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.cAttr = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.pAttr);
    geo.setAttribute('color', this.cAttr);
    geo.setDrawRange(0, 0);
    const mat = new THREE.PointsMaterial({ map: dotTex, size: 0.2, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, alphaTest: 0.01 });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    fxGroup.add(this.points);
    this.data = [];
  }
  spawn(x, y, z, vx, vy, vz, life, r, g, b, gravity = 8, drag = 1.2) {
    if (this.data.length >= this.max) this.data.shift();
    this.data.push({ x, y, z, vx, vy, vz, life, max: life, r, g, b, gravity, drag });
  }
  burst(x, y, z, n, o = {}) {
    const speed = o.speed ?? 5, life = o.life ?? 0.4, g = o.gravity ?? 9, drag = o.drag ?? 1.4;
    const cols = o.cols || [[1, 0.5, 0.15], [1, 0.8, 0.35], [1, 0.25, 0.08]];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, e = rand(-1, 1), s = speed * rand(0.25, 1);
      const ch = Math.hypot(1, e) || 1;
      const c = pick(cols);
      this.spawn(x + rand(-0.1, 0.1), y + rand(-0.15, 0.15), z + rand(-0.1, 0.1), Math.cos(a) * s * Math.sqrt(1 - e * e * 0.5), (e / ch) * s + (o.up ?? 1.2), Math.sin(a) * s * Math.sqrt(1 - e * e * 0.5), life * rand(0.55, 1.25), c[0], c[1], c[2], g, drag);
    }
  }
  update(dt) {
    const d = this.data, p = this.pos, c = this.col;
    let n = 0;
    for (let i = d.length - 1; i >= 0; i--) {
      const q = d[i];
      q.life -= dt;
      if (q.life <= 0) { d.splice(i, 1); continue; }
    }
    for (const q of d) {
      if (n >= this.max) break;
      q.vy -= q.gravity * dt;
      const damp = Math.exp(-q.drag * dt);
      q.vx *= damp; q.vz *= damp;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.y < 0.04) { q.y = 0.04; q.vy = Math.abs(q.vy) * 0.25; }
      const k = clamp(q.life / q.max, 0, 1);
      const o = n * 3;
      p[o] = q.x; p[o + 1] = q.y; p[o + 2] = q.z;
      c[o] = q.r * k; c[o + 1] = q.g * k; c[o + 2] = q.b * k;
      n++;
    }
    this.pAttr.needsUpdate = true;
    this.cAttr.needsUpdate = true;
    this.points.geometry.setDrawRange(0, n);
  }
  clear() { this.data.length = 0; this.points.geometry.setDrawRange(0, 0); }
}

const beams = new BeamPool(44);
const particles = new Particles(540);

// explosion visual pool
const explosionSprites = [];
for (let i = 0; i < 4; i++) {
  const mat = new THREE.SpriteMaterial({ map: blastTex, color: 0xffe0b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.visible = false; sp.renderOrder = 4;
  fxGroup.add(sp);
  explosionSprites.push({ sp, mat, active: false, t: 0, dur: 0.42, scale: 1 });
}

// ------------------------------------------------------------------ global game state
const G = {
  state: 'title',
  levelIndex: 0,
  level: null,
  world: null,
  enemies: [],
  pickups: [],
  projectiles: [],
  rockets: [],
  explosions: [],
  time: 0,
  levelTime: 0,
  flowT: 0,
  exitT: 0,
  clearT: 0,
  deathT: 0,
  shake: 0,
  hurtT: 0,
  lavaT: 0,
  pickTick: 0,
  flashT: 0,
  hitT: 0,
  noAmmoT: 0,
  exitMsgT: 0,
  lockCooldownT: 0,
  spin: 0,
  spinIdle: 0,
  recoil: 0,
  recoilPitch: 0,
  bobPhase: 0,
  bobAmt: 0,
  stepDist: 0,
  swayX: 0,
  swayY: 0,
  weaponCd: 0,
  secCd: 0,
  switchT: 1,
  viewId: 'ripper',
  viewHoldT: 0,
  primBuf: 0,
  secBuf: 0,
  weaponFlashT: 0,
  weaponFlashMax: 0.06,
  player: {
    x: 0, z: 0, y: 0, vy: 0, vx: 0, vz: 0, yaw: -Math.PI / 2, pitch: 0,
    hp: 100, armor: 0, onGround: true, dashT: 0, dashCd: 0, dashX: 0, dashZ: 0,
    moving: false, alive: true, jumpT: 0, killstreak: 0, hurtDir: 0,
  },
  weapons: { owned: { ripper: true, scattergun: false, vulcan: false, thumper: true, nova: false }, primary: 'ripper', secondary: 'thumper' },
  ammo: { bullets: 90, shells: 0, rockets: 8, cells: 0 },
  lv: { kills: 0, total: 0, time: 0, shots: 0, hits: 0, damage: 0 },
  run: { kills: 0, total: 0, time: 0, deaths: 0, shots: 0, hits: 0 },
  snapshot: null,
  flowTarget: null,
  flowCell: '',
  bossEnemy: null,
  settings: { sens: 1, music: 0.6, sfx: 0.9 },
  muted: false,
  titleYaw: 0,
  hintShown: false,
  pausedFrom: null,
};

const keys = new Set();
let mouseLeft = false, mouseRight = false;
let pointerLocked = false, hadLock = false;
let lastTs = 0, hudDirty = true;

// ------------------------------------------------------------------ HUD / feed
const feedTimers = [];
function say(text, kind = '', ttl = 3200) {
  if (!dom.feed) return;
  while (dom.feed.children.length >= 4) dom.feed.removeChild(dom.feed.firstChild);
  const el = document.createElement('div');
  el.className = 'feed-item' + (kind ? ' ' + kind : '');
  el.textContent = text;
  dom.feed.appendChild(el);
  const t1 = setTimeout(() => el.classList.add('out'), ttl);
  const t2 = setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, ttl + 450);
  feedTimers.push(t1, t2);
}
function clear_feed() {
  dom.feed.innerHTML = '';
  for (const t of feedTimers) clearTimeout(t);
  feedTimers.length = 0;
}
function sync_ammo_slots() {
  // primary
  dom.primarySlots.innerHTML = '';
  PRIMARY_ORDER.forEach((id, i) => {
    const s = document.createElement('div');
    s.className = 'wslot';
    s.dataset.slot = 'p' + i;
    s.innerHTML = `<span class="key">${i + 1}</span><span class="nm">${PRIMARY_NAMES[id]}</span>`;
    dom.primarySlots.appendChild(s);
  });
  dom.secondarySlots.innerHTML = '';
  SECONDARY_ORDER.forEach((id, i) => {
    const s = document.createElement('div');
    s.className = 'wslot';
    s.dataset.slot = 's' + i;
    s.innerHTML = `<span class="key">Q</span><span class="nm">${SECONDARY_NAMES[id]}</span>`;
    dom.secondarySlots.appendChild(s);
  });
}
const slotEls = {};
function refresh_slots() {
  if (!dom.primarySlots.children.length) {
    sync_ammo_slots();
    dom.primarySlots.querySelectorAll('.wslot').forEach((el) => { slotEls[el.dataset.slot] = el; });
    dom.secondarySlots.querySelectorAll('.wslot').forEach((el) => { slotEls[el.dataset.slot] = el; });
  }
  PRIMARY_ORDER.forEach((id, i) => {
    const el = slotEls['p' + i]; if (!el) return;
    el.classList.toggle('locked', !G.weapons.owned[id]);
    el.classList.toggle('active', G.weapons.primary === id);
  });
  SECONDARY_ORDER.forEach((id, i) => {
    const el = slotEls['s' + i]; if (!el) return;
    el.classList.toggle('locked', !G.weapons.owned[id]);
    el.classList.toggle('active', G.weapons.secondary === id);
  });
}
const hudCache = { hp: -1, armor: -1, ammoStr: '', ammoLow: false, wname: '', label: '', kills: -1, total: -1, boss: '', bossShown: null };
function update_hud(force = false) {
  const p = G.player;
  const showingSec = G.viewId !== G.weapons.primary && G.weapons.owned[G.viewId] && WEAPONS[G.viewId].cat === 'secondary';
  const w = WEAPONS[showingSec ? G.viewId : G.weapons.primary];
  const hp = Math.max(0, Math.ceil(p.hp)), armor = Math.max(0, Math.ceil(p.armor));
  if (force || hp !== hudCache.hp) { hudCache.hp = hp; dom.hpNum.textContent = String(hp).padStart(3, '0'); dom.hpNum.style.color = hp <= 25 ? '#ff2a10' : ''; }
  if (force || armor !== hudCache.armor) { hudCache.armor = armor; dom.armorNum.textContent = String(armor).padStart(3, '0'); }
  const amt = G.ammo[w.ammo] | 0;
  const ammoStr = String(amt).padStart(3, '0');
  const low = amt <= Math.max(3, Math.floor(AMMO_CAP[w.ammo] * 0.12));
  if (force || ammoStr !== hudCache.ammoStr) { hudCache.ammoStr = ammoStr; dom.ammoNum.textContent = ammoStr; }
  if (force || low !== hudCache.ammoLow) { hudCache.ammoLow = low; dom.ammoNum.classList.toggle('low', low); }
  if (force || w.label !== hudCache.label) { hudCache.label = w.label; dom.ammoLabel.textContent = w.label; }
  if (force || w.name !== hudCache.wname) { hudCache.wname = w.name; dom.weaponName.textContent = w.name; }
  if (force || G.lv.kills !== hudCache.kills) { hudCache.kills = G.lv.kills; dom.killsNum.textContent = String(G.lv.kills); }
  if (force || G.lv.total !== hudCache.total) { hudCache.total = G.lv.total; dom.killsTotal.textContent = String(G.lv.total); }
  refresh_slots();
  // boss bar
  let boss = null;
  for (const e of G.enemies) if (e.type === 'tyrant' && e.alive && e.aware) { boss = e; break; }
  if (boss) {
    const pct = Math.round(clamp(boss.hp / boss.def.hp, 0, 1) * 100) + '%';
    if (hudCache.bossShown !== true) { dom.bossbar.classList.remove('hidden'); hudCache.bossShown = true; }
    if (hudCache.bossName !== boss.def.label) { dom.bossName.textContent = boss.def.label; hudCache.bossName = boss.def.label; }
    if (hudCache.boss !== pct) { hudCache.boss = pct; dom.bossFill.style.width = pct; }
  } else if (hudCache.bossShown !== false) {
    dom.bossbar.classList.add('hidden'); hudCache.bossShown = false;
  }
}
function show_banner(code, name, sub) {
  dom.bannerCode.textContent = code;
  dom.bannerName.textContent = name;
  dom.bannerSub.textContent = sub || '';
  dom.banner.classList.remove('show');
  void dom.banner.offsetWidth;
  dom.banner.classList.add('show');
}
function hit_marker() {
  G.hitT = 0.1;
  dom.crosshair.classList.add('hit');
}
function update_hit_marker(dt) {
  if (G.hitT > 0) {
    G.hitT -= dt;
    if (G.hitT <= 0) dom.crosshair.classList.remove('hit');
  }
}

// ------------------------------------------------------------------ level lifecycle
function cleanup_level() {
  if (G.world) { G.world.dispose(); G.world = null; }
  entityGroup.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose();
    }
  });
  entityGroup.clear();
  for (const p of G.projectiles.concat(G.rockets)) {
    if (p.sp) fxGroup.remove(p.sp);
    if (p.mat) p.mat.dispose();
  }
  G.enemies = []; G.pickups = []; G.projectiles = []; G.rockets = []; G.explosions = [];
}

function load_level(index) {
  cleanup_level();
  G.levelIndex = index;
  const level = LEVELS[index];
  G.level = level;
  scene.background = new THREE.Color(level.clearColor);
  scene.fog = new THREE.Fog(level.fogColor, level.fogNear, level.fogFar);
  ambient.color.setHex(level.ambient);
  ambient.intensity = level.ambientI;
  G.world = new World(scene, index, level, textures);
  for (const s of G.world.enemy_spawns) spawn_enemy(s.type, s.x, s.z);
  for (const s of G.world.pickup_spawns) spawn_pickup(s.type, s.x, s.z);

  const p = G.player;
  p.x = G.world.spawn.x; p.z = G.world.spawn.z; p.y = 0; p.vy = 0; p.vx = 0; p.vz = 0;
  p.yaw = -Math.PI / 2; p.pitch = 0; p.onGround = true; p.dashT = 0; p.dashCd = 0; p.dashX = 0; p.dashZ = 0;
  p.alive = true; p.jumpT = 0;

  G.lv = { kills: 0, total: G.enemies.length, time: 0, shots: 0, hits: 0, damage: 0 };
  G.levelTime = 0; G.flowT = 0; G.flowCell = ''; G.exitT = 0; G.clearT = 0; G.deathT = 0;
  G.shake = 0; G.hurtT = 0; G.lavaT = 0; G.pickTick = 0; G.flashT = 0; G.hitT = 0; G.noAmmoT = 0; G.exitMsgT = 0; G.lockCooldownT = 0;
  G.spin = 0; G.spinIdle = 0; G.recoil = 0; G.recoilPitch = 0; G.bobPhase = 0; G.bobAmt = 0; G.stepDist = 0; G.swayX = 0; G.swayY = 0;
  G.weaponCd = 0; G.secCd = 0; G.switchT = 1; G.weaponFlashT = 0; G.weaponFlashMax = 0.06;
  G.viewId = G.weapons.primary; G.viewHoldT = 0; G.primBuf = 0; G.secBuf = 0;
  G.bossEnemy = null;
  beams.clear(); particles.clear();
  for (const ex of explosionSprites) { ex.active = false; ex.sp.visible = false; ex.mat.opacity = 0; }
  for (const l of explosionLights) { l.intensity = 0; l.userData.dur = 0; }
  for (const l of projLights) { l.intensity = 0; l.userData.owner = null; }
  muzzleLight.intensity = 0;
  G.world.set_exit_unlocked(false);

  dom.lvlCode.textContent = level.code;
  dom.lvlName.textContent = level.name;
  dom.crosshair.classList.remove('hit');
  hudDirty = true;
  hudCache.hp = -2; hudCache.kills = -1; hudCache.bossShown = null; hudCache.bossName = '';
  sync_ammo_slots();
  slotElsKeyClear();
  refresh_slots();
  update_hud(true);
  audio.set_track(level.music);
}

function slotElsKeyClear() {
  for (const k of Object.keys(slotEls)) delete slotEls[k];
}

function save_snapshot() {
  G.snapshot = {
    hp: G.player.hp, armor: G.player.armor,
    weapons: { owned: { ...G.weapons.owned }, primary: G.weapons.primary, secondary: G.weapons.secondary },
    ammo: { ...G.ammo },
  };
}
function restore_snapshot() {
  const s = G.snapshot; if (!s) return;
  G.player.hp = s.hp; G.player.armor = s.armor;
  G.weapons.owned = { ...s.weapons.owned };
  G.weapons.primary = s.weapons.primary; G.weapons.secondary = s.weapons.secondary;
  G.ammo = { ...s.ammo };
}

// ------------------------------------------------------------------ entities: demons
function spawn_enemy(type, x, z) {
  const def = ENEMY_DEFS[type], art = enemyArt[type];
  const mat = new THREE.SpriteMaterial({ map: art.frames.walkA, transparent: true, alphaTest: 0.35, depthWrite: true });
  const sprite = new THREE.Sprite(mat);
  const img = art.frames.walkA.image;
  const w = def.height * (img.width / img.height);
  sprite.scale.set(w, def.height, 1);
  sprite.position.set(x, def.height / 2, z);
  entityGroup.add(sprite);
  const sgeo = new THREE.PlaneGeometry(def.radius * 2.8, def.radius * 2.8);
  const smat = new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, opacity: 0.82, depthWrite: false });
  const shadow = new THREE.Mesh(sgeo, smat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(x, G.world.is_lava_cell(Math.floor((x - G.world.ox) / CELL), Math.floor((z - G.world.oz) / CELL)) ? 0.07 : 0.028, z);
  entityGroup.add(shadow);
  const e = {
    type, def, art, x, z, y: 0, hp: def.hp, maxHp: def.hp, alive: true, aware: false,
    state: 'idle', stateT: 0, attackCd: rand(0.35, 1.1), animT: rand(0, 5), flash: 0,
    mat, sprite, shadow, radius: def.radius, height: def.height, sprW: w,
    strafe: Math.random() < 0.5 ? 1 : -1, strafeT: rand(0.7, 2.1), frameName: 'walkA',
    dyingT: 0, corpseMade: false, moveSpeed: 0, attackKind: null, deadT: 0, hitPlayerOnce: false,
  };
  G.enemies.push(e);
  return e;
}

function set_enemy_frame(e, name) {
  if (e.frameName === name) return;
  e.frameName = name;
  e.mat.map = e.art.frames[name];
}

function alert_enemy(e) {
  if (!e.alive || e.aware) return;
  e.aware = true;
  e.state = 'chase';
  e.attackCd = Math.max(e.attackCd, rand(0.45, 0.95));
  if (e.type === 'tyrant') { audio.play('tyrant_roar', 0.95, 1); G.shake = Math.max(G.shake, 0.35); }
  else if (e.type === 'brute') audio.play('brute_growl', 0.6, rand(0.85, 1.05));
}

function alert_noise(x, z, radius) {
  for (const e of G.enemies) {
    if (!e.alive || e.aware) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < radius && (d < radius * 0.5 || G.world.los(x, z, e.x, e.z))) alert_enemy(e);
  }
}

function make_corpse(e) {
  if (e.corpseMade) return;
  e.corpseMade = true;
  const ctex = e.art.corpse, img = ctex.image;
  const geo = new THREE.PlaneGeometry(e.def.corpseW, e.def.corpseW * (img.height / img.width));
  const mat = new THREE.MeshBasicMaterial({ map: ctex, transparent: true, opacity: 0.96, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.order = 'YXZ';
  m.rotation.y = rand(0, TAU);
  m.rotation.x = -Math.PI / 2;
  const c = G.world.cell_of(e.x, e.z);
  m.position.set(e.x, G.world.is_lava_cell(c.cx, c.cz) ? 0.11 : 0.055, e.z);
  entityGroup.add(m);
}

function kill_enemy(e, dx = 0, dz = 0) {
  if (!e.alive) return;
  e.alive = false; e.hp = 0; e.aware = true; e.state = 'dying'; e.dyingT = 0.36;
  e.shadow.visible = false;
  set_enemy_frame(e, 'walkA');
  G.lv.kills++;
  hudDirty = true;

  if (e.type === 'tyrant') {
    audio.play('tyrant_die', 1.0, 1);
    say('ASH TYRANT SLAIN', 'good', 4200);
    G.shake = Math.max(G.shake, 0.8);
    spawn_explosion(e.x, 2.2, e.z, 1.8);
    particles.burst(e.x, 2.2, e.z, 36, { speed: 10, life: 0.9, up: 2.5, cols: [[1, 0.45, 0.12], [1, 0.82, 0.4], [0.65, 0.1, 0.04]] });
  } else {
    audio.play('enemy_die', e.type === 'brute' ? 0.9 : 0.68, e.def.pitch * rand(0.92, 1.08));
    particles.burst(e.x, e.height * 0.55, e.z, 14, { speed: 4.5, life: 0.5, up: 1.4, cols: [[0.75, 0.05, 0.03], [0.5, 0.02, 0.02], [0.9, 0.2, 0.06]] });
  }

  // drops
  if (e.type === 'tyrant') {
    spawn_pickup('cells', e.x, e.z);
    const c = G.world.cell_of(e.x + 1.4, e.z + 0.6);
    if (!G.world.is_solid(c.cx, c.cz) && !G.world.is_lava_cell(c.cx, c.cz)) spawn_pickup('medkit_big', e.x + 1.4, e.z + 0.6);
  } else if (Math.random() < e.def.dropCh) {
    const ox = rand(-0.7, 0.7), oz = rand(-0.7, 0.7);
    const c = G.world.cell_of(e.x + ox, e.z + oz);
    if (!G.world.is_solid(c.cx, c.cz) && !G.world.is_lava_cell(c.cx, c.cz)) spawn_pickup(e.def.drop, e.x + ox, e.z + oz);
  }

  if (G.lv.kills >= G.lv.total && !G.world.exit_unlocked) {
    G.world.set_exit_unlocked(true);
    audio.play('exit_unlock', 0.9, 1);
    say('ALL HOSTILES DOWN — THE EXIT GATE IS OPEN', 'good', 5600);
    const w = G.world;
    if (Math.hypot(G.player.x - w.exit.x, G.player.z - w.exit.z) < 30) G.shake = Math.max(G.shake, 0.25);
  }
}

function damage_enemy(e, dmg, dx, dz, kind = 'bullet') {
  if (!e.alive || G.state !== 'playing') return;
  alert_enemy(e);
  e.hp -= dmg;
  e.flash = 0.12;
  if (kind === 'bullet' || kind === 'beam') {
    particles.burst(e.x + rand(-0.2, 0.2), e.y + e.height * rand(0.4, 0.65), e.z + rand(-0.2, 0.2), kind === 'beam' ? 5 : 3, { speed: 3.4, life: 0.32, up: 0.6, cols: [[0.8, 0.06, 0.03], [0.55, 0.03, 0.02]] });
  }
  if (e.hp <= 0) { kill_enemy(e, dx, dz); return; }
  if (kind !== 'explosion' && Math.random() < e.def.pain) {
    e.state = 'pain'; e.stateT = e.type === 'brute' ? 0.1 : 0.17;
    audio.play('enemy_pain', 0.65, e.def.pitch * rand(0.93, 1.08));
  }
}

function update_enemy_visual(e, dt) {
  if (e.flash > 0) {
    e.flash = Math.max(0, e.flash - dt);
    const k = clamp(e.flash / 0.12, 0, 1);
    e.mat.color.setRGB(1, 1 - 0.72 * k, 1 - 0.68 * k);
  }
  if (!e.alive) {
    if (e.dyingT > 0) {
      e.dyingT -= dt;
      const k = clamp(e.dyingT / 0.36, 0, 1);
      e.sprite.scale.set(e.sprW * (0.55 + 0.45 * k), e.height * k, 1);
      e.sprite.position.y = e.height * k * 0.5;
      if (e.dyingT <= 0) {
        make_corpse(e);
        entityGroup.remove(e.sprite); e.mat.dispose();
        entityGroup.remove(e.shadow); e.shadow.geometry.dispose(); e.shadow.material.dispose();
      }
    }
    return;
  }
  // tiny breathing bob for idle & run
  const bob = e.aware && e.moveSpeed > 0.5 ? Math.abs(Math.sin(e.animT * 7)) * 0.05 : Math.sin(G.time * 1.6 + e.x) * 0.025;
  e.sprite.position.set(e.x, e.y + e.height / 2 + bob, e.z);
  e.shadow.position.x = e.x; e.shadow.position.z = e.z;
}

// ------------------------------------------------------------------ entities: pickups
const PICKUP_STYLE = {
  medkit: { glow: 'red', color: 0xff5a30 }, medkit_big: { glow: 'red', color: 0xff6a3a }, armor: { glow: 'cyan', color: 0x55d8ff },
  ammo: { glow: 'yellow', color: 0xffc050 }, shells: { glow: 'yellow', color: 0xffb040 }, rockets: { glow: 'orange', color: 0xff9a40 },
  cells: { glow: 'cyan', color: 0x50e0ff }, scattergun: { glow: 'yellow', color: 0xffc060 }, vulcan: { glow: 'orange', color: 0xffb050 }, nova: { glow: 'cyan', color: 0x7fe8ff },
};

function spawn_pickup(type, x, z) {
  const art = pickupArt[type]; if (!art) return null;
  const style = PICKUP_STYLE[type] || PICKUP_STYLE.ammo;
  const w = art.w;
  const img = art.tex.image;
  const h = w * (img.height / img.width);
  const mat = new THREE.SpriteMaterial({ map: art.tex, transparent: true, alphaTest: 0.1, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(w, h, 1);
  sprite.position.set(x, 0.9, z);
  sprite.renderOrder = 3;
  const haloTex = textures.glow[style.glow] || textures.glow.orange;
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: style.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(w * 2.25, w * 2.25, 1);
  halo.position.set(x, 0.95, z);
  halo.renderOrder = 2;
  entityGroup.add(halo); entityGroup.add(sprite);
  const p = { type, x, z, baseY: 0.92, phase: rand(0, TAU), sprite, halo, mat, haloMat, w, h, taken: false };
  G.pickups.push(p);
  return p;
}

function get_wc() {
  const w = WEAPONS[G.weapons.primary];
  return { weapon: w, ammo: G.ammo[w.ammo] | 0 };
}

function set_view(id, hold = 0, start = 0) {
  if (!weaponArt[id]) return;
  if (G.viewId !== id) { G.viewId = id; G.switchT = start; }
  if (hold > G.viewHoldT) G.viewHoldT = hold;
}
function equip_weapon(id) {
  const w = WEAPONS[id];
  if (!w || !G.weapons.owned[id]) return false;
  const is_primary = w.cat === 'primary';
  const current = is_primary ? G.weapons.primary : G.weapons.secondary;
  if (current !== id) {
    if (is_primary) { G.weapons.primary = id; G.weaponCd = Math.max(G.weaponCd, 0.24); }
    else { G.weapons.secondary = id; G.secCd = Math.max(G.secCd, 0.24); }
    G.spin = 0; G.spinReady = false;
    G.switchT = 0;
  }
  set_view(id, 0, 0);
  G.viewHoldT = 0;
  refresh_slots();
  update_hud(true);
  return true;
}

function pickup_apply(p) {
  const P = G.player, W = G.weapons, A = G.ammo;
  let msg = '', sfx = 'pickup', kind = 'good';
  switch (p.type) {
    case 'medkit': if (P.hp >= PLAYER.maxHp) return false; P.hp = Math.min(PLAYER.maxHp, P.hp + 25); msg = '+25 VITALS'; break;
    case 'medkit_big': if (P.hp >= PLAYER.maxHp) return false; P.hp = Math.min(PLAYER.maxHp, P.hp + 50); msg = 'VITAL CACHE +50'; break;
    case 'armor': if (P.armor >= PLAYER.maxArmor) return false; P.armor = Math.min(PLAYER.maxArmor, P.armor + 50); msg = '+50 ARMOR'; sfx = 'weapon_pickup'; break;
    case 'ammo': if (A.bullets >= AMMO_CAP.bullets) return false; A.bullets = Math.min(AMMO_CAP.bullets, A.bullets + 30); msg = '+30 BULLETS'; sfx = 'ammo'; break;
    case 'shells': if (A.shells >= AMMO_CAP.shells) return false; A.shells = Math.min(AMMO_CAP.shells, A.shells + 8); msg = '+8 SHELLS'; sfx = 'ammo'; break;
    case 'rockets': if (A.rockets >= AMMO_CAP.rockets) return false; A.rockets = Math.min(AMMO_CAP.rockets, A.rockets + 5); msg = '+5 ROCKETS'; sfx = 'ammo'; break;
    case 'cells': if (A.cells >= AMMO_CAP.cells) return false; A.cells = Math.min(AMMO_CAP.cells, A.cells + 12); msg = '+12 CELLS'; sfx = 'ammo'; break;
    case 'scattergun':
      if (!W.owned.scattergun) { W.owned.scattergun = true; A.shells = Math.min(AMMO_CAP.shells, A.shells + 16); equip_weapon('scattergun'); msg = 'SCATTERGUN ACQUIRED'; sfx = 'weapon_pickup'; }
      else { if (A.shells >= AMMO_CAP.shells) return false; A.shells = Math.min(AMMO_CAP.shells, A.shells + 8); msg = 'SCATTERGUN SHELLS +8'; sfx = 'ammo'; }
      break;
    case 'vulcan':
      if (!W.owned.vulcan) { W.owned.vulcan = true; A.bullets = Math.min(AMMO_CAP.bullets, A.bullets + 90); equip_weapon('vulcan'); msg = 'VULCAN ACQUIRED'; sfx = 'weapon_pickup'; }
      else { if (A.bullets >= AMMO_CAP.bullets) return false; A.bullets = Math.min(AMMO_CAP.bullets, A.bullets + 45); msg = 'VULCAN BELT +45'; sfx = 'ammo'; }
      break;
    case 'nova':
      if (!W.owned.nova) { W.owned.nova = true; A.cells = Math.min(AMMO_CAP.cells, A.cells + 18); equip_weapon('nova'); msg = 'NOVA LANCE ACQUIRED'; sfx = 'weapon_pickup'; }
      else { if (A.cells >= AMMO_CAP.cells) return false; A.cells = Math.min(AMMO_CAP.cells, A.cells + 8); msg = 'NOVA CELLS +8'; sfx = 'ammo'; }
      break;
    default: return false;
  }
  say(msg, kind, 2400);
  audio.play(sfx, 0.85, 1);
  if (sfx === 'weapon_pickup') {
    dom.pickflash.classList.add('on');
    setTimeout(() => dom.pickflash.classList.remove('on'), 90);
  }
  update_hud(true);
  return true;
}

function remove_pickup(p) {
  p.taken = true;
  entityGroup.remove(p.sprite); entityGroup.remove(p.halo);
  p.mat.dispose(); p.haloMat.dispose();
}

function update_pickups(dt, collect = true) {
  const P = G.player;
  for (const p of G.pickups) {
    if (p.taken) continue;
    const y = p.baseY + Math.sin(G.time * 2.4 + p.phase) * 0.13;
    p.sprite.position.y = y;
    p.halo.position.y = y + 0.03;
    const hs = p.w * (2.15 + Math.sin(G.time * 3 + p.phase) * 0.22);
    p.halo.scale.set(hs, hs, 1);
    if (collect && P.y < 1.9 && Math.hypot(P.x - p.x, P.z - p.z) < 1.45) {
      if (pickup_apply(p)) remove_pickup(p);
    }
  }
  G.pickups = G.pickups.filter((p) => !p.taken);
}

// ------------------------------------------------------------------ FX: explosions, beams, fireworks
function spawn_explosion(x, y, z, scale = 1) {
  const now = G.time;
  let slot = explosionSprites.find((s) => !s.active);
  if (!slot) { slot = explosionSprites[G.explCounter++ % explosionSprites.length]; }
  slot.active = true; slot.t = 0; slot.dur = 0.34 + 0.1 * Math.min(scale, 1.6); slot.scale = scale;
  slot.sp.position.set(x, y, z); slot.sp.visible = true; slot.mat.opacity = 0.95;
  slot.mat.color.setRGB(1, 0.76, 0.44);
  const li = (G.lightCounter = ((G.lightCounter || 0) + 1) % explosionLights.length);
  const l = explosionLights[li];
  l.position.set(x, y + 0.4, z);
  l.userData.t = 0; l.userData.dur = slot.dur; l.userData.peak = 170 * scale;
  l.color.setRGB(1, 0.55, 0.25);
}
function update_explosions(dt) {
  for (const s of explosionSprites) {
    if (!s.active) continue;
    s.t += dt;
    const k = s.t / s.dur;
    if (k >= 1) { s.active = false; s.sp.visible = false; s.mat.opacity = 0; continue; }
    const size = s.scale * (1.2 + 9.5 * Math.pow(k, 0.45));
    s.sp.scale.set(size, size, 1);
    s.mat.opacity = Math.pow(1 - k, 1.35) * 0.95;
  }
  for (const l of explosionLights) {
    if (!l.userData.dur) continue;
    l.userData.t += dt;
    const k = l.userData.t / l.userData.dur;
    l.intensity = k >= 1 ? 0 : l.userData.peak * Math.pow(1 - k, 2.2);
    if (k >= 1) l.userData.dur = 0;
  }
}

function fireball_visual(scale) {
  const mat = new THREE.SpriteMaterial({ map: textures.glow.orange, color: 0xffb848, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.65 * scale, 1.65 * scale, 1);
  sp.renderOrder = 3;
  fxGroup.add(sp);
  return { sp, mat, scale };
}

function spawn_fireball(x, y, z, dx, dy, dz, speed, dmg, scale = 1) {
  const v = fireball_visual(scale);
  v.sp.position.set(x, y, z);
  G.projectiles.push({ kind: 'fireball', x, y, z, vx: dx * speed, vy: dy * speed, vz: dz * speed, life: 6, dmg, ...v });
}

function spawn_rocket(origin, dir) {
  const mat = new THREE.SpriteMaterial({ map: textures.glow.yellow, color: 0xffd27a, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.25, 1.25, 1);
  sp.position.set(origin.x, origin.y, origin.z);
  sp.renderOrder = 3;
  fxGroup.add(sp);
  G.rockets.push({ x: origin.x, y: origin.y, z: origin.z, vx: dir.x * 33, vy: dir.y * 33, vz: dir.z * 33, life: 5, sp, mat, trailT: 0 });
}

function remove_projectile_visual(p) {
  fxGroup.remove(p.sp);
  p.mat.dispose();
}

function explode_at(x, y, z, radius, dmg, selfDamage = false) {
  spawn_explosion(x, y, z, radius / 3.4);
  particles.burst(x, y, z, 30, { speed: radius * 2.6, life: 0.55, up: 2.2, gravity: 7, cols: [[1, 0.52, 0.16], [1, 0.82, 0.38], [1, 0.28, 0.08], [0.9, 0.9, 0.75]] });
  const dPlayer = Math.hypot(x - G.player.x, y - (G.player.y + 1.2), z - G.player.z);
  G.shake = Math.max(G.shake, clamp(1.1 - dPlayer / 24, 0, 0.9));
  audio.play('explosion', clamp(1.05 - dPlayer / 42, 0.4, 1), rand(0.92, 1.08));
  for (const e of G.enemies) {
    if (!e.alive) continue;
    const ex = e.x - x, ey = (e.y + e.height * 0.5) - y, ez = e.z - z;
    const ed = Math.hypot(ex, ey, ez);
    if (ed > radius + e.radius) continue;
    const fall = clamp(1 - Math.max(0, ed - e.radius * 0.5) / (radius + e.radius * 0.9) * 0.75, 0.25, 1);
    damage_enemy(e, dmg * fall, ex, ez, 'explosion');
  }
  if (selfDamage) {
    const pd = Math.hypot(x - G.player.x, y - (G.player.y + 1.2), z - G.player.z);
    if (pd < radius + 0.5) {
      const fall = clamp(1 - pd / (radius + 0.5) * 0.7, 0.3, 1);
      damage_player(dmg * 0.42 * fall, x, z, true);
    }
  }
  alert_noise(x, z, radius + 14);
  if (G.world) {
    // scorch sparks on floor
    particles.burst(x, 0.1, z, 8, { speed: radius * 1.2, life: 0.35, up: 1.8, gravity: 10, cols: [[1, 0.6, 0.2], [1, 0.35, 0.1]] });
  }
}

function update_projectiles(dt) {
  const P = G.player, W = G.world;
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const p = G.projectiles[i];
    p.life -= dt;
    if (p.life <= 0) { remove_projectile_visual(p); G.projectiles.splice(i, 1); continue; }
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
    let boom = false, direct = false;
    if (ny < 0.16 || ny > W.wallH - 0.22 || W.is_solid_at(nx, nz)) boom = true;
    // direct hit vs player body (two spheres: torso and legs)
    if (G.state === 'playing') {
      const c1 = Math.hypot(nx - P.x, ny - (P.y + 1.5), nz - P.z);
      const c2 = Math.hypot(nx - P.x, ny - (P.y + 0.65), nz - P.z);
      if (c1 < 0.55 + 0.46 * p.scale || c2 < 0.5 + 0.42 * p.scale) { boom = true; direct = true; }
    }
    if (boom) {
      const bx = W.is_solid_at(nx, nz) ? p.x : nx, bz = W.is_solid_at(nx, nz) ? p.z : nz, by = clamp(ny, 0.25, W.wallH - 0.25);
      remove_projectile_visual(p);
      G.projectiles.splice(i, 1);
      spawn_explosion(bx, by, bz, 0.62 * p.scale);
      particles.burst(bx, by, bz, 10, { speed: 3.4, life: 0.34, up: 0.9, cols: [[1, 0.5, 0.15], [1, 0.8, 0.35], [1, 0.25, 0.06]] });
      audio.play('fireball_hit', clamp(0.85 - Math.hypot(bx - P.x, bz - P.z) / 40, 0.25, 0.85), rand(0.92, 1.1));
      if (G.state === 'playing') {
        if (direct) {
          damage_player(p.dmg, bx, bz, false);
        } else {
          const pd = Math.hypot(P.x - bx, P.z - bz);
          if (pd < 2.9 && W.los(bx, bz, P.x, P.z)) {
            const fall = clamp(1 - pd / 3.1, 0, 1);
            damage_player(Math.max(4, p.dmg * 0.72 * fall), bx, bz, false);
          }
        }
      }
      continue;
    }
    // move; sprite trail core flicker
    p.x = nx; p.y = ny; p.z = nz;
    p.sp.position.set(nx, ny, nz);
    const s = p.scale * (1.5 + Math.sin(G.time * 38 + i) * 0.16);
    p.sp.scale.set(s, s, 1);
    if (Math.random() < 0.6) particles.spawn(nx, ny, nz, rand(-0.5, 0.5), rand(-0.2, 0.8), rand(-0.5, 0.5), 0.3, 1, 0.45, 0.12, -0.5, 2.2);
  }

  // player rockets
  for (let i = G.rockets.length - 1; i >= 0; i--) {
    const r = G.rockets[i];
    r.life -= dt;
    if (r.life <= 0) { remove_projectile_visual(r); G.rockets.splice(i, 1); continue; }
    const nx = r.x + r.vx * dt, ny = r.y + r.vy * dt, nz = r.z + r.vz * dt;
    let boom = null;
    if (ny < 0.14 || ny > W.wallH - 0.2) boom = { x: r.x, y: clamp(ny, 0.15, W.wallH - 0.2), z: r.z };
    else if (W.is_solid_at(nx, nz)) boom = { x: r.x, y: ny, z: r.z };
    if (!boom) {
      for (const e of G.enemies) {
        if (!e.alive) continue;
        const ed = Math.hypot(nx - e.x, ny - (e.y + e.height * 0.52), nz - e.z);
        if (ed < e.radius * 1.25 + 0.5) { boom = { x: nx, y: ny, z: nz }; break; }
      }
    }
    if (boom) {
      remove_projectile_visual(r);
      G.rockets.splice(i, 1);
      explode_at(boom.x, boom.y, boom.z, 4.3, 115, true);
      continue;
    }
    r.x = nx; r.y = ny; r.z = nz;
    r.sp.position.set(nx, ny, nz);
    r.trailT -= dt;
    if (r.trailT <= 0) {
      r.trailT = 0.014;
      particles.spawn(nx, ny, nz, rand(-0.4, 0.4), rand(-0.1, 0.7), rand(-0.4, 0.4), 0.42, 1, 0.55, 0.2, -0.8, 1.8);
      if (Math.random() < 0.5) particles.spawn(nx, ny, nz, rand(-0.8, 0.8), rand(0.2, 1.1), rand(-0.8, 0.8), 0.26, 1, 0.85, 0.45, 0, 2.4);
    }
  }
}

// ------------------------------------------------------------------ demon AI
function sfx_at(name, x, z, vol = 0.8, pitch = 1) {
  const d = Math.hypot(G.player.x - x, G.player.z - z);
  const atten = clamp(1 - d / 55, 0.22, 1);
  audio.play(name, vol * atten, pitch);
}

function enemy_standable(x, z, r) {
  const W = G.world;
  if (W.is_solid_at(x, z)) return false;
  for (const [ox, oz] of [[0, 0], [r * 0.62, 0], [-r * 0.62, 0], [0, r * 0.62], [0, -r * 0.62]]) {
    const c = W.cell_of(x + ox, z + oz);
    if (W.is_lava_cell(c.cx, c.cz)) return false;
  }
  return true;
}

function begin_enemy_attack(e, kind) {
  e.state = 'attack';
  e.attackKind = kind;
  e.stateT = e.def.windup;
  e.moveSpeed = 0;
  set_enemy_frame(e, 'attack');
  if (e.type === 'tyrant') sfx_at('tyrant_roar', e.x, e.z, kind === 'melee' ? 0.5 : 0.72, e.hp < e.def.hp * 0.45 ? 1.1 : 1);
  else if (e.type === 'brute') sfx_at('brute_growl', e.x, e.z, 0.7, rand(0.88, 1.05));
}

function perform_enemy_attack(e, dist) {
  const P = G.player;
  if (G.state !== 'playing') return;
  const dx = P.x - e.x, dz = P.z - e.z;
  const d = Math.hypot(dx, dz) || 1;
  const nx = dx / d, nz = dz / d;
  if (e.type === 'grunt') {
    const muzzleY = e.height * 0.62;
    let tx = P.x + rand(-0.7, 0.7), ty = P.y + 1.25 + rand(-0.5, 0.5), tz = P.z + rand(-0.7, 0.7);
    const hitChance = clamp(0.74 - d * 0.016 - (P.moving ? 0.09 : 0) - (P.y > 0.4 ? 0.1 : 0) - (P.dashT > 0 ? 0.35 : 0), 0.14, 0.74);
    const hit = Math.random() < hitChance;
    if (hit) {
      tx = P.x + rand(-0.18, 0.18); ty = P.y + 1.25; tz = P.z + rand(-0.18, 0.18);
      damage_player(rand(6, 10), e.x, e.z, false);
    }
    beams.add(e.x + nx * 0.5, muzzleY, e.z + nz * 0.5, tx, ty, tz, 0xff6a3a, 0.1, 0.012, 1.1);
    sfx_at('grunt_shot', e.x, e.z, 0.85, e.def.pitch * rand(0.94, 1.06));
    particles.spawn(e.x + nx * 0.7, muzzleY, e.z + nz * 0.7, nx * 1.5, 1, nz * 1.5, 0.14, 1, 0.7, 0.3, 0, 1);
  } else if (e.type === 'imp') {
    const sx = e.x + nx * 0.6, sy = e.height * 0.64, sz = e.z + nz * 0.6;
    const ty = P.y + 1.22 + rand(-0.15, 0.2);
    const tx = P.x + rand(-0.35, 0.35), tz = P.z + rand(-0.35, 0.35);
    let vx = tx - sx, vy = ty - sy, vz = tz - sz;
    const vl = Math.hypot(vx, vy, vz) || 1;
    spawn_fireball(sx, sy, sz, vx / vl, vy / vl, vz / vl, 16.5, 18, 1);
    sfx_at('imp_fire', e.x, e.z, 0.85, rand(0.9, 1.1));
  } else if (e.type === 'brute') {
    if (d < 3.25 && G.world.los(e.x, e.z, P.x, P.z)) {
      damage_player(rand(16, 23), e.x, e.z, false);
      G.shake = Math.max(G.shake, 0.45);
    }
    particles.burst(e.x + nx * 1.2, 0.25, e.z + nz * 1.2, 7, { speed: 3.5, life: 0.3, up: 0.7, cols: [[0.45, 0.35, 0.28], [0.3, 0.24, 0.2]] });
    sfx_at('land', e.x, e.z, 1.3, 0.55);
  } else if (e.type === 'tyrant') {
    if (e.attackKind === 'melee') {
      if (d < e.def.melee + 1.0 && G.world.los(e.x, e.z, P.x, P.z)) {
        damage_player(rand(23, 31), e.x, e.z, false);
        G.shake = Math.max(G.shake, 0.7);
      }
      particles.burst(e.x + nx * 1.7, 0.3, e.z + nz * 1.7, 16, { speed: 6, life: 0.45, up: 1.2, cols: [[1, 0.5, 0.16], [0.45, 0.35, 0.28]] });
      sfx_at('explosion', e.x, e.z, 0.5, 1.4);
    } else {
      const enraged = e.hp < e.def.hp * 0.45;
      const speed = enraged ? 19.5 : 17.2;
      const sy = e.height * 0.68;
      const base = Math.atan2(nz, nx);
      const fan = enraged ? [-0.3, -0.15, 0, 0.15, 0.3] : [-0.23, 0, 0.23];
      for (const off of fan) {
        const ang = base + off;
        const fx = Math.cos(ang), fz = Math.sin(ang);
        const ty = P.y + 1.15 + rand(-0.1, 0.22);
        const tx = P.x - e.x, tz = P.z - e.z;
        const horiz = Math.hypot(tx, tz) || 1;
        // aim each fireball at a point spread around the player's future spot
        const aimX = fx * horiz, aimZ = fz * horiz;
        let vx = aimX - fx * 1.3, vy = ty - sy, vz = aimZ - fz * 1.3;
        const vl = Math.hypot(vx, vy, vz) || 1;
        spawn_fireball(e.x + fx * 1.3, sy, e.z + fz * 1.3, vx / vl, vy / vl, vz / vl, speed, 21, 1.35);
      }
      sfx_at('imp_fire', e.x, e.z, 1.0, 0.55);
    }
  }
}

function update_enemy_ai(e, dt) {
  if (!e.alive) return;
  const P = G.player, W = G.world;
  e.animT += dt;
  e.attackCd -= dt;
  e.strafeT -= dt;
  if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = rand(0.7, 2.1); }
  const dx = P.x - e.x, dz = P.z - e.z;
  const dist = Math.hypot(dx, dz) || 0.001;

  if (!e.aware) {
    e.moveSpeed = 0;
    set_enemy_frame(e, 'walkA');
    if (G.state === 'playing' && dist < e.def.aggro && W.los(e.x, e.z, P.x, P.z)) alert_enemy(e);
    return;
  }
  if (G.state !== 'playing') { e.moveSpeed = 0; set_enemy_frame(e, e.state === 'attack' ? 'attack' : 'walkA'); return; }

  if (e.state === 'pain') {
    e.stateT -= dt; e.moveSpeed = 0; set_enemy_frame(e, 'walkA');
    if (e.stateT <= 0) e.state = 'chase';
    return;
  }
  if (e.state === 'attack') {
    e.stateT -= dt; e.moveSpeed = 0; set_enemy_frame(e, 'attack');
    if (e.stateT <= 0) {
      perform_enemy_attack(e, dist);
      e.state = 'recover'; e.stateT = e.def.recover;
      let cd = rand(e.def.cd[0], e.def.cd[1]);
      if (e.type === 'tyrant' && e.hp < e.def.hp * 0.45) cd *= 0.68;
      e.attackCd = cd;
    }
    return;
  }
  if (e.state === 'recover') {
    e.stateT -= dt; e.moveSpeed = 0; set_enemy_frame(e, 'walkA');
    if (e.stateT <= 0) e.state = 'chase';
    return;
  }

  // chase / attack decision
  const los = W.los(e.x, e.z, P.x, P.z);
  if (e.attackCd <= 0 && los) {
    let want = null;
    if (e.def.melee && dist <= e.def.melee) {
      want = e.type === 'tyrant' && dist > e.def.melee * 0.62 && Math.random() < 0.4 ? 'ranged' : 'melee';
    } else if (e.def.ranged && dist <= e.def.range && dist > 1.4) {
      want = 'ranged';
    }
    if (want) { begin_enemy_attack(e, want); return; }
  }

  let dirX = 0, dirZ = 0;
  if (los) {
    const nx = dx / dist, nz = dz / dist;
    if (e.def.ranged) {
      if (dist > e.def.keep) { dirX += nx; dirZ += nz; }
      else if (dist < e.def.keep * 0.42) { dirX -= nx * 0.85; dirZ -= nz * 0.85; }
      dirX += -nz * e.strafe * 0.7; dirZ += nx * e.strafe * 0.7;
    } else {
      dirX = nx; dirZ = nz;
    }
  } else {
    const tgt = W.flow_dir(e.x, e.z);
    if (tgt) {
      const fx = tgt.x - e.x, fz = tgt.z - e.z, fl = Math.hypot(fx, fz) || 1;
      dirX = fx / fl; dirZ = fz / fl;
    } else {
      dirX = dx / dist; dirZ = dz / dist;
    }
  }
  // separation from other demons (don't stack into one blob)
  for (const o of G.enemies) {
    if (o === e || !o.alive) continue;
    const sx = e.x - o.x, sz = e.z - o.z;
    const sd = Math.hypot(sx, sz) || 0.001;
    const minD = e.radius + o.radius + 0.25;
    if (sd < minD) {
      const push = (minD - sd) / minD * 1.8;
      dirX += (sx / sd) * push; dirZ += (sz / sd) * push;
    }
  }
  const dl = Math.hypot(dirX, dirZ);
  if (dl > 0.05) {
    let speed = e.def.speed;
    if (e.state === 'chase' && !los) speed *= 1.0;
    let mx = (dirX / dl) * speed * dt, mz = (dirZ / dl) * speed * dt;
    if (!enemy_standable(e.x + mx, e.z + mz, e.radius)) {
      if (enemy_standable(e.x + mx, e.z, e.radius)) mz = 0;
      else if (enemy_standable(e.x, e.z + mz, e.radius)) mx = 0;
      else { mx = 0; mz = 0; }
    }
    let [rx, rz] = W.resolve_circle(e.x + mx, e.z + mz, e.radius);
    // do not step inside the player's body
    const pdx = rx - P.x, pdz = rz - P.z, pd = Math.hypot(pdx, pdz) || 0.001;
    const minP = e.radius + 0.82;
    if (pd < minP) {
      rx = P.x + (pdx / pd) * minP; rz = P.z + (pdz / pd) * minP;
      [rx, rz] = W.resolve_circle(rx, rz, e.radius);
    }
    const moved = Math.hypot(rx - e.x, rz - e.z);
    e.moveSpeed = dt > 0 ? moved / dt : 0;
    e.x = rx; e.z = rz;
  } else {
    e.moveSpeed = 0;
  }
  if (e.moveSpeed > 0.6) set_enemy_frame(e, (Math.floor(e.animT * 7) % 2) ? 'walkB' : 'walkA');
  else set_enemy_frame(e, 'walkA');
}

function update_flow(dt) {
  G.flowT -= dt;
  const P = G.player, c = G.world.cell_of(P.x, P.z);
  const key = c.cx + ',' + c.cz;
  if (G.flowT <= 0 || key !== G.flowCell) {
    G.flowCell = key;
    G.world.build_flow(P.x, P.z);
    G.flowT = 0.26;
  }
}

// ------------------------------------------------------------------ player damage
function damage_player(amount, sx, sz, self = false) {
  if (G.state !== 'playing' || amount <= 0) return;
  const P = G.player;
  let dmg = amount;
  if (P.armor > 0) {
    const absorb = Math.min(P.armor, dmg * 0.55);
    P.armor -= absorb; dmg -= absorb;
  }
  P.hp -= dmg;
  G.lv.damage += amount;
  G.hurtT = Math.max(G.hurtT, clamp(0.22 + amount / 45, 0.25, 0.6));
  G.shake = Math.max(G.shake, clamp(amount / 40, 0.1, 0.65));
  if (!self) audio.play('player_hurt', clamp(0.55 + amount / 40, 0.5, 0.95), rand(0.92, 1.06));
  if (sx !== undefined) {
    const dx = P.x - sx, dz = P.z - sz, d = Math.hypot(dx, dz) || 1;
    const k = Math.min(5.5, amount * 0.24);
    P.vx += (dx / d) * k; P.vz += (dz / d) * k;
  }
  dom.hurt.classList.add('on');
  if (P.hp <= 0) { P.hp = 0; die(); }
  update_hud(true);
}

// ------------------------------------------------------------------ aiming & firing
function aim_basis() {
  const P = G.player;
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw), sp = Math.sin(P.pitch), cp = Math.cos(P.pitch);
  return {
    fwd: { x: -sy * cp, y: sp, z: -cy * cp },
    right: { x: cy, y: 0, z: -sy },
    up: { x: sy * sp, y: cp, z: cy * sp },
  };
}

function aim_dir(spread = 0) {
  const b = aim_basis();
  let dx = b.fwd.x, dy = b.fwd.y, dz = b.fwd.z;
  if (spread > 0) {
    const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * spread;
    const c = Math.cos(a) * r, s = Math.sin(a) * r;
    dx += b.right.x * c + b.up.x * s;
    dy += b.right.y * c + b.up.y * s;
    dz += b.right.z * c + b.up.z * s;
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l; dy /= l; dz /= l;
  }
  return { x: dx, y: dy, z: dz };
}

function ray_limit(origin, dir, range) {
  const W = G.world, hl = Math.hypot(dir.x, dir.z);
  let maxT = range;
  if (hl > 1e-4) {
    const wd = W.raycast(origin.x, origin.z, dir.x / hl, dir.z / hl, range * hl);
    maxT = Math.min(maxT, wd / hl);
  }
  if (dir.y > 1e-4) maxT = Math.min(maxT, (W.wallH - 0.06 - origin.y) / dir.y);
  else if (dir.y < -1e-4) maxT = Math.min(maxT, (0.06 - origin.y) / dir.y);
  return Math.max(0.01, maxT);
}

function ray_sphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r) {
  const ocx = cx - ox, ocy = cy - oy, ocz = cz - oz;
  const tca = ocx * dx + ocy * dy + ocz * dz;
  if (tca < -r) return -1;
  const d2 = ocx * ocx + ocy * ocy + ocz * ocz - tca * tca;
  const r2 = r * r;
  if (d2 > r2) return -1;
  const thc = Math.sqrt(r2 - d2);
  const t = tca - thc;
  if (tca + thc < 0) return -1;
  return Math.max(0.02, t);
}

function cast_hitscan(origin, dir, range) {
  const maxT = ray_limit(origin, dir, range);
  let bestT = maxT, hitE = null;
  for (const e of G.enemies) {
    if (!e.alive) continue;
    const h = e.height, r = e.radius;
    let t = ray_sphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, e.x, e.y + h * 0.72, e.z, r * 1.35);
    const t2 = ray_sphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, e.x, e.y + h * 0.34, e.z, r * 1.05);
    if (t < 0 || (t2 >= 0 && t2 < t)) t = t2;
    if (t >= 0 && t < bestT) { bestT = t; hitE = e; }
  }
  return { t: bestT, enemy: hitE, point: { x: origin.x + dir.x * bestT, y: origin.y + dir.y * bestT, z: origin.z + dir.z * bestT } };
}

function try_fire(which) {
  const P = G.player;
  const id = which === 'primary' ? G.weapons.primary : G.weapons.secondary;
  const w = WEAPONS[id];
  if (!G.weapons.owned[id]) return false;
  if ((G.ammo[w.ammo] | 0) <= 0) {
    if (which === 'primary') G.weaponCd = Math.max(G.weaponCd, 0.34); else G.secCd = Math.max(G.secCd, 0.34);
    if (G.noAmmoT <= 0) {
      audio.play('no_ammo', 0.6, 1);
      say('OUT OF ' + w.label + ' — SWITCH WEAPONS OR FIND AMMO', 'warn', 2300);
      G.noAmmoT = 1.25;
    }
    return false;
  }
  G.ammo[w.ammo]--;
  if (which === 'primary') G.weaponCd = w.rate; else G.secCd = w.rate;
  G.weaponFlashT = id === 'thumper' ? 0.09 : id === 'nova' ? 0.1 : id === 'scattergun' ? 0.08 : 0.05;
  G.weaponFlashMax = G.weaponFlashT;
  G.recoil = Math.min(1.5, G.recoil + w.kick * 10);
  G.recoilPitch = Math.min(0.1, G.recoilPitch + w.kick * 0.56);
  G.shake = Math.max(G.shake, w.kick * 0.7);
  G.swayX = clamp(G.swayX + (Math.random() < 0.5 ? -1 : 1) * w.kick * 0.55, -0.04, 0.04);
  G.swayY = clamp(G.swayY - w.kick * 0.25, -0.04, 0.04);

  const b = aim_basis();
  muzzleLight.position.set(camera.position.x + b.fwd.x * 1.1, camera.position.y + b.fwd.y * 1.1 - 0.1, camera.position.z + b.fwd.z * 1.1);
  muzzleLight.intensity = id === 'scattergun' ? 95 : id === 'thumper' ? 85 : id === 'nova' ? 125 : 48;
  audio.play(w.sfx, w.vol, rand(0.95, 1.05));
  alert_noise(P.x, P.z, w.alert);
  G.lv.shots++;

  if (w.fire === 'rocket') {
    const origin = {
      x: camera.position.x + b.fwd.x * 0.75 + b.right.x * 0.3 - b.up.x * 0.28,
      y: camera.position.y + b.fwd.y * 0.75 + b.right.y * 0.3 - b.up.y * 0.28,
      z: camera.position.z + b.fwd.z * 0.75 + b.right.z * 0.3 - b.up.z * 0.28,
    };
    const dir = aim_dir(0);
    spawn_rocket(origin, dir);
    particles.burst(origin.x, origin.y, origin.z, 6, { speed: 2.2, life: 0.25, up: 0.4, cols: [[0.6, 0.55, 0.5], [1, 0.6, 0.25]] });
  } else if (w.fire === 'nova') {
    const dir = aim_dir(0);
    const origin = camera.position.clone();
    const T = ray_limit(origin, dir, 66);
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const ex = e.x - origin.x, ey = (e.y + e.height * 0.55) - origin.y, ez = e.z - origin.z;
      const proj = ex * dir.x + ey * dir.y + ez * dir.z;
      if (proj < 0.05 || proj > T + e.radius * 2.2) continue;
      const px = ex - dir.x * proj, py = ey - dir.y * proj, pz = ez - dir.z * proj;
      const perp = Math.hypot(px, py, pz);
      if (perp < 0.95 + e.radius * 0.85) damage_enemy(e, w.dmg, dir.x, dir.z, 'beam');
    }
    const sx = camera.position.x + b.right.x * 0.32 - b.up.x * 0.26 + b.fwd.x * 0.6;
    const sy = camera.position.y + b.right.y * 0.32 - b.up.y * 0.26 + b.fwd.y * 0.6;
    const sz = camera.position.z + b.right.z * 0.32 - b.up.z * 0.26 + b.fwd.z * 0.6;
    const ex = origin.x + dir.x * T, ey = origin.y + dir.y * T, ez = origin.z + dir.z * T;
    beams.add(sx, sy, sz, ex, ey, ez, 0x58d8ff, 0.25, 0.13, 1.6);
    beams.add(sx, sy, sz, ex, ey, ez, 0xcafcff, 0.17, 0.05, 1.9);
    beams.add(sx, sy, sz, ex, ey, ez, 0xffffff, 0.1, 0.0, 2.0);
    particles.burst(ex, ey, ez, 18, { speed: 6, life: 0.4, up: 1.2, gravity: 3, cols: [[0.45, 0.9, 1], [0.8, 1, 1], [0.2, 0.55, 1]] });
    particles.burst(sx, sy, sz, 6, { speed: 2.4, life: 0.22, up: 0.5, gravity: 2, cols: [[0.45, 0.9, 1], [0.8, 1, 1]] });
    G.shake = Math.max(G.shake, 0.3);
  } else {
    const origin = camera.position;
    let anyHit = false;
    const pellets = w.pellets || 1;
    for (let i = 0; i < pellets; i++) {
      const spread = pellets > 1 ? w.spread * (i === 0 ? 0.45 : 1) : w.spread;
      const dir = aim_dir(spread);
      const out = cast_hitscan(origin, dir, w.range || 75);
      const sx = origin.x + b.fwd.x * 0.85 + b.right.x * 0.24 - b.up.x * 0.22;
      const sy = origin.y + b.fwd.y * 0.85 + b.right.y * 0.24 - b.up.y * 0.22;
      const sz = origin.z + b.fwd.z * 0.85 + b.right.z * 0.24 - b.up.z * 0.22;
      beams.add(sx, sy, sz, out.point.x, out.point.y, out.point.z, w.tracer, pellets > 1 ? 0.09 : 0.075, pellets > 1 ? 0.008 : 0.015, pellets > 1 ? 0.8 : 1.15);
      if (out.enemy) {
        anyHit = true;
        const fall = w.id === 'scattergun' ? clamp(1 - Math.max(0, out.t - 14) / 32 * 0.65, 0.35, 1) : 1;
        damage_enemy(out.enemy, w.dmg * fall, dir.x, dir.z, 'bullet');
        particles.burst(out.point.x, out.point.y, out.point.z, 3, { speed: 3.4, life: 0.3, up: 0.5, cols: [[0.85, 0.08, 0.04], [0.55, 0.03, 0.02]] });
      } else {
        particles.burst(out.point.x - dir.x * 0.08, out.point.y, out.point.z - dir.z * 0.08, 2, { speed: 2.2, life: 0.24, up: 0.4, gravity: 7, cols: [[1, 0.8, 0.45], [0.9, 0.55, 0.22]] });
      }
    }
    if (anyHit) { G.lv.hits++; hit_marker(); }
  }
  G.weaponSwayKick = (Math.random() < 0.5 ? -1 : 1) * w.kick;
  update_hud(true);
  return true;
}

function do_jump() {
  const P = G.player;
  if (G.state !== 'playing' || !P.onGround || P.dashT > 0) return;
  P.vy = PLAYER.jumpV; P.onGround = false; P.y = 0.01;
  audio.play('jump', 0.5, rand(0.95, 1.05));
}

function do_dash() {
  const P = G.player;
  if (G.state !== 'playing' || P.dashCd > 0) return;
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  let kx = 0, kz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) kz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) kz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
  let dx = -sy * kz + cy * kx, dz = -cy * kz - sy * kx;
  const l = Math.hypot(dx, dz);
  if (l < 0.1) { dx = -sy; dz = -cy; } else { dx /= l; dz /= l; }
  P.dashX = dx; P.dashZ = dz; P.dashT = PLAYER.dashTime; P.dashCd = PLAYER.dashCd;
  P.vx = dx * PLAYER.dashSpeed; P.vz = dz * PLAYER.dashSpeed;
  audio.play('dash', 0.72, rand(0.96, 1.06));
  G.shake = Math.max(G.shake, 0.12);
  particles.burst(P.x, P.y + 0.2, P.z, 8, { speed: 2.6, life: 0.28, up: 1.2, gravity: 2, cols: [[1, 0.5, 0.2], [0.75, 0.65, 0.55]] });
}

function select_primary(id) {
  if (!WEAPONS[id] || WEAPONS[id].cat !== 'primary') return;
  if (!G.weapons.owned[id]) {
    const already = id === 'scattergun' ? 'SCATTERGUN' : id === 'vulcan' ? 'VULCAN' : 'RIPPER';
    audio.play('locked', 0.6, 1);
    say(already + ' NOT FOUND IN THIS SECTOR — HUNT FOR IT', 'warn', 2200);
    return;
  }
  if (G.weapons.primary === id) return;
  equip_weapon(id);
  audio.play('switch', 0.6, 1);
}

function cycle_secondary(dir) {
  const owned = SECONDARY_ORDER.filter((id) => G.weapons.owned[id]);
  if (!owned.length) return;
  if (owned.length === 1) { if (G.weapons.secondary !== owned[0]) { equip_weapon(owned[0]); audio.play('switch', 0.6, 1); } return; }
  const i = owned.indexOf(G.weapons.secondary);
  const next = owned[(i + (dir >= 0 ? 1 : -1) + owned.length) % owned.length];
  if (next !== G.weapons.secondary) { equip_weapon(next); audio.play('switch', 0.6, 1); }
}

// ------------------------------------------------------------------ player update
function update_player(dt) {
  const P = G.player, W = G.world;
  P.dashCd = Math.max(0, P.dashCd - dt);
  if (G.hurtT > 0) { G.hurtT -= dt; if (G.hurtT <= 0) dom.hurt.classList.remove('on'); }
  if (G.noAmmoT > 0) G.noAmmoT -= dt;
  if (G.exitMsgT > 0) G.exitMsgT -= dt;

  // ---- movement
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  let ky = 0, kx = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) ky += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) ky -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
  let wx = -sy * ky + cy * kx, wz = -cy * ky - sy * kx;
  const wl = Math.hypot(wx, wz);
  if (wl > 0) { wx /= wl; wz /= wl; }
  const cell = W.cell_of(P.x, P.z);
  const inLava = P.y < 0.38 && W.is_lava_cell(cell.cx, cell.cz);
  if (inLava) {
    dom.lavaflash.classList.add('on');
    P.hp -= PLAYER.lavaDps * dt; G.lv.damage += PLAYER.lavaDps * dt;
    G.hurtT = Math.max(G.hurtT, 0.07); dom.hurt.classList.add('on');
    G.lavaDmgT = (G.lavaDmgT || 0) + dt;
    if (G.lavaDmgT > 0.16) {
      G.lavaDmgT = 0;
      audio.play('player_hurt', 0.24, 1.45);
      particles.burst(P.x, 0.12, P.z, 4, { speed: 1.8, life: 0.32, up: 2.4, cols: [[1, 0.55, 0.16], [1, 0.28, 0.06]] });
    }
    if (P.hp <= 0) { P.hp = 0; dom.lavaflash.classList.remove('on'); die(); return; }
  } else dom.lavaflash.classList.remove('on');

  const speed = PLAYER.speed * (inLava ? 0.7 : 1);
  if (P.dashT > 0) {
    P.dashT -= dt;
    const k = clamp(P.dashT / PLAYER.dashTime, 0, 1);
    P.vx = P.dashX * PLAYER.dashSpeed * (0.5 + 0.5 * k);
    P.vz = P.dashZ * PLAYER.dashSpeed * (0.5 + 0.5 * k);
    if (Math.random() < 0.85) particles.spawn(P.x, P.y + rand(0.15, 1.7), P.z, rand(-1.2, 1.2), rand(-0.2, 0.5), rand(-1.2, 1.2), 0.24, 0.9, 0.42, 0.14, 0, 2.4);
  } else {
    const ax = wx * speed, az = wz * speed;
    const k = 1 - Math.exp(-(wl > 0 ? PLAYER.accel : PLAYER.friction) * dt);
    P.vx += (ax - P.vx) * k; P.vz += (az - P.vz) * k;
  }
  let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
  [nx, nz] = W.resolve_circle(nx, nz, PLAYER.radius);
  // make sure we never get squeezed into an outside cell
  P.x = nx; P.z = nz;

  // ---- vertical
  P.vy -= PLAYER.gravity * dt;
  P.y += P.vy * dt;
  if (P.y <= 0) {
    if (!P.onGround && P.vy < -4) { audio.play('land', 0.55, 1); G.shake = Math.max(G.shake, 0.1); }
    P.y = 0; P.vy = 0; P.onGround = true;
  } else P.onGround = false;

  // ---- bob, steps
  const planarSpeed = Math.hypot(P.vx, P.vz);
  P.moving = planarSpeed > 1.5 && P.onGround;
  const targetBob = P.onGround ? clamp(planarSpeed / PLAYER.speed, 0, 1.3) : 0;
  G.bobAmt += (targetBob - G.bobAmt) * (1 - Math.exp(-dt * 9));
  G.bobPhase += dt * (5.4 + planarSpeed * 0.6);
  if (P.onGround) {
    G.stepDist += planarSpeed * dt;
    if (G.stepDist > 3.6) {
      G.stepDist = 0;
      audio.play('step', 0.5, rand(0.86, 1.12));
      if (inLava) particles.burst(P.x, 0.1, P.z, 4, { speed: 2, life: 0.34, up: 2.4, cols: [[1, 0.55, 0.18], [1, 0.3, 0.06]] });
    }
  }

  // ---- weapon timers / trigger
  G.weaponCd = Math.max(0, G.weaponCd - dt);
  G.secCd = Math.max(0, G.secCd - dt);
  if (G.weaponFlashT > 0) G.weaponFlashT -= dt;
  if (G.switchT < 1) G.switchT = Math.min(1, G.switchT + dt / 0.2);
  if (G.viewHoldT > 0) {
    G.viewHoldT = Math.max(0, G.viewHoldT - dt);
    if (G.viewHoldT <= 0 && G.viewId !== G.weapons.primary) { G.viewId = G.weapons.primary; G.switchT = 0.3; }
  }
  G.recoil = Math.max(0, G.recoil - dt * (4 + G.recoil * 8));
  G.swayX *= Math.exp(-dt * 10); G.swayY *= Math.exp(-dt * 10);
  G.primBuf = Math.max(0, G.primBuf - dt); G.secBuf = Math.max(0, G.secBuf - dt);

  const priHeld = mouseLeft, secHeld = mouseRight || keys.has('KeyF');
  if (priHeld) {
    if (!G.primLatch) { G.primLatch = true; G.primBuf = 0.24; }
  } else G.primLatch = false;
  if (secHeld) {
    if (!G.secLatch) {
      G.secLatch = true; G.secBuf = 0.24;
      if (G.weapons.owned[G.weapons.secondary]) set_view(G.weapons.secondary, 0.72, 0.68);
    }
  } else G.secLatch = false;

  const pw = WEAPONS[G.weapons.primary], sw = WEAPONS[G.weapons.secondary];
  if (G.weapons.primary === 'vulcan') {
    if (priHeld) {
      G.spin = Math.min(1, G.spin + dt / pw.spinup); G.spinIdle = 0;
      if (G.spin >= 1 && !G.spinReady) { G.spinReady = true; audio.play('fire_loop', 0.32, 1.35); }
    } else {
      G.spinIdle += dt;
      if (G.spinIdle > 0.12) { G.spin = Math.max(0, G.spin - dt / 0.5); if (G.spin <= 0) G.spinReady = false; }
    }
  } else { G.spin = 0; G.spinReady = false; }

  // camera first so shots leave from the current eye
  update_camera(dt);

  // primary + secondary run on independent clocks so both can be fired together
  if (G.weaponCd <= 0) {
    let wantPrimary = false;
    if (pw.auto) wantPrimary = priHeld && (G.weapons.primary !== 'vulcan' || G.spin >= 1);
    else if (G.primBuf > 0) { G.primBuf = 0; wantPrimary = true; }
    if (wantPrimary) {
      if (G.viewId !== G.weapons.primary) set_view(G.weapons.primary, 0, 0.55);
      try_fire('primary');
    }
  }
  if (G.secCd <= 0) {
    let wantSec = false;
    if (sw.auto) wantSec = secHeld;
    else if (G.secBuf > 0) { G.secBuf = 0; wantSec = true; }
    if (wantSec) {
      set_view(G.weapons.secondary, 0.72, 0.68);
      try_fire('secondary');
    }
  }
}

function update_camera(dt) {
  const P = G.player;
  const rightX = Math.cos(P.yaw), rightZ = -Math.sin(P.yaw);
  const fwdX = -Math.sin(P.yaw), fwdZ = -Math.cos(P.yaw);
  const bobY = Math.sin(G.bobPhase * 2) * 0.055 * G.bobAmt;
  const bobX = Math.cos(G.bobPhase) * 0.04 * G.bobAmt;
  let eye = PLAYER.eye + P.y + bobY;
  if (G.state === 'dying' || G.state === 'dead') {
    const k = G.state === 'dead' ? 1 : clamp(G.deathK || 0, 0, 1);
    eye = lerp(PLAYER.eye, 0.46, k * k);
  }
  G.recoilPitch *= Math.exp(-dt * 11);
  G.shake = Math.max(0, G.shake - dt * 2.5);
  const sh = G.shake * G.shake;
  const shP = (Math.random() * 2 - 1) * sh * 0.05;
  const shR = (Math.random() * 2 - 1) * sh * 0.055;
  const shY = (Math.random() * 2 - 1) * sh * 0.04;
  camera.position.set(P.x + rightX * bobX * 0.55, eye, P.z + rightZ * bobX * 0.55);
  camera.rotation.x = P.pitch + G.recoilPitch + shP;
  camera.rotation.y = P.yaw + shY;
  camera.rotation.z = shR;

  const flick = 1 + Math.sin(G.time * 17) * 0.05 + Math.sin(G.time * 7.3) * 0.03;
  playerLight.position.set(P.x + fwdX * 0.35 + rightX * 0.3, eye + 0.1, P.z + fwdZ * 0.35 + rightZ * 0.3);
  playerLight.intensity = 36 * flick;

  muzzleLight.intensity *= Math.exp(-dt * 24);
  if (muzzleLight.intensity < 0.8) muzzleLight.intensity = 0;

  // dynamic lights for rockets & fireballs (fixed light pool)
  for (const l of projLights) l.intensity = 0;
  let li = 0;
  for (const r of G.rockets) {
    if (li >= projLights.length) break;
    projLights[li].position.set(r.x, r.y, r.z);
    projLights[li].color.setHex(0xffa040); projLights[li].intensity = 24; li++;
  }
  for (const p of G.projectiles) {
    if (li >= projLights.length) break;
    projLights[li].position.set(p.x, p.y, p.z);
    projLights[li].color.setHex(0xff7a30); projLights[li].intensity = 18 * p.scale; li++;
  }
}

// ------------------------------------------------------------------ weapon viewmodel
function hex_rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function draw_star(g, x, y, size, cols) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gr = g.createRadialGradient(x, y, 0, x, y, size);
  gr.addColorStop(0, hex_rgba(cols[0], 1)); gr.addColorStop(0.28, hex_rgba(cols[1], 0.9)); gr.addColorStop(0.65, hex_rgba(cols[2], 0.42)); gr.addColorStop(1, hex_rgba(cols[2], 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, size, 0, TAU); g.fill();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + Math.random() * 0.3;
    const len = size * (0.72 + Math.random() * 0.85);
    const wd = 0.9 + Math.random() * 1.1;
    g.fillStyle = hex_rgba(i % 2 ? cols[1] : cols[0], 0.85);
    g.beginPath();
    g.moveTo(x + Math.cos(a + Math.PI / 2) * wd, y + Math.sin(a + Math.PI / 2) * wd);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.lineTo(x - Math.cos(a + Math.PI / 2) * wd, y - Math.sin(a + Math.PI / 2) * wd);
    g.closePath(); g.fill();
  }
  g.fillStyle = hex_rgba(cols[0], 1); g.beginPath(); g.arc(x, y, size * 0.22, 0, TAU); g.fill();
  g.restore();
}
function draw_muzzle(g, w, art, k) {
  const [mx, my] = art.muzzle;
  const cols = FLASH_COLORS[w.flash] || FLASH_COLORS.bullet;
  const base = w.flash === 'nova' ? 30 : w.flash === 'double' ? 26 : w.flash === 'thump' ? 22 : w.flash === 'minigun' ? 17 : 15;
  const size = base * (0.8 + 0.35 * k);
  if (w.flash === 'double') { draw_star(g, mx - 12, my + 3, size * 0.68, cols); draw_star(g, mx + 12, my + 3, size * 0.68, cols); }
  draw_star(g, mx, my, size, cols);
  if (w.flash === 'nova') {
    g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = hex_rgba(cols[1], 0.85); g.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      const a = rand(-Math.PI, 0);
      g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + Math.cos(a) * size * rand(1.2, 2.1), my + Math.sin(a) * size * rand(1.2, 2.1)); g.stroke();
    }
    g.restore();
  }
}
function ease_out(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }

function draw_weapon() {
  const vid = weaponArt[G.viewId] ? G.viewId : G.weapons.primary;
  const w = WEAPONS[vid];
  const art = weaponArt[vid];
  if (!art) return;
  wctx.clearRect(0, 0, 720, 450);
  const bobX = Math.cos(G.bobPhase) * 17 * G.bobAmt;
  const bobY = Math.abs(Math.sin(G.bobPhase)) * 14 * G.bobAmt;
  const swayX = clamp(G.swayX * 1400, -34, 34);
  const swayY = clamp(G.swayY * 1100, -24, 24);
  const kick = clamp(G.recoil, 0, 1.5);
  const sw = 1 - ease_out(clamp(G.switchT, 0, 1));
  const dx = 360 + bobX + swayX;
  const dy = 436 + bobY + swayY + kick * 42 + sw * 275 + (G.player.onGround ? 0 : 16);
  wctx.save();
  wctx.imageSmoothingEnabled = false;
  wctx.translate(dx, dy);
  wctx.rotate(swayX * 0.0017 + Math.sin(G.bobPhase) * 0.011 * G.bobAmt - kick * 0.035 + sw * 0.06);
  wctx.scale(3, 3);
  wctx.drawImage(art.canvas, -120, -150);
  if (G.weaponFlashT > 0) draw_muzzle(wctx, w, art, clamp(G.weaponFlashT / G.weaponFlashMax, 0, 1));
  wctx.restore();
}

// ------------------------------------------------------------------ game flow
let weaponVisible = false;
function set_weapon_canvas(v) {
  if (weaponVisible === v) return;
  weaponVisible = v;
  weaponCanvas.classList.toggle('on', v);
  if (!v) wctx.clearRect(0, 0, 720, 450);
}
function show_only(id) {
  for (const k of ['menu', 'pause', 'clear', 'dead', 'victory']) dom[k].classList.toggle('hidden', k !== id);
}
function ensure_audio() { audio.init(); audio.resume(); }
function update_lock_hint() {
  dom.lockhint.classList.toggle('hidden', !(G.state === 'playing' && !pointerLocked && !NO_LOCK));
}
function request_lock() {
  if (NO_LOCK) return;
  try {
    const r = canvas.requestPointerLock();
    if (r && r.catch) r.catch(() => {});
  } catch (e) { /* browser refused; hint stays up and the game still plays */ }
}
function fmt_time(sec) {
  sec = Math.max(0, Math.floor(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + String(s).padStart(2, '0');
}
function stat_cards(cards) {
  return cards.map(([label, val, color]) => `<div class="stat-card"><div class="sc-label">${label}</div><div class="sc-val"${color ? ` style="color:${color}"` : ''}>${val}</div></div>`).join('');
}

function enter_title() {
  G.state = 'title';
  mouseLeft = false; mouseRight = false; keys.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  show_only('menu'); dom.hud.classList.add('hidden'); set_weapon_canvas(false);
  dom.lockhint.classList.add('hidden');
  dom.hurt.classList.remove('on'); dom.lavaflash.classList.remove('on'); dom.fade.classList.remove('on');
  dom.pauseSettings && dom.pauseSettings.classList.add('hidden');
  clear_feed();
  load_level(0);
  G.bossEnemy = null;
  audio.set_intensity(0);
  lastTs = 0;
}

function start_run() {
  ensure_audio();
  G.run = { kills: 0, total: 0, time: 0, deaths: 0, shots: 0, hits: 0 };
  const P = G.player; P.hp = PLAYER.maxHp; P.armor = 0;
  G.weapons = { owned: { ripper: true, scattergun: false, vulcan: false, thumper: true, nova: false }, primary: 'ripper', secondary: 'thumper' };
  G.ammo = { bullets: 90, shells: 0, rockets: 8, cells: 0 };
  G.state = 'playing';
  clear_feed(); show_only(null); dom.hud.classList.remove('hidden');
  dom.hurt.classList.remove('on'); dom.lavaflash.classList.remove('on'); dom.fade.classList.remove('on');
  load_level(0); save_snapshot();
  set_weapon_canvas(true);
  audio.set_intensity(1); audio.set_track(G.level.music);
  show_banner(G.level.code, G.level.name, G.level.intro);
  say(G.level.code + ' — ' + G.level.name, '', 5000);
  say('LMB primary · RMB / F secondary · 1–3 swap · SHIFT dash', '', 6500);
  lastTs = 0; request_lock(); update_lock_hint();
}

function pause_game() {
  if (G.state !== 'playing') return;
  G.state = 'paused';
  mouseLeft = false; mouseRight = false; keys.clear();
  show_only('pause');
  $('pause-settings').classList.add('hidden');
  set_weapon_canvas(false);
  dom.fade.classList.remove('on');
  if (document.pointerLockElement) document.exitPointerLock();
  audio.set_intensity(0);
  update_lock_hint();
  lastTs = 0;
}

function resume_game() {
  if (G.state !== 'paused') return;
  ensure_audio();
  G.state = 'playing';
  show_only(null);
  set_weapon_canvas(true);
  audio.set_intensity(1);
  lastTs = 0; request_lock(); update_lock_hint();
}

function restart_level_flow(msg, banner = true) {
  ensure_audio();
  if (!G.snapshot) save_snapshot();
  restore_snapshot();
  G.state = 'playing';
  show_only(null); dom.hud.classList.remove('hidden');
  dom.hurt.classList.remove('on'); dom.lavaflash.classList.remove('on'); dom.fade.classList.remove('on');
  load_level(G.levelIndex);
  set_weapon_canvas(true);
  audio.set_intensity(1); audio.set_track(G.level.music);
  if (banner) show_banner(G.level.code, G.level.name, G.level.intro);
  say(msg, '', 3600);
  lastTs = 0; request_lock(); update_lock_hint();
}

function die() {
  if (G.state !== 'playing') return;
  G.state = 'dying'; G.deathT = 0.95; G.deathK = 0;
  G.run.deaths++;
  mouseLeft = false; mouseRight = false; keys.clear();
  set_weapon_canvas(false);
  audio.play('player_die', 0.9, 1); audio.set_intensity(0);
  if (document.pointerLockElement) document.exitPointerLock();
  update_hud(true); update_lock_hint();
}

function show_dead() {
  G.state = 'dead'; G.deathK = 1;
  $('dead-sub').textContent = pick(DEATH_LINES);
  show_only('dead'); dom.hud.classList.add('hidden');
  dom.lockhint.classList.add('hidden');
  dom.fade.classList.remove('on');
}

function finish_level() {
  if (G.state !== 'playing') return;
  G.state = 'clearing';
  mouseLeft = false; mouseRight = false; keys.clear();
  set_weapon_canvas(false);
  audio.play('level_clear', 0.95, 1); audio.set_intensity(0);
  if (document.pointerLockElement) document.exitPointerLock();
  update_lock_hint();
  G.run.kills += G.lv.kills; G.run.total += G.lv.total; G.run.time += G.lv.time;
  G.run.shots += G.lv.shots; G.run.hits += G.lv.hits;
  dom.fade.classList.add('on');
  setTimeout(() => {
    if (G.state !== 'clearing') return;
    dom.fade.classList.remove('on');
    if (G.levelIndex >= LEVELS.length - 1) show_victory(); else show_clear();
  }, 380);
}

function show_clear() {
  G.state = 'clear';
  dom.hud.classList.add('hidden');
  $('clear-code').textContent = G.level.code + ' · CLEARED';
  $('clear-title').textContent = 'SECTOR CLEARED';
  const acc = G.lv.shots ? Math.round(G.lv.hits / G.lv.shots * 100) : 0;
  $('clear-stats').innerHTML = stat_cards([
    ['DEMONS SLAIN', G.lv.kills + '/' + G.lv.total],
    ['CLEAR TIME', fmt_time(G.lv.time)],
    ['ACCURACY', acc + '%'],
    ['DAMAGE TAKEN', Math.round(G.lv.damage)],
  ]);
  show_only('clear');
  update_lock_hint();
}

function next_level() {
  if (G.state !== 'clear') return;
  const ni = G.levelIndex + 1;
  if (ni >= LEVELS.length) { show_victory(); return; }
  ensure_audio();
  G.player.hp = Math.max(1, G.player.hp);
  G.state = 'playing';
  clear_feed();
  show_only(null); dom.hud.classList.remove('hidden');
  dom.hurt.classList.remove('on'); dom.lavaflash.classList.remove('on'); dom.fade.classList.remove('on');
  load_level(ni); save_snapshot();
  set_weapon_canvas(true);
  audio.set_intensity(1); audio.set_track(G.level.music);
  show_banner(G.level.code, G.level.name, G.level.intro);
  say(G.level.code + ' — ' + G.level.name, '', 4200);
  say(G.level.intro, '', 5200);
  lastTs = 0; request_lock(); update_lock_hint();
}

function show_victory() {
  G.state = 'victory';
  dom.hud.classList.add('hidden'); set_weapon_canvas(false);
  dom.fade.classList.remove('on');
  const acc = G.run.shots ? Math.round(G.run.hits / G.run.shots * 100) : 0;
  $('victory-stats').innerHTML = stat_cards([
    ['HOSTILES SLAIN', G.run.kills + '/' + G.run.total],
    ['TOTAL TIME', fmt_time(G.run.time)],
    ['ACCURACY', acc + '%'],
    ['DEATHS', G.run.deaths],
  ]);
  show_only('victory');
  update_lock_hint();
}

function update_title(dt) {
  const P = G.player, t = G.time;
  const yaw = -Math.PI / 2 + Math.sin(t * 0.16) * 0.3;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  camera.position.set(P.x + Math.cos(yaw) * 0.15, PLAYER.eye + 0.24 + Math.sin(t * 0.5) * 0.035, P.z - Math.sin(yaw) * 0.15);
  camera.rotation.x = Math.sin(t * 0.23) * 0.026;
  camera.rotation.y = yaw;
  camera.rotation.z = Math.sin(t * 0.17) * 0.012;
  playerLight.position.set(P.x + fx * 0.7, PLAYER.eye + 0.3, P.z + fz * 0.7);
  playerLight.intensity = 30 * (1 + Math.sin(t * 17) * 0.05);
  for (const e of G.enemies) update_enemy_visual(e, dt);
  update_pickups(dt, false);
  update_hit_marker(dt);
}

function update_exit(dt) {
  const P = G.player, w = G.world, ex = w.exit;
  const d = Math.hypot(P.x - ex.x, P.z - ex.z);
  if (d < 1.95) {
    if (w.exit_unlocked) { finish_level(); return; }
    if (G.exitMsgT <= 0) {
      G.exitMsgT = 1.7;
      const left = G.lv.total - G.lv.kills;
      audio.play('exit_locked', 0.65, 1);
      say('THE GATE IS SEALED — ' + left + ' HOSTILE' + (left === 1 ? '' : 'S') + ' REMAIN', 'warn', 2700);
    }
  }
}

// ------------------------------------------------------------------ simulation tick
function update(dt) {
  if (G.state === 'paused') return;
  G.time += dt;
  if (G.state === 'title') {
    update_title(dt);
    if (G.world) G.world.update(dt, G.time);
    return;
  }
  if (G.state === 'playing') {
    G.lv.time += dt; G.levelTime += dt;
    update_flow(dt);
    update_player(dt);
    if (G.state === 'playing') {
      for (const e of G.enemies) update_enemy_ai(e, dt);
      update_pickups(dt, true);
      update_projectiles(dt);
      update_exit(dt);
      for (const e of G.enemies) update_enemy_visual(e, dt);
    }
  } else if (G.state === 'dying') {
    G.deathT -= dt;
    G.deathK = clamp(1 - G.deathT / 0.95, 0, 1);
    update_camera(dt);
    for (const e of G.enemies) update_enemy_visual(e, dt);
    if (G.deathT <= 0) show_dead();
  } else {
    // clearing / dead / clear / victory: let corpses & dying demons finish settling
    for (const e of G.enemies) if (!e.alive) update_enemy_visual(e, dt);
  }

  if (G.state !== 'dead') { update_explosions(dt); beams.update(dt); particles.update(dt); }
  if (G.world) G.world.update(dt, G.time);
  update_hit_marker(dt);
  if (G.state === 'playing' || G.state === 'paused' || G.state === 'dying') update_hud();
}

// ------------------------------------------------------------------ input
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

document.addEventListener('mousedown', (e) => {
  const t = e.target;
  if (t && t.closest && t.closest('button, input, label, .screen')) return;
  if (G.state !== 'playing') return;
  if (e.button === 0) {
    mouseLeft = true;
    if (!pointerLocked && !NO_LOCK) request_lock();
  } else if (e.button === 2) {
    mouseRight = true;
  }
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseLeft = false;
  if (e.button === 2) mouseRight = false;
});
document.addEventListener('mousemove', (e) => {
  if (G.state !== 'playing') return;
  if (!pointerLocked && !NO_LOCK) return;
  const mx = e.movementX || 0, my = e.movementY || 0;
  if (!mx && !my) return;
  const sens = 0.00215 * G.settings.sens;
  const P = G.player;
  P.yaw -= mx * sens;
  P.pitch = clamp(P.pitch - my * sens, -1.28, 1.28);
  G.swayX = clamp(G.swayX - mx * 0.00034, -0.04, 0.04);
  G.swayY = clamp(G.swayY + my * 0.00024, -0.04, 0.04);
});
window.addEventListener('wheel', (e) => {
  if (G.state !== 'playing') return;
  e.preventDefault();
  cycle_secondary(e.deltaY > 0 ? 1 : -1);
}, { passive: false });

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'Escape') {
    if (G.state === 'playing') { e.preventDefault(); pause_game(); }
    else if (G.state === 'paused') { e.preventDefault(); resume_game(); }
    return;
  }
  if (code === 'KeyM') {
    if (!e.repeat) {
      G.muted = !G.muted;
      ensure_audio();
      audio.set_muted(G.muted);
      if (G.state === 'playing') say(G.muted ? 'AUDIO MUTED' : 'AUDIO ON', '', 1500);
    }
    return;
  }
  if (G.state !== 'playing') return;
  if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') e.preventDefault();
  if (e.repeat) { keys.add(code); return; }
  keys.add(code);
  if (code === 'Space') do_jump();
  else if (code === 'ShiftLeft' || code === 'ShiftRight') do_dash();
  else if (code === 'Digit1') select_primary('ripper');
  else if (code === 'Digit2') select_primary('scattergun');
  else if (code === 'Digit3') select_primary('vulcan');
  else if (code === 'KeyQ') cycle_secondary(1);
  else if (code === 'KeyF') {
    // buffered so a quick tap still fires on the next frame
    G.secBuf = 0.24;
    if (G.weapons.owned[G.weapons.secondary]) set_view(G.weapons.secondary, 0.72, 0.68);
  }
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('blur', () => {
  keys.clear(); mouseLeft = false; mouseRight = false;
  if (G.state === 'playing' && pointerLocked && !NO_LOCK) pause_game();
});

document.addEventListener('pointerlockchange', () => {
  const was = pointerLocked;
  pointerLocked = document.pointerLockElement === canvas;
  if (pointerLocked) {
    hadLock = true;
    mouseLeft = false; mouseRight = false;
  } else if (was) {
    mouseLeft = false; mouseRight = false; keys.clear();
    if (G.state === 'playing' && !NO_LOCK) pause_game();
  }
  update_lock_hint();
});
document.addEventListener('pointerlockerror', () => { pointerLocked = false; update_lock_hint(); });

// ------------------------------------------------------------------ menus & settings
function sync_settings_ui() {
  const s = G.settings;
  for (const id of ['set-sens', 'set-sens-2']) { const el = $(id); if (el) el.value = s.sens; }
  for (const id of ['set-music', 'set-music-2']) { const el = $(id); if (el) el.value = s.music; }
  for (const id of ['set-sfx', 'set-sfx-2']) { const el = $(id); if (el) el.value = s.sfx; }
  for (const id of ['out-sens', 'out-sens-2']) { const el = $(id); if (el) el.textContent = Number(s.sens).toFixed(2); }
  for (const id of ['out-music', 'out-music-2']) { const el = $(id); if (el) el.textContent = Math.round(s.music * 100) + '%'; }
  for (const id of ['out-sfx', 'out-sfx-2']) { const el = $(id); if (el) el.textContent = Math.round(s.sfx * 100) + '%'; }
}
function apply_setting(kind, value) {
  const v = parseFloat(value);
  if (Number.isNaN(v)) return;
  if (kind === 'sens') G.settings.sens = v;
  else if (kind === 'music') { G.settings.music = v; audio.set_music_volume(v); }
  else if (kind === 'sfx') { G.settings.sfx = v; audio.set_sfx_volume(v); }
  try { localStorage.setItem('hellgate_' + kind, String(v)); } catch (e) { /* private mode etc */ }
  sync_settings_ui();
}
for (const [kind, ids] of [['sens', ['set-sens', 'set-sens-2']], ['music', ['set-music', 'set-music-2']], ['sfx', ['set-sfx', 'set-sfx-2']]]) {
  for (const id of ids) {
    const el = $(id);
    if (el) el.addEventListener('input', () => apply_setting(kind, el.value));
  }
}
try {
  for (const kind of ['sens', 'music', 'sfx']) {
    const raw = localStorage.getItem('hellgate_' + kind);
    if (raw !== null && !Number.isNaN(parseFloat(raw))) G.settings[kind] = parseFloat(raw);
  }
} catch (e) { /* ignore */ }
G.settings.sens = clamp(G.settings.sens, 0.3, 2.5);
G.settings.music = clamp(G.settings.music, 0, 1);
G.settings.sfx = clamp(G.settings.sfx, 0, 1);
audio.musicVolume = G.settings.music; audio.sfxVolume = G.settings.sfx;

function on_button(id, fn, lock = false) {
  const el = $(id);
  if (!el) return;
  el.addEventListener('click', () => {
    ensure_audio(); audio.play('menu_click', 0.55, 1);
    if (lock) request_lock();
    fn();
    el.blur();
  });
}
on_button('btn-start', () => start_run(), true);
on_button('btn-controls', () => $('menu-controls').classList.toggle('hidden'));
on_button('btn-resume', () => resume_game(), true);
on_button('btn-restart', () => restart_level_flow('SECTOR RESTARTED — ' + G.lv.total + ' HOSTILES AHEAD'));
on_button('btn-pause-settings', () => $('pause-settings').classList.toggle('hidden'));
on_button('btn-quit', () => enter_title());
on_button('btn-descend', () => next_level(), true);
on_button('btn-retry', () => restart_level_flow('BACK ON YOUR FEET — ' + G.lv.total + ' HOSTILES AHEAD', false), true);
on_button('btn-dead-quit', () => enter_title());
on_button('btn-again', () => start_run(), true);
on_button('btn-victory-title', () => enter_title());

// ------------------------------------------------------------------ main loop
function frame(ts) {
  requestAnimationFrame(frame);
  let dt = 0;
  if (lastTs) dt = Math.min(0.05, Math.max(0.0001, (ts - lastTs) / 1000));
  lastTs = ts;
  if (dt > 0) update(dt);
  if (G.state === 'playing') draw_weapon();
  renderer.render(scene, camera);
}

// ------------------------------------------------------------------ debug hook (handy for tests & tinkering)
window.__game = {
  G, keys, audio, camera, scene, renderer, LEVELS, WEAPONS, ENEMY_DEFS, AMMO_CAP,
  start_run, enter_title, pause_game, resume_game, next_level, restart_level_flow, finish_level, show_victory, show_clear, show_dead, die,
  load_level, equip_weapon, select_primary, cycle_secondary, try_fire, do_jump, do_dash, damage_player, damage_enemy, kill_enemy, alert_enemy, alert_noise, draw_weapon,
  spawn_pickup, spawn_explosion, explode_at, update_camera, pickup_apply, save_snapshot,
  set_mouse(l, r) { mouseLeft = !!l; mouseRight = !!r; },
  set_key(code, down) { if (down) keys.add(code); else keys.delete(code); },
  set_look(yaw, pitch) { G.player.yaw = yaw; if (pitch !== undefined) G.player.pitch = pitch; },
  teleport(x, z) { G.player.x = x; G.player.z = z; G.player.y = 0; G.player.vx = 0; G.player.vz = 0; G.player.vy = 0; },
  fire_now(which) { update_camera(1 / 60); if (which === 'secondary') G.secCd = 0; else G.weaponCd = 0; G.switchT = 1; if (which === 'secondary') set_view(G.weapons.secondary, 0.72, 1); else if (G.viewId !== G.weapons.primary) set_view(G.weapons.primary, 0, 1); return try_fire(which); },
  get pointerLocked() { return pointerLocked; },
  get weaponCanvas() { return weaponCanvas; },
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); if (G.state === 'playing') draw_weapon(); },
  render() { renderer.render(scene, camera); },
  get overlay() { return { menu: !dom.menu.classList.contains('hidden'), pause: !dom.pause.classList.contains('hidden'), clear: !dom.clear.classList.contains('hidden'), dead: !dom.dead.classList.contains('hidden'), victory: !dom.victory.classList.contains('hidden'), hud: !dom.hud.classList.contains('hidden'), lockHint: !dom.lockhint.classList.contains('hidden') }; },
};

// ------------------------------------------------------------------ boot
sync_settings_ui();
enter_title();
requestAnimationFrame(frame);

