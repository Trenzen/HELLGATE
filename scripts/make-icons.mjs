// Generates assets/icons/icon-192.png and icon-512.png (raster of the gate emblem) with no dependencies.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out_dir = resolve(root, 'assets/icons');
mkdirSync(out_dir, { recursive: true });

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encode_png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const layer = (dst, x, y, r, g, b, a) => {
  const i = (y * 512 + x) * 4; a = clamp01(a);
  dst[i] = Math.round(mix(dst[i], r, a)); dst[i + 1] = Math.round(mix(dst[i + 1], g, a)); dst[i + 2] = Math.round(mix(dst[i + 2], b, a)); dst[i + 3] = 255;
};
const circle = (d, cx, cy, rad, r, g, b, a) => {
  for (let y = Math.max(0, Math.floor(cy - rad)); y <= Math.min(511, Math.ceil(cy + rad)); y++)
    for (let x = Math.max(0, Math.floor(cx - rad)); x <= Math.min(511, Math.ceil(cx + rad)); x++) {
      const d2 = Math.hypot(x - cx, y - cy);
      if (d2 <= rad) layer(d, x, y, r, g, b, a * clamp01(rad - d2 + 0.5));
    }
};
const rect = (d, x0, y0, x1, y1, r, g, b, a) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (x >= 0 && x < 512 && y >= 0 && y < 512) layer(d, x, y, r, g, b, a);
};

const buf = Buffer.alloc(512 * 512 * 4);
const arch_top = (x) => 250 - 172 * (1 - Math.pow((x - 256) / 130, 2));
const door_top = (x) => 268 - 104 * (1 - Math.pow((x - 256) / 60, 2));
for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
  const i = (y * 512 + x) * 4;
  // background radial
  const d = Math.hypot(x - 256, y - 300) / 330;
  const t = clamp01(d), bg = [mix(58, 5, t), mix(18, 2, t), mix(8, 2, t)];
  buf[i] = bg[0]; buf[i + 1] = bg[1]; buf[i + 2] = bg[2]; buf[i + 3] = 255;
  // glow
  if (d < 0.62) { const gl = (1 - d / 0.62) * 0.34; layer(buf, x, y, 255, 74, 26, gl); }
  const ax = Math.abs(x - 256);
  // outer arch
  if (ax <= 130 && y >= arch_top(x) && y <= 430) {
    const k = clamp01((y - 78) / 352);
    layer(buf, x, y, mix(255, 150, k), mix(224, 30, k), mix(138, 12, k), 1);
    // bevel edge
    if (ax > 124 || y - arch_top(x) < 6) layer(buf, x, y, 20, 8, 5, 0.75);
  }
  // door
  if (ax <= 60 && y >= door_top(x) && y <= 430) {
    const k = clamp01((y - 164) / 266);
    layer(buf, x, y, 255, mix(240, 176, k), mix(200, 50, k), 1);
    if (ax > 54 || y - door_top(x) < 6) layer(buf, x, y, 42, 13, 6, 0.85);
    if (ax <= 4 || Math.abs(y - 270) <= 4 || Math.abs(y - 330) <= 4 || Math.abs(y - 388) <= 4) layer(buf, x, y, 42, 13, 6, 0.85);
  }
}
// horns
for (let y = 120; y < 230; y++) {
  const half = Math.round((y - 120) * 0.34);
  for (let k = 0; k < half; k++) {
    layer(buf, 96 + k, y, 255, 138, 58, 1); layer(buf, 416 - k, y, 255, 138, 58, 1);
  }
}
// embers
for (const [x, y, r] of [[100, 360, 7], [420, 330, 6], [78, 286, 4], [436, 260, 5], [140, 452, 4], [384, 456, 5]]) circle(buf, x, y, r + 4, 255, 120, 40, 0.25), circle(buf, x, y, r, 255, 207, 122, 1);
// floor bar
rect(buf, 86, 430, 426, 456, 13, 5, 4, 1);
rect(buf, 86, 430, 426, 436, 255, 122, 42, 1);
rect(buf, 86, 450, 426, 456, 255, 122, 42, 1);
rect(buf, 86, 430, 92, 456, 255, 122, 42, 1);
rect(buf, 420, 430, 426, 456, 255, 122, 42, 1);

function downscale(src, size) {
  const out = Buffer.alloc(size * size * 4);
  const f = 512 / size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let sy = Math.floor(y * f); sy < Math.floor((y + 1) * f); sy++) for (let sx = Math.floor(x * f); sx < Math.floor((x + 1) * f); sx++) {
      const i = (sy * 512 + sx) * 4; r += src[i]; g += src[i + 1]; b += src[i + 2]; a += src[i + 3]; n++;
    }
    const o = (y * size + x) * 4; out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n); out[o + 3] = Math.round(a / n);
  }
  return out;
}

writeFileSync(resolve(out_dir, 'icon-512.png'), encode_png(512, 512, buf));
writeFileSync(resolve(out_dir, 'icon-192.png'), encode_png(192, 192, downscale(buf, 192)));
console.log('icons written');
