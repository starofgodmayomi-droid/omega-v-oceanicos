/**
 * Shared parser/formatter for live `/v1/stream` SSE frames across VibeOS,
 * PresenceBridgeModal, and RealityBrowserModal.
 */

export type ParsedHouseStreamEvent = {
  event: string;
  summary: string;
  liveRefreshWorthy: boolean;
  vibeBannerWorthy: boolean;
};

const LIVE_REFRESH_EVENTS = new Set([
  'EXECUTE_CYCLE',
  'PRESENCE_ACTION',
  'REALITY_INTENT',
  'HOUSE_TOTAL_FLOW',
]);
const VIBE_BANNER_EVENTS = new Set([
  'EXECUTE_CYCLE',
  'PRESENCE_ACTION',
  'HOUSE_ASYNC_SWEEP',
  'HOUSE_TOTAL_FLOW',
  'CONTINUUM_FOUR_PILLAR_COMPRESSED',
  'OMI_FOUR_BEAT_WAVE',
  'BIOMIMETIC_WATER_PULSE',
  'OMI_SOUL_BRIDGE',
  'VRO_DELTA_STAGED',
  'VRO_11_11_RECONCILED',
  'VOICE_SYNTH',
  'BLOCK_MINTED',
  'REALITY_BROWSE',
  'REALITY_INTENT',
]);

export function summarizeHouseStreamEvent(rawData: unknown): ParsedHouseStreamEvent | null {
  try {
    const parsed = JSON.parse(String(rawData ?? '{}')) as {
      event?: unknown;
      block?: { index?: unknown };
      data?: Record<string, unknown>;
    };
    const event = typeof parsed.event === 'string' && parsed.event.trim() ? parsed.event.trim() : 'EVENT';
    const d = parsed.data ?? {};
    const detailParts = [
      typeof d.flowId === 'string' ? d.flowId : null,
      typeof d.source === 'string' ? `source=${d.source}` : null,
      typeof d.actionId === 'string' ? d.actionId : null,
      typeof d.organ === 'string' ? d.organ : null,
      typeof d.frequencyHz === 'number' ? `${d.frequencyHz}Hz` : null,
      typeof d.engine === 'string' ? d.engine : null,
      typeof d.provenance === 'string' ? d.provenance : null,
      typeof d.scope === 'string' ? d.scope : null,
      typeof d.soulHolder === 'string' ? `holder=${d.soulHolder}` : null,
      typeof d.notionAuth === 'string' ? `notion=${d.notionAuth}` : null,
      typeof d.pcPath === 'string' ? `pc=${d.pcPath}` : null,
      typeof d.httpStatus === 'number' ? `HTTP ${d.httpStatus}` : null,
      typeof d.status === 'string' ? d.status : null,
      typeof d.url === 'string' ? d.url : null,
      typeof parsed.block?.index === 'number' ? `blk#${parsed.block.index}` : null,
      typeof d.hashPrefix === 'string' ? d.hashPrefix : null,
    ].filter((part): part is string => Boolean(part));

    return {
      event,
      summary: detailParts.join(' · ') || 'House stream pulse',
      liveRefreshWorthy: LIVE_REFRESH_EVENTS.has(event),
      vibeBannerWorthy: VIBE_BANNER_EVENTS.has(event),
    };
  } catch {
    return null;
  }
}
