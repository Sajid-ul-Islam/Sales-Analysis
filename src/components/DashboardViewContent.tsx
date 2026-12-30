"use client";

import React from 'react';
import dynamic from 'next/dynamic';
import { TableSkeleton } from '@/components/common/TableSkeleton';
import { useDashboardData } from '@/context/DashboardDataContext';
import { useDashboardUIActions } from '@/context/DashboardUIContext';
import { getClientAuthHeaders } from '@/lib/auth/clientAuth';
import { useAuth } from '@/context/AuthContext';
import { ShieldAlert } from 'lucide-react';
import { isReadOnlyRole } from '@/lib/auth/rbacUi';
import type { RawOrderRow } from '@/types';
import type { DataProvenanceInfo } from '@/lib/dataAudit';

const KpiOverview = dynamic(() => import('@/components/KpiOverview').then((m) => m.KpiOverview), {
  loading: () => <TableSkeleton rows={4} cols={5} />,
  ssr: false,
});

const ExecutiveOverviewTab = dynamic(
  () => import('@/components/tabs/ExecutiveOverviewTab').then((m) => m.ExecutiveOverviewTab),
  {
    loading: () => <TableSkeleton rows={10} cols={7} />,
    ssr: false,
  }
);

const LiveOpsTab = dynamic(() => import('@/components/tabs/LiveOpsTab').then((m) => m.LiveOpsTab), {
  loading: () => <TableSkeleton rows={10} cols={8} />,
  ssr: false,
});

const LiveOpsCouponTracker = dynamic(
  () => import('@/components/tabs/liveOps/LiveOpsCouponTracker').then((m) => m.LiveOpsCouponTracker),
  {
    loading: () => <TableSkeleton rows={8} cols={7} />,
    ssr: false,
  }
);

const SettingsTab = dynamic(() => import('@/components/tabs/SettingsTab').then((m) => m.SettingsTab), {
  loading: () => <TableSkeleton rows={8} cols={4} />,
  ssr: false,
});

const CampaignIntelligenceTab = dynamic(
  () => import('@/components/tabs/CampaignIntelligenceTab').then((m) => m.CampaignIntelligenceTab),
  {
    loading: () => <TableSkeleton rows={8} cols={6} />,
    ssr: false,
  }
);

const OmnichannelOutletsTab = dynamic(
  () => import('@/components/tabs/OmnichannelOutletsTab').then((m) => m.OmnichannelOutletsTab),
  {
    loading: () => <TableSkeleton rows={8} cols={6} />,
    ssr: false,
  }
);

const ChannelComparisonTab = dynamic(
  () => import('@/components/tabs/ChannelComparisonTab').then((m) => m.ChannelComparisonTab),
  {
    loading: () => <TableSkeleton rows={10} cols={8} />,
    ssr: false,
  }
);

const CourierMismatchTab = dynamic(
  () => import('@/components/tabs/CourierMismatchTab').then((m) => m.CourierMismatchTab),
  {
    loading: () => <TableSkeleton rows={8} cols={7} />,
    ssr: false,
  }
);

const TerritoryTab = dynamic(() => import('@/components/tabs/TerritoryTab').then((m) => m.TerritoryTab), {
  loading: () => <TableSkeleton rows={8} cols={6} />,
  ssr: false,
});

const StatusMatrixTab = dynamic(() => import('@/components/tabs/StatusMatrixTab').then((m) => m.StatusMatrixTab), {
  loading: () => <TableSkeleton rows={8} cols={6} />,
  ssr: false,
});

const OrdersLedgerTab = dynamic(() => import('@/components/tabs/OrdersLedgerTab').then((m) => m.OrdersLedgerTab), {
  loading: () => <TableSkeleton rows={12} cols={8} />,
  ssr: false,
});

const InventoryStockTab = dynamic(
  () => import('@/components/tabs/InventoryStockTab').then((m) => m.InventoryStockTab),
  {
    loading: () => <TableSkeleton rows={8} cols={7} />,
    ssr: false,
  }
);

const ProductAnalysisTab = dynamic(
  () => import('@/components/tabs/ProductAnalysisTab').then((m) => m.ProductAnalysisTab),
  {
    loading: () => <TableSkeleton rows={8} cols={6} />,
    ssr: false,
  }
);

const AfterSalesHub = dynamic(() => import('@/components/tabs/AfterSalesHub').then((m) => m.AfterSalesHub), {
  loading: () => <TableSkeleton rows={8} cols={7} />,
  ssr: false,
});

const CustomerRiskTab = dynamic(() => import('@/components/tabs/CustomerRiskTab').then((m) => m.CustomerRiskTab), {
  loading: () => <TableSkeleton rows={8} cols={6} />,
  ssr: false,
});

export function DashboardViewContent({ routeTab }: { routeTab?: string }) {
  const { user } = useAuth();
  const isReadOnlyUser = isReadOnlyRole(user?.role);
  const {
    activeTab,
    handleSelectTab,
    handleKpiCardClick,
    ledgerStatusFilter,
    setLedgerStatusFilter,
    ledgerTerritoryFilter,
    dateScope,
    customDateRange,
    dateFilterResult,
    handleDateScopeChange,
    rawOrders,
    setRawOrders,
    rawPathaoDelivery,
    rawReturns,
    setRawReturns,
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
    setIsProcessing,
    initialLoading,
    setStatusMessage,
    result,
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
    handleLiveSyncData,
    handleSyncWooCommerceForScope,
    handleLoadFullDataset,
    handleSwitchDataSource,
    handleApplyAgenticAction,
    handleClearAiTags,
    handleExport,
    handleExportMonthlyNetSales,
  } = useDashboardData();
  const { setIsCopilotOpen, setCopilotInitialQuery } = useDashboardUIActions();

  const currentTab = routeTab || activeTab;

  return (
    <>
      {/* Unified Campaign & Ad Intelligence Hub */}
      {(currentTab === 'tabCampaigns' || currentTab === 'tabMarketingAnalytics') && (
        <CampaignIntelligenceTab
          orders={result?.reconciledOrders || []}
          summary={result?.summary}
          onOpenAssistantWithQuery={(q) => {
            setCopilotInitialQuery(q);
            setIsCopilotOpen(true);
          }}
          configuredMetaCost={metaAdCost}
          initialSubView={currentTab === 'tabMarketingAnalytics' ? 'live_ads' : undefined}
          activeScope={dateScope}
          customRange={customDateRange}
          counts={dateFilterResult.counts}
          subLabel={dateFilterResult.subLabel}
          minDateIso={dateFilterResult.minDateIso}
          maxDateIso={dateFilterResult.maxDateIso}
        />
      )}

      {/* System Settings & Custom Themes Tab */}
      {currentTab === 'tabSettings' && isReadOnlyUser && (
        <div className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#1F1F1F] rounded-2xl p-6 sm:p-8 max-w-xl mx-auto text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold font-headline text-slate-900 dark:text-white">
            Read-Only Executive Session
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            System Settings, WooCommerce/Pathao API credentials, BYOK keys, and cache purge actions are restricted to Operator and Admin sessions.
          </p>
          <button
            type="button"
            onClick={() => handleSelectTab('tabExecutive')}
            className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold transition-colors cursor-pointer"
          >
            Return to Executive Overview
          </button>
        </div>
      )}

      {currentTab === 'tabSettings' && !isReadOnlyUser && (
        <SettingsTab
          excludeAugust={excludeAugust}
          setExcludeAugust={handleToggleExcludeAugust}
          excludePOS={excludePOS}
          setExcludePOS={handleToggleExcludePOS}
          onResetBaseline={handleResetBaseline}
          onDataSynced={handleLiveSyncData}
          activeOrders={rawOrders}
          provenance={dataProvenance || undefined}
          activeDataset={{
            orders: rawOrders,
            returns: rawReturns,
            partials: rawPartials,
            exchanges: rawExchanges,
            pathaoDelivery: rawPathaoDelivery,
            sourceName: dataSourceName,
          }}
          onLoadFullDataset={handleLoadFullDataset}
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
          onRefreshReconciliation={() => {
            computeReconciliation(
              dateFilterResult.filteredOrders,
              rawReturns,
              rawPartials,
              excludeAugust,
              excludePOS,
              rawExchanges,
              rawPathaoDelivery,
              insideDeliveryFee,
              outsideDeliveryFee,
              packagingCost,
              cogsPercent,
              exactTolerance,
              metaAdCost
            );
          }}
        />
      )}

      {/* Live Shipped & Orders Terminal Tab (DEEN-OPS) */}
      {currentTab === 'tabLiveOps' && (
        <LiveOpsTab
          orders={rawOrders.length > 0 ? rawOrders : ((result?.reconciledOrders as unknown as RawOrderRow[]) || [])}
          onSelectOrder={(_orderId) => {
            handleSelectTab('tabOrders', { statusFilter: 'ALL' });
          }}
          onRefreshLive={async (fetchedOrders?: RawOrderRow[], provenance?: unknown) => {
            if (fetchedOrders && fetchedOrders.length > 0) {
              handleLiveSyncData('orders', fetchedOrders, provenance as DataProvenanceInfo | undefined);
              return;
            }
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
                }
              }
            } catch {
              // Suppress transient network sync failures
            }
          }}
          isSyncing={isProcessing}
        />
      )}

      {currentTab === 'tabCouponTracker' && (
        <LiveOpsCouponTracker
          orders={rawOrders}
          onSelectOrder={() => handleSelectTab('tabOrders')}
        />
      )}

      {/* Main Reconciled Analytics Body */}
      {result &&
        !initialLoading &&
        currentTab !== 'tabSettings' &&
        currentTab !== 'tabMarketingAnalytics' &&
        currentTab !== 'tabCampaigns' &&
        currentTab !== 'tabCouponTracker' &&
        currentTab !== 'tabLiveOps' && (
          <div className="space-y-6">
            {currentTab === 'tabExecutive' && (
              <KpiOverview
                summary={result.summary}
                orders={result.reconciledOrders}
                activeSourceMode={dataSourceMode}
                dataSourceName={dataSourceName}
                onSwitchSourceMode={handleSwitchDataSource}
                hasCloudData={cloudApiDataset !== null && cloudApiDataset.orders.length > 0}
                onKpiClick={handleKpiCardClick}
                onSyncWooCommerce={handleSyncWooCommerceForScope}
                isSyncing={isProcessing}
                activeDateScope={dateScope}
                customDateRange={customDateRange}
                dateScopeCounts={dateFilterResult.counts}
                dateScopeLabel={dateFilterResult.label}
                dateScopeSubLabel={dateFilterResult.subLabel}
                minDateIso={dateFilterResult.minDateIso}
                maxDateIso={dateFilterResult.maxDateIso}
                fileWeeks={dateFilterResult.fileWeeks}
                availableMonths={dateFilterResult.availableMonths}
                onQuickRecalc={() => {
                  computeReconciliation(
                    dateFilterResult.filteredOrders,
                    rawReturns,
                    rawPartials,
                    excludeAugust,
                    excludePOS,
                    rawExchanges,
                    rawPathaoDelivery
                  );
                  setStatusMessage('Quick recalculation completed: ledger re-indexed.');
                }}
                onExport={handleExport}
                onSync={() => {
                  handleSwitchDataSource('API');
                  const el = document.getElementById('cloudSyncSection');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                skuAnalytics={result.skuAnalytics}
                customerRiskProfiles={result.customerRiskProfiles}
                courierMismatches={result.courierMismatches}
                onAskAi={() => setIsCopilotOpen(true)}
                onExecuteAgenticAction={handleApplyAgenticAction}
              />
            )}

            <div id="mainTabSection" className="pt-2">
              {currentTab === 'tabExecutive' && (
                <ExecutiveOverviewTab
                  summary={result.summary}
                  orders={result.reconciledOrders}
                  skuList={result.skuAnalytics}
                  reconciliationResult={result}
                  provenance={dataProvenance || undefined}
                  onExportMonthlyReport={handleExportMonthlyNetSales}
                  availableMonths={dateFilterResult.availableMonths}
                  selectedMonthId={
                    customDateRange
                      ? dateFilterResult.availableMonths.find(
                          (m) => m.startDate === customDateRange.startDate && m.endDate === customDateRange.endDate
                        )?.id
                      : undefined
                  }
                  onSelectMonth={(month) => {
                    if (!month) {
                      handleDateScopeChange('all');
                    } else {
                      handleDateScopeChange('custom', {
                        startDate: month.startDate,
                        endDate: month.endDate,
                        label: month.label,
                      });
                    }
                  }}
                  onSyncLiveMonth={() => {
                    const curMonth = dateFilterResult.availableMonths.find((m) => m.isCurrentMonth);
                    if (curMonth) {
                      handleSyncWooCommerceForScope({
                        scope: 'custom',
                        startDate: curMonth.startDate,
                        endDate: curMonth.endDate,
                        afterIso: `${curMonth.startDate}T00:00:00`,
                        beforeIso: `${curMonth.endDate}T23:59:59`,
                        daysCount: 30,
                        label: curMonth.label,
                      });
                    }
                  }}
                  isSyncingLive={isProcessing}
                />
              )}
              {(currentTab === 'tabOutlets' ||
                currentTab === 'tabOutletDispatch' ||
                currentTab === 'tabOutletSales') && (
                <OmnichannelOutletsTab
                  orders={result.reconciledOrders}
                  summary={result.summary}
                  onSelectOrder={() => handleSelectTab('tabOrders')}
                  dateScope={dateScope}
                  customRange={customDateRange}
                  initialMode={currentTab === 'tabOutletDispatch' ? 'dispatch' : 'pos'}
                />
              )}
              {currentTab === 'tabChannelComparison' && <ChannelComparisonTab orders={result.reconciledOrders} />}
              {currentTab === 'tabCourierMismatch' && (
                <CourierMismatchTab
                  mismatches={result.courierMismatches}
                  onRefreshPathao={async () => {
                    setIsProcessing(true);
                    setStatusMessage('Cross-checking live Pathao API for returns & COD reconciliations...');
                    try {
                      const res = await fetch('/api/sync/pathao', {
                        method: 'POST',
                        headers: getClientAuthHeaders(),
                        body: JSON.stringify({ limit: 50 }),
                      });
                      const contentType = res.headers.get('content-type') || '';
                      if (!contentType.includes('application/json')) {
                        setStatusMessage('Pathao sync returned non-JSON response. Please check API connection.');
                        return;
                      }
                      const data = await res.json().catch(() => null);
                      if (data && data.success && data.orders) {
                        setRawReturns(data.orders);
                        computeReconciliation(
                          dateFilterResult.filteredOrders,
                          data.orders,
                          rawPartials,
                          excludeAugust,
                          excludePOS,
                          rawExchanges
                        );
                        setStatusMessage(
                          `Pathao cross-check complete: reconciled with ${data.orders.length} courier records.`
                        );
                      } else {
                        setStatusMessage(data?.message || 'Pathao cross-check completed with cached consignments.');
                      }
                    } catch (e: unknown) {
                      const errMsg = e instanceof Error ? e.message : String(e);
                      setStatusMessage(`Pathao sync notice: ${errMsg || 'Sync completed'}`);
                    } finally {
                      setIsProcessing(false);
                    }
                  }}
                  isRefreshing={isProcessing}
                />
              )}
              {currentTab === 'tabTerritory' && (
                <TerritoryTab
                  summary={result.summary}
                  orders={result.reconciledOrders}
                  onSelectOrder={() => handleSelectTab('tabOrders')}
                />
              )}
              {(currentTab === 'tabStatus' || currentTab === 'tabUnitEconomics') && (
                <StatusMatrixTab summary={result.summary} orders={result.reconciledOrders} />
              )}
              {currentTab === 'tabOrders' && (
                <OrdersLedgerTab
                  orders={result.reconciledOrders}
                  initialStatusFilter={ledgerStatusFilter}
                  initialTerritoryFilter={ledgerTerritoryFilter}
                  onClearAiTags={handleClearAiTags}
                />
              )}
              {currentTab === 'tabInventory' && (
                <InventoryStockTab orders={result.reconciledOrders} onSelectOrder={() => handleSelectTab('tabOrders')} />
              )}
              {(currentTab === 'tabProductAnalysis' || currentTab === 'tabSku') && (
                <ProductAnalysisTab
                  orders={result.reconciledOrders}
                  skuList={result.skuAnalytics}
                  cogsPercent={cogsPercent}
                  dateScopeDays={dateScope === '7d' ? 7 : dateScope === '90d' ? 90 : 30}
                  initialViewMode={currentTab === 'tabSku' ? 'sku_flow' : undefined}
                  onSelectOrder={() => handleSelectTab('tabOrders')}
                />
              )}
              {(currentTab === 'tabAfterSales' ||
                currentTab === 'tabItemReturns' ||
                currentTab === 'tabExchanges') && (
                <AfterSalesHub
                  returnedItems={result.returnedItems}
                  exchangedOrders={result.exchangedOrders || []}
                  summary={result.summary}
                  initialMode={currentTab === 'tabExchanges' ? 'exchanges' : 'returns'}
                  onSelectOrder={(_orderId) => {
                    setLedgerStatusFilter('FULL_RETURN');
                    handleSelectTab('tabOrders', { statusFilter: 'FULL_RETURN' });
                  }}
                />
              )}
              {currentTab === 'tabCustomerRisk' && <CustomerRiskTab profiles={result.customerRiskProfiles} />}
            </div>
          </div>
        )}
    </>
  );
}
