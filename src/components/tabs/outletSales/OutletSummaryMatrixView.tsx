"use client";

import React from 'react';
import { Building2, X } from 'lucide-react';
import type { OutletSalesMetric, OutletAggregateTotals } from './outletConstants';

interface OutletSummaryMatrixViewProps {
  dateSubLabel: string;
  aggregateTotals: OutletAggregateTotals;
  activeScopeTotals: OutletAggregateTotals;
  selectedOutletFilter: string;
  onSelectOutlet: (outletName: string) => void;
  outletMetrics: OutletSalesMetric[];
}

export function OutletSummaryMatrixView({
  dateSubLabel,
  aggregateTotals,
  activeScopeTotals,
  selectedOutletFilter,
  onSelectOutlet,
  outletMetrics,
}: OutletSummaryMatrixViewProps) {
  return (
    <div className="bg-white dark:bg-deepBlack-card rounded-2xl border border-slate-200 dark:border-deepBlack-border shadow-sm overflow-hidden">
      <div className="p-4 border-b border-slate-200 dark:border-deepBlack-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 font-headline">
            <Building2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            Physical Outlet Sales Matrix
          </h3>
          <p className="text-xs text-slate-400 dark:text-slate-400 mt-0.5">
            Consolidated in-store register performance across Mirpur, Wari, Cumilla, and Sylhet ({dateSubLabel})
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          {aggregateTotals.totalOrders.toLocaleString()} total POS orders analyzed
        </div>
      </div>

      {/* Active Filter Notice Chip */}
      {selectedOutletFilter !== 'ALL' && (
        <div className="px-4 py-2.5 bg-purple-50/80 dark:bg-purple-950/40 border-b border-purple-200/80 dark:border-purple-800/50 flex items-center justify-between text-xs text-purple-950 dark:text-purple-300">
          <div className="flex items-center gap-2">
            <Building2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400 shrink-0" />
            <span>
              Filtered to: <strong className="font-bold">{selectedOutletFilter}</strong> ({activeScopeTotals.totalOrders} orders • ৳ {activeScopeTotals.totalSales.toLocaleString()})
            </span>
          </div>
          <button
            onClick={() => onSelectOutlet('ALL')}
            className="text-[11px] font-bold text-purple-700 dark:text-purple-300 hover:text-purple-900 dark:hover:text-purple-100 hover:underline cursor-pointer flex items-center gap-1"
          >
            <span>Show All 4 Branches</span>
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
      <div className="overflow-x-auto min-w-0 w-full">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50/90 dark:bg-deepBlack-sidebar text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-deepBlack-border">
            <tr>
              <th className="py-3 px-4">Outlet / Branch</th>
              <th className="py-3 px-3">Branch Channel</th>
              <th className="py-3 px-3 text-right">Orders Pulled</th>
              <th className="py-3 px-3 text-right">Units Sold</th>
              <th className="py-3 px-3 text-right">Gross Sales (BDT)</th>
              <th className="py-3 px-3 text-right">Discounts (BDT)</th>
              <th className="py-3 px-3 text-right">Net Sales (BDT)</th>
              <th className="py-3 px-3 text-right">AOV (BDT)</th>
              <th className="py-3 px-4 text-center">Revenue Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-deepBlack-border font-medium text-slate-800 dark:text-slate-200">
            {outletMetrics.map((m) => {
              const isRowSelected = selectedOutletFilter === m.name;
              return (
                <tr
                  key={m.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectOutlet(isRowSelected ? 'ALL' : m.name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectOutlet(isRowSelected ? 'ALL' : m.name);
                    }
                  }}
                  className={`cursor-pointer transition-colors ${
                    isRowSelected
                      ? 'bg-purple-50/70 dark:bg-purple-950/30'
                      : 'hover:bg-slate-50/70 dark:hover:bg-deepBlack-hover'
                  }`}
                  title={isRowSelected ? 'Click to show all branches' : `Click to filter dashboard to ${m.name}`}
                >
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-white font-bold text-xs shadow-2xs"
                        style={{ backgroundColor: m.dotColor }}
                      >
                        {m.name.charAt(0)}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 dark:text-slate-100">{m.name}</span>
                          {isRowSelected && (
                            <span className="px-1.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-purple-600 text-white shadow-2xs">
                              Active
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-600 dark:text-slate-400">Branch Register ID: {m.id}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${m.badgeColor}`}>
                      {m.channelType}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                    {m.ordersCount.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-3 text-right font-bold text-slate-800 dark:text-slate-200">
                    {m.unitsSold.toLocaleString()} pcs
                  </td>
                  <td className="py-3.5 px-3 text-right text-slate-600 dark:text-slate-300">
                    ৳ {m.grossSales.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-3 text-right text-amber-600 dark:text-amber-400">
                    ৳ {m.discounts.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400">
                    ৳ {m.netSales.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-3 text-right font-bold text-slate-800 dark:text-slate-200">
                    ৳ {m.aov.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-black text-slate-900 dark:text-slate-100">{m.revenueShare.toFixed(1)}%</span>
                      <div className="w-16 bg-slate-100 dark:bg-deepBlack-sidebar rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(m.revenueShare, 100)}%`,
                            backgroundColor: m.dotColor,
                          }}
                        ></div>
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-slate-50 dark:bg-deepBlack-sidebar font-bold text-slate-900 dark:text-slate-100 border-t-2 border-slate-200 dark:border-deepBlack-border">
            <tr>
              <td className="py-3 px-4 font-black" colSpan={2}>
                Total Physical Outlet Sales (4 Branches)
              </td>
              <td className="py-3 px-3 text-right text-purple-700 dark:text-purple-400">
                {aggregateTotals.totalOrders.toLocaleString()}
              </td>
              <td className="py-3 px-3 text-right">
                {aggregateTotals.totalUnits.toLocaleString()} pcs
              </td>
              <td className="py-3 px-3 text-right text-slate-700 dark:text-slate-300">
                ৳ {(aggregateTotals.totalSales + aggregateTotals.totalDiscounts).toLocaleString()}
              </td>
              <td className="py-3 px-3 text-right text-amber-600 dark:text-amber-400">
                ৳ {aggregateTotals.totalDiscounts.toLocaleString()}
              </td>
              <td className="py-3 px-3 text-right text-emerald-600 dark:text-emerald-400">
                ৳ {aggregateTotals.totalSales.toLocaleString()}
              </td>
              <td className="py-3 px-3 text-right text-slate-800 dark:text-slate-200">
                ৳ {aggregateTotals.overallAov.toLocaleString()}
              </td>
              <td className="py-3 px-4 text-center text-emerald-700 dark:text-emerald-400">
                100.0%
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
