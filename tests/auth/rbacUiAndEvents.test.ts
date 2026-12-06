import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getSyncEvents } from '@/app/api/sync/events/route';
import { createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { resolveOutletNameFromCode, isReadOnlyRole, canAccessAdminSettings } from '@/lib/auth/rbacUi';
import nextConfig from '../../next.config.mjs';

describe('Role RBAC Helpers, Security Headers & Cursor Event Polling API', () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = 'test-rbac-events-secret-32chars-minimum!';
  });

  it('resolves assignedOutlet branch codes and settings permissions accurately', () => {
    expect(resolveOutletNameFromCode('ALL')).toBeNull();
    expect(resolveOutletNameFromCode('MIRPUR')).toBe('Mirpur Outlet POS');
    expect(resolveOutletNameFromCode('WARI')).toBe('Wari Branch POS');
    expect(resolveOutletNameFromCode('CUMILLA')).toBe('Cumilla Branch POS');
    expect(resolveOutletNameFromCode('SYLHET')).toBe('Sylhet Branch POS');

    expect(isReadOnlyRole('readonly')).toBe(true);
    expect(isReadOnlyRole('admin')).toBe(false);
    expect(canAccessAdminSettings('readonly')).toBe(false);
    expect(canAccessAdminSettings('operator')).toBe(true);
    expect(canAccessAdminSettings('admin')).toBe(true);
  });

  it('requires authentication on GET /api/sync/events and serves bounded events for signed-in callers', async () => {
    const anonReq = new NextRequest('http://localhost:3000/api/sync/events');
    const anonRes = await getSyncEvents(anonReq);
    expect(anonRes.status).toBe(401);

    const token = await createSessionToken({
      id: 'u-op',
      username: 'cumilla_op',
      displayName: 'Cumilla Cashier',
      role: 'operator',
      assignedOutlet: 'CUMILLA',
      authMethod: 'PASSCODE',
    });

    const authReq = new NextRequest('http://localhost:3000/api/sync/events?limit=20', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const authRes = await getSyncEvents(authReq);
    expect(authRes.status).toBe(200);
    const body = await authRes.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.events)).toBe(true);
  });

  it('configures baseline clickjacking, MIME-sniffing, and CSP headers in next.config.mjs', async () => {
    const resolved = nextConfig('phase-production-build');
    const headersList = await resolved.headers!();
    const globalRule = headersList.find((r: { source: string }) => r.source === '/(.*)');
    expect(globalRule).toBeDefined();
    const map = new Map(globalRule!.headers.map((h: { key: string; value: string }) => [h.key, h.value]));
    expect(map.get('X-Frame-Options')).toBe('DENY');
    expect(map.get('X-Content-Type-Options')).toBe('nosniff');
    expect(String(map.get('Content-Security-Policy'))).toContain("frame-ancestors 'none'");
  });
});
