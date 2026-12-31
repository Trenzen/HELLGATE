// The thing that runs the hunt. It watches how you are doing and decides what comes next, how much of it, and from
// which side: five to eight demons on you, never more than a breath of quiet, and a hand held back when you are
// nearly dead. It also runs the rooms that lock behind you.
import * as THREE from 'three';
import { CELL } from './levels.js';

const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// what it can send. side: where from. min: first sector it appears in. when: how much it likes this moment (m)
const SQUADS = [
  { id: 'rush', side: 'split', min: 0, who: ['grunt', 'grunt', 'imp'], when: () => 1.2 },
  { id: 'horde', side: 'ahead', min: 0, who: ['grunt', 'grunt', 'grunt', 'grunt'], key: 'horde', when: (m) => (m.hot ? 1.4 : 0.6) },
  { id: 'fire line', side: 'ahead', min: 0, who: ['imp', 'imp'], key: 'choir', when: (m) => (m.moving ? 1.2 : 0.6) },
  { id: 'pack', side: 'behind', min: 1, who: ['hound', 'hound', 'hound'], key: 'pack', when: (m) => (m.moving ? 0.8 : 2.2) },
  { id: 'butchers', side: 'ahead', min: 0, who: ['brute', 'grunt'], key: 'butchers', when: (m) => (m.hurt ? 0.2 : m.hot ? 1.6 : 0.9) },
  { id: 'pincer', side: 'split', min: 1, who: ['brute', 'hound', 'hound'], key: 'pack', when: (m) => (m.hurt ? 0.1 : m.hot ? 1.4 : 0.6) },
  { id: 'storm', side: 'split', min: 1, who: ['wisp', 'wisp'], key: 'storm', when: (m) => (m.moving ? 0.7 : 1.4) },
];
const WAVES = [
  [['grunt', 'grunt', 'grunt', 'imp'], ['hound', 'hound', 'grunt', 'grunt', 'imp'], ['imp', 'imp', 'hound', 'grunt', 'brute']],
  [['hound', 'hound', 'hound', 'hound', 'hound'], ['imp', 'imp', 'imp', 'grunt', 'grunt'], ['brute', 'brute', 'hound', 'hound', 'imp']],
  [['grunt', 'grunt', 'grunt', 'grunt', 'grunt'], ['wisp', 'wisp', 'imp', 'grunt', 'grunt'], ['brute', 'wisp', 'hound', 'hound', 'grunt']],
];
const SHUT = ['THE DOORS SHUT', 'NOBODY LEAVES', 'IT WANTS TO WATCH', 'LOCKED IN WITH THEM'];

export function create_director(api) {
  const { G, vfx, audio, particles, group } = api;
  const D = { reserve: [], traps: [], queue: [], heralds: 0, t: 0, quiet: 0, kills: [], still: 0, last: '', side: 0, dist: null, stats: { sent: 0, moved: 0 } };
  const barMat = new THREE.MeshBasicMaterial({ color: 0x1d1614 }), edgeMat = new THREE.MeshBasicMaterial({ color: 0xff3a18, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  // steps from the player to everywhere they could walk
  function measure() {
    const W = G.world, P = G.player, c = W.cell_of(P.x, P.z), d = new Int16Array(W.w * W.h).fill(-1), q = [W.idx(c.cx, c.cz)]; if (!W.in_bounds(c.cx, c.cz)) return D.dist; d[q[0]] = 0;
    for (let k = 0; k < q.length; k++) { const i = q[k], x = i % W.w, z = (i - x) / W.w; for (const [dx, dz] of DIR4) { if (W.is_solid(x + dx, z + dz) || W.is_lava_cell(x + dx, z + dz)) continue; const j = i + dx + dz * W.w; if (d[j] < 0) { d[j] = d[i] + 1; q.push(j); } } }
    D.order = q; return (D.dist = d);
  }
  const steps = (e) => { const c = G.world.cell_of(e.x, e.z); return G.world.in_bounds(c.cx, c.cz) ? D.dist[G.world.idx(c.cx, c.cz)] : -1; };
  // a place to come from: out of sight, a few seconds away, on the side it wants
  function spot(side, used = [], big = false) {
    const W = G.world, P = G.player, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), home = api.boss().in_rect(G.level.arena, P.x, P.z); let best = null, bs = -1e9;
    for (const i of D.order) {
      const n = D.dist[i]; if (n < 2 || n > 9) continue; const x = i % W.w, z = (i - x) / W.w, p = W.cell_center(x, z); if (!home && api.boss().in_rect(G.level.arena, p.x, p.z)) continue;
      const dx = p.x - P.x, dz = p.z - P.z, d = Math.hypot(dx, dz); if (d < 6.5) continue;
      const seen = W.los(P.x, P.z, p.x, p.z), dot = (dx * fx + dz * fz) / d, close = used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 2);
      const s = (seen ? (dot > 0.3 ? -7 : -2.5) : 3) - Math.abs(n - 4) * 0.8 + (side === 'behind' ? -dot : side === 'ahead' ? dot : 0) * 3 - (close ? 5 : 0) - (big && W.ceil_at(p.x, p.z) < 4.8 ? 3 : 0) + Math.random() * 2.4;
      if (s > bs) { bs = s; best = p; }
    }
    return best && { x: best.x + rand(-0.8, 0.8), z: best.z + rand(-0.8, 0.8) };
  }
  function rise(kind, x, z, o = {}) {
    const boss = kind === 'tyrant' || kind === 'warden', om = G.omen || {}, i = G.levelIndex;
    const e = api.spawn_enemy(kind, x, z, { aware: true, elite: !boss && Math.random() < G.diff.elite * 0.7 + (om.elite || 0) * 0.6, volatile: (kind === 'imp' && Math.random() < 0.15) || (!boss && Math.random() < (om.volatile || 0)), hpMul: (1 + 0.06 * i) * (om.hp || 1) * (boss ? 0.75 : 1), spawnT: o.t || 0.6 });
    e.attackCd = Math.max(e.attackCd, rand(0.6, 1.2)); if (o.trap) e.trap = o.trap; G.lv.total++; D.stats.sent++;
    api.voice(e, 'see', 0.8); vfx.debris(x, 0.3, z, 7, [[0.32, 0.27, 0.24], [0.2, 0.17, 0.16]], 6, { life: 0.8, size: 0.15 }); vfx.puff(x, 0.3, z, 3, { speed: 1.6, life: 0.9, size: 0.6, size1: 2, up: 0.8, alpha: 0.3 });
    return e;
  }
  const mood = () => { const P = G.player, now = G.time; D.kills = D.kills.filter((t) => now - t < 8); return { hurt: P.hp < 38, hot: D.kills.length >= 5 && P.hp > 55, moving: D.still < 1.2 }; };
  function want(m) { // how many it keeps on you
    const n = 5 + Math.min(2.2, G.levelIndex * 0.4) + ({ grunt: -1.2, berserk: -0.6, nightmare: 0.8 }[G.diffKey] || 0) + (m.hot ? 1.6 : 0) - (m.hurt ? 1.8 : 0); return Math.min(9, n * Math.min(1, 0.72 + G.levelTime / 40));
  }
  function send(m) {
    const th = (G.level.theme && G.level.theme.id) || '', pool = SQUADS.filter((s) => s.min <= G.levelIndex && s.id !== D.last), w = pool.map((s) => s.when(m) * (s.key && s.key === th ? 2.6 : 1)); let r = Math.random() * w.reduce((a, b) => a + b, 0), k = 0; while (k < w.length - 1 && (r -= w[k]) > 0) k++;
    const q = D.reserve.length ? { id: 'residents', side: 'split', who: D.reserve.splice(0, 3) } : pool[k], used = []; D.last = q.id; // whoever lives here comes first
    q.who.forEach((kind, i) => { const p = spot(q.side === 'split' ? (i % 2 ? 'behind' : 'ahead') : q.side, used); if (p) { used.push(p); D.queue.push({ kind, ...p, t: i * 0.16 }); } });
    if (used.length && Math.random() < 0.4) audio.play_at(q.id === 'pack' ? 'howl' : 'groan', 0.4, rand(0.9, 1.1), clamp((used[0].x - G.player.x) / 20, -1, 1), true);
  }
  // vents and alarms ask first: enough on you is enough, and nobody is buried in the first few seconds
  const full = () => G.mode === 'campaign' && (G.levelTime < 6 || D.near >= want(mood()) + 1.5);
  function surge(n = 5) { const used = []; measure(); if (G.levelTime < 8) n = Math.min(n, 1); for (let i = 0; i < n; i++) { const p = spot(i % 2 ? 'behind' : 'ahead', used); if (p) { used.push(p); D.queue.push({ kind: ['hound', 'grunt', 'hound', 'imp', 'grunt', 'brute'][i % 6], ...p, t: i * 0.12 }); } } return used.length; }
  // the lesser keepers: they are not waiting for you either
  function herald() {
    D.heralds--; const kind = D.heralds % 2 ? 'warden' : 'tyrant', p = spot('ahead', [], true); if (!p) return; rise(kind, p.x, p.z, { t: 1 });
    audio.play(kind === 'warden' ? 'doom' : 'tyrant_roar', 0.9, 0.9); api.say('SOMETHING THAT USED TO GUARD A GATE HAS FOUND YOU', 'warn', 3200); G.shake = Math.max(G.shake, 0.5);
  }

  function update(dt) {
    const S = G.sector, P = G.player; if (!S || G.endless || G.state !== 'playing') return;
    for (let i = D.queue.length - 1; i >= 0; i--) { const q = D.queue[i]; if ((q.t -= dt) > 0) continue; D.queue.splice(i, 1); if (S.stage === 'fight' || S.stage === 'open') continue; let { x, z } = q; if (Math.hypot(x - P.x, z - P.z) < 4) { const p = q.trap ? null : spot('behind'); if (p) ({ x, z } = p); } if (api.enemy_standable(x, z, 0.7)) rise(q.kind, x, z, q); else { const c = G.world.cell_of(x, z), p = G.world.cell_center(c.cx, c.cz); if (!G.world.is_solid(c.cx, c.cz)) rise(q.kind, p.x, p.z, q); } }
    update_traps(dt);
    if (S.stage !== 'feed' && S.stage !== 'summon') return;
    D.still = Math.hypot(P.vx, P.vz) > 4 ? 0 : D.still + dt;
    if ((D.t -= dt) > 0) return; const tick = 0.3; D.t = tick; measure();
    let n = 0, seen = false, fight = !!D.shut; for (const e of G.enemies) {
      if (!e.alive || e.def.still) continue; const s = steps(e), los = Math.hypot(e.x - P.x, e.z - P.z) < 34 && G.world.los(P.x, P.z, e.x, e.z); if (!e.aware) api.alert_enemy(e);
      if (los) { seen = true; e.lost = 0; } else e.lost = (e.lost || 0) + tick;
      // it took a wrong turn, or you were quicker: it finds a shorter way
      if (!fight && !e.def.boss && e.lost > 4.5 && (s < 0 || s > 4)) { const p = spot('behind'); if (p) { e.x = p.x; e.z = p.z; e.y = G.world.floor_at(p.x, p.z) + (e.def.fly ? e.def.flyH : 0); e.lost = 0; D.stats.moved++; } }
      if (s >= 0 && s < 12) n += e.def.boss ? 2.5 : 1;
    }
    if (fight) for (const e of G.enemies) if (e.alive && e.trap === D.shut && (e.lost > 2.5 || steps(e) < 0)) { const c = trap_cells(D.shut)[0]; if (c) { e.x = c.x; e.z = c.z; e.lost = 0; } }
    D.quiet = seen ? 0 : D.quiet + tick; if (fight) return;
    n += D.queue.length; D.near = n; const m = mood(), top = S.stage === 'summon' ? want(m) * 0.7 : want(m);
    if (D.heralds > 0 && S.tithe > S.need * (0.55 + 0.4 * (1 - D.heralds / (G.level.heralds || 1))) && !G.enemies.some((e) => e.alive && e.def.boss)) { herald(); return; }
    if (n <= top - 2 || (n < top + 1.5 && D.quiet > 1.1 && !D.queue.length)) send(m);
  }

  // ---------------------------------------------------------------- rooms that shut
  function shut(T) {
    const W = G.world; T.state = 'waves'; T.wave = 0; T.waitT = 0.7; T.time = 0; T.set = WAVES[Math.floor(Math.random() * WAVES.length)]; T.n = G.levelIndex ? 3 : 2; D.shut = T; T.gates = [];
    for (const d of T.doors) {
      const i = W.idx(d.x, d.z); W.solid[i] = 1; T.gates.push(i);
      const c = W.cell_center(d.x, d.z), gx = c.x - d.dx * CELL / 2, gz = c.z - d.dz * CELL / 2, h = W.ceil[i], g = new THREE.Group(), side = d.dx ? [0, 1] : [1, 0];
      for (let k = -4; k <= 4; k++) { const b = new THREE.Mesh(boxGeo, barMat); b.scale.set(0.16, h, 0.16); b.position.set(side[0] * k * 0.46, h / 2, side[1] * k * 0.46); g.add(b); }
      for (const y of [0.12, 1.5, 2.9]) { const b = new THREE.Mesh(boxGeo, y === 1.5 ? edgeMat : barMat); b.scale.set(side[0] ? CELL : 0.22, y === 1.5 ? 0.1 : 0.2, side[1] ? CELL : 0.22); b.position.y = y; g.add(b); }
      g.position.set(gx, h, gz); g.userData.h = h; group.add(g); (T.bars = T.bars || []).push(g);
    }
    // whatever was standing in the doorway is in here with you now
    for (const e of G.enemies) if (e.alive) { const c = W.cell_of(e.x, e.z), d = T.doors.find((q) => q.x === c.cx && q.z === c.cz); if (d) { const p = W.cell_center(d.x - d.dx, d.z - d.dz); e.x = p.x; e.z = p.z; } }
    W.barrier = true; W.dark = 1.2; G.flowT = 0; G.flowCell = ''; D.queue.length = 0;
    audio.play('lockdown', 1, 0.8); audio.play('slam', 1, 0.6); audio.play('sting', 0.7, 0.9); G.shake = Math.max(G.shake, 0.7); G.flashT = Math.max(G.flashT, 0.08);
    api.popup_screen(SHUT[Math.floor(Math.random() * SHUT.length)], 'red', window.innerWidth / 2, window.innerHeight * 0.3, 1.5, 42); api.say('KILL EVERYTHING TO OPEN THE DOORS', 'warn', 3000);
  }
  function trap_cells(T) {
    const W = G.world, P = G.player; return T.cells.filter(([x, z]) => !W.is_solid(x, z) && !W.is_lava_cell(x, z)).map(([x, z]) => { const c = W.cell_center(x, z), d = Math.hypot(c.x - P.x, c.z - P.z); return { ...c, s: Math.min(9, d) + (DIR4.some(([a, b]) => W.is_solid(x + a, z + b)) ? 2 : 0) + rand(0, 4) - (d < 4.5 ? 20 : 0) }; }).sort((a, b) => b.s - a.s);
  }
  function wave(T) {
    const W = G.world, P = G.player, list = T.set[T.wave].slice(), i = G.levelIndex; T.wave++; for (let k = 0; k < Math.floor(i / 2.5); k++) list.push(['grunt', 'hound', 'imp'][k % 3]); if (i < 1) for (let k = 0; k < list.length; k++) if (list[k] === 'hound') list[k] = 'grunt';
    if (G.diffKey === 'grunt') list.pop(); if (D.heralds > 0 && T.wave >= (D.heralds > 1 ? 2 : T.n)) { D.heralds--; list.length = Math.min(list.length, 4); list.unshift(D.heralds % 2 ? 'warden' : 'tyrant'); }
    // out of the walls, all round
    const cells = trap_cells(T);
    list.forEach((kind, k) => { const c = cells[k % Math.max(1, Math.min(cells.length, 7))]; if (c) D.queue.push({ kind, x: c.x + rand(-1, 1), z: c.z + rand(-1, 1), t: k * 0.1, trap: T }); });
    if (T.wave > 1) { audio.play('lockdown', 0.7, 1 + T.wave * 0.08); api.popup_screen(T.wave === T.n ? 'LAST ONES' : 'MORE', 'red', window.innerWidth / 2, window.innerHeight * 0.27, 0.9, 34); }
  }
  function open(T, won) {
    const W = G.world; T.state = 'done'; D.shut = null; for (const i of T.gates || []) W.solid[i] = 0; T.gates = []; W.barrier = false; G.flowT = 0; G.flowCell = ''; T.lift = 1; D.quiet = 0; audio.play('exit_unlock', 0.8, 0.8); if (won) api.reward(T);
  }
  function update_traps(dt) {
    const S = G.sector, P = G.player, W = G.world, c = W.cell_of(P.x, P.z);
    for (const T of D.traps) {
      for (const g of T.bars || []) { if (T.state === 'waves') g.position.y = Math.max(0, g.position.y - dt * 26); else { g.position.y += dt * 9; if (g.position.y > g.userData.h) { group.remove(g); T.bars = T.bars.filter((b) => b !== g); } } }
      if (T.state === 'idle') { if (!D.shut && (S.stage === 'feed' || S.stage === 'summon') && G.levelTime > 6 && T.cells.some(([x, z]) => x === c.cx && z === c.cz) && T.doors.every((d) => { const q = W.cell_center(d.x, d.z); return Math.hypot(q.x - P.x, q.z - P.z) > 4.4; })) shut(T); continue; }
      if (T.state !== 'waves') continue;
      T.time += dt; if ((T.waitT -= dt) > 0) continue; const left = G.enemies.reduce((a, e) => a + (e.alive && e.trap === T ? 1 : 0), 0) + D.queue.length;
      if (T.wave < T.n) { if (left <= 1) { wave(T); T.waitT = 0.4; } } else if (!left || T.time > 60) open(T, true);
    }
  }
  function setup() {
    clear(); D.quiet = 0; D.near = 0; D.t = 0.2; D.still = 0; D.kills = []; D.last = ''; D.reserve = []; if (!G.level || G.mode !== 'campaign') return;
    D.reserve = (G.level.reserve || []).slice(); D.heralds = G.level.heralds || 0; D.traps = (G.level.traps || []).map((t) => ({ ...t, state: 'idle' }));
  }
  function clear() { for (const T of D.traps) { for (const g of T.bars || []) group.remove(g); if (T === D.shut && G.world) { for (const i of T.gates || []) G.world.solid[i] = 0; G.world.barrier = false; } } D.traps = []; D.queue = []; D.shut = null; D.heralds = 0; }
  // the gate wants you now: nothing is left to hold you
  function done() { for (const T of D.traps) if (T.state === 'waves') open(T, false); else T.state = 'done'; D.queue = []; D.heralds = 0; }
  return { D, update, setup, clear, done, surge, full, on_kill: () => D.kills.push(G.time), get shut() { return D.shut; } };
}
