import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import { z } from 'zod';
import { validateApiRequest } from '@/lib/auth/apiAuth';
import { resolveDataFilePath, resolveWritableDataFilePath } from '@/lib/server/dataDir';
import { Campaign } from '@/types/campaign';

const CAMPAIGNS_FILE = 'campaigns.json';

const campaignMutationSchema = z.object({
  campaign: z
    .object({
      id: z.string().trim().min(1, 'Campaign id is required'),
      name: z.string().trim().min(1, 'Campaign name is required'),
      status: z.string().trim().min(1).optional(),
      objective: z.string().trim().min(1).optional(),
    })
    .passthrough(),
});

// In-memory cache backed by persistent JSON storage in DATA_DIR / src/data
let cachedCampaigns: Campaign[] | null = null;

function loadCampaigns(): Campaign[] {
  if (cachedCampaigns !== null) return cachedCampaigns;
  if (process.env.VITEST === 'true' || process.env.NODE_ENV === 'test') {
    cachedCampaigns = [];
    return cachedCampaigns;
  }
  try {
    const filePath = resolveDataFilePath(CAMPAIGNS_FILE);
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      if (Array.isArray(parsed)) {
        cachedCampaigns = parsed as Campaign[];
        return cachedCampaigns;
      }
    }
  } catch (err) {
    console.warn('[API /api/campaigns] Failed to read persisted campaigns.json:', err);
  }
  cachedCampaigns = [];
  return cachedCampaigns;
}

function saveCampaigns(campaigns: Campaign[]): void {
  cachedCampaigns = campaigns;
  if (process.env.VITEST === 'true' || process.env.NODE_ENV === 'test') return;
  try {
    const filePath = resolveWritableDataFilePath(CAMPAIGNS_FILE);
    fs.writeFileSync(filePath, JSON.stringify(campaigns, null, 2), 'utf-8');
  } catch (err) {
    console.error('[API /api/campaigns] Failed to persist campaigns.json:', err);
  }
}

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const auth = validateApiRequest(req, { requiredRole: 'readonly', allowDemo: true });
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.message || 'Unauthorized' }, { status: auth.statusCode });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const objective = searchParams.get('objective');

    let result = loadCampaigns();
    if (status) {
      result = result.filter((c) => c.status.toLowerCase() === status.toLowerCase());
    }
    if (objective) {
      result = result.filter((c) => c.objective.toLowerCase() === objective.toLowerCase());
    }

    return NextResponse.json({
      success: true,
      campaigns: result,
      totalCount: result.length,
      syncedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    console.error('[API /api/campaigns GET] Error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load campaigns' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = validateApiRequest(req, { requiredRole: 'operator', allowDemo: false });
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.message || 'Unauthorized to save campaign' }, { status: auth.statusCode });
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = campaignMutationSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Valid campaign payload required (with id and name)', details: parsed.error.issues[0]?.message },
        { status: 400 }
      );
    }

    const campaign: Campaign = {
      ...(parsed.data.campaign as unknown as Campaign),
      updatedAt: new Date().toISOString(),
    };

    const current = [...loadCampaigns()];
    const idx = current.findIndex((c) => c.id === campaign.id);
    if (idx >= 0) {
      current[idx] = campaign;
    } else {
      current.unshift(campaign);
    }
    saveCampaigns(current);

    return NextResponse.json({
      success: true,
      campaign,
      campaigns: current,
      message: 'Campaign saved successfully',
    });
  } catch (err: unknown) {
    console.error('[API /api/campaigns POST] Error:', err);
    return NextResponse.json({ success: false, error: 'Failed to save campaign' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = validateApiRequest(req, { requiredRole: 'operator', allowDemo: false });
    if (!auth.authenticated) {
      return NextResponse.json({ error: auth.message || 'Unauthorized to delete campaign' }, { status: auth.statusCode });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json({ error: 'Campaign ID required' }, { status: 400 });
    }

    const updated = loadCampaigns().filter((c) => c.id !== id);
    saveCampaigns(updated);

    return NextResponse.json({
      success: true,
      deletedId: id,
      campaigns: updated,
      message: 'Campaign deleted successfully',
    });
  } catch (err: unknown) {
    console.error('[API /api/campaigns DELETE] Error:', err);
    return NextResponse.json({ success: false, error: 'Failed to delete campaign' }, { status: 500 });
  }
}
