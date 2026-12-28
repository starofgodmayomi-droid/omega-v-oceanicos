import assert from 'node:assert/strict';
import test from 'node:test';
import { spineProxyPath, writeSpineProxy } from './house-mirror.mjs';

function capture() {
  const state = { status: 0, body: '' };
  return {
    state,
    response: {
      writeHead(code) {
        state.status = code;
        return this;
      },
      end(body) {
        state.body = body;
      },
    },
  };
}

test('the house mirror proxies only health and continuum', () => {
  assert.equal(spineProxyPath('/house/health'), '/health');
  assert.equal(spineProxyPath('/house/continuum'), '/api/v1/continuum/activation');
  assert.equal(spineProxyPath('/house/health/../../package.json'), null);
  assert.equal(spineProxyPath('/tensor/4'), null);
  assert.equal(spineProxyPath('http://127.0.0.1:3000/house/health?x=1'), '/health');
});

test('a redirected spine response is not followed', async () => {
  const captured = capture();
  const handled = await writeSpineProxy(
    { method: 'GET', url: '/house/health' },
    captured.response,
    async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1:9/' } }),
  );
  assert.equal(handled, true);
  assert.equal(captured.state.status, 503);
  assert.match(captured.state.body, /UNKNOWN/);
});

test('other methods and paths are not a proxy', async () => {
  const captured = capture();
  const handled = await writeSpineProxy({ method: 'POST', url: '/house/health' }, captured.response, async () => {
    throw new Error('should not fetch');
  });
  assert.equal(handled, true);
  assert.equal(captured.state.status, 405);
  assert.equal(await writeSpineProxy({ method: 'GET', url: '/secret' }, capture().response, async () => {
    throw new Error('should not fetch');
  }), false);
});
