// Everything that tempts you: sins, altars, wagers, greed after the gate opens, the thing that comes for the greedy,
// and what you leave behind when you die.
import * as THREE from 'three';
import { mulberry32, hash_str } from './rng.js';
import { build_risk_art } from './sprites.js';

const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), pick = (a) => a[Math.floor(Math.random() * a.length)];

export const SINS = {
  hunted: { name: 'HUNTED', pay: 0.25, text: 'The Collector starts looking for you after a minute. It cannot be killed.' },
  famine: { name: 'FAMINE', pay: 0.2, text: 'Pickups are worth half.' },
  brittle: { name: 'BRITTLE', pay: 0.3, text: 'Everything hurts half again as much.' },
  risen: { name: 'RISEN', pay: 0.2, text: 'One demon in four gets back up.' },
  bleeding: { name: 'BLEEDING', pay: 0.3, text: 'You bleed all the time. Killing is the only bandage.' },
  blind: { name: 'BLINDFOLD', pay: 0.2, text: 'No crosshair, no vitals, no waypoint.' },
  swarm: { name: 'SWARM', pay: 0.25, text: 'A third more demons in every sector.' },
};
export const ALTARS = {
  gun: { name: 'ALTAR OF IRON', cost: 35, text: 'Bleed for a gun with real traits' },
  fury: { name: 'ALTAR OF FURY', cost: 25, text: 'Bleed for ten seconds of OVERCHARGE' },
  bones: { name: 'THE BONES', cost: 0, text: 'Roll once. Riches, or company' },
  curse: { name: 'ALTAR OF PRIDE', cost: 0, text: 'Score +35% in this sector. Every hit on you +30%' },
};
export const WAGERS = [
  { id: 'skin', name: 'THIN SKIN', text: 'Take less than 110 damage before the gate opens.', fail: (c) => c.lv.damage >= 110, show: (c) => Math.max(0, 110 - Math.round(c.lv.damage)) + ' LEFT' },
  { id: 'glass', name: 'HOURGLASS', text: (i) => 'Open the gate in ' + fmt(210 + i * 25) + '.', fail: (c) => c.lv.time > 210 + c.i * 25, show: (c) => fmt(210 + c.i * 25 - c.lv.time) },
  { id: 'butcher', name: 'THE BUTCHER', text: 'RIP ten demons before the gate opens.', fail: () => false, win: (c) => c.lv.rip >= 10, show: (c) => Math.min(10, c.lv.rip) + '/10 RIPS' },
  { id: 'fast', name: 'THE FAST', text: 'Touch no medkit until the gate opens.', fail: (c) => c.lv.healed, show: () => 'NO MEDKITS' },
  { id: 'hand', name: 'ONE HAND', text: 'Never fire your secondary until the gate opens.', fail: (c) => c.lv.usedSec, show: () => 'PRIMARY ONLY' },
];
const fmt = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const TAUNTS = {
  tyrant: ['Kneel. You were nearly warm enough to eat.', 'It wiped you off its boot.'], warden: ['It has already picked your plot.', 'Your ribs will look fine on its wall.'],
  matron: ['Her children say thank you.', 'You will be a good nest.'], judge: ['GUILTY.', 'The sentence was carried out before you sat down.'], seraph: ['It did not blink. You did.', 'It had not noticed you were there.'],
  collector: ['You stayed for the gold.', 'Greed has long arms.'],
  any: ['The gate is still hungry.', 'Your blood joins the foundry floor.', 'Something on the other side just smiled.', 'You had that. You really did.', 'It was the small one, too.', 'You looked at your health. Then you looked away.', 'A brave plan. A short plan.', 'The imps are telling this one for years.', 'Next time, dash.', 'You reloaded in a game with no reloading.'],
};

export function create_risk(api) {
  const { G, vfx, ribs, audio, textures, group, popup_screen, popup_world, say } = api;
  const art = build_risk_art(), $ = (id) => document.getElementById(id);
  let altars = [], stalker = null, remnant = null, rising = [], shown = '';
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
  G.sins = load('hellgate_sins', []).filter((s) => SINS[s]);
  const sin = (id) => G.mode !== 'daily' && G.sins.includes(id);
  const pay = () => G.sins.reduce((s, k) => s + SINS[k].pay, 0);

  // the difficulty as played: the mode plus whatever sins were taken on
  function make_diff(base) {
    const d = { ...base }; if (G.modePick === 'daily') return d;
    if (G.sins.includes('famine')) d.give *= 0.5; if (G.sins.includes('brittle')) d.dmg *= 1.5; if (G.sins.includes('risen')) d.rise = Math.max(d.rise || 0, 0.25);
    d.score = +(d.score * (1 + pay())).toFixed(2); return d;
  }
  function toggle_sin(id) { G.sins = G.sins.includes(id) ? G.sins.filter((s) => s !== id) : [...G.sins, id]; save('hellgate_sins', G.sins); }

  function sprite(tex, w, h, x, y, z, order = 2) {
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.05, depthWrite: false }), s = new THREE.Sprite(mat); s.scale.set(w, h, 1); s.position.set(x, y, z); s.renderOrder = order; group.add(s); return s;
  }
  function glow(hex, w, h, x, y, z, o = 0.5) { const mat = new THREE.SpriteMaterial({ map: textures.glow.white, color: hex, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }), s = new THREE.Sprite(mat); s.scale.set(w, h, 1); s.position.set(x, y, z); s.renderOrder = 1; group.add(s); return s; }

  // ---- per sector
  function setup(index) {
    altars = []; stalker = null; remnant = null; rising = []; shown = '';
    G.flaw = 0; G.greed = 0; G.pride = false; G.greedT = 0;
    if (G.mode !== 'campaign' || G.state === 'title') return;
    const rnd = mulberry32(hash_str((G.runSeed || 1) + ':altar' + index)), W = G.world, L = G.level, kinds = Object.keys(ALTARS);
    for (let k = 0, n = index < 2 ? 1 : 2; k < 90 && n > 0; k++) {
      const r = L.rooms && L.rooms[Math.floor(rnd() * L.rooms.length)]; if (!r) break;
      const cx = r.x + 1 + Math.floor(rnd() * Math.max(1, r.w - 2)), cz = r.z + 1 + Math.floor(rnd() * Math.max(1, r.h - 2)), a = L.arena, row = L.rows[cz];
      if (!row || row[cx] !== '.' || (a && cx >= a.x - 1 && cx <= a.x + a.w && cz >= a.z - 1 && cz <= a.z + a.h)) continue;
      const c = W.cell_center(cx, cz); if (W.floor_at(c.x, c.z) > 0 || Math.hypot(c.x - W.spawn.x, c.z - W.spawn.z) < 10 || altars.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < 12)) continue;
      const kind = kinds.splice(Math.floor(rnd() * kinds.length), 1)[0], hex = { gun: 0xff8a3a, fury: 0xff2a1a, bones: 0xfff0b0, curse: 0xb060ff }[kind];
      altars.push({ kind, x: c.x, z: c.z, hex, used: false, sp: sprite(art.altar[kind], 2.6, 2.6, c.x, 1.3, c.z), gl: glow(hex, 4.4, 4, c.x, 1.7, c.z) }); n--;
    }
    // one gun in this sector may have teeth
    if (index >= 1 && rnd() < 0.45) for (let k = 0; k < 40; k++) {
      const r = L.rooms[Math.floor(rnd() * L.rooms.length)], cx = r.x + Math.floor(rnd() * r.w), cz = r.z + Math.floor(rnd() * r.h), row = L.rows[cz]; if (!row || row[cx] !== '.') continue;
      const c = W.cell_center(cx, cz); if (Math.hypot(c.x - W.spawn.x, c.z - W.spawn.z) < 14) continue;
      const p = api.drop_gun(c.x, c.z, 0.9); if (p) { p.mimic = true; break; }
    }
    if (G.remnant && G.remnant.index === index && G.remnant.seed === G.runSeed) { const q = G.remnant; remnant = { ...q, sp: sprite(art.remnant, 1.7, 2.1, q.x, q.y + 1.1, q.z), gl: glow(0x7fffe0, 3.4, 5.5, q.x, q.y + 1.6, q.z) }; say('YOUR REMNANT IS STILL WHERE YOU FELL — ' + q.score + ' SCORE', 'good', 5200); }
    if (sin('swarm')) for (const e of [...G.enemies]) if (!e.def.boss && Math.random() < 0.34) { const a = rand(0, TAU), x = e.x + Math.cos(a) * 1.8, z = e.z + Math.sin(a) * 1.8; if (api.enemy_standable(x, z, e.def.radius)) api.spawn_enemy(e.type, x, z, { hpMul: 0.9 }).noTithe = true; }
  }

  // ---- altars
  const near = (x, z, d) => Math.hypot(G.player.x - x, G.player.z - z) < d && G.player.y < 2;
  function use() { // true: the key press was spent here
    const a = altars.find((o) => !o.used && near(o.x, o.z, 2.8)); if (!a) return false;
    const A = ALTARS[a.kind], P = G.player;
    if (P.hp <= A.cost + 1) { say('YOU HAVE NOT ENOUGH BLOOD — ' + A.cost + ' NEEDED', 'warn', 1800); audio.play('locked', 0.7, 1); return true; }
    a.used = true; a.sp.material.color.setHex(0x554848); a.gl.visible = false; P.hp -= A.cost;
    if (A.cost) { vfx.blood(a.x, 1.6, a.z, 0, 0, 30); api.hurt_flash(); } vfx.ring(a.x, a.z, 0.5, 7, 0.6, a.hex); G.shake = Math.max(G.shake, 0.4); audio.play('altar', 1, 1);
    if (a.kind === 'gun') { api.drop_gun(a.x + 1.4, a.z, 0.6 + G.levelIndex * 0.06); say('IT ACCEPTS. TAKE WHAT YOU PAID FOR', 'good', 2600); }
    else if (a.kind === 'fury') { G.overcharge = Math.max(G.overcharge, 10); audio.play('overcharge', 1, 0.8); say('FURY — TEN SECONDS. SPEND THEM', 'good', 2600); }
    else if (a.kind === 'curse') { G.pride = true; say('PRIDE — SCORE +35%, AND THEY HIT HARDER', 'warn', 3200); }
    else {
      const n = 1 + Math.floor(Math.random() * 6); popup_screen('THE BONES SHOW ' + n, n > 2 ? 'gold' : 'red', innerWidth / 2, innerHeight * 0.3, 1.6, 36);
      if (n <= 2) { say('COMPANY.', 'warn', 2000); audio.play('surge', 0.9, 0.8); for (let i = 0; i < 3 + (G.levelIndex > 3 ? 1 : 0); i++) ambush(pick(['imp', 'grunt', 'hound']), a.x, a.z, { elite: true }); }
      else if (n <= 4) { for (const k in G.ammo) if (G.weapons.owned[{ vulcan: 'vulcan', shells: 'scattergun', slugs: 'railgun', fuel: 'pyre', cells: 'nova', saws: 'sawmill' }[k] || 'ripper']) G.ammo[k] = Math.max(G.ammo[k], Math.round(api.AMMO_CAP[k] * 0.7)); say('THE BONES FILL YOUR POUCHES', 'good', 2400); }
      else { api.drop_gun(a.x + 1.4, a.z, n === 6 ? 1.6 : 0.6); if (n === 6) { P.hp = 100; P.armor = Math.max(P.armor, 100); } say(n === 6 ? 'THE BONES LOVE YOU. TODAY.' : 'THE BONES PAY OUT', 'good', 2600); }
    }
    api.hud(); return true;
  }
  function ambush(type, x, z, o) {
    for (let k = 0; k < 20; k++) { const a = rand(0, TAU), d = rand(3, 7), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!api.enemy_standable(px, pz, 0.8)) continue; const e = api.spawn_enemy(type, px, pz, { aware: true, spawnT: 0.6, ...o }); e.noTithe = true; api.alert_enemy(e); vfx.ring(px, pz, 0.3, 2.4, 0.4, 0xff3020); return e; } return null;
  }
  function mimic(p) {
    audio.play('mimic', 1, 1); G.shake = Math.max(G.shake, 0.6); say('IT HAD TEETH', 'warn', 2200); popup_screen('MIMIC', 'red', innerWidth / 2, innerHeight * 0.34, 1.3, 40);
    const e = api.spawn_enemy('hound', p.x, p.z, { aware: true, elite: true, curse: 'frenzy', hpMul: 3 }); e.mimic = true; e.noTithe = true; api.damage_player(14, p.x, p.z); ambush('hound', p.x, p.z, {}); vfx.blood(p.x, 1, p.z, 0, 0, 20);
  }

  // ---- wagers
  const ctx = () => ({ lv: G.lv, i: G.levelIndex });
  const stake_of = () => Math.max(300, Math.round(G.run.score * 0.35 / 10) * 10);
  function wager_cards(i) {
    const pool = WAGERS.slice(), out = []; while (out.length < 2) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const s = stake_of(); return out.map((w) => ({ wager: w, name: w.name, text: (typeof w.text === 'function' ? w.text(i) : w.text) + ' Stake ' + s + ' of your score. Win it back double, and a gun with it.', tag: 'STAKE ' + s, risk: true })).concat({ name: 'WALK ON', text: 'Keep what you have.', tag: 'NO WAGER', risk: false });
  }
  function take_wager(w) { const s = Math.min(G.run.score, stake_of()); G.wager = { w, stake: s, live: true }; G.run.score -= s; }
  function lose_wager(why) { const q = G.wager; if (!q || !q.live) return; q.live = false; G.wager = null; audio.play('shatter', 1, 0.7); popup_screen('WAGER LOST −' + q.stake, 'red', innerWidth / 2, innerHeight * 0.3, 2, 34); say(q.w.name + ' — ' + (why || 'THE HOUSE COLLECTS'), 'warn', 3400); }
  function win_wager() { const q = G.wager; if (!q || !q.live) return; if (q.w.win && !q.w.win(ctx())) { lose_wager('NOT ENOUGH'); return; } G.wager = null; G.run.score += q.stake; G.lv.score += q.stake * 2; audio.play('overcharge', 1, 1.2); popup_screen('WAGER WON +' + q.stake * 2, 'gold', innerWidth / 2, innerHeight * 0.36, 2.2, 38); const P = G.player; api.drop_gun(P.x + 2, P.z, 0.9); }

  // ---- the Collector
  function wake_collector() {
    if (stalker) return; const P = G.player; let best = null, bd = 0;
    for (const r of G.level.rooms) { const c = G.world.cell_center(Math.floor(r.x + r.w / 2), Math.floor(r.z + r.h / 2)), d = Math.hypot(c.x - P.x, c.z - P.z); if (d > bd && d < 60) { bd = d; best = c; } }
    if (!best) return; stalker = { x: best.x, z: best.z, t: 0, bell: 0, sp: sprite(art.collector[0], 3, 4, best.x, 2.1, best.z, 4), gl: glow(0x40ffd0, 6, 7, best.x, 2.2, best.z, 0.35) };
    audio.play('bell', 1, 1); say('THE COLLECTOR IS COMING. IT WALKS THROUGH WALLS', 'warn', 4200);
  }
  function update_collector(dt) {
    const S = stalker, P = G.player; S.t += dt; S.bell -= dt; if (S.stun > 0) { S.stun -= dt; }
    const dx = P.x - S.x, dz = P.z - S.z, d = Math.hypot(dx, dz) || 1, v = S.stun > 0 ? -3 : Math.min(8.2, 3.4 + S.t * 0.07);
    S.x += dx / d * v * dt; S.z += dz / d * v * dt; const y = 2.2 + Math.sin(S.t * 2.4) * 0.2; S.sp.position.set(S.x, y, S.z); S.gl.position.set(S.x, y, S.z); S.sp.material.map = art.collector[d < 7 ? 1 : 0]; S.sp.material.opacity = 0.82 + Math.sin(S.t * 7) * 0.1;
    if (Math.random() < dt * 14) vfx.puff(S.x + rand(-0.6, 0.6), 0.4, S.z + rand(-0.6, 0.6), 1, { speed: 0.3, life: 1.1, size: 0.6, size1: 1.7, up: 0.3, cols: [[0.1, 0.35, 0.3]], alpha: 0.35 });
    if (S.bell <= 0) { S.bell = clamp(d / 11, 0.7, 3.2); audio.play('bell', clamp(1.1 - d / 45, 0.1, 0.95), 1); } if (d < 12) G.shake = Math.max(G.shake, 0.18 * (1 - d / 12));
    if (d < 1.5 && !(S.stun > 0)) { S.stun = 2.4; if (P.dashT > 0) { say('CLOSE.', 'good', 900); return; } const was = P.hp; G.srcName = 'THE COLLECTOR'; api.damage_player(52, S.x, S.z); G.srcName = null; if (P.hp < was && G.state === 'playing') { const n = Math.round(G.lv.score * 0.1); G.lv.score -= n; G.greed = 0; popup_screen('COLLECTED −' + n, 'red', innerWidth / 2, innerHeight * 0.32, 1.6, 34); } }
  }

  // ---- hooks
  function mul() { return 1 + Math.min(5, Math.floor(G.flaw / 6)) * 0.1 + (G.pride ? 0.35 : 0); }
  function hurt_mul() { return G.pride ? 1.3 : 1; }
  function on_kill(e) {
    if (!e.def.still) { G.flaw++; if (G.flaw % 6 === 0 && G.flaw <= 30) { popup_screen('FLAWLESS +' + G.flaw / 6 * 10 + '%', 'gold', innerWidth / 2, innerHeight * 0.41, 1, 20); audio.play('crit', 0.5, 1 + G.flaw / 40); } }
    const P = G.player; if (sin('bleeding')) P.hp = Math.min(100, P.hp + 5); if (G.diff.leech) P.hp = Math.min(100, P.hp + G.diff.leech);
    if (e.mimic) api.drop_gun(e.x, e.z, 0.9);
    if (G.diff.rise && !e.def.boss && !e.def.still && !e.minion && !e.risen && !e.mimic && Math.random() < G.diff.rise) rising.push({ type: e.type, x: e.x, z: e.z, t: rand(3, 4.5), wave: e.wave });
  }
  function on_hurt(amount) { if (G.flaw >= 6 && amount > 1) { popup_screen('FLAWLESS LOST', 'red', innerWidth / 2, innerHeight * 0.41, 1, 20); audio.play('shatter', 0.7, 1.1); } if (amount > 1) G.flaw = 0; }
  function on_gate() { win_wager(); G.greedT = 0; G.greed = 0; }
  function on_clear() { if (G.greed > 0) { const n = Math.round(G.lv.score * G.greed); G.lv.score += n; G.lv.greed = n; } }
  // what killed you, how often it has, and what you left on the floor
  function on_die() {
    const D = load('hellgate_deaths', { n: 0, by: {} }), k = G.killer || 'YOUR OWN HAND'; D.n++; D.by[k] = (D.by[k] || 0) + 1; save('hellgate_deaths', D); G.deathNote = { n: D.n, by: k, times: D.by[k] };
    lose_wager('YOU DIED WITH IT ON THE TABLE');
    if (G.mode !== 'campaign' || (G.checkpoint && !G.diff.oneLife)) return; // at the gate the price is half, and nothing is left lying around
    if (G.remnant && !G.remnant.taken) G.deathNote.lost = G.remnant.score;
    const cut = Math.round(G.run.score * 0.25) + Math.round(G.lv.score * 0.25); G.run.score -= Math.round(G.run.score * 0.25);
    const P = G.player; G.remnant = G.diff.oneLife || cut < 50 ? null : { index: G.levelIndex, seed: G.runSeed, x: P.x, y: G.world.floor_at(P.x, P.z), z: P.z, score: cut };
  }
  function taunt() { const k = G.keeper ? G.keeper.type : G.deathNote && G.deathNote.by === 'THE COLLECTOR' ? 'collector' : 'any'; return pick(TAUNTS[k] || TAUNTS.any); }
  function death_line() { const d = G.deathNote; if (!d) return ''; return 'DEATH #' + d.n + ' · ' + d.by + (d.times > 1 ? ' HAS KILLED YOU ' + d.times + ' TIMES' : ' GOT YOU') + (d.lost ? ' · ' + d.lost + ' SCORE GONE FOR GOOD' : '') + (G.remnant ? ' · ' + G.remnant.score + ' SCORE LIES WHERE YOU FELL' : ''); }

  let label = null;
  function update(dt) {
    const P = G.player, S = G.sector; if (!S) return;
    let want = null;
    for (const a of altars) { if (a.used) continue; a.gl.material.opacity = 0.42 + Math.sin(G.time * 3 + a.x) * 0.14; if (Math.random() < dt * 9) vfx.embers(a.x + rand(-0.7, 0.7), 1.2, a.z + rand(-0.7, 0.7), 1, [1, 0.5, 0.25], { speed: 0.6, life: 0.9, up: 2 }); if (near(a.x, a.z, 2.8)) want = a; }
    if (want !== label) { label = want; const el = $('altarlabel'); el.classList.toggle('hidden', !want); if (want) { const A = ALTARS[want.kind]; el.innerHTML = '<b>' + A.name + '</b><span>' + A.text + '</span><small>' + (A.cost ? 'COSTS ' + A.cost + ' VITALS' : 'COSTS NOTHING YET') + '</small><em><kbd>' + api.bind_label('swap') + '</kbd> OFFER</em>'; } }
    for (const p of G.pickups) if (p.mimic && !p.taken && p.haloMat && Math.sin(G.time * 2.3 + p.x) > 0.93) p.haloMat.opacity = 0.05; // it blinks. Guns do not blink
    if (remnant) { remnant.gl.material.opacity = 0.5 + Math.sin(G.time * 4) * 0.2; remnant.sp.position.y = remnant.y + 1.1 + Math.sin(G.time * 2) * 0.12; if (Math.hypot(P.x - remnant.x, P.z - remnant.z) < 1.8) { G.run.score += remnant.score; popup_screen('REMNANT RECLAIMED +' + remnant.score, 'gold', innerWidth / 2, innerHeight * 0.32, 1.8, 32); audio.play('tithe', 1, 1.3); vfx.ring(P.x, P.z, 0.4, 5, 0.5, 0x7fffe0); group.remove(remnant.sp, remnant.gl); remnant = null; G.remnant = null; } }
    for (let i = rising.length - 1; i >= 0; i--) { const r = rising[i]; if ((r.t -= dt) > 0) { if (r.t < 1.2 && Math.random() < dt * 20) vfx.puff(r.x + rand(-0.5, 0.5), 0.2, r.z + rand(-0.5, 0.5), 1, { speed: 0.5, life: 0.6, size: 0.3, size1: 1, up: 1, cols: [[0.6, 0.1, 0.08]], alpha: 0.4 }); continue; } rising.splice(i, 1); if (S.open) continue; const e = api.spawn_enemy(r.type, r.x, r.z, { aware: true, hpMul: 0.5, spawnT: 0.5 }); e.risen = true; e.noTithe = true; if (r.wave) { e.wave = r.wave; e.noCredit = true; } popup_world(r.x, 2.2, r.z, 'IT RISES', 'red', 0.8, 18); }
    if (sin('bleeding') && P.hp > 25 && !S.open) P.hp -= dt * 0.9;
    if (G.mode === 'campaign') {
      if (S.open) { G.greedT += dt; const g = Math.min(0.6, Math.floor(G.greedT / 8) * 0.05); if (g > G.greed) { G.greed = g; audio.play('tithe', 0.4, 1 + g); } if (G.greedT > 20) wake_collector(); }
      else if (sin('hunted') && G.lv.time > 60) wake_collector();
      if (stalker && !api.sealed()) update_collector(dt);
      const q = G.wager; if (q && q.live && !S.open && q.w.fail(ctx())) lose_wager();
    }
    const fl = Math.min(5, Math.floor(G.flaw / 6)), html = (G.wager ? '<i class="w">WAGER · ' + G.wager.w.name + ' · ' + G.wager.w.show(ctx()) + '</i>' : '') + (S.open && G.mode === 'campaign' ? '<i class="g">GREED +' + Math.round(G.greed * 100) + '%' + (stalker ? ' · IT IS COMING' : G.greedT > 8 ? ' · IT HEARS YOU' : '') + '</i>' : '') + (fl ? '<i>FLAWLESS +' + fl * 10 + '%</i>' : '') + (G.pride ? '<i class="p">PRIDE +35%</i>' : '');
    if (html !== shown) { shown = html; $('risk').innerHTML = html; }
  }
  return { art, SINS, sin, pay, make_diff, toggle_sin, setup, use, mimic, update, mul, hurt_mul, on_kill, on_hurt, on_gate, on_clear, on_die, taunt, death_line, wager_cards, take_wager, wake_collector, get altars() { return altars; }, get stalker() { return stalker; }, get remnant() { return remnant; } };
}
