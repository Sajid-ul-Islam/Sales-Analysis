/**
 * WooCommerce Client Barrel Module
 * Re-exports types, parsers, formatter, REST API client, and COGS helpers from src/lib/woocommerce/.
 */
export type {
  WcCredentials,
  WcMetaItem,
  WcOrder,
  WcFetchOptions,
  SipInventoryInfo,
  PathaoPluginOrderInfo,
  WordPressStatusMarks,
  WcOrderTrackingUpdate,
  SkuCogsRecord,
  WcCogsData,
  FetchCogsOptions,
  ItemCogsInfo,
} from './woocommerce/types';

export {
  cleanCustomerPhone,
  detectDistrictArea,
  classifyPayment,
  isEcomPaymentMethod,
  isOnlinePaymentMethod,
  detectBranchFromOrder,
  resolveSipOutlet,
  extractLineItemSipInventory,
  parseTrackingCandidate,
  extractConsignmentTracking,
  extractVariationAttributes,
  extractPathaoPluginOrderInfo,
  detectWordPressStatusMarks,
} from './woocommerce/parsers';

export {
  testWooCommerceConnection,
  fetchWooCommerceOrderNotes,
  batchFetchWooCommerceOrderNotes,
  updateWooCommerceOrderTracking,
  batchUpdateWooCommerceOrderTracking,
  fetchWooCommerceOrders,
} from './woocommerce/apiClient';

export { formatWooCommerceToOrderRows } from './woocommerce/formatter';

export {
  fetchWooCommerceCogsMap,
  getItemCogsInfo,
} from './woocommerce/cogs';
