// World: turns an ASCII level into textured geometry + collision + flow-field pathing.
import * as THREE from 'three';
import { CELL, WALL_CHARS } from './levels.js';

import { MURAL_KINDS } from './menace.js';
import { hash_str } from './rng.js';

const PALETTES = [
  { wall: { '#': 'stone', B: 'brick' }, floor: 'stone', ceil: 'rock', lava: 'lava', lavaLight: 0xff6a22, ceilTint: 0x8f8f96 },          // 0 Bloodworks
  { wall: { '#': 'tech', B: 'metal' }, floor: 'metal', ceil: 'metal', lava: 'lava', lavaLight: 0xff6a22, ceilTint: 0x8f8f96 },        // 1 Furnace Pits
  { wall: { '#': 'rune', B: 'flesh' }, floor: 'ash', ceil: 'flesh', lava: 'lava', lavaLight: 0xff6a22, ceilTint: 0x8f8f96 },          // 2 Throne of Ash
  { wall: { '#': 'bone', B: 'rune' }, floor: 'ivory', ceil: 'rock', lava: 'lava', lavaLight: 0xff8a3a, ceilTint: 0x9a948c },          // 3 Bone Cathedral
  { wall: { '#': 'toxic', B: 'metal' }, floor: 'stone', ceil: 'rock', lava: 'acid', lavaLight: 0x7dff5a, ceilTint: 0x7c8f84 },       // 4 Toxic Pit
  { wall: { '#': 'gold', B: 'obsidian' }, floor: 'marble', ceil: 'rock', lava: 'lava', lavaLight: 0xffb040, ceilTint: 0x9a9078 },    // 5 Gilded Vault
  { wall: { '#': 'obsidian', B: 'flesh' }, floor: 'glass', ceil: 'void', lava: 'plasma', lavaLight: 0xa855ff, ceilTint: 0x8a80a8 },  // 6 The Abyss
];

const PICKUP_CHARS = {
  '+': 'medkit', m: 'medkit_big', a: 'armor', A: 'ammo', K: 'belt', s: 'shells', R: 'rockets', C: 'cells',
  S: 'scattergun', V: 'vulcan', L: 'nova', J: 'railgun', N: 'bouncer', u: 'slugs', Y: 'pyre', W: 'sawmill', f: 'fuel', d: 'saws',
};
const ENEMY_CHARS = { e: 'grunt', i: 'imp', b: 'brute', t: 'tyrant', h: 'hound', w: 'wisp' };

// floor, half step (walked up), ledge (jump or dash), tower (jump from a ledge)
export const FLOOR_LEVELS = [0, 0.55, 1.1, 2.2];

const ORNATE = new Set(['tech', 'metal', 'flesh', 'rune', 'bone', 'toxic', 'gold', 'obsidian']);

// Light is baked into the stone when a sector is built: a handful of real flames, and the dark between them.
// Every surface carries how much of it reaches there; the lamp you carry is added on top.
export const BAKE_U = { value: 1 };
function baked(opts) {
  const m = new THREE.MeshLambertMaterial(opts);
  m.onBeforeCompile = (s) => {
    s.uniforms.uBake = BAKE_U;
    s.vertexShader = 'attribute vec3 bake; varying vec3 vBake;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBake = bake;');
    s.fragmentShader = 'varying vec3 vBake; uniform float uBake;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vBake * uBake;');
  };
  m.customProgramCacheKey = () => 'baked';
  return m;
}
const mk_mesh = () => ({ pos: [], norm: [], uv: [], bake: [], idx: [] });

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
    this.level_index = level_index; this.lit = 1;
    this.textures = textures;
    this.palette = PALETTES[level_index % PALETTES.length];
    const dress = level.dress;
    if (dress) { const p = this.palette; this.palette = { ...p, lavaLight: new THREE.Color(p.lavaLight || 0xff6a22).offsetHSL(dress.hue, 0, 0).getHex() }; }
    this.rows = level.rows;
    this.h = level.rows.length;
    this.w = level.rows[0].length;
    this.wallH = level.wallH;
    this.ox = -this.w * CELL / 2;
    this.oz = -this.h * CELL / 2;
    const n = this.w * this.h;
    this.solid = new Uint8Array(n);
    this.lava = new Uint8Array(n);
    this.hgt = new Float32Array(n);
    if (level.heights) for (let i = 0; i < n; i++) this.hgt[i] = FLOOR_LEVELS[+level.heights[Math.floor(i / this.w)][i % this.w]] || 0;
    this.ceil = level.ceil || new Float32Array(n).fill(level.wallH);
    this.lava_cells = [];
    this.enemy_spawns = [];
    this.pickup_spawns = [];
    this.barrel_spawns = [];
    this.vent_spawns = [];
    this.pad_spawns = [];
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
  floor_at(x, z) { const c = this.cell_of(x, z); return this.in_bounds(c.cx, c.cz) ? this.hgt[this.idx(c.cx, c.cz)] : 0; }
  // where the rock is over your head
  ceil_at(x, z) { const c = this.cell_of(x, z); return this.is_solid(c.cx, c.cz) ? this.wallH : this.ceil[this.idx(c.cx, c.cz)]; }
  // how much baked light falls on a spot, 0..1.5: demons and props are dimmed by it too
  light_at(x, z) { const c = this.cell_of(x, z); return this.in_bounds(c.cx, c.cz) && this.glowmap ? this.glowmap[this.idx(c.cx, c.cz)] : 1; }
  // highest floor under a circle that is no higher than maxY: what a body standing there rests on
  support(x, z, r, maxY) {
    let top = 0;
    const c0 = Math.floor((x - r - this.ox) / CELL), c1 = Math.floor((x + r - this.ox) / CELL);
    const r0 = Math.floor((z - r - this.oz) / CELL), r1 = Math.floor((z + r - this.oz) / CELL);
    for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) {
      if (this.is_solid(cx, cz)) continue;
      const h = this.hgt[this.idx(cx, cz)];
      if (h > top && h <= maxY) top = h;
    }
    return top;
  }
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
        if (ch === '^') { this.pad_spawns.push({ cx, cz, x: p.x, z: p.z }); continue; }
        if (ch === 'Z') { this.lockdown = { cx, cz, x: p.x, z: p.z }; continue; }
      }
    }
    if (!this.exit) { this.exit_cx = this.w - 2; this.exit_cz = this.h - 2; this.exit = this.cell_center(this.exit_cx, this.exit_cz); }
  }

  _build() {
    const { w, h, ox, oz, wallH, palette, textures } = this;
    this._light();
    // ---------------- walls: cut into tiles so tall ones neither stretch nor go flat, each corner knowing how lit it is
    const mats = {}, seed = hash_str((this.rows.join('') + this.w).slice(0, 900)); this.mural_mats = [];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], marks = this._landmarks(seed), PANEL = CELL * 88 / 64;
    for (let cz = 0; cz < h; cz++) for (let cx = 0; cx < w; cx++) {
      if (!this.solid[this.idx(cx, cz)]) continue;
      const mat_name = palette.wall[this.rows[cz][cx]] || 'stone', skin = this.level.natural && this.rows[cz][cx] !== 'B' ? '|c' : '|p';
      const x0 = ox + cx * CELL, x1 = x0 + CELL, z0 = oz + cz * CELL, z1 = z0 + CELL;
      for (const [dx, dz] of dirs) {
        const nx = cx + dx, nz = cz + dz;
        if (this.is_solid(nx, nz)) continue;
        const top = this.ceil[this.idx(nx, nz)], mark = marks.get(cx + ',' + cz + ',' + dx + ',' + dz);
        const [a, b] = dx === 1 ? [[x1, z1], [x1, z0]] : dx === -1 ? [[x0, z0], [x0, z1]] : dz === 1 ? [[x0, z1], [x1, z1]] : [[x1, z0], [x0, z0]];
        let y = 0;
        if (mark && top >= PANEL) { this._wall(mats[mat_name + mark] || (mats[mat_name + mark] = mk_mesh()), a, b, 0, PANEL, dx, dz, top, PANEL); y = PANEL; }
        // one panel in a dozen still has the old work on it, at the height somebody would have carved it
        if (!mark && skin === '|p' && top >= CELL && ORNATE.has(mat_name) && (hash_str(seed + ':' + cx + ',' + cz + ',' + dx) % 12) === 0) { this._wall(mats[mat_name] || (mats[mat_name] = mk_mesh()), a, b, 0, CELL, dx, dz, top, CELL); y = CELL; }
        const id = mat_name + skin; if (y < top) this._wall(mats[id] || (mats[id] = mk_mesh()), a, b, y, top, dx, dz, top, -1);
      }
    }
    for (const name of Object.keys(mats)) {
      const [base, how, which] = name.split('|'), art = which !== undefined && textures.murals[base][how === 'm' ? 'mural' : 'filth'][which];
      const mat = baked(art ? { map: art.map, emissive: 0xffffff, emissiveMap: art.glow, emissiveIntensity: 0.5, side: THREE.DoubleSide } : { map: (how === 'p' ? textures.plain : how === 'c' ? textures.cave : textures.wall)[base], side: THREE.DoubleSide });
      if (art) this.mural_mats.push(mat);
      this._mesh(mats[name], mat);
    }

    // ---------------- floor and ceiling, cell by cell: the ceiling steps, so a crawlway can open onto a cathedral
    const fspan = textures.floor[palette.floor].userData.span || 1, cspan = textures.ceil[palette.ceil].userData.span || 1, fl = mk_mesh(), ce = mk_mesh(), step = mk_mesh();
    for (let cz = 0; cz < h; cz++) for (let cx = 0; cx < w; cx++) {
      const i = this.idx(cx, cz); if (this.solid[i]) continue;
      const x0 = ox + cx * CELL, z0 = oz + cz * CELL, H = this.ceil[i], half = CELL / 2;
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
        const p = x0 + a * half, q = z0 + b * half, r = p + half, s = q + half;
        if (!this.lava[i] && !this.hgt[i]) this._quad(fl, [p, 0, s], [r, 0, s], [r, 0, q], [p, 0, q], [0, 1, 0], (x, y, z) => [(x - ox) / CELL / fspan, (z - oz) / CELL / fspan], (x, y, z) => this._shade(x, 0, z));
        this._quad(ce, [p, H, q], [r, H, q], [r, H, s], [p, H, s], [0, -1, 0], (x, y, z) => [(x - ox) / CELL * 0.75 / cspan, (z - oz) / CELL * 0.75 / cspan], (x, y, z) => this._shade(x, H, z));
      }
      for (const [dx, dz] of dirs) { // the lintel where a low roof meets a high one
        if (this.is_solid(cx + dx, cz + dz)) continue; const lo = this.ceil[this.idx(cx + dx, cz + dz)]; if (lo >= H - 0.01) continue;
        const x1 = x0 + CELL, z1 = z0 + CELL, [a, b] = dx === 1 ? [[x1, z0], [x1, z1]] : dx === -1 ? [[x0, z1], [x0, z0]] : dz === 1 ? [[x1, z1], [x0, z1]] : [[x0, z0], [x1, z0]];
        this._wall(step, a, b, lo, H, -dx, -dz, H, -1);
      }
    }
    this._mesh(fl, baked({ map: textures.floor[palette.floor] }));
    this._mesh(ce, baked({ map: textures.ceil[palette.ceil], color: palette.ceilTint || 0x8f8f96, side: THREE.DoubleSide }));
    this._mesh(step, baked({ map: (this.level.natural ? textures.cave : textures.plain)[palette.wall['#']], side: THREE.DoubleSide }));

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

    this._build_torches();
    this._build_platforms();

    // ---------------- exit gate
    const ep = this.exit;
    this.exit_pad_mat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, side: THREE.DoubleSide });
    const pgeo = new THREE.PlaneGeometry(CELL * 0.86, CELL * 0.86);
    const pad = new THREE.Mesh(pgeo, this.exit_pad_mat);
    pad.visible = false; // the pool below replaced it; kept as the colour source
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
    // the gate itself: a turning pool in the floor, a shaft of light above it, and shards that orbit it
    this.gate_u = { t: { value: 0 }, col: { value: new THREE.Color(0xff2a1a) }, power: { value: 0.5 } };
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.gate_u,
      vertexShader: 'varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 v; uniform float t, power; uniform vec3 col;
        void main(){ float r = length(v), a = atan(v.y, v.x); if (r > 1.0) discard;
          float s = sin(a * 3.0 + 7.0 / (r + 0.25) - t * 2.4) * 0.5 + 0.5; s *= sin(a * 5.0 - 4.0 / (r + 0.3) + t * 1.3) * 0.5 + 0.5;
          float rim = smoothstep(0.06, 0.0, abs(r - 0.9)) + smoothstep(0.03, 0.0, abs(r - 0.74)) * 0.6;
          float tick = smoothstep(0.86, 0.95, cos(a * 12.0 + t * 0.5)) * step(0.75, r) * step(r, 0.9);
          vec3 c = col * (0.25 + s * 1.5 * power) * smoothstep(0.9, 0.2, r) + col * (rim + tick) * 1.4 + vec3(1.0) * smoothstep(0.35, 0.0, r) * power * 0.7;
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(ep.x, 0.08, ep.z); pool.renderOrder = 2; this.group.add(pool);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, this.ceil_at(ep.x, ep.z), 28, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.gate_u,
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 v; uniform float t, power; uniform vec3 col; void main(){ float s = sin(v.x * 38.0 + t) * sin(v.x * 23.0 - t * 1.7) * 0.5 + 0.5; gl_FragColor = vec4(col * s * pow(1.0 - v.y, 1.6) * power * 0.75, 1.0); }',
    }));
    shaft.position.set(ep.x, this.ceil_at(ep.x, ep.z) / 2, ep.z); shaft.renderOrder = 2; this.group.add(shaft);
    this.gate_shards = [];
    const sgeo = new THREE.OctahedronGeometry(0.34); sgeo.scale(0.6, 2.4, 0.6);
    const smat = new THREE.MeshLambertMaterial({ map: textures.wall[palette.wall.B], emissive: 0xff2a1a, emissiveIntensity: 0.55 });
    this.gate_shard_mat = smat; this.disposables.push(sgeo, smat, pool.material, shaft.material);
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(sgeo, smat); this.group.add(m); this.gate_shards.push(m); }
    this.exit_unlocked = false;
  }

  _quad(m, a, b, c, d, n, uv, light) {
    const i = m.pos.length / 3; for (const p of [a, b, c, d]) { m.pos.push(p[0], p[1], p[2]); m.norm.push(n[0], n[1], n[2]); const t = uv(p[0], p[1], p[2]), l = light(p[0], p[1], p[2]); m.uv.push(t[0], t[1]); m.bake.push(l[0], l[1], l[2]); }
    m.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  // one wall face from y0 to y1 between floor points a and b. panel > 0 fits one picture to that height, -1 runs the plain stone on from its neighbour
  _wall(m, a, b, y0, y1, dx, dz, top, panel) {
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ex = b[0] - a[0], ez = b[1] - a[1], L = ex * ex + ez * ez;
    const uv = panel < 0 ? (x, y, z) => [(Math.abs(ex) > 0.1 ? x : z) / CELL / 2, y / CELL / 2] : (x, y, z) => [((x - a[0]) * ex + (z - a[1]) * ez) / L, panel ? (y - y0) / panel : y / CELL], light = (x, y, z) => this._shade(x + dx * 0.3, y, z + dz * 0.3, top);
    for (let y = y0; y < y1 - 0.01;) { const t = Math.min(y1, y + 2); for (const [p, q] of [[a, [mx, mz]], [[mx, mz], b]]) this._quad(m, [p[0], y, p[1]], [q[0], y, q[1]], [q[0], t, q[1]], [p[0], t, p[1]], [dx, 0, dz], uv, light); y = t; }
  }
  _mesh(m, mat) {
    if (!m.idx.length) { mat.dispose(); return; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(m.norm, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2)); geo.setAttribute('bake', new THREE.Float32BufferAttribute(m.bake, 3)); geo.setIndex(m.idx);
    const mesh = new THREE.Mesh(geo, mat); mesh.matrixAutoUpdate = false; this.group.add(mesh); this.disposables.push(geo, mat);
  }

  // where the flames are. Few, and only in places someone would have needed to see
  _light() {
    const { ox, oz, palette, level } = this, L = this.lights = [], warm = new THREE.Color(palette.lavaLight || 0xff8a3a), c = [warm.r, warm.g, warm.b];
    this.torches = []; this._memo = new Map();
    const far = (x, z, d) => this.torches.every((t) => Math.hypot(t.x - x, t.z - z) > d);
    const torch = (cx, cz, gap) => {
      for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        if (!this.is_solid(cx + dx, cz + dz) || this.ceil[this.idx(cx, cz)] < 3.5 || this.lava[this.idx(cx, cz)]) continue;
        const x = ox + (cx + 0.5 + dx * 0.5) * CELL - dx * 0.04, z = oz + (cz + 0.5 + dz * 0.5) * CELL - dz * 0.04; if (!far(x, z, gap)) continue;
        const tall = this.ceil[this.idx(cx, cz)] > 7; this.torches.push({ x, z, dx, dz, y: tall ? 3.4 : 2.6 }); L.push({ x: x - dx * 0.5, y: tall ? 3.6 : 2.7, z: z - dz * 0.5, r: tall ? 21 : 14, k: tall ? 1.35 : 1.05, c }); return true;
      }
      return false;
    };
    // one flame to a room, two in the big ones, none at all in one room out of four. Corridors stay dark
    const R = level.rooms || [], S = hash_str(this.rows.join('').slice(0, 400));
    R.forEach((r, i) => {
      const start = level.start && r.x === level.start.x && r.z === level.start.z, arena = level.arena && r.x === level.arena.x && r.z === level.arena.z;
      if (!start && !arena && ((S >>> (i % 24)) & 3) === 0) return;
      const n = arena ? 4 : r.w * r.h > 34 ? 2 : 1; let got = 0;
      for (let k = 0; k < r.w * r.h * 2 && got < n; k++) { const q = Math.imul(S + i * 7919 + k * 104729, 2654435761) >>> 0, cx = r.x + q % r.w, cz = r.z + (q >>> 9) % r.h; if (!this.is_solid(cx, cz) && torch(cx, cz, arena ? 11 : 15)) got++; }
    });
    for (let q = 0; q < this.w * this.h; q += 53) { const i = Math.imul(q + 1, 40503) % (this.w * this.h), cx = i % this.w, cz = Math.floor(i / this.w); if (!this.is_solid(cx, cz)) torch(cx, cz, 34); } // a lone one where you would otherwise be lost
    // molten rock lights its own banks
    const lit = []; for (const q of this.lava_cells) { const p = this.cell_center(q.cx, q.cz), gap = this.lava_cells.length > 120 ? 13 : 6; if (lit.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > gap)) { lit.push(p); L.push({ x: p.x, y: 0.7, z: p.z, r: gap > 8 ? 20 : 11, k: gap > 8 ? 1 : 0.85, c, lava: true }); } }
    L.push({ x: this.exit.x, y: 2.4, z: this.exit.z, r: 20, k: 0.9, c: [0.9, 0.14, 0.08] });
    const n = this.w * this.h; this.glowmap = new Float32Array(n);
    for (let cz = 0; cz < this.h; cz++) for (let cx = 0; cx < this.w; cx++) { if (this.is_solid(cx, cz)) continue; const p = this.cell_center(cx, cz), l = this._shade(p.x, 1.4, p.z); this.glowmap[this.idx(cx, cz)] = Math.max(l[0], l[1], l[2]); }
  }
  // baked light at a point: every flame that can see it, darker in the corners and under the roof
  _shade(x, y, z, top = 0) {
    const key = Math.round(x * 4) * 73856093 ^ Math.round(y * 4) * 19349663 ^ Math.round(z * 4) * 83492791, hit = this._memo.get(key); if (hit && hit.x === x && hit.y === y && hit.z === z) return hit.l;
    const base = this.palette.base || 0.055; let r = base, g = base * 0.92, b = base * 0.95;
    // step off a wall the point is sitting on, so flames in the same room can see it
    let sx = x, sz = z, near = 0; const e = 0.12;
    for (const [a, c] of [[e, e], [-e, e], [e, -e], [-e, -e]]) { if (this.is_solid_at(x + a, z + c)) near++; else { sx = x + a * 1.5; sz = z + c * 1.5; } }
    for (const q of this.lights) {
      const dx = q.x - sx, dy = q.y - y, dz = q.z - sz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > q.r * q.r) continue;
      if (!q.lava && !this.los(sx, sz, q.x, q.z)) continue; if (q.lava && d2 > 30 && !this.los(sx, sz, q.x, q.z)) continue;
      const d = Math.sqrt(d2), f = 1 - d / q.r, k = q.k * f * f * (1 + 2.2 / (1 + d2 * 0.18)); r += q.c[0] * k; g += q.c[1] * k; b += q.c[2] * k;
    }
    const ao = (y < 0.05 && near ? 0.55 : 1) * (top && y > top - 0.05 ? 0.6 : 1), l = [Math.min(1.7, r) * ao, Math.min(1.7, g) * ao, Math.min(1.7, b) * ao];
    this._memo.set(key, { x, y, z, l }); return l;
  }
  // At most one thing worth looking at per area, facing the middle of its room, and no picture twice in a sector.
  // The rest of the wall is just wall. That is what makes the one that is not matter.
  _landmarks(seed) {
    const out = new Map(), kinds = MURAL_KINDS.slice(); let q = seed >>> 0; const rnd = () => (q = Math.imul(q ^ (q >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296;
    for (const r of this.level.rooms || []) {
      if (!kinds.length || out.size >= 3 || rnd() < 0.55) continue; const a = this.level.arena; if (a && r.x === a.x && r.z === a.z) continue;
      const mx = r.x + (r.w >> 1), mz = r.z + (r.h >> 1), opts = [[mx, r.z - 1, 0, 1], [mx, r.z + r.h, 0, -1], [r.x - 1, mz, 1, 0], [r.x + r.w, mz, -1, 0]].filter(([x, z, dx, dz]) => this.is_solid(x, z) && !this.is_solid(x + dx, z + dz) && this.in_bounds(x, z) && this.ceil[this.idx(x + dx, z + dz)] >= CELL * 88 / 64);
      if (opts.length) { const o = opts[Math.floor(rnd() * opts.length)]; out.set(o.join(','), '|m|' + kinds.splice(Math.floor(rnd() * kinds.length), 1)[0]); }
    }
    // and very rarely a mark somebody left
    for (let cz = 1; cz < this.h - 1; cz++) for (let cx = 1; cx < this.w - 1; cx++) if (this.is_solid(cx, cz)) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!this.is_solid(cx + dx, cz + dz) && rnd() < 0.014) { const k = [cx, cz, dx, dz].join(','); if (!out.has(k)) out.set(k, '|f|' + (rnd() < 0.5 ? 0 : 2)); }
    return out;
  }

  // the flames themselves: a small core, a soft halo and a black bracket. Merged into one draw call
  _build_torches() {
    const pos = [], uv = [], idx = [], ip = [], ii = [];
    const quad = (P, I, a, b, c, d) => { const i = P.length / 3; P.push(...a, ...b, ...c, ...d); if (P === pos) uv.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    for (const { x, z, dx, dz, y } of this.torches) {
      const tx = -dz, tz = dx, wall = (P, I, s, h, cy, off) => { const wx = x - dx * off, wz = z - dz * off; quad(P, I, [wx - tx * s, cy - h, wz - tz * s], [wx + tx * s, cy - h, wz + tz * s], [wx + tx * s, cy + h, wz + tz * s], [wx - tx * s, cy + h, wz - tz * s]); };
      wall(pos, idx, 1.1, 1.2, y + 0.1, 0.02); wall(pos, idx, 0.24, 0.5, y + 0.12, 0.16); wall(pos, idx, 0.11, 0.26, y, 0.2); wall(ip, ii, 0.05, 0.42, y - 0.62, 0.1); wall(ip, ii, 0.2, 0.07, y - 0.24, 0.14);
    }
    if (!pos.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    this.torch_mat = new THREE.MeshBasicMaterial({ map: this.textures.glow.white, color: this.palette.lavaLight || 0xff8a3a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, this.torch_mat); mesh.renderOrder = 1; this.group.add(mesh);
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3)); g2.setIndex(ii); const im = new THREE.MeshBasicMaterial({ color: 0x0a0708, side: THREE.DoubleSide }); this.group.add(new THREE.Mesh(g2, im));
    this.disposables.push(geo, this.torch_mat, g2, im);
  }

  // raised ground: floor on top, second stone on the sides, a worn edge so you can see where it ends. And beams, in halls that need holding up
  _build_platforms() {
    const { ox, oz, textures, palette } = this, top = mk_mesh(), side = mk_mesh(), lip = mk_mesh(), fspan = textures.floor[palette.floor].userData.span || 1;
    for (let cz = 0; cz < this.h; cz++) for (let cx = 0; cx < this.w; cx++) {
      const h = this.hgt[this.idx(cx, cz)]; if (!h) continue;
      const x0 = ox + cx * CELL, x1 = x0 + CELL, z0 = oz + cz * CELL, z1 = z0 + CELL, half = CELL / 2;
      for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { const p = x0 + a * half, q = z0 + b * half; this._quad(top, [p, h, q + half], [p + half, h, q + half], [p + half, h, q], [p, h, q], [0, 1, 0], (x, y, z) => [(x - ox) / CELL / fspan, (z - oz) / CELL / fspan], (x, y, z) => this._shade(x, h, z)); }
      for (const [dx, dz, a, b] of [[1, 0, [x1, z1], [x1, z0]], [-1, 0, [x0, z0], [x0, z1]], [0, 1, [x0, z1], [x1, z1]], [0, -1, [x1, z0], [x0, z0]]]) {
        if (this.is_solid(cx + dx, cz + dz)) continue;
        const lo = this.hgt[this.idx(cx + dx, cz + dz)]; if (lo >= h) continue;
        this._wall(side, a, b, lo, h, dx, dz, 0, -1); const k = 0.015;
        this._quad(lip, [a[0] + dx * k, h - 0.1, a[1] + dz * k], [b[0] + dx * k, h - 0.1, b[1] + dz * k], [b[0] + dx * k, h, b[1] + dz * k], [a[0] + dx * k, h, a[1] + dz * k], [dx, 0, dz], () => [0.5, 0.5], (x, y, z) => { const l = this._shade(x + dx * 0.3, h, z + dz * 0.3); return [l[0] * 1.5 + 0.06, l[1] * 1.5 + 0.05, l[2] * 1.5 + 0.05]; });
      }
    }
    if (this.level.beams) for (const r of this.level.rooms || []) {
      const H = this.ceil[this.idx(r.x + (r.w >> 1), r.z + (r.h >> 1))], z0 = oz + r.z * CELL, z1 = z0 + r.h * CELL, b = H - 0.6, w = 0.32; if (H < 5) continue;
      for (let c = 2; c < r.w - 1; c += 3) {
        const x = ox + (r.x + c) * CELL, lt = (px, y, pz) => this._shade(px, y, pz, 0), uv = (px, y, pz) => [(px - x + y) * 0.25, pz / CELL];
        this._quad(side, [x - w, b, z0], [x + w, b, z0], [x + w, b, z1], [x - w, b, z1], [0, -1, 0], uv, lt); this._quad(side, [x + w, b, z1], [x + w, b, z0], [x + w, H, z0], [x + w, H, z1], [1, 0, 0], uv, lt); this._quad(side, [x - w, b, z0], [x - w, b, z1], [x - w, H, z1], [x - w, H, z0], [-1, 0, 0], uv, lt);
      }
    }
    this._mesh(top, baked({ map: textures.floor[palette.floor] })); this._mesh(side, baked({ map: textures.plain[palette.wall.B], side: THREE.DoubleSide })); this._mesh(lip, baked({ color: 0xb8a090 }));
    this._memo = null; this._memo = new Map();
  }

  // yaw that looks down the longest open line from (x,z), so a sector never starts nose-first against a wall
  open_yaw(x, z) {
    let best = -Math.PI / 2, far = -1;
    for (let i = 0; i < 16; i++) {
      const yaw = i / 16 * Math.PI * 2, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const d = this.raycast(x, z, fx, fz, 60);
      if (d > far + 0.01) { far = d; best = yaw; }
    }
    return best;
  }

  // sealed (red) -> summon (gold: the tithe is paid, the keeper is coming) -> open (green)
  set_exit_state(s) {
    this.set_exit_unlocked(s === 'open');
    const hex = s === 'open' ? 0x36ff7a : s === 'summon' ? 0xffb030 : 0xff2a1a;
    this.gate_state = s; this.gate_u.col.value.setHex(hex); this.gate_u.power.value = s === 'open' ? 1.3 : s === 'summon' ? 1 : 0.45;
    this.gate_shard_mat.emissive.setHex(hex);
    if (s === 'summon') { this.exit_glow_mat.color.setHex(0xffb030); this.exit_glow_mat.map = this.textures.glow.orange; this.exit_light.color.setHex(0xffa030); }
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
    if (this.mural_mats) for (let i = 0; i < this.mural_mats.length; i++) this.mural_mats[i].emissiveIntensity = 0.42 + Math.sin(t * 0.8 + i * 2.1) * 0.16 + (Math.sin(t * 0.41 + i * 5) > 0.985 ? -0.4 : 0); // they breathe, and now and then they blink
    // the lights can be put out, and they come back when they feel like it
    this.dark = Math.max(0, (this.dark || 0) - dt); const want = this.dark > 0 ? (Math.random() < 0.06 ? 0.5 : 0.03) : 1; BAKE_U.value += (want * (this.dim ?? 1) - BAKE_U.value) * Math.min(1, dt * (this.dark > 0 ? 16 : 2.2)); this.lit = BAKE_U.value
    if (this.torch_mat) this.torch_mat.opacity = (0.5 + Math.sin(t * 11) * 0.05 + Math.sin(t * 7.3 + 1) * 0.06) * this.lit;
    if (this.lava_tex) {
      this.lava_tex.offset.x = t * 0.035 % 1;
      this.lava_tex.offset.y = (Math.sin(t * 0.6) * 0.02 + t * 0.02) % 1;
    }
    if (this.gate_u) {
      this.gate_u.t.value = t * (this.gate_state === 'summon' ? 2.2 : this.gate_state === 'open' ? 1.4 : 0.6);
      const sp = this.gate_state === 'summon' ? 1.8 : this.gate_state === 'open' ? 0.7 : 0.25;
      this.gate_a = (this.gate_a || 0) + dt * sp;
      this.gate_shards.forEach((m, i) => {
        const a = this.gate_a + i / 6 * Math.PI * 2, r = this.gate_state === 'open' ? 2.7 : 2.3;
        m.position.set(this.exit.x + Math.cos(a) * r, 1.5 + Math.sin(t * 1.7 + i * 2) * 0.3 + (this.gate_state === 'open' ? 0.9 : 0), this.exit.z + Math.sin(a) * r); m.rotation.y = -a * 2; m.rotation.z = Math.sin(t + i) * 0.2;
      });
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

  // push a circle (x,z,r) out of solid cells, and out of ground higher than maxY; returns corrected [x,z]
  resolve_circle(x, z, r, maxY = Infinity) {
    for (let iter = 0; iter < 2; iter++) {
      const c0 = Math.floor((x - r - this.ox) / CELL), c1 = Math.floor((x + r - this.ox) / CELL);
      const r0 = Math.floor((z - r - this.oz) / CELL), r1 = Math.floor((z + r - this.oz) / CELL);
      for (let cz = r0; cz <= r1; cz++) for (let cx = c0; cx <= c1; cx++) {
        if (!this.is_solid(cx, cz) && this.hgt[this.idx(cx, cz)] <= maxY) continue;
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

  // the same march in 3D, so raised ground stops shots. Direction must be unit length; returns distance.
  raycast3(ox_, oy, oz_, dx, dy, dz, range) {
    if (this.is_solid_at(ox_, oz_)) return 0;
    let max = range;
    let cx = Math.floor((ox_ - this.ox) / CELL), cz = Math.floor((oz_ - this.oz) / CELL);
    const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    const tDeltaX = dx !== 0 ? Math.abs(CELL / dx) : Infinity, tDeltaZ = dz !== 0 ? Math.abs(CELL / dz) : Infinity;
    let tMaxX = dx !== 0 ? (this.ox + (cx + (dx > 0 ? 1 : 0)) * CELL - ox_) / dx : Infinity;
    let tMaxZ = dz !== 0 ? (this.oz + (cz + (dz > 0 ? 1 : 0)) * CELL - oz_) / dz : Infinity;
    let t0 = 0;
    for (let guard = 0; guard < 512; guard++) {
      const ci = this.idx(cx, cz), h = this.hgt[ci], up = this.ceil[ci], t1 = Math.min(tMaxX, tMaxZ);
      if (t0 > 0 && oy + dy * t0 > up) return Math.min(max, t0);
      if (dy > 1e-4) { const th = (up - 0.06 - oy) / dy; if (th <= t1) return Math.min(max, Math.max(t0, th)); }
      if (t0 > 0 && oy + dy * t0 < h) return Math.min(max, t0);
      if (dy < -1e-4) { const th = (h + 0.06 - oy) / dy; if (th <= t1) return Math.min(max, Math.max(t0, th)); }
      if (t1 >= max) return max;
      if (tMaxX < tMaxZ) { tMaxX += tDeltaX; cx += stepX; } else { tMaxZ += tDeltaZ; cz += stepZ; }
      if (this.is_solid(cx, cz)) return t1;
      t0 = t1;
    }
    return max;
  }
  los3(x1, y1, z1, x2, y2, z2) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, d = Math.hypot(dx, dy, dz);
    return d < 0.001 || this.raycast3(x1, y1, z1, dx / d, dy / d, dz / d, d) >= d - 0.05;
  }

  los(x1, z1, x2, z2) {
    const dx = x2 - x1, dz = z2 - z1;
    const d = Math.hypot(dx, dz);
    if (d < 0.001) return true;
    return this.raycast(x1, z1, dx / d, dz / d, d) >= d - 0.05;
  }

  // does the straight line between two points pass over lava?
  crosses_lava(x1, z1, x2, z2) {
    if (!this.lava_cells.length) return false;
    const d = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(d / (CELL * 0.3));
    for (let i = 1; i < n; i++) {
      const k = i / n, c = this.cell_of(x1 + (x2 - x1) * k, z1 + (z2 - z1) * k);
      if (this.is_lava_cell(c.cx, c.cz)) return true;
    }
    return false;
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

  // 8-neighbour Dijkstra into `flow` with a binary heap. No corner cutting. Demons refuse to
  // step into lava, so it is priced as a last resort.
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
        const nd = cd + (dx && dz ? 1.4142 : 1) * (this.lava[ni] ? 60 : 1);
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

