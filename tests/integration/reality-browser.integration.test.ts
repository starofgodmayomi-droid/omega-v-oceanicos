import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { createApp } from '../../apps/api/dist/index.js';
import { extractHtmlDocument } from '../../apps/api/dist/reality-browser-route.js';

test('extractHtmlDocument strips scripts/styles linearly and resolves safe links', () => {
  const html = `<!doctype html>
    <html>
      <head>
        <title>Water   Intelligence  Test</title>
        <style>body { color: red; }</style>
        <script>alert("xss")</script>
      </head>
      <body>
        <h1>Hello Reality</h1>
        <a href="/docs">Local Docs</a>
        <a href="javascript:alert(1)">Bad JS</a>
      </body>
    </html>`;
  const parsed = extractHtmlDocument(html, 'https://example.com/start');
  assert.equal(parsed.title, 'Water Intelligence Test');
  assert.equal(parsed.excerpt.includes('alert("xss")'), false);
  assert.equal(parsed.excerpt.includes('color: red'), false);
  assert.equal(parsed.excerpt.includes('Hello Reality'), true);
  assert.deepEqual(parsed.links, [{ href: 'https://example.com/docs', label: 'Local Docs' }]);
});

test('Reality Browser API exposes presets, blocks SSRF/redirects, and executes KAI->ELION->OMEGA intent', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'omega-reality-browser-'));
  let fetchCalls = 0;
  const app = createApp(join(dir, 'ledger.db'), false, {
    allowUnsignedCycle: true,
    browserFetch: async (input) => {
      fetchCalls += 1;
      const url = String(input);
      if (url.includes('redirect-test')) {
        return new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/' } });
      }
      return new Response(
        '<html><head><title>Oceanicos Live Doc</title></head><body><p>Water truth check.</p><a href="https://example.com/next">Next Page</a></body></html>',
        { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } },
      );
    },
  });

  try {
    await app.ready();

    const presetsRes = await app.inject({ method: 'GET', url: '/v1/reality/browser/presets' });
    assert.equal(presetsRes.statusCode, 200);
    const presetsBody = presetsRes.json();
    assert.equal(presetsBody.success, true);
    assert.equal(presetsBody.securityBoundary.ssrfProtected, true);
    assert.ok(presetsBody.presets.some((p: any) => p.id === 'belville-next'));

    const blockedPrivate = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/browse',
      payload: { url: 'https://169.254.169.254/latest/meta-data/' },
    });
    assert.equal(blockedPrivate.statusCode, 400);
    assert.equal(blockedPrivate.json().error, 'BLOCKED_PRIVATE_IP');

    const blockedPort = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/browse',
      payload: { url: 'http://127.0.0.1:22/' },
    });
    assert.equal(blockedPort.statusCode, 400);
    assert.equal(blockedPort.json().error, 'PORT_NOT_ALLOWLISTED');

    const blockedProto = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/browse',
      payload: { url: 'file:///etc/passwd' },
    });
    assert.equal(blockedProto.statusCode, 400);
    assert.equal(blockedProto.json().error, 'UNSUPPORTED_PROTOCOL');
    assert.equal(fetchCalls, 0);

    const blockedRedirect = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/browse',
      payload: { url: 'https://example.com/redirect-test' },
    });
    assert.equal(blockedRedirect.statusCode, 400);
    assert.equal(blockedRedirect.json().error, 'REDIRECT_BLOCKED');

    const okBrowse = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/browse',
      payload: { url: 'https://example.com/live' },
    });
    assert.equal(okBrowse.statusCode, 200);
    const okBody = okBrowse.json();
    assert.equal(okBody.success, true);
    assert.equal(okBody.title, 'Oceanicos Live Doc');
    assert.match(okBody.entry.contentHash, /^[0-9a-f]{64}$/);
    assert.equal(okBody.links.length, 1);

    // KAI Shield blocks scam intent
    const fraudIntent = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/intent',
      payload: {
        url: 'https://example.com/live',
        intent: 'Act now to double your money with guaranteed returns',
      },
    });
    assert.equal(fraudIntent.statusCode, 200);
    assert.equal(fraudIntent.json().status, 'DIVERGENT');

    // READ_ONLY blocks directive verb
    const deniedDirective = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/intent',
      payload: {
        url: 'https://example.com/live',
        intent: 'deploy this page configuration now',
        authorityLevel: 'READ_ONLY',
      },
    });
    assert.equal(deniedDirective.statusCode, 200);
    assert.equal(deniedDirective.json().status, 'NOT_EXECUTED');

    // Authorized + valid reality tool dispatch executes end-to-end
    const verifiedIntent = await app.inject({
      method: 'POST',
      url: '/v1/reality/browser/intent',
      payload: {
        url: 'https://example.com/live',
        pageTitle: okBody.title,
        pageDigest: okBody.entry.contentHash,
        pageExcerpt: okBody.excerpt,
        intent: 'Audit observed reality document and verify tensor invariant',
        toolId: 'tool-dav-tensor-validator',
        authorityLevel: 'AUTONOMOUS',
      },
    });
    assert.equal(verifiedIntent.statusCode, 200);
    const verBody = verifiedIntent.json();
    assert.equal(verBody.status, 'UNKNOWN');
    assert.equal(verBody.verified, false);
    assert.equal(verBody.ledgerMutation, false);
    assert.equal(verBody.evidenceHash, null);
    assert.equal(verBody.contractId, null);
    assert.equal(verBody.steps.some((s: any) => s.actor === 'TOOL' && s.status === 'VERIFIED'), true);
    assert.equal(verBody.steps.some((s: any) => s.actor === 'KAI' && s.phase === 'REMEMBER'), false);
    const memory = await app.inject({ method: 'GET', url: '/api/kai/memory' });
    assert.equal(memory.json().total, 0);
  } finally {
    await app.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
