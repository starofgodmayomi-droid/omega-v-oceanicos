import { NextResponse } from 'next/server';

function resolveLocalApiOrigin(): string {
  const raw = process.env.OMEGA_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:5000';
  try {
    const parsed = new URL(raw);
    const localHost = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
    const safeProto = parsed.protocol === 'http:' || parsed.protocol === 'https:';
    if (localHost && safeProto) return parsed.origin;
  } catch {
    // Fall through to canonical local API origin
  }
  return 'http://127.0.0.1:5000';
}

export async function GET() {
  const apiOrigin = resolveLocalApiOrigin();
  try {
    const res = await fetch(`${apiOrigin}/v1/house/water-sync?intent=${encodeURIComponent('Sync ΔVRØ HOUSE (:3001) Brain, Mind, Soul, and Water Formless Intelligence')}`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) {
      return NextResponse.json(
        {
          success: false,
          status: 'UNKNOWN',
          organs: [],
          water: { stagesCount: 0 },
          ledgerMutation: false,
          execution: 'NOT_EXECUTED',
          error: `API_HTTP_${res.status}`,
        },
        { status: 200 },
      );
    }
    const payload = await res.json();
    return NextResponse.json(payload, { status: 200 });
  } catch {
    return NextResponse.json(
      {
        success: false,
        status: 'UNKNOWN',
        organs: [],
        water: { stagesCount: 0 },
        ledgerMutation: false,
        execution: 'NOT_EXECUTED',
        error: 'API_UNREACHABLE',
      },
      { status: 200 },
    );
  }
}
