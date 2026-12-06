import type { RawOrderRow, DatasetSnapshot } from '@/types';
import {
  DateScope,
  CustomDateRange,
  filterOrdersByDateScope,
  getDynamicDatasetTitle,
} from '@/lib/dateFilter';
import {
  setCacheItem,
  getCacheItem,
  getIndexedDbItem,
  DEEN_CACHE_KEYS,
} from '@/lib/cacheManager';
import { getClientAuthHeaders } from '@/lib/auth/clientAuth';
import type { DataProvenanceInfo } from '@/lib/dataAudit';
import { saveOrdersToPartitions, loadAllPartitionOrders, upsertOrderRows } from '@/lib/sync/partitionStore';

const LAST_SYNC_ISO_KEY = 'deen_dataset_last_sync_iso';

function recordLastSyncTimestamp(iso?: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LAST_SYNC_ISO_KEY, iso || new Date().toISOString());
  } catch {}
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
  setStatusMessage('Loading verified workspace ledger datasets...');

  const applyAndReconcileSnapshot = (snapshot: DatasetSnapshot, dynamicTitle: string) => {
    setUploadedDataset(snapshot);
    setDataSourceMode('UPLOAD');
    setRawOrders(snapshot.orders || []);
    saveOrdersToPartitions(snapshot.orders || []).catch(() => {});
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

  // 1. Instant recovery from local cache unless hard refresh is requested
  if (!forceBypassCache) {
    let rawCached = getCacheItem<DatasetSnapshot>(DEEN_CACHE_KEYS.ACTIVE_DATASET);
    if (!rawCached || !rawCached.orders || rawCached.orders.length === 0) {
      rawCached = await getIndexedDbItem<DatasetSnapshot>(DEEN_CACHE_KEYS.ACTIVE_DATASET);
    }
    if (rawCached && rawCached.orders && rawCached.orders.length > 0) {
      const cached = applySampling(rawCached);
      const dynamicTitle = cached.sourceName || getDynamicDatasetTitle(cached.orders, 'UPLOAD');
      const filtered = applyAndReconcileSnapshot(cached, dynamicTitle);
      const pathaoInfo = (cached.pathaoDelivery || []).length ? `, ${cached.pathaoDelivery.length} Pathao delivery records` : '';
      setStatusMessage(
        `⚡ Restored from Local Cache: ${filtered.filteredOrders.length.toLocaleString()} orders (${filtered.label})${pathaoInfo}, ${cached.returns.length} returns, ${cached.partials.length} partials.`
      );
      setIsProcessing(false);
      setInitialLoading(false);

      // SWR: Prefer lightweight ?updated_since= delta sync when prior timestamp is available
      const storedEtag = typeof window !== 'undefined' ? localStorage.getItem('deen_dataset_etag') : null;
      const lastSyncIso = typeof window !== 'undefined' ? localStorage.getItem(LAST_SYNC_ISO_KEY) : null;
      const swrUrl = lastSyncIso
        ? `/api/sample-data?updated_since=${encodeURIComponent(lastSyncIso)}`
        : '/api/sample-data';
      fetch(swrUrl, {
        headers: getClientAuthHeaders(!lastSyncIso && storedEtag ? { 'If-None-Match': storedEtag } : undefined),
      })
        .then(async (bgRes) => {
          if (bgRes.status === 200) {
            const bgData = await bgRes.json().catch(() => null);
            if (!bgData || !bgData.success) return;

            if (bgData.isDelta) {
              recordLastSyncTimestamp();
              const deltaOrders = Array.isArray(bgData.orders) ? bgData.orders : [];
              if (deltaOrders.length === 0) return;
              const merged = upsertOrderRows(cached.orders || [], deltaOrders).merged;
              const mergedTitle = getDynamicDatasetTitle(merged, 'UPLOAD', '📁 Verified Master Ledger');
              const snapshot = applySampling({
                orders: merged,
                pathaoDelivery: cached.pathaoDelivery || [],
                returns: cached.returns || [],
                partials: cached.partials || [],
                exchanges: cached.exchanges || [],
                sourceName: mergedTitle,
              });
              setCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET, snapshot, { ttlMs: 7 * 24 * 3600 * 1000, tag: 'dataset' });
              const reFiltered = applyAndReconcileSnapshot(snapshot, mergedTitle);
              setStatusMessage(
                `⚡ Delta Sync Applied: +${deltaOrders.length.toLocaleString()} updated rows (${reFiltered.filteredOrders.length.toLocaleString()} active).`
              );
              return;
            }

            if (bgData.ordersCount > 0) {
              recordLastSyncTimestamp();
              const newEtag = bgRes.headers.get('ETag');
              if (newEtag && typeof window !== 'undefined') {
                try { localStorage.setItem('deen_dataset_etag', newEtag); } catch {}
              }
              const bgTitle = getDynamicDatasetTitle(bgData.orders || [], 'UPLOAD', '📁 Verified Master Ledger');
              const snapshot = applySampling({
                orders: bgData.orders || [],
                pathaoDelivery: bgData.pathaoDelivery || [],
                returns: bgData.returns || [],
                partials: bgData.partials || [],
                exchanges: bgData.exchanges || [],
                sourceName: bgTitle,
              });
              setCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET, snapshot, { ttlMs: 7 * 24 * 3600 * 1000, tag: 'dataset' });
              const reFiltered = applyAndReconcileSnapshot(snapshot, bgTitle);
              setStatusMessage(`⚡ Updated with Latest Server Baseline: ${reFiltered.filteredOrders.length.toLocaleString()} orders.`);
            }
          }
        })
        .catch(() => {});
      return;
    }

    // 1b. Check Partitioned Month Store (IndexedDB)
    try {
      const partitionOrders = await loadAllPartitionOrders();
      if (partitionOrders && partitionOrders.length > 0) {
        const dynamicTitle = getDynamicDatasetTitle(partitionOrders, 'UPLOAD', '⚡ Partitioned Store');
        setRawOrders(partitionOrders);
        setDataSourceMode('UPLOAD');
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
        setStatusMessage(`⚡ Restored from Partitioned Store: ${filtered.filteredOrders.length.toLocaleString()} orders (${filtered.label}).`);
        setIsProcessing(false);
        setInitialLoading(false);

        // Hydrate returns, partials, exchanges & Pathao records in background
        fetch('/api/sample-data', {
          headers: getClientAuthHeaders(),
        })
          .then(async (bgRes) => {
            if (!bgRes.ok) return;
            const bgData = await bgRes.json().catch(() => null);
            if (bgData && bgData.success && bgData.ordersCount > 0) {
              const newEtag = bgRes.headers.get('ETag');
              if (newEtag && typeof window !== 'undefined') {
                try { localStorage.setItem('deen_dataset_etag', newEtag); } catch {}
              }
              const bgTitle = getDynamicDatasetTitle(bgData.orders || [], 'UPLOAD', '📁 Verified Master Ledger');
              const snapshot = applySampling({
                orders: bgData.orders || [],
                pathaoDelivery: bgData.pathaoDelivery || [],
                returns: bgData.returns || [],
                partials: bgData.partials || [],
                exchanges: bgData.exchanges || [],
                sourceName: bgTitle,
              });
              setCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET, snapshot, { ttlMs: 7 * 24 * 3600 * 1000, tag: 'dataset' });
              applyAndReconcileSnapshot(snapshot, bgTitle);
            }
          })
          .catch(() => {});
        return;
      }
    } catch (err) {
      console.warn('Notice reading partition store on mount:', err);
    }
  }

  // 2. Fetch baseline from local API (Option C Master Baseline)
  try {
    const storedEtag = !forceBypassCache && typeof window !== 'undefined' ? localStorage.getItem('deen_dataset_etag') : null;
    let res = await fetch('/api/sample-data', {
      headers: getClientAuthHeaders(storedEtag ? { 'If-None-Match': storedEtag } : undefined),
    });

    // HTTP 304 Not Modified: Cloud dataset is identical to browser cache (0 bytes transferred)
    if (res.status === 304) {
      const existingCached = await getIndexedDbItem<DatasetSnapshot>(DEEN_CACHE_KEYS.ACTIVE_DATASET);
      if (existingCached && existingCached.orders && existingCached.orders.length > 0) {
        const cached = applySampling(existingCached);
        const dynamicTitle = cached.sourceName || getDynamicDatasetTitle(cached.orders, 'UPLOAD');
        const filtered = applyAndReconcileSnapshot(cached, dynamicTitle);
        const pathaoInfo = (cached.pathaoDelivery || []).length ? `, ${cached.pathaoDelivery.length} Pathao records` : '';
        setStatusMessage(`⚡ Restored (304 Verified Fresh): ${filtered.filteredOrders.length.toLocaleString()} orders (${filtered.label})${pathaoInfo}.`);
        setIsProcessing(false);
        setInitialLoading(false);
        return;
      }
      if (typeof window !== 'undefined') {
        try { localStorage.removeItem('deen_dataset_etag'); } catch {}
      }
      res = await fetch('/api/sample-data', {
        headers: getClientAuthHeaders(),
      });
    }

    const data = await res.json();
    if (data.success && data.ordersCount > 0) {
      recordLastSyncTimestamp();
      const newEtag = res.headers.get('ETag');
      if (newEtag && typeof window !== 'undefined') {
        try { localStorage.setItem('deen_dataset_etag', newEtag); } catch {}
      }
      if (data.provenance) {
        setDataProvenance(data.provenance);
      }
      const dynamicTitle = getDynamicDatasetTitle(data.orders || [], 'UPLOAD', '📁 Verified Master Ledger');
      const snapshot = applySampling({
        orders: data.orders || [],
        pathaoDelivery: data.pathaoDelivery || [],
        returns: data.returns || [],
        partials: data.partials || [],
        exchanges: data.exchanges || [],
        sourceName: dynamicTitle,
      });
      setCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET, snapshot, { ttlMs: 7 * 24 * 3600 * 1000, tag: 'dataset' });
      const filtered = applyAndReconcileSnapshot(snapshot, dynamicTitle);
      const pathaoInfo = data.pathaoDeliveryCount ? `, ${data.pathaoDeliveryCount} Pathao delivery records` : '';
      setStatusMessage(
        `Loaded baseline: ${filtered.filteredOrders.length.toLocaleString()} orders (${filtered.label})${pathaoInfo}, ${data.returnsCount} returns, ${data.partialsCount} partials, ${data.exchangesCount || (data.exchanges || []).length} exchanges.`
      );
    } else {
      setDataSourceName('Ready for File Upload');
      setStatusMessage('Ready for file upload: drop store orders and Pathao delivery log into the dropzones below.');
    }
  } catch (err: unknown) {
    console.error('Failed to load sample dataset:', err);
    const errMsg = err instanceof Error ? err.message : String(err);
    setStatusMessage(`Error loading workspace dataset: ${errMsg}`);
  } finally {
    setIsProcessing(false);
    setInitialLoading(false);
  }
}
