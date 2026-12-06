import { runReconciliationEngine } from '@/lib/reconciliationEngine';
import type { IngestionOptions } from '@/lib/reconciliationEngine';
import { setClientCogsData } from '@/lib/cogsStore';
import { WcCogsData } from '@/lib/woocommerce/types';
import { RawOrderRow } from '@/types';

export interface ReconciliationWorkerRequest {
  requestId: number;
  rawOrders: RawOrderRow[];
  rawReturns: RawOrderRow[];
  rawPartials: RawOrderRow[];
  config: IngestionOptions;
  rawExchanges: RawOrderRow[];
  rawPathaoDelivery: RawOrderRow[];
  cogsData?: WcCogsData | null;
}

self.onmessage = (event: MessageEvent<ReconciliationWorkerRequest>) => {
  const { requestId, rawOrders, rawReturns, rawPartials, config, rawExchanges, rawPathaoDelivery, cogsData } = event.data;
  try {
    if (cogsData) {
      setClientCogsData(cogsData);
    }
    const result = runReconciliationEngine(
      rawOrders,
      rawReturns,
      rawPartials,
      config,
      rawExchanges,
      rawPathaoDelivery
    );
    self.postMessage({ requestId, success: true, result });
  } catch (err: unknown) {
    self.postMessage({
      requestId,
      success: false,
      error: err instanceof Error ? err.message : 'Worker reconciliation failed',
    });
  }
};
