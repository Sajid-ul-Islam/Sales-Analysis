import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import { createSessionToken, SESSION_COOKIE_NAME } from '@/lib/auth/session';
import { GET as getSampleData } from '@/app/api/sample-data/route';

describe('E2E URL Routing, Middleware Auth Redirects & Delta Sync Flow', () => {
  beforeEach(() => {
    process.env.SESSION_SECRET = 'test-e2e-routing-secret-32chars-minimum!';
  });

  it('redirects unauthenticated slug requests to /login while preserving path & query parameters', async () => {
    const req1 = new NextRequest('http://localhost:3000/live-ops');
    const res1 = await middleware(req1);
    expect(res1.status).toBe(307);
    expect(res1.headers.get('location')).toBe('http://localhost:3000/login?redirect=%2Flive-ops');

    const req2 = new NextRequest('http://localhost:3000/orders?status=FULL_RETURN&scope=7d');
    const res2 = await middleware(req2);
    expect(res2.status).toBe(307);
    expect(res2.headers.get('location')).toBe(
      'http://localhost:3000/login?redirect=%2Forders%3Fstatus%3DFULL_RETURN%26scope%3D7d'
    );

    const req3 = new NextRequest('http://localhost:3000/?tab=tabOrders');
    const res3 = await middleware(req3);
    expect(res3.status).toBe(307);
    expect(res3.headers.get('location')).toBe('http://localhost:3000/login?redirect=%2F%3Ftab%3DtabOrders');
  });

  it('allows authenticated users through slug routes and redirects /login back to /', async () => {
    const token = await createSessionToken({
      id: 'u-1',
      username: 'ops',
      displayName: 'Ops Lead',
      role: 'admin',
      authMethod: 'PASSCODE',
    });

    const slugReq = new NextRequest('http://localhost:3000/outlet-sales?scope=7d', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const slugRes = await middleware(slugReq);
    expect(slugRes.status).toBe(200);
    expect(slugRes.headers.get('location')).toBeNull();

    const loginReq = new NextRequest('http://localhost:3000/login', {
      headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
    });
    const loginRes = await middleware(loginReq);
    expect(loginRes.status).toBe(307);
    expect(loginRes.headers.get('location')).toBe('http://localhost:3000/');
  });

  it('does not bypass auth middleware when an /api/* path contains a dot', async () => {
    const dotApiReq = new NextRequest('http://localhost:3000/api/sync/status.json');
    const dotApiRes = await middleware(dotApiReq);
    expect(dotApiRes.status).toBe(401);
  });

  it('serves compact delta payloads when ?updated_since= is passed to GET /api/sample-data', async () => {
    const futureReq = new NextRequest('http://localhost:3000/api/sample-data?updated_since=2099-01-01T00:00:00Z');
    const res = await getSampleData(futureReq);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.isDelta).toBe(true);
    expect(body.updatedSince).toBe('2099-01-01T00:00:00Z');
    expect(body.ordersCount).toBe(0);
    expect(Array.isArray(body.orders)).toBe(true);
  });
});
