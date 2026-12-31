// World: turns an ASCII level into textured geometry + collision + flow-field pathing.
import * as THREE from 'three';
import { CELL, WALL_CHARS } from './levels.js';

const PALETTES = [
  { wall: { '#': 'stone', B: 'brick' }, floor: 'stone', ceil: 'rock', lava: 'lava', lavaLight: 0xff6a22, ceilTint: 0x8f8f96 },          // 0 Bloodworks
  { wall: { '#': 'tech', B: 'metal' }, floor: 'metal', ceil: 'metal', lava: 'lava', lavaLight: 0xff6a22, ceilTint: 0x8f8f96 },        // 1 Furnace Pits
  { wall: { '#': 'rune', B: 'flesh' }, floor: 'ash', ceil: 'flesh', lava: 'lava', lavaLight: 0xff6a22, ceilTint: 0x8f8f96 },          // 2 Throne of Ash
  { wall: { '#': 'bone', B: 'rune' }, floor: 'ivory', ceil: 'ribs', lava: 'lava', lavaLight: 0xff8a3a, ceilTint: 0x9a948c },          // 3 Bone Cathedral
  { wall: { '#': 'toxic', B: 'metal' }, floor: 'grate', ceil: 'toxic', lava: 'acid', lavaLight: 0x7dff5a, ceilTint: 0x7c8f84 },       // 4 Toxic Pit
  { wall: { '#': 'gold', B: 'obsidian' }, floor: 'marble', ceil: 'star', lava: 'lava', lavaLight: 0xffb040, ceilTint: 0x9a9078 },    // 5 Gilded Vault
  { wall: { '#': 'obsidian', B: 'flesh' }, floor: 'glass', ceil: 'void', lava: 'plasma', lavaLight: 0xa855ff, ceilTint: 0x8a80a8 },  // 6 The Abyss
];

const PICKUP_CHARS = {
  '+': 'medkit', m: 'medkit_big', a: 'armor', A: 'ammo', K: 'belt', s: 'shells', R: 'rockets', C: 'cells',
  S: 'scattergun', V: 'vulcan', L: 'nova',
};
const ENEMY_CHARS = { e: 'grunt', i: 'imp', b: 'brute', t: 'tyrant', h: 'hound', w: 'wisp' };

function repeat_tex(tex, rx, ry) {
  const t = tex.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

export class World {
  constructor(scene, level_index, level, textures) {
    this.scene = scene;
    this.level = level;
    this.level_index = level_index;
    this.textures = textures;
    this.palette = PALETTES[level_index % PALETTES.length];
    this.rows = level.rows;
    this.h = level.rows.length;
    this.w = level.rows[0].length;
    this.wallH = level.wallH;
    this.ox = -this.w * CELL / 2;
    this.oz = -this.h * CELL / 2;
    const n = this.w * this.h;
    this.solid = new Uint8Array(n);
    this.lava = new Uint8Array(n);
    this.lava_cells = [];
    this.enemy_spawns = [];
    this.pickup_spawns = [];
    this.barrel_spawns = [];
    this.vent_spawns = [];
    this.lockdown = null;
    this.boss_rooms = level.boss_rooms || [];
    this.spawn = { x: 0, z: 0 };
    this.exit_cx = 0; this.exit_cz = 0;
    this.flow = new Int32Array(n).fill(-2);
    // three lane fields: 0 = direct to player, 1 = right flank, 2 = left flank
    this.flows = [this.flow, new Int32Array(n), new Int32Array(n)];
    this.flow_dist = new Float32Array(n);
    this._heap_i = new Int32Array(n * 4);
    this._heap_d = new Float32Array(n * 4);
    this.group = new THREE.Group();
    this.disposables = [];
    this._parse();
    this._build();
    scene.add(this.group);
  }

  idx(cx, cz) { return cz * this.w + cx; }
  in_bounds(cx, cz) { return cx >= 0 && cz >= 0 && cx < this.w && cz < this.h; }
  cell_center(cx, cz) { return { x: this.ox + (cx + 0.5) * CELL, z: this.oz + (cz + 0.5) * CELL }; }
  cell_of(x, z) { return { cx: Math.floor((x - this.ox) / CELL), cz: Math.floor((z - this.oz) / CELL) }; }
  is_solid(cx, cz) { return !this.in_bounds(cx, cz) || this.solid[this.idx(cx, cz)] === 1; }
  is_solid_at(x, z) { const c = this.cell_of(x, z); return this.is_solid(c.cx, c.cz); }
  is_lava_cell(cx, cz) { return this.in_bounds(cx, cz) && this.lava[this.idx(cx, cz)] === 1; }

  _parse() {
    for (let cz = 0; cz < this.h; cz++) {
      const row = this.rows[cz];
      for (let cx = 0; cx < this.w; cx++) {
        const ch = row[cx];
        const i = this.idx(cx, cz);
        if (WALL_CHARS.has(ch)) { this.solid[i] = 1; continue; }
        const p = this.cell_center(cx, cz);
        if (ch === '~') { this.lava[i] = 1; this.lava_cells.push({ cx, cz }); continue; }
        if (ch === 'P') { this.spawn = { x: p.x, z: p.z }; continue; }
        if (ch === 'X') { this.exit_cx = cx; this.exit_cz = cz; this.exit = p; continue; }
        if (ENEMY_CHARS[ch]) { this.enemy_spawns.push({ type: ENEMY_CHARS[ch], cx, cz, x: p.x, z: p.z }); continue; }
        if (PICKUP_CHARS[ch]) { this.pickup_spawns.push({ type: PICKUP_CHARS[ch], cx, cz, x: p.x, z: p.z }); continue; }
        if (ch === 'o') { this.barrel_spawns.push({ cx, cz, x: p.x, z: p.z }); continue; }
        if (ch === 'H') { this.vent_spawns.push({ cx, cz, x: p.x, z: p.z }); continue; }
        if (ch === 'Z') { this.lockdown = { cx, cz, x: p.x, z: p.z }; continue; }
      }
    }
    if (!this.exit) { this.exit_cx = this.w - 2; this.exit_cz = this.h - 2; this.exit = this.cell_center(this.exit_cx, this.exit_cz); }
  }

  _build() {
    const { w, h, ox, oz, wallH, palette, textures } = this;
    // ---------------- walls, merged per material
    const mats = {};
    const add_vert = (m, x, y, z, nx, ny, nz, u, v) => {
      m.pos.push(x, y, z); m.norm.push(nx, ny, nz); m.uv.push(u, v);
    };
    const add_quad = (m, a, b, c, d, n) => {
      const i = m.pos.length / 3;
      for (const [p, uv] of [[a, [0, 0]], [b, [1, 0]], [c, [1, wallH / CELL]], [d, [0, wallH / CELL]]]) {
        add_vert(m, p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1]);
      }
      m.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let cz = 0; cz < h; cz++) for (let cx = 0; cx < w; cx++) {
      if (!this.solid[this.idx(cx, cz)]) continue;
      const mat_name = palette.wall[this.rows[cz][cx]] || 'stone';
      if (!mats[mat_name]) mats[mat_name] = { pos: [], norm: [], uv: [], idx: [] };
      const m = mats[mat_name];
      const x0 = ox + cx * CELL, x1 = x0 + CELL, z0 = oz + cz * CELL, z1 = z0 + CELL;
      for (const [dx, dz] of dirs) {
        const nx = cx + dx, nz = cz + dz;
        if (this.is_solid(nx, nz)) continue;
        if (dx === 1) add_quad(m, [x1, 0, z1], [x1, 0, z0], [x1, wallH, z0], [x1, wallH, z1], [1, 0, 0]);
        else if (dx === -1) add_quad(m, [x0, 0, z0], [x0, 0, z1], [x0, wallH, z1], [x0, wallH, z0], [-1, 0, 0]);
        else if (dz === 1) add_quad(m, [x0, 0, z1], [x1, 0, z1], [x1, wallH, z1], [x0, wallH, z1], [0, 0, 1]);
        else add_quad(m, [x1, 0, z0], [x0, 0, z0], [x0, wallH, z0], [x1, wallH, z0], [0, 0, -1]);
      }
    }
    for (const name of Object.keys(mats)) {
      const m = mats[name];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(m.norm, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2));
      geo.setIndex(m.idx);
      const mat = new THREE.MeshLambertMaterial({ map: textures.wall[name], side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      this.disposables.push(geo, mat);
    }

    // ---------------- floor
    const ftex = repeat_tex(textures.floor[palette.floor], w, h);
    const fmat = new THREE.MeshLambertMaterial({ map: ftex });
    const fgeo = new THREE.PlaneGeometry(w * CELL, h * CELL, 1, 1);
    const floor = new THREE.Mesh(fgeo, fmat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    this.group.add(floor);
    this.disposables.push(ftex, fmat, fgeo);

    // ---------------- ceiling
    const ctex = repeat_tex(textures.ceil[palette.ceil], w * 0.75, h * 0.75);
    const cmat = new THREE.MeshLambertMaterial({ map: ctex, color: palette.ceilTint || 0x8f8f96, side: THREE.DoubleSide });
    const cgeo = new THREE.PlaneGeometry(w * CELL, h * CELL, 1, 1);
    const ceil = new THREE.Mesh(cgeo, cmat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, wallH, 0);
    this.group.add(ceil);
    this.disposables.push(ctex, cmat, cgeo);

    // ---------------- lava: merged quads with per-cell UVs so we can scroll the texture
    if (this.lava_cells.length) {
      const lsrc = (textures.lava_variants && textures.lava_variants[palette.lava]) || textures.lava;
      const ltex = lsrc.clone();
      ltex.wrapS = ltex.wrapT = THREE.RepeatWrapping;
      ltex.repeat.set(1, 1);
      ltex.needsUpdate = true;
      this.lava_tex = ltex;
      const pos = [], uv = [], idx = [];
      let vi = 0;
      const y = 0.045;
      for (const { cx, cz } of this.lava_cells) {
        const x0 = ox + cx * CELL, x1 = x0 + CELL, z0 = oz + cz * CELL, z1 = z0 + CELL;
        pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
        uv.push(0, 0, 1, 0, 1, 1, 0, 1);
        idx.push(vi, vi + 2, vi + 1, vi, vi + 3, vi + 2);
        vi += 4;
      }
      const lgeo = new THREE.BufferGeometry();
      lgeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      lgeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      lgeo.setIndex(idx);
      lgeo.computeVertexNormals();
      const lmat = new THREE.MeshBasicMaterial({ map: ltex, side: THREE.DoubleSide });
      const lmesh = new THREE.Mesh(lgeo, lmat);
      this.group.add(lmesh);
      this.disposables.push(ltex, lmat, lgeo);
      // glow lights over the magma (max 3, spread out)
      const picks = [];
      for (const c of this.lava_cells) {
        const p = this.cell_center(c.cx, c.cz);
        if (!picks.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 14)) picks.push(p);
        if (picks.length >= 3) break;
      }
      for (const p of picks) {
        const l = new THREE.PointLight(palette.lavaLight || 0xff6a22, 26, 18, 1.8);
        l.position.set(p.x, 1.4, p.z);
        this.group.add(l);
      }
    }

    // ---------------- exit gate
    const ep = this.exit;
    this.exit_pad_mat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, side: THREE.DoubleSide });
    const pgeo = new THREE.PlaneGeometry(CELL * 0.86, CELL * 0.86);
    const pad = new THREE.Mesh(pgeo, this.exit_pad_mat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(ep.x, 0.07, ep.z);
    this.group.add(pad);
    this.disposables.push(pgeo, this.exit_pad_mat);
    this.exit_glow_mat = new THREE.SpriteMaterial({ map: textures.glow.red, color: 0xff3322, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    const eg = new THREE.Sprite(this.exit_glow_mat);
    eg.position.set(ep.x, 1.6, ep.z);
    eg.scale.set(4.5, 4.5, 1);
    this.group.add(eg);
    this.exit_glow = eg;
    this.disposables.push(this.exit_glow_mat);
    this.exit_light = new THREE.PointLight(0xff3322, 22, 16, 1.8);
    this.exit_light.position.set(ep.x, 2.2, ep.z);
    this.group.add(this.exit_light);
    // exit beacon pillars (emissive strips framing the pad)
    this.exit_unlocked = false;
  }

  set_exit_unlocked(v) {
    if (this.exit_unlocked === v) return;
    this.exit_unlocked = v;
    // RED = sealed, GREEN = tithe paid / gate open. Pad, glow, light and beacon strip all flip together.
    this.exit_pad_mat.color.setHex(v ? 0x36ff7a : 0xff2a1a);
    this.exit_glow_mat.map = v ? this.textures.glow.green : this.textures.glow.red;
    this.exit_glow_mat.color.setHex(v ? 0x55ff88 : 0xff3322);
    this.exit_glow_mat.opacity = v ? 0.62 : 0.5;
    this.exit_glow_mat.needsUpdate = true;
    this.exit_light.color.setHex(v ? 0x44ff77 : 0xff3322);
    this.exit_light.intensity = v ? 34 : 20;
  }

  update(dt, t) {
    if (this.lava_tex) {
      this.lava_tex.offset.x = t * 0.035 % 1;
      this.lava_tex.offset.y = (Math.sin(t * 0.6) * 0.02 + t * 0.02) % 1;
    }
    if (this.exit_glow) {
      // sealed gate: fast urgent red pulse. open gate: slow steady green swell.
      const rate = this.exit_unlocked ? 2.2 : 5.2;
      const s = (this.exit_unlocked ? 4.4 : 4.0) + Math.sin(t * rate) * (this.exit_unlocked ? 0.35 : 0.65);
      this.exit_glow.scale.set(s, s, 1);
      this.exit_light.intensity = (this.exit_unlocked ? 34 : 22) + Math.sin(t * rate) * (this.exit_unlocked ? 4 : 9);
      this.exit_glow_mat.opacity = (this.exit_unlocked ? 0.62 : 0.5) + Math.sin(t * rate) * 0.14;
    }
  }

  // push a circle (x,z,r) out of solid cells; returns corrected [x,z]
  resolve_circle(x, z, r) {
    for (let iter = 0; iter < 2; iter++) {
      const c0 = Math.floor((x - r - this.ox) / CELL), c1 = Math.floor((x + r - this.ox) / CELL);
      const r0 = Math.floor((z - r - this.oz) / CELL), r1 = Math.floor((z + r - this.oz) / CELL);
      for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) {
        if (!this.is_solid(cx, cz)) continue;
        const minx = this.ox + cx * CELL, maxx = minx + CELL;
        const minz = this.oz + cz * CELL, maxz = minz + CELL;
        const nx = Math.max(minx, Math.min(x, maxx)), nz = Math.max(minz, Math.min(z, maxz));
        const dx = x - nx, dz = z - nz, d2 = dx * dx + dz * dz;
        if (d2 < r * r - 1e-7) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2), push = r - d;
            x += (dx / d) * push; z += (dz / d) * push;
          } else {
            const l = x - minx, rr = maxx - x, t = z - minz, b = maxz - z;
            const m = Math.min(l, rr, t, b);
            if (m === l) x = minx - r; else if (m === rr) x = maxx + r; else if (m === t) z = minz - r; else z = maxz + r;
          }
        }
      }
    }
    return [x, z];
  }

  // grid DDA. (dx,dz) should be a unit-length 2D vector. Returns horizontal hit distance (<= maxDist).
  raycast(ox_, oz_, dx, dz, maxDist) {
    if (this.is_solid_at(ox_, oz_)) return 0;
    let cx = Math.floor((ox_ - this.ox) / CELL), cz = Math.floor((oz_ - this.oz) / CELL);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(CELL / dx) : Infinity;
    const tDeltaZ = dz !== 0 ? Math.abs(CELL / dz) : Infinity;
    let tMaxX, tMaxZ;
    if (dx !== 0) { const bx = this.ox + (cx + (dx > 0 ? 1 : 0)) * CELL; tMaxX = (bx - ox_) / dx; } else tMaxX = Infinity;
    if (dz !== 0) { const bz = this.oz + (cz + (dz > 0 ? 1 : 0)) * CELL; tMaxZ = (bz - oz_) / dz; } else tMaxZ = Infinity;
    let t = 0;
    for (let guard = 0; guard < 512; guard++) {
      if (tMaxX < tMaxZ) { t = tMaxX; tMaxX += tDeltaX; cx += stepX; }
      else { t = tMaxZ; tMaxZ += tDeltaZ; cz += stepZ; }
      if (t > maxDist) return maxDist;
      if (this.is_solid(cx, cz)) return t;
    }
    return maxDist;
  }

  los(x1, z1, x2, z2) {
    const dx = x2 - x1, dz = z2 - z1;
    const d = Math.hypot(dx, dz);
    if (d < 0.001) return true;
    return this.raycast(x1, z1, dx / d, dz / d, d) >= d - 0.05;
  }

  // nearest walkable cell to (cx,cz), searched in rings up to 4 cells out
  _nearest_open(cx, cz) {
    cx = Math.max(0, Math.min(this.w - 1, cx)); cz = Math.max(0, Math.min(this.h - 1, cz));
    if (!this.solid[this.idx(cx, cz)]) return this.idx(cx, cz);
    for (let r = 1; r <= 4; r++) {
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        const x = cx + dx, z = cz + dz;
        if (x < 0 || z < 0 || x >= this.w || z >= this.h) continue;
        if (!this.solid[this.idx(x, z)]) return this.idx(x, z);
      }
    }
    return -1;
  }

  // 8-neighbour Dijkstra into `flow` with a binary heap. No corner cutting, lava costs 6.
  _dijkstra(flow, start) {
    const n = this.w * this.h, dist = this.flow_dist, hi = this._heap_i, hd = this._heap_d;
    dist.fill(Infinity); flow.fill(-2);
    if (start < 0 || this.solid[start]) return false;
    dist[start] = 0; flow[start] = -1;
    let hn = 0;
    const push = (i, d) => {
      let k = hn++; hi[k] = i; hd[k] = d;
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (hd[p] <= hd[k]) break;
        const ti = hi[p], td = hd[p]; hi[p] = hi[k]; hd[p] = hd[k]; hi[k] = ti; hd[k] = td; k = p;
      }
    };
    const pop = () => {
      const top = hi[0]; hn--;
      if (hn > 0) {
        hi[0] = hi[hn]; hd[0] = hd[hn];
        let k = 0;
        for (;;) {
          const l = k * 2 + 1, r = l + 1; let m = k;
          if (l < hn && hd[l] < hd[m]) m = l;
          if (r < hn && hd[r] < hd[m]) m = r;
          if (m === k) break;
          const ti = hi[m], td = hd[m]; hi[m] = hi[k]; hd[m] = hd[k]; hi[k] = ti; hd[k] = td; k = m;
        }
      }
      return top;
    };
    push(start, 0);
    while (hn > 0) {
      const cur = pop();
      const cd = dist[cur];
      const bx = cur % this.w, bz = (cur - bx) / this.w;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = bx + dx, nz = bz + dz;
        if (!this.in_bounds(nx, nz)) continue;
        const ni = this.idx(nx, nz);
        if (this.solid[ni]) continue;
        // diagonals only when both orthogonals are open — keeps demons off wall corners
        if (dx && dz && (this.solid[this.idx(bx + dx, bz)] || this.solid[this.idx(bx, bz + dz)])) continue;
        const nd = cd + (dx && dz ? 1.4142 : 1) * (this.lava[ni] ? 6 : 1);
        if (nd < dist[ni]) { dist[ni] = nd; flow[ni] = cur; push(ni, nd); }
      }
    }
    return true;
  }

  // direct flow field toward (px,pz). Kept as the public single-field API.
  build_flow(px, pz) {
    const c = this.cell_of(px, pz);
    this._dijkstra(this.flows[0], this._nearest_open(c.cx, c.cz));
  }

  // three lane fields around the player: direct, right flank, left flank
  build_flows(px, pz, yaw = 0) {
    const c = this.cell_of(px, pz);
    const mid = this._nearest_open(c.cx, c.cz);
    this._dijkstra(this.flows[0], mid);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const off = 3.4;
    const cr = this.cell_of(px + rx * off, pz + rz * off);
    const cl = this.cell_of(px - rx * off, pz - rz * off);
    const sr = this._nearest_open(cr.cx, cr.cz), sl = this._nearest_open(cl.cx, cl.cz);
    this._dijkstra(this.flows[1], sr >= 0 ? sr : mid);
    this._dijkstra(this.flows[2], sl >= 0 ? sl : mid);
  }

  // direction from (x,z) toward the player along lane flow field; null if unreachable
  flow_dir(x, z, lane = 0) {
    const c = this.cell_of(x, z);
    if (!this.in_bounds(c.cx, c.cz)) return null;
    const flow = lane < 0 ? this.flows[2] : lane > 0 ? this.flows[1] : this.flows[0];
    const i = this.idx(c.cx, c.cz);
    const next = flow[i];
    if (next === undefined || next < 0) return null;
    const nx = next % this.w, nz = (next - nx) / this.w;
    return this.cell_center(nx, nz);
  }

  dispose() {
    this.scene.remove(this.group);
    for (const d of this.disposables) { if (d && d.dispose) d.dispose(); }
    this.group.traverse((o) => { if (o.geometry && o.geometry.dispose && !this.disposables.includes(o.geometry)) o.geometry.dispose(); });
    this.disposables = [];
  }
}

