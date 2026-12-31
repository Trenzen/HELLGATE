// Gatekeepers. Every campaign sector ends in one: pay the tithe, walk into the gate arena, the doors seal and it rises.
// A keeper fights in three phases that cannot be skipped, telegraphs everything, and can be STAGGERED:
// fill its poise bar, then hit it hard or RIP it while it is down.
// Attacks are generators: `yield 0.4` waits 0.4 s, `yield 0` waits one tick.
import * as THREE from 'three';
import { CELL } from './levels.js';
import { LAST_WORDS, KEEPER_LORE } from './lore.js';
import { mulberry32, hash_str } from './rng.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rand = (a, b) => a + Math.random() * (b - a);

const PHASE_AT = [1, 0.66, 0.33];
// each stagger is harder won than the last (grow), and shorter
const STAGGER = { time: 2.3, share: 0.15, grow: 1.4, dmg: 1.5, ripShare: 0.07 };
const HARD = { base: 1.8, step: 0.27, gap: [0.72, 0.44, 0.24], hand: [0, 3.6, 2.4], lead: [0.25, 0.7, 0.9] }; // the numbers that decide how hard a keeper is

// sig: what each keeper does to the room itself, all fight long
const KEEPERS = {
  tyrant: { hp: 1450, speed: 6.2, keep: 9, epithet: ['CINDER KING', 'FURNACE LORD', 'ASHEN CROWN', 'PYRE OF NAMES'], tint: [1, 0.55, 0.25], hex: 0xff7a30, adds: ['imp', 'grunt'], sig: 'furnace', rule: 'THE FLOOR IS ITS FURNACE — READ THE GLOW, STAND IN THE DARK',
    moves: [['volley', 'slam', 'charge'], ['volley', 'charge', 'meteors', 'slam'], ['spiral', 'charge', 'meteors', 'volley', 'slam']] },
  warden: { hp: 1250, speed: 7, keep: 7, epithet: ['LAST GRAVE', 'BONE BELL', 'KEEPER OF RIBS', 'MARROW SAINT'], tint: [0.5, 0.85, 1], hex: 0x7fe0ff, adds: ['hound', 'grunt'], sig: 'graves', rule: 'ITS TOMBS MEND IT — BREAK THEM FIRST',
    moves: [['leap', 'shards', 'quake'], ['leap', 'cage', 'shards', 'quake'], ['leap', 'ossuary', 'cage', 'quake', 'shards']] },
  seraph: { hp: 1300, speed: 8, keep: 11, epithet: ['HOLLOW CHOIR', 'EYE BELOW', 'NINTH WING', 'UNLIT STAR'], tint: [0.8, 0.45, 1], hex: 0xb060ff, adds: ['wisp', 'imp'], sig: 'eyes', rule: 'NOTHING HURTS IT WHILE ITS EYES ARE OPEN',
    moves: [['orbs', 'bolts', 'lance'], ['orbs', 'lance', 'blink', 'bolts', 'meteors'], ['lance', 'spiral', 'blink', 'orbs', 'meteors']] },
  matron: { hp: 1350, speed: 6.6, keep: 8, epithet: ['MOTHER OF TEETH', 'WET NURSE OF HELL', 'SWOLLEN SAINT', 'FULL CRADLE'], tint: [0.65, 1, 0.25], hex: 0x9cf030, adds: ['hound', 'hound'], sig: 'brood', rule: 'BURST THE EGGS BEFORE THEY HATCH',
    moves: [['spit', 'swarm', 'burrow'], ['spit', 'burrow', 'swarm', 'quake'], ['burrow', 'swarm', 'spit', 'spiral', 'quake']] },
  judge: { hp: 1300, speed: 4.6, keep: 4.5, epithet: ['WEIGHER OF SINS', 'LAST VERDICT', 'HANGING HAND', 'IRON MERCY'], tint: [1, 0.3, 0.2], hex: 0xff4a2a, adds: ['grunt', 'grunt'], sig: 'shield', rule: 'ITS SHIELD FACES YOU — GET BEHIND IT, OR BLOW IT UP',
    moves: [['hook', 'guillotine', 'slam'], ['hook', 'verdict', 'guillotine', 'charge'], ['verdict', 'hook', 'guillotine', 'charge', 'volley']] },
};
const INTRO = { first: 6.2, again: 1.7, card: 2.9 }; // seconds; card: how long before the end the name lands
const ASPECTS = {
  molten: { name: 'MOLTEN', text: 'ITS BLOWS LEAVE THE FLOOR BURNING' },
  brood: { name: 'BROODING', text: 'IT NEVER FIGHTS ALONE', adds: 2 },
  swift: { name: 'SWIFT', text: 'IT DOES NOT REST', hp: 0.86, cd: 0.72, speed: 1.2 },
  iron: { name: 'IRONBOUND', text: 'IT IS SLOW TO FALTER', hp: 1.12, poise: 1.4 },
};
const A = ['VOR', 'MAL', 'KHAR', 'GOR', 'ZUL', 'BEL', 'THAR', 'NEM', 'ORM', 'SAR'], B = ['GATH', 'AKH', 'OTH', 'MOR', 'RAZ', 'UUK', 'ETH', 'DRIN', 'VAL', 'IGOR'];

export function create_bosses(api) {
  const { ribs, G, vfx, particles, beams, audio, textures, fxGroup, dom, PLAYER } = api;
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
    meteors.push({ quiet: o.quiet, x, z, t: 0, delay, r, dmg, hex, pool: o.pool, tint: o.tint || [1, 0.6, 0.25], a: disc(ringTex, hex, x, z, r, 0.07), b: disc(textures.glow.white, hex, x, z, r * 0.2, 0.06) });
  }
  function zone(x, z, r = 1.7, life = 5, dps = 13, hex = 0xff6a1a, arm = 0, o = {}) {
    if (G.world.is_solid_at(x, z)) return;
    if (zones.length > 110) { const i = zones.findIndex((q) => !q.stay); if (i >= 0) drop(zones.splice(i, 1)[0].a); }
    zones.push({ safe: o.safe, stay: o.stay, arm, armMax: arm, x, z, r, t: life, max: life, dps, hex, tick: 0, a: disc(textures.glow.white, hex, x, z, r * 1.35, 0.06) });
  }
  const power = () => (G.keeper && G.keeper.dmgMul) || 1;
  function update_hazards(dt) {
    const P = G.player;
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i]; m.t += dt;
      const k = clamp(m.t / m.delay, 0, 1);
      m.a.mat.opacity = 0.35 + 0.5 * k + (k > 0.7 ? Math.sin(m.t * 50) * 0.15 : 0); m.a.m.rotation.y += dt * 1.6;
      m.b.mat.opacity = 0.55 * k; const s = m.r * (0.2 + 1.1 * k); m.b.m.scale.set(s, 1, s);
      const fy = G.world.floor_at(m.x, m.z);
      if (k > 0.72) { const y = fy + (1 - (k - 0.72) / 0.28) * (G.world.ceil_at(m.x, m.z) - fy); vfx.streak(m.x, y + 1.6, m.z, 0, -1, 0, m.tint, { len: 2.4, life: 0.07, n: 1, speed: 0, spread: 0.04 }); vfx.flash(m.x, y, m.z, 1.5, m.hex, 0.06); }
      if (m.t < m.delay) continue;
      drop(m.a); drop(m.b); meteors.splice(i, 1);
      api.spawn_explosion(m.x, fy + 0.5, m.z, m.r * 0.42);
      vfx.ring(m.x, m.z, 0.3, m.r * 1.2, 0.3, m.hex); vfx.embers(m.x, fy + 0.4, m.z, 10, m.tint, { speed: 7, life: 0.5, up: 3 });
      vfx.debris(m.x, fy + 0.3, m.z, 5, [[0.35, 0.28, 0.24], [0.2, 0.16, 0.15]], 6, { life: 0.8, size: 0.13 });
      vfx.decal('scorch', m.x, m.z, m.r * 1.3, 0.03);
      if (!m.quiet) api.sfx_at('explosion', m.x, m.z, 0.5, 1.25);
      const d = Math.hypot(P.x - m.x, P.z - m.z); G.shake = Math.max(G.shake, clamp(0.5 - d / 30, 0, 0.4));
      if (d < m.r + 0.3 && P.y < fy + 1.7) api.damage_player(m.dmg * power(), m.x, m.z, false);
      if (m.pool) zone(m.x, m.z, m.r * 0.75, 4.5, 13, m.pool === true ? undefined : m.pool);
      if (G.state !== 'playing') return;
    }
    for (let i = zones.length - 1; i >= 0; i--) {
      const q = zones[i];
      if (q.arm > 0) { // a warning: it brightens, then it burns
        q.arm -= dt; q.a.mat.opacity = 0.1 + 0.28 * (1 - q.arm / q.armMax) + (q.arm < 0.35 ? Math.sin(G.time * 50) * 0.12 : 0); if (q.arm <= 0) vfx.embers(q.x, G.world.floor_at(q.x, q.z) + 0.2, q.z, 5, [1, 0.6, 0.2], { speed: 4, life: 0.5, up: 5 }); continue;
      }
      q.t -= dt; q.tick -= dt; if (q.stay) q.t = q.max - 1;
      if (q.t <= 0) { drop(q.a); zones.splice(i, 1); continue; }
      const k = Math.min(1, q.t / 0.8, (q.max - q.t) / 0.25 + 0.2);
      q.a.mat.opacity = k * (0.6 + Math.sin(G.time * 13 + q.x) * 0.12);
      if (Math.random() < dt * 9) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * q.r; particles.spawn(q.x + Math.cos(a) * r, 0.15 + G.world.floor_at(q.x, q.z), q.z + Math.sin(a) * r, rand(-0.3, 0.3), rand(1.4, 3), rand(-0.3, 0.3), 0.5, 1, 0.5, 0.15, -1, 1); }
      if (q.tick <= 0 && !q.safe && P.onGround && Math.hypot(P.x - q.x, P.z - q.z) < q.r && Math.abs(P.y - G.world.floor_at(q.x, q.z)) < 0.5) { q.tick = 0.35; api.damage_player(q.dps * 0.35 * power(), q.x, q.z, false); if (G.state !== 'playing') return; }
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
          float e = smoothstep(0.9, 0.0, p.y); // it burns along the floor and thins out into the dark
          float o = (0.035 + 0.09 * smoothstep(0.2, 2.4, w) + 0.45 * e) * smoothstep(v.y - 0.05, v.y, k);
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
    let type = 'tyrant', asp = '', asp2 = '', name = ''; const seen = [];
    for (let i = 0; i <= index; i++) {
      // never one you met in the last three sectors; the Seraph waits at the bottom
      const pool = i === 6 ? ['seraph'] : (i < 2 ? ['tyrant', 'warden', 'matron'] : ['tyrant', 'warden', 'matron', 'judge', 'seraph']).filter((t) => !seen.slice(-3).includes(t) && !(i > 3 && t === 'seraph'));
      type = one(pool); seen.push(type);
      const left = Object.keys(ASPECTS).filter((a) => a !== asp && a !== asp2);
      asp = i === 0 ? '' : one(left); asp2 = i < 4 ? '' : one(left.filter((a) => a !== asp)); // from sector 5 they carry two
      name = one(A) + one(B) + ', THE ' + one(KEEPERS[type].epithet);
    }
    if (asp2) return { type, aspect: asp, aspect2: asp2, name };
    return { type, aspect: asp, name };
  }
  function raise(p, x, z, hpMul, o = {}) {
    const K = KEEPERS[p.type], S1 = ASPECTS[p.aspect] || {}, S2 = ASPECTS[p.aspect2] || {}, S = { name: S2.name ? S1.name + ' & ' + S2.name : S1.name, text: S2.text ? S1.text + '. ' + S2.text : S1.text, adds: (S1.adds || 0) + (S2.adds || 0) };
    for (const k of ['hp', 'cd', 'speed', 'poise']) S[k] = (S1[k] || 1) * (S2[k] || 1);
    const e = api.spawn_enemy(p.type, x, z, { aware: true, keeper: true, dmgMul: o.dmgMul, wave: o.wave });
    e.gk = true; e.K = K; e.aspect = p.aspect; e.has = (a) => p.aspect === a || p.aspect2 === a; e.lvl = o.lvl || 0; e.fightT = 0; e.sigT = 1.5; e.face = 0; e.combo = 0; e.asp = S; e.title = p.name;
    e.maxHp = e.hp = Math.round(K.hp * hpMul * (S.hp || 1));
    e.poiseMax = e.maxHp * STAGGER.share * (S.poise || 1); e.poise = 0; e.poiseT = 0; e.stagT = 0; e.breakT = 0; e.deathT = 0;
    e.introMax = e.introT = o.intro ?? 2.3; e.lore = KEEPER_LORE[p.type]; e.cine = !!o.cine; e.again = !!o.again; e.run = null; e.waitT = 0; e.last = ''; e.phase = 1; e.gap = 0.8;
    G.keeper = e; audio.set_track({ tyrant: 6, warden: 7, matron: 8, judge: 9, seraph: 10 }[p.type] ?? 6); audio.play('doom', 1);
    if (e.cine) audio.set_intensity(0);
    return e;
  }
  function intro_card(e) {
    dom.bossIntro.classList.toggle('on', !!e); if (!e) { dom.bossIntro.classList.remove('bars'); document.body.classList.remove('cine'); } else if (e.cine && !e.again) document.getElementById('whisper').classList.remove('on');
    if (!e) return;
    dom.biName.textContent = e.title; dom.biWas.textContent = e.home ? e.lore.was : ''; dom.biSub.textContent = e.def.label + (e.aspect ? ' · ' + e.asp.name + ' — ' + e.asp.text : '') + '\n' + e.K.rule;
  }
  const one = (a) => a[Math.floor(Math.random() * a.length)];
  // it talks. Not often, and never twice in a row
  function speak(e, line, hold) { if (!line || !e.home) return; e.spoke = G.time; api.whisper(e.title.split(',')[0], line, hold); audio.play('whisper', 0.9, 0.6); }
  // the tithe is paid and it knows you are coming
  function call() { const p = plan(G.levelIndex); setTimeout(() => { if (G.state === 'playing' && G.sector && G.sector.stage === 'summon') { api.whisper(p.name.split(',')[0], one(KEEPER_LORE[p.type].call), 4600); audio.play('whisper', 1, 0.6); audio.play('bell', 0.7, 0.6); G.world.dark = 1.4; } }, 1500); }
  const taunt = () => { const e = G.keeper; return e && e.home && e.lore ? { who: e.title.split(',')[0], line: one(e.lore.win) } : null; };
  function skip_intro() { const e = G.keeper; if (!e || !e.cine || !(e.introT > 0.6) || e.introMax - e.introT < 1.2) return false; e.introT = Math.min(e.introT, e.carded ? 0.4 : 1.6); return true; }
  // what the hall does while you wait for it: every keeper arrives its own way
  function herald_fx(e, t, dt) {
    const s = e.type, n = (e.fxN = e.fxN || 0), at = (a, d) => [e.x + Math.cos(a) * d, e.z + Math.sin(a) * d], every = (gap) => { if (t < n * gap) return false; e.fxN++; return true; };
    if (s === 'tyrant') { if (every(0.24)) { const d = 13 - (n % 12), a0 = n * 0.7; for (let i = 0; i < 6; i++) { const [x, z] = at(a0 + i / 6 * TAU, d); if (!G.world.is_solid_at(x, z)) { vfx.embers(x, 0.2, z, 5, [1, 0.55, 0.2], { speed: 3, life: 0.8, up: 7 }); vfx.flash(x, 0.6, z, 2.4, 0xff7a30, 0.22); } } if (n % 3 === 0) audio.play('furnace', 0.5, 0.7 + n * 0.02); } }
    else if (s === 'warden') { if (every(0.85)) { audio.play('bell', 1, 0.62); G.shake = Math.max(G.shake, 0.4); for (let i = 0; i < 5; i++) { const [x, z] = at(n * 0.6 + i / 5 * TAU, 6 + n * 1.5); if (!G.world.is_solid_at(x, z)) { vfx.debris(x, 0.2, z, 9, [[0.5, 0.5, 0.55], [0.75, 0.7, 0.55]], 7, { life: 0.9, size: 0.16 }); vfx.puff(x, 0.3, z, 3, { speed: 1.4, life: 1, size: 0.6, size1: 2, up: 1 }); } } } }
    else if (s === 'matron') { if (every(0.3)) { const [x, z] = at(rand(0, TAU), rand(1.5, 9)); if (!G.world.is_solid_at(x, z)) { vfx.blood(x, 0.4, z, 0, 0, 10); vfx.puff(x, 0.3, z, 2, { speed: 1, life: 1, size: 0.5, size1: 1.6, up: 0.8, cols: [[0.45, 0.7, 0.15]] }); } api.sfx_at('hatch', x, z, 0.8, rand(0.5, 1.2)); } }
    else if (s === 'judge') { if (every(0.42)) { const k = n % 6, a = Math.atan2(G.player.z - e.z, G.player.x - e.x) + (n % 2 ? 0.5 : -0.5), [x, z] = at(a, 14 - k * 2.2); if (!G.world.is_solid_at(x, z)) { const top = G.world.ceil_at(x, z); ribs.beam({ x, y: top, z }, { x, y: 1.6, z }, { hex: 0x9a5a48, w: 0.12, life: 2.4, bright: 0.5 }); vfx.sparks(x, 1.6, z, 0, 1, 0, [1, 0.5, 0.3], 6); } audio.play('hookchain', 0.7, 0.7 + k * 0.05); if (k === 5) audio.play('clang', 1, 0.5); } }
    else if (every(0.26)) { const a = rand(0, TAU), d = rand(4, 12), [x, z] = at(a, d), y = rand(1.6, 5); vfx.flash(x - 0.25, y, z, 0.8, 0xd090ff, 0.9); vfx.flash(x + 0.25, y, z, 0.8, 0xd090ff, 0.9); if (n % 4 === 0) audio.play('whisper', 0.8, rand(0.6, 1.3)); }
  }
  // the campaign fight: called when the paid-up player steps into the gate hall
  function start_fight() {
    const W = G.world, S = G.sector, p = plan(G.levelIndex), K = KEEPERS[p.type];
    S.stage = 'fight';
    seal(G.level.arena, K.hex);
    // it is measured against you: the sector, the difficulty, and what you are carrying
    const own = Object.values(G.weapons.owned).filter(Boolean).length, gilt = Object.keys(G.weapons.mods).filter((k) => G.weapons.mods[k]).length;
    const might = 1 + 0.06 * Math.max(0, own - 2) + 0.07 * gilt, i = G.levelIndex;
    const scars = G.diff.rise ? 0 : Math.min(5, Math.max(0, ((G.checkpoint && G.checkpoint.tries) || 0) - 2)); // from the third loss on, it still carries what you did to it
    const e = raise(p, W.exit.x, W.exit.z, (HARD.base + HARD.step * i) * might * (G.diff.keeper || 1) * (1 - 0.08 * scars), { dmgMul: (1.12 + 0.045 * i) * (1 - 0.05 * scars), lvl: i, cine: true, again: !!((G.checkpoint && G.checkpoint.tries) || 0), intro: (G.checkpoint && G.checkpoint.tries) ? INTRO.again : INTRO.first });
    e.home = G.level.arena; G.world.dark = e.introT - 1; e.look = 0.9;
    for (const o of G.enemies) if (o.alive && o !== e) { o.noCredit = true; api.kill_enemy(o, 0, 0, { type: 'explosion' }); } // it does not share
    // give the player room: the gate throws them back as it opens
    const P = G.player, dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1;
    if (d < 7) { P.vx = dx / d * 20; P.vz = dz / d * 20; P.vy = 5; P.onGround = false; }
    P.graceT = Math.max(P.graceT, e.introT);
    dom.bossIntro.classList.add('bars'); document.body.classList.add('cine'); for (const el of document.querySelectorAll('#banner.show')) el.classList.remove('show'); speak(e, one(e.again ? e.lore.again : e.lore.rise), e.again ? 2200 : (INTRO.first - INTRO.card) * 1000);
    audio.play('lockdown', 1, 0.7); audio.play('surge', 0.9, 0.7);
    G.slowmo = Math.max(G.slowmo, 0.5); G.shake = Math.max(G.shake, 0.7);
    if (scars) api.say(e.title + ' IS STILL BLEEDING FROM LAST TIME', 'warn', 4200);
    return e;
  }

  // ---------------------------------------------------------------- damage rules
  // every point of damage to a keeper goes through here. Returns what actually landed.
  function take(e, dmg, kind, crit) {
    if (e.introT > 0 || e.breakT > 0 || e.deathT > 0 || e.hidden || e.ordeal) { e.guard = 0.1; return 0; }
    if (e.stagT > 0) dmg *= STAGGER.dmg;
    else {
      const block = guard_of(e, kind); // tombs, eyes and shields
      if (block < 1) {
        e.guard = 0.1; e.blockN = (e.blockN || 0) + 1;
        if ((e.blockT || 0) < G.time) { e.blockT = G.time + 0.9; api.popup_world(e.x, e.y + e.height * 0.8, e.z, block > 0 ? 'GUARDED' : 'IMMUNE', 'red', 0.6, 20); api.sfx_at('clang', e.x, e.z, 0.6, rand(0.9, 1.1)); }
        if (block <= 0) return 0; dmg *= block;
      }
      e.poise += dmg * (crit ? 1.5 : kind === 'explosion' ? 1.35 : 1); e.poiseT = 2.2;
      if (e.poise >= e.poiseMax) stagger(e);
    }
    const floor = e.phase < 3 ? PHASE_AT[e.phase] * e.maxHp : 0;
    if (e.hp - dmg <= floor) { dmg = e.hp - floor; e.hp = floor; if (floor > 0) phase_break(e); else death_throes(e); } else e.hp -= dmg;
    return dmg;
  }
  const idols = (e, type) => G.enemies.filter((o) => o.alive && o.owner === e && o.type === type);
  function guard_of(e, kind) {
    const s = e.K.sig, P = G.player;
    if (s === 'graves') return Math.max(0.55, 1 - 0.15 * idols(e, 'tomb').length); // each one you break is worth something
    if (s === 'eyes') return idols(e, 'eye').length ? 0 : 1;
    if (s === 'shield' && kind !== 'explosion' && kind !== 'burn' && kind !== 'rip' && e.pose !== 'attack') { const a = Math.atan2(P.z - e.z, P.x - e.x) - e.face; return Math.cos(a) > 0.35 ? 0.12 : 1; }
    return 1;
  }
  function idol_at(e, type, x, z, hp) {
    const o = api.spawn_enemy(type, x, z, { plain: true, hpMul: hp }); o.owner = e; o.minion = true; o.noTithe = true; o.aware = true; o.spawnT = 0; o.rise0 = G.time; o.seat = 0; return o;
  }
  // one tick of a tomb, an eye or an egg
  function idol(o, dt) {
    const e = o.owner, P = G.player; o.animT += dt; o.moveSpeed = 0; api.set_enemy_frame(o, Math.floor(o.animT * (o.type === 'egg' ? 2 + o.age * 1.4 : 3)) % 2 ? 'walkB' : 'walkA');
    if (!e || !e.alive || e.deathT > 0 || G.state !== 'playing') return;
    if (o.type === 'tomb') { if (Math.floor(G.time * 30) % 2) ribs.beam({ x: o.x, y: o.y + 1.6, z: o.z }, { x: e.x, y: e.y + e.height * 0.5, z: e.z }, { hex: 0x6fd0ff, w: 0.07, w1: 0.05, life: 0.06, bright: 0.7 }); if (e.stagT <= 0 && e.breakT <= 0) e.hp = Math.min(e.hp + e.maxHp * 0.0022 * dt, PHASE_AT[e.phase - 1] * e.maxHp); }
    else if (o.type === 'eye') {
      const n = Math.max(1, idols(e, 'eye').length), a = o.seat + G.time * 0.9, r = 4.2 + Math.sin(G.time * 1.3 + o.seat) * 1.1, tx = e.x + Math.cos(a) * r, tz = e.z + Math.sin(a) * r, k = Math.min(1, dt * 5);
      if (!G.world.is_solid_at(tx, tz)) { o.x += (tx - o.x) * k; o.z += (tz - o.z) * k; } o.y = G.world.floor_at(o.x, o.z) + 1.7 + Math.sin(G.time * 2 + o.seat) * 0.5;
      if (e.stagT > 0 || e.breakT > 0) return;
      o.shotT = (o.shotT ?? rand(0.8, 2.4)) - dt; if (o.shotT < 0.35) api.set_enemy_frame(o, 'attack');
      if (o.shotT <= 0) { o.shotT = rand(1.5, 2.3) * (0.6 + 0.2 * n); shot({ x: o.x, z: o.z, dmgMul: e.dmgMul, K: e.K }, Math.atan2(P.z - o.z, P.x - o.x), o.y + 0.7, 19, 10, 0.8, { off: 0.6 }); api.sfx_at('imp_fire', o.x, o.z, 0.5, 1.7); }
    } else {
      o.age = (o.age || 0) + dt; if (o.age < 5.5) return;
      o.noCredit = true; vfx.blood(o.x, o.y + 0.8, o.z, 0, 0, 14); api.sfx_at('hatch', o.x, o.z, 0.9, 1); const g = api.spawn_enemy('hound', o.x, o.z, { aware: true, hpMul: 0.8, plain: true }); g.minion = g.noTithe = true; g.spawnT = 0.3; api.kill_enemy(o, 0, 0, { type: 'explosion' });
    }
  }
  function cells_of(e) { // the floor it can play with
    const W = G.world, R = e.home || { x: Math.floor((e.x - W.ox) / CELL) - 4, z: Math.floor((e.z - W.oz) / CELL) - 4, w: 9, h: 9 }, out = [];
    for (let z = R.z; z < R.z + R.h; z++) for (let x = R.x; x < R.x + R.w; x++) { const px = W.ox + (x + 0.5) * CELL, pz = W.oz + (z + 0.5) * CELL; if (!W.is_solid_at(px, pz) && !W.is_lava_cell(x, z)) out.push({ i: x - R.x, j: z - R.z, x: px, z: pz, w: R.w, h: R.h }); }
    return out;
  }
  // the thing it does to the room, over and over
  function signature(e, dt) {
    const s = e.K.sig, P = G.player; e.sigT -= dt;
    if (s === 'shield') { // it turns slower than you can run
      let d = aim(e) - e.face; d = Math.atan2(Math.sin(d), Math.cos(d)); const v = (1.5 + e.phase * 0.35) * dt; e.face += clamp(d, -v, v);
      if (e.pose !== 'attack' && e.stagT <= 0 && Math.floor(G.time * 60) % 2) { let p = null; for (let i = -3; i <= 3; i++) { const a = e.face + i * 0.34, q = { x: e.x + Math.cos(a) * 2, y: e.y + 1.7, z: e.z + Math.sin(a) * 2 }; if (p) { ribs.beam(p, q, { hex: 0xff6a3a, w: 0.55, w1: 0.5, life: 0.05, bright: 0.4 }); } p = q; } }
      return;
    }
    if (e.sigT > 0) return;
    if (s === 'furnace') {
      e.sigT = [11, 9, 7][e.phase - 1]; const cs = cells_of(e), k = (e.sigN = (e.sigN ?? (Math.random() * 4 | 0)) + 1) % 4, off = Math.random() * 3 | 0;
      const on = k === 0 ? (c) => (c.i + off) % 3 !== 0 : k === 1 ? (c) => (c.j + off) % 3 !== 0 : k === 2 ? (c) => (c.i + c.j + off) % 2 : (c) => Math.hypot(c.x - e.x, c.z - e.z) > 9;
      for (const c of cs) if (on(c)) zone(c.x, c.z, CELL * 0.5, 2 + e.phase * 0.4, 20, 0xff5a14, 1.7 - e.phase * 0.15);
      audio.play('furnace', 0.8, 1); if (e.sigN < 9) api.say('THE FLOOR HEATS', 'warn', 1200);
    } else if (s === 'graves') {
      if (idols(e, 'tomb').length) { e.sigT = 3; return; } e.sigT = 17 - e.phase * 2;
      for (let i = 0; i < e.phase; i++) { const q = free_spot(e, 6, 13); if (q) { const o = idol_at(e, 'tomb', q.x, q.z, 1 + 0.15 * e.lvl); vfx.debris(o.x, 0.4, o.z, 10, [[0.4, 0.4, 0.45], [0.7, 0.65, 0.5]], 7, { life: 0.8, size: 0.16 }); vfx.ring(o.x, o.z, 0.4, 3, 0.4, e.K.hex); } }
      audio.play('slam', 0.8, 0.6); api.say('TOMBS RISE — BREAK THEM', 'warn', 1800);
    } else if (s === 'eyes') {
      if (idols(e, 'eye').length) { e.sigT = 1; e.eyesUp = true; return; }
      if (e.eyesUp) { e.eyesUp = false; e.sigT = 20 - e.phase * 2; api.say('IT IS BLIND — HURT IT', 'good', 2000); audio.play('crit', 0.9, 0.7); e.poise += e.poiseMax * 0.3; if (e.poise >= e.poiseMax) e.staggerNow = true; return; }
      const n = 1 + e.phase; for (let i = 0; i < n; i++) { const o = idol_at(e, 'eye', e.x, e.z, 1 + 0.3 * e.lvl); o.seat = i / n * TAU; } e.sigT = 1; audio.play('seraph_roar', 0.5, 1.6); api.say('ITS EYES OPEN — SHOOT THEM OUT', 'warn', 1800);
    } else if (s === 'brood') {
      e.sigT = 12 - e.phase * 1.5; if (idols(e, 'egg').length > 5) return;
      for (let i = 0; i < e.phase + 1; i++) { const q = free_spot(e, 4, 12); if (q) { const o = idol_at(e, 'egg', q.x, q.z, 1 + 0.25 * e.lvl); o.age = -i * 0.6; vfx.blood(o.x, 0.5, o.z, 0, 0, 8); } }
      api.sfx_at('hatch', e.x, e.z, 0.8, 0.6); api.say('SHE LAYS — BURST THE EGGS', 'warn', 1500);
    }
  }
  function stop(e) { e.ordeal = false; e.hint = null; if (e.run && e.run.return) e.run.return(); e.hand = null; if (e.rite === 1) e.rite = 2; e.hidden = false; e.rise = 1; e.run = null; e.waitT = 0; e.moveMul = 1; e.leapT = 0; e.lance = null; if (!e.def.fly) e.y = Math.max(e.y, G.world.floor_at(e.x, e.z)); }
  function stagger(e) {
    stop(e); e.stagN = (e.stagN || 0) + 1; e.stagMax = Math.max(1.5, STAGGER.time - 0.2 * (e.stagN - 1)); e.poise = e.poiseMax; e.stagT = e.stagMax; e.sqV += 10;
    audio.play('crit', 1, 0.5); audio.play(api.boss_roar(e), 0.7, 1.3); audio.play('slam', 0.8, 0.8);
    G.hitstop = Math.max(G.hitstop, 0.09); G.slowmo = Math.max(G.slowmo, 0.25); G.shake = Math.max(G.shake, 0.5);
    vfx.ring(e.x, e.z, 0.8, 7, 0.4, 0xffe070); vfx.flash(e.x, e.y + e.height * 0.6, e.z, 6, 0xfff0a0, 0.18);
    api.popup_world(e.x, e.y + e.height * 0.75, e.z, 'STAGGERED', 'gold', 1.4, 34);
    api.say('STAGGERED — UNLOAD, OR GET CLOSE AND RIP', 'good', 2600); if (e.stagN === 2) speak(e, e.lore.down, 2200);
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
    const primary = api.AMMO_CRATE[G.weapons.primary] || 'ammo';
    for (const t of [G.player.hp < 45 || G.diffKey === 'grunt' ? 'medkit' : 'armor', primary, 'ammo']) api.toss_near(t, e.x, e.z, 2.6, 5);
  }
  function phase_break(e) {
    stop(e); e.staggerNow = false; e.phase++; audio.phase = (e.phase - 1) * 2; audio.play('doom', 0.8); e.breakT = 1.5; e.stagT = 0; e.poise = 0; clear_hazards(); api.clear_shots();
    audio.play(api.boss_roar(e), 1, e.phase === 3 ? 0.78 : 0.95); audio.play('explosion', 0.8, 0.6);
    G.shake = Math.max(G.shake, 0.8); G.slowmo = Math.max(G.slowmo, 0.4); G.flashT = Math.max(G.flashT, 0.12);
    vfx.ring(e.x, e.z, 1, 12, 0.7, e.K.hex); vfx.burst(e.x, e.y + e.height * 0.55, e.z, 40, { speed: 11, life: 0.8, up: 2, cols: [e.K.tint, [1, 0.95, 0.8]], size: 0.24, size1: 0.03 });
    api.popup_world(e.x, e.y + e.height * 0.8, e.z, e.phase === 3 ? 'ENRAGED' : 'PHASE II', 'red', 1.3, 36);
    api.say(e.phase === 3 ? e.title + ' IS ENRAGED' : e.title + ' CASTS OFF ITS SKIN', 'warn', 3000);
    spill(e); G.world.dark = 1.6; e.handT = 2;
    if (e.home) { e.breakT = 2.6; const a = e.lore.act[e.phase - 2]; api.show_banner(e.phase === 3 ? 'ACT III' : 'ACT II', a[0], ORDEAL_TIP[e.type]); speak(e, a[1], 4200); audio.play('bell', 1, 0.55); }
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
  // it learns where you are going. In the last phases, circling it is not enough: change direction
  function lead(e, speed) { const P = G.player, k = HARD.lead[e.phase - 1] * near(e) / speed; return Math.atan2(P.z + P.vz * k - e.z, P.x + P.vx * k - e.x); }
  // from the second phase it does something else with its other hand while the big attack runs
  const HANDS = {
    *aimed(e) { for (let k = 0; k < 1 + e.phase; k++) { shot(e, lead(e, 24), e.y + e.height * 0.7, 24, 11, 0.8); api.sfx_at('imp_fire', e.x, e.z, 0.6, 1.5); yield 0.16; } },
    *rain(e) { const P = G.player; for (let k = 0; k < 2 + e.phase; k++) { meteor(P.x + P.vx * 0.55 + rand(-1.6, 1.6), P.z + P.vz * 0.55 + rand(-1.6, 1.6), 0.85, 1.9, 15, { hex: e.K.hex, tint: e.K.tint, quiet: k > 0 }); yield 0.22; } },
    *ring(e) { const n = 9 + e.phase * 2, o = rand(0, TAU); for (let i = 0; i < n; i++) shot(e, o + i / n * TAU, e.y + e.height * 0.45, 11, 12, 1); api.sfx_at('nova_pop', e.x, e.z, 0.7, 0.6); yield 0; },
    *fence(e) { const P = G.player, a = aim(e) + Math.PI / 2, off = Math.random() < 0.5 ? -1 : 1; for (let i = -3; i <= 3; i++) zone(P.x + Math.cos(a) * i * 2.4 + Math.cos(a - Math.PI / 2) * -3.4 * off, P.z + Math.sin(a) * i * 2.4 + Math.sin(a - Math.PI / 2) * -3.4 * off, 1.3, 3.4, 16, e.K.hex, 0.8); yield 0; },
  };
  function offhand(e, dt) {
    if (e.hand) { e.handW -= dt; for (let n = 0; n < 4 && e.hand && e.handW <= 1e-6; n++) { const r = e.hand.next(); if (r.done) e.hand = null; else if (!(r.value > 0)) { e.handW = 0; break; } else e.handW += r.value; } return; }
    const every = HARD.hand[e.phase - 1]; if (!every || e.hidden || e.rite === 1) return; e.handT = (e.handT ?? every) - dt; if (e.handT > 0) return;
    e.handT = every * rand(0.8, 1.25) * G.diff.cd; const k = Object.keys(HANDS).filter((x) => x !== e.lastHand); e.lastHand = k[Math.floor(Math.random() * k.length)]; e.handW = 0; e.hand = HANDS[e.lastHand](e);
  }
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

  // ---------------------------------------------------------------- the ordeals
  // Between acts it stops fighting and the room does it instead. Nothing you own can hurt it until the room is done.
  // Live through it and it is spent: it goes down staggered, and that is your opening.
  const ORDEAL_TIP = { tyrant: 'FIND THE COLD STONE', warden: 'GO THROUGH THE GAP', matron: 'BURST EVERY EGG', judge: 'WHEN THE BELL RINGS, STAND STILL', seraph: 'JUMP THE LIGHT, OR OUTRUN IT' };
  const mid = (e) => { const W = G.world, r = e.home; return { x: W.ox + (r.x + r.w / 2) * CELL, z: W.oz + (r.z + r.h / 2) * CELL }; };
  function bullet(e, x, z, dx, dz, speed, dmg, y = 1.1) {
    G._edm = e.dmgMul || 1; api.spawn_fireball(x, y, z, dx, 0, dz, speed, dmg, 0.95); G._edm = 1; const p = G.projectiles[G.projectiles.length - 1]; p.shard = true; p.tint = e.K.tint; p.mat.color.setHex(e.K.hex); p.mat.map = orbTex; return p;
  }
  // a row of the dead walks across the hall from one wall to the other. There is one gap in it
  function march(e, side, speed) {
    const W = G.world, r = e.home, along = side % 2 === 0, x0 = W.ox + r.x * CELL, z0 = W.oz + r.z * CELL, w = r.w * CELL, h = r.h * CELL, len = along ? h : w, P = G.player, me = along ? P.z - z0 : P.x - x0, gap = clamp(me + rand(5, 11) * (Math.random() < 0.5 ? -1 : 1), 5, len - 5), far = side > 1;
    for (let q = 1; q < len; q += 1.45) { if (Math.abs(q - gap) < 2.7) continue; const x = along ? (far ? x0 + w - 1 : x0 + 1) : x0 + q, z = along ? z0 + q : (far ? z0 + h - 1 : z0 + 1); if (W.is_solid_at(x, z)) continue; const p = bullet(e, x, z, along ? (far ? -1 : 1) : 0, along ? 0 : (far ? -1 : 1), speed, 15); p.life = Math.min(p.life || 9, (along ? w : h) / speed + 0.3); }
    e.hint = along ? { z: z0 + gap } : { x: x0 + gap }; audio.play('slam', 0.7, 0.8);
  }
  const ORDEALS = {
    *tyrant(e, hard) { // everything burns but a few cold stones
      for (let k = 0; k < (hard ? 5 : 4); k++) {
        const cs = cells_of(e), P = G.player, d = (c) => Math.hypot(c.x - P.x, c.z - P.z), reach = cs.filter((c) => d(c) > 5 && d(c) < 13), keep = [reach.length ? reach[Math.floor(Math.random() * reach.length)] : cs[0]]; for (let i = 0; i < (hard ? 1 : 2); i++) keep.push(cs[Math.floor(Math.random() * cs.length)]);
        const arm = hard ? 1.35 : 1.6; for (const c of cs) if (keep.includes(c)) zone(c.x, c.z, 2, arm + 0.9, 0, 0x60c8ff, 0, { safe: true }); else zone(c.x, c.z, 2.35, 0.75, 46, 0xff5a14, arm);
        e.hint = keep[0]; audio.play('furnace', 0.9, 0.9 + k * 0.05); e.sqV += 6; yield arm; audio.play('explosion', 0.9, 0.7); G.shake = Math.max(G.shake, 0.6); G.flashT = Math.max(G.flashT, 0.05); yield 0.8;
      }
    },
    *warden(e, hard) { const a = Math.floor(Math.random() * 4); for (let k = 0; k < (hard ? 7 : 5); k++) { audio.play('bell', 0.9, 0.62); march(e, hard ? (a + k * 3) % 4 : (a + (k % 2) * 2) % 4, hard ? 12.5 : 11); yield hard ? 1.25 : 1.5; } yield 1.6; },
    *matron(e, hard) { // she goes under, and leaves you with the children
      vfx.blood(e.x, 0.5, e.z, 0, 0, 20); for (let t = 0; t < 0.4; t += 1 / 60) { e.rise = clamp(1 - t / 0.4, 0.03, 1); yield 0; } e.hidden = true; const n = hard ? 11 : 8;
      for (let i = 0; i < n; i++) { const q = free_spot(e, 4, 16); if (q) { const o = idol_at(e, 'egg', q.x, q.z, 1 + 0.1 * e.lvl); o.age = -0.9 - i * 0.12; vfx.blood(o.x, 0.5, o.z, 0, 0, 8); api.sfx_at('hatch', o.x, o.z, 0.6, 0.6); } yield 0.05; }
      for (let t = 0; t < 8 && idols(e, 'egg').length; t += 0.1) yield 0.1; const left = G.enemies.filter((o) => o.alive && o.minion).length; if (!left) api.say('NOT ONE OF THEM WOKE', 'good', 2400);
      e.hidden = false; for (let t = 0; t < 0.35; t += 1 / 60) { e.rise = clamp(t / 0.35, 0.03, 1); yield 0; } e.rise = 1;
    },
    *judge(e, hard) { // run while it is quiet. Do not be caught running when it is not
      const P = G.player; for (let k = 0; k < (hard ? 4 : 3); k++) {
        for (let q = 0; q < (hard ? 3 : 2); q++) { const a = Math.random() * TAU; for (let i = -4; i <= 4; i++) meteor(P.x + Math.cos(a) * i * 3.1, P.z + Math.sin(a) * i * 3.1, 0.8, 1.7, 13, { hex: e.K.hex, tint: e.K.tint, quiet: i !== 0 }); yield 0.7; } yield 0.3;
        audio.play('bell', 1, 0.8); api.popup_screen('BE STILL', 'red', window.innerWidth / 2, window.innerHeight * 0.36, 1.25, 52); e.hint = 'still'; const warn = hard ? 0.7 : 0.95; for (let t = 0; t < warn; t += 1 / 60) { ribs.beam({ x: e.x, y: e.height * 0.8, z: e.z }, { x: P.x, y: P.y + 1, z: P.z }, { hex: 0xff3020, w: 0.05 + t * 0.1, w1: 0.03, life: 0.05, bright: 0.7 }); yield 0; }
        let caught = false; for (let t = 0; t < 0.6 && !caught; t += 1 / 60) { G.flashT = Math.max(G.flashT, 0.03); if (Math.hypot(P.vx, P.vz) > 3.4 || !P.onGround) caught = true; yield 0; }
        if (caught) { ribs.bolt({ x: P.x, y: G.world.ceil_at(P.x, P.z), z: P.z }, { x: P.x, y: P.y, z: P.z }, { hex: 0xff5040, w: 0.5 }); audio.play('clang', 1, 0.6); api.damage_player(22 * power(), e.x, e.z, false); api.say('CONTEMPT', 'warn', 900); } else { audio.play('tithe', 0.5, 1.4); api.say('HELD', 'good', 700); }
        e.hint = null; yield 0.25;
      }
    },
    *seraph(e, hard) { // the only light in the hall is the one that is looking for you
      const P = G.player, arms = hard ? 3 : 2; let a = aim(e) + Math.PI / arms, v = (Math.random() < 0.5 ? 1 : -1) * 0.2, cd = 0; const dir = Math.sign(v), T = hard ? 9 : 7.5; G.world.dark = T + 0.5;
      for (let t = 0; t < T; t += 1 / 60) {
        const hot = t > 0.9, turn = t > T * 0.55 ? -1 : 1; v += (dir * turn * (hard ? 0.95 : 0.78) - v) * 0.03; a += v / 60; cd -= 1 / 60;
        for (let i = 0; i < arms; i++) { const b = a + i / arms * TAU, len = draw_lance(e, b, hot), dx = P.x - e.x, dz = P.z - e.z, f = dx * Math.cos(b) + dz * Math.sin(b), sd = Math.abs(-dx * Math.sin(b) + dz * Math.cos(b)); if (hot && cd <= 0 && f > 0 && f < len + 0.4 && sd < 0.7 && P.y < 1.05) { api.damage_player(20 * power(), e.x, e.z, false); cd = 0.7; } if (G.state !== 'playing') return; }
        if (Math.floor(t * 60) % 40 === 0) audio.play('nova', 0.35, 0.6); yield 0;
      }
    },
  };
  function* ordeal(e) {
    const c = mid(e), hard = e.phase === 3; e.moveMul = 0; api.set_enemy_frame(e, 'attack'); const x0 = e.x, z0 = e.z; for (let t = 0; t < 0.5; t += 1 / 60) { const k = t / 0.5; e.x = x0 + (c.x - x0) * k; e.z = z0 + (c.z - z0) * k; yield 0; }
    if (G.world.is_solid_at(e.x, e.z)) { e.x = x0; e.z = z0; } e.pose = 'attack'; yield* ORDEALS[e.type](e, hard);
    e.ordeal = false; e.hint = null; e.pose = null; e.moveMul = 1; spill(e); e.staggerNow = true; e.sigT = 2; dress_room(e); yield 0.05;
  }
  // and the hall never goes back to how it was
  function dress_room(e) {
    const cs = cells_of(e), hard = e.phase === 3, X = G.world.exit, edge = (c) => c.i === 0 || c.j === 0 || c.i === c.w - 1 || c.j === c.h - 1;
    if (e.type === 'tyrant') { for (const c of cs) if (hard ? edge(c) : (c.i === 0 || c.i === c.w - 1)) zone(c.x, c.z, 2.1, 6, 13, 0xff5a14, 1.2, { stay: true }); api.say('THE HALL IS GETTING SMALLER', 'warn', 2400); }
    else if (e.type === 'matron') { for (let i = 0; i < 5; i++) { const c = cs[Math.floor(Math.random() * cs.length)]; if (Math.hypot(c.x - X.x, c.z - X.z) > 5) zone(c.x, c.z, 2.4, 6, 13, 0x8cf020, 1.2, { stay: true }); } }
    else if (e.type === 'seraph') e.night = true;
  }
  function room(e, dt) {
    if (!e.home || e.phase < 2) return; if (e.night) G.world.dark = Math.max(G.world.dark || 0, 0.3);
    if (e.type !== 'warden' && e.type !== 'judge') return; e.roomT = (e.roomT ?? 7) - dt; if (e.roomT > 0) return; e.roomT = e.phase === 3 ? 7 : 10;
    if (e.type === 'warden') { audio.play('bell', 0.8, 0.62); march(e, Math.floor(Math.random() * 4), 10); e.hint = null; } else { const P = G.player, a = aim(e) + Math.PI / 2; for (let i = -4; i <= 4; i++) meteor(P.x + Math.cos(a) * i * 3, P.z + Math.sin(a) * i * 3, 1, 1.7, 13, { hex: e.K.hex, tint: e.K.tint, quiet: i !== 0 }); }
  }

  const ATTACKS = {
    // ---- once, when it is nearly dead: it puts out the lights and gives you everything it has left
    *rite(e) {
      e.rite = 1; e.moveMul = 0; tell(e, 1, 0.55); api.whisper(e.title, 'NOT YET.'); audio.play('doom', 1); G.world.dark = 7; yield 0.9; let a = rand(0, TAU); const turn = Math.random() < 0.5 ? 1 : -1, P = G.player;
      for (let k = 0; k < 40; k++) {
        const arms = 4; for (let i = 0; i < arms; i++) shot(e, a + i / arms * TAU, e.y + e.height * 0.5, 13, 13, 1.05); a += turn * (k < 20 ? 0.2 : -0.2);
        if (k % 8 === 7) meteor(P.x + P.vx * 0.5, P.z + P.vz * 0.5, 0.9, 2.6, 18, { hex: e.K.hex, tint: e.K.tint }); if (k % 3 === 0) api.sfx_at('imp_fire', e.x, e.z, 0.6, 0.8); yield 0.14;
      }
      e.rite = 2; rest(e); e.moveMul = 1; G.world.dark = 0; yield 0.8;
    },
    // ---- Matron
    *spit(e) { // gobs that burst into standing acid
      tell(e, 0.6, 1.3); yield 0.45; const P = G.player, o = { hex: e.K.hex, tint: e.K.tint, pool: 0x8cf020 };
      for (let k = 0; k < 3 + e.phase * 2; k++) { const l = k % 2 ? 0.9 : 0, a = rand(0, TAU), d = k % 2 ? 0 : rand(0, 3.5), x = P.x + P.vx * l + Math.cos(a) * d, z = P.z + P.vz * l + Math.sin(a) * d; ribs.bolt({ x: e.x, y: e.y + e.height * 0.8, z: e.z }, { x, y: G.world.ceil_at(x, z) - 0.3, z }, { hex: e.K.hex, w: 0.2, len: 1.6, speed: 34 }); meteor(x, z, 0.95, 2.2, 16, o); api.sfx_at('spit', e.x, e.z, 0.8, rand(0.8, 1.1)); e.sqV -= 5; yield 0.2; }
      rest(e);
    },
    *swarm(e) { // slow stingers that turn after you: run them into a wall
      tell(e, 0.7, 1.5); yield 0.5;
      for (let k = 0; k < 4 + e.phase * 3; k++) { const p = shot(e, aim(e) + rand(-1.3, 1.3), e.y + e.height * 0.6, 10 + e.phase, 9, 0.75); p.homing = 1.5; p.life = Math.min(p.life || 9, 4.5); if (k % 2 === 0) api.sfx_at('spit', e.x, e.z, 0.5, 1.7); yield 0.13; }
      rest(e);
    },
    *burrow(e) { // under the floor, then up beneath you
      for (let k = 0; k < (e.phase > 1 ? 2 : 1); k++) {
        tell(e, 0.6, 0.8); e.moveMul = 0; for (let t = 0; t < 0.4; t += 1 / 60) { e.rise = clamp(1 - t / 0.4, 0.03, 1); yield 0; } e.hidden = true; api.sfx_at('slam', e.x, e.z, 0.8, 0.6);
        let x = e.x, z = e.z; for (let t = 0; t < 1.3; t += 1 / 60) { const P = G.player, d = Math.hypot(P.x - x, P.z - z) || 1, sp = Math.min(d, 15 / 60), nx = x + (P.x - x) / d * sp, nz = z + (P.z - z) / d * sp; if (api.enemy_standable(nx, nz, 0.6)) { x = nx; z = nz; } if (Math.random() < 0.7) { vfx.debris(x, 0.1, z, 1, [[0.4, 0.34, 0.3]], 4, { life: 0.5, size: 0.14 }); vfx.puff(x, 0.2, z, 1, { speed: 0.6, life: 0.5, size: 0.4, size1: 1.2, up: 0.7, alpha: 0.35 }); } G.shake = Math.max(G.shake, 0.12); yield 0; }
        meteor(x, z, 0.55, 3, 24, { hex: e.K.hex, tint: e.K.tint, pool: 0x8cf020 }); yield 0.55; const [rx, rz] = G.world.resolve_circle(x, z, e.radius); e.x = rx; e.z = rz; e.hidden = false; e.rise = 1; e.sqV += 16; api.sfx_at(api.boss_roar(e), e.x, e.z, 0.7, 1.2); yield 0.35;
      }
      rest(e); e.moveMul = 1;
    },
    // ---- Judge
    *hook(e) { // a chain down a straight line. Step out of it, or be brought to him
      for (let k = 0; k < (e.phase === 3 ? 2 : 1); k++) {
        tell(e, 0.6, 0.9); e.moveMul = 0; let a = aim(e); for (let t = 0; t < 0.62; t += 1 / 60) { if (t < 0.4) a = aim(e); const len = G.world.raycast(e.x, e.z, Math.cos(a), Math.sin(a), 40); ribs.beam({ x: e.x, y: 1.1, z: e.z }, { x: e.x + Math.cos(a) * len, y: 1.1, z: e.z + Math.sin(a) * len }, { hex: 0xff3020, w: 0.05, w1: 0.05, life: 0.03, bright: 0.9 }); yield 0; }
        api.sfx_at('hookchain', e.x, e.z, 1, 1); const P = G.player, len = G.world.raycast(e.x, e.z, Math.cos(a), Math.sin(a), 40); let got = false;
        for (let r = 2; r < len && !got; r += 46 / 60) { const hx = e.x + Math.cos(a) * r, hz = e.z + Math.sin(a) * r; for (let q = 1; q < r; q += 1.1) ribs.beam({ x: e.x + Math.cos(a) * q, y: 1.15 + (q % 2 < 1 ? 0.1 : -0.1), z: e.z + Math.sin(a) * q }, { x: e.x + Math.cos(a) * (q + 0.9), y: 1.15, z: e.z + Math.sin(a) * (q + 0.9) }, { hex: 0xb8c4d0, w: 0.12, w1: 0.12, life: 0.03, bright: 0.8 }); vfx.sparks(hx, 1.2, hz, 0, 1, 0, [1, 0.6, 0.3], 1); if (Math.hypot(P.x - hx, P.z - hz) < 1.15 && P.y < 2) got = true; yield 0; }
        if (got) {
          const was = P.hp; api.damage_player(10 * power(), e.x, e.z, false); if (P.hp < was) { api.say('HOOKED', 'warn', 900); for (let t = 0; t < 0.42 && near(e) > 3.2; t += 1 / 60) { const d = near(e); P.vx = (e.x - P.x) / d * 27; P.vz = (e.z - P.z) / d * 27; ribs.beam({ x: e.x, y: 1.6, z: e.z }, { x: P.x, y: P.y + 0.9, z: P.z }, { hex: 0xffb090, w: 0.12, w1: 0.12, life: 0.03 }); yield 0; } P.vx *= 0.2; P.vz *= 0.2; meteor(e.x, e.z, 0.75, 4.6, 26, { hex: e.K.hex, tint: e.K.tint }); yield 0.8; e.sqV += 12; }
        } else yield 0.35;
      }
      rest(e); e.moveMul = 1;
    },
    *guillotine(e) { // blades fall in rows; the next set falls where the last did not
      tell(e, 0.8, 0.7); e.moveMul = 0.5; const P = G.player, turn = Math.random() < 0.5, sets = 1 + e.phase;
      for (let k = 0; k < sets; k++) { const flip = (k % 2 ? turn : !turn) && e.phase > 1, ph = k % 2 ? 2 : 0; for (let i = -2; i <= 2; i++) for (let j = -4; j <= 4; j++) { const u = i * 4 + ph, v = j * 2; meteor(P.x + (flip ? v : u), P.z + (flip ? u : v), 1, 1.35, 20, { hex: 0xdfe8f0, tint: [0.9, 0.95, 1], quiet: j !== 0 }); } api.sfx_at('blade', e.x, e.z, 1, 0.9 + k * 0.08); yield 0.85; }
      yield 0.4; rest(e); e.moveMul = 1;
    },
    *verdict(e) { // a mark follows you, stops, and the sentence falls
      tell(e, 0.9, 0.6); api.say('YOU ARE JUDGED — RUN', 'warn', 1600); const P = G.player, n = e.phase; let x = P.x, z = P.z;
      for (let k = 0; k < n; k++) { for (let t = 0; t < 1.1; t += 1 / 60) { x += (P.x - x) * 0.14; z += (P.z - z) * 0.14; const y = P.y + 0.1; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + G.time * 3; ribs.beam({ x: x + Math.cos(a) * 2.6, y, z: z + Math.sin(a) * 2.6 }, { x: x + Math.cos(a + 0.8) * 2.6, y, z: z + Math.sin(a + 0.8) * 2.6 }, { hex: 0xff3018, w: 0.07, w1: 0.07, life: 0.03 }); } if (Math.floor(t * 60) % 16 === 0) audio.play('hit_tick', 0.5, 0.6 + t * 0.6); yield 0; }
        meteor(x, z, 0.5, 3, 30, { hex: e.K.hex, tint: e.K.tint }); yield 0.5; ribs.beam({ x, y: 0, z }, { x, y: G.world.ceil_at(x, z), z }, { hex: 0xff5030, w: 1.6, w1: 0.1, life: 0.4 }); }
      rest(e); yield 0.3;
    },
    *volley(e) {
      tell(e); yield 0.5;
      for (let k = 0; k <= e.phase; k++) {
        const n = 4 + e.phase, base = k % 2 ? lead(e, 16 + e.phase) : aim(e);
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
      if (e.has('molten')) for (let k = 0; k < 6; k++) zone(e.x + Math.cos(k / 6 * TAU) * 4, e.z + Math.sin(k / 6 * TAU) * 4);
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
          if (Math.floor(t * 60) % 9 === 0 && (e.phase === 3 || e.has('molten'))) zone(e.x, e.z, 1.4, 4);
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
      tell(e, 0.8, 0.85); e.moveMul = 0.4; const P = G.player, n = 7 + e.phase * 4, o = { hex: e.K.hex, tint: e.K.tint, pool: e.has('molten') };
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
        if (e.has('molten')) zone(e.x, e.z, 2.6, 5);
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
      tell(e, 0.8, 1); const P = G.player, cx = P.x, cz = P.z, gap = Math.floor(rand(0, 10)), o = { hex: e.K.hex, tint: e.K.tint, pool: e.has('molten') };
      for (let i = 0; i < 10; i++) if (i !== gap && i !== (gap + 5) % 10) meteor(cx + Math.cos(i / 10 * TAU) * 5, cz + Math.sin(i / 10 * TAU) * 5, 0.95, 1.9, 18, o);
      yield 0.35; meteor(cx, cz, 1.05, 3.4, 22, o); yield 0.9; rest(e);
    },
    *ossuary(e) {
      tell(e, 1, 0.7); e.moveMul = 0; yield 0.6; let g = aim(e);
      for (let k = 0; k < 5; k++) { // closed rings with one doorway that turns
        for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, d = Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))); if (d > 0.5) shot(e, a, e.y + 1.05, 10.5, 14, 0.9, { flat: true }); }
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
    if (!hot) { ribs.beam({ x: e.x, y, z: e.z }, { x: ex, y, z: ez }, { hex: 0xff4080, w: 0.06, w1: 0.05, life: 0.035, bright: 0.8 }); return len; }
    ribs.beam({ x: e.x, y, z: e.z }, { x: ex, y, z: ez }, { hex: e.K.hex, w: 0.55, w1: 0.5, life: 0.035, bright: 1.1 }); beams.add(e.x, y0, e.z, e.x + cx, y, e.z + cz, 0xffffff, 0.03, 0.08, 2);
    for (let i = 0; i < 3; i++) { const q = Math.random() * len; vfx.flash(e.x + cx * q, y, e.z + cz * q, 1.4, e.K.hex, 0.09); }
    vfx.sparks(ex, y, ez, -cx, 0.6, -cz, e.K.tint, 2);
    return len;
  }

  // the doors are shut, so the arena must never leave you with nothing to shoot
  function resupply(e, dt) {
    e.supplyT = (e.supplyT ?? 3) - dt; if (e.supplyT > 0) return;
    e.supplyT = 5;
    const P = G.player, A = G.ammo, inside = (types) => G.pickups.some((p) => !p.taken && types.includes(p.type) && (!e.home || in_rect(e.home, p.x, p.z)));
    const own = G.weapons.owned, left = A.ripper / 90 + (own.scattergun ? A.shells / 20 : 0) + (own.vulcan ? A.vulcan / 160 : 0) + (own.railgun ? A.slugs / 9 : 0) + (own.pyre ? A.fuel / 120 : 0);
    if (left < 0.6 && !inside(['ammo'])) { api.toss_near('ammo', P.x, P.z, 3, 6); api.say('THE HALL SPITS OUT AMMO — GRAB IT', 'good', 2200); }
    if (P.hp < 28 && !inside(['medkit']) && (e.medT || 0) < G.time) { e.medT = G.time + (G.diffKey === 'grunt' ? 15 : 30); api.toss_near('medkit', P.x, P.z, 4, 8); }
  }

  // ---------------------------------------------------------------- per tick
  function update(e, dt) {
    const P = G.player, W = G.world;
    e.animT += dt; if (e.guard > 0) e.guard -= dt;
    if (G.state !== 'playing') return;
    const pulse = e.phase === 3 ? 9 : 5;
    if (e.glowMat) { e.glowMat.color.setHex(e.stagT > 0 ? 0xffe070 : e.K.hex); e.glowMat.opacity = (e.stagT > 0 ? 0.7 : 0.3 + e.phase * 0.12) + Math.sin(G.time * pulse) * 0.1; }
    if (e.introT > 0) {
      const was = e.introT, late = e.cine ? Math.min(INTRO.card, e.introMax) : e.introMax; e.introT -= dt; const t = e.introMax - e.introT, k = clamp(1 - e.introT / late, 0, 1);
      // your eyes are dragged to it
      if (e.look > 0) { e.look -= dt; const a = Math.atan2(-(e.x - P.x), -(e.z - P.z)), d = Math.atan2(Math.sin(a - P.yaw), Math.cos(a - P.yaw)); P.yaw += d * Math.min(1, dt * 7); P.pitch += (0.03 - P.pitch) * Math.min(1, dt * 7); }
      if (e.cine) G.cine = Math.min(1, (G.cine || 0) + dt * 1.5);
      if (e.introT > late) { e.rise = 0.02; herald_fx(e, t, dt); G.shake = Math.max(G.shake, 0.12 + t * 0.05); return; }
      e.rise = clamp(k * 1.5, 0.02, 1); G.shake = Math.max(G.shake, 0.22 + 0.3 * k);
      if (!e.carded) { e.carded = true; if (e.cine) { audio.set_intensity(1); G.world.dark = 0; } intro_card(e); }
      vfx.puff(e.x + rand(-1.6, 1.6), 0.3, e.z + rand(-1.6, 1.6), 1, { speed: 2, life: 0.9, size: 0.8, size1: 2.6, up: 1.8, alpha: 0.35 });
      if (Math.random() < 0.5) vfx.embers(e.x + rand(-1.5, 1.5), 0.3, e.z + rand(-1.5, 1.5), 3, e.K.tint, { speed: 5, life: 0.8, up: 5 });
      const roarAt = late * 0.72;
      if (was > roarAt && e.introT <= roarAt) { audio.play(api.boss_roar(e), 1, 0.85); api.set_enemy_frame(e, 'attack'); vfx.ring(e.x, e.z, 1, 14, 0.8, e.K.hex); G.shake = Math.max(G.shake, 0.9); G.flashT = Math.max(G.flashT, 0.1); e.sqV += 9; }
      if (e.introT <= 0) { e.rise = 1; G.cine = 0; intro_card(null); if (e.asp.adds) summon(e, e.asp.adds); }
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
      if (e.breakT <= 0) { api.spawn_shockwave(e.x, e.z, W.floor_at(e.x, e.z), 20); api.sfx_at('slam', e.x, e.z, 1, 0.8); e.gap = 0.5; if (e.home) { e.ordeal = true; e.waitT = 0; e.run = ordeal(e); } else summon(e, 1 + e.phase + (e.asp.adds || 0)); }
      return;
    }
    resupply(e, dt);
    if (e.staggerNow) { e.staggerNow = false; stagger(e); }
    if (e.stagT > 0) {
      e.stagT -= dt; e.poise = e.poiseMax * clamp(e.stagT / e.stagMax, 0, 1); api.set_enemy_frame(e, 'walkA'); e.moveSpeed = 0; e.sq = 0.1 + Math.sin(G.time * 9) * 0.02; e.sqV = 0;
      if (e.def.fly) e.y += (W.floor_at(e.x, e.z) + 0.1 - e.y) * Math.min(1, dt * 7);
      if (Math.random() < dt * 20) vfx.sparks(e.x + rand(-1, 1), e.y + e.height * 0.8, e.z + rand(-1, 1), 0, 1, 0, [1, 0.9, 0.4], 2);
      if (e.stagT <= 0) { e.poise = 0; e.poiseMax *= STAGGER.grow; e.gap = 0.2; audio.play(api.boss_roar(e), 0.6, 1.1); }
      return;
    }
    e.fightT += dt; if (!e.ordeal) { signature(e, dt); offhand(e, dt); room(e, dt); }
    if (e.home && P.hp < 26 && G.time - (e.spoke || 0) > 14 && !e.jeered) { e.jeered = true; speak(e, one(e.lore.low)); } else if (P.hp > 60) e.jeered = false;
    if (e.phase === 3 && !e.rite && !e.ordeal && e.hp < e.maxHp * 0.16) { stop(e); e.rite = true; e.run = ATTACKS.rite(e); }
    if (e.fightT > 80 && !e.wrath) { e.wrath = true; audio.play(api.boss_roar(e), 1, 0.7); api.popup_world(e.x, e.y + e.height * 0.8, e.z, 'WRATH', 'red', 1.3, 36); api.say(e.title + ' TIRES OF YOU — IT STRIKES FASTER NOW', 'warn', 3000); G.shake = Math.max(G.shake, 0.6); }
    if (e.poiseT > 0) e.poiseT -= dt; else e.poise = Math.max(0, e.poise - e.poiseMax * 0.12 * dt);

    // run the current attack, or walk and pick the next one
    if (e.leapT > 0) api.update_leap(e, dt);
    else if (!e.def.fly) api.update_enemy_ground(e, dt);
    if (e.run) {
      e.waitT -= dt;
      for (let n = 0; n < 4 && e.run && e.waitT <= 1e-6; n++) { const r = e.run.next(); if (r.done) { e.run = null; e.pose = null; // deeper keepers string attacks together
        if (e.combo < 2 && Math.random() < 0.07 * e.lvl + 0.1 * (e.phase - 1)) { e.combo++; e.gap = 0.08; } else { e.combo = 0; e.gap = HARD.gap[e.phase - 1] * (e.asp.cd || 1) * G.diff.cd * Math.pow(0.95, e.lvl) * (e.wrath ? 0.6 : 1); } } else if (!(r.value > 0)) { e.waitT = 0; break; } else e.waitT += r.value; }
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
    audio.set_track(G.level.music); audio.play('triumph', 0.6); { const w = LAST_WORDS[e.type], camp = G.mode === 'campaign'; setTimeout(() => api.whisper(e.title, one(w), camp ? 3600 : 5200), 700); if (camp) { api.leave_ghost(e.x, e.z); setTimeout(() => api.whisper('WHAT IT REMEMBERED', e.lore.memory, 6500), 4900); } }
    if (G.mode !== 'campaign') return;
    unseal();
    api.gate_open(e);
  }
  function tick(dt) {
    if (arena) { arena.mat.uniforms.t.value += dt * (1 + audio.pulse() * 2.5); arena.mat.uniforms.k.value = Math.min(1.1, arena.mat.uniforms.k.value + dt * 1.6); }
    update_hazards(dt);
  }

  return { call, taunt, skip_intro, zones, idol, plan, raise, start_fight, take, rip, update, tick, clear, meteor, zone, in_rect, KEEPERS, ASPECTS, meteors, get sealed() { return !!arena; } };
}
