import { RawOrderRow } from '@/types';
import { SelectsStats } from '../selectsAnalytics';

export const SHIPPED_STATUSES = new Set(['shipped', 'completed', 'wc-shipped', 'wc-completed', 'delivered']);
export const CANCELLED_STATUSES = new Set(['cancelled', 'wc-cancelled', 'failed', 'wc-failed', 'refunded', 'wc-refunded', 'trash']);
export const PROCESSING_STATUSES = new Set(['processing', 'on-hold', 'pending', 'waiting', 'hold', 'process']);

export interface LiveKpiMetric {
  value: number | string;
  rawValue: number;
  prevValue: number | string;
  rawPrevValue: number;
  prevDayName: string;
  deltaAbs: number;
  deltaPercent: number | null;
  deltaFormatted: string;
  isPositive: boolean;
  sparkline: number[];
  profitPercent?: number | null;
  profitAmount?: number | null;
  totalCogs?: number | null;
  cogsCoveragePercent?: number;
}

export interface CustomerMixMetric {
  newCount: number;
  retCount: number;
  newPercent: number;
  retPercent: number;
  prevNew: number;
  prevRet: number;
  prevDayName: string;
  deltaNew: number;
  deltaNewPercent: number | null;
  sparkline: number[];
}

export interface LiveCategoryItem {
  name: string;
  displayName: string;
  revenue: number;
  volume: number;
  selectsVolume: number;
  regularVolume: number;
  selectsRevenue: number;
  regularRevenue: number;
  avgUnitPrice: number;
  revenueShare: number;
  color: string;
}

export const DEFAULT_DEEN_OPS_CATEGORY_ITEMS: LiveCategoryItem[] = [
  {
    name: 'Jeans',
    displayName: 'Jeans',
    revenue: 20771,
    volume: 14,
    selectsVolume: 3,
    regularVolume: 11,
    selectsRevenue: 9062,
    regularRevenue: 11709,
    avgUnitPrice: 1484,
    revenueShare: 48.0,
    color: '#f43f5e',
  },
  {
    name: 'Twill Chino',
    displayName: 'Twill Chino',
    revenue: 6058,
    volume: 5,
    selectsVolume: 0,
    regularVolume: 5,
    selectsRevenue: 0,
    regularRevenue: 6058,
    avgUnitPrice: 1212,
    revenueShare: 14.0,
    color: '#f97316',
  },
  {
    name: 'Polo',
    displayName: 'Polo',
    revenue: 3029,
    volume: 3,
    selectsVolume: 0,
    regularVolume: 3,
    selectsRevenue: 0,
    regularRevenue: 3029,
    avgUnitPrice: 1010,
    revenueShare: 7.0,
    color: '#60a5fa',
  },
  {
    name: 'Cargo',
    displayName: 'Cargo',
    revenue: 3029,
    volume: 2,
    selectsVolume: 0,
    regularVolume: 2,
    selectsRevenue: 0,
    regularRevenue: 3029,
    avgUnitPrice: 1515,
    revenueShare: 7.0,
    color: '#14b8a6',
  },
  {
    name: 'T-Shirt',
    displayName: 'T-Shirt',
    revenue: 2596,
    volume: 5,
    selectsVolume: 0,
    regularVolume: 5,
    selectsRevenue: 0,
    regularRevenue: 2596,
    avgUnitPrice: 519,
    revenueShare: 6.0,
    color: '#e11d48',
  },
  {
    name: 'Hoodie',
    displayName: 'Hoodie',
    revenue: 2596,
    volume: 2,
    selectsVolume: 0,
    regularVolume: 2,
    selectsRevenue: 0,
    regularRevenue: 2596,
    avgUnitPrice: 1298,
    revenueShare: 6.0,
    color: '#f59e0b',
  },
  {
    name: 'Casual',
    displayName: 'Casual',
    revenue: 2596,
    volume: 4,
    selectsVolume: 0,
    regularVolume: 4,
    selectsRevenue: 0,
    regularRevenue: 2596,
    avgUnitPrice: 649,
    revenueShare: 6.0,
    color: '#a855f7',
  },
  {
    name: 'Jacket',
    displayName: 'Jacket',
    revenue: 1732,
    volume: 1,
    selectsVolume: 0,
    regularVolume: 1,
    selectsRevenue: 0,
    regularRevenue: 1732,
    avgUnitPrice: 1732,
    revenueShare: 4.0,
    color: '#f43f5e',
  },
  {
    name: 'Trousers',
    displayName: 'Trousers',
    revenue: 866,
    volume: 2,
    selectsVolume: 0,
    regularVolume: 2,
    selectsRevenue: 0,
    regularRevenue: 866,
    avgUnitPrice: 433,
    revenueShare: 2.0,
    color: '#fb923c',
  },
];

export interface LiveTopProduct {
  rank: number;
  productName: string;
  sku: string;
  category: string;
  subCategory: string;
  unitsSold: number;
  revenue: number;
  revenueShare: number;
  orderCount: number;
  isSelects: boolean;
  velocityScore: 'HOT' | 'FAST' | 'STEADY';
}

export interface AllOrdersBreakdown {
  processingCount: number;
  processingAmount: number;
  holdCount: number;
  holdAmount: number;
  waitingCount?: number;
  waitingAmount?: number;
  queueCount?: number;
  queueAmount?: number;
  todayShippedCount: number;
  todayShippedAmount: number;
  totalActiveCount: number;
  totalActiveAmount: number;
}

export interface DayHistorySummary {
  dateIso: string;
  dateLabel: string;
  dayName: string;
  isToday: boolean;
  isPrevDay: boolean;
  orderCount: number;
  itemCount: number;
  revenue: number;
  aov: number;
  orders: RawOrderRow[];
  isFridayClosed?: boolean;
  exchangeCount?: number;
}

export interface ExecutiveBriefing {
  dateIso: string;
  dateFormatted: string;
  totalOrders: number;
  totalItems: number;
  totalRevenue: number;
  aov: number;
  vs7dRevenuePct: number | null;
  vs7dVolumePct: number | null;
  topCategory: { name: string; volume: number; revenue: number };
  topProduct: { name: string; units: number; revenue: number };
  selectsSharePct: number;
  newCustomerPct: number;
  summaryPoints: string[];
  clipboardText: string;
  selectsStats?: {
    selectsRevenue: number;
    selectsQty: number;
    selectsRevShare: number;
    regularRevenue: number;
    regularQty: number;
    regularRevShare: number;
  };
  fulfillment?: {
    lastShippedOrder: string;
    lastPathaoPrint: string;
  };
  channelBreakdown?: {
    totalOrders: number;
    exchangeCount: number;
    ecomCount: number;
    outletCount: number;
    outletDispatchCount?: number;
  };
  top3Products?: {
    name: string;
    sku: string;
    units: number;
  }[];
}

export interface LiveOpsReport {
  selectedView: 'Today Shipped' | "Today's Orders" | 'Today Orders' | 'All Orders' | 'Last Day Shipped' | 'Queue';
  referenceDate: string; // YYYY-MM-DD
  anchorDate: string; // YYYY-MM-DD
  todayIso: string; // YYYY-MM-DD
  comparisonDate: string; // YYYY-MM-DD
  refDayName: string;
  prevDayName: string;
  isFallbackDate: boolean;

  // 5 Operational KPI Cards
  shippedItems: LiveKpiMetric;
  salesRevenue: LiveKpiMetric;
  shippedOrders: LiveKpiMetric;
  basketSize: LiveKpiMetric;
  customerMix: CustomerMixMetric;

  // 7-Day History & Executive Reporting
  last7DaysHistory: DayHistorySummary[];
  executiveBriefing: ExecutiveBriefing;
  avg7dMetrics: {
    items: number;
    orders: number;
    revenue: number;
    aov: number;
    newCustomerPct: number;
  };

  // Today's Orders Pipeline Breakdown (Processing + Hold + Today Shipped from Checkout/Ecom)
  todaysOrdersBreakdown: AllOrdersBreakdown;
  allOrdersBreakdown: AllOrdersBreakdown;

  // Top 10 Product Spotlight
  topProducts: LiveTopProduct[];

  // DEEN Selects vs DEEN Regular Split
  selectsStats: SelectsStats;

  // Category and Sub-category Breakdowns
  categoryItems: LiveCategoryItem[];
  subCategoryItems: LiveCategoryItem[];
  avgUnitsSold: number;

  // Granular Filtered Orders List
  activeOrders: RawOrderRow[];
  totalDispatchedItems: number;
  totalUniqueOrders: number;

  // Dedicated Exchange Dispatches & Logistics Tracking
  exchangeStats: ExchangeStats;

  // Order Channel Counts for Live View (Online Checkout vs POS vs All)
  channelStats?: ChannelStats;
}

export interface ChannelStats {
  onlineCount: number;
  posCount: number;
  totalCount: number;
  onlineItems: number;
  posItems: number;
  totalItems: number;
  posBranches?: {
    mirpur: number;
    wari: number;
    cumilla: number;
    sylhet: number;
  };
}

export interface ExchangeInfo {
  isExchange: boolean;
  type: 'replacement' | 'original_exchanged' | 'general_exchange';
  referencedOrderId: string | null;
  displayTag: string;
}

export interface ExchangeStats {
  count: number;
  itemsCount: number;
  revenue: number;
  orders: RawOrderRow[];
  replacementOrders: RawOrderRow[];
  originalExchangedOrders: RawOrderRow[];
}


export interface WhatsAppMessageOptions {
  type?: 'address_verification' | 'advance_token' | 'general';
  advanceAmount?: number;
  merchantBkash?: string;
}

