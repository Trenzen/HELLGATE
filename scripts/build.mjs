import { build, context } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const watch = process.argv.includes('--watch');
const opts = {
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  outfile: 'dist/game.js',
  minify: false,
  sourcemap: false,
  logLevel: 'info',
};

// Stamp a content hash into index.html and sw.js. A changed game gets new URLs and a new cache name,
// so players always load the latest deploy without clearing anything. Never edit the stamps by hand.
function stamp() {
  const read = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  const strip = (s) => s.replace(/\?v=[0-9a-z]+/g, '?v=0').replace(/(const VERSION = ')[^']*/, '$10');
  const hash = createHash('sha256');
  for (const f of ['dist/game.js', 'styles.css', 'index.html', 'sw.js', 'manifest.webmanifest']) hash.update(strip(read(f)));
  const v = hash.digest('hex').slice(0, 10);
  for (const [f, re, to] of [['index.html', /\?v=[0-9a-z]+/g, '?v=' + v], ['sw.js', /(const VERSION = ')[^']*/, '$1' + v]]) {
    const s = read(f);
    if (!s.match(re)) throw new Error('version stamp missing in ' + f);
    writeFileSync(f, s.replace(re, to));
  }
  console.log('version ' + v);
}

if (watch) {
  const ctx = await context(opts);
  await ctx.watch();
  console.log('watching src/ ... (run "npm run build" before you deploy: it stamps the version)');
} else {
  await build(opts);
  stamp();
}
