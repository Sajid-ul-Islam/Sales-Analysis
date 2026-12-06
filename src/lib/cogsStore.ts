import { WcCogsData } from './woocommerce/types';
import { getClientAuthHeaders } from './auth/clientAuth';
import { loadServerDataJsonSync } from './server/jsonLoader';

let clientCogsCache: WcCogsData | null = null;
let inflightPromise: Promise<WcCogsData | null> | null = null;

/**
 * Returns the active SKU-to-COGS catalog synchronously.
 * - On Node/SSR/Vitest: reads wc-sku-cogs.json lazily from disk (cached in memory, never bundled for client).
 * - On Browser: returns the hydrated client cache once loaded via ensureClientCogsLoaded().
 */
export function getCogsDataSync(): WcCogsData | null {
  if (clientCogsCache) return clientCogsCache;
  if (typeof window === 'undefined') {
    return loadServerDataJsonSync<WcCogsData>('wc-sku-cogs.json');
  }
  return null;
}

export function setClientCogsData(data: WcCogsData | null): void {
  clientCogsCache = data;
}

/**
 * Fetches wc-sku-cogs data asynchronously on browser clients (single deduplicated request).
 */
export async function ensureClientCogsLoaded(): Promise<WcCogsData | null> {
  if (clientCogsCache) return clientCogsCache;
  if (typeof window === 'undefined') {
    return loadServerDataJsonSync<WcCogsData>('wc-sku-cogs.json');
  }
  if (inflightPromise) return inflightPromise;

  inflightPromise = fetch('/api/sync/woocommerce/cogs', {
    headers: getClientAuthHeaders(),
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = await res.json().catch(() => null);
      if (json?.success && json.data) {
        clientCogsCache = json.data as WcCogsData;
        return clientCogsCache;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}
