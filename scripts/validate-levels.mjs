import { LEVELS, WALL_CHARS } from '../src/levels.js';

let bad = 0;
for (const [li, lv] of LEVELS.entries()) {
  const w = lv.rows[0].length;
  const issues = [];
  lv.rows.forEach((r, i) => { if (r.length !== w) issues.push(`row ${i} len ${r.length} != ${w}`); });
  const h = lv.rows.length;
  let start = null;
  const counts = {};
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const c = lv.rows[z][x];
    counts[c] = (counts[c] || 0) + 1;
    if (c === 'P') start = [x, z];
  }
  if (!start) issues.push('no P');
  const seen = new Set();
  if (start) {
    const q = [start];
    seen.add(start[1] * w + start[0]);
    while (q.length) {
      const [x, z] = q.pop();
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        const c = lv.rows[nz][nx];
        if (WALL_CHARS.has(c)) continue;
        const k = nz * w + nx;
        if (seen.has(k)) continue;
        seen.add(k);
        q.push([nx, nz]);
      }
    }
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      const c = lv.rows[z][x];
      if (!WALL_CHARS.has(c) && c !== ' ' && !seen.has(z * w + x)) issues.push(`unreachable '${c}' at ${x},${z}`);
      if (c === ' ') issues.push(`space at ${x},${z}`);
    }
  }
  const keys = Object.keys(counts).sort().join(' ');
  console.log(`[${li}] ${lv.name} ${w}x${h} | ${keys}`);
  const extra = ['e', 'i', 'b', 't'].map((c) => `${c}:${counts[c] || 0}`).join(' ');
  console.log(`    enemies ${extra} | total ${['e', 'i', 'b', 't'].reduce((a, c) => a + (counts[c] || 0), 0)}`);
  if (issues.length) { bad++; console.log('    ISSUES:\n      ' + issues.join('\n      ')); }
}
process.exit(bad ? 1 : 0);
