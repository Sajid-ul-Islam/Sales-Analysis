export interface WcCredentials {
  store_url?: string;
  consumer_key?: string;
  consumer_secret?: string;
}

export interface WcMetaItem {
  key?: string;
  value?: unknown;
  display_key?: string;
  [key: string]: unknown;
}

export interface WcOrder {
  id?: number | string;
  number?: string;
  created_via?: string;
  status?: string;
  date_created?: string;
  date_modified?: string;
  date_modified_gmt?: string;
  date_completed?: string;
  date_completed_gmt?: string;
  customer_note?: string;
  order_notes?: string;
  total?: string | number;
  payment_method?: string;
  payment_method_title?: string;
  billing?: {
    first_name?: string;
    last_name?: string;
    phone?: string;
    email?: string;
    address_1?: string;
    address_2?: string;
    city?: string;
    state?: string;
  };
  shipping?: {
    first_name?: string;
    last_name?: string;
    phone?: string;
    address_1?: string;
    address_2?: string;
    city?: string;
    state?: string;
  };
  meta_data?: WcMetaItem[];
  line_items?: Array<{
    id?: number | string;
    product_id?: number | string;
    variation_id?: number | string;
    name?: string;
    sku?: string;
    quantity?: number;
    subtotal?: string | number;
    total?: string | number;
    price?: string | number;
    meta_data?: WcMetaItem[];
    [key: string]: unknown;
  }>;
  shipping_lines?: Array<{ total?: string | number }>;
  discount_total?: string | number;
  coupon_lines?: Array<{ code?: string }>;
  [key: string]: unknown;
}


export interface WcFetchOptions {
  page?: number;
  perPage?: number;
  status?: string | string[];
  after?: string;
  before?: string;
  modifiedAfter?: string;
  modifiedBefore?: string;
  fetchAllPages?: boolean;
  maxPages?: number;
  credentials?: WcCredentials;
  orderBy?: 'date' | 'id' | 'include' | 'title' | 'slug' | 'modified';
  order?: 'asc' | 'desc';
  search?: string;
  customer?: number;
  offset?: number;
  datesAreGmt?: boolean;
  timeoutMs?: number;
  fields?: string;
}

/**
 * Normalizes customer phone numbers into clean local (01...) and international (8801...) formats.
 */

export interface SipInventoryInfo {
  outletId: string;
  outletSlug: string;
  inventorySource: string;
  inventoryCode: 'ONLINE' | 'MIRPUR' | 'CUMILLA' | 'WARI' | 'SYLHET' | 'EXCHANGE';
  isPos: boolean;
  isBranchFulfillment: boolean;
}

/**
 * Resolves a SIP outlet ID or slug to canonical outlet inventory metadata.
 *
 * DEEN Commerce Operational Inventory Locations:
 * - Outlet 1 (slug: 'warehouse') -> Central Warehouse Hub (Online Store)
 * - Outlet 2 (slug: 'mirpur-12') -> Mirpur Outlet (POS Register / Branch)
 * - Outlet 7 (slug: 'cumilla') -> Cumilla Branch
 * - Outlet 8 (slug: 'wari') -> Wari Branch
 * - Outlet 9 (slug: 'sylhet') -> Sylhet Branch
 */

export interface PathaoPluginOrderInfo {
  consignmentId: string;
  status: string;
  deliveryFee: number;
  collectedAmount: number;
  reason: string;
}

/**
 * Extracts complete courier information stored by the official Pathao Courier WooCommerce plugin
 * (ptc_consignment_id, ptc_status, ptc_delivery_fee, ptc_collected_amount, etc.).
 */

export interface WordPressStatusMarks {
  wpDeliveryStatus: 'Delivered' | 'Paid Return' | 'Not Paid Return' | 'Exchange' | 'Partial' | 'Cancelled' | 'Shipped' | 'Processing' | 'On Hold' | 'Waiting' | null;
  isReturnFromWp: boolean;
  isPartialFromWp: boolean;
  isExchangeFromWp: boolean;
  isPaidReturnFromWp: boolean;
  isCancelledFromWp: boolean;
  wpMarkSource: 'wc_status' | 'pathao_plugin' | 'custom_status_meta' | 'order_note' | null;
  wpMarkReason: string;
  pathaoPluginStatus: string;
  pathaoConsignmentId: string;
  pathaoDeliveryFee: number;
  pathaoCollectedAmount: number;
}

/**
 * Detects return, partial, and exchange marks created inside WordPress / WooCommerce.
 * Inspects native WC order status, official Pathao Courier plugin meta (ptc_status, ptc_collected_amount),
 * custom status plugins (ywcos_custom_status, substatus, etc.), and staff order notes.
 */

export interface WcOrderTrackingUpdate {
  consignmentId?: string;
  status?: string;
  deliveryFee?: number;
  collectedAmount?: number;
}

/**
 * Updates an order's courier tracking metadata (ptc_consignment_id, ptc_status, ptc_delivery_fee)
 * in WooCommerce via standard REST API PUT /wp-json/wc/v3/orders/{id}.
 * Does NOT require modifying WordPress plugin files.
 */

export interface SkuCogsRecord {
  sku: string;
  productId: number;
  variationId?: number;
  productName: string;
  cogs: number; // Cost of Goods Sold in BDT (_sip_buying_price)
  regularPrice: number;
  grossMarginPercent: number;
}

export interface WcCogsData {
  fetchedAt: string;
  totalProducts: number;
  totalSkusWithCogs: number;
  bySku: Record<string, SkuCogsRecord>;
  byId: Record<string, SkuCogsRecord>;
}

export interface FetchCogsOptions {
  credentials?: WcCredentials;
  maxPages?: number;
  concurrency?: number;
}

/**
 * Fetches all products and variations from WooCommerce REST API,
 * extracting the buying price (_sip_buying_price) to compute exact SKU-level COGS.
 */

export interface ItemCogsInfo {
  cogs: number | null | "didn'tget";
  salePrice: number;
  regularPrice: number;
  mrp: number;
  marginAmount: number | null | "didn'tget";
  marginPercent: number | null | "didn'tget";
  isExact: boolean;
  cogsSource: 'EXACT_WOOCOMMERCE' | 'MANAGEMENT_SPECIFIED' | "didn'tget";
}

/**
 * Resolves unit COGS (buying price) and profit margin for any apparel SKU or item.
 * Prioritizes exact WooCommerce REST API buying price (_sip_buying_price) and
 * management-specified COGS rules.
 * If exact COGS cannot be retrieved, NO fallback multiplier is applied;
 * instead, it explicitly returns "didn'tget".
 */
