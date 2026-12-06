import { NextRequest, NextResponse } from 'next/server';
import { readSyncEvents } from '@/lib/sync/eventLog';
import { validateApiRequest } from '@/lib/auth/apiAuth';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET /api/sync/events?lastEventId=...&limit=50
 * Cursor-based JSON polling fallback for serverless environments where long-lived
 * SSE streams disconnect between webhook deliveries.
 */
export async function GET(req: NextRequest) {
  const auth = validateApiRequest(req, { requiredRole: 'readonly', allowDemo: false });
  if (!auth.authenticated) {
    return NextResponse.json(
      { success: false, message: auth.message || 'Unauthorized' },
      { status: auth.statusCode }
    );
  }

  const url = new URL(req.url);
  const lastEventId = url.searchParams.get('lastEventId')?.trim() || undefined;
  const rawLimit = Number(url.searchParams.get('limit') || '50');
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, rawLimit), 200) : 50;

  try {
    const events = await readSyncEvents({ lastEventId, limit });
    return NextResponse.json({
      success: true,
      count: events.length,
      events,
      lastEventId: events.length > 0 ? events[events.length - 1].id : lastEventId || null,
    });
  } catch (err) {
    console.error('[GET /api/sync/events] Error reading sync events:', err);
    return NextResponse.json(
      { success: false, message: 'Failed to read sync events' },
      { status: 500 }
    );
  }
}
