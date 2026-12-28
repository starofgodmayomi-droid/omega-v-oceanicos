/**
 * Static house page on :3000.
 * Serves public/ and two same-origin reads of the local spine.
 * A 200 from this process is not the Vite app and not TOTAL_SYNC.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../public/', import.meta.url)));
const port = Number(process.env.PORT || 3000);

export function spineProxyPath(urlPath) {
  let pathname = '/';
  try {
    pathname = new URL(urlPath || '/', 'http://127.0.0.1').pathname;
  } catch {
    return null;
  }
  if (pathname === '/house/health') return '/health';
  if (pathname === '/house/continuum') return '/api/v1/continuum/activation';
  return null;
}

export async function writeSpineProxy(request, response, fetchImpl = fetch) {
  const target = spineProxyPath(request.url || '/');
  if (!target) return false;
  if (request.method !== 'GET') {
    response.writeHead(405, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    response.end(JSON.stringify({ status: 'UNKNOWN', detail: 'method not allowed' }));
    return true;
  }
  const spine = process.env.HOUSE_SPINE_URL || 'http://127.0.0.1:5000';
  try {
    const upstream = await fetchImpl(`${spine}${target}`, {
      headers: { accept: 'application/json' },
      redirect: 'manual',
      signal: AbortSignal.timeout(1500),
    });
    if (upstream.status >= 300 && upstream.status < 400) {
      response.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      response.end(JSON.stringify({ status: 'UNKNOWN', detail: 'spine redirect refused' }));
      return true;
    }
    const raw = await upstream.text();
    response.writeHead(upstream.status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    response.end(raw);
  } catch (error) {
    response.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    response.end(JSON.stringify({ status: 'UNKNOWN', detail: error instanceof Error ? error.message : 'spine unread' }));
  }
  return true;
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function fileFor(urlPath) {
  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(urlPath || '/', 'http://127.0.0.1').pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0')) return null;
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(root, `.${pathname}`);
  if (file !== root && !file.startsWith(`${root}${sep}`)) return null;
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  return file;
}

const server = createServer(async (request, response) => {
  if (await writeSpineProxy(request, response)) return;
  const file = fileFor(request.url);
  if (!file) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('NOT_FOUND');
    return;
  }
  response.writeHead(200, {
    'content-type': types[extname(file)] || 'application/octet-stream',
    'cache-control': 'no-store',
  });
  createReadStream(file).pipe(response);
});

const direct = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (direct) server.listen(port, '127.0.0.1');
