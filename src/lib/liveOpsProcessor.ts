/**
 * Live Operations Processor Barrel Module
 * Re-exports modular classifiers, date helpers, types, and processor from src/lib/liveOps/.
 */
export {
  SHIPPED_STATUSES,
  CANCELLED_STATUSES,
  PROCESSING_STATUSES,
  DEFAULT_DEEN_OPS_CATEGORY_ITEMS,
} from './liveOps/types';
export type {
  LiveKpiMetric,
  CustomerMixMetric,
  LiveCategoryItem,
  LiveTopProduct,
  AllOrdersBreakdown,
  DayHistorySummary,
  ExecutiveBriefing,
  LiveOpsReport,
  ChannelStats,
  ExchangeInfo,
  ExchangeStats,
  WhatsAppMessageOptions,
} from './liveOps/types';

export {
  getPreviousWorkingDay,
  formatDateToIsoDay,
  getDayName,
  parseOrderDateValue,
  getFirstValidDate,
  getStatusModificationDate,
  parseOrderDate,
} from './liveOps/dateHelpers';

export {
  getAllOrderNotes,
  isOrderExchange,
  extractExchangeInfo,
  isOrderReturn,
  isOrderShipped,
  getOrderAllStatuses,
  isOrderProcessing,
  isOrderOnHold,
  isOrderWaiting,
  isOrderInQueue,
  isOrderShippedOnDate,
  isOrderShippedToday,
  isTodayOrdersEligible,
  isAllOrdersEligible,
  isOrderPos,
  isOrderOutlet,
  isOrderEcommerce,
  isOrderOnline,
  formatBangladeshPhoneNumber,
  generateWhatsAppConfirmationUrl,
} from './liveOps/statusClassifiers';

export { processLiveOpsData, computeDynamicYAxis } from './liveOps/processLiveOps';
