"use client";

import React from 'react';
import { Layers } from 'lucide-react';
import type { OutletCategoryMetric } from './outletConstants';

interface OutletCategoryViewProps {
  dateSubLabel: string;
  categorySales: OutletCategoryMetric[];
}

export function OutletCategoryView({ dateSubLabel, categorySales }: OutletCategoryViewProps) {
  const totCogs = categorySales.reduce((acc, c) => acc + c.totalCogs, 0);
  const totCovRev = categorySales.reduce((acc, c) => acc + c.cogsCoveredRevenue, 0);
  const totProfit = Math.round(totCovRev - totCogs);
  const totMargin = totCovRev > 0 ? Number(((totProfit / totCovRev) * 100).toFixed(1)) : null;

  return (
    <div className="bg-white dark:bg-deepBlack-card rounded-2xl border border-slate-200 dark:border-deepBlack-border shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200 dark:border-deepBlack-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 font-headline">
            <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            Category Wise Outlet POS Sales
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-400 mt-0.5">
            Breakdown of in-store garment sales by apparel product line across physical branch outlets ({dateSubLabel})
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          {categorySales.length} categories active
        </div>
      </div>
      <div className="overflow-x-auto min-w-0 w-full">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50/90 dark:bg-deepBlack-sidebar text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-deepBlack-border">
            <tr>
              <th className="py-3.5 px-5">Apparel Category</th>
              <th className="py-3.5 px-4">Top Selling Branch</th>
              <th className="py-3.5 px-4 text-right">Units Sold</th>
              <th className="py-3.5 px-4 text-right">Avg Unit Price (ASP)</th>
              <th className="py-3.5 px-4 text-right">Total COGS</th>
              <th className="py-3.5 px-4 text-right">Gross Profit</th>
              <th className="py-3.5 px-4 text-right">Margin %</th>
              <th className="py-3.5 px-4 text-right">Revenue Share</th>
              <th className="py-3.5 px-5 text-right">Net POS Revenue (BDT)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-deepBlack-border font-medium text-slate-800 dark:text-slate-200">
            {categorySales.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-600 dark:text-slate-400 font-medium">
                  No category sales data recorded in the active date range.
                </td>
              </tr>
            ) : (
              categorySales.map((c) => (
                <tr key={c.name} className="hover:bg-slate-50/70 dark:hover:bg-deepBlack-hover transition-colors">
                  <td className="py-3.5 px-5">
                    <div className="flex items-center gap-3">
                      <span className="text-xl p-1.5 bg-slate-50 dark:bg-deepBlack-sidebar rounded-lg border border-slate-200/80 dark:border-deepBlack-border shadow-2xs">
                        {c.icon}
                      </span>
                      <div>
                        <div className="font-headline font-bold text-slate-900 dark:text-slate-100 text-xs">
                          {c.name}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-400 font-normal mt-0.5 max-w-xs">
                          {c.sub}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/40">
                      {c.topBranchName}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-headline font-bold text-slate-900 dark:text-slate-100 text-xs">
                    {c.unitsSold.toLocaleString()} <span className="text-slate-600 dark:text-slate-400 font-normal">pcs</span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-700 dark:text-slate-300 text-xs">
                    ৳ {c.asp.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-600 dark:text-slate-300 text-xs whitespace-nowrap">
                    {c.hasExactCogs && c.totalCogsRounded !== null ? (
                      <div>
                        <div>৳ {c.totalCogsRounded.toLocaleString()}</div>
                        {c.cogsCoveragePercent < 100 && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-400">{c.cogsCoveragePercent}% cov</div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">didn&apos;tget</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-xs whitespace-nowrap">
                    {c.hasExactCogs && c.grossProfit !== null ? (
                      <span className={c.grossProfit < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}>
                        ৳ {c.grossProfit.toLocaleString()}
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">didn&apos;tget</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-xs whitespace-nowrap">
                    {c.hasExactCogs && c.marginPercent !== null ? (
                      <span
                        className={
                          c.marginPercent < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : c.marginPercent >= 50
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {c.marginPercent.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">didn&apos;tget</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 font-mono">
                        {c.revenueShare.toFixed(1)}%
                      </span>
                      <div className="w-20 bg-slate-100 dark:bg-deepBlack-sidebar rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full bg-purple-600 rounded-full"
                          style={{ width: `${Math.min(c.revenueShare, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-5 text-right font-headline font-black text-emerald-600 dark:text-emerald-400 text-xs">
                    ৳ {c.revenue.toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot className="bg-slate-50 dark:bg-deepBlack-sidebar font-bold text-slate-900 dark:text-slate-100 border-t-2 border-slate-200 dark:border-deepBlack-border">
            <tr>
              <td className="py-3 px-5 font-black" colSpan={2}>
                Total Category Sales
              </td>
              <td className="py-3 px-4 text-right text-slate-900 dark:text-slate-100 font-black">
                {categorySales.reduce((acc, c) => acc + c.unitsSold, 0).toLocaleString()} pcs
              </td>
              <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">
                ৳ {categorySales.length > 0
                  ? Math.round(categorySales.reduce((acc, c) => acc + c.revenue, 0) / Math.max(1, categorySales.reduce((acc, c) => acc + c.unitsSold, 0))).toLocaleString()
                  : 0}
              </td>
              <td className="py-3 px-4 text-right font-mono text-slate-700 dark:text-slate-200">
                {totCovRev > 0 ? `৳ ${Math.round(totCogs).toLocaleString()}` : "didn'tget"}
              </td>
              <td className={`py-3 px-4 text-right font-mono font-bold ${totProfit < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {totCovRev > 0 ? `৳ ${totProfit.toLocaleString()}` : "didn'tget"}
              </td>
              <td className={`py-3 px-4 text-right font-mono font-bold ${totMargin !== null && totMargin < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {totMargin !== null ? `${totMargin.toFixed(1)}%` : "didn'tget"}
              </td>
              <td className="py-3 px-4 text-right text-purple-700 dark:text-purple-400 font-bold">
                100.0%
              </td>
              <td className="py-3 px-5 text-right font-black text-emerald-600 dark:text-emerald-400 text-sm">
                ৳ {categorySales.reduce((acc, c) => acc + c.revenue, 0).toLocaleString()}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
