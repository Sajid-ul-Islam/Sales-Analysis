"use client";

import React, { useState } from 'react';
import { SuffixHygieneBadge, NoSearchResults } from '@/components/common';
import {
  Package,
  Truck,
  Search,
  Download,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ExternalLink,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Layers,
  FileText,
} from 'lucide-react';
import type { RawOrderRow } from '@/types';
import {
  type LiveOpsReport,
  isOrderPos,
  extractExchangeInfo,
  parseOrderDateValue,
  getStatusModificationDate,
} from '@/lib/liveOpsProcessor';
import { getCategoryForSales } from '@/lib/liveCategoryEngine';
import { classifyProductLine } from '@/lib/selectsAnalytics';
import { getItemCogsInfo } from '@/lib/woocommerceClient';
import { detectFulfillmentBranch } from '@/lib/fulfillmentUtils';
import { getExportCustomerName, getExportPhoneNumber } from '@/lib/exportUtils';
import type { OrderWiseGroup } from '@/lib/orderGrouping';
import { CustomerRatingBadge } from '@/components/courier/CustomerRatingBadge';
import type { CustomerRatingData } from '@/lib/customerRatingTypes';
import type { UseTableVirtualizerResult } from '@/lib/useTableVirtualizer';
import { getLiveWebhookUpdates } from '@/lib/pathaoWebhookEngine';
import { formatOrderDateTime, SipInventoryBadge } from './LiveOpsHelpers';

export interface LiveOpsLedgerTableProps {
  report: LiveOpsReport;
  selectedView: 'Today Shipped' | "Today's Orders" | 'Queue';
  channelFilter: 'ALL' | 'ONLINE' | 'POS';
  setChannelFilter: (val: 'ALL' | 'ONLINE' | 'POS') => void;
  posBranchFilter: 'ALL' | 'MIRPUR' | 'WARI' | 'CUMILLA' | 'SYLHET';
  setPosBranchFilter: (val: 'ALL' | 'MIRPUR' | 'WARI' | 'CUMILLA' | 'SYLHET') => void;
  pipelineFilter: 'ALL' | 'PROCESSING' | 'HOLD' | 'SHIPPED_TODAY';
  setPipelineFilter: (val: 'ALL' | 'PROCESSING' | 'HOLD' | 'SHIPPED_TODAY') => void;
  courierFilter: string;
  setCourierFilter: (val: string) => void;
  ledgerViewMode: 'ITEM_WISE' | 'ORDER_WISE';
  setLedgerViewMode: (val: 'ITEM_WISE' | 'ORDER_WISE') => void;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  categoryFilter: string;
  setCategoryFilter: (val: string) => void;
  uniqueCategories: string[];
  filteredOrders: RawOrderRow[];
  filteredOrderWiseGroups: OrderWiseGroup[];
  orderWiseVirtualizer: UseTableVirtualizerResult<OrderWiseGroup>;
  itemWiseVirtualizer: UseTableVirtualizerResult<RawOrderRow>;
  tableContainerRef: React.RefObject<HTMLDivElement>;
  expandedOrderIds: Set<string>;
  toggleOrderExpanded: (orderId: string, e?: React.MouseEvent) => void;
  toggleAllExpanded: (expandAll: boolean, allOrderIds: string[]) => void;
  webhookUpdatesCount: number;
  handleExportExcel: () => void;
  handleExportCsv: () => void;
  handleExportHtml: () => void;
  setSelectedDetailOrder: (order: RawOrderRow) => void;
  getRatingForPhone: (ph: unknown) => CustomerRatingData | undefined;
}

export function LiveOpsLedgerTable({
  report,
  selectedView,
  channelFilter,
  setChannelFilter,
  posBranchFilter,
  setPosBranchFilter,
  pipelineFilter,
  setPipelineFilter,
  courierFilter,
  setCourierFilter,
  ledgerViewMode,
  setLedgerViewMode,
  searchQuery,
  setSearchQuery,
  categoryFilter,
  setCategoryFilter,
  uniqueCategories,
  filteredOrders,
  filteredOrderWiseGroups,
  orderWiseVirtualizer,
  itemWiseVirtualizer,
  tableContainerRef,
  expandedOrderIds,
  toggleOrderExpanded,
  toggleAllExpanded,
  webhookUpdatesCount,
  handleExportExcel,
  handleExportCsv,
  handleExportHtml,
  setSelectedDetailOrder,
  getRatingForPhone,
}: LiveOpsLedgerTableProps) {
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [mobileLimit, setMobileLimit] = useState(30);
  const activeMobileFilterCount =
    (categoryFilter !== 'ALL' ? 1 : 0) +
    (courierFilter !== 'ALL' ? 1 : 0) +
    (pipelineFilter !== 'ALL' ? 1 : 0) +
    (posBranchFilter !== 'ALL' ? 1 : 0);

  return (
    <>
      {/* ── Real-Time Orders Manifest & Shipped Ledger ── */}
      <div className="bg-white dark:bg-[#0A0A0A] rounded-3xl border border-slate-200/90 dark:border-[#1F1F1F] p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-[#1F1F1F] pb-3">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight font-headline flex items-center gap-2">
                <span>📋</span>
                <span>
                  {channelFilter === 'POS'
                    ? 'Outlet Sales Ledger'
                    : selectedView === 'Queue'
                    ? 'Fulfillment Queue Ledger (Waiting & Hold Orders)'
                    : selectedView === "Today's Orders"
                    ? "Today's Active Orders Ledger"
                    : 'Everyday Dispatched Orders Ledger'}
                </span>
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  ({ledgerViewMode === 'ORDER_WISE' ? `${filteredOrderWiseGroups.length} unique orders` : `${filteredOrders.length} line items`})
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1A1A1A] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-[#262626]">
                  {ledgerViewMode === 'ORDER_WISE'
                    ? `Showing ${orderWiseVirtualizer.virtualItems.length} of ${filteredOrderWiseGroups.length} (Virtualized 60fps)`
                    : `Showing ${itemWiseVirtualizer.virtualItems.length} of ${filteredOrders.length} (Virtualized 60fps)`}
                </span>
                {webhookUpdatesCount > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Live Webhooks ({webhookUpdatesCount})</span>
                  </span>
                )}
              </h3>

              {/* View Mode Toggle: Line Items vs Consolidated Orders */}
              <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-[#121212] border border-slate-200/80 dark:border-[#1F1F1F] text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setLedgerViewMode('ITEM_WISE')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-all ${
                    ledgerViewMode === 'ITEM_WISE'
                      ? 'bg-white dark:bg-[#1F1F1F] text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  title="Item-wise: View individual product line items"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Line Items</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-[#2A2A2A] text-slate-600 dark:text-slate-300">
                    {filteredOrders.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setLedgerViewMode('ORDER_WISE')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-all ${
                    ledgerViewMode === 'ORDER_WISE'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                  title="Order-wise: Consolidate multi-item orders into single rows"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Order-Wise</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-md ${
                      ledgerViewMode === 'ORDER_WISE'
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-200/70 dark:bg-[#2A2A2A] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {filteredOrderWiseGroups.length}
                  </span>
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {channelFilter === 'POS'
                ? 'Physical retail outlet store sales with immediate customer handover across Mirpur, Wari, Cumilla, and Sylhet branches.'
                : selectedView === 'Queue'
                ? 'All waiting (processing, pending, waiting-for-pickup) and on-hold orders currently queued for warehouse fulfillment.'
                : ledgerViewMode === 'ORDER_WISE'
                ? 'Consolidated view grouping multi-item baskets into single authoritative rows with expandable product breakdowns.'
                : 'Granular line-item record of each apparel product dispatched matching the active shift view with live Pathao delivery status.'}
            </p>
          </div>

          {/* Export Action Buttons & Expand Controls */}
          <div className="flex items-center gap-2 flex-wrap">
            {ledgerViewMode === 'ORDER_WISE' && filteredOrderWiseGroups.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  toggleAllExpanded(
                    expandedOrderIds.size < filteredOrderWiseGroups.length,
                    filteredOrderWiseGroups.map((g) => g.orderId)
                  )
                }
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-[#2A2A2A] bg-slate-50 dark:bg-[#121212] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1A1A1A] text-xs font-bold transition-all shadow-2xs"
                title={
                  expandedOrderIds.size < filteredOrderWiseGroups.length
                    ? 'Expand all multi-item orders'
                    : 'Collapse all orders'
                }
              >
                {expandedOrderIds.size < filteredOrderWiseGroups.length ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Expand All</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                    <span>Collapse All</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-bold transition-all shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel ({ledgerViewMode === 'ORDER_WISE' ? 'Order-Wise' : '.xlsx'})</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-[#2A2A2A] bg-white dark:bg-[#121212] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A1A1A] text-xs font-bold transition-all shadow-2xs"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={handleExportHtml}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-purple-300 dark:border-purple-700 bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-xs font-bold transition-all shadow-2xs"
              title="Export complete self-contained HTML report with KPI cards and charts"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>HTML</span>
            </button>
          </div>
        </div>

        {/* Mobile Collapsible Filter Toggle */}
        <div className="flex sm:hidden items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowMobileFilters((v) => !v)}
            aria-expanded={showMobileFilters}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-xl border border-slate-200 dark:border-[#262626] bg-slate-50 dark:bg-[#121212] text-xs font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
          >
            <span>{showMobileFilters ? 'Hide Filters' : 'Filters & Channels'}</span>
            {activeMobileFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[11px] bg-primary text-white font-mono">
                {activeMobileFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Order Channel Telemetry Filter Chips */}
        <div className={`${showMobileFilters ? 'flex' : 'hidden'} sm:flex items-center gap-2 flex-wrap pb-1`}>
          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mr-1">
            Order Channel:
          </span>
          {[
            { id: 'ONLINE' as const, label: '🛒 Ecommerce', count: report.channelStats?.onlineCount },
            { id: 'POS' as const, label: '🏬 Outlet', count: report.channelStats?.posCount },
            { id: 'ALL' as const, label: '🌐 Both', count: report.channelStats?.totalCount },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setChannelFilter(pill.id)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                channelFilter === pill.id
                  ? pill.id === 'POS'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : pill.id === 'ONLINE'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-900 dark:bg-white text-white dark:text-black shadow-xs'
                  : 'bg-slate-100 dark:bg-[#121212] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-[#1A1A1A] border border-transparent dark:border-[#1F1F1F]'
              }`}
            >
              <span>{pill.label}</span>
              {pill.count !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono ${
                    channelFilter === pill.id
                      ? 'bg-white/20 text-white' + (pill.id === 'ALL' ? ' dark:bg-black/20 dark:text-black' : '')
                      : 'bg-slate-200 dark:bg-[#202020] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {pill.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Outlet Branch Filter Chips (When Outlet is selected) OR Courier Telemetry Filter Chips (When Online/All is selected) */}
        {channelFilter === 'POS' ? (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mr-1">
              Outlet Branch:
            </span>
            {[
              { id: 'ALL' as const, label: '🏬 All Outlets', count: report.channelStats?.posCount },
              { id: 'MIRPUR' as const, label: 'Mirpur', count: report.channelStats?.posBranches?.mirpur },
              { id: 'WARI' as const, label: 'Wari', count: report.channelStats?.posBranches?.wari },
              { id: 'CUMILLA' as const, label: 'Cumilla', count: report.channelStats?.posBranches?.cumilla },
              { id: 'SYLHET' as const, label: 'Sylhet', count: report.channelStats?.posBranches?.sylhet },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setPosBranchFilter(pill.id)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  posBranchFilter === pill.id
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-[#121212] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-[#1A1A1A] border border-transparent dark:border-[#1F1F1F]'
                }`}
              >
                <span>{pill.label}</span>
                {pill.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono ${
                      posBranchFilter === pill.id
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-[#202020] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {pill.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        ) : selectedView === 'Queue' ? (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mr-1">
              Queue Status:
            </span>
            {[
              { id: 'ALL' as const, label: '📋 All in Queue', count: report.allOrdersBreakdown.queueCount },
              { id: 'PROCESSING' as const, label: '⏳ Waiting Only', count: report.allOrdersBreakdown.waitingCount },
              { id: 'HOLD' as const, label: '⏸️ On Hold Only', count: report.allOrdersBreakdown.holdCount },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setPipelineFilter(pill.id)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  pipelineFilter === pill.id
                    ? pill.id === 'HOLD'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : pill.id === 'PROCESSING'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-black shadow-xs'
                    : 'bg-slate-100 dark:bg-[#121212] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-[#1A1A1A] border border-transparent dark:border-[#1F1F1F]'
                }`}
              >
                <span>{pill.label}</span>
                {pill.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono ${
                      pipelineFilter === pill.id
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-[#202020] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {pill.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        ) : selectedView === "Today's Orders" ? (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mr-1">
              Pipeline Status:
            </span>
            {[
              { id: 'ALL' as const, label: '📦 All Active', count: report.allOrdersBreakdown.totalActiveCount },
              { id: 'PROCESSING' as const, label: '⏳ Processing', count: report.allOrdersBreakdown.processingCount },
              { id: 'HOLD' as const, label: '⏸️ On Hold', count: report.allOrdersBreakdown.holdCount },
              { id: 'SHIPPED_TODAY' as const, label: '🚚 Shipped Today', count: report.allOrdersBreakdown.todayShippedCount },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setPipelineFilter(pill.id)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  pipelineFilter === pill.id
                    ? pill.id === 'HOLD'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : pill.id === 'PROCESSING'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : pill.id === 'SHIPPED_TODAY'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-black shadow-xs'
                    : 'bg-slate-100 dark:bg-[#121212] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-[#1A1A1A] border border-transparent dark:border-[#1F1F1F]'
                }`}
              >
                <span>{pill.label}</span>
                {pill.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-mono ${
                      pipelineFilter === pill.id
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-[#202020] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {pill.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mr-1">
              Courier Filter:
            </span>
            {[
              { id: 'ALL', label: 'All Orders' },
              { id: 'Delivered', label: '✓ Delivered' },
              { id: 'In Transit', label: '🚚 In Transit' },
              { id: 'Returned', label: '⚠ Returned' },
              { id: 'Untracked', label: '○ Untracked' },
              ...(report.exchangeStats && report.exchangeStats.count > 0 ? [{ id: 'EXCHANGES_ONLY', label: `🔄 Exchanges (${report.exchangeStats.count})` }] : []),
              { id: 'DISCREPANCY_ONLY', label: '🚨 Discrepancies Only' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setCourierFilter(pill.id)}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  courierFilter === pill.id
                    ? pill.id === 'DISCREPANCY_ONLY'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-black shadow-xs'
                    : 'bg-slate-100 dark:bg-[#121212] text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-[#1A1A1A] border border-transparent dark:border-[#1F1F1F]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        )}

        {/* Filters Bar: Search & Category Dropdown */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3 top-3 sm:top-2.5 w-4 h-4 text-slate-600 dark:text-slate-400 pointer-events-none" />
            <input aria-label="Search live orders"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order ID, Consignment ID, Customer, Phone, SKU, or Product..."
              className="w-full pl-9 pr-9 py-2.5 sm:py-2 min-h-[44px] sm:min-h-[36px] rounded-xl border border-slate-200 dark:border-[#222] bg-slate-50/50 dark:bg-[#121212] text-xs text-slate-800 dark:text-white placeholder-slate-500 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-[#181818] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-bold"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <select aria-label="Filter by product category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full sm:w-48 px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-[36px] rounded-xl border border-slate-200 dark:border-[#222] bg-slate-50 dark:bg-[#121212] text-xs text-slate-700 dark:text-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">All Categories ({uniqueCategories.length})</option>
              {uniqueCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Mobile Card List (< 768px): Replaces wide horizontal table scrolling on phones */}
        <div className="md:hidden space-y-2.5">
          {filteredOrderWiseGroups.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
              No orders match the current filters.
            </div>
          ) : (
            <>
              {filteredOrderWiseGroups.slice(0, mobileLimit).map((grp) => {
                const lead = grp.primaryRow || grp.items[0]?.row;
                const oid = grp.orderId;
                const totalAmt = grp.totalAmount;
                const itemCount = grp.totalQuantity;
                const firstItem = grp.items[0]?.itemName || 'Apparel Item';
                const extraItems = grp.items.length > 1 ? ` +${grp.items.length - 1} more` : '';
                const customer = grp.customerName || 'Guest';
                const phone = grp.phone || '';
                const wcStatus = String(
                  (lead as Record<string, unknown>)?.rawWcStatus ||
                  (lead as Record<string, unknown>)?.status ||
                  grp.wcStatus ||
                  'shipped'
                );
                const courierStatus = String(grp.courierStatus || 'Untracked');

                return (
                  <button
                    key={`mobile-card-${oid}`}
                    type="button"
                    onClick={() => lead && setSelectedDetailOrder(lead)}
                    className="w-full text-left p-3.5 rounded-2xl border border-slate-200/90 dark:border-[#1F1F1F] bg-slate-50/50 dark:bg-[#101010] active:scale-[0.99] transition-all space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-black text-xs text-slate-900 dark:text-white">#{oid}</span>
                        {lead && <SipInventoryBadge inventory={String((lead as Record<string, unknown>).sipInventory || 'Central Warehouse')} />}
                      </div>
                      <span className="font-mono tabular-nums font-black text-sm text-slate-900 dark:text-white shrink-0">
                        ৳{Math.round(totalAmt).toLocaleString()}
                      </span>
                    </div>

                    <div className="text-xs text-slate-700 dark:text-slate-300 font-semibold truncate">
                      {firstItem}
                      {extraItems && <span className="text-slate-600 dark:text-slate-400 font-normal">{extraItems}</span>}
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                      <span className="truncate">{customer}{phone ? ` • ${phone}` : ''}</span>
                      <span className="font-mono tabular-nums shrink-0">{itemCount} pc{itemCount > 1 ? 's' : ''}</span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-[#1F1F1F]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-[#1A1A1A] text-slate-700 dark:text-slate-300">
                          {wcStatus === 'completed' ? 'Shipped' : wcStatus}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                          {courierStatus}
                        </span>
                      </div>
                      <span className="text-[11px] font-bold text-primary dark:text-orange-400 inline-flex items-center gap-0.5 shrink-0">
                        Details <ArrowUpRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                );
              })}

              {filteredOrderWiseGroups.length > mobileLimit && (
                <button
                  type="button"
                  onClick={() => setMobileLimit((n) => n + 30)}
                  className="w-full py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-[#262626] bg-slate-50 dark:bg-[#121212] text-xs font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                >
                  Load 30 more ({filteredOrderWiseGroups.length - mobileLimit} remaining)
                </button>
              )}
            </>
          )}
        </div>

        {/* Data Table with Pathao Courier Status & Consignment ID */}
        <div
          ref={tableContainerRef}
          className="hidden md:block overflow-x-auto overflow-y-auto max-h-[720px] min-w-0 rounded-2xl border border-slate-100 dark:border-[#1F1F1F] w-full"
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#0A0A0A] shadow-xs backdrop-blur-md">
              {ledgerViewMode === 'ORDER_WISE' ? (
                <tr className="bg-slate-50 dark:bg-[#0A0A0A] text-slate-500 dark:text-slate-400 font-bold border-b border-slate-200/80 dark:border-[#1F1F1F] uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3.5">Order ID</th>
                  <th className="py-3 px-3.5">Date & Time</th>
                  <th className="py-3 px-3.5">Customer & Phone</th>
                  <th className="py-3 px-3.5">Products Summary</th>
                  <th className="py-3 px-3.5 text-center">Collection</th>
                  <th className="py-3 px-3.5 text-center">Total Pcs</th>
                  <th className="py-3 px-3.5 text-right">Order Total</th>
                  <th className="py-3 px-3.5 text-center">WC Status</th>
                  <th className="py-3 px-3.5 text-center">Courier Status (Pathao)</th>
                  <th className="py-3 px-3.5 text-center">Consignment ID</th>
                  <th className="py-3 px-3.5 text-center">Action</th>
                </tr>
              ) : (
                <tr className="bg-slate-50 dark:bg-[#0A0A0A] text-slate-500 dark:text-slate-400 font-bold border-b border-slate-200/80 dark:border-[#1F1F1F] uppercase text-[11px] tracking-wider">
                  <th className="py-3 px-3.5">Order ID</th>
                  <th className="py-3 px-3.5">Date & Time</th>
                  <th className="py-3 px-3.5">Customer & Phone</th>
                  <th className="py-3 px-3.5">Product & SKU</th>
                  <th className="py-3 px-3.5 text-center">Collection</th>
                  <th className="py-3 px-3.5 text-center">SIP Inventory</th>
                  <th className="py-3 px-3.5 text-center">Qty</th>
                  <th className="py-3 px-3.5 text-right">Unit Price</th>
                  <th className="py-3 px-3.5 text-right">Order Total</th>
                  <th className="py-3 px-3.5 text-center">WC Status</th>
                  <th className="py-3 px-3.5 text-center">Courier Status (Pathao)</th>
                  <th className="py-3 px-3.5 text-center">Consignment ID</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1F1F1F] font-medium text-slate-700 dark:text-slate-300">
              {ledgerViewMode === 'ORDER_WISE' ? (
                filteredOrderWiseGroups.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-12 text-center text-slate-600 dark:text-slate-400">
                      <Package className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      <p className="font-semibold">No consolidated orders found matching the filter criteria.</p>
                    </td>
                  </tr>
                ) : (
                  <>
                    {orderWiseVirtualizer.paddingTop > 0 && (
                      <tr className="pointer-events-none select-none border-0" aria-hidden="true">
                        <td colSpan={11} style={{ height: `${orderWiseVirtualizer.paddingTop}px`, padding: 0, border: 0 }} />
                      </tr>
                    )}
                    {orderWiseVirtualizer.virtualItems.map(({ item: group, index: idx }) => {
                      const isExpanded = expandedOrderIds.has(group.orderId);
                      const hasMultipleItems = group.items.length > 1;
                      const liveUpdates = getLiveWebhookUpdates();
                      const liveUpdate =
                        (group.consignmentId && liveUpdates.get(group.consignmentId)) ||
                        liveUpdates.get(`order_${group.baseOrderId}`) ||
                        group.consignmentIds.map((cid) => liveUpdates.get(cid)).find(Boolean);
                      const effectiveCourierStatus = liveUpdate ? liveUpdate.normalizedStatus : group.courierStatus;

                      return (
                        <React.Fragment key={`order-group-${group.orderId}-${idx}`}>
                        <tr
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedDetailOrder(group.primaryRow)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedDetailOrder(group.primaryRow);
                            }
                          }}
                          className={`hover:bg-slate-50/80 dark:hover:bg-[#141414] transition-colors cursor-pointer group ${
                            group.hasDiscrepancy ? 'bg-rose-50/30 dark:bg-rose-950/20' : ''
                          } ${isExpanded ? 'bg-slate-50/40 dark:bg-[#111111]' : ''}`}
                        >
                          {/* Order ID & Badges */}
                          <td className="py-2.5 px-3.5 font-bold text-blue-600 dark:text-blue-400 font-mono whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5">
                                {hasMultipleItems ? (
                                  <button
                                    type="button"
                                    onClick={(e) => toggleOrderExpanded(group.orderId, e)}
                                    className="p-1 -ml-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#222] transition-colors"
                                    title={isExpanded ? 'Collapse line items' : 'Expand line items'}
                                  >
                                    {isExpanded ? (
                                      <ChevronUp className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                    ) : (
                                      <ChevronDown className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                                    )}
                                  </button>
                                ) : (
                                  <span className="w-3.5 inline-block" />
                                )}
                                <span className="group-hover:underline"><SuffixHygieneBadge orderId={group.orderId} /></span>
                                {group.hasDiscrepancy && (
                                  <span
                                    title={`Discrepancy: ${group.discrepancyType || 'Status mismatch'}`}
                                    className="text-rose-500"
                                  >
                                    <AlertTriangle className="w-3.5 h-3.5 inline" />
                                  </span>
                                )}
                                <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>

                              {/* Branch / Exchange Badge */}
                              {(() => {
                                if (group.isExchange) {
                                  return (
                                    <span
                                      className="inline-block self-start px-2 py-0.5 rounded-md text-[11px] font-bold tracking-tight bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 font-sans shadow-2xs"
                                      title={
                                        group.exchangeInfo.type === 'replacement'
                                          ? `Replacement for #${group.exchangeInfo.referencedOrderId}`
                                          : 'Exchanged Order'
                                      }
                                    >
                                      {group.exchangeInfo.displayTag || 'Exchange'}
                                    </span>
                                  );
                                }

                                if (group.isPos) {
                                  const bCode = group.branch.branchCode;
                                  const label = bCode === 'MIRPUR' ? 'Mirpur Outlet'
                                    : bCode === 'WARI' ? 'Wari Outlet'
                                    : bCode === 'CUMILLA' ? 'Cumilla Outlet'
                                    : bCode === 'SYLHET' ? 'Sylhet Outlet'
                                    : 'Outlet';
                                  return (
                                    <span
                                      className="inline-block self-start px-1.5 py-0.5 rounded text-[11px] font-bold tracking-tight bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 font-sans shadow-2xs"
                                      title="Physical Walk-In In-Store Outlet Sale"
                                    >
                                      🏬 {label}
                                    </span>
                                  );
                                }

                                if (!group.branch.isBranchFulfillment) return null;
                                const badgeColor =
                                  group.branch.branchCode === 'MIRPUR'
                                    ? 'bg-purple-100 text-purple-800 border-purple-200'
                                    : group.branch.branchCode === 'CUMILLA'
                                    ? 'bg-amber-100 text-amber-800 border-amber-200'
                                    : group.branch.branchCode === 'WARI'
                                    ? 'bg-teal-100 text-teal-800 border-teal-200'
                                    : group.branch.branchCode === 'SYLHET'
                                    ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                                    : 'bg-slate-100 text-slate-700 border-slate-200';
                                return (
                                  <span
                                    className={`inline-block self-start px-1.5 py-0.5 rounded text-[11px] font-bold tracking-tight border font-sans ${badgeColor}`}
                                    title={`Fulfillment: ${group.branch.branchName}`}
                                  >
                                    {group.branch.branchName.replace(' Branch', '').replace(' Outlet POS', ' POS')}
                                  </span>
                                );
                              })()}
                            </div>
                          </td>

                          {/* Date & Time */}
                          <td className="py-2.5 px-3.5 text-slate-500 dark:text-slate-400 whitespace-nowrap text-[11px] font-sans">
                            <div className="flex flex-col gap-0.5">
                              <span>{formatOrderDateTime(group.orderDate)}</span>
                              {(() => {
                                const oDate = parseOrderDateValue(group.orderDate);
                                const mDate = parseOrderDateValue(group.dateModified);
                                if (oDate && mDate) {
                                  const diffDays = Math.round((mDate.getTime() - oDate.getTime()) / (1000 * 60 * 60 * 24));
                                  if (diffDays >= 3 && (group.wcStatus === 'completed' || group.wcStatus === 'shipped' || group.wcStatus === 'delivered')) {
                                    return (
                                      <span
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 self-start"
                                        title={`Original order created ${diffDays} days ago, fulfilled/shipped today`}
                                      >
                                        <span>⚡</span>
                                        <span>Backlog Shipped ({diffDays}d)</span>
                                      </span>
                                    );
                                  }
                                }
                                return null;
                              })()}
                            </div>
                          </td>

                          {/* Customer & Phone */}
                          <td className="py-2.5 px-3.5">
                            <div
                              className="font-bold text-slate-800 dark:text-white truncate max-w-[140px]"
                              title={group.customerName}
                            >
                              {group.customerName}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                              {group.phone || 'N/A'}
                            </div>
                            {group.phone && (
                              <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                <CustomerRatingBadge rating={getRatingForPhone(group.phone)} phone={group.phone} />
                                {(() => {
                                  const r = getRatingForPhone(group.phone);
                                  const isHighRisk = r && (r.ratingTier === 'RISKY' || r.riskLevel === 'HIGH' || (r.totalOrders >= 2 && r.deliveredOrders / r.totalOrders < 0.5));
                                  if (!isHighRisk) return null;
                                  return (
                                    <span
                                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                                      title={`High Return Risk: ${r.deliveredOrders}/${r.totalOrders} delivered (${r.successRate}% delivery rate)`}
                                    >
                                      ⚠️ High Risk
                                    </span>
                                  );
                                })()}
                              </div>
                            )}
                            {group.city && (
                              <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate max-w-[140px] mt-0.5">
                                {group.city}
                              </div>
                            )}
                          </td>

                          {/* Products Summary & SKU */}
                          <td className="py-2.5 px-3.5 max-w-[240px]">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="font-semibold text-slate-800 dark:text-white truncate"
                                title={group.items[0]?.itemName}
                              >
                                {group.items[0]?.itemName || 'Apparel Item'}
                              </span>
                              {hasMultipleItems && (
                                <button
                                  type="button"
                                  onClick={(e) => toggleOrderExpanded(group.orderId, e)}
                                  className="shrink-0 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800 hover:bg-blue-100 transition-colors"
                                >
                                  +{group.items.length - 1} more
                                </button>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono flex items-center gap-1.5">
                              <span>SKU: {group.items[0]?.sku || 'N/A'}</span>
                              <span>•</span>
                              <span className="text-slate-600 dark:text-slate-300 font-medium">
                                {group.items[0]?.category}
                              </span>
                            </div>
                          </td>

                          {/* Collection */}
                          <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                            {group.collectionType === 'SELECTS' ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                💎 Selects
                              </span>
                            ) : group.collectionType === 'REGULAR' ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                📦 Regular
                              </span>
                            ) : (
                              <span
                                className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                                title="Mixed: Order contains both DEEN Selects and Regular apparel"
                              >
                                💎 Selects + 📦 Regular
                              </span>
                            )}
                          </td>

                          {/* Total Pcs (Strict Integer) */}
                          <td className="py-2.5 px-3.5 text-center font-bold text-slate-800 dark:text-white">
                            <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-[#181818] border border-slate-200/80 dark:border-[#262626] text-xs font-mono">
                              {group.totalQuantity} pcs
                            </span>
                          </td>

                          {/* Order Total */}
                          <td className="py-2.5 px-3.5 text-right font-black text-slate-900 dark:text-white">
                            ৳ {group.totalAmount.toLocaleString()}
                          </td>

                          {/* WC Status */}
                          <td className="py-2.5 px-3.5 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                                group.wcStatus === 'completed'
                                  ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                  : group.wcStatus === 'processing'
                                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                  : group.wcStatus === 'on-hold'
                                  ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800'
                                  : group.wcStatus === 'waiting'
                                  ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                  : group.wcStatus === 'cancelled'
                                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                                  : 'bg-slate-100 dark:bg-[#1A1A1A] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#2A2A2A]'
                              }`}
                              title={group.wcStatus === 'completed' ? 'WooCommerce status: completed (Parcel dispatched/shipped to courier)' : `WooCommerce status: ${group.wcStatus}`}
                            >
                              {group.wcStatus === 'completed' ? 'Shipped (Completed)' : group.wcStatus}
                            </span>
                          </td>

                          {/* Courier Status */}
                          <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                            {group.isPos ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1">
                                <span>🏪 In-Store</span>
                              </span>
                            ) : effectiveCourierStatus === 'Delivered' ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                <span>Delivered</span>
                                {liveUpdate && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" title="Live webhook update" />}
                              </span>
                            ) : effectiveCourierStatus === 'In Transit' ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 inline-flex items-center gap-1">
                                <Truck className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                <span>In Transit</span>
                                {liveUpdate && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" title="Live webhook update" />}
                              </span>
                            ) : effectiveCourierStatus === 'Returned' ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                                <span>Returned</span>
                                {liveUpdate && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" title="Live webhook update" />}
                              </span>
                            ) : effectiveCourierStatus === 'Partial' ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                                <span>Partial</span>
                                {liveUpdate && <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" title="Live webhook update" />}
                              </span>
                            ) : effectiveCourierStatus === 'Pending Pickup' ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                <span>Pending</span>
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-[#1A1A1A] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-[#2A2A2A]">
                                Untracked
                              </span>
                            )}
                          </td>

                          {/* Consignment ID */}
                          <td className="py-2.5 px-3.5 text-center font-mono text-[11px] whitespace-nowrap">
                            {group.isPos ? (
                              <span className="text-slate-600 dark:text-slate-400 text-[11px] italic">In-Store Register</span>
                            ) : group.consignmentIds.length > 0 ? (
                              <div className="flex flex-col gap-1 items-center">
                                {group.consignmentIds.map((cid, cIdx) => (
                                  <a
                                    key={`consignment-${cid}-${cIdx}`}
                                    href={`https://pathao.com/courier/tracking/?consignment_id=${encodeURIComponent(cid)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline inline-flex items-center gap-1"
                                    title="Open Pathao Tracking"
                                  >
                                    <span>{cid}</span>
                                    <ExternalLink className="w-3 h-3 opacity-60" />
                                  </a>
                                ))}
                              </div>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">—</span>
                            )}
                          </td>

                          {/* Action Button */}
                          <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDetailOrder(group.primaryRow);
                              }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-[#2A2A2A] bg-white dark:bg-[#121212] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1A1A1A] transition-colors shadow-2xs"
                            >
                              Details
                            </button>
                          </td>
                        </tr>

                        {/* Accordion Sub-Row for Consolidated Order Line Items */}
                        {isExpanded && (
                          <tr className="bg-slate-50/70 dark:bg-[#0D0D0D] border-b border-slate-200/80 dark:border-[#1F1F1F]">
                            <td colSpan={11} className="py-3 px-4 sm:px-6">
                              <div className="rounded-2xl border border-slate-200/90 dark:border-[#222] bg-white dark:bg-[#121212] p-3.5 shadow-xs space-y-2.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                    <Package className="w-3.5 h-3.5 text-blue-500" />
                                    <span>
                                      Order #{group.orderId} Item Breakdown ({group.items.length} unique products, {group.totalQuantity} total pcs)
                                    </span>
                                  </span>
                                  <span className="font-mono font-bold text-slate-800 dark:text-white">
                                    Order Total: ৳ {group.totalAmount.toLocaleString()}
                                  </span>
                                </div>
                                <div className="overflow-x-auto min-w-0 w-full">
                                  <table className="w-full text-left border-collapse text-xs">
                                    <thead className="bg-slate-50 dark:bg-[#181818] text-slate-500 dark:text-slate-400 font-bold uppercase text-[11px] border-b border-slate-200/60 dark:border-[#222]">
                                      <tr>
                                        <th className="py-2 px-3">Item / Apparel</th>
                                        <th className="py-2 px-3">SKU</th>
                                        <th className="py-2 px-3">Category</th>
                                        <th className="py-2 px-3 text-center">Collection</th>
                                        <th className="py-2 px-3 text-center">SIP Inventory</th>
                                        <th className="py-2 px-3 text-center">Qty</th>
                                        <th className="py-2 px-3 text-right">Sale Price</th>
                                        <th className="py-2 px-3 text-right">COGS</th>
                                        <th className="py-2 px-3 text-right">Margin %</th>
                                        <th className="py-2 px-3 text-right">Subtotal</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-[#1F1F1F] font-medium text-slate-700 dark:text-slate-300 text-[11px]">
                                      {group.items.map((item, iIdx) => (
                                        <tr key={`${group.orderId}-item-${iIdx}`} className="hover:bg-slate-50/60 dark:hover:bg-[#171717]">
                                          <td className="py-2 px-3 font-semibold text-slate-800 dark:text-white">
                                            {item.itemName}
                                          </td>
                                          <td className="py-2 px-3 font-mono text-slate-500 dark:text-slate-400">
                                            {item.sku || 'N/A'}
                                          </td>
                                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                                            {item.category}
                                          </td>
                                          <td className="py-2 px-3 text-center">
                                            {item.isSelects ? (
                                              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                💎 Selects
                                              </span>
                                            ) : (
                                              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                                📦 Regular
                                              </span>
                                            )}
                                          </td>
                                          <td className="py-2 px-3 text-center whitespace-nowrap">
                                            <SipInventoryBadge inventory={item.sipInventory} branchCode={item.branchCode} />
                                          </td>
                                          <td className="py-2 px-3 text-center font-bold text-slate-900 dark:text-white">
                                            {item.quantity}
                                          </td>
                                          <td className="py-2 px-3 text-right text-slate-800 dark:text-slate-200 font-mono font-semibold">
                                            ৳ {item.itemCost.toLocaleString()}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                                            {(() => {
                                              const cInfo = getItemCogsInfo(item.sku, item.itemCost, {
                                                itemName: item.itemName,
                                              });
                                              const itemCogs =
                                                typeof item.cogs === 'number' && item.cogs > 0
                                                  ? item.cogs
                                                  : typeof cInfo.cogs === 'number' && cInfo.cogs > 0
                                                  ? cInfo.cogs
                                                  : null;
                                              const isExact = Boolean(item.isExactCogs || cInfo.isExact);
                                              if (itemCogs === null) {
                                                return (
                                                  <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                                    didn&apos;tget
                                                  </span>
                                                );
                                              }
                                              return (
                                                <span className="inline-flex items-center justify-end gap-1">
                                                  <span className="font-medium">৳ {itemCogs.toLocaleString()}</span>
                                                  {isExact && (
                                                    <span
                                                      className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded px-1"
                                                      title={
                                                        cInfo.cogsSource === 'MANAGEMENT_SPECIFIED'
                                                          ? 'Management-specified product COGS'
                                                          : 'Exact buying price from WooCommerce REST API'
                                                      }
                                                    >
                                                      {cInfo.cogsSource === 'MANAGEMENT_SPECIFIED' ? 'MGMT' : 'WC'}
                                                    </span>
                                                  )}
                                                </span>
                                              );
                                            })()}
                                          </td>
                                          <td className="py-2 px-3 text-right font-mono">
                                            {(() => {
                                              const cInfo = getItemCogsInfo(item.sku, item.itemCost, {
                                                itemName: item.itemName,
                                              });
                                              const itemMargin =
                                                typeof item.cogs === 'number' && item.cogs > 0 && item.itemCost > 0
                                                  ? typeof item.marginPercent === 'number'
                                                    ? item.marginPercent
                                                    : Number((((item.itemCost - item.cogs) / item.itemCost) * 100).toFixed(1))
                                                  : typeof cInfo.marginPercent === 'number'
                                                  ? cInfo.marginPercent
                                                  : null;
                                              if (itemMargin === null) {
                                                return (
                                                  <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                                    didn&apos;tget
                                                  </span>
                                                );
                                              }
                                              return (
                                                <span
                                                  className={`text-[11px] font-bold ${
                                                    itemMargin < 0
                                                      ? 'text-rose-600 dark:text-rose-400'
                                                      : itemMargin >= 50
                                                      ? 'text-emerald-600 dark:text-emerald-400'
                                                      : itemMargin >= 35
                                                      ? 'text-blue-600 dark:text-blue-400'
                                                      : 'text-amber-600 dark:text-amber-400'
                                                  }`}
                                                >
                                                  {itemMargin}%
                                                </span>
                                              );
                                            })()}
                                          </td>
                                          <td className="py-2 px-3 text-right font-black text-slate-900 dark:text-white font-mono">
                                            ৳ {item.amount.toLocaleString()}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {orderWiseVirtualizer.paddingBottom > 0 && (
                    <tr className="pointer-events-none select-none border-0" aria-hidden="true">
                      <td colSpan={11} style={{ height: `${orderWiseVirtualizer.paddingBottom}px`, padding: 0, border: 0 }} />
                    </tr>
                  )}
                </>
              )
            ) : (
              filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-6 px-4">
                    <NoSearchResults
                      searchTerm={searchQuery}
                      viewName="Live Operations Terminal"
                      onClearFilters={() => {
                        setSearchQuery('');
                        setCategoryFilter('ALL');
                        setCourierFilter('ALL');
                      }}
                    />
                  </td>
                </tr>
              ) : (
                <>
                  {itemWiseVirtualizer.paddingTop > 0 && (
                    <tr className="pointer-events-none select-none border-0" aria-hidden="true">
                      <td colSpan={12} style={{ height: `${itemWiseVirtualizer.paddingTop}px`, padding: 0, border: 0 }} />
                    </tr>
                  )}
                  {itemWiseVirtualizer.virtualItems.map(({ item: row, index: idx }) => {
                    const oid = String(row['Order ID'] || row.orderId || '');
                    const prodName = String(row['Item Name'] || 'Apparel Item');
                    const sku = String(row.SKU || '');
                    const cat = getCategoryForSales(prodName);
                    const isSelects = classifyProductLine(prodName, sku, cat) === 'DEEN Selects';
                    const qty = Number(row.Quantity) || 1;
                    const itemCost = Number(row['Item Cost']) || 0;
                    const orderAmt = Number(row['Order Amount']) || itemCost * qty;
                    const rawWc = String(
                      (row as Record<string, unknown>).rawWcStatus ||
                      (row as Record<string, unknown>)['WooCommerce Status'] ||
                      (row as Record<string, unknown>).wc_status ||
                      (row as Record<string, unknown>).status ||
                      'shipped'
                    );
                    const wcStatus = rawWc === 'completed' ? 'Shipped (Completed)' : rawWc;
                    const rawCourierStatus = String(row['Courier Status'] || row.courierStatus || 'Untracked');
                    const consignmentId = String(row['Consignment ID'] || row.consignmentId || '').trim();
                    const hasDiscrepancy = Boolean(row.hasDiscrepancy);
                    const liveUpdates = getLiveWebhookUpdates();
                    const liveUpdate = (consignmentId && liveUpdates.get(consignmentId)) || liveUpdates.get(`order_${oid}`);
                    const effectiveCourierStatus = liveUpdate ? liveUpdate.normalizedStatus : rawCourierStatus;

                    return (
                      <tr
                        key={`live-order-row-${oid}-${idx}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedDetailOrder(row)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedDetailOrder(row);
                          }
                        }}
                        className={`hover:bg-slate-50/80 dark:hover:bg-[#141414] transition-colors cursor-pointer group ${
                          hasDiscrepancy ? 'bg-rose-50/30 dark:bg-rose-950/20' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3.5 font-bold text-blue-600 dark:text-blue-400 font-mono whitespace-nowrap">
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="group-hover:underline">{oid}</span>
                              {hasDiscrepancy && (
                                <span title={`Discrepancy: ${row.discrepancyType || 'Status mismatch'}`} className="text-rose-500">
                                  <AlertTriangle className="w-3.5 h-3.5 inline" />
                                </span>
                              )}
                              <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                            {(() => {
                              const exInfo = extractExchangeInfo(row);
                              const branch = detectFulfillmentBranch(row);
                              const isExchangeOrder = exInfo.isExchange || branch.branchCode === 'EXCHANGE';

                              if (isExchangeOrder) {
                                return (
                                  <span
                                    className="inline-block self-start px-2 py-0.5 rounded-md text-[11px] font-bold tracking-tight bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 font-sans shadow-2xs"
                                    title={exInfo.type === 'replacement' ? `Replacement for #${exInfo.referencedOrderId}` : 'Exchanged Order'}
                                  >
                                    {exInfo.displayTag || 'Exchange'}
                                  </span>
                                );
                              }

                              if (isOrderPos(row)) {
                                const bCode = branch.branchCode;
                                const label = bCode === 'MIRPUR' ? 'Mirpur Outlet'
                                  : bCode === 'WARI' ? 'Wari Outlet'
                                  : bCode === 'CUMILLA' ? 'Cumilla Outlet'
                                  : bCode === 'SYLHET' ? 'Sylhet Outlet'
                                  : 'Outlet';
                                return (
                                  <span
                                    className="inline-block self-start px-1.5 py-0.5 rounded text-[11px] font-bold tracking-tight bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 font-sans shadow-2xs"
                                    title="Physical Walk-In In-Store Outlet Sale"
                                  >
                                    🏬 {label}
                                  </span>
                                );
                              }

                              if (!branch.isBranchFulfillment) return null;
                              const badgeColor =
                                branch.branchCode === 'MIRPUR'
                                  ? 'bg-purple-100 text-purple-800 border-purple-200'
                                  : branch.branchCode === 'CUMILLA'
                                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                                  : branch.branchCode === 'WARI'
                                  ? 'bg-teal-100 text-teal-800 border-teal-200'
                                  : branch.branchCode === 'SYLHET'
                                  ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200';
                              return (
                                <span
                                  className={`inline-block self-start px-1.5 py-0.5 rounded text-[11px] font-bold tracking-tight border font-sans ${badgeColor}`}
                                  title={`Fulfillment: ${branch.branchName}`}
                                >
                                  {branch.branchName.replace(' Branch', '').replace(' Outlet POS', ' POS')}
                                </span>
                              );
                            })()}
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-500 dark:text-slate-400 whitespace-nowrap text-[11px] font-sans">
                          <div className="flex flex-col gap-0.5">
                            <span>{formatOrderDateTime(row['Order Date'])}</span>
                            {(() => {
                              const oDate = parseOrderDateValue(row['Order Date']);
                              const mDate = getStatusModificationDate(row);
                              if (oDate && mDate) {
                                const diffDays = Math.round((mDate.getTime() - oDate.getTime()) / (1000 * 60 * 60 * 24));
                                const st = String(row['Delivery Status'] || (row as Record<string, unknown>).status || '').toLowerCase();
                                if (diffDays >= 3 && (st === 'completed' || st === 'shipped' || st === 'delivered')) {
                                  return (
                                    <span
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 self-start"
                                      title={`Original order created ${diffDays} days ago, fulfilled/shipped today`}
                                    >
                                      <span>⚡</span>
                                      <span>Backlog Shipped ({diffDays}d)</span>
                                    </span>
                                  );
                                }
                              }
                              return null;
                            })()}
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5">
                          <div className="font-bold text-slate-800 dark:text-white truncate max-w-[140px]" title={String(getExportCustomerName(row) || row['Customer Name'] || '')}>
                            {String(getExportCustomerName(row) || row['Customer Name'] || 'Customer')}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                            {String(getExportPhoneNumber(row) || row.Phone || 'N/A')}
                          </div>
                          {Boolean(getExportPhoneNumber(row) || row.Phone) && (
                            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                              <CustomerRatingBadge
                                rating={getRatingForPhone(getExportPhoneNumber(row) || row.Phone)}
                                phone={String(getExportPhoneNumber(row) || row.Phone)}
                              />
                              {(() => {
                                const r = getRatingForPhone(getExportPhoneNumber(row) || row.Phone);
                                const isHighRisk = r && (r.ratingTier === 'RISKY' || r.riskLevel === 'HIGH' || (r.totalOrders >= 2 && r.deliveredOrders / r.totalOrders < 0.5));
                                if (!isHighRisk) return null;
                                return (
                                  <span
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
                                    title={`High Return Risk: ${r.deliveredOrders}/${r.totalOrders} delivered (${r.successRate}% delivery rate)`}
                                  >
                                    ⚠️ High Risk
                                  </span>
                                );
                              })()}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 max-w-[220px]">
                          <div className="font-semibold text-slate-800 dark:text-white truncate" title={prodName}>
                            {prodName}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono flex items-center gap-1.5">
                            <span>SKU: {sku || 'N/A'}</span>
                            <span>•</span>
                            <span className="text-slate-600 dark:text-slate-300 font-medium">{cat}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                          {isSelects ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              💎 Selects
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                              📦 Regular
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                          <SipInventoryBadge
                            inventory={String(row.sipInventory || row.inventorySource || row.fulfillmentBranch || '')}
                            branchCode={String(row.branchCode || '')}
                          />
                        </td>
                        <td className="py-2.5 px-3.5 text-center font-bold text-slate-800 dark:text-white">
                          {qty}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-medium text-slate-600 dark:text-slate-300">
                          <div className="font-bold text-slate-800 dark:text-white">
                            ৳ {itemCost.toLocaleString()}
                          </div>
                          {(() => {
                            const cInfo = getItemCogsInfo(sku, itemCost, {
                              itemName: prodName,
                            });
                            if (!cInfo.isExact || typeof cInfo.cogs !== 'number') {
                              return (
                                <div className="text-[11px] font-mono font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                                  COGS: didn&apos;tget
                                </div>
                              );
                            }
                            const marginNum = typeof cInfo.marginPercent === 'number' ? cInfo.marginPercent : 0;
                            return (
                              <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono flex items-center justify-end gap-1 mt-0.5">
                                <span>COGS: ৳{cInfo.cogs.toLocaleString()}</span>
                                <span
                                  className={`font-semibold ${
                                    marginNum < 0
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-emerald-600 dark:text-emerald-400'
                                  }`}
                                >
                                  ({marginNum}%)
                                </span>
                                <span
                                  className="text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded px-0.5"
                                  title={
                                    cInfo.cogsSource === 'MANAGEMENT_SPECIFIED'
                                      ? 'Management-specified product COGS'
                                      : 'Exact buying price from WooCommerce REST API'
                                  }
                                >
                                  {cInfo.cogsSource === 'MANAGEMENT_SPECIFIED' ? 'MGMT' : 'WC'}
                                </span>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-2.5 px-3.5 text-right font-black text-slate-900 dark:text-white">
                          ৳ {orderAmt.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                              rawWc === 'completed'
                                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                                : rawWc === 'processing'
                                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                : rawWc === 'on-hold'
                                ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800'
                                : rawWc === 'waiting'
                                ? 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                                : 'bg-slate-100 dark:bg-[#1A1A1A] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#2A2A2A]'
                            }`}
                          >
                            {wcStatus}
                          </span>
                        </td>
                        <td className="py-2.5 px-3.5 text-center whitespace-nowrap">
                          {isOrderPos(row) ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1">
                              <span>🏪 In-Store</span>
                            </span>
                          ) : effectiveCourierStatus === 'Delivered' ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              <span>Delivered</span>
                              {liveUpdate && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" title="Live webhook update" />}
                            </span>
                          ) : effectiveCourierStatus === 'In Transit' ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 inline-flex items-center gap-1">
                              <Truck className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                              <span>In Transit</span>
                              {liveUpdate && <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" title="Live webhook update" />}
                            </span>
                          ) : effectiveCourierStatus === 'Returned' ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                              <span>Returned</span>
                              {liveUpdate && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" title="Live webhook update" />}
                            </span>
                          ) : effectiveCourierStatus === 'Partial' ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                              <span>Partial</span>
                              {liveUpdate && <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" title="Live webhook update" />}
                            </span>
                          ) : effectiveCourierStatus === 'Pending Pickup' ? (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 inline-flex items-center gap-1">
                              <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                              <span>Pending</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-[#1A1A1A] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-[#2A2A2A]">
                              Untracked
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 text-center font-mono text-[11px] whitespace-nowrap">
                          {isOrderPos(row) ? (
                            <span className="text-slate-600 dark:text-slate-400 text-[11px] italic">In-Store Register</span>
                          ) : consignmentId ? (
                            <a
                              href={`https://pathao.com/courier/tracking/?consignment_id=${encodeURIComponent(consignmentId)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline inline-flex items-center gap-1"
                              title="Open Pathao Tracking"
                            >
                              <span>{consignmentId}</span>
                              <ExternalLink className="w-3 h-3 opacity-60" />
                            </a>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {itemWiseVirtualizer.paddingBottom > 0 && (
                    <tr className="pointer-events-none select-none border-0" aria-hidden="true">
                      <td colSpan={12} style={{ height: `${itemWiseVirtualizer.paddingBottom}px`, padding: 0, border: 0 }} />
                    </tr>
                  )}
                </>
              )
            )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
