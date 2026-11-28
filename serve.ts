// Ruang Kas — serve.ts
//
// A small static file server for local development (Node 22+, standard
// library only). It serves nothing but the app/ folder beside this file,
// so the site can be opened in a browser without any build step:
//
//   node serve.ts            ->  http://localhost:8080
//   node serve.ts --port 9000 -> http://localhost:9000
//
// Requests that would escape app/ are refused, and anything that is not a
// file inside app/ answers 404. This is a convenience for previewing the
// site on your own machine, not a server for the open internet.

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// The site's root: the app/ folder next to this file.
const siteRoot = resolve(fileURLToPath(new URL('./app', import.meta.url)));

// Which port to listen on: --port <n> wins, otherwise 8080. Anything that
// is not a usable port number falls back to 8080.
const argv = process.argv.slice(2);
const flagAt = argv.indexOf('--port');
const asked = flagAt === -1 ? NaN : Number(argv[flagAt + 1]);
const port = Number.isInteger(asked) && asked > 0 && asked < 65536 ? asked : 8080;

// The content types browsers need for the files this site ships.
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

createServer((request, response) => {
  const url = new URL(request.url ?? '/', 'http://localhost');
  let wanted: string;
  try {
    wanted = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400).end('bad request');
    return;
  }

  // A bare directory path means its index.html.
  if (wanted.endsWith('/')) wanted += 'index.html';

  // Resolve inside app/ and refuse anything that climbs out of it.
  const file = resolve(join(siteRoot, normalize(wanted)));
  if (file !== siteRoot && !file.startsWith(siteRoot + sep)) {
    response.writeHead(403).end('forbidden');
    return;
  }

  let bytes: number;
  try {
    const info = statSync(file);
    if (!info.isFile()) throw new Error('not a file');
    bytes = info.size;
  } catch {
    response.writeHead(404).end('not found');
    return;
  }

  response.writeHead(200, {
    'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'content-length': bytes,
    'cache-control': 'no-store',
  });
  createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => {
  console.log(`Ruang Kas is on http://localhost:${port}`);
});
