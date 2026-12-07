export interface WcOrderRecord {
  id: string;
  orderNumber: string;
  dateCreated: string;
  customerName: string;
  phone: string;
  city: string;
  total: number;
  status: string;
  paymentMethod: string;
  paymentMethodTitle: string;
  orderSource: 'pos';
  outletId: string;
  outletName: string;
  itemsCount: number;
  itemsSummary: string;
  lineItems: Array<{
    name: string;
    sku: string;
    quantity: number;
    price: number;
    total: number;
  }>;
  discounts: number;
}

export interface OutletSalesMetric {
  id: string;
  name: string;
  channelType: 'Retail Branch POS';
  badgeColor: string;
  dotColor: string;
  ordersCount: number;
  unitsSold: number;
  grossSales: number;
  discounts: number;
  netSales: number;
  aov: number;
  revenueShare: number;
}

// Canonical Physical Retail Branches (Online Store excluded by business rule)
export const PHYSICAL_OUTLETS = [
  {
    id: '2',
    name: 'Mirpur Outlet POS',
    channelType: 'Retail Branch POS' as const,
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    dotColor: '#a855f7'
  },
  {
    id: '8',
    name: 'Wari Branch POS',
    channelType: 'Retail Branch POS' as const,
    badgeColor: 'bg-sky-50 text-sky-700 border-sky-200',
    dotColor: '#0ea5e9'
  },
  {
    id: '7',
    name: 'Cumilla Branch POS',
    channelType: 'Retail Branch POS' as const,
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotColor: '#10b981'
  },
  {
    id: '9',
    name: 'Sylhet Branch POS',
    channelType: 'Retail Branch POS' as const,
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    dotColor: '#f59e0b'
  }
];

export type SyncDepth = '300' | '800' | '1500';

export const SYNC_DEPTH_CONFIG: Record<SyncDepth, { label: string; pages: number; badge: string; desc: string }> = {
  '300': { label: 'Quick (300)', pages: 3, badge: '⚡ Quick (300)', desc: 'Scans latest 300 orders (~3s)' },
  '800': { label: 'Standard (800)', pages: 8, badge: '⭐ Standard (800)', desc: 'Default recommended: pulls all branch & Mirpur POS orders (~7s)' },
  '1500': { label: 'Deep (1,500)', pages: 15, badge: '🔍 Deep (1,500)', desc: 'Multi-week historical POS audit depth (~14s)' },
};

export const POS_CACHE_STORAGE_KEY = 'deen_outlet_pos_orders_cache_v1';

export function formatTimeAgo(timestamp: number): string {
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export const normalizeCat = (raw: string): string => {
  if (!raw) return "General Apparel";
  const r = raw.trim();
  const low = r.toLowerCase();
  if (low.includes("twill") || low.includes("chino")) return "Twill Chino";
  if (low.includes("polo")) return "Polo";
  if (low.includes("denim") && low.includes("shirt") && !low.includes("jacket")) return "Denim Shirt";
  if (low.includes("shirt")) return "Shirt";
  if (low.includes("t-shirt") || low.includes("tank top") || low.includes("drop shoulder") || low.includes("tee")) return "T-Shirt";
  if (low.includes("sweat") || low.includes("hoodie")) return "Sweatshirt";
  if (low.includes("jacket")) return "Jacket";
  if (low.includes("jean")) return "Jeans";
  if (low.includes("cargo")) return "Cargo";
  if (low.includes("trouser")) return "Trouser";
  if (low.includes("panjabi")) return "Panjabi";
  if (low.includes("accessor") || low.includes("boxer") || low.includes("wallet") || low.includes("holder") || low.includes("mask") || low.includes("belt")) return "Accessories";
  return "General Apparel";
};

export interface OutletAggregateTotals {
  totalSales: number;
  totalOrders: number;
  totalUnits: number;
  totalDiscounts: number;
  overallAov: number;
}

export interface OutletCategoryMetric {
  name: string;
  sub: string;
  icon: string;
  unitsSold: number;
  revenue: number;
  ordersCount: number;
  totalCogs: number;
  cogsCoveredRevenue: number;
  coveredUnits: number;
  branchSales: Record<string, number>;
  asp: number;
  revenueShare: number;
  hasExactCogs: boolean;
  totalCogsRounded: number | null;
  grossProfit: number | null;
  marginPercent: number | null;
  cogsCoveragePercent: number;
  topBranchName: string;
}

export interface OutletMasterItemMetric {
  masterSku: string;
  mainName: string;
  category: string;
  unitsSold: number;
  revenue: number;
  ordersCount: number;
  totalCogs: number;
  cogsCoveredRevenue: number;
  coveredUnits: number;
  cogsSource: 'EXACT_WOOCOMMERCE' | 'MANAGEMENT_SPECIFIED' | "didn'tget";
  branches: Set<string>;
  asp: number;
  revenueShare: number;
  hasExactCogs: boolean;
  unitCogs: number | null;
  totalCogsRounded: number | null;
  grossProfit: number | null;
  marginPercent: number | null;
  branchesCount: number;
  branchesList: string;
}


