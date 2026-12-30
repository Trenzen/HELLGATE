// Seeded RNG streams for HELLGATE (Endless seeds, Daily Descent, reproducible tests).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash_str(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// UTC date as YYYYMMDD integer — the Daily Descent seed.
export function date_seed(d = new Date()) {
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}
export function date_key(seed) {
  const y = Math.floor(seed / 10000), m = Math.floor((seed % 10000) / 100), d = seed % 100;
  return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}
export function prev_date_seed(seed) {
  const y = Math.floor(seed / 10000), m = Math.floor((seed % 10000) / 100) - 1, d = seed % 100;
  const dt = new Date(Date.UTC(y, m, d - 1));
  return date_seed(dt);
}
