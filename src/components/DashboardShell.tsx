"use client";

import React from 'react';
import dynamic from 'next/dynamic';
import { CheckCircle2, Calendar, RotateCcw, Scale, X } from 'lucide-react';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { DraggableAssistantButton } from '@/components/DraggableAssistantButton';
import { MobileBottomNav } from '@/components/MobileBottomNav';
import { OfflineBanner } from '@/components/common/OfflineBanner';
import { LoadingProgress } from '@/components/common/LoadingProgress';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorCard } from '@/components/common/ErrorCard';
import { useDashboardData } from '@/context/DashboardDataContext';
import { useDashboardUI } from '@/context/DashboardUIContext';
import { DEEN_COOKIE_KEYS, getCookie, setCookie } from '@/lib/cookieManager';
import type { RawOrderRow } from '@/types';

const CloudSyncBar = dynamic(() => import('@/components/CloudSyncBar').then((m) => m.CloudSyncBar), {
  ssr: false,
});

const FileDropzone = dynamic(() => import('@/components/FileDropzone').then((m) => m.FileDropzone), {
  ssr: false,
});

const DateRangeSelector = dynamic(
  () => import('@/components/DateRangeSelector').then((m) => m.DateRangeSelector),
  { ssr: false }
);

const SyncNotificationCenter = dynamic(
  () => import('@/components/notifications/SyncNotificationCenter').then((m) => m.SyncNotificationCenter),
  { ssr: false }
);

const DataProvenanceBanner = dynamic(
  () => import('@/components/DataProvenanceBanner').then((m) => m.DataProvenanceBanner),
  { ssr: false }
);

const SessionRecoveryModal = dynamic(
  () => import('@/components/common/SessionRecoveryModal').then((m) => m.SessionRecoveryModal),
  { ssr: false }
);

const SuccessCelebrationModal = dynamic(
  () => import('@/components/common/SuccessCelebrationModal').then((m) => m.SuccessCelebrationModal),
  { ssr: false }
);

const RealtimeSyncToast = dynamic(
  () => import('@/components/RealtimeSyncToast').then((m) => m.RealtimeSyncToast),
  { ssr: false }
);

const CopilotDrawer = dynamic(() => import('@/components/ai/CopilotDrawer').then((m) => m.CopilotDrawer), {
  ssr: false,
});

const WeekComparisonModal = dynamic(
  () => import('@/components/WeekComparisonModal').then((m) => m.WeekComparisonModal),
  { ssr: false }
);

const CommandPaletteModal = dynamic(
  () => import('@/components/CommandPaletteModal').then((m) => m.CommandPaletteModal),
  { ssr: false }
);

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const {
    isDashboardRoute,
    activeTab,
    handleSelectTab,
    setLedgerStatusFilter,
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
    isSessionRecoveryOpen,
    setIsSessionRecoveryOpen,
    celebrationModalData,
    setCelebrationModalData,
    dateScope,
    customDateRange,
    dateFilterResult,
    handleDateScopeChange,
    rawOrders,
    rawPathaoDelivery,
    rawReturns,
    rawPartials,
    rawExchanges,
    excludeAugust,
    handleToggleExcludeAugust,
    excludePOS,
    handleToggleExcludePOS,
    dataSourceMode,
    cloudApiDataset,
    dataSourceName,
    dataProvenance,
    isProcessing,
    initialLoading,
    statusMessage,
    setStatusMessage,
    result,
    handleResetBaseline,
    handleProcessUploadedFiles,
    handleLiveSyncData,
    handleSyncWooCommerceForScope,
    handleRefreshLiveData,
    handleLoadFullDataset,
    handleSwitchDataSource,
    handleApplyAgenticAction,
    handleExport,
    handleExportMonthlyNetSales,
    realtimeSync,
  } = useDashboardData();

  const {
    mobileMenuOpen,
    setMobileMenuOpen,
    isWeekComparisonOpen,
    setIsWeekComparisonOpen,
    comparisonMode,
    setComparisonMode,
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
  } = useDashboardUI();

  if (!isDashboardRoute) {
    return <>{children}</>;
  }

  const isStandaloneView =
    activeTab === 'tabSettings' ||
    activeTab === 'tabMarketingAnalytics' ||
    activeTab === 'tabCampaigns' ||
    activeTab === 'tabLiveOps';

  void getCookie;

  const persistTabCookie = (target: string) => {
    setCookie(DEEN_COOKIE_KEYS.ACTIVE_TAB, target, { days: 30 });
    handleSelectTab(target);
  };

  return (
    <div
      className="flex min-h-screen font-sans text-slate-900 transition-colors duration-200"
      style={{ backgroundColor: 'var(--bg-surface, #FFFFFF)' }}
    >
      {/* Branded Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={persistTabCookie}
        returnCount={result ? result.returnedItems.length : 0}
        mismatchCount={
          result
            ? result.courierMismatches.filter((m) => m.severity === 'CRITICAL' || m.severity === 'WARNING').length
            : 0
        }
        exchangeCount={result ? result.exchangedOrders.length : rawExchanges.length}
        pendingEventsCount={realtimeSync.pendingCount}
        activeSourceMode={dataSourceMode}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
      />

      {/* Main Content Area */}
      <div
        className="flex-1 flex flex-col min-w-0 transition-colors duration-200"
        style={{ backgroundColor: 'var(--bg-surface, #FFFFFF)' }}
      >
        {/* Skip Link for Keyboard Accessibility (WCAG 2.4.1 Bypass Blocks) */}
        <a
          href="#mainContent"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2.5 focus:bg-primary focus:text-white focus:font-bold focus:rounded-xl focus:shadow-2xl focus:outline-none focus:ring-2 focus:ring-white text-xs"
        >
          Skip to main content
        </a>
        <OfflineBanner />
        <Header
          onExport={handleExport}
          onExportMonthlyNetSales={handleExportMonthlyNetSales}
          hasData={result !== null}
          onResetBaseline={handleResetBaseline}
          dataSourceName={dataSourceName}
          activeSourceMode={dataSourceMode}
          onSwitchSourceMode={handleSwitchDataSource}
          hasCloudData={cloudApiDataset !== null && cloudApiDataset.orders.length > 0}
          onOpenSettings={() => handleSelectTab('tabSettings')}
          onOpenComparison={() => {
            setComparisonMode('week');
            setIsWeekComparisonOpen(true);
          }}
          onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
          mobileOpen={mobileMenuOpen}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenNotificationCenter={() => setIsNotificationCenterOpen(true)}
          onToggleCopilot={handleOpenCopilot}
          notificationCount={notificationCount}
          isDarkMode={isDarkMode}
          onToggleTheme={handleToggleTheme}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleCollapseSidebar={handleToggleSidebarCollapse}
        />

        <main
          id="mainContent"
          tabIndex={-1}
          aria-label="DEEN Commerce Sales & Fulfillment Dashboard"
          className="px-2 py-3.5 sm:px-6 sm:py-6 pb-20 md:pb-6 space-y-5 max-w-[1920px] mx-auto w-full transition-colors duration-200 outline-none"
          style={{ backgroundColor: 'var(--bg-surface, #FFFFFF)' }}
        >
          {/* Status Alert Toast — Floating non-layout-shifting overlay */}
          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 max-w-md bg-white/95 dark:bg-[#121212]/95 backdrop-blur-md border border-slate-200 dark:border-[#222] shadow-2xl px-4 py-3 rounded-2xl text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-2 duration-150"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="font-semibold truncate">{statusMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setStatusMessage(null)}
                aria-label="Dismiss status notification"
                className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs font-bold ml-1 shrink-0 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                title="Dismiss message"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Structured Error Recovery Card when an error message is active */}
          {statusMessage && /(error|failed|unable|denied|invalid)/i.test(statusMessage) && (
            <ErrorCard
              title="Data Load or Sync Issue"
              message={statusMessage}
              onRetry={() => setStatusMessage(null)}
              onFallbackBaseline={handleResetBaseline}
            />
          )}

          {/* Data Provenance & Temporal Scope Transparency Banner */}
          {result && !initialLoading && (
            <DataProvenanceBanner
              provenance={dataProvenance}
              dataSourceMode={dataSourceMode}
              totalOrders={rawOrders.length}
              matchedOrders={dateFilterResult.matchedOrders}
              activeScope={dateScope}
              dateScopeLabel={dateFilterResult.label}
              onSetScopeAll={() => handleDateScopeChange('all')}
              onResetBaseline={handleResetBaseline}
              onSwitchToApi={() => handleSwitchDataSource('API')}
            />
          )}

          {/* Cloud API Integration - shown only on initial empty state */}
          {dataSourceMode === 'API' && !isStandaloneView && activeTab !== 'tabExecutive' && !result && (
            <CloudSyncBar
              onDataSynced={handleLiveSyncData}
              activeOrders={rawOrders}
              provenance={dataProvenance}
              activeDataset={{
                orders: rawOrders,
                returns: rawReturns,
                partials: rawPartials,
                exchanges: rawExchanges,
                pathaoDelivery: rawPathaoDelivery,
                sourceName: dataSourceName,
              }}
              onLoadFullDataset={handleLoadFullDataset}
            />
          )}

          {/* Spreadsheet Upload Dropzones - shown only on Executive Overview or initial empty state */}
          {dataSourceMode === 'UPLOAD' &&
            !isStandaloneView &&
            activeTab !== 'tabInventory' &&
            (!result || activeTab === 'tabExecutive') && (
              <FileDropzone
                orderFiles={orderFiles}
                setOrderFiles={setOrderFiles}
                pathaoDeliveryFile={pathaoDeliveryFile}
                setPathaoDeliveryFile={setPathaoDeliveryFile}
                returnFile={returnFile}
                setReturnFile={setReturnFile}
                partialFile={partialFile}
                setPartialFile={setPartialFile}
                exchangeFile={exchangeFile}
                setExchangeFile={setExchangeFile}
                excludeAugust={excludeAugust}
                setExcludeAugust={handleToggleExcludeAugust}
                excludePOS={excludePOS}
                setExcludePOS={handleToggleExcludePOS}
                onProcess={handleProcessUploadedFiles}
                onLoadPreloadedData={handleResetBaseline}
                isProcessing={isProcessing}
                rawOrdersCount={rawOrders.length}
                dataSourceName={dataSourceName}
              />
            )}

          {/* Initial Loading State */}
          {initialLoading && activeTab !== 'tabLiveOps' && activeTab !== 'tabSettings' && (
            <div className="py-12">
              <LoadingProgress
                isLoading={initialLoading}
                message="Loading orders and reconciling settlements..."
              />
            </div>
          )}

          {/* Unified Date Range Sub-Header Context Bar */}
          {result && !initialLoading && activeTab !== 'tabSettings' && activeTab !== 'tabLiveOps' && (
            <div className="sticky top-16 z-20 bg-white/95 dark:bg-[#0A0A0A]/95 backdrop-blur-md rounded-2xl p-2 sm:p-2.5 md:px-4 md:py-3 border border-slate-200/90 dark:border-[#1F1F1F] shadow-xs flex flex-wrap items-center justify-between gap-2 sm:gap-3 transition-colors">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5 min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <div className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/60 dark:border-orange-800/40 flex items-center justify-center shrink-0 text-primary">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                    Period:
                  </span>
                </div>

                <DateRangeSelector
                  activeScope={dateScope}
                  customRange={customDateRange}
                  onScopeChange={handleDateScopeChange}
                  onSyncWooCommerce={handleSyncWooCommerceForScope}
                  isSyncing={isProcessing}
                  counts={dateFilterResult.counts}
                  subLabel={dateFilterResult.subLabel}
                  minDateIso={dateFilterResult.minDateIso}
                  maxDateIso={dateFilterResult.maxDateIso}
                  fileWeeks={dateFilterResult.fileWeeks}
                  availableMonths={dateFilterResult.availableMonths}
                  onOpenComparison={(mode) => {
                    setComparisonMode(mode || 'week');
                    setIsWeekComparisonOpen(true);
                  }}
                  align="left"
                />

                {(dateScope !== '30d' || customDateRange) && (
                  <button
                    type="button"
                    onClick={() => handleDateScopeChange('30d')}
                    className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-primary dark:hover:text-primary bg-slate-100 hover:bg-orange-50 dark:bg-[#171717] dark:hover:bg-orange-950/30 rounded-xl transition-colors border border-transparent hover:border-orange-200 dark:hover:border-orange-900/40 cursor-pointer shrink-0"
                    title="Reset date range to default (Last 30 Days)"
                  >
                    <RotateCcw className="w-3 h-3 text-slate-400 dark:text-slate-500" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
                <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#121212] px-3 py-1.5 rounded-xl border border-slate-100 dark:border-[#222]">
                  <span>Showing</span>
                  <strong className="text-slate-900 dark:text-slate-100 font-bold">
                    {dateFilterResult.matchedOrders.toLocaleString()}
                  </strong>
                  <span>of {rawOrders.length.toLocaleString()} orders</span>
                  {dateFilterResult.subLabel && (
                    <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                      • {dateFilterResult.subLabel}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setComparisonMode('week');
                      setIsWeekComparisonOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-50/90 hover:bg-blue-100 dark:bg-blue-950/30 dark:hover:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/50 text-blue-700 dark:text-blue-400 text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Compare Weekly Sales vs Previous Week(s)"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Compare Week</span>
                    <span className="sm:hidden">Wk vs Wk</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setComparisonMode('month');
                      setIsWeekComparisonOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-50/90 hover:bg-purple-100 dark:bg-purple-950/30 dark:hover:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/50 text-purple-700 dark:text-purple-400 text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Compare Monthly Net Sales & Return Rate Side-by-Side"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Compare Month</span>
                    <span className="sm:hidden">Mo vs Mo</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Routed View Content */}
          {children}

          {/* Empty State Guide Card when no files or data loaded yet */}
          {!result && !initialLoading && !isStandaloneView && (
            <EmptyState
              title="Ready to Reconcile Your Store Orders"
              description="Drag & drop your store order files and courier manifests into the dropzones above, or sync live orders directly from WooCommerce."
              onConnectApi={handleRefreshLiveData}
              onDropFiles={() => {
                if (typeof document !== 'undefined') {
                  document.getElementById('mainContent')?.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              isLoading={isProcessing}
            />
          )}

          {/* Session Recovery Modal */}
          <SessionRecoveryModal
            isOpen={isSessionRecoveryOpen}
            onSuccess={() => {
              setIsSessionRecoveryOpen(false);
              try {
                const draft = localStorage.getItem('deen_session_recovery_draft');
                if (draft) {
                  const parsed = JSON.parse(draft);
                  if (parsed.activeTab) handleSelectTab(parsed.activeTab);
                }
              } catch {}
            }}
            onCancel={() => {
              setIsSessionRecoveryOpen(false);
              window.location.href = '/login';
            }}
          />

          {/* Celebratory Success Modal */}
          <SuccessCelebrationModal
            isOpen={celebrationModalData.isOpen}
            onClose={() => setCelebrationModalData((prev) => ({ ...prev, isOpen: false }))}
            title={celebrationModalData.title}
            message={celebrationModalData.message}
            metrics={celebrationModalData.metrics}
            nextActions={celebrationModalData.nextActions}
          />
        </main>

        {/* Week/Month Comparison Modal */}
        <WeekComparisonModal
          isOpen={isWeekComparisonOpen}
          onClose={() => setIsWeekComparisonOpen(false)}
          orders={rawOrders}
          fileWeeks={dateFilterResult.fileWeeks}
          availableMonths={dateFilterResult.availableMonths}
          initialMode={comparisonMode}
          onApplyPeriod={handleDateScopeChange}
          activeScope={dateScope}
          activeCustomRange={customDateRange}
        />

        {/* Omnipresent Command Palette (⌘K / Ctrl+K) */}
        <CommandPaletteModal
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          onSelectTab={(tabId, filter) => {
            handleSelectTab(tabId, filter && tabId === 'tabOrders' ? { statusFilter: filter } : undefined);
          }}
          reconciliationResult={result}
          liveOrders={rawOrders}
          onTriggerSync={() => handleSelectTab('tabLiveOps')}
          onToggleTheme={handleToggleTheme}
          onToggleCopilot={handleOpenCopilot}
          onExportExcel={handleExport}
          onExportMonthlyNetSales={handleExportMonthlyNetSales}
          onToggleSidebar={handleToggleSidebarCollapse}
          onSetDateScope={(scope, range) => handleDateScopeChange(scope, range)}
          onSetStatusFilter={(status) => {
            setLedgerStatusFilter(status);
            handleSelectTab('tabOrders', { statusFilter: status });
          }}
          onSetBranchFilter={(_branch) => {
            handleSelectTab('tabChannelComparison');
          }}
        />

        {/* Real-Time Sync & Logistics Notification Center */}
        <SyncNotificationCenter
          isOpen={isNotificationCenterOpen}
          onClose={() => setIsNotificationCenterOpen(false)}
          onNavigateToTab={(tabId) => handleSelectTab(tabId)}
          onCountChange={(count) => setNotificationCount(count)}
        />

        {/* DEEN Assistant Floating Action Trigger */}
        <DraggableAssistantButton
          isOpen={isCopilotOpen}
          onToggle={() => setIsCopilotOpen((prev) => !prev)}
        />

        {/* DEEN Assistant Drawer */}
        {result?.summary && (
          <CopilotDrawer
            isOpen={isCopilotOpen}
            onClose={() => setIsCopilotOpen(false)}
            summary={result.summary}
            reconciliationResult={result}
            liveOrders={
              rawOrders.length > 0 ? rawOrders : ((result?.reconciledOrders as unknown as RawOrderRow[]) || [])
            }
            activeTab={activeTab}
            initialQuery={copilotInitialQuery}
            onClearInitialQuery={() => setCopilotInitialQuery('')}
            onApplyAgenticAction={handleApplyAgenticAction}
            onNavigateToTab={(targetTab) => handleSelectTab(targetTab)}
          />
        )}

        {/* Sticky Mobile Bottom Navigation Bar */}
        <MobileBottomNav
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          onOpenDrawer={() => setMobileMenuOpen(true)}
          returnCount={result ? result.returnedItems.length : 0}
          orderCount={result ? result.reconciledOrders.length : rawOrders.length}
          activeSourceMode={dataSourceMode}
          onTriggerSync={() => handleSelectTab('tabSettings')}
          pendingEventsCount={realtimeSync.pendingCount}
        />

        {/* Real-Time Live Sync Notification Toast */}
        <RealtimeSyncToast
          isConnected={realtimeSync.isConnected}
          isReconnecting={realtimeSync.isReconnecting}
          pendingCount={realtimeSync.pendingCount}
          lastEvent={realtimeSync.lastEvent}
          onRefresh={handleRefreshLiveData}
          onClear={realtimeSync.clearPending}
        />
      </div>
    </div>
  );
}
