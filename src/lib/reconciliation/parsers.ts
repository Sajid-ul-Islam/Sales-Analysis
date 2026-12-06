import { RawOrderRow } from '@/types';
import { getCategoryForSales } from '../liveCategoryEngine';
import { getLiveWebhookUpdates } from '../pathaoWebhookEngine';
import { FulfillmentBranch } from './types';

export function normalizeOrderId(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let str = String(raw).trim();
  str = str.replace(/^["'\s]+|["'\s]+$/g, '');
  if (str.endsWith('.0')) str = str.slice(0, -2);
  // Support prefixes like D-17263, DD-17263, EXCH-17263, RET-17263
  str = str.replace(/^(DD|D|EXCH|RET)[-_ ]+/i, '');
  return str.trim().replace(/^["'\s]+|["'\s]+$/g, '');
}

export function extractBaseOrderId(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const s = normalizeOrderId(raw);
  const m = s.match(/\d+/);
  return m ? m[0] : s;
}

export function detectFulfillmentBranch(rawId: unknown, note?: unknown, storeName?: unknown): {
  branch: FulfillmentBranch;
  suffix: string;
} {
  const strId = String(rawId || '').trim().replace(/^["'\s]+|["'\s]+$/g, '');
  const strNote = String(note || '').trim().toLowerCase();
  const strStore = String(storeName || '').trim().toLowerCase();

  // Store name hint (from Pathao Master Delivery Report)
  if (strStore.includes('cumilla') || strStore.includes('comilla')) {
    return { branch: 'Cumilla Branch', suffix: 'c' };
  }
  if (strStore.includes('wari')) {
    return { branch: 'Wari Branch', suffix: 'w' };
  }
  if (strStore.includes('sylhet')) {
    return { branch: 'Sylhet Branch', suffix: 's' };
  }
  if (strStore.includes('mirpur')) {
    return { branch: 'Mirpur Outlet POS', suffix: 'm' };
  }

  // Courier order ID suffix check: e.g. "17263 c", "17263-c", "17263c", "17263 w", "17263 s", "17263 m"
  if (/\b\d+\s*c\b|[-_\s]c$/i.test(strId) || /\d+c$/i.test(strId)) {
    return { branch: 'Cumilla Branch', suffix: 'c' };
  }
  if (/\b\d+\s*w\b|[-_\s]w$/i.test(strId) || /\d+w$/i.test(strId)) {
    return { branch: 'Wari Branch', suffix: 'w' };
  }
  if (/\b\d+\s*s\b|[-_\s]s$/i.test(strId) || /\d+s$/i.test(strId)) {
    return { branch: 'Sylhet Branch', suffix: 's' };
  }
  if (/\b\d+\s*m\b|[-_\s]m$/i.test(strId) || /\d+m$/i.test(strId)) {
    return { branch: 'Mirpur Outlet POS', suffix: 'm' };
  }

  // Note hints: require explicit suffixed order ID or branch-dispatch phrasing
  // (avoid bare city/neighborhood names that commonly appear in customer delivery addresses)
  if (
    /\b\d+\s*c\b/i.test(strNote) ||
    /(?:from|sent\s+from|dispatch(?:ed)?\s+from|branch|outlet|pos|split)\s*[:\-]?\s*(?:cumilla|comilla)\b/i.test(strNote) ||
    /\b(?:cumilla|comilla)\s+(?:branch|outlet|pos|dispatch|split)\b/i.test(strNote)
  ) {
    return { branch: 'Cumilla Branch', suffix: 'c' };
  }
  if (
    /\b\d+\s*w\b/i.test(strNote) ||
    /(?:from|sent\s+from|dispatch(?:ed)?\s+from|branch|outlet|pos|split)\s*[:\-]?\s*wari\b/i.test(strNote) ||
    /\bwari\s+(?:branch|outlet|pos|dispatch|split)\b/i.test(strNote)
  ) {
    return { branch: 'Wari Branch', suffix: 'w' };
  }
  if (
    /\b\d+\s*s\b/i.test(strNote) ||
    /(?:from|sent\s+from|dispatch(?:ed)?\s+from|branch|outlet|pos|split)\s*[:\-]?\s*sylhet\b/i.test(strNote) ||
    /\bsylhet\s+(?:branch|outlet|pos|dispatch|split)\b/i.test(strNote)
  ) {
    return { branch: 'Sylhet Branch', suffix: 's' };
  }
  if (
    /\b\d+\s*m\b/i.test(strNote) ||
    /(?:from|sent\s+from|dispatch(?:ed)?\s+from|branch|outlet|pos|split)\s*[:\-]?\s*mirpur\b/i.test(strNote) ||
    /\bmirpur\s+(?:branch|outlet|pos|dispatch|split)\b/i.test(strNote)
  ) {
    return { branch: 'Mirpur Outlet POS', suffix: 'm' };
  }

  return { branch: 'Online Store (Central Warehouse)', suffix: '' };
}

export function cleanPhoneNumber(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  let s = String(raw).trim().replace(/\.0$/, '');
  if (s.includes('*')) {
    return s;
  }
  s = s.replace(/[^0-9]/g, '');
  if (s.startsWith('880')) s = s.slice(2);
  else if (s.startsWith('88')) s = s.slice(2);
  if (s.length === 10 && s.startsWith('1')) s = '0' + s;
  return s;
}

export function hasMultiParcelSuffix(note: unknown): boolean {
  if (!note) return false;
  const str = String(note).trim();
  if (/\b\d+\s*[wcsm]\b/i.test(str)) return true;
  if (/order\s*id\s*\d+\s*[wcsm]\b/i.test(str)) return true;
  return false;
}

export function parseExcelDate(val: unknown): Date | null {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val === 'number') {
    // Excel serial number epoch starts 1899-12-30 (25569 days before 1970-01-01)
    if (val > 20000 && val < 65000) {
      return new Date(Math.round((val - 25569) * 86400 * 1000));
    }
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    const num = Number(trimmed);
    if (!isNaN(num) && num > 20000 && num < 65000) {
      return new Date(Math.round((num - 25569) * 86400 * 1000));
    }
    // Handle DD/MM/YYYY or DD-MM-YYYY format common in Bangladesh
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      const d = dmyMatch[1].padStart(2, '0');
      const m = dmyMatch[2].padStart(2, '0');
      const y = dmyMatch[3];
      return new Date(`${y}-${m}-${d}T12:00:00+06:00`);
    }
    // If ISO date-time without timezone offset or Z, pin to Asia/Dhaka (+06:00)
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?/.test(trimmed) && !trimmed.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      const normalized = trimmed.replace(' ', 'T');
      const parsed = new Date(`${normalized}+06:00`);
      return isNaN(parsed.getTime()) ? null : parsed;
    }
    // If date only (YYYY-MM-DD), parse at midday Dhaka (+06:00)
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const parsed = new Date(`${trimmed}T12:00:00+06:00`);
      return isNaN(parsed.getTime()) ? null : parsed;
    }
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

/**
 * Dynamic Column Alias Resolver.
 * Automatically maps varying column headers across WooCommerce, Shopify, Steadfast, and Pathao.
 */
export function findCol(row: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const c of candidates) {
    const found = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === c.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (found && row[found] !== undefined && row[found] !== null) return String(row[found]);
  }
  return '';
}

/**
 * Detects return, partial, and exchange marks on an order from WooCommerce status,
 * custom order status meta, Pathao plugin fields, and real-time Pathao webhook updates.
 */
export function detectWordPressAndWebhookMarks(
  items: RawOrderRow[],
  cleanOid: string,
  baseOid: string
): {
  isPartial: boolean;
  isReturn: boolean;
  isExchange: boolean;
  isCancelled: boolean;
  isInTransit: boolean;
  isPaidReturn: boolean;
  collectedAmount: number;
  source: string;
} {
  // 1. Check live webhooks first (highest real-time priority)
  try {
    const webhookMap = getLiveWebhookUpdates();
    if (webhookMap && webhookMap.size > 0) {
      const webhook = webhookMap.get(cleanOid) || (baseOid ? webhookMap.get(baseOid) : undefined) ||
        webhookMap.get(`order_${cleanOid}`) || (baseOid ? webhookMap.get(`order_${baseOid}`) : undefined);

      if (webhook) {
        if (webhook.normalizedStatus === 'Partial') {
          return {
            isPartial: true,
            isReturn: false,
            isExchange: false,
            isCancelled: false,
            isInTransit: false,
            isPaidReturn: false,
            collectedAmount: webhook.collectedAmount || 0,
            source: 'webhook',
          };
        }
        if (webhook.normalizedStatus === 'Returned') {
          return {
            isPartial: false,
            isReturn: true,
            isExchange: false,
            isCancelled: false,
            isInTransit: false,
            isPaidReturn: webhook.collectedAmount > 0,
            collectedAmount: webhook.collectedAmount || 0,
            source: 'webhook',
          };
        }
        if (webhook.normalizedStatus === 'In-Transit') {
          return {
            isPartial: false,
            isReturn: false,
            isExchange: false,
            isCancelled: false,
            isInTransit: true,
            isPaidReturn: false,
            collectedAmount: webhook.collectedAmount || 0,
            source: 'webhook',
          };
        }
      }
    }
  } catch {
    // ignore
  }

  // 2. Check line items for WordPress status marks and Pathao plugin meta
  let isPartial = false;
  let isReturn = false;
  let isExchange = false;
  let isPaidReturn = false;
  let isCancelled = false;
  let hasExplicitInTransit = false;
  let hasExplicitDelivered = false;
  let collectedAmount = 0;
  let source = '';

  const UNSETTLED_STATUS_REGEX =
    /^(processing|on-hold|on hold|on_hold|hold|waiting|pending|shipped|in transit|in-transit|dispatched|picked|pickup requested|pickup_requested|assigned for delivery|at sorting hub|out for delivery|ready to ship)$/i;

  for (const r of items) {
    if (r.isPartialFromWp) isPartial = true;
    if (r.isReturnFromWp) isReturn = true;
    if (r.isExchangeFromWp) isExchange = true;
    if (r.isPaidReturnFromWp) isPaidReturn = true;
    if (r.isCancelledFromWp || r.wpDeliveryStatus === 'Cancelled') isCancelled = true;
    if (r.wpDeliveryStatus === 'Delivered') hasExplicitDelivered = true;

    const rCollected = parseFloat(String(r.pathaoCollectedAmount || r['Pathao Collected Amount'] || r['ptc_collected_amount'] || 0)) || 0;
    if (rCollected > 0 && rCollected > collectedAmount) {
      collectedAmount = rCollected;
    }

    if (r.wpMarkSource && !source) {
      source = String(r.wpMarkSource);
    }

    // Also check raw string columns for files or unformatted rows
    const statusCol = String(r['Delivery Status'] || r.status || r['Order Status'] || '').toLowerCase().trim();
    const cleanStatus = statusCol.replace(/^wc-/, '');
    const rawWc = String(r.rawWcStatus || r.wc_status || r.wcStatus || '').toLowerCase().trim().replace(/^wc-/, '');
    const pathaoStatus = String(r['Pathao Status'] || r.pathaoStatus || r.pathaoPluginStatus || '').toLowerCase().trim();
    const substatus = String(r.Substatus || r.substatus || '').toLowerCase().trim();

    if (cleanStatus.includes('partial') || pathaoStatus.includes('partial') || substatus.includes('partial')) {
      isPartial = true;
      if (!source) source = 'status_column';
    }
    if (
      cleanStatus.includes('exchange') ||
      pathaoStatus.includes('exchange') ||
      substatus.includes('exchange') ||
      cleanOid.toUpperCase().startsWith('D-') ||
      cleanOid.toUpperCase().startsWith('DD-')
    ) {
      isExchange = true;
      if (!source) source = 'status_column';
    }
    if (
      /^(returned|return|refunded|rto)$/i.test(cleanStatus) ||
      cleanStatus.includes('return') ||
      pathaoStatus.includes('return') ||
      pathaoStatus.includes('rto') ||
      substatus.includes('return')
    ) {
      isReturn = true;
      if (!source) source = 'status_column';
      if (cleanStatus.includes('paid') || pathaoStatus.includes('paid return') || substatus.includes('paid')) {
        isPaidReturn = true;
      }
    } else if (
      /^(cancelled|canceled|failed|trash)$/i.test(cleanStatus) ||
      cleanStatus.includes('cancelled') ||
      cleanStatus.includes('canceled')
    ) {
      isCancelled = true;
      if (!source) source = 'status_column';
    } else {
      if (
        cleanStatus === 'delivered' ||
        cleanStatus === 'completed' ||
        rawWc === 'completed' ||
        rawWc === 'delivered' ||
        pathaoStatus === 'delivered'
      ) {
        hasExplicitDelivered = true;
      } else if (
        UNSETTLED_STATUS_REGEX.test(cleanStatus) ||
        UNSETTLED_STATUS_REGEX.test(rawWc) ||
        UNSETTLED_STATUS_REGEX.test(pathaoStatus) ||
        pathaoStatus.includes('transit') ||
        pathaoStatus.includes('sorting') ||
        pathaoStatus.includes('pickup') ||
        pathaoStatus.includes('assigned')
      ) {
        hasExplicitInTransit = true;
        if (!source) source = 'status_column';
      }
    }
  }

  if (collectedAmount > 0 && isReturn) {
    isPaidReturn = true;
  }

  const isInTransit =
    !isPartial &&
    !isReturn &&
    !isExchange &&
    !isCancelled &&
    !hasExplicitDelivered &&
    hasExplicitInTransit;

  return {
    isPartial,
    isReturn,
    isExchange,
    isCancelled,
    isInTransit,
    isPaidReturn,
    collectedAmount,
    source,
  };
}

export function classifyProductCategory(itemName: string, sku: string): string {
  const cat = getCategoryForSales(itemName);
  if (cat && cat !== 'General Apparel') {
    return cat;
  }
  const s = (sku || '').toLowerCase();
  if (s.startsWith('101-')) return 'Jeans';
  if (s.startsWith('102-') || s.startsWith('export-shirt')) return 'Shirt';
  if (s.startsWith('103-')) return 'Polo';
  if (s.startsWith('105-')) return 'T-Shirt';
  if (s.startsWith('115-')) return 'Jacket';
  if (s.startsWith('108-') || s.startsWith('114-')) return 'Sweatshirt';
  if (s.startsWith('104-') || s.startsWith('110-')) return 'Twill Chino';

  return 'General Apparel';
}

/**
 * Extracts return records directly from Pathao Delivery Data (CSV/Excel).
 * Eliminates dependency on separate returen.xlsx files.
 */
export function extractReturnsFromPathaoDelivery(pathaoDeliveryRows: RawOrderRow[]): RawOrderRow[] {
  if (!pathaoDeliveryRows || pathaoDeliveryRows.length === 0) return [];
  const returnRows: RawOrderRow[] = [];
  for (const r of pathaoDeliveryRows) {
    const rawStatus = String(findCol(r, ['orderstatus', 'deliverystatus', 'status']) || '').trim();
    const statusLower = rawStatus.toLowerCase();
    const isReturn =
      statusLower.includes('return') ||
      statusLower.includes('returned') ||
      statusLower.includes('pickup cancel') ||
      statusLower.includes('pickup failed') ||
      statusLower.includes('lost');

    if (isReturn) {
      returnRows.push({
        'Consignment ID': findCol(r, ['orderconsignmentid', 'consignmentid', 'trackingcode']) || '',
        'Order ID': findCol(r, ['merchantorderid', 'orderid', 'merchantid', 'oid', 'invoiceno']) || '',
        'Delivery Status': rawStatus,
        'Status': rawStatus,
        'Type': statusLower.includes('paid return') ? 'Paid Return' : 'Return',
        'COD Amount': findCol(r, ['collectedamount', 'collected']) || 0,
        'Charge': findCol(r, ['totalfee', 'fee', 'charge']) || 0,
        'Discount': 0,
        'Phone': findCol(r, ['recipientphone', 'phone', 'contact']) || '',
        'Recipient Name': findCol(r, ['recipientname', 'name', 'customername']) || '',
        'Address': findCol(r, ['recipientaddress', 'address']) || '',
        'Store': findCol(r, ['storename', 'store']) || '',
        'Status Updated On': findCol(r, ['orderstatusupdatedat', 'ordercreatedat', 'created_at']) || '',
        ...r
      });
    }
  }
  return returnRows;
}

/**
 * Extracts partial delivery records directly from Pathao Delivery Data.
 */
export function extractPartialsFromPathaoDelivery(pathaoDeliveryRows: RawOrderRow[]): RawOrderRow[] {
  if (!pathaoDeliveryRows || pathaoDeliveryRows.length === 0) return [];
  const partialRows: RawOrderRow[] = [];
  for (const r of pathaoDeliveryRows) {
    const rawStatus = String(findCol(r, ['orderstatus', 'deliverystatus', 'status']) || '').trim();
    if (rawStatus.toLowerCase().includes('partial')) {
      partialRows.push({
        'Order ID': findCol(r, ['merchantorderid', 'orderid', 'merchantid', 'oid', 'invoiceno']) || '',
        'Consignment ID': findCol(r, ['orderconsignmentid', 'consignmentid', 'trackingcode']) || '',
        'Status': rawStatus,
        'Delivery Status': rawStatus,
        'Collected Amount': findCol(r, ['collectedamount', 'collected']) || 0,
        'Phone': findCol(r, ['recipientphone', 'phone', 'contact']) || '',
        ...r
      });
    }
  }
  return partialRows;
}

/**
 * Extracts exchange records directly from Pathao Delivery Data.
 */
export function extractExchangesFromPathaoDelivery(pathaoDeliveryRows: RawOrderRow[]): RawOrderRow[] {
  if (!pathaoDeliveryRows || pathaoDeliveryRows.length === 0) return [];
  const exchangeRows: RawOrderRow[] = [];
  for (const r of pathaoDeliveryRows) {
    const rawStatus = String(findCol(r, ['orderstatus', 'deliverystatus', 'status']) || '').trim();
    const orderType = String(findCol(r, ['ordertype', 'type']) || '').trim();
    const rawOid = String(findCol(r, ['merchantorderid', 'orderid', 'merchantid', 'oid', 'invoiceno']) || '').trim();
    const isExchange =
      rawStatus.toLowerCase().includes('exchange') ||
      orderType.toLowerCase().includes('exchange') ||
      rawOid.toUpperCase().startsWith('D-') ||
      rawOid.toUpperCase().startsWith('DD-') ||
      rawOid.toUpperCase().startsWith('EXCH-');

    if (isExchange) {
      exchangeRows.push({
        'Order ID': rawOid,
        'Consignment ID': findCol(r, ['orderconsignmentid', 'consignmentid', 'trackingcode']) || '',
        'Delivery Status': rawStatus || 'Exchange',
        'Status': rawStatus || 'Exchange',
        'Type': orderType || 'Exchange',
        'COD Amount': findCol(r, ['collectedamount', 'collected']) || 0,
        'Charge': findCol(r, ['totalfee', 'fee', 'charge']) || 0,
        'Phone': findCol(r, ['recipientphone', 'phone', 'contact']) || '',
        ...r
      });
    }
  }
  return exchangeRows;
}

