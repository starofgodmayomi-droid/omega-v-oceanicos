import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from '../harness/jest-compat.ts';
import { apiRoutes } from '../harness/api-routes.ts';

/**
 * The governance document must describe the surface that exists.
 *
 * Before this document, the authorization model was: every GET gated behind
 * OMEGA_READ_TOKEN when set, POST /attest/revoke gated by admin token and
 * operator allowlist, and every other write — observe, verify, attest, act,
 * learn, recompile, complete-loop, dissensus — open to anyone who could
 * reach the port. That may be correct for a service behind a gateway. It
 * was written down nowhere, which is the part that was not.
 *
 * A governance document listing only the controls that exist would describe
 * a stricter system than the one that runs, so these check both directions:
 * every unauthenticated write is named, and nothing is claimed as gated
 * that the middleware does not gate.
 */
describe('governance describes the real surface', () => {
  const root = process.cwd();
  const governance = readFileSync(join(root, 'docs/GOVERNANCE.md'), 'utf8');

  // Read every `register*Route` module, not only index.ts: the routes moved
  // out of it, and a scan of index.ts alone found zero writes — so this suite
  // silently checked an empty surface while failing its first assertion.
  // `/api/v1/...` is a mirror of the same handler registered without the
  // prefix (contract.test.ts asserts every mirror has its twin). Listing the
  // mirrors would double every entry without describing a second surface.
  const routes = apiRoutes(root).filter(
    (route) =>
      (route.method === 'GET' || route.method === 'POST') && !route.path.startsWith('/api/')
  );

  const writes = routes.filter((route) => route.method === 'POST');

  // These writes are protected either by the global admin middleware or by
  // the local job route gate, which additionally requires a bearer token and
  // loopback transport when the feature is explicitly enabled.
  const ADMIN_GATED = [
    '/attest/revoke',
    '/persistence/acknowledge',
    '/persistence/reencrypt',
    '/v1/omega/commands/:id/approve',
    '/jobs',
    '/jobs/:jobId/claim',
    '/jobs/:jobId/complete',
    '/jobs/:jobId/fail',
  ];

  it('finds the surface it is meant to describe', () => {
    expect(writes.length).toBeGreaterThanOrEqual(8);
    const paths = writes.map((route) => route.path);
    for (const path of ADMIN_GATED) expect(paths).toContain(path);
  });

  it.each(writes.filter((route) => !ADMIN_GATED.includes(route.path)).map((route) => route.path))(
    'names %s among the writes that are not gated',
    (path) => {
      expect(governance).toContain(`POST ${path}`);
    }
  );

  it('names the admin-gated writes as gated', () => {
    for (const path of ADMIN_GATED) expect(governance).toContain(path);
    expect(governance).toMatch(/Admin-gated/);
  });

  it('claims no control the system does not implement', () => {
    // Scoped to every module that reads configuration, not only the API.
    // OMEGA_SIGNING_KEY is enforced in packages/attestation and the
    // dissensus policy variables in packages/dissensus; checking the API
    // file alone would flag a control that genuinely exists.
    const modules = [
      'apps/api/src/index.ts',
      'packages/attestation/src/index.ts',
      'packages/dissensus/src/index.ts',
    ]
      .map((path) => readFileSync(join(root, path), 'utf8'))
      .join('\n');

    const named = Array.from(governance.matchAll(/`(OMEGA_[A-Z_]+)`/g)).map((match) => match[1]);
    const implemented = new Set(Array.from(modules.matchAll(/OMEGA_[A-Z_]+/g)).map((m) => m[0]));

    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((variable) => !implemented.has(variable))).toEqual([]);
  });

  it('states plainly that the defaults are open', () => {
    // The failure mode this document exists to prevent is a reader assuming
    // the service authenticates because it talks about tokens.
    expect(governance).toMatch(/default to \*\*off\*\*|defaults are open/i);
    expect(governance).toMatch(/Do not expose this API directly/i);
  });

  it('records what does not exist', () => {
    // Absent controls are part of the model. Listing only what is present
    // would describe a stricter system than the one that runs.
    for (const absent of ['no user accounts', 'no roles', 'no rate limiting']) {
      expect(governance.toLowerCase()).toContain(absent);
    }
  });

  it('keeps the constraints that hold without any token configured', () => {
    // Authorization is not the only control, and the document should not
    // leave a reader thinking an open write surface is an unconstrained one.
    for (const code of ['403', '404', '409']) {
      expect(governance).toContain(code);
    }
    expect(governance).toContain('OMEGA_SIGNING_KEY');
  });
});
