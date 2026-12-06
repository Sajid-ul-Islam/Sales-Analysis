import { describe, it, expect, afterEach } from 'vitest';
import { parseSpreadsheetFileAsync } from '@/lib/spreadsheetWorkerClient';

describe('Spreadsheet Web Worker Client (parseSpreadsheetFileAsync)', () => {
  const originalWindow = globalThis.window;
  const originalWorker = globalThis.Worker;

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      globalThis.window = originalWindow;
    }
    if (originalWorker === undefined) {
      delete (globalThis as { Worker?: unknown }).Worker;
    } else {
      globalThis.Worker = originalWorker;
    }
  });

  it('parses uploaded order CSV buffers via main-thread fallback when Worker is unavailable', async () => {
    const csvContent =
      'Order ID,Order Date,Customer Name,Phone,Item Name,SKU,Quantity,Item Cost,Total\n' +
      '22001,2026-11-12,Ayesha Khan,01711000099,DEEN Pique Polo - M,DPP-M,1,1200,1250\n';
    const file = new File([csvContent], 'orders.csv', { type: 'text/csv' });

    const rows = await parseSpreadsheetFileAsync(file, 'orders');
    expect(rows.length).toBe(1);
    expect(String(rows[0]['Order ID'])).toBe('22001');
    expect(String(rows[0]['SKU'])).toBe('DPP-M');
  });

  it('delegates parsing to Web Worker when available in browser environments', async () => {
    class MockSpreadsheetWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: Event) => void) | null = null;
      onmessageerror: ((e: MessageEvent) => void) | null = null;

      postMessage(payload: { requestId: number; kind: string; buffer: ArrayBuffer }) {
        setTimeout(() => {
          this.onmessage?.({
            data: {
              requestId: payload.requestId,
              success: true,
              rows: [{ 'Order ID': '22002', SKU: 'TEST-SKU', Quantity: 2 }],
            },
          } as MessageEvent);
        }, 5);
      }
    }

    (globalThis as unknown as { window: Record<string, unknown> }).window = {};
    (globalThis as unknown as { Worker: typeof Worker }).Worker =
      MockSpreadsheetWorker as unknown as typeof Worker;

    const file = new File(['Order ID,SKU\n22002,TEST-SKU\n'], 'orders.csv', { type: 'text/csv' });
    const rows = await parseSpreadsheetFileAsync(file, 'orders');
    expect(rows.length).toBe(1);
    expect(String(rows[0]['Order ID'])).toBe('22002');
  });
});
