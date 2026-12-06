import { RawOrderRow } from '@/types';

/**
 * Alias groups where the first key is canonical and the trailing keys are redundant aliases
 * that can be omitted on disk and hydrated lazily in memory.
 */
const ALIAS_GROUPS: readonly (readonly string[])[] = [
  ['orderId', 'Order ID', 'orderNumber'],
  ['orderDate', 'Order Date'],
  ['dateModified', 'Date Modified'],
  ['dateCompleted', 'Date Completed', 'date_completed'],
  ['substatus', 'Substatus'],
  ['customerName', 'Customer Name', 'rawCustomerName'],
  ['phone', 'Phone', 'rawPhone'],
  ['email', 'Email'],
  ['address', 'Address'],
  ['city', 'City'],
  ['state', 'State'],
  ['districtArea', 'District Area', 'LocationType'],
  ['sku', 'SKU'],
  ['itemName', 'Item Name'],
  ['size', 'Size'],
  ['color', 'Color'],
  ['category', 'Category'],
  ['subCategory', 'Subcategory'],
  ['quantity', 'Quantity'],
  ['itemCost', 'Item Cost'],
  ['orderAmount', 'Order Amount'],
  ['paymentMethod', 'Payment Method'],
  ['orderNotes', 'Order Notes'],
  ['status', 'Delivery Status'],
  ['outletId', 'Outlet ID'],
  ['createdVia', 'Created Via', 'created_via'],
  ['shippingFee', 'Shipping Fee'],
  ['consignmentId', 'Consignment ID'],
  ['pathaoStatus', 'Pathao Status'],
  ['pathaoDeliveryFee', 'Pathao Delivery Fee'],
  ['pathaoCollectedAmount', 'Pathao Collected Amount'],
  ['sipInventory', 'sip_inventory'],
  ['sipOutletId', 'sip_outlet_id'],
];

const DEFAULT_FALSE_FLAGS = new Set([
  'isExchange',
  'isPrepaid',
  'isCod',
  'isNoCheckout',
  'isSelects',
  'isReturnFromWp',
  'isPartialFromWp',
  'isExchangeFromWp',
  'isPaidReturnFromWp',
  'isPos',
  'isBranchFulfillment',
]);

/**
 * Strips empty strings, nulls, default-false flags, and exact-match alias duplicates
 * to keep baselineSample.json compact on disk.
 */
export function compactOrderRow(row: RawOrderRow): Record<string, unknown> {
  const src = row as Record<string, unknown>;
  const out: Record<string, unknown> = { ...src };

  // Collapse identical aliases to canonical key
  for (const group of ALIAS_GROUPS) {
    const [canonical, ...aliases] = group;
    let val = out[canonical];
    if (val === undefined || val === null || val === '') {
      for (const alias of aliases) {
        if (out[alias] !== undefined && out[alias] !== null && out[alias] !== '') {
          val = out[alias];
          out[canonical] = val;
          break;
        }
      }
    }
    for (const alias of aliases) {
      if (out[alias] === val || out[alias] === '' || out[alias] === null || out[alias] === undefined) {
        delete out[alias];
      }
    }
  }

  // Strip empty strings, nulls, and default-false booleans
  for (const key of Object.keys(out)) {
    const v = out[key];
    if (v === '' || v === null || v === undefined) {
      delete out[key];
    } else if (v === false && DEFAULT_FALSE_FLAGS.has(key)) {
      delete out[key];
    }
  }

  return out;
}

/**
 * Hydrates canonical compact row back to full RawOrderRow with standard display aliases.
 */
export function hydrateOrderRow(row: RawOrderRow): RawOrderRow {
  const rec: Record<string, unknown> = { ...(row as Record<string, unknown>) };
  for (const group of ALIAS_GROUPS) {
    const [canonical, ...aliases] = group;
    let val = rec[canonical];
    if (val === undefined) {
      for (const alias of aliases) {
        if (rec[alias] !== undefined) {
          val = rec[alias];
          rec[canonical] = val;
          break;
        }
      }
    }
    if (val !== undefined) {
      for (const alias of aliases) {
        if (rec[alias] === undefined) {
          rec[alias] = val;
        }
      }
    }
  }
  return rec as RawOrderRow;
}

export function hydrateOrderRows(rows: RawOrderRow[] = []): RawOrderRow[] {
  return rows.map(hydrateOrderRow);
}

export function compactOrderRows(rows: RawOrderRow[] = []): Record<string, unknown>[] {
  return rows.map(compactOrderRow);
}
