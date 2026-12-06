import { NextRequest, NextResponse } from 'next/server';
import { validateApiRequest } from '@/lib/auth/apiAuth';
import { lakehouseExportPostSchema } from '@/lib/validation/apiSchemas';
import { ordersToParquetBuffer } from '@/lib/server/parquetWriter';
import { RawOrderRow } from '@/types';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest | Request) {
  const auth = validateApiRequest(req, { requiredRole: 'readonly', allowDemo: true });
  if (!auth.authenticated) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = lakehouseExportPostSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Body must include "orders" array' }, { status: 400 });
  }

  const orders = parsed.data.orders as RawOrderRow[];
  const rawFilename = (parsed.data.filename || 'deen_orders_export.parquet')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .trim() || 'deen_orders_export.parquet';
  const safeFilename = rawFilename.endsWith('.parquet') ? rawFilename : `${rawFilename}.parquet`;

  try {
    const buffer = await ordersToParquetBuffer(orders);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.apache.parquet',
        'Content-Disposition': `attachment; filename="${safeFilename}"`,
        'Content-Length': String(buffer.length),
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[API /api/lakehouse/export] Error:', err);
    return NextResponse.json({ error: 'Failed to export Parquet file' }, { status: 500 });
  }
}
