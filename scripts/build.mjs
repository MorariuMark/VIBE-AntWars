import { build, context } from 'esbuild';
import { rmSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');

const HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>Ant Wars: Donut Defense</title>
    <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🍩</text></svg>" />
    <link rel="stylesheet" href="./app.css" />
  </head>
  <body>
    <div id="game"></div>
    <div id="ui"></div>
    <div id="loading">Loading picnic…</div>
    <script type="module" src="./app.js"></script>
  </body>
</html>
`;

export function writeDistHtml() {
  mkdirSync(dist, { recursive: true });
  writeFileSync(resolve(dist, 'index.html'), HTML, 'utf8');
}

export async function runBuild({ clean = true } = {}) {
  const t0 = performance.now();
  if (clean) rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  await build({
    entryPoints: [resolve(root, 'src/main.js')],
    outfile: resolve(dist, 'app.js'),
    bundle: true,
    format: 'esm',
    minify: true,
    treeShaking: true,
    legalComments: 'none',
    target: 'es2020',
    logLevel: 'warning',
  });
  writeDistHtml();
  const jsKB = (statSync(resolve(dist, 'app.js')).size / 1024).toFixed(1);
  const cssKB = (statSync(resolve(dist, 'app.css')).size / 1024).toFixed(1);
  const ms = (performance.now() - t0).toFixed(0);
  console.log(`Built dist/ in ${ms}ms -> app.js (${jsKB} KB), app.css (${cssKB} KB)`);
}

export async function watchBuild() {
  rmSync(dist, { recursive: true, force: true });
  mkdirSync(dist, { recursive: true });
  writeDistHtml();
  const ctx = await context({
    entryPoints: [resolve(root, 'src/main.js')],
    outfile: resolve(dist, 'app.js'),
    bundle: true,
    format: 'esm',
    minify: true,
    treeShaking: true,
    legalComments: 'none',
    target: 'es2020',
    logLevel: 'info',
  });
  await ctx.watch();
  return ctx;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const watch = process.argv.includes('--watch');
  if (watch) await watchBuild();
  else await runBuild();
}
