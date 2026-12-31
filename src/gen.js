// Procedural sector generator for HELLGATE.
// Every sector is rebuilt from a seed: rectangular halls joined by two-lane
// L-corridors, looped so no hall is a dead end, lava pools, wall pillars, then props and hostiles
// placed by role relative to the spawn and the exit gate.
import { mulberry32, hash_str } from './rng.js';

export const GEN_W = 34;
export const GEN_H = 26;

// Per-sector generation budgets. Order follows LEVELS (0..6).
// enemies: weighted counts per type; weapons: guaranteed weapon pickups;
// pick: pickup counts by map char; lava: target pool cells; pillars: rooms
// that get 1-2 wall pillars; matB: chance a plain wall cell is an accent wall.
// Boss house rule (maya): sectors 1-4 carry ONE boss; every sector after adds +1.
// One of them is always the gatekeeper, which main.js raises in the gate arena once the tithe is paid,
// so the map itself only holds the rest (the 't' cells).
export const BOSS_COUNTS = [1, 1, 1, 1, 2, 3, 4];

// how the halls are cut: each seed picks one, so two runs of a sector do not share a silhouette
const LAYOUTS = [
  { id: 'halls', w: [5, 5], h: [4, 3] },
  { id: 'warren', w: [4, 4], h: [4, 2], extra: 2 },
  { id: 'galleries', w: [7, 5], h: [4, 2] },
  { id: 'chambers', w: [5, 3], h: [5, 3] },
];
// who lives here: multiplies the sector's own mix, then the total threat is spent again
export const THEMES = [
  { id: 'mixed', name: '', mul: {} },
  { id: 'horde', name: 'THE HORDE', mul: { e: 1.8, i: 0.6, b: 0.5, w: 0.5 } },
  { id: 'pack', name: 'THE PACK', mul: { h: 3, e: 0.7, w: 0.5 } },
  { id: 'choir', name: 'CHOIR OF CINDERS', mul: { i: 2.6, e: 0.6 } },
  { id: 'butchers', name: 'THE BUTCHERS', mul: { b: 2.6, e: 0.7 } },
  { id: 'storm', name: 'STORM FRONT', mul: { w: 3, i: 0.7 } },
];
const THREAT = { e: 1, i: 1.4, b: 2.6, h: 1.1, w: 1.3 };

export const SECTOR_SPECS = [
  {
    rooms: 8, loops: 1, matB: 0.10,
    enemies: { e: 8, i: 4, b: 1, t: 0 },
    weapons: ['S', 'L'],
    pick: { '+': 1, m: 2, a: 2, A: 3, K: 0, s: 2, R: 1, C: 0 },
    lava: 8, pillars: 2, barrels: 9, vents: 4,
  },
  {
    rooms: 9, loops: 1, matB: 0.12,
    enemies: { e: 10, i: 3, b: 2, t: 0, h: 1, w: 1 },
    weapons: ['S', 'V', 'Y'],
    pick: { '+': 1, m: 1, a: 3, A: 2, K: 1, s: 3, R: 1, C: 0, f: 1 },
    lava: 22, pillars: 1, barrels: 10, vents: 4,
  },
  {
    rooms: 9, loops: 2, matB: 0.12,
    enemies: { e: 12, i: 2, b: 2, t: 0, h: 2, w: 2 },
    weapons: ['V', 'W', 'L'],
    pick: { '+': 1, m: 2, a: 2, A: 3, K: 1, s: 1, R: 0, C: 1, f: 1 },
    lava: 22, pillars: 2, barrels: 12, vents: 4,
  },
  {
    rooms: 9, loops: 1, matB: 0.14,
    enemies: { e: 7, i: 4, b: 2, t: 0, h: 2, w: 2 },
    weapons: ['S', 'J', 'L'],
    pick: { '+': 1, m: 3, a: 1, A: 1, K: 1, s: 1, R: 1, C: 0, u: 1 },
    lava: 6, pillars: 2, barrels: 7, vents: 5,
  },
  {
    rooms: 9, loops: 2, matB: 0.14,
    enemies: { e: 8, i: 4, b: 2, t: 1, h: 3, w: 3 },
    weapons: ['Y', 'N', 'V'],
    pick: { '+': 1, m: 3, a: 1, A: 1, K: 2, s: 1, R: 1, C: 1, u: 2, f: 2 },
    lava: 14, pillars: 1, barrels: 7, vents: 5,
  },
  {
    rooms: 10, loops: 2, matB: 0.16,
    enemies: { e: 8, i: 3, b: 2, t: 2, h: 3, w: 3 },
    weapons: ['J', 'W', 'L'],
    pick: { '+': 1, m: 3, a: 1, A: 1, K: 2, s: 2, R: 1, C: 1, u: 2, f: 1, d: 1 },
    lava: 0, pillars: 3, barrels: 9, vents: 5,
  },
  {
    rooms: 10, loops: 2, matB: 0.18,
    enemies: { e: 4, i: 6, b: 2, t: 3, h: 4, w: 4 },
    weapons: ['J', 'N', 'Y'],
    pick: { '+': 1, m: 4, a: 1, A: 1, K: 2, s: 1, R: 1, C: 1, u: 2, f: 2, d: 1 },
    lava: 16, pillars: 2, barrels: 8, vents: 6,
  },
];

export function level_seed(run_seed, index) {
  return hash_str(String(run_seed >>> 0) + ':' + index + ':sector');
}

const WALKABLE_4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function flood_reach(rows, from) {
  const h = rows.length, w = rows[0].length;
  const seen = new Uint8Array(w * h);
  const q = [from[1] * w + from[0]];
  seen[q[0]] = 1;
  for (let i = 0; i < q.length; i++) {
    const k = q[i], x = k % w, z = (k - x) / w;
    for (const [dx, dz] of WALKABLE_4) {
      const nx = x + dx, nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
      const k2 = nz * w + nx;
      if (seen[k2] || rows[nz][nx] === '#') continue;
      seen[k2] = 1; q.push(k2);
    }
  }
  return { seen, count: q.length };
}

function gen_fail(reason) {
  const e = new Error('gen: ' + reason);
  e.gen = true;
  return e;
}

function try_generate(index, seed) {
  const spec = SECTOR_SPECS[index % SECTOR_SPECS.length];
  const rnd = mulberry32((seed >>> 0) || 1);
  const ri = (n) => Math.floor(rnd() * n);
  const pick = (a) => a[ri(a.length)];
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  const W = GEN_W, H = GEN_H;
  const g = [];
  for (let z = 0; z < H; z++) g.push(new Array(W).fill('#'));
  const key = (x, z) => z * W + x;

  // ---------------- rooms: the gate arena first, so it always gets the space, then the halls around it
  const layout = pick(LAYOUTS);
  const rooms = [];
  const target = spec.rooms + (layout.extra || 0);
  for (let t = 0; t < 3000 && rooms.length < target; t++) {
    const arena = rooms.length === 0;
    const rw = arena ? 10 + ri(3) : layout.w[0] + ri(layout.w[1]);
    const rh = arena ? 7 + ri(2) : layout.h[0] + ri(layout.h[1]);
    const rx = 1 + ri(W - 2 - rw);
    const rz = 1 + ri(H - 2 - rh);
    let ok = true;
    for (const r of rooms) {
      if (rx < r.x + r.w + 1 && rx + rw + 1 > r.x && rz < r.z + r.h + 1 && rz + rh + 1 > r.z) { ok = false; break; }
    }
    if (!ok) continue;
    rooms.push({ x: rx, z: rz, w: rw, h: rh, cx: rx + (rw >> 1), cz: rz + (rh >> 1) });
  }
  // bigger halls pack less tightly: accept up to two fewer, never under the 7 that bosses + spawn + exit + seal need
  if (rooms.length < Math.max(7, spec.rooms - 2)) throw gen_fail('room packing ' + rooms.length);
  for (const r of rooms) for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) g[z][x] = '.';

  // ---------------- the gate (X) stands in the arena; you spawn in the hall farthest from it
  const ei = 0;
  let si = 1, far = -1;
  for (let a = 1; a < rooms.length; a++) {
    const d = Math.abs(rooms[a].cx - rooms[ei].cx) + Math.abs(rooms[a].cz - rooms[ei].cz);
    if (d > far) { far = d; si = a; }
  }

  // ---------------- corridors: randomized Prim spanning tree + loops
  // two cells wide: room to strafe, dodge and be flanked instead of mowing a single-file line
  const corr = new Uint8Array(W * H);
  const open_cell = (x, z) => { if (x > 0 && z > 0 && x < W - 1 && z < H - 1) { g[z][x] = '.'; corr[key(x, z)] = 1; } };
  const carve_h = (x1, x2, z) => { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2) + 1; x++) { open_cell(x, z); open_cell(x, z + 1); } };
  const carve_v = (z1, z2, x) => { for (let z = Math.min(z1, z2); z <= Math.max(z1, z2) + 1; z++) { open_cell(x, z); open_cell(x + 1, z); } };
  const carve_l = (a, b) => {
    if (rnd() < 0.5) { carve_h(a.cx, b.cx, a.cz); carve_v(a.cz, b.cz, b.cx); }
    else { carve_v(a.cz, b.cz, a.cx); carve_h(a.cx, b.cx, b.cz); }
  };
  const linked = new Set();
  const degree = rooms.map(() => 0);
  const lk = (a, b) => { linked.add(Math.min(a, b) * 64 + Math.max(a, b)); degree[a]++; degree[b]++; };
  const in_tree = new Set([si]);
  while (in_tree.size < rooms.length) {
    let ba = -1, bb = -1, bd = 1e9;
    for (const a of in_tree) for (let b = 0; b < rooms.length; b++) {
      if (in_tree.has(b)) continue;
      const ra = rooms[a], rb = rooms[b];
      const d = Math.abs(ra.cx - rb.cx) + Math.abs(ra.cz - rb.cz) + rnd() * 5;
      if (d < bd) { bd = d; ba = a; bb = b; }
    }
    carve_l(rooms[ba], rooms[bb]);
    lk(ba, bb);
    in_tree.add(bb);
  }
  // every hall with a single door gets a second one to its nearest unlinked neighbour, so you can always circle a fight
  for (let a = 0; a < rooms.length; a++) {
    if (degree[a] > 1) continue;
    let bb = -1, bd = 1e9;
    for (let b = 0; b < rooms.length; b++) {
      if (a === b || linked.has(Math.min(a, b) * 64 + Math.max(a, b))) continue;
      const d = Math.abs(rooms[a].cx - rooms[b].cx) + Math.abs(rooms[a].cz - rooms[b].cz);
      if (d < bd) { bd = d; bb = b; }
    }
    if (bb >= 0) { carve_l(rooms[a], rooms[bb]); lk(a, bb); }
  }
  for (let k = 0; k < spec.loops; k++) {
    const cand = [];
    for (let a = 0; a < rooms.length; a++) for (let b = a + 1; b < rooms.length; b++) {
      if (linked.has(a * 64 + b)) continue;
      const d = Math.abs(rooms[a].cx - rooms[b].cx) + Math.abs(rooms[a].cz - rooms[b].cz);
      if (d <= 30) cand.push([a, b]);
    }
    if (!cand.length) break;
    const [a, b] = pick(cand);
    carve_l(rooms[a], rooms[b]);
    lk(a, b);
  }

  // ---------------- room shapes: cut corners, L and cross plans, colonnades, side alcoves.
  // Corridor cells are never filled, and any cut that would strand floor is undone.
  const alcoves = [];
  {
    const connected = () => {
      let n = 0; for (const r of g) for (const c of r) if (c !== '#') n++;
      return flood_reach(g, [rooms[ei].cx, rooms[ei].cz]).count === n;
    };
    const fill = (list) => {
      const did = list.filter(([x, z]) => g[z][x] === '.' && !corr[key(x, z)]);
      for (const [x, z] of did) g[z][x] = '#';
      if (!connected()) for (const [x, z] of did) g[z][x] = '.';
    };
    const block = (x0, z0, w, h) => { const o = []; for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) o.push([x, z]); return o; };
    rooms.forEach((r, i) => {
      if (i !== ei) {
        const roll = rnd(), x9 = r.x + r.w - 1, z9 = r.z + r.h - 1;
        const corners = [[r.x, r.z, 1, 1], [x9, r.z, -1, 1], [r.x, z9, 1, -1], [x9, z9, -1, -1]];
        if (roll < 0.2) {
          for (const [x, z, sx, sz] of corners) fill(r.w > 6 && r.h > 5 ? [[x, z], [x + sx, z], [x, z + sz]] : [[x, z]]);
        } else if (roll < 0.36) {
          const [x, z, sx, sz] = pick(corners), w = Math.max(1, (r.w >> 1) - 1), h = Math.max(1, (r.h >> 1) - 1);
          fill(block(sx > 0 ? x : x - w + 1, sz > 0 ? z : z - h + 1, w, h));
        } else if (roll < 0.5 && r.w > 6) {
          for (const [x, z, sx] of corners) fill([[x, z], [x + sx, z]]);
        } else if (roll < 0.64 && r.w > 6 && r.h > 4) {
          for (let x = r.x + 1; x < x9; x += 2) for (const z of [r.z + 1, z9 - 1]) fill([[x, z]]);
        }
      }
      // alcoves: shallow pockets behind the wall line, for ambush and loot
      if (rnd() < 0.55) for (let t = 0; t < 14; t++) {
        const [dx, dz] = pick(WALKABLE_4), w = 1 + ri(2);
        const x = dx ? (dx > 0 ? r.x + r.w : r.x - 1) : r.x + 1 + ri(Math.max(1, r.w - 2 - w)), z = dz ? (dz > 0 ? r.z + r.h : r.z - 1) : r.z + 1 + ri(Math.max(1, r.h - 2 - w));
        const list = []; for (let k = 0; k < w; k++) list.push([dx ? x : x + k, dz ? z : z + k]);
        const clear = list.every(([cx, cz]) => {
          for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
            const nx = cx + ox, nz = cz + oz;
            if (nx < 0 || nz < 0 || nx >= W || nz >= H) return false;
            // solid all round, except on the side that faces the hall
            if (ox * dx + oz * dz >= 0 && g[nz][nx] !== '#') return false;
          }
          return cx > 0 && cz > 0 && cx < W - 1 && cz < H - 1 && g[cz - dz][cx - dx] === '.';
        });
        if (!clear) continue;
        for (const [cx, cz] of list) { g[cz][cx] = '.'; if (i !== ei) alcoves.push({ x: cx, z: cz, h: 0 }); }
        break;
      }
    });
  }

  // ---------------- P, X, Z
  const interior = (r, x, z) => x > r.x && x < r.x + r.w - 1 && z > r.z && z < r.z + r.h - 1;
  const room_at = (x, z) => rooms.find((r) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.h) || null;

  const P = { x: rooms[si].cx, z: rooms[si].cz };
  g[P.z][P.x] = 'P';
  const X = { x: rooms[ei].cx, z: rooms[ei].cz };
  if (g[X.z][X.x] !== '.') throw gen_fail('exit centre not open');
  g[X.z][X.x] = 'X';

  // lockdown arena: a room that is neither the spawn nor the exit, as far from both as possible
  let zi = -1, zbest = -1;
  for (let i = 0; i < rooms.length; i++) {
    if (i === si || i === ei) continue;
    const r = rooms[i];
    const score = Math.min(Math.abs(r.cx - P.x) + Math.abs(r.cz - P.z), Math.abs(r.cx - X.x) + Math.abs(r.cz - X.z));
    if (score > zbest) { zbest = score; zi = i; }
  }
  if (zi < 0) throw gen_fail('no lockdown room');
  const Z = { x: rooms[zi].cx, z: rooms[zi].cz };
  if (g[Z.z][Z.x] !== '.') throw gen_fail('lockdown centre not open');
  g[Z.z][Z.x] = 'Z';

  const reserved = new Set([key(P.x, P.z), key(X.x, X.z), key(Z.x, Z.z)]);
  const near_wall = (x, z) => WALKABLE_4.some(([dx, dz]) => g[z + dz][x + dx] === '#');

  // ---------------- pillars: single wall cells inside rooms, off the corridor cross
  const pillar_rooms = shuffle(rooms.map((_, i) => i).filter((i) => i !== si && i !== ei && i !== zi));
  let pillars_left = spec.pillars * 2 + 2; // cover to break line of sight in the bigger halls
  for (const i of pillar_rooms) {
    if (pillars_left <= 0) break;
    const r = rooms[i];
    const want = pillars_left >= 2 && rnd() < 0.45 ? 2 : 1;
    let placed = 0;
    for (let t = 0; t < 30 && placed < want; t++) {
      const x = r.x + 1 + ri(r.w - 2), z = r.z + 1 + ri(r.h - 2);
      if (x === r.cx || z === r.cz) continue;
      if (g[z][x] !== '.') continue;
      if (reserved.has(key(x, z))) continue;
      // keep pillars free-standing: all 8 neighbours must be open floor
      let open = true;
      for (let dz = -1; dz <= 1 && open; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        if (g[z + dz][x + dx] !== '.') { open = false; break; }
      }
      if (!open) continue;
      g[z][x] = '#';
      placed++; pillars_left--;
    }
  }

  // ---------------- the gate arena: cover and jump pads laid out in mirror symmetry around the gate
  {
    const r = rooms[ei], dx = 2 + ri(2), plan = ri(4);
    const mirror = (ox, oz) => [[X.x - ox, X.z - oz], [X.x + ox + 1, X.z - oz], [X.x - ox, X.z + oz + 1], [X.x + ox + 1, X.z + oz + 1]].filter(([x, z]) => interior(r, x, z) && g[z][x] === '.');
    const cover = mirror(dx, 2);
    const use = plan === 0 ? cover : plan === 1 ? [cover[0], cover[3]] : plan === 2 ? [cover[1], cover[2]] : [];
    for (const c of use) if (c) { g[c[1]][c[0]] = '#'; reserved.add(key(c[0], c[1])); }
    const pads = mirror(dx + 1, 1).filter(([x, z]) => !near_wall(x, z));
    for (const c of rnd() < 0.5 ? [pads[0], pads[3]] : [pads[1], pads[2]]) if (c) { g[c[1]][c[0]] = '^'; reserved.add(key(c[0], c[1])); }
  }

  // can every dry floor cell be reached from the spawn without stepping in lava?
  function dry_connected() {
    const seen = new Uint8Array(W * H), q = [key(P.x, P.z)];
    seen[q[0]] = 1;
    for (let i = 0; i < q.length; i++) {
      const x = q[i] % W, z = (q[i] - x) / W;
      for (const [dx, dz] of WALKABLE_4) {
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        const k = key(nx, nz);
        if (seen[k] || g[nz][nx] === '#' || g[nz][nx] === '~') continue;
        seen[k] = 1; q.push(k);
      }
    }
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (g[z][x] !== '#' && g[z][x] !== '~' && !seen[key(x, z)]) return false;
    return true;
  }

  // ---------------- lava pools: quadrant-aligned patches in the wider rooms
  let lava_left = spec.lava;
  if (lava_left > 0) {
    const order = shuffle(rooms.map((_, i) => i).filter((i) => i !== si && i !== ei));
    for (let pass = 0; pass < 4 && lava_left > 0; pass++) {
      for (const i of order) {
        if (lava_left <= 0) break;
        const r = rooms[i];
        const quads = [
          [r.x + 1, r.z + 1, r.cx - 1, r.cz - 1],
          [r.cx + 1, r.z + 1, r.x + r.w - 2, r.cz - 1],
          [r.x + 1, r.cz + 1, r.cx - 1, r.z + r.h - 2],
          [r.cx + 1, r.cz + 1, r.x + r.w - 2, r.z + r.h - 2],
        ].filter((q) => q[2] >= q[0] && q[3] >= q[1]);
        if (!quads.length) continue;
        shuffle(quads);
        for (const q of quads) {
          if (lava_left <= 0) break;
          const qw = q[2] - q[0] + 1, qh = q[3] - q[1] + 1;
          const pw = Math.min(qw, 1 + ri(Math.min(qw, 3)));
          const ph = Math.min(qh, 1 + ri(Math.min(qh, 3)));
          if (pw * ph > lava_left + 2) continue;
          const x0 = q[0] + ri(qw - pw + 1), z0 = q[1] + ri(qh - ph + 1);
          // only start a pool on clean floor; skip if the patch would clip a pillar/reserved cell
          let clean = true;
          for (let z = z0; z < z0 + ph && clean; z++) for (let x = x0; x < x0 + pw; x++) if (g[z][x] !== '.') { clean = false; break; }
          if (!clean) continue;
          for (let z = z0; z < z0 + ph; z++) for (let x = x0; x < x0 + pw; x++) g[z][x] = '~';
          if (!dry_connected()) {
            for (let z = z0; z < z0 + ph; z++) for (let x = x0; x < x0 + pw; x++) g[z][x] = '.';
            continue;
          }
          lava_left -= pw * ph;
          break; // one pool per room per pass
        }
      }
    }
  }

  // ---------------- placement helpers
  const cd = (c) => Math.hypot(c.x - P.x, c.z - P.z);
  const free = (x, z) => g[z][x] === '.' && !reserved.has(key(x, z));
  function cells(pred) {
    const out = [];
    for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) {
      if (!free(x, z)) continue;
      if (pred && !pred(x, z)) continue;
      out.push({ x, z });
    }
    return out;
  }
  function place(ch, pred, fallback_ok = true) {
    let list = cells(pred);
    if (!list.length && fallback_ok) list = cells(ch === 'H' ? (x, z) => room_at(x, z) !== rooms[ei] : null);
    if (!list.length) return null;
    const c = pick(list);
    g[c.z][c.x] = ch;
    reserved.add(key(c.x, c.z));
    return c;
  }
  const near_reserved = (x, z, r = 1) => {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (reserved.has(key(x + dx, z + dz))) return true;
    }
    return false;
  };
  const near_char = (x, z, ch) => {
    for (const [dx, dz] of WALKABLE_4) if (g[z + dz][x + dx] === ch) return true;
    return false;
  };
  const any_room = (x, z) => !!room_at(x, z);
  const room_inner = (x, z) => {
    for (const r of rooms) if (interior(r, x, z)) return true;
    return false;
  };

  // ---------------- weapons: guaranteed, at least 12 cells out, inside rooms
  for (const wch of spec.weapons) {
    const c = place(wch, (x, z) => cd({ x, z }) >= 12 && room_inner(x, z) && !near_reserved(x, z, 1))
      || place(wch, (x, z) => cd({ x, z }) >= 8 && any_room(x, z));
    if (!c) throw gen_fail('weapon placement');
  }

  // ---------------- pickups: spread around the map
  for (const [ch, n] of Object.entries(spec.pick)) {
    for (let k = 0; k < n; k++) {
      const minD = ch === '+' || ch === 'm' ? 8 : 6;
      place(ch, (x, z) => cd({ x, z }) >= minD && any_room(x, z) && !near_reserved(x, z, 1));
    }
  }

  // ---------------- jump pads out in the halls
  for (let k = 0, n = 2 + ri(3); k < n; k++) place('^', (x, z) => cd({ x, z }) >= 5 && room_inner(x, z) && room_at(x, z) !== rooms[ei] && !near_wall(x, z) && !near_reserved(x, z, 1), false);

  // ---------------- vents: spread across distinct rooms, away from the spawn, the lockdown core and the gate arena
  {
    const vrooms = shuffle(rooms.map((_, i) => i).filter((i) => i !== si && i !== zi && i !== ei));
    let placed_v = 0;
    for (let k = 0; k < vrooms.length && placed_v < spec.vents; k++) {
      const r = rooms[vrooms[k]];
      const opts = cells((x, z) => room_at(x, z) === r && interior(r, x, z) && cd({ x, z }) >= 10 && !near_reserved(x, z, 1));
      if (!opts.length) continue;
      const c = pick(opts);
      g[c.z][c.x] = 'H'; reserved.add(key(c.x, c.z));
      placed_v++;
    }
    // top up in any open room if distinct-room placement ran out
    while (placed_v < spec.vents) {
      const c = place('H', (x, z) => cd({ x, z }) >= 8 && room_inner(x, z) && room_at(x, z) !== rooms[ei] && !near_reserved(x, z, 1) && !near_char(x, z, 'Z'));
      if (!c) throw gen_fail('vent placement');
      placed_v++;
    }
  }

  // ---------------- barrels: mid range, never on top of anything
  for (let k = 0; k < spec.barrels; k++) {
    place('o', (x, z) => cd({ x, z }) >= 7 && !near_reserved(x, z, 1) && (any_room(x, z) || rnd() < 0.25));
  }

  // ---------------- hostiles: one boss per room, the rest round-robin across rooms so the rush comes from every angle
  const bossRooms = [];
  const hostile_rooms = shuffle(rooms.map((_, i) => i).filter((i) => i !== si && i !== ei)); // the arena stays empty until its keeper rises
  const room_cells = (ri, pred) => cells((x, z) => room_at(x, z) === rooms[ri] && pred(x, z));
  const roster = [];
  // the sector's threat budget, spent through this seed's theme: same danger, different company
  const theme = index === 0 ? pick(THEMES.filter((t) => t.id === 'mixed' || t.id === 'horde' || t.id === 'choir')) : pick(THEMES);
  {
    const types = Object.keys(spec.enemies).filter((t) => t !== 't');
    let budget = types.reduce((a, t) => a + THREAT[t] * spec.enemies[t], 0) * (0.94 + rnd() * 0.18);
    const wt = types.map((t) => spec.enemies[t] * (theme.mul[t] || 1)), sum = wt.reduce((a, b) => a + b, 0);
    for (const t of types) { roster.push(t); budget -= THREAT[t]; } // at least one of each
    while (budget > 0) { let r = rnd() * sum, k = 0; while (k < wt.length - 1 && (r -= wt[k]) > 0) k++; roster.push(types[k]); budget -= THREAT[types[k]]; }
    for (let k = 0; k < spec.enemies.t; k++) roster.push('t');
  }
  shuffle(roster);
  // tyrants first so each gets its own hall
  roster.sort((a, b) => (a === 't' ? -1 : 0) - (b === 't' ? -1 : 0));
  const usedBossRooms = new Set();
  let nonT = 0;
  for (const t of roster) {
    let c = null;
    if (t === 't') {
      // tyrant: open fighting square, far from spawn, distinct room per boss, never the lockdown core
      const cand = hostile_rooms.filter((i) => !usedBossRooms.has(i) && i !== zi);
      for (let a = 0; a < cand.length && !c; a++) {
        const ri = cand[(a + bossRooms.length) % cand.length];
        const opts = room_cells(ri, (x, z) => cd({ x, z }) >= 12 && interior(rooms[ri], x, z) && !near_reserved(x, z, 2)
          && WALKABLE_4.every(([dx, dz]) => g[z + dz][x + dx] === '.'));
        if (opts.length) {
          c = pick(opts); usedBossRooms.add(ri);
          g[c.z][c.x] = 't'; reserved.add(key(c.x, c.z));
          const r = rooms[ri];
          bossRooms.push({ x: r.x, z: r.z, w: r.w, h: r.h });
        }
      }
      // relaxed pass: any open square in an unused room
      for (let a = 0; a < cand.length && !c; a++) {
        const ri = cand[a];
        const opts = room_cells(ri, (x, z) => cd({ x, z }) >= 9 && !near_reserved(x, z, 1)
          && WALKABLE_4.every(([dx, dz]) => g[z + dz][x + dx] === '.'));
        if (opts.length) {
          c = pick(opts); usedBossRooms.add(ri);
          g[c.z][c.x] = 't'; reserved.add(key(c.x, c.z));
          const r = rooms[ri];
          bossRooms.push({ x: r.x, z: r.z, w: r.w, h: r.h });
        }
      }
    } else if (t === 'w') {
      const order = hostile_rooms.slice();
      for (let a = 0; a < order.length && !c; a++) {
        const ri = order[(nonT + a) % order.length];
        const opts = room_cells(ri, (x, z) => cd({ x, z }) >= 9 && interior(rooms[ri], x, z) && !near_reserved(x, z, 1));
        if (opts.length) { c = pick(opts); g[c.z][c.x] = 'w'; reserved.add(key(c.x, c.z)); }
      }
    } else {
      // spread: walk rooms from a rotating cursor so consecutive spawns land in different halls
      const minD = t === 'h' ? 9 : 11;
      for (let a = 0; a < hostile_rooms.length && !c; a++) {
        const ri = hostile_rooms[(nonT + a) % hostile_rooms.length];
        const opts = room_cells(ri, (x, z) => cd({ x, z }) >= minD && !near_reserved(x, z, 1));
        if (opts.length) { c = pick(opts); g[c.z][c.x] = t; reserved.add(key(c.x, c.z)); }
      }
    }
    if (!c) {
      const out = (x, z) => cd({ x, z }) >= 8 && room_at(x, z) !== rooms[ei];
      c = place(t, (x, z) => out(x, z) && any_room(x, z) && !near_reserved(x, z, 1), false)
        || place(t, (x, z) => out(x, z) && (t !== 't' || any_room(x, z)), false);
      if (c && t === 't' && bossRooms.length === 0) {
        const r = room_at(c.x, c.z);
        bossRooms.push(r ? { x: r.x, z: r.z, w: r.w, h: r.h } : null);
      }
    }
    if (!c) throw gen_fail('enemy placement ' + t);
    if (t !== 't') nonT++;
  }

  // every tyrant must own a room rect so its hall can trigger on entry (fallback placements included)
  {
    const have = (x, z) => bossRooms.some((r) => x >= r.x && x < r.x + r.w && z >= r.z && z < r.z + r.h);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      if (g[z][x] !== 't' || have(x, z)) continue;
      // grow the nearest room around the tyrant: use the room that contains it, else a 3x3 box clipped to open cells
      const r = room_at(x, z);
      if (r) bossRooms.push({ x: r.x, z: r.z, w: r.w, h: r.h });
      else {
        let x0 = x, x1 = x, z0 = z, z1 = z;
        const open = (cx, cz) => cx > 0 && cz > 0 && cx < W - 1 && cz < H - 1 && g[cz][cx] !== '#' && g[cz][cx] !== 'B';
        while (x1 - x0 < 5 && open(x1 + 1, z)) x1++;
        while (x - x0 < 5 && open(x0 - 1, z)) x0--;
        while (z1 - z0 < 5 && open(x, z1 + 1)) z1++;
        while (z - z0 < 5 && open(x, z0 - 1)) z0--;
        bossRooms.push({ x: x0, z: z0, w: x1 - x0 + 1, h: z1 - z0 + 1 });
      }
    }
  }

  // ---------------- raised ground: corner balconies in the halls. Digits index FLOOR_LEVELS in world.js.
  // They stay off the corridor cross so doorways are never blocked, and off anything that must sit on the floor.
  const ht = []; for (let z = 0; z < H; z++) ht.push(new Array(W).fill(0));
  {
    const raisable = (x, z) => '.+maAKsRCufdSVLJNYWeibhw'.includes(g[z][x]);
    const order = shuffle(rooms.map((_, i) => i).filter((i) => i !== si && i !== ei));
    let left = Math.ceil(order.length * 0.75), towers = index === 0 ? 1 : 3;
    for (const i of order) {
      if (left <= 0) break;
      const r = rooms[i], x9 = r.x + r.w - 1, z9 = r.z + r.h - 1;
      // [corner x, corner z, direction into the room, cells available before the cross]
      const corners = shuffle([
        [r.x, r.z, 1, 1, r.cx - r.x, r.cz - r.z], [x9, r.z, -1, 1, x9 - r.cx - 1, r.cz - r.z],
        [r.x, z9, 1, -1, r.cx - r.x, z9 - r.cz - 1], [x9, z9, -1, -1, x9 - r.cx - 1, z9 - r.cz - 1],
      ]);
      let made = 0;
      const want = i !== ei && r.w * r.h >= 35 ? 2 : 1;
      for (const [x0, z0, sx, sz, mw, mh] of corners) {
        if (made >= want) break;
        let best = null;
        for (let w = 1; w <= Math.min(4, mw); w++) for (let h = 1; h <= Math.min(3, mh); h++) {
          if (w * h < 2) continue;
          let ok = true;
          for (let a = 0; a < w && ok; a++) for (let b = 0; b < h; b++) if (!raisable(x0 + a * sx, z0 + b * sz)) { ok = false; break; }
          if (ok && (!best || w * h > best.w * best.h)) best = { w, h };
        }
        if (!best) continue;
        for (let a = 0; a < best.w; a++) for (let b = 0; b < best.h; b++) ht[z0 + b * sz][x0 + a * sx] = 2;
        // a second tier in the corner of the bigger ones
        if (towers > 0 && best.w * best.h >= 4 && !'eibh'.includes(g[z0][x0])) { ht[z0][x0] = 3; towers--; }
        // and a half step at the open end, so there is a way up without jumping
        const ex = x0 + best.w * sx;
        if (best.w < mw && raisable(ex, z0)) ht[z0][ex] = 1;
        made++;
      }
      if (made) left--;
    }
    // worth climbing for: move a few supplies up there
    const tops = [], low = [];
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      if (ht[z][x] >= 2 && g[z][x] === '.') tops.push({ x, z, h: ht[z][x] });
      else if (!ht[z][x] && 'maRCfdSVLJNYW'.includes(g[z][x])) low.push({ x, z });
    }
    shuffle(tops).sort((a, b) => b.h - a.h); shuffle(low);
    tops.splice(3, 0, ...alcoves.filter((c) => g[c.z][c.x] === '.' && !ht[c.z][c.x]).slice(0, 2));
    for (let k = 0; k < Math.min(5, tops.length, low.length); k++) { g[tops[k].z][tops[k].x] = g[low[k].z][low[k].x]; g[low[k].z][low[k].x] = '.'; }
  }

  // ---------------- sanity: one connected walkable region from P
  for (const ch of ['P', 'X', 'Z']) if (!g.some((r) => r.includes(ch))) throw gen_fail('missing ' + ch);
  const chk = flood_reach(g, [P.x, P.z]);
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (g[z][x] !== '#' && !chk.seen[key(x, z)]) throw gen_fail('unreachable cell at ' + x + ',' + z);
  }

  // ---------------- accent walls (after the connectivity check so they never read as floor)
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (g[z][x] === '#' && rnd() < spec.matB) g[z][x] = 'B';
  }
  return { rows: g.map((r) => r.join('')), bossRooms: bossRooms.filter(Boolean), heights: ht.map((r) => r.join('')), rooms: rooms.map((r) => ({ x: r.x, z: r.z, w: r.w, h: r.h })), theme, layout: layout.id, arena: { x: rooms[ei].x, z: rooms[ei].z, w: rooms[ei].w, h: rooms[ei].h } };
}

// Public entry: retries a few seeds if a layout fails sanity (rare).
export function generate_level(index, base, seed) {
  let seed2 = (seed >>> 0) || 1;
  let gen = null;
  let lastErr = null;
  for (let attempt = 0; attempt < 24 && !gen; attempt++) {
    try {
      gen = try_generate(index, seed2);
    } catch (e) {
      if (!e.gen) throw e;
      lastErr = e;
      seed2 = hash_str(String(seed2) + ':' + attempt);
    }
  }
  if (!gen) throw lastErr || new Error('gen: failed');
  // surface dressing: the main wall keeps the sector's identity, the accents and light drift per seed
  const rnd = mulberry32(hash_str(seed2 + ':dress')), one = (a) => a[Math.floor(rnd() * a.length)];
  const dress = {
    B: rnd() < 0.55 ? one(['brick', 'metal', 'flesh', 'rune', 'obsidian', 'tech']) : null,
    floor: rnd() < 0.35 ? one(['stone', 'metal', 'ash', 'grate']) : null,
    hue: (rnd() - 0.5) * 0.09, light: 0.94 + rnd() * 0.14,
  };
  const out = { ...base, dress, theme: gen.theme, layout: gen.layout, arena: gen.arena, wallH: base.wallH + 1.2, heights: gen.heights, rooms: gen.rooms, rows: gen.rows, boss_rooms: gen.bossRooms, seed: seed >>> 0, gen_seed: seed2 };
  return out;
}





