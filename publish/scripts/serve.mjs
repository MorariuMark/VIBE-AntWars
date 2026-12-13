import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { extname, resolve, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { runBuild, watchBuild } from './build.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
};

const args = process.argv.slice(2);
const watch = args.includes('--watch');
const openBrowser = args.includes('--open');
const portArgIdx = args.indexOf('--port');
const startPort = portArgIdx !== -1 ? (Number(args[portArgIdx + 1]) || 5173) : 5173;

if (watch) {
  await watchBuild();
} else if (!existsSync(resolve(dist, 'app.js'))) {
  await runBuild();
}

const server = createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const filePath = resolve(dist, normalize(rel));
  if (!filePath.startsWith(dist) || !existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const type = MIME[extname(filePath)] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
  });
  res.end(readFileSync(filePath));
});

function listenOnFreePort(port) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      listenOnFreePort(port + 1);
    } else {
      console.error(err);
      process.exit(1);
    }
  });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://localhost:${port}/`;
    console.log(`Ant Wars: Donut Defense ready at ${url}`);
    if (openBrowser) {
      if (process.platform === 'win32') {
        spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
      } else if (process.platform === 'darwin') {
        spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
      } else {
        spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
      }
    }
  });
}

listenOnFreePort(startPort);
