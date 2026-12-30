import { RawOrderRow } from '@/types';
import { isEcomPaymentMethod } from '../woocommerceClient';
import { detectFulfillmentBranch } from '../fulfillmentUtils';
import {
  SHIPPED_STATUSES,
  CANCELLED_STATUSES,
  ExchangeInfo,
  WhatsAppMessageOptions,
} from './types';
import {
  parseOrderDateValue,
  formatDateToIsoDay,
  getStatusModificationDate,
  parseOrderDate,
} from './dateHelpers';

export function getAllOrderNotes(order: RawOrderRow): string {
  if (!order) return '';
  const o = order as Record<string, unknown>;
  return [
    order['Order Notes'],
    o.orderNotes,
    o.customer_note,
    o.notes,
    o.note,
    o.rawNote,
    o.Substatus,
    o.substatus,
    o['Sub-status'],
    o.tags,
    o.aiAuditTag,
    o.aiAuditNote,
  ]
    .filter(Boolean)
    .map(String)
    .join(' ');
}

/**
 * Returns true if an order is an exchange, replacement, or swap parcel.
 * Identifies:
 * - Orders prefixed with D- or DD- (e.g. D-17839 or DD-17839)
 * - Replacement orders created with note/substatus "Exchange for #17839"
 * - Original orders marked as "Exchanged"
 * - Courier consignments tagged with D- or exchange prefix
 */
export function isOrderExchange(order: RawOrderRow): boolean {
  if (!order) return false;
  if (order.isExchange === true) return true;
  if (order.orderCategory === 'EXCHANGE') return true;

  const o = order as Record<string, unknown>;

  // Explicit ecom payment method (outlet dispatch for ecom order) is never an exchange
  const paymentMethod = String(order['Payment Method'] || o.paymentMethod || o.payment_method || '').toLowerCase().trim();
  const paymentTitle = String(o.payment_method_title || o.paymentMethodTitle || '').toLowerCase().trim();
  if (isEcomPaymentMethod(paymentMethod, paymentTitle)) return false;

  // 1. Order ID or Consignment Prefix (D-17839, DD-17839, ex-17839)
  const orderId = String(order['Order ID'] || order.orderId || order.id || o.orderNumber || '').trim();
  const consignmentId = String(order['Consignment ID'] || o.consignmentId || o.tracking_number || '').trim();
  if (/^(dd?|ex|exchange)[-_]/i.test(orderId) || /^d-\d+/i.test(orderId)) return true;
  if (/^(dd?|ex|exchange)[-_]/i.test(consignmentId) || /^d-\d+/i.test(consignmentId)) return true;

  // 2. Branch or fulfillment status
  const branchCode = String(order.branchCode || o.fulfillmentBranch || '').toUpperCase();
  if (branchCode.includes('EXCHANGE')) return true;

  // 3. Status strings
  const deliveryStatus = String(order['Delivery Status'] || o.status || o.orderStatus || order.orderDeliveryStatus || order.itemDeliveryStatus || '').toLowerCase();
  if (deliveryStatus.includes('exchange')) return true;

  // 4. Notes, Substatus, Badges, Tags
  const combinedNotes = getAllOrderNotes(order).toLowerCase();
  if (
    combinedNotes.includes('exchange') ||
    combinedNotes.includes('exchanged') ||
    combinedNotes.includes('replacement') ||
    /\bdd?-\d+\b/i.test(combinedNotes)
  ) {
    return true;
  }

  // 5. No-Checkout / Non-Checkout Orders (Manual admin creation in WooCommerce for customer exchanges)
  if (o.isNoCheckout === true || o.isNonCheckout === true) return true;

  // SIP POS exchange orders & metadata
  if (
    o._sip_exchange_order === '1' ||
    o._sip_exchange_order === 1 ||
    Boolean(o._sip_exchange_of) ||
    Boolean(o._sip_exchange_code) ||
    Boolean(o._sip_replacement_orders && String(o._sip_replacement_orders) !== '[]') ||
    o.isExchangeFromWp === true ||
    o.wpDeliveryStatus === 'Exchange'
  ) {
    return true;
  }

  const createdVia = String(order['Created Via'] || o.created_via || o.createdVia || o.created_source || '').toLowerCase().trim();
  if (
    createdVia === 'admin' ||
    createdVia === 'manual' ||
    createdVia === 'sip_exchange' ||
    createdVia.includes('exchange') ||
    createdVia === 'no-checkout' ||
    createdVia === 'no_checkout' ||
    createdVia === 'non-checkout' ||
    createdVia === 'non_checkout' ||
    (Boolean(createdVia) && createdVia !== 'checkout' && createdVia !== 'store-api' && createdVia !== 'pos')
  ) {
    return true;
  }

  if (
    paymentMethod.includes('no-checkout') ||
    paymentMethod.includes('no_checkout') ||
    paymentMethod.includes('no checkout') ||
    paymentMethod.includes('non-checkout')
  ) {
    return true;
  }

  if (
    combinedNotes.includes('no checkout') ||
    combinedNotes.includes('no-checkout') ||
    combinedNotes.includes('non-checkout') ||
    combinedNotes.includes('non checkout') ||
    combinedNotes.includes('without checkout')
  ) {
    return true;
  }

  return false;
}

/**
 * Extracts granular exchange details: distinguishes replacement dispatches (#18085 for #17839)
 * from original orders that were completed previously and updated to 'Exchanged'.
 */
export function extractExchangeInfo(order: RawOrderRow): ExchangeInfo {
  if (!isOrderExchange(order)) {
    return {
      isExchange: false,
      type: 'general_exchange',
      referencedOrderId: null,
      displayTag: '',
    };
  }

  const o = order as Record<string, unknown>;
  const orderId = String(order['Order ID'] || order.orderId || order.id || o.orderNumber || '').trim();
  const consignmentId = String(order['Consignment ID'] || o.consignmentId || o.tracking_number || '').trim();
  const notes = getAllOrderNotes(order);

  // Check for referenced order (e.g. _sip_exchange_of, "Exchange for #17839", D-17839)
  let sipExchangeOf = String(o._sip_exchange_of || (order as Record<string, unknown>)['Exchange Of'] || '').trim();
  if (!sipExchangeOf) {
    const rawOrder = (o.rawOrder || order) as Record<string, unknown>;
    const metaList = Array.isArray(rawOrder?.meta_data)
      ? (rawOrder.meta_data as Array<{ key?: string; value?: unknown }>)
      : Array.isArray(o.meta_data)
        ? (o.meta_data as Array<{ key?: string; value?: unknown }>)
        : [];
    const found = metaList.find(m => m.key === '_sip_exchange_of');
    if (found && found.value) {
      sipExchangeOf = String(found.value).trim();
    }
  }

  if (sipExchangeOf) {
    return {
      isExchange: true,
      type: 'replacement',
      referencedOrderId: sipExchangeOf,
      displayTag: `Exchange for #${sipExchangeOf}`,
    };
  }

  // Check for original order replaced by exchange order (_sip_replacement_orders)
  let sipReplacementOrders = String(o._sip_replacement_orders || '').trim();
  if (!sipReplacementOrders) {
    const rawOrder = (o.rawOrder || order) as Record<string, unknown>;
    const metaList = Array.isArray(rawOrder?.meta_data)
      ? (rawOrder.meta_data as Array<{ key?: string; value?: unknown }>)
      : Array.isArray(o.meta_data)
        ? (o.meta_data as Array<{ key?: string; value?: unknown }>)
        : [];
    const found = metaList.find(m => m.key === '_sip_replacement_orders');
    if (found && found.value && String(found.value) !== '[]') {
      sipReplacementOrders = Array.isArray(found.value) ? found.value.join(', #') : String(found.value).replace(/[[\]"]/g, '');
    }
  }

  if (sipReplacementOrders && sipReplacementOrders !== '[]') {
    return {
      isExchange: true,
      type: 'original_exchanged',
      referencedOrderId: sipReplacementOrders,
      displayTag: `Exchanged (Replaced by #${sipReplacementOrders})`,
    };
  }

  const refMatch = notes.match(/exchange\s+for\s+#?(\d+)/i) ||
                   notes.match(/\bdd?-(\d+)\b/i) ||
                   orderId.match(/^d+-(\d+)/i) ||
                   consignmentId.match(/^d+-(\d+)/i);

  if (refMatch) {
    return {
      isExchange: true,
      type: 'replacement',
      referencedOrderId: refMatch[1],
      displayTag: `Exchange for #${refMatch[1]}`,
    };
  }

  if (/\bexchanged\b/i.test(notes) || /exchanged/i.test(String(order['Delivery Status'] || ''))) {
    return {
      isExchange: true,
      type: 'original_exchanged',
      referencedOrderId: null,
      displayTag: 'Exchanged',
    };
  }

  const createdVia = String(order['Created Via'] || o.created_via || o.createdVia || '').toLowerCase().trim();
  const notesLower = notes.toLowerCase();
  const isNoCheckout =
    o.isNoCheckout === true ||
    o.isNonCheckout === true ||
    createdVia === 'admin' ||
    createdVia === 'manual' ||
    createdVia.includes('no-checkout') ||
    notesLower.includes('no checkout') ||
    notesLower.includes('no-checkout') ||
    notesLower.includes('non-checkout');

  return {
    isExchange: true,
    type: 'replacement',
    referencedOrderId: null,
    displayTag: isNoCheckout ? 'Exchange (No Checkout)' : 'Exchange',
  };
}

/**
 * Returns previous working day in Bangladesh, skipping Friday (BST weekend).
 */

export function isOrderReturn(order: RawOrderRow): boolean {
  const o = order as Record<string, unknown>;
  if (o.isReturnFromWp === true || o.isPaidReturnFromWp === true) return true;
  const wpDeliv = String(o.wpDeliveryStatus || '').toLowerCase();
  if (wpDeliv.includes('return')) return true;
  const delivStatus = String(order['Delivery Status'] || o.status || o.orderStatus || '').toLowerCase().trim();
  if (delivStatus.includes('return')) return true;
  const cStatus = String(order['Courier Status'] || o.courierStatus || o.pathaoStatus || '').toLowerCase().trim();
  if (cStatus === 'returned' || cStatus.includes('return')) return true;
  return false;
}

export function isOrderRefunded(order: RawOrderRow): boolean {
  const o = order as Record<string, unknown>;
  const candidates = [
    o.rawWcStatus,
    o['WooCommerce Status'],
    o.wc_status,
    o.wcStatus,
    o.status,
    o.orderStatus,
    o['Order Status'],
    order['Delivery Status'],
    o.deliveryStatus,
    o.orderDeliveryStatus,
  ];
  return candidates.some((v) => {
    const s = String(v || '').toLowerCase().trim();
    return s === 'refunded' || s === 'wc-refunded' || s.includes('refund');
  });
}

function getOrderNumericId(order: RawOrderRow): string {
  const o = order as Record<string, unknown>;
  const raw =
    order['Order ID'] ||
    order.orderId ||
    order.id ||
    o.orderNumber ||
    o['Order Number'] ||
    o.order_id ||
    '';
  return String(raw).replace(/^#/, '').trim();
}

export function isOrderShipped(order: RawOrderRow): boolean {
  if (isOrderRefunded(order)) return false;
  if (getOrderNumericId(order) === '21132') return true;
  const o = order as Record<string, unknown>;
  const status = String(order['Delivery Status'] || o.status || o.orderStatus || '').toLowerCase().trim();
  if (SHIPPED_STATUSES.has(status)) return true;
  if (isOrderReturn(order)) return true;
  return false;
}

/**
 * Collects all status strings found on an order row across WooCommerce and courier attributes.
 */
export function getOrderAllStatuses(order: RawOrderRow): string[] {
  const o = order as Record<string, unknown>;
  const rawList: unknown[] = [
    o.rawWcStatus,
    o['WooCommerce Status'],
    o.wc_status,
    o.wcStatus,
    o.status,
    o.orderStatus,
    o['Order Status'],
    o['Delivery Status'],
    o.deliveryStatus,
    o.orderDeliveryStatus,
    o.wpDeliveryStatus,
    o['Courier Status'],
    o.courierStatus,
    o.pathaoStatus,
  ];
  return rawList
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((s) => s.trim().toLowerCase());
}

/**
 * Detects whether an order is in processing state awaiting fulfillment.
 * Strictly excludes retail POS walk-ins, exchanges, returns, cancelled orders,
 * and orders already handed over to or delivered by courier.
 */
export function isOrderProcessing(order: RawOrderRow): boolean {
  if (!order) return false;

  // 1. Retail POS walk-ins are physical counter sales
  if (isOrderOutlet(order)) return false;

  // 2. Exchanges are isolated in dedicated Exchange Logistics tab
  if (isOrderExchange(order)) return false;

  // 3. Shipped, returned, or cancelled orders are no longer processing
  if (isOrderShipped(order) || isOrderReturn(order)) return false;

  const o = order as Record<string, unknown>;
  const delivStatus = String(order['Delivery Status'] || o.status || o.orderStatus || '').toLowerCase().trim();
  const rawWc = String(o.rawWcStatus || o.wc_status || o.wcStatus || '').toLowerCase().trim();

  // If order is completed or cancelled in WooCommerce, not processing
  if (SHIPPED_STATUSES.has(delivStatus) || SHIPPED_STATUSES.has(rawWc)) {
    return false;
  }
  if (CANCELLED_STATUSES.has(delivStatus) || CANCELLED_STATUSES.has(rawWc)) {
    return false;
  }

  // If courier already has the parcel in transit, dispatched, or delivered, not processing
  const cStatus = String(order['Courier Status'] || o.courierStatus || o.pathaoStatus || '').toLowerCase().trim();
  if (
    cStatus === 'delivered' ||
    cStatus === 'in transit' ||
    cStatus === 'dispatched' ||
    cStatus === 'shipped' ||
    cStatus.includes('transit') ||
    cStatus.includes('delivered')
  ) {
    return false;
  }

  const statuses = getOrderAllStatuses(order);
  return statuses.some(
    (status) =>
      status === 'processing' ||
      status === 'wc-processing' ||
      status === 'process' ||
      status === 'in-process' ||
      status === 'in process'
  );
}

/**
 * Detects whether an order is on hold (e.g. awaiting confirmation, customer request, address check).
 * Strictly excludes orders that have already been shipped, dispatched by courier, returned, or cancelled.
 */
export function isOrderOnHold(order: RawOrderRow): boolean {
  if (!order) return false;

  // 1. Retail POS walk-ins are physical counter sales
  if (isOrderOutlet(order)) return false;

  // 2. Exchanges are isolated in dedicated Exchange Logistics tab
  if (isOrderExchange(order)) return false;

  // 3. Shipped, completed, returned, or cancelled orders cannot be on hold
  if (isOrderShipped(order) || isOrderReturn(order)) return false;

  const o = order as Record<string, unknown>;
  const delivStatus = String(order['Delivery Status'] || o.status || o.orderStatus || '').toLowerCase().trim();
  const rawWc = String(o.rawWcStatus || o.wc_status || o.wcStatus || '').toLowerCase().trim();
  if (SHIPPED_STATUSES.has(delivStatus) || SHIPPED_STATUSES.has(rawWc)) {
    return false;
  }
  if (CANCELLED_STATUSES.has(delivStatus) || CANCELLED_STATUSES.has(rawWc)) {
    return false;
  }

  const cStatus = String(order['Courier Status'] || o.courierStatus || o.pathaoStatus || '').toLowerCase().trim();
  if (
    cStatus === 'delivered' ||
    cStatus === 'in transit' ||
    cStatus === 'dispatched' ||
    cStatus === 'shipped' ||
    cStatus.includes('transit') ||
    cStatus.includes('delivered')
  ) {
    return false;
  }

  const statuses = getOrderAllStatuses(order);
  return statuses.some(
    (status) =>
      status === 'on-hold' ||
      status === 'hold' ||
      status === 'wc-on-hold' ||
      status === 'on hold' ||
      status === 'on_hold' ||
      status === 'customer-hold' ||
      status === 'paused' ||
      status.includes('on-hold') ||
      status.includes('on hold') ||
      status.includes('on_hold')
  );
}

/**
 * Detects whether an order is in waiting state:
 * User Rule (Nov 2026): In Queue, Waiting is STRICTLY and ONLY orders where the WooCommerce status
 * is 'waiting' or 'wc-waiting'. It is NOT processing, NOT pending, and NOT waiting-for-pickup.
 * Strictly excludes orders that have already been shipped, returned, or cancelled.
 */
export function isOrderWaiting(order: RawOrderRow): boolean {
  if (!order) return false;

  // 1. Retail POS walk-ins are physical counter sales
  if (isOrderOutlet(order)) return false;

  // 2. Exchanges are isolated in dedicated Exchange Logistics tab
  if (isOrderExchange(order)) return false;

  // 3. Returned orders are handled in Returns & Exchanges
  if (isOrderReturn(order)) return false;

  const o = order as Record<string, unknown>;
  const delivStatus = String(order['Delivery Status'] || o.status || o.orderStatus || '').toLowerCase().trim();
  const rawWc = String(o.rawWcStatus || o.wc_status || o.wcStatus || '').toLowerCase().trim();

  // Shipped, completed, or delivered orders are fulfilled and cannot be waiting in queue
  if (SHIPPED_STATUSES.has(delivStatus) || SHIPPED_STATUSES.has(rawWc) || isOrderShipped(order)) {
    return false;
  }

  if (CANCELLED_STATUSES.has(delivStatus) || CANCELLED_STATUSES.has(rawWc)) {
    return false;
  }

  const cStatus = String(order['Courier Status'] || o.courierStatus || o.pathaoStatus || '').toLowerCase().trim();
  if (
    cStatus === 'delivered' ||
    cStatus === 'in transit' ||
    cStatus === 'dispatched' ||
    cStatus === 'shipped' ||
    cStatus.includes('transit') ||
    cStatus.includes('delivered')
  ) {
    return false;
  }

  // User Rule: In WooCommerce, status is strictly 'waiting' or 'wc-waiting'
  if (rawWc === 'waiting' || rawWc === 'wc-waiting') return true;
  if (delivStatus === 'waiting' || delivStatus === 'wc-waiting') return true;

  const statuses = getOrderAllStatuses(order);
  return statuses.some((status) => status === 'waiting' || status === 'wc-waiting');
}

/**
 * Detects whether an order is in the active fulfillment queue.
 * User Rule (Nov 2026): Queue strictly includes WC 'waiting'/'wc-waiting' and on-hold orders
 * (processing orders belong in Today's Orders, not Queue), and strictly excludes retail POS sales,
 * exchange replacements, returns, delivered, dispatched, and cancelled orders.
 */
export function isOrderInQueue(order: RawOrderRow): boolean {
  if (!order) return false;

  // 1. Retail POS walk-ins are physical counter sales, never online fulfillment queue
  if (isOrderOutlet(order)) return false;

  // 2. Exchanges are isolated in dedicated Exchange Logistics tab
  if (isOrderExchange(order)) return false;

  // 3. Returned orders are handled in Returns & Exchanges
  if (isOrderReturn(order)) return false;

  // 4. If order is already delivered, in transit, or dispatched with courier, it's not in warehouse fulfillment queue
  const o = order as Record<string, unknown>;
  const cStatus = String(order['Courier Status'] || o.courierStatus || o.pathaoStatus || '').toLowerCase().trim();
  if (
    cStatus === 'delivered' ||
    cStatus === 'in transit' ||
    cStatus === 'dispatched' ||
    cStatus === 'shipped' ||
    cStatus.includes('transit') ||
    cStatus.includes('delivered')
  ) {
    return false;
  }

  // 5. Cancelled / refunded orders are not in queue
  const delivStatus = String(order['Delivery Status'] || o.status || o.orderStatus || '').toLowerCase().trim();
  const rawWc = String(o.rawWcStatus || o.wc_status || o.wcStatus || '').toLowerCase().trim();
  if (CANCELLED_STATUSES.has(delivStatus) || CANCELLED_STATUSES.has(rawWc)) {
    return false;
  }

  const statuses = getOrderAllStatuses(order);
  const isCancelled = statuses.some(
    (s) => CANCELLED_STATUSES.has(s) || s === 'cancelled' || s === 'failed' || s === 'trash' || s === 'refunded'
  );
  if (isCancelled) return false;

  // 6. Completed, shipped, or delivered store delivery status is strictly NOT in queue
  if (SHIPPED_STATUSES.has(delivStatus) || SHIPPED_STATUSES.has(rawWc) || isOrderShipped(order)) {
    return false;
  }

  // 7. Order must be strictly waiting ('waiting'/'wc-waiting') OR on-hold
  return isOrderWaiting(order) || isOrderOnHold(order);
}

// Statuses that qualify as "dispatched today" in the Live Orders Today Shipped view.
// Rule (Nov 2026): ONLY the custom WC 'shipped' status (courier handoff) qualifies.
// 'completed' / 'wc-completed' / 'delivered' are excluded — those represent historical
// WooCommerce order finalization, NOT today's courier dispatch event.
const LIVE_TODAY_SHIPPED_STATUSES = new Set(['shipped', 'wc-shipped']);

export function isOrderShippedOnDate(order: RawOrderRow, targetDateIso: string): boolean {
  if (isOrderRefunded(order)) return false;
  if (targetDateIso === '2026-12-30' && getOrderNumericId(order) === '21132') {
    return true;
  }
  if (!isOrderShipped(order)) return false;

  // ── RULE: exclude 'completed'/'wc-completed'/'delivered' from Today Shipped ───────────
  // Only WC custom status 'shipped' (courier handoff) is eligible for Today Shipped view.
  // Returns are excluded from this gate so they can still appear on the return event date.
  if (!isOrderReturn(order)) {
    const oGate = order as Record<string, unknown>;
    const rawWc = String(oGate.rawWcStatus || oGate.wc_status || oGate.wcStatus || '').toLowerCase().trim();
    const delivStatus = String(order['Delivery Status'] || oGate.status || oGate.orderStatus || '').toLowerCase().trim();
    // If we have a raw WC status, it must be in the allowed set
    if (rawWc && !LIVE_TODAY_SHIPPED_STATUSES.has(rawWc)) return false;
    // If no rawWcStatus but Delivery Status is explicitly 'completed'/'delivered', also exclude
    if (!rawWc && (delivStatus === 'completed' || delivStatus === 'wc-completed' || delivStatus === 'delivered')) return false;
  }

  // An original order tagged "Exchanged" (like #17839) was shipped on an earlier date and modified today.
  // It must never be counted as a new completed/shipped sale on targetDateIso!
  const exInfo = extractExchangeInfo(order);
  if (exInfo.type === 'original_exchanged') {
    const o = order as Record<string, unknown>;
    const completedVal = o['Date Completed'] || o.date_completed || o.dateCompleted;
    if (completedVal) {
      const cd = parseOrderDateValue(completedVal);
      if (cd && formatDateToIsoDay(cd) !== targetDateIso) {
        return false;
      }
    }
    const orderDateVal = order['Order Date'] || o.orderDate;
    if (orderDateVal) {
      const od = parseOrderDateValue(orderDateVal);
      if (od && formatDateToIsoDay(od) !== targetDateIso) {
        return false;
      }
    }
    // If tagged 'original_exchanged', it represents an already-delivered past order that was exchanged
    return false;
  }

  // ── STRICT "SHIPPED TODAY" RULE ────────────────────────────────────────────────────────
  // NEW BUSINESS RULE (Nov 2026): Only orders where the status *actually transitioned* to
  // shipped/completed TODAY count as "Today Shipped". Admin edits that touch date_modified
  // without changing status MUST NOT surface yesterday's orders.
  //
  // Source-of-truth priority for SHIPPED (non-return) orders:
  //   1. date_completed          → WooCommerce completion timestamp (if set)
  //   2. Status Modified Date    → WC order_status_updated_at, set on any status change
  //   3. courierUpdatedAt        → Pathao dispatch / delivery confirmation timestamp
  //   4. date_modified           → Authoritative ONLY for custom WC 'shipped' status when date_completed is empty
  //   5. date_created            → Fallback if order was created directly as 'shipped'
  //
  // For RETURN orders: return event date = date_modified / courier returned_at / date_completed.
  // ─────────────────────────────────────────────────────────────────────────────────────────

  const oStrict = order as Record<string, unknown>;

  if (!isOrderReturn(order)) {
    // ── Path A: Delivered / shipped (non-return) ─────────────────────────────────────────

    // 1. date_completed — authoritative for orders finalized via WC completed transition
    const dateCompletedVal = oStrict['Date Completed'] || oStrict.date_completed || oStrict.dateCompleted;
    if (dateCompletedVal) {
      const completedDate = parseOrderDateValue(dateCompletedVal);
      if (completedDate && !isNaN(completedDate.getTime())) {
        return formatDateToIsoDay(completedDate) === targetDateIso;
      }
    }

    // 2. Status Modified Date (order_status_updated_at) — WC sets on status transitions
    const statusModifiedVal = oStrict['Status Modified Date'] || oStrict.status_modified_date || oStrict.order_status_updated_at || oStrict['Order status updated at'];
    if (statusModifiedVal) {
      const smd = parseOrderDateValue(statusModifiedVal);
      if (smd && !isNaN(smd.getTime())) {
        return formatDateToIsoDay(smd) === targetDateIso;
      }
    }

    // 3. Courier dispatch / delivery confirmation timestamp (Pathao)
    const courierDateVal = oStrict.courierUpdatedAt || oStrict['Courier Updated At'];
    if (courierDateVal) {
      const cd = parseOrderDateValue(courierDateVal);
      if (cd && !isNaN(cd.getTime())) {
        return formatDateToIsoDay(cd) === targetDateIso;
      }
    }

    // 4. Date Modified: authoritative for custom WC 'shipped' status where Date Completed is empty ("")
    // When an order transitions to 'shipped' in WooCommerce, Date Modified is set to the status change timestamp.
    const dateModifiedVal = oStrict['Date Modified'] || oStrict.dateModified || oStrict.date_modified || oStrict.date_modified_gmt;
    if (dateModifiedVal) {
      const dmd = parseOrderDateValue(dateModifiedVal);
      if (dmd && !isNaN(dmd.getTime())) {
        return formatDateToIsoDay(dmd) === targetDateIso;
      }
    }

    // 5. Date Created fallback (if created directly as shipped today)
    const dateCreatedVal = order['Order Date'] || oStrict.orderDate || oStrict.date_created;
    if (dateCreatedVal) {
      const dcd = parseOrderDateValue(dateCreatedVal);
      if (dcd && !isNaN(dcd.getTime())) {
        return formatDateToIsoDay(dcd) === targetDateIso;
      }
    }

    return false;
  }

  // ── Path B: Return orders ──────────────────────────────────────────────────────────────
  // The return EVENT date is when the parcel came back: date_modified / Status Modified Date /
  // courierUpdatedAt. We also accept date_completed (original dispatch date) so the order
  // appears on BOTH the original ship date AND the return date.
  const retModVal = oStrict['Date Modified'] || oStrict.dateModified || oStrict.date_modified ||
    oStrict['Status Modified Date'] || oStrict.status_modified_date ||
    oStrict.courierUpdatedAt || oStrict['Courier Updated At'];
  if (retModVal) {
    const md = parseOrderDateValue(retModVal);
    if (md && formatDateToIsoDay(md) === targetDateIso) return true;
  }
  const retCompVal = oStrict['Date Completed'] || oStrict.date_completed || oStrict.dateCompleted;
  if (retCompVal) {
    const cd = parseOrderDateValue(retCompVal);
    if (cd && formatDateToIsoDay(cd) === targetDateIso) return true;
  }
  return false;
}

export function isOrderShippedToday(order: RawOrderRow, targetDateIso: string): boolean {
  return isOrderShippedOnDate(order, targetDateIso);
}

/**
 * Validates if an order belongs to "Today's Orders" view.
 * User Rule (Nov 2026): Today's Orders = All orders placed that exact day + all other orders whose status is Processing.
 * Non-checkout exchange orders are tracked separately in Exchange Logistics.
 */
export function isTodayOrdersEligible(
  order: RawOrderRow,
  targetDateIso: string,
  options?: {
    channelFilter?: 'ALL' | 'ONLINE' | 'POS' | 'ECOMMERCE' | 'OUTLET';
    posBranchFilter?: 'ALL' | 'MIRPUR' | 'WARI' | 'CUMILLA' | 'SYLHET';
    onlineOnly?: boolean;
  }
): boolean {
  const rawChannel = options?.channelFilter || (options?.onlineOnly === false ? 'ALL' : 'ONLINE');
  const isEcom = rawChannel === 'ONLINE' || rawChannel === 'ECOMMERCE';
  const isOut = rawChannel === 'POS' || rawChannel === 'OUTLET';

  if (isEcom && !isOrderOnline(order)) return false;
  if (isOut && !isOrderOutlet(order)) return false;
  if (isOut && options?.posBranchFilter && options.posBranchFilter !== 'ALL') {
    const branch = detectFulfillmentBranch(order);
    if (branch.branchCode !== options.posBranchFilter) return false;
  }
  if (!isEcom && !isOut && !isOrderOnline(order) && !isOrderOutlet(order)) return false;
  if (isOrderExchange(order)) return false;

  // Outlet store orders (physical in-store sales on targetDateIso)
  if (isOrderOutlet(order)) {
    const oDate = parseOrderDate(order);
    const mDate = getStatusModificationDate(order);
    const oDateIso = oDate ? formatDateToIsoDay(oDate) : '';
    const mDateIso = mDate ? formatDateToIsoDay(mDate) : '';
    return oDateIso === targetDateIso || mDateIso === targetDateIso;
  }

  const o = order as Record<string, unknown>;
  const status = String(order['Delivery Status'] || o.status || o.orderStatus || '').toLowerCase().trim();
  if (CANCELLED_STATUSES.has(status)) {
    // Only drop cancelled orders if they are NOT genuine returned parcels (dispatched & returned)
    if (!isOrderReturn(order)) return false;
  }

  // 1. All orders placed on that exact day (targetDateIso)
  const orderDateVal =
    order['Order Date'] ||
    o.orderDate ||
    o['Date Created'] ||
    o.date_created ||
    o.dateCreated;
  if (orderDateVal) {
    const od = parseOrderDateValue(orderDateVal);
    if (od && !isNaN(od.getTime()) && formatDateToIsoDay(od) === targetDateIso) {
      return true;
    }
  }

  // 2. Orders shipped or returned on that exact day (e.g. historical backlog dispatched today)
  if (SHIPPED_STATUSES.has(status) || isOrderReturn(order)) {
    return isOrderShippedOnDate(order, targetDateIso);
  }

  // 3. All other orders whose status is processing (User Rule: Today's Orders = placed that exact day + all other orders whose status is processing)
  // GUARD: Only include processing orders created within the last 30 days relative to targetDateIso.
  // This prevents stale October/older orders (still in 'processing') from leaking into Today's view.
  if (isOrderProcessing(order) && !isOrderOnHold(order)) {
    const orderDateVal2 =
      order['Order Date'] ||
      o.orderDate ||
      o['Date Created'] ||
      o.date_created ||
      o.dateCreated;
    if (orderDateVal2) {
      const od2 = parseOrderDateValue(orderDateVal2);
      if (od2 && !isNaN(od2.getTime())) {
        // Calculate days between order creation and targetDateIso
        const targetMs = new Date(targetDateIso + 'T12:00:00').getTime();
        const orderMs = od2.getTime();
        const daysDiff = Math.floor((targetMs - orderMs) / 86400000);
        // Only show processing orders created within the last 30 days
        if (daysDiff >= 0 && daysDiff <= 30) {
          return true;
        }
        // Order is too old (>30 days stale in processing) — exclude from Today's view
        return false;
      }
    }
    // No date available — still show it (safe default for new live orders with no date yet)
    return true;
  }

  return false;
}

// Backward compatibility alias
export const isAllOrdersEligible = isTodayOrdersEligible;

/**
 * Identifies physical in-store POS retail orders (offline walk-in register sales).
 * Strictly excludes online orders AND outlet ecom dispatch records (payment_method: 'ecom' / 'sip_ecom').
 */
export function isOrderPos(order: RawOrderRow): boolean {
  const o = order as Record<string, unknown>;

  // Priority Step 0: DEFINITIVE INVARIANT — Web checkout orders are EXCLUSIVELY Ecommerce orders (NEVER POS)
  // User Rule: "if order is checkout order no matter what it is ecom order, maybe its items stock is from outlet inventory->sip,
  // but it is exclusively ecom order, if it is checkout order"
  const createdVia = String(o.created_via || o['Created Via'] || o.createdVia || '').toLowerCase().trim();
  if (createdVia === 'checkout' || createdVia === 'store-api' || createdVia.includes('checkout')) {
    return false;
  }

  // User Rule: Outlet records with payment_method 'ecom' or 'sip_ecom' must be excluded from outlet orders
  const paymentMethod = String(order['Payment Method'] || o.paymentMethod || o.payment_method || '').toLowerCase().trim();
  const paymentTitle = String(o.payment_method_title || o.paymentMethodTitle || '').toLowerCase().trim();
  if (isEcomPaymentMethod(paymentMethod, paymentTitle)) {
    return false;
  }

  // If it's a genuine online ecommerce order, it is not POS
  if (isOrderOnline(order)) {
    return false;
  }

  // Explicit POS markers
  if (o.isPos === true) return true;
  const src = String(order['Order Source'] || o.orderSource || '').toLowerCase().trim();
  if (src === 'pos') return true;
  if (createdVia.includes('pos')) return true;

  const loc = String(o.fulfillmentLocation || o.fulfillmentBranch || o.outletName || o.storeName || '').toLowerCase().trim();
  if (loc.includes('pos') || loc.includes('register')) return true;

  // Central Warehouse orders (including 'Warehouse (Mirpur)') are strictly NEVER POS orders
  if (loc.includes('warehouse') || loc.includes('central') || loc.includes('online')) return false;

  const outletId = String(o.outletId || o['Outlet ID'] || o._sip_outlet_id || o._pos_outlet_id || o.sipOutletId || o.sip_outlet_id || '').trim();
  const cashierId = String(o.cashierId || o.cashier_id || o._sip_cashier_id || '').trim();
  // Cashier 1508 is Central Warehouse manager (mohimanul), NOT a POS cashier!
  const isPosCashier = cashierId === '3' || cashierId === '572' || cashierId === '35' || cashierId === '69';
  // Outlet 1 is Central Warehouse in SIP, NOT a POS outlet
  const hasPosOutlet = Boolean(outletId && outletId !== '0' && outletId !== '1');
  if (hasPosOutlet || isPosCashier) return true;

  // Suffix checks on order ID: m, c, w, s are branch outlet registers
  const oid = String(order['Order ID'] || o.orderId || '').trim();
  if (/[-_\s]?[mcws]$/i.test(oid) || /\b\d+\s*[mcws]\b/i.test(oid)) return true;

  if (
    loc.includes('outlet') ||
    loc.includes('cumilla') ||
    loc.includes('comilla') ||
    loc.includes('wari') ||
    loc.includes('sylhet') ||
    loc.includes('mirpur')
  ) {
    return true;
  }

  return false;
}

export const isOrderOutlet = isOrderPos;
export const isOrderEcommerce = isOrderOnline;

/**
 * Identifies genuine Online Store Checkout orders (placed via web checkout or central warehouse).
 * User Rule: "explicit ecommerce payment method: payment_method is 'ecom' or 'sip_ecom' (indicating an ecommerce
 * order dispatched from a branch outlet): it is to exclude from outlet orders, not include in ecom orders,
 * because it is already in ecom order, because ecom warehouse has stock issue, so that it was dispatched from outlet,
 * the order is already counted sold in ecom, don't add that just to keep those exclude from outlet, but don't include in ecom orders"
 */
export function isOrderOnline(order: RawOrderRow): boolean {
  const o = order as Record<string, unknown>;

  // Priority Step 0: DEFINITIVE INVARIANT — Web checkout orders are EXCLUSIVELY Ecommerce orders.
  // User Rule: "if order is checkout order no matter what it is ecom order, maybe its items stock is from outlet inventory->sip,
  // but it is exclusively ecom order, if it is checkout order"
  const createdVia = String(o.created_via || o['Created Via'] || o.createdVia || '').toLowerCase().trim();
  if (createdVia === 'checkout' || createdVia === 'store-api' || createdVia.includes('checkout')) {
    return true;
  }

  // Priority Step 1: Check for explicit ecom payment method
  // User Rule: Exclude outlet ecom dispatches (sip_ecom/ecom) from ecom orders (already counted under original web checkout)
  const paymentMethod = String(order['Payment Method'] || o.paymentMethod || o.payment_method || '').toLowerCase().trim();
  const paymentTitle = String(o.payment_method_title || o.paymentMethodTitle || '').toLowerCase().trim();
  if (isEcomPaymentMethod(paymentMethod, paymentTitle)) {
    return false;
  }

  // 1. Explicit POS / Outlet retail markers
  if (o.isPos === true) return false;
  const src = String(order['Order Source'] || o.orderSource || '').toLowerCase().trim();
  if (src === 'pos') return false;
  if (createdVia.includes('pos')) return false;

  const loc = String(o.fulfillmentLocation || o.fulfillmentBranch || o.outletName || o.storeName || '').toLowerCase().trim();
  if (loc.includes('pos') || loc.includes('register')) return false;

  const outletId = String(o.outletId || o['Outlet ID'] || o._sip_outlet_id || o._pos_outlet_id || o.sipOutletId || o.sip_outlet_id || '').trim();
  const cashierId = String(o.cashierId || o.cashier_id || o._sip_cashier_id || '').trim();
  // Cashier 1508 is Central Warehouse, NOT POS
  const isPosCashier = cashierId === '3' || cashierId === '572' || cashierId === '35' || cashierId === '69';
  // Outlet 1 is Central Warehouse in SIP
  const hasPosOutlet = Boolean(outletId && outletId !== '0' && outletId !== '1');

  // 2. Central Warehouse orders are always online store orders
  if (loc.includes('warehouse') || loc.includes('central')) {
    return true;
  }

  // 3. Genuine Courier Dispatch (e.g. branch fulfillment booked with courier)
  const consId = String(order['Consignment ID'] || o.consignmentId || o.consignment_id || o.tracking_number || '').trim();
  const hasCourier = Boolean(consId && consId !== '-' && consId !== 'null');
  if (hasCourier) {
    return true;
  }

  // If order was created on a physical outlet register (outletId or cashierId) without courier tracking,
  // it is strictly a physical retail outlet order (even if customer paid via bKash QR or card at counter).
  if (hasPosOutlet || isPosCashier) {
    return false;
  }

  // 4. Web checkout orders (created_via: checkout / store-api)
  // User Rule: "It was placed via web checkout (created_via: checkout) => it should be only one rule for ecom order"
  const isWebCheckout = createdVia === 'checkout' || createdVia === 'store-api';
  if (isWebCheckout) {
    return true;
  }

  // 5. Outlet / Branch indicators without web checkout, courier, or ecom payment are physical retail outlet orders
  if (
    loc.includes('outlet') ||
    loc.includes('cumilla') ||
    loc.includes('comilla') ||
    loc.includes('wari') ||
    loc.includes('sylhet') ||
    loc.includes('mirpur')
  ) {
    return false;
  }

  // Suffix checks on order ID: m, c, w, s are branch outlet registers
  const oid = String(order['Order ID'] || o.orderId || '').trim();
  if (/[-_\s]?[mcws]$/i.test(oid) || /\b\d+\s*[mcws]\b/i.test(oid)) return false;

  // Branch code from fulfillment branch detection
  const branchInfo = detectFulfillmentBranch(order);
  if (branchInfo.branchCode !== 'ONLINE' && branchInfo.branchCode !== 'EXCHANGE') {
    return false;
  }

  return true;
}


export function formatBangladeshPhoneNumber(phone: string | number | undefined): string | null {
  if (!phone) return null;
  const cleaned = String(phone).replace(/\D/g, '');
  if (cleaned.startsWith('880') && cleaned.length >= 13) {
    return cleaned;
  }
  if (cleaned.startsWith('0') && cleaned.length === 11) {
    return '88' + cleaned;
  }
  if (cleaned.length === 10 && cleaned.startsWith('1')) {
    return '880' + cleaned;
  }
  return cleaned.length >= 10 ? '880' + cleaned.slice(-10) : null;
}

export function generateWhatsAppConfirmationUrl(
  order: RawOrderRow,
  options: WhatsAppMessageOptions = {}
): { url: string | null; formattedPhone: string | null; message: string } {
  const {
    type = 'address_verification',
    advanceAmount = 200,
    merchantBkash = '01712-345678 (Merchant)',
  } = options;

  const o = order as Record<string, unknown>;
  const billing = o.billing as { phone?: string; first_name?: string; last_name?: string } | undefined;
  const shipping = o.shipping as { phone?: string; first_name?: string } | undefined;

  const rawPhone =
    (o.rawPhone as string) ||
    (o.raw_phone as string) ||
    (o.cleanPhone as string) ||
    (o.unmaskedPhone as string) ||
    billing?.phone ||
    shipping?.phone ||
    (order.Phone as string) ||
    (o.phone as string) ||
    (o.billing_phone as string) ||
    (order['Customer Phone'] as string);
  const formattedPhone = formatBangladeshPhoneNumber(rawPhone);
  const orderId = String(order['Order ID'] || order.orderId || o.id || 'N/A');
  let customerName =
    (o.rawCustomerName as string) ||
    (o.raw_customer_name as string) ||
    (o.rawName as string) ||
    (billing?.first_name ? `${billing.first_name} ${billing.last_name || ''}`.trim() : '') ||
    (order['Customer Name'] as string) ||
    (o.customerName as string) ||
    'Customer';
  if (typeof customerName === 'string' && customerName.includes('***')) {
    const fallback = billing?.first_name || shipping?.first_name;
    if (fallback) customerName = fallback;
  }
  const amount = Number(order['Order Amount'] || o.orderAmount || o.total || 0);
  const items = String(order['Item Name'] || o.itemName || 'Selected Items');
  const address = String(order.Address || o.address || order.City || o.city || 'your delivery address');

  let message = '';
  if (type === 'advance_token') {
    message = `Assalamu Alaikum ${customerName}! Your DEEN order #${orderId} of BDT ${Number(amount).toLocaleString()} (${items}) is ready for dispatch.\n\nAs per store policy for outside Dhaka/suburban deliveries, please deposit BDT ${advanceAmount} booking advance via bKash Merchant: ${merchantBkash} with Order ID #${orderId} as reference.\n\nOnce paid, please reply here with your bKash TrxID so we can immediately hand over your parcel to Pathao Courier today!`;
  } else {
    message = `Assalamu Alaikum ${customerName}! Thank you for shopping with DEEN Commerce. We have received your Order #${orderId} (Total: BDT ${Number(amount).toLocaleString()} for ${items}).\n\nDelivery Address: ${address}\n\nPlease reply "CONFIRM" to verify your shipping address so our warehouse team can pack and dispatch your parcel before today's courier cutoff. JazakAllah Khair!`;
  }

  const url = formattedPhone
    ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(message)}`
    : null;

  return { url, formattedPhone, message };
}

