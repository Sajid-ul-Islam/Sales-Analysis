import { NextResponse } from 'next/server';
import { validateApiRequest } from '@/lib/auth/apiAuth';
import { loadServerDataJsonSync } from '@/lib/server/jsonLoader';
import { jsonWithEdgeCache } from '@/lib/edgeCache';

export const dynamic = 'force-dynamic';

/**
 * GET /api/analytics/pos-baseline
 * Serves the historical POS outlet baseline lazily so it is not bundled into client JS chunks.
 */
export async function GET(req: Request) {
  const auth = validateApiRequest(req, { requiredRole: 'readonly', allowDemo: true });
  if (!auth.authenticated) {
    return NextResponse.json(
      { success: false, statusCode: auth.statusCode, message: auth.message },
      { status: auth.statusCode }
    );
  }

  const items = loadServerDataJsonSync<unknown[]>('pos-outlet-baseline.json') || [];
  return jsonWithEdgeCache(
    { success: true, count: items.length, items },
    'STATIC_DATASET',
    { req, isPrivate: false }
  );
}
