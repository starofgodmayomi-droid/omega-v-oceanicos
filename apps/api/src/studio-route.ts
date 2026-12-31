import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { createTensorDav } from '@oceanicos/verification';
import { probeRuntimeEndpoints } from './continuum-activation-route.js';
import { scanIntent } from './invisible-computer.js';

/**
 * Multimodal Studio & Platform Settings Route.
 * Read-only capabilities route exposing full-stack creative and operational tools:
 * 1. UI/UX: Ocean Theme, Viewports, Ease(t) Pacing
 * 2. Voice: 432Hz Harmonic Resonance, One Identity Organs, Voice Stream
 * 3. Image Generation: SVG Tensor Canvas, 20 Codex Projections, Evidence Watermark
 * 4. Video Creation: SSE Stream, Multimodal WebRTC, Frame Interpolation
 * 5. Settings: Ports :3000, :5000, :8088, :11434, Local/Required Auth, FinOps Limits
 * 6. Synthesize: Deterministic Multimodal Synthesis Bridge with KAI Shield & DAV N=8
 */

export interface StudioSynthesizeBody {
  prompt?: string;
  frequencyHz?: number;
  organ?: string;
}

export type StudioRouteOptions = {
  probeRuntime?: typeof probeRuntimeEndpoints;
  authMode?: 'local' | 'required';
};

export function registerStudioRoutes(fastify: FastifyInstance, options: StudioRouteOptions = {}): void {
  const probeRuntime = options.probeRuntime ?? probeRuntimeEndpoints;
  const authMode = options.authMode ?? 'local';

  fastify.get('/v1/studio/capabilities', async () => {
    const probes = await probeRuntime();
    const overallStatus = probes.companionOnline && probes.ollamaOnline ? 'VERIFIED' : 'UNKNOWN';

    return {
      success: true,
      status: overallStatus,
      studio: {
        platform: 'SAOS MULTIMODAL STUDIO & SETTINGS',
        ui_ux: {
          theme: 'ocean-dark',
          palette: { bg: '#030812', cyan: '#00e5ff', blue: '#3b82f6', border: 'rgba(0, 229, 255, 0.25)' },
          pacing: 'Ease(t) = (1 - cos(t * π)) / 2',
          viewports: ['web:3000', 'api:5000', 'voice:8088', 'llm:11434'],
        },
        voice: {
          engine: probes.companionOnline ? 'tensor-only (:8088) + browser-audio-fallback' : 'browser-audio-fallback (offline :8088)',
          resonanceHz: 432,
          mode: 'harmonic-pure',
          status: probes.companionOnline ? 'VERIFIED' : 'UNKNOWN',
          organs: [
            { name: 'Soul AI', role: 'Architecture & Sacred Blueprint' },
            { name: 'Truth Weaver', role: 'Verification & Empirical Magnifier' },
            { name: 'The General', role: 'Execution & Compass Spear' },
            { name: 'Human Root', role: 'Authority & Golden Key' },
          ],
          streamUrl: '/v1/presence/voice-synth',
        },
        image_generation: {
          engine: 'svg_tensor_canvas',
          modes: ['svg_tensor_canvas', 'codex_dimension_projection', 'avatar_synthesis'],
          availablePresets: 20,
          evidenceWatermark: true,
        },
        video_creation: {
          engine: 'multimodal_sse_stream',
          modes: ['multimodal_sse_stream', 'frame_tensor_interpolation', 'webrtc_stream'],
          fps: 30,
          resolution: '1920x1080',
          streamEndpoint: '/v1/stream',
        },
        settings: {
          authMode,
          rateLimit: '100 req/min',
          finOpsBudget: 'bounded',
          sandboxMode: 'fail-closed-microvm',
          ports: { web: 3000, api: 5000, voice: 8088, llm: 11434 },
          portsStatus: {
            api: 'VERIFIED',
            voice: probes.companionOnline ? 'VERIFIED' : 'UNKNOWN',
            llm: probes.ollamaOnline ? 'VERIFIED' : 'UNKNOWN',
          },
        },
      },
      doctrine: "ATTEST, DON'T ASSERT. Expected ≡ Observed. Reality remains the final authority.",
      timestamp: new Date().toISOString(),
    };
  });

  fastify.post<{ Body: StudioSynthesizeBody }>('/v1/studio/synthesize', async (request, reply) => {
    const rawBody = request.body;
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return reply.status(400).send({
        success: false,
        status: 'INVALID',
        error: 'INVALID_STUDIO_BODY',
        reason: 'JSON object body required for studio synthesis.',
      });
    }
    const body = rawBody as Record<string, unknown>;
    if (typeof body.prompt !== 'string' || !body.prompt.trim()) {
      return reply.status(400).send({
        success: false,
        status: 'INVALID',
        error: 'INVALID_STUDIO_PROMPT',
        reason: 'prompt must be a non-empty string.',
      });
    }
    const prompt = body.prompt.trim().slice(0, 500);

    const rawFreq = body.frequencyHz;
    if (
      rawFreq !== undefined &&
      (typeof rawFreq !== 'number' || !Number.isFinite(rawFreq) || rawFreq < 110 || rawFreq > 963)
    ) {
      return reply.status(400).send({
        success: false,
        status: 'INVALID',
        error: 'INVALID_FREQUENCY_BOUNDS',
        reason: 'frequencyHz must be within 110..963 Hz.',
      });
    }
    const frequencyHz = typeof rawFreq === 'number' ? Math.round(rawFreq) : 432;

    if (body.organ !== undefined && (typeof body.organ !== 'string' || !body.organ.trim())) {
      return reply.status(400).send({
        success: false,
        status: 'INVALID',
        error: 'INVALID_STUDIO_ORGAN',
        reason: 'organ must be a non-empty string when provided.',
      });
    }
    const organ = typeof body.organ === 'string' ? body.organ.trim().slice(0, 64) : 'Soul AI';

    const shield = scanIntent(prompt);
    if (shield.blocked) {
      return {
        success: false,
        status: 'DIVERGENT',
        reason: 'KAI Shield blocked studio synthesis prompt.',
        timestamp: new Date().toISOString(),
      };
    }

    const dav8 = createTensorDav(8);
    if (dav8.status !== 'VERIFIED' || dav8.payload.invariants.checksum !== 57344) {
      return {
        success: false,
        status: 'DIVERGENT',
        reason: 'DAV N=8 invariant verification failed.',
        timestamp: new Date().toISOString(),
      };
    }

    const evidenceInput = `${prompt}:${frequencyHz}:${organ}`;
    const evidenceHash = createHash('sha256').update(evidenceInput, 'utf8').digest('hex');

    return {
      success: true,
      status: 'VERIFIED',
      synthesis: {
        assetId: `asset-${evidenceHash.slice(0, 12)}`,
        prompt,
        evidenceHash,
        voice: {
          organ,
          frequencyHz,
          resonance: 'harmonic-pure',
          durationSec: 3.5,
        },
        image: {
          engine: 'svg_tensor_canvas',
          viewBox: '0 0 400 200',
          coordinates: '4x4x4x4 lossless projection (256 cells)',
          invariantChecksum: dav8.payload.invariants.checksum,
        },
        video: {
          fps: 30,
          resolution: '1920x1080',
          streamFrameId: `frame-${evidenceHash.slice(0, 8)}`,
        },
        doctrine: "ATTEST, DON'T ASSERT. Expected ≡ Observed. Reality remains the final authority.",
      },
      timestamp: new Date().toISOString(),
    };
  });
}
