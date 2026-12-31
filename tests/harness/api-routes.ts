/**
 * The routes the API registers and the paths the web client calls.
 *
 * Both sides used to be read out of single files (`apps/api/src/index.ts`,
 * `apps/web/src/App.tsx`), so both contract suites broke silently the moment
 * routes moved into `register*Route` modules and the client began building
 * paths through `apiRequest`. Reading the whole source tree instead keeps the
 * comparison pointed at the code that exists now.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export type ApiRoute = { method: string; path: string; file: string };

const SKIP = new Set(['__tests__', 'dist', 'node_modules', 'coverage']);

function sources(dir: string, extensions: RegExp, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) sources(full, extensions, out);
    else if (extensions.test(entry)) out.push(full);
  }
  return out;
}

const METHODS = 'get|post|put|delete|patch';

/** The body of a `{ … }` block, given the index of its opening brace. */
function blockAt(source: string, start: number): string {
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    else if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  return source.slice(start);
}

/**
 * Routes registered through a loop variable:
 *
 * ```ts
 * for (const path of ['/v1/house/async', '/api/v1/house/async']) {
 *   fastify.get(path, handler);
 * }
 * ```
 *
 * The `/api` mirrors of the house, presence, brain, and ete routes are all
 * written this way, so a literal-only scan reads those routes as missing.
 */
function loopedRoutes(source: string): { method: string; path: string }[] {
  const routes: { method: string; path: string }[] = [];
  for (const loop of source.matchAll(/for \(const (\w+) of \[([^\]]*)\]\)\s*\{/g)) {
    const [, variable, list] = loop;
    const paths = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1]);
    if (paths.length === 0) continue;
    const body = blockAt(source, (loop.index ?? 0) + loop[0].length - 1);
    for (const call of body.matchAll(
      new RegExp(`\\.(${METHODS})(?:<[^()]*>)?\\(\\s*${variable}\\b`, 'g')
    )) {
      for (const path of paths) routes.push({ method: call[1].toUpperCase(), path });
    }
  }
  return routes;
}

/** Every `fastify.get|post|put|delete|patch('/path', …)` the API registers. */
export function apiRoutes(root: string = process.cwd()): ApiRoute[] {
  const routes: ApiRoute[] = [];
  const seen = new Set<string>();
  const add = (method: string, path: string, file: string) => {
    const key = `${method} ${path}`;
    if (seen.has(key)) return;
    seen.add(key);
    routes.push({ method, path, file });
  };

  for (const file of sources(join(root, 'apps/api/src'), /\.ts$/)) {
    const source = readFileSync(file, 'utf8');
    const relative = file.slice(root.length + 1);
    // `fastify.post<{ Body: X }>('/v1/…')` carries a type argument before the
    // path; without allowing it the typed routes read as unregistered.
    for (const match of source.matchAll(
      new RegExp(`\\b(?:fastify|app|scope)\\.(${METHODS})(?:<[^()]*>)?\\(\\s*'([^']+)'`, 'g')
    )) {
      add(match[1].toUpperCase(), match[2], relative);
    }
    for (const route of loopedRoutes(source)) add(route.method, route.path, relative);
  }
  return routes;
}

/** Every `/v1/...` path literal the web client builds. */
export function clientPaths(root: string = process.cwd()): string[] {
  const paths = new Set<string>();
  for (const file of sources(join(root, 'apps/web/src'), /\.tsx?$/)) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/['"`](\/v1\/[a-zA-Z0-9/:_-]+)/g)) paths.add(match[1]);
  }
  return [...paths].sort();
}

/** A registered route as a pattern, so `:param` matches a concrete segment. */
export function routePattern(route: string): RegExp {
  return new RegExp('^' + route.replace(/:[a-zA-Z]+/g, '[a-zA-Z0-9._-]+') + '$');
}

/**
 * True when a client path can reach a registered route: an exact match, a
 * match against a parameterised route, or a literal prefix the client appends
 * a segment to (e.g. `/v1/omega/commands/` + id).
 */
export function isServed(clientPath: string, routes: ApiRoute[]): boolean {
  return routes.some(
    (route) =>
      route.path === clientPath ||
      routePattern(route.path).test(clientPath) ||
      clientPath.startsWith(route.path + '/')
  );
}
