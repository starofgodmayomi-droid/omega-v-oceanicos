import assert from 'node:assert/strict';
import test from 'node:test';
import { OceanicosGatewayEngine } from '../../packages/gateway/dist/index.js';
import { OceanicosWebhookEngine, type WebhookPayload } from '../../packages/webhook/dist/index.js';

test('OceanicosGatewayEngine rejects trailing non-hex HMAC suffixes, delimiter injection, and cross-client nonce collisions', () => {
  const gateway = new OceanicosGatewayEngine('gateway-order-177-signing-key-32-bytes');
  gateway.registerClient('alpha-node', 'PRO');
  gateway.registerClient('beta-node', 'PRO');

  const signed = gateway.signRequest('alpha-node', 'health-probe');

  // Node Buffer.from(..., 'hex') silently stops at trailing non-hex chars; engine must reject before Buffer coercion.
  const suffixForgery = gateway.verifySignedRequest({
    ...signed,
    signature: `${signed.signature}ZZZ`,
  });
  assert.equal(suffixForgery.valid, false);
  assert.equal(suffixForgery.reason, 'Signature mismatch');
  assert.equal(gateway.getAnomalies().some((a) => a.type === 'SIGNATURE_MISMATCH'), true);

  // Genuine signed request succeeds once and blocks same-client replay.
  assert.equal(gateway.verifySignedRequest(signed).valid, true);
  const replay = gateway.verifySignedRequest(signed);
  assert.equal(replay.valid, false);
  assert.match(replay.reason, /Replay attack/i);

  // Reuse of same nonce string across a different client still fails or stays scoped cleanly.
  const betaSigned = gateway.signRequest('beta-node', 'health-probe');
  assert.equal(gateway.verifySignedRequest({ ...betaSigned, nonce: signed.nonce }).valid, false); // signature won't match betaSigned
  assert.equal(gateway.verifySignedRequest(betaSigned).valid, true);

  assert.throws(() => gateway.registerClient('alpha:injected'));
  assert.throws(() => gateway.signRequest('alpha:injected', 'data'));
  assert.equal(gateway.verifySignedRequest({ ...signed, nonce: '' }).valid, false);
});

test('OceanicosWebhookEngine blocks SSRF hosts/schemes, invalid maxRetries, and empty signing secrets', () => {
  const webhook = new OceanicosWebhookEngine();

  for (const unsafeUrl of [
    'http://169.254.169.254/latest/meta-data/',
    'http://127.0.0.1:5000/v1/okun/execute',
    'http://[::1]:3000/',
    'http://metadata.google.internal/computeMetadata/v1/',
    'https://user:pass@example.com/hook',
    'file:///etc/passwd',
    'javascript:alert(1)',
  ]) {
    assert.throws(() =>
      webhook.registerSubscription({
        name: 'Unsafe hook',
        url: unsafeUrl,
        events: ['ALL'],
      }),
    );
  }

  for (const badRetries of [0, -1, 11, 1.5]) {
    assert.throws(() =>
      webhook.registerSubscription({
        name: 'Bad retries',
        url: 'https://hooks.oceanicos.internal/verified',
        events: ['ATTESTATION_CREATED'],
        maxRetries: badRetries,
      }),
    );
  }

  assert.throws(() =>
    webhook.registerSubscription({
      name: 'Blank secret',
      url: 'https://hooks.oceanicos.internal/verified',
      events: ['ATTESTATION_CREATED'],
      secret: '   ',
    }),
  );

  const payload: WebhookPayload = {
    eventId: 'evt-177',
    event: 'ATTESTATION_CREATED',
    timestamp: '2026-12-29T05:00:00.000Z',
    data: { verified: true },
  };
  assert.throws(() => webhook.signPayload(payload, '  '));
  assert.equal(webhook.verifySignature(payload, webhook.signPayload(payload, 'valid-secret'), '  '), false);
  const sig = webhook.signPayload(payload, 'valid-secret');
  assert.equal(webhook.verifySignature(payload, `${sig}zz`, 'valid-secret'), false);
  assert.equal(webhook.verifySignature(payload, sig, 'valid-secret'), true);
});
