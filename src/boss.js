// Gatekeepers. Every campaign sector ends in one: pay the tithe, walk into the gate arena, the doors seal and it rises.
// A keeper fights in three phases that cannot be skipped, telegraphs everything, and can be STAGGERED:
// fill its poise bar, then hit it hard or RIP it while it is down.
// Attacks are generators: `yield 0.4` waits 0.4 s, `yield 0` waits one tick.
import * as THREE from 'three';
import { CELL } from './levels.js';
import { mulberry32, hash_str } from './rng.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);

const PHASE_AT = [1, 0.66, 0.33];
const STAGGER = { time: 3.2, share: 0.17, dmg: 1.6, ripShare: 0.09 };

const KEEPERS = {
  tyrant: { hp: 1450, speed: 6.2, keep: 9, epithet: ['CINDER KING', 'FURNACE LORD', 'ASHEN CROWN', 'PYRE OF NAMES'], tint: [1, 0.55, 0.25], hex: 0xff7a30, adds: ['imp', 'grunt'],
    moves: [['volley', 'slam', 'charge'], ['volley', 'charge', 'meteors', 'slam'], ['spiral', 'charge', 'meteors', 'volley', 'slam']] },
  warden: { hp: 1400, speed: 7, keep: 7, epithet: ['LAST GRAVE', 'BONE BELL', 'KEEPER OF RIBS', 'MARROW SAINT'], tint: [0.5, 0.85, 1], hex: 0x7fe0ff, adds: ['hound', 'grunt'],
    moves: [['leap', 'shards', 'quake'], ['leap', 'cage', 'shards', 'quake'], ['leap', 'ossuary', 'cage', 'quake', 'shards']] },
  seraph: { hp: 1300, speed: 8, keep: 11, epithet: ['HOLLOW CHOIR', 'EYE BELOW', 'NINTH WING', 'UNLIT STAR'], tint: [0.8, 0.45, 1], hex: 0xb060ff, adds: ['wisp', 'imp'],
    moves: [['orbs', 'bolts', 'lance'], ['orbs', 'lance', 'blink', 'bolts', 'meteors'], ['lance', 'spiral', 'blink', 'orbs', 'meteors']] },
};
const ASPECTS = {
  molten: { name: 'MOLTEN', text: 'ITS BLOWS LEAVE THE FLOOR BURNING' },
  brood: { name: 'BROODING', text: 'IT NEVER FIGHTS ALONE', adds: 2 },
  swift: { name: 'SWIFT', text: 'IT DOES NOT REST', hp: 0.86, cd: 0.72, speed: 1.2 },
  iron: { name: 'IRONBOUND', text: 'IT IS SLOW TO FALTER', hp: 1.12, poise: 1.4 },
};
const A = ['VOR', 'MAL', 'KHAR', 'GOR', 'ZUL', 'BEL', 'THAR', 'NEM', 'ORM', 'SAR'], B = ['GATH', 'AKH', 'OTH', 'MOR', 'RAZ', 'UUK', 'ETH', 'DRIN', 'VAL', 'IGOR'];

export function create_bosses(api) {
  const { G, vfx, particles, beams, audio, textures, fxGroup, dom, PLAYER } = api;
  const meteors = [], zones = [];
  let arena = null; // { rect, cells, mesh, mat } while sealed

  // ---------------------------------------------------------------- ground hazards
  const discGeo = new THREE.PlaneGeometry(2, 2); discGeo.rotateX(-Math.PI / 2);
  const ringTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.stroke();
    g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); g.lineTo(64 + Math.cos(a) * 54, 64 + Math.sin(a) * 54); g.stroke(); }
    return new THREE.CanvasTexture(c);
  })();
  // a hard disc inside a faint halo: in a wall of these you must see each one, and the gaps
  const orbTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.36, 'rgba(255,255,255,1)'); gr.addColorStop(0.44, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  function disc(map, hex, x, z, r, y) {
    const mat = new THREE.MeshBasicMaterial({ map, color: hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const m = new THREE.Mesh(discGeo, mat); m.position.set(x, G.world.floor_at(x, z) + y, z); m.scale.set(r, 1, r); m.renderOrder = 3; fxGroup.add(m);
    return { m, mat };
  }
  const drop = (o) => { fxGroup.remove(o.m); o.mat.dispose(); };

  // something lands here after `delay`: the ring is the blast size, the glow fills it as time runs out
  function meteor(x, z, delay, r, dmg, o = {}) {
    if (G.world.is_solid_at(x, z)) return;
    const hex = o.hex || 0xff5a20;
    meteors.push({ x, z, t: 0, delay, r, dmg, hex, pool: o.pool, tint: o.tint || [1, 0.6, 0.25], a: disc(ringTex, hex, x, z, r, 0.07), b: disc(textures.glow.white, hex, x, z, r * 0.2, 0.06) });
  }
  function zone(x, z, r = 1.7, life = 5, dps = 13, hex = 0xff6a1a) {
    if (G.world.is_solid_at(x, z)) return;
    if (zones.length > 26) drop(zones.shift().a);
    zones.push({ x, z, r, t: life, max: life, dps, hex, tick: 0, a: disc(textures.glow.white, hex, x, z, r * 1.35, 0.06) });
  }
  function update_hazards(dt) {
    const P = G.player;
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]; m.t += dt;
      const k = clamp(m.t / m.delay, 0, 1);
      m.a.mat.opacity = 0.35 + 0.5 * k + (k > 0.7 ? Math.sin(m.t * 50) * 0.15 : 0); m.a.m.rotation.y += dt * 1.6;
      m.b.mat.opacity = 0.55 * k; const s = m.r * (0.2 + 1.1 * k); m.b.m.scale.set(s, 1, s);
      const fy = G.world.floor_at(m.x, m.z);
      if (k > 0.72) { const y = fy + (1 - (k - 0.72) / 0.28) * (G.world.wallH - fy); vfx.streak(m.x, y + 1.6, m.z, 0, -1, 0, m.tint, { len: 2.4, life: 0.07, n: 1, speed: 0, spread: 0.04 }); vfx.flash(m.x, y, m.z, 1.5, m.hex, 0.06); }
      if (m.t < m.delay) continue;
      drop(m.a); drop(m.b); meteors.splice(i, 1);
      api.spawn_explosion(m.x, fy + 0.5, m.z, m.r * 0.42);
      vfx.ring(m.x, m.z, 0.3, m.r * 1.2, 0.3, m.hex); vfx.embers(m.x, fy + 0.4, m.z, 10, m.tint, { speed: 7, life: 0.5, up: 3 });
      vfx.debris(m.x, fy + 0.3, m.z, 5, [[0.35, 0.28, 0.24], [0.2, 0.16, 0.15]], 6, { life: 0.8, size: 0.13 });
      vfx.decal('scorch', m.x, m.z, m.r * 1.3, 0.03);
      api.sfx_at('explosion', m.x, m.z, 0.5, 1.25);
      const d = Math.hypot(P.x - m.x, P.z - m.z); G.shake = Math.max(G.shake, clamp(0.5 - d / 30, 0, 0.4));
      if (d < m.r + 0.3 && P.y < fy + 1.7) api.damage_player(m.dmg, m.x, m.z, false);
      if (m.pool) zone(m.x, m.z, m.r * 0.75, 4.5);
      if (G.state !== 'playing') return;
    }
    for (let i = zones.length - 1; i >= 0; i--) {
      const q = zones[i]; q.t -= dt; q.tick -= dt;
      if (q.t <= 0) { drop(q.a); zones.splice(i, 1); continue; }
      const k = Math.min(1, q.t / 0.8, (q.max - q.t) / 0.25 + 0.2);
      q.a.mat.opacity = k * (0.6 + Math.sin(G.time * 13 + q.x) * 0.12);
      if (Math.random() < dt * 9) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * q.r; particles.spawn(q.x + Math.cos(a) * r, 0.15 + G.world.floor_at(q.x, q.z), q.z + Math.sin(a) * r, rand(-0.3, 0.3), rand(1.4, 3), rand(-0.3, 0.3), 0.5, 1, 0.5, 0.15, -1, 1); }
      if (q.tick <= 0 && P.onGround && Math.hypot(P.x - q.x, P.z - q.z) < q.r && Math.abs(P.y - G.world.floor_at(q.x, q.z)) < 0.5) { q.tick = 0.35; api.damage_player(q.dps * 0.35, q.x, q.z, false); if (G.state !== 'playing') return; }
    }
  }
  function clear_hazards() {
    for (const m of meteors) { drop(m.a); drop(m.b); } for (const q of zones) drop(q.a);
    meteors.length = zones.length = 0;
  }

  // ---------------------------------------------------------------- the arena
  function in_rect(r, x, z, pad = 0) {
    const W = G.world, x0 = W.ox + r.x * CELL, z0 = W.oz + r.z * CELL;
    return x > x0 + pad && z > z0 + pad && x < x0 + r.w * CELL - pad && z < z0 + r.h * CELL - pad;
  }
  function seal(rect, hex) {
    const W = G.world, cells = [], pos = [], uv = [], idx = [];
    const wall = (cx, cz, ax, az, bx, bz) => {
      if (W.is_solid(cx, cz)) return;
      cells.push(W.idx(cx, cz));
      const i = pos.length / 3;
      pos.push(ax, 0, az, bx, 0, bz, bx, W.wallH, bz, ax, W.wallH, az); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const X = (c) => W.ox + c * CELL, Z = (c) => W.oz + c * CELL, x1 = rect.x + rect.w, z1 = rect.z + rect.h;
    for (let x = rect.x; x < x1; x++) { wall(x, rect.z - 1, X(x), Z(rect.z), X(x + 1), Z(rect.z)); wall(x, z1, X(x), Z(z1), X(x + 1), Z(z1)); }
    for (let z = rect.z; z < z1; z++) { wall(rect.x - 1, z, X(rect.x), Z(z), X(rect.x), Z(z + 1)); wall(x1, z, X(x1), Z(z), X(x1), Z(z + 1)); }
    for (const i of cells) W.solid[i] = 1;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, k: { value: 0 }, col: { value: new THREE.Color(hex) } },
      vertexShader: 'varying vec2 v; varying vec3 p; void main(){ v = uv; p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 v; varying vec3 p; uniform float t, k; uniform vec3 col;
        void main(){ float a = p.x + p.z; vec2 g = floor(vec2(a * 5.0, p.y * 5.0)) / 5.0;
          float w = sin(g.x * 2.1 + t * 2.3) + sin(g.y * 3.0 - t * 3.1 + g.x) + sin((g.x + g.y) * 1.3 + t * 1.7);
          float e = smoothstep(0.25, 0.0, v.y) + smoothstep(0.9, 1.0, v.y) * 0.7;
          float o = (0.16 + 0.2 * smoothstep(0.2, 2.4, w) + 0.55 * e) * smoothstep(v.y - 0.05, v.y, k);
          gl_FragColor = vec4(col * 1.3, o); }`,
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 4; fxGroup.add(mesh);
    arena = { rect, cells, mesh, mat }; W.barrier = true; G.flowT = 0; G.flowCell = '';
  }
  function unseal() {
    if (!arena) return;
    if (G.world) { for (const i of arena.cells) G.world.solid[i] = 0; G.world.barrier = false; }
    fxGroup.remove(arena.mesh); arena.mesh.geometry.dispose(); arena.mat.dispose(); arena = null; G.flowT = 0; G.flowCell = '';
  }
  function clear() { clear_hazards(); unseal(); intro_card(null); }

  // ---------------------------------------------------------------- choosing and raising one
  // same run + sector = same keeper, so a retry is a rematch
  function plan(index) {
    const rnd = mulberry32(hash_str((G.runSeed || 1) + ':keeper')), one = (a) => a[Math.floor(rnd() * a.length)];
    let type = 'tyrant', prev = '', asp = '', name = '';
    for (let i = 0; i <= index; i++) {
      const pool = i === 6 ? ['seraph'] : (i < 2 ? ['tyrant', 'warden'] : i === 5 ? ['tyrant', 'warden'] : ['tyrant', 'warden', 'seraph']).filter((t) => t !== prev);
      type = prev = one(pool);
      const w = i === 0 ? null : one(Object.keys(ASPECTS).filter((a) => a !== asp)); asp = w || '';
      name = one(A) + one(B) + ', THE ' + one(KEEPERS[type].epithet);
    }
    return { type, aspect: asp, name };
  }
  function raise(p, x, z, hpMul, o = {}) {
    const K = KEEPERS[p.type], S = ASPECTS[p.aspect] || {};
    const e = api.spawn_enemy(p.type, x, z, { aware: true, keeper: true, dmgMul: o.dmgMul, wave: o.wave });
    e.gk = true; e.K = K; e.aspect = p.aspect; e.asp = S; e.title = p.name;
    e.maxHp = e.hp = Math.round(K.hp * hpMul * (S.hp || 1));
    e.poiseMax = e.maxHp * STAGGER.share * (S.poise || 1); e.poise = 0; e.poiseT = 0; e.stagT = 0; e.breakT = 0; e.deathT = 0;
    e.introMax = e.introT = o.intro ?? 2.3; e.run = null; e.waitT = 0; e.last = ''; e.phase = 1; e.gap = 0.8;
    G.keeper = e;
    return e;
  }
  function intro_card(e) {
    dom.bossIntro.classList.toggle('on', !!e);
    if (!e) return;
    dom.biName.textContent = e.title; dom.biSub.textContent = e.def.label + (e.aspect ? ' · ' + e.asp.name + ' — ' + e.asp.text : '');
  }
  // the campaign fight: called when the paid-up player steps into the gate hall
  function start_fight() {
    const W = G.world, S = G.sector, p = plan(G.levelIndex), K = KEEPERS[p.type];
    S.stage = 'fight';
    seal(G.level.arena, K.hex);
    const e = raise(p, W.exit.x, W.exit.z, (1 + 0.24 * G.levelIndex) * (G.diffKey === 'grunt' ? 0.75 : G.diffKey === 'nightmare' ? 1.2 : 1));
    e.home = G.level.arena;
    // give the player room: the gate throws them back as it opens
    const P = G.player, dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1;
    if (d < 7) { P.vx = dx / d * 20; P.vz = dz / d * 20; P.vy = 5; P.onGround = false; }
    P.graceT = Math.max(P.graceT, e.introT);
    intro_card(e);
    audio.set_track(6); audio.play('lockdown', 1, 0.7); audio.play('surge', 0.9, 0.7);
    G.slowmo = Math.max(G.slowmo, 0.5); G.shake = Math.max(G.shake, 0.7);
    api.say('THE GATE IS SEALED — ' + e.title, 'warn', 4200);
    return e;
  }

  // ---------------------------------------------------------------- damage rules
  // every point of damage to a keeper goes through here. Returns what actually landed.
  function take(e, dmg, kind, crit) {
    if (e.introT > 0 || e.breakT > 0 || e.deathT > 0) { e.guard = 0.1; return 0; }
    if (e.stagT > 0) dmg *= STAGGER.dmg;
    else {
      e.poise += dmg * (crit ? 1.5 : kind === 'explosion' ? 1.35 : 1); e.poiseT = 2.2;
      if (e.poise >= e.poiseMax) stagger(e);
    }
    const floor = e.phase < 3 ? PHASE_AT[e.phase] * e.maxHp : 0;
    if (e.hp - dmg <= floor) { dmg = e.hp - floor; e.hp = floor; if (floor > 0) phase_break(e); else death_throes(e); } else e.hp -= dmg;
    return dmg;
  }
  function stop(e) { if (e.run && e.run.return) e.run.return(); e.run = null; e.waitT = 0; e.moveMul = 1; e.leapT = 0; e.lance = null; if (!e.def.fly) e.y = Math.max(e.y, G.world.floor_at(e.x, e.z)); }
  function stagger(e) {
    stop(e); e.poise = e.poiseMax; e.stagT = STAGGER.time; e.sqV += 10;
    audio.play('crit', 1, 0.5); audio.play(api.boss_roar(e), 0.7, 1.3); audio.play('slam', 0.8, 0.8);
    G.hitstop = Math.max(G.hitstop, 0.09); G.slowmo = Math.max(G.slowmo, 0.25); G.shake = Math.max(G.shake, 0.5);
    vfx.ring(e.x, e.z, 0.8, 7, 0.4, 0xffe070); vfx.flash(e.x, e.y + e.height * 0.6, e.z, 6, 0xfff0a0, 0.18);
    api.popup_world(e.x, e.y + e.height * 0.75, e.z, 'STAGGERED', 'gold', 1.4, 34);
    api.say('STAGGERED — UNLOAD, OR GET CLOSE AND RIP', 'good', 2600);
  }
  function rip(e) {
    const n = Math.min(e.hp, e.maxHp * STAGGER.ripShare / STAGGER.dmg);
    take(e, n, 'rip', false); e.stagT = Math.min(e.stagT, 0.35);
    G.hitstop = Math.max(G.hitstop, 0.12);
  }
  function summon(e, n) {
    for (let i = 0; i < n; i++) { const t = e.K.adds[i % 2 === 0 ? 0 : 1], g = api.spawn_summon(e, t); if (g) { g.minion = true; g.noTithe = true; } }
  }
  function spill(e) { // each broken phase sheds the supplies for the next one
    const primary = { ripper: 'ammo', scattergun: 'shells', vulcan: 'belt', railgun: 'slugs' }[G.weapons.primary] || 'ammo';
    for (const t of ['medkit', primary, 'ammo', G.weapons.secondary === 'nova' ? 'cells' : 'rockets']) api.toss_near(t, e.x, e.z, 2.6, 5);
  }
  function phase_break(e) {
    stop(e); e.phase++; e.breakT = 1.5; e.stagT = 0; e.poise = 0; clear_hazards(); api.clear_shots();
    audio.play(api.boss_roar(e), 1, e.phase === 3 ? 0.78 : 0.95); audio.play('explosion', 0.8, 0.6);
    G.shake = Math.max(G.shake, 0.8); G.slowmo = Math.max(G.slowmo, 0.4); G.flashT = Math.max(G.flashT, 0.12);
    vfx.ring(e.x, e.z, 1, 12, 0.7, e.K.hex); vfx.burst(e.x, e.y + e.height * 0.55, e.z, 40, { speed: 11, life: 0.8, up: 2, cols: [e.K.tint, [1, 0.95, 0.8]], size: 0.24, size1: 0.03 });
    api.popup_world(e.x, e.y + e.height * 0.8, e.z, e.phase === 3 ? 'ENRAGED' : 'PHASE II', 'red', 1.3, 36);
    api.say(e.phase === 3 ? e.title + ' IS ENRAGED' : e.title + ' CASTS OFF ITS SKIN', 'warn', 3000);
    spill(e);
  }
  function death_throes(e) {
    stop(e); e.hp = 1; e.deathT = 1.7; e.boomT = 0; e.stagT = 0; clear_hazards(); api.clear_shots();
    G.slowmo = Math.max(G.slowmo, 0.8); G.hitstop = Math.max(G.hitstop, 0.16);
    audio.play(api.boss_roar(e), 1, 0.6);
    for (const o of G.enemies) if (o.alive && o.minion) { o.noCredit = true; api.kill_enemy(o, 0, 0, { type: 'explosion' }); }
  }

  // ---------------------------------------------------------------- attack helpers
  const aim = (e) => Math.atan2(G.player.z - e.z, G.player.x - e.x);
  function shot(e, a, y, speed, dmg, scale, o = {}) {
    const d = Math.max(3, Math.hypot(G.player.x - e.x, G.player.z - e.z)), off = o.off ?? 1.3;
    const vy = o.flat ? 0 : clamp((G.player.y + 1.1 - y) / d, -0.6, 0.5), l = Math.hypot(1, vy);
    G._edm = e.dmgMul || 1;
    api.spawn_fireball(e.x + Math.cos(a) * off, y, e.z + Math.sin(a) * off, Math.cos(a) / l, vy / l, Math.sin(a) / l, speed, dmg, scale);
    const p = G.projectiles[G.projectiles.length - 1]; p.shard = true; p.tint = e.K.tint; p.mat.color.setHex(e.K.hex); p.mat.map = orbTex;
    G._edm = 1; return p;
  }
  function tell(e, vol = 0.6, pitch = 1.2) {
    api.set_enemy_frame(e, 'attack'); e.sqV += 6; e.pose = 'attack';
    vfx.flash(e.x, e.y + e.height * 0.72, e.z, 3.2, e.K.hex, 0.22); api.sfx_at(api.boss_roar(e), e.x, e.z, vol, pitch);
  }
  const rest = (e) => { e.pose = null; };
  const near = (e) => Math.hypot(G.player.x - e.x, G.player.z - e.z);
  function free_spot(e, dMin, dMax) {
    const P = G.player;
    for (let i = 0; i < 40; i++) {
      const a = rand(0, TAU), d = rand(dMin, dMax), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
      if (e.home && !in_rect(e.home, x, z, e.radius + 0.4)) continue;
      if (api.enemy_standable(x, z, e.radius) && G.world.los(P.x, P.z, x, z)) return { x, z };
    }
    return null;
  }

  const ATTACKS = {
    *volley(e) {
      tell(e); yield 0.5;
      for (let k = 0; k <= e.phase; k++) {
        const n = 4 + e.phase, base = aim(e);
        for (let i = 0; i < n; i++) shot(e, base + (i - (n - 1) / 2 + (k % 2 ? 0.5 : 0)) * 0.17, e.y + e.height * 0.55, 16 + e.phase, 15, 1.2);
        api.sfx_at('imp_fire', e.x, e.z, 1, 0.6); e.sqV -= 5; yield 0.36;
      }
      rest(e);
    },
    *slam(e) {
      const r = 4.4; tell(e, 0.5, 0.9); e.moveMul = 1.5;
      for (let t = 0; t < 1.1 && near(e) > 3.6; t += 1 / 60) yield 0; // walk you down first
      e.moveMul = 0; meteor(e.x, e.z, 0.62, r, 24, { hex: e.K.hex, tint: e.K.tint }); yield 0.62;
      e.sqV += 12; api.sfx_at('slam', e.x, e.z, 1.1, 0.9); G.shake = Math.max(G.shake, 0.6); vfx.decal('crack', e.x, e.z, 5.5, 0.03);
      for (let k = 0; k < e.phase; k++) api.spawn_shockwave(e.x, e.z, e.y, 18, k * 0.5);
      if (e.aspect === 'molten') for (let k = 0; k < 6; k++) zone(e.x + Math.cos(k / 6 * TAU) * 4, e.z + Math.sin(k / 6 * TAU) * 4);
      yield 0.5; rest(e); e.moveMul = 1;
    },
    *charge(e) {
      const reps = e.phase === 3 ? 3 : e.phase === 2 ? 2 : 1;
      for (let k = 0; k < reps; k++) {
        tell(e, 0.7, 0.75); e.moveMul = 0; let a = aim(e);
        for (let t = 0; t < (k ? 0.42 : 0.62); t += 1 / 60) { // a line on the floor shows where it is going
          if (t < 0.36) a = aim(e);
          const y = e.y + 0.12; for (const s of [-0.9, 0.9]) beams.add(e.x - Math.sin(a) * s, y, e.z + Math.cos(a) * s, e.x + Math.cos(a) * 24 - Math.sin(a) * s, y, e.z + Math.sin(a) * 24 + Math.cos(a) * s, 0xff3020, 0.03, 0.01, 1.2);
          yield 0;
        }
        let hit = false, crash = false;
        api.sfx_at('dash', e.x, e.z, 1, 0.5);
        for (let t = 0; t < 1.15 && !crash; t += 1 / 60) {
          const sp = 27 / 60, nx = e.x + Math.cos(a) * sp, nz = e.z + Math.sin(a) * sp;
          const [rx, rz] = G.world.resolve_circle(nx, nz, e.radius);
          crash = Math.hypot(rx - nx, rz - nz) > sp * 0.5; e.x = rx; e.z = rz; e.moveSpeed = 20;
          if (Math.random() < 0.6) vfx.puff(e.x, 0.3, e.z, 1, { speed: 1.4, life: 0.6, size: 0.7, size1: 2, up: 0.6, alpha: 0.4 });
          if (Math.floor(t * 60) % 9 === 0 && (e.phase === 3 || e.aspect === 'molten')) zone(e.x, e.z, 1.4, 4);
          if (!hit && near(e) < e.radius + 1.3 && G.player.y < e.y + 2.6) { hit = true; const vx = G.player.vx, was = G.player.hp; api.damage_player(26, e.x, e.z, false); if (G.player.hp < was) { G.player.vx = vx + Math.cos(a) * 16; G.player.vz += Math.sin(a) * 16; G.player.vy = 6; G.player.onGround = false; } }
          yield 0;
        }
        if (crash) { // baiting it into a wall is worth it
          api.sfx_at('slam', e.x, e.z, 1.2, 0.8); G.shake = Math.max(G.shake, 0.7); e.sqV += 14; vfx.debris(e.x, e.y + 1.5, e.z, 16, [[0.4, 0.34, 0.3], [0.24, 0.2, 0.18]], 9, { life: 1, size: 0.18 });
          e.poise += e.poiseMax * 0.3; e.poiseT = 3; api.popup_world(e.x, e.y + e.height * 0.8, e.z, 'CRASH', 'gold', 0.8, 24);
          if (e.poise >= e.poiseMax) { e.staggerNow = true; return; }
        }
        yield crash ? 0.45 : 0.2;
      }
      rest(e); e.moveMul = 1;
    },
    *meteors(e) {
      tell(e, 0.8, 0.85); e.moveMul = 0.4; const P = G.player, n = 7 + e.phase * 4, o = { hex: e.K.hex, tint: e.K.tint, pool: e.aspect === 'molten' };
      for (let i = 0; i < n; i++) {
        // every third one leads you, the rest fence you in
        const lead = i % 3 === 0, a = rand(0, TAU), d = lead ? 0 : rand(2.5, 9);
        meteor(P.x + (lead ? P.vx * 0.55 : Math.cos(a) * d), P.z + (lead ? P.vz * 0.55 : Math.sin(a) * d), 1.05, 2.1, 19, o); yield 0.13;
      }
      yield 0.5; rest(e); e.moveMul = 1;
    },
    *spiral(e) {
      tell(e, 0.9, 0.7); e.moveMul = 0; yield 0.6;
      const dir = Math.random() < 0.5 ? 1 : -1, arms = e.phase === 3 ? 3 : 2; let a = aim(e) + 1;
      for (let k = 0; k < 30; k++) {
        for (let i = 0; i < arms; i++) shot(e, a + i / arms * TAU, e.y < 1 ? 1.05 : 1.1, 9.5, 13, 0.95, { flat: true });
        a += dir * 0.19; if (k % 3 === 0) api.sfx_at('imp_fire', e.x, e.z, 0.6, 1.1); yield 0.095;
      }
      rest(e); e.moveMul = 1; yield 0.3;
    },
    *leap(e) {
      for (let k = 0, n = e.phase === 1 ? 1 : e.phase; k < n; k++) {
        tell(e, 0.6, 1.1); yield k ? 0.18 : 0.45;
        api.begin_leap(e); while (e.leapT > 0) yield 0;
        if (e.aspect === 'molten') zone(e.x, e.z, 2.6, 5);
        yield 0.22;
      }
      rest(e); yield 0.35;
    },
    *shards(e) {
      tell(e); yield 0.45;
      for (let k = 0; k < 1 + e.phase; k++) {
        const base = aim(e), low = k % 2 === 0; // low fans are jumped, high fans are ducked by standing still in the gaps
        for (let i = -4; i <= 4; i++) shot(e, base + (i + (low ? 0 : 0.5)) * 0.15, e.y + (low ? 0.55 : 1.5), 18, 13, 0.85, { flat: low, off: 1.5 });
        api.sfx_at('imp_fire', e.x, e.z, 1, 0.8); yield 0.42;
      }
      rest(e);
    },
    *quake(e) {
      e.moveMul = 0;
      for (let k = 0; k < 1 + e.phase; k++) {
        tell(e, 0.4, 1.4); yield 0.4; e.sqV += 11; api.sfx_at('slam', e.x, e.z, 1, 1); G.shake = Math.max(G.shake, 0.45); vfx.decal('crack', e.x, e.z, 4.5, 0.03);
        G._edm = e.dmgMul || 1; api.spawn_shockwave(e.x, e.z, e.y, 20); G._edm = 1; yield 0.26;
      }
      rest(e); e.moveMul = 1; yield 0.3;
    },
    *cage(e) { // a ring of bone around you with two ways out, then the centre drops
      tell(e, 0.8, 1); const P = G.player, cx = P.x, cz = P.z, gap = Math.floor(rand(0, 10)), o = { hex: e.K.hex, tint: e.K.tint, pool: e.aspect === 'molten' };
      for (let i = 0; i < 10; i++) if (i !== gap && i !== (gap + 5) % 10) meteor(cx + Math.cos(i / 10 * TAU) * 5, cz + Math.sin(i / 10 * TAU) * 5, 0.95, 1.9, 18, o);
      yield 0.35; meteor(cx, cz, 1.05, 3.4, 22, o); yield 0.9; rest(e);
    },
    *ossuary(e) {
      tell(e, 1, 0.7); e.moveMul = 0; yield 0.6; let g = aim(e);
      for (let k = 0; k < 5; k++) { // closed rings with one doorway that turns
        for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, d = Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))); if (d > 0.4) shot(e, a, e.y + 1.05, 10.5, 14, 0.9, { flat: true }); }
        g += rand(0.45, 0.8) * (Math.random() < 0.5 ? 1 : -1); api.sfx_at('slam', e.x, e.z, 0.7, 1.5); e.sqV += 6; yield 0.62;
      }
      rest(e); e.moveMul = 1;
    },
    *orbs(e) {
      tell(e, 0.6, 1.3); yield 0.45;
      for (let k = 0; k < 1 + e.phase; k++) {
        const n = 14 + e.phase * 2; for (let i = 0; i < n; i++) shot(e, (i + (k % 2) / 2) / n * TAU, 1.1, 10, 13, 1, { flat: true });
        api.sfx_at('nova', e.x, e.z, 0.35, 1.4); vfx.ring(e.x, e.z, 0.5, 4, 0.3, e.K.hex, { y: 1.1 }); yield 0.5;
      }
      rest(e);
    },
    *bolts(e) {
      for (let k = 0; k < 2 + e.phase; k++) {
        tell(e, 0.25, 1.6); yield 0.24; const P = G.player, d = near(e), t = d / 27, y = e.y + e.height * 0.5;
        const a = Math.atan2(P.z + P.vz * t * 0.7 - e.z, P.x + P.vx * t * 0.7 - e.x);
        for (const off of e.phase === 3 ? [-0.12, 0, 0.12] : [0]) shot(e, a + off, y, 27, 16, 1.05);
        api.sfx_at('rail', e.x, e.z, 0.4, 1.5); yield 0.14;
      }
      rest(e);
    },
    *blink(e) {
      for (let k = 0; k < e.phase; k++) {
        const s = free_spot(e, 5, 12); if (!s) return;
        vfx.ring(s.x, s.z, 3, 0.4, 0.35, e.K.hex); vfx.flash(e.x, e.y + 2, e.z, 5, e.K.hex, 0.2); yield 0.32;
        vfx.streak(e.x, e.y + 2, e.z, s.x - e.x, 0, s.z - e.z, e.K.tint, { len: Math.hypot(s.x - e.x, s.z - e.z), life: 0.22, n: 5, speed: 0, spread: 0.15 });
        e.x = s.x; e.z = s.z; api.sfx_at('dash', e.x, e.z, 1, 0.7); tell(e, 0.3, 1.7);
        for (let i = 0; i < 12; i++) shot(e, i / 12 * TAU, 1.1, 11, 12, 0.9, { flat: true });
        yield 0.42;
      }
      rest(e);
    },
    *lance(e) { // a beam that sweeps across you at waist height: outrun it, dash through it or get above it
      tell(e, 0.9, 0.8); e.moveMul = 0; const side = Math.random() < 0.5 ? 1 : -1, sweeps = e.phase === 3 ? 2 : 1;
      for (let s = 0; s < sweeps; s++) {
        const dir = s % 2 ? -side : side; let a = aim(e) - dir * 0.95;
        for (let t = 0; t < 0.75; t += 1 / 60) { draw_lance(e, a, false); yield 0; }
        audio.play('nova', 0.8, 0.7); let cd = 0;
        for (let t = 0; t < 1.7; t += 1 / 60) {
          a += dir * 1.15 / 60; cd -= 1 / 60; const len = draw_lance(e, a, true), P = G.player, dx = P.x - e.x, dz = P.z - e.z, f = dx * Math.cos(a) + dz * Math.sin(a), side_d = Math.abs(-dx * Math.sin(a) + dz * Math.cos(a));
          if (cd <= 0 && f > 0 && f < len + 0.4 && side_d < 0.75 && P.y < 1.05) { const was = P.hp; api.damage_player(21, e.x, e.z, false); if (P.hp < was) cd = 0.6; }
          if (G.state !== 'playing') return; yield 0;
        }
      }
      rest(e); e.moveMul = 1; yield 0.3;
    },
  };
  function draw_lance(e, a, hot) {
    const y = 1.05, cx = Math.cos(a), cz = Math.sin(a), len = G.world.raycast(e.x, e.z, cx, cz, 60), ex = e.x + cx * len, ez = e.z + cz * len, y0 = e.y + e.height * 0.5;
    if (!hot) { beams.add(e.x, y, e.z, ex, y, ez, 0xff4080, 0.03, 0.01, 1); return len; }
    beams.add(e.x, y, e.z, ex, y, ez, e.K.hex, 0.03, 0.16, 2); beams.add(e.x, y, e.z, ex, y, ez, 0xffffff, 0.03, 0.05, 2); beams.add(e.x, y0, e.z, e.x + cx, y, e.z + cz, 0xffffff, 0.03, 0.08, 2);
    for (let i = 0; i < 3; i++) { const q = Math.random() * len; vfx.flash(e.x + cx * q, y, e.z + cz * q, 1.4, e.K.hex, 0.09); }
    vfx.sparks(ex, y, ez, -cx, 0.6, -cz, e.K.tint, 2);
    return len;
  }

  // the doors are shut, so the arena must never leave you with nothing to shoot
  function resupply(e, dt) {
    e.supplyT = (e.supplyT ?? 3) - dt; if (e.supplyT > 0) return;
    e.supplyT = 5;
    const P = G.player, A = G.ammo, inside = (types) => G.pickups.some((p) => !p.taken && types.includes(p.type) && (!e.home || in_rect(e.home, p.x, p.z)));
    const own = G.weapons.owned, left = A.ripper / 90 + (own.scattergun ? A.shells / 20 : 0) + (own.vulcan ? A.vulcan / 160 : 0) + (own.railgun ? A.slugs / 9 : 0);
    if (left < 0.6 && !inside(['ammo'])) { api.toss_near('ammo', P.x, P.z, 3, 6); api.say('THE HALL SPITS OUT AMMO — GRAB IT', 'good', 2200); }
    if (P.hp < 35 && !inside(['medkit']) && (e.medT || 0) < G.time) { e.medT = G.time + 16; api.toss_near('medkit', P.x, P.z, 4, 8); }
  }

  // ---------------------------------------------------------------- per tick
  function update(e, dt) {
    const P = G.player, W = G.world;
    e.animT += dt; if (e.guard > 0) e.guard -= dt;
    if (G.state !== 'playing') return;
    const pulse = e.phase === 3 ? 9 : 5;
    if (e.glowMat) { e.glowMat.color.setHex(e.stagT > 0 ? 0xffe070 : e.K.hex); e.glowMat.opacity = (e.stagT > 0 ? 0.7 : 0.3 + e.phase * 0.12) + Math.sin(G.time * pulse) * 0.1; }
    if (e.introT > 0) {
      const was = e.introT; e.introT -= dt; const k = clamp(1 - e.introT / e.introMax, 0, 1);
      e.rise = clamp(k * 1.5, 0.02, 1); G.shake = Math.max(G.shake, 0.22 + 0.3 * k);
      vfx.puff(e.x + rand(-1.6, 1.6), 0.3, e.z + rand(-1.6, 1.6), 1, { speed: 2, life: 0.9, size: 0.8, size1: 2.6, up: 1.8, alpha: 0.35 });
      if (Math.random() < 0.5) vfx.embers(e.x + rand(-1.5, 1.5), 0.3, e.z + rand(-1.5, 1.5), 3, e.K.tint, { speed: 5, life: 0.8, up: 5 });
      const roarAt = e.introMax * 0.38;
      if (was > roarAt && e.introT <= roarAt) { audio.play(api.boss_roar(e), 1, 0.85); api.set_enemy_frame(e, 'attack'); vfx.ring(e.x, e.z, 1, 14, 0.8, e.K.hex); G.shake = Math.max(G.shake, 0.9); G.flashT = Math.max(G.flashT, 0.1); e.sqV += 9; }
      if (e.introT <= 0) { e.rise = 1; intro_card(null); if (e.asp.adds) summon(e, e.asp.adds); }
      return;
    }
    if (e.deathT > 0) {
      e.deathT -= dt; e.boomT -= dt; e.sq = Math.sin(e.deathT * 60) * 0.05; G.shake = Math.max(G.shake, 0.4);
      if (e.boomT <= 0) { e.boomT = 0.16; const a = rand(0, TAU), y = e.y + rand(0.8, e.height); api.spawn_explosion(e.x + Math.cos(a) * 1.3, y, e.z + Math.sin(a) * 1.3, rand(0.5, 1)); vfx.embers(e.x, y, e.z, 10, e.K.tint, { speed: 9, life: 0.7, up: 2 }); api.sfx_at('explosion', e.x, e.z, 0.7, rand(0.9, 1.4)); e.flash = 0.1; }
      if (e.deathT <= 0) { e.poise = 0; api.kill_enemy(e, 0, 0, { type: 'explosion' }); on_dead(e); }
      return;
    }
    if (e.breakT > 0) {
      e.breakT -= dt; api.set_enemy_frame(e, 'attack'); e.flash = Math.max(e.flash, 0.04);
      if (e.breakT <= 0) { api.spawn_shockwave(e.x, e.z, W.floor_at(e.x, e.z), 20); api.sfx_at('slam', e.x, e.z, 1, 0.8); summon(e, 1 + e.phase + (e.asp.adds || 0)); e.gap = 0.5; }
      return;
    }
    resupply(e, dt);
    if (e.staggerNow) { e.staggerNow = false; stagger(e); }
    if (e.stagT > 0) {
      e.stagT -= dt; e.poise = e.poiseMax * clamp(e.stagT / STAGGER.time, 0, 1); api.set_enemy_frame(e, 'walkA'); e.moveSpeed = 0; e.sq = 0.1 + Math.sin(G.time * 9) * 0.02; e.sqV = 0;
      if (e.def.fly) e.y += (W.floor_at(e.x, e.z) + 0.1 - e.y) * Math.min(1, dt * 7);
      if (Math.random() < dt * 20) vfx.sparks(e.x + rand(-1, 1), e.y + e.height * 0.8, e.z + rand(-1, 1), 0, 1, 0, [1, 0.9, 0.4], 2);
      if (e.stagT <= 0) { e.poise = 0; e.gap = 0.35; audio.play(api.boss_roar(e), 0.6, 1.1); }
      return;
    }
    if (e.poiseT > 0) e.poiseT -= dt; else e.poise = Math.max(0, e.poise - e.poiseMax * 0.12 * dt);

    // run the current attack, or walk and pick the next one
    if (e.leapT > 0) api.update_leap(e, dt);
    else if (!e.def.fly) api.update_enemy_ground(e, dt);
    if (e.run) {
      e.waitT -= dt;
      for (let n = 0; n < 4 && e.run && e.waitT <= 1e-6; n++) { const r = e.run.next(); if (r.done) { e.run = null; e.pose = null; e.gap = [1.15, 0.85, 0.6][e.phase - 1] * (e.asp.cd || 1) * G.diff.cd; } else if (!(r.value > 0)) { e.waitT = 0; break; } else e.waitT += r.value; }
      if (G.state !== 'playing' || !e.alive || e.deathT > 0) return;
    } else {
      e.gap -= dt;
      if (e.gap <= 0) {
        let pool = e.K.moves[e.phase - 1].filter((m) => m !== e.last);
        if (near(e) < 5 && pool.includes('slam')) pool = pool.concat('slam', 'slam'); // hugging it is answered
        e.last = pool[Math.floor(Math.random() * pool.length)]; e.moveMul = 1; e.waitT = 0; e.run = ATTACKS[e.last](e);
      }
    }
    if (e.leapT > 0) return;
    const m = e.moveMul ?? 1, dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1;
    e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = rand(1.2, 2.8); }
    if (m > 0) {
      const want = m > 1 ? 1 : d > e.K.keep ? 1 : d < e.K.keep * 0.45 ? -0.6 : 0, side = m > 1 ? 0 : 0.7;
      let mx = dx / d * want - dz / d * e.strafe * side, mz = dz / d * want + dx / d * e.strafe * side; const l = Math.hypot(mx, mz) || 1;
      const sp = e.K.speed * (e.asp.speed || 1) * G.diff.speed * m * (1 + (e.phase - 1) * 0.1) * dt; mx = mx / l * sp; mz = mz / l * sp;
      const ok = (x, z) => (!e.home || in_rect(e.home, x, z, e.radius * 0.6)) && (e.def.fly ? !W.is_solid_at(x, z) : api.enemy_standable(x, z, e.radius));
      if (!ok(e.x + mx, e.z + mz)) { if (ok(e.x + mx, e.z)) mz = 0; else if (ok(e.x, e.z + mz)) mx = 0; else { mx = mz = 0; } e.strafeT -= dt * 6; }
      const [rx, rz] = W.resolve_circle(e.x + mx, e.z + mz, e.radius); e.moveSpeed = Math.hypot(rx - e.x, rz - e.z) / dt; e.x = rx; e.z = rz;
    } else e.moveSpeed = 0;
    if (e.def.fly) { const ty = W.floor_at(e.x, e.z) + (e.pose ? 0.7 : 1.1) + Math.sin(e.animT * 2) * 0.22; e.y += (ty - e.y) * Math.min(1, dt * 4); }
    api.set_enemy_frame(e, e.pose === 'attack' ? 'attack' : e.moveSpeed > 0.6 && Math.floor(e.animT * 6) % 2 ? 'walkB' : 'walkA');
  }

  function on_dead(e) {
    if (G.keeper === e) G.keeper = null;
    clear_hazards();
    if (G.mode !== 'campaign') return;
    unseal(); audio.set_track(G.level.music);
    api.gate_open(e);
  }
  function tick(dt) {
    if (arena) { arena.mat.uniforms.t.value += dt; arena.mat.uniforms.k.value = Math.min(1.1, arena.mat.uniforms.k.value + dt * 1.6); }
    update_hazards(dt);
  }

  return { plan, raise, start_fight, take, rip, update, tick, clear, meteor, zone, in_rect, KEEPERS, ASPECTS, meteors, get sealed() { return !!arena; } };
}
