import type { RawOrderRow, DatasetSnapshot } from '@/types';
import {
  DateScope,
  CustomDateRange,
  filterOrdersByDateScope,
  getDynamicDatasetTitle,
} from '@/lib/dateFilter';
import {
  getCacheItem,
  getIndexedDbItem,
  removeCacheItem,
  DEEN_CACHE_KEYS,
} from '@/lib/cacheManager';
import type { DataProvenanceInfo } from '@/lib/dataAudit';
import { loadAllPartitionOrders, clearAllPartitions } from '@/lib/sync/partitionStore';

const NO_BASELINE_MIGRATION_KEY = 'deen_no_baseline_v1';

/**
 * Detects legacy snapshots/caches that originated from the static `baselineSample.json` bundle
 * so stale fake/historical orders are automatically purged without affecting real user uploads
 * or live WooCommerce syncs.
 */
export function isLegacyBaselineSnapshot(
  snapshot: DatasetSnapshot | null | undefined,
  storedEtag?: string | null
): boolean {
  if (!snapshot) return false;
  if (storedEtag && storedEtag.startsWith('W/"baseline-')) return true;
  const src = String(snapshot.sourceName || '');
  if (
    src.includes('Master Baseline') ||
    src.includes('Updated Baseline Dataset') ||
    src.startsWith('📁 Verified Master Ledger') ||
    src.startsWith('⚡ Live WooCommerce Master')
  ) {
    return true;
  }
  const orders = snapshot.orders || [];
  // Legacy baseline bundle had ~6,191 Nov 19 compacted rows and no genuine user upload/API provenance
  if (orders.length === 6191 && !src.startsWith('📂') && !src.startsWith('☁️')) {
    return true;
  }
  return false;
}

export interface BaselineLoaderCallbacks {
  forceBypassCache: boolean;
  dateScope: DateScope;
  customDateRange?: CustomDateRange;
  excludeAugust: boolean;
  excludePOS: boolean;
  applySampling: <T extends DatasetSnapshot>(ds: T) => T;
  setUploadedDataset: (ds: DatasetSnapshot | null) => void;
  setDataSourceMode: (mode: 'UPLOAD' | 'API') => void;
  setRawOrders: (orders: RawOrderRow[]) => void;
  setRawPathaoDelivery: (rows: RawOrderRow[]) => void;
  setRawReturns: (rows: RawOrderRow[]) => void;
  setRawPartials: (rows: RawOrderRow[]) => void;
  setRawExchanges: (rows: RawOrderRow[]) => void;
  setDataSourceName: (name: string) => void;
  setDataProvenance: (provenance: DataProvenanceInfo | null) => void;
  setStatusMessage: (msg: string) => void;
  setIsProcessing: (val: boolean) => void;
  setInitialLoading: (val: boolean) => void;
  computeReconciliation: (
    orders: RawOrderRow[],
    returns: RawOrderRow[],
    partials: RawOrderRow[],
    excludeAug: boolean,
    excludePos: boolean,
    exchanges: RawOrderRow[],
    pathaoDelivery: RawOrderRow[]
  ) => void;
}

export async function runBaselineDatasetLoad(ctx: BaselineLoaderCallbacks): Promise<void> {
  const {
    forceBypassCache,
    dateScope,
    customDateRange,
    excludeAugust,
    excludePOS,
    applySampling,
    setUploadedDataset,
    setDataSourceMode,
    setRawOrders,
    setRawPathaoDelivery,
    setRawReturns,
    setRawPartials,
    setRawExchanges,
    setDataSourceName,
    setDataProvenance,
    setStatusMessage,
    setIsProcessing,
    setInitialLoading,
    computeReconciliation,
  } = ctx;

  setIsProcessing(true);
  setStatusMessage('Restoring verified workspace ledger datasets...');

  const applyAndReconcileSnapshot = (snapshot: DatasetSnapshot, dynamicTitle: string) => {
    const isApiSource = dynamicTitle.startsWith('☁️') || dynamicTitle.includes('Live Cloud');
    setUploadedDataset(snapshot);
    setDataSourceMode(isApiSource ? 'API' : 'UPLOAD');
    setRawOrders(snapshot.orders || []);
    setRawPathaoDelivery(snapshot.pathaoDelivery || []);
    setRawReturns(snapshot.returns || []);
    setRawPartials(snapshot.partials || []);
    setRawExchanges(snapshot.exchanges || []);
    setDataSourceName(dynamicTitle);
    const filtered = filterOrdersByDateScope(snapshot.orders || [], dateScope, customDateRange);
    computeReconciliation(
      filtered.filteredOrders,
      snapshot.returns || [],
      snapshot.partials || [],
      excludeAugust,
      excludePOS,
      snapshot.exchanges || [],
      snapshot.pathaoDelivery || []
    );
    return filtered;
  };

  try {
    const storedEtag = typeof window !== 'undefined' ? localStorage.getItem('deen_dataset_etag') : null;
    const migrationDone = typeof window !== 'undefined' && localStorage.getItem(NO_BASELINE_MIGRATION_KEY) === '1';

    if (!forceBypassCache) {
      let rawCached = getCacheItem<DatasetSnapshot>(DEEN_CACHE_KEYS.ACTIVE_DATASET);
      if (!rawCached || !rawCached.orders || rawCached.orders.length === 0) {
        rawCached = await getIndexedDbItem<DatasetSnapshot>(DEEN_CACHE_KEYS.ACTIVE_DATASET);
      }

      // One-time cleanup: purge any legacy baselineSample.json cache/partitions so fake orders never linger
      if (isLegacyBaselineSnapshot(rawCached, storedEtag)) {
        removeCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET);
        removeCacheItem(DEEN_CACHE_KEYS.LIVE_TERMINAL);
        await clearAllPartitions().catch(() => {});
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('deen_dataset_etag');
            localStorage.removeItem('deen_dataset_last_sync_iso');
            localStorage.setItem(NO_BASELINE_MIGRATION_KEY, '1');
          } catch {}
        }
        rawCached = null;
      }

      if (rawCached && rawCached.orders && rawCached.orders.length > 0) {
        if (typeof window !== 'undefined' && !migrationDone) {
          try {
            localStorage.setItem(NO_BASELINE_MIGRATION_KEY, '1');
          } catch {}
        }
        const cached = applySampling(rawCached);
        const dynamicTitle = cached.sourceName || getDynamicDatasetTitle(cached.orders, 'UPLOAD');
        const filtered = applyAndReconcileSnapshot(cached, dynamicTitle);
        const pathaoInfo = (cached.pathaoDelivery || []).length ? `, ${cached.pathaoDelivery.length} Pathao delivery records` : '';
        setStatusMessage(
          `⚡ Restored from Local Cache: ${filtered.filteredOrders.length.toLocaleString()} orders (${filtered.label})${pathaoInfo}.`
        );
        return;
      }

      // Check Partitioned Month Store only if the one-time legacy baseline purge already completed
      // or no legacy baseline ETag was present.
      const hadBaselineEtag = Boolean(storedEtag && storedEtag.startsWith('W/"baseline-'));
      if (migrationDone && !hadBaselineEtag) {
        try {
          const partitionOrders = await loadAllPartitionOrders();
          if (partitionOrders && partitionOrders.length > 0) {
            const dynamicTitle = getDynamicDatasetTitle(partitionOrders, 'API', '☁️ Partitioned Store');
            setRawOrders(partitionOrders);
            setDataSourceMode('API');
            setDataSourceName(dynamicTitle);
            const filtered = filterOrdersByDateScope(partitionOrders, dateScope, customDateRange);
            computeReconciliation(
              filtered.filteredOrders,
              [],
              [],
              excludeAugust,
              excludePOS,
              [],
              []
            );
            setStatusMessage(
              `⚡ Restored from Partitioned Store: ${filtered.filteredOrders.length.toLocaleString()} orders (${filtered.label}).`
            );
            return;
          }
        } catch (err) {
          console.warn('Notice reading partition store on mount:', err);
        }
      } else if (!migrationDone) {
        // First load after removing static baseline: wipe unverified legacy partitions
        removeCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET);
        removeCacheItem(DEEN_CACHE_KEYS.LIVE_TERMINAL);
        await clearAllPartitions().catch(() => {});
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('deen_dataset_etag');
            localStorage.removeItem('deen_dataset_last_sync_iso');
            localStorage.setItem(NO_BASELINE_MIGRATION_KEY, '1');
          } catch {}
        }
      }
    }

    // Never auto-load static baselineSample.json. Start cleanly ready for Live WooCommerce Sync or File Upload.
    setRawOrders([]);
    setRawPathaoDelivery([]);
    setRawReturns([]);
    setRawPartials([]);
    setRawExchanges([]);
    setDataProvenance(null);
    setDataSourceName('Ready for Live Sync or Upload');
    setStatusMessage('Ready: sync live WooCommerce orders or upload your spreadsheets.');
  } finally {
    setIsProcessing(false);
    setInitialLoading(false);
  }
}
