// HELLGATE — browser FPS engine.
// Three.js renderer, grid-world levels, sprite demons, synthesized audio, procedural art.
import * as THREE from 'three';
import { LEVELS, CELL } from './levels.js';
import { build_textures } from './textures.js';
import { build_enemy_art, build_pickup_art } from './sprites.js';
import { build_weapon_art, FLASH_COLORS } from './weaponart.js';
import { AudioEngine } from './audio.js';
import { World } from './world.js';
import { VFX } from './vfx.js';
import { mulberry32, hash_str, date_seed, date_key, prev_date_seed } from './rng.js';
import { ECHOES, INTROS, ENDING, ghost_canvas } from './lore.js';
import { generate_level, level_seed } from './gen.js';
import { RARITY, roll_mod, mod_score, mod_text, apply_mod } from './guns.js';
import { create_director } from './director.js';
import { create_bosses } from './boss.js';
import { Post, BulletHoles } from './post.js';
import { create_risk, SINS } from './risk.js';
import { create_codex } from './codex.js';
import { create_pad } from './pad.js';
import { Ribbons, arc, build_projectile_art, draw_saw, MUZZLES } from './gunfx.js';

// ------------------------------------------------------------------ helpers
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const TAU = Math.PI * 2;
const QS = new URLSearchParams(location.search);
const NO_LOCK = QS.has('nolock');
// seedable rng: Endless / Daily / ?seed= run every roll through this; campaign falls back to Math.random
const R = () => (G.rng ? G.rng() : Math.random());
const rpick = (arr) => arr[Math.floor(R() * arr.length)];
const rint = (a, b) => a + Math.floor(R() * (b - a + 1));

// damped springs drive everything that should bounce: gun, camera dip, roll, FOV. Kick v, let it settle at 0.
const mk_spring = (k, d) => ({ x: 0, v: 0, k, d });
const FEEL = {
  gunY: mk_spring(320, 15), gunR: mk_spring(260, 13), gunX: mk_spring(220, 14),
  dip: mk_spring(210, 15), roll: mk_spring(170, 13), pitch: mk_spring(230, 17), fov: mk_spring(150, 17),
};
let lean = 0, fovNow = 0;
function step_springs(dt) {
  const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  for (const key in FEEL) {
    const s = FEEL[key];
    for (let i = 0; i < n; i++) { s.v += (-s.k * s.x - s.d * s.v) * h; s.x += s.v * h; }
  }
}
function reset_springs() { for (const key in FEEL) { FEEL[key].x = 0; FEEL[key].v = 0; } lean = 0; }

// ------------------------------------------------------------------ tuning
const PLAYER = {
  // step: floor height you walk up without jumping; dashStep: a dash carries you onto a ledge
  radius: 0.62, eye: 2.02, speed: 11.6, accel: 15, friction: 14,
  gravity: 27, jumpV: 8.6, step: 0.6, dashStep: 1.2, dashSpeed: 34, dashTime: 0.16, dashCharges: 2, dashRecharge: 1.5, dashKillShave: 0.4,
  maxHp: 100, maxArmor: 100, lavaDps: 20, baseFov: 76,
};
const AMMO_CAP = { ripper: 180, vulcan: 300, shells: 80, rockets: 40, cells: 120, slugs: 30, fuel: 240, saws: 4 };
// the crate that feeds each gun
const AMMO_CRATE = { ripper: 'ammo', scattergun: 'shells', vulcan: 'belt', railgun: 'slugs', pyre: 'fuel', thumper: 'rockets', bouncer: 'rockets', nova: 'cells', sawmill: 'saws' };

// rate in seconds between shots; pellets/spread in radians from aim cone.
const WEAPONS = {
  // each hit tears a little: enough tears and the wound bursts
  ripper: { id: 'ripper', name: 'RIPPER', cat: 'primary', ammo: 'ripper', label: 'RIP ROUNDS', rate: 0.085, auto: true, dmg: 13, pellets: 1, spread: 0.012, kick: 0.011, sfx: 'ripper', vol: 0.8, alert: 12, tracer: 0xff7a38, flash: 'bullet', shred: 9 },
  // a wall of lead that throws bodies, and you if your feet are off the ground
  scattergun: { id: 'scattergun', name: 'SCATTERGUN', cat: 'primary', ammo: 'shells', label: 'SHELLS', rate: 0.86, auto: false, dmg: 10, pellets: 12, spread: 0.115, kick: 0.085, sfx: 'scatter', vol: 1.0, alert: 26, tracer: 0xffb040, flash: 'double', range: 50 },
  // slow to start, unstoppable once turning, and it cooks itself
  vulcan: { id: 'vulcan', name: 'VULCAN', cat: 'primary', ammo: 'vulcan', label: 'VULCAN BELT', rate: 0.034, auto: true, dmg: 10, pellets: 1, spread: 0.036, kick: 0.007, sfx: 'vulcan', vol: 0.62, alert: 15, tracer: 0xffe060, flash: 'minigun', spinup: 0.3 },
  // hold to charge. A full charge does not care about walls
  railgun: { id: 'railgun', name: 'RAILGUN', cat: 'primary', ammo: 'slugs', label: 'SLUGS', rate: 0.6, auto: false, dmg: 140, pellets: 1, spread: 0, crit: 2, pierce: 12, kick: 0.1, sfx: 'rail', vol: 1.0, alert: 30, tracer: 0x5aff90, flash: 'rail', range: 90, charge: 0.7 },
  // a wall of fire up close
  pyre: { id: 'pyre', name: 'PYRE', cat: 'primary', ammo: 'fuel', label: 'FUEL', rate: 0.055, auto: true, dmg: 6.5, spread: 0.05, kick: 0.003, sfx: 'pyre', vol: 0.5, alert: 10, tracer: 0xff8a2a, flash: 'flame', fire: 'flame', reach: 11 },
  // a heavy shell in a high arc; the ground jumps where it lands
  thumper: { id: 'thumper', name: 'THUMPER', cat: 'secondary', ammo: 'rockets', label: 'ROCKETS', rate: 1.0, auto: false, dmg: 130, kick: 0.095, sfx: 'thump', vol: 1.0, alert: 28, flash: 'thump', fire: 'rocket' },
  // the beam pierces the room, then the line it drew goes nova
  nova: { id: 'nova', name: 'NOVA LANCE', cat: 'secondary', ammo: 'cells', label: 'CELLS', rate: 1.15, auto: false, dmg: 100, kick: 0.095, sfx: 'nova', vol: 1.0, alert: 34, tracer: 0x58d8ff, flash: 'nova', fire: 'nova' },
  // hits harder every time it touches something
  bouncer: { id: 'bouncer', name: 'HELLBOUNCER', cat: 'secondary', ammo: 'rockets', label: 'ROCKETS', rate: 0.62, auto: false, dmg: 60, kick: 0.05, sfx: 'boing', vol: 0.9, alert: 20, flash: 'thump', fire: 'grenade' },
  // throws a saw through everything and comes home if you let it
  sawmill: { id: 'sawmill', name: 'SAWMILL', cat: 'secondary', ammo: 'saws', label: 'SAWS', rate: 0.42, auto: false, dmg: 46, kick: 0.045, sfx: 'saw', vol: 0.9, alert: 16, flash: 'saw', fire: 'saw' },
};
// the gun as you own it: base weapon plus whatever was rolled onto it
const GUNS = {};
function gun_of(id) {
  const m = (G.weapons.mods && G.weapons.mods[id]) || null, c = GUNS[id];
  if (c && c.mod === m) return c.w;
  const w = apply_mod(WEAPONS[id], m); GUNS[id] = { mod: m, w };
  return w;
}
// no two hits are the same: every shot rolls ±18%, and a few land far harder
const DMG_ROLL = 0.18, LUCKY = { chance: 0.07, mul: 1.7 };
const roll_dmg = () => 1 + (Math.random() * 2 - 1) * DMG_ROLL;
const PRIMARY_ORDER = ['ripper', 'scattergun', 'vulcan', 'railgun', 'pyre'];
const SECONDARY_ORDER = ['thumper', 'nova', 'bouncer', 'sawmill'];
// short names: these have to fit a HUD slot on a small screen
const PRIMARY_NAMES = { ripper: 'RIPPER', scattergun: 'SCATTER', vulcan: 'VULCAN', railgun: 'RAIL', pyre: 'PYRE' };
const SECONDARY_NAMES = { thumper: 'THUMPER', nova: 'NOVA', bouncer: 'BOUNCER', sawmill: 'SAW' };
const CRIT_HEIGHT = 0.8; // hits above this fraction of a demon's height are headshots

const ENEMY_DEFS = {
  grunt: { type: 'grunt', label: 'HELL GRUNT', hp: 42, speed: 7.2, radius: 0.55, height: 2.55, keep: 9, aggro: 26, ranged: true, range: 26, windup: 0.36, recover: 0.12, cd: [1.25, 1.95], pain: 0.65, pitch: 1.18, corpseW: 3.1, drop: 'ammo', dropCh: 0.3 },
  imp: { type: 'imp', label: 'CINDER IMP', hp: 68, speed: 6.6, radius: 0.55, height: 2.55, keep: 8.5, aggro: 27, ranged: true, range: 27, windup: 0.46, recover: 0.16, cd: [1.7, 2.35], pain: 0.5, pitch: 1.0, corpseW: 3.1, drop: 'shells', dropCh: 0.32 },
  brute: { type: 'brute', label: 'BLOOD BRUTE', hp: 112, speed: 8.6, radius: 0.8, height: 2.8, keep: 2.1, melee: 2.5, aggro: 22, ranged: false, windup: 0.3, recover: 0.2, cd: [0.72, 1.0], pain: 0.22, pitch: 0.9, corpseW: 3.3, drop: 'rockets', dropCh: 0.42 },
  warden: { type: 'warden', boss: true, label: 'BONE WARDEN', hp: 330, speed: 6.4, radius: 1.15, height: 4.4, keep: 5, melee: 3.4, aggro: 40, ranged: true, range: 27, windup: 0.7, recover: 0.42, cd: [1.7, 2.3], pain: 0, pitch: 0.6, corpseW: 4.2, drop: 'cells', dropCh: 1 },
  tyrant: { type: 'tyrant', boss: true, label: 'ASH TYRANT', hp: 360, speed: 5.4, radius: 1.2, height: 4.65, keep: 10, melee: 3.4, aggro: 40, ranged: true, range: 34, windup: 0.62, recover: 0.3, cd: [1.9, 2.3], pain: 0, pitch: 0.55, corpseW: 4.2, drop: 'cells', dropCh: 1 },
  matron: { type: 'matron', boss: true, label: 'HIVE MATRON', hp: 330, speed: 6, radius: 1.3, height: 4.1, keep: 8, melee: 3.4, aggro: 40, ranged: true, range: 30, windup: 0.6, recover: 0.4, cd: [1.8, 2.3], pain: 0, pitch: 0.6, corpseW: 4.6 },
  judge: { type: 'judge', boss: true, label: 'IRON JUDGE', hp: 380, speed: 5, radius: 1.2, height: 4.6, keep: 5, melee: 3.6, aggro: 40, ranged: true, range: 30, windup: 0.7, recover: 0.4, cd: [1.9, 2.4], pain: 0, pitch: 0.5, corpseW: 4.4 },
  // things keepers hide behind: they stand (or float) there until you break them
  tomb: { type: 'tomb', still: true, label: 'BONE TOMB', hp: 90, speed: 0, radius: 0.8, height: 2.5, keep: 0, melee: 0, aggro: 99, windup: 1, recover: 1, cd: [9, 9], pain: 0, pitch: 1, corpseW: 2 },
  eye: { type: 'eye', still: true, fly: true, flyH: 2, label: 'WATCHING EYE', hp: 60, speed: 0, radius: 0.75, height: 1.5, keep: 0, melee: 0, aggro: 99, windup: 1, recover: 1, cd: [9, 9], pain: 0, pitch: 1.4, corpseW: 1.6 },
  egg: { type: 'egg', still: true, label: 'BROOD EGG', hp: 34, speed: 0, radius: 0.6, height: 1.5, keep: 0, melee: 0, aggro: 99, windup: 1, recover: 1, cd: [9, 9], pain: 0, pitch: 1.5, corpseW: 1.6 },
  seraph: { type: 'seraph', boss: true, label: 'VOID SERAPH', hp: 320, speed: 8, radius: 1.2, height: 4.5, keep: 11, aggro: 40, ranged: true, range: 34, windup: 0.6, recover: 0.3, cd: [1.9, 2.3], pain: 0, pitch: 0.7, corpseW: 4.4, drop: 'cells', dropCh: 1, fly: true, flyH: 1.1 },
  hound: { type: 'hound', label: 'HELLHOUND', hp: 46, speed: 12.2, radius: 0.5, height: 1.85, keep: 0, melee: 2.3, aggro: 34, ranged: false, windup: 0.24, recover: 0.1, cd: [0.7, 1.0], pain: 0.55, pitch: 1.55, corpseW: 3.2, drop: 'ammo', dropCh: 0.18 },
  wisp: { type: 'wisp', label: 'STORM WISP', hp: 34, speed: 9.4, radius: 0.55, height: 2.1, keep: 7, aggro: 32, ranged: true, range: 25, windup: 0.42, recover: 0.14, cd: [1.55, 2.15], pain: 0.5, pitch: 1.85, corpseW: 2.8, drop: 'belt', dropCh: 0.24, fly: true, flyH: 2.75 },
};

// Breeds: rarer cousins with their own trick, colour and silhouette. They show up from sector 2 (or wave 3) on.
const BREEDS = {
  grunt: [
    { id: 'marksman', label: 'MARKSMAN', tint: [0.7, 1.05, 1.5], size: 1.06, hp: 1, def: { keep: 18, range: 44, aggro: 34, windup: 1.05, cd: [2.2, 3], speed: 6, pain: 0.8 } },
    { id: 'scrapper', label: 'SCRAPPER', tint: [1.5, 0.75, 0.5], size: 0.94, hp: 1.15, def: { keep: 4, range: 13, windup: 0.42, cd: [1.1, 1.6], speed: 9.6 } },
  ],
  imp: [
    { id: 'triad', label: 'TRIAD IMP', tint: [1.5, 1.05, 0.45], size: 1.08, hp: 1.2, def: { windup: 0.55 } },
    { id: 'mortar', label: 'MORTAR IMP', tint: [0.75, 1.3, 0.55], size: 1.12, hp: 1.25, def: { keep: 14, range: 30, windup: 0.6, cd: [2.2, 3], speed: 5.4 } },
  ],
  brute: [{ id: 'leaper', label: 'LEAPER BRUTE', tint: [0.75, 0.8, 1.5], size: 1.1, hp: 1.15, def: { melee: 14, windup: 0.5, cd: [1.9, 2.6], speed: 7.4 } }],
  hound: [{ id: 'cinder', label: 'CINDER HOUND', tint: [1.7, 0.7, 0.35], size: 1.05, hp: 0.8, volatile: true, def: { speed: 13.6 } }],
  wisp: [{ id: 'tempest', label: 'TEMPEST WISP', tint: [1.35, 0.7, 1.6], size: 1.2, hp: 1.5, def: { windup: 0.6, cd: [2.2, 2.9], speed: 7.6 } }],
};
let breedRnd = null; // seeded while a wave is being placed, so a Daily holds the same breeds for everyone
function roll_breed(type) {
  const depth = G.endless ? G.endless.wave - 2 : (G.levelIndex || 0);
  if (!BREEDS[type] || depth < 1 || (breedRnd || Math.random)() > Math.min(0.34, 0.12 + depth * 0.045)) return null;
  return BREEDS[type][Math.floor((breedRnd || Math.random)() * BREEDS[type].length)];
}

// Omens: from the second sector on, most descents bend one rule
const OMENS = {
  blood: { name: 'BLOOD MOON', text: 'More elites. Score +25%.', elite: 0.2, score: 1.25 },
  dark: { name: 'BLACKOUT', text: 'The lights are out. Score +30%.', fog: 0.5, light: 0.45, score: 1.3 },
  light: { name: 'WEIGHTLESS', text: 'Gravity lets go of you.', grav: 0.6 },
  keg: { name: 'POWDER KEG', text: 'Barrels everywhere, and the demons are full of it.', barrels: 9, volatile: 0.3 },
  swarm: { name: 'SWARM', text: 'Many more of them, each weaker.', crowd: 0.5, hp: 0.66 },
  fortune: { name: 'GOLDEN HOUR', text: 'Demons carry far more guns.', guns: 3 },
  sky: { name: 'FALLING SKY', text: 'The ceiling is coming down. Watch the rings.', sky: true, score: 1.2 },
};
function omen_for(index) {
  if (index < 1 || G.mode !== 'campaign') return null;
  const rnd = mulberry32(hash_str((G.runSeed || 1) + ':omens')), keys = Object.keys(OMENS);
  let id = null;
  for (let i = 1; i <= index; i++) { const skip = rnd() < 0.2, k = keys.splice(Math.floor(rnd() * keys.length), 1)[0]; id = skip ? null : k; }
  return id ? OMENS[id] : null;
}

// ------------------------------------------------------------------ the gate hungers: tuning
const DIFFS = {
  // keeper: gatekeeper health. deal: your damage. leech: vitals per kill. rise: odds a demon gets back up. oneLife: no retries
  grunt:     { key: 'grunt',     label: 'GRUNT',     dmg: 0.65, speed: 0.9,  cd: 1.15, pressure: 0.75, elite: 0.10, give: 1.25, score: 0.8, keeper: 0.65, desc: 'A warm-up descent. Demons hit softer and slower, keepers fall sooner, pickups give more.' },
  slayer:    { key: 'slayer',    label: 'SLAYER',    dmg: 1.12, speed: 1.04, cd: 0.94, pressure: 1.12, elite: 0.28, give: 1.0,  score: 1.0, keeper: 1, desc: 'The intended descent. Fast demons, real pressure, honest drops.' },
  berserk:   { key: 'berserk',   label: 'BERSERK',   dmg: 2.1,  speed: 1.14, cd: 0.85, pressure: 1.3,  elite: 0.25, give: 0.6,  score: 1.4, keeper: 1.1, deal: 1.7, leech: 4, desc: 'Everyone is made of glass. You hit 70% harder, they hit twice as hard, and every kill gives back 4 vitals. Stop killing and you die.' },
  ironsoul:  { key: 'ironsoul',  label: 'IRON SOUL', dmg: 1.12, speed: 1.04, cd: 0.94, pressure: 1.12, elite: 0.28, give: 1.0,  score: 1.8, keeper: 1, oneLife: true, desc: 'SLAYER rules and one life. Die anywhere and the whole run is over. No retries, no remnant.' },
  nightmare: { key: 'nightmare', label: 'NIGHTMARE', dmg: 1.4,  speed: 1.08, cd: 0.8,  pressure: 1.4,  elite: 0.40, give: 0.75, score: 2.0, keeper: 1.35, rise: 0.16, desc: 'Demons hit 40% harder, fire more often, and some of them get back up. Keepers carry a third more health. Pickups give less.' },
};
const DIFF_ORDER = ['grunt', 'slayer', 'berserk', 'ironsoul', 'nightmare'];

const TITHE = { grunt: 1, imp: 1, brute: 2, tyrant: 5, warden: 5, seraph: 5, matron: 5, judge: 5, tomb: 0, eye: 0, egg: 0, hound: 1, wisp: 1 };
const SCORE = { grunt: 100, imp: 120, brute: 300, tyrant: 800, warden: 850, seraph: 900, matron: 900, judge: 950, tomb: 150, eye: 150, egg: 80, hound: 200, wisp: 180 };
const TITHE_NEED = 46, TITHE_STEP = 6; // about a minute of killing, whatever the map
const EASE_IN = [0.75, 0.88]; // demon damage in the first two sectors, while you learn the guns
const ENTRY = { hp: 50, retryHp: 75, ripper: 75, rockets: 4 }; // least you ever start a sector with
const CHAIN_WINDOW = 2.4;
const CHAIN_TIERS = [[3, 1.25], [6, 1.5], [10, 2], [15, 2.5], [25, 3]];
const CHAIN_MILESTONES = [5, 10, 15, 25];
const OVERCHARGE_RATE = 0.65; // fire-rate multiplier while Overcharge is live
const PRESSURE_RATE = 1.15; // per second
const PRESSURE_VENT = { grunt: 7, imp: 7, brute: 12, tyrant: 25, warden: 25, seraph: 25, matron: 25, judge: 25, hound: 4, wisp: 6, vent: 10 };
// RIP opens up earlier so the finisher bar fills in a couple of magazines, not a whole fight.
const RIP = { range: 3.6, cone: 0.62, cd: 0.7, lunge: 1.5, shoveDmg: 20, shoveDist: 2.4 };
const EMBER_RIP = { grunt: 0.48, imp: 0.48, brute: 0.44, tyrant: 0.24, warden: 0.24, seraph: 0.24, matron: 0.24, judge: 0.24, tomb: 0.01, eye: 0.01, egg: 0.01, hound: 0.52, wisp: 0.5 };
// vent cadence: faster spawns, always in batches of 1-2, capped so the budget never runs away
const VENT_INTERVAL = 4, VENT_CAP = 3, VENT_BATCH_EVERY = 3;
// after this many births a vent is spent and only trickles, so clearing a sector is always possible
const VENT_BROOD = 6, VENT_SPENT_MUL = 4;
// drop pity: after this many dry kills a drop is forced
const DROP_PITY_HP = 9, DROP_PITY_AMMO = 6;
const FUSE_VOLATILE = 0.32, FUSE_BARREL = 0.1;

function chain_mult(n) {
  let m = 1;
  for (const [k, v] of CHAIN_TIERS) if (n >= k) m = v;
  return m;
}
function rank_for(ratio) {
  return ratio >= 1.0 ? 'S' : ratio >= 0.78 ? 'A' : ratio >= 0.58 ? 'B' : ratio >= 0.40 ? 'C' : 'D';
}
function total_par() { let p = 0; for (const l of LEVELS) p += l.par || 5000; return p; }
function load_bests() {
  try {
    const raw = localStorage.getItem('hellgate_best');
    const b = raw ? JSON.parse(raw) : null;
    if (b && typeof b === 'object') return b;
  } catch (e) { /* private mode */ }
  return {};
}
function save_best(diffKey, score, rank) {
  const b = load_bests();
  const cur = b[diffKey];
  const better = !cur || score > cur.score || (score === cur.score && 'SABCD'.indexOf(rank) < 'SABCD'.indexOf(cur.rank));
  if (better) { b[diffKey] = { score, rank }; try { localStorage.setItem('hellgate_best', JSON.stringify(b)); } catch (e) { /* ignore */ } }
  return better;
}
function nightmare_unlocked() {
  try { return localStorage.getItem('hellgate_nightmare') === '1'; } catch (e) { return false; }
}

// ------------------------------------------------------------------ the gate never closes: endless, pacts, daily
const ENDLESS = {
  waveDelay: 2.6,           // breather between waves (s)
  spawnMin: 9, spawnMax: 22, // spawn ring around the player (m)
  count: (n) => clamp(Math.round(6 + 1.4 * (n - 1)), 6, 22),
  hpCap: 2.4, speedCap: 1.15, dmgCap: 1.35,
  ascendantEvery: 5,
  rankWaves: [['S', 20], ['A', 14], ['B', 9], ['C', 5]],
};
const PACTS = [
  { id: 'hot_blood', name: 'HOT BLOOD', text: '+25% primary fire rate. Armor absorbs 40% instead of 55%.', risk: true },
  { id: 'butcher', name: 'BUTCHER', text: 'RIP range +1.4 m, cooldown −35%, heal +50%.' },
  { id: 'glass', name: 'GLASS', text: '+35% damage dealt. +30% damage taken.', risk: true },
  { id: 'greed', name: 'GREED', text: 'Score ×1.35. Pickups give 25% less.', risk: true },
  { id: 'hellfire', name: 'HELLFIRE', text: 'Barrels and volatile bursts: +60% damage, +30% radius.' },
  { id: 'triple_step', name: 'TRIPLE STEP', text: '+1 dash charge. Dash recharge −20%.' },
  { id: 'leech', name: 'LEECH', text: '4% of gun damage heals you, up to 3 HP/s.' },
  { id: 'second_wind', name: 'SECOND WIND', text: 'First lethal hit each sector or wave leaves you at 1 HP with 1 s of invulnerability.' },
  { id: 'swarm', name: 'SWARM', text: 'Ripper and Vulcan rounds pierce 1 extra demon.' },
  { id: 'executioner', name: 'EXECUTIONER', text: '+35% damage to staggered bosses and to demons below a third of their health.' },
  { id: 'kindling', name: 'KINDLING', text: 'Headshot kills burst into flame and set nearby demons alight.' },
  { id: 'plated', name: 'PLATED', text: 'Start every sector or wave with at least 40 armor. Bosses hit 15% softer.' },
  { id: 'scavenger', name: 'SCAVENGER', text: 'Demons drop guns twice as often, and a new gun fills its ammo.' },
  { id: 'cool_head', name: 'COOL HEAD', text: 'Overcharge lasts +2.5 s. Chain window +0.4 s.' },
];
const PACT_BY_ID = Object.fromEntries(PACTS.map((p) => [p.id, p]));
const has_pact = (id) => G.pacts.includes(id);
const dash_max = () => PLAYER.dashCharges + (has_pact('triple_step') ? 1 : 0);
const dash_recharge_time = () => PLAYER.dashRecharge * (has_pact('triple_step') ? 0.8 : 1);

function load_hall() {
  try { const r = JSON.parse(localStorage.getItem('hellgate_hall') || '{}'); return r && typeof r === 'object' ? r : {}; } catch (e) { return {}; }
}
function save_hall(h) { try { localStorage.setItem('hellgate_hall', JSON.stringify(h)); } catch (e) { /* ignore */ } }
function hall_add(mode, entry) {
  const h = load_hall();
  const key = mode === 'endless' ? 'endless' : mode === 'daily' ? 'daily' : 'campaign';
  const list = Array.isArray(h[key]) ? h[key] : [];
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  h[key] = list.slice(0, 5);
  save_hall(h);
}
function load_daily() {
  try { const d = JSON.parse(localStorage.getItem('hellgate_daily') || 'null'); return d && typeof d === 'object' ? d : {}; } catch (e) { return {}; }
}
function save_daily(d) { try { localStorage.setItem('hellgate_daily', JSON.stringify(d)); } catch (e) { /* ignore */ } }
function endless_rank(waves) {
  if (waves >= 20) return 'S'; if (waves >= 14) return 'A'; if (waves >= 9) return 'B'; if (waves >= 5) return 'C'; return 'D';
}

// ------------------------------------------------------------------ DOM refs
const canvas = $('game');
const weaponCanvas = $('weapon');
const wctx = weaponCanvas.getContext('2d');
weaponCanvas.width = 720; weaponCanvas.height = 450;

const dom = {
  hud: $('hud'), menu: $('menu'), pause: $('pause'), clear: $('clear'), dead: $('dead'), victory: $('victory'),
  fade: $('fade'), hurt: $('hurt'), pickflash: $('pickflash'), lavaflash: $('lavaflash'),
  crosshair: $('crosshair'), gunbar: $('gunbar'), feed: $('feed'), banner: $('banner'), bannerCode: $('banner-code'), bannerName: $('banner-name'), bannerSub: $('banner-sub'),
  bossbar: $('bossbar'), bossName: $('boss-name'), bossFill: $('boss-fill'), bossPoise: $('boss-poise'), bossIntro: $('bossintro'), biName: $('bi-name'), biSub: $('bi-sub'), biWas: $('bi-was'),
  objective: $('objective'), waypoint: $('waypoint'), wayText: $('way-text'), wayRing: $('descend'), gunLabel: $('gunlabel'), pactKicker: $('pact-kicker'), pactTitle: document.querySelector('.pact-title'), pactSub: document.querySelector('.pact-sub'),
  lockhint: $('lockhint'), statusbar: $('statusbar'), primarySlots: $('primary-slots'), secondarySlots: $('secondary-slots'),
  hpNum: $('hp-num'), armorNum: $('armor-num'), ammoNum: $('ammo-num'), ammoLabel: $('ammo-label'), weaponName: $('weapon-name'),
  lvlCode: $('lvl-code'), lvlName: $('lvl-name'), killsNum: $('kills-num'), killsTotal: $('kills-total'),
  tithe: $('tithe'), titheNum: $('tithe-num'), titheNeed: $('tithe-need'), titheFill: $('tithe-fill'),
  pressureRow: $('pressure-row'), pressureFill: $('pressure-fill'),
  scoreNum: $('score-num'), chain: $('chain'), chainCount: $('chain-count'), chainTier: $('chain-tier'), chainFill: $('chain-fill'),
  ripHint: $('rip-hint'), overcharge: $('overcharge'), ocT: $('oc-t'), ocEdge: $('oc-edge'), lowhp: $('lowhp'), screenflash: $('screenflash'), hurtdirs: [...document.querySelectorAll('.hurtdir')],
  popups: $('popups'), dashPips: [$('dash-pip-0'), $('dash-pip-1'), $('dash-pip-2')],
  clearRank: $('clear-rank'), victoryRank: $('victory-rank'), victoryBest: $('victory-best'),
  diffDesc: $('diff-desc'), diffBest: $('diff-best'),
  titheLbl: $('tithe-lbl'), titheSep: $('tithe-sep'),
  pact: $('pact'), pactCards: $('pact-cards'),
  deadTitle: document.querySelector('#dead .dead-title'), deadKicker: $('dead-kicker'), deadSub: $('dead-sub'),
  deadRank: $('dead-rank'), deadStats: $('dead-stats'), deadInfo: $('dead-info'),
  btnDefy: $('btn-defy'), btnCopy: $('btn-copy'), btnRetry: $('btn-retry'),
  modeDesc: $('mode-desc'), dailyLine: $('daily-line'), hallPanel: $('hall-panel'), hallBody: $('hall-body'),
};

// ------------------------------------------------------------------ renderer / scene
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const post = new Post(renderer);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.06, 180);
camera.rotation.order = 'YXZ';
scene.add(camera);

const ambient = new THREE.AmbientLight(0xffffff, 1.0);
scene.add(ambient);
// lights whose count never changes during play (avoids shader recompiles)
const playerLight = new THREE.PointLight(0xffc89a, 17, 24, 1.35);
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
const ribs = new Ribbons(scene);
const projArt = build_projectile_art();
const vfx = new VFX(scene);
vfx.set_viewport(window.innerHeight, camera.fov);
vfx.floor = (x, z) => (G.world ? G.world.floor_at(x, z) : 0);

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

const beams = new BeamPool(120);
const holes = new BulletHoles(scene, 110);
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
  corpses: [],
  pickups: [],
  projectiles: [],
  rockets: [],
  explosions: [],
  time: 0,
  rt: 0,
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
  recoilYaw: 0,
  bloom: 0,
  burst: 0,
  burstT: 0,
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
  explCounter: 0,
  // ---- the gate hungers
  diffKey: 'slayer',
  diff: DIFFS.slayer,
  sector: null,
  barrels: [],
  vents: [],
  fuses: [],
  waves: [],
  popups: [],
  dmgNums: [],
  ripCd: 0,
  chain: 0,
  chainT: 0,
  chainBest: 0,
  chainTier: 0,
  overcharge: 0,
  hitstop: 0,
  slowmo: 0,
  lastPopupAt: 0,
  player: {
    x: 0, z: 0, y: 0, stepOff: 0, vy: 0, vx: 0, vz: 0, yaw: -Math.PI / 2, pitch: 0,
    hp: 100, armor: 0, onGround: true, dashT: 0, dashCd: 0, dashX: 0, dashZ: 0,
    dashCharge: 2, dashRecharge: 0, graceT: 0, invulnT: 0,
    moving: false, alive: true, jumpT: 0, killstreak: 0, hurtDir: 0,
  },
  weapons: { owned: { ripper: true, scattergun: false, vulcan: false, railgun: false, pyre: false, thumper: true, nova: false, bouncer: false, sawmill: false }, mods: {}, primary: 'ripper', secondary: 'thumper' },
  charge: 0, ovh: 0, jamT: 0, rev: 0, novas: [], fires: [], sawHot: 0,
  keeper: null, omen: null, checkpoint: null, pads: [], heat: 0, gunLabel: null,
  ammo: { ripper: 90, vulcan: 0, shells: 0, rockets: 8, cells: 0, slugs: 0, fuel: 0, saws: 0 },
  dropPity: { hp: 0, ammo: 0 },
  laneSeq: 0,
  lv: { kills: 0, total: 0, time: 0, shots: 0, hits: 0, damage: 0, score: 0, rip: 0, bestChain: 0 },
  run: { kills: 0, total: 0, time: 0, deaths: 0, shots: 0, hits: 0, score: 0, rip: 0, bestChain: 0 },
  snapshot: null,
  flowTarget: null,
  flowCell: '',
  bossEnemy: null,
  settings: { sens: 1, music: 0.6, sfx: 0.9, invert: 0, shake: 1, fov: 76, nums: 1, glow: 1 },
  muted: false,
  titleYaw: 0,
  hintShown: false,
  pausedFrom: null,
  // ---- the gate never closes
  mode: 'campaign',      // campaign | endless | daily
  modePick: 'campaign',  // what the title screen is set to
  seed: 0,
  rng: null,
  pacts: [],
  pactOffer: null,
  endless: null,
  daily: null,
  dailySeed: 0,
  hall: {},
  lastRun: null,
  pad: { active: false, mx: 0, my: 0, lx: 0, ly: 0, fire: false, sec: false, dash: false, rip: false, jump: false, pause: false, prev: {} },
  binds: null,
  pauseT: 0,
  jumpBuf: 0,
};

const keys = new Set();
const mouseButtons = new Set(); // 'Mouse0' left, 'Mouse1' middle, 'Mouse2' right, …
function clear_input() { keys.clear(); mouseButtons.clear(); }
let pointerLocked = false, hadLock = false;

// ---- keymap: every gameplay control is rebindable (keys and mouse buttons)
const DEFAULT_BINDS = {
  fwd: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], dash: ['ShiftLeft', 'ShiftRight'], rip: ['KeyF', 'KeyE', 'Mouse1'],
  fire: ['Mouse0'], altfire: ['Mouse2'], w1: ['Digit1'], w2: ['Digit2'], w3: ['Digit3'], w4: ['Digit4'], w5: ['Digit5'], cycle: ['KeyQ'], swap: ['KeyR'], mute: ['KeyM'], codex: ['KeyB'],
};
const BIND_ORDER = ['fwd', 'back', 'left', 'right', 'jump', 'dash', 'fire', 'altfire', 'rip', 'w1', 'w2', 'w3', 'w4', 'w5', 'cycle', 'swap', 'mute'];
const BIND_LABELS = {
  fwd: 'MOVE FORWARD', back: 'MOVE BACK', left: 'STRAFE LEFT', right: 'STRAFE RIGHT',
  jump: 'JUMP', dash: 'DEMON-DASH', fire: 'PRIMARY FIRE', altfire: 'SECONDARY FIRE', rip: 'RIP FINISHER',
  w1: 'PRIMARY — RIPPER', w2: 'PRIMARY — SCATTERGUN', w3: 'PRIMARY — VULCAN', w4: 'PRIMARY — RAILGUN', w5: 'PRIMARY — PYRE', cycle: 'CYCLE SECONDARY', swap: 'TAKE GUN', mute: 'MUTE / UNMUTE',
};
function clone_binds(src) {
  const out = {};
  for (const k of BIND_ORDER) out[k] = Array.isArray(src && src[k]) && src[k].length ? src[k].slice() : DEFAULT_BINDS[k].slice();
  return out;
}
function load_binds() {
  let b = clone_binds(DEFAULT_BINDS);
  try {
    const raw = localStorage.getItem('hellgate_binds');
    if (raw) {
      const p = JSON.parse(raw);
      for (const k of BIND_ORDER) {
        if (p && Array.isArray(p[k]) && p[k].length && p[k].every((c) => typeof c === 'string')) b[k] = p[k].slice(0, 4);
      }
    }
  } catch (e) { /* ignore */ }
  return b;
}
function save_binds() {
  try { localStorage.setItem('hellgate_binds', JSON.stringify(G.binds)); } catch (e) { /* ignore */ }
}
function bind_down(a) {
  const codes = (G.binds && G.binds[a]) || DEFAULT_BINDS[a] || [];
  for (const c of codes) {
    if (c.startsWith('Mouse')) { if (mouseButtons.has(c)) return true; }
    else if (keys.has(c)) return true;
  }
  return false;
}
function bind_is(a, code) {
  const codes = (G.binds && G.binds[a]) || DEFAULT_BINDS[a] || [];
  return codes.includes(code);
}
function bind_label(a) {
  if (G.pad.recent && PAD.binds[a] !== undefined) return PAD.label(a);
  const c = ((G.binds && G.binds[a]) || DEFAULT_BINDS[a] || [])[0] || '—';
  return key_label(c);
}
function key_label(code) {
  if (!code) return '—';
  if (code.startsWith('Mouse')) return ['LMB', 'MMB', 'RMB', 'MB4', 'MB5'][parseInt(code.slice(5), 10)] || code.toUpperCase();
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM' + code.slice(6);
  const map = { Space: 'SPACE', ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', AltLeft: 'L-ALT', AltRight: 'R-ALT', ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Tab: 'TAB', CapsLock: 'CAPS', Backspace: 'BKSP', Delete: 'DEL', Home: 'HOME', End: 'END', PageUp: 'PGUP', PageDown: 'PGDN', Insert: 'INS', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`' };
  return map[code] || code.toUpperCase();
}
let rebindAction = null;
function set_bind(action, code) {
  if (!BIND_ORDER.includes(action) || !code) return;
  // one key, one action. If that empties another action, it inherits the key being replaced,
  // so nothing is ever left unbound or bound twice.
  const old = G.binds[action].find((c) => c !== code);
  for (const k of BIND_ORDER) {
    if (k === action || !G.binds[k].includes(code)) continue;
    const rest = G.binds[k].filter((c) => c !== code);
    G.binds[k] = rest.length ? rest : [old];
  }
  G.binds[action] = [code];
  save_binds();
  rebindAction = null;
  sync_bind_ui();
}
function reset_binds() {
  G.binds = clone_binds(DEFAULT_BINDS);
  save_binds();
  rebindAction = null;
  sync_bind_ui();
}
function sync_bind_ui() {
  for (const host of document.querySelectorAll('.bind-list')) {
    host.innerHTML = BIND_ORDER.map((a) => {
      const codes = G.binds[a] || [];
      const lbl = codes.map(key_label).join(' / ');
      return '<div class="bind-row' + (rebindAction === a ? ' listening' : '') + '"><span class="bind-name">' + BIND_LABELS[a] + '</span><button class="bind-key" data-bind="' + a + '">' + (rebindAction === a ? 'PRESS A KEY…' : lbl) + '</button></div>';
    }).join('');
  }
  // every on-screen prompt follows the real binding
  document.querySelectorAll('[data-key]').forEach((el) => { el.textContent = bind_label(el.dataset.key); });
  rebuild_slots();
}
let lastTs = 0, hudDirty = true;

// ------------------------------------------------------------------ HUD / feed
const feedTimers = [];
function say(text, kind = '', ttl = 3200) {
  if (!dom.feed) return;
  for (const c of dom.feed.children) if (c.textContent === text) return;
  while (dom.feed.children.length >= 2) dom.feed.removeChild(dom.feed.firstChild);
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
    s.innerHTML = `<span class="key">${bind_label('w' + (i + 1))}</span><span class="nm">${PRIMARY_NAMES[id]}</span>`;
    dom.primarySlots.appendChild(s);
  });
  dom.secondarySlots.innerHTML = '';
  SECONDARY_ORDER.forEach((id, i) => {
    const s = document.createElement('div');
    s.className = 'wslot';
    s.dataset.slot = 's' + i;
    s.innerHTML = `<span class="key">${bind_label('cycle')}</span><span class="nm">${SECONDARY_NAMES[id]}</span>`;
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
  const w = gun_of(showingSec ? G.viewId : G.weapons.primary);
  const hp = Math.max(0, Math.ceil(p.hp)), armor = Math.max(0, Math.ceil(p.armor));
  if (force || hp !== hudCache.hp) { hudCache.hp = hp; dom.hpNum.textContent = String(hp).padStart(3, '0'); dom.hpNum.style.color = hp <= 25 ? '#ff2a10' : ''; }
  if (force || armor !== hudCache.armor) { hudCache.armor = armor; dom.armorNum.textContent = String(armor).padStart(3, '0'); }
  const amt = G.ammo[w.ammo] | 0;
  const ammoStr = String(amt).padStart(3, '0');
  const low = amt <= Math.max(3, Math.floor(AMMO_CAP[w.ammo] * 0.12));
  if (force || ammoStr !== hudCache.ammoStr) { hudCache.ammoStr = ammoStr; dom.ammoNum.textContent = ammoStr; }
  if (force || low !== hudCache.ammoLow) { hudCache.ammoLow = low; dom.ammoNum.classList.toggle('low', low); }
  if (force || w.label !== hudCache.label) { hudCache.label = w.label; dom.ammoLabel.textContent = w.label; }
  if (force || w.name !== hudCache.wname) { hudCache.wname = w.name; dom.weaponName.textContent = w.name; dom.weaponName.style.color = w.mod ? RARITY[w.mod.tier].color : ''; }
  const E = G.endless;
  const kShow = E ? (E.waveKills || 0) : G.lv.kills;
  const tShowK = E ? (E.waveTotal || 0) : G.lv.total;
  if (force || kShow !== hudCache.kills) { hudCache.kills = kShow; dom.killsNum.textContent = String(kShow); }
  if (force || tShowK !== hudCache.total) { hudCache.total = tShowK; dom.killsTotal.textContent = String(tShowK); }
  refresh_slots();
  // boss bar
  let boss = null;
  if (G.keeper && G.keeper.alive) boss = G.keeper;
  else for (const e of G.enemies) if (e.def.boss && e.alive && e.aware) { boss = e; break; }
  if (boss) {
    const pct = Math.round(clamp(boss.hp / (boss.maxHp || boss.def.hp), 0, 1) * 100) + '%';
    if (hudCache.bossShown !== true) { dom.bossbar.classList.remove('hidden'); hudCache.bossShown = true; }
    const label = boss.title || boss.def.label;
    if (hudCache.bossName !== label) { dom.bossName.textContent = label; hudCache.bossName = label; dom.bossbar.classList.toggle('keeper', !!boss.gk); }
    if (boss.gk) {
      const po = Math.round(clamp(boss.poise / boss.poiseMax, 0, 1) * 100) + '%', st = boss.introT > 0 || boss.breakT > 0 || boss.ordeal ? 'guard' : boss.stagT > 0 ? 'stagger' : '';
      if (hudCache.poise !== po) { hudCache.poise = po; dom.bossPoise.style.width = po; }
      if (hudCache.bossSt !== st) { hudCache.bossSt = st; dom.bossbar.classList.toggle('guard', st === 'guard'); dom.bossbar.classList.toggle('stagger', st === 'stagger'); }
    }
    if (hudCache.boss !== pct) { hudCache.boss = pct; dom.bossFill.style.width = pct; }
  } else if (hudCache.bossShown !== false) {
    dom.bossbar.classList.add('hidden'); hudCache.bossShown = false;
  }
  sync_sector_hud(); sync_objective();
  G.lowHp = G.lowHp || { on: false };
  const lowNow = G.state === 'playing' && p.alive && p.hp < 30;
  if (lowNow !== G.lowHp.on) { G.lowHp.on = lowNow; dom.lowhp.classList.toggle('on', lowNow); }
}

const secCache = { tithe: -1, need: -1, tithePct: -1, open: null, press: -1, hot: null, score: -1, chainN: -1, chainT: -1, chainPct: -1, chainTier: -1, oc: '', ocOn: null, rip: null, dash: -1 };
function sync_sector_hud() {
  const S = G.sector; if (!S) return;
  const P = G.player;
  // tithe (campaign) or wave (endless / daily)
  const E = G.mode !== 'campaign' ? G.endless : null;
  if (secCache.waveMode !== !!E) {
    secCache.waveMode = !!E;
    dom.titheLbl.textContent = E ? 'WAVE' : 'TITHE';
    dom.titheSep.classList.toggle('hidden', !!E);
    dom.titheNeed.classList.toggle('hidden', !!E);
    dom.pressureRow.classList.toggle('hidden', !!E);
  }
  if (E) {
    if (E.wave !== secCache.tithe) { secCache.tithe = E.wave; dom.titheNum.textContent = String(E.wave); }
    const wp = E.waveTotal > 0 ? Math.round(clamp(E.waveKills / E.waveTotal, 0, 1) * 100) : (E.awaiting ? 0 : 100);
    if (wp !== secCache.tithePct) { secCache.tithePct = wp; dom.titheFill.style.width = wp + '%'; }
    const wready = E.awaiting || E.breather > 0;
    if (wready !== secCache.open) { secCache.open = wready; dom.tithe.classList.toggle('ready', wready); }
  } else {
    const tShow = Math.min(S.tithe, S.need);
    if (tShow !== secCache.tithe) { secCache.tithe = tShow; dom.titheNum.textContent = String(tShow); }
    if (S.need !== secCache.need) { secCache.need = S.need; dom.titheNeed.textContent = String(S.need); }
    const pct = S.need > 0 ? Math.round(tShow / S.need * 100) : 0;
    if (pct !== secCache.tithePct) { secCache.tithePct = pct; dom.titheFill.style.width = pct + '%'; }
    if (S.open !== secCache.open) { secCache.open = S.open; dom.tithe.classList.toggle('ready', S.open); }
  }
  // pressure
  const pr = Math.round(S.pressure);
  if (pr !== secCache.press) { secCache.press = pr; dom.pressureFill.style.width = clamp(pr, 0, 100) + '%'; }
  const hot = S.pressure >= 80 || S.surgeT > 0;
  if (hot !== secCache.hot) { secCache.hot = hot; dom.pressureRow.classList.toggle('hot', hot); }
  // score
  const sc = G.run.score + G.lv.score;
  if (sc !== secCache.score) { secCache.score = sc; dom.scoreNum.textContent = String(sc).padStart(6, '0'); }
  // chain
  const cn = G.chain;
  if (cn !== secCache.chainN) {
    secCache.chainN = cn;
    dom.chain.classList.toggle('hidden', cn < 2);
    dom.chainCount.textContent = '×' + cn;
  }
  const mult = chain_mult(cn);
  if (cn !== secCache.chainTier) {
    secCache.chainTier = cn;
    dom.chainTier.textContent = '×' + mult.toFixed(2);
    dom.chain.classList.remove('t2', 't3', 't4', 't5', 't6');
    const lvl = CHAIN_TIERS.reduce((a, [k]) => (cn >= k ? a + 1 : a), 0);
    if (lvl >= 1) dom.chain.classList.add('t' + (lvl + 1));
  }
  const cp = cn >= 2 ? Math.round(clamp(G.chainT / CHAIN_WINDOW, 0, 1) * 100) : 0;
  if (cp !== secCache.chainPct) { secCache.chainPct = cp; dom.chainFill.style.width = cp + '%'; }
  // overcharge
  const ocOn = G.overcharge > 0;
  if (ocOn !== secCache.ocOn) { secCache.ocOn = ocOn; dom.overcharge.classList.toggle('hidden', !ocOn); dom.ocEdge.classList.toggle('on', ocOn); }
  if (ocOn) { const s = G.overcharge.toFixed(1) + 's'; if (s !== secCache.oc) { secCache.oc = s; dom.ocT.textContent = s; } }
  // rip hint
  let rip = null;
  if (G.state === 'playing' && P.alive && G.ripCd <= 0) {
    const tgt = find_rip_target();
    if (tgt && tgt.gk) { if (tgt.stagT > 0) rip = 'rip'; } else if (tgt && tgt.hp <= (EMBER_RIP[tgt.type] || 0.3) * tgt.maxHp) rip = 'rip';
  }
  if (rip !== secCache.rip) { secCache.rip = rip; dom.ripHint.classList.toggle('hidden', !rip); }
  // dash pips
  const dmax = dash_max();
  const dch = P.dashCharge + (P.dashCharge < dmax ? clamp(P.dashRecharge / dash_recharge_time(), 0, 1) : 0);
  const dq = Math.floor(dch * 10 + 1e-6); // floor: 1.97 must not read as a full 2
  if (dq !== secCache.dash || secCache.dmax !== dmax) {
    secCache.dash = dq; secCache.dmax = dmax;
    for (let i = 0; i < dom.dashPips.length; i++) {
      const el = dom.dashPips[i]; if (!el) continue;
      el.style.display = i < dmax ? '' : 'none';
      el.classList.toggle('on', P.dashCharge > i);
      el.style.opacity = P.dashCharge > i ? '1' : (i === P.dashCharge ? String(clamp(0.22 + 0.78 * (P.dashRecharge / dash_recharge_time()), 0.2, 1)) : '0.3');
    }
  }
}

// one line that always says what to do next, and a marker on the gate once it matters
let objShown = '', wayOn = null;
function sync_objective() {
  const S = G.sector; let t = '';
  if (S && G.mode === 'campaign') {
    if (S.stage === 'feed') t = 'FEED THE GATE — ' + Math.max(0, S.need - S.tithe) + ' TITHE OWED';
    else if (S.stage === 'summon') t = 'ENTER THE GATE HALL';
    else if (S.stage === 'fight') t = G.keeper && G.keeper.ordeal ? 'IT CANNOT BE HURT — SURVIVE THE ROOM' : 'KILL THE GATEKEEPER';
    else t = G.exitHold > 0 ? 'DESCENDING…' : 'STAND IN THE GATE TO DESCEND';
  }
  if (t !== objShown) { objShown = t; dom.objective.textContent = t; dom.objective.classList.toggle('hidden', !t); dom.objective.classList.remove('new'); void dom.objective.offsetWidth; dom.objective.classList.add('new'); }
  const show = !!S && G.world && (S.stage === 'summon' || S.stage === 'open');
  const st = S ? S.stage : ''; if (hudCache.stage !== st) { hudCache.stage = st; dom.hud.dataset.stage = st; }
  if (show !== wayOn) { wayOn = show; dom.waypoint.classList.toggle('hidden', !show); }
  if (!show) return;
  const ex = G.world.exit, W = window.innerWidth, H = window.innerHeight, d = dist_to_player(ex.x, ex.z);
  _pv.set(ex.x, 2.6, ex.z).applyMatrix4(camera.matrixWorldInverse);
  const behind = _pv.z > -0.1; _pv.applyMatrix4(camera.projectionMatrix);
  let x = (behind ? -_pv.x : _pv.x) * 0.5 + 0.5, y = 0.5 - _pv.y * 0.5; if (behind) { x = x < 0.5 ? 0.04 : 0.96; y = 0.5; }
  dom.waypoint.style.transform = 'translate(' + (clamp(x, 0.04, 0.96) * W).toFixed(0) + 'px,' + (clamp(y, 0.16, 0.74) * H).toFixed(0) + 'px)';
  dom.waypoint.classList.toggle('open', S.stage === 'open');
  dom.wayText.textContent = Math.round(d) + ' M'; dom.waypoint.style.opacity = d < 5 ? 0 : 1;
  dom.wayRing.style.setProperty('--k', (G.exitHold || 0) / DESCEND_HOLD);
}

// ------------------------------------------------------------------ popups (floating text in screen space)
const _pv = new THREE.Vector3();
function popup_screen(text, cls = '', sx = window.innerWidth / 2, sy = window.innerHeight * 0.42, life = 0.9, size = 22) {
  if (!dom.popups) return;
  const el = document.createElement('div');
  el.className = 'popup' + (cls ? ' ' + cls : '');
  el.textContent = text;
  el.style.fontSize = size + 'px';
  dom.popups.appendChild(el);
  G.popups.push({ el, x: sx, y: sy, t: 0, life, drift: rand(-18, 18), rise: 44 + size * 1.2 });
  while (G.popups.length > 14) { const old = G.popups.shift(); if (old.el.parentNode) old.el.parentNode.removeChild(old.el); }
  el.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%)`;
}
function popup_world(x, y, z, text, cls = '', life = 0.85, size = 20) {
  _pv.set(x, y, z).project(camera);
  if (_pv.z > 1 || _pv.z < -1) return;
  const sx = (_pv.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-_pv.y * 0.5 + 0.5) * window.innerHeight;
  if (sx < -60 || sx > window.innerWidth + 60 || sy < -40 || sy > window.innerHeight + 40) return;
  popup_screen(text, cls, sx, sy, life, size);
}
function update_popups(rdt) {
  for (let i = G.popups.length - 1; i >= 0; i--) {
    const p = G.popups[i];
    p.t += rdt;
    const k = p.t / p.life;
    if (k >= 1) { if (p.el.parentNode) p.el.parentNode.removeChild(p.el); G.popups.splice(i, 1); continue; }
    const y = p.y - p.rise * (1 - Math.pow(1 - k, 2));
    const x = p.x + p.drift * k;
    const pop = k < 0.12 ? 1 + (1 - k / 0.12) * 0.5 : 1;
    const op = k < 0.08 ? k / 0.08 : k > 0.62 ? clamp(1 - (k - 0.62) / 0.38, 0, 1) : 1;
    p.el.style.opacity = op.toFixed(2);
    p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${pop.toFixed(2)})`;
  }
}
function clear_popups() {
  for (const p of G.popups) if (p.el.parentNode) p.el.parentNode.removeChild(p.el);
  G.popups.length = 0;
}
function show_banner(code, name, sub) {
  dom.bannerCode.textContent = code;
  dom.bannerName.textContent = name;
  dom.bannerSub.textContent = sub || '';
  dom.banner.classList.remove('show');
  void dom.banner.offsetWidth;
  dom.banner.classList.add('show');
}
// hit < crit < kill: a louder mark is never replaced by a quieter one while it shows
const MARKS = ['hit', 'crit', 'kill'];
function hit_marker(kind = 'hit') {
  const rank = MARKS.indexOf(kind);
  if (G.hitT > 0 && rank < (G.hitRank || 0)) return;
  G.hitRank = rank; G.hitT = kind === 'kill' ? 0.2 : 0.1;
  dom.crosshair.classList.remove(...MARKS); dom.crosshair.classList.add(kind);
}
function update_hit_marker(dt) {
  if (G.hitT > 0) {
    G.hitT -= dt;
    if (G.hitT <= 0) dom.crosshair.classList.remove(...MARKS);
  }
}

// ------------------------------------------------------------------ level lifecycle
function cleanup_level() {
  if (G.keeper || BOSS.sealed) BOSS.clear();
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
  G.enemies = []; G.corpses = []; G.pickups = []; G.projectiles = []; G.rockets = []; G.explosions = [];
  BOSS.clear(); DIRECTOR.clear(); holes.clear(); G.keeper = null;
  for (const s of G.dmgNums) s.el.remove(); G.dmgNums = [];
  for (const g of G.ghosts || []) { entityGroup.remove(g.sp); g.sp.material.dispose(); } G.ghosts = [];
  G.barrels = []; G.vents = []; G.fuses = []; G.pads = []; G.sector = null; clear_waves();
  clear_popups();
}

function load_level(index) {
  cleanup_level();
  G.levelIndex = index;
  // Procedural layout: cached per run so a restart replays the same sector,
  // while a new run (or a different seed) rebuilds it from scratch.
  const base = LEVELS[index];
  if (!G.maps) G.maps = {};
  let level = G.maps[index];
  if (!level) {
    level = generate_level(index, base, level_seed(G.runSeed || 1, index));
    G.maps[index] = level;
  }
  G.level = level;
  const omen = G.omen = omen_for(index), om = omen || {};
  G.swUsed = false; if (G.checkpoint && G.checkpoint.index !== index) G.checkpoint = null;
  scene.background = new THREE.Color(level.clearColor);
  // demons must read at the far end of a hall: lift the base light and push the fog back, keep the sector's colour
  const air = { tight: 0.7, mid: 1.1, huge: 1.75 }[level.size] || 1;
  scene.fog = new THREE.Fog(level.fogColor, level.fogNear * 0.7 * (om.fog || 1), level.fogFar * air * (om.fog || 1));
  ambient.color.setHex(level.ambient);
  ambient.intensity = 0.13 * (om.light || 1);
  G.world = new World(scene, index, level, textures); G.world.dim = om.light || 1;
  const endlessMode = G.mode !== 'campaign';
  const useRng = G.rng ? R : Math.random;
  const sectorHp = 1 + 0.06 * index;
  if (!endlessMode) {
    const rooms = G.world.boss_rooms || [];
    // the Cathedral belongs to the Warden; sectors with several bosses alternate, so no two halls in a row fight the same
    let bossN = 0;
    // only the nearest few are up when you land. The rest of the map's demons are the director's, and arrive in squads
    const sp = G.world.spawn, by = G.world.enemy_spawns.slice().sort((a, b) => Math.hypot(a.x - sp.x, a.z - sp.z) - Math.hypot(b.x - sp.x, b.z - sp.z)), first = 4 + Math.min(2, Math.floor(index / 2)) - (G.diffKey === 'grunt' ? 1 : 0);
    level.reserve = by.slice(first).filter((s) => s.type !== 'tyrant').flatMap((s) => (om.crowd && Math.random() < om.crowd ? [s.type, s.type] : [s.type]));
    for (const s of by.slice(0, first)) {
      const kind = s.type === 'tyrant' && (index === 3 || bossN++ % 2 === 1) ? 'warden' : s.type;
      const elite = s.type !== 'tyrant' && useRng() < G.diff.elite + (om.elite || 0);
      const volatile = (s.type === 'imp' && useRng() < 0.15) || (s.type !== 'tyrant' && useRng() < (om.volatile || 0));
      let bossRoom = null;
      if (s.type === 'tyrant') {
        for (const r of rooms) {
          if (s.cx >= r.x && s.cx < r.x + r.w && s.cz >= r.z && s.cz < r.z + r.h) { bossRoom = r; break; }
        }
      }
      const hpMul = s.type === 'tyrant' ? 1 + 0.04 * index : sectorHp;
      const opts = { elite, volatile, hpMul: hpMul * (s.type === 'tyrant' ? 1 : om.hp || 1), bossRoom };
      spawn_enemy(kind, s.x, s.z, { ...opts, aware: true }); // they heard the lift
      if (om.crowd && s.type !== 'tyrant' && Math.random() < om.crowd) {
        const a = rand(0, TAU), x = s.x + Math.cos(a) * 1.5, z = s.z + Math.sin(a) * 1.5;
        if (enemy_standable(x, z, 0.8)) spawn_enemy(kind, x, z, { hpMul: hpMul * om.hp });
      }
    }
    for (const s of G.world.pickup_spawns) {
      const pk = spawn_pickup(s.type, s.x, s.z);
      if (pk) pk.give = WEAPONS[s.type] ? 1 : G.diff.give;
      // a gun you already carry is always a rolled one here; new guns sometimes are
      if (pk && WEAPONS[s.type] && index > 0 && (G.weapons.owned[s.type] || Math.random() < 0.35)) dress_gun(pk, roll_mod(WEAPONS[s.type], Math.random, index * 0.08));
    }
  }
  for (const s of G.world.barrel_spawns) spawn_barrel(s.x, s.z);
  for (let k = 0, n = om.barrels || 0; k < 60 && n > 0; k++) {
    const r = pick(level.rooms), c = G.world.cell_center(r.x + randi(1, r.w - 2), r.z + randi(1, r.h - 2)), cc = G.world.cell_of(c.x, c.z);
    if (level.rows[cc.cz][cc.cx] !== '.' || G.world.floor_at(c.x, c.z) > 0 || Math.hypot(c.x - G.world.spawn.x, c.z - G.world.spawn.z) < 9 || G.barrels.some((b) => Math.hypot(b.x - c.x, b.z - c.z) < 3)) continue;
    spawn_barrel(c.x, c.z); n--;
  }
  for (const s of G.world.pad_spawns) spawn_pad(s.x, s.z);
  if (!endlessMode) for (const s of G.world.vent_spawns) spawn_vent(s.x, s.z);
  if (!endlessMode) place_echoes(level, index);
  G.sector = {
    need: endlessMode ? 0 : Math.round((TITHE_NEED + TITHE_STEP * index) * (om.crowd ? 1.15 : 1)), tithe: 0, stage: endlessMode ? 'waves' : 'feed', open: false, openedAt: 0, openT: 0,
    pressure: 18, surgeT: 0, surgeN: 0, lastKillT: -9, multi: 0, milestone: {},
  };

  const p = G.player;
  p.x = G.world.spawn.x; p.z = G.world.spawn.z; p.y = 0; p.vy = 0; p.vx = 0; p.vz = 0; p.stepOff = 0; G.coyote = 0;
  p.yaw = G.world.open_yaw(p.x, p.z); p.pitch = 0; p.onGround = true; p.dashT = 0; p.dashCd = 0; p.dashX = 0; p.dashZ = 0;
  p.dashCharge = dash_max(); p.dashRecharge = 0; p.graceT = 0; p.invulnT = 0;
  p.alive = true; p.jumpT = 0; G.heat = 0; G.exitHold = 0;
  if (has_pact('plated') && !endlessMode) p.armor = Math.max(40, p.armor);

  G.lv = { kills: 0, total: G.enemies.length + (endlessMode ? 0 : 1), time: 0, shots: 0, hits: 0, damage: 0, score: 0, rip: 0, bestChain: 0 };
  G.chain = 0; G.chainT = 0; G.chainBest = 0; G.chainTier = 0; G.overcharge = 0; G.ripCd = 0; G.hitstop = 0; G.slowmo = 0; G.lastPopupAt = 0;
  G.levelTime = 0; G.flowT = 0; G.flowCell = ''; G.exitT = 0; G.clearT = 0; G.deathT = 0;
  G.shake = 0; G.hurtT = 0; G.lavaT = 0; G.pickTick = 0; G.flashT = 0; G.hitT = 0; G.noAmmoT = 0; G.exitMsgT = 0; G.lockCooldownT = 0;
  reset_springs(); G.jumpBuf = 0;
  G.spin = 0; G.spinIdle = 0; G.recoil = 0; G.recoilPitch = 0; G.recoilYaw = 0; G.bloom = 0; G.burst = 0; G.burstT = 0; G.bobPhase = 0; G.bobAmt = 0; G.stepDist = 0; G.swayX = 0; G.swayY = 0;
  G.weaponCd = 0; G.secCd = 0; G.switchT = 1; G.weaponFlashT = 0; G.weaponFlashMax = 0.06;
  G.viewId = G.weapons.primary; G.viewHoldT = 0; G.primBuf = 0; G.secBuf = 0;
  G.bossEnemy = null; audio.tension = Math.min(audio.tension || 0, 0.25); G.rally = 0; G.rallyT = 0; G.farT = 5; G.scareT = 0; dom.whisper.classList.remove('on');
  beams.clear(); particles.clear(); ribs.clear();
  G.charge = G.ovh = G.jamT = G.rev = 0; G.novas = []; G.fires = []; G.sawHot = 0;
  vfx.clear();
  vfx.set_ambient(level.mood || (index === 2 ? 'ash' : index === 1 ? 'dust' : 'ember'));
  for (const ex of explosionSprites) { ex.active = false; ex.sp.visible = false; ex.mat.opacity = 0; }
  for (const l of explosionLights) { l.intensity = 0; l.userData.dur = 0; }
  for (const l of projLights) { l.intensity = 0; l.userData.owner = null; }
  muzzleLight.intensity = 0;
  // Gate always starts SEALED (red). Only a campaign sector's tithe opens it (green).
  G.world.set_exit_unlocked(false);
  G.dropPity = { hp: 0, ammo: 0 };
  G.laneSeq = 0;

  dom.lvlCode.textContent = level.code;
  dom.lvlName.textContent = level.name;
  dom.crosshair.classList.remove('hit');
  hudDirty = true;
  hudCache.hp = -2; hudCache.kills = -1; hudCache.bossShown = null; hudCache.bossName = '';
  rebuild_slots();
  RISK.setup(index); DIRECTOR.setup(); dom.hud.classList.toggle('blindfold', RISK.sin('blind'));
  update_hud(true);
  audio.set_track(level.music); audio.floor = { metal: 'metal', grate: 'metal', ash: 'wet' }[G.world.palette.floor] || 'stone';
  audio.set_scene({ amb: G.state === 'title' ? 'title' : 'amb' + index, war: 'war' + index, size: level.size || 'mid' });
}

// empty the rows so refresh_slots recreates them and re-collects the elements it toggles
function rebuild_slots() {
  dom.primarySlots.innerHTML = '';
  for (const k of Object.keys(slotEls)) delete slotEls[k];
  refresh_slots();
}

function save_snapshot() {
  G.snapshot = {
    hp: G.player.hp, armor: G.player.armor,
    weapons: { owned: { ...G.weapons.owned }, mods: { ...G.weapons.mods }, primary: G.weapons.primary, secondary: G.weapons.secondary },
    ammo: { ...G.ammo },
  };
}
function restore_snapshot() {
  const s = G.snapshot; if (!s) return;
  G.player.hp = s.hp; G.player.armor = s.armor;
  G.weapons.owned = { ...s.weapons.owned }; G.weapons.mods = { ...s.weapons.mods };
  G.weapons.primary = s.weapons.primary; G.weapons.secondary = s.weapons.secondary;
  G.ammo = { ...s.ammo };
  // a retry is always winnable, however badly the last sector ended
  G.player.hp = Math.max(ENTRY.retryHp, G.player.hp);
  G.ammo.ripper = Math.max(ENTRY.ripper, G.ammo.ripper); G.ammo.rockets = Math.max(ENTRY.rockets, G.ammo.rockets);
}

// ------------------------------------------------------------------ entities: demons
function spawn_enemy(type, x, z, opts = {}) {
  const breed = opts.keeper || opts.plain ? null : opts.breed || roll_breed(type);
  const base = ENEMY_DEFS[type], art = enemyArt[type];
  // no two bodies alike: size drifts a little (and carries health and pace with it), breeds and keepers change it a lot
  const size = opts.keeper ? 1.22 : base.boss ? 1 : rand(0.92, 1.1) * (breed ? breed.size : 1);
  const def = { ...base, ...(breed ? breed.def : null), height: base.height * size, radius: base.radius * (opts.keeper ? 1.15 : Math.min(size, 1.12)) };
  if (breed) def.label = breed.label;
  const mat = new THREE.SpriteMaterial({ map: art.frames.walkA, transparent: true, alphaTest: 0.35, depthWrite: true });
  const sprite = new THREE.Sprite(mat);
  const img = art.frames.walkA.image;
  const w = def.height * (img.width / img.height);
  sprite.scale.set(w, def.height, 1);
  const gy = G.world.floor_at(x, z);
  sprite.position.set(x, gy + def.height / 2, z);
  entityGroup.add(sprite);
  const sgeo = new THREE.PlaneGeometry(def.radius * 2.8, def.radius * 2.8);
  const smat = new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, opacity: 0.82, depthWrite: false });
  const shadow = new THREE.Mesh(sgeo, smat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(x, G.world.is_lava_cell(Math.floor((x - G.world.ox) / CELL), Math.floor((z - G.world.oz) / CELL)) ? 0.07 : 0.028, z);
  entityGroup.add(shadow);
  const e = {
    type, def, art, x, z, y: gy + (def.fly ? def.flyH : 0), vy: 0, hp: def.hp, maxHp: def.hp, alive: true, aware: false,
    state: 'idle', stateT: 0, attackCd: rand(0.35, 1.1), animT: rand(0, 5), flash: 0,
    mat, sprite, shadow, radius: def.radius, height: def.height, sprW: w,
    strafe: Math.random() < 0.5 ? 1 : -1, strafeT: rand(0.7, 2.1), frameName: 'walkA',
    dyingT: 0, corpseMade: false, moveSpeed: 0, attackKind: null, deadT: 0, hitPlayerOnce: false,
    elite: false, volatile: false, fromVent: !!opts.fromVent, fromSurge: !!opts.fromSurge, noCredit: false, cause: null, spawnT: 0,
    chargeCd: rand(1.2, 2.4), chargeT: 0, chargeX: 0, chargeZ: 0, lungeCd: rand(1.5, 3), aggroT: 0, addCd: 0,
    // lane -1 left / 0 direct / +1 right — drives which flow field the demon follows
    lane: opts.lane !== undefined ? opts.lane : ((G.laneSeq++) % 3) - 1,
    bossRoom: opts.bossRoom || null, phase: 1, summoned: false, kvx: 0, kvz: 0, kHot: 0, sq: 0, sqV: 0, dieY: 0, dieV: 0, dieSpin: 0, spawnMax: 0, flyT: rand(0, TAU), chargeAim: 0,
  };
  e.size = size; e.breed = breed ? breed.id : null;
  const shade = def.boss ? 0 : 0.12, warm = rand(-shade, shade);
  e.tint = breed ? breed.tint.slice() : [1 + warm, 1 - Math.abs(warm) * 0.5, 1 - warm];
  if (!def.boss) { opts.hpMul = (opts.hpMul || 1) * (0.6 + 0.4 * size) * (breed ? breed.hp : 1); opts.speedMul = (opts.speedMul || 1) * (1.5 - 0.5 * Math.min(size, 1.12)); }
  if (breed && breed.volatile) opts.volatile = true;
  // ---- hellbound elite: bigger, gold-red, tankier, faster, double tithe & score
  if (opts.keeper) {
    const glowMat = new THREE.SpriteMaterial({ map: textures.glow.white, color: 0xffffff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
    const glow = new THREE.Sprite(glowMat); glow.renderOrder = 2; glow.position.set(x, 1, z); entityGroup.add(glow); e.glow = glow; e.glowMat = glowMat;
  }
  if (opts.elite && !def.boss) {
    e.elite = true;
    e.curse = opts.curse !== undefined ? opts.curse : roll_curse();
    const hpMul = 1.55;
    e.maxHp = e.hp = Math.round(def.hp * hpMul * (opts.hpMul || 1));
    e.speedMul = 1.18 * (opts.speedMul || 1);
    const glowMat = new THREE.SpriteMaterial({ map: e.curse ? textures.glow.white : textures.glow.orange, color: e.curse ? CURSES[e.curse].color : 0xffa030, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(w * 2.1, def.height * 1.55, 1);
    glow.position.set(x, def.height * 0.52, z);
    glow.renderOrder = 2;
    entityGroup.add(glow);
    e.glow = glow; e.glowMat = glowMat;
  } else {
    if (opts.hpMul) e.maxHp = e.hp = Math.round(def.hp * opts.hpMul);
    if (opts.speedMul) e.speedMul = opts.speedMul;
  }
  e.dmgMul = opts.dmgMul || 1;
  if (opts.wave) e.wave = opts.wave;
  if (opts.spawnT) e.spawnT = opts.spawnT;
  if (opts.volatile) {
    e.volatile = true;
    // ember core: reads as a walking bomb across the room
    const gmat = new THREE.SpriteMaterial({ map: textures.glow.orange, color: 0xff5a1e, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.Sprite(gmat);
    g.scale.set(w * 1.5, def.height * 1.15, 1);
    g.position.set(x, def.height * 0.5, z);
    g.renderOrder = 2;
    entityGroup.add(g);
    e.emberGlow = g; e.emberMat = gmat;
    e.tint = [e.tint[0], e.tint[1] * 0.72, e.tint[2] * 0.5];
  }
  e.mat.color.setRGB(...e.tint);
  if (opts.aware) { e.aware = true; e.state = 'chase'; }
  if (opts.aggroT) e.aggroT = opts.aggroT;
  G.enemies.push(e);
  return e;
}

// one-trait elites from sector 3 (or wave 6) on; each asks for a different answer
const CURSES = {
  ironhide: { label: 'IRONHIDE', color: 0xa8c4d8 }, // shrugs off bullets: use blasts, beams or RIP
  blink: { label: 'BLINKING', color: 0xb060ff },    // side-steps when hit: lead it or burst it
  frenzy: { label: 'FRENZIED', color: 0xff3018 },   // speeds up below half health: finish it
};
function roll_curse() {
  const deep = G.endless ? G.endless.wave >= 6 : (G.levelIndex || 0) >= 2;
  return deep && Math.random() < 0.4 ? pick(Object.keys(CURSES)) : null;
}
function blink_enemy(e) {
  const P = G.player, dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1;
  for (const s of Math.random() < 0.5 ? [1, -1] : [-1, 1]) for (const r of [4.5, 3]) {
    const x = e.x - dz / d * r * s, z = e.z + dx / d * r * s;
    if (!enemy_standable(x, z, e.radius) || !G.world.los(e.x, e.z, x, z)) continue;
    const gy = e.y + e.height * 0.5;
    vfx.flash(e.x, gy, e.z, 2.6, 0xb060ff, 0.14); vfx.streak(e.x, gy, e.z, x - e.x, 0, z - e.z, [0.7, 0.4, 1], { len: r, life: 0.16, n: 4, speed: 0, spread: 0.12 });
    e.x = x; e.z = z; if (!e.def.fly) e.y = G.world.floor_at(x, z);
    vfx.embers(x, gy, z, 10, [0.75, 0.45, 1], { speed: 5, life: 0.4 });
    sfx_at('dash', x, z, 0.8, 1.4);
    e.blinkCd = 1.8; return;
  }
}


const KNOCK = { grunt: 1, imp: 1, hound: 1.25, wisp: 1.4, brute: 0.4, tyrant: 0.08, warden: 0.08, seraph: 0.08, matron: 0.08, judge: 0.05, tomb: 0, eye: 0, egg: 0 };
// impulse in m/s along (dx,dz); also squashes the sprite so the hit reads even when the body barely moves
function knock_enemy(e, dx, dz, power, hot = false) {
  const l = Math.hypot(dx, dz), m = power * (KNOCK[e.type] || 1) * (e.elite ? 0.7 : 1);
  if (l > 0.001) { e.kvx = clamp(e.kvx + dx / l * m, -22, 22); e.kvz = clamp(e.kvz + dz / l * m, -22, 22); }
  if (hot) e.kHot = 0.5; // only blasts and shoves may push a demon into lava; stray bullets may not
  e.sqV = clamp(e.sqV + 2.2 + power * 0.9, -9, 9);
}
function update_enemy_knock(e, dt) {
  if (e.kHot > 0) e.kHot -= dt;
  if (Math.abs(e.kvx) + Math.abs(e.kvz) < 0.05) { e.kvx = e.kvz = 0; return; }
  const [x, z] = G.world.resolve_circle(e.x + e.kvx * dt, e.z + e.kvz * dt, e.radius);
  if (e.def.fly || !e.alive || e.kHot > 0 || enemy_standable(x, z, e.radius)) { e.x = x; e.z = z; } else { e.kvx = e.kvz = 0; }
  const k = Math.exp(-dt * (e.alive ? 9 : 4));
  e.kvx *= k; e.kvz *= k;
}

// feet on the ground: fall off ledges, get lifted onto half steps
function update_enemy_ground(e, dt) {
  if (e.def.fly || e.leapT > 0) return;
  const g = G.world.floor_at(e.x, e.z);
  if (e.vy > 0 || e.y > g) {
    e.vy -= 26 * dt; e.y += e.vy * dt;
    if (e.y <= g && e.vy <= 0) {
      if (e.vy < -5) { e.sqV += 4; vfx.puff(e.x, g + 0.15, e.z, 2, { speed: 1.8, life: 0.4, size: 0.4, size1: 1.2, up: 0.3, alpha: 0.3 }); }
      e.y = g; e.vy = 0;
    }
  } else if (e.y < g) e.y = Math.min(g, e.y + 8 * dt);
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
  if (e.curse) popup_world(e.x, e.y + e.height + 0.8, e.z, CURSES[e.curse].label, 'gold', 1.3, 20);
  if (e.def.boss) { audio.play(boss_roar(e), 0.95, 1); G.shake = Math.max(G.shake, 0.35); }
  else if (audio.voice_name(e.type, 'see')) voice(e, 'see', 0.8);
}
// every kind of demon has its own throat
function voice(e, what, vol) { sfx_at(audio.voice_name(e.type, what), e.x, e.z, vol, rand(0.9, 1.1) / Math.sqrt(e.size || 1)); }

function alert_noise(x, z, radius) {
  for (const e of G.enemies) {
    if (!e.alive || e.aware) continue;
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < radius && (d < radius * 0.5 || G.world.los(x, z, e.x, e.z))) alert_enemy(e);
  }
}

// Dead demons used to stay in G.enemies forever, so the vent and surge caps filled up with corpses
// and spawning silently stopped mid-sector. Drop them as soon as the death animation is over.
const MAX_CORPSES = 48;
function sweep_dead() {
  let gone = false;
  for (const e of G.enemies) {
    if (e.alive || !e.corpseMade) continue;
    gone = true;
    for (const [s, m] of [[e.glow, e.glowMat], [e.emberGlow, e.emberMat]]) if (s) { entityGroup.remove(s); m.dispose(); }
  }
  if (gone) G.enemies = G.enemies.filter((e) => e.alive || !e.corpseMade);
  while (G.corpses.length > MAX_CORPSES) {
    const m = G.corpses.shift();
    entityGroup.remove(m); m.geometry.dispose(); m.material.dispose();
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
  m.position.set(e.x, G.world.floor_at(e.x, e.z) + (G.world.is_lava_cell(c.cx, c.cz) ? 0.11 : 0.055), e.z);
  entityGroup.add(m);
  G.corpses.push(m);
}

function chain_tier_index(n) { return CHAIN_TIERS.reduce((a, [k]) => (n >= k ? a + 1 : a), 0); }

function add_ammo_reserve(db, ds, dr, dc, dv = 0) {
  const A = G.ammo;
  if (db) A.ripper = Math.min(AMMO_CAP.ripper, A.ripper + db);
  if (dv) A.vulcan = Math.min(AMMO_CAP.vulcan, A.vulcan + dv);
  if (ds) A.shells = Math.min(AMMO_CAP.shells, A.shells + ds);
  if (dr) A.rockets = Math.min(AMMO_CAP.rockets, A.rockets + dr);
  if (dc) A.cells = Math.min(AMMO_CAP.cells, A.cells + dc);
}

function add_tithe(n, e) {
  const S = G.sector; if (!S) return;
  S.tithe += n;
  if (S.tithe >= S.need && S.stage === 'feed') {
    S.stage = 'summon';
    G.world.set_exit_state('summon');
    audio.play('tithe', 0.95, 1); audio.play('surge', 0.7, 0.7);
    say('TITHE PAID — GET TO THE GATE HALL. They will not stop coming until you do.', 'good', 5000); BOSS.call();
    popup_screen('THE KEEPER STIRS', 'gold', window.innerWidth / 2, window.innerHeight * 0.27, 1.7, 36);
    G.shake = Math.max(G.shake, 0.3);
    if (e) popup_world(e.x, e.y + e.height + 1.4, e.z, 'TITHE', 'gold', 1.1, 24);
  } else if (S.open && e) {
    popup_world(e.x, e.y + e.height + 1.2, e.z, '+' + n + ' TITHE', 'gold', 0.7, 16);
  }
}

// the keeper is dead: the gate opens and stays open. Leaving is a choice, not an accident.
function gate_open(e) {
  const S = G.sector; if (!S || S.open) return;
  S.stage = 'open'; S.open = true; S.openedAt = G.rt; S.pressure = 0; G.checkpoint = null; G.exitHold = 0;
  G.world.set_exit_state('open'); audio.play('exit_unlock', 1, 1); audio.play('tithe', 0.95, 0.8);
  popup_screen('THE GATE IS OPEN', 'gold', window.innerWidth / 2, window.innerHeight * 0.27, 2.2, 38);
  say('THE GATE IS OPEN — STAND IN IT TO DESCEND. Every second you stay pays GREED. Something can smell it.', 'good', 6500);
  if (e) popup_world(e.x, e.y + 3, e.z, 'KEEPER SLAIN', 'gold', 1.6, 32);
  RISK.on_gate();
}
function clear_shots() { for (const p of G.projectiles) remove_projectile_visual(p); G.projectiles.length = 0; clear_waves(); }
function toss_near(type, x, z, r0, r1) {
  for (let k = 0; k < 24; k++) {
    const a = rand(0, TAU), r = rand(r0, r1), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, c = G.world.cell_of(px, pz);
    if (G.world.is_solid(c.cx, c.cz) || G.world.is_lava_cell(c.cx, c.cz)) continue;
    const p = toss_pickup(spawn_pickup(type, px, pz), 2.6); if (p) p.give = G.diff.give; return p;
  }
  return null;
}

// ------------------------------------------------------------------ rolled guns on the floor
function dress_gun(p, mod) {
  const r = RARITY[mod.tier]; p.mod = mod; p.haloMat.color.setHex(r.hex); p.haloMat.map = textures.glow.white; p.haloMat.opacity = 0.7;
  // a shaft of light, so a drop reads from across the hall
  const mat = new THREE.SpriteMaterial({ map: textures.glow.white, color: r.hex, transparent: true, opacity: 0.35 + mod.tier * 0.12, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(mat); s.scale.set(0.8 + mod.tier * 0.25, 7, 1); s.position.set(p.x, 2.6, p.z); s.renderOrder = 2; entityGroup.add(s); p.shaft = s;
  return p;
}
function drop_gun(x, z, luck = 0) {
  const id = pick(Object.keys(G.weapons.owned).filter((k) => G.weapons.owned[k]));
  const p = toss_near(id, x, z, 0.2, 1.6); if (!p) return null;
  dress_gun(p, roll_mod(WEAPONS[id], Math.random, luck)); audio.play('weapon_pickup', 0.35, 1.5);
  return p;
}
function claim_gun(p) {
  const id = p.type, W = G.weapons, old = W.mods[id], w = WEAPONS[id], fresh = !W.owned[id];
  W.owned[id] = true; W.mods[id] = p.mod;
  const fill = has_pact('scavenger') ? 1 : 0.25; G.ammo[w.ammo] = Math.min(AMMO_CAP[w.ammo], Math.max(G.ammo[w.ammo] | 0, Math.round((G.ammo[w.ammo] | 0) + AMMO_CAP[w.ammo] * fill)));
  if ((w.cat === 'primary' ? W.primary : W.secondary) !== id) equip_weapon(id); else { G.switchT = 0; set_view(id, 0, 0); }
  const r = RARITY[p.mod.tier];
  say(r.name + ': ' + p.mod.name + ' — ' + mod_text(p.mod), 'good', 5200);
  popup_screen(p.mod.name, 'gold', window.innerWidth / 2, window.innerHeight * 0.3, 1.5, 30);
  audio.play('weapon_pickup', 0.9, 1 + p.mod.tier * 0.12); if (fresh) audio.play('arm', 0.7, 1);
  dom.pickflash.classList.add('on'); setTimeout(() => dom.pickflash.classList.remove('on'), 90);
  if (old) { const d = spawn_pickup(id, p.x, p.z); if (d) dress_gun(d, old); }
  G.gunLabel = null; update_hud(true);
}
// R takes the gun you are standing at; a gun with nothing rolled on it yet is upgraded by walking over
function near_gun() {
  const P = G.player; let best = null, bd = 3.2;
  for (const p of G.pickups) if (p.mod && !p.taken && Math.abs(P.y - p.gy) < 2) { const d = Math.hypot(P.x - p.x, P.z - p.z); if (d < bd) { bd = d; best = p; } }
  return best;
}
function take_gun() {
  if (G.state !== 'playing') return;
  if (RISK.use()) return;
  const p = near_gun(); if (!p) return;
  remove_pickup(p); if (p.mimic) RISK.mimic(p); else claim_gun(p);
}
function update_gun_label() {
  const p = G.state === 'playing' ? near_gun() : null;
  if (p === G.gunLabel) return;
  G.gunLabel = p; dom.gunLabel.classList.toggle('hidden', !p); if (!p) return;
  const r = RARITY[p.mod.tier], cur = G.weapons.mods[p.type];
  dom.gunLabel.style.setProperty('--c', r.color);
  dom.gunLabel.innerHTML = '<b>' + p.mod.name + '</b><small>' + r.name + ' ' + WEAPONS[p.type].name + '</small><span>' + p.mod.traits.map((t) => mod_text({ traits: [t] })).join('<br>') + '</span>'
    + '<em><kbd>' + bind_label('swap') + '</kbd> TAKE' + (cur ? ' — replaces ' + cur.name + ' (' + mod_text(cur) + ')' : '') + '</em>';
}

// ------------------------------------------------------------------ jump pads
const padGeo = new THREE.PlaneGeometry(2.6, 2.6); padGeo.rotateX(-Math.PI / 2);
let padTex = null;
function spawn_pad(x, z) {
  padTex = padTex || make_prop_tex((g) => {
    g.fillStyle = '#16202a'; g.beginPath(); g.arc(32, 32, 31, 0, TAU); g.fill();
    g.strokeStyle = '#5ae6ff'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 28, 0, TAU); g.stroke();
    g.lineWidth = 5; for (const y of [40, 29, 18]) { g.beginPath(); g.moveTo(18, y + 7); g.lineTo(32, y - 4); g.lineTo(46, y + 7); g.stroke(); }
  }, 64, 64);
  const mat = new THREE.MeshBasicMaterial({ map: padTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const m = new THREE.Mesh(padGeo.clone(), mat); m.position.set(x, 0.05, z); m.renderOrder = 1; entityGroup.add(m);
  const hm = new THREE.SpriteMaterial({ map: textures.glow.cyan, color: 0x50d8ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
  const h = new THREE.Sprite(hm); h.scale.set(3.4, 2.2, 1); h.position.set(x, 0.5, z); h.renderOrder = 2; entityGroup.add(h);
  G.pads.push({ x, z, mat, hm, t: 0 });
}
function update_pads(dt) {
  const P = G.player;
  for (const p of G.pads) {
    p.t = Math.max(0, p.t - dt); p.hm.opacity = 0.32 + Math.sin(G.time * 4 + p.x) * 0.1 + p.t;
    if (Math.random() < dt * 5) vfx.add.spawn(p.x + rand(-0.9, 0.9), 0.1, p.z + rand(-0.9, 0.9), 0, rand(2, 4), 0, 0.5, 0.35, 0.9, 1, 0.12, 0.02, 0, 1, 0, 1);
    if (p.t > 0 || !P.onGround || P.y > 0.3 || Math.hypot(P.x - p.x, P.z - p.z) > 1.25) continue;
    p.t = 0.5; P.vy = 13.4 * Math.sqrt((G.omen && G.omen.grav) || 1); P.y += 0.05; P.onGround = false; G.coyote = 0; P.dashT = 0;
    FEEL.dip.v -= 5; FEEL.fov.v += 160; FEEL.gunY.v += 420; audio.play('dash', 0.8, 1.5); audio.play('bounce', 0.8, 0.7);
    vfx.ring(p.x, p.z, 0.4, 3.4, 0.35, 0x60e0ff); vfx.embers(p.x, 0.3, p.z, 12, [0.4, 0.9, 1], { speed: 5, life: 0.5, up: 5 });
  }
}

function apply_milestone(m) {
  const P = G.player;
  const cx = window.innerWidth / 2, cy = window.innerHeight * 0.33;
  if (m === 5) {
    P.hp = Math.min(PLAYER.maxHp, P.hp + 12);
    audio.play('feed', 0.85, 1);
    popup_screen('FEED  +12 HP', 'green', cx, cy, 1.15, 28);
    say('CHAIN 5 — FEED', 'good', 1800);
  } else if (m === 10) {
    add_ammo_reserve(24, 6, 3, 3, 30);
    if (G.weapons.owned.railgun) G.ammo.slugs = Math.min(AMMO_CAP.slugs, G.ammo.slugs + 3);
    if (G.weapons.owned.pyre) G.ammo.fuel = Math.min(AMMO_CAP.fuel, G.ammo.fuel + 40);
    if (G.weapons.owned.sawmill) G.ammo.saws = Math.min(AMMO_CAP.saws, G.ammo.saws + 1);
    audio.play('arm', 0.9, 1);
    popup_screen('ARM  +AMMO', 'cyan', cx, cy, 1.15, 28);
    say('CHAIN 10 — ARM', 'good', 1800);
  } else if (m === 15) {
    G.overcharge = Math.max(G.overcharge, 6 + (has_pact('cool_head') ? 2.5 : 0));
    audio.play('overcharge', 0.95, 1);
    G.shake = Math.max(G.shake, 0.32);
    popup_screen('OVERCHARGE', 'gold', cx, cy, 1.4, 38);
    say('OVERCHARGE — FREE AMMO, +50% FIRE RATE, +12% SPEED', 'good', 2800);
  } else if (m === 25) {
    G.overcharge = Math.max(G.overcharge, 8 + (has_pact('cool_head') ? 2.5 : 0));
    audio.play('overcharge', 1.0, 0.82);
    G.shake = Math.max(G.shake, 0.4);
    popup_screen("GATE'S FAVOR", 'gold', cx, cy, 1.6, 42);
    say("GATE'S FAVOR — OVERCHARGE 8s, SCORE ×3", 'good', 3200);
  }
}

function kill_enemy(e, dx = 0, dz = 0, cause = {}) {
  if (!e.alive) return;
  const pk = cause.type || 'bullet'; // bullet | beam | explosion | rip | lava | barrel | fuse
  const playerKill = !e.noCredit && pk !== 'lava';
  e.alive = false; e.hp = 0; e.aware = true; e.state = 'dying'; e.dyingT = 0.36; e.cause = pk;
  // thrown along the killing blow: hop, tumble, slide, then flatten into the corpse
  {
    const l = Math.hypot(dx, dz) || 1, w = KNOCK[e.type] || 1, big = pk === 'explosion' || pk === 'barrel' || pk === 'fuse' || pk === 'rip';
    const push = (big ? 9 : pk === 'beam' ? 7 : 4.5) * Math.sqrt(w);
    e.kvx = dx / l * push; e.kvz = dz / l * push;
    e.dieV = (big ? 7 : 3.4) * Math.sqrt(w); e.dieY = e.y;
    e.dieSpin = rand(1.6, 3.4) * (Math.random() < 0.5 ? -1 : 1) * Math.sqrt(w);
  }
  e.shadow.visible = false;
  if (e.glow) e.glow.visible = false;
  if (e.emberGlow) e.emberGlow.visible = false;
  set_enemy_frame(e, 'walkA');
  G.lv.kills++;
  hudDirty = true;

  if (e.def.boss) {
    audio.play('tyrant_die', 1.0, 1);
    say((e.title || e.def.label) + ' SLAIN', 'good', 4200);
    G.shake = Math.max(G.shake, 0.8);
    spawn_explosion(e.x, 2.2, e.z, 1.8);
    particles.burst(e.x, 2.2, e.z, 36, { speed: 10, life: 0.9, up: 2.5, cols: [[1, 0.45, 0.12], [1, 0.82, 0.4], [0.65, 0.1, 0.04]] });
    vfx.ring(e.x, e.z, 1.2, 11, 0.62, 0xffb040);
    vfx.ring(e.x, e.z, 0.8, 7, 0.42, 0xff5020, { delay: 0.08 });
    vfx.flash(e.x, 2.4, e.z, 10, 0xffd070, 0.24);
    vfx.puff(e.x, 1.8, e.z, 12, { speed: 3, life: 1.6, size: 1.2, size1: 3.6, up: 1.4 });
    vfx.decal('scorch', e.x, e.z, 5.5, 0.03);
    vfx.decal('crack', e.x + rand(-0.6, 0.6), e.z + rand(-0.5, 0.5), 4.2, 0.028);
    vfx.embers(e.x, 2.2, e.z, 26, [1, 0.62, 0.24], { speed: 11, life: 0.85, size: 0.26, up: 2.6, gravity: 4 });
    vfx.streak(e.x, 2.2, e.z, 0, 1, 0, [1, 0.7, 0.3], { len: 7, life: 0.3, n: 5, speed: 0, spread: 1 });
    G.flashT = Math.max(G.flashT, 0.2);
  } else {
    voice(e, 'die', e.type === 'brute' ? 1 : 0.8); sfx_at('gib', e.x, e.z, pk === 'explosion' || pk === 'rip' ? 0.9 : 0.55, rand(0.85, 1.15));
    const gy = e.y + e.height * 0.55;
    particles.burst(e.x, gy, e.z, 14, { speed: 4.5, life: 0.5, up: 1.4, cols: [[0.75, 0.05, 0.03], [0.5, 0.02, 0.02], [0.9, 0.2, 0.06]] });
    const gore = e.type === 'brute' ? 24 : e.type === 'hound' ? 9 : 14;
    vfx.blood(e.x, gy, e.z, dx * 0.6, dz * 0.6, gore);
    vfx.debris(e.x, e.y + e.height * 0.5, e.z, e.type === 'brute' ? 10 : 5, [[0.45, 0.04, 0.04], [0.25, 0.02, 0.02], [0.62, 0.12, 0.08]], 5.5, { life: 0.9, size: 0.13 });
    // death pop: hot ring, ember spray along the killing blow, short mist
    const killCol = pk === 'rip' ? [1, 0.9, 0.62] : pk === 'beam' ? [0.55, 0.9, 1] : pk === 'lava' ? [1, 0.5, 0.14] : [1, 0.66, 0.28];
    vfx.ring(e.x, e.z, 0.4, e.type === 'brute' ? 4.6 : 3.1, 0.36, pk === 'beam' ? 0x66d0ff : 0xffa040);
    vfx.embers(e.x, gy, e.z, e.type === 'brute' ? 16 : 9, killCol, { speed: e.type === 'brute' ? 8.5 : 6.2, life: 0.6, up: 1.8, gravity: 6 });
    vfx.streak(e.x, gy, e.z, dx || rand(-1, 1), 0.4, dz || rand(-1, 1), killCol, { len: 1.8, life: 0.13, n: 2, speed: 26, spread: 0.7 });
    if (e.type === 'brute') { vfx.flash(e.x, gy, e.z, 2.4, 0xffc060, 0.12); vfx.puff(e.x, gy, e.z, 4, { speed: 2.2, life: 0.9, size: 0.8, size1: 2.4, up: 1.2, cols: [[0.4, 0.28, 0.24], [0.3, 0.2, 0.18]], alpha: 0.4 }); }
    const cc = G.world.cell_of(e.x, e.z);
    if (!G.world.is_lava_cell(cc.cx, cc.cz)) vfx.decal('blood', e.x + rand(-0.7, 0.7), e.z + rand(-0.7, 0.7), 1.4 + Math.random() * (e.type === 'brute' ? 2.2 : 1.1), 0.032);
  }
  if (e.elite) {
    audio.play('brute_growl', 0.75, 0.72);
    particles.burst(e.x, e.y + e.height * 0.6, e.z, 22, { speed: 6.5, life: 0.6, up: 2.2, cols: [[1, 0.72, 0.2], [1, 0.9, 0.5], [0.9, 0.3, 0.05]] });
    vfx.ring(e.x, e.z, 0.5, 4.2, 0.4, 0xffc040);
    vfx.burst(e.x, e.y + e.height * 0.55, e.z, 18, { speed: 6.5, life: 0.6, up: 1.6, cols: [[1, 0.78, 0.25], [1, 0.95, 0.55], [1, 0.45, 0.1]], size: 0.2, size1: 0.04 });
  }

  const P = G.player, S = G.sector;
  if (G.endless && e.wave) G.endless.waveKills++;
  if (playerKill && G.state === 'playing') { hit_marker('kill'); audio.play('kill_tick', 0.5, 1 + Math.min(G.chain, 20) * 0.02); }
  if (playerKill && S) {
    // ---- chain: kill opens/refreshes a window, each kill inside it +1
    if (G.chainT > 0) G.chain++; else { G.chain = 1; S.milestone = {}; }
    DIRECTOR.on_kill(); G.chainT = CHAIN_WINDOW + (has_pact('cool_head') ? 0.4 : 0);
    if (G.chain > G.lv.bestChain) G.lv.bestChain = G.chain;
    if (G.chain > G.run.bestChain) G.run.bestChain = G.chain;

    // ---- combo bonuses
    let bonus = 0; const tags = [];
    if (pk === 'rip') { bonus += 0.5; tags.push('RIP +50%'); }
    if (cause.crit) { bonus += 0.25; tags.push('HEADSHOT +25%'); }
    if (P.dashT > 0) { bonus += 0.3; tags.push('DASH-KILL +30%'); }
    if (!P.onGround) { bonus += 0.25; tags.push('AERIAL +25%'); }
    if (pk === 'bullet' || pk === 'beam') {
      if (Math.hypot(e.x - P.x, e.z - P.z) > 22) { bonus += 0.25; tags.push('LONGSHOT +25%'); }
    }
    if (pk === 'barrel') { bonus += 0.75; tags.push('BARREL KILL +75%'); }
    if (pk === 'lava') { bonus += 0.75; tags.push('LAVA KILL +75%'); }
    if (pk === 'fuse') { bonus += 0.75; tags.push('VOLATILE +75%'); }
    if (G.rt - S.lastKillT <= 0.45) S.multi++; else S.multi = 1;
    S.lastKillT = G.rt;
    if (S.multi >= 2) { bonus += 0.5; tags.push('MULTIKILL ×' + S.multi + ' +50%'); }

    // ---- score
    const cm = chain_mult(G.chain);
    const base = (SCORE[e.type] || 100) * (e.elite ? 2 : 1) * (e.curse ? 1.5 : 1) * (e.breed ? 1.3 : 1) * (e.gk ? 3 : 1) * ((G.omen && G.omen.score) || 1);
    const waveMul = G.endless ? 1 + 0.12 * (G.endless.wave - 1) : 1;
    const pts = Math.round(base * cm * (1 + bonus) * G.diff.score * waveMul * (has_pact('greed') ? 1.35 : 1) * RISK.mul());
    G.lv.score += pts; RISK.on_kill(e); CODEX.on_kill(e);
    const tier = chain_tier_index(G.chain);
    popup_world(e.x, e.y + e.height + 0.45, e.z, '+' + pts, tier >= 3 ? 'gold' : '', 0.8, 20 + Math.min(14, tier * 2));
    if (tags.length) popup_screen(tags.join('   '), 'gold', window.innerWidth / 2, window.innerHeight / 2 - 120, 1.0, 17);
    if (tier > G.chainTier) {
      G.chainTier = tier;
      audio.play('chain', 0.6, 1 + tier * 0.07);
      dom.chain.classList.remove('pop'); void dom.chain.offsetWidth; dom.chain.classList.add('pop');
      say('CHAIN ×' + G.chain + ' — SCORE ×' + cm.toFixed(2), 'good', 1500);
    }

    // ---- milestones, once per chain
    for (const m of CHAIN_MILESTONES) {
      if (G.chain >= m && !S.milestone[m]) { S.milestone[m] = true; apply_milestone(m); }
    }

    // ---- tithe (campaign only; endless pays in score + pacts)
    if (G.mode === 'campaign' && !e.gk && !e.noTithe) add_tithe((TITHE[e.type] || 1) * (e.elite ? 2 : 1), e);

    // ---- pressure vent
    S.pressure = Math.max(0, S.pressure - (PRESSURE_VENT[e.type] || 4) * (e.elite ? 1.5 : 1));

    // ---- dash recharge shave
    if (P.dashCharge < dash_max()) P.dashRecharge += PLAYER.dashKillShave; // counts up to dash_recharge_time()

    // ---- hitstop & execution slow-mo
    if (pk === 'rip') { G.hitstop = Math.max(G.hitstop, 0.11); G.slowmo = Math.max(G.slowmo, 0.2); }
    else if (pk === 'bullet' || pk === 'beam' || pk === 'explosion') {
      G.hitstop = Math.max(G.hitstop, e.def.boss ? 0.14 : e.type === 'brute' || e.elite ? 0.06 : 0.03);
      if (e.def.boss) G.slowmo = Math.max(G.slowmo, 0.55);
      if (e.type === 'brute') G.shake = Math.max(G.shake, 0.3);
    }
  }

  // ---- drops
  const give = G.diff.give;
  const rollDrop = (chanceMul = 1, type = e.def.drop) => {
    if (G.weapons.owned.railgun && Math.random() < 0.14) type = 'slugs';
    else if (G.weapons.owned.pyre && Math.random() < 0.16) type = 'fuel';
    else if (G.weapons.owned.sawmill && G.ammo.saws < 2 && Math.random() < 0.12) type = 'saws';
    const ox = rand(-0.9, 0.9), oz = rand(-0.9, 0.9);
    const c = G.world.cell_of(e.x + ox, e.z + oz);
    if (!G.world.is_solid(c.cx, c.cz) && !G.world.is_lava_cell(c.cx, c.cz)) {
      const pkp = spawn_pickup(type, e.x + ox, e.z + oz);
      if (toss_pickup(pkp, e.y + 1)) pkp.give = give * (e.elite ? 1.25 : 1) * chanceMul;
      return true;
    }
    return false;
  };
  // ---- guns: elites and breeds carry them sometimes, a gatekeeper always does
  if (e.gk) { drop_gun(e.x + 1.6, e.z, 0.55 + (G.levelIndex || 0) * 0.07); if (!G.endless) toss_near('armor', e.x, e.z, 2, 3); }
  else if (playerKill && !e.minion && Math.random() < (e.def.boss ? 0.6 : e.elite ? 0.11 : e.breed ? 0.05 : 0.008) * ((G.omen && G.omen.guns) || 1) * (has_pact('scavenger') ? 2 : 1)) drop_gun(e.x, e.z, e.elite ? 0.15 : 0);
  if (has_pact('kindling') && cause.crit) {
    vfx.ring(e.x, e.z, 0.4, 4.4, 0.35, 0xff7a20); vfx.embers(e.x, e.y + 1, e.z, 16, [1, 0.55, 0.15], { speed: 7, life: 0.6, up: 2 });
    for (const o of G.enemies) if (o.alive && Math.hypot(o.x - e.x, o.z - e.z) < 4.4) ignite(o, 16);
  }
  if (e.def.boss) {
    const pc = toss_pickup(spawn_pickup('cells', e.x, e.z), 2.4); if (pc) pc.give = give;
    const c = G.world.cell_of(e.x + 1.4, e.z + 0.6);
    if (!G.world.is_solid(c.cx, c.cz) && !G.world.is_lava_cell(c.cx, c.cz)) { const pm = toss_pickup(spawn_pickup('medkit_big', e.x + 1.4, e.z + 0.6), 2.4); if (pm) pm.give = give; }
    G.dropPity.ammo = 0;
  } else {
    let ch = e.def.dropCh * (e.elite ? 1.5 : 1);
    if (pk === 'rip') ch = 1;
    else if (pk === 'lava') ch = e.def.dropCh * 0.35;
    const drop_r = R();
    let dropped = false;
    if (playerKill && drop_r < ch) dropped = rollDrop(pk === 'rip' ? 1.3 : 1); // GREED is applied once, in pickup_apply
    if (e.elite && R() < 0.55) dropped = rollDrop(1) || dropped;
    // pity counters kill dry streaks: ammo guaranteed every DROP_PITY_AMMO kills,
    // health whenever the player is hurting after DROP_PITY_HP dry kills
    if (dropped) G.dropPity.ammo = 0;
    if (playerKill) {
      if (!dropped && ++G.dropPity.ammo >= DROP_PITY_AMMO) {
        const t = AMMO_CRATE[G.weapons.primary] || 'ammo';
        if (rollDrop(1, t)) G.dropPity.ammo = 0;
      }
      // demons never drop health on their own, so this counter must not reset on ammo drops
      if (G.player.hp < PLAYER.maxHp * 0.65 && ++G.dropPity.hp >= DROP_PITY_HP) {
        if (rollDrop(1, 'medkit')) G.dropPity.hp = 0;
      }
    }
  }

  // ---- volatile: dying leaves a short visible fuse that bursts; RIP defuses it
  if (e.volatile) {
    if (pk === 'rip') popup_world(e.x, e.y + e.height + 0.4, e.z, 'DEFUSED', 'cyan', 0.7, 18);
    else if (G.state === 'playing') {
      G.fuses.push({ x: e.x, z: e.z, t: 0.36 });
      audio.play('fuse', 0.7, rand(0.95, 1.12));
      popup_world(e.x, e.y + e.height + 0.4, e.z, 'VOLATILE', 'red', 0.5, 22);
    }
  }
}

function damage_enemy(e, dmg, dx, dz, kind = 'bullet', cause = null) {
  if (!e.alive || G.state !== 'playing') return;
  alert_enemy(e); if (G.diff.deal) dmg *= G.diff.deal;
  if (has_pact('leech') && (kind === 'bullet' || kind === 'beam' || kind === 'explosion')) {
    const budget = Math.min(G.leechBudget || 0, dmg * 0.04);
    if (budget > 0.01) {
      G.leechBudget = (G.leechBudget || 0) - budget;
      G.player.hp = Math.min(PLAYER.maxHp, G.player.hp + budget);
    }
  }
  if (e.curse === 'ironhide' && kind === 'bullet') {
    dmg *= 0.5;
    if (Math.random() < 0.4) { vfx.sparks(e.x - dx * e.radius, e.y + e.height * 0.6, e.z - dz * e.radius, -dx, 0.4, -dz, [0.8, 0.95, 1], 5); sfx_at('bounce', e.x, e.z, 0.6, 2.4); }
  }
  if (has_pact('executioner') && (e.gk ? e.stagT > 0 : e.hp < e.maxHp / 3)) dmg *= 1.35;
  if (e.gk) {
    dmg = BOSS.take(e, dmg, kind, cause && cause.crit);
    if (dmg <= 0) { vfx.sparks(e.x - dx * e.radius, e.y + e.height * 0.6, e.z - dz * e.radius, -dx, 0.4, -dz, [1, 0.9, 0.7], 3); return; }
  } else e.hp -= dmg;
  rally_hit(e, dmg);
  dmg_number(e, dmg, cause && cause.lucky ? 'lucky' : cause && cause.crit ? 'crit' : kind === 'burn' ? 'burn' : '');
  e.flash = kind === 'burn' ? 0.05 : 0.12;
  if (kind === 'burn') { if (e.hp <= 0 && !e.gk) kill_enemy(e, dx, dz, { type: 'burn' }); return; }
  if (e.gk) e.sqV = clamp(e.sqV + 0.5 + dmg * 0.02, -9, 9);
  else if (kind === 'explosion') knock_enemy(e, dx, dz, 3 + dmg * 0.09, true);
  else knock_enemy(e, dx, dz, kind === 'beam' ? 7 : dmg * 0.06);
  const hy = e.y + e.height * rand(0.42, 0.68);
  const hx = e.x + rand(-0.22, 0.22), hz = e.z + rand(-0.22, 0.22);
  if (kind === 'bullet' || kind === 'beam') {
    particles.burst(hx, hy, hz, kind === 'beam' ? 5 : 3, { speed: 3.4, life: 0.32, up: 0.6, cols: [[0.8, 0.06, 0.03], [0.55, 0.03, 0.02]] });
    vfx.blood(hx, hy, hz, -dx * 0.5, -dz * 0.5, kind === 'beam' ? 9 : 5);
    vfx.flash(e.x, hy, e.z, kind === 'beam' ? 1.7 : 0.9, 0xffe6b0, 0.08);
    // directional hit burst: embers kick back toward the shooter, gore sprays along the round
    vfx.hit(hx, hy, hz, -dx, 0.4, -dz, {
      color: kind === 'beam' ? [0.55, 0.9, 1] : (e.scorched ? [1, 0.86, 0.42] : [1, 0.7, 0.3]),
      hex: kind === 'beam' ? 0x7fe0ff : (e.scorched ? 0xffd050 : 0xffb050),
      scale: e.def.boss ? 1.4 : e.type === 'brute' ? 1.15 : 1,
      gore: kind === 'beam' ? 3 : 2,
    });
    vfx.ring(e.x, e.z, 0.2, e.def.boss ? 2.6 : 1.4, 0.24, kind === 'beam' ? 0x60d0ff : 0xffa040, { delay: 0.02, y: hy });
  } else if (kind === 'explosion' || kind === 'rip') {
    vfx.blood(e.x, hy, e.z, 0, 0, kind === 'rip' ? 16 : 10);
    vfx.flash(e.x, hy, e.z, kind === 'rip' ? 2.6 : 1.4, 0xfff0c0, 0.1);
    vfx.streak(e.x, hy, e.z, -dx || 0, 0.3, -dz || 0, kind === 'rip' ? [1, 0.9, 0.6] : [1, 0.6, 0.25], { len: kind === 'rip' ? 2.4 : 1.6, life: 0.12, n: 3, speed: 26, spread: 0.7 });
  }
  if (e.gk) return;
  if (e.hp <= 0) { kill_enemy(e, dx, dz, cause || { type: kind }); return; }
  if (e.curse === 'blink' && !(e.blinkCd > 0) && e.state !== 'attack' && !(e.spawnT > 0)) blink_enemy(e);
  if (e.curse === 'frenzy' && !e.frenzied && e.hp < e.maxHp * 0.5) {
    e.frenzied = true; e.speedMul = (e.speedMul || 1) * 1.4; e.sqV += 6;
    popup_world(e.x, e.y + e.height + 0.6, e.z, 'FRENZY', 'red', 0.8, 22); sfx_at('brute_growl', e.x, e.z, 0.9, 1.3);
  }
  if (kind !== 'explosion' && Math.random() < e.def.pain) {
    e.state = 'pain'; e.stateT = e.type === 'brute' ? 0.1 : 0.17;
    voice(e, 'hurt', 0.65);
  }
}

// what the gun in your hands does to a body it has just hit
function gun_effects(w, e, dmg, at, odds = 1) {
  if (w.vampire) { const b = Math.min(G.vampBudget ?? 3, dmg * 0.05); if (b > 0) { G.vampBudget = (G.vampBudget ?? 3) - b; G.player.hp = Math.min(PLAYER.maxHp, G.player.hp + b); } }
  if (w.burning && e.alive) ignite(e, 7 + dmg * 0.12);
  if (w.shock && Math.random() < (w.auto ? 0.22 : 0.65) * odds) {
    let best = null, bd = 9;
    for (const o of G.enemies) { if (o === e || !o.alive) continue; const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd && G.world.los(e.x, e.z, o.x, o.z)) { bd = d; best = o; } }
    if (best) {
      const y2 = best.y + best.height * 0.55, mx = (at.x + best.x) / 2 + rand(-0.6, 0.6), my = (at.y + y2) / 2 + rand(-0.4, 0.7), mz = (at.z + best.z) / 2 + rand(-0.6, 0.6);
      beams.add(at.x, at.y, at.z, mx, my, mz, 0x8ad8ff, 0.16, 0.05, 2); beams.add(mx, my, mz, best.x, y2, best.z, 0x8ad8ff, 0.16, 0.05, 2);
      vfx.flash(best.x, y2, best.z, 1.8, 0x9ae0ff, 0.12); sfx_at('crit', best.x, best.z, 0.4, 1.7);
      damage_enemy(best, dmg * 0.7 + 6, best.x - e.x, best.z - e.z, 'beam');
    }
  }
}
function ignite(e, dps) { if (e.curse === 'ironhide') dps *= 1.5; e.burnT = 3; e.burnDps = Math.max(e.burnT > 0 ? e.burnDps || 0 : 0, dps); }
function update_burn(e, dt) {
  if (!(e.burnT > 0) || !e.alive) return;
  e.burnT -= dt; e.burnTick = (e.burnTick || 0) - dt;
  if (Math.random() < dt * 22) vfx.add.spawn(e.x + rand(-1, 1) * e.radius, e.y + rand(0.2, 0.9) * e.height, e.z + rand(-1, 1) * e.radius, rand(-0.3, 0.3), rand(1.5, 3), rand(-0.3, 0.3), 0.45, 1, 0.5, 0.14, 0.34, 0.05, -1, 1, 0, 1);
  if (e.burnTick <= 0) { e.burnTick = 0.3; damage_enemy(e, (e.burnDps || 8) * 0.3, 0, 0, 'burn'); }
}

// damage numbers: one per demon, it counts up while you keep hitting and pops off when you stop
function dmg_number(e, dmg, kind) {
  if (!G.settings.nums) return;
  let s = G.dmgNums.find((n) => n.e === e);
  if (!s) {
    if (G.dmgNums.length > 12) { const old = G.dmgNums.shift(); old.el.remove(); }
    const el = document.createElement('div'); el.className = 'dmgnum'; dom.popups.appendChild(el);
    s = { e, el, v: 0, t: 0, hot: 0, kind: '', ox: rand(-0.5, 0.5), rise: 0 }; G.dmgNums.push(s);
  }
  s.v += dmg; s.t = 0; s.rise = 0; s.hot = kind === 'lucky' ? 1.5 : kind === 'crit' ? 1.2 : Math.max(s.hot, 0.5);
  if (kind === 'lucky' || (kind === 'crit' && s.kind !== 'lucky') || !s.kind) { if (s.kind !== kind) { s.kind = kind; s.el.className = 'dmgnum ' + kind; } }
  s.el.textContent = Math.round(s.v);
}
function update_dmg_numbers(rdt) {
  for (let i = G.dmgNums.length - 1; i >= 0; i--) {
    const s = G.dmgNums[i]; s.t += rdt; s.hot = Math.max(0, s.hot - rdt * 5);
    const k = clamp((s.t - 0.45) / 0.4, 0, 1);
    if (k >= 1) { s.el.remove(); G.dmgNums.splice(i, 1); continue; }
    s.rise += rdt * k * 1.6;
    _pv.set(s.e.x, s.e.y + s.e.height * (s.e.gk ? 0.8 : 1) + 0.25 + s.rise, s.e.z).project(camera);
    if (_pv.z > 1) { s.el.style.opacity = 0; continue; }
    const size = clamp(0.8 + Math.sqrt(s.v) * 0.045, 0.8, 1.9) * (1 + s.hot * 0.35);
    s.el.style.opacity = (1 - k * k).toFixed(2);
    s.el.style.transform = 'translate(' + ((_pv.x * 0.5 + 0.5) * window.innerWidth + s.ox * 40).toFixed(1) + 'px,' + ((-_pv.y * 0.5 + 0.5) * window.innerHeight).toFixed(1) + 'px) translate(-50%,-50%) scale(' + size.toFixed(2) + ')';
  }
}

// a demon is as visible as the light it stands in, and yours reaches a little way: far ones are shapes in the dark
function light_on(e, dt) {
  const near = clamp(1 - dist_to_player(e.x, e.z) / 19, 0, 1), want = clamp(0.26 + G.world.light_at(e.x, e.z) * 0.85 * G.world.lit + near * 0.75, 0.26, 1);
  e.lum = e.lum === undefined ? want : e.lum + (want - e.lum) * Math.min(1, dt * 6); return e.lum;
}
function update_enemy_visual(e, dt) {
  const lum = e.alive ? light_on(e, dt) : e.lum || 1;
  if (e.flash <= 0) e.mat.color.setRGB(e.tint[0] * lum, e.tint[1] * lum, e.tint[2] * lum);
  if (e.flash > 0) {
    e.flash = Math.max(0, e.flash - dt);
    // overbright, not tinted: a hit should pop white-hot against the dark
    const k = clamp(e.flash / 0.12, 0, 1), t = e.tint;
    e.mat.color.setRGB(t[0] + 2.4 * k, t[1] + 1.7 * k, t[2] + 1.2 * k);
  }
  if (!e.alive) {
    if (e.dyingT > 0) {
      e.dyingT -= dt;
      update_enemy_knock(e, dt);
      e.dieV -= 24 * dt; const gy = G.world.floor_at(e.x, e.z);
      e.dieY = Math.max(gy, e.dieY + e.dieV * dt);
      if (e.dyingT <= 0 && e.dieY > gy + 0.05) e.dyingT = 0.01; // finish the fall before leaving a corpse
      const k = clamp(e.dyingT / 0.36, 0, 1);
      const sy = 0.28 + 0.72 * Math.sqrt(k), sx = 1 + 0.35 * (1 - k); // squash outward as it goes down
      e.sprite.scale.set(e.sprW * sx, e.height * sy, 1);
      e.sprite.position.set(e.x, e.dieY + e.height * sy * 0.5, e.z);
      e.mat.rotation = e.dieSpin * (1 - k) * 0.42;
      if (e.dyingT <= 0) {
        make_corpse(e);
        entityGroup.remove(e.sprite); e.mat.dispose();
        entityGroup.remove(e.shadow); e.shadow.geometry.dispose(); e.shadow.material.dispose();
      }
    }
    return;
  }
  // squash & stretch: a spring kicked by hits, footfalls and windups. Feet stay planted.
  for (let i = 0; i < 2; i++) { const h = dt / 2; e.sqV += (-300 * e.sq - 13 * e.sqV) * h; e.sq = clamp(e.sq + e.sqV * h, -0.22, 0.28); }
  const run = e.aware && e.moveSpeed > 0.5;
  const gait = Math.sin(e.animT * 7 * Math.PI / 2);
  const wind = e.state === 'attack' ? 1 - clamp(e.stateT / e.def.windup, 0, 1) : 0; // coil up before striking: the tell
  let sx = 1 + e.sq + wind * 0.1 - (run ? Math.abs(gait) * 0.03 : 0), sy = 1 - e.sq * 0.85 - wind * 0.09 + (run ? Math.abs(gait) * 0.04 : 0);
  if (e.gk && e.rise < 1) { sy *= Math.max(0.03, ease_back(e.rise)); sx *= 1.4 - 0.4 * e.rise; }
  if (e.spawnT > 0) { const g = ease_back(1 - e.spawnT / Math.max(e.spawnMax, e.spawnT)); sy *= Math.max(0.04, g); sx *= 1.5 - 0.5 * g; }
  if (e.height > 3 && !e.def.fly) { const room = G.world.ceil_at(e.x, e.z) - (e.y - G.world.floor_at(e.x, e.z)) - 0.15; e.stoop = (e.stoop || 1) + (Math.min(1, room / e.height) - (e.stoop || 1)) * Math.min(1, dt * 8); sy *= e.stoop; }
  const bob = run ? Math.abs(gait) * 0.11 : Math.sin(G.time * 1.6 + e.x) * 0.025;
  e.sprite.scale.set(e.sprW * sx, e.height * sy, 1);
  e.mat.rotation = run && !e.def.fly ? gait * (e.def.boss ? 0.025 : 0.055) : 0;
  e.sprite.position.set(e.x, e.y + e.height * sy / 2 + bob, e.z);
  e.shadow.position.set(e.x, G.world.floor_at(e.x, e.z) + (e.lavaT ? 0.07 : 0.03), e.z);
  if (e.glow) {
    const pulse = 1 + Math.sin(G.time * 6 + e.x) * 0.08;
    e.glow.position.set(e.x, e.y + e.height * 0.52 + bob, e.z);
    e.glow.scale.set(e.sprW * 2.1 * pulse, e.height * 1.55 * pulse, 1);
    if (e.gk) e.glowMat.opacity *= clamp((dist_to_player(e.x, e.z) - 2) / 14, 0.12, 1); // it fills the screen up close: ease off
  }
  if (e.emberGlow) {
    const pulse = 1 + Math.sin(G.time * 12 + e.x * 2) * 0.18;
    e.emberGlow.position.set(e.x, e.y + e.height * 0.5 + bob, e.z);
    e.emberGlow.scale.set(e.sprW * 1.5 * pulse, e.height * 1.15 * pulse, 1);
  }
}

// ------------------------------------------------------------------ entities: pickups
const PICKUP_STYLE = {
  medkit: { glow: 'red', color: 0xff5a30 }, medkit_big: { glow: 'red', color: 0xff6a3a }, armor: { glow: 'cyan', color: 0x55d8ff },
  ammo: { glow: 'yellow', color: 0xffc050 }, belt: { glow: 'orange', color: 0xffa030 }, shells: { glow: 'yellow', color: 0xffb040 }, rockets: { glow: 'orange', color: 0xff9a40 },
  cells: { glow: 'cyan', color: 0x50e0ff }, scattergun: { glow: 'yellow', color: 0xffc060 }, vulcan: { glow: 'orange', color: 0xffb050 }, nova: { glow: 'cyan', color: 0x7fe8ff },
  railgun: { glow: 'green', color: 0x8dffa8 }, slugs: { glow: 'green', color: 0x8dffa8 }, bouncer: { glow: 'orange', color: 0xffa050 },
  pyre: { glow: 'orange', color: 0xff7a20 }, fuel: { glow: 'orange', color: 0xff7a20 }, sawmill: { glow: 'yellow', color: 0xffe0a0 }, saws: { glow: 'yellow', color: 0xffe0a0 },
};

function spawn_pickup(type, x, z) {
  const art = pickupArt[type]; if (!art) return null;
  const style = PICKUP_STYLE[type] || PICKUP_STYLE.ammo;
  const w = art.w * 0.7; // smaller on the floor so it never fills the muzzle line
  const img = art.tex.image;
  const h = w * (img.height / img.width);
  const mat = new THREE.SpriteMaterial({ map: art.tex, transparent: true, alphaTest: 0.1, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(w, h, 1);
  sprite.position.set(x, 0.7, z);
  sprite.renderOrder = 3;
  const haloTex = textures.glow[style.glow] || textures.glow.orange;
  const haloMat = new THREE.SpriteMaterial({ map: haloTex, color: style.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(w * 2.25, w * 2.25, 1);
  halo.position.set(x, 0.75, z);
  halo.renderOrder = 2;
  entityGroup.add(halo); entityGroup.add(sprite);
  const p = { type, x, z, baseY: 0.72, gy: G.world.floor_at(x, z), phase: rand(0, TAU), sprite, halo, mat, haloMat, w, h, taken: false };
  G.pickups.push(p);
  return p;
}

// loot leaps out and bounces to rest instead of appearing
function toss_pickup(p, y = 1.2) {
  if (p) { p.hop = y; p.hopV = rand(5, 6.8); p.squash = 0; }
  return p;
}

function get_wc() {
  const w = gun_of(G.weapons.primary);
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
    G.spin = 0; G.spinReady = false; G.charge = 0; G.rev = 0;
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
  const gv = (p.give || 1) * (has_pact('greed') ? 0.75 : 1);
  const nv = (v) => Math.max(1, Math.round(v * gv));
  switch (p.type) {
    case 'medkit': { G.lv.healed = G.lv.healed || P.hp < PLAYER.maxHp; const n = nv(25); if (P.hp >= PLAYER.maxHp) return false; P.hp = Math.min(PLAYER.maxHp, P.hp + n); msg = '+' + n + ' VITALS'; break; }
    case 'medkit_big': { G.lv.healed = G.lv.healed || P.hp < PLAYER.maxHp; const n = nv(50); if (P.hp >= PLAYER.maxHp) return false; P.hp = Math.min(PLAYER.maxHp, P.hp + n); msg = 'VITAL CACHE +' + n; break; }
    case 'armor': { const n = nv(50); if (P.armor >= PLAYER.maxArmor) return false; P.armor = Math.min(PLAYER.maxArmor, P.armor + n); msg = '+' + n + ' ARMOR'; sfx = 'weapon_pickup'; break; }
    case 'ammo': { const n = nv(30); if (A.ripper >= AMMO_CAP.ripper) return false; A.ripper = Math.min(AMMO_CAP.ripper, A.ripper + n); msg = '+' + n + ' RIP ROUNDS'; sfx = 'ammo'; break; }
    case 'belt': { const n = nv(60); if (A.vulcan >= AMMO_CAP.vulcan) return false; A.vulcan = Math.min(AMMO_CAP.vulcan, A.vulcan + n); msg = '+' + n + ' BELT ROUNDS'; sfx = 'ammo'; break; }
    case 'shells': { const n = nv(8); if (A.shells >= AMMO_CAP.shells) return false; A.shells = Math.min(AMMO_CAP.shells, A.shells + n); msg = '+' + n + ' SHELLS'; sfx = 'ammo'; break; }
    case 'rockets': { const n = nv(5); if (A.rockets >= AMMO_CAP.rockets) return false; A.rockets = Math.min(AMMO_CAP.rockets, A.rockets + n); msg = '+' + n + ' ROCKETS'; sfx = 'ammo'; break; }
    case 'cells': { const n = nv(12); if (A.cells >= AMMO_CAP.cells) return false; A.cells = Math.min(AMMO_CAP.cells, A.cells + n); msg = '+' + n + ' CELLS'; sfx = 'ammo'; break; }
    case 'scattergun':
      if (!W.owned.scattergun) { W.owned.scattergun = true; A.shells = Math.min(AMMO_CAP.shells, A.shells + 16); equip_weapon('scattergun'); msg = 'SCATTERGUN ACQUIRED'; sfx = 'weapon_pickup'; }
      else { if (A.shells >= AMMO_CAP.shells) return false; A.shells = Math.min(AMMO_CAP.shells, A.shells + 8); msg = 'SCATTERGUN SHELLS +8'; sfx = 'ammo'; }
      break;
    case 'vulcan':
      if (!W.owned.vulcan) { W.owned.vulcan = true; A.vulcan = Math.min(AMMO_CAP.vulcan, A.vulcan + 120); equip_weapon('vulcan'); msg = 'VULCAN ACQUIRED'; sfx = 'weapon_pickup'; }
      else { if (A.vulcan >= AMMO_CAP.vulcan) return false; A.vulcan = Math.min(AMMO_CAP.vulcan, A.vulcan + 60); msg = 'VULCAN BELT +60'; sfx = 'ammo'; }
      break;
    case 'nova':
      if (!W.owned.nova) { W.owned.nova = true; A.cells = Math.min(AMMO_CAP.cells, A.cells + 18); equip_weapon('nova'); msg = 'NOVA LANCE ACQUIRED'; sfx = 'weapon_pickup'; }
      else { if (A.cells >= AMMO_CAP.cells) return false; A.cells = Math.min(AMMO_CAP.cells, A.cells + 8); msg = 'NOVA CELLS +8'; sfx = 'ammo'; }
      break;
    case 'slugs': { const n = nv(5); if (A.slugs >= AMMO_CAP.slugs) return false; A.slugs = Math.min(AMMO_CAP.slugs, A.slugs + n); msg = '+' + n + ' SLUGS'; sfx = 'ammo'; break; }
    case 'railgun':
      if (!W.owned.railgun) { W.owned.railgun = true; A.slugs = Math.min(AMMO_CAP.slugs, A.slugs + 10); equip_weapon('railgun'); msg = 'RAILGUN ACQUIRED — AIM FOR THE HEAD, LINE THEM UP'; sfx = 'weapon_pickup'; }
      else { if (A.slugs >= AMMO_CAP.slugs) return false; A.slugs = Math.min(AMMO_CAP.slugs, A.slugs + 6); msg = 'RAIL SLUGS +6'; sfx = 'ammo'; }
      break;
    case 'bouncer':
      if (!W.owned.bouncer) { W.owned.bouncer = true; A.rockets = Math.min(AMMO_CAP.rockets, A.rockets + 8); equip_weapon('bouncer'); msg = 'HELLBOUNCER ACQUIRED — BANK IT AROUND CORNERS'; sfx = 'weapon_pickup'; }
      else { if (A.rockets >= AMMO_CAP.rockets) return false; A.rockets = Math.min(AMMO_CAP.rockets, A.rockets + 5); msg = 'ROCKETS +5'; sfx = 'ammo'; }
      break;
    case 'fuel': { const n = nv(60); if (A.fuel >= AMMO_CAP.fuel) return false; A.fuel = Math.min(AMMO_CAP.fuel, A.fuel + n); msg = '+' + n + ' FUEL'; sfx = 'ammo'; break; }
    case 'saws': { if (A.saws >= AMMO_CAP.saws) return false; A.saws = Math.min(AMMO_CAP.saws, A.saws + (p.one ? 1 : 2)); msg = p.one ? 'SAW RECOVERED' : '+2 SAWS'; sfx = 'ammo'; break; }
    case 'pyre':
      if (!W.owned.pyre) { W.owned.pyre = true; A.fuel = Math.min(AMMO_CAP.fuel, A.fuel + 140); equip_weapon('pyre'); msg = 'PYRE ACQUIRED — GET CLOSE AND HOLD THE TRIGGER'; sfx = 'weapon_pickup'; }
      else { if (A.fuel >= AMMO_CAP.fuel) return false; A.fuel = Math.min(AMMO_CAP.fuel, A.fuel + 60); msg = 'FUEL +60'; sfx = 'ammo'; }
      break;
    case 'sawmill':
      if (!W.owned.sawmill) { W.owned.sawmill = true; A.saws = AMMO_CAP.saws; equip_weapon('sawmill'); msg = 'SAWMILL ACQUIRED — CATCH THE SAW ON ITS WAY BACK'; sfx = 'weapon_pickup'; }
      else { if (A.saws >= AMMO_CAP.saws) return false; A.saws = Math.min(AMMO_CAP.saws, A.saws + 2); msg = 'SAWS +2'; sfx = 'ammo'; }
      break;
    default: return false;
  }
  say(msg, kind, 2400);
  audio.play(sfx, 0.85, 1);
  if (WEAPONS[p.type] && G.mode === 'campaign' && G.sector && G.sector.stage === 'feed' && !DIRECTOR.shut) DIRECTOR.surge(3); // they heard you rack it
  if (sfx === 'weapon_pickup') {
    dom.pickflash.classList.add('on');
    setTimeout(() => dom.pickflash.classList.remove('on'), 90);
  }
  update_hud(true);
  return true;
}

function remove_pickup(p) {
  p.taken = true;
  if (p.shaft) { entityGroup.remove(p.shaft); p.shaft.material.dispose(); }
  entityGroup.remove(p.sprite); entityGroup.remove(p.halo);
  p.mat.dispose(); p.haloMat.dispose();
}

function update_pickups(dt, collect = true) {
  const P = G.player;
  for (const p of G.pickups) {
    if (p.taken) continue;
    const rest = p.gy + p.baseY;
    let y = rest + Math.sin(G.time * 2.4 + p.phase) * 0.13;
    if (p.hop !== undefined) {
      p.hopV -= 21 * dt; p.hop += p.hopV * dt;
      if (p.hop <= 0) {
        p.hop = 0;
        if (p.hopV < -2) { sfx_at('bounce', p.x, p.z, clamp(-p.hopV / 9, 0.2, 0.7), rand(0.9, 1.2)); p.hopV *= -0.52; p.squash = 0.3; }
        else p.hop = undefined;
      }
      if (p.hop !== undefined) y = rest + p.hop;
    }
    if (p.squash > 0) p.squash = Math.max(0, p.squash - dt * 2);
    const q = p.squash || 0;
    p.sprite.scale.set(p.w * (1 + q), p.h * (1 - q), 1);
    p.sprite.position.y = y;
    p.halo.position.y = y + 0.03;
    const hs = p.w * (2.15 + Math.sin(G.time * 3 + p.phase) * 0.22);
    p.halo.scale.set(hs, hs, 1);
    // Hide anything the player is standing on: a full-ammo crate at your feet
    // must never park in front of the viewmodel like a second gun.
    const near = Math.hypot(P.x - p.x, P.z - p.z) < 1.9 && Math.abs(P.y - p.gy) < 2.2;
    const show = !near || !P.alive;
    p.sprite.visible = show; p.halo.visible = show;
    if (G.overcharge > 0 && P.alive && !p.mod) {
      // Overcharge: loose pickups drift toward you
      const dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz);
      if (d < 7 && d > 0.01) {
        p.x += dx / d * 10 * dt; p.z += dz / d * 10 * dt;
        p.gy += (G.world.floor_at(p.x, p.z) - p.gy) * Math.min(1, dt * 10);
        p.sprite.position.x = p.x; p.sprite.position.z = p.z;
        p.halo.position.x = p.x; p.halo.position.z = p.z;
      }
    }
    if (p.shaft) p.shaft.position.set(p.x, p.gy + 2.6, p.z);
    if (collect && P.y - p.gy < 1.9 && p.gy - P.y < 0.9 && Math.hypot(P.x - p.x, P.z - p.z) < 1.45) {
      if (p.mod) { if (!G.weapons.mods[p.type]) { remove_pickup(p); claim_gun(p); } }
      else if (pickup_apply(p)) remove_pickup(p);
    }
  }
  G.pickups = G.pickups.filter((p) => !p.taken);
  update_gun_label();
}

// ------------------------------------------------------------------ the gate hungers: barrels, vents, lockdown, pressure
function make_prop_tex(draw, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}
function paint_barrel(g) {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // outline
  R(8, 10, 36, 54, '#150908'); R(12, 6, 28, 5, '#150908'); R(10, 12, 32, 50, '#7a2418');
  R(12, 14, 8, 46, '#a5381f'); R(30, 14, 12, 46, '#5a1810');
  // hoops
  for (const y of [18, 36, 54]) { R(9, y, 34, 5, '#150908'); R(11, y + 1, 30, 3, '#3a1a14'); R(13, y + 1, 10, 2, '#c0521f'); }
  // top lid
  R(12, 8, 28, 5, '#2a1210'); R(15, 7, 22, 2, '#8a5a3a');
  // hazard stripes
  for (let i = 0; i < 4; i++) { R(13 + i * 7, 25, 4, 8, i % 2 ? '#140807' : '#ffb23a'); R(13 + i * 7, 43, 4, 8, i % 2 ? '#ffb23a' : '#140807'); }
  // warning glyph
  R(20, 29, 12, 3, '#ffcf5a'); R(25, 26, 2, 7, '#ffcf5a'); R(25, 35, 2, 2, '#ffcf5a');
  // dent highlights
  R(15, 60, 3, 2, '#5a1810'); R(31, 21, 2, 2, '#3a1410');
}
function paint_vent(g) {
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // mound base
  g.fillStyle = '#1a0808'; g.beginPath(); g.ellipse(42, 48, 40, 16, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#5a1420'; g.beginPath(); g.ellipse(42, 46, 36, 13, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#8e2436'; g.beginPath(); g.ellipse(38, 40, 26, 11, 0, 0, Math.PI * 2); g.fill();
  // fleshy mouth
  g.fillStyle = '#120405'; g.beginPath(); g.ellipse(42, 32, 22, 20, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c2243a'; g.beginPath(); g.ellipse(42, 34, 16, 14, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a0608'; g.beginPath(); g.ellipse(42, 36, 10, 9, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ff8a2a'; g.beginPath(); g.ellipse(42, 37, 5, 5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffe6a0'; g.beginPath(); g.ellipse(42, 37, 2, 2, 0, 0, Math.PI * 2); g.fill();
  // teeth ring
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    const tx = 42 + Math.cos(a) * 14, ty = 34 + Math.sin(a) * 12;
    R(tx - 2, ty - 2, 4, 4, '#f4e0c0');
  }
  // horns
  for (const [x0, x1] of [[16, 6], [68, 78]]) {
    g.fillStyle = '#1a0808'; g.beginPath(); g.moveTo(x0 - 5, 28); g.lineTo(x1, 4); g.lineTo(x0 + 5, 26); g.closePath(); g.fill();
    g.fillStyle = '#d8c2a0'; g.beginPath(); g.moveTo(x0 - 2, 25); g.lineTo(x1 + 2, 9); g.lineTo(x0 + 2, 24); g.closePath(); g.fill();
  }
  // veins
  g.strokeStyle = '#3a0a12'; g.lineWidth = 2;
  for (const [x1, y1, x2, y2] of [[20, 46, 30, 40], [64, 46, 54, 40], [26, 50, 36, 46], [58, 50, 48, 46]]) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
}

function get_prop_art() {
  if (!G.propArt) {
    G.propArt = {
      barrel: make_prop_tex(paint_barrel, 48, 64),
      vent: make_prop_tex(paint_vent, 84, 64),
    };
  }
  return G.propArt;
}

function spawn_barrel(x, z) {
  const art = get_prop_art();
  const mat = new THREE.SpriteMaterial({ map: art.barrel, transparent: true, alphaTest: 0.25, depthWrite: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.0, 2.7, 1); sp.position.set(x, 1.32, z); sp.renderOrder = 3;
  entityGroup.add(sp);
  const haloMat = new THREE.SpriteMaterial({ map: textures.glow.orange, color: 0xff6a20, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(4.4, 4.4, 1); halo.position.set(x, 1.3, z); halo.renderOrder = 2;
  entityGroup.add(halo);
  // floor shadow
  const sgeo = new THREE.PlaneGeometry(1.9, 1.9);
  const smat = new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, opacity: 0.7, depthWrite: false });
  const shadow = new THREE.Mesh(sgeo, smat);
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(x, 0.03, z);
  entityGroup.add(shadow);
  G.barrels.push({ x, z, hp: 16, alive: true, fuse: -1, sprite: sp, mat, halo, haloMat, shadow, flash: 0, wob: rand(0, TAU) });
}

function spawn_vent(x, z) {
  const art = get_prop_art();
  const mat = new THREE.SpriteMaterial({ map: art.vent, transparent: true, alphaTest: 0.25, depthWrite: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(3.5, 2.66, 1); sp.position.set(x, 1.25, z); sp.renderOrder = 3;
  entityGroup.add(sp);
  const haloMat = new THREE.SpriteMaterial({ map: textures.glow.red, color: 0xff5030, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(5.4, 5.4, 1); halo.position.set(x, 1.2, z); halo.renderOrder = 2;
  entityGroup.add(halo);
  const sgeo = new THREE.PlaneGeometry(3.0, 3.0);
  const smat = new THREE.MeshBasicMaterial({ map: textures.shadow, transparent: true, opacity: 0.75, depthWrite: false });
  const shadow = new THREE.Mesh(sgeo, smat);
  shadow.rotation.x = -Math.PI / 2; shadow.position.set(x, 0.03, z);
  entityGroup.add(shadow);
  G.vents.push({ x, z, hp: 100, maxHp: 100, alive: true, addT: 2.6, sprite: sp, mat, halo, haloMat, shadow, flash: 0, pulse: rand(0, TAU), children: 0, exitT: 0 });
}

function remove_prop_visuals(p) {
  for (const o of [p.sprite, p.halo, p.shadow]) if (o) entityGroup.remove(o);
  if (p.mat) p.mat.dispose(); if (p.haloMat) p.haloMat.dispose();
  if (p.shadow) { p.shadow.geometry.dispose(); p.shadow.material.dispose(); }
}

function kill_barrel(b) {
  if (!b.alive) return;
  b.alive = false;
  remove_prop_visuals(b);
  explode_at(b.x, 1.25, b.z, 4.0, 90, true, 'barrel', b, true);
}

function damage_barrel(b, dmg, dx = 0, dz = 0) {
  if (!b.alive) return;
  b.hp -= dmg; b.flash = 0.14;
  if (b.hp <= 0 && b.fuse < 0) b.fuse = 0.03;
}

function alive_count() { return G.enemies.reduce((n, e) => n + (e.alive ? 1 : 0), 0); }

function spawn_vent_child(v) {
  // pick first free walkable cell around the vent
  for (let k = 0; k < 12; k++) {
    const a = rand(0, TAU), r = rand(1.7, 2.6);
    const x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r;
    const c = G.world.cell_of(x, z);
    if (G.world.is_solid(c.cx, c.cz) || G.world.is_lava_cell(c.cx, c.cz)) continue;
    const roll = Math.random(), sec = G.levelIndex || 0;
    const type = (sec >= 2 && roll < 0.14) ? 'wisp' : (sec >= 1 && roll < 0.32) ? 'hound' : roll < 0.66 ? 'grunt' : 'imp';
    const e = spawn_enemy(type, x, z, { aware: true, fromVent: true, lane: (G.laneSeq++) % 2 ? 1 : -1 });
    e.spawnT = 0.5; e.attackCd = rand(0.9, 1.5);
    G.lv.total++;
    if (G.sector) { G.sector.tithe += 0; }
    particles.burst(x, 0.9, z, 10, { speed: 3.5, life: 0.4, up: 1.6, cols: [[0.9, 0.2, 0.12], [0.5, 0.08, 0.06]] });
    return e;
  }
  return null;
}

function update_vent(v, dt) {
  if (!v.alive) return;
  if (v.flash > 0) { v.flash -= dt; v.mat.color.setRGB(1, 1 - 0.6 * (v.flash / 0.14), 1 - 0.6 * (v.flash / 0.14)); }
  v.pulse += dt;
  const s = 1 + Math.sin(v.pulse * 3.2) * 0.045;
  v.sprite.scale.set(3.5 * s, 2.66 * (2 - s), 1);
  v.haloMat.opacity = 0.36 + Math.sin(v.pulse * 4.5) * 0.14;
  // lava burns the vent too
  const c = G.world.cell_of(v.x, v.z);
  if (G.world.is_lava_cell(c.cx, c.cz)) v.hp -= 14 * dt;
  if (v.hp <= 0) { kill_vent(v); return; }
  if (G.state !== 'playing') return;
  if (G.sector && G.sector.stage === 'fight') return; // the hall is sealed; nothing else gets a turn
  v.addT -= dt;
  if (v.addT <= 0) {
    v.addT = VENT_INTERVAL * ((v.born || 0) >= VENT_BROOD ? VENT_SPENT_MUL : 1);
    const alive = G.enemies.reduce((n, e) => n + (e.alive && e.fromVent && !e.fromSurge ? 1 : 0), 0);
    if (alive < VENT_CAP && alive_count() < 40 && !DIRECTOR.full()) {
      v.born = (v.born || 0) + 1;
      const batch = v.born % VENT_BATCH_EVERY === 0 ? 2 : 1;
      let spawned = 0;
      for (let k = 0; k < batch; k++) {
        if (spawn_vent_child(v)) spawned++;
      }
      if (spawned) {
        sfx_at('vent_birth', v.x, v.z, 0.6, rand(0.9, 1.1));
        vfx.ring(v.x, v.z, 0.5, 3.2, 0.4, 0xff5a3a);
        if (dist_to_player(v.x, v.z) < 22) say('A HELL VENT IS BIRTHING', 'warn', 1500);
      }
    }
  }
}

function kill_vent(v) {
  if (!v.alive) return;
  v.alive = false;
  remove_prop_visuals(v);
  audio.play('vent_die', 0.9, 1);
  spawn_explosion(v.x, 1.2, v.z, 1.0);
  particles.burst(v.x, 1.1, v.z, 30, { speed: 7, life: 0.6, up: 2.2, gravity: 6, cols: [[0.8, 0.12, 0.08], [1, 0.45, 0.16], [0.4, 0.05, 0.04]] });
  vfx.ring(v.x, v.z, 0.6, 5.5, 0.45, 0xff5a3a);
  vfx.flash(v.x, 1.2, v.z, 5, 0xffa060, 0.18);
  vfx.blood(v.x, 1.0, v.z, 0, 0, 26);
  vfx.debris(v.x, 1.0, v.z, 10, [[0.5, 0.08, 0.08], [0.35, 0.3, 0.25], [0.75, 0.2, 0.12]], 6, { life: 1.0, size: 0.14 });
  vfx.puff(v.x, 1.0, v.z, 8, { speed: 2.2, life: 1.2, size: 0.8, size1: 2.6, up: 1.1 });
  if (G.world && !G.world.is_lava_cell(G.world.cell_of(v.x, v.z).cx, G.world.cell_of(v.x, v.z).cz)) vfx.decal('blood', v.x, v.z, 3.0, 0.033);
  G.shake = Math.max(G.shake, 0.3);
  const S = G.sector;
  if (S) {
    S.pressure = Math.max(0, S.pressure - PRESSURE_VENT.vent);
    const pts = Math.round(300 * G.diff.score * (G.overcharge > 0 ? 1.25 : 1));
    G.lv.score += pts;
    say('HELL VENT DESTROYED +' + pts, 'good', 2200);
  }
  // guaranteed ammo crate next to the corpse
  for (let k = 0; k < 4; k++) {
    const a = rand(0, TAU), r = 1.2;
    const c = G.world.cell_of(v.x + Math.cos(a) * r, v.z + Math.sin(a) * r);
    if (!G.world.is_solid(c.cx, c.cz) && !G.world.is_lava_cell(c.cx, c.cz)) {
      const p = toss_pickup(spawn_pickup('ammo', v.x + Math.cos(a) * r, v.z + Math.sin(a) * r));
      if (p) p.give = G.diff.give; break;
    }
  }
  popup_world(v.x, 2.2, v.z, 'VENT DESTROYED', 'gold', 1.2, 22);
}

function dist_to_player(x, z) { return Math.hypot(G.player.x - x, G.player.z - z); }

function update_props(dt) {
  for (const b of G.barrels) {
    if (!b.alive) continue;
    if (b.flash > 0) { b.flash -= dt; const k = clamp(b.flash / 0.14, 0, 1); b.mat.color.setRGB(1, 1 - 0.6 * k, 1 - 0.6 * k); }
    if (b.fuse >= 0) {
      b.fuse -= dt;
      const j = b.fuse * 90;
      b.sprite.position.set(b.x + Math.sin(j * 1.3) * 0.09, 1.32, b.z + Math.cos(j * 1.7) * 0.09);
      b.haloMat.opacity = 0.4 + 0.45 * Math.abs(Math.sin(j));
      b.mat.color.setRGB(1, 0.55 + 0.4 * Math.abs(Math.sin(j * 1.4)), 0.5);
      if (b.fuse <= 0) kill_barrel(b);
    } else b.sprite.position.set(b.x, 1.32 + Math.sin(G.time * 2 + b.wob) * 0.015, b.z);
    // bullets flying past punch barrels: handled by hitscan; lava cooks them too
    const c = G.world.cell_of(b.x, b.z);
    if (G.world.is_lava_cell(c.cx, c.cz)) { b.hp -= 30 * dt; if (b.hp <= 0) b.fuse = Math.max(0, b.fuse < 0 ? 0.03 : b.fuse); }
  }
  for (const v of G.vents) update_vent(v, dt);
  // volatile demon corpses: fuse ticks to a burst
  for (let i = G.fuses.length - 1; i >= 0; i--) {
    const f = G.fuses[i];
    f.t -= dt;
    if (Math.random() < 0.5) particles.spawn(f.x + rand(-0.3, 0.3), rand(0.3, 1.4), f.z + rand(-0.3, 0.3), rand(-0.6, 0.6), rand(1, 2.4), rand(-0.6, 0.6), 0.22, 1, 0.55, 0.2, 0, 1);
    if (f.t <= 0) {
      G.fuses.splice(i, 1);
      explode_at(f.x, 0.95, f.z, 3.3, 44, true, 'fuse');
    }
  }
}

// the doors open again, and what the room was keeping is yours
function trap_reward(T) {
  const S = G.sector, c = G.world.cell_center(Math.floor(T.x + T.w / 2), Math.floor(T.z + T.h / 2)), pts = Math.round(750 * G.diff.score), L = { x: c.x, z: c.z };
  if (G.world.is_solid_at(L.x, L.z)) { const q = G.world.cell_center(...T.cells[T.cells.length >> 1]); L.x = q.x; L.z = q.z; }
  audio.play('tithe', 0.85, 1.18); G.shake = Math.max(G.shake, 0.35); G.lv.score += pts; S.pressure = Math.max(0, S.pressure - 20);
  say('THE DOORS OPEN +' + pts, 'good', 3000); popup_screen('STILL ALIVE +' + pts, 'gold', window.innerWidth / 2, window.innerHeight * 0.3, 1.4, 36);
  drop_gun(L.x, L.z, 0.25);
  // reward cache: medkit + ammo + armor in a ring around the seal
  const drops = ['medkit_big', 'ammo', 'armor', 'shells', 'cells', 'rockets'];
  drops.forEach((type, i) => {
    const a = i / drops.length * TAU;
    for (const rr of [1.7, 2.7, 1.1]) {
      const x = L.x + Math.cos(a) * rr, z = L.z + Math.sin(a) * rr;
      const c = G.world.cell_of(x, z);
      if (G.world.is_solid(c.cx, c.cz) || G.world.is_lava_cell(c.cx, c.cz)) continue;
      const p = toss_pickup(spawn_pickup(type, x, z)); if (p) p.give = G.diff.give;
      break;
    }
  });
}

function update_sector(dt) {
  const S = G.sector, P = G.player; if (!S) return;
  if (G.state !== 'playing') return;
  // chain window
  if (G.chainT > 0) {
    G.chainT -= dt;
    if (G.chainT <= 0) { G.chainT = 0; G.chain = 0; G.chainTier = 0; }
  }
  if (G.overcharge > 0) G.overcharge = Math.max(0, G.overcharge - dt);
  if (G.ripCd > 0) G.ripCd = Math.max(0, G.ripCd - dt);
  // hell pressure
  if (!DIRECTOR.shut && !G.endless && S.stage !== 'fight' && S.stage !== 'open') {
    S.pressure = Math.min(100, S.pressure + PRESSURE_RATE * G.diff.pressure * dt);
    if (S.pressure >= 100) {
      S.pressure = 50; S.surgeT = 1.8; S.surgeN++;
      audio.play('surge', 1.0, 1);
      G.shake = Math.max(G.shake, 0.6);
      popup_screen('SURGE', 'red', window.innerWidth / 2, window.innerHeight * 0.3, 1.3, 46);
      say('SURGE — HELL OVERFLOWS', 'warn', 3200);
      const n = DIRECTOR.surge(5 + Math.min(3, G.levelIndex >> 1));
      if (n > 0) audio.play('howl', 0.7, 0.8);
      for (let k = 0; k < 6; k++) {
        const a = rand(0, TAU), r = rand(3, 5);
        particles.burst(P.x + Math.cos(a) * r, 1.5, P.z + Math.sin(a) * r, 8, { speed: 4, life: 0.6, up: 2.4, cols: [[1, 0.4, 0.14], [0.7, 0.1, 0.06]] });
      }
    }
  }
  if (S.surgeT > 0) S.surgeT -= dt;
  // rip hint refresh each tick handled in HUD
  // music heat: chain + pressure + overcharge
  if (G.omen && G.omen.sky && S.stage !== 'fight' && (S.skyT = (S.skyT ?? 4) - dt) <= 0) {
    S.skyT = rand(2.2, 4.2); for (let k = 0, n = randi(1, 3); k < n; k++) BOSS.meteor(P.x + rand(-7, 7), P.z + rand(-7, 7), 1.25, 2.1, 14, { hex: 0xffa040 });
  }
  audio.set_heat(G.keeper ? 1 : clamp(G.chain / 15 * 0.55 + S.pressure / 100 * 0.3 + (G.overcharge > 0 ? 0.35 : 0), 0, 1));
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
  G.projectiles.push({ kind: 'fireball', x, y, z, vx: dx * speed, vy: dy * speed, vz: dz * speed, life: 6, dmg, edm: G._edm || 1, from: who_hit(x, z), ...v });
}

function spawn_rocket(origin, dir, dmgMul = 1, kind = 'shell') {
  // shell and coal are painted sprites with their own light around them; the saw is steel and does not glow
  const mat = new THREE.SpriteMaterial({ map: projArt[kind], transparent: true, opacity: 1, depthWrite: false, alphaTest: 0.02 });
  const sp = new THREE.Sprite(mat), s = kind === 'ball' ? 1 : kind === 'shell' ? 1.3 : 1.5;
  sp.scale.set(s, s, 1);
  sp.position.set(origin.x, origin.y, origin.z);
  sp.renderOrder = 6;
  fxGroup.add(sp);
  const r = { x: origin.x, y: origin.y, z: origin.z, vx: dir.x * 31, vy: dir.y * 31, vz: dir.z * 31, life: 5, sp, mat, trailT: 0, dmg: WEAPONS.thumper.dmg * dmgMul, kind, size: s };
  G.rockets.push(r); return r;
}

// ---- the Nova's second act: the line it burned goes off, one star after another
function update_novas(dt) {
  for (let i = G.novas.length - 1; i >= 0; i--) {
    const n = G.novas[i]; if ((n.t -= dt) > 0) continue;
    G.novas.splice(i, 1);
    vfx.flash(n.x, n.y, n.z, n.r * 1.7, 0x9ae8ff, 0.2); vfx.ring(n.x, n.z, 0.2, n.r * 1.15, 0.32, 0x58d8ff, { y: n.y });
    vfx.embers(n.x, n.y, n.z, 9, [0.5, 0.9, 1], { speed: 8, life: 0.45, up: 0.4, gravity: 0 });
    for (let k = 0; k < 4; k++) { const a = rand(0, TAU), u = rand(-0.8, 0.8); ribs.beam(n, { x: n.x + Math.cos(a) * n.r, y: n.y + u * n.r * 0.7, z: n.z + Math.sin(a) * n.r }, { hex: 0x7fe8ff, w: 0.12, life: 0.16 }); }
    if (n.lead) { spawn_explosion(n.x, n.y, n.z, 0.6); G.shake = Math.max(G.shake, 0.3); }
    sfx_at('nova_pop', n.x, n.z, 0.55, 1 + n.k * 0.09);
    for (const e of G.enemies) {
      if (!e.alive || Math.hypot(e.x - n.x, e.y + e.height * 0.5 - n.y, e.z - n.z) > n.r + e.radius || !blast_reaches(n.x, n.z, e.x, e.z, e.radius)) continue;
      damage_enemy(e, n.dmg * roll_dmg(), e.x - n.x, e.z - n.z, 'beam'); if (e.alive) gun_effects(n.gun, e, n.dmg, { x: e.x, y: e.y + e.height * 0.5, z: e.z }, 0.4);
    }
    for (const b of G.barrels) if (b.alive && b.fuse < 0 && Math.hypot(b.x - n.x, b.z - n.z) < n.r + 0.6) b.fuse = FUSE_BARREL;
  }
}

// ---- Pyre: burning ground that sets demons alight and leaves you alone
function add_fire(x, z) {
  if (G.world.is_solid_at(x, z) || G.fires.some((f) => Math.hypot(f.x - x, f.z - z) < 1.1 && (f.t = 2.6))) return;
  if (G.fires.length > 18) G.fires.shift(); G.fires.push({ x, z, t: 2.6, k: 0 }); vfx.decal('scorch', x, z, 2.4, 0.03, 0.8);
}
function update_fires(dt) {
  for (let i = G.fires.length - 1; i >= 0; i--) {
    const f = G.fires[i]; f.t -= dt; f.k -= dt; if (f.t <= 0) { G.fires.splice(i, 1); continue; }
    if (Math.random() < dt * 34) vfx.add.spawn(f.x + rand(-0.9, 0.9), G.world.floor_at(f.x, f.z) + 0.1, f.z + rand(-0.9, 0.9), rand(-0.3, 0.3), rand(1.6, 3.4), rand(-0.3, 0.3), 0.5, 1, rand(0.35, 0.6), 0.1, 0.5, 0.05, -1, 1, 0, 1);
    if (f.k > 0) continue; f.k = 0.4;
    for (const e of G.enemies) if (e.alive && !e.def.fly && Math.hypot(e.x - f.x, e.z - f.z) < 1.4 + e.radius) ignite(e, 12);
  }
}

// ---- Ripper: tears add up, and the last one opens the wound
function shred(e, w, at, dx, dz) {
  if (!e.alive) return;
  e.shred = (e.shredT > G.time ? e.shred || 0 : 0) + 1; e.shredT = G.time + 1.8;
  if (e.shred < w.shred) return;
  e.shred = 0;
  const n = 34 + w.dmg, y = at.y;
  for (let i = -1; i <= 1; i++) { // three claw marks across the body
    const rx = -dz, rz = dx, o = i * 0.32;
    ribs.beam({ x: at.x + rx * (o - 0.7), y: y + 0.9, z: at.z + rz * (o - 0.7) }, { x: at.x + rx * (o + 0.5), y: y - 0.8, z: at.z + rz * (o + 0.5) }, { hex: 0xff3010, w: 0.13, life: 0.22, bright: 1.5 });
  }
  sfx_at('shred', e.x, e.z, 0.9, rand(0.9, 1.15)); vfx.blood(at.x, y, at.z, -dx, -dz, 20); vfx.debris(at.x, y, at.z, 5, [[0.6, 0.05, 0.04], [0.35, 0.02, 0.02]], 6, { life: 0.7, size: 0.12 });
  damage_enemy(e, n * (w.dmgMul || 1), dx, dz, 'rend');
}

// ---- Sawmill: cuts through bodies, skips off walls, then flies home
function drop_saw(r) {
  const p = toss_pickup(spawn_pickup('saws', r.x, r.z), Math.max(0.2, r.y - G.world.floor_at(r.x, r.z))); if (p) p.one = true;
}
function update_saw(r, dt) {
  const P = G.player, W = G.world, w = r.gun; r.age += dt; r.mat.rotation += dt * 26;
  const hy = P.y + 1.4, dx = P.x - r.x, dy = hy - r.y, dz = P.z - r.z, d = Math.hypot(dx, dy, dz) || 1;
  if (!r.home && (r.age > 0.75 || r.left <= 0)) { r.home = true; r.cut.clear(); }
  if (r.home) {
    const k = Math.min(1, dt * 7), sp = 27; r.vx += (dx / d * sp - r.vx) * k; r.vy += (dy / d * sp - r.vy) * k; r.vz += (dz / d * sp - r.vz) * k;
    if (d < 1.5 && P.alive) {
      G.ammo.saws = Math.min(AMMO_CAP.saws, G.ammo.saws + 1); G.sawHot = 2.2; audio.play('saw_catch', 0.8, 1); FEEL.gunY.v += 320;
      popup_screen('CAUGHT — NEXT SAW BURNS', 'gold', window.innerWidth / 2, window.innerHeight * 0.62, 0.7, 16); hudDirty = true; return true;
    }
  }
  const hit = (x, z) => W.is_solid_at(x, z) || W.floor_at(x, z) > r.y + 0.05; let b = false;
  if (hit(r.x + r.vx * dt, r.z)) { r.vx *= -1; b = true; }
  if (hit(r.x, r.z + r.vz * dt)) { r.vz *= -1; b = true; }
  const ny = r.y + r.vy * dt; if (ny < W.floor_at(r.x, r.z) + 0.25 || ny > W.ceil_at(r.x, r.z) - 0.25) { r.vy *= -1; b = true; }
  if (b) {
    r.left--; r.cut.clear(); vfx.sparks(r.x, r.y, r.z, -r.vx, 3, -r.vz, [1, 0.85, 0.5], 9); sfx_at('saw_wall', r.x, r.z, 0.7, rand(0.9, 1.2));
    if (r.left < -5) { drop_saw(r); return true; } // stuck behind a wall: it falls, go and get it
  }
  const ox = r.x, oy = r.y, oz = r.z; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.sp.position.set(r.x, r.y, r.z);
  ribs.beam({ x: ox, y: oy, z: oz }, r, { hex: r.hot ? 0xff7a20 : 0xb8c8d8, w: r.hot ? 0.34 : 0.2, life: 0.16, bright: r.hot ? 1 : 0.45 });
  for (const e of G.enemies) {
    if (!e.alive || r.cut.has(e) || Math.hypot(e.x - r.x, e.z - r.z) > e.radius + 0.65 * r.sizeMul || r.y < e.y - 0.2 || r.y > e.y + e.height + 0.3) continue;
    r.cut.add(e); const head = r.y > e.y + e.height * CRIT_HEIGHT, l = Math.hypot(r.vx, r.vz) || 1, n = r.dmg * roll_dmg() * (head ? (e.def.boss ? 1.3 : 1.6) : 1);
    vfx.blood(e.x, r.y, e.z, r.vx / l, r.vz / l, 14); sfx_at('saw_flesh', e.x, e.z, 0.9, rand(0.9, 1.15)); G.hitstop = Math.max(G.hitstop, 0.018);
    damage_enemy(e, n, r.vx / l, r.vz / l, 'bullet', { type: 'bullet', crit: head }); if (r.hot && e.alive) ignite(e, 18); if (e.alive) gun_effects(w, e, n, { x: e.x, y: r.y, z: e.z });
    hit_marker(head ? 'crit' : 'hit'); G.lv.hits++;
  }
  for (const v of G.vents) if (v.alive && !r.cut.has(v) && Math.hypot(v.x - r.x, v.z - r.z) < 1.7 && r.y < 2.6) { r.cut.add(v); damage_vent(v, r.dmg); }
  for (const q of G.barrels) if (q.alive && Math.hypot(q.x - r.x, q.z - r.z) < 1.2 && r.y < 2.4) damage_barrel(q, 30);
  return false;
}

function remove_projectile_visual(p) {
  fxGroup.remove(p.sp);
  p.mat.dispose();
}

// a blast reaches a body if its centre or either shoulder can see the origin, so walls are cover but thin corners are not
function blast_reaches(x, z, tx, tz, r) {
  const W = G.world, dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
  if (d < 0.4 || W.is_solid_at(x, z)) return true;
  const px = -dz / d * r * 0.8, pz = dx / d * r * 0.8;
  return W.los(x, z, tx, tz) || W.los(x, z, tx + px, tz + pz) || W.los(x, z, tx - px, tz - pz);
}

function explode_at(x, y, z, radius, dmg, selfDamage = false, causeType = 'explosion', skipBarrel = null, friendly = false, gun = null) {
  const hell = has_pact('hellfire') && (causeType === 'barrel' || causeType === 'fuse');
  if (hell) { radius *= 1.3; dmg *= 1.6; }
  spawn_explosion(x, y, z, radius / 3.4);
  particles.burst(x, y, z, 30, { speed: radius * 2.6, life: 0.55, up: 2.2, gravity: 7, cols: [[1, 0.52, 0.16], [1, 0.82, 0.38], [1, 0.28, 0.08], [0.9, 0.9, 0.75]] });
  // ---- layered VFX: shockwave rings, embers, debris, smoke, scorch
  vfx.ring(x, z, 0.4, radius * 1.25, 0.42, 0xffb050);
  vfx.ring(x, z, 0.2, radius * 0.8, 0.3, 0xff5a20, { delay: 0.05 });
  vfx.flash(x, y, z, radius * 1.35, 0xffe0a0, 0.16);
  vfx.burst(x, y, z, Math.min(46, Math.round(radius * 9)), { speed: radius * 2.4, life: 0.7, up: 2.6, gravity: 8, drag: 1.1, cols: [[1, 0.6, 0.2], [1, 0.86, 0.45], [1, 0.3, 0.08], [1, 0.95, 0.8]], size: 0.22, size1: 0.03, bounce: 0.2 });
  vfx.debris(x, y, z, 12, [[0.3, 0.22, 0.18], [0.5, 0.12, 0.08], [0.85, 0.4, 0.12]], radius * 1.8, { life: 1.1, size: 0.14 });
  vfx.puff(x, y, z, 9, { speed: 2.6, life: 1.5, size: 0.9, size1: 3.4, up: 1.2, cols: [[0.22, 0.2, 0.19], [0.34, 0.29, 0.26], [0.15, 0.13, 0.12]], alpha: 0.45 });
  if (G.world) {
    const cc = G.world.cell_of(x, z);
    if (!G.world.is_lava_cell(cc.cx, cc.cz)) vfx.decal('scorch', x, z, clamp(radius * 1.15, 1.4, 7), 0.03);
    else vfx.decal('crack', x, z, clamp(radius * 0.9, 1.2, 5), 0.04, 0.7);
  }
  const dPlayer = Math.hypot(x - G.player.x, y - (G.player.y + 1.2), z - G.player.z);
  const jolt = clamp(1.1 - dPlayer / 24, 0, 0.9);
  G.shake = Math.max(G.shake, jolt);
  if (jolt > 0.3) { FEEL.pitch.v += jolt * 0.7; FEEL.roll.v += rand(-1, 1) * jolt * 0.9; FEEL.gunY.v += jolt * 260; }
  sfx_at('explosion', x, z, 1.05, rand(0.92, 1.08));
  for (const e of G.enemies) {
    if (!e.alive) continue;
    const ex = e.x - x, ey = (e.y + e.height * 0.5) - y, ez = e.z - z;
    const ed = Math.hypot(ex, ey, ez);
    if (ed > radius + e.radius || !blast_reaches(x, z, e.x, e.z, e.radius)) continue;
    const fall = clamp(1 - Math.max(0, ed - e.radius * 0.5) / (radius + e.radius * 0.9) * 0.75, 0.25, 1);
    damage_enemy(e, dmg * fall * (gun ? roll_dmg() : 1), ex, ez, 'explosion', { type: causeType });
    if (gun) gun_effects(gun, e, dmg * fall, { x: e.x, y: e.y + e.height * 0.5, z: e.z }, 0.6);
  }
  // any blast catches nearby barrels: chain reaction on a short fuse
  for (const b of G.barrels) {
    if (!b.alive || b === skipBarrel) continue;
    if (b.fuse >= 0 && b.fuse < FUSE_BARREL - 0.02) continue;
    if (Math.hypot(b.x - x, b.z - z) <= radius + 0.6 && b.fuse < 0 && blast_reaches(x, z, b.x, b.z, 0.7)) b.fuse = FUSE_BARREL;
  }
  if (selfDamage) {
    const pd = Math.hypot(x - G.player.x, y - (G.player.y + 1.2), z - G.player.z);
    if (pd < radius + 0.5 && blast_reaches(x, z, G.player.x, G.player.z, PLAYER.radius)) {
      const fall = clamp(1 - pd / (radius + 0.5) * 0.7, 0.3, 1);
      damage_player((friendly ? 120 : dmg) * 0.42 * fall, x, z, true);
      // blasts throw you: a rocket at your feet is an expensive jump
      if (G.state === 'playing') { const P = G.player; P.vy = Math.max(P.vy, 7.5 * fall); P.y += 0.02; P.onGround = false; G.coyote = 0; }
    }
  }
  alert_noise(x, z, radius + 14);
  if (G.world) {
    // scorch sparks on floor
    particles.burst(x, 0.1, z, 8, { speed: radius * 1.2, life: 0.35, up: 1.8, gravity: 10, cols: [[1, 0.6, 0.2], [1, 0.35, 0.1]] });
  }
}

function boom_rocket(r, x, y, z, radius) {
  const w = r.gun;
  explode_at(x, y, z, (r.small ? 2.4 : radius) * ((w && w.blastMul) || 1), r.dmg || 130, true, 'explosion', null, false, w);
  if (!r.gren) { // the Thumper's whole point: the ground kicks
    vfx.ring(x, z, 0.6, radius * 1.9, 0.55, 0xffc070); vfx.decal('crack', x, z, radius * 1.5, 0.028); sfx_at('slam', x, z, 0.9, 0.75);
    vfx.debris(x, y, z, 14, [[0.4, 0.34, 0.3], [0.24, 0.2, 0.18]], 11, { life: 1.1, size: 0.2 });
    const near = clamp(1.2 - dist_to_player(x, z) / 20, 0, 1); G.shake = Math.max(G.shake, near); FEEL.dip.v -= near * 3;
    for (const e of G.enemies) if (e.alive && !e.gk && !e.def.fly && Math.hypot(e.x - x, e.z - z) < radius * 1.5) { e.vy = Math.max(e.vy, 7.5 * (e.type === 'brute' ? 0.6 : 1)); e.y += 0.02; e.state = 'pain'; e.stateT = 0.5; }
  }
  if (w && w.cluster && !r.small) for (let k = 0; k < 3; k++) {
    const a = k / 3 * TAU + rand(-0.4, 0.4), b = spawn_rocket({ x, y: Math.max(y, G.world.floor_at(x, z) + 0.4), z }, { x: 0, y: 0, z: 0 }, 1, 'ball'); b.small = b.gren = true; b.gun = w; b.dmg = r.dmg * 0.3; b.life = 0.55 + k * 0.09; b.vx = Math.cos(a) * 7; b.vy = 7; b.vz = Math.sin(a) * 7; b.sp.scale.set(0.5, 0.5, 1);
  }
}

// ---- Hellbouncer: every touch makes it meaner
function power_up(r, hit) {
  sfx_at('bounce', r.x, r.z, clamp(hit / 12, 0.3, 0.9), 0.7 + (r.n || 0) * 0.14); vfx.sparks(r.x, r.y, r.z, 0, 1, 0, [1, 0.7, 0.3], 3);
  if (r.small || hit < 5 || (r.n || 0) >= 6) return;
  r.n = (r.n || 0) + 1; r.dmg *= 1.16; r.size *= 1.11; r.sp.scale.set(r.size, r.size, 1); r.last = null;
  vfx.ring(r.x, r.z, 0.2, 1.2 + r.n * 0.35, 0.22, 0xff6a20, { y: r.y }); vfx.flash(r.x, r.y, r.z, 1.2 + r.n * 0.3, 0xff9040, 0.1);
}
function pinball(r, e) { // true: it bounced off this demon toward another
  let best = null, bd = 14; for (const o of G.enemies) if (o !== e && o.alive) { const d = Math.hypot(o.x - r.x, o.z - r.z); if (d < bd && G.world.los3(r.x, r.y, r.z, o.x, o.y + o.height * 0.6, o.z)) { bd = d; best = o; } }
  if (!best || (r.hits = (r.hits || 0) + 1) > 3) return false;
  const l = Math.hypot(r.vx, r.vz) || 1; damage_enemy(e, r.dmg * 0.45 * roll_dmg(), r.vx / l, r.vz / l, 'bullet'); if (e.alive) knock_enemy(e, r.vx, r.vz, 7);
  power_up(r, 12); r.last = e; r.life = Math.max(r.life, 0.9);
  const sp = 24, dx = best.x - r.x, dy = best.y + best.height * 0.55 - r.y, dz = best.z - r.z, d = Math.hypot(dx, dy, dz) || 1, t = d / sp; r.vx = dx / d * sp; r.vz = dz / d * sp; r.vy = dy / t + 9.5 * t; return true;
}

function update_projectiles(dt) {
  const P = G.player, W = G.world;
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const p = G.projectiles[i];
    p.life -= dt;
    if (p.life <= 0) { remove_projectile_visual(p); G.projectiles.splice(i, 1); continue; }
    if (p.g) p.vy -= p.g * dt;
    if (p.homing) { const tx = P.x - p.x, ty = P.y + 1.1 - p.y, tz = P.z - p.z, d = Math.hypot(tx, ty, tz) || 1, s = Math.hypot(p.vx, p.vy, p.vz), k = Math.min(1, p.homing * dt); p.vx += (tx / d * s - p.vx) * k; p.vy += (ty / d * s - p.vy) * k; p.vz += (tz / d * s - p.vz) * k; }
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
    let boom = false, direct = false;
    const blocked = W.is_solid_at(nx, nz) || ny < W.floor_at(nx, nz) - 0.3; // a wall, or the side of a ledge
    if (blocked || ny < W.floor_at(nx, nz) + 0.16 || ny > W.ceil_at(nx, nz) - 0.22) boom = true;
    // direct hit vs player body (two spheres: torso and legs)
    if (G.state === 'playing') {
      const c1 = Math.hypot(nx - P.x, ny - (P.y + 1.5), nz - P.z);
      const c2 = Math.hypot(nx - P.x, ny - (P.y + 0.65), nz - P.z);
      if (c1 < 0.55 + 0.46 * p.scale || c2 < 0.5 + 0.42 * p.scale) { boom = true; direct = true; }
    }
    if (boom) {
      const bx = blocked ? p.x : nx, bz = blocked ? p.z : nz, by = clamp(ny, W.floor_at(bx, bz) + 0.25, W.ceil_at(bx, bz) - 0.25);
      remove_projectile_visual(p);
      G.projectiles.splice(i, 1);
      if (p.pool) BOSS.zone(bx, bz, 1.6, 4, 12, 0x8cff50);
      if (p.shard && !direct && !p.pool) { // bullet-hell shards fizzle instead of booming; dozens land at once
        vfx.flash(bx, by, bz, 1.3 * p.scale, p.mat.color.getHex(), 0.09); vfx.sparks(bx, by, bz, -p.vx, 2, -p.vz, p.tint || [1, 0.6, 0.25], 3);
        continue;
      }
      spawn_explosion(bx, by, bz, 0.62 * p.scale);
      particles.burst(bx, by, bz, 10, { speed: 3.4, life: 0.34, up: 0.9, cols: [[1, 0.5, 0.15], [1, 0.8, 0.35], [1, 0.25, 0.06]] });
      sfx_at('fireball_hit', bx, bz, 0.85, rand(0.92, 1.1));
      if (G.state === 'playing') {
        G._edm = p.edm; G.srcName = p.from;
        if (direct) {
          damage_player(p.dmg, bx, bz, false);
        } else {
          const pd = Math.hypot(P.x - bx, P.z - bz);
          if (pd < 2.9 && Math.abs(P.y + 1 - by) < 2.6 && W.los(bx, bz, P.x, P.z)) {
            const fall = clamp(1 - pd / 3.1, 0, 1);
            damage_player(Math.max(4, p.dmg * 0.72 * fall), bx, bz, false);
          }
        }
        G._edm = 1; G.srcName = null;
      }
      continue;
    }
    // move; sprite trail core flicker
    p.x = nx; p.y = ny; p.z = nz;
    p.sp.position.set(nx, ny, nz);
    const s = p.scale * (1.5 + Math.sin(G.time * 38 + i) * 0.16);
    p.sp.scale.set(s, s, 1);
    if (p.shard) {
      const c = p.tint || [1, 0.6, 0.25];
      if (Math.random() < 0.25) vfx.add.spawn(nx, ny, nz, rand(-0.3, 0.3), rand(-0.2, 0.4), rand(-0.3, 0.3), 0.3, c[0], c[1], c[2], 0.2 * p.scale, 0.03, 0, 1, 0, 1);
      continue;
    }
    if (Math.random() < 0.6) particles.spawn(nx, ny, nz, rand(-0.5, 0.5), rand(-0.2, 0.8), rand(-0.5, 0.5), 0.3, 1, 0.45, 0.12, -0.5, 2.2);
    if (Math.random() < 0.45) vfx.burst(nx, ny, nz, 1, { speed: 0.9, life: 0.34, gravity: -0.4, drag: 2.2, cols: [[1, 0.55, 0.16], [1, 0.32, 0.08]], size: 0.26 * p.scale, size1: 0.05, spread: 0.04 });
    if (Math.random() < 0.3) vfx.puff(nx, ny, nz, 1, { speed: 0.35, life: 0.45, size: 0.3, size1: 0.9, up: 0.35, cols: [[0.42, 0.22, 0.14]], alpha: 0.3 });
  }

  update_novas(dt); update_fires(dt);
  // player rockets
  for (let i = G.rockets.length - 1; i >= 0; i--) {
    const r = G.rockets[i];
    if (r.saw) { if (update_saw(r, dt)) { remove_projectile_visual(r); G.rockets.splice(i, 1); } continue; }
    if (!r.gren) { r.vy -= 13 * dt; r.mat.rotation -= dt * 3; }
    r.life -= dt;
    if (r.life <= 0) {
      remove_projectile_visual(r); G.rockets.splice(i, 1);
      if (r.gren) boom_rocket(r, r.x, r.y, r.z, 4.0);
      continue;
    }
    if (r.gren) {
      // bank off walls, ledges, floor and ceiling; the blink speeds up with the fuse
      r.vy -= 19 * dt;
      const wall = (x, z) => W.is_solid_at(x, z) || W.floor_at(x, z) > r.y + 0.05;
      let hit = 0;
      const bk = r.small ? 0.68 : 0.94; // the coal keeps its speed off walls
      if (wall(r.x + r.vx * dt, r.z)) { hit = Math.abs(r.vx); r.vx *= -bk; }
      if (wall(r.x, r.z + r.vz * dt)) { hit = Math.max(hit, Math.abs(r.vz)); r.vz *= -bk; }
      if (wall(r.x + r.vx * dt, r.z + r.vz * dt)) { r.vx *= -bk; r.vz *= -bk; }
      const y = r.y + r.vy * dt;
      if ((y < W.floor_at(r.x, r.z) + 0.2 && r.vy < 0) || (y > W.ceil_at(r.x, r.z) - 0.2 && r.vy > 0)) { hit = Math.max(hit, Math.abs(r.vy)); r.vy *= r.small ? -0.58 : -0.8; r.vx *= r.small ? 0.82 : 0.95; r.vz *= r.small ? 0.82 : 0.95; }
      if (hit > 2.5) power_up(r, hit);
      if (r.life < 0.6) r.mat.opacity = Math.sin(r.life * 60) > 0 ? 1 : 0.45;
    }
    const nx = r.x + r.vx * dt, ny = r.y + r.vy * dt, nz = r.z + r.vz * dt;
    let boom = null;
    const fl = W.floor_at(nx, nz);
    if (r.gren) { /* bounces were handled above; only a demon sets it off early */ }
    else if (ny > W.ceil_at(nx, nz) - 0.2 || (ny < fl + 0.14 && ny > fl - 0.5 && !W.is_solid_at(nx, nz))) boom = { x: nx, y: clamp(ny, fl + 0.15, W.ceil_at(nx, nz) - 0.2), z: nz };
    else if (W.is_solid_at(nx, nz) || ny < fl) boom = { x: r.x, y: ny, z: r.z };
    if (!boom) {
      for (const e of G.enemies) {
        if (!e.alive) continue;
        const ed = Math.hypot(nx - e.x, ny - (e.y + e.height * 0.52), nz - e.z);
        if (ed < e.radius * 1.25 + 0.5) {
          if (r.gren && !r.small && (r.last === e || pinball(r, e))) continue; // off this one, into the next
          boom = { x: nx, y: ny, z: nz }; break;
        }
      }
    }
    if (boom) {
      remove_projectile_visual(r);
      G.rockets.splice(i, 1);
      boom_rocket(r, boom.x, boom.y, boom.z, r.gren ? 4 : 5);
      continue;
    }
    r.x = nx; r.y = ny; r.z = nz;
    r.sp.position.set(nx, ny, nz);
    r.trailT -= dt;
    if (r.trailT <= 0) {
      r.trailT = 0.014;
      particles.spawn(nx, ny, nz, rand(-0.4, 0.4), rand(-0.1, 0.7), rand(-0.4, 0.4), 0.42, 1, 0.55, 0.2, -0.8, 1.8);
      if (Math.random() < 0.5) particles.spawn(nx, ny, nz, rand(-0.8, 0.8), rand(0.2, 1.1), rand(-0.8, 0.8), 0.26, 1, 0.85, 0.45, 0, 2.4);
      vfx.puff(nx, ny, nz, 1, { speed: 0.5, life: 0.55, size: 0.35, size1: 1.3, up: 0.5, cols: [[0.45, 0.4, 0.38], [0.3, 0.27, 0.25]], alpha: 0.4 });
      vfx.burst(nx, ny, nz, 1, { speed: 1.2, life: 0.22, gravity: 2, cols: [[1, 0.75, 0.35]], size: 0.18, size1: 0.03, spread: 0.03 });
    }
  }
}

// ------------------------------------------------------------------ demon AI
function sfx_at(name, x, z, vol = 0.8, pitch = 1) {
  const d = Math.hypot(G.player.x - x, G.player.z - z);
  const atten = clamp(1 - d / 55, 0.22, 1), P = G.player;
  const dx = x - P.x, dz = z - P.z, near = clamp((d - 0.8) / 3, 0, 1); // no hard panning for things on top of you
  const right = (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / (d || 1), fwd = (-dx * Math.sin(P.yaw) - dz * Math.cos(P.yaw)) / (d || 1);
  audio.play_at(name, vol * atten, pitch, right * near, fwd < -0.35 && near > 0.5);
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

const boss_roar = (e) => (e.type === 'warden' ? 'warden_roar' : e.type === 'seraph' ? 'seraph_roar' : e.type === 'matron' ? 'matron_roar' : e.type === 'judge' ? 'judge_roar' : 'tyrant_roar');

// Ground shockwaves. They hug the floor they were born on: jump, dash through, or be standing on higher ground.
const WAVE = { speed: 13, height: 0.55, dmg: 20 };
const waveGeo = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true);
function spawn_shockwave(x, z, y, max = 13, delay = 0) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(waveGeo, mat);
  m.position.set(x, y + WAVE.height / 2, z); m.visible = false; m.renderOrder = 4;
  fxGroup.add(m);
  G.waves.push({ x, z, y, r: 0.8, max, delay, hit: false, m, mat, dmg: G._edm || 1 });
}
function clear_waves() { for (const w of G.waves) { fxGroup.remove(w.m); w.mat.dispose(); } G.waves = []; }
// ---- the dark has things in it. They come up when you are well inside the room, or when you take what is on the pedestal
// ---- the ones who came before
const ghostTex = new THREE.CanvasTexture(ghost_canvas()); ghostTex.magFilter = ghostTex.minFilter = THREE.NearestFilter; ghostTex.colorSpace = THREE.SRGBColorSpace;
function place_echoes(level, index) {
  (level.echoes || []).forEach((c, i) => { const q = ECHOES[index] && ECHOES[index][i]; if (!q) return; const p = G.world.cell_center(c.x, c.z), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ghostTex, transparent: true, opacity: 0, depthWrite: false })); sp.scale.set(1.1, 1.92, 1); sp.position.set(p.x, 1.05, p.z); entityGroup.add(sp); G.ghosts.push({ x: p.x, z: p.z, sp, q, id: index * 3 + i, t: 0, said: false }); });
}
dom.whisper = $('whisper');
// what stands up out of a keeper when it is over: a man in a coat, for a moment
function leave_ghost(x, z) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ghostTex, transparent: true, opacity: 0, depthWrite: false })); sp.scale.set(1.1, 1.92, 1); sp.position.set(x, 1.05, z); entityGroup.add(sp); G.ghosts.push({ sp, x, z, y: 0, q: ['', ''], said: true, t: -5, id: -1 }); }
function whisper(who, text, hold = 0) { const el = dom.whisper; el.firstChild.textContent = who; el.lastChild.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(G.whisperT); G.whisperT = setTimeout(() => el.classList.remove('on'), hold || 2600 + text.length * 52); }
function heard_echoes() { try { return new Set(JSON.parse(localStorage.getItem('hellgate_echoes')) || []); } catch (e) { return new Set(); } }
function update_ghosts(dt) {
  const P = G.player;
  for (const g of G.ghosts) {
    const d = Math.hypot(g.x - P.x, g.z - P.z);
    if (!g.said && d < 4.2 && G.world.los(g.x, g.z, P.x, P.z)) { g.said = true; whisper(g.q[0], g.q[1]); audio.play('whisper', 0.9, 1); const h = heard_echoes(); h.add(g.id); try { localStorage.setItem('hellgate_echoes', JSON.stringify([...h])); } catch (e) { /* ignore */ } }
    if (g.said) g.t += dt;
    const want = g.said ? Math.max(0, 0.6 - g.t * 0.2) : clamp(1 - (d - 5) / 16, 0, 1) * 0.3; g.sp.material.opacity += (want * (0.85 + Math.sin(G.time * 5.1 + g.x) * 0.15) - g.sp.material.opacity) * Math.min(1, dt * 3);
    g.sp.position.y = 1.05 + Math.sin(G.time * 0.9 + g.z) * 0.04 + g.t * 0.12;
  }
}
// ---- how it feels to be here right now: how close the fight is, what you can hear when there is none
function update_mood(dt) {
  const P = G.player; let n = 0; for (const e of G.enemies) if (e.alive && e.aware && !(e.def.still)) { const d = dist_to_player(e.x, e.z); n += d < 12 ? 1 : d < 34 ? 0.55 : 0.1; }
  const S = G.sector, want = G.keeper ? 1 : clamp(n * 0.24 + (G.chain > 2 ? 0.2 : 0) + (S && S.surgeT > 0 ? 0.4 : 0) + (DIRECTOR.shut ? 0.6 : 0), 0, 1);
  audio.tension = clamp(audio.tension + clamp(want - audio.tension, -0.11 * dt, 1.1 * dt), 0, 1); G.tension = audio.tension;
  G.world.dim += ((G.keeper ? 0.62 : 1) * ((G.omen && G.omen.light) || 1) - G.world.dim) * Math.min(1, dt * 0.8);
  if (G.tension < 0.3 && (G.farT = (G.farT ?? 7) - dt) <= 0) { G.farT = rand(8, 19); audio.play_at(pick(['groan', 'groan', 'far_door', 'far_chain', 'far_boom', 'whisper']), rand(0.16, 0.32), rand(0.75, 1), rand(-1, 1), true); }
  if (P.hp < 30 && P.alive && (G.heartT = (G.heartT || 0) - dt) <= 0) { G.heartT = 0.55 + P.hp / 60; audio.play('heart', 0.9, 1); }
  // RALLY: what you just lost is still warm. Hurt something, close up, and you get it back
  if (G.rallyT > 0) G.rallyT -= dt; else if (G.rally > 0) G.rally = Math.max(0, G.rally - 22 * dt);
  const r = Math.round(G.rally || 0); if (r !== hudCache.rally) { hudCache.rally = r; dom.hpNum.dataset.rally = r > 0 ? '+' + r : ''; }
}
function rally_hit(e, dmg) {
  if (!(G.rally > 0.5) || !(dmg > 0)) return; const n = Math.min(G.rally, dmg * (dist_to_player(e.x, e.z) < 7.5 ? 0.16 : 0.05), PLAYER.maxHp - G.player.hp); if (n <= 0) return;
  G.rally -= n; G.player.hp += n; G.rallied = (G.rallied || 0) + n;
}

function update_waves(dt) {
  const P = G.player;
  for (const w of G.waves) {
    if (w.delay > 0) { w.delay -= dt; continue; }
    w.r += WAVE.speed * dt;
    const k = w.r / w.max;
    w.m.visible = true; w.m.scale.set(w.r, WAVE.height, w.r); w.mat.opacity = 0.75 * Math.min(1, (1 - k) * 3);
    for (let i = 0; i < 3; i++) {
      const a = rand(0, TAU);
      vfx.puff(w.x + Math.cos(a) * w.r, w.y + 0.2, w.z + Math.sin(a) * w.r, 1, { speed: 0.8, life: 0.4, size: 0.4, size1: 1.1, up: 0.9, cols: [[0.6, 0.62, 0.6]], alpha: 0.35 });
    }
    const d = Math.hypot(P.x - w.x, P.z - w.z);
    if (!w.hit && G.state === 'playing' && Math.abs(d - w.r) < 0.75 && P.y < w.y + WAVE.height && P.y > w.y - 0.5 && G.world.los(w.x, w.z, P.x, P.z)) {
      // checked every tick, so a dodge has to clear the whole band. Dash and spawn wards count as cleared.
      w.hit = true;
      if (P.dashT <= 0 && P.invulnT <= 0) {
        G._edm = w.dmg; damage_player(WAVE.dmg, w.x, w.z, false); G._edm = 1;
        if (G.state === 'playing') { P.vy = 5; P.onGround = false; G.coyote = 0; }
        if (!G.waveHint) { G.waveHint = true; say('JUMP THE SHOCKWAVE — OR FIGHT IT FROM HIGH GROUND', 'warn', 3600); }
      }
    }
  }
  G.waves = G.waves.filter((w) => { if (w.r < w.max) return true; fxGroup.remove(w.m); w.mat.dispose(); return false; });
}
function begin_leap(e) {
  const P = G.player, W = G.world;
  // lands where you are heading, if the ground there will hold it
  let tx = P.x + P.vx * 0.4, tz = P.z + P.vz * 0.4;
  if (!W.los(e.x, e.z, tx, tz)) { tx = P.x; tz = P.z; }
  [tx, tz] = W.resolve_circle(tx, tz, e.radius);
  if (!enemy_standable(tx, tz, e.radius)) { tx = e.x; tz = e.z; }
  e.leapMax = e.leapT = 0.78;
  e.lx0 = e.x; e.lz0 = e.z; e.ly0 = e.y; e.lx1 = tx; e.lz1 = tz; e.ly1 = W.floor_at(tx, tz);
  e.lh = clamp(Math.min(W.ceil_at(e.x, e.z), W.ceil_at(tx, tz)) - e.height - Math.max(e.ly0, e.ly1) - 0.15, 0.6, 4);
  e.kvx = e.kvz = 0; e.sqV -= 6;
  vfx.ring(tx, tz, 3.4, 0.6, 0.78, 0xff4030); // closing ring: get out of here
  vfx.ring(tx, tz, 0.4, 3.2, 0.78, 0xff8040);
  sfx_at('dash', e.x, e.z, 1, 0.5);
}
function update_leap(e, dt) {
  e.leapT -= dt;
  const k = clamp(1 - e.leapT / e.leapMax, 0, 1);
  e.x = lerp(e.lx0, e.lx1, k); e.z = lerp(e.lz0, e.lz1, k);
  e.y = lerp(e.ly0, e.ly1, k) + Math.sin(Math.PI * k) * e.lh;
  set_enemy_frame(e, 'attack');
  if (e.leapT > 0) return;
  e.y = e.ly1; e.sqV += 9;
  const P = G.player, d = Math.hypot(P.x - e.x, P.z - e.z);
  sfx_at('slam', e.x, e.z, 1.1, 1);
  G.shake = Math.max(G.shake, clamp(1.05 - d / 26, 0.15, 0.85)); FEEL.pitch.v -= clamp(1 - d / 20, 0, 1) * 0.8;
  vfx.decal('crack', e.x, e.z, 5, 0.03); vfx.ring(e.x, e.z, 0.6, 5, 0.3, 0xbff2ff);
  vfx.debris(e.x, e.y + 0.4, e.z, 14, [[0.6, 0.56, 0.46], [0.35, 0.32, 0.28]], 8, { life: 0.9, size: 0.14 });
  G._edm = e.dmgMul || 1;
  if (d < 2.9 && Math.abs(P.y - e.y) < 1.6) damage_player(rand(18, 24), e.x, e.z, false);
  spawn_shockwave(e.x, e.z, e.y, e.gk ? 18 : e.def.boss ? 13 : 8);
  if (e.def.boss && e.phase >= 2) spawn_shockwave(e.x, e.z, e.y, 13, 0.5);
  G._edm = 1;
  // enraged: it does not stop at one
  if (e.gk) return;
  e.state = 'recover'; e.stateT = e.def.recover;
  if (e.phase === 3 && !e.chained) { e.chained = true; e.attackCd = 0.15; e.leapNext = true; } else { e.chained = false; e.attackCd = rand(e.def.cd[0], e.def.cd[1]) * (e.phase === 1 ? 1 : 0.8) * G.diff.cd; }
}

function begin_enemy_attack(e, kind) {
  e.state = 'attack';
  e.attackKind = kind;
  e.stateT = e.def.windup;
  e.moveSpeed = 0;
  set_enemy_frame(e, 'attack');
  if (e.def.boss) sfx_at(boss_roar(e), e.x, e.z, kind === 'melee' ? 0.5 : 0.72, e.hp < e.def.hp * 0.45 ? 1.1 : 1);
  else if (e.type === 'brute') sfx_at('brute_growl', e.x, e.z, 0.7, rand(0.88, 1.05));
}

function perform_enemy_attack(e, dist) {
  const P = G.player;
  if (G.state !== 'playing') return;
  G._edm = e.dmgMul || 1;
  const dx = P.x - e.x, dz = P.z - e.z;
  const d = Math.hypot(dx, dz) || 1;
  const nx = dx / d, nz = dz / d;
  if (e.breed && breed_attack(e, d, nx, nz)) return;
  if (e.type === 'grunt') {
    const muzzleY = e.y + e.height * 0.62;
    let tx = P.x + rand(-0.7, 0.7), ty = P.y + 1.25 + rand(-0.5, 0.5), tz = P.z + rand(-0.7, 0.7);
    const hitChance = clamp(0.74 - d * 0.016 - (P.moving ? 0.09 : 0) - (P.onGround ? 0 : 0.1) - (P.dashT > 0 ? 0.35 : 0), 0.14, 0.74);
    const hit = Math.random() < hitChance;
    if (hit) {
      tx = P.x + rand(-0.18, 0.18); ty = P.y + 1.25; tz = P.z + rand(-0.18, 0.18);
      damage_player(rand(6, 10), e.x, e.z, false);
    }
    beams.add(e.x + nx * 0.5, muzzleY, e.z + nz * 0.5, tx, ty, tz, 0xff6a3a, 0.1, 0.012, 1.1);
    sfx_at('grunt_shot', e.x, e.z, 0.85, e.def.pitch * rand(0.94, 1.06));
    particles.spawn(e.x + nx * 0.7, muzzleY, e.z + nz * 0.7, nx * 1.5, 1, nz * 1.5, 0.14, 1, 0.7, 0.3, 0, 1);
  } else if (e.type === 'imp') {
    const sx = e.x + nx * 0.6, sy = e.y + e.height * 0.64, sz = e.z + nz * 0.6;
    const ty = P.y + 1.22 + rand(-0.15, 0.2);
    const tx = P.x + rand(-0.35, 0.35), tz = P.z + rand(-0.35, 0.35);
    let vx = tx - sx, vy = ty - sy, vz = tz - sz;
    const vl = Math.hypot(vx, vy, vz) || 1;
    spawn_fireball(sx, sy, sz, vx / vl, vy / vl, vz / vl, 19, 18, 1);
    sfx_at('imp_fire', e.x, e.z, 0.85, rand(0.9, 1.1));
  } else if (e.type === 'brute') {
    if (d < 3.25 && Math.abs(P.y - e.y) < 1.9 && G.world.los(e.x, e.z, P.x, P.z)) {
      damage_player(rand(16, 23), e.x, e.z, false);
      G.shake = Math.max(G.shake, 0.45);
    }
    particles.burst(e.x + nx * 1.2, 0.25, e.z + nz * 1.2, 7, { speed: 3.5, life: 0.3, up: 0.7, cols: [[0.45, 0.35, 0.28], [0.3, 0.24, 0.2]] });
    sfx_at('land', e.x, e.z, 1.3, 0.55);
  } else if (e.type === 'tyrant') {
    if (e.attackKind === 'melee') {
      if (d < e.def.melee + 1.0 && Math.abs(P.y - e.y) < 2.6 && G.world.los(e.x, e.z, P.x, P.z)) {
        damage_player(rand(23, 31), e.x, e.z, false);
        G.shake = Math.max(G.shake, 0.7);
      }
      particles.burst(e.x + nx * 1.7, 0.3, e.z + nz * 1.7, 16, { speed: 6, life: 0.45, up: 1.2, cols: [[1, 0.5, 0.16], [0.45, 0.35, 0.28]] });
      sfx_at('explosion', e.x, e.z, 0.5, 1.4);
    } else {
      const enraged = e.hp < e.def.hp * 0.45;
      const speed = enraged ? 22.4 : 19.8;
      const sy = e.y + e.height * 0.68;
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
  } else if (e.type === 'warden') {
    if (e.attackKind === 'leap') { begin_leap(e); return; }
    if (e.attackKind === 'melee') {
      if (d < e.def.melee + 1.0 && Math.abs(P.y - e.y) < 2.6 && G.world.los(e.x, e.z, P.x, P.z)) { damage_player(rand(20, 27), e.x, e.z, false); G.shake = Math.max(G.shake, 0.6); }
      sfx_at('slam', e.x, e.z, 0.9, 1.2);
      spawn_shockwave(e.x + nx * 1.5, e.z + nz * 1.5, e.y, 7);
    } else {
      // a fan of bone shards at shin height: one jump clears it
      const base = Math.atan2(nz, nx), y = e.y + 0.6;
      for (let i = -3; i <= 3; i++) {
        const a = base + i * 0.17, vy = clamp((P.y + 0.55 - y) / d, -0.4, 0.4), l = Math.hypot(1, vy);
        spawn_fireball(e.x + Math.cos(a) * 1.4, y, e.z + Math.sin(a) * 1.4, Math.cos(a) / l, vy / l, Math.sin(a) / l, 17, 14, 0.85);
        G.projectiles[G.projectiles.length - 1].mat.color.setHex(0x9fe8ff);
      }
      sfx_at('imp_fire', e.x, e.z, 1, 0.7);
    }
  } else if (e.type === 'hound') {
    if (d < 3.1 && Math.abs(P.y - e.y) < 1.7 && G.world.los(e.x, e.z, P.x, P.z)) {
      damage_player(rand(9, 14), e.x, e.z, false);
      G.shake = Math.max(G.shake, 0.22);
    }
    sfx_at('hound_bite', e.x, e.z, 0.9, e.def.pitch * rand(0.92, 1.1));
    particles.burst(e.x + nx * 0.9, 0.5, e.z + nz * 0.9, 6, { speed: 3, life: 0.26, up: 0.7, cols: [[0.85, 0.08, 0.04], [0.5, 0.03, 0.02]] });
  } else if (e.type === 'wisp') {
    // storm wisp: fast cyan bolt from the air, aimed at chest height
    const sx = e.x + nx * 0.6, sy = e.y + e.height * 0.5, sz = e.z + nz * 0.6;
    const ty = P.y + 1.2 + rand(-0.15, 0.2);
    const tx = P.x + rand(-0.3, 0.3), tz = P.z + rand(-0.3, 0.3);
    let vx = tx - sx, vy = ty - sy, vz = tz - sz;
    const vl = Math.hypot(vx, vy, vz) || 1;
    spawn_fireball(sx, sy, sz, vx / vl, vy / vl, vz / vl, 23, 15, 0.9);
    sfx_at('imp_fire', e.x, e.z, 0.7, 1.35);
    particles.burst(sx, sy, sz, 6, { speed: 4, life: 0.28, up: 0.6, cols: [[0.35, 0.85, 1], [0.75, 0.96, 1]] });
  }
}

function breed_attack(e, d, nx, nz) {
  const P = G.player, y = e.y + e.height * 0.62;
  const toss = (a, vy, speed, dmg, scale) => {
    const l = Math.hypot(1, vy); spawn_fireball(e.x + Math.cos(a) * 0.7, y, e.z + Math.sin(a) * 0.7, Math.cos(a) / l, vy / l, Math.sin(a) / l, speed, dmg, scale);
    const p = G.projectiles[G.projectiles.length - 1]; p.shard = true; return p;
  };
  const base = Math.atan2(nz, nx), rise = (P.y + 1.2 - y) / Math.max(2, d);
  switch (e.breed) {
    case 'marksman': {
      // the red line locked a moment ago: be off it
      const a = e.aimA ?? base, len = G.world.raycast(e.x, e.z, Math.cos(a), Math.sin(a), 70), dx = P.x - e.x, dz = P.z - e.z;
      const f = dx * Math.cos(a) + dz * Math.sin(a), off = Math.abs(-dx * Math.sin(a) + dz * Math.cos(a));
      beams.add(e.x, y, e.z, e.x + Math.cos(a) * len, y + rise * len, e.z + Math.sin(a) * len, 0xffb0a0, 0.16, 0.05, 2);
      sfx_at('rail', e.x, e.z, 0.7, 1.2);
      if (f > 0 && f < len + 0.3 && off < 0.7 && P.y < y + 1) damage_player(rand(22, 28), e.x, e.z, false);
      return true;
    }
    case 'scrapper': for (let i = -2; i <= 2; i++) toss(base + i * 0.11 + rand(-0.03, 0.03), rise, 22, 6, 0.55); sfx_at('grunt_shot', e.x, e.z, 1, 0.7); return true;
    case 'triad': for (let i = -1; i <= 1; i++) toss(base + i * 0.2, rise, 18, 14, 0.95); sfx_at('imp_fire', e.x, e.z, 0.9, 0.85); return true;
    case 'mortar': { // a lob that leads you and leaves a burning patch
      const T = clamp(d / 13, 0.7, 1.6), tx = P.x + P.vx * T * 0.6 - e.x, tz = P.z + P.vz * T * 0.6 - e.z, p = toss(base, 0, 1, 16, 1.2);
      p.g = 14; p.vx = tx / T; p.vz = tz / T; p.vy = (P.y - y) / T + 0.5 * p.g * T; p.pool = true; p.mat.color.setHex(0x9dff5a);
      sfx_at('thump', e.x, e.z, 0.6, 1.3); return true;
    }
    case 'leaper': if (d < 3.4) return false; begin_leap(e); return true;
    case 'tempest': for (let i = 0; i < 9; i++) { const p = toss(base + i / 9 * TAU, clamp(rise, -0.5, 0.2), 12, 12, 0.85); p.mat.color.setHex(0xd080ff); } sfx_at('nova', e.x, e.z, 0.4, 1.6); return true;
  }
  return false;
}

function enemy_fly_standable(x, z, r) {
  const W = G.world;
  if (W.is_solid_at(x, z)) return false;
  for (const [ox, oz] of [[r * 0.62, 0], [-r * 0.62, 0], [0, r * 0.62], [0, -r * 0.62]]) {
    if (W.is_solid_at(x + ox, z + oz)) return false;
  }
  return true;
}

function spawn_summon(e, type) {
  for (let a = 0; a < 12; a++) {
    const ang = rand(0, TAU), r = rand(2.2, 3.8);
    const x = e.x + Math.cos(ang) * r, z = e.z + Math.sin(ang) * r;
    if (!enemy_standable(x, z, 0.6)) continue;
    if (e.home && !BOSS.in_rect(e.home, x, z, 0.8)) continue;
    const g = spawn_enemy(type, x, z, { aware: true });
    g.spawnT = 0.45;
    G.lv.total++;
    vfx.ring(x, z, 0.3, 2.6, 0.45, 0xff7030);
    return g;
  }
  return null;
}

function update_enemy_ai(e, dt) {
  if (!e.alive) return;
  if (e.gk) { BOSS.update(e, dt); return; }
  if (e.def.still) { BOSS.idol(e, dt); return; }
  const P = G.player, W = G.world;
  if (e.leapT > 0) { update_leap(e, dt); return; }
  update_enemy_ground(e, dt);
  if (e.spawnT > 0) { // still climbing out: visible and shootable, but cannot act yet
    if (e.spawnT > e.spawnMax) e.spawnMax = e.spawnT;
    e.spawnT -= dt; e.moveSpeed = 0;
    if (e.spawnT <= 0) e.sqV += 4;
    return;
  }
  update_enemy_knock(e, dt);
  e.animT += dt;
  e.attackCd -= e.frenzied ? dt * 1.6 : dt;
  if (e.blinkCd > 0) e.blinkCd -= dt;
  e.strafeT -= dt;
  if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = rand(0.7, 2.1); }
  const dx = P.x - e.x, dz = P.z - e.z;
  const dist = Math.hypot(dx, dz) || 0.001;

  // Boss room lobby: the moment the player steps into a tyrant's hall it wakes, along with the adds in the hall.
  if (!e.aware && e.bossRoom && G.state === 'playing') {
    const pc = W.cell_of(P.x, P.z), r = e.bossRoom;
    if (pc.cx >= r.x - 0.5 && pc.cx <= r.x + r.w + 0.5 && pc.cz >= r.z - 0.5 && pc.cz <= r.z + r.h + 0.5) {
      alert_enemy(e);
      for (const o of G.enemies) {
        if (o === e || !o.alive || o.aware) continue;
        const oc = W.cell_of(o.x, o.z);
        if (oc.cx >= r.x && oc.cx <= r.x + r.w && oc.cz >= r.z && oc.cz <= r.z + r.h) alert_enemy(o);
      }
      G.shake = Math.max(G.shake, 0.35);
      say('THE HALL WAKES', 'warn', 2200);
    }
  }

  if (!e.aware) {
    e.moveSpeed = 0;
    set_enemy_frame(e, 'walkA');
    if (G.state === 'playing' && dist < e.def.aggro && W.los3(e.x, e.y + e.height * 0.7, e.z, P.x, P.y + 1.4, P.z)) alert_enemy(e);
    return;
  }
  if (G.state !== 'playing') { e.moveSpeed = 0; set_enemy_frame(e, e.state === 'attack' ? 'attack' : 'walkA'); return; }

  // ---- tyrant phases: 1 (100-66%), 2 (66-33%, volleys + charge + strafe), 3 (<33%, enraged + one summon)
  // runs before the pain/attack early-returns so a phase change can never be skipped
  if (e.def.boss) {
    const ratio = e.hp / e.maxHp;
    const ph = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
    if (ph !== e.phase) {
      e.phase = ph;
      audio.play(boss_roar(e), 0.95, ph === 3 ? 0.82 : 1.05);
      G.shake = Math.max(G.shake, 0.5);
      vfx.ring(e.x, e.z, 1.0, 9, 0.55, 0xffa030);
      popup_world(e.x, e.y + e.height + 1.0, e.z, ph === 3 ? 'ENRAGED' : 'PHASE ' + ph, 'gold', 1.0, 26);
      if (ph >= 2) { G.flashT = Math.max(G.flashT, 0.12); }
      if (ph === 3 && !e.summoned) {
        e.summoned = true;
        const brood = e.type === 'warden' ? 'hound' : 'imp';
        spawn_summon(e, brood); spawn_summon(e, brood);
        say(e.type === 'warden' ? 'THE WARDEN LOOSES ITS HOUNDS' : 'THE TYRANT CALLS ITS BROOD', 'warn', 2600);
      }
    }
    if (e.chargeCd > 0) e.chargeCd -= dt;
    if (e.chargeT > 0) e.chargeT -= dt;
  }

  if (e.state === 'pain') {
    e.stateT -= dt; e.moveSpeed = 0; set_enemy_frame(e, 'walkA');
    if (e.stateT <= 0) e.state = 'chase';
    return;
  }
  if (e.state === 'attack') {
    e.stateT -= dt; e.moveSpeed = 0; set_enemy_frame(e, 'attack');
    if (e.breed === 'marksman') {
      if (e.stateT > 0.3 || e.aimA === undefined) e.aimA = Math.atan2(dz, dx);
      const L = W.raycast(e.x, e.z, Math.cos(e.aimA), Math.sin(e.aimA), 70), y = e.y + e.height * 0.62;
      beams.add(e.x, y, e.z, e.x + Math.cos(e.aimA) * L, y + (P.y + 1.2 - y) / dist * L, e.z + Math.sin(e.aimA) * L, e.stateT > 0.3 ? 0x902018 : 0xff3020, 0.03, 0, e.stateT > 0.3 ? 0.8 : 1.8);
    }
    if (e.stateT <= 0) {
      perform_enemy_attack(e, dist);
      G._edm = 1;
      if (e.leapT > 0) return; // airborne: update_leap decides what happens next
      e.state = 'recover'; e.stateT = e.def.recover;
      let cd = rand(e.def.cd[0], e.def.cd[1]);
      if (e.def.boss) cd *= e.phase === 3 ? 0.6 : e.phase === 2 ? 0.82 : 1;
      e.attackCd = cd * G.diff.cd;
    }
    return;
  }
  if (e.state === 'recover') {
    e.stateT -= dt; e.moveSpeed = 0; set_enemy_frame(e, 'walkA');
    if (e.stateT <= 0) e.state = 'chase';
    return;
  }

  // chase / attack decision
  const los = W.los3(e.x, e.y + e.height * 0.7, e.z, P.x, P.y + 1.4, P.z);
  // a straight line over lava is a dead end for anything on foot: path around instead of hugging the edge
  const direct = los && (e.def.fly || !W.crosses_lava(e.x, e.z, P.x, P.z) || (e.def.ranged && dist <= e.def.keep));
  if (e.attackCd <= 0 && los) {
    let want = null;
    if (e.type === 'tyrant' && e.chargeT > 0 && dist <= e.def.melee * 1.2) {
      want = 'melee';
    } else if (e.def.melee && dist <= e.def.melee) {
      want = e.type === 'tyrant' && dist > e.def.melee * 0.62 && Math.random() < (e.phase >= 2 ? 0.45 : 0.4) ? 'ranged' : 'melee';
    } else if (e.def.ranged && dist <= e.def.range && dist > 1.4) {
      want = 'ranged';
    }
    if (e.type === 'warden' && want === 'ranged') {
      want = e.leapNext || (dist > 5 && dist < 24 && Math.random() < 0.6) ? 'leap' : 'ranged';
      e.leapNext = want === 'ranged'; // never two fans in a row
    }
    if (want) { begin_enemy_attack(e, want); return; }
  }

  const flyer = !!e.def.fly;
  let dirX = 0, dirZ = 0;
  if (direct) {
    const nx = dx / dist, nz = dz / dist;
    if (flyer) {
      // storm wisp: orbit at range, bob, strafe. Never touches the ground plane.
      e.flyT += dt;
      if (!(e.dodgeT > 0) && Math.random() < dt * 0.5) e.dodgeT = 0.3;
      if (e.dodgeT > 0) e.dodgeT -= dt;
      const weave = Math.sin(G.time * 3.1 + e.x * 1.3) * 0.45;
      if (dist > e.def.keep) { dirX += nx; dirZ += nz; }
      else if (dist < e.def.keep * 0.55) { dirX -= nx; dirZ -= nz; }
      dirX += -nz * e.strafe * (e.dodgeT > 0 ? 1.5 : 0.8) + nx * weave;
      dirZ += nx * e.strafe * (e.dodgeT > 0 ? 1.5 : 0.8) + nz * weave;
    } else if (e.type === 'tyrant') {
      if (e.chargeT > 0) {
        dirX = e.chargeX; dirZ = e.chargeZ;
      } else {
        // phase 2+: stalk sideways around the player, then pick a charge line
        const strafe = e.phase >= 2 ? 0.55 : 0.25;
        if (dist > e.def.keep) { dirX += nx; dirZ += nz; }
        else if (dist < e.def.keep * 0.5) { dirX -= nx * 0.7; dirZ -= nz * 0.7; }
        dirX += -nz * e.strafe * strafe; dirZ += nx * e.strafe * strafe;
        if (e.phase >= 2 && e.chargeCd <= 0 && dist > 5 && dist < 17) {
          e.chargeT = 0.55; e.chargeCd = rand(3.0, 4.6);
          e.chargeX = nx; e.chargeZ = nz;
          sfx_at('brute_growl', e.x, e.z, 0.9, 0.7);
          popup_world(e.x, e.y + e.height + 0.9, e.z, 'CHARGE', 'red', 0.6, 18);
        }
      }
    } else if (e.type === 'hound') {
      // hellhound: weave in, then commit to a straight sprint
      e.chargeCd -= dt;
      if (e.chargeT > 0) {
        e.chargeT -= dt;
        dirX = e.chargeX; dirZ = e.chargeZ;
      } else {
        const weave = dist > 5 ? Math.sin(G.time * 6.5 + e.x * 1.7) * 0.95 : 0;
        dirX = nx - nz * weave; dirZ = nz + nx * weave;
        // flank with the lane so packs pincer instead of lining up
        dirX += -nz * e.lane * 0.4; dirZ += nx * e.lane * 0.4;
        if (e.chargeCd <= 0 && dist < 19 && dist > 4.5) {
          e.chargeT = 0.42; e.chargeCd = rand(1.4, 2.4);
          e.chargeX = nx; e.chargeZ = nz;
        }
      }
    } else if (e.def.ranged) {
      if (dist > e.def.keep) { dirX += nx; dirZ += nz; }
      else if (dist < e.def.keep * 0.42) { dirX -= nx * 0.85; dirZ -= nz * 0.85; }
      dirX += -nz * e.strafe * 0.7; dirZ += nx * e.strafe * 0.7;
      // ranged demons drift along their lane so a firing line spreads out
      dirX += -nz * e.lane * 0.3; dirZ += nx * e.lane * 0.3;
    } else {
      dirX = nx; dirZ = nz;
      dirX += -nz * e.lane * 0.3; dirZ += nx * e.lane * 0.3;
    }
  } else {
    // no line of sight: follow this demon's lane flow field so the rush approaches from three angles
    const tgt = W.flow_dir(e.x, e.z, e.lane);
    if (tgt) {
      const fx = tgt.x - e.x, fz = tgt.z - e.z, fl = Math.hypot(fx, fz) || 1;
      dirX = fx / fl; dirZ = fz / fl;
    } else {
      const tgt0 = W.flow_dir(e.x, e.z, 0);
      if (tgt0) {
        const fx = tgt0.x - e.x, fz = tgt0.z - e.z, fl = Math.hypot(fx, fz) || 1;
        dirX = fx / fl; dirZ = fz / fl;
      } else {
        dirX = dx / dist; dirZ = dz / dist;
      }
    }
  }
  // separation from other demons (don't stack into one blob)
  for (const o of G.enemies) {
    if (o === e || !o.alive) continue;
    if (!!o.def.fly !== flyer) continue;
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
    let speed = e.def.speed * G.diff.speed * (e.speedMul || 1);
    if (e.elite && e.type === 'hound') speed *= 1.08;
    if (e.chargeT > 0) speed *= e.type === 'tyrant' ? 1.95 : 1.3;
    if (e.type === 'brute' && P.dashT > 0 && dist < 9) speed *= 1.35;
    let mx = (dirX / dl) * speed * dt, mz = (dirZ / dl) * speed * dt;
    // a demon that was knocked into lava may walk out of it; otherwise it would freeze there
    const here = W.cell_of(e.x, e.z);
    const canStand = flyer ? enemy_fly_standable : W.is_lava_cell(here.cx, here.cz) ? (x, z) => !W.is_solid_at(x, z) : enemy_standable;
    if (!canStand(e.x + mx, e.z + mz, e.radius)) {
      if (canStand(e.x + mx, e.z, e.radius)) mz = 0;
      else if (canStand(e.x, e.z + mz, e.radius)) mx = 0;
      else { mx = 0; mz = 0; }
    }
    let [rx, rz] = W.resolve_circle(e.x + mx, e.z + mz, e.radius);
    if (!flyer) {
      // do not step inside the player's body
      const pdx = rx - P.x, pdz = rz - P.z, pd = Math.hypot(pdx, pdz) || 0.001;
      const minP = e.radius + 0.82;
      if (pd < minP && Math.abs(P.y - e.y) < 2) {
        rx = P.x + (pdx / pd) * minP; rz = P.z + (pdz / pd) * minP;
        [rx, rz] = W.resolve_circle(rx, rz, e.radius);
      }
    }
    if (!flyer) {
      // a ledge ahead: vault it instead of sliding through
      const gh = W.floor_at(rx, rz);
      if (gh > e.y + 0.62) {
        if (e.vy <= 0 && e.y <= W.floor_at(e.x, e.z) + 0.01) { e.vy = Math.sqrt(52 * (gh - e.y + 0.35)); e.sqV -= 4; }
        rx = e.x; rz = e.z;
      }
    }
    const moved = Math.hypot(rx - e.x, rz - e.z);
    e.moveSpeed = dt > 0 ? moved / dt : 0;
    e.x = rx; e.z = rz;
  } else {
    e.moveSpeed = 0;
  }
  if (flyer) {
    // hover height: float above the fight, slow bob, dive a touch while casting
    const targetY = Math.min(W.ceil_at(e.x, e.z) - e.height - 0.55, W.floor_at(e.x, e.z) + e.def.flyH) + Math.sin(e.flyT * 2.3 + e.x) * 0.4 - (e.state === 'attack' ? 0.35 : 0);
    e.y += (targetY - e.y) * Math.min(1, dt * 3.2);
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
    // three lane fields: direct, right flank, left flank — rotated by the player's facing
    G.world.build_flows(P.x, P.z, P.yaw);
    G.flowT = 0.26;
  }
}

// ------------------------------------------------------------------ player damage
// the name on your tombstone
function who_hit(x, z) {
  let best = null, bd = 3.4; for (const e of G.enemies) if (e.alive) { const d = Math.hypot(e.x - x, e.z - z); if (d < bd) { bd = d; best = e; } }
  if (best) return best.gk ? best.title : (best.mimic ? 'A MIMIC' : best.def.label); return G.keeper ? G.keeper.title : 'HELLFIRE';
}
function damage_player(amount, sx, sz, self = false) {
  if (G.state !== 'playing' || amount <= 0) return;
  const P = G.player;
  if (!self) {
    if (P.dashT > 0 || P.invulnT > 0 || P.graceT > 0) return; // dash i-frames, rip i-frames, spawn grace
    amount *= G.diff.dmg * (G._edm || 1) * RISK.hurt_mul(); RISK.on_hurt(amount);
    G.killer = G.srcName || who_hit(sx, sz);
    if (G.mode === 'campaign') amount *= EASE_IN[G.levelIndex] || 1;
    if (G.keeper && has_pact('plated')) amount *= 0.85;
  }
  if (has_pact('glass')) amount *= 1.3;
  let dmg = amount;
  if (P.armor > 0) {
    const absorb = Math.min(P.armor, dmg * (has_pact('hot_blood') ? 0.40 : 0.55) * (G.keeper ? 0.7 : 1)); // a keeper goes through plate
    P.armor -= absorb; dmg -= absorb;
  }
  P.hp -= dmg; if (!self) { G.rally = Math.min(50, (G.rally || 0) + dmg * 0.6); G.rallyT = 3.6; }
  G.lv.damage += amount;
  G.hurtT = Math.max(G.hurtT, clamp(0.22 + amount / 45, 0.25, 0.6));
  G.shake = Math.max(G.shake, clamp(amount / 40, 0.1, 0.65));
  if (sx !== undefined) {
    const dx = P.x - sx, dz = P.z - sz, d = Math.hypot(dx, dz) || 1;
    const k = Math.min(5.5, amount * 0.24);
    P.vx += (dx / d) * k; P.vz += (dz / d) * k;
    // the view rolls away from the hit and an arc points back at whoever did it
    const side = (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / d, hit = Math.min(1, amount / 25);
    FEEL.roll.v -= side * hit * 1.5; FEEL.pitch.v += (0.3 + Math.random() * 0.4) * hit;
    if (!self) show_hurt_dir(sx, sz);
  }
  if (has_pact('second_wind') && !G.swUsed && P.hp <= 0) {
    // SECOND WIND: the first lethal hit each wave leaves you standing on 1 HP
    G.swUsed = true;
    P.hp = 1; P.invulnT = Math.max(P.invulnT, 1.0);
    audio.play('overcharge', 0.8, 0.7);
    G.shake = Math.max(G.shake, 0.5);
    say('SECOND WIND — YOU ARE STILL STANDING', 'good', 2600);
    popup_screen('SECOND WIND', 'gold', window.innerWidth / 2, window.innerHeight * 0.32, 1.3, 34);
    vfx.ring(P.x, P.z, 0.5, 6, 0.5, 0x9df0b4);
    G.hurtT = Math.max(G.hurtT, 0.5);
    update_hud(true);
    return;
  }
  if (!self) audio.play('player_hurt', clamp(0.55 + amount / 40, 0.5, 0.95), rand(0.92, 1.06));
  dom.hurt.classList.add('on');
  if (P.hp <= 0) { P.hp = 0; die(); }
  update_hud(true);
}

// ------------------------------------------------------------------ aiming & firing
function aim_basis() {
  const P = G.player;
  // recoil moves the aim, not only the picture: shots go where the crosshair is
  const yaw = P.yaw + (G.recoilYaw || 0), pitch = clamp(P.pitch + G.recoilPitch, -1.5, 1.5);
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  return {
    fwd: { x: -sy * cp, y: sp, z: -cy * cp },
    right: { x: cy, y: 0, z: -sy },
    up: { x: sy * sp, y: cp, z: cy * sp },
  };
}

// the drawn gun barrel in world space, so tracers leave the muzzle on screen
let weaponRect = null;
function muzzle_world(b, d = 0.9) {
  const art = weaponArt[G.viewId] || weaponArt.ripper;
  if (!weaponRect || !weaponRect.width) weaponRect = weaponCanvas.getBoundingClientRect();
  const px = weaponRect.left + (360 + (art.muzzle[0] - 120) * 3) / 720 * weaponRect.width;
  const py = weaponRect.top + (436 + (art.muzzle[1] - 150) * 3) / 450 * weaponRect.height;
  const t = Math.tan(camera.fov * Math.PI / 360) * d;
  const x = (px / window.innerWidth * 2 - 1) * t * camera.aspect, y = (1 - py / window.innerHeight * 2) * t;
  return {
    x: camera.position.x + b.fwd.x * d + b.right.x * x + b.up.x * y,
    y: camera.position.y + b.fwd.y * d + b.right.y * x + b.up.y * y,
    z: camera.position.z + b.fwd.z * d + b.right.z * x + b.up.z * y,
  };
}

// current cone: automatics start tight and open up as you hold the trigger
function gun_spread(w) {
  return w.auto ? w.spread * (0.3 + 1.1 * G.bloom + (G.player.onGround ? 0 : 0.35)) : (w.spread || 0);
}
let crossGap = 7, crossShown = -1, barShown = '';
function update_crosshair(rdt) {
  const w = gun_of(G.weapons.primary);
  const want = clamp(4 + Math.tan(gun_spread(w)) / Math.tan(camera.fov * Math.PI / 360) * window.innerHeight / 2, 5, 64);
  const id = G.weapons.primary, bar = id === 'railgun' && G.charge > 0 ? ['rail', G.charge] : id === 'vulcan' && G.ovh > 0.02 ? [G.jamT > 0 ? 'jam' : G.ovh > 0.7 ? 'hot' : 'heat', G.ovh] : null, key = bar ? bar[0] + Math.round(bar[1] * 40) : '';
  if (key !== barShown) { barShown = key; dom.gunbar.className = bar ? 'on ' + bar[0] : ''; if (bar) dom.gunbar.firstElementChild.style.width = Math.round(bar[1] * 100) + '%'; }
  crossGap += (want - crossGap) * (1 - Math.exp(-rdt * 24));
  const g = Math.round(crossGap * 2) / 2;
  if (g !== crossShown) { crossShown = g; dom.crosshair.style.setProperty('--g', g + 'px'); }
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
  return Math.max(0.01, G.world.raycast3(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, range));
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

function cast_hitscan(origin, dir, range, skip = null) {
  const maxT = ray_limit(origin, dir, range);
  let bestT = maxT, hitE = null, hitP = null, hitKind = null;
  for (const e of G.enemies) {
    if (!e.alive || (skip && skip.includes(e))) continue;
    const h = e.height, r = e.radius;
    let t = ray_sphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, e.x, e.y + h * 0.72, e.z, r * 1.35);
    const t2 = ray_sphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, e.x, e.y + h * 0.34, e.z, r * 1.05);
    if (t < 0 || (t2 >= 0 && t2 < t)) t = t2;
    if (t >= 0 && t < bestT) { bestT = t; hitE = e; hitP = null; hitKind = null; }
  }
  for (const b of G.barrels) {
    if (!b.alive) continue;
    const t = ray_sphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, b.x, 1.2, b.z, 0.9);
    if (t >= 0 && t < bestT) { bestT = t; hitE = null; hitP = b; hitKind = 'barrel'; }
  }
  for (const v of G.vents) {
    if (!v.alive) continue;
    const t = ray_sphere(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, v.x, 0.95, v.z, 1.35);
    if (t >= 0 && t < bestT) { bestT = t; hitE = null; hitP = v; hitKind = 'vent'; }
  }
  return { t: bestT, enemy: hitE, prop: hitP, propKind: hitKind, point: { x: origin.x + dir.x * bestT, y: origin.y + dir.y * bestT, z: origin.z + dir.z * bestT } };
}

function damage_vent(v, dmg) {
  if (!v.alive) return;
  v.hp -= dmg; v.flash = 0.14;
  if (v.hp <= 0) kill_vent(v);
}

function try_fire(which) {
  const P = G.player;
  const id = which === 'primary' ? G.weapons.primary : G.weapons.secondary;
  const w = gun_of(id); if (which === 'secondary') G.lv.usedSec = true;
  if (!G.weapons.owned[id]) return false;
  const oc = G.overcharge > 0 && which === 'primary'; // Overcharge: primary fires faster and costs no ammo
  if (!oc && (G.ammo[w.ammo] | 0) <= 0) {
    if (which === 'primary') G.weaponCd = Math.max(G.weaponCd, 0.34); else G.secCd = Math.max(G.secCd, 0.34);
    if (G.noAmmoT <= 0) {
      audio.play('no_ammo', 0.6, 1);
      say('OUT OF ' + w.label + ' — SWITCH WEAPONS OR FIND AMMO', 'warn', 2300);
      G.noAmmoT = 1.25;
    }
    return false;
  }
  const chg = w.charge ? clamp(G.charge, 0.12, 1) : 1; G.charge = 0;
  if (!oc && !(w.frugal && w.fire !== 'saw' && Math.random() < 0.34)) G.ammo[w.ammo]--;
  const rate_mul = which === 'primary' && has_pact('hot_blood') ? 0.8 : 1;
  if (which === 'primary') G.weaponCd = w.rate * (id === 'vulcan' ? lerp(3, 1, G.rev) : 1) * (oc ? OVERCHARGE_RATE : 1) * rate_mul; else G.secCd = w.rate;
  const lucky = Math.random() < (w.luck || LUCKY.chance); // one roll per trigger pull, so a lucky shell is lucky in every pellet
  const dmg_mul = (has_pact('glass') ? 1.35 : 1) * (w.dmgMul || 1) * (lucky ? LUCKY.mul : 1) * (w.charge ? 0.3 + 0.7 * chg * chg : 1);
  G.heat = Math.min(1, G.heat + (w.auto ? 0.05 : 0.3));
  G.weaponFlashT = id === 'thumper' || id === 'railgun' ? 0.09 : id === 'nova' ? 0.1 : id === 'scattergun' ? 0.11 : 0.05;
  G.weaponFlashMax = G.weaponFlashT;
  G.recoil = Math.min(1.5, G.recoil + w.kick * 10);
  G.recoilPitch = Math.min(0.1, G.recoilPitch + w.kick * 0.56);
  // a learnable pattern: the first rounds climb, then the muzzle weaves left and right
  if (w.auto) { G.burst++; G.burstT = 0.22; G.recoilYaw += Math.sin(G.burst * 0.42) * w.kick * 0.42 * Math.min(1, G.burst / 7); }
  const coneNow = gun_spread(w); // read before this shot opens it, so tapping stays accurate
  if (w.auto) G.bloom += (1 - G.bloom) * (w.rate < 0.06 ? 0.16 : 0.24);
  G.shake = Math.max(G.shake, w.kick * 0.7);
  // spring kick: the gun jumps, overshoots and settles; heavy guns also shove the view
  const jolt = Math.random() < 0.5 ? -1 : 1;
  FEEL.gunY.v += w.kick * 13000; FEEL.gunR.v -= w.kick * 46; FEEL.gunX.v += jolt * w.kick * 2600;
  if (w.kick > 0.05) { FEEL.roll.v += jolt * w.kick * 5; FEEL.fov.v -= w.kick * 620; }
  G.swayX = clamp(G.swayX + jolt * w.kick * 0.55, -0.04, 0.04);
  G.swayY = clamp(G.swayY - w.kick * 0.25, -0.04, 0.04);

  const b = aim_basis();
  muzzleLight.position.set(camera.position.x + b.fwd.x * 1.1, camera.position.y + b.fwd.y * 1.1 - 0.1, camera.position.z + b.fwd.z * 1.1);
  muzzleLight.intensity = (id === 'scattergun' ? 170 : id === 'thumper' ? 120 : id === 'nova' ? 160 : id === 'railgun' ? 70 + 130 * chg : id === 'pyre' ? 60 : id === 'sawmill' ? 40 : 66) * rand(0.85, 1.15);
  muzzleLight.color.setHex(id === 'railgun' ? 0x90ffb0 : id === 'nova' ? 0x80e0ff : w.mod && (w.burning || w.shock || w.vampire) ? w.tracer : 0xffa850);
  audio.play(w.sfx, w.vol * (w.charge ? 0.5 + 0.5 * chg : 1), w.charge ? 1.5 - 0.5 * chg : id === 'vulcan' ? 0.85 + G.rev * 0.3 + G.ovh * 0.15 : rand(0.95, 1.05));
  // muzzle blast: flare + forward smoke + hot streak fan (camera-space origin)
  {
    const { x: mx, y: my, z: mz } = muzzle_world(b, 0.95);
    const cold = id === 'nova' || id === 'railgun';
    if (w.fire !== 'flame') vfx.muzzle(mx, my, mz, b.fwd.x, b.fwd.y, b.fwd.z, cold ? [0.55, 0.9, 1] : [1, 0.8, 0.42],
      { hex: id === 'railgun' ? 0x9dffb0 : cold ? 0x7fe8ff : 0xffc060, scale: id === 'scattergun' ? 2.1 : id === 'thumper' ? 1.7 : cold ? 1.8 : 1 });
    // spent brass tumbles out to the right
    const shells = id === 'ripper' || id === 'vulcan' ? 1 : id === 'scattergun' ? 2 : 0;
    for (let k = 0; k < shells; k++) {
      const s = rand(2.2, 3.6), c = id === 'scattergun' ? [1.1, 0.25, 0.12] : [1.3, 0.95, 0.35];
      vfx.smoke.spawn(camera.position.x + b.fwd.x * 0.75 + b.right.x * 0.3, camera.position.y - 0.38, camera.position.z + b.fwd.z * 0.75 + b.right.z * 0.3,
        b.right.x * s + P.vx * 0.6 + rand(-0.3, 0.3), rand(1.8, 3), b.right.z * s + P.vz * 0.6 + rand(-0.3, 0.3), 0.7, c[0], c[1], c[2], id === 'scattergun' ? 0.07 : 0.045, 0.04, 15, 0.3, 0.4, 0.5);
    }
  }
  alert_noise(P.x, P.z, w.alert);
  G.lv.shots++;

  if (w.fire === 'flame') fire_flame(w, dmg_mul, b);
  else if (w.fire === 'saw') {
    const dir = aim_dir(0), o = muzzle_world(b, 0.8), hot = G.sawHot > 0, big = w.blastMul || 1; G.sawHot = 0;
    const r = spawn_rocket(o, dir, 1, hot ? 'sawHot' : 'saw');
    Object.assign(r, { saw: true, gun: w, hot, sizeMul: big, left: 2, age: 0, cut: new Set(), dmg: w.dmg * dmg_mul * (hot ? 1.6 : 1), vx: dir.x * 36, vy: dir.y * 36, vz: dir.z * 36 });
    r.sp.scale.set(1.5 * big, 1.5 * big, 1);
  } else if (w.fire === 'grenade') {
    const o = muzzle_world(b, 0.7), dir = aim_dir(0), r = spawn_rocket(o, dir, 1, 'ball'); r.gun = w;
    r.gren = true; r.dmg = w.dmg * dmg_mul; r.life = 2.4;
    r.vx = dir.x * 25 + P.vx * 0.4; r.vy = dir.y * 25 + 3.2; r.vz = dir.z * 25 + P.vz * 0.4;
  } else if (w.fire === 'rocket') {
    const origin = {
      x: camera.position.x + b.fwd.x * 0.75 + b.right.x * 0.3 - b.up.x * 0.28,
      y: camera.position.y + b.fwd.y * 0.75 + b.right.y * 0.3 - b.up.y * 0.28,
      z: camera.position.z + b.fwd.z * 0.75 + b.right.z * 0.3 - b.up.z * 0.28,
    };
    const dir = aim_dir(0), r = spawn_rocket(origin, dir, dmg_mul, 'shell'); r.gun = w; r.vy += 4.2;
    vfx.ring(origin.x + dir.x, origin.z + dir.z, 0.2, 2.2, 0.3, 0xffb060, { y: origin.y }); G.shake = Math.max(G.shake, 0.22);
    vfx.sparks(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, [1, 0.7, 0.3], 12);
    vfx.puff(origin.x + dir.x, origin.y, origin.z + dir.z, 5, { speed: 2, life: 0.8, size: 0.5, size1: 1.9, up: 0.5, alpha: 0.4 });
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
      if (perp < 0.95 + e.radius * 0.85) {
        const n = w.dmg * dmg_mul * roll_dmg(), at = { x: e.x, y: e.y + e.height * 0.55, z: e.z };
        damage_enemy(e, n, dir.x, dir.z, 'beam', lucky ? { type: 'beam', lucky } : null); gun_effects(w, e, n, at);
      }
    }
    // Nova also rakes barrels and vents along its path
    for (const b of G.barrels) {
      if (!b.alive) continue;
      const ex = b.x - origin.x, ey = 1.2 - origin.y, ez = b.z - origin.z;
      const proj = ex * dir.x + ey * dir.y + ez * dir.z;
      if (proj < 0.05 || proj > T + 1.2) continue;
      if (Math.hypot(ex - dir.x * proj, ey - dir.y * proj, ez - dir.z * proj) < 1.25) { if (oc) b.scorched = true; damage_barrel(b, w.dmg * 0.5); }
    }
    for (const v of G.vents) {
      if (!v.alive) continue;
      const ex = v.x - origin.x, ey = 1.0 - origin.y, ez = v.z - origin.z;
      const proj = ex * dir.x + ey * dir.y + ez * dir.z;
      if (proj < 0.05 || proj > T + 1.6) continue;
      if (Math.hypot(ex - dir.x * proj, ey - dir.y * proj, ez - dir.z * proj) < 1.7) damage_vent(v, w.dmg * dmg_mul);
    }
    const sx = camera.position.x + b.right.x * 0.32 - b.up.x * 0.26 + b.fwd.x * 0.6;
    const sy = camera.position.y + b.right.y * 0.32 - b.up.y * 0.26 + b.fwd.y * 0.6;
    const sz = camera.position.z + b.right.z * 0.32 - b.up.z * 0.26 + b.fwd.z * 0.6;
    const ex = origin.x + dir.x * T, ey = origin.y + dir.y * T, ez = origin.z + dir.z * T;
    const from = { x: sx, y: sy, z: sz }, to = { x: ex, y: ey, z: ez };
    ribs.beam(from, to, { hex: w.tracer, w: 0.5, w1: 0.08, life: 0.42, bright: 1.2 }); ribs.beam(from, to, { hex: 0xffffff, w: 0.16, life: 0.2, bright: 1.6 });
    for (let k = 0; k < 2; k++) arc(ribs, from, to, 0x9af0ff, { n: 12, amp: 0.9, w: 0.045, life: 0.24 });
    { const step = 4.2, n = Math.min(9, Math.floor(T / step)), big = w.blastMul || 1; for (let k = 1; k <= n; k++) G.novas.push({ x: origin.x + dir.x * step * k, y: Math.max(0.5, origin.y + dir.y * step * k), z: origin.z + dir.z * step * k, t: 0.16 + k * 0.045, r: 2.7 * big, dmg: 38 * dmg_mul, gun: w, k });
      G.novas.push({ x: ex - dir.x * 0.4, y: ey, z: ez - dir.z * 0.4, t: 0.2 + n * 0.045, r: 3.6 * big, dmg: 60 * dmg_mul, gun: w, k: n, lead: true }); }
    particles.burst(ex, ey, ez, 18, { speed: 6, life: 0.4, up: 1.2, gravity: 3, cols: [[0.45, 0.9, 1], [0.8, 1, 1], [0.2, 0.55, 1]] });
    particles.burst(sx, sy, sz, 6, { speed: 2.4, life: 0.22, up: 0.5, gravity: 2, cols: [[0.45, 0.9, 1], [0.8, 1, 1]] });
    vfx.mark(ex, ey, ez, -dir.x, -dir.y, -dir.z, [0.6, 0.92, 1]);
    vfx.ring(ex, ez, 0.3, 4.6, 0.34, 0x66d8ff, { y: clamp(ey, 0.1, 3.5) });
    vfx.streak(sx, sy, sz, dir.x, dir.y, dir.z, [0.55, 0.85, 1], { len: 6.5, life: 0.16, n: 3, speed: 0, spread: 0.02 });
    vfx.embers(ex, ey, ez, 10, [0.55, 0.9, 1], { speed: 6.5, life: 0.42 });
    G.shake = Math.max(G.shake, 0.3);
  } else {
    const origin = camera.position;
    let anyHit = false;
    const pellets = (w.pellets || 1) * (w.volley || 1), multi = (w.pellets || 1) > 1;
    const pierce = w.pierce || (has_pact('swarm') && (w.id === 'ripper' || w.id === 'vulcan') ? 1 : 0);
    const { x: sx, y: sy, z: sz } = muzzle_world(b);
    let crit = false, walls = w.charge && chg >= 0.98 ? 2 : 0; const struck = new Map();
    for (let i = 0; i < pellets; i++) {
      const spread = multi ? w.spread * (i === 0 ? 0.45 : 1) : i ? coneNow + w.spread : coneNow;
      const dir = aim_dir(spread);
      let ox = origin.x, oy = origin.y, oz = origin.z;
      let rangeLeft = w.range || 75;
      let bx = sx, by = sy, bz = sz;
      const skip = [];
      let punch = 1;
      for (let pass = 0; pass <= pierce; pass++) {
        const out = cast_hitscan({ x: ox, y: oy, z: oz }, dir, rangeLeft, skip);
        const from = { x: bx, y: by, z: bz };
        if (out.enemy && multi) struck.set(out.enemy, (struck.get(out.enemy) || 0) + 1);
        if (w.id === 'railgun') {
          ribs.beam(from, out.point, { hex: w.tracer, w: 0.1 + 0.36 * chg, w1: 0.02, life: 0.3 + 0.5 * chg, bright: 1.3 }); ribs.beam(from, out.point, { hex: 0xffffff, w: 0.05 + 0.1 * chg, life: 0.16, bright: 2 });
          if (chg > 0.6) arc(ribs, from, out.point, 0xa0ffc0, { n: 14, amp: 0.8, w: 0.04, life: 0.4 });
          // corkscrew of motes hanging along the slug's path
          const L = Math.min(out.t, 40), steps = Math.floor(L / 0.55);
          for (let q = 1; q < steps; q++) {
            const f = q / steps * L, a = q * 0.8, c = Math.cos(a) * 0.3 * chg, s = Math.sin(a) * 0.3 * chg;
            vfx.add.spawn(ox + dir.x * f + b.right.x * c + b.up.x * s, oy + dir.y * f + b.up.y * s - 0.12, oz + dir.z * f + b.right.z * c + b.up.z * s, b.right.x * c * 2, s * 2, b.right.z * c * 2, 0.7, 0.45, 1, 0.6, 0.13, 0.02, 0, 1, 0, 1);
          }
        } else {
          // each gun throws its own metal: red claws, fat orange pellets, a yellow rope of lead
          const red = w.id === 'vulcan' && (G.burst % 4 === 0 || G.ovh > 0.7), T = w.id === 'vulcan' ? { w: red ? 0.1 : 0.062, len: 6, speed: 230 } : multi ? { w: 0.075, len: 1.5, speed: 120 } : { w: 0.05, len: 1.7, speed: 190 };
          ribs.bolt(from, out.point, { hex: oc ? 0xffcf4a : red ? 0xff5020 : w.tracer, ...T, bright: 1.35 });
          if (w.id === 'ripper') { const s = G.burst % 2 ? 0.09 : -0.09; ribs.bolt({ x: bx + b.right.x * s, y: by + 0.05, z: bz + b.right.z * s }, out.point, { hex: 0xff3018, w: 0.025, len: 3.2, speed: 190 }); }
        }
        if (out.enemy) {
          anyHit = true;
          if (oc) out.enemy.scorched = true;
          const fall = w.id === 'scattergun' ? clamp(1 - Math.max(0, out.t - 10) / 26 * 0.75, 0.25, 1) : 1;
          const far = w.id === 'ripper' || w.id === 'vulcan' ? clamp(1 - Math.max(0, out.t - 24) / 60, 0.6, 1) : 1; // automatics lose bite at range, the railgun never does
          const head = !multi && out.point.y > out.enemy.y + out.enemy.height * CRIT_HEIGHT;
          if (head) { crit = true; vfx.flash(out.point.x, out.point.y, out.point.z, 1.5, 0xfff2b0, 0.09); }
          const n = w.dmg * dmg_mul * fall * far * punch * roll_dmg() * (head ? (out.enemy.def.boss ? 1.3 + ((w.crit || 1.5) - 1.5) * 0.5 : w.crit || 1.5) : 1);
          damage_enemy(out.enemy, n, dir.x, dir.z, 'bullet', head || lucky ? { type: 'bullet', crit: head, lucky } : null);
          gun_effects(w, out.enemy, n, out.point, multi ? 0.35 : 1);
          if (w.shred) shred(out.enemy, w, out.point, dir.x, dir.z);
          if (w.id === 'vulcan' && G.ovh > 0.7 && Math.random() < 0.3) ignite(out.enemy, 10); // red-hot belt
          if (w.blast && Math.random() < (multi ? 0.12 : w.auto ? 0.13 : 0.8)) explode_at(out.point.x, out.point.y, out.point.z, 2.3, 14 + w.dmg * 0.5);
          particles.burst(out.point.x, out.point.y, out.point.z, 3, { speed: 3.4, life: 0.3, up: 0.5, cols: [[0.85, 0.08, 0.04], [0.55, 0.03, 0.02]] });
          vfx.hit(out.point.x, out.point.y, out.point.z, -dir.x, 0.45, -dir.z, { color: oc ? [1, 0.86, 0.4] : [1, 0.7, 0.3], hex: oc ? 0xffd050 : 0xffb050, scale: oc ? 1.25 : 1 });
          if (pass < pierce) {
            // SWARM: the round punches through and keeps going
            skip.push(out.enemy);
            const adv = out.t + 0.45;
            ox += dir.x * adv; oy += dir.y * adv; oz += dir.z * adv;
            rangeLeft -= adv;
            bx = out.point.x; by = out.point.y; bz = out.point.z;
            if (rangeLeft <= 1) break;
            continue;
          }
        } else if (out.propKind === 'barrel') {
          damage_barrel(out.prop, w.dmg * dmg_mul * (w.id === 'scattergun' ? 1 : 1.4));
          particles.burst(out.point.x, out.point.y, out.point.z, 3, { speed: 3.2, life: 0.26, up: 0.8, cols: [[1, 0.75, 0.3], [1, 0.4, 0.15]] });
          vfx.sparks(out.point.x, out.point.y, out.point.z, -dir.x, 0.3, -dir.z, [1, 0.75, 0.35], 5);
          vfx.mark(out.point.x, out.point.y, out.point.z, -dir.x, 0.15, -dir.z, [1, 0.8, 0.45]);
        } else if (out.propKind === 'vent') {
          damage_vent(out.prop, w.dmg * dmg_mul);
          particles.burst(out.point.x, out.point.y, out.point.z, 3, { speed: 3.2, life: 0.3, up: 0.7, cols: [[0.9, 0.14, 0.14], [1, 0.5, 0.3]] });
          vfx.hit(out.point.x, out.point.y, out.point.z, -dir.x, 0.4, -dir.z, { color: [1, 0.36, 0.24], hex: 0xff5030, scale: 0.9 });
        } else {
          particles.burst(out.point.x - dir.x * 0.08, out.point.y, out.point.z - dir.z * 0.08, 2, { speed: 2.2, life: 0.24, up: 0.4, gravity: 7, cols: [[1, 0.8, 0.45], [0.9, 0.55, 0.22]] });
          vfx.sparks(out.point.x, out.point.y, out.point.z, -dir.x, 0.25 - dir.y, -dir.z, [1, 0.82, 0.5], multi ? 2 : 4);
          if (out.t < (w.range || 75) - 0.1) holes.add(out.point, dir, G.world, w.id === 'railgun' ? 0.5 : multi ? 0.2 : 0.24, w.tracer);
          if (w.ricochet && Math.random() < (multi ? 0.4 : 0.75)) {
            let best = null, bd = 13; const px = out.point.x - dir.x * 0.1, pz = out.point.z - dir.z * 0.1;
            for (const e of G.enemies) if (e.alive) { const d = Math.hypot(e.x - px, e.z - pz); if (d < bd && G.world.los3(px, out.point.y, pz, e.x, e.y + e.height * 0.6, e.z)) { bd = d; best = e; } }
            if (best) {
              beams.add(px, out.point.y, pz, best.x, best.y + best.height * 0.6, best.z, w.tracer, 0.1, 0.012, 1.4); sfx_at('bounce', px, pz, 0.4, 2);
              const n = w.dmg * dmg_mul * 0.6 * roll_dmg(); anyHit = true; damage_enemy(best, n, best.x - px, best.z - pz, 'bullet'); gun_effects(w, best, n, { x: best.x, y: best.y + 1.4, z: best.z }, 0.5);
            }
          }
          vfx.mark(out.point.x, out.point.y, out.point.z, -dir.x, -dir.y, -dir.z, [1, 0.86, 0.55]);
          if (Math.random() < 0.3) vfx.puff(out.point.x, out.point.y, out.point.z, 1, { speed: 0.6, life: 0.45, size: 0.25, size1: 0.8, up: 0.25, cols: [[0.5, 0.46, 0.42]], alpha: 0.35 });
          if (walls > 0 && out.t < rangeLeft - 0.5) { // full charge: find the far side of the wall and carry on, at half strength
            let q = 0.6; while (q < 7 && G.world.is_solid_at(out.point.x + dir.x * q, out.point.z + dir.z * q)) q += 0.5;
            const nx = out.point.x + dir.x * q, ny = out.point.y + dir.y * q, nz = out.point.z + dir.z * q;
            if (q < 7 && ny > G.world.floor_at(nx, nz) + 0.1 && ny < G.world.ceil_at(nx, nz) - 0.1) {
              walls--; punch *= 0.6; ox = bx = nx; oy = by = ny; oz = bz = nz; rangeLeft -= out.t + q; vfx.debris(nx, ny, nz, 8, [[0.4, 0.36, 0.32], [0.25, 0.22, 0.2]], 7, { life: 0.8, size: 0.14 }); vfx.flash(nx, ny, nz, 2, 0x9dffb0, 0.12);
              if (rangeLeft > 1) continue;
            }
          }
        }
        break;
      }
    }
    if (anyHit) { G.lv.hits++; hit_marker(crit ? 'crit' : 'hit'); audio.play(crit ? 'crit' : 'hit_tick', crit ? 0.5 : 0.3, rand(0.96, 1.04)); }
    if (w.id === 'railgun') G.shake = Math.max(G.shake, 0.15 + 0.4 * chg);
    if (multi) buckshot(struck, pellets, b);
  }
  update_hud(true);
  return true;
}

// the Scattergun shoves: bodies fly, and so do you when your feet leave the floor
function buckshot(struck, pellets, b) {
  const P = G.player; let best = 0;
  for (const [e, n] of struck) {
    const d = dist_to_player(e.x, e.z), k = n / pellets * clamp(1.5 - d / 16, 0.2, 1.5); best = Math.max(best, d < 6 ? n / pellets : 0);
    if (!e.gk) { knock_enemy(e, e.x - P.x, e.z - P.z, 26 * k, true); if (k > 0.4 && e.alive && !e.def.boss) { e.state = 'pain'; e.stateT = 0.42; e.vy = Math.max(e.vy, 3.5 * k); } }
  }
  if (best > 0.5) { G.hitstop = Math.max(G.hitstop, 0.045); popup_screen('POINT BLANK', 'gold', window.innerWidth / 2, window.innerHeight * 0.6, 0.6, 15); }
  const air = P.onGround ? 3 : 11; P.vx -= b.fwd.x * air; P.vz -= b.fwd.z * air; if (!P.onGround) P.vy = clamp(P.vy - b.fwd.y * 9, -20, 11);
  audio.play('pump', 0.7, 1);
}
// one lick of the Pyre: a cone, cut by walls, that leaves the floor burning
function fire_flame(w, mul, b) {
  const P = G.player, o = camera.position, reach = w.reach * (w.blastMul || 1), dir = aim_dir(0), m = muzzle_world(b, 0.8), wall = ray_limit(o, dir, reach);
  for (let k = 0; k < 5; k++) {
    const d = aim_dir(0.13), s = rand(13, 22);
    vfx.add.spawn(m.x + d.x * k * 0.25, m.y + d.y * k * 0.25, m.z + d.z * k * 0.25, d.x * s + P.vx * 0.5, d.y * s + rand(0, 1.2), d.z * s + P.vz * 0.5, wall / s * rand(0.75, 1.05), 1, rand(0.38, 0.7), rand(0.08, 0.22), 0.22, 1.7, -2, 0.7, 0, 1);
  }
  if (Math.random() < 0.3) vfx.puff(o.x + dir.x * wall * 0.8, o.y + dir.y * wall * 0.8, o.z + dir.z * wall * 0.8, 1, { speed: 0.6, life: 0.8, size: 0.5, size1: 1.8, up: 1.4, alpha: 0.18 });
  let hit = false;
  for (const e of G.enemies) {
    if (!e.alive) continue; const ex = e.x - o.x, ey = e.y + e.height * 0.5 - o.y, ez = e.z - o.z, d = Math.hypot(ex, ey, ez) || 1; if (d > reach + e.radius) continue;
    if ((ex * dir.x + ey * dir.y + ez * dir.z) / d < Math.cos(0.2 + Math.atan(e.radius * 1.1 / d)) || !G.world.los3(o.x, o.y, o.z, e.x, e.y + e.height * 0.6, e.z)) continue;
    hit = true; const n = w.dmg * mul * roll_dmg() * clamp(1.35 - d / reach * 0.6, 0.6, 1.3);
    damage_enemy(e, n, ex / d, ez / d, 'burn'); if (e.alive) { ignite(e, 14); gun_effects(w, e, n, { x: e.x, y: e.y + e.height * 0.5, z: e.z }, 0.5); }
  }
  for (const q of G.barrels) if (q.alive && Math.hypot(q.x - o.x, q.z - o.z) < reach && (q.x - o.x) * dir.x + (q.z - o.z) * dir.z > Math.hypot(q.x - o.x, q.z - o.z) * 0.95) damage_barrel(q, 3);
  for (const v of G.vents) if (v.alive && Math.hypot(v.x - o.x, v.z - o.z) < reach && (v.x - o.x) * dir.x + (v.z - o.z) * dir.z > Math.hypot(v.x - o.x, v.z - o.z) * 0.93) damage_vent(v, w.dmg * mul);
  if (hit) { G.lv.hits++; hit_marker('hit'); }
  if (Math.random() < 0.22) { const t = wall * rand(0.6, 0.96), x = o.x + dir.x * t, z = o.z + dir.z * t; if (o.y + dir.y * t < G.world.floor_at(x, z) + 1.4) add_fire(x, z); }
}

function do_jump() {
  const P = G.player;
  if (G.state !== 'playing' || BOSS.skip_intro()) return;
  // coyote time: a jump pressed just after running off a ledge still counts
  if ((!P.onGround && !(G.coyote > 0)) || P.dashT > 0) { G.jumpBuf = 0.13; return; } // pressed a hair early: jump on touchdown
  G.jumpBuf = 0; G.coyote = 0;
  P.vy = PLAYER.jumpV; P.onGround = false; P.y += 0.01;
  FEEL.dip.v -= 0.7; FEEL.gunY.v += 190;
  audio.play('jump', 0.5, rand(0.95, 1.05));
}

// strafe (x) and forward (y) input, -1..1, from binds plus the analog stick
function move_input() {
  let x = (bind_down('right') ? 1 : 0) - (bind_down('left') ? 1 : 0), y = (bind_down('fwd') ? 1 : 0) - (bind_down('back') ? 1 : 0);
  const kl = Math.hypot(x, y);
  if (kl > 1) { x /= kl; y /= kl; }
  if (G.pad.active) { x += G.pad.mx; y += G.pad.my; }
  const l = Math.hypot(x, y);
  return l > 1 ? [x / l, y / l] : [x, y];
}

function do_dash() {
  const P = G.player;
  if (G.state !== 'playing' || P.dashCharge <= 0) return;
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  const [kx, kz] = move_input();
  let dx = -sy * kz + cy * kx, dz = -cy * kz - sy * kx;
  const l = Math.hypot(dx, dz);
  if (l < 0.1) { dx = -sy; dz = -cy; } else { dx /= l; dz /= l; }
  P.dashX = dx; P.dashZ = dz; P.dashT = PLAYER.dashTime;
  P.dashCharge--; P.invulnT = Math.max(P.invulnT, PLAYER.dashTime + 0.02);
  if (P.dashCharge === dash_max() - 1) P.dashRecharge = 0;
  P.vx = dx * PLAYER.dashSpeed; P.vz = dz * PLAYER.dashSpeed;
  FEEL.fov.v += 210; FEEL.gunY.v += 260; FEEL.roll.v -= (dx * cy - dz * sy) * 0.7;
  audio.play('dash', 0.72, rand(0.96, 1.06));
  G.shake = Math.max(G.shake, 0.12);
  particles.burst(P.x, P.y + 0.2, P.z, 8, { speed: 2.6, life: 0.28, up: 1.2, gravity: 2, cols: [[1, 0.5, 0.2], [0.75, 0.65, 0.55]] });
  // dash trail: ring + kick-up dust + ember streak behind the burst
  vfx.ring(P.x, P.z, 0.3, 2.3, 0.26, 0xffa050);
  vfx.puff(P.x - dx * 0.4, 0.25, P.z - dz * 0.4, 4, { speed: 1.4, life: 0.55, size: 0.5, size1: 1.6, up: 0.5, cols: [[0.4, 0.35, 0.32], [0.28, 0.24, 0.22]], alpha: 0.4 });
  vfx.burst(P.x, P.y + 0.6, P.z, 12, { speed: 3.6, life: 0.34, up: 0.6, gravity: 2, drag: 2.4, cols: [[1, 0.6, 0.25], [1, 0.85, 0.5], [1, 0.35, 0.12]], size: 0.2, size1: 0.03, dir: { x: -dx, y: 0.15, z: -dz }, dirSpread: 0.4 });
}

function select_primary(id) {
  if (!WEAPONS[id] || WEAPONS[id].cat !== 'primary') return;
  if (!G.weapons.owned[id]) {
    audio.play('locked', 0.6, 1);
    say(WEAPONS[id].name + ' NOT FOUND IN THIS SECTOR — HUNT FOR IT', 'warn', 2200);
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

// ------------------------------------------------------------------ RIP: execute the wounded, shove the rest
function rip_range() { return RIP.range + (has_pact('butcher') ? 1.4 : 0); }
function find_rip_target() {
  const P = G.player;
  if (!G.world) return null;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  let best = null, bestScore = -1;
  const rng = rip_range();
  for (const e of G.enemies) {
    if (!e.alive) continue;
    const dx = e.x - P.x, dz = e.z - P.z;
    const d = Math.hypot(dx, dz);
    if (d > rng + e.radius) continue;
    const h = d || 0.001;
    const dot = (dx * fx + dz * fz) / h;
    if (dot < Math.cos(RIP.cone) && d > e.radius + 0.85) continue; // point-blank always snaps
    const score = 1 - d / (rng + 2);
    if (score > bestScore) { bestScore = score; best = e; }
  }
  return best;
}

function try_rip() {
  const P = G.player;
  if (G.state !== 'playing' || !P.alive) return false;
  if (G.ripCd > 0) return false;
  const e = find_rip_target();
  if (!e) {
    G.ripCd = 0.2;
    audio.play('locked', 0.32, 1.7);
    return false;
  }
  const W = G.world;
  const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || 0.01;
  const nx = dx / d, nz = dz / d;
  // lunge into striking distance
  const lunge = clamp(d - (e.radius + 0.55), 0, RIP.lunge + (has_pact('butcher') ? 1.4 : 0));
  if (lunge > 0.05) {
    const [tx, tz] = W.resolve_circle(P.x + nx * lunge, P.z + nz * lunge, PLAYER.radius, P.y + PLAYER.dashStep);
    P.x = tx; P.z = tz;
  }
  P.vx = 0; P.vz = 0;
  G.ripCd = RIP.cd * (has_pact('butcher') ? 0.65 : 1);
  P.invulnT = Math.max(P.invulnT, 0.22);
  const frac = EMBER_RIP[e.type] || 0.3;
  const gy = e.y + e.height * 0.55;

  if (e.gk && e.stagT > 0) {
    // ---- tear a piece off a staggered keeper
    P.hp = Math.min(PLAYER.maxHp, P.hp + 30); P.invulnT = Math.max(P.invulnT, 0.5); P.dashCharge = dash_max(); P.dashRecharge = 0; G.lv.rip++;
    audio.play('rip', 1, 0.8); G.shake = Math.max(G.shake, 0.6); G.slowmo = Math.max(G.slowmo, 0.22);
    vfx.blood(e.x, e.y + 2, e.z, nx, nz, 40); vfx.debris(e.x, e.y + 2, e.z, 18, [[0.55, 0.05, 0.04], [0.8, 0.3, 0.1]], 9, { life: 1, size: 0.18 }); vfx.flash(e.x, e.y + 2, e.z, 7, 0xfff0c0, 0.18);
    popup_screen('RIP', 'gold', window.innerWidth / 2, window.innerHeight * 0.3, 0.9, 54); popup_screen('+30 HP', 'green', window.innerWidth / 2 + 90, window.innerHeight * 0.3 + 36, 0.9, 20);
    BOSS.rip(e); dmg_number(e, e.maxHp * 0.09, 'lucky');
  } else if (!e.gk && e.hp <= frac * e.maxHp) {
    // ---- EXECUTE
    const heal = Math.round((e.type === 'brute' ? 18 : e.def.boss ? 24 : 10) * (has_pact('butcher') ? 1.5 : 1));
    P.hp = Math.min(PLAYER.maxHp, P.hp + heal);
    P.invulnT = Math.max(P.invulnT, 0.3);
    P.dashCharge = dash_max(); P.dashRecharge = 0;
    G.lv.rip++;
    audio.play('rip', 1.0, rand(0.95, 1.06));
    G.shake = Math.max(G.shake, 0.38);
    particles.burst(e.x, gy, e.z, 28, { speed: 8.5, life: 0.55, up: 2.2, gravity: 5, cols: [[0.95, 0.1, 0.04], [0.6, 0.03, 0.02], [1, 0.55, 0.18], [1, 0.85, 0.5]] });
    vfx.blood(e.x, gy, e.z, nx, nz, 30);
    vfx.debris(e.x, gy, e.z, 12, [[0.55, 0.05, 0.04], [0.3, 0.02, 0.02], [0.8, 0.2, 0.1]], 8.5, { life: 1.0, size: 0.15 });
    vfx.flash(e.x, gy, e.z, 5.5, 0xfff0c0, 0.16);
    vfx.ring(e.x, e.z, 0.4, 3.6, 0.32, 0xffd070);
    beams.add(P.x - nx * 0.3, P.y + 1.5, P.z - nz * 0.3, e.x, gy, e.z, 0xffe6a8, 0.1, 0.07, 1.6);
    kill_enemy(e, -nx, -nz, { type: 'rip' });
    const cx = window.innerWidth / 2, cy = window.innerHeight * 0.30;
    popup_screen('RIP', 'gold', cx, cy, 0.85, 46);
    popup_screen('+' + heal + ' HP', 'green', cx + 84, cy + 34, 0.85, 20);
    G.flashT = Math.max(G.flashT, 0.05);
  } else {
    // ---- SHOVE: damage, knockback, interrupt windups
    if (e.gk) BOSS.take(e, RIP.shoveDmg, 'rip'); else e.hp -= RIP.shoveDmg;
    e.flash = 0.14;
    alert_enemy(e);
    const kh = e.def.boss ? RIP.shoveDist * 0.25 : e.type === 'brute' ? RIP.shoveDist * 0.6 : RIP.shoveDist;
    // try to throw the target; drop the shove distance if a wall is in the way
    let step = kh;
    for (let k = 0; k < 3; k++) {
      const tx = e.x + nx * step, tz = e.z + nz * step;
      const c = W.cell_of(tx, tz);
      if (!W.is_solid(c.cx, c.cz)) { knock_enemy(e, nx, nz, step * 9.5 / (KNOCK[e.type] || 1), true); break; }
      step *= 0.5;
    }
    if (e.state === 'attack' || e.state === 'recover') { e.state = 'chase'; e.stateT = 0; }
    e.attackCd = Math.max(e.attackCd, 0.55);
    if (e.chargeT > 0) e.chargeT = 0;
    audio.play('rip_shove', 0.85, e.def.boss ? 0.6 : e.def.pitch * 0.8);
    particles.burst(e.x - nx * 0.3, gy, e.z - nz * 0.3, 10, { speed: 5, life: 0.3, up: 1.2, cols: [[1, 0.7, 0.3], [0.8, 0.2, 0.06]] });
    vfx.sparks(e.x, gy, e.z, -nx, 0.4, -nz, [1, 0.8, 0.45], 9);
    vfx.blood(e.x, gy, e.z, nx, nz, 8);
    vfx.ring(e.x, e.z, 0.3, 2.0, 0.22, 0xffb060);
    G.shake = Math.max(G.shake, 0.16);
    if (e.def.boss) audio.play('enemy_pain', 0.3, 0.5);
    if (e.hp <= 0 && !e.gk) kill_enemy(e, nx, nz, { type: 'rip_shove' });
  }
  return true;
}

// ------------------------------------------------------------------ player update
function update_player(dt) {
  const P = G.player, W = G.world;
  // dash charges: two pips, recharge independently while one is spent
  if (P.dashCharge < dash_max()) {
    P.dashRecharge += dt;
    if (P.dashRecharge >= dash_recharge_time()) {
      P.dashCharge++; P.dashRecharge = 0;
      audio.play('dash_ready', 0.3, 1);
    }
  } else P.dashRecharge = 0;
  P.invulnT = Math.max(0, P.invulnT - dt);
  P.graceT = Math.max(0, P.graceT - dt);
  if (G.hurtT > 0) { G.hurtT -= dt; if (G.hurtT <= 0) dom.hurt.classList.remove('on'); }
  if (G.noAmmoT > 0) G.noAmmoT -= dt;
  if (G.exitMsgT > 0) G.exitMsgT -= dt;

  // ---- movement
  const sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
  const [kx, ky] = move_input();
  const wx = -sy * ky + cy * kx, wz = -cy * ky - sy * kx;
  const wl = Math.hypot(wx, wz);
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

  // a spinning Vulcan and a charging coil weigh you down
  const speed = PLAYER.speed * (inLava ? 0.7 : 1) * (G.overcharge > 0 ? 1.12 : 1) * (1 - 0.2 * G.spin - 0.15 * G.charge);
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
  // a dash or a lunge can end over a ledge with your feet still under its lip: you get up on it. Left alone, the ledge
  // pushed you out sideways like a wall, and into the real wall behind it
  const lip = W.is_solid_at(P.x, P.z) ? 0 : W.floor_at(P.x, P.z), wasX = P.x, wasZ = P.z, reach = P.dashT > 0 ? PLAYER.dashStep : PLAYER.step;
  if (lip > P.y + reach) { P.stepOff += P.y - lip; P.y = lip; P.vy = Math.max(0, P.vy); }
  let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
  const climb = P.y + reach;
  [nx, nz] = W.resolve_circle(nx, nz, PLAYER.radius, climb);
  // barrels and vents are solid; jump over a barrel or dash past, but no walking through
  if (P.y < 1.2) for (const [list, r] of [[G.barrels, 0.75], [G.vents, 1.15]]) for (const o of list) {
    if (!o.alive) continue;
    const ox = nx - o.x, oz = nz - o.z, od = Math.hypot(ox, oz), min = r + PLAYER.radius;
    if (od < min && od > 1e-4) [nx, nz] = W.resolve_circle(o.x + ox / od * min, o.z + oz / od * min, PLAYER.radius, climb);
  }
  // whatever pushed you, never into stone
  if (!W.is_solid_at(nx, nz)) { P.safeX = nx; P.safeZ = nz; } else if (!W.is_solid_at(wasX, wasZ)) { nx = wasX; nz = wasZ; } else if (P.safeX !== undefined && !W.is_solid_at(P.safeX, P.safeZ)) { nx = P.safeX; nz = P.safeZ; }
  P.x = nx; P.z = nz;

  // ---- vertical
  P.vy -= PLAYER.gravity * ((G.omen && G.omen.grav) || 1) * dt;
  P.y += P.vy * dt;
  const headroom = Math.max(0, W.ceil_at(P.x, P.z) - PLAYER.eye - 0.35);
  if (P.y > headroom) { P.y = headroom; P.vy = Math.min(0, P.vy); }
  // ground is whatever floor the feet can reach; being lifted or lowered onto it is smoothed in the camera
  const ground = W.support(P.x, P.z, 0.35, climb);
  if (P.onGround && P.vy <= 0 && P.y > ground && P.y - ground <= PLAYER.step) { P.stepOff += ground - P.y; P.y = ground; }
  if (P.y <= ground && P.vy <= 0) {
    if (P.y < ground - 0.12) P.stepOff += ground - Math.max(P.y, 0);
    if (!P.onGround && P.vy < -4) {
      const fall = clamp(-P.vy / PLAYER.jumpV, 0.5, 1.8);
      audio.play('land', 0.45 + 0.15 * fall, 1);
      FEEL.dip.v -= 3.6 * fall; FEEL.gunY.v += 330 * fall; FEEL.pitch.v -= 0.35 * fall;
      vfx.puff(P.x, ground + 0.15, P.z, 3, { speed: 2.4, life: 0.45, size: 0.4, size1: 1.3, up: 0.35, cols: [[0.4, 0.35, 0.32], [0.28, 0.24, 0.22]], alpha: 0.3 });
    }
    P.y = ground; P.vy = 0; P.onGround = true; G.coyote = 0.1;
  } else { P.onGround = false; G.coyote = Math.max(0, (G.coyote || 0) - dt); }
  P.stepOff = clamp(P.stepOff * Math.exp(-dt * 13), -0.7, 1.2);
  if (G.jumpBuf > 0) { G.jumpBuf -= dt; if (P.onGround && P.dashT <= 0) do_jump(); }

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

  const priHeld = bind_down('fire') || G.pad.fire, secHeld = bind_down('altfire') || G.pad.sec;
  if (priHeld) {
    if (!G.primLatch) { G.primLatch = true; G.primBuf = 0.24; }
  } else G.primLatch = false;
  if (secHeld) {
    if (!G.secLatch) {
      G.secLatch = true; G.secBuf = 0.24;
      if (G.weapons.owned[G.weapons.secondary]) set_view(G.weapons.secondary, 0.72, 0.68);
    }
  } else G.secLatch = false;

  const pw = gun_of(G.weapons.primary), sw = gun_of(G.weapons.secondary);
  const pid = G.weapons.primary, dry = !(G.ammo[pw.ammo] > 0) && !(G.overcharge > 0);
  if (G.sawHot > 0) G.sawHot -= dt;
  if (G.jamT > 0) { // cooked: it vents, you wait
    G.jamT -= dt; G.ovh = Math.max(0, G.ovh - dt / 1.6); if (Math.random() < dt * 30) { const q = muzzle_world(aim_basis(), 0.9); vfx.puff(q.x, q.y, q.z, 1, { speed: 0.6, life: 0.8, size: 0.08, size1: 0.6, up: 1.4, alpha: 0.3 }); }
    if (G.jamT <= 0) audio.play('switch', 0.8, 0.8);
  }
  if (pid === 'vulcan') {
    const go = priHeld && G.jamT <= 0 && !dry;
    if (go) {
      G.spin = Math.min(1, G.spin + dt / pw.spinup); G.spinIdle = 0;
      if (G.spin >= 1 && !G.spinReady) { G.spinReady = true; audio.play('fire_loop', 0.32, 1.35); }
      if (G.spin >= 1) { G.rev = Math.min(1, G.rev + dt / 1.5); if (!(G.overcharge > 0)) G.ovh += dt / 5; }
      if (G.ovh >= 1) { G.ovh = 1; G.jamT = 1.6; G.spin = 0; audio.play('steam', 0.9, 1); say('VULCAN COOKED — LET IT BREATHE', 'warn', 1500); }
    } else {
      G.spinIdle += dt; G.rev = Math.max(0, G.rev - dt / 0.8); if (G.jamT <= 0) G.ovh = Math.max(0, G.ovh - dt / 2);
      if (G.spinIdle > 0.12) { G.spin = Math.max(0, G.spin - dt / 0.5); if (G.spin <= 0) G.spinReady = false; }
    }
    if (G.spin > 0.02) audio.loop('spin', 0.5 * G.spin, 0.5 + G.spin * 0.5 + G.rev * 0.7);
  } else { G.spin = 0; G.spinReady = false; G.rev = 0; if (G.jamT <= 0) G.ovh = Math.max(0, G.ovh - dt / 2); }
  if (pw.charge) {
    if (priHeld && G.weaponCd <= 0 && !dry) {
      const was = G.charge; G.charge = Math.min(1, G.charge + dt / pw.charge); audio.loop('charge', 0.3 + 0.4 * G.charge, 0.6 + G.charge * 1.5);
      G.shake = Math.max(G.shake, G.charge * 0.13); if (was < 1 && G.charge >= 1) { audio.play('charged', 0.7, 1); FEEL.gunY.v += 160; }
      if (Math.random() < dt * 40 * G.charge) { const q = muzzle_world(aim_basis(), 0.9), a = rand(0, TAU), s = rand(0.2, 0.5); arc(ribs, { x: q.x + Math.cos(a) * s, y: q.y + Math.sin(a) * s, z: q.z }, q, 0x90ffb0, { n: 3, amp: 0.12, w: 0.012, life: 0.07 }); }
    }
  } else G.charge = 0;
  if (pw.fire === 'flame' && priHeld && !dry) audio.loop('flame', 0.75, 1);
  if (pid === 'sawmill' || G.rockets.some((r) => r.saw)) audio.loop('saw', 0.16, 1);

  // camera first so shots leave from the current eye
  update_camera(dt);

  // primary + secondary run on independent clocks so both can be fired together
  if (G.weaponCd <= 0) {
    let wantPrimary = false;
    if (pw.auto) wantPrimary = priHeld && (pid !== 'vulcan' || (G.jamT <= 0 && (G.spin >= 1 || dry)));
    else if (pw.charge) { G.primBuf = 0; wantPrimary = (G.charge > 0 && !priHeld) || (dry && priHeld); }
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
  let eye = PLAYER.eye + P.y - P.stepOff + bobY;
  if (G.state === 'dying' || G.state === 'dead') {
    const k = G.state === 'dead' ? 1 : clamp(G.deathK || 0, 0, 1);
    eye = P.y + lerp(PLAYER.eye, 0.46, k * k);
  }
  G.recoilPitch *= Math.exp(-dt * 11); G.recoilYaw *= Math.exp(-dt * 9);
  G.bloom *= Math.exp(-dt * 5.5); G.heat = Math.max(0, G.heat - dt * 0.5);
  if (G.heat > 0.55 && G.weaponCd <= 0 && Math.random() < dt * 14) { const b = aim_basis(), q = muzzle_world(b, 0.9); vfx.puff(q.x, q.y, q.z, 1, { speed: 0.2, life: 0.7, size: 0.05, size1: 0.3, up: 0.7, alpha: 0.14 }); }
  if ((G.burstT -= dt) <= 0) G.burst = 0;
  // shake: smooth layered noise instead of per-frame static, so big hits heave rather than buzz
  G.shake = Math.max(0, G.shake - dt * 1.9);
  const amt = G.settings.shake;
  const sh = Math.pow(G.shake, 1.6) * amt, t = G.rt;
  const nz = (a, b, o) => Math.sin(t * a + o) * 0.6 + Math.sin(t * b + o * 2.7) * 0.4;
  const shP = nz(61, 97, 0.3) * sh * 0.045, shR = nz(53, 89, 1.9) * sh * 0.06, shY = nz(67, 83, 4.1) * sh * 0.038;
  step_springs(dt);
  // lean into strafes, dip on landings, roll away from hits
  const side = P.alive && P.onGround ? (P.vx * rightX + P.vz * rightZ) / PLAYER.speed : 0;
  lean += (clamp(side, -1.6, 1.6) * -0.016 - lean) * (1 - Math.exp(-dt * 9));
  eye = clamp(eye + (FEEL.dip.x + nz(47, 71, 2.2) * sh * 0.1) * Math.min(1, amt + 0.25), 0.3, G.world.ceil_at(P.x, P.z) - 0.15);
  const side_sh = nz(59, 79, 5.3) * sh * 0.1;
  camera.position.set(P.x + rightX * (bobX * 0.55 + side_sh), eye, P.z + rightZ * (bobX * 0.55 + side_sh));
  camera.rotation.x = P.pitch + G.recoilPitch + FEEL.pitch.x * amt + shP;
  camera.rotation.y = P.yaw + G.recoilYaw + shY;
  camera.rotation.z = shR + (FEEL.roll.x + lean) * Math.min(1, amt);
  const fov = G.settings.fov + FEEL.fov.x + (G.overcharge > 0 ? 4 : 0) - G.charge * 9 - G.rev * 2 - (G.cine || 0) * 15;
  fovNow = fovNow ? fovNow + (fov - fovNow) * (1 - Math.exp(-dt * 22)) : fov;
  if (Math.abs(camera.fov - fovNow) > 0.02) {
    camera.fov = fovNow; camera.updateProjectionMatrix(); vfx.set_viewport(window.innerHeight, fovNow);
  }

  const flick = 1 + Math.sin(G.time * 17) * 0.05 + Math.sin(G.time * 7.3) * 0.03;
  playerLight.position.set(P.x + fwdX * 0.35 + rightX * 0.3, eye + 0.1, P.z + fwdZ * 0.35 + rightZ * 0.3);
  playerLight.intensity = 17 * flick;

  muzzleLight.intensity *= Math.exp(-dt * 24);
  if (muzzleLight.intensity < 0.8) muzzleLight.intensity = 0;

  // dynamic lights for rockets & fireballs (fixed light pool)
  for (const l of projLights) l.intensity = 0;
  let li = 0;
  for (const r of G.rockets) {
    if (r.saw && !r.hot) continue;
    if (li >= projLights.length) break;
    projLights[li].position.set(r.x, r.y, r.z);
    projLights[li].color.setHex(0xffa040); projLights[li].intensity = 24; li++;
  }
  for (const p of G.projectiles) {
    if (li >= projLights.length) break;
    projLights[li].position.set(p.x, p.y, p.z);
    projLights[li].color.setHex(p.shard ? p.mat.color.getHex() : 0xff7a30); projLights[li].intensity = 18 * p.scale; li++;
  }
}

// ------------------------------------------------------------------ weapon viewmodel
function hex_rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function draw_muzzle(g, w, art, k) {
  const [mx, my] = art.muzzle, cols = FLASH_COLORS[w.flash] || FLASH_COLORS.bullet;
  g.save(); g.globalCompositeOperation = 'lighter'; (MUZZLES[w.flash] || MUZZLES.bullet)(g, mx, my, 0.6 + 0.4 * k, cols, G.rt); g.restore();
}
// eases to 1 with a small overshoot, so a drawn gun pops up and settles
function ease_back(t) { const u = clamp(t, 0, 1) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; }

function glow_spot(g, x, y, r, hex, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, hex_rgba(hex, clamp(a, 0, 1))); gr.addColorStop(1, hex_rgba(hex, 0));
  g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore();
}
// painted once per gun and rarity: a tinted, rim-lit copy, and an overexposed one for the muzzle flash
const SKINS = {};
function gun_skin(id, mod) {
  const key = id + (mod ? mod.tier + mod.traits[0] : '');
  if (SKINS[key]) return SKINS[key];
  const src = weaponArt[id].canvas, mk = () => { const c = document.createElement('canvas'); c.width = 240; c.height = 150; return c; };
  const base = mk(), g = base.getContext('2d');
  if (mod) {
    const col = RARITY[mod.tier].color, t = mk(), q = t.getContext('2d');
    q.drawImage(src, 0, 0); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = 0.2; q.fillStyle = col; q.fillRect(0, 0, 240, 150);
    q.globalAlpha = 0.75; q.strokeStyle = col; q.lineWidth = 1.5; // engraved bands: more of them on better guns
    for (let i = 0; i < 1 + mod.tier; i++) { q.beginPath(); q.moveTo(70, 72 + i * 12); q.lineTo(120, 66 + i * 12); q.lineTo(170, 72 + i * 12); q.stroke(); }
    g.shadowColor = col; g.shadowBlur = 5 + mod.tier * 2; g.drawImage(t, 0, 0); g.shadowBlur = 0;
  } else g.drawImage(src, 0, 0);
  const lit = mk(), l = lit.getContext('2d'); l.drawImage(base, 0, 0); l.globalCompositeOperation = 'source-atop';
  const cols = FLASH_COLORS[WEAPONS[id].flash] || FLASH_COLORS.bullet, [mx, my] = weaponArt[id].muzzle, gr = l.createRadialGradient(mx, my, 4, mx, my, 120);
  gr.addColorStop(0, hex_rgba(cols[1], 1)); gr.addColorStop(0.35, hex_rgba(cols[2], 0.75)); gr.addColorStop(1, 'rgba(20,8,4,0.95)'); l.fillStyle = gr; l.fillRect(0, 0, 240, 150);
  return SKINS[key] = { base, lit };
}

function draw_weapon() {
  const vid = weaponArt[G.viewId] ? G.viewId : G.weapons.primary;
  const w = gun_of(vid);
  const art = weaponArt[vid];
  if (!art) return;
  wctx.clearRect(0, 0, 720, 450);
  const bobX = Math.cos(G.bobPhase) * 17 * G.bobAmt;
  const bobY = Math.abs(Math.sin(G.bobPhase)) * 14 * G.bobAmt;
  const swayX = clamp(G.swayX * 1400, -34, 34);
  const swayY = clamp(G.swayY * 1100, -24, 24);
  const kick = clamp(G.recoil, 0, 1.5);
  const sw = 1 - ease_back(G.switchT);
  const dx = 360 + bobX + swayX + clamp(FEEL.gunX.x, -30, 30) - lean * 700;
  const dy = 436 + bobY + swayY + clamp(FEEL.gunY.x, -34, 90) + sw * 275 + clamp(G.player.vy * -2.2, -16, 26);
  wctx.save();
  wctx.imageSmoothingEnabled = false;
  wctx.translate(dx + (G.spin + G.charge) * rand(-2.5, 2.5), dy + (G.spin + G.charge) * rand(-2, 2));
  wctx.rotate(swayX * 0.0017 + Math.sin(G.bobPhase) * 0.011 * G.bobAmt - kick * 0.02 + clamp(FEEL.gunR.x, -0.22, 0.12) + sw * 0.06);
  // the gun drives back toward you on each shot, then the pump, coil or drum works
  const cd = WEAPONS[vid].cat === 'primary' ? G.weaponCd : G.secCd, cyc = clamp(1 - cd / w.rate, 0, 1), z = 1 + clamp(kick, 0, 1) * 0.055;
  const pump = w.rate > 0.4 && cd > 0 ? Math.sin(clamp((cyc - 0.3) / 0.45, 0, 1) * Math.PI) : 0;
  wctx.translate(pump * -10, pump * 26); wctx.rotate(pump * -0.05);
  wctx.scale(3 * z, 3 * z);
  const skin = gun_skin(vid, w.mod), fl = G.weaponFlashT > 0 ? clamp(G.weaponFlashT / G.weaponFlashMax, 0, 1) : 0, [mx, my] = art.muzzle;
  wctx.drawImage(skin.base, -120, -150);
  // the blast lights the metal, and held fire leaves the barrel glowing
  if (fl > 0) { wctx.globalCompositeOperation = 'lighter'; wctx.globalAlpha = 0.65 * fl; wctx.drawImage(skin.lit, -120, -150); wctx.globalAlpha = 1; wctx.globalCompositeOperation = 'source-over'; }
  const cold = vid === 'railgun' || vid === 'nova', charge = vid === 'railgun' ? 0.15 + G.charge * 0.85 : cold ? cyc * cyc * (0.4 + Math.sin(G.rt * 9) * 0.1) : vid === 'vulcan' ? G.ovh * 1.1 : vid === 'pyre' ? 0.45 + Math.sin(G.rt * 21) * 0.12 : Math.max(0, G.heat - 0.25);
  if (charge > 0.02) glow_spot(wctx, mx - 120, my - 150 + (cold ? 16 : 8), vid === 'railgun' ? 22 + 26 * G.charge : cold ? 30 : vid === 'vulcan' ? 24 + 22 * G.ovh : 24, vid === 'railgun' ? '#5aff90' : cold ? '#5ad8ff' : '#ff5a14', charge);
  if (vid === 'vulcan' && G.spin > 0.02) { // the barrels turn
    G.spinA = (G.spinA || 0) + G.spin * (0.25 + G.rev * 0.5);
    for (let i = 0; i < 6; i++) { const a = G.spinA + i / 6 * TAU, x = Math.cos(a) * 11, y = -120 + Math.sin(a) * 7.5; wctx.fillStyle = '#0a0e12'; wctx.beginPath(); wctx.ellipse(x, y, 5.4, 4.4, 0, 0, TAU); wctx.fill(); wctx.fillStyle = G.ovh > 0.55 ? 'rgb(255,' + Math.round(150 - G.ovh * 100) + ',40)' : '#6b7a88'; wctx.beginPath(); wctx.ellipse(x, y, 4, 3.1, 0, 0, TAU); wctx.fill(); wctx.fillStyle = '#030405'; wctx.beginPath(); wctx.ellipse(x, y, 2.6, 2, 0, 0, TAU); wctx.fill(); }
  }
  if (vid === 'sawmill' && G.ammo.saws > 0) draw_saw(wctx, 0, -108, 27 * clamp(1 - cd / w.rate * 1.2, 0.05, 1), G.rt * 14, G.sawHot > 0);
  if (w.mod) glow_spot(wctx, 0, -52, 44, RARITY[w.mod.tier].color, 0.13 + w.mod.tier * 0.05 + Math.sin(G.rt * 3) * 0.03);
  if (fl > 0) { wctx.save(); wctx.translate(-120, -150); draw_muzzle(wctx, w, art, fl); wctx.restore(); }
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
  for (const k of ['menu', 'pause', 'clear', 'dead', 'victory', 'pact']) dom[k].classList.toggle('hidden', k !== id);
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
  clear_input();
  if (document.pointerLockElement) document.exitPointerLock();
  show_only('menu'); dom.hud.classList.add('hidden'); set_weapon_canvas(false);
  dom.lockhint.classList.add('hidden');
  dom.hurt.classList.remove('on'); dom.lavaflash.classList.remove('on'); dom.fade.classList.remove('on');
  dom.pauseSettings && dom.pauseSettings.classList.add('hidden');
  if (dom.hallPanel) dom.hallPanel.classList.add('hidden');
  clear_feed();
  // the title backdrop is always the live campaign sector 0 — real enemies, real lights
  G.mode = 'campaign'; G.endless = null; G.pactOffer = null; G.pacts = []; G.rng = null;
  load_level(0);
  G.bossEnemy = null;
  audio.set_intensity(0);
  sync_mode_ui();
  render_hall();
  lastTs = 0;
}

// ------------------------------------------------------------------ difficulty pick + bests
function set_diff(key) {
  if (!DIFFS[key]) return;
  if (key === 'nightmare' && !nightmare_unlocked()) {
    audio.play('locked', 0.5, 1);
    const el = $('diff-best'); if (el) el.textContent = 'NIGHTMARE UNLOCKED BY CLEARING A RUN ON SLAYER OR GRUNT';
    return;
  }
  G.diffKey = key; G.diff = RISK.make_diff(DIFFS[key]);
  sync_diff_ui();
  audio.play('menu_click', 0.5, 1);
  if (G.state === 'title') { G.run.score = 0; load_level(0); sync_diff_ui(); }
}
function sync_sin_ui() {
  const box = $('sin-row'); if (!box) return;
  if (!box.children.length) for (const id in SINS) { const b = document.createElement('button'); b.className = 'sin-btn'; b.dataset.sin = id; b.title = SINS[id].text; b.innerHTML = SINS[id].name + '<small>+' + Math.round(SINS[id].pay * 100) + '%</small>'; b.addEventListener('mouseenter', () => { $('sin-desc').textContent = SINS[id].text; }); b.addEventListener('click', () => { ensure_audio(); RISK.toggle_sin(id); G.diff = RISK.make_diff(DIFFS[G.diffKey]); audio.play('menu_click', 0.6, G.sins.includes(id) ? 0.7 : 1.1); sync_diff_ui(); $('sin-desc').textContent = SINS[id].text; }); box.appendChild(b); }
  for (const b of box.children) b.classList.toggle('active', G.sins.includes(b.dataset.sin));
  $('sin-pick').classList.toggle('hidden', G.modePick === 'daily');
  $('sin-desc').textContent = G.sins.length ? G.sins.map((s) => SINS[s].name).join(' · ') + ' — score +' + Math.round(RISK.pay() * 100) + '%' : 'Optional. Each one makes the descent crueler and pays in score.';
}
function sync_diff_ui() {
  const d = G.diff;
  document.querySelectorAll('.diff-btn').forEach((b) => {
    const k = b.dataset.diff;
    const locked = k === 'nightmare' && !nightmare_unlocked();
    b.classList.toggle('active', k === G.diffKey);
    b.classList.toggle('locked', locked);
    b.textContent = DIFFS[k].label + (locked ? ' (LOCKED)' : '');
  });
  if (dom.diffDesc) dom.diffDesc.innerHTML = '<b>' + d.label + ':</b> ' + d.desc + ' &nbsp;·&nbsp; score ×' + d.score.toFixed(2).replace(/0$/, '');
  sync_sin_ui();
  if (dom.diffBest) {
    const b = load_bests()[G.diffKey];
    dom.diffBest.textContent = b ? 'BEST ON ' + d.label + ': ' + String(b.score).padStart(6, '0') + '  ·  RANK ' + b.rank : 'NO RUN RECORDED ON ' + d.label;
  }
}
document.querySelectorAll('.diff-btn').forEach((b) => {
  b.addEventListener('click', () => { ensure_audio(); set_diff(b.dataset.diff); });
});

// ------------------------------------------------------------------ the gate never closes: modes, waves, pacts, daily
const MODE_DESC = {
  campaign: 'Seven sectors, a tithe to feed and a gate to break at the end of each. The full descent.',
  endless: 'One arena. The gate never opens — waves keep coming, every 5th is <b>ASCENDANT</b> with a Tyrant and a <b>PACT</b> on the far side. No exit. Just the number.',
  daily: 'The same seeded Endless run for every player, every day. Fixed to <b>SLAYER</b>. One score banked per day.',
};
function hall_best(mode) {
  const list = load_hall()[mode];
  if (!Array.isArray(list) || !list.length) return null;
  return list[0];
}
function sync_daily_line() {
  if (!dom.dailyLine) return;
  const show = G.modePick === 'daily';
  dom.dailyLine.classList.toggle('hidden', !show);
  if (!show) return;
  const seed = G.dailySeed;
  const d = load_daily();
  const rec = d[String(seed)];
  const prev = d[String(prev_date_seed(seed))];
  const streak = (rec && rec.streak) ? rec.streak : (prev && prev.done ? (prev.streak || 1) : 0);
  const best = hall_best('daily');
  dom.dailyLine.innerHTML = 'DAILY SEED ' + date_key(seed) + ' &nbsp;·&nbsp; <span class="streak">STREAK ' + streak + '</span>' +
    (rec && rec.done ? ' &nbsp;·&nbsp; <span class="done">TODAY BANKED: ' + rec.score + ' (WAVE ' + rec.waves + ' · ' + rec.rank + ')</span>' : ' &nbsp;·&nbsp; TODAY NOT YET RUN') +
    (best ? '<br>ALL-TIME DAILY BEST: ' + best.score + ' · WAVE ' + best.waves + ' · ' + best.rank : '');
}
function sync_mode_ui() {
  document.querySelectorAll('.mode-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === G.modePick);
    if (b.dataset.mode === 'daily') {
      const rec = load_daily()[String(G.dailySeed)];
      b.classList.toggle('today', !(rec && rec.done));
    }
  });
  if (dom.modeDesc) dom.modeDesc.innerHTML = MODE_DESC[G.modePick] || MODE_DESC.campaign;
  const daily = G.modePick === 'daily';
  $('diff-pick').classList.toggle('hidden', daily);
  const start = $('btn-start');
  if (start) start.textContent = daily ? 'ENTER THE DAILY DESCENT' : G.modePick === 'endless' ? 'ENTER ENDLESS' : 'ENTER THE HELLGATE';
  sync_daily_line();
  if (daily) {
    $('diff-desc').innerHTML = '<b>SLAYER:</b> the Daily Descent is fixed to Slayer for everyone.';
    $('diff-best').textContent = '';
  } else sync_diff_ui();
}
function set_mode(m) {
  if (!MODE_DESC[m]) return;
  G.modePick = m;
  audio.play('menu_click', 0.5, 1);
  sync_mode_ui();
}
document.querySelectorAll('.mode-btn').forEach((b) => {
  b.addEventListener('click', () => { ensure_audio(); set_mode(b.dataset.mode); });
});
function render_hall() {
  if (!dom.hallBody) return;
  const h = load_hall();
  const col = (label, key) => {
    const list = Array.isArray(h[key]) ? h[key] : [];
    return '<div class="hall-col"><h4>' + label + '</h4>' + (list.length ? list.map((e, i) =>
      '<div class="hall-entry"><span><b>#' + (i + 1) + '</b> ' + String(e.score).padStart(6, '0') + '</span><span class="h-rank">' + (e.rank || '') + '</span><span class="h-sub">' +
      (e.waves !== undefined ? 'W' + e.waves + ' · ' : '') + String(e.diff || '').toUpperCase() + (e.date ? ' · ' + e.date.slice(5) : '') + '</span></div>'
    ).join('') : '<div class="hall-empty">No ashes yet.</div>') + '</div>';
  };
  dom.hallBody.innerHTML = '<div class="hall-cols">' + col('CAMPAIGN', 'campaign') + col('ENDLESS', 'endless') + col('DAILY', 'daily') + '</div>';
}

// ---- endless wave director
function endless_spawn_point(avoid = [], ring = 0) {
  const P = G.player, w = G.world;
  const pts = w.enemy_spawns.map((s) => ({ x: s.x, z: s.z }));
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = pts[i]; pts[i] = pts[j]; pts[j] = t; }
  // scatter: pick the candidate that is far from the points already used this wave,
  // biased toward a different quadrant of the player each call
  const angBase = (ring * 2.0944) + 0.6;
  let best = null, bestScore = -Infinity;
  for (const p of pts) {
    const c = w.cell_of(p.x, p.z);
    if (w.is_solid(c.cx, c.cz) || w.is_lava_cell(c.cx, c.cz)) continue;
    const dx = p.x - P.x, dz = p.z - P.z;
    const d = Math.hypot(dx, dz);
    if (d < 4) continue;
    let score = -Math.abs(d - ENDLESS.spawnMin) * 0.2;
    let minA = Infinity;
    for (const a of avoid) minA = Math.min(minA, Math.hypot(p.x - a.x, p.z - a.z));
    if (avoid.length) score += Math.min(minA, 14) * 1.6;
    if (!w.los(P.x, P.z, p.x, p.z)) score += 4;
    score += Math.cos(Math.atan2(dz, dx) - angBase) * 3;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  if (best) return best;
  for (let k = 0; k < 80; k++) {
    const cx = 1 + Math.floor(R() * (w.w - 2)), cz = 1 + Math.floor(R() * (w.h - 2));
    if (w.is_solid(cx, cz) || w.is_lava_cell(cx, cz)) continue;
    const c = w.cell_center(cx, cz);
    if (Math.hypot(c.x - P.x, c.z - P.z) > 7) return c;
  }
  return { x: P.x + 9, z: P.z + 9 };
}
function endless_comp(n) {
  const list = [];
  const asc = n % ENDLESS.ascendantEvery === 0;
  const total = ENDLESS.count(n);
  if (asc) {
    // one extra tyrant per 5 ascendant waves: wave 5 = 1, 10 = 2, 15 = 3, 20 = 4 (cap)
    const bosses = Math.min(4, Math.max(1, Math.floor(n / ENDLESS.ascendantEvery)));
    for (let b = 0; b < bosses; b++) list.push((b + n / ENDLESS.ascendantEvery) % 2 ? 'tyrant' : 'warden');
    for (let i = 0; i < 4; i++) list.push(i < 2 ? 'imp' : 'brute');
    while (list.length < Math.max(total - 2, 7 + bosses)) list.push(R() < 0.25 ? 'hound' : R() < 0.12 ? 'wisp' : 'grunt');
    return list;
  }
  for (let i = 0; i < total; i++) {
    const r = R();
    let t = 'grunt';
    if (n >= 3 && r < 0.125) t = 'brute';
    else if (n >= 2 && r < 0.125 + 0.25) t = 'hound';
    else if (n >= 2 && r < 0.125 + 0.25 + 0.10) t = 'wisp';
    else if (n >= 2 && r < 0.125 + 0.25 + 0.10 + 0.20) t = 'imp';
    list.push(t);
  }
  return list;
}
function drop_near_player(type) {
  const P = G.player, w = G.world;
  for (let k = 0; k < 24; k++) {
    const a = R() * TAU, r = 2.2 + R() * 2.8;
    const x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r;
    const c = w.cell_of(x, z);
    if (w.is_solid(c.cx, c.cz) || w.is_lava_cell(c.cx, c.cz)) continue;
    const p = toss_pickup(spawn_pickup(type, x, z));
    if (p) { p.give = G.diff.give; return p; }
  }
  return spawn_pickup(type, P.x, P.z);
}
function begin_wave(n, banner = true) {
  const E = G.endless; if (!E) return;
  E.wave = n; E.waveKills = 0; E.awaiting = false; E.breather = 0;
  E.ascendant = n % ENDLESS.ascendantEvery === 0;
  G.swUsed = false;
  const comp = endless_comp(n);
  E.waveTotal = comp.length;
  const hpMul = Math.min(1 + 0.04 * (n - 1), ENDLESS.hpCap);
  const speedMul = Math.min(1 + 0.012 * (n - 1), ENDLESS.speedCap);
  const dmgMul = Math.min(1 + 0.018 * (n - 1), ENDLESS.dmgCap);
  const eliteCh = clamp((G.diff.elite || 0) + 0.015 * (n - 1), 0, 0.55);
  const spawn_list = comp.map((type) => ({ type, elite: false }));
  if (eliteCh > 0) for (const s of spawn_list) if (!ENEMY_DEFS[s.type].boss && R() < eliteCh) s.elite = true;
  if (n >= 6 && !spawn_list.some((s) => s.elite)) { const c0 = spawn_list.find((s) => !ENEMY_DEFS[s.type].boss); if (c0) c0.elite = true; }
  const picked = [];
  if (has_pact('plated')) G.player.armor = Math.max(40, G.player.armor);
  let pi = 0, kept = false; breedRnd = mulberry32(hash_str((G.runSeed || 1) + ':breeds' + n));
  for (const s of spawn_list) {
    const p = endless_spawn_point(picked, pi++);
    picked.push(p);
    if (picked.length > 6) picked.shift();
    if (ENEMY_DEFS[s.type].boss && !kept) { // the first boss of an Ascendant wave is a named keeper, at half the health of a gate fight
      kept = true; const plan = BOSS.plan(Math.min(5, n / 5 | 0)); BOSS.raise({ ...plan, type: ['tyrant', 'warden', 'matron', 'judge', 'seraph'][((n / 5 | 0) - 1) % 5] }, p.x, p.z, 0.5 * hpMul, { dmgMul, wave: n, intro: 1.4 });
      say(plan.name + ' WALKS', 'warn', 4000); continue;
    }
    const volatile = s.type === 'imp' && R() < (n >= 3 ? 0.2 : 0.12);
    spawn_enemy(s.type, p.x, p.z, { elite: s.elite, volatile, hpMul, speedMul, dmgMul, wave: n, aware: n > 1, spawnT: 0.5 });
    vfx.ring(p.x, p.z, 0.4, 2.6, 0.45, E.ascendant ? 0xff5040 : 0xffa040);
    vfx.puff(p.x, 0.4, p.z, 4, { speed: 1.4, life: 0.8, size: 0.6, size1: 2.0, up: 0.8, alpha: 0.45 });
  }
  breedRnd = null;
  audio.play('howl', 0.7, E.ascendant ? 0.66 : 0.82);
  if (banner) show_banner('WAVE ' + n, E.ascendant ? 'ASCENDANT' : 'THE GATE OPENS', E.ascendant ? 'A BOSS WALKS — BREAK IT FOR A PACT' : comp.length + ' HOSTILES INBOUND');
  say('WAVE ' + n + (E.ascendant ? ' — ASCENDANT' : '') + ' — ' + comp.length + ' HOSTILES', E.ascendant ? 'warn' : '', 3000);
}
function endless_wave_cleared() {
  const E = G.endless, n = E.wave;
  E.cleared = (E.cleared || 0) + 1;
  E.awaiting = true;
  const bonus = Math.round(40 * n * G.diff.score * (has_pact('greed') ? 1.35 : 1));
  G.lv.score += bonus;
  audio.play('tithe', 0.85, 1.18);
  popup_screen('WAVE ' + n + ' CLEARED +' + bonus, 'gold', window.innerWidth / 2, window.innerHeight * 0.3, 1.5, 34);
  say('WAVE ' + n + ' CLEARED +' + bonus, 'good', 3000);
  // mid-run personal best toast
  if (!E.bestToast && G.bestPrev && G.lv.score > G.bestPrev.score) {
    E.bestToast = true;
    say('NEW PERSONAL BEST — ' + G.lv.score + ' PASSED ' + G.bestPrev.score, 'good', 4200);
    popup_screen('NEW PERSONAL BEST', 'gold', window.innerWidth / 2, window.innerHeight * 0.22, 1.7, 30);
  }
  drop_near_player('ammo');
  if (n % 3 === 0) drop_gun(G.player.x, G.player.z, n * 0.02);
  if (n % 4 === 0) { drop_near_player('armor'); drop_near_player('medkit_big'); }
  if (n === 2 && !G.weapons.owned.scattergun) drop_near_player('scattergun');
  if (n === 3 && !G.weapons.owned.bouncer) drop_near_player('bouncer');
  if (n === 8 && !G.weapons.owned.railgun) drop_near_player('railgun');
  if (n === 5 && !G.weapons.owned.pyre) drop_near_player('pyre');
  if (n === 7 && !G.weapons.owned.sawmill) drop_near_player('sawmill');
  if (n % 2 === 0) drop_near_player(AMMO_CRATE[G.weapons.primary]);
  if (n === 4 && !G.weapons.owned.vulcan) drop_near_player('vulcan');
  if (n === 6 && !G.weapons.owned.nova) drop_near_player('nova');
  if (E.ascendant) { E.awaiting = false; offer_pact(); return; }
  E.breather = ENDLESS.waveDelay;
}
function update_endless(dt) {
  const E = G.endless; if (!E || G.state !== 'playing') return;
  if (E.wave === 0) { E.breather -= dt; if (E.breather <= 0.05) begin_wave(1); return; }
  if (E.awaiting) {
    if (E.breather > 0) { E.breather -= dt; if (E.breather <= 0) begin_wave(E.wave + 1); }
    return;
  }
  // wave 1 starts asleep and far away: wake it one at a time so it comes to you instead of being a search
  if (E.wave === 1 && G.levelTime > (E.wakeAt || 3)) {
    E.wakeAt = G.levelTime + 2;
    const s = G.enemies.find((e) => e.alive && !e.aware); if (s) alert_enemy(s);
  }
  if (E.waveKills >= E.waveTotal && !G.enemies.some((e) => e.alive)) endless_wave_cleared();
}
// ---- pacts
function offer_pact() {
  const pool = PACTS.filter((p) => !G.pacts.includes(p.id));
  const picks = []; dom.pactTitle.textContent = 'CLAIM A PACT'; dom.pactSub.textContent = 'Take one. It stacks for the rest of the run.'; G.cardPick = null;
  while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.floor(R() * pool.length), 1)[0]);
  if (!picks.length) { const E = G.endless; if (E) { E.awaiting = true; E.breather = ENDLESS.waveDelay; } return; }
  dom.pactKicker.textContent = G.endless ? 'ASCENDANT WAVE BROKEN' : G.level.name + ' CLEARED'; if (!G.endless && G.tally) dom.pactSub.textContent = G.tally;
  show_cards(picks);
}
function show_cards(picks) {
  G.pactOffer = picks; G.padSel = 0;
  G.state = 'pact';
  clear_input();
  if (document.pointerLockElement) document.exitPointerLock();
  audio.set_intensity(0.35);
  dom.pactCards.innerHTML = picks.map((p, i) =>
    '<button class="pact-card" data-i="' + i + '"><span class="pc-key">' + (i + 1) + '</span><span class="pc-name">' + p.name + '</span><span class="pc-text">' + p.text + '</span>' +
    (p.risk ? '<span class="pc-risk">' + (p.tag || 'RISK ATTACHED') + '</span>' : '<span class="pc-risk" style="color:#9df0b4">' + (p.tag || 'CLEAN BOON') + '</span>') + '</button>'
  ).join('');
  dom.pactCards.querySelectorAll('.pact-card').forEach((el) => el.addEventListener('click', () => choose_pact(+el.dataset.i)));
  dom.hud.classList.add('hidden');
  show_only('pact');
  set_weapon_canvas(false);
  update_lock_hint();
}
function choose_pact(i) {
  if (G.state !== 'pact') return;
  const p = G.pactOffer && G.pactOffer[i];
  if (!p) return;
  ensure_audio();
  if (G.cardPick) { const f = G.cardPick; G.cardPick = null; G.pactOffer = null; audio.play('menu_click', 0.9, 0.8); f(p); return; }
  G.pacts.push(p.id);
  G.pactOffer = null;
  audio.play('overcharge', 0.85, 0.9);
  if (G.pactNext) { const go = G.pactNext; G.pactNext = null; go(); say('PACT: ' + p.name + ' — ' + p.text, 'good', 5200); return; }
  if (p.id === 'triple_step') { G.player.dashCharge = dash_max(); G.player.dashRecharge = 0; }
  G.state = 'playing';
  show_only(null); dom.hud.classList.remove('hidden'); set_weapon_canvas(true);
  audio.set_intensity(1);
  const E = G.endless; if (E) { E.awaiting = true; E.breather = ENDLESS.waveDelay; }
  say('PACT: ' + p.name + ' — ' + p.text, 'good', 4600);
  popup_screen(p.name, 'gold', window.innerWidth / 2, window.innerHeight * 0.3, 1.5, 36);
  lastTs = 0; request_lock(); update_lock_hint();
}
// ---- run results
function record_run() {
  if (G.runRecorded) return;
  const E = G.endless;
  if (!E) return;
  G.runRecorded = true;
  const mode = G.mode === 'daily' ? 'daily' : 'endless';
  const waves = E.cleared || 0;
  const rank = endless_rank(waves);
  const score = G.lv.score;
  const entry = { score, waves, rank, diff: G.diffKey, date: new Date().toISOString().slice(0, 10) };
  const ranked = mode !== 'daily' || !(load_daily()[String(E.seed || G.dailySeed)] || {}).done;
  if (ranked) hall_add(mode, entry);
  G.lastRun = entry;
  if (mode === 'daily') {
    const d = load_daily();
    const seed = E.seed || G.dailySeed;
    const key = String(seed);
    if (!d[key] || !d[key].done) {
      const prev = d[String(prev_date_seed(seed))];
      d[key] = { done: true, score, waves, rank, streak: (prev && prev.done ? (prev.streak || 1) : 0) + 1 };
      save_daily(d);
    }
  }
}
function share_line() {
  const E = G.endless; if (!E) return '';
  const dateKey = date_key(E.seed || G.dailySeed);
  const waves = E.cleared || 0;
  return 'HELLGATE ' + (G.mode === 'daily' ? 'DAILY ' : 'ENDLESS ') + dateKey + ' · Wave ' + waves + ' · ' + G.lv.score + ' pts · ' + endless_rank(waves) + ' · seed ' + (E.seed || G.dailySeed);
}
function copy_result() {
  const text = share_line();
  if (!text) return;
  const done = () => { say('RESULT COPIED', 'good', 2000); if (dom.btnCopy) dom.btnCopy.textContent = 'COPIED'; };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, () => fallback_copy(text, done)); return; }
  } catch (e) { /* fall through */ }
  fallback_copy(text, done);
}
function fallback_copy(text, done) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    done();
  } catch (e) { say(text, '', 5000); }
}
function defy_gate() {
  const E = G.endless;
  if (!E || E.defyUsed || G.state !== 'dead') return;
  ensure_audio();
  E.defyUsed = true;
  const keep = { score: Math.floor(G.lv.score * 0.5), kills: G.lv.kills, time: G.lv.time, shots: G.lv.shots, hits: G.lv.hits, damage: G.lv.damage, rip: G.lv.rip, bestChain: Math.max(G.lv.bestChain, G.chainBest || 0) };
  G.state = 'playing';
  load_level(0);
  // load_level resets sector stats — restore the survived-run totals, half score
  G.lv.score = keep.score; G.lv.kills = keep.kills; G.lv.time = keep.time; G.lv.shots = keep.shots; G.lv.hits = keep.hits; G.lv.damage = keep.damage; G.lv.rip = keep.rip; G.lv.bestChain = keep.bestChain;
  const P = G.player; P.hp = PLAYER.maxHp; P.armor = 0; P.dashCharge = dash_max(); P.invulnT = 2.0; P.graceT = 2.0;
  E.waveKills = 0; E.awaiting = false; E.breather = 0;
  show_only(null); dom.hud.classList.remove('hidden'); set_weapon_canvas(true);
  dom.hurt.classList.remove('on'); dom.lavaflash.classList.remove('on'); dom.fade.classList.remove('on');
  audio.set_intensity(1); audio.set_track(G.level.music);
  begin_wave(E.wave, false);
  show_banner('DEFIED THE GATE', 'HALF SCORE PAID', 'WAVE ' + E.wave + ' RESTARTS');
  say('DEFIED THE GATE — HALF SCORE PAID, WAVE ' + E.wave + ' RESTARTS, 2s WARD', 'warn', 4200);
  lastTs = 0; request_lock(); update_lock_hint();
}

function start_run() {
  ensure_audio();
  const mode = G.modePick || 'campaign';
  G.mode = mode;
  G.pacts = []; G.pactOffer = null; G.endless = null; G.daily = null; G.runRecorded = false; G.lastRun = null;
  G.swUsed = false; G.leechBudget = 0;
  G.diffKey = mode === 'daily' ? 'slayer' : (DIFFS[G.diffKey] ? G.diffKey : 'slayer');
  G.diff = RISK.make_diff(DIFFS[G.diffKey] || DIFFS.slayer); G.wager = null; G.remnant = null; G.deathNote = null;
  G.rng = null; G.seed = 0;
  if (mode === 'daily') {
    G.seed = G.dailySeed || date_seed();
    G.rng = mulberry32(G.seed >>> 0);
    G.daily = { seed: G.seed, key: date_key(G.seed) };
  } else if (mode === 'endless') {
    const ps = QS.get('seed');
    G.seed = ps ? hash_str(ps) : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    G.rng = mulberry32(G.seed >>> 0);
  }
  G.run = { kills: 0, total: 0, time: 0, deaths: 0, shots: 0, hits: 0, score: 0, rip: 0, bestChain: 0 };
  G.runSeed = (mode === 'daily' || mode === 'endless')
    ? (G.seed >>> 0)
    : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  G.maps = {};
  const P = G.player; P.hp = PLAYER.maxHp; P.armor = 0; P.graceT = 2.0; P.dashCharge = PLAYER.dashCharges; P.dashRecharge = 0;
  G.weapons = { owned: { ripper: true, scattergun: false, vulcan: false, railgun: false, pyre: false, thumper: true, nova: false, bouncer: false, sawmill: false }, mods: {}, primary: 'ripper', secondary: 'thumper' };
  G.checkpoint = null; G.pactNext = null;
  G.ammo = { ripper: 90, vulcan: 0, shells: 0, rockets: 8, cells: 0, slugs: 0, fuel: 0, saws: 0 };
  G.state = 'playing';
  clear_feed(); show_only(null); dom.hud.classList.remove('hidden');
  dom.hurt.classList.remove('on'); dom.lavaflash.classList.remove('on'); dom.fade.classList.remove('on');
  load_level(0);
  if (mode === 'campaign') save_snapshot();
  set_weapon_canvas(true);
  audio.set_intensity(1); audio.set_track(G.level.music);
  if (mode === 'campaign') {
    show_banner(G.level.code, G.level.name, INTROS[G.levelIndex] || G.level.intro);
    say(G.level.code + ' — ' + G.level.name, '', 5000);
    say('HUNT TITHE — FILL THE BAR TO CALL THE GATEKEEPER, THEN KILL IT. ' + bind_label('rip') + ' RIPS THE WOUNDED. STALL AND HELL SURGES.', 'warn', 7000);
    say(bind_label('fire') + ' primary · ' + bind_label('altfire') + ' secondary · ' + bind_label('dash') + ' dash · ' + bind_label('rip') + ' RIP', '', 6500);
  } else {
    G.endless = { wave: 0, waveKills: 0, waveTotal: 0, cleared: 0, breather: mode === 'daily' ? 1.4 : 0.9, awaiting: true, ascendant: false, defyUsed: false, bestToast: false, seed: G.seed };
    G.bestPrev = hall_best(mode === 'daily' ? 'daily' : 'endless');
    show_banner(mode === 'daily' ? 'DAILY DESCENT' : 'ENDLESS', mode === 'daily' ? date_key(G.seed) : 'THE GATE NEVER CLOSES', mode === 'daily' ? 'SLAYER · SEEDED · ONE SCORE' : 'WAVES · PACTS · NO EXIT');
    say(mode === 'daily' ? 'DAILY DESCENT ' + date_key(G.seed) + ' — seed ' + G.seed + ' — SLAYER' : 'ENDLESS — seed ' + G.seed, '', 5000);
    say('WAVES KEEP COMING. EVERY 5TH IS ASCENDANT: BREAK IT FOR A PACT. ' + bind_label('rip') + ' RIPS THE WOUNDED.', 'warn', 6500);
    if (mode === 'endless') say('SEED ' + G.seed + ' — share it with ?seed= to race the same waves', '', 5200);
  }
  selCacheReset();
  lastTs = 0; request_lock(); update_lock_hint();
}
function selCacheReset() { secCache.tithe = -1; secCache.need = -1; secCache.tithePct = -1; secCache.open = null; secCache.waveMode = undefined; }

function pause_game() {
  if (G.state !== 'playing') return;
  G.state = 'paused';
  clear_input();
  show_only('pause');
  $('pause-settings').classList.add('hidden');
  set_weapon_canvas(false);
  dom.fade.classList.remove('on');
  if (document.pointerLockElement) document.exitPointerLock();
  rebindAction = null; sync_bind_ui();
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
  G.player.graceT = 1.5;
  set_weapon_canvas(true);
  audio.set_intensity(1); audio.set_track(G.level.music);
  if (banner) show_banner(G.level.code, G.level.name, INTROS[G.levelIndex] || G.level.intro);
  say(msg, '', 3600);
  lastTs = 0; request_lock(); update_lock_hint();
}

// died to the keeper: come back at its door with the sector already paid, not at the start
function retry_at_gate() {
  const c = G.checkpoint;
  const paid = Math.ceil((G.run.score + G.lv.score) / 2), before = G.run.score + G.lv.score;
  G.run.score = Math.floor(G.run.score / 2); const kept = before - paid - G.run.score;
  G.snapshot && restart_level_flow('HALF YOUR SCORE IS GONE. IT IS STILL IN THERE.', false);
  G.checkpoint = c; c.tries = (c.tries || 0) + 1; c.lv = { ...c.lv, score: Math.max(0, kept) };
  popup_screen('−' + paid, 'red', window.innerWidth / 2, window.innerHeight * 0.3, 1.4, 44);
  for (const e of G.enemies) { entityGroup.remove(e.sprite, e.shadow); if (e.glow) entityGroup.remove(e.glow); if (e.emberGlow) entityGroup.remove(e.emberGlow); }
  G.enemies = []; DIRECTOR.done(); for (const v of G.vents) if (v.alive) { v.alive = false; remove_prop_visuals(v); }
  const P = G.player, S = G.sector;
  P.hp = Math.max(85, c.hp); P.armor = Math.max(25, c.armor); G.weapons = { owned: { ...c.weapons.owned }, mods: { ...c.weapons.mods }, primary: c.weapons.primary, secondary: c.weapons.secondary };
  G.ammo = { ...c.ammo }; for (const [k, v] of Object.entries({ ripper: 120, rockets: 8 })) G.ammo[k] = Math.max(v, G.ammo[k]);
  G.lv = { ...c.lv }; P.x = c.door.x; P.z = c.door.z; P.y = G.world.floor_at(P.x, P.z);
  P.yaw = Math.atan2(-(G.world.exit.x - P.x), -(G.world.exit.z - P.z));
  S.tithe = S.need; S.stage = 'summon'; S.pressure = 0; G.world.set_exit_state('summon');
  G.viewId = G.weapons.primary; refresh_slots(); update_hud(true);
}

const DEATH_TIME = 0.5;
const can_revive = () => !G.endless && !G.diff.oneLife && !!G.checkpoint && G.checkpoint.index === G.levelIndex;
function die() {
  if (G.state !== 'playing') return;
  // a Daily Descent banks the moment it ends — one score per day, no defy, no retry of the same seed
  if (G.endless && G.mode === 'daily') record_run();
  G.state = 'dying'; G.deathT = DEATH_TIME; G.cine = 0; G.deathK = 0;
  G.run.deaths++; RISK.on_die(); CODEX.store();
  G.chain = 0; G.chainT = 0; G.chainTier = 0; G.overcharge = 0; G.hitstop = 0; G.slowmo = 0; G.ripCd = 0;
  clear_input();
  set_weapon_canvas(false);
  audio.play('player_die', 0.9, 1); audio.set_intensity(0);
  if (document.pointerLockElement) document.exitPointerLock();
  update_hud(true); update_lock_hint();
}

function show_dead() {
  G.state = 'dead'; G.deathK = 1;
  if (dom.deadSub) dom.deadSub.textContent = RISK.taunt();
  const dn = $('dead-note'); if (dn) dn.textContent = RISK.death_line();
  const E = G.endless;
  const show = (el, on) => { if (el) el.classList.toggle('hidden', !on); };
  if (E) {
    const waves = E.cleared || 0;
    const rank = endless_rank(waves);
    const daily = G.mode === 'daily';
    if (dom.deadKicker) dom.deadKicker.textContent = daily ? 'DAILY DESCENT · ' + date_key(E.seed) : 'ENDLESS · SEED ' + E.seed;
    if (dom.deadRank) { dom.deadRank.className = 'rank-badge r-' + rank.toLowerCase(); dom.deadRank.innerHTML = rank + '<small>' + waves + ' WAVE' + (waves === 1 ? '' : 'S') + ' CLEARED · ' + G.diff.label + '</small>'; }
    show(dom.deadRank, true);
    if (dom.deadStats) {
      dom.deadStats.innerHTML = stat_cards([
        ['SCORE', String(G.lv.score), '#ffd36a'],
        ['WAVES CLEARED', String(waves)],
        ['FAILED ON', 'WAVE ' + Math.max(1, E.wave)],
        ['BEST CHAIN', '×' + Math.max(G.lv.bestChain, G.chainBest || 0)],
        ['DEMONS SLAIN', String(G.lv.kills)],
        ['RIP KILLS', String(G.lv.rip)],
        ['TIME', fmt_time(G.lv.time)],
        ['PACTS', G.pacts.length ? String(G.pacts.length) : '—'],
      ]);
    }
    show(dom.deadStats, true);
    const prevBest = G.bestPrev;
    let info = '';
    if (daily) {
      info = 'DAILY ' + date_key(E.seed) + ' — ' + (G.lv.score) + ' pts · ' + share_line();
    } else {
      info = (prevBest ? (G.lv.score > prevBest.score ? 'NEW BEST — BEAT ' + prevBest.score : 'BEST ' + prevBest.score + ' · W' + prevBest.waves) : 'FIRST ENDLESS RUN RECORDED');
    }
    if (dom.deadInfo) dom.deadInfo.textContent = info;
    if (E.defyUsed || daily) record_run();
    const canDefy = !E.defyUsed && !daily;
    show(dom.btnDefy, canDefy);
    show(dom.btnCopy, true);
    if (dom.btnCopy) dom.btnCopy.textContent = 'COPY RESULT';
    if (dom.btnRetry) dom.btnRetry.textContent = daily ? 'RUN IT AGAIN (UNRANKED)' : 'NEW RUN';
    if (G.pactOfferBadges) G.pactOfferBadges = null;
  } else {
    if (dom.deadKicker) dom.deadKicker.textContent = 'VITALS FLATLINE';
    show(dom.deadRank, false); show(dom.deadStats, false); show(dom.btnDefy, false); show(dom.btnCopy, false);
    const said = BOSS.taunt(), deal = can_revive(), purse = G.run.score + G.lv.score;
    if (dom.deadInfo) dom.deadInfo.textContent = G.keeper ? G.keeper.title + ' HAS ' + Math.max(1, Math.round(G.keeper.hp / G.keeper.maxHp * 100)) + '% LEFT' : '';
    if (said && dom.deadSub) dom.deadSub.textContent = '“' + said.line + '” — ' + said.who;
    if (deal && dom.deadKicker) dom.deadKicker.textContent = 'IT OFFERS YOU A DEAL';
    if (dom.btnRetry) dom.btnRetry.textContent = G.diff.oneLife ? 'THE SOUL IS SPENT — NEW RUN' : deal ? 'REVIVE — PAY HALF YOUR SCORE (−' + Math.ceil(purse / 2) + ')' : 'RETRY SECTOR';
  }
  show_only('dead'); dom.hud.classList.add('hidden');
  dom.lockhint.classList.add('hidden');
  dom.fade.classList.remove('on');
}

function finish_level() {
  if (G.state !== 'playing' || G.endless) return;
  G.state = 'clearing';
  clear_input();
  set_weapon_canvas(false);
  RISK.on_clear(); CODEX.store();
  audio.play('level_clear', 0.95, 1); audio.set_intensity(0);
  if (document.pointerLockElement) document.exitPointerLock();
  update_lock_hint();
  G.run.kills += G.lv.kills; G.run.total += G.lv.total; G.run.time += G.lv.time;
  G.run.shots += G.lv.shots; G.run.hits += G.lv.hits;
  G.run.score += G.lv.score; G.run.rip += G.lv.rip;
  if (G.lv.bestChain > G.run.bestChain) G.run.bestChain = G.lv.bestChain;
  dom.fade.classList.add('on');
  setTimeout(() => {
    if (G.state !== 'clearing') return;
    dom.fade.classList.remove('on');
    if (G.levelIndex >= LEVELS.length - 1) show_victory(); else show_clear();
  }, 200);
}

function show_clear() {
  G.state = 'clear';
  dom.hud.classList.add('hidden');
  $('clear-code').textContent = G.level.code + ' · CLEARED';
  $('clear-title').textContent = 'SECTOR CLEARED';
  const acc = G.lv.shots ? Math.round(G.lv.hits / G.lv.shots * 100) : 0;
  const par = G.level.par || 5000;
  const ratio = G.lv.score / par;
  const rank = rank_for(ratio);
  $('clear-stats').innerHTML = stat_cards([
    ['SECTOR SCORE', String(G.lv.score), '#ffd36a'],
    ['PAR', String(par)],
    ['BEST CHAIN', '×' + G.lv.bestChain],
    ['RIP KILLS', String(G.lv.rip)],
    ['DEMONS SLAIN', G.lv.kills + '/' + G.lv.total],
    ['CLEAR TIME', fmt_time(G.lv.time)],
    ['ACCURACY', acc + '%'],
    G.lv.greed ? ['GREED PAID', '+' + G.lv.greed, '#7fffe0'] : ['DAMAGE TAKEN', Math.round(G.lv.damage)],
  ]);
  const cb = dom.clearRank;
  if (cb) { cb.textContent = rank; cb.className = 'rank-badge r-' + rank.toLowerCase(); cb.innerHTML = rank + '<small>' + G.diff.label + ' · ' + Math.round(ratio * 100) + '% OF PAR</small>'; }
  const best = load_bests()[G.diffKey];
  $('clear-title').textContent = G.lv.score > par ? 'SECTOR OBLITERATED' : 'SECTOR CLEARED';
  $('btn-descend').textContent = G.levelIndex + 1 >= LEVELS.length ? 'CLAIM THE RUN' : 'DESCEND DEEPER';
  void best;
  // one stop between sectors: the result goes on the pact screen, and one press later you are falling again
  G.tally = 'RANK ' + rank + ' · ' + G.lv.score + ' SCORE · ' + fmt_time(G.lv.time) + ' · BEST CHAIN ×' + G.lv.bestChain;
  if (PACTS.some((p) => !G.pacts.includes(p.id))) { next_level(); return; }
  show_only('clear');
  update_lock_hint();
}

function next_level() {
  if (G.state !== 'clear' || G.endless) return;
  const ni = G.levelIndex + 1;
  if (ni >= LEVELS.length) { show_victory(); return; }
  ensure_audio();
  // every keeper you put down is owed a pact
  if (G.pactFor !== ni + ':' + G.runSeed && PACTS.some((p) => !G.pacts.includes(p.id))) { G.pactFor = ni + ':' + G.runSeed; G.pactNext = () => { G.state = 'clear'; next_level(); }; offer_pact(); return; }
  // every other sector the house offers a wager on what is ahead
  if (ni % 2 === 0 && G.wagerFor !== ni + ':' + G.runSeed) {
    G.wagerFor = ni + ':' + G.runSeed; dom.pactKicker.textContent = 'BEFORE YOU DESCEND'; dom.pactTitle.textContent = 'A WAGER?'; dom.pactSub.textContent = 'Put your score on the table. Dying loses it too.';
    G.cardPick = (c) => { if (c.wager) RISK.take_wager(c.wager); G.state = 'clear'; next_level(); }; show_cards(RISK.wager_cards(ni)); return;
  }
  // the gate patches you up: limping through on 1 HP must not decide the next sector
  G.player.hp = Math.max(ENTRY.hp, G.player.hp);
  G.state = 'playing';
  clear_feed();
  show_only(null); dom.hud.classList.remove('hidden');
  dom.hurt.classList.remove('on'); dom.lavaflash.classList.remove('on'); dom.fade.classList.remove('on');
  load_level(ni); save_snapshot();
  G.player.graceT = 1.5;
  set_weapon_canvas(true);
  audio.set_intensity(1); audio.set_track(G.level.music);
  show_banner(G.level.code, G.level.name, INTROS[G.levelIndex] || G.level.intro);
  say(G.level.code + ' — ' + G.level.name + (G.level.theme && G.level.theme.name ? ' — ' + G.level.theme.name : ''), '', 4200);
  if (G.wager) say('WAGER ON THE TABLE: ' + G.wager.w.name + ' — ' + G.wager.stake + ' SCORE', 'warn', 6000);
  if (G.omen) say('OMEN: ' + G.omen.name + '. ' + G.omen.text, 'warn', 6500); else void 0;
  lastTs = 0; request_lock(); update_lock_hint();
}

function show_victory() {
  G.state = 'victory';
  dom.hud.classList.add('hidden'); set_weapon_canvas(false);
  dom.fade.classList.remove('on');
  const acc = G.run.shots ? Math.round(G.run.hits / G.run.shots * 100) : 0;
  const par = total_par();
  const ratio = G.run.score / par;
  const rank = rank_for(ratio);
  const prev = load_bests()[G.diffKey];
  const isBest = save_best(G.diffKey, G.run.score, rank);
  hall_add('campaign', { score: G.run.score, rank, diff: G.diffKey, date: new Date().toISOString().slice(0, 10) });
  let unlocked = false;
  if (G.diffKey !== 'nightmare' && !nightmare_unlocked()) {
    try { localStorage.setItem('hellgate_nightmare', '1'); unlocked = true; } catch (e) { /* ignore */ }
  }
  $('victory-stats').innerHTML = stat_cards([
    ['FINAL SCORE', String(G.run.score), '#ffd36a'],
    ['PAR', String(par)],
    ['BEST CHAIN', '×' + G.run.bestChain],
    ['RIP KILLS', String(G.run.rip)],
    ['HOSTILES SLAIN', G.run.kills + '/' + G.run.total],
    ['TOTAL TIME', fmt_time(G.run.time)],
    ['ACCURACY', acc + '%'],
    ['DEATHS', G.run.deaths],
  ]);
  const vr = dom.victoryRank;
  if (vr) { vr.textContent = rank; vr.className = 'rank-badge r-' + rank.toLowerCase(); vr.innerHTML = rank + '<small>' + G.diff.label + ' · ' + Math.round(ratio * 100) + '% OF PAR' + (isBest ? ' · NEW BEST' : '') + '</small>'; }
  if (dom.victoryBest) {
    let line = isBest ? 'NEW BEST ON ' + G.diff.label + (prev ? ' — BEAT ' + String(prev.score).padStart(6, '0') : '') : 'BEST ON ' + G.diff.label + ': ' + (prev ? String(prev.score).padStart(6, '0') + ' · RANK ' + prev.rank : '—');
    if (unlocked) line += '   ·   NIGHTMARE UNLOCKED';
    dom.victoryBest.textContent = line;
  }
  document.querySelector('.victory-sub').textContent = ENDING;
  show_only('victory');
  update_lock_hint();
}

function update_title(dt) {
  const P = G.player, t = G.time;
  const yaw = P.yaw + Math.sin(t * 0.16) * 0.3;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  camera.position.set(P.x + Math.cos(yaw) * 0.15, PLAYER.eye + 0.24 + Math.sin(t * 0.5) * 0.035, P.z - Math.sin(yaw) * 0.15);
  camera.rotation.x = Math.sin(t * 0.23) * 0.026;
  camera.rotation.y = yaw;
  camera.rotation.z = Math.sin(t * 0.17) * 0.012;
  playerLight.position.set(P.x + fx * 0.7, PLAYER.eye + 0.3, P.z + fz * 0.7);
  playerLight.intensity = 12 * (1 + Math.sin(t * 17) * 0.05);
  for (const e of G.enemies) update_enemy_visual(e, dt);
  update_pickups(dt, false);
  update_hit_marker(dt);
}

const DESCEND_HOLD = 0.45;
function update_exit(dt) {
  if (G.endless) return; // the gate is campaign-only; Endless never opens it
  const P = G.player, w = G.world, ex = w.exit;
  const S = G.sector, d = Math.hypot(P.x - ex.x, P.z - ex.z);
  if (S.stage === 'summon') {
    if (!BOSS.in_rect(G.level.arena, P.x, P.z)) S.door = { x: P.x, z: P.z };
    // two paces inside, feet near the floor: the doors close behind you
    if (BOSS.in_rect(G.level.arena, P.x, P.z, 1.5)) {
      G.checkpoint = { tries: (G.checkpoint && G.checkpoint.index === G.levelIndex && G.checkpoint.tries) || 0, index: G.levelIndex, door: S.door || { x: P.x, z: P.z }, hp: P.hp, armor: P.armor, weapons: { owned: { ...G.weapons.owned }, mods: { ...G.weapons.mods }, primary: G.weapons.primary, secondary: G.weapons.secondary }, ammo: { ...G.ammo }, lv: { ...G.lv } };
      BOSS.start_fight();
    }
    return;
  }
  if (S.stage === 'fight') return;
  // descending is a decision: stand in the open gate for a moment. Step out and it lets go.
  const on = S.open && d < 1.95 && P.y < 1;
  const was = G.exitHold || 0; G.exitHold = clamp(was + (on ? dt : -dt * 2.5), 0, DESCEND_HOLD);
  if (on && was === 0) audio.play('exit_unlock', 0.5, 1.3);
  if (on) {
    const k = G.exitHold / DESCEND_HOLD, a = G.time * 9;
    for (const o of [0, Math.PI]) vfx.add.spawn(ex.x + Math.cos(a + o) * 1.9 * (1 - k * 0.6), 0.2 + k * 2.6, ex.z + Math.sin(a + o) * 1.9 * (1 - k * 0.6), 0, 1.5, 0, 0.5, 0.35, 1, 0.55, 0.26, 0.04, 0, 1, 0, 1);
    G.shake = Math.max(G.shake, k * 0.18);
    if (G.exitHold >= DESCEND_HOLD) { finish_level(); return; }
  }
  if (d < 1.95 && !S.open) {
    if (G.exitMsgT <= 0) {
      G.exitMsgT = 1.7;
      const owed = Math.max(0, (G.sector ? G.sector.need - G.sector.tithe : 0));
      audio.play('exit_locked', 0.65, 1);
      say('THE GATE IS SEALED — ' + owed + ' TITHE STILL OWED', 'warn', 2700);
    }
  }
}

// ------------------------------------------------------------------ simulation tick
function update(dt) {
  if (G.state === 'paused') return;
  G.time += dt;
  if (G.state === 'title') {
    update_title(dt);
    if (G.world) { G.world.beat = audio.pulse(); G.world.update(dt, G.time); }
    return;
  }
  if (G.state === 'playing') {
    G.lv.time += dt; G.levelTime += dt;
    update_flow(dt);
    update_sector(dt);
    update_endless(dt);
    if (has_pact('leech')) G.leechBudget = Math.min(3, (G.leechBudget || 0) + dt * 3); else G.leechBudget = 0;
    update_player(dt);
    if (G.state === 'playing') {
      update_props(dt);
      DIRECTOR.update(dt);
      for (const e of G.enemies) burn_enemy_lava(e, dt);
      for (const e of G.enemies) update_enemy_ai(e, dt);
      update_pickups(dt, true);
      update_projectiles(dt);
      for (const e of G.enemies) update_burn(e, dt);
      G.vampBudget = Math.min(3, (G.vampBudget ?? 3) + dt * 3);
      if (G.state === 'playing') { update_waves(dt); update_ghosts(dt); update_mood(dt); }
      if (G.state === 'playing') BOSS.tick(dt);
      if (G.state === 'playing') RISK.update(dt);
      if (G.state === 'playing') update_pads(dt);
      if (G.state === 'playing') update_exit(dt);
      for (const e of G.enemies) update_enemy_visual(e, dt);
      sweep_dead();
    }
  } else if (G.state === 'dying') {
    G.deathT -= dt;
    G.deathK = clamp(1 - G.deathT / DEATH_TIME, 0, 1);
    update_camera(dt);
    for (const e of G.enemies) update_enemy_visual(e, dt);
    if (G.deathT <= 0) show_dead();
  } else {
    // clearing / dead / clear / victory: let corpses & dying demons finish settling
    for (const e of G.enemies) if (!e.alive) update_enemy_visual(e, dt);
  }

  if (G.state !== 'dead') { update_explosions(dt); beams.update(dt); particles.update(dt); ribs.update(dt, camera.position); }
  if (G.world) { G.world.beat = audio.pulse(); G.world.update(dt, G.time); }
  update_hit_marker(dt);
  if (G.state === 'playing' || G.state === 'paused' || G.state === 'dying') update_hud();
}

// lava is a weapon: demons that stand in it burn, panic, and pay out when they die in it
function burn_enemy_lava(e, dt) {
  if (!e.alive || e.gk) return;
  const c = G.world.cell_of(e.x, e.z);
  if (!G.world.is_lava_cell(c.cx, c.cz)) { e.lavaFxT = 0; return; }
  e.hp -= 30 * dt;
  e.lavaT = (e.lavaT || 0) + dt;
  if (e.lavaT > 0.22) {
    e.lavaT = 0;
    particles.burst(e.x, 0.4, e.z, 4, { speed: 2.4, life: 0.4, up: 2.6, gravity: 4, cols: [[1, 0.55, 0.16], [1, 0.28, 0.06]] });
  }
  if (e.hp <= 0) kill_enemy(e, 0, 0, { type: 'lava' });
}

// ------------------------------------------------------------------ input
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight, false); post.resize();
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  vfx.set_viewport(window.innerHeight, camera.fov);
  weaponRect = null;
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

// one-shot actions, shared by keys and mouse buttons
function press_action(code) {
  if (bind_is('jump', code)) do_jump();
  else if (bind_is('dash', code)) do_dash();
  else if (bind_is('rip', code)) try_rip();
  else if (bind_is('w1', code)) select_primary('ripper');
  else if (bind_is('w2', code)) select_primary('scattergun');
  else if (bind_is('w3', code)) select_primary('vulcan');
  else if (bind_is('w5', code)) select_primary('pyre');
  else if (bind_is('w4', code)) select_primary('railgun');
  else if (bind_is('cycle', code)) cycle_secondary(1);
  else if (bind_is('swap', code)) take_gun();
}
let ignoreBindClick = 0;
// while a row is listening, the next key or mouse button is the binding and nothing else sees it
document.addEventListener('mousedown', (e) => {
  if (!rebindAction) return;
  e.preventDefault(); e.stopImmediatePropagation();
  ignoreBindClick = performance.now() + 400;
  set_bind(rebindAction, 'Mouse' + e.button);
}, true);
document.addEventListener('click', (e) => {
  if (performance.now() < ignoreBindClick) { ignoreBindClick = 0; e.preventDefault(); e.stopImmediatePropagation(); return; }
  const t = e.target;
  if (!t || !t.closest) return;
  const key = t.closest('.bind-key');
  if (key) { rebindAction = key.dataset.bind; key.blur(); sync_bind_ui(); }
  else if (t.closest('.btn-bind-reset')) reset_binds();
}, true);

document.addEventListener('mousedown', (e) => {
  const t = e.target;
  if (t && t.closest && t.closest('button, input, label, .screen')) return;
  if (G.state !== 'playing') return;
  if (e.button !== 0) e.preventDefault();
  else if (!pointerLocked && !NO_LOCK) request_lock();
  const code = 'Mouse' + e.button;
  mouseButtons.add(code);
  press_action(code);
});
document.addEventListener('mouseup', (e) => {
  mouseButtons.delete('Mouse' + e.button);
});
document.addEventListener('mousemove', (e) => {
  if (G.state !== 'playing') return;
  if (!pointerLocked && !NO_LOCK) return;
  const mx = e.movementX || 0, my = e.movementY || 0;
  if (!mx && !my) return;
  const sens = 0.00215 * G.settings.sens;
  const P = G.player;
  const inv = G.settings.invert ? -1 : 1;
  P.yaw -= mx * sens;
  P.pitch = clamp(P.pitch - my * sens * inv, -1.28, 1.28);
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
  if (rebindAction) {
    e.preventDefault();
    if (e.repeat) return;
    if (code === 'Escape') { rebindAction = null; sync_bind_ui(); } else set_bind(rebindAction, code);
    return;
  }
  if (code === 'Escape') {
    if (G.state === 'playing') { e.preventDefault(); pause_game(); }
    else if (G.state === 'paused') { e.preventDefault(); resume_game(); }
    return;
  }
  // anytime keys: Enter plays from the title, restarts on death, descends on clear
  if (code === 'Enter' || code === 'NumpadEnter') {
    if (G.state === 'title') { e.preventDefault(); ensure_audio(); start_run(); return; }
    if (G.state === 'dead') { e.preventDefault(); retry_flow(); return; }
    if (G.state === 'clear') { e.preventDefault(); next_level(); return; }
    if (G.state === 'victory') { e.preventDefault(); start_run(); return; }
    if (G.state === 'pact') { e.preventDefault(); return; }
  }
  if (G.state === 'dead' && code === 'KeyR') { e.preventDefault(); retry_flow(); return; }
  if (G.state === 'pact') {
    if (code === 'Digit1' || code === 'Numpad1') choose_pact(0);
    else if (code === 'Digit2' || code === 'Numpad2') choose_pact(1);
    else if (code === 'Digit3' || code === 'Numpad3') choose_pact(2);
    return;
  }
  if (bind_is('codex', code) && !e.repeat) {
    if (G.state === 'playing') { pause_game(); CODEX.open(); } else if (G.state === 'title' || G.state === 'paused' || G.state === 'dead') CODEX.open();
    return;
  }
  if (bind_is('mute', code)) {
    if (!e.repeat) {
      G.muted = !G.muted;
      ensure_audio();
      audio.set_muted(G.muted);
      if (G.state === 'playing') say(G.muted ? 'AUDIO MUTED' : 'AUDIO ON', '', 1500);
    }
    return;
  }
  if (G.state !== 'playing') return;
  if (code === 'Space' || code === 'Tab' || code.startsWith('Arrow') || code.startsWith('Alt')) e.preventDefault();
  if (e.repeat) { keys.add(code); return; }
  keys.add(code);
  press_action(code);
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); });
window.addEventListener('blur', () => {
  clear_input();
  if (G.state === 'playing' && pointerLocked && !NO_LOCK) pause_game();
});

document.addEventListener('pointerlockchange', () => {
  const was = pointerLocked;
  pointerLocked = document.pointerLockElement === canvas;
  if (pointerLocked) {
    hadLock = true;
    mouseButtons.clear();
  } else if (was) {
    clear_input();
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
  for (const id of ['set-shake', 'set-shake-2']) { const el = $(id); if (el) el.value = s.shake; }
  for (const id of ['out-shake', 'out-shake-2']) { const el = $(id); if (el) el.textContent = Math.round(s.shake * 100) + '%'; }
  for (const id of ['set-fov', 'set-fov-2']) { const el = $(id); if (el) el.value = s.fov; }
  for (const id of ['out-fov', 'out-fov-2']) { const el = $(id); if (el) el.textContent = Math.round(s.fov); }
  const inv = $('set-invert'); if (inv) inv.checked = !!s.invert;
  for (const k of ['nums', 'glow']) for (const id of ['set-' + k, 'set-' + k + '-2']) { const el = $(id); if (el) el.checked = !!s[k]; }
}
function apply_setting(kind, value) {
  const v = parseFloat(value);
  if (kind === 'invert') {
    G.settings.invert = value ? 1 : 0;
    try { localStorage.setItem('hellgate_invert', G.settings.invert ? '1' : '0'); } catch (e) { /* ignore */ }
    sync_settings_ui();
    return;
  }
  if (Number.isNaN(v)) return;
  if (kind === 'sens') G.settings.sens = v;
  else if (kind === 'shake') G.settings.shake = clamp(v, 0, 1.5);
  else if (kind === 'fov') G.settings.fov = clamp(v, 65, 110);
  else if (kind === 'nums' || kind === 'glow') G.settings[kind] = v ? 1 : 0;
  else if (kind === 'music') { G.settings.music = v; audio.set_music_volume(v); }
  else if (kind === 'sfx') { G.settings.sfx = v; audio.set_sfx_volume(v); }
  try { localStorage.setItem('hellgate_' + kind, String(v)); } catch (e) { /* private mode etc */ }
  sync_settings_ui();
}
for (const [kind, ids] of [['sens', ['set-sens', 'set-sens-2']], ['music', ['set-music', 'set-music-2']], ['sfx', ['set-sfx', 'set-sfx-2']], ['shake', ['set-shake', 'set-shake-2']], ['fov', ['set-fov', 'set-fov-2']]]) {
  for (const id of ids) {
    const el = $(id);
    if (el) el.addEventListener('input', () => apply_setting(kind, el.value));
  }
}
{
  const inv = $('set-invert');
  if (inv) inv.addEventListener('change', () => apply_setting('invert', inv.checked));
  for (const k of ['nums', 'glow']) for (const id of ['set-' + k, 'set-' + k + '-2']) { const el = $(id); if (el) el.addEventListener('change', () => apply_setting(k, el.checked ? 1 : 0)); }
}
try {
  for (const kind of ['sens', 'music', 'sfx', 'shake', 'fov', 'nums', 'glow']) {
    const raw = localStorage.getItem('hellgate_' + kind);
    if (raw !== null && !Number.isNaN(parseFloat(raw))) G.settings[kind] = parseFloat(raw);
  }
  G.settings.invert = localStorage.getItem('hellgate_invert') === '1' ? 1 : 0;
} catch (e) { /* ignore */ }
G.settings.sens = clamp(G.settings.sens, 0.3, 2.5);
G.settings.dead = clamp(G.settings.dead, 0.05, 0.35);
G.settings.shake = clamp(G.settings.shake, 0, 1.5);
G.settings.fov = clamp(G.settings.fov, 65, 110);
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
function retry_flow() {
  if (G.endless) {
    ensure_audio();
    record_run();
    start_run();
  } else if (G.diff.oneLife) start_run();
  else if (can_revive()) retry_at_gate();
  else restart_level_flow('BACK ON YOUR FEET — THEY HEARD YOU LAND', false);
}
on_button('btn-start', () => start_run(), true);
for (const id of ['btn-codex', 'btn-codex-2', 'btn-codex-3']) on_button(id, () => CODEX.open());
for (const id of ['btn-pad', 'btn-pad-2']) on_button(id, () => PAD.open());
on_button('btn-hall', () => { render_hall(); dom.hallPanel.classList.toggle('hidden'); });
on_button('btn-hall-wipe', () => { save_hall({}); render_hall(); });
on_button('btn-defy', () => defy_gate(), true);
on_button('btn-copy', () => copy_result());
on_button('btn-controls', () => $('menu-controls').classList.toggle('hidden'));
on_button('btn-resume', () => resume_game(), true);
on_button('btn-restart', () => {
  if (G.endless || G.diff.oneLife) retry_flow();
  else G.checkpoint = null, restart_level_flow('SECTOR RESTARTED — THEY HEARD YOU LAND');
});
on_button('btn-pause-settings', () => $('pause-settings').classList.toggle('hidden'));
on_button('btn-quit', () => { if (G.endless && G.lv.score > 0) record_run(); enter_title(); });
on_button('btn-descend', () => next_level(), true);
on_button('btn-retry', () => retry_flow(), true);
on_button('btn-dead-quit', () => { record_run(); enter_title(); });
on_button('btn-again', () => start_run(), true);
on_button('btn-victory-title', () => enter_title());

// ------------------------------------------------------------------ gamepad (polled every frame)
function poll_gamepad(rdt) { PAD.poll(rdt); }
function cycle_primary(dir) {
  const owned = PRIMARY_ORDER.filter((id) => G.weapons.owned[id]);
  if (owned.length < 2) return;
  const i = owned.indexOf(G.weapons.primary);
  select_primary(owned[(i + dir + owned.length) % owned.length]);
}

// ------------------------------------------------------------------ screen-space feedback: flash + where-did-that-come-from arcs
let flashShown = -1, hurtDirNext = 0;
const hurtDirs = dom.hurtdirs.map((el) => ({ el, x: 0, z: 0, t: 0 }));
function show_hurt_dir(x, z) {
  if (!hurtDirs.length) return;
  const h = hurtDirs[hurtDirNext++ % hurtDirs.length];
  h.x = x; h.z = z; h.t = 0.9;
}
function update_screen_fx(rdt) {
  // capped low on purpose: a punch, not a strobe
  if (G.flashT > 0) G.flashT = Math.max(0, G.flashT - rdt);
  const f = Math.round(Math.min(0.2, G.flashT * 1.6) * 100) / 100;
  if (f !== flashShown) { flashShown = f; dom.screenflash.style.opacity = f; }
  const P = G.player;
  for (const h of hurtDirs) {
    if (h.t <= 0) continue;
    h.t = G.state === 'playing' ? Math.max(0, h.t - rdt) : 0;
    const dx = h.x - P.x, dz = h.z - P.z;
    const fwd = -Math.sin(P.yaw) * dx - Math.cos(P.yaw) * dz, right = Math.cos(P.yaw) * dx - Math.sin(P.yaw) * dz;
    h.el.style.opacity = Math.min(1, h.t * 1.8).toFixed(2);
    h.el.style.transform = 'rotate(' + Math.atan2(right, fwd).toFixed(3) + 'rad)';
  }
}

function draw_scene() {
  const P = G.player, hurt = G.state === 'playing' ? clamp(G.hurtT * 1.6, 0, 1) : 0;
  post.render(scene, camera, { on: G.settings.glow > 0, hurt, dash: P.dashT > 0 ? 1 : 0, oc: G.overcharge > 0 ? 1 : 0, t: G.rt });
}

// ------------------------------------------------------------------ main loop
function frame(ts) {
  requestAnimationFrame(frame);
  let rdt = 0;
  if (lastTs) rdt = Math.min(0.05, Math.max(0.0001, (ts - lastTs) / 1000));
  lastTs = ts;
  G.rt += rdt;
  if (rdt > 0) poll_gamepad(rdt);
  if (rdt > 0) {
    update_popups(rdt); update_dmg_numbers(rdt); holes.update(rdt);
    dom.wayRing.classList.toggle('on', G.state === 'playing' && G.exitHold > 0); if (G.exitHold > 0) dom.wayRing.style.setProperty('--k', G.exitHold / DESCEND_HOLD);
    if (G.world) vfx.update(rdt, (G.state === 'playing' || G.state === 'title' || G.state === 'dying') ? { x: camera.position.x, z: camera.position.z, wallH: G.world.ceil_at(camera.position.x, camera.position.z) } : null);
    // hitstop freezes the sim for a few frames; slowmo (RIP executions) runs it at 0.3x
    let dt = rdt;
    if (G.state === 'playing') {
      if (G.slowmo > 0) { G.slowmo -= rdt; dt *= (G.slowmo > 0 ? 0.3 : 1); }
      if (G.hitstop > 0) { G.hitstop -= rdt; dt = 0; }
    }
    if (G.overcharge > 0 && G.state === 'playing' && Math.random() < rdt * 26) {
      const a = rand(0, TAU), r = rand(0.25, 0.9);
      particles.spawn(G.player.x + Math.cos(a) * r, rand(0.1, 1.9), G.player.z + Math.sin(a) * r, rand(-0.5, 0.5), rand(0.8, 2), rand(-0.5, 0.5), 0.3, 1, 0.72, 0.2, 0, 1.5);
    }
    if (dt > 0) update(dt);
    else if (G.state === 'playing') update_camera(rdt); // hitstop freezes the world, never the player's aim
    update_screen_fx(rdt);
    if (G.state === 'playing') update_crosshair(rdt);
  }
  if (G.state === 'playing') { update_hud(); draw_weapon(); }
  draw_scene();
  if (perfEl) update_perf(performance.now() - ts);
}
// ?perf=1: frame rate, worst gap between frames, script time, draw calls, live demons
const perfEl = QS.has('perf') ? document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'perf' })) : null;
const perf = { n: 0, t: 0, worst: 0, js: 0, last: 0 };
function update_perf(js) {
  const now = performance.now();
  if (perf.last) perf.worst = Math.max(perf.worst, now - perf.last);
  perf.last = now; perf.n++; perf.js += js;
  if (now - perf.t < 500) return;
  perfEl.textContent = Math.round(perf.n * 1000 / (now - perf.t)) + ' fps  worst ' + perf.worst.toFixed(0) + ' ms\njs ' + (perf.js / perf.n).toFixed(1) + ' ms  draws ' + ((G.settings.glow && post.calls) || renderer.info.render.calls) + '  demons ' + alive_count();
  perf.n = 0; perf.t = now; perf.worst = 0; perf.js = 0;
}

const BOSS = create_bosses({ AMMO_CRATE, ribs, arc, gun_of, dist_to_player,
  G, vfx, particles, beams, audio, textures, fxGroup, dom, PLAYER, spawn_enemy, spawn_fireball, spawn_shockwave, spawn_explosion, spawn_summon, damage_player, kill_enemy, enemy_standable,
  begin_leap, update_leap, update_enemy_ground, set_enemy_frame, sfx_at, boss_roar, say, popup_world, toss_near, clear_shots, gate_open, whisper, show_banner, popup_screen, leave_ghost,
});

const DIRECTOR = create_director({ G, vfx, audio, particles, group: entityGroup, spawn_enemy, alert_enemy, enemy_standable, voice, say, popup_screen, reward: trap_reward, boss: () => BOSS });

const RISK = create_risk({ G, vfx, ribs, audio, textures, group: entityGroup, popup_screen, popup_world, say, drop_gun, spawn_enemy, alert_enemy, enemy_standable, damage_player, bind_label, AMMO_CAP, hud: () => update_hud(true), sealed: () => BOSS.sealed, hurt_flash: () => { G.hurtT = 0.4; dom.hurt.classList.add('on'); } });

const BREED_TEXT = {
  marksman: 'Keeps his distance and takes his time. When the blue one stands still, dash.', scrapper: 'Runs at you firing from the hip.', triad: 'Throws three at once, fanned. Stand between them.', mortar: 'Lobs acid over cover. It leaves a pool.',
  leaper: 'Jumps the whole room and lands on you with a shockwave.', cinder: 'Already burning. Explodes when it dies, so let it die near its friends.', tempest: 'Fires a ring in every direction.',
};
const CODEX = create_codex({ G, WEAPONS, ENEMY_DEFS, BREEDS, BREED_TEXT, OMENS, PACTS, BOSS, AMMO_CAP, enemyArt, weaponArt, pickupArt, riskArt: RISK.art, audio, bind_label, ensure_audio });
const PAD = create_pad({
  G, audio, codex: CODEX, sync_labels: () => sync_bind_ui(), pause: pause_game, resume: resume_game, choose: choose_pact, kick: () => gun_of(G.viewId).kick || 0.01,
  confirm: () => { ensure_audio(); if (G.state === 'title' || G.state === 'victory') start_run(); else if (G.state === 'dead') retry_flow(); else if (G.state === 'clear') next_level(); },
  act: { dash: do_dash, rip: try_rip, jump: do_jump, swap: take_gun, next: cycle_primary, cycle: () => cycle_secondary(1) },
});

// ------------------------------------------------------------------ debug hook (handy for tests & tinkering)
window.__game = {
  G, keys, FEEL, set_bind, reset_binds, bind_down, move_input, mouseButtons, audio, camera, scene, renderer, LEVELS, WEAPONS, ENEMY_DEFS, AMMO_CAP,
  start_run, enter_title, pause_game, resume_game, next_level, restart_level_flow, finish_level, show_victory, show_clear, show_dead, die,
  load_level, equip_weapon, select_primary, cycle_secondary, try_fire, do_jump, do_dash, damage_player, damage_enemy, kill_enemy, alert_enemy, alert_noise, draw_weapon,
  spawn_pickup, spawn_explosion, explode_at, update_camera, pickup_apply, save_snapshot,
  try_rip, find_rip_target, add_tithe, spawn_enemy, spawn_barrel, spawn_vent, damage_barrel, kill_barrel, kill_vent, set_diff, sync_diff_ui,
  DIFFS, RIP, CHAIN_WINDOW, update_sector, update_props, DIRECTOR, show_popups: update_popups,
  ENDLESS, PACTS, set_mode, sync_mode_ui, begin_wave, update_endless, offer_pact, choose_pact, defy_gate, record_run, retry_flow, copy_result, hall_add, load_hall, load_daily, share_line, vfx, poll_gamepad,
  place_enemy(e, x, z) { e.x = x; e.z = z; if (e.glow) e.glow.position.set(x, e.glow.position.y, z); },
  set_mouse(l, r) { for (const [b, on] of [['Mouse0', l], ['Mouse2', r]]) { if (on) mouseButtons.add(b); else mouseButtons.delete(b); } },
  set_key(code, down) { if (down) keys.add(code); else keys.delete(code); },
  set_look(yaw, pitch) { G.player.yaw = yaw; if (pitch !== undefined) G.player.pitch = pitch; },
  teleport(x, z) { G.player.x = x; G.player.z = z; G.player.y = G.world.floor_at(x, z); G.player.stepOff = 0; G.player.vx = 0; G.player.vz = 0; G.player.vy = 0; },
  fire_now(which) { update_camera(1 / 60); if (which === 'secondary') G.secCd = 0; else G.weaponCd = 0; G.switchT = 1; if (which === 'secondary') set_view(G.weapons.secondary, 0.72, 1); else if (G.viewId !== G.weapons.primary) set_view(G.weapons.primary, 0, 1); return try_fire(which); },
  get pointerLocked() { return pointerLocked; },
  get weaponCanvas() { return weaponCanvas; },
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); if (G.state === 'playing') draw_weapon(); },
  render() { draw_scene(); }, BOSS, RISK, CODEX, PAD, SINS, OMENS, BREEDS, gun_of, roll_mod, claim_gun, drop_gun, take_gun, gate_open, retry_at_gate, post, holes, update_dmg_numbers, sync_objective, next_pact: () => choose_pact(0),
  get overlay() { return { menu: !dom.menu.classList.contains('hidden'), pause: !dom.pause.classList.contains('hidden'), clear: !dom.clear.classList.contains('hidden'), dead: !dom.dead.classList.contains('hidden'), victory: !dom.victory.classList.contains('hidden'), hud: !dom.hud.classList.contains('hidden'), lockHint: !dom.lockhint.classList.contains('hidden') }; },
};

// ------------------------------------------------------------------ boot
G.dailySeed = date_seed();
{
  const dq = QS.get('daily');
  if (dq && /^\d{8}$/.test(dq)) G.dailySeed = parseInt(dq, 10);
  const mq = QS.get('mode');
  if (mq === 'endless' || mq === 'daily' || mq === 'campaign') G.modePick = mq;
  if (dq) G.modePick = 'daily';
}
G.binds = load_binds();
sync_settings_ui();
sync_bind_ui();
sync_mode_ui();
enter_title();
requestAnimationFrame(frame);

