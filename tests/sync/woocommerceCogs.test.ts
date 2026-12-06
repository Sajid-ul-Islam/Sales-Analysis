import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { GET as getCogsRoute } from '@/app/api/sync/woocommerce/cogs/route';
import { GET as getStockRoute } from '@/app/api/sync/woocommerce/stock/route';
import { WcCogsData, getItemCogsInfo } from '@/lib/woocommerceClient';

describe('WooCommerce SKU COGS Extraction & API Engine', () => {
  const TEST_TOKEN = 'test-cogs-bearer-token-32chars!';
  beforeEach(() => {
    process.env.API_BEARER_TOKEN = TEST_TOKEN;
  });
  it('has a valid persistent wc-sku-cogs.json seed file', () => {
    const filePath = path.join(process.cwd(), 'src', 'data', 'wc-sku-cogs.json');
    expect(fs.existsSync(filePath)).toBe(true);

    const raw = fs.readFileSync(filePath, 'utf-8');
    const data: WcCogsData = JSON.parse(raw);

    expect(data.fetchedAt).toBeDefined();
    expect(data.totalProducts).toBeGreaterThan(0);
    expect(data.totalSkusWithCogs).toBeGreaterThan(0);
    expect(Object.keys(data.bySku).length).toBeGreaterThan(0);
    expect(Object.keys(data.byId).length).toBeGreaterThan(0);

    // Verify sample SKU
    const sampleRecord = data.bySku['109-0102-085']; // DEEN Black Bifold Wallet
    expect(sampleRecord).toBeDefined();
    expect(sampleRecord.cogs).toBe(450);
    expect(sampleRecord.regularPrice).toBe(950);
    expect(sampleRecord.grossMarginPercent).toBe(52.6);
  });

  it('blocks unauthenticated GET requests to COGS and stock routes', async () => {
    const anonCogs = new Request('http://localhost:3000/api/sync/woocommerce/cogs', { method: 'GET' });
    expect((await getCogsRoute(anonCogs)).status).toBe(401);

    const fakeBearerStock = new Request('http://localhost:3000/api/sync/woocommerce/stock', {
      method: 'GET',
      headers: { Authorization: 'Bearer invalid-token' },
    });
    expect((await getStockRoute(fakeBearerStock)).status).toBe(401);
  });

  it('serves cached COGS data via authenticated GET /api/sync/woocommerce/cogs', async () => {
    const req = new Request('http://localhost:3000/api/sync/woocommerce/cogs', {
      method: 'GET',
      headers: {
        'x-forwarded-for': '127.0.0.1',
        Authorization: `Bearer ${TEST_TOKEN}`,
      },
    });

    const res = await getCogsRoute(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeDefined();
    expect(body.data.totalSkusWithCogs).toBeGreaterThan(0);
    expect(body.data.bySku['109-0102-085'].cogs).toBe(450);
  });

  it('resolves exact regularPrice and MRP alongside COGS in getItemCogsInfo', () => {
    const info = getItemCogsInfo('109-0102-085', 850);
    expect(info.cogs).toBe(450);
    expect(info.regularPrice).toBe(950);
    expect(info.mrp).toBe(950);
    expect(info.isExact).toBe(true);

    const fallback = getItemCogsInfo('UNKNOWN-SKU-999', 1200);
    expect(fallback.cogs).toBe("didn'tget");
    expect(fallback.mrp).toBe(1200);
    expect(fallback.isExact).toBe(false);
    expect(fallback.cogsSource).toBe("didn'tget");
  });

  it('applies management COGS rules (195 bottle, 120 mask, 280 card holder) and preserves negative clearance margins', () => {
    const bottle = getItemCogsInfo('109-0501-001', 495, { itemName: 'Aluminum Water Bottle - 750ml' });
    expect(bottle.cogs).toBe(195);
    expect(bottle.isExact).toBe(true);
    expect(bottle.cogsSource).toBe('MANAGEMENT_SPECIFIED');

    const mask = getItemCogsInfo('109-0502-001', 250, { itemName: 'DEEN Face Mask' });
    expect(mask.cogs).toBe(120);
    expect(mask.isExact).toBe(true);
    expect(mask.cogsSource).toBe('MANAGEMENT_SPECIFIED');

    const holder = getItemCogsInfo('109-0104-001', 550, { itemName: 'Leather Card Holder' });
    expect(holder.cogs).toBe(280);
    expect(holder.isExact).toBe(true);
    expect(holder.cogsSource).toBe('MANAGEMENT_SPECIFIED');

    // Clearance sweatshirt: sold at 494 against WC COGS 565 -> must NOT clamp negative margin to 0
    const clearance = getItemCogsInfo('108-0101-010', 494, { itemName: 'DEEN Off-white Sweatshirt in French-Terry - M' });
    expect(clearance.cogs).toBe(565);
    expect(clearance.marginAmount).toBe(-71);
    expect(clearance.marginPercent).toBe(-14.4);
    expect(clearance.isExact).toBe(true);
  });
});
