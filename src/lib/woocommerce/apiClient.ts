import { getSecretsWithOverrides } from '../secrets';
import { withExponentialBackoff } from '../sync/retry';
import {
  WcCredentials,
  WcOrder,
  WcFetchOptions,
  WcOrderTrackingUpdate,
} from './types';

export async function testWooCommerceConnection(credentials?: WcCredentials): Promise<{
  success: boolean;
  status: number;
  message: string;
}> {
  const { woocommerce: wc } = getSecretsWithOverrides({ woocommerce: credentials });
  if (!wc.store_url || !wc.consumer_key || !wc.consumer_secret) {
    return {
      success: false,
      status: 400,
      message: 'WooCommerce credentials not configured in Vercel environment variables or Settings.',
    };
  }

  const url = `${wc.store_url.replace(/\/+$/, '')}/wp-json/wc/v3/orders?per_page=1`;
  const authHeader = 'Basic ' + Buffer.from(`${wc.consumer_key}:${wc.consumer_secret}`).toString('base64');

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    let res: Response;
    try {
      res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'Accept': 'application/json',
          'Authorization': authHeader,
          'User-Agent': 'Mozilla/5.0 DEEN-Commerce-Engine/2.0 (Next.js; Vercel Serverless)',
        },
      });
    } finally {
      clearTimeout(timeoutId);
    }

    if (res.ok) {
      return {
        success: true,
        status: res.status,
        message: 'Connected successfully to WooCommerce REST API.',
      };
    }

    const contentType = res.headers.get('content-type') || '';
    let errJson: { code?: string; message?: string } = {};
    if (contentType.includes('application/json')) {
      errJson = await res.json().catch(() => ({}));
    } else {
      const text = await res.text().catch(() => '');
      if (text.includes('<!DOCTYPE') || text.includes('<html')) {
        return {
          success: false,
          status: res.status,
          message: `WooCommerce server returned HTML error page (HTTP ${res.status}). Verify store URL and firewall whitelist.`,
        };
      }
    }

    if (res.status === 401 && errJson.code === 'woocommerce_rest_cannot_view') {
      return {
        success: false,
        status: 401,
        message:
          'WooCommerce 401 (Cannot View): The API key is valid but lacks order viewing permissions. In WP Admin, ensure key permissions are Read/Write for an Admin user.',
      };
    }

    if (res.status === 403) {
      return {
        success: false,
        status: 403,
        message:
          'WooCommerce 403 (Forbidden): Request blocked by WordPress firewall, Wordfence, or Cloudflare. Whitelist server IP or use Application Passwords.',
      };
    }

    return {
      success: false,
      status: res.status,
      message: errJson.message || `WooCommerce HTTP error ${res.status}`,
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        success: false,
        status: 504,
        message: 'WooCommerce connection timed out after 9 seconds. The store server may be slow or blocking serverless requests.',
      };
    }
    return {
      success: false,
      status: 500,
      message: err instanceof Error ? err.message : 'Network error connecting to WooCommerce',
    };
  }
}


export async function fetchWooCommerceOrderNotes(
  orderId: number | string,
  credentials?: WcCredentials
): Promise<string[]> {
  const { woocommerce: wc } = getSecretsWithOverrides({ woocommerce: credentials });
  if (!wc.store_url || !wc.consumer_key || !wc.consumer_secret) return [];

  const url = `${wc.store_url.replace(/\/+$/, '')}/wp-json/wc/v3/orders/${encodeURIComponent(String(orderId))}/notes`;
  const authHeader = 'Basic ' + Buffer.from(`${wc.consumer_key}:${wc.consumer_secret}`).toString('base64');

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'Authorization': authHeader,
        'User-Agent': 'Mozilla/5.0 DEEN-Commerce-Engine/2.0 (Next.js; Vercel Serverless)',
      },
    });
    clearTimeout(timeoutId);
    if (!res.ok) return [];
    const notes = await res.json();
    if (!Array.isArray(notes)) return [];
    return notes.map((n: { note?: string }) => String(n.note || '').trim()).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Concurrently fetches order notes for multiple WooCommerce orders with bounded concurrency.
 */
export async function batchFetchWooCommerceOrderNotes(
  orderIds: Array<number | string>,
  concurrency = 4,
  credentials?: WcCredentials
): Promise<Map<string, string[]>> {
  const results = new Map<string, string[]>();
  const queue = [...orderIds];

  const worker = async () => {
    while (queue.length > 0) {
      const id = queue.shift();
      if (!id) break;
      const notes = await fetchWooCommerceOrderNotes(id, credentials);
      results.set(String(id), notes);
    }
  };

  const workers = Array.from({ length: Math.min(concurrency, orderIds.length) }, () => worker());
  await Promise.all(workers);
  return results;
}


export async function updateWooCommerceOrderTracking(
  orderId: number | string,
  tracking: WcOrderTrackingUpdate,
  credentials?: WcCredentials
): Promise<boolean> {
  const cleanId = String(orderId || '').replace(/\D/g, '');
  if (!cleanId) return false;

  const { woocommerce } = getSecretsWithOverrides({ woocommerce: credentials });
  const effectiveStoreUrl = credentials?.store_url !== undefined ? credentials.store_url : woocommerce.store_url;
  const effectiveKey = credentials?.consumer_key !== undefined ? credentials.consumer_key : woocommerce.consumer_key;
  const effectiveSecret = credentials?.consumer_secret !== undefined ? credentials.consumer_secret : woocommerce.consumer_secret;

  if (!effectiveStoreUrl || !effectiveKey || !effectiveSecret) {
    return false;
  }

  const cleanStoreUrl = effectiveStoreUrl.replace(/\/+$/, '');
  const url = `${cleanStoreUrl}/wp-json/wc/v3/orders/${encodeURIComponent(cleanId)}`;
  const authHeader = 'Basic ' + Buffer.from(`${effectiveKey}:${effectiveSecret}`).toString('base64');

  const metaData: Array<{ key: string; value: unknown }> = [];
  if (tracking.consignmentId) {
    metaData.push({ key: 'ptc_consignment_id', value: tracking.consignmentId });
  }
  if (tracking.status) {
    metaData.push({ key: 'ptc_status', value: tracking.status });
  }
  if (tracking.deliveryFee !== undefined && tracking.deliveryFee > 0) {
    metaData.push({ key: 'ptc_delivery_fee', value: tracking.deliveryFee });
  }
  if (tracking.collectedAmount !== undefined && tracking.collectedAmount > 0) {
    metaData.push({ key: 'ptc_collected_amount', value: tracking.collectedAmount });
  }

  if (metaData.length === 0) return false;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: 'PUT',
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': authHeader,
        'User-Agent': 'Mozilla/5.0 DEEN-Commerce-Engine/2.0 (Next.js; Vercel Serverless)',
      },
      body: JSON.stringify({ meta_data: metaData }),
    });
    clearTimeout(timeoutId);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Batch updates multiple orders' courier tracking metadata in WooCommerce
 * via POST /wp-json/wc/v3/orders/batch (up to 100 orders per batch request).
 */
export async function batchUpdateWooCommerceOrderTracking(
  updates: Array<{
    orderId: number | string;
    consignmentId?: string;
    status?: string;
    deliveryFee?: number;
    collectedAmount?: number;
  }>,
  credentials?: WcCredentials
): Promise<{ success: boolean; updatedCount: number; errors: string[] }> {
  if (!updates || updates.length === 0) {
    return { success: true, updatedCount: 0, errors: [] };
  }

  const { woocommerce } = getSecretsWithOverrides({ woocommerce: credentials });
  const effectiveStoreUrl = credentials?.store_url !== undefined ? credentials.store_url : woocommerce.store_url;
  const effectiveKey = credentials?.consumer_key !== undefined ? credentials.consumer_key : woocommerce.consumer_key;
  const effectiveSecret = credentials?.consumer_secret !== undefined ? credentials.consumer_secret : woocommerce.consumer_secret;

  if (!effectiveStoreUrl || !effectiveKey || !effectiveSecret) {
    return { success: false, updatedCount: 0, errors: ['WooCommerce credentials missing'] };
  }

  const cleanStoreUrl = effectiveStoreUrl.replace(/\/+$/, '');
  const url = `${cleanStoreUrl}/wp-json/wc/v3/orders/batch`;
  const authHeader = 'Basic ' + Buffer.from(`${effectiveKey}:${effectiveSecret}`).toString('base64');

  let updatedCount = 0;
  const errors: string[] = [];

  const chunkSize = 100;
  for (let i = 0; i < updates.length; i += chunkSize) {
    const chunk = updates.slice(i, i + chunkSize);
    const updatePayload = chunk.map((u) => {
      const cleanId = String(u.orderId).replace(/\D/g, '');
      const metaData: Array<{ key: string; value: unknown }> = [];
      if (u.consignmentId) metaData.push({ key: 'ptc_consignment_id', value: u.consignmentId });
      if (u.status) metaData.push({ key: 'ptc_status', value: u.status });
      if (u.deliveryFee) metaData.push({ key: 'ptc_delivery_fee', value: u.deliveryFee });
      if (u.collectedAmount) metaData.push({ key: 'ptc_collected_amount', value: u.collectedAmount });

      return {
        id: parseInt(cleanId, 10),
        meta_data: metaData,
      };
    }).filter((u) => !isNaN(u.id) && u.meta_data.length > 0);

    if (updatePayload.length === 0) continue;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Authorization': authHeader,
          'User-Agent': 'Mozilla/5.0 DEEN-Commerce-Engine/2.0 (Next.js; Vercel Serverless)',
        },
        body: JSON.stringify({ update: updatePayload }),
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        const count = Array.isArray(json.update) ? json.update.length : updatePayload.length;
        updatedCount += count;
      } else {
        errors.push(`Batch ${i / chunkSize + 1} failed: HTTP ${res.status}`);
      }
    } catch (err: unknown) {
      errors.push(err instanceof Error ? err.message : 'Batch request error');
    }
  }

  return {
    success: errors.length === 0,
    updatedCount,
    errors,
  };
}

const WC_STATUS_SYNONYMS: Record<string, string> = {
  hold: 'on-hold',
  'wc-pending': 'pending',
  'wc-processing': 'processing',
  'wc-on-hold': 'on-hold',
  'wc-completed': 'completed',
  'wc-cancelled': 'cancelled',
  'wc-refunded': 'refunded',
  'wc-failed': 'failed',
  'wc-trash': 'trash',
  'wc-waiting': 'waiting',
};

/**
 * Fetches real-time orders from WooCommerce REST API v3 with smart pagination, ordering, and date windowing.
 */
export async function fetchWooCommerceOrders(options: WcFetchOptions = {}): Promise<WcOrder[]> {
  const { woocommerce: wc } = getSecretsWithOverrides({ woocommerce: options.credentials });
  const perPage = Math.min(Math.max(options.perPage || 100, 1), 100);
  const maxPages = options.maxPages || 3;
  const currentPage = options.page || 1;
  let allOrders: WcOrder[] = [];
  const orderBy = options.orderBy || 'date';
  const order = options.order || 'desc';

  const authHeader = 'Basic ' + Buffer.from(`${wc.consumer_key}:${wc.consumer_secret}`).toString('base64');

  const buildPageUrl = (pageNum: number) => {
    const url = new URL(`${wc.store_url.replace(/\/+$/, '')}/wp-json/wc/v3/orders`);
    url.searchParams.set('page', String(pageNum));
    url.searchParams.set('per_page', String(perPage));
    url.searchParams.set('orderby', orderBy);
    url.searchParams.set('order', order);

    const defaultFields = 'id,number,created_via,status,date_created,date_modified,date_modified_gmt,date_completed,date_completed_gmt,customer_note,total,shipping_total,discount_total,payment_method,payment_method_title,billing,shipping,meta_data,line_items,shipping_lines,coupon_lines';
    const fieldsToRequest = options.fields || defaultFields;
    if (fieldsToRequest !== 'all') {
      url.searchParams.set('_fields', fieldsToRequest);
    }

    if (options.status && options.status !== 'any') {
      const rawStatuses = Array.isArray(options.status)
        ? options.status
        : String(options.status).split(',');

      const cleanedStatuses = Array.from(
        new Set(
          rawStatuses
            .map((s) => s.trim().toLowerCase())
            .map((s) => WC_STATUS_SYNONYMS[s] || s)
            .filter((s) => {
              // Strip empty or non-REST aliases ('hold' is already synonymized to 'on-hold')
              if (!s || s === 'hold') return false;
              return true;
            })
        )
      );

      if (cleanedStatuses.length > 0) {
        url.searchParams.set('status', cleanedStatuses.join(','));
      }
    } else if (options.status === 'any') {
      url.searchParams.set('status', 'any');
    }

    if (options.after) {
      const afterStr = options.after.includes('T') ? options.after : `${options.after}T00:00:00`;
      url.searchParams.set('after', afterStr);
    }
    if (options.before) {
      const beforeStr = options.before.includes('T') ? options.before : `${options.before}T23:59:59`;
      url.searchParams.set('before', beforeStr);
    }
    if (options.modifiedAfter) {
      const modAfterStr = options.modifiedAfter.includes('T') ? options.modifiedAfter : `${options.modifiedAfter}T00:00:00`;
      url.searchParams.set('modified_after', modAfterStr);
    }
    if (options.modifiedBefore) {
      const modBeforeStr = options.modifiedBefore.includes('T') ? options.modifiedBefore : `${options.modifiedBefore}T23:59:59`;
      url.searchParams.set('modified_before', modBeforeStr);
    }
    if (options.search) {
      url.searchParams.set('search', options.search.trim());
    }
    if (options.customer) {
      url.searchParams.set('customer', String(options.customer));
    }
    if (options.offset) {
      url.searchParams.set('offset', String(options.offset));
    }
    if (options.datesAreGmt) {
      url.searchParams.set('dates_are_gmt', 'true');
    }
    return url.toString();
  };

  const fetchSinglePage = async (pageNum: number): Promise<{ orders: WcOrder[]; totalPages?: number }> => {
    return withExponentialBackoff(async () => {
      const timeoutMs = options.timeoutMs || 15000;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const pageUrl = buildPageUrl(pageNum);
        const res = await fetch(pageUrl, {
          signal: controller.signal,
          headers: {
            'Accept': 'application/json',
            'Authorization': authHeader,
            'User-Agent': 'Mozilla/5.0 DEEN-Commerce-Engine/2.0 (Next.js; Serverless)',
          },
        });

        const contentType = res.headers.get('content-type') || '';
        const wpTotalPages = res.headers.get('x-wp-totalpages');
        const totalPages = wpTotalPages ? parseInt(wpTotalPages, 10) : undefined;

        if (!res.ok) {
          let errMsg = `Failed to fetch WooCommerce orders: HTTP ${res.status}`;
          if (contentType.includes('application/json')) {
            const err = await res.json().catch(() => ({}));
            errMsg = err.message || errMsg;
          } else {
            const text = await res.text().catch(() => '');
            if (text.includes('<!DOCTYPE') || text.includes('<html')) {
              errMsg = `WooCommerce API returned HTML error (HTTP ${res.status}). Store firewall, Cloudflare, or WordPress error page encountered.`;
            }
          }
          const error = new Error(errMsg) as Error & { status?: number };
          error.status = res.status;
          throw error;
        }

        if (!contentType.includes('application/json')) {
          const text = await res.text().catch(() => '');
          throw new Error(`WooCommerce returned HTML instead of JSON (${res.status}): ${text.slice(0, 80)}`);
        }

        const data = (await res.json()) as WcOrder[];
        return { orders: Array.isArray(data) ? data : [], totalPages };
      } finally {
        clearTimeout(timeoutId);
      }
    }, { maxRetries: 2, baseDelayMs: 350 });
  };

  // 1. Fetch initial page
  const firstResult = await fetchSinglePage(currentPage);
  if (!Array.isArray(firstResult.orders) || firstResult.orders.length === 0) {
    return [];
  }
  allOrders = [...firstResult.orders];

  // 2. Early return if single page requested or less than perPage returned
  if (!options.fetchAllPages || firstResult.orders.length < perPage) {
    return allOrders;
  }

  // 3. Fetch remaining pages in parallel for ultra-fast sub-3s serverless execution
  const effectiveTotalPages = firstResult.totalPages || maxPages;
  const targetMaxPage = Math.min(effectiveTotalPages, maxPages);

  if (targetMaxPage > currentPage) {
    const remainingPages: number[] = [];
    for (let p = currentPage + 1; p <= targetMaxPage; p++) {
      remainingPages.push(p);
    }
    const parallelResults = await Promise.all(remainingPages.map((p) => fetchSinglePage(p)));
    for (const r of parallelResults) {
      if (Array.isArray(r.orders)) {
        allOrders = [...allOrders, ...r.orders];
      }
    }
  }

  return allOrders;
}

/**
 * Transforms WooCommerce nested order objects with line_items into rich flat RawOrderRow records.
 * Accurately extracts branch fulfillment, courier tracking, geographic area, variation attributes,
 * and apparel collection classifications.
 */
