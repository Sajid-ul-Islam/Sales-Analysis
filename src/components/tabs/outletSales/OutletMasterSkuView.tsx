"use client";

import React from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { PHYSICAL_OUTLETS } from './outletConstants';
import type { OutletCategoryMetric, OutletMasterItemMetric } from './outletConstants';

interface OutletMasterSkuViewProps {
  selectedCategoryFilter: string;
  onChangeCategoryFilter: (val: string) => void;
  selectedBranchFilter: string;
  onChangeBranchFilter: (val: string) => void;
  itemSearchQuery: string;
  onChangeItemSearchQuery: (val: string) => void;
  totalItemsCount: number;
  categorySales: OutletCategoryMetric[];
  filteredMasterItems: OutletMasterItemMetric[];
  paginatedMasterItems: OutletMasterItemMetric[];
  itemCurrentPage: number;
  totalItemPages: number;
  itemPageSize: number;
  onPageChange: (nextPage: number | ((prev: number) => number)) => void;
}

export function OutletMasterSkuView({
  selectedCategoryFilter,
  onChangeCategoryFilter,
  selectedBranchFilter,
  onChangeBranchFilter,
  itemSearchQuery,
  onChangeItemSearchQuery,
  totalItemsCount,
  categorySales,
  filteredMasterItems,
  paginatedMasterItems,
  itemCurrentPage,
  totalItemPages,
  itemPageSize,
  onPageChange,
}: OutletMasterSkuViewProps) {
  return (
    <div className="bg-white dark:bg-deepBlack-card rounded-2xl border border-slate-200 dark:border-deepBlack-border shadow-sm overflow-hidden">
      {/* Filter Toolbar for Master Items */}
      <div className="p-4 border-b border-slate-200 dark:border-deepBlack-border flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Category Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Category:</span>
            <select aria-label="Filter by category"
              value={selectedCategoryFilter}
              onChange={(e) => onChangeCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="ALL">All Categories ({totalItemsCount} items)</option>
              {categorySales.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Branch Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Branch:</span>
            <select aria-label="Filter by retail branch"
              value={selectedBranchFilter}
              onChange={(e) => onChangeBranchFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="ALL">All Physical Branches</option>
              {PHYSICAL_OUTLETS.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input aria-label="Search master SKU or product name"
            type="text"
            value={itemSearchQuery}
            onChange={(e) => onChangeItemSearchQuery(e.target.value)}
            placeholder="Search Item Name, Master SKU, or Category..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 placeholder:dark:text-slate-500 focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>
      <div className="overflow-x-auto min-w-0 w-full">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50/90 dark:bg-deepBlack-sidebar text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-deepBlack-border">
            <tr>
              <th className="py-3 px-4">Item Name / Master SKU</th>
              <th className="py-3 px-3">Category</th>
              <th className="py-3 px-3">Branches Sold In</th>
              <th className="py-3 px-3 text-right">Units Sold</th>
              <th className="py-3 px-4 text-right">Unit ASP (BDT)</th>
              <th className="py-3 px-3 text-right">Unit COGS</th>
              <th className="py-3 px-3 text-right">Total COGS</th>
              <th className="py-3 px-3 text-right">Margin %</th>
              <th className="py-3 px-4 text-right">Revenue Share</th>
              <th className="py-3 px-4 text-right">Total Net Revenue (BDT)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-deepBlack-border font-medium text-slate-800 dark:text-slate-200">
            {paginatedMasterItems.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-600 dark:text-slate-400 font-semibold">
                  No master garment items match the active search and filter criteria.
                </td>
              </tr>
            ) : (
              paginatedMasterItems.map((item, idx) => (
                <tr key={item.masterSku || idx} className="hover:bg-slate-50/70 dark:hover:bg-deepBlack-hover transition-colors">
                  {/* Product Name with Master SKU underneath */}
                  <td className="py-3 px-4 max-w-xs sm:max-w-sm">
                    <span className="font-headline font-bold text-slate-900 dark:text-slate-100 block truncate" title={item.mainName}>
                      {item.mainName}
                    </span>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="font-mono text-[11px] font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 px-2 py-0.5 rounded border border-purple-200 dark:border-purple-800/50 shadow-2xs">
                        {item.masterSku}
                      </span>
                    </div>
                  </td>

                  {/* Category Badge */}
                  <td className="py-3 px-3 whitespace-nowrap">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-deepBlack-sidebar border border-slate-200/60 dark:border-deepBlack-border">
                      {item.category}
                    </span>
                  </td>

                  {/* Branches Sold In */}
                  <td className="py-3 px-3 max-w-[160px] truncate" title={item.branchesList}>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                      {item.branchesList || 'In-Store Register'}
                    </span>
                  </td>
                  {/* Units Sold */}
                  <td className="py-3 px-3 text-right font-headline font-bold text-slate-900 dark:text-slate-100">
                    {item.unitsSold.toLocaleString()}
                  </td>
                  {/* Unit ASP */}
                  <td className="py-3 px-4 text-right font-mono font-medium text-slate-700 dark:text-slate-300">
                    ৳ {item.asp.toLocaleString()}
                  </td>
                  {/* Unit COGS */}
                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap">
                    {item.hasExactCogs && item.unitCogs !== null ? (
                      <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                        <span>৳ {item.unitCogs.toLocaleString()}</span>
                        <span className="text-[11px] font-bold px-1 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          {item.cogsSource === 'MANAGEMENT_SPECIFIED' ? 'MGMT' : 'WC'}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">didn&apos;tget</span>
                    )}
                  </td>
                  {/* Total COGS */}
                  <td className="py-3 px-3 text-right font-mono whitespace-nowrap text-slate-600 dark:text-slate-300">
                    {item.hasExactCogs && item.totalCogsRounded !== null ? (
                      `৳ ${item.totalCogsRounded.toLocaleString()}`
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">didn&apos;tget</span>
                    )}
                  </td>
                  {/* Margin % */}
                  <td className="py-3 px-3 text-right font-mono font-bold whitespace-nowrap">
                    {item.hasExactCogs && item.marginPercent !== null ? (
                      <span
                        className={
                          item.marginPercent < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : item.marginPercent >= 50
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {item.marginPercent.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">didn&apos;tget</span>
                    )}
                  </td>
                  {/* Revenue Share */}
                  <td className="py-3 px-4 text-right">
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 font-mono">
                        {item.revenueShare.toFixed(1)}%
                      </span>
                      <div className="w-16 bg-slate-100 dark:bg-deepBlack-sidebar rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full bg-purple-600 rounded-full"
                          style={{ width: `${Math.min(item.revenueShare, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  {/* Total Net Revenue */}
                  <td className="py-3 px-4 text-right font-headline font-black text-emerald-600 dark:text-emerald-400">
                    ৳ {item.revenue.toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls for Master Items */}
      <div className="p-3 border-t border-slate-200 dark:border-deepBlack-border bg-slate-50/70 dark:bg-deepBlack-sidebar flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div>
          Showing {filteredMasterItems.length > 0 ? (itemCurrentPage - 1) * itemPageSize + 1 : 0} to{' '}
          {Math.min(itemCurrentPage * itemPageSize, filteredMasterItems.length)} of {filteredMasterItems.length.toLocaleString()} master styles
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange((p) => Math.max(1, p - 1))}
            disabled={itemCurrentPage === 1}
            aria-label="Previous outlet SKU page"
            title="Previous page"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-deepBlack-border bg-white dark:bg-deepBlack-card hover:bg-slate-50 dark:hover:bg-deepBlack-hover text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 font-bold text-slate-800 dark:text-slate-200">
            Page {itemCurrentPage} of {totalItemPages}
          </span>
          <button
            type="button"
            onClick={() => onPageChange((p) => Math.min(totalItemPages, p + 1))}
            disabled={itemCurrentPage === totalItemPages}
            aria-label="Next outlet SKU page"
            title="Next page"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-deepBlack-border bg-white dark:bg-deepBlack-card hover:bg-slate-50 dark:hover:bg-deepBlack-hover text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
