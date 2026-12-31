import { generate_level, level_seed, SECTOR_SPECS, BOSS_COUNTS } from '../src/gen.js';
import { LEVELS, WALL_CHARS } from '../src/levels.js';

const N = Number(process.argv[2] || 60);
let bad = 0;
const themes = {}, layouts = {};
const t0 = Date.now();
for (let li = 0; li < LEVELS.length; li++) {
  const sums = {};
  let minE = 1e9, maxE = 0, minArea = 1e9, retreated = 0;
  let sample = null;
  for (let k = 0; k < N; k++) {
    const seed = level_seed(1000 + k * 7919 + li * 13, li);
    let lv;
    try {
      lv = generate_level(li, LEVELS[li], seed);
    } catch (e) {
      console.log('FAIL', li, k, e.message);
      bad++; continue;
    }
    if (lv.gen_seed !== seed) retreated++;
    const rows = lv.rows;
    const w = rows[0].length, h = rows.length;
    const c = {};
    for (const r of rows) { if (r.length !== w) { console.log('LEN', li, k); bad++; } for (const ch of r) c[ch] = (c[ch] || 0) + 1; }
    for (const ch of Object.keys(c)) if (ch === ' ') { console.log('SPACE', li, k); bad++; }
    const P = [], X = [], Z = [];
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      if (rows[z][x] === 'P') P.push([x, z]);
      if (rows[z][x] === 'X') X.push([x, z]);
      if (rows[z][x] === 'Z') Z.push([x, z]);
    }
    if (P.length !== 1 || X.length !== 1 || Z.length !== 1) { console.log('ROLES', li, k, P.length, X.length, Z.length); bad++; }
    // raised cells: never under props that sit on the floor, and every tall one is next to something you can jump from
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      const hh = Number(lv.heights[z][x]); if (!hh) continue;
      sums.raised = (sums.raised || 0) + 1;
      if ('PXZHot~^#B'.includes(rows[z][x])) { console.log('RAISED', li, k, rows[z][x]); bad++; }
      if (hh === 3 && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => lv.heights[z + dz][x + dx] === '2')) { console.log('TOWER', li, k); bad++; }
    }
    // headroom: nothing you can walk under is lower than you are, and high ground leaves room to stand
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) if (!WALL_CHARS.has(rows[z][x])) { const c = lv.ceil[z * w + x], f = [0, 0.55, 1.1, 2.2][lv.heights[z][x]]; if (c - f < 3.1) { console.log('HEADROOM', li, lv.layout, c, f); bad++; } }
    // the gate arena: big enough to fight in, holds the gate, nothing hostile waits in it, and no raised ground
    const a = lv.arena;
    if (!a || a.w < 8 || a.h < 7) { console.log('ARENA SIZE', li, k); bad++; }
    for (let z = a.z; z < a.z + a.h; z++) for (let x = a.x; x < a.x + a.w; x++) {
      if ('eibthwHZP'.includes(rows[z][x]) || lv.heights[z][x] !== '0') { console.log('ARENA', li, k, rows[z][x]); bad++; }
    }
    if (X[0][0] < a.x + 2 || X[0][0] > a.x + a.w - 3 || X[0][1] < a.z + 2 || X[0][1] > a.z + a.h - 3) { console.log('GATE POS', li, k); bad++; }
    // the rooms that shut: at least one, every way out known, never the spawn or the gate hall
    if (!lv.traps.length) { console.log('NO TRAP', li, k); bad++; }
    for (const T of lv.traps) { const own = new Set(T.cells.map(([x, z]) => x + ',' + z)), dr = new Set(T.doors.map((d) => d.x + ',' + d.z)); sums.doors = (sums.doors || 0) + dr.size; for (const [x, z] of T.cells) { if ('PX'.includes(rows[z][x])) { console.log('TRAP ROLE', li, k); bad++; } for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = (x + dx) + ',' + (z + dz); if (!own.has(q) && !dr.has(q) && !WALL_CHARS.has(rows[z + dz][x + dx])) { console.log('TRAP LEAK', li, k, q); bad++; } } } }
    if (c.t || lv.heralds !== BOSS_COUNTS[li] - 1) { console.log('BOSSES', li, k, c.t, lv.heralds); bad++; }
    themes[lv.theme.id] = (themes[lv.theme.id] || 0) + 1; layouts[lv.layout] = (layouts[lv.layout] || 0) + 1;
    // BFS from P over non-wall
    const seen = new Set([P[0][1] * w + P[0][0]]);
    const q = [P[0]];
    while (q.length) {
      const [x, z] = q.pop();
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        if (WALL_CHARS.has(rows[nz][nx])) continue;
        const kk = nz * w + nx;
        if (seen.has(kk)) continue; seen.add(kk); q.push([nx, nz]);
      }
    }
    let open = 0, unreach = 0;
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      if (!WALL_CHARS.has(rows[z][x])) { open++; if (!seen.has(z * w + x)) unreach++; }
    }
    if (unreach) { console.log('UNREACH', li, k, unreach); bad++; }
    const eN = ['e', 'i', 'b', 't', 'h'].reduce((a, t) => a + (c[t] || 0), 0);
    minE = Math.min(minE, eN); maxE = Math.max(maxE, eN); minArea = Math.min(minArea, open);
    for (const [ch, n] of Object.entries(c)) sums[ch] = (sums[ch] || 0) + n;
    const worn = c['~'] || 0;
    if (worn !== SECTOR_SPECS[li].lava) sums.lavaDelta = (sums.lavaDelta || 0) + (worn - SECTOR_SPECS[li].lava);
    if (k === 0) sample = rows;
  }
  const avg = {};
  for (const ch of ['e', 'i', 'b', 't', 'h', '~', 'o', 'H', 'S', 'V', 'L', 'R', 'C', 'A', 'm', 'a', '+', 's', 'K', 'w', '^']) avg[ch] = +((sums[ch] || 0) / N).toFixed(1);
  console.log(`[${li}] ${LEVELS[li].name}: enemies ${minE}-${maxE}, minOpen ${minArea}, retreated ${retreated}/${N}, avg ${JSON.stringify(avg)}, lavaDelta ${sums.lavaDelta || 0}, raised ${((sums.raised || 0) / N).toFixed(1)}`);
  if (process.argv.includes('--show') && li === Number(process.argv[process.argv.indexOf('--show') + 1] || 0)) {
    console.log(sample.join('\n'));
  }
}
console.log('themes', JSON.stringify(themes), 'layouts', JSON.stringify(layouts));
console.log('BAD', bad, 'ms', Date.now() - t0);
process.exit(bad ? 1 : 0);

