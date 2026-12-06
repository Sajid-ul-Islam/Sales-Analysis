import { runReconciliationEngine, IngestionOptions, ReconciliationResult } from './reconciliationEngine';
import { getCogsDataSync } from './cogsStore';
import { RawOrderRow } from '@/types';

let sharedWorker: Worker | null = null;
let latestRequestId = 0;

interface PendingResolve {
  resolve: (result: ReconciliationResult) => void;
  reject: (err: Error) => void;
}
const pending = new Map<number, PendingResolve>();

function getOrCreateWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (sharedWorker) return sharedWorker;
  try {
    const worker = new Worker(new URL('../workers/reconciliation.worker.ts', import.meta.url));
    worker.onmessage = (e: MessageEvent<{ requestId: number; success: boolean; result?: ReconciliationResult; error?: string }>) => {
      const { requestId, success, result, error } = e.data;
      const entry = pending.get(requestId);
      if (!entry) return;
      pending.delete(requestId);
      if (success && result) {
        entry.resolve(result);
      } else {
        entry.reject(new Error(error || 'Reconciliation failed'));
      }
    };
    worker.onerror = () => {
      sharedWorker = null;
      for (const [id, entry] of pending.entries()) {
        pending.delete(id);
        entry.reject(new Error('Web Worker error'));
      }
    };
    worker.onmessageerror = () => {
      for (const [id, entry] of pending.entries()) {
        pending.delete(id);
        entry.reject(new Error('Web Worker message deserialization error'));
      }
    };
    sharedWorker = worker;
    return sharedWorker;
  } catch {
    return null;
  }
}

/**
 * Runs runReconciliationEngine off the main UI thread via Web Worker when available,
 * falling back transparently to synchronous main-thread execution on unsupported hosts/tests.
 */
export async function runReconciliationAsync(
  rawOrders: RawOrderRow[],
  rawReturns: RawOrderRow[],
  rawPartials: RawOrderRow[],
  config: IngestionOptions,
  rawExchanges: RawOrderRow[] = [],
  rawPathaoDelivery: RawOrderRow[] = []
): Promise<{ result: ReconciliationResult; stale: boolean }> {
  const requestId = ++latestRequestId;
  const worker = getOrCreateWorker();

  if (worker) {
    try {
      const cogsData = getCogsDataSync();
      const result = await new Promise<ReconciliationResult>((resolve, reject) => {
        pending.set(requestId, { resolve, reject });
        worker.postMessage({
          requestId,
          rawOrders,
          rawReturns,
          rawPartials,
          config,
          rawExchanges,
          rawPathaoDelivery,
          cogsData,
        });
      });
      return { result, stale: requestId !== latestRequestId };
    } catch {
      // Fallback to main thread if worker fails
    }
  }

  const result = runReconciliationEngine(
    rawOrders,
    rawReturns,
    rawPartials,
    config,
    rawExchanges,
    rawPathaoDelivery
  );
  return { result, stale: requestId !== latestRequestId };
}
