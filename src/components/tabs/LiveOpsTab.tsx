"use client";

import { getDhakaTodayIso } from '@/lib/timezone';

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { toPng } from 'html-to-image';
import {
  Sparkles,
  Info,
} from 'lucide-react';

import { RawOrderRow } from '@/types';
import { dispatchSyncNotification } from '@/components/notifications/SyncNotificationCenter';
import {
  processLiveOpsData,
  LiveOpsReport,
  isOrderProcessing,
  isOrderOnHold,
  isOrderWaiting,
  isOrderInQueue,
  isOrderShipped,
  isOrderExchange,
  isOrderOnline,
  isOrderPos,
} from '@/lib/liveOpsProcessor';
import type { BarChartSizeMode } from '@/components/charts/LiveVolumeBarChart';
import { KpiSparkline } from '@/components/charts/KpiSparkline';
import { classifyProductLine } from '@/lib/selectsAnalytics';
import { getCategoryForSales, getSubCategoryForSales, getShortSubCategoryLabel } from '@/lib/liveCategoryEngine';
import {
  LiveTerminalStats,
  DiscrepancyAlert,
  detectFulfillmentBranch,
  cleanOrderId,
} from '@/lib/fulfillmentUtils';
import { loadAppSettings } from '@/lib/settingsStore';
import { getCacheItem, setCacheItem, DEEN_CACHE_KEYS } from '@/lib/cacheManager';
import {
  compareOrdersByNumber,
  getExportCustomerName,
  getExportPhoneNumber,
} from '@/lib/exportUtils';
import {
  groupOrdersByOrderId,
  filterOrderWiseGroups,
  OrderWiseGroup,
} from '@/lib/orderGrouping';
import {
  CustomerRatingData,
  normalizeCustomerPhone,
  deriveRatingFromStats,
} from '@/lib/customerRatingTypes';
import { getClientAuthHeaders } from '@/lib/auth/clientAuth';
import { useAuth } from '@/context/AuthContext';
import { DataProvenanceInfo } from '@/lib/dataAudit';
import { useTableVirtualizer } from '@/lib/useTableVirtualizer';
import { getLiveWebhookUpdates } from '@/lib/pathaoWebhookEngine';
import { downloadLiveOpsHtmlReport } from '@/lib/htmlReportExport';
import { SipInventoryBadge, AutoSyncCountdownButton } from './liveOps/LiveOpsHelpers';
import { LiveOpsVolumeModal } from './liveOps/LiveOpsVolumeModal';
import { LiveOpsOrderModal } from './liveOps/LiveOpsOrderModal';
import { LiveOpsBriefingPanel } from './liveOps/LiveOpsBriefingPanel';
import { LiveOpsLedgerTable } from './liveOps/LiveOpsLedgerTable';
import { LiveOpsAnalyticsSection } from './liveOps/LiveOpsAnalyticsSection';
export { SipInventoryBadge };
interface LiveTerminalCacheEnvelope {
  orders: RawOrderRow[];
  stats: LiveTerminalStats;
  discrepancies: DiscrepancyAlert[];
  wcConnected: boolean;
  pathaoConnected: boolean;
  lastSyncTime: string;
}

interface LiveOpsTabProps {
  orders: RawOrderRow[];
  onSelectOrder?: (orderId: string) => void;
  onRefreshLive?: (fetchedOrders?: RawOrderRow[], provenance?: unknown) => Promise<void> | void;
  isSyncing?: boolean;
}


export function LiveOpsTab({
  orders = [],
  onSelectOrder,
  onRefreshLive,
  isSyncing = false,
}: LiveOpsTabProps) {
  // Navigation & View state
  const { assignedOutlet } = useAuth();
  const [selectedView, setSelectedView] = useState<'Today Shipped' | "Today's Orders" | 'Queue'>('Today Shipped');
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'ONLINE' | 'POS'>('ONLINE');
  const [posBranchFilter, setPosBranchFilter] = useState<'ALL' | 'MIRPUR' | 'WARI' | 'CUMILLA' | 'SYLHET'>('ALL');
  const appliedOutletDefaultRef = useRef(false);
  useEffect(() => {
    if (!appliedOutletDefaultRef.current && assignedOutlet && assignedOutlet !== 'ALL') {
      appliedOutletDefaultRef.current = true;
      setPosBranchFilter(assignedOutlet);
    }
  }, [assignedOutlet]);
  const onlineOnly = channelFilter === 'ONLINE';
  const [showSubCategory, setShowSubCategory] = useState(false);
  const [isVolumeModalOpen, setIsVolumeModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [courierFilter, setCourierFilter] = useState<string>('ALL');
  const [pipelineFilter, setPipelineFilter] = useState<'ALL' | 'PROCESSING' | 'HOLD' | 'SHIPPED_TODAY'>('ALL');
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);
  const [localSyncing, setLocalSyncing] = useState(false);

  // Bar Chart Size & Height Adjuster State
  const [barChartSize, setBarChartSize] = useState<BarChartSizeMode>('AUTO');
  const [barChartCustomHeight, setBarChartCustomHeight] = useState<number | null>(null);
  const snapshotRef = useRef<HTMLDivElement>(null);
  const [isCapturingSnapshot, setIsCapturingSnapshot] = useState(false);
  const [snapshotCaptured, setSnapshotCaptured] = useState(false);

  const handleCaptureSnapshot = useCallback(async () => {
    if (!snapshotRef.current || isCapturingSnapshot) return;
    setIsCapturingSnapshot(true);
    const el = snapshotRef.current;
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
    try {
      if (isMobile) {
        el.classList.add('snapshot-desktop-mode');
        // Allow browser a frame to reflow to 1400px desktop layout before capture
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
      const isDark = document.documentElement.classList.contains('dark');
      const bgColor = isDark ? '#000000' : '#ffffff';
      const pad = 24;
      const targetWidth = isMobile ? 1400 : el.offsetWidth;
      const dataUrl = await toPng(el, {
        pixelRatio: 2,
        backgroundColor: bgColor,
        width: targetWidth + pad * 2,
        height: el.offsetHeight + pad * 2,
        style: {
          width: `${targetWidth}px`,
          padding: `${pad}px`,
          margin: '0',
          backgroundColor: bgColor,
          boxSizing: 'border-box',
        },
        filter: (node) => {
          if (node instanceof HTMLElement && node.dataset?.snapshotExclude === 'true') {
            return false;
          }
          return true;
        },
      });

      // Copy PNG to clipboard if supported
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        try {
          const res = await fetch(dataUrl);
          const blob = await res.blob();
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        } catch (clipErr) {
          console.warn('Clipboard image copy unavailable:', clipErr);
        }
      }

      const link = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      link.download = `DEEN_LiveOps_Snapshot_${dateStr}.png`;
      link.href = dataUrl;
      link.click();
      setSnapshotCaptured(true);
      setTimeout(() => setSnapshotCaptured(false), 2500);
    } catch (err) {
      console.error('Failed to capture LiveOps snapshot:', err);
    } finally {
      el.classList.remove('snapshot-desktop-mode');
      setIsCapturingSnapshot(false);
    }
  }, [isCapturingSnapshot]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('deen_bar_chart_size_mode');
      if (saved && ['AUTO', 'COMPACT', 'STANDARD', 'TALL', 'MAX'].includes(saved)) {
        setBarChartSize(saved as BarChartSizeMode);
      }
      const savedHeight = localStorage.getItem('deen_bar_chart_custom_height');
      if (savedHeight) {
        const num = parseInt(savedHeight, 10);
        if (!isNaN(num) && num >= 320 && num <= 800) {
          setBarChartCustomHeight(num);
        }
      }
    } catch {}
  }, []);

  const handleSetSizeMode = useCallback((mode: BarChartSizeMode) => {
    setBarChartSize(mode);
    setBarChartCustomHeight(null);
    try {
      localStorage.setItem('deen_bar_chart_size_mode', mode);
      localStorage.removeItem('deen_bar_chart_custom_height');
    } catch {}
  }, []);

  const handleAdjustHeight = useCallback((delta: number) => {
    setBarChartCustomHeight((prev) => {
      const base = prev ?? (barChartSize === 'COMPACT' ? 380 : barChartSize === 'STANDARD' ? 480 : barChartSize === 'TALL' ? 580 : barChartSize === 'MAX' ? 680 : 480);
      const next = Math.max(340, Math.min(800, base + delta));
      try {
        localStorage.setItem('deen_bar_chart_custom_height', next.toString());
      } catch {}
      return next;
    });
  }, [barChartSize]);

  // Table Granularity Switcher: Consolidated Orders (Order-Wise default) vs Line Items (Item-Wise)
  const [ledgerViewMode, setLedgerViewMode] = useState<'ITEM_WISE' | 'ORDER_WISE'>('ORDER_WISE');
  const [expandedOrderIds, setExpandedOrderIds] = useState<Set<string>>(new Set());

  // Customer Delivery Ratings & Fraud Intelligence State
  const [customerRatings, setCustomerRatings] = useState<Record<string, CustomerRatingData>>({});
  const customerRatingsRef = React.useRef(customerRatings);
  useEffect(() => {
    customerRatingsRef.current = customerRatings;
  }, [customerRatings]);

  const getRatingForPhone = useCallback(
    (ph: unknown): CustomerRatingData | undefined => {
      const s = String(ph || '').trim();
      if (!s || s === 'N/A' || s === 'nan' || s === 'none') return undefined;
      if (customerRatings[s]) return customerRatings[s];
      const { full, suffix10 } = normalizeCustomerPhone(s);
      if (full && customerRatings[full]) return customerRatings[full];
      if (suffix10 && customerRatings[suffix10]) return customerRatings[suffix10];
      return undefined;
    },
    [customerRatings]
  );

  const toggleOrderExpanded = useCallback((orderId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExpandedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  }, []);

  const toggleAllExpanded = useCallback((expandAll: boolean, allOrderIds: string[]) => {
    if (!expandAll) {
      setExpandedOrderIds(new Set());
    } else {
      setExpandedOrderIds(new Set(allOrderIds));
    }
  }, []);

  // Live Sync & Telemetry State — Clean SSR defaults, hydrated in useEffect on mount
  const [liveOrders, setLiveOrders] = useState<RawOrderRow[]>([]);
  const liveOrdersRef = useRef<RawOrderRow[]>(liveOrders);
  useEffect(() => {
    liveOrdersRef.current = liveOrders;
  }, [liveOrders]);
  const [_courierStats, setCourierStats] = useState<LiveTerminalStats | null>(null);
  const [discrepancies, setDiscrepancies] = useState<DiscrepancyAlert[]>([]);
  const [wcConnected, setWcConnected] = useState<boolean>(false);
  const [pathaoConnected, setPathaoConnected] = useState<boolean>(false);
  const [_lastSyncTime, setLastSyncTime] = useState<string | null>(null);

  // Track previous discrepancies count to only alert on genuinely new issues
  const discrepanciesRef = React.useRef(discrepancies);
  useEffect(() => {
    discrepanciesRef.current = discrepancies;
  }, [discrepancies]);

  const ordersRef = React.useRef(orders);
  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  // Inspection modal state
  const [selectedDetailOrder, setSelectedDetailOrder] = useState<RawOrderRow | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);

  // 7-Day History selection & Executive Briefing State
  const [selectedHistoricalDate, setSelectedHistoricalDate] = useState<string | null>(null);
  const [briefingCopied, setBriefingCopied] = useState(false);
  const [briefingViewMode, setBriefingViewMode] = useState<'structured' | 'text'>('structured');

  // Handle Escape key to close open inspection or fullscreen modals
  useEffect(() => {
    if (!selectedDetailOrder && !isVolumeModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedDetailOrder) setSelectedDetailOrder(null);
        if (isVolumeModalOpen) setIsVolumeModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedDetailOrder, isVolumeModalOpen]);

  // Hydrate client state from localStorage cache and URL parameters safely without SSR mismatch
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const p = new URLSearchParams(window.location.search);
    const urlDate = p.get('date');
    if (urlDate) setSelectedHistoricalDate(urlDate);
    const urlCourier = p.get('courierFilter');
    if (urlCourier) setCourierFilter(urlCourier);
    const urlLedger = p.get('ledgerView');
    if (urlLedger === 'ORDER_WISE' || urlLedger === 'orderwise') setLedgerViewMode('ORDER_WISE');
    if (urlLedger === 'ITEM_WISE' || urlLedger === 'itemwise') setLedgerViewMode('ITEM_WISE');
    const urlChannel = (p.get('channel') || p.get('channelFilter') || '').toUpperCase();
    if (urlChannel === 'ECOMMERCE' || urlChannel === 'ECOM' || urlChannel === 'ONLINE') {
      setChannelFilter('ONLINE');
    } else if (urlChannel === 'OUTLET' || urlChannel === 'POS') {
      setChannelFilter('POS');
    } else if (urlChannel === 'BOTH' || urlChannel === 'ALL' || urlChannel === 'ALL_CHANNELS' || urlChannel === 'ECOMMERCE_OUTLET') {
      setChannelFilter('ALL');
    }
    const urlBranch = (p.get('branch') || p.get('posBranch') || '').toUpperCase();
    if (urlBranch === 'MIRPUR' || urlBranch === 'WARI' || urlBranch === 'CUMILLA' || urlBranch === 'SYLHET') {
      setChannelFilter('POS');
      setPosBranchFilter(urlBranch as 'MIRPUR' | 'WARI' | 'CUMILLA' | 'SYLHET');
    }

    const cached = getCacheItem<LiveTerminalCacheEnvelope>(DEEN_CACHE_KEYS.LIVE_TERMINAL);
    if (cached) {
      if (Array.isArray(cached.orders) && cached.orders.length > 0) setLiveOrders(cached.orders);
      if (cached.stats) setCourierStats(cached.stats);
      if (Array.isArray(cached.discrepancies)) setDiscrepancies(cached.discrepancies);
      if (cached.wcConnected !== undefined) setWcConnected(cached.wcConnected);
      if (cached.pathaoConnected !== undefined) setPathaoConnected(cached.pathaoConnected);
      if (cached.lastSyncTime) setLastSyncTime(cached.lastSyncTime);
    }
  }, []);

  // Auto-dismiss transient sync message to remove UI clutter
  useEffect(() => {
    if (!syncStatusMsg) return;
    const timer = setTimeout(() => {
      setSyncStatusMsg(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [syncStatusMsg]);

  // Guard to prevent concurrent sync loops
  const isSyncingRef = React.useRef(false);

  // Active dataset for processing:
  // Seamlessly overlay fresh live synced orders on top of historical workspace orders,
  // ensuring the entire 7-day dispatch strip (and older dates) retain their full data while today/yesterday receive real-time updates!
  const activeDataset = useMemo(() => {
    if (liveOrders.length === 0) return orders;
    if (orders.length === 0) return liveOrders;
    const liveOrderIds = new Set(liveOrders.map((o) => cleanOrderId(o['Order ID'] || o.orderId)));
    const liveOpenOrderIds = new Set(
      liveOrders
        .filter((o) => isOrderInQueue(o) || isOrderProcessing(o))
        .map((o) => cleanOrderId(o['Order ID'] || o.orderId))
        .filter(Boolean)
    );
    const hasAuthoritativeOpenSnapshot = wcConnected || liveOpenOrderIds.size > 0 || liveOrders.length > 0;

    const historicalWithoutLive = orders
      .filter((o) => !liveOrderIds.has(cleanOrderId(o['Order ID'] || o.orderId)))
      .map((o) => {
        // If live synced orders are present and authoritative live queue/processing orders are known,
        // any older un-refreshed order that was previously marked on-hold/waiting/processing
        // is NOT in the live open set and has already been dispatched/completed in real life.
        if (hasAuthoritativeOpenSnapshot && (isOrderInQueue(o) || isOrderProcessing(o))) {
          return {
            ...o,
            'Delivery Status': 'Shipped',
            status: 'completed',
            orderStatus: 'completed',
            orderDeliveryStatus: 'Shipped',
            rawWcStatus: 'completed',
          };
        }
        return o;
      });
    return [...liveOrders, ...historicalWithoutLive];
  }, [liveOrders, orders, wcConnected]);

  // Anchor date for the 7-day strip is ALWAYS today (Asia/Dhaka).
  // The strip must show the last 7 calendar days ending TODAY, not the last date present in the dataset.
  // Sliding back to the latest order modification date caused the strip to show stale historical weeks
  // when old orders were completed today (their date_created is old but date_modified is today).
  const snapshotAnchorDate = useMemo(() => {
    return getDhakaTodayIso();
  }, []);

  // Process live operational data
  const report: LiveOpsReport = useMemo(() => {
    return processLiveOpsData(activeDataset, {
      view: selectedHistoricalDate ? 'Today Shipped' : selectedView,
      channelFilter,
      posBranchFilter,
      onlineOnly,
      customDate: selectedHistoricalDate || undefined,
      anchorDate: snapshotAnchorDate,
      historicalOrders: orders,
    });
  }, [activeDataset, selectedView, channelFilter, posBranchFilter, onlineOnly, selectedHistoricalDate, snapshotAnchorDate, orders]);

  const activeCategoryItems = showSubCategory ? report.subCategoryItems : report.categoryItems;

  // Highest Category/Subcategory volume for dynamic sizing & scale adjustment
  const maxCategoryVol = useMemo(() => {
    return activeCategoryItems.reduce((max, item) => Math.max(max, item.volume), 0);
  }, [activeCategoryItems]);

  // Dynamic card min-height to match bar chart size mode & highest bar
  const resolvedCardMinHeight = useMemo(() => {
    if (barChartCustomHeight) {
      return Math.max(460, barChartCustomHeight + 60);
    }
    switch (barChartSize) {
      case 'COMPACT':
        return 420;
      case 'STANDARD':
        return 500;
      case 'TALL':
        return 600;
      case 'MAX':
        return 700;
      case 'AUTO':
      default:
        // Automatically adjust card size based on highest bar volume
        if (maxCategoryVol >= 16) return 560;
        if (maxCategoryVol >= 10) return 520;
        if (maxCategoryVol >= 5) return 480;
        return 440;
    }
  }, [barChartCustomHeight, barChartSize, maxCategoryVol]);

  // Filter out Friday if closed (0 dispatches). Show Friday only if open with shipped parcels.
  // In Bangladesh fulfillment operations, orders placed on Friday are dispatched on Saturday.
  const displayHistoryDays = useMemo(() => {
    return report.last7DaysHistory.filter((day) => {
      const isFriday = day.dayName.toLowerCase().startsWith('fri') || (day.dateLabel && day.dateLabel.toLowerCase().startsWith('fri'));
      if (isFriday && (day.isFridayClosed || (day.orderCount === 0 && (!day.exchangeCount || day.exchangeCount === 0)))) {
        return false;
      }
      return true;
    });
  }, [report.last7DaysHistory]);

  // Manual & Automated Trigger for Live Sync (WooCommerce REST API + Pathao Aladdin API)
  const handleSyncNow = useCallback(async (isManual: boolean = false) => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    if (isManual) {
      setLocalSyncing(true);
      setSyncStatusMsg('Syncing with WooCommerce REST API & Pathao Hermes API...');
    }
    try {
      const appSettings = typeof window !== 'undefined' ? loadAppSettings() : null;
      const payload: Record<string, unknown> = {
        limitConsignments: isManual ? 35 : 20,
        fetchLiveWc: true,
        maxPages: isManual ? 8 : 4,
        isDelta: !isManual,
        // Zero-upload architecture: Never send megabytes of client orders over the network during live sync
        activeOrders: undefined,
      };

      if (appSettings?.wcConsumerKey) {
        payload.wcCredentials = {
          store_url: appSettings.wcStoreUrl || 'https://deencommerce.com',
          consumer_key: appSettings.wcConsumerKey,
          consumer_secret: appSettings.wcConsumerSecret,
        };
      }
      if (appSettings?.pathaoClientId) {
        payload.pathaoCredentials = {
          base_url: appSettings.pathaoBaseUrl || 'https://api-hermes.pathao.com',
          client_id: appSettings.pathaoClientId,
          client_secret: appSettings.pathaoClientSecret,
          username: appSettings.pathaoUsername,
        };
      }

      const res = await fetch('/api/sync/live-terminal', {
        method: 'POST',
        headers: getClientAuthHeaders(),
        body: JSON.stringify(payload),
      });

      let data: {
        success?: boolean;
        orders?: RawOrderRow[];
        stats?: LiveTerminalStats;
        discrepancies?: DiscrepancyAlert[];
        wcConnected?: boolean;
        pathaoConnected?: boolean;
        provenance?: DataProvenanceInfo;
        message?: string;
      } | null = null;
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        try {
          data = await res.json();
        } catch {
          data = null;
        }
      }

      if (data && data.success && data.orders && data.orders.length > 0) {
        const incoming = data.orders;
        const prev = liveOrdersRef.current && liveOrdersRef.current.length > 0 ? liveOrdersRef.current : (ordersRef.current || []);
        const resolvedOrders = (() => {
          if (prev.length === 0) return incoming;
          const newOrderIds = new Set(incoming.map((r) => cleanOrderId(r['Order ID'] || r.orderId)));
          const liveOpenIds = new Set(
            incoming
              .filter((r) => isOrderInQueue(r) || isOrderProcessing(r))
              .map((r) => cleanOrderId(r['Order ID'] || r.orderId))
              .filter(Boolean)
          );
          const hasLiveOpenSnapshot = Boolean(data.wcConnected) || liveOpenIds.size > 0;

          const older = prev
            .filter((r) => !newOrderIds.has(cleanOrderId(r['Order ID'] || r.orderId)))
            .map((r) => {
              if (hasLiveOpenSnapshot && (isOrderInQueue(r) || isOrderProcessing(r))) {
                return {
                  ...r,
                  'Delivery Status': 'Shipped',
                  status: 'completed',
                  orderStatus: 'completed',
                  orderDeliveryStatus: 'Shipped',
                  rawWcStatus: 'completed',
                };
              }
              return r;
            });
          return [...incoming, ...older];
        })();
        const resolvedStats: LiveTerminalStats = data.stats ?? {
          totalOrders: data.orders.length,
          totalLineItems: data.orders.length,
          handedOverCount: 0,
          handedOverRate: 0,
          inTransitCount: 0,
          deliveredCount: 0,
          returnedCount: 0,
          pendingPickupCount: 0,
          untrackedCount: 0,
          discrepancyCount: (data.discrepancies || []).length,
          totalCodCollected: 0,
        };
        setLiveOrders(resolvedOrders);
        setCourierStats(resolvedStats);
        setDiscrepancies(data.discrepancies || []);
        setWcConnected(!!data.wcConnected);
        setPathaoConnected(!!data.pathaoConnected);
        const syncTimeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setLastSyncTime(syncTimeStr);

        // Persist to local cache for 0ms instant reload on next tab visit
        setCacheItem<LiveTerminalCacheEnvelope>(
          DEEN_CACHE_KEYS.LIVE_TERMINAL,
          {
            orders: data.orders,
            stats: resolvedStats,
            discrepancies: data.discrepancies || [],
            wcConnected: !!data.wcConnected,
            pathaoConnected: !!data.pathaoConnected,
            lastSyncTime: syncTimeStr
          },
          { ttlMs: 30 * 60 * 1000, tag: 'api' }
        );

        if (isManual) {
          setSyncStatusMsg(
            data.wcConnected
              ? `Live Sync Active: ${resolvedStats.totalOrders} live WooCommerce orders synchronized (${data.orders.length} items, ${resolvedStats.discrepancyCount} discrepancies).`
              : `Snapshot Active: ${resolvedStats.totalOrders} orders loaded (${data.orders.length} items).`
          );
        }

        if (onRefreshLive) {
          // Pass fetched data directly to parent so parent doesn't make an extra network request
          await onRefreshLive(data.orders, data.provenance);
        }

        // Only dispatch floating notification on user-initiated manual click or when a new discrepancy appears
        const prevDiscCount = discrepanciesRef.current?.length || 0;
        const newDiscCount = data.discrepancies?.length || 0;
        const hasNewDiscrepancy = newDiscCount > prevDiscCount;

        if (isManual || hasNewDiscrepancy) {
          dispatchSyncNotification({
            type: newDiscCount > 0 ? 'discrepancy_detected' : 'orders_synced',
            title: data.wcConnected ? 'Live WooCommerce & Hermes Synced' : 'Terminal Snapshot Loaded',
            description: `${data.stats?.totalOrders || data.orders.length} orders synchronized (${data.orders.length} items). ${newDiscCount} courier discrepancies identified.`,
            targetTab: newDiscCount > 0 ? 'tabCourierMismatch' : 'tabLiveOps'
          });
        }
      } else if (!res.ok) {
        const errMsg = data?.message || (res.status === 401 ? 'Authentication required. Check API token or credentials in Settings.' : `Sync request returned status ${res.status}.`);
        if (isManual) setSyncStatusMsg(`Sync warning: ${errMsg}`);
      } else if (data && data.message) {
        if (isManual) setSyncStatusMsg(`Notice: ${data.message}`);
        if (data.wcConnected !== undefined) setWcConnected(data.wcConnected);
        if (data.pathaoConnected !== undefined) setPathaoConnected(data.pathaoConnected);
      } else {
        if (isManual) setSyncStatusMsg('Operational snapshot active (WooCommerce REST API & Pathao Hermes).');
      }
    } catch (e: unknown) {
      if (isManual) {
        const msg = e instanceof Error ? e.message : 'Using current snapshot';
        setSyncStatusMsg(`Sync notice: ${msg}`);
        dispatchSyncNotification({
          type: 'error',
          title: 'Live Sync Notice',
          description: msg,
          targetTab: 'tabSettings'
        });
      }
    } finally {
      if (isManual) {
        setLocalSyncing(false);
      }
      isSyncingRef.current = false;
    }
  }, [onRefreshLive]);

  const handleManualSync = useCallback(() => {
    handleSyncNow(true);
  }, [handleSyncNow]);

  const handleAutoSync = useCallback(() => {
    handleSyncNow(false);
  }, [handleSyncNow]);

  // SWR: Silent background revalidation on mount
  useEffect(() => {
    handleSyncNow(false);
  }, [handleSyncNow]);

  // Filtered orders list for ledger table (Sorted by Order Number)
  const filteredOrders = useMemo(() => {
    const list = report.activeOrders.filter((o) => {
      // Rule: Channel Filter (ONLINE vs POS vs ALL)
      if (channelFilter === 'ONLINE' && !isOrderOnline(o)) return false;
      if (channelFilter === 'POS') {
        if (!isOrderPos(o)) return false;
        if (posBranchFilter !== 'ALL') {
          const branch = detectFulfillmentBranch(o);
          if (branch.branchCode !== posBranchFilter) return false;
        }
      }
      if (channelFilter === 'ALL' && !isOrderOnline(o) && !isOrderPos(o)) return false;

      // Rule: Exclude exchange replacements (and non-checkout orders) from standard commercial view unless 'EXCHANGES_ONLY' is selected
      if (courierFilter === 'EXCHANGES_ONLY') {
        if (!isOrderExchange(o)) return false;
      } else {
        if (isOrderExchange(o)) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const oid = String(o['Order ID'] || o.orderId || '').toLowerCase();
        const cname = String(getExportCustomerName(o) || o['Customer Name'] || '').toLowerCase();
        const phone = String(getExportPhoneNumber(o) || o.Phone || '').toLowerCase();
        const item = String(o['Item Name'] || '').toLowerCase();
        const sku = String(o.SKU || '').toLowerCase();
        const cid = String(o['Consignment ID'] || o.consignmentId || '').toLowerCase();
        if (
          !oid.includes(q) &&
          !cname.includes(q) &&
          !phone.includes(q) &&
          !item.includes(q) &&
          !sku.includes(q) &&
          !cid.includes(q)
        ) {
          return false;
        }
      }

      if (categoryFilter !== 'ALL') {
        const itemName = String(o['Item Name'] || '');
        const cat = getCategoryForSales(itemName);
        const subCat = getSubCategoryForSales(itemName, cat);
        const shortSub = getShortSubCategoryLabel(subCat);
        const matchesCategory = (cat === categoryFilter);
        const matchesSubCategory = (
          subCat === categoryFilter ||
          shortSub === categoryFilter ||
          (categoryFilter === 'Regular Fit' && /regular/i.test(itemName) && cat === 'Jeans') ||
          (categoryFilter === 'Slim Fit' && /slim/i.test(itemName) && cat === 'Jeans') ||
          (categoryFilter === 'Straight Fit' && /straight/i.test(itemName) && cat === 'Jeans')
        );
        if (!matchesCategory && !matchesSubCategory) return false;
      }

      // Courier telemetry filter (skip in Queue view since orders are waiting in fulfillment queue)
      if (selectedView !== 'Queue' && courierFilter !== 'ALL' && courierFilter !== 'EXCHANGES_ONLY') {
        if (courierFilter === 'DISCREPANCY_ONLY') {
          if (!o.hasDiscrepancy) return false;
        } else if (
          courierFilter === 'RETURNED_BUT_SHIPPED' ||
          courierFilter === 'DELIVERED_BUT_PROCESSING' ||
          courierFilter === 'COD_MISMATCH' ||
          courierFilter === 'UNCOLLECTED_COD' ||
          courierFilter === 'DOUBLE_COLLECTION_RISK'
        ) {
          if (!o.hasDiscrepancy || o.discrepancyType !== courierFilter) return false;
        } else if (courierFilter === 'Returned') {
          const cStatus = o['Courier Status'] || o.courierStatus || 'Untracked';
          const oRec = o as Record<string, unknown>;
          const isRet =
            cStatus === 'Returned' ||
            Boolean(o.isReturnFromWp) ||
            Boolean(oRec.isPaidReturnFromWp) ||
            String(o['Delivery Status'] || oRec.wpDeliveryStatus || '').toLowerCase().includes('return') ||
            String(oRec.status || '').toLowerCase().includes('return') ||
            String(cStatus).toLowerCase().includes('return');
          if (!isRet) return false;
        } else {
          const cStatus = o['Courier Status'] || o.courierStatus || 'Untracked';
          if (cStatus !== courierFilter) return false;
        }
      }

      // Pipeline status filter for Queue view
      if (selectedView === 'Queue') {
        if (!isOrderOnline(o)) return false;
        if (!isOrderInQueue(o)) return false;
        if (pipelineFilter === 'PROCESSING' && !isOrderWaiting(o)) return false;
        if (pipelineFilter === 'HOLD' && !isOrderOnHold(o)) return false;
      }

      // Pipeline status filter for Today's Orders view
      if ((selectedView === "Today's Orders" || (selectedView as string) === 'All Orders') && pipelineFilter !== 'ALL') {
        if (!isOrderOnline(o)) return false;
        if (pipelineFilter === 'PROCESSING' && !isOrderProcessing(o)) return false;
        if (pipelineFilter === 'HOLD' && !isOrderOnHold(o)) return false;
        if (pipelineFilter === 'SHIPPED_TODAY' && !isOrderShipped(o)) return false;
      }

      return true;
    });

    return list.sort(compareOrdersByNumber);
  }, [report.activeOrders, searchQuery, categoryFilter, courierFilter, selectedView, pipelineFilter, channelFilter, posBranchFilter]);

  // Grouped order-wise records for consolidated ledger table view
  const orderWiseGroups = useMemo(() => {
    return groupOrdersByOrderId(report.activeOrders);
  }, [report.activeOrders]);

  const filteredOrderWiseGroups = useMemo(() => {
    return filterOrderWiseGroups(orderWiseGroups, {
      searchQuery,
      categoryFilter,
      courierFilter,
      pipelineFilter,
      selectedView,
      channelFilter,
      posBranchFilter,
    });
  }, [orderWiseGroups, searchQuery, categoryFilter, courierFilter, pipelineFilter, selectedView, channelFilter, posBranchFilter]);

  // Table Container Ref for Scroll Virtualization
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Hook 1: Order-Wise Table Virtualizer (Calibrated to true rendered row dimensions)
  const orderWiseVirtualizer = useTableVirtualizer<OrderWiseGroup>({
    items: filteredOrderWiseGroups,
    estimateItemHeight: useCallback(
      (group: OrderWiseGroup) => {
        if (expandedOrderIds.has(group.orderId)) {
          return 74 + 36 + group.items.length * 36 + 24;
        }
        return 74;
      },
      [expandedOrderIds]
    ),
    overscan: 16,
    scrollContainerRef: tableContainerRef,
  });

  // Hook 2: Item-Wise Table Virtualizer
  const itemWiseVirtualizer = useTableVirtualizer<RawOrderRow>({
    items: filteredOrders,
    estimateItemHeight: useCallback(() => 54, []),
    overscan: 16,
    scrollContainerRef: tableContainerRef,
  });

  // Webhook Courier Telemetry live state (Stable interval without listener churn)
  const [webhookUpdatesCount, setWebhookUpdatesCount] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      const updates = getLiveWebhookUpdates();
      setWebhookUpdatesCount((prev) => (updates.size !== prev ? updates.size : prev));
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  // Modal order item group (resolves all multi-item basket items if inspecting in modal)
  const modalOrderGroup = useMemo(() => {
    if (!selectedDetailOrder) return null;
    const oid = String(selectedDetailOrder['Order ID'] || selectedDetailOrder.orderId || '').trim();
    if (!oid) return null;
    const matchingRows = (report.activeOrders || []).filter(
      (o) => String(o['Order ID'] || o.orderId || '').trim() === oid
    );
    if (matchingRows.length <= 1) return null;
    const grouped = groupOrdersByOrderId(matchingRows);
    return grouped[0] || null;
  }, [selectedDetailOrder, report.activeOrders]);

  // AI Pre-Dispatch RTO Risk Predictor State & Handlers
  const [aiRtoLoading, setAiRtoLoading] = useState(false);
  const [aiRtoResult, setAiRtoResult] = useState<{
    riskScore: number;
    riskTier: string;
    reasonBn: string;
    reasonEn: string;
    recommendedAction: string;
    source?: string;
  } | null>(null);

  // Reset AI RTO assessment whenever a new order is opened in the modal
  useEffect(() => {
    setAiRtoResult(null);
    setAiRtoLoading(false);
  }, [selectedDetailOrder]);

  const handleRunAiRtoCheck = useCallback(async () => {
    if (!selectedDetailOrder) return;
    setAiRtoLoading(true);
    try {
      const phone = String(getExportPhoneNumber(selectedDetailOrder) || selectedDetailOrder.Phone || '');
      const orderId = String(selectedDetailOrder['Order ID'] || selectedDetailOrder.orderId || '');
      const customerName = String(getExportCustomerName(selectedDetailOrder) || selectedDetailOrder['Customer Name'] || '');
      const city = String(selectedDetailOrder.City || 'Dhaka');
      const address = String(selectedDetailOrder.Address || selectedDetailOrder['Shipping Address'] || '');
      const customerNote = String(selectedDetailOrder['Order Notes'] || selectedDetailOrder.customerNote || '');
      const orderAmount = Number(selectedDetailOrder['Total Amount'] || selectedDetailOrder.totalAmount || 0);

      const items = modalOrderGroup?.items?.length
        ? modalOrderGroup.items.map((it) => ({
            itemName: it.itemName,
            size: String(it.row?.Size || ''),
            quantity: it.quantity || 1,
          }))
        : [
            {
              itemName: String(selectedDetailOrder['Item Name'] || selectedDetailOrder['Product Name'] || 'Apparel Item'),
              size: String(selectedDetailOrder.Size || ''),
              quantity: Number(selectedDetailOrder.Quantity || 1),
            },
          ];

      const res = await fetch('/api/ai/predict-risk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order: {
            orderId,
            customerName,
            phone,
            city,
            address,
            customerNote,
            orderAmount,
            items,
          },
        }),
      });

      const data = await res.json();
      if (data?.aiEvaluation) {
        setAiRtoResult(data.aiEvaluation);
      }
    } catch (err) {
      console.error('Failed to run AI RTO check:', err);
    } finally {
      setAiRtoLoading(false);
    }
  }, [selectedDetailOrder, modalOrderGroup]);

  // Batch resolve customer delivery ratings & fraud risk for displayed ledger orders
  useEffect(() => {
    const rawPhones: string[] = [];
    for (const g of filteredOrderWiseGroups) {
      if (g.phone) rawPhones.push(g.phone);
    }
    for (const o of filteredOrders) {
      const p = getExportPhoneNumber(o) || o.Phone;
      if (p) rawPhones.push(String(p));
    }

    const uniqueList = Array.from(new Set(rawPhones.filter(Boolean)));
    if (uniqueList.length === 0) return;

    // 1. Instant local baseline resolution (0ms synchronous lookup from active orders in memory)
    const localRatings: Record<string, CustomerRatingData> = {};
    for (const ph of uniqueList) {
      const { full } = normalizeCustomerPhone(ph);
      if (!full || customerRatingsRef.current[full]) continue;
      localRatings[full] = deriveRatingFromStats(ph, null, 'STORE_HISTORY');
    }
    if (Object.keys(localRatings).length > 0) {
      setCustomerRatings((prev) => ({ ...localRatings, ...prev }));
    }

    // 2. Asynchronous Pathao API verification in background for unverified numbers (debounced 600ms)
    const debounceTimer = setTimeout(() => {
      if (typeof document !== 'undefined' && document.hidden) return;

      const unverified = uniqueList.filter((ph) => {
        const { full } = normalizeCustomerPhone(ph);
        const existing = customerRatingsRef.current[full] || customerRatingsRef.current[ph];
        return !existing || existing.source !== 'PATHAO';
      }).slice(0, 30);

      if (unverified.length > 0) {
        fetch('/api/courier/customer-rating', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getClientAuthHeaders(),
          },
          body: JSON.stringify({ phones: unverified }),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.ratings && typeof data.ratings === 'object') {
              setCustomerRatings((prev) => ({ ...prev, ...data.ratings }));
            }
          })
          .catch(() => {});
      }
    }, 600);

    return () => clearTimeout(debounceTimer);
  }, [filteredOrderWiseGroups, filteredOrders, report.activeOrders]);

  // Unique categories for table filter dropdown (respects active channel filter and branch)
  const uniqueCategories = useMemo(() => {
    const set = new Set<string>();
    for (const o of report.activeOrders) {
      const matchChannel =
        (channelFilter === 'ALL' && (isOrderOnline(o) || isOrderPos(o))) ||
        (channelFilter === 'ONLINE' && isOrderOnline(o)) ||
        (channelFilter === 'POS' && isOrderPos(o));

      const matchBranch =
        channelFilter !== 'POS' ||
        posBranchFilter === 'ALL' ||
        detectFulfillmentBranch(o).branchCode === posBranchFilter;

      if (matchChannel && matchBranch && !isOrderExchange(o)) {
        const itemName = String(o['Item Name'] || '');
        const cat = getCategoryForSales(itemName);
        if (showSubCategory) {
          const subCat = getSubCategoryForSales(itemName, cat);
          set.add(getShortSubCategoryLabel(subCat));
        } else {
          set.add(cat);
        }
      }
    }
    return Array.from(set).sort();
  }, [report.activeOrders, showSubCategory, channelFilter, posBranchFilter]);

  // Authoritative day labels for KPI card sparklines (7-day timeline)
  const kpiDayLabels = useMemo(() => {
    return report.last7DaysHistory && report.last7DaysHistory.length > 0
      ? report.last7DaysHistory.map((h) => (h.isToday ? 'Today' : h.dayName.slice(0, 3)))
      : undefined;
  }, [report.last7DaysHistory]);

  // Export current table to Excel with full courier details sorted by order number
  // Strictly excludes POS and non-checkout exchange orders from commercial sales sheet
  const handleExportAll7DaysExcel = async () => {
    try {
      const XLSX = await import('xlsx');
      const allHistoryOrders = report.activeOrders;
      const exportData = allHistoryOrders.map((o) => {
        const oid = String(o['Order ID'] || o.orderId || o.id || '').trim();
        const branchInfo = detectFulfillmentBranch(o);
        return {
          'Order ID': oid,
          'Date': String(o['Order Date'] || o.orderDate || o.date_created || ''),
          'Customer Name': getExportCustomerName(o) || o['Customer Name'] || '',
          'Phone': getExportPhoneNumber(o) || o.Phone || '',
          'City': o.City || o.city || 'Dhaka',
          'Item Name': o['Item Name'] || o.itemName || '',
          'SKU': o.SKU || o.sku || '',
          'Quantity': Number(o.Quantity || o.quantity || 1),
          'Unit Cost': Number(o['Item Cost'] || o.itemCost || 0),
          'Order Amount': Number(o['Order Amount'] || o.orderAmount || 0),
          'WooCommerce Status': String((o as Record<string, unknown>).rawWcStatus || (o as Record<string, unknown>)['WooCommerce Status'] || o.status || 'completed'),
          'Courier Status': String(o['Courier Status'] || o.courierStatus || 'Untracked'),
          'Consignment ID': String(o['Consignment ID'] || o.consignmentId || ''),
          'Fulfillment Branch': branchInfo.branchName,
        };
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportData);
      XLSX.utils.book_append_sheet(wb, ws, '7-Day Dispatches');
      const filename = `DEEN_Live_7Day_History_${snapshotAnchorDate}.xlsx`;
      XLSX.writeFile(wb, filename);
    } catch (err) {
      console.error('Failed to export 7-day history:', err);
    }
  };

  const handleExportExcel = async () => {
    if (ledgerViewMode === 'ORDER_WISE') {
      const { exportOrderWiseLedgerExcel } = await import('@/lib/orderGroupingExport');
      exportOrderWiseLedgerExcel(filteredOrderWiseGroups, report, {
        isExchangesView: courierFilter === 'EXCHANGES_ONLY',
        ratings: customerRatings,
      });
      return;
    }
    const { exportLiveShippedOrdersExcel } = await import('@/lib/excelExport');
    exportLiveShippedOrdersExcel(report.activeOrders, report, {
      isExchangesView: courierFilter === 'EXCHANGES_ONLY',
    });
  };

  const handleExportCsv = async () => {
    const XLSX = await import('xlsx');
    const isExchangesView = courierFilter === 'EXCHANGES_ONLY';

    if (ledgerViewMode === 'ORDER_WISE') {
      const exportData = filteredOrderWiseGroups.map((g) => {
        const r = getRatingForPhone(g.phone);
        return {
          'Order ID': g.orderId,
          'Date': g.orderDate,
          'Customer Name': g.customerName,
          'Phone Number': g.phone,
          'Customer Rating': r?.ratingLabel || 'Standard Buyer',
          'Delivery Success Rate': r?.successRate !== undefined ? `${r.successRate}%` : 'N/A',
          'City': g.city,
          'Total Items (Pcs)': g.totalQuantity,
          'Products': g.items.map((i) => `${i.itemName} (x${i.quantity})`).join('; '),
          'Collection Type':
            g.collectionType === 'SELECTS'
              ? 'DEEN Selects'
              : g.collectionType === 'REGULAR'
              ? 'DEEN Regular'
              : 'Mixed (Selects + Regular)',
          'Order Total': g.totalAmount,
          'WooCommerce Status': g.wcStatus,
          'Courier Status': g.courierStatus,
          'Consignment ID': g.consignmentIds.join(', ') || 'N/A',
          'Fulfillment Branch': g.branch.branchName,
          'SIP Inventory': Array.from(new Set(g.items.map((i) => i.sipInventory).filter(Boolean))).join(', ') || g.branch.branchName || 'Central Warehouse',
          'Discrepancy': g.hasDiscrepancy ? 'YES' : 'NO',
        };
      });

      const ws = XLSX.utils.json_to_sheet(exportData);
      const csvOutput = XLSX.utils.sheet_to_csv(ws);
      const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `DEEN_Live_OrderWise_Ledger_${report.referenceDate}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    const targetOrders = isExchangesView
      ? report.activeOrders.filter(isOrderExchange)
      : filteredOrders.filter((o) => !isOrderExchange(o));

    const sortedOrders = targetOrders.toSorted(compareOrdersByNumber);
    const exportData = sortedOrders.map((o) => {
      const itemName = String(o['Item Name'] || '');
      const sku = String(o.SKU || '');
      const isSelects = classifyProductLine(itemName, sku, getCategoryForSales(itemName)) === 'DEEN Selects';
      return {
        'Order ID': String(o['Order ID'] || o.orderId || ''),
        'Date': String(o['Order Date'] || ''),
        'Customer Name': getExportCustomerName(o),
        'Phone': getExportPhoneNumber(o),
        'City': String(o.City || ''),
        'Item Name': itemName,
        'SKU': sku,
        'Category': getCategoryForSales(itemName),
        'Collection': isSelects ? 'DEEN Selects' : 'DEEN Regular',
        'Quantity': o.Quantity || 1,
        'Unit Cost': o['Item Cost'] || 0,
        'Order Total': o['Order Amount'] || 0,
        'WooCommerce Status': String(
          (o as Record<string, unknown>).rawWcStatus ||
          (o as Record<string, unknown>)['WooCommerce Status'] ||
          (o as Record<string, unknown>).status ||
          'completed'
        ),
        'Courier Status': o['Courier Status'] || o.courierStatus || 'Untracked',
        'Consignment ID': o['Consignment ID'] || o.consignmentId || '',
        'SIP Inventory': String(o.sipInventory || o.sip_inventory || (o as Record<string, unknown>)['SIP Inventory'] || o.fulfillmentBranch || 'Central Warehouse'),
        'Discrepancy': o.hasDiscrepancy ? 'YES' : 'NO',
      };
    });

    const ws = XLSX.utils.json_to_sheet(exportData);
    const csvOutput = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csvOutput], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `DEEN_Live_Shipped_Orders_${report.referenceDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportHtml = () => {
    downloadLiveOpsHtmlReport(report, {
      includeOrdersTable: true,
      maxOrdersInTable: 250,
      orderWiseGroups: ledgerViewMode === 'ORDER_WISE' ? filteredOrderWiseGroups : undefined,
      title: `DEEN Operations & Dispatch Report — ${report.referenceDate}`,
    });
  };

  const isActuallySyncing = isSyncing || localSyncing;

  return (
    <div className="space-y-6">
      {/* ── Unified Operational Command Deck ── */}
      <div className="bg-white dark:bg-[#0A0A0A] rounded-3xl border border-slate-200/90 dark:border-[#1F1F1F] p-5 shadow-xs space-y-4 transition-all">

        {/* Row 1: Identity & Primary Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-[#171717] pb-3.5">
          {/* Terminal Identity & Live Badges */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
            </span>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight font-headline">
              Live Shipped & Orders Terminal
            </h1>

            {/* Sleek Compact Status Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border flex items-center gap-1.5 transition-colors ${
                  wcConnected
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60'
                }`}
                title={wcConnected ? 'Connected to live WooCommerce REST API' : 'WooCommerce unconfigured or using snapshot'}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${wcConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`} />
                <span>{wcConnected ? 'WooCommerce API Live' : 'WC Snapshot'}</span>
              </span>

              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-bold border flex items-center gap-1.5 bg-slate-50 dark:bg-[#141414] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#222222]"
                title={pathaoConnected ? 'Connected to Pathao Hermes courier API' : 'Pathao unconfigured or using local telemetry'}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${pathaoConnected ? 'bg-blue-500' : 'bg-slate-400'}`} />
                <span>{pathaoConnected ? 'Pathao Aladdin Live' : 'Pathao Telemetry (Sim)'}</span>
              </span>

              {liveOrders.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-purple-500" />
                  <span>{liveOrders.length} Items Synced</span>
                </span>
              )}
            </div>
          </div>

          {/* Primary Action Controls */}
          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            {/* Channel Segmented Filter */}
            <div
              role="radiogroup"
              aria-label="Filter orders by channel"
              className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-[#121212] border border-slate-200/80 dark:border-[#1F1F1F] text-xs font-bold shadow-2xs overflow-x-auto max-w-full"
            >
              <button
                type="button"
                role="radio"
                aria-checked={channelFilter === 'ONLINE'}
                onClick={() => setChannelFilter('ONLINE')}
                className={`flex items-center gap-1.5 px-2.5 py-2 sm:py-1 min-h-[40px] sm:min-h-[30px] shrink-0 rounded-lg transition-all cursor-pointer ${
                  channelFilter === 'ONLINE'
                    ? 'bg-white dark:bg-[#1E1E1E] text-blue-700 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Ecommerce web checkout orders & branch courier dispatches"
              >
                <span className={`w-2 h-2 rounded-full ${channelFilter === 'ONLINE' ? 'bg-blue-600 dark:bg-blue-400' : 'bg-slate-300 dark:bg-slate-600'}`} />
                <span>🛒 Ecommerce</span>
                {report.channelStats && (
                  <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-mono ${
                    channelFilter === 'ONLINE'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300'
                      : 'bg-slate-200 dark:bg-[#202020] text-slate-600 dark:text-slate-400'
                  }`}>
                    {report.channelStats.onlineCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={channelFilter === 'POS'}
                onClick={() => setChannelFilter('POS')}
                className={`flex items-center gap-1.5 px-2.5 py-2 sm:py-1 min-h-[40px] sm:min-h-[30px] shrink-0 rounded-lg transition-all cursor-pointer ${
                  channelFilter === 'POS'
                    ? 'bg-white dark:bg-[#1E1E1E] text-emerald-700 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Physical in-store walk-in outlet sales"
              >
                <span className={`w-2 h-2 rounded-full ${channelFilter === 'POS' ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-slate-300 dark:bg-slate-600'}`} />
                <span>🏬 Outlet</span>
                {report.channelStats && (
                  <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-mono ${
                    channelFilter === 'POS'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                      : 'bg-slate-200 dark:bg-[#202020] text-slate-600 dark:text-slate-400'
                  }`}>
                    {report.channelStats.posCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={channelFilter === 'ALL'}
                onClick={() => setChannelFilter('ALL')}
                className={`flex items-center gap-1.5 px-2.5 py-2 sm:py-1 min-h-[40px] sm:min-h-[30px] shrink-0 rounded-lg transition-all cursor-pointer ${
                  channelFilter === 'ALL'
                    ? 'bg-white dark:bg-[#1E1E1E] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Both Ecommerce and Outlet sales combined"
              >
                <span className={`w-2 h-2 rounded-full ${channelFilter === 'ALL' ? 'bg-slate-800 dark:bg-slate-200' : 'bg-slate-300 dark:bg-slate-600'}`} />
                <span>🌐 Both</span>
                {report.channelStats && (
                  <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[11px] font-mono ${
                    channelFilter === 'ALL'
                      ? 'bg-slate-200 text-slate-800 dark:bg-[#2A2A2A] dark:text-slate-200'
                      : 'bg-slate-200 dark:bg-[#202020] text-slate-600 dark:text-slate-400'
                  }`}>
                    {report.channelStats.totalCount}
                  </span>
                )}
              </button>
            </div>

            {/* Sync Button with Isolated 1-Second Auto-Countdown */}
            <AutoSyncCountdownButton
              onManualSync={handleManualSync}
              onAutoSync={handleAutoSync}
              isSyncing={isActuallySyncing}
            />
          </div>
        </div>

        {/* Sync status alert notification — Non-disruptive stable banner */}
        {syncStatusMsg && (
          <div
            role="status"
            aria-live="polite"
            className="text-xs bg-slate-50 dark:bg-[#121212] border border-slate-200/80 dark:border-[#222222] px-3 py-2 rounded-xl flex items-center justify-between text-slate-700 dark:text-slate-300 shadow-2xs animate-in fade-in duration-150"
          >
            <span className="font-medium flex items-center gap-2 truncate">
              <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <span className="truncate">{syncStatusMsg}</span>
            </span>
            <button
              type="button"
              onClick={() => setSyncStatusMsg(null)}
              aria-label="Dismiss sync status"
              title="Dismiss sync status"
              className="text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-bold ml-2 shrink-0 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Row 2: Segmented View Mode Switcher / Outlet Branch Switcher */}
        <div className="flex items-center gap-3 flex-wrap">
          {channelFilter === 'POS' ? (
            <div className="inline-flex bg-slate-100 dark:bg-[#121212] p-1 rounded-2xl border border-slate-200/80 dark:border-[#1F1F1F] text-xs font-bold self-start md:self-auto shadow-2xs flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setPosBranchFilter('ALL')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  posBranchFilter === 'ALL'
                    ? 'bg-white dark:bg-[#222222] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>🏬</span>
                <span>All Outlets</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-[#262626] text-slate-700 dark:text-slate-300 font-semibold">
                  {report.channelStats?.posCount || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPosBranchFilter('MIRPUR')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  posBranchFilter === 'MIRPUR'
                    ? 'bg-white dark:bg-[#222222] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>📍</span>
                <span>Mirpur</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-semibold border border-amber-200/60 dark:border-amber-800/60">
                  {report.channelStats?.posBranches?.mirpur || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPosBranchFilter('WARI')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  posBranchFilter === 'WARI'
                    ? 'bg-white dark:bg-[#222222] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>📍</span>
                <span>Wari</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold border border-blue-200/60 dark:border-blue-800/60">
                  {report.channelStats?.posBranches?.wari || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPosBranchFilter('CUMILLA')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  posBranchFilter === 'CUMILLA'
                    ? 'bg-white dark:bg-[#222222] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>📍</span>
                <span>Cumilla</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-200/60 dark:border-emerald-800/60">
                  {report.channelStats?.posBranches?.cumilla || 0}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPosBranchFilter('SYLHET')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  posBranchFilter === 'SYLHET'
                    ? 'bg-white dark:bg-[#222222] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>📍</span>
                <span>Sylhet</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-semibold border border-purple-200/60 dark:border-purple-800/60">
                  {report.channelStats?.posBranches?.sylhet || 0}
                </span>
              </button>
            </div>
          ) : (
            <div className="inline-flex bg-slate-100 dark:bg-[#121212] p-1 rounded-2xl border border-slate-200/80 dark:border-[#1F1F1F] text-xs font-bold self-start md:self-auto shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setSelectedHistoricalDate(null);
                  setSelectedView('Today Shipped');
                  setCourierFilter('ALL');
                  setPipelineFilter('ALL');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  selectedView === 'Today Shipped' && !selectedHistoricalDate
                    ? 'bg-white dark:bg-[#222222] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>🚚</span>
                <span>Today Shipped</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedHistoricalDate(null);
                  setSelectedView("Today's Orders");
                  setCourierFilter('ALL');
                  setPipelineFilter('ALL');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  selectedView === "Today's Orders" && !selectedHistoricalDate
                    ? 'bg-white dark:bg-[#222222] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Today's Orders = All orders placed today + all other orders with Processing status"
              >
                <span>📦</span>
                <span>Today&apos;s Orders</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold border border-blue-200/60 dark:border-blue-800/60">
                  Active
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedHistoricalDate(null);
                  setSelectedView('Queue');
                  setCourierFilter('ALL');
                  setPipelineFilter('ALL');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                  selectedView === 'Queue' && !selectedHistoricalDate
                    ? 'bg-white dark:bg-[#222222] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Fulfillment Queue = All waiting (processing, pending, waiting-for-pickup) and on-hold orders"
              >
                <span>📋</span>
                <span>Queue</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-[#262626] text-slate-700 dark:text-slate-300 font-semibold">
                  {report.allOrdersBreakdown.queueCount ?? (report.allOrdersBreakdown.processingCount + report.allOrdersBreakdown.holdCount)}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Row 3: Integrated 7-Day Dispatch History Timeline */}
        <div className="pt-3 border-t border-slate-100 dark:border-[#171717]">
          <div className="flex items-center justify-between gap-2 mb-2 px-0.5 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <span>🗓️</span>
                <span>Last 7 Days Dispatch History</span>
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-400 hidden sm:inline">
                • Click any date to audit that day&apos;s shipped orders • Friday shown only when open with dispatches
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <input
                type="date"
                value={selectedHistoricalDate || ''}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedHistoricalDate(e.target.value);
                    setSelectedView('Today Shipped');
                    setCategoryFilter('ALL');
                  }
                }}
                className="text-xs px-2 py-0.5 rounded-lg border border-slate-200 dark:border-[#2A2A2A] bg-white dark:bg-[#1A1A1A] text-slate-800 dark:text-slate-100 font-mono"
                title="Select any custom date to inspect dispatches"
              />
              {selectedHistoricalDate && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedHistoricalDate(null);
                    setSelectedView('Today Shipped');
                    setCategoryFilter('ALL');
                  }}
                  className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-800 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-lg border border-blue-200/80 dark:border-blue-800/60 transition-colors"
                >
                  ↺ Today
                </button>
              )}
            </div>
          </div>

          {/* Day Cards Grid */}
          <div className="w-full overflow-x-auto min-w-0 pb-1">
            <div
              className={`grid gap-2 ${
                displayHistoryDays.length <= 6
                  ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-6 min-w-full'
                  : 'grid-cols-2 sm:grid-cols-4 md:grid-cols-7 min-w-[720px] md:min-w-0'
              }`}
            >
              {displayHistoryDays.map((day) => {
                const isSelected = selectedHistoricalDate
                  ? selectedHistoricalDate === day.dateIso
                  : day.isToday && selectedView === 'Today Shipped';
                return (
                  <button
                    key={day.dateIso}
                    type="button"
                    onClick={() => {
                      if (day.isToday && selectedHistoricalDate === day.dateIso) {
                        setSelectedHistoricalDate(null);
                      } else {
                        setSelectedHistoricalDate(day.dateIso);
                      }
                      setSelectedView('Today Shipped');
                      setCategoryFilter('ALL');
                    }}
                    className={`p-2.5 rounded-2xl border text-left transition-all min-w-0 w-full overflow-hidden ${
                      isSelected
                        ? 'bg-blue-50/90 dark:bg-blue-950/40 border-blue-400 dark:border-blue-500 ring-2 ring-blue-500/20 shadow-xs'
                        : 'bg-slate-50/70 dark:bg-[#121212] border-slate-200/80 dark:border-[#1F1F1F] hover:bg-slate-100 dark:hover:bg-[#171717] hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between min-w-0 gap-1">
                      <span className={`text-[11px] font-black truncate ${isSelected ? 'text-blue-900 dark:text-blue-300' : 'text-slate-800 dark:text-slate-100'}`}>
                        {day.dayName.slice(0, 3)}
                      </span>
                      {day.isToday && (
                        <span className="text-[11px] font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded-full shrink-0">
                          Today
                        </span>
                      )}
                      {day.isPrevDay && !day.isToday && (
                        <span className="text-[11px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded-full shrink-0">
                          Prev
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5 truncate">
                      {day.dateLabel.includes(',') ? day.dateLabel.split(',')[1].trim() : day.dateIso.slice(5)}
                    </div>
                    <div className="mt-1 flex items-baseline justify-between text-[11px] min-w-0 gap-1">
                      <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1 min-w-0 truncate">
                        <span>📦 {day.orderCount}</span>
                        {day.exchangeCount !== undefined && day.exchangeCount > 0 && (
                          <span
                            className="text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60 shrink-0"
                            title={`${day.exchangeCount} exchange replacement parcel(s)`}
                          >
                            🔄 {day.exchangeCount}
                          </span>
                        )}
                      </span>
                      <span className="font-semibold text-slate-600 dark:text-slate-400 shrink-0">
                        ৳{Math.round(day.revenue / 1000)}k
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ── 5 Operational KPI Cards + Performance Outlook Snapshot Region ── */}
      <div ref={snapshotRef} className="space-y-4 sm:space-y-6">
      {/* ── 5 Operational KPI Cards (Top Row: Pixel-Matched to DEEN-OPS Screenshot) ── */}
      <div className="snapshot-kpi-grid grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5 pb-1">
        {/* Card 1: SHIPPED ITEMS - TODAY */}
        <div className="kpi-card min-w-0 bg-white dark:bg-black rounded-2xl p-3.5 sm:p-4.5 xl:p-5 border border-slate-200/90 dark:border-[#1F1F1F] shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex items-start justify-between min-w-0">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider truncate">
              {selectedHistoricalDate
                ? `Shipped Items (${report.refDayName.slice(0, 3)} ${report.referenceDate.slice(5)})`
                : channelFilter === 'POS'
                ? 'Outlet Units Sold - Today'
                : selectedView === 'Queue'
                ? 'Queue Items - Waiting & Hold'
                : (selectedView === "Today's Orders" ? "Today's Items - Total" : 'Shipped Items - Today')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50/80 dark:bg-[#121212] border border-sky-100 dark:border-[#222222] flex items-center justify-center text-sm shadow-2xs shrink-0">
              📦
            </div>
          </div>

          <div className="mt-1 mb-2 min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap min-w-0">
              <div
                className="kpi-metric-number text-xl sm:text-2xl xl:text-3xl font-black text-slate-900 dark:text-white tracking-tight font-headline group-hover:scale-[1.03] transition-transform duration-300 origin-left truncate block"
                title={`${report.shippedItems.value} shipped items`}
              >
                {report.shippedItems.value}
              </div>
              {report.exchangeStats.itemsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setCourierFilter((prev) => (prev === 'EXCHANGES_ONLY' ? 'ALL' : 'EXCHANGES_ONLY'))}
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full border transition-all flex items-center gap-1 shadow-2xs shrink-0 ${
                    courierFilter === 'EXCHANGES_ONLY'
                      ? 'bg-purple-600 text-white border-purple-700 ring-2 ring-purple-500/30'
                      : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/90 dark:border-purple-800/80 hover:bg-purple-100 dark:hover:bg-purple-900/50'
                  }`}
                  title={`${report.exchangeStats.itemsCount} exchange replacement piece(s). Click to filter.`}
                >
                  <span>🔄</span>
                  <span>+{report.exchangeStats.itemsCount} exch pc{report.exchangeStats.itemsCount > 1 ? 's' : ''}</span>
                </button>
              )}
            </div>

            <div className="mt-1.5 min-w-0">
              <span
                className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border truncate ${
                  report.shippedItems.isPositive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/80'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200/80 dark:border-rose-800/80'
                }`}
              >
                {report.shippedItems.deltaFormatted}
              </span>
            </div>
          </div>

          <div className="pt-1 -mx-2 -mb-2">
            <KpiSparkline
              data={report.shippedItems.sparkline}
              labels={kpiDayLabels}
              valueSuffix=" pcs"
              color="#f97316"
              gradientId="kpi-sparkline-items"
              fillOpacity={0.25}
              height={34}
            />
          </div>
        </div>

        {/* Card 2: SALES REVENUE */}
        <div className="kpi-card min-w-0 bg-white dark:bg-black rounded-2xl p-3.5 sm:p-4.5 xl:p-5 border border-slate-200/90 dark:border-[#1F1F1F] shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex items-start justify-between min-w-0">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider truncate">
              {selectedHistoricalDate
                ? `Sales Revenue (${report.refDayName.slice(0, 3)} ${report.referenceDate.slice(5)})`
                : channelFilter === 'POS'
                ? 'Outlet Sales Revenue - Today'
                : selectedView === 'Queue'
                ? 'Queue Value - Total'
                : (selectedView === "Today's Orders" ? "Today's Revenue - Total" : 'Sales Revenue - Today')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50/80 dark:bg-[#121212] border border-sky-100 dark:border-[#222222] flex items-center justify-center text-sky-600 dark:text-sky-400 font-bold text-sm shadow-2xs shrink-0">
              ৳
            </div>
          </div>

          <div className="mt-1 mb-2 min-w-0">
            <div
              className="kpi-metric-number text-xl sm:text-2xl xl:text-3xl font-black text-slate-900 dark:text-white tracking-tight font-headline group-hover:scale-[1.03] transition-transform duration-300 origin-left truncate block"
              title={`${report.salesRevenue.value} sales revenue`}
            >
              {report.salesRevenue.value}
            </div>

            <div className="mt-1 flex items-center gap-1.5 flex-wrap min-w-0 text-[11px] font-mono">
              {typeof report.salesRevenue.profitPercent === 'number' ? (
                <span
                  className={`font-bold ${
                    report.salesRevenue.profitPercent < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                  title={`Gross Profit: TK ${(report.salesRevenue.profitAmount ?? 0).toLocaleString()} • Actual COGS: TK ${(report.salesRevenue.totalCogs ?? 0).toLocaleString()} (${report.salesRevenue.cogsCoveragePercent ?? 0}% catalog coverage)`}
                >
                  Profit: {report.salesRevenue.profitPercent.toFixed(1)}% (TK {(report.salesRevenue.profitAmount ?? 0).toLocaleString()})
                </span>
              ) : report.salesRevenue.rawValue > 0 ? (
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  Profit: didn&apos;tget
                </span>
              ) : (
                <span className="text-slate-600 dark:text-slate-400">Profit: 0.0%</span>
              )}
              {typeof report.salesRevenue.cogsCoveragePercent === 'number' &&
                report.salesRevenue.cogsCoveragePercent > 0 &&
                report.salesRevenue.cogsCoveragePercent < 100 && (
                  <span className="text-[11px] text-slate-600 dark:text-slate-400">
                    ({report.salesRevenue.cogsCoveragePercent}% cov)
                  </span>
                )}
            </div>

            <div className="mt-1.5 min-w-0">
              <span
                className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border truncate ${
                  report.salesRevenue.isPositive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/80'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200/80 dark:border-rose-800/80'
                }`}
              >
                {report.salesRevenue.deltaFormatted}
              </span>
            </div>
          </div>

          <div className="pt-1 -mx-2 -mb-2">
            <KpiSparkline
              data={report.salesRevenue.sparkline}
              labels={kpiDayLabels}
              valuePrefix="৳"
              color="#e11d48"
              gradientId="kpi-sparkline-revenue"
              fillOpacity={0.25}
              height={34}
            />
          </div>
        </div>

        {/* Card 3: SHIPPED ORDERS */}
        <div className="kpi-card min-w-0 bg-white dark:bg-black rounded-2xl p-3.5 sm:p-4.5 xl:p-5 border border-slate-200/90 dark:border-[#1F1F1F] shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex items-start justify-between min-w-0">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider truncate">
              {selectedHistoricalDate
                ? `Shipped Orders (${report.refDayName.slice(0, 3)} ${report.referenceDate.slice(5)})`
                : channelFilter === 'POS'
                ? 'Outlet Transactions - Today'
                : selectedView === 'Queue'
                ? 'Queue Orders - Total'
                : (selectedView === "Today's Orders" ? "Today's Orders - Total" : 'Shipped Orders - Today')}
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50/80 dark:bg-[#121212] border border-sky-100 dark:border-[#222222] flex items-center justify-center text-sm shadow-2xs shrink-0">
              🚚
            </div>
          </div>

          <div className="mt-1 mb-2 min-w-0">
            <div className="flex items-baseline gap-2 flex-wrap min-w-0">
              <div
                className="kpi-metric-number text-xl sm:text-2xl xl:text-3xl font-black text-slate-900 dark:text-white tracking-tight font-headline group-hover:scale-[1.03] transition-transform duration-300 origin-left truncate block"
                title={`${report.shippedOrders.value} shipped orders`}
              >
                {report.shippedOrders.value}
              </div>
              {report.exchangeStats.count > 0 ? (
                <button
                  type="button"
                  onClick={() => setCourierFilter((prev) => (prev === 'EXCHANGES_ONLY' ? 'ALL' : 'EXCHANGES_ONLY'))}
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full border transition-all flex items-center gap-1 shadow-2xs shrink-0 ${
                    courierFilter === 'EXCHANGES_ONLY'
                      ? 'bg-purple-600 text-white border-purple-700 ring-2 ring-purple-500/30'
                      : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/90 dark:border-purple-800/80 hover:bg-purple-100 dark:hover:bg-purple-900/50'
                  }`}
                  title={`${report.exchangeStats.count} exchange replacement order(s) dispatched. Click to filter.`}
                >
                  <span>🔄</span>
                  <span>+{report.exchangeStats.count} exch</span>
                </button>
              ) : report.exchangeStats.originalExchangedOrders.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setCourierFilter((prev) => (prev === 'EXCHANGES_ONLY' ? 'ALL' : 'EXCHANGES_ONLY'))}
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full border transition-all flex items-center gap-1 shadow-2xs shrink-0 ${
                    courierFilter === 'EXCHANGES_ONLY'
                      ? 'bg-purple-600 text-white border-purple-700 ring-2 ring-purple-500/30'
                      : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/90 dark:border-purple-800/80 hover:bg-purple-100 dark:hover:bg-purple-900/50'
                  }`}
                  title={`${report.exchangeStats.originalExchangedOrders.length} past order(s) updated to Exchanged today. Click to filter.`}
                >
                  <span>🔄</span>
                  <span>{report.exchangeStats.originalExchangedOrders.length} swapped</span>
                </button>
              ) : null}
            </div>

            <div className="mt-1.5 min-w-0">
              <span
                className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border truncate ${
                  report.shippedOrders.isPositive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/80'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200/80 dark:border-rose-800/80'
                }`}
              >
                {report.shippedOrders.deltaFormatted}
              </span>
            </div>
          </div>

          <div className="pt-1 -mx-2 -mb-2">
            <KpiSparkline
              data={report.shippedOrders.sparkline}
              labels={kpiDayLabels}
              valueSuffix=" pkgs"
              color="#3b82f6"
              gradientId="kpi-sparkline-orders"
              fillOpacity={0.25}
              height={34}
            />
          </div>
        </div>

        {/* Card 4: BASKET SIZE */}
        <div className="kpi-card min-w-0 bg-white dark:bg-black rounded-2xl p-3.5 sm:p-4.5 xl:p-5 border border-slate-200/90 dark:border-[#1F1F1F] shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex items-start justify-between min-w-0">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider truncate">
              {selectedHistoricalDate ? `Basket Size (${report.refDayName.slice(0, 3)})` : 'Basket Size'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50/80 dark:bg-[#121212] border border-sky-100 dark:border-[#222222] flex items-center justify-center text-sm shadow-2xs shrink-0">
              🛍️
            </div>
          </div>

          <div className="mt-1 mb-2 min-w-0">
            <div
              className="kpi-metric-number text-xl sm:text-2xl xl:text-3xl font-black text-slate-900 dark:text-white tracking-tight font-headline group-hover:scale-[1.03] transition-transform duration-300 origin-left truncate block"
              title={`${report.basketSize.value} average basket size`}
            >
              {report.basketSize.value}
            </div>

            <div className="mt-1.5 min-w-0">
              <span
                className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border truncate ${
                  report.basketSize.isPositive
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/80'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border-rose-200/80 dark:border-rose-800/80'
                }`}
              >
                {report.basketSize.deltaFormatted}
              </span>
            </div>
          </div>

          <div className="pt-1 -mx-2 -mb-2">
            <KpiSparkline
              data={report.basketSize.sparkline}
              labels={kpiDayLabels}
              valuePrefix="৳"
              color="#eab308"
              gradientId="kpi-sparkline-basket"
              fillOpacity={0.25}
              height={34}
            />
          </div>
        </div>

        {/* Card 5: CUSTOMER MIX */}
        <div className="kpi-card min-w-0 bg-white dark:bg-black rounded-2xl p-3.5 sm:p-4.5 xl:p-5 border border-slate-200/90 dark:border-[#1F1F1F] shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="flex items-start justify-between min-w-0">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider truncate">
              {selectedHistoricalDate ? `Customer Mix (${report.refDayName.slice(0, 3)})` : 'Customer Mix'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-50/80 dark:bg-[#121212] border border-sky-100 dark:border-[#222222] flex items-center justify-center text-sm shadow-2xs shrink-0">
              👥
            </div>
          </div>

          <div className="mt-1 mb-2 min-w-0">
            <div
              className="kpi-metric-number text-lg sm:text-xl xl:text-2xl font-black text-slate-900 dark:text-white tracking-tight font-headline group-hover:scale-[1.03] transition-transform duration-300 origin-left truncate block"
              title={`${report.customerMix.newCount} New / ${report.customerMix.retCount} Ret`}
            >
              {report.customerMix.newCount} New / {report.customerMix.retCount} Ret
            </div>

            <div className="mt-1.5 min-w-0">
              <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full border bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200/80 dark:border-emerald-800/80 truncate max-w-full">
                {report.customerMix.deltaNew >= 0 ? '▲ +' : '▼ '}{report.customerMix.deltaNew} New vs {report.shippedItems.prevDayName.replace('-Day Avg', 'D Avg')} ({report.customerMix.prevNew}N / {report.customerMix.prevRet}R)
              </span>
            </div>
          </div>

          <div className="pt-1 -mx-2 -mb-2">
            <KpiSparkline
              data={report.customerMix.sparkline}
              labels={kpiDayLabels}
              valueSuffix="% New"
              color="#a855f7"
              gradientId="kpi-sparkline-cust"
              fillOpacity={0.3}
              height={34}
            />
          </div>
        </div>
      </div>

      {/* ── Performance Outlook & Category Analytics ── */}
      <LiveOpsAnalyticsSection
        report={report}
        selectedHistoricalDate={selectedHistoricalDate}
        channelFilter={channelFilter}
        posBranchFilter={posBranchFilter}
        selectedView={selectedView}
        showSubCategory={showSubCategory}
        onToggleSubCategory={() => {
          setShowSubCategory((prev) => !prev);
          setCategoryFilter('ALL');
        }}
        activeCategoryItems={activeCategoryItems}
        categoryFilter={categoryFilter}
        onSelectCategory={(cat) => setCategoryFilter((prev) => (prev === cat ? 'ALL' : cat))}
        resolvedCardMinHeight={resolvedCardMinHeight}
        barChartSize={barChartSize}
        barChartCustomHeight={barChartCustomHeight}
        onSetSizeMode={handleSetSizeMode}
        onAdjustHeight={handleAdjustHeight}
        onOpenVolumeModal={() => setIsVolumeModalOpen(true)}
        onCaptureSnapshot={handleCaptureSnapshot}
        isCapturingSnapshot={isCapturingSnapshot}
        snapshotCaptured={snapshotCaptured}
      />
      </div>

      {/* ── Fullscreen Modal for Sales Volume by Category ── */}
      <LiveOpsVolumeModal
        isOpen={isVolumeModalOpen}
        onClose={() => setIsVolumeModalOpen(false)}
        showSubCategory={showSubCategory}
        selectedHistoricalDate={selectedHistoricalDate}
        refDayName={report.refDayName}
        referenceDate={report.referenceDate}
        activeCategoryItems={activeCategoryItems}
        avgUnitsSold={report.avgUnitsSold}
        categoryFilter={categoryFilter}
        onToggleCategory={(cat) => setCategoryFilter((prev) => (prev === cat ? 'ALL' : cat))}
      />




      {/* ── Executive Operations Briefing Panel (7-Day Performance Analysis) ── */}
      <LiveOpsBriefingPanel
        report={report}
        selectedHistoricalDate={selectedHistoricalDate}
        briefingViewMode={briefingViewMode}
        setBriefingViewMode={setBriefingViewMode}
        briefingCopied={briefingCopied}
        onCopyBriefing={() => {
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(report.executiveBriefing.clipboardText);
            setBriefingCopied(true);
            setTimeout(() => setBriefingCopied(false), 2500);
          }
        }}
        onExportExcel={handleExportExcel}
        onExportAll7DaysExcel={handleExportAll7DaysExcel}
        onExportHtml={handleExportHtml}
        onFilterByProduct={(name) => setSearchQuery(name)}
      />
      {/* ── Real-Time Orders Manifest & Shipped Ledger ── */}
      <LiveOpsLedgerTable
        report={report}
        selectedView={selectedView}
        channelFilter={channelFilter}
        setChannelFilter={setChannelFilter}
        posBranchFilter={posBranchFilter}
        setPosBranchFilter={setPosBranchFilter}
        pipelineFilter={pipelineFilter}
        setPipelineFilter={setPipelineFilter}
        courierFilter={courierFilter}
        setCourierFilter={setCourierFilter}
        ledgerViewMode={ledgerViewMode}
        setLedgerViewMode={setLedgerViewMode}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        uniqueCategories={uniqueCategories}
        filteredOrders={filteredOrders}
        filteredOrderWiseGroups={filteredOrderWiseGroups}
        orderWiseVirtualizer={orderWiseVirtualizer}
        itemWiseVirtualizer={itemWiseVirtualizer}
        tableContainerRef={tableContainerRef}
        expandedOrderIds={expandedOrderIds}
        toggleOrderExpanded={toggleOrderExpanded}
        toggleAllExpanded={toggleAllExpanded}
        webhookUpdatesCount={webhookUpdatesCount}
        handleExportExcel={handleExportExcel}
        handleExportCsv={handleExportCsv}
        handleExportHtml={handleExportHtml}
        setSelectedDetailOrder={setSelectedDetailOrder}
        getRatingForPhone={getRatingForPhone}
      />

      {/* ── Order Telemetry Inspection Modal ── */}
      <LiveOpsOrderModal
        selectedDetailOrder={selectedDetailOrder}
        onClose={() => setSelectedDetailOrder(null)}
        modalOrderGroup={modalOrderGroup}
        getRatingForPhone={getRatingForPhone}
        aiRtoLoading={aiRtoLoading}
        aiRtoResult={aiRtoResult}
        onRunAiRtoCheck={handleRunAiRtoCheck}
        copiedOrderId={copiedOrderId}
        onCopyMessage={(oid, msg) => {
          navigator.clipboard.writeText(msg);
          setCopiedOrderId(oid);
          setTimeout(() => setCopiedOrderId(null), 2500);
        }}
        onSelectOrder={onSelectOrder}
      />
    </div>
  );
}
