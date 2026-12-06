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

