import { NextRequest, NextResponse } from 'next/server';
import { getBoardState, updateClue } from '@/lib/belvilleDb';

export async function GET() {
  return NextResponse.json(getBoardState(), { status: 200 });
}

export async function PATCH(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ simulated: true, error: 'INVALID_JSON' }, { status: 400 });
  }

  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) {
    return NextResponse.json({ simulated: true, error: 'CLUE_ID_REQUIRED' }, { status: 400 });
  }

  const allowedKeys = new Set(['id', 'x', 'y', 'decrypted']);
  for (const key of Object.keys(body)) {
    if (!allowedKeys.has(key)) {
      return NextResponse.json({ simulated: true, error: `DISALLOWED_FIELD:${key}` }, { status: 400 });
    }
  }

  const result = updateClue(id, { x: body.x, y: body.y, decrypted: body.decrypted });
  if (!result.ok) {
    return NextResponse.json({ simulated: true, error: result.error }, { status: result.status });
  }

  return NextResponse.json(result, { status: 200 });
}
