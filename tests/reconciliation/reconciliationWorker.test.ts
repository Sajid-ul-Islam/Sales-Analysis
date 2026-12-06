import { describe, it, expect, afterEach } from 'vitest';
import { runReconciliationAsync } from '@/lib/runReconciliationAsync';
import { singleParcelDeliveredOrder, singleParcelDeliveredCourier } from '../fixtures/reconciliationFixtures';
import { runReconciliationEngine } from '@/lib/reconciliationEngine';

const defaultConfig = {
  excludeAugust: false,
  excludePOS: false,
  insideDeliveryFee: 50,
  outsideDeliveryFee: 90,
  packagingCost: 25,
  cogsPercent: 42,
  exactTolerance: 2,
};

describe('Async / Web-Worker Reconciliation Wrapper (runReconciliationAsync)', () => {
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

  it('executes reconciliation cleanly via main-thread fallback in non-Worker environments', async () => {
    const { result, stale } = await runReconciliationAsync(
      singleParcelDeliveredOrder,
      [],
      [],
      defaultConfig,
      [],
      singleParcelDeliveredCourier
    );

    expect(stale).toBe(false);
    expect(result.reconciledOrders.length).toBe(1);
    expect(result.summary.grossOrders).toBe(1);
    expect(result.reconciledOrders[0].orderId).toBe('20001');
  });

  it('marks earlier overlapping Worker requests stale when newer requests are dispatched concurrently', async () => {
    class MockAsyncWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: Event) => void) | null = null;
      onmessageerror: ((e: MessageEvent) => void) | null = null;

      postMessage(payload: { requestId: number; rawOrders: typeof singleParcelDeliveredOrder }) {
        const delayMs = payload.requestId % 2 === 1 ? 30 : 5;
        setTimeout(() => {
          const res = runReconciliationEngine(
            payload.rawOrders,
            [],
            [],
            defaultConfig,
            [],
            singleParcelDeliveredCourier
          );
          this.onmessage?.({
            data: { requestId: payload.requestId, success: true, result: res },
          } as MessageEvent);
        }, delayMs);
      }
    }

    (globalThis as unknown as { window: Record<string, unknown> }).window = {};
    (globalThis as unknown as { Worker: typeof Worker }).Worker = MockAsyncWorker as unknown as typeof Worker;

    const [first, second] = await Promise.all([
      runReconciliationAsync(singleParcelDeliveredOrder, [], [], defaultConfig, [], singleParcelDeliveredCourier),
      runReconciliationAsync(singleParcelDeliveredOrder, [], [], defaultConfig, [], singleParcelDeliveredCourier),
    ]);

    expect(first.stale).toBe(true);
    expect(second.stale).toBe(false);
    expect(second.result.summary.grossOrders).toBe(1);
  });
});
