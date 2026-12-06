import {
  ReconciledOrderRow,
  ReturnedItemRow,
  SkuAnalytics,
  CustomerRiskProfile,
  SummaryAnalytics,
  CourierMismatchRecord,
  ExchangedOrderRow,
} from '@/types';

export interface IngestionOptions {
  excludeAugust?: boolean;
  excludePOS?: boolean;
  insideDeliveryFee?: number;
  outsideDeliveryFee?: number;
  packagingCost?: number;
  cogsPercent?: number;
  exactTolerance?: number;
  metaAdCost?: number;
  /** Number of days in the active date slice (used to prorate monthly ad cost when enabled) */
  dateScopeDays?: number;
  /** When true (or when metaAdCost is omitted and order dates span < 28 days), prorates monthly ad budget to active days */
  prorateMetaAdCost?: boolean;
}

export interface ReconciliationResult {
  reconciledOrders: ReconciledOrderRow[];
  returnedItems: ReturnedItemRow[];
  skuAnalytics: SkuAnalytics[];
  customerRiskProfiles: CustomerRiskProfile[];
  summary: SummaryAnalytics;
  courierMismatches: CourierMismatchRecord[];
  exchangedOrders: ExchangedOrderRow[];
}

export type FulfillmentBranch = 'Online Store (Central Warehouse)' | 'Mirpur Outlet POS' | 'Mirpur Outlet' | 'Cumilla Branch' | 'Wari Branch' | 'Sylhet Branch' | 'Warehouse (Mirpur)';

