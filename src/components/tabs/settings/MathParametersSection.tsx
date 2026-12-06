"use client";

import React from 'react';
import { Sliders, Zap } from 'lucide-react';

export interface MathParametersSectionProps {
  insideDeliveryFee: number;
  setInsideDeliveryFee: (val: number) => void;
  outsideDeliveryFee: number;
  setOutsideDeliveryFee: (val: number) => void;
  packagingCost: number;
  setPackagingCost: (val: number) => void;
  cogsPercent: number;
  setCogsPercent: (val: number) => void;
  exactTolerance: number;
  setExactTolerance: (val: number) => void;
  metaAdCost: number;
  setMetaAdCost: (val: number) => void;
  excludeAugust?: boolean;
  setExcludeAugust?: (val: boolean) => void;
  excludePOS: boolean;
  setExcludePOS: (val: boolean) => void;
  onApplyMathParameters: () => void;
}

export function MathParametersSection({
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
  excludeAugust,
  setExcludeAugust,
  excludePOS,
  setExcludePOS,
  onApplyMathParameters,
}: MathParametersSectionProps) {
  return (
        <div className="bg-white dark:bg-deepBlack-card rounded-2xl border border-slate-200 dark:border-deepBlack-border p-6 shadow-xs space-y-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-deepBlack-border">
              <div className="flex items-center gap-2.5">
                <Sliders className="w-5 h-5 text-primary" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white font-headline">Reconciliation & Financial Model</h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Parameters governing subset-sum Knapsack solving & margin formulas</span>
                </div>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                Audited Formulas
              </span>
            </div>

            {/* Parameter Inputs */}
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Inside Dhaka Delivery Fee
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-600 dark:text-slate-400">৳</span>
                    <input aria-label="Inside Dhaka delivery fee (BDT)"
                      type="number"
                      value={insideDeliveryFee}
                      onChange={(e) => setInsideDeliveryFee(Number(e.target.value))}
                      className="w-full pl-7 pr-3 py-2 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-xl focus:bg-white dark:focus:bg-deepBlack-canvas focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-1">Deducted from COD before subset sum</span>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Outside Dhaka Delivery Fee
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-600 dark:text-slate-400">৳</span>
                    <input aria-label="Outside Dhaka delivery fee (BDT)"
                      type="number"
                      value={outsideDeliveryFee}
                      onChange={(e) => setOutsideDeliveryFee(Number(e.target.value))}
                      className="w-full pl-7 pr-3 py-2 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-xl focus:bg-white dark:focus:bg-deepBlack-canvas focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-1">Standard nationwide courier charge</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Packaging Sunk Cost per Return
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-600 dark:text-slate-400">৳</span>
                    <input aria-label="Packaging sunk cost per parcel (BDT)"
                      type="number"
                      value={packagingCost}
                      onChange={(e) => setPackagingCost(Number(e.target.value))}
                      className="w-full pl-7 pr-3 py-2 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-xl focus:bg-white dark:focus:bg-deepBlack-canvas focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-1">Flyer bags + return handling labor</span>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Estimated COGS Rate (%)
                  </label>
                  <div className="relative">
                    <input aria-label="Estimated COGS fallback percentage"
                      type="number"
                      value={cogsPercent}
                      onChange={(e) => setCogsPercent(Number(e.target.value))}
                      className="w-full pl-3 pr-7 py-2 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-xl focus:bg-white dark:focus:bg-deepBlack-canvas focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-bold text-slate-900 dark:text-white"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-600 dark:text-slate-400">%</span>
                  </div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-1">Fabric & apparel manufacturing cost</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Knapsack Exact Tolerance (৳)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-600 dark:text-slate-400">৳</span>
                    <input aria-label="Knapsack matching tolerance (BDT)"
                      type="number"
                      value={exactTolerance}
                      onChange={(e) => setExactTolerance(Number(e.target.value))}
                      className="w-full pl-7 pr-3 py-2 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-xl focus:bg-white dark:focus:bg-deepBlack-canvas focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-1">Allowed rounding margin for subset match</span>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Meta Ad Performance Spend (৳)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-600 dark:text-slate-400">৳</span>
                    <input aria-label="Monthly Meta ad spend (BDT)"
                      type="number"
                      value={metaAdCost}
                      onChange={(e) => setMetaAdCost(Number(e.target.value))}
                      className="w-full pl-7 pr-3 py-2 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-xl focus:bg-white dark:focus:bg-deepBlack-canvas focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-1">Facebook & Instagram campaign ad spend</span>
                </div>
              </div>

              {/* Filter Toggles */}
              <div className="pt-4 border-t border-slate-100 dark:border-deepBlack-border space-y-3">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Default Ingestion Rules</label>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-deepBlack-sidebar border border-slate-200/70 dark:border-deepBlack-border">
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">Exclude August Pre-Period Dates</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Only analyze September clean operational cohort</span>
                  </div>
                  <input aria-label="Exclude August legacy orders"
                    type="checkbox"
                    checked={!!excludeAugust}
                    onChange={(e) => setExcludeAugust?.(e.target.checked)}
                    className="w-4 h-4 accent-primary rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-deepBlack-sidebar border border-slate-200/70 dark:border-deepBlack-border">
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">Exclude In-Store POS Orders from Courier Returns</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">Keeps retail physical register sales distinct from online deliveries</span>
                  </div>
                  <input aria-label="Exclude in-store POS register orders"
                    type="checkbox"
                    checked={excludePOS}
                    onChange={(e) => setExcludePOS(e.target.checked)}
                    className="w-4 h-4 accent-primary rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-deepBlack-border flex items-center justify-between">
            <span className="text-[11px] text-slate-600 dark:text-slate-400">Strict Integer Constraint: Qty ∈ Z+</span>
            <button
              onClick={onApplyMathParameters}
              className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-all shadow-xs active:scale-95 flex items-center gap-1.5"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Save & Recalculate Live</span>
            </button>
          </div>
        </div>
  );
}
