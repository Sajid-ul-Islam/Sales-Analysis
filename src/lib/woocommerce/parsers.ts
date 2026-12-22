import {
  WcMetaItem,
  WcOrder,
  SipInventoryInfo,
  PathaoPluginOrderInfo,
  WordPressStatusMarks,
} from './types';

export function cleanCustomerPhone(rawPhone: unknown): { displayPhone: string; whatsappPhone: string } {
  if (!rawPhone) return { displayPhone: '', whatsappPhone: '' };
  const cleaned = String(rawPhone).replace(/\D/g, '');

  if (cleaned.startsWith('880') && cleaned.length >= 13) {
    return {
      displayPhone: cleaned.slice(2),
      whatsappPhone: cleaned,
    };
  }
  if (cleaned.startsWith('0') && cleaned.length === 11) {
    return {
      displayPhone: cleaned,
      whatsappPhone: '88' + cleaned,
    };
  }
  if (cleaned.length === 10 && cleaned.startsWith('1')) {
    return {
      displayPhone: '0' + cleaned,
      whatsappPhone: '880' + cleaned,
    };
  }

  const standard10 = cleaned.length >= 10 ? cleaned.slice(-10) : cleaned;
  return {
    displayPhone: standard10.length === 10 ? '0' + standard10 : cleaned,
    whatsappPhone: standard10.length === 10 ? '880' + standard10 : cleaned,
  };
}

/**
 * Detects whether delivery address belongs to Inside Dhaka or Outside Dhaka.
 */
export function detectDistrictArea(city: string, state: string, address: string): 'Inside Dhaka' | 'Outside Dhaka' {
  const combined = `${city} ${state} ${address}`.toLowerCase();
  const insideDhakaPattern = /\b(dhaka|mirpur|uttara|gulshan|banani|dhanmondi|mohammadpur|badda|motijheel|tejgaon|khilgaon|bashundhara|malibagh|rampura|baridhara|shyamoli|lalbagh|wari|pallabi|cantonment|farmgate|azimpur|shahbag|jatrabari|maghbazar|keraniganj|savar|gazipur|narayanganj)\b/i;
  return insideDhakaPattern.test(combined) ? 'Inside Dhaka' : 'Outside Dhaka';
}

/**
 * Classifies payment method into Cash on Delivery (COD) vs Prepaid Gateway.
 */
export function classifyPayment(paymentMethodTitle?: string, paymentMethodKey?: string): {
  paymentMethod: string;
  isPrepaid: boolean;
  isCod: boolean;
} {
  const title = (paymentMethodTitle || paymentMethodKey || 'Cash on Delivery').trim();
  const lower = `${title} ${paymentMethodKey || ''}`.toLowerCase();
  const isPrepaid = /bkash|nagad|rocket|card|bank|ssl|sslcommerz|prepaid|advance|online|visa|mastercard|amex/i.test(lower);
  const isCod = !isPrepaid;
  return {
    paymentMethod: title,
    isPrepaid,
    isCod,
  };
}

/**
 * Detects whether an order's payment method represents an Ecommerce payment method.
 * DEEN Rule: If an order has an ecom payment method (ecom, sip_ecom, ecommerce, e-commerce),
 * it is strictly an Ecommerce order (even if fulfilled or created at a physical branch outlet).
 * Those orders are already counted with Ecommerce orders and MUST be excluded from Outlet.
 */
export function isEcomPaymentMethod(paymentMethod?: unknown, paymentTitle?: unknown): boolean {
  const text = `${String(paymentMethod || '')} ${String(paymentTitle || '')}`.toLowerCase().trim();
  if (!text) return false;
  return (
    text.includes('ecom') ||
    text.includes('sip_ecom') ||
    text.includes('ecommerce') ||
    text.includes('e-commerce')
  );
}

/**
 * Detects whether a payment method represents an online / digital payment or ecom payment.
 * DEEN Rule: If an order has an online marked payment method (bKash, Nagad, Card, SSLCommerz, ecom, sip_ecom, prepaid, etc.),
 * or was placed via web checkout / courier COD, it is NEVER counted as an in-store POS retail order.
 */
export function isOnlinePaymentMethod(paymentMethod?: unknown, paymentTitle?: unknown): boolean {
  const text = `${String(paymentMethod || '')} ${String(paymentTitle || '')}`.toLowerCase().trim();
  if (!text) return false;
  return (
    text.includes('ecom') ||
    text.includes('sip_ecom') ||
    /bkash|nagad|rocket|card|bank|ssl|sslcommerz|prepaid|advance|online|visa|mastercard|amex|digital/i.test(text)
  );
}

/**
 * Detects fulfillment branch according to DEEN Order Rules (.agents/rules/order_rules.md).
 * Distinguishes between:
 * 1. Offline in-store POS retail orders (isPos = true, walk-in register sales)
 * 2. Online orders dispatched from retail branch outlets (isPos = false, suffix w/s/c/m or online marked payment/courier tracking)
 */
export function detectBranchFromOrder(
  order: WcOrder,
  meta: WcMetaItem[] = ((order as unknown as Record<string, unknown>)?.meta_data as WcMetaItem[]) || [],
  orderId: string = String(order?.id || '')
): {
  isPos: boolean;
  outletId: string;
  fulfillmentBranch: string;
  branchCode: 'ONLINE' | 'MIRPUR' | 'CUMILLA' | 'WARI' | 'SYLHET' | 'EXCHANGE';
} {
  const isPosMeta = meta.some((m: WcMetaItem) =>
    m.key === '_sip_pos_order' ||
    (m.key === '_sip_order_source' && String(m.value).toLowerCase() === 'pos') ||
    m.key === '_pos_register_id' ||
    m.key === '_pos_outlet_id'
  );

  const outletMeta = meta.find((m: WcMetaItem) =>
    m.key === '_sip_outlet_id' ||
    m.key === '_pos_outlet_id' ||
    m.key === '_outlet_id' ||
    m.key === 'outlet_id'
  );
  const outletId = outletMeta ? String(outletMeta.value).trim() : '';

  const cleanId = String(orderId || order?.id || order?.number || '').trim().toLowerCase();
  const customerNote = String(order?.customer_note || order?.order_notes || (order?.notes as string) || '').toLowerCase();
  const metaStrings = meta.map((m: WcMetaItem) => `${m.key}=${m.value}`).join(' ').toLowerCase();
  const paymentMethodText = `${order?.payment_method || ''} ${order?.payment_method_title || ''}`.toLowerCase();

  // Extract created_via source (orders placed without web checkout are staff-created exchange orders)
  const rawCreatedVia = String(order?.created_via || '').toLowerCase().trim();
  let metaCreatedVia = '';
  for (const m of meta) {
    if (m.key === '_created_via' || m.key === 'created_via') {
      metaCreatedVia = String(m.value || '').toLowerCase().trim();
      break;
    }
  }
  const effectiveCreatedVia = rawCreatedVia || metaCreatedVia;
  const hasSipExchangeMeta = meta.some((m: WcMetaItem) =>
    (m.key === '_sip_exchange_order' && String(m.value) === '1') ||
    m.key === '_sip_exchange_of' ||
    m.key === '_sip_exchange_code'
  );

  const isNoCheckout =
    effectiveCreatedVia === 'admin' ||
    effectiveCreatedVia === 'manual' ||
    effectiveCreatedVia === 'sip_exchange' ||
    effectiveCreatedVia.includes('exchange') ||
    hasSipExchangeMeta ||
    effectiveCreatedVia.includes('no-checkout') ||
    effectiveCreatedVia.includes('no_checkout') ||
    effectiveCreatedVia.includes('non-checkout') ||
    (Boolean(effectiveCreatedVia) && !isPosMeta && !outletId && effectiveCreatedVia !== 'checkout' && effectiveCreatedVia !== 'store-api' && effectiveCreatedVia !== 'pos');

  const hasNoCheckoutNotice =
    isNoCheckout ||
    hasSipExchangeMeta ||
    customerNote.includes('no checkout') ||
    customerNote.includes('no-checkout') ||
    customerNote.includes('non-checkout') ||
    customerNote.includes('without checkout') ||
    paymentMethodText.includes('no checkout') ||
    paymentMethodText.includes('no-checkout') ||
    paymentMethodText.includes('non-checkout');

  const createdByMeta = meta.find((m: WcMetaItem) => m.key === '_sip_created_by' || m.key === '_sip_cashier_id' || m.key === 'cashier_id');
  const cashierId = createdByMeta ? String(createdByMeta.value).trim() : '';
  const isPosCashier = cashierId === '3' || cashierId === '572' || cashierId === '35' || cashierId === '69';
  const hasPosOutlet = Boolean(outletId && outletId !== '0' && outletId !== '1');
  const isOutletSuffix = /[-_]?[mcws]$/i.test(cleanId) || /\s+[mcws]$/i.test(String(orderId).trim());

  const isEcomPayment = isEcomPaymentMethod(order?.payment_method, order?.payment_method_title);
  const isWebCheckout = effectiveCreatedVia === 'checkout' || effectiveCreatedVia === 'store-api';
  const hasCourierTracking = Boolean(order?.shipping_lines && order.shipping_lines.length > 0) ||
    meta.some((m: WcMetaItem) => /pathao|consignment|tracking|ptc_/i.test(m.key || ''));

  // 1. Exchange Replacement: D-17263 / DD-17263 / ex-17263 / RET-XXXX / "Exchange for #17839" / "Exchanged" / No-Checkout orders
  if (
    hasSipExchangeMeta ||
    effectiveCreatedVia === 'sip_exchange' ||
    /^(dd?|ex|exchange|ret)[-_]/i.test(cleanId) ||
    /^d-\d+/i.test(cleanId) ||
    /exchange\s+for\s+#?\d+/i.test(customerNote) ||
    /exchange\s+for\s+#?\d+/i.test(metaStrings) ||
    /\bexchanged\b/i.test(customerNote) ||
    hasNoCheckoutNotice ||
    meta.some((m: WcMetaItem) => /substatus|custom_status|status_label/i.test(m.key || '') && /exchange/i.test(String(m.value)))
  ) {
    // Distinguish physical Outlet POS exchanges from Ecommerce exchanges:
    // Outlet exchanges originate at a physical branch register (POS outlet/cashier/suffix) with no courier tracking.
    const isOutletExchange =
      !hasCourierTracking &&
      !isEcomPayment &&
      !isWebCheckout &&
      (hasPosOutlet || isPosCashier || isPosMeta || effectiveCreatedVia === 'pos' || isOutletSuffix);

    return {
      isPos: isOutletExchange,
      outletId: isOutletExchange ? outletId : '',
      fulfillmentBranch: 'Exchange Replacement',
      branchCode: 'EXCHANGE',
    };
  }

  // 2. Identify Online order indicators for branch orders
  // DEEN Invariant: At an outlet branch, walk-in customers pay at the register with Cash, Card (City Bank/UCB POS terminal),
  // or mobile payment QR (bKash/Nagad). Those are strictly offline in-store walk-in POS sales.
  // An outlet order is ONLY an Ecommerce dispatch if:
  // - It has an explicit ecom payment method (ecom, sip_ecom, ecommerce, e-commerce)
  // - OR it was placed via genuine web checkout (checkout / store-api)
  // Strict user rule: An order is an online ecommerce order ONLY if it was placed via web checkout
  // (created_via: checkout), has an explicit ecom payment method (sip_ecom/ecom),
  // or has courier tracking. In-store counter payments (bKash QR, Card terminal) are POS retail sales.
  const isOnlineDispatch = isEcomPayment || isWebCheckout || hasCourierTracking;

  // 3. Mirpur Outlet POS: 17263 m, POS Outlet ID 2, Cashier 3 (mirpur12posuser), or legacy ID 1
  if (outletId === '2' || cashierId === '3' || /[-_]?m$/i.test(cleanId) || /\s+m$/i.test(String(orderId).trim()) || (outletId === '1' && (isPosMeta || effectiveCreatedVia === 'pos'))) {
    const isPos = !isOnlineDispatch;
    return {
      isPos,
      outletId: outletId || '2',
      fulfillmentBranch: isPos ? 'Mirpur Outlet POS' : 'Mirpur Outlet (Online Dispatch)',
      branchCode: 'MIRPUR',
    };
  }

  // 4. Cumilla Branch: 17263 c, POS Outlet ID 7, or Cashier 35 (deencumilla)
  if (outletId === '7' || cashierId === '35' || /[-_]?c$/i.test(cleanId) || /\s+c$/i.test(String(orderId).trim())) {
    const isPos = !isOnlineDispatch && (isPosMeta || effectiveCreatedVia === 'pos' || (Boolean(outletId) && !cleanId.endsWith('c')));
    return {
      isPos,
      outletId: outletId || '7',
      fulfillmentBranch: isPos ? 'Cumilla Branch POS' : 'Cumilla Branch',
      branchCode: 'CUMILLA',
    };
  }

  // 5. Wari Branch: 17263 w, POS Outlet ID 8, or Cashier 69 (deenwari)
  if (outletId === '8' || cashierId === '69' || /[-_]?w$/i.test(cleanId) || /\s+w$/i.test(String(orderId).trim())) {
    const isPos = !isOnlineDispatch && (isPosMeta || effectiveCreatedVia === 'pos' || (Boolean(outletId) && !cleanId.endsWith('w')));
    return {
      isPos,
      outletId: outletId || '8',
      fulfillmentBranch: isPos ? 'Wari Branch POS' : 'Wari Branch',
      branchCode: 'WARI',
    };
  }

  // 6. Sylhet Branch: 17263 s, POS Outlet ID 9, or Cashier 572 (deensylhet)
  if (outletId === '9' || cashierId === '572' || /[-_]?s$/i.test(cleanId) || /\s+s$/i.test(String(orderId).trim())) {
    const isPos = !isOnlineDispatch && (isPosMeta || effectiveCreatedVia === 'pos' || (Boolean(outletId) && !cleanId.endsWith('s')));
    return {
      isPos,
      outletId: outletId || '9',
      fulfillmentBranch: isPos ? 'Sylhet Branch POS' : 'Sylhet Branch',
      branchCode: 'SYLHET',
    };
  }

  // 7. Generic POS order if marked as POS metadata without online payment
  if (isPosMeta && !isOnlineDispatch) {
    return {
      isPos: true,
      outletId: outletId || '',
      fulfillmentBranch: 'Retail Outlet POS',
      branchCode: 'MIRPUR',
    };
  }

  // 8. Default: Central Warehouse (Online Store)
  return {
    isPos: false,
    outletId: '',
    fulfillmentBranch: 'Online Store (Central Warehouse)',
    branchCode: 'ONLINE',
  };
}


export function resolveSipOutlet(
  outletIdOrSlug?: string | number | null,
  fallbackName?: string
): {
  outletId: string;
  outletSlug: string;
  inventorySource: string;
  inventoryCode: 'ONLINE' | 'MIRPUR' | 'CUMILLA' | 'WARI' | 'SYLHET' | 'EXCHANGE';
  isBranchFulfillment: boolean;
} {
  const s = String(outletIdOrSlug || '').trim().toLowerCase();
  const f = String(fallbackName || '').trim().toLowerCase();

  // Exchange replacements
  if (s.includes('exchange') || f.includes('exchange')) {
    return {
      outletId: '',
      outletSlug: 'exchange',
      inventorySource: 'Exchange Replacement',
      inventoryCode: 'EXCHANGE',
      isBranchFulfillment: false,
    };
  }

  // 1. Central Warehouse Hub (SIP Outlet 1, slug: 'warehouse')
  // CRITICAL SIP INVARIANT: Central Warehouse is Outlet 1 ('warehouse').
  // DEEN's central online warehouse is physically located in Mirpur (often labeled 'Warehouse (Mirpur)'
  // or 'Mirpur Warehouse' in logistics manifests), but in SIP it is strictly Outlet 1 (warehouse)
  // and is NOT the Mirpur Outlet store register (Outlet 2, mirpur-12).
  const isWarehouseMatch =
    s === '1' ||
    s === 'warehouse' ||
    s === 'central' ||
    s === 'online' ||
    (!s.includes('mirpur-12') && (s.includes('warehouse') || s.includes('central') || (f.includes('warehouse') && !f.includes('mirpur-12'))));

  if (isWarehouseMatch) {
    return {
      outletId: '1',
      outletSlug: 'warehouse',
      inventorySource: 'Central Warehouse',
      inventoryCode: 'ONLINE',
      isBranchFulfillment: false,
    };
  }

  // 2. Mirpur Outlet POS / Retail Store (SIP Outlet 2, slug: 'mirpur-12')
  // Strictly the physical retail outlet branch store register, distinct from Central Warehouse.
  const isMirpurOutletMatch =
    s === '2' ||
    s === 'mirpur-12' ||
    s === 'mirpur12' ||
    s.includes('mirpur-12') ||
    s.includes('mirpur outlet') ||
    s.includes('mirpur pos') ||
    (s.includes('mirpur') && !s.includes('warehouse')) ||
    (f.includes('mirpur') && !f.includes('warehouse'));

  if (isMirpurOutletMatch) {
    return {
      outletId: '2',
      outletSlug: 'mirpur-12',
      inventorySource: 'Mirpur Outlet',
      inventoryCode: 'MIRPUR',
      isBranchFulfillment: true,
    };
  }

  // 3. Cumilla Branch (SIP Outlet 7, slug: 'cumilla')
  if (s === '7' || s.includes('cumilla') || s.includes('comilla') || f.includes('cumilla') || f.includes('comilla')) {
    return {
      outletId: '7',
      outletSlug: 'cumilla',
      inventorySource: 'Cumilla Branch',
      inventoryCode: 'CUMILLA',
      isBranchFulfillment: true,
    };
  }

  // 4. Wari Branch (SIP Outlet 8, slug: 'wari')
  if (s === '8' || s.includes('wari') || f.includes('wari')) {
    return {
      outletId: '8',
      outletSlug: 'wari',
      inventorySource: 'Wari Branch',
      inventoryCode: 'WARI',
      isBranchFulfillment: true,
    };
  }

  // 5. Sylhet Branch (SIP Outlet 9, slug: 'sylhet')
  if (s === '9' || s.includes('sylhet') || f.includes('sylhet')) {
    return {
      outletId: '9',
      outletSlug: 'sylhet',
      inventorySource: 'Sylhet Branch',
      inventoryCode: 'SYLHET',
      isBranchFulfillment: true,
    };
  }

  return {
    outletId: '1',
    outletSlug: 'warehouse',
    inventorySource: 'Central Warehouse',
    inventoryCode: 'ONLINE',
    isBranchFulfillment: false,
  };
}

/**
 * Extracts line-item level SIP Inventory source from WooCommerce REST API order payload.
 *
 * Checks in priority order:
 * 1. WooCommerce REST API `_sip_waterfall_deductions` order meta array matching by line item variation_id / product_id.
 * 2. Item-level `meta_data` for direct outlet ID/slug/location keys.
 * 3. Order-level branch detection (POS register outlet ID, cashier ID, or courier dispatch suffix e.g. 17263 c/w/s/m).
 * 4. Default: Central Warehouse (Online Store Hub).
 */
export function extractLineItemSipInventory(
  item?: {
    id?: number | string;
    product_id?: number | string;
    variation_id?: number | string;
    meta_data?: WcMetaItem[];
    [key: string]: unknown;
  },
  order?: WcOrder,
  orderMeta: WcMetaItem[] = ((order as unknown as Record<string, unknown>)?.meta_data as WcMetaItem[]) || [],
  orderId: string = String(order?.id || '')
): SipInventoryInfo {
  // 1. Inspect WooCommerce REST API `_sip_waterfall_deductions`
  const deductionsMeta = orderMeta.find((m) => m.key === '_sip_waterfall_deductions');
  if (deductionsMeta && item) {
    let deductionsList: Array<{
      outlet_id?: number | string;
      outlet_slug?: string;
      product_id?: number | string;
      variation_id?: number | string;
      qty?: number;
    }> = [];

    if (Array.isArray(deductionsMeta.value)) {
      deductionsList = deductionsMeta.value;
    } else if (typeof deductionsMeta.value === 'string') {
      try {
        deductionsList = JSON.parse(deductionsMeta.value);
      } catch {
        // ignore parse error
      }
    }

    const itemProdId = Number(item.product_id) || 0;
    const itemVarId = Number(item.variation_id) || 0;

    let matched = deductionsList.find(
      (d) =>
        (Number(d.variation_id) > 0 && Number(d.variation_id) === itemVarId) ||
        (itemVarId === 0 && Number(d.product_id) === itemProdId)
    );

    if (!matched && itemProdId > 0) {
      matched = deductionsList.find((d) => Number(d.product_id) === itemProdId);
    }

    if (matched) {
      const resolved = resolveSipOutlet(
        matched.outlet_id ?? matched.outlet_slug ?? '',
        matched.outlet_slug
      );
      const isPos =
        String(order?.created_via || '').toLowerCase() === 'pos' ||
        orderMeta.some((m) => m.key === '_sip_order_source' && String(m.value).toLowerCase() === 'pos');
      return {
        ...resolved,
        isPos,
      };
    }
  }

  // 2. Check item-level meta_data
  if (item && Array.isArray(item.meta_data)) {
    for (const m of item.meta_data) {
      const k = String(m.key || '').toLowerCase();
      const v = m.value;
      if (/sip.*outlet|outlet.*id|_outlet|location.*id|stock.*store|warehouse/i.test(k)) {
        if (typeof v === 'string' || typeof v === 'number') {
          const resolved = resolveSipOutlet(v);
          return { ...resolved, isPos: false };
        } else if (typeof v === 'object' && v !== null) {
          const obj = v as Record<string, unknown>;
          const cand = obj.id || obj.outlet_id || obj.slug || obj.name;
          if (cand) {
            const resolved = resolveSipOutlet(String(cand));
            return { ...resolved, isPos: false };
          }
        }
      }
    }
  }

  // 3. Fallback to order-level branch resolution
  const branchInfo = detectBranchFromOrder(order || {}, orderMeta, orderId);
  const resolved = resolveSipOutlet(branchInfo.outletId, branchInfo.fulfillmentBranch);

  return {
    ...resolved,
    inventorySource:
      branchInfo.branchCode === 'EXCHANGE'
        ? 'Exchange Replacement'
        : branchInfo.isPos
        ? `${resolved.inventorySource} POS`
        : resolved.inventorySource,
    inventoryCode: branchInfo.branchCode,
    isPos: branchInfo.isPos,
    isBranchFulfillment: branchInfo.branchCode !== 'ONLINE' && !branchInfo.isPos,
  };
}

/**
 * Parses potential courier consignment tracking candidates across strings, numbers, JSON structures, and URLs.
 */
export function parseTrackingCandidate(val: unknown): string {
  if (val === null || val === undefined) return '';

  // Numeric tracking code (e.g. 10582914)
  if (typeof val === 'number') {
    const s = String(val).trim();
    return s.length >= 4 ? s : '';
  }

  // Object tracking structure (e.g. parsed JSON payload from WooCommerce REST API or plugin meta)
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    const directCandidate =
      obj.consignment_id ||
      obj.order_consignment_id ||
      obj.consignmentId ||
      obj.tracking_code ||
      obj.tracking_number ||
      obj.trackingCode ||
      obj.trackingId ||
      obj.order_id ||
      obj.orderId;

    if (directCandidate) {
      const parsed = parseTrackingCandidate(directCandidate);
      if (parsed) return parsed;
    }

    if (obj.data && typeof obj.data === 'object') {
      const parsed = parseTrackingCandidate(obj.data);
      if (parsed) return parsed;
    }

    if (Array.isArray(obj) && obj.length > 0) {
      const parsed = parseTrackingCandidate(obj[0]);
      if (parsed) return parsed;
    }
    return '';
  }

  // String tracking code, JSON string, or URL
  if (typeof val === 'string') {
    let s = val.trim();
    if (!s) return '';

    // Check if JSON serialized object
    if ((s.startsWith('{') && s.endsWith('}')) || (s.startsWith('[') && s.endsWith(']'))) {
      try {
        const parsed = JSON.parse(s);
        const extracted = parseTrackingCandidate(parsed);
        if (extracted) return extracted;
      } catch {
        // Not valid JSON, continue with string extraction
      }
    }

    // Check if URL (e.g. https://hermes.pathao.com/tracking?consignment_id=RD12345, merchant.pathao.com/courier/orders/12345, or /track/12345)
    if (s.includes('http') || s.includes('pathao') || s.includes('consignment_id=') || s.includes('/track') || s.includes('/courier/orders/')) {
      const urlParamMatch = s.match(/[?&]consignment_id=([a-zA-Z0-9_-]+)/i);
      if (urlParamMatch && urlParamMatch[1]) return urlParamMatch[1].trim();

      const courierOrdersMatch = s.match(/\/courier\/orders\/([a-zA-Z0-9_-]+)/i);
      if (courierOrdersMatch && courierOrdersMatch[1]) return courierOrdersMatch[1].trim();

      const trackPathMatch = s.match(/\/(?:tracking|track)\/([a-zA-Z0-9_-]+)/i);
      if (trackPathMatch && trackPathMatch[1]) return trackPathMatch[1].trim();
    }

    // Strip wrapping quotes
    s = s.replace(/^["']|["']$/g, '').trim();

    // Ignore placeholder, empty flags, or boolean values
    // Note: '-' is PTC_EMPTY_FLAG in courier-woocommerce-plugin
    if (/^(na|n\/a|none|null|undefined|false|true|0|test|-|---|--)$/i.test(s)) return '';

    return s.length >= 4 ? s : '';
  }

  return '';
}

/**
 * Extracts courier consignment tracking code across major Bangladesh shipping plugins and meta keys.
 * Supports string, numeric, JSON payload, tracking URL, and order note patterns.
 */
export function extractConsignmentTracking(order: WcOrder, meta: WcMetaItem[]): string {
  const trackingKeys = [
    // Official Pathao Courier WooCommerce Plugin (courier-woocommerce-plugin-main / pathao-courier.php)
    'ptc_consignment_id',
    '_ptc_consignment_id',
    'ptc_tracking_id',
    '_ptc_tracking_id',
    'ptc_tracking_code',
    '_ptc_tracking_code',
    'ptc_order_id',
    '_ptc_order_id',
    'ptc_order_consignment_id',
    '_ptc_order_consignment_id',
    // Standard Pathao keys
    '_pathao_consignment_id',
    'pathao_consignment_id',
    '_pathao_tracking_code',
    'pathao_tracking_code',
    '_pathao_tracking_id',
    'pathao_tracking_id',
    '_pathao_order_id',
    'pathao_order_id',
    '_pathao_consignment',
    'pathao_consignment',
    'consignment_id_pathao',
    '_consignment_id_pathao',
    // Plugin response & data payloads
    '_pathao_response',
    'pathao_response',
    '_pathao_data',
    'pathao_data',
    '_pathao_order_response',
    'pathao_order_info',
    '_pathao_order_info',
    // Tracking URLs
    '_pathao_tracking_url',
    'pathao_tracking_url',
    // Generic & Courier keys
    '_consignment_id',
    'consignment_id',
    '_tracking_number',
    'tracking_number',
    '_shipping_tracking_number',
    '_courier_tracking_id',
    'courier_tracking_id',
    '_courier_consignment_id',
    'courier_consignment_id',
    '_steadfast_consignment_id',
    'steadfast_consignment_id',
    '_redx_tracking_id',
    'redx_tracking_id',
    '_paperfly_tracking_id',
  ];

  // 1. Search priority meta keys
  for (const k of trackingKeys) {
    const found = meta.find((m: WcMetaItem) => String(m.key || '').toLowerCase() === k);
    if (found && found.value !== undefined && found.value !== null) {
      const parsed = parseTrackingCandidate(found.value);
      if (parsed) return parsed;
    }
  }

  // 2. Search any other meta keys with courier / pathao keywords
  for (const m of meta) {
    const k = String(m.key || '').toLowerCase();
    if (k.includes('pathao') || k.includes('consignment') || k.includes('courier_tracking')) {
      const parsed = parseTrackingCandidate(m.value);
      if (parsed) return parsed;
    }
  }

  // 3. Check shipment tracking items array
  const shipmentMeta = meta.find((m: WcMetaItem) => String(m.key || '').toLowerCase().includes('shipment_tracking'));
  if (shipmentMeta && shipmentMeta.value) {
    const parsed = parseTrackingCandidate(shipmentMeta.value);
    if (parsed) return parsed;
  }

  // 4. Fallback: Check customer or order notes for courier consignment pattern
  const notes = `${order.customer_note || ''} ${order.order_notes || ''}`;
  
  // 4A: Check explicit phrase (e.g. "Pathao Consignment: RD12345" or "Consignment ID: 10482914")
  const phraseMatch = notes.match(/(?:pathao\s*(?:consignment|tracking|code|id)?|consignment\s*(?:id|code|#)?|tracking\s*(?:code|id|#)?)\s*[:#-]?\s*([a-zA-Z0-9_-]{4,32})/i);
  if (phraseMatch && phraseMatch[1] && !/^(true|false|yes|no|pending|none)$/i.test(phraseMatch[1])) {
    return phraseMatch[1].trim();
  }

  // 4B: Standard Pathao RD consignment format (e.g. RD290926W5BWHU)
  const rdMatch = notes.match(/\b(RD[a-zA-Z0-9]{8,24})\b/i);
  if (rdMatch && rdMatch[1]) {
    return rdMatch[1].trim();
  }

  // 4C: General alphanumeric fallback
  const generalMatch = notes.match(/\b(RD[A-Z0-9]{10,20}|[A-Z0-9]{12,25})\b/i);
  if (generalMatch && /^RD/i.test(generalMatch[1])) {
    return generalMatch[1].trim();
  }

  return '';
}

/**
 * Extracts apparel variation attributes (Size, Color) from WooCommerce line item meta.
 */
export function extractVariationAttributes(item: { meta_data?: WcMetaItem[]; [key: string]: unknown }): { size: string; color: string } {
  let size = '';
  let color = '';
  const itemMeta = item.meta_data || [];
  for (const m of itemMeta) {
    const key = String(m.key || '').toLowerCase();
    const val = String(m.value || '').trim();
    if (!size && (/size|waist|fit/i.test(key) || String(m.display_key || '').toLowerCase().includes('size'))) {
      size = val;
    }
    if (!color && (/color|shade/i.test(key) || String(m.display_key || '').toLowerCase().includes('color'))) {
      color = val;
    }
  }
  return { size, color };
}


export function extractPathaoPluginOrderInfo(order: WcOrder, meta: WcMetaItem[]): PathaoPluginOrderInfo {
  const consignmentId = extractConsignmentTracking(order, meta);
  let status = '';
  let deliveryFee = 0;
  let collectedAmount = 0;
  let reason = '';

  for (const m of meta) {
    const k = String(m.key || '').toLowerCase();
    if (k === 'ptc_status' || k === '_ptc_status' || k === 'pathao_status' || k === '_pathao_status') {
      const v = String(m.value || '').trim();
      if (v && v !== '-' && v !== 'null') {
        status = v;
      }
    }
    if (k === 'ptc_delivery_fee' || k === '_ptc_delivery_fee' || k === 'pathao_delivery_fee' || k === '_pathao_delivery_fee') {
      const v = parseFloat(String(m.value || '0'));
      if (!isNaN(v) && v > 0) {
        deliveryFee = v;
      }
    }
    if (k === 'ptc_collected_amount' || k === '_ptc_collected_amount' || k === 'pathao_collected_amount' || k === '_pathao_collected_amount' || k === 'collected_amount') {
      const v = parseFloat(String(m.value || '0'));
      if (!isNaN(v) && v > 0) {
        collectedAmount = v;
      }
    }
    if (k === 'ptc_reason' || k === '_ptc_reason' || k === 'pathao_reason' || k === '_pathao_reason') {
      const v = String(m.value || '').trim();
      if (v && v !== '-' && v !== 'null') {
        reason = v;
      }
    }
  }

  return {
    consignmentId,
    status,
    deliveryFee,
    collectedAmount,
    reason,
  };
}


export function detectWordPressStatusMarks(order: WcOrder, meta: WcMetaItem[] = []): WordPressStatusMarks {
  const pathaoInfo = extractPathaoPluginOrderInfo(order, meta);
  const rawStatus = String(order.status || '').toLowerCase().trim();
  const cleanStatus = rawStatus.replace(/^wc-/, '');
  const notesText = `${order.customer_note || ''} ${order.order_notes || ''}`.toLowerCase();
  const createdVia = String(order.created_via || '').toLowerCase().trim();

  // 1. Check custom status metadata and SIP plugin metadata
  let customStatusMeta = '';
  let sipExchangeCode = '';
  let sipExchangeOf = '';
  let sipReplacementOrders: string[] = [];
  let sipReturnCode = '';
  let sipReturnOf = '';

  for (const m of meta) {
    const k = String(m.key || '').toLowerCase();
    const v = String(m.value || '').trim();
    if (/ywcos_custom_status|custom_order_status|_custom_order_status|substatus|_substatus|sub_status|order_status_label|_return_status|return_status|_partial_status|partial_status|_exchange_status|exchange_status/i.test(k) && v) {
      customStatusMeta = v.toLowerCase();
    }
    if (k === '_sip_exchange_code' && v) sipExchangeCode = v;
    if (k === '_sip_exchange_of' && v) sipExchangeOf = v;
    if (k === '_sip_return_code' && v) sipReturnCode = v;
    if (k === '_sip_return_of' && v) sipReturnOf = v;
    if (k === '_sip_replacement_orders' && m.value) {
      if (Array.isArray(m.value)) {
        sipReplacementOrders = m.value.map(String).filter(Boolean);
      } else if (typeof m.value === 'string' && m.value !== '[]') {
        sipReplacementOrders = m.value.replace(/[[\]"]/g, '').split(',').map((s) => s.trim()).filter(Boolean);
      }
    }
  }

  const pStatus = (pathaoInfo.status || '').toLowerCase();

  // Check WooCommerce order refunds
  const refunds = Array.isArray(order.refunds) ? order.refunds : [];
  const orderTotal = typeof order.total === 'number' ? order.total : parseFloat(String(order.total || '0')) || 0;
  const totalRefunded = refunds.reduce((sum, r) => sum + Math.abs(parseFloat(String(r.total || '0')) || 0), 0);
  const hasFullRefund = orderTotal > 0 && totalRefunded > 0 && Math.abs(totalRefunded - orderTotal) < 1;
  const hasPartialRefund = orderTotal > 0 && totalRefunded > 0 && totalRefunded < orderTotal;

  // Pattern tests
  const isSipExchange = createdVia === 'sip_exchange' || createdVia.includes('exchange') ||
    Boolean(sipExchangeCode) || Boolean(sipExchangeOf) || sipReplacementOrders.length > 0;
  const isWcExchange = /^(exchange|exchanged|replacement)$/i.test(cleanStatus) || cleanStatus.includes('exchange') || isSipExchange;
  const isPtcExchange = pStatus.includes('exchange');
  const isMetaExchange = /exchange|replacement/i.test(customStatusMeta) || isSipExchange;
  const isNoteExchange = /\b(exchange|exchanged|replacement)\b/i.test(notesText) || /ret-[a-z0-9]+/i.test(notesText);

  const isSipReturn = Boolean(sipReturnCode) || Boolean(sipReturnOf) || createdVia.includes('return');
  const isWcReturn = /^(returned|return|refunded|rto|return-requested|return_requested)$/i.test(cleanStatus) ||
    cleanStatus.includes('return') || cleanStatus.includes('rto') || hasFullRefund || isSipReturn;
  const isWcCancelled = /^(cancelled|canceled|failed|trash)$/i.test(cleanStatus) ||
    cleanStatus.includes('cancelled') || cleanStatus.includes('canceled');
  const isPtcReturn = pStatus.includes('return') || pStatus.includes('rto') || pStatus.includes('lost') || pStatus.includes('damaged');
  const isMetaReturn = /return|returned|rto|rejected/i.test(customStatusMeta) || isSipReturn;
  const isNoteReturn = /\b(return|returned|rto|customer return|customer rejected|rejected)\b/i.test(notesText);

  const isWcPartial = /^(partial|partially-refunded|partially_refunded|partially-delivered|partially_delivered|partial-return|partial_return)$/i.test(cleanStatus) ||
    cleanStatus.includes('partial') || hasPartialRefund;
  const isPtcPartial = pStatus.includes('partial');
  const isMetaPartial = /partial/i.test(customStatusMeta);
  const isNotePartial = /\b(partial delivery|partial return|partially delivered|kept item|partial)\b/i.test(notesText);

  let isReturn = false;
  let isPartial = false;
  let isExchange = false;
  let isCancelled = false;
  let wpMarkSource: WordPressStatusMarks['wpMarkSource'] = null;
  let wpMarkReason = '';

  // Order of evaluation:
  // Partial takes priority if explicitly partial (since partial contains both kept and returned items)
  if (isWcPartial || isPtcPartial || isMetaPartial || isNotePartial) {
    isPartial = true;
    if (hasPartialRefund) {
      wpMarkSource = 'wc_status';
      wpMarkReason = `Partially refunded in WooCommerce (৳${totalRefunded} of ৳${orderTotal})`;
    } else if (isPtcPartial) {
      wpMarkSource = 'pathao_plugin';
      wpMarkReason = `Pathao Courier plugin marked: "${pathaoInfo.status}"`;
    } else if (isWcPartial) {
      wpMarkSource = 'wc_status';
      wpMarkReason = `WooCommerce order status marked: "${order.status}"`;
    } else if (isMetaPartial) {
      wpMarkSource = 'custom_status_meta';
      wpMarkReason = `WordPress custom meta marked: "${customStatusMeta}"`;
    } else {
      wpMarkSource = 'order_note';
      wpMarkReason = 'Order notes indicate partial delivery';
    }
  } else if (isWcExchange || isPtcExchange || isMetaExchange || isNoteExchange) {
    isExchange = true;
    if (sipExchangeOf) {
      wpMarkSource = 'custom_status_meta';
      wpMarkReason = `SIP Exchange replacement for order #${sipExchangeOf}${sipExchangeCode ? ' (' + sipExchangeCode + ')' : ''}`;
    } else if (sipReplacementOrders.length > 0) {
      wpMarkSource = 'custom_status_meta';
      wpMarkReason = `SIP Original order replaced by #${sipReplacementOrders.join(', #')}`;
    } else if (sipExchangeCode) {
      wpMarkSource = 'custom_status_meta';
      wpMarkReason = `SIP Exchange (${sipExchangeCode})`;
    } else if (isPtcExchange) {
      wpMarkSource = 'pathao_plugin';
      wpMarkReason = `Pathao Courier plugin marked: "${pathaoInfo.status}"`;
    } else if (isWcExchange && cleanStatus.includes('exchange')) {
      wpMarkSource = 'wc_status';
      wpMarkReason = `WooCommerce order status marked: "${order.status}"`;
    } else if (createdVia.includes('exchange')) {
      wpMarkSource = 'wc_status';
      wpMarkReason = `WooCommerce created_via marked: "${order.created_via}"`;
    } else if (isMetaExchange) {
      wpMarkSource = 'custom_status_meta';
      wpMarkReason = `WordPress custom meta marked: "${customStatusMeta}"`;
    } else {
      wpMarkSource = 'order_note';
      wpMarkReason = 'Order notes indicate exchange replacement';
    }
  } else if (isWcReturn || isPtcReturn || isMetaReturn || isNoteReturn) {
    isReturn = true;
    if (hasFullRefund) {
      wpMarkSource = 'wc_status';
      wpMarkReason = `Fully refunded in WooCommerce (৳${totalRefunded})`;
    } else if (isPtcReturn) {
      wpMarkSource = 'pathao_plugin';
      wpMarkReason = `Pathao Courier plugin marked: "${pathaoInfo.status}"`;
    } else if (isMetaReturn) {
      wpMarkSource = 'custom_status_meta';
      wpMarkReason = sipReturnCode ? `SIP Return (${sipReturnCode})` : `WordPress custom meta marked: "${customStatusMeta}"`;
    } else if (isWcReturn) {
      wpMarkSource = 'wc_status';
      wpMarkReason = `WooCommerce order status marked: "${order.status}"`;
    } else {
      wpMarkSource = 'order_note';
      wpMarkReason = 'Order notes indicate customer return';
    }
  } else if (isWcCancelled) {
    isCancelled = true;
    wpMarkSource = 'wc_status';
    wpMarkReason = `WooCommerce order status marked: "${order.status}"`;
  }

  // Detect paid return
  const isPaidReturn = isReturn && (
    pathaoInfo.collectedAmount > 0 ||
    pStatus.includes('paid return') ||
    cleanStatus.includes('paid') ||
    notesText.includes('paid return')
  );

  const isPos = createdVia === 'pos' || meta.some(m => String(m.key).toLowerCase() === '_sip_outlet_id' && m.value);

  let wpDeliveryStatus: WordPressStatusMarks['wpDeliveryStatus'] = null;
  if (isPartial) {
    wpDeliveryStatus = 'Partial';
  } else if (isExchange) {
    wpDeliveryStatus = 'Exchange';
  } else if (isReturn) {
    wpDeliveryStatus = isPaidReturn ? 'Paid Return' : 'Not Paid Return';
  } else if (isCancelled) {
    wpDeliveryStatus = 'Cancelled';
  } else if (pStatus === 'delivered' || pStatus === 'delivery completed' || cleanStatus === 'delivered') {
    wpDeliveryStatus = 'Delivered';
  } else if (isPos && (cleanStatus === 'completed' || cleanStatus === 'delivered')) {
    wpDeliveryStatus = 'Delivered';
  } else if (cleanStatus === 'completed' || cleanStatus === 'shipped') {
    wpDeliveryStatus = 'Shipped';
  } else if (cleanStatus === 'processing') {
    wpDeliveryStatus = 'Processing';
  } else if (cleanStatus === 'on-hold' || cleanStatus === 'hold') {
    wpDeliveryStatus = 'On Hold';
  } else if (cleanStatus === 'waiting' || cleanStatus === 'wc-waiting') {
    wpDeliveryStatus = 'Waiting';
  }

  return {
    wpDeliveryStatus,
    isReturnFromWp: isReturn,
    isPartialFromWp: isPartial,
    isExchangeFromWp: isExchange,
    isPaidReturnFromWp: isPaidReturn,
    isCancelledFromWp: isCancelled,
    wpMarkSource,
    wpMarkReason,
    pathaoPluginStatus: pathaoInfo.status,
    pathaoConsignmentId: pathaoInfo.consignmentId,
    pathaoDeliveryFee: pathaoInfo.deliveryFee,
    pathaoCollectedAmount: pathaoInfo.collectedAmount,
  };
}

/**
 * Fetches order notes for a specific WooCommerce order via /wp-json/wc/v3/orders/<id>/notes.
 */
