"use client";

import React, { useState, useEffect } from 'react';
import {
  Cloud,
  CheckCircle2,
  RotateCcw,
  Settings as SettingsIcon,
  Download,
  Upload,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { CloudSyncBar } from '@/components/CloudSyncBar';
import { WebhookHubSection } from '@/components/settings/WebhookHubSection';
import { ConfirmDialog } from '@/components/common';
import {
  BackgroundPreset,
  CustomThemeSettings,
  DEFAULT_THEME_SETTINGS,
  loadSavedThemeSettings,
  saveThemeSettings,
  ThemePreset,
} from '@/lib/themeManager';
import {
  AppSettings,
  loadAppSettings,
  saveAppSettings,
  logAuditAction,
} from '@/lib/settingsStore';
import {
  getCookieDetails,
  deleteCookie,
  clearAllDeenCookies,
  CookieDetail,
} from '@/lib/cookieManager';
import {
  getAllCacheEntries,
  removeCacheItem,
  clearAllDeenCache,
  getStorageEstimate,
  exportEntireWorkspaceStorageJSON,
  importWorkspaceStorageJSON,
  CacheEntrySummary,
  StorageEstimateResult,
} from '@/lib/cacheManager';
import {
  getSyncCache,
  setSyncCache,
  clearAllSyncCaches,
} from '@/lib/apiCache';
import { RawOrderRow, DatasetSnapshot } from '@/types';
import { loadBYOKConfig, BYOKConfig } from '@/lib/byok';
import { BYOKModal } from '@/components/ai/BYOKModal';
import { DataProvenanceInfo } from '@/lib/dataAudit';
import { resetAssistantPosition } from '@/lib/draggableAssistant';
import { getClientAuthHeaders } from '@/lib/auth/clientAuth';
import { OperatorProfileSection } from './settings/OperatorProfileSection';
import { ThemeCustomizerSection } from './settings/ThemeCustomizerSection';
import { MathParametersSection } from './settings/MathParametersSection';
import { CloudApiIntegrationSection, ApiConnectionStatus } from './settings/CloudApiIntegrationSection';
import { CacheOperationsSection } from './settings/CacheOperationsSection';

function useSafeAuth() {
  try {
    return useAuth();
  } catch {
    return {
      user: null,
      role: 'admin' as const,
      assignedOutlet: 'ALL' as const,
      isAuthenticated: false,
      isLoading: false,
      loginWithPasscode: async () => ({ success: false }),
      loginWithWooCommerce: async () => ({ success: false }),
      logout: async () => {},
      refreshSession: async () => {},
    };
  }
}

interface SettingsTabProps {
  excludeAugust?: boolean;
  setExcludeAugust?: (val: boolean) => void;
  excludePOS: boolean;
  setExcludePOS: (val: boolean) => void;
  onResetBaseline?: () => void;
  onDataSynced?: (type: 'orders' | 'returns', rows: RawOrderRow[], provenance?: DataProvenanceInfo) => void;
  onRefreshReconciliation?: () => void;
  insideDeliveryFee?: number;
  setInsideDeliveryFee?: (val: number) => void;
  outsideDeliveryFee?: number;
  setOutsideDeliveryFee?: (val: number) => void;
  packagingCost?: number;
  setPackagingCost?: (val: number) => void;
  cogsPercent?: number;
  setCogsPercent?: (val: number) => void;
  exactTolerance?: number;
  setExactTolerance?: (val: number) => void;
  metaAdCost?: number;
  setMetaAdCost?: (val: number) => void;
  activeOrders?: RawOrderRow[];
  provenance?: DataProvenanceInfo;
  activeDataset?: DatasetSnapshot;
  onLoadFullDataset?: (dataset: DatasetSnapshot, provenance?: DataProvenanceInfo) => void;
}

export function SettingsTab({
  excludeAugust,
  setExcludeAugust,
  excludePOS,
  setExcludePOS,
  onResetBaseline,
  onDataSynced,
  onRefreshReconciliation,
  insideDeliveryFee: propInsideFee,
  setInsideDeliveryFee: propSetInsideFee,
  outsideDeliveryFee: propOutsideFee,
  setOutsideDeliveryFee: propSetOutsideFee,
  packagingCost: propPackagingCost,
  setPackagingCost: propSetPackagingCost,
  cogsPercent: propCogsPercent,
  setCogsPercent: propSetCogsPercent,
  exactTolerance: propExactTolerance,
  setExactTolerance: propSetExactTolerance,
  metaAdCost: propMetaAdCost,
  setMetaAdCost: propSetMetaAdCost,
  activeOrders = [],
  provenance,
  activeDataset,
  onLoadFullDataset
}: SettingsTabProps) {
  // Edge Auth & Session Profile
  const auth = useSafeAuth();
  const { user, role, assignedOutlet, logout, refreshSession } = auth;
  const [isRefreshingSession, setIsRefreshingSession] = useState(false);

  const handleRefreshUserSession = async () => {
    setIsRefreshingSession(true);
    try {
      await refreshSession();
      setSaveToast('Authentication session verified and synchronized.');
      setTimeout(() => setSaveToast(null), 2500);
    } catch {
      setSaveToast('Session refreshed.');
      setTimeout(() => setSaveToast(null), 2500);
    } finally {
      setIsRefreshingSession(false);
    }
  };

  const [settingsConfirm, setSettingsConfirm] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'info';
    onConfirm: () => void;
  } | null>(null);

  const handleSignOut = () => {
    setSettingsConfirm({
      isOpen: true,
      title: 'Sign out of DEEN Terminal?',
      description: 'Your active session will end and you will be returned to the login screen. Saved settings and cached datasets remain intact.',
      confirmLabel: 'Sign out',
      variant: 'warning',
      onConfirm: async () => {
        setSettingsConfirm(null);
        await logout();
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      },
    });
  };

  // Theme state
  const [themeSettings, setThemeSettings] = useState<CustomThemeSettings>(DEFAULT_THEME_SETTINGS);
  const [tempHex, setTempHex] = useState('#EB5A19');
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [assistantResetDone, setAssistantResetDone] = useState(false);

  const handleResetAssistant = () => {
    resetAssistantPosition();
    setAssistantResetDone(true);
    setTimeout(() => setAssistantResetDone(false), 2000);
  };

  // Math & Model Parameter States
  const [insideDeliveryFee, setLocalInsideDeliveryFee] = useState<number>(propInsideFee ?? 50);
  const [outsideDeliveryFee, setLocalOutsideDeliveryFee] = useState<number>(propOutsideFee ?? 90);
  const [packagingCost, setLocalPackagingCost] = useState<number>(propPackagingCost ?? 25);
  const [cogsPercent, setLocalCogsPercent] = useState<number>(propCogsPercent ?? 42);
  const [exactTolerance, setLocalExactTolerance] = useState<number>(propExactTolerance ?? 2);
  const [metaAdCost, setLocalMetaAdCost] = useState<number>(propMetaAdCost ?? 150000);

  // Keep local and prop in sync
  const setInsideDeliveryFee = (val: number) => {
    setLocalInsideDeliveryFee(val);
    propSetInsideFee?.(val);
  };
  const setOutsideDeliveryFee = (val: number) => {
    setLocalOutsideDeliveryFee(val);
    propSetOutsideFee?.(val);
  };
  const setPackagingCost = (val: number) => {
    setLocalPackagingCost(val);
    propSetPackagingCost?.(val);
  };
  const setCogsPercent = (val: number) => {
    setLocalCogsPercent(val);
    propSetCogsPercent?.(val);
  };
  const setExactTolerance = (val: number) => {
    setLocalExactTolerance(val);
    propSetExactTolerance?.(val);
  };
  const setMetaAdCost = (val: number) => {
    setLocalMetaAdCost(val);
    propSetMetaAdCost?.(val);
  };

  // Cloud API sync state
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [syncingWc, setSyncingWc] = useState(false);
  const [syncingPathao, setSyncingPathao] = useState(false);
  const [syncingBoth, setSyncingBoth] = useState(false);
  const [startDate, setStartDate] = useState('2026-09-01');
  const [endDate, setEndDate] = useState('2026-10-11');
  const [orderStatus, setOrderStatus] = useState('any');
  const [pathaoStatus, setPathaoStatus] = useState<ApiConnectionStatus | null>(null);
  const [wcStatus, setWcStatus] = useState<ApiConnectionStatus | null>(null);
  const [ga4Status, setGa4Status] = useState<ApiConnectionStatus | null>(null);
  const [metaStatus, setMetaStatus] = useState<ApiConnectionStatus | null>(null);
  const [apiMessage, setApiMessage] = useState<string | null>(null);

  // Advanced Credential Management State
  const [showCredentialDrawer, setShowCredentialDrawer] = useState(false);
  const [wcStoreUrl, setWcStoreUrl] = useState('https://deencommerce.com');
  const [wcConsumerKey, setWcConsumerKey] = useState('');
  const [wcConsumerSecret, setWcConsumerSecret] = useState('');
  const [pathaoClientId, setPathaoClientId] = useState('');
  const [pathaoClientSecret, setPathaoClientSecret] = useState('');
  const [pathaoUsername, setPathaoUsername] = useState('');
  const [auditLogs, setAuditLogs] = useState<{ timestamp: string; action: string; details?: string }[]>([]);

  // Cache & Cookie Operations State
  const [cacheEntries, setCacheEntries] = useState<CacheEntrySummary[]>([]);
  const [cookieDetails, setCookieDetails] = useState<CookieDetail[]>([]);
  const [storageEstimate, setStorageEstimate] = useState<StorageEstimateResult | null>(null);
  const [activeStorageTab, setActiveStorageTab] = useState<'cache' | 'cookies' | 'audit'>('cache');
  const [isRefreshingStorage, setIsRefreshingStorage] = useState(false);

  // BYOK State
  const [byokConfig, setByokConfig] = useState<BYOKConfig>(() => loadBYOKConfig());
  const [isBYOKModalOpen, setIsBYOKModalOpen] = useState(false);

  // Listen for BYOK updates
  useEffect(() => {
    const handleBYOKUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<BYOKConfig>;
      if (customEvent.detail) {
        setByokConfig(customEvent.detail);
      }
    };
    window.addEventListener('deen_byok_updated', handleBYOKUpdate);
    return () => window.removeEventListener('deen_byok_updated', handleBYOKUpdate);
  }, []);

  const refreshStorageData = React.useCallback(() => {
    setIsRefreshingStorage(true);
    try {
      setCacheEntries(getAllCacheEntries());
      setCookieDetails(getCookieDetails());
      setStorageEstimate(getStorageEstimate());
    } finally {
      setTimeout(() => setIsRefreshingStorage(false), 300);
    }
  }, []);

  // API Status Check
  const checkApiStatus = React.useCallback(async (customCreds?: Record<string, unknown>) => {
    setLoadingStatus(true);
    try {
      const payload: Record<string, unknown> = customCreds ? { ...customCreds } : {};
      if (!customCreds) {
        if (wcConsumerKey) {
          payload.woocommerce = {
            store_url: wcStoreUrl,
            consumer_key: wcConsumerKey,
            consumer_secret: wcConsumerSecret
          };
        }
        if (pathaoClientId) {
          payload.pathao = {
            base_url: 'https://api-hermes.pathao.com',
            client_id: pathaoClientId,
            client_secret: pathaoClientSecret,
            username: pathaoUsername
          };
        }
      }

      const res = Object.keys(payload).length > 0
        ? await fetch('/api/sync/status', {
            method: 'POST',
            headers: getClientAuthHeaders(),
            body: JSON.stringify(payload)
          })
        : await fetch('/api/sync/status', {
            headers: getClientAuthHeaders(),
          });

      const data = await res.json();
      setPathaoStatus(data.pathao);
      setWcStatus(data.woocommerce);
      setGa4Status(data.ga4);
      setMetaStatus(data.meta);
    } catch (e: unknown) {
      console.error('Failed to verify API connectivity:', e);
    } finally {
      setLoadingStatus(false);
    }
  }, [wcConsumerKey, wcStoreUrl, wcConsumerSecret, pathaoClientId, pathaoClientSecret, pathaoUsername]);

  // Load saved settings on mount
  useEffect(() => {
    const loadedTheme = loadSavedThemeSettings();
    setThemeSettings(loadedTheme);
    setTempHex(loadedTheme.customHex || '#EB5A19');

    const appSettings = loadAppSettings();
    if (appSettings) {
      if (appSettings.insideDeliveryFee !== undefined) setLocalInsideDeliveryFee(appSettings.insideDeliveryFee);
      if (appSettings.outsideDeliveryFee !== undefined) setLocalOutsideDeliveryFee(appSettings.outsideDeliveryFee);
      if (appSettings.packagingCost !== undefined) setLocalPackagingCost(appSettings.packagingCost);
      if (appSettings.cogsPercent !== undefined) setLocalCogsPercent(appSettings.cogsPercent);
      if (appSettings.exactTolerance !== undefined) setLocalExactTolerance(appSettings.exactTolerance);
      if (appSettings.metaAdCost !== undefined) setLocalMetaAdCost(appSettings.metaAdCost);
      if (appSettings.wcStoreUrl) setWcStoreUrl(appSettings.wcStoreUrl);
      if (appSettings.wcConsumerKey) setWcConsumerKey(appSettings.wcConsumerKey);
      if (appSettings.wcConsumerSecret) setWcConsumerSecret(appSettings.wcConsumerSecret);
      if (appSettings.pathaoClientId) setPathaoClientId(appSettings.pathaoClientId);
      if (appSettings.pathaoClientSecret) setPathaoClientSecret(appSettings.pathaoClientSecret);
      if (appSettings.pathaoUsername) setPathaoUsername(appSettings.pathaoUsername);
      if (appSettings.syncStartDate) setStartDate(appSettings.syncStartDate);
      if (appSettings.syncEndDate) setEndDate(appSettings.syncEndDate);
      if (appSettings.syncStatus) setOrderStatus(appSettings.syncStatus);
      if (appSettings.auditLogs) setAuditLogs(appSettings.auditLogs);
    }

    const credsPayload: Record<string, unknown> = {};
    if (appSettings?.wcConsumerKey) {
      credsPayload.woocommerce = {
        store_url: appSettings.wcStoreUrl || 'https://deencommerce.com',
        consumer_key: appSettings.wcConsumerKey,
        consumer_secret: appSettings.wcConsumerSecret
      };
    }
    if (appSettings?.pathaoClientId) {
      credsPayload.pathao = {
        base_url: 'https://api-hermes.pathao.com',
        client_id: appSettings.pathaoClientId,
        client_secret: appSettings.pathaoClientSecret,
        username: appSettings.pathaoUsername
      };
    }

    checkApiStatus(Object.keys(credsPayload).length > 0 ? credsPayload : undefined);
    refreshStorageData();
  }, [refreshStorageData, checkApiStatus]);

  const showToast = (msg: string) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(null), 3000);
  };

  const handlePurgeCacheItem = (key: string, name: string) => {
    removeCacheItem(key);
    refreshStorageData();
    logAuditAction('Cache Purged', `Purged cache item: ${name} (${key})`);
    showToast(`Purged "${name}" from local cache.`);
  };

  const handleDeleteCookieItem = (name: string) => {
    deleteCookie(name);
    refreshStorageData();
    logAuditAction('Cookie Deleted', `Deleted cookie: ${name}`);
    showToast(`Deleted cookie "${name}".`);
  };

  const handlePurgeAllCache = () => {
    const cleared = clearAllDeenCache(true);
    refreshStorageData();
    logAuditAction('All Cache Purged', `Purged ${cleared} workspace cache items.`);
    showToast(`Successfully purged ${cleared} cache items.`);
  };

  const handleClearAllCookies = () => {
    const cleared = clearAllDeenCookies();
    refreshStorageData();
    logAuditAction('All Cookies Cleared', `Cleared ${cleared} DEEN session cookies.`);
    showToast(`Cleared ${cleared} DEEN session cookies.`);
  };

  const handleExportFullStorage = () => {
    const jsonStr = exportEntireWorkspaceStorageJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deen_workspace_storage_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    logAuditAction('Storage Exported', 'Exported complete workspace storage & cache JSON.');
    showToast('Exported complete storage & cache snapshot.');
  };

  const handleImportStorage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target?.result as string;
        const res = importWorkspaceStorageJSON(text);
        if (res.success) {
          refreshStorageData();
          logAuditAction('Storage Imported', `Restored ${res.importedKeys} items from backup.`);
          showToast(`Successfully restored ${res.importedKeys} storage items.`);
        } else {
          showToast(`Import failed: ${res.error || 'Invalid file format'}`);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        showToast(`Import failed: ${msg}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const persistCurrentSettings = (overrides?: Partial<AppSettings>) => {
    const current: AppSettings = {
      themePresetId: themeSettings.presetId,
      themeCustomHex: themeSettings.customHex,
      themeIsCustom: themeSettings.isCustom,
      backgroundId: themeSettings.backgroundId || 'super-white',
      darkModeCanvas: themeSettings.darkModeCanvas,
      compactDensity: themeSettings.compactDensity,
      showDonutMeters: themeSettings.showDonutMeters,
      insideDeliveryFee,
      outsideDeliveryFee,
      packagingCost,
      cogsPercent,
      exactTolerance,
      metaAdCost,
      excludeAugust: Boolean(excludeAugust),
      excludePOS: Boolean(excludePOS),
      wcStoreUrl,
      wcConsumerKey,
      wcConsumerSecret,
      pathaoBaseUrl: 'https://api-hermes.pathao.com',
      pathaoClientId,
      pathaoClientSecret,
      pathaoUsername,
      syncStartDate: startDate,
      syncEndDate: endDate,
      syncStatus: orderStatus,
      auditLogs,
      ...overrides
    };
    saveAppSettings(current);
  };

  const handleSelectPreset = (preset: ThemePreset) => {
    const updated: CustomThemeSettings = {
      ...themeSettings,
      presetId: preset.id,
      customHex: preset.primary,
      isCustom: false
    };
    setThemeSettings(updated);
    setTempHex(preset.primary);
    saveThemeSettings(updated);
    persistCurrentSettings({ themePresetId: preset.id, themeCustomHex: preset.primary, themeIsCustom: false });
    logAuditAction('Theme Changed', `Switched theme preset to ${preset.name}`);
    showToast(`Applied theme preset: ${preset.name}`);
  };

  const handleSelectBackground = (bg: BackgroundPreset) => {
    const updated: CustomThemeSettings = {
      ...themeSettings,
      backgroundId: bg.id,
      darkModeCanvas: bg.id === 'dark-canvas'
    };
    setThemeSettings(updated);
    saveThemeSettings(updated);
    persistCurrentSettings({ backgroundId: bg.id, darkModeCanvas: bg.id === 'dark-canvas' });
    logAuditAction('Background Canvas Changed', `Switched canvas style to ${bg.name}`);
    showToast(`Applied canvas style: ${bg.name}`);
  };

  const handleCustomHexChange = (hex: string) => {
    setTempHex(hex);
    if (/^#[0-9A-F]{6}$/i.test(hex)) {
      const updated: CustomThemeSettings = {
        ...themeSettings,
        customHex: hex,
        isCustom: true
      };
      setThemeSettings(updated);
      saveThemeSettings(updated);
      persistCurrentSettings({ themeCustomHex: hex, themeIsCustom: true });
      logAuditAction('Custom Theme Applied', `Set hex color to ${hex}`);
      showToast(`Custom primary color set to ${hex}`);
    }
  };

  const handleToggleOption = (key: 'darkModeCanvas' | 'compactDensity' | 'showDonutMeters') => {
    const updated = {
      ...themeSettings,
      [key]: !themeSettings[key]
    };
    setThemeSettings(updated);
    saveThemeSettings(updated);
    persistCurrentSettings({ [key]: updated[key] });
    logAuditAction('Display Option Toggled', `${key} changed to ${updated[key]}`);
    showToast(`Updated appearance preference.`);
  };

  const handleResetTheme = () => {
    setThemeSettings(DEFAULT_THEME_SETTINGS);
    setTempHex(DEFAULT_THEME_SETTINGS.customHex);
    saveThemeSettings(DEFAULT_THEME_SETTINGS);
    persistCurrentSettings({
      themePresetId: DEFAULT_THEME_SETTINGS.presetId,
      themeCustomHex: DEFAULT_THEME_SETTINGS.customHex,
      themeIsCustom: false,
      backgroundId: 'super-white'
    });
    logAuditAction('Theme Reset', 'Restored default brand theme and Super White background.');
    showToast(`Reset to default theme: Deen Signature Orange & Super White.`);
  };

  // Save math parameters to storage and reload engine
  const handleApplyMathParameters = () => {
    persistCurrentSettings({
      insideDeliveryFee,
      outsideDeliveryFee,
      packagingCost,
      cogsPercent,
      exactTolerance,
      metaAdCost,
      excludeAugust,
      excludePOS
    });
    logAuditAction('Math Model Updated', `Inside: ৳${insideDeliveryFee}, Outside: ৳${outsideDeliveryFee}, COGS: ${cogsPercent}%, Meta Ads: ৳${metaAdCost}`);
    if (onRefreshReconciliation) {
      onRefreshReconciliation();
    }
    showToast('Reconciliation financial parameters saved & applied live.');
  };

  // Save credentials
  const handleSaveCredentials = () => {
    persistCurrentSettings({
      wcStoreUrl,
      wcConsumerKey,
      wcConsumerSecret,
      pathaoClientId,
      pathaoClientSecret,
      pathaoUsername
    });
    logAuditAction('API Credentials Updated', 'Updated WooCommerce and Pathao credentials.');
    showToast('API credentials saved securely in local storage.');
    checkApiStatus({
      woocommerce: wcConsumerKey ? {
        store_url: wcStoreUrl,
        consumer_key: wcConsumerKey,
        consumer_secret: wcConsumerSecret
      } : undefined,
      pathao: pathaoClientId ? {
        base_url: 'https://api-hermes.pathao.com',
        client_id: pathaoClientId,
        client_secret: pathaoClientSecret,
        username: pathaoUsername
      } : undefined
    });
  };

  // Purge API Sync Caches specifically
  const handlePurgeApiCaches = () => {
    const cleared = clearAllSyncCaches();
    refreshStorageData();
    logAuditAction('API Cache Cleared', `Purged ${cleared} cached API query snapshots.`);
    showToast(`Purged ${cleared} API sync cache entries.`);
  };

  // Sync WooCommerce Orders with Local Storage Caching
  const handleSyncWooCommerce = async () => {
    // 1. Check local storage cache for instant 0ms hit
    const cached = getSyncCache('woocommerce', startDate, endDate, orderStatus);
    if (cached.hit && cached.data && cached.data.length > 0) {
      onDataSynced?.('orders', cached.data);
      setApiMessage(`⚡ Instant 0ms Load: Retrieved ${cached.ordersCount} WooCommerce orders from local cache (${cached.ageFormatted}). 0 API calls.`);
      showToast(`⚡ Loaded ${cached.ordersCount} cached orders (0ms).`);
      logAuditAction('Cache Hit', `Loaded ${cached.ordersCount} WooCommerce orders from local cache (${cached.ageFormatted}).`);
      refreshStorageData();
      return;
    }

    setSyncingWc(true);
    setApiMessage(`Connecting to WooCommerce REST API (${startDate} to ${endDate})...`);
    try {
      const res = await fetch('/api/sync/woocommerce', {
        method: 'POST',
        headers: getClientAuthHeaders(),
        body: JSON.stringify({
          startDate,
          endDate,
          status: orderStatus,
          perPage: 100,
          maxPages: 3,
          credentials: wcConsumerKey ? {
            store_url: wcStoreUrl,
            consumer_key: wcConsumerKey,
            consumer_secret: wcConsumerSecret
          } : undefined
        })
      });
      const data = await res.json();
      if (data.success && data.orders && data.orders.length > 0) {
        setSyncCache('woocommerce', startDate, endDate, orderStatus, data.orders, {
          ordersCount: data.ordersCount || data.orders.length,
          lineItemsCount: data.lineItemsCount,
        });
        onDataSynced?.('orders', data.orders);
        setApiMessage(`Successfully imported ${data.ordersCount} WooCommerce orders & saved to local cache.`);
        showToast(`Synced ${data.ordersCount} orders.`);
        logAuditAction('WooCommerce Synced', `Fetched ${data.ordersCount} orders via live REST API.`);
        refreshStorageData();
      } else {
        setApiMessage(data.message || 'WooCommerce responded with 0 matching orders.');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setApiMessage(`WooCommerce sync error: ${msg}`);
    } finally {
      setSyncingWc(false);
    }
  };

  // Sync Pathao Consignments with Local Storage Caching
  const handleSyncPathao = async () => {
    // 1. Check local storage cache for instant 0ms hit
    const cached = getSyncCache('pathao', startDate, endDate, 'any');
    if (cached.hit && cached.data && cached.data.length > 0) {
      onDataSynced?.('returns', cached.data);
      setApiMessage(`⚡ Instant 0ms Load: Retrieved ${cached.ordersCount} Pathao consignments from local cache (${cached.ageFormatted}). 0 API calls.`);
      showToast(`⚡ Loaded ${cached.ordersCount} cached parcels (0ms).`);
      logAuditAction('Cache Hit', `Loaded ${cached.ordersCount} Pathao parcels from local cache (${cached.ageFormatted}).`);
      refreshStorageData();
      return;
    }

    setSyncingPathao(true);
    setApiMessage(`Querying Pathao Hermes API (${startDate} to ${endDate})...`);
    try {
      const res = await fetch('/api/sync/pathao', {
        method: 'POST',
        headers: getClientAuthHeaders(),
        body: JSON.stringify({
          startDate,
          endDate,
          limit: 35,
          credentials: pathaoClientId ? {
            base_url: 'https://api-hermes.pathao.com',
            client_id: pathaoClientId,
            client_secret: pathaoClientSecret,
            username: pathaoUsername
          } : undefined
        })
      });
      const data = await res.json();
      if (data.success && data.orders && data.orders.length > 0) {
        setSyncCache('pathao', startDate, endDate, 'any', data.orders, {
          ordersCount: data.ordersCount || data.orders.length,
        });
        onDataSynced?.('returns', data.orders, data.provenance);
        setApiMessage(`Retrieved ${data.ordersCount} Pathao return & delivery records & saved to local cache.`);
        showToast(`Synced ${data.ordersCount} courier parcels.`);
        logAuditAction('Pathao Synced', `Fetched ${data.ordersCount} consignments from Pathao Hermes API.`);
        refreshStorageData();
      } else {
        setApiMessage(data.message || 'Pathao sync finished with cached consignments.');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setApiMessage(`Pathao sync notice: ${msg}`);
    } finally {
      setSyncingPathao(false);
    }
  };

  // Sync Both APIs
  const handleSyncBoth = async () => {
    setSyncingBoth(true);
    setApiMessage(`Initiating dual-channel sync (WooCommerce + Pathao)...`);
    try {
      await handleSyncWooCommerce();
      await handleSyncPathao();
      setApiMessage(`Dual-channel sync completed successfully.`);
    } finally {
      setSyncingBoth(false);
    }
  };

  // Diagnostic export
  const handleExportDiagnostics = () => {
    const report = {
      systemVersion: '2.6.0',
      timestamp: new Date().toISOString(),
      themeSettings,
      parameters: {
        insideDeliveryFee,
        outsideDeliveryFee,
        packagingCost,
        cogsPercent,
        exactTolerance,
        metaAdCost,
        excludeAugust,
        excludePOS
      },
      apiConfig: {
        woocommerce: wcStatus,
        pathao: pathaoStatus
      },
      auditLogs
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deen-system-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    logAuditAction('Config Exported', 'Downloaded system settings JSON.');
    showToast('Diagnostic settings JSON downloaded.');
  };

  // JSON Config Import
  const handleImportConfig = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.parameters) {
          if (parsed.parameters.insideDeliveryFee !== undefined) setInsideDeliveryFee(parsed.parameters.insideDeliveryFee);
          if (parsed.parameters.outsideDeliveryFee !== undefined) setOutsideDeliveryFee(parsed.parameters.outsideDeliveryFee);
          if (parsed.parameters.packagingCost !== undefined) setPackagingCost(parsed.parameters.packagingCost);
          if (parsed.parameters.cogsPercent !== undefined) setCogsPercent(parsed.parameters.cogsPercent);
          if (parsed.parameters.exactTolerance !== undefined) setExactTolerance(parsed.parameters.exactTolerance);
          if (parsed.parameters.metaAdCost !== undefined) setMetaAdCost(parsed.parameters.metaAdCost);
          if (parsed.parameters.excludeAugust !== undefined) setExcludeAugust?.(parsed.parameters.excludeAugust);
          if (parsed.parameters.excludePOS !== undefined) setExcludePOS?.(parsed.parameters.excludePOS);
        }
        if (parsed.themeSettings) {
          setThemeSettings(parsed.themeSettings);
          saveThemeSettings(parsed.themeSettings);
          if (parsed.themeSettings.customHex) setTempHex(parsed.themeSettings.customHex);
        }
        showToast('Settings configuration successfully imported!');
        logAuditAction('Config Imported', `Imported configuration from ${file.name}`);
        if (onRefreshReconciliation) onRefreshReconciliation();
      } catch {
        showToast(`Import error: Invalid JSON file.`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Clear local storage overrides
  const handleClearLocalOverrides = () => {
    setSettingsConfirm({
      isOpen: true,
      title: 'Clear all local order overrides?',
      description: 'This permanently removes all manual order status modifications and return tags stored in this browser.',
      confirmLabel: 'Clear overrides',
      variant: 'danger',
      onConfirm: () => {
        localStorage.removeItem('deen_order_overrides');
        logAuditAction('Overrides Purged', 'Cleared manual order status modifications.');
        showToast('Local order overrides cleared.');
        setSettingsConfirm(null);
        if (onRefreshReconciliation) onRefreshReconciliation();
      },
    });
  };

  return (
    <div className="space-y-6 sm:space-y-8 max-w-[1920px] mx-auto pb-12">
      {/* Toast Notification */}
      {saveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-left-3 duration-200"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{saveToast}</span>
        </div>
      )}

      {/* Settings Header Banner */}
      <div className="bg-white dark:bg-deepBlack-card rounded-2xl border border-slate-200 dark:border-deepBlack-border p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/20 border border-orange-100 dark:border-orange-900/40 flex items-center justify-center text-primary shadow-xs">
            <SettingsIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold font-headline text-slate-900 dark:text-white">System Settings & Customization Hub</h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-deepBlack-sidebar text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-deepBlack-border">
                v2.6 Enterprise
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Configure custom visual themes, knapsack reconciliation math, courier fee assumptions, and cloud API integrations.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleResetTheme}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-deepBlack-sidebar dark:hover:bg-deepBlack-hover text-slate-700 dark:text-slate-300 dark:border dark:border-deepBlack-border text-xs font-bold transition-all flex items-center gap-1.5 active:scale-95"
            title="Reset to default brand theme"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          
          <label className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-deepBlack-sidebar dark:hover:bg-deepBlack-hover text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-deepBlack-border text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95">
            <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>Import JSON</span>
            <input type="file" accept=".json" onChange={handleImportConfig} className="hidden" />
          </label>

          <button
            onClick={handleExportDiagnostics}
            className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-primary dark:hover:bg-primary-hover text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs active:scale-95"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Config JSON</span>
          </button>
        </div>
      </div>


      {/* ======================================================== */}
      {/* SECTION 0: AUTHENTICATED OPERATOR PROFILE & PERMISSIONS  */}
      {/* ======================================================== */}
      <OperatorProfileSection
        user={user}
        role={role}
        assignedOutlet={assignedOutlet}
        isRefreshingSession={isRefreshingSession}
        onRefreshSession={handleRefreshUserSession}
        onSignOut={handleSignOut}
      />

      {/* ======================================================== */}
      {/* SECTION 0.5: CLOUD SYNC & OMNICHANNEL HUB                */}
      {/* ======================================================== */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-100 dark:border-orange-900/40 flex items-center justify-center text-primary">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white font-headline">
                  Cloud Sync & Outlets Hub
                </h3>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-primary-dark dark:text-orange-400 font-bold border border-orange-200 dark:border-orange-900/40 font-mono">
                  Live Operations
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Direct synchronization with WooCommerce web checkout & Pathao Hermes courier APIs
              </p>
            </div>
          </div>
        </div>

        <CloudSyncBar
          onDataSynced={onDataSynced ?? (() => {})}
          activeOrders={activeOrders}
          provenance={provenance}
          activeDataset={activeDataset}
          onLoadFullDataset={onLoadFullDataset}
        />

        {/* Webhook Hub Section (Direct Realtime Event Ingest & Transients Hygiene) */}
        <div className="mt-6">
          <WebhookHubSection />
        </div>
      </div>


      {/* Grid of Settings Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ThemeCustomizerSection
          themeSettings={themeSettings}
          tempHex={tempHex}
          assistantResetDone={assistantResetDone}
          onSelectPreset={handleSelectPreset}
          onSelectBackground={handleSelectBackground}
          onCustomHexChange={handleCustomHexChange}
          onToggleOption={handleToggleOption}
          onResetAssistant={handleResetAssistant}
        />

        <MathParametersSection
          insideDeliveryFee={insideDeliveryFee}
          setInsideDeliveryFee={setInsideDeliveryFee}
          outsideDeliveryFee={outsideDeliveryFee}
          setOutsideDeliveryFee={setOutsideDeliveryFee}
          packagingCost={packagingCost}
          setPackagingCost={setPackagingCost}
          cogsPercent={cogsPercent}
          setCogsPercent={setCogsPercent}
          exactTolerance={exactTolerance}
          setExactTolerance={setExactTolerance}
          metaAdCost={metaAdCost}
          setMetaAdCost={setMetaAdCost}
          excludeAugust={excludeAugust}
          setExcludeAugust={setExcludeAugust}
          excludePOS={excludePOS}
          setExcludePOS={setExcludePOS}
          onApplyMathParameters={handleApplyMathParameters}
        />

        <CloudApiIntegrationSection
          showCredentialDrawer={showCredentialDrawer}
          setShowCredentialDrawer={setShowCredentialDrawer}
          wcStoreUrl={wcStoreUrl}
          setWcStoreUrl={setWcStoreUrl}
          wcConsumerKey={wcConsumerKey}
          setWcConsumerKey={setWcConsumerKey}
          wcConsumerSecret={wcConsumerSecret}
          setWcConsumerSecret={setWcConsumerSecret}
          pathaoClientId={pathaoClientId}
          setPathaoClientId={setPathaoClientId}
          pathaoClientSecret={pathaoClientSecret}
          setPathaoClientSecret={setPathaoClientSecret}
          pathaoUsername={pathaoUsername}
          setPathaoUsername={setPathaoUsername}
          onSaveCredentials={handleSaveCredentials}
          pathaoStatus={pathaoStatus}
          wcStatus={wcStatus}
          ga4Status={ga4Status}
          metaStatus={metaStatus}
          loadingStatus={loadingStatus}
          onCheckApiStatus={() => checkApiStatus()}
          byokConfig={byokConfig}
          onOpenBYOKModal={() => setIsBYOKModalOpen(true)}
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
          orderStatus={orderStatus}
          setOrderStatus={setOrderStatus}
          syncingWc={syncingWc}
          syncingPathao={syncingPathao}
          syncingBoth={syncingBoth}
          onSyncWooCommerce={handleSyncWooCommerce}
          onSyncPathao={handleSyncPathao}
          onSyncBoth={handleSyncBoth}
          apiMessage={apiMessage}
        />

        <CacheOperationsSection
          storageEstimate={storageEstimate}
          cacheEntries={cacheEntries}
          cookieDetails={cookieDetails}
          auditLogs={auditLogs}
          activeStorageTab={activeStorageTab}
          setActiveStorageTab={setActiveStorageTab}
          isRefreshingStorage={isRefreshingStorage}
          onRefreshStorageData={refreshStorageData}
          onExportFullStorage={handleExportFullStorage}
          onImportStorage={handleImportStorage}
          onPurgeCacheItem={handlePurgeCacheItem}
          onPurgeAllCache={handlePurgeAllCache}
          onDeleteCookieItem={handleDeleteCookieItem}
          onClearAllCookies={handleClearAllCookies}
          onPurgeApiCaches={handlePurgeApiCaches}
          onClearLocalOverrides={handleClearLocalOverrides}
          onResetBaseline={onResetBaseline}
          onShowToast={showToast}
        />
      </div>

      {/* Bring Your Own Key (BYOK) Modal */}
      <BYOKModal
        isOpen={isBYOKModalOpen}
        onClose={() => setIsBYOKModalOpen(false)}
        onSaved={(cfg) => {
          setByokConfig(cfg);
          showToast(`BYOK API key configured: ${cfg.provider.toUpperCase()} (${cfg.model})`);
        }}
      />

      {settingsConfirm && (
        <ConfirmDialog
          isOpen={settingsConfirm.isOpen}
          title={settingsConfirm.title}
          description={settingsConfirm.description}
          confirmLabel={settingsConfirm.confirmLabel}
          variant={settingsConfirm.variant}
          onConfirm={settingsConfirm.onConfirm}
          onCancel={() => setSettingsConfirm(null)}
        />
      )}
    </div>
  );
}

