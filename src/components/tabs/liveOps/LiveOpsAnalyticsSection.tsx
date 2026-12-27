"use client";

import React from 'react';
import { Camera, Check, Loader2 } from 'lucide-react';
import type { LiveOpsReport } from '@/lib/liveOpsProcessor';
import { LiveRevenueDonutChart } from '@/components/charts/LiveRevenueDonutChart';
import { LiveVolumeBarChart, type BarChartSizeMode } from '@/components/charts/LiveVolumeBarChart';

export interface LiveOpsAnalyticsSectionProps {
  report: LiveOpsReport;
  selectedHistoricalDate: string | null;
  channelFilter: 'ALL' | 'ONLINE' | 'POS';
  posBranchFilter: 'ALL' | 'MIRPUR' | 'WARI' | 'CUMILLA' | 'SYLHET';
  selectedView: 'Today Shipped' | "Today's Orders" | 'Queue';
  showSubCategory: boolean;
  onToggleSubCategory: () => void;
  activeCategoryItems: LiveOpsReport['categoryItems'];
  categoryFilter: string;
  onSelectCategory: (cat: string) => void;
  resolvedCardMinHeight: number;
  barChartSize: BarChartSizeMode;
  barChartCustomHeight: number | null;
  onSetSizeMode: (mode: BarChartSizeMode) => void;
  onAdjustHeight: (delta: number) => void;
  onOpenVolumeModal: () => void;
  onCaptureSnapshot?: () => void;
  isCapturingSnapshot?: boolean;
  snapshotCaptured?: boolean;
}

export function LiveOpsAnalyticsSection({
  report,
  selectedHistoricalDate,
  channelFilter,
  posBranchFilter,
  selectedView,
  showSubCategory,
  onToggleSubCategory,
  activeCategoryItems,
  categoryFilter,
  onSelectCategory,
  resolvedCardMinHeight,
  barChartSize,
  barChartCustomHeight,
  onSetSizeMode,
  onAdjustHeight,
  onOpenVolumeModal,
  onCaptureSnapshot,
  isCapturingSnapshot = false,
  snapshotCaptured = false,
}: LiveOpsAnalyticsSectionProps) {
  return (
    <>
      {/* ── Performance Outlook & Category Analytics (Directly Below KPI Cards: Pixel-Matched to DEEN-OPS Screenshot) ── */}
      <div className="space-y-4">
        {/* Section Header */}
        <div className="flex items-center justify-between flex-wrap gap-3 pt-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xl">📊</span>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight font-headline flex items-center gap-2">
              <span>Performance Outlook & Category Analytics</span>
              {selectedHistoricalDate ? (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  🗓️ {report.refDayName} ({report.referenceDate})
                </span>
              ) : (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1A1A1A] text-slate-600 dark:text-slate-400">
                  {channelFilter === 'POS'
                    ? (posBranchFilter === 'ALL' ? 'All Outlets' : `${posBranchFilter} Outlet`)
                    : selectedView === 'Queue'
                    ? "Fulfillment Queue (Waiting & Hold)"
                    : selectedView === "Today's Orders"
                    ? "Today's Active Orders"
                    : "Today Shipped"}
                </span>
              )}
            </h2>
          </div>

          <div className="flex items-center gap-3 select-none flex-wrap">
            {onCaptureSnapshot && (
              <button
                type="button"
                data-snapshot-exclude="true"
                onClick={onCaptureSnapshot}
                disabled={isCapturingSnapshot}
                title="Copy screenshot to clipboard & download PNG"
                aria-label="Copy screenshot to clipboard and download PNG"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-[#141414] hover:bg-slate-50 dark:hover:bg-[#1F1F1F] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#2A2A2A] shadow-2xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 cursor-pointer disabled:opacity-60"
              >
                {isCapturingSnapshot ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                ) : snapshotCaptured ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Camera className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                )}
                <span className="hidden sm:inline">
                  {isCapturingSnapshot ? 'Capturing...' : snapshotCaptured ? 'Copied & Saved' : 'Screenshot'}
                </span>
              </button>
            )}

            {/* Show Sub-Category View Toggle with clear Active/Inactive State */}
            <div className="flex items-center gap-2 select-none">
              <label className="flex items-center gap-2 cursor-pointer">
                <button
                  type="button"
                  role="switch"
                  aria-checked={showSubCategory}
                  aria-label={showSubCategory ? 'Switch to Top-Level Category View' : 'Switch to Granular Sub-Category View'}
                  onClick={onToggleSubCategory}
                  className={`w-9 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors duration-200 ${
                    showSubCategory ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                  title={showSubCategory ? 'Switch to Top-Level Category View' : 'Switch to Granular Sub-Category View'}
                >
                  <div
                    className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ${
                      showSubCategory ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <span>{showSubCategory ? 'Sub-Category View' : 'Category View'}</span>
                  <span className={`text-[11px] px-1.5 py-0.5 rounded font-mono font-bold ${
                    showSubCategory
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                      : 'bg-slate-100 text-slate-700 dark:bg-[#1A1A1A] dark:text-slate-300 border border-slate-200 dark:border-[#2A2A2A]'
                  }`}>
                    {showSubCategory ? 'Granular' : 'Top Families'}
                  </span>
                </span>
              </label>
              <span
                className="text-slate-600 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-help text-xs"
                title="Category View groups by top apparel families (e.g. Jeans, Twill, FS Shirt). Sub-Category View breaks them down into fit & fabric variants (e.g. Regular Fit / Slim Fit Jeans, Flannel Shirt, Oxford Shirt, 5-Pocket Twill)."
              >
                (?)
              </span>
            </div>
          </div>
        </div>

        {/* Dual Split Ratio Progress Bars (DEEN Selects vs DEEN Regular) */}
        <div className="snapshot-split-grid grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Revenue Split Bar */}
          <div className="space-y-1.5 px-0.5 group cursor-pointer">
            <div className="flex items-center justify-between text-[11px] mb-0.5">
              <span className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <span>💰</span>
                <span>Revenue Share Contribution</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Total: ৳{report.salesRevenue.rawValue.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1 group-hover:scale-105 transition-transform duration-200 origin-left">
                <span>💎 Selects:</span>
                <strong>৳ {report.selectsStats.selectsRevenue.toLocaleString()}</strong>
                <span className="text-slate-500 dark:text-slate-400 font-normal">({report.selectsStats.selectsQty} pcs · {report.selectsStats.selectsRevShare}%)</span>
              </span>
              <span className="text-blue-700 dark:text-blue-400 font-bold flex items-center gap-1 group-hover:scale-105 transition-transform duration-200 origin-right">
                <span className="text-slate-500 dark:text-slate-400 font-normal">({report.selectsStats.regularRevShare}% · {report.selectsStats.regularQty} pcs)</span>
                <strong>৳ {report.selectsStats.regularRevenue.toLocaleString()}</strong>
                <span>📦 Regular</span>
              </span>
            </div>
            {/* Visual Dual Progress Bar */}
            <div className="w-full bg-slate-200 dark:bg-[#1F1F1F] rounded-full h-1.5 hover:h-2 transition-all duration-300 overflow-hidden flex cursor-pointer">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                style={{ width: `${report.selectsStats.selectsRevShare}%` }}
                title={`DEEN Selects Revenue: ${report.selectsStats.selectsRevShare}%`}
              />
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                style={{ width: `${report.selectsStats.regularRevShare}%` }}
                title={`DEEN Regular Revenue: ${report.selectsStats.regularRevShare}%`}
              />
            </div>
          </div>

          {/* Volume Split Bar */}
          <div className="space-y-1.5 px-0.5 group cursor-pointer">
            <div className="flex items-center justify-between text-[11px] mb-0.5">
              <span className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <span>📦</span>
                <span>Shipped Volume Split</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Total: {report.shippedItems.rawValue} pcs</span>
            </div>
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1 group-hover:scale-105 transition-transform duration-200 origin-left">
                <span>💎 Selects:</span>
                <strong>{report.selectsStats.selectsQty} pcs</strong>
                <span className="text-slate-500 dark:text-slate-400 font-normal">({report.selectsStats.selectsQtyShare}% · ৳{report.selectsStats.selectsRevenue.toLocaleString()})</span>
              </span>
              <span className="text-blue-700 dark:text-blue-400 font-bold flex items-center gap-1 group-hover:scale-105 transition-transform duration-200 origin-right">
                <span className="text-slate-500 dark:text-slate-400 font-normal">(৳{report.selectsStats.regularRevenue.toLocaleString()} · {report.selectsStats.regularQtyShare}%)</span>
                <strong>{report.selectsStats.regularQty} pcs</strong>
                <span>📦 Regular</span>
              </span>
            </div>
            {/* Visual Dual Progress Bar */}
            <div className="w-full bg-slate-200 dark:bg-[#1F1F1F] rounded-full h-1.5 hover:h-2 transition-all duration-300 overflow-hidden flex cursor-pointer">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                style={{ width: `${report.selectsStats.selectsQtyShare}%` }}
                title={`DEEN Selects Volume: ${report.selectsStats.selectsQtyShare}%`}
              />
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 transition-all duration-500"
                style={{ width: `${report.selectsStats.regularQtyShare}%` }}
                title={`DEEN Regular Volume: ${report.selectsStats.regularQtyShare}%`}
              />
            </div>
          </div>
        </div>

        {/* Side-by-Side Charts (Donut & Volume Bar) - Dynamic Screen Utilization */}
        <div className="snapshot-charts-grid grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          {/* Left Chart: Revenue Share (TK) Donut */}
          <div
            className="[container-type:inline-size] min-w-0 bg-white dark:bg-black border border-slate-200/90 dark:border-[#1F1F1F] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between transition-all duration-300 h-full"
            style={{ minHeight: `${resolvedCardMinHeight}px` }}
          >
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs sm:text-sm font-black text-slate-800 dark:text-white tracking-tight font-headline flex items-center justify-between gap-1.5 w-full">
                <span className="flex items-center gap-1.5">
                  <span>🔥</span>
                  <span>{showSubCategory ? 'Revenue Share by Sub-Category (TK)' : 'Revenue Share by Category (TK)'}</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                    • {selectedHistoricalDate ? `${report.refDayName.slice(0, 3)} (${report.referenceDate.slice(5)})` : 'Today'}
                  </span>
                </span>
                {categoryFilter !== 'ALL' && (
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
                    Filter: {categoryFilter}
                  </span>
                )}
              </h3>
            </div>

            <div className="w-full flex-1 flex items-center justify-center">
              <LiveRevenueDonutChart
                items={activeCategoryItems}
                totalRevenue={report.salesRevenue.rawValue}
                selectsShare={report.selectsStats.selectsRevShare}
                selectedCategory={categoryFilter}
                onSelectCategory={onSelectCategory}
                isSubCategory={showSubCategory}
              />
            </div>
          </div>

          {/* Right Chart: Sales Volume by Category Bar Chart */}
          <div
            className="[container-type:inline-size] min-w-0 bg-white dark:bg-black border border-slate-200/90 dark:border-[#1F1F1F] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col justify-between transition-all duration-300 h-full"
            style={{ minHeight: `${resolvedCardMinHeight}px` }}
          >
            <div className="flex items-center justify-between mb-2 gap-2 flex-wrap sm:flex-nowrap">
              <h3 className="text-xs sm:text-sm font-black text-slate-800 dark:text-white tracking-tight font-headline flex items-center gap-1.5 shrink-0">
                <span>📦</span>
                <span>{showSubCategory ? 'Sales Volume by Sub-Category' : 'Sales Volume by Category'}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                  • {selectedHistoricalDate ? `${report.refDayName.slice(0, 3)} (${report.referenceDate.slice(5)})` : 'Today'}
                </span>
              </h3>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap sm:flex-nowrap">
                {categoryFilter !== 'ALL' && (
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
                    Filter: {categoryFilter}
                  </span>
                )}

                {/* Interactive Chart Size / Height Adjuster (Adjusts highest bar scale & chart size) */}
                <div className="flex items-center bg-slate-100 dark:bg-[#181818] rounded-xl p-0.5 border border-slate-200/80 dark:border-[#2A2A2A] shadow-2xs">
                  <span className="text-[11px] font-black text-slate-600 dark:text-slate-400 px-1.5 select-none" title="Adjust chart height & bar scale">
                    ↕ Size
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetSizeMode('AUTO')}
                    className={`px-1.5 py-0.5 rounded-lg text-[11px] font-bold transition-all ${
                      barChartSize === 'AUTO' && !barChartCustomHeight
                        ? 'bg-white dark:bg-[#282828] text-rose-600 dark:text-rose-400 shadow-2xs font-black'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title="Dynamic Auto: Automatically scales chart size to the highest bar"
                  >
                    Auto
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetSizeMode('STANDARD')}
                    className={`px-1.5 py-0.5 rounded-lg text-[11px] font-bold transition-all ${
                      barChartSize === 'STANDARD' && !barChartCustomHeight
                        ? 'bg-white dark:bg-[#282828] text-rose-600 dark:text-rose-400 shadow-2xs font-black'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title="Mid: Standard balanced height (480px)"
                  >
                    Mid
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetSizeMode('TALL')}
                    className={`px-1.5 py-0.5 rounded-lg text-[11px] font-bold transition-all ${
                      barChartSize === 'TALL' && !barChartCustomHeight
                        ? 'bg-white dark:bg-[#282828] text-rose-600 dark:text-rose-400 shadow-2xs font-black'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title="Tall: Extended height for prominent vertical bars (580px)"
                  >
                    Tall
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetSizeMode('MAX')}
                    className={`px-1.5 py-0.5 rounded-lg text-[11px] font-bold transition-all ${
                      barChartSize === 'MAX' && !barChartCustomHeight
                        ? 'bg-white dark:bg-[#282828] text-rose-600 dark:text-rose-400 shadow-2xs font-black'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title="Max: Maximum expanded height (680px)"
                  >
                    Max
                  </button>

                  {/* Stepper height buttons for fine control */}
                  <div className="flex items-center border-l border-slate-200 dark:border-[#2A2A2A] ml-0.5 pl-0.5">
                    <button
                      type="button"
                      onClick={() => onAdjustHeight(-30)}
                      className="w-4 h-4 rounded flex items-center justify-center text-[11px] font-bold text-slate-500 hover:bg-white dark:hover:bg-[#282828] dark:text-slate-400"
                      title="Decrease chart height (-30px)"
                      aria-label="Decrease chart height"
                    >
                      -
                    </button>
                    <button
                      type="button"
                      onClick={() => onAdjustHeight(+30)}
                      className="w-4 h-4 rounded flex items-center justify-center text-[11px] font-bold text-slate-500 hover:bg-white dark:hover:bg-[#282828] dark:text-slate-400"
                      title="Increase chart height (+30px)"
                      aria-label="Increase chart height"
                    >
                      +
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenVolumeModal()}
                  className="p-1 px-2 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-[#1A1A1A] dark:hover:bg-[#252525] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-[#2A2A2A] transition-all flex items-center gap-1 shadow-2xs"
                  title="Open in fullscreen modal"
                >
                  <span>⛶</span>
                  <span className="text-[11px]">Fullscreen</span>
                </button>
              </div>
            </div>

            <div className="w-full flex-1 flex items-center justify-center">
              <LiveVolumeBarChart
                items={activeCategoryItems}
                avgUnitsSold={report.avgUnitsSold}
                selectedCategory={categoryFilter}
                onSelectCategory={onSelectCategory}
                isSubCategory={showSubCategory}
                isFullWidth={false}
                sizeMode={barChartSize}
                customHeight={barChartCustomHeight}
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
