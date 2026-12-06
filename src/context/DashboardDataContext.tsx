'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { ReconciliationResult } from '@/lib/reconciliationEngine';
import { loadSavedThemeSettings, saveThemeSettings, applyThemeToDocument, BackgroundStyleId } from '@/lib/themeManager';
import { loadAppSettings } from '@/lib/settingsStore';
import {
  DateScope,
  filterOrdersByDateScope,
  CustomDateRange,
  DateScopeBoundaries,
  getDateScopeBoundaries,
} from '@/lib/dateFilter';
import type { DateFilterResult } from '@/lib/dateFilter';
import { RawOrderRow, AgenticActionProposal, DatasetSnapshot } from '@/types';
import {
  getCookie,
  setCookie,
  DEEN_COOKIE_KEYS,
  getOrCreateSessionId,
} from '@/lib/cookieManager';
import {
  setCacheItem,
  removeCacheItem,
  DEEN_CACHE_KEYS,
} from '@/lib/cacheManager';
import { DataProvenanceInfo } from '@/lib/dataAudit';
import { getClientAuthHeaders } from '@/lib/auth/clientAuth';
import { useAuth } from '@/context/AuthContext';
import { sampleDatasetSnapshot } from '@/lib/orderSampling';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import type { SyncEvent } from '@/lib/sync/eventLog';
import { dispatchSyncNotification } from '@/lib/syncNotificationBus';
import {
  upsertOrderRows,
  upsertGenericRows,
  saveOrdersToPartitions,
  loadPartitionsForDateRange,
} from '@/lib/sync/partitionStore';
import {
  DEFAULT_TAB_ID,
  slugToTabId,
  tabIdToSlugPath,
  normalizeTabId,
  getRouteMetaForTab,
  parseViewFiltersFromSearch,
  buildViewSearchQuery,
} from '@/lib/viewRoutes';

export type DataSourceMode = 'UPLOAD' | 'API';

export interface CelebrationModalState {
  isOpen: boolean;
  title: string;
  message: string;
  metrics: Array<{ label: string; value: string | number }>;
  nextActions: Array<{
    label: string;
    onClick: () => void;
    icon?: 'download' | 'view' | 'sheet' | 'arrow';
  }>;
}

export interface DashboardDataContextValue {
  isDashboardRoute: boolean;
  activeTab: string;
  handleSelectTab: (target: string, options?: { statusFilter?: string; territoryFilter?: string; scrollToTabs?: boolean }) => void;
  handleKpiCardClick: (target: string, statusFilter?: string, territoryFilter?: string) => void;
  ledgerStatusFilter: string;
  setLedgerStatusFilter: React.Dispatch<React.SetStateAction<string>>;
  ledgerTerritoryFilter: string;
  setLedgerTerritoryFilter: React.Dispatch<React.SetStateAction<string>>;
  orderFiles: File[];
  setOrderFiles: React.Dispatch<React.SetStateAction<File[]>>;
  pathaoDeliveryFile: File | null;
  setPathaoDeliveryFile: React.Dispatch<React.SetStateAction<File | null>>;
  returnFile: File | null;
  setReturnFile: React.Dispatch<React.SetStateAction<File | null>>;
  partialFile: File | null;
  setPartialFile: React.Dispatch<React.SetStateAction<File | null>>;
  exchangeFile: File | null;
  setExchangeFile: React.Dispatch<React.SetStateAction<File | null>>;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSessionRecoveryOpen: boolean;
  setIsSessionRecoveryOpen: React.Dispatch<React.SetStateAction<boolean>>;
  celebrationModalData: CelebrationModalState;
  setCelebrationModalData: React.Dispatch<React.SetStateAction<CelebrationModalState>>;
  dateScope: DateScope;
  customDateRange: CustomDateRange | undefined;
  dateFilterResult: DateFilterResult;
  handleDateScopeChange: (range: DateScope, customRange?: CustomDateRange) => Promise<void>;
  isWeekComparisonOpen: boolean;
  setIsWeekComparisonOpen: React.Dispatch<React.SetStateAction<boolean>>;
  comparisonMode: 'week' | 'month';
  setComparisonMode: React.Dispatch<React.SetStateAction<'week' | 'month'>>;
  rawOrders: RawOrderRow[];
  setRawOrders: React.Dispatch<React.SetStateAction<RawOrderRow[]>>;
  rawPathaoDelivery: RawOrderRow[];
  setRawPathaoDelivery: React.Dispatch<React.SetStateAction<RawOrderRow[]>>;
  rawReturns: RawOrderRow[];
  setRawReturns: React.Dispatch<React.SetStateAction<RawOrderRow[]>>;
  rawPartials: RawOrderRow[];
  setRawPartials: React.Dispatch<React.SetStateAction<RawOrderRow[]>>;
  rawExchanges: RawOrderRow[];
  setRawExchanges: React.Dispatch<React.SetStateAction<RawOrderRow[]>>;
  excludeAugust: boolean;
  handleToggleExcludeAugust: (val: boolean) => void;
  excludePOS: boolean;
  handleToggleExcludePOS: (val: boolean) => void;
  dataSourceMode: DataSourceMode;
  uploadedDataset: DatasetSnapshot | null;
  cloudApiDataset: DatasetSnapshot | null;
  dataSourceName: string;
  dataProvenance: DataProvenanceInfo | null;
  isProcessing: boolean;
  setIsProcessing: React.Dispatch<React.SetStateAction<boolean>>;
  initialLoading: boolean;
  statusMessage: string | null;
  setStatusMessage: React.Dispatch<React.SetStateAction<string | null>>;
  result: ReconciliationResult | null;
  isCopilotOpen: boolean;
  setIsCopilotOpen: React.Dispatch<React.SetStateAction<boolean>>;
  copilotInitialQuery: string;
  setCopilotInitialQuery: React.Dispatch<React.SetStateAction<string>>;
  handleOpenCopilot: (initialQuery?: string) => void;
  isCommandPaletteOpen: boolean;
  setIsCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isNotificationCenterOpen: boolean;
  setIsNotificationCenterOpen: React.Dispatch<React.SetStateAction<boolean>>;
  notificationCount: number;
  setNotificationCount: React.Dispatch<React.SetStateAction<number>>;
  isDarkMode: boolean;
  handleToggleTheme: () => void;
  isSidebarCollapsed: boolean;
  handleToggleSidebarCollapse: () => void;
  insideDeliveryFee: number;
  setInsideDeliveryFee: React.Dispatch<React.SetStateAction<number>>;
  outsideDeliveryFee: number;
  setOutsideDeliveryFee: React.Dispatch<React.SetStateAction<number>>;
  packagingCost: number;
  setPackagingCost: React.Dispatch<React.SetStateAction<number>>;
  cogsPercent: number;
  setCogsPercent: React.Dispatch<React.SetStateAction<number>>;
  exactTolerance: number;
  setExactTolerance: React.Dispatch<React.SetStateAction<number>>;
  metaAdCost: number;
  setMetaAdCost: React.Dispatch<React.SetStateAction<number>>;
  computeReconciliation: (
    orders: RawOrderRow[],
    returns: RawOrderRow[],
    partials: RawOrderRow[],
    augustFilter: boolean,
    posFilter: boolean,
    exchanges?: RawOrderRow[],
    pathaoDelivery?: RawOrderRow[],
    customInsideFee?: number,
    customOutsideFee?: number,
    customPackagingCost?: number,
    customCogsPercent?: number,
    customExactTolerance?: number,
    customMetaAdCost?: number
  ) => Promise<void>;
  handleResetBaseline: () => void;
  handleProcessUploadedFiles: (customFiles?: {
    orders?: File[];
    returns?: File | null;
    partials?: File | null;
    exchanges?: File | null;
    pathaoDelivery?: File | null;
  }) => Promise<void>;
  handleLiveSyncData: (
    type: 'orders' | 'returns',
    rows: RawOrderRow[],
    provenance?: DataProvenanceInfo,
    targetScope?: DateScope,
    targetCustomRange?: CustomDateRange | null
  ) => void;
  handleSyncWooCommerceForScope: (boundaries: DateScopeBoundaries) => Promise<void>;
  handleRefreshLiveData: () => Promise<void>;
  handleLoadFullDataset: (dataset: DatasetSnapshot, provenance?: DataProvenanceInfo) => void;
  handleSwitchDataSource: (mode: DataSourceMode) => void;
  handleApplyAgenticAction: (proposal: AgenticActionProposal) => void;
  handleClearAiTags: () => void;
  handleExport: () => Promise<void>;
  handleExportMonthlyNetSales: () => Promise<void>;
  realtimeSync: ReturnType<typeof useRealtimeSync>;
}

const DashboardDataContext = createContext<DashboardDataContextValue | undefined>(undefined);

export function DashboardDataProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const { user } = useAuth();
  const sampleRatio = user?.sampleRate;

  const routeResolvedTab = useMemo(() => {
    if (pathname === '/') return null;
    return slugToTabId(pathname);
  }, [pathname]);

  const isDashboardRoute = pathname === '/' || routeResolvedTab !== null;

  const [activeTab, setActiveTab] = useState<string>(() => routeResolvedTab || DEFAULT_TAB_ID);
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState('ALL');
  const [ledgerTerritoryFilter, setLedgerTerritoryFilter] = useState('ALL');
  const [orderFiles, setOrderFiles] = useState<File[]>([]);
  const [pathaoDeliveryFile, setPathaoDeliveryFile] = useState<File | null>(null);
  const [returnFile, setReturnFile] = useState<File | null>(null);
  const [partialFile, setPartialFile] = useState<File | null>(null);
  const [exchangeFile, setExchangeFile] = useState<File | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSessionRecoveryOpen, setIsSessionRecoveryOpen] = useState(false);
  const [celebrationModalData, setCelebrationModalData] = useState<CelebrationModalState>({
    isOpen: false,
    title: '',
    message: '',
    metrics: [],
    nextActions: [],
  });

  const [dateScope, setDateScope] = useState<DateScope>('30d');
  const [customDateRange, setCustomDateRange] = useState<CustomDateRange | undefined>(undefined);
  const [isWeekComparisonOpen, setIsWeekComparisonOpen] = useState(false);
  const [comparisonMode, setComparisonMode] = useState<'week' | 'month'>('week');

  const [rawOrders, setRawOrders] = useState<RawOrderRow[]>([]);
  const [rawPathaoDelivery, setRawPathaoDelivery] = useState<RawOrderRow[]>([]);
  const [rawReturns, setRawReturns] = useState<RawOrderRow[]>([]);
  const [rawPartials, setRawPartials] = useState<RawOrderRow[]>([]);
  const [rawExchanges, setRawExchanges] = useState<RawOrderRow[]>([]);

  const [excludeAugust, setExcludeAugust] = useState(true);
  const [excludePOS, setExcludePOS] = useState(true);

  const dateFilterResult = useMemo(() => {
    return filterOrdersByDateScope(rawOrders, dateScope, customDateRange);
  }, [rawOrders, dateScope, customDateRange]);

  const [dataSourceMode, setDataSourceMode] = useState<DataSourceMode>('UPLOAD');
  const [uploadedDataset, setUploadedDataset] = useState<DatasetSnapshot | null>(null);
  const [cloudApiDataset, setCloudApiDataset] = useState<DatasetSnapshot | null>(null);
  const [dataSourceName, setDataSourceName] = useState<string>('📁 Verified Master Ledger');
  const [dataProvenance, setDataProvenance] = useState<DataProvenanceInfo | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [result, setResult] = useState<ReconciliationResult | null>(null);
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [copilotInitialQuery, setCopilotInitialQuery] = useState<string>('');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const [insideDeliveryFee, setInsideDeliveryFee] = useState<number>(50);
  const [outsideDeliveryFee, setOutsideDeliveryFee] = useState<number>(90);
  const [packagingCost, setPackagingCost] = useState<number>(25);
  const [cogsPercent, setCogsPercent] = useState<number>(42);
  const [exactTolerance, setExactTolerance] = useState<number>(2);
  const [metaAdCost, setMetaAdCost] = useState<number>(150000);

  const applySampling = useCallback(
    <T extends DatasetSnapshot>(ds: T): T => {
      if (sampleRatio && sampleRatio < 1 && ds && ds.orders) {
        return sampleDatasetSnapshot(ds, sampleRatio) as T;
      }
      return ds;
    },
    [sampleRatio]
  );

  // Sync active tab when navigating directly to a URL slug (including browser back/forward)
  useEffect(() => {
    if (routeResolvedTab) {
      setActiveTab(routeResolvedTab);
      setCookie(DEEN_COOKIE_KEYS.ACTIVE_TAB, routeResolvedTab, { days: 30 });
    }
  }, [routeResolvedTab]);

  // Keep document title synchronized with the active route slug
  useEffect(() => {
    if (!isDashboardRoute || typeof document === 'undefined') return;
    const meta = getRouteMetaForTab(activeTab);
    document.title = `${meta.title} | DEEN Commerce`;
  }, [activeTab, isDashboardRoute]);

  const handleSelectTab = useCallback(
    (
      target: string,
      options?: { statusFilter?: string; territoryFilter?: string; scrollToTabs?: boolean }
    ) => {
      const normalized = normalizeTabId(target);
      const nextStatus = options?.statusFilter !== undefined ? options.statusFilter : ledgerStatusFilter;
      const nextTerritory =
        options?.territoryFilter !== undefined ? options.territoryFilter : ledgerTerritoryFilter;
      if (options?.statusFilter !== undefined) {
        setLedgerStatusFilter(options.statusFilter);
      }
      if (options?.territoryFilter !== undefined) {
        setLedgerTerritoryFilter(options.territoryFilter);
      }
      setActiveTab(normalized);
      setCookie(DEEN_COOKIE_KEYS.ACTIVE_TAB, normalized, { days: 30 });

      const targetPath = tabIdToSlugPath(normalized);
      const queryStr = buildViewSearchQuery({
        tabId: normalized,
        dateScope,
        customFrom: customDateRange?.startDate,
        customTo: customDateRange?.endDate,
        customLabel: customDateRange?.label,
        ledgerStatusFilter: nextStatus,
        ledgerTerritoryFilter: nextTerritory,
      });
      const fullTargetUrl = `${targetPath}${queryStr}`;
      if (pathname !== targetPath) {
        router.push(fullTargetUrl);
      } else if (typeof window !== 'undefined' && window.location.search !== queryStr) {
        window.history.replaceState(null, '', fullTargetUrl);
      }

      if (options?.scrollToTabs && typeof document !== 'undefined') {
        setTimeout(() => {
          const tabEl = document.getElementById('mainTabSection');
          if (tabEl) {
            tabEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 40);
      }
    },
    [pathname, router, dateScope, customDateRange, ledgerStatusFilter, ledgerTerritoryFilter]
  );

  const handleKpiCardClick = useCallback(
    (target: string, statusFilter?: string, territoryFilter?: string) => {
      handleSelectTab(target, {
        statusFilter: statusFilter || 'ALL',
        territoryFilter: territoryFilter || 'ALL',
        scrollToTabs: true,
      });
    },
    [handleSelectTab]
  );

  const handleToggleExcludeAugust = useCallback((val: boolean) => {
    setExcludeAugust(val);
    setCookie(DEEN_COOKIE_KEYS.EXCLUDE_AUGUST, String(val), { days: 30 });
  }, []);

  const handleToggleExcludePOS = useCallback((val: boolean) => {
    setExcludePOS(val);
    setCookie(DEEN_COOKIE_KEYS.EXCLUDE_POS, String(val), { days: 30 });
  }, []);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = setTimeout(() => {
      setStatusMessage(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [statusMessage]);

  const handleOpenCopilot = useCallback((initialQuery?: string) => {
    if (initialQuery) {
      setCopilotInitialQuery(initialQuery);
    }
    setIsCopilotOpen(true);
  }, []);

  const handleRealtimeEvent = useCallback((event: SyncEvent) => {
    dispatchSyncNotification({
      type: event.source === 'woocommerce' ? 'orders_synced' : 'courier_updated',
      title: event.summary,
      description: `Live event from ${event.source === 'woocommerce' ? 'WooCommerce' : 'Pathao'}`,
      targetTab: 'tabLiveOps',
      targetOrderId: event.orderId,
    });
  }, []);

  const realtimeSync = useRealtimeSync({
    enabled: isDashboardRoute,
    onEvent: handleRealtimeEvent,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedCollapsed = localStorage.getItem('deen_sidebar_collapsed');
      if (savedCollapsed !== null) {
        setIsSidebarCollapsed(savedCollapsed === 'true');
      }
    } catch {}

    const savedTheme = loadSavedThemeSettings();
    const isDark =
      document.documentElement.classList.contains('dark') ||
      document.body.classList.contains('dark-canvas') ||
      savedTheme.backgroundId === 'dark-canvas' ||
      Boolean(savedTheme.darkModeCanvas);
    setIsDarkMode(isDark);

    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ isDark?: boolean }>;
      if (ce.detail?.isDark !== undefined) {
        setIsDarkMode(ce.detail.isDark);
      }
    };
    window.addEventListener('deen-theme-changed', handler);
    return () => window.removeEventListener('deen-theme-changed', handler);
  }, []);

  const handleToggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('deen_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    const nextMode = !isDarkMode;
    setIsDarkMode(nextMode);
    if (typeof window !== 'undefined') {
      const saved = loadSavedThemeSettings();
      const updated = {
        ...saved,
        backgroundId: (nextMode ? 'dark-canvas' : 'super-white') as BackgroundStyleId,
        darkModeCanvas: nextMode,
      };
      saveThemeSettings(updated);
      if (nextMode) {
        document.documentElement.classList.add('dark');
        document.body.classList.add('dark-canvas');
      } else {
        document.documentElement.classList.remove('dark');
        document.body.classList.remove('dark-canvas');
      }
      window.dispatchEvent(new CustomEvent('deen-theme-changed', { detail: { isDark: nextMode } }));
    }
  }, [isDarkMode]);

  const computeReconciliation = useCallback(
    async (
      orders: RawOrderRow[],
      returns: RawOrderRow[],
      partials: RawOrderRow[],
      augustFilter: boolean,
      posFilter: boolean,
      exchanges: RawOrderRow[] = [],
      pathaoDelivery: RawOrderRow[] = [],
      customInsideFee?: number,
      customOutsideFee?: number,
      customPackagingCost?: number,
      customCogsPercent?: number,
      customExactTolerance?: number,
      customMetaAdCost?: number
    ) => {
      const [{ ensureClientCogsLoaded }, { runReconciliationAsync }] = await Promise.all([
        import('@/lib/cogsStore'),
        import('@/lib/runReconciliationAsync'),
      ]);
      await ensureClientCogsLoaded().catch(() => null);
      const config = {
        excludeAugust: augustFilter,
        excludePOS: posFilter,
        insideDeliveryFee: customInsideFee !== undefined ? customInsideFee : insideDeliveryFee,
        outsideDeliveryFee: customOutsideFee !== undefined ? customOutsideFee : outsideDeliveryFee,
        packagingCost: customPackagingCost !== undefined ? customPackagingCost : packagingCost,
        cogsPercent: customCogsPercent !== undefined ? customCogsPercent : cogsPercent,
        exactTolerance: customExactTolerance !== undefined ? customExactTolerance : exactTolerance,
        metaAdCost: customMetaAdCost !== undefined ? customMetaAdCost : metaAdCost,
      };
      if (!orders.length) {
        if (rawOrders.length > 0) {
          try {
            const { result: res, stale } = await runReconciliationAsync(
              [],
              returns,
              partials,
              config,
              exchanges,
              pathaoDelivery
            );
            if (!stale) setResult(res);
          } catch {}
        }
        return;
      }
      try {
        const { result: res, stale } = await runReconciliationAsync(
          orders,
          returns,
          partials,
          config,
          exchanges,
          pathaoDelivery
        );
        if (!stale) setResult(res);
      } catch (err: unknown) {
        console.error('Reconciliation execution error:', err);
        const errMsg = err instanceof Error ? err.message : String(err);
        setStatusMessage(`Engine error: ${errMsg}`);
      }
    },
    [rawOrders.length, insideDeliveryFee, outsideDeliveryFee, packagingCost, cogsPercent, exactTolerance, metaAdCost]
  );

  const loadPreloadedBaselineData = useCallback(
    async (forceBypassCache = false) => {
      const { runBaselineDatasetLoad } = await import('@/lib/clientBaselineLoader');
      return runBaselineDatasetLoad({
        forceBypassCache,
        dateScope,
        customDateRange,
        excludeAugust,
        excludePOS,
        applySampling,
        setUploadedDataset,
        setDataSourceMode,
        setRawOrders,
        setRawPathaoDelivery,
        setRawReturns,
        setRawPartials,
        setRawExchanges,
        setDataSourceName,
        setDataProvenance,
        setStatusMessage,
        setIsProcessing,
        setInitialLoading,
        computeReconciliation,
      });
    },
    [excludeAugust, excludePOS, computeReconciliation, dateScope, customDateRange, applySampling]
  );

  const handleResetBaseline = useCallback(() => {
    removeCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET);
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('deen_dataset_etag');
      } catch {}
    }
    setDateScope('30d');
    setCustomDateRange(undefined);
    setCookie(DEEN_COOKIE_KEYS.DATE_SCOPE, '30d', { days: 30 });
    loadPreloadedBaselineData(true);
  }, [loadPreloadedBaselineData]);

  const handleDateScopeChange = useCallback(
    async (range: DateScope, customRange?: CustomDateRange) => {
      setDateScope(range);
      if (customRange) {
        setCustomDateRange(customRange);
      } else if (range !== 'custom') {
        setCustomDateRange(undefined);
      }
      setCookie(DEEN_COOKIE_KEYS.DATE_SCOPE, range, { days: 30 });

      let currentOrders = rawOrders;
      let filtered = filterOrdersByDateScope(currentOrders, range, customRange);

      if (filtered.matchedOrders === 0) {
        const boundaries = getDateScopeBoundaries(range, customRange);
        if (boundaries.startDate && boundaries.endDate) {
          try {
            const partitionRes = await loadPartitionsForDateRange(boundaries.startDate, boundaries.endDate);
            if (partitionRes && partitionRes.rows && partitionRes.rows.length > 0) {
              const upsertResult = upsertOrderRows(currentOrders, partitionRes.rows);
              currentOrders = upsertResult.merged;
              setRawOrders(currentOrders);
              filtered = filterOrdersByDateScope(currentOrders, range, customRange);
              setStatusMessage(
                `⚡ Instant 0ms Load: Restored ${partitionRes.rows.length.toLocaleString()} orders from local partition store (${partitionRes.matchedMonths.join(', ')}).`
              );
            }
          } catch (err) {
            console.warn('[PartitionStore] Failed to probe partition store:', err);
          }
        }
      }

      computeReconciliation(
        filtered.filteredOrders,
        rawReturns,
        rawPartials,
        excludeAugust,
        excludePOS,
        rawExchanges,
        rawPathaoDelivery
      );

      if (filtered.matchedOrders > 0) {
        setStatusMessage(
          `Date filter active: ${filtered.label}${filtered.subLabel ? ` (${filtered.subLabel})` : ''} — ${filtered.matchedOrders.toLocaleString()} orders reconciled.`
        );
      } else {
        setStatusMessage(`No orders found in active dataset for ${filtered.label}. Use "Sync WooCommerce" to fetch this period.`);
      }
    },
    [rawOrders, rawReturns, rawPartials, excludeAugust, excludePOS, rawExchanges, rawPathaoDelivery, computeReconciliation]
  );

  // Reactive Executive Sampling
  useEffect(() => {
    if (sampleRatio && sampleRatio < 1 && rawOrders.length > 0) {
      const snapshot: DatasetSnapshot = {
        orders: rawOrders,
        pathaoDelivery: rawPathaoDelivery,
        returns: rawReturns,
        partials: rawPartials,
        exchanges: rawExchanges,
        sourceName: dataSourceName,
      };
      const sampled = sampleDatasetSnapshot(snapshot, sampleRatio);
      if (sampled.orders.length !== rawOrders.length) {
        setRawOrders(sampled.orders);
        setRawPathaoDelivery(sampled.pathaoDelivery);
        setRawReturns(sampled.returns);
        setRawPartials(sampled.partials);
        setRawExchanges(sampled.exchanges);
        const filtered = filterOrdersByDateScope(sampled.orders, dateScope, customDateRange);
        computeReconciliation(
          filtered.filteredOrders,
          sampled.returns,
          sampled.partials,
          excludeAugust,
          excludePOS,
          sampled.exchanges,
          sampled.pathaoDelivery
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleRatio, rawOrders.length, dateScope, customDateRange, excludeAugust, excludePOS, computeReconciliation, dataSourceName, rawPathaoDelivery, rawReturns, rawPartials, rawExchanges]);

  // Initial mount: hydrate session, preferences, initial route tab, and baseline dataset once
  const hasInitialMountedRef = useRef(false);
  useEffect(() => {
    if (!isDashboardRoute || hasInitialMountedRef.current) return;
    hasInitialMountedRef.current = true;

    const safetyTimer = setTimeout(() => {
      setInitialLoading(false);
    }, 2500);

    getOrCreateSessionId();
    setCookie(DEEN_COOKIE_KEYS.LAST_VISIT, new Date().toISOString(), { days: 90 });

    if (pathname === '/' && typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const urlTab = urlParams.get('tab');
      const savedTab = urlTab || getCookie(DEEN_COOKIE_KEYS.ACTIVE_TAB);
      if (savedTab) {
        const normalized = normalizeTabId(savedTab);
        setActiveTab(normalized);
        if (urlTab) {
          router.replace(tabIdToSlugPath(normalized));
        }
      }
    }

    if (typeof window !== 'undefined') {
      const urlFilters = parseViewFiltersFromSearch(window.location.search);
      if (urlFilters.status) setLedgerStatusFilter(urlFilters.status);
      if (urlFilters.territory) setLedgerTerritoryFilter(urlFilters.territory);
      if (urlFilters.scope) {
        setDateScope(urlFilters.scope as DateScope);
        setCookie(DEEN_COOKIE_KEYS.DATE_SCOPE, urlFilters.scope, { days: 30 });
        if (urlFilters.scope === 'custom' && urlFilters.from && urlFilters.to) {
          setCustomDateRange({
            startDate: urlFilters.from,
            endDate: urlFilters.to,
            label: urlFilters.label || `${urlFilters.from} → ${urlFilters.to}`,
          });
        }
      } else {
        const savedScope = getCookie(DEEN_COOKIE_KEYS.DATE_SCOPE) as DateScope | null;
        if (savedScope) {
          setDateScope(savedScope);
        } else {
          setDateScope('30d');
          setCookie(DEEN_COOKIE_KEYS.DATE_SCOPE, '30d', { days: 30 });
        }
      }
    }

    const savedExcludeAug = getCookie(DEEN_COOKIE_KEYS.EXCLUDE_AUGUST);
    if (savedExcludeAug !== null) setExcludeAugust(savedExcludeAug === 'true');

    const savedExcludePos = getCookie(DEEN_COOKIE_KEYS.EXCLUDE_POS);
    if (savedExcludePos !== null) setExcludePOS(savedExcludePos === 'true');

    const savedSourceMode = getCookie(DEEN_COOKIE_KEYS.SOURCE_MODE) as DataSourceMode | null;
    if (savedSourceMode) setDataSourceMode(savedSourceMode);

    const savedTheme = loadSavedThemeSettings();
    applyThemeToDocument(savedTheme);

    const savedSettings = loadAppSettings();
    if (savedSettings) {
      if (savedSettings.insideDeliveryFee !== undefined) setInsideDeliveryFee(savedSettings.insideDeliveryFee);
      if (savedSettings.outsideDeliveryFee !== undefined) setOutsideDeliveryFee(savedSettings.outsideDeliveryFee);
      if (savedSettings.packagingCost !== undefined) setPackagingCost(savedSettings.packagingCost);
      if (savedSettings.cogsPercent !== undefined) setCogsPercent(savedSettings.cogsPercent);
      if (savedSettings.exactTolerance !== undefined) setExactTolerance(savedSettings.exactTolerance);
      if (savedSettings.metaAdCost !== undefined) setMetaAdCost(savedSettings.metaAdCost);
    }

    loadPreloadedBaselineData();

    return () => clearTimeout(safetyTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDashboardRoute, pathname]);

  // Sync filter query params (?scope=, ?status=, ?territory=) into browser URL without reloading
  useEffect(() => {
    if (!isDashboardRoute || !hasInitialMountedRef.current || typeof window === 'undefined') return;
    if (pathname === '/') return;
    const nextSearch = buildViewSearchQuery({
      tabId: activeTab,
      dateScope,
      customFrom: customDateRange?.startDate,
      customTo: customDateRange?.endDate,
      customLabel: customDateRange?.label,
      ledgerStatusFilter,
      ledgerTerritoryFilter,
    });
    if (window.location.search !== nextSearch) {
      window.history.replaceState(null, '', `${pathname}${nextSearch}`);
    }
  }, [
    isDashboardRoute,
    pathname,
    activeTab,
    dateScope,
    customDateRange,
    ledgerStatusFilter,
    ledgerTerritoryFilter,
  ]);

  // Re-run computation when raw data, date filter scope, or business rule toggles change
  useEffect(() => {
    if (rawOrders.length > 0) {
      computeReconciliation(
        dateFilterResult.filteredOrders,
        rawReturns,
        rawPartials,
        excludeAugust,
        excludePOS,
        rawExchanges,
        rawPathaoDelivery
      );
    }
  }, [
    dateFilterResult.filteredOrders,
    excludeAugust,
    excludePOS,
    rawReturns,
    rawPartials,
    rawExchanges,
    rawPathaoDelivery,
    computeReconciliation,
    rawOrders.length,
  ]);

  const handleProcessUploadedFiles = useCallback(
    async (customFiles?: {
      orders?: File[];
      returns?: File | null;
      partials?: File | null;
      exchanges?: File | null;
      pathaoDelivery?: File | null;
    }) => {
      const targetOrderFiles = customFiles?.orders ?? orderFiles;
      const targetPathaoDeliveryFile =
        customFiles?.pathaoDelivery !== undefined ? customFiles.pathaoDelivery : pathaoDeliveryFile;
      const targetReturnFile = customFiles?.returns !== undefined ? customFiles.returns : returnFile;
      const targetPartialFile = customFiles?.partials !== undefined ? customFiles.partials : partialFile;
      const targetExchangeFile = customFiles?.exchanges !== undefined ? customFiles.exchanges : exchangeFile;

      if (
        targetOrderFiles.length === 0 &&
        !targetPathaoDeliveryFile &&
        !targetReturnFile &&
        !targetPartialFile &&
        !targetExchangeFile &&
        rawOrders.length === 0
      ) {
        setStatusMessage('Please select or drop files to process.');
        return;
      }

      setIsProcessing(true);
      setStatusMessage('Parsing uploaded Excel / CSV files (Web Worker)...');
      try {
        const [
          { parseSpreadsheetFileAsync },
          { extractFileDateBoundaries },
          {
            extractReturnsFromPathaoDelivery,
            extractPartialsFromPathaoDelivery,
            extractExchangesFromPathaoDelivery,
          },
        ] = await Promise.all([
          import('@/lib/spreadsheetWorkerClient'),
          import('@/lib/spreadsheetIngestion'),
          import('@/lib/reconciliation/parsers'),
        ]);

        let combinedOrders: RawOrderRow[] = [];
        for (const file of targetOrderFiles) {
          const extracted = await parseSpreadsheetFileAsync(file, 'orders');
          combinedOrders = [...combinedOrders, ...extracted];
        }

        const isFreshOrderUpload = combinedOrders.length > 0;

        let parsedPathaoDelivery: RawOrderRow[] = [];
        if (targetPathaoDeliveryFile) {
          parsedPathaoDelivery = await parseSpreadsheetFileAsync(targetPathaoDeliveryFile, 'manifest');
        } else if (!isFreshOrderUpload) {
          parsedPathaoDelivery = rawPathaoDelivery;
        }

        let parsedReturns: RawOrderRow[] = [];
        if (targetReturnFile) {
          parsedReturns = await parseSpreadsheetFileAsync(targetReturnFile, 'manifest');
        } else if (parsedPathaoDelivery.length > 0) {
          parsedReturns = extractReturnsFromPathaoDelivery(parsedPathaoDelivery);
        } else if (!isFreshOrderUpload) {
          parsedReturns = rawReturns;
        }

        let parsedPartials: RawOrderRow[] = [];
        if (targetPartialFile) {
          parsedPartials = await parseSpreadsheetFileAsync(targetPartialFile, 'manifest');
        } else if (parsedPathaoDelivery.length > 0) {
          parsedPartials = extractPartialsFromPathaoDelivery(parsedPathaoDelivery);
        } else if (!isFreshOrderUpload) {
          parsedPartials = rawPartials;
        }

        let parsedExchanges: RawOrderRow[] = [];
        if (targetExchangeFile) {
          parsedExchanges = await parseSpreadsheetFileAsync(targetExchangeFile, 'manifest');
        } else if (parsedPathaoDelivery.length > 0) {
          parsedExchanges = extractExchangesFromPathaoDelivery(parsedPathaoDelivery);
        } else if (!isFreshOrderUpload) {
          parsedExchanges = rawExchanges;
        }

        const ordersToUse = combinedOrders.length > 0 ? combinedOrders : rawOrders;
        const uploadedFileNames = [
          ...targetOrderFiles.map((f) => f.name),
          targetPathaoDeliveryFile?.name,
          targetReturnFile?.name,
          targetPartialFile?.name,
          targetExchangeFile?.name,
        ].filter(Boolean) as string[];

        const fileBoundaries = extractFileDateBoundaries(ordersToUse);
        const sourceLabel =
          uploadedFileNames.length > 0
            ? `📂 ${uploadedFileNames[0]} (${ordersToUse.length.toLocaleString()} rows)`
            : dataSourceName;

        const daysSinceLatest = fileBoundaries.hasDates ? (Date.now() - fileBoundaries.maxMs) / 86400000 : 0;
        const chosenScope: DateScope = !fileBoundaries.hasDates || daysSinceLatest > 30 ? 'all' : '30d';

        const provenanceInfo: DataProvenanceInfo = {
          source: 'disk_spreadsheet',
          environment: 'client_upload',
          isDemoMode: false,
          isPIISanitized: true,
          timestamp: new Date().toISOString(),
          recordCount: ordersToUse.length,
          fileNames: uploadedFileNames,
          dateFrom: fileBoundaries.dateFrom,
          dateTo: fileBoundaries.dateTo,
          dateRangeFormatted: fileBoundaries.formattedRange,
          activeDatasetLabel: uploadedFileNames.length > 0 ? `📂 ${uploadedFileNames[0]}` : 'Offline Spreadsheet',
          durationDays: fileBoundaries.durationDays,
        };

        const uploadedSnapshot: DatasetSnapshot = {
          orders: ordersToUse,
          pathaoDelivery: parsedPathaoDelivery,
          returns: parsedReturns,
          partials: parsedPartials,
          exchanges: parsedExchanges,
          sourceName: sourceLabel,
          fileNames: uploadedFileNames,
          dateFrom: fileBoundaries.dateFrom,
          dateTo: fileBoundaries.dateTo,
          dateRangeFormatted: fileBoundaries.formattedRange,
        };
        setUploadedDataset(uploadedSnapshot);
        setDataSourceMode('UPLOAD');
        setCookie(DEEN_COOKIE_KEYS.SOURCE_MODE, 'UPLOAD', { days: 30 });
        setCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET, uploadedSnapshot, { ttlMs: 7 * 24 * 3600 * 1000, tag: 'dataset' });

        setRawOrders(ordersToUse);
        setRawPathaoDelivery(parsedPathaoDelivery);
        setRawReturns(parsedReturns);
        setRawPartials(parsedPartials);
        setRawExchanges(parsedExchanges);
        setDataSourceName(sourceLabel);
        setDataProvenance(provenanceInfo);

        setDateScope(chosenScope);
        setCustomDateRange(undefined);
        setCookie(DEEN_COOKIE_KEYS.DATE_SCOPE, chosenScope, { days: 30 });

        const filtered = filterOrdersByDateScope(ordersToUse, chosenScope, undefined);
        computeReconciliation(
          filtered.filteredOrders,
          parsedReturns,
          parsedPartials,
          excludeAugust,
          excludePOS,
          parsedExchanges,
          parsedPathaoDelivery
        );
        const pathaoInfo = parsedPathaoDelivery.length > 0 ? `, ${parsedPathaoDelivery.length.toLocaleString()} Pathao records` : '';
        setStatusMessage(
          `📂 Offline Dataset Active: Rendering ${filtered.matchedOrders.toLocaleString()} / ${ordersToUse.length.toLocaleString()} orders [${fileBoundaries.formattedRange}]${pathaoInfo}.`
        );
      } catch (err: unknown) {
        console.error('File reading failed:', err);
        const errMsg = err instanceof Error ? err.message : String(err);
        setStatusMessage(`Upload parsing error: ${errMsg}`);
      } finally {
        setIsProcessing(false);
      }
    },
    [
      orderFiles,
      pathaoDeliveryFile,
      returnFile,
      partialFile,
      exchangeFile,
      rawOrders,
      rawPathaoDelivery,
      rawReturns,
      rawPartials,
      rawExchanges,
      dataSourceName,
      computeReconciliation,
      excludeAugust,
      excludePOS,
    ]
  );

  const handleLiveSyncData = useCallback(
    (
      type: 'orders' | 'returns',
      rows: RawOrderRow[],
      provenance?: DataProvenanceInfo,
      targetScope?: DateScope,
      targetCustomRange?: CustomDateRange | null
    ) => {
      setDataSourceMode('API');
      setCookie(DEEN_COOKIE_KEYS.SOURCE_MODE, 'API', { days: 30 });
      if (provenance) {
        setDataProvenance(provenance);
      }
      const activeDateScope = targetScope || dateScope;
      const activeCustomRange = targetCustomRange !== undefined ? targetCustomRange : customDateRange;
      if (targetScope && targetScope !== dateScope) {
        setDateScope(targetScope);
      }
      if (targetCustomRange !== undefined && targetCustomRange !== customDateRange) {
        setCustomDateRange(targetCustomRange || undefined);
      }
      let updatedOrders = rawOrders;
      let updatedReturns = rawReturns;
      let upsertDetails = '';

      if (type === 'orders') {
        const upsertResult = upsertOrderRows(rawOrders, rows);
        updatedOrders = upsertResult.merged;
        upsertDetails = ` (+${upsertResult.addedCount} new, ${upsertResult.updatedCount} updated)`;
        saveOrdersToPartitions(rows).catch((err) => {
          console.warn('[PartitionStore] Background partition save failed:', err);
        });
      } else {
        updatedReturns = upsertGenericRows(rawReturns, rows);
        upsertDetails = ` (${rows.length} updated)`;
      }

      const updatedDelivery = cloudApiDataset?.pathaoDelivery || rawPathaoDelivery;
      const updatedPartials = cloudApiDataset?.partials || rawPartials;
      const updatedExchanges = cloudApiDataset?.exchanges || rawExchanges;
      const sourceLabel = `☁️ Live Cloud (${updatedOrders.length.toLocaleString()} orders total)`;

      const snapshot: DatasetSnapshot = {
        orders: updatedOrders,
        pathaoDelivery: updatedDelivery,
        returns: updatedReturns,
        partials: updatedPartials,
        exchanges: updatedExchanges,
        sourceName: sourceLabel,
      };

      setCloudApiDataset(snapshot);
      setCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET, snapshot, { ttlMs: 24 * 3600 * 1000, tag: 'dataset' });
      if (type === 'orders') {
        setCacheItem(DEEN_CACHE_KEYS.WC_SYNC, rows, { ttlMs: 3600 * 1000, tag: 'api' });
      } else {
        setCacheItem(DEEN_CACHE_KEYS.PATHAO_SYNC, rows, { ttlMs: 3600 * 1000, tag: 'api' });
      }

      setRawOrders(updatedOrders);
      setRawReturns(updatedReturns);
      setDataSourceName(sourceLabel);
      const filtered = filterOrdersByDateScope(updatedOrders, activeDateScope, activeCustomRange || undefined);
      computeReconciliation(
        filtered.filteredOrders,
        updatedReturns,
        updatedPartials,
        excludeAugust,
        excludePOS,
        updatedExchanges,
        updatedDelivery
      );
      setStatusMessage(
        `Live Cloud API Active: reconciled ${filtered.matchedOrders.toLocaleString()} orders (${filtered.label}) from master pool of ${updatedOrders.length.toLocaleString()}${upsertDetails}.`
      );

      dispatchSyncNotification({
        type: type === 'orders' ? 'orders_synced' : 'courier_updated',
        title: type === 'orders' ? 'WooCommerce Orders Synced' : 'Pathao Courier Synced',
        description: `Reconciled ${filtered.matchedOrders.toLocaleString()} orders (${filtered.label}) from master pool of ${updatedOrders.length.toLocaleString()}${upsertDetails}.`,
        targetTab: type === 'orders' ? 'tabOrders' : 'tabCourierMismatch',
      });
    },
    [
      cloudApiDataset,
      rawOrders,
      rawReturns,
      rawPathaoDelivery,
      rawPartials,
      rawExchanges,
      dateScope,
      customDateRange,
      computeReconciliation,
      excludeAugust,
      excludePOS,
    ]
  );

  const handleSyncWooCommerceForScope = useCallback(
    async (boundaries: DateScopeBoundaries) => {
      setIsProcessing(true);
      setStatusMessage(`Connecting to WooCommerce REST API (${boundaries.startDate} to ${boundaries.endDate})...`);
      const targetCustom: CustomDateRange | null =
        boundaries.scope === 'custom'
          ? { startDate: boundaries.startDate, endDate: boundaries.endDate, label: boundaries.label }
          : null;
      setDateScope(boundaries.scope);
      setCustomDateRange(targetCustom || undefined);

      try {
        const res = await fetch('/api/sync/woocommerce', {
          method: 'POST',
          headers: getClientAuthHeaders(),
          body: JSON.stringify({
            after: boundaries.afterIso,
            before: boundaries.beforeIso,
            status: 'any',
            perPage: 100,
            fetchAllPages: true,
            maxPages: 4,
          }),
        });
        const data = await res.json().catch(() => null);
        if (data && data.success && Array.isArray(data.orders) && data.orders.length > 0) {
          handleLiveSyncData('orders', data.orders, data.provenance, boundaries.scope, targetCustom);
          setStatusMessage(`Successfully synced ${data.ordersCount || data.orders.length} WooCommerce orders for ${boundaries.label}.`);
        } else {
          setStatusMessage(data?.message || `WooCommerce returned 0 orders for ${boundaries.label}.`);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Connection failed';
        setStatusMessage(`WooCommerce sync error: ${msg}`);
      } finally {
        setIsProcessing(false);
      }
    },
    [handleLiveSyncData]
  );

  const handleRefreshLiveData = useCallback(async () => {
    setIsProcessing(true);
    setStatusMessage('Syncing live data from WooCommerce & courier pipeline...');
    try {
      const res = await fetch('/api/sync/live-terminal', {
        method: 'POST',
        headers: getClientAuthHeaders(),
        body: JSON.stringify({ limitConsignments: 35, fetchLiveWc: true }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json().catch(() => null);
        if (data && data.success && data.orders && data.orders.length > 0) {
          setRawOrders(data.orders);
          handleLiveSyncData('orders', data.orders, data.provenance);
          setStatusMessage(`Live sync updated: ${data.orders.length.toLocaleString()} active orders.`);
        }
      }
    } catch {
      setStatusMessage('Live sync connection error. Please retry.');
    } finally {
      setIsProcessing(false);
    }
  }, [handleLiveSyncData]);

  const handleLoadFullDataset = useCallback(
    (dataset: DatasetSnapshot, provenance?: DataProvenanceInfo) => {
      setDataSourceMode('API');
      setCookie(DEEN_COOKIE_KEYS.SOURCE_MODE, 'API', { days: 30 });
      if (provenance) {
        setDataProvenance(provenance);
      }
      setCloudApiDataset(dataset);
      setCacheItem(DEEN_CACHE_KEYS.ACTIVE_DATASET, dataset, { ttlMs: 24 * 3600 * 1000, tag: 'dataset' });
      setRawOrders(dataset.orders || []);
      setRawReturns(dataset.returns || []);
      setRawPartials(dataset.partials || []);
      setRawExchanges(dataset.exchanges || []);
      setRawPathaoDelivery(dataset.pathaoDelivery || []);
      const sourceLabel = dataset.sourceName || '⚡ Live Cloud Ledger';
      setDataSourceName(sourceLabel);
      const filtered = filterOrdersByDateScope(dataset.orders || [], dateScope, customDateRange);
      computeReconciliation(
        filtered.filteredOrders,
        dataset.returns || [],
        dataset.partials || [],
        excludeAugust,
        excludePOS,
        dataset.exchanges || [],
        dataset.pathaoDelivery || []
      );
      setStatusMessage(
        `Loaded from ${sourceLabel}: ${filtered.matchedOrders.toLocaleString()} orders (${filtered.label}), ${(dataset.returns || []).length.toLocaleString()} returns.`
      );
    },
    [dateScope, customDateRange, computeReconciliation, excludeAugust, excludePOS]
  );

  const handleSwitchDataSource = useCallback(
    (mode: DataSourceMode) => {
      setDataSourceMode(mode);
      setCookie(DEEN_COOKIE_KEYS.SOURCE_MODE, mode, { days: 30 });
      if (mode === 'UPLOAD') {
        if (uploadedDataset && uploadedDataset.orders.length > 0) {
          setRawOrders(uploadedDataset.orders);
          setRawPathaoDelivery(uploadedDataset.pathaoDelivery);
          setRawReturns(uploadedDataset.returns);
          setRawPartials(uploadedDataset.partials);
          setRawExchanges(uploadedDataset.exchanges);
          setDataSourceName(uploadedDataset.sourceName);
          computeReconciliation(
            uploadedDataset.orders,
            uploadedDataset.returns,
            uploadedDataset.partials,
            excludeAugust,
            excludePOS,
            uploadedDataset.exchanges,
            uploadedDataset.pathaoDelivery
          );
          setStatusMessage(`Switched active view to Uploaded Spreadsheets (${uploadedDataset.orders.length.toLocaleString()} orders).`);
        } else {
          loadPreloadedBaselineData();
        }
      } else if (cloudApiDataset && cloudApiDataset.orders.length > 0) {
        setRawOrders(cloudApiDataset.orders);
        setRawPathaoDelivery(cloudApiDataset.pathaoDelivery);
        setRawReturns(cloudApiDataset.returns);
        setRawPartials(cloudApiDataset.partials);
        setRawExchanges(cloudApiDataset.exchanges);
        setDataSourceName(cloudApiDataset.sourceName);
        computeReconciliation(
          cloudApiDataset.orders,
          cloudApiDataset.returns,
          cloudApiDataset.partials,
          excludeAugust,
          excludePOS,
          cloudApiDataset.exchanges,
          cloudApiDataset.pathaoDelivery
        );
        setStatusMessage(`Switched active view to Live Cloud API (${cloudApiDataset.orders.length.toLocaleString()} orders).`);
      } else {
        setStatusMessage('Live Cloud API data has not been synced yet. Initiating cloud sync...');
        if (typeof document !== 'undefined') {
          const el = document.getElementById('cloudSyncSection');
          el?.scrollIntoView({ behavior: 'smooth' });
        }
      }
    },
    [uploadedDataset, cloudApiDataset, computeReconciliation, excludeAugust, excludePOS, loadPreloadedBaselineData]
  );

  const handleApplyAgenticAction = useCallback(
    (proposal: AgenticActionProposal) => {
      if (!result || !result.reconciledOrders) return;
      void import('@/lib/ai/agenticActions').then(({ applyAgenticAction }) => {
        const updatedOrders = applyAgenticAction(result.reconciledOrders, proposal);
        setResult((prev) =>
          prev
            ? {
                ...prev,
                reconciledOrders: updatedOrders,
              }
            : prev
        );
        if (proposal.type === 'CLEAR_TAGS') {
          setStatusMessage('AI audit tags cleared from all orders in active dataset.');
        } else {
          setStatusMessage(
            `✅ ${proposal.affectedCount} orders tagged as "${proposal.tag}". Updated in Orders Ledger and Excel export.`
          );
        }
      });
    },
    [result]
  );

  const handleClearAiTags = useCallback(() => {
    if (!result || !result.reconciledOrders) return;
    void import('@/lib/ai/agenticActions').then(({ clearAgenticTags }) => {
      const updatedOrders = clearAgenticTags(result.reconciledOrders);
      setResult((prev) =>
        prev
          ? {
              ...prev,
              reconciledOrders: updatedOrders,
            }
          : prev
      );
      setStatusMessage('AI audit tags cleared from all orders in active dataset.');
    });
  }, [result]);

  const handleExport = useCallback(async () => {
    if (!result) {
      setStatusMessage('No reconciled data available to export.');
      return;
    }
    try {
      setStatusMessage('Preparing and downloading DEEN Reconciliation Excel audit workbook (.xlsx)...');
      const { exportReconciledExcel } = await import('@/lib/excelExport');
      exportReconciledExcel(result);
      setTimeout(() => {
        setStatusMessage('Excel reconciliation audit workbook (.xlsx) downloaded successfully.');
      }, 1200);
    } catch (err: unknown) {
      console.error('Reconciliation export error:', err);
      const errMsg = err instanceof Error ? err.message : String(err);
      setStatusMessage(`Excel export failed: ${errMsg || 'Please check console'}`);
    }
  }, [result]);

  const handleExportMonthlyNetSales = useCallback(async () => {
    if (!result) {
      setStatusMessage('No reconciled data available to export.');
      return;
    }
    try {
      setStatusMessage('Generating 7-Sheet Month-End Net Sales Report (.xlsx)...');
      const { exportMonthlyNetSalesExcel } = await import('@/lib/excelExport');
      exportMonthlyNetSalesExcel(result, {
        provenance: dataProvenance || undefined,
      });
      setTimeout(() => {
        setStatusMessage('✅ Month-End Net Sales Report (.xlsx) downloaded successfully.');
      }, 1200);
    } catch (err: unknown) {
      console.error('Monthly Net Sales export error:', err);
      const errMsg = err instanceof Error ? err.message : String(err);
      setStatusMessage(`Monthly export failed: ${errMsg || 'Please check console'}`);
    }
  }, [result, dataProvenance]);

  const value: DashboardDataContextValue = {
    isDashboardRoute,
    activeTab,
    handleSelectTab,
    handleKpiCardClick,
    ledgerStatusFilter,
    setLedgerStatusFilter,
    ledgerTerritoryFilter,
    setLedgerTerritoryFilter,
    orderFiles,
    setOrderFiles,
    pathaoDeliveryFile,
    setPathaoDeliveryFile,
    returnFile,
    setReturnFile,
    partialFile,
    setPartialFile,
    exchangeFile,
    setExchangeFile,
    mobileMenuOpen,
    setMobileMenuOpen,
    isSessionRecoveryOpen,
    setIsSessionRecoveryOpen,
    celebrationModalData,
    setCelebrationModalData,
    dateScope,
    customDateRange,
    dateFilterResult,
    handleDateScopeChange,
    isWeekComparisonOpen,
    setIsWeekComparisonOpen,
    comparisonMode,
    setComparisonMode,
    rawOrders,
    setRawOrders,
    rawPathaoDelivery,
    setRawPathaoDelivery,
    rawReturns,
    setRawReturns,
    rawPartials,
    setRawPartials,
    rawExchanges,
    setRawExchanges,
    excludeAugust,
    handleToggleExcludeAugust,
    excludePOS,
    handleToggleExcludePOS,
    dataSourceMode,
    uploadedDataset,
    cloudApiDataset,
    dataSourceName,
    dataProvenance,
    isProcessing,
    setIsProcessing,
    initialLoading,
    statusMessage,
    setStatusMessage,
    result,
    isCopilotOpen,
    setIsCopilotOpen,
    copilotInitialQuery,
    setCopilotInitialQuery,
    handleOpenCopilot,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    isNotificationCenterOpen,
    setIsNotificationCenterOpen,
    notificationCount,
    setNotificationCount,
    isDarkMode,
    handleToggleTheme,
    isSidebarCollapsed,
    handleToggleSidebarCollapse,
    insideDeliveryFee,
    setInsideDeliveryFee,
    outsideDeliveryFee,
    setOutsideDeliveryFee,
    packagingCost,
    setPackagingCost,
    cogsPercent,
    setCogsPercent,
    exactTolerance,
    setExactTolerance,
    metaAdCost,
    setMetaAdCost,
    computeReconciliation,
    handleResetBaseline,
    handleProcessUploadedFiles,
    handleLiveSyncData,
    handleSyncWooCommerceForScope,
    handleRefreshLiveData,
    handleLoadFullDataset,
    handleSwitchDataSource,
    handleApplyAgenticAction,
    handleClearAiTags,
    handleExport,
    handleExportMonthlyNetSales,
    realtimeSync,
  };

  return <DashboardDataContext.Provider value={value}>{children}</DashboardDataContext.Provider>;
}

export function useDashboardData(): DashboardDataContextValue {
  const ctx = useContext(DashboardDataContext);
  if (!ctx) {
    throw new Error('useDashboardData must be used within a DashboardDataProvider');
  }
  return ctx;
}
