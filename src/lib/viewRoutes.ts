export interface ViewRouteMeta {
  tabId: string;
  slug: string;
  path: string;
  title: string;
  aliases?: string[];
}

export const DEFAULT_TAB_ID = 'tabExecutive';

export const VIEW_ROUTES: readonly ViewRouteMeta[] = [
  {
    tabId: 'tabExecutive',
    slug: 'overview',
    path: '/overview',
    title: 'Executive Overview',
    aliases: ['executive'],
  },
  {
    tabId: 'tabLiveOps',
    slug: 'live-ops',
    path: '/live-ops',
    title: 'Live Orders Terminal',
    aliases: ['live', 'liveops'],
  },
  {
    tabId: 'tabOrders',
    slug: 'orders',
    path: '/orders',
    title: 'Orders Ledger',
    aliases: ['orders-ledger'],
  },
  {
    tabId: 'tabItemReturns',
    slug: 'returns',
    path: '/returns',
    title: 'Returns & Exchanges',
    aliases: ['returns-exchanges', 'item-returns'],
  },
  {
    tabId: 'tabExchanges',
    slug: 'exchanges',
    path: '/exchanges',
    title: 'Exchanged Orders Hub',
  },
  {
    tabId: 'tabAfterSales',
    slug: 'after-sales',
    path: '/after-sales',
    title: 'After-Sales Hub',
  },
  {
    tabId: 'tabCourierMismatch',
    slug: 'courier-audit',
    path: '/courier-audit',
    title: 'Courier Mismatch Audit',
    aliases: ['courier', 'courier-mismatch'],
  },
  {
    tabId: 'tabOutlets',
    slug: 'outlets',
    path: '/outlets',
    title: 'Retail Outlets Hub',
    aliases: ['retail-outlets'],
  },
  {
    tabId: 'tabOutletDispatch',
    slug: 'outlet-dispatch',
    path: '/outlet-dispatch',
    title: 'Outlet Dispatch Hub',
  },
  {
    tabId: 'tabOutletSales',
    slug: 'outlet-sales',
    path: '/outlet-sales',
    title: 'Outlet Sales (POS)',
  },
  {
    tabId: 'tabChannelComparison',
    slug: 'channel-comparison',
    path: '/channel-comparison',
    title: 'Channel Comparison',
    aliases: ['channels'],
  },
  {
    tabId: 'tabProductAnalysis',
    slug: 'product-analytics',
    path: '/product-analytics',
    title: 'Product & SKU Analytics',
    aliases: ['products', 'analytics'],
  },
  {
    tabId: 'tabSku',
    slug: 'sku-flow',
    path: '/sku-flow',
    title: 'SKU Performance',
    aliases: ['sku'],
  },
  {
    tabId: 'tabInventory',
    slug: 'inventory',
    path: '/inventory',
    title: 'Stock & Inventory',
    aliases: ['stock'],
  },
  {
    tabId: 'tabCampaigns',
    slug: 'campaigns',
    path: '/campaigns',
    title: 'Campaign & Ad Strategy',
  },
  {
    tabId: 'tabCouponTracker',
    slug: 'coupon-tracker',
    path: '/coupon-tracker',
    title: 'Coupon Tracker',
    aliases: ['coupons'],
  },
  {
    tabId: 'tabMarketingAnalytics',
    slug: 'marketing',
    path: '/marketing',
    title: 'Marketing & Ad Analytics',
    aliases: ['marketing-analytics'],
  },
  {
    tabId: 'tabTerritory',
    slug: 'territory',
    path: '/territory',
    title: 'Territory Breakdown',
  },
  {
    tabId: 'tabStatus',
    slug: 'status-matrix',
    path: '/status-matrix',
    title: 'Status Matrix',
    aliases: ['status'],
  },
  {
    tabId: 'tabUnitEconomics',
    slug: 'unit-economics',
    path: '/unit-economics',
    title: 'Unit Economics',
  },
  {
    tabId: 'tabCustomerRisk',
    slug: 'customer-risk',
    path: '/customer-risk',
    title: 'Customer Risk Profiles',
  },
  {
    tabId: 'tabSettings',
    slug: 'settings',
    path: '/settings',
    title: 'Settings & Theme Customizer',
  },
] as const;

const TAB_TO_META = new Map<string, ViewRouteMeta>(
  VIEW_ROUTES.map((route) => [route.tabId, route])
);

const SLUG_TO_TAB = new Map<string, string>();
for (const route of VIEW_ROUTES) {
  SLUG_TO_TAB.set(route.slug.toLowerCase(), route.tabId);
  if (route.aliases) {
    for (const alias of route.aliases) {
      SLUG_TO_TAB.set(alias.toLowerCase(), route.tabId);
    }
  }
}

export function isValidTabId(tabId: string | null | undefined): tabId is string {
  return Boolean(tabId && TAB_TO_META.has(tabId));
}

export function normalizeTabId(tabId: string | null | undefined, fallback: string = DEFAULT_TAB_ID): string {
  if (!tabId) return fallback;
  if (TAB_TO_META.has(tabId)) return tabId;
  const fromSlug = slugToTabId(tabId);
  return fromSlug || fallback;
}

export function tabIdToSlugPath(tabId: string): string {
  const meta = TAB_TO_META.get(tabId);
  return meta ? meta.path : '/overview';
}

export function slugToTabId(slug: string | string[] | null | undefined): string | null {
  if (!slug) return null;
  const raw = Array.isArray(slug) ? slug.join('/') : slug;
  const cleaned = raw.trim().replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!cleaned) return null;
  return SLUG_TO_TAB.get(cleaned) ?? null;
}

export function getRouteMetaForTab(tabId: string): ViewRouteMeta {
  return TAB_TO_META.get(tabId) || VIEW_ROUTES[0];
}

export interface ViewFilterQueryState {
  scope?: string;
  from?: string;
  to?: string;
  label?: string;
  status?: string;
  territory?: string;
}

const ALLOWED_DATE_SCOPES = new Set([
  'today',
  'yesterday',
  '7d',
  '30d',
  '90d',
  'thisMonth',
  'lastMonth',
  'all',
  'custom',
]);

export function parseViewFiltersFromSearch(search: string): ViewFilterQueryState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const out: ViewFilterQueryState = {};

  const scope = params.get('scope')?.trim();
  if (scope && ALLOWED_DATE_SCOPES.has(scope)) {
    out.scope = scope;
    if (scope === 'custom') {
      const from = params.get('from')?.trim();
      const to = params.get('to')?.trim();
      const label = params.get('label')?.trim();
      if (from) out.from = from;
      if (to) out.to = to;
      if (label) out.label = label;
    }
  }

  const status = params.get('status')?.trim();
  if (status) out.status = status;

  const territory = params.get('territory')?.trim();
  if (territory) out.territory = territory;

  return out;
}

export function buildViewSearchQuery(filters: {
  tabId: string;
  dateScope: string;
  customFrom?: string;
  customTo?: string;
  customLabel?: string;
  ledgerStatusFilter?: string;
  ledgerTerritoryFilter?: string;
}): string {
  const params = new URLSearchParams();
  if (filters.dateScope && filters.dateScope !== '30d') {
    params.set('scope', filters.dateScope);
    if (filters.dateScope === 'custom') {
      if (filters.customFrom) params.set('from', filters.customFrom);
      if (filters.customTo) params.set('to', filters.customTo);
      if (filters.customLabel) params.set('label', filters.customLabel);
    }
  }
  if (filters.tabId === 'tabOrders') {
    if (filters.ledgerStatusFilter && filters.ledgerStatusFilter !== 'ALL') {
      params.set('status', filters.ledgerStatusFilter);
    }
    if (filters.ledgerTerritoryFilter && filters.ledgerTerritoryFilter !== 'ALL') {
      params.set('territory', filters.ledgerTerritoryFilter);
    }
  }
  const str = params.toString();
  return str ? `?${str}` : '';
}

