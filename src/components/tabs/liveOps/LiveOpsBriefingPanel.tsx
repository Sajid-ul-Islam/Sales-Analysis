"use client";

import React from 'react';
import { Copy, Download, FileText } from 'lucide-react';
import type { LiveOpsReport } from '@/lib/liveOpsProcessor';

export interface LiveOpsBriefingPanelProps {
  report: LiveOpsReport;
  selectedHistoricalDate: string | null;
  briefingViewMode: 'structured' | 'text';
  setBriefingViewMode: (mode: 'structured' | 'text') => void;
  briefingCopied: boolean;
  onCopyBriefing: () => void;
  onExportExcel: () => void;
  onExportAll7DaysExcel: () => void;
  onExportHtml: () => void;
  onFilterByProduct: (productName: string) => void;
}

export function LiveOpsBriefingPanel({
  report,
  selectedHistoricalDate,
  briefingViewMode,
  setBriefingViewMode,
  briefingCopied,
  onCopyBriefing,
  onExportExcel,
  onExportAll7DaysExcel,
  onExportHtml,
  onFilterByProduct,
}: LiveOpsBriefingPanelProps) {
  return (
    <>
      {/* ── Executive Operations Briefing Panel (7-Day Performance Analysis) ── */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-700/80 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700/60 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-lg">
              📋
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-black tracking-tight text-white font-headline">
                  DEEN Sales Executive Briefing
                </h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  {selectedHistoricalDate ? 'Historical Audit' : 'Live Status'}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {report.executiveBriefing.dateFormatted} • Operational Summary &amp; Performance vs 7-Day Average
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex p-0.5 rounded-xl bg-black/40 border border-slate-700/70">
              <button
                type="button"
                onClick={() => setBriefingViewMode('structured')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  briefingViewMode === 'structured'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Structured View
              </button>
              <button
                type="button"
                onClick={() => setBriefingViewMode('text')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  briefingViewMode === 'text'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Briefing Text
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onCopyBriefing();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-xs active:scale-95"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{briefingCopied ? 'Copied Briefing! ✓' : 'Copy Briefing'}</span>
            </button>

            <button
              type="button"
              onClick={onExportExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-xs active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export {report.referenceDate} Excel</span>
            </button>

            <button
              type="button"
              onClick={onExportAll7DaysExcel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold transition-all shadow-xs active:scale-95"
              title="Export all orders dispatched across the active period to Excel (.xlsx)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export All Dispatches (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={onExportHtml}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition-all shadow-xs active:scale-95"
              title="Export complete self-contained HTML report with KPI cards and charts"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export HTML</span>
            </button>
          </div>
        </div>

        {briefingViewMode === 'text' ? (
          /* Text View: Pre-formatted briefing text matching copy output */
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold text-slate-400">Exact Briefing Text (Formatted for Instant Sharing):</span>
              <span className="text-[11px] text-indigo-300">Click below or use Copy Briefing button</span>
            </div>
            <pre
              onClick={onCopyBriefing}
              className="bg-black/40 hover:bg-black/50 border border-white/10 rounded-2xl p-4 text-xs font-mono text-slate-200 whitespace-pre-wrap leading-relaxed cursor-pointer transition-colors shadow-inner selection:bg-indigo-600 selection:text-white"
            >
              {report.executiveBriefing.clipboardText}
            </pre>
          </div>
        ) : (
          /* Structured View: Rich interactive cards representing every section of the Briefing */
          <div className="space-y-4">
            {/* Top 4 Core Performance Metric Chips */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="kpi-card min-w-0 bg-white/5 border border-white/10 rounded-2xl p-3">
                <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider truncate block">
                  Dispatched Volume
                </span>
                <div className="kpi-metric-number text-lg sm:text-xl font-black text-white font-headline mt-0.5 truncate block" title={`${report.executiveBriefing.totalOrders} orders`}>
                  {report.executiveBriefing.totalOrders} <span className="text-xs font-normal text-slate-400">orders</span>
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  {report.executiveBriefing.totalItems} items dispatched
                </div>
              </div>

              <div className="kpi-card min-w-0 bg-white/5 border border-white/10 rounded-2xl p-3">
                <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider truncate block">
                  Gross Value &amp; AOV
                </span>
                <div className="kpi-metric-number text-lg sm:text-xl font-black text-emerald-400 font-headline mt-0.5 truncate block" title={`৳ ${report.executiveBriefing.totalRevenue.toLocaleString()}`}>
                  ৳ {report.executiveBriefing.totalRevenue.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  AOV: ৳ {report.executiveBriefing.aov.toLocaleString()}
                </div>
              </div>

              <div className="kpi-card min-w-0 bg-white/5 border border-white/10 rounded-2xl p-3">
                <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider truncate block">
                  vs 7-Day Daily Avg
                </span>
                <div className={`kpi-metric-number text-lg sm:text-xl font-black font-headline mt-0.5 truncate block ${(report.executiveBriefing.vs7dVolumePct || 0) >= 0 ? 'text-emerald-400' : 'text-amber-400'}`} title={`${(report.executiveBriefing.vs7dVolumePct || 0) >= 0 ? '+' : ''}${report.executiveBriefing.vs7dVolumePct}% items`}>
                  {(report.executiveBriefing.vs7dVolumePct || 0) >= 0 ? '+' : ''}{report.executiveBriefing.vs7dVolumePct}% items
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  {(report.executiveBriefing.vs7dRevenuePct || 0) >= 0 ? '+' : ''}{report.executiveBriefing.vs7dRevenuePct}% revenue
                </div>
              </div>

              <div className="kpi-card min-w-0 bg-white/5 border border-white/10 rounded-2xl p-3">
                <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider truncate block">
                  Top Category &amp; SKU
                </span>
                <div className="text-sm font-black text-sky-300 truncate mt-0.5" title={report.executiveBriefing.topCategory.name}>
                  {report.executiveBriefing.topCategory.name} ({report.executiveBriefing.topCategory.volume} pcs)
                </div>
                <div className="text-[11px] text-slate-300 truncate" title={report.executiveBriefing.topProduct.name}>
                  {report.executiveBriefing.topProduct.name}
                </div>
              </div>
            </div>

            {/* Briefing Modules: Collection Split, Dispatch IDs, Channel Breakdown, Top Products */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* Module 1: 🏷️ Collection Split */}
              <div className="kpi-card min-w-0 bg-white/5 border border-white/10 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1.5">
                    <span>🏷️</span> Collection Split
                  </span>
                  <span className="text-[11px] font-bold text-indigo-300">
                    {report.executiveBriefing.selectsStats?.selectsRevShare ?? report.executiveBriefing.selectsSharePct}% Selects
                  </span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300 flex items-center gap-1">💎 Selects:</span>
                    <span className="font-bold text-indigo-300">
                      ৳ {(report.executiveBriefing.selectsStats?.selectsRevenue ?? 0).toLocaleString()}
                      <span className="text-[11px] font-normal text-slate-400 ml-1">
                        ({report.executiveBriefing.selectsStats?.selectsQty ?? 0} pcs)
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300 flex items-center gap-1">📦 Regular:</span>
                    <span className="font-bold text-slate-200">
                      ৳ {(report.executiveBriefing.selectsStats?.regularRevenue ?? 0).toLocaleString()}
                      <span className="text-[11px] font-normal text-slate-400 ml-1">
                        ({report.executiveBriefing.selectsStats?.regularQty ?? 0} pcs)
                      </span>
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-1.5 flex overflow-hidden mt-1">
                    <div
                      className="bg-indigo-400 h-full"
                      style={{ width: `${report.executiveBriefing.selectsStats?.selectsRevShare ?? report.executiveBriefing.selectsSharePct}%` }}
                      title="DEEN Selects"
                    />
                    <div
                      className="bg-slate-600 h-full"
                      style={{ width: `${report.executiveBriefing.selectsStats?.regularRevShare ?? (100 - report.executiveBriefing.selectsSharePct)}%` }}
                      title="DEEN Regular"
                    />
                  </div>
                </div>
              </div>

              {/* Module 2: 📋 Fulfillment Tracking */}
              <div className="kpi-card min-w-0 bg-white/5 border border-white/10 rounded-2xl p-3.5 space-y-2">
                <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1.5 truncate">
                  <span>📋</span> Dispatch Tracking
                </span>
                <div className="space-y-1.5 text-xs min-w-0">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-400">Last Shipped Order:</div>
                    <div className="font-mono font-bold text-emerald-400 text-sm truncate">
                      #{report.executiveBriefing.fulfillment?.lastShippedOrder || 'None'}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-400">Last Pathao Print:</div>
                    <div className="font-mono font-bold text-indigo-300 text-sm truncate">
                      {report.executiveBriefing.fulfillment?.lastPathaoPrint ? `${report.executiveBriefing.fulfillment.lastPathaoPrint}` : 'None'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Module 3: 🛒 Order Channel Breakdown */}
              <div className="kpi-card min-w-0 bg-white/5 border border-white/10 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between min-w-0">
                  <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1.5 truncate">
                    <span>🛒</span> Channel Split
                  </span>
                  <span className="text-[11px] font-bold text-white shrink-0">
                    {report.executiveBriefing.channelBreakdown?.totalOrders ?? report.executiveBriefing.totalOrders} total
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 text-center">
                  <div className="bg-white/5 rounded-xl p-2 min-w-0">
                    <div className="text-[11px] text-slate-400 truncate">🚀 Ecom + Outlet dispatch</div>
                    <div className="font-bold text-sky-400 text-sm mt-0.5 truncate">
                      {report.executiveBriefing.channelBreakdown?.ecomCount ?? report.executiveBriefing.totalOrders} + {report.executiveBriefing.channelBreakdown?.outletDispatchCount ?? 0}
                    </div>
                  </div>
                  <div className="bg-white/5 rounded-xl p-2 min-w-0">
                    <div className="text-[11px] text-slate-400 truncate">🔄 Exchanges</div>
                    <div className="font-bold text-amber-400 text-sm mt-0.5 truncate">
                      {report.executiveBriefing.channelBreakdown?.exchangeCount ?? 0}
                    </div>
                  </div>
                </div>
              </div>

              {/* Module 4: 🔥 Top Performing Products */}
              <div className="kpi-card min-w-0 bg-white/5 border border-white/10 rounded-2xl p-3.5 space-y-1.5">
                <span className="text-[11px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1.5">
                  <span>🔥</span> Top Products
                </span>
                <div className="space-y-1 text-xs">
                  {report.executiveBriefing.top3Products && report.executiveBriefing.top3Products.length > 0 ? (
                    report.executiveBriefing.top3Products.map((p, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px]">
                        <span className="truncate pr-1 text-slate-200" title={p.name}>
                          <span className="text-amber-400 font-bold mr-1">#{idx + 1}</span> {p.name}
                        </span>
                        <span className="font-bold text-sky-300 shrink-0">
                          {p.units.toFixed(1)} <span className="font-normal text-[11px] text-slate-400">pcs</span>
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-400 text-xs">None recorded</div>
                  )}
                </div>
              </div>
            </div>

            {/* Executive Takeaway Bullet Points */}
            <div className="bg-black/25 rounded-2xl p-3.5 border border-white/5 space-y-1.5 text-xs text-slate-200">
              <div className="font-bold text-slate-300 text-[11px] uppercase tracking-wider mb-1">
                Operational Highlights &amp; Analysis:
              </div>
              {report.executiveBriefing.summaryPoints.map((pt, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="text-indigo-400 text-xs leading-relaxed">•</span>
                  <span className="leading-relaxed">{pt}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Product Demand & Velocity Spotlight Leaderboard ── */}
      <div className="bg-white dark:bg-[#0A0A0A] rounded-3xl border border-slate-200/90 dark:border-[#1F1F1F] p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-[#1F1F1F] pb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🔥</span>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight font-headline">
                Product Demand & Velocity Spotlight ({report.topProducts.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Top selling products and SKUs in active orders flow. Click any product to isolate all corresponding parcels in the ledger below.
              </p>
            </div>
          </div>
          <span className="font-semibold text-slate-500 dark:text-slate-400 text-xs shrink-0">
            Sorted by units & velocity
          </span>
        </div>

        <div className="overflow-x-auto min-w-0 border border-slate-200 dark:border-[#1F1F1F] rounded-2xl w-full">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50/90 dark:bg-[#121212] text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider border-b border-slate-200 dark:border-[#1F1F1F]">
              <tr>
                <th className="py-2.5 px-3 text-center">Rank</th>
                <th className="py-2.5 px-3">Product Name & SKU</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-center">Collection</th>
                <th className="py-2.5 px-3 text-center">Units Sold</th>
                <th className="py-2.5 px-3 text-right">Gross Revenue</th>
                <th className="py-2.5 px-3 text-center">Rev Share</th>
                <th className="py-2.5 px-3 text-center">Velocity</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1F1F1F]">
              {report.topProducts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-600 dark:text-slate-400 italic">
                    No product sales recorded in current operational view.
                  </td>
                </tr>
              ) : (
                report.topProducts.map((p) => {
                  const maxUnits = report.topProducts[0]?.unitsSold || 1;
                  const unitPct = Math.min(100, Math.round((p.unitsSold / maxUnits) * 100));
                  return (
                    <tr
                      key={`spotlight-${p.rank}-${p.sku}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => onFilterByProduct(p.productName)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onFilterByProduct(p.productName);
                        }
                      }}
                      className="hover:bg-slate-50/80 dark:hover:bg-[#141414] transition-colors cursor-pointer group"
                    >
                      <td className="py-2.5 px-3 text-center font-bold">
                        {p.rank === 1 ? (
                          <span className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 inline-flex items-center justify-center font-black text-xs shadow-2xs">
                            🥇
                          </span>
                        ) : p.rank === 2 ? (
                          <span className="w-6 h-6 rounded-full bg-slate-200 dark:bg-[#222] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-[#333] inline-flex items-center justify-center font-black text-xs shadow-2xs">
                            🥈
                          </span>
                        ) : p.rank === 3 ? (
                          <span className="w-6 h-6 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 inline-flex items-center justify-center font-black text-xs shadow-2xs">
                            🥉
                          </span>
                        ) : (
                          <span className="text-slate-500 dark:text-slate-400 font-mono">#{p.rank}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white max-w-[240px]">
                        <div className="group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate" title={p.productName}>
                          {p.productName}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">SKU: {p.sku}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-[#1A1A1A] text-slate-700 dark:text-slate-300 border border-transparent dark:border-[#222]">
                          {p.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {p.isSelects ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            💎 Selects
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            📦 Regular
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center font-black text-slate-900 dark:text-white whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <span>{p.unitsSold} pcs</span>
                          <div className="w-12 bg-slate-100 dark:bg-[#1F1F1F] rounded-full h-1.5 overflow-hidden hidden sm:block">
                            <div className="bg-blue-600 h-full rounded-full" style={{ width: `${unitPct}%` }} />
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                        ৳ {p.revenue.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {p.revenueShare}%
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {p.velocityScore === 'HOT' ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 animate-pulse">
                            🔥 HOT
                          </span>
                        ) : p.velocityScore === 'FAST' ? (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            ⚡ FAST
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-[#1A1A1A] text-slate-600 dark:text-slate-400 border border-transparent dark:border-[#222]">
                            📦 STEADY
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onFilterByProduct(p.productName);
                          }}
                          className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200/50 dark:border-blue-800/50 font-bold text-[11px] transition-colors"
                        >
                          Filter Orders
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
