"use client";

import React, { useEffect } from 'react';
import { LiveVolumeBarChart } from '@/components/charts/LiveVolumeBarChart';
import type { LiveCategoryItem } from '@/lib/liveOpsProcessor';

export interface LiveOpsVolumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  showSubCategory: boolean;
  selectedHistoricalDate: string | null;
  refDayName: string;
  referenceDate: string;
  activeCategoryItems: LiveCategoryItem[];
  avgUnitsSold: number;
  categoryFilter: string;
  onToggleCategory: (cat: string) => void;
}

export function LiveOpsVolumeModal({
  isOpen,
  onClose,
  showSubCategory,
  selectedHistoricalDate,
  refDayName,
  referenceDate,
  activeCategoryItems,
  avgUnitsSold,
  categoryFilter,
  onToggleCategory,
}: LiveOpsVolumeModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 cursor-pointer"
          onClick={() => onClose()}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Sales Volume by Category"
            className="bg-white dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#2A2A2A] rounded-3xl p-5 sm:p-8 w-full max-w-6xl max-h-[94vh] overflow-y-auto shadow-2xl flex flex-col justify-between cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#222222] mb-3">
              <div>
                <h3 className="text-sm sm:text-lg font-black text-slate-900 dark:text-white font-headline flex items-center gap-2">
                  <span>📦</span>
                  <span>{showSubCategory ? 'Sales Volume by Sub-Category (Units Sold)' : 'Sales Volume by Category (Units Sold)'}</span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                    Fullscreen High-Definition View
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Categorical unit distribution across dispatched operational parcels • {selectedHistoricalDate ? `${refDayName} (${referenceDate})` : 'Today'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onClose()}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#1F1F1F] dark:hover:bg-[#2A2A2A] text-slate-700 dark:text-slate-300 flex items-center justify-center text-sm font-bold transition-colors"
                title="Close Fullscreen (Esc)"
              >
                ✕
              </button>
            </div>

            <div className="w-full flex-1 min-h-[520px] py-2">
              <LiveVolumeBarChart
                items={activeCategoryItems}
                avgUnitsSold={avgUnitsSold}
                selectedCategory={categoryFilter}
                onSelectCategory={(cat) => onToggleCategory(cat)}
                isSubCategory={showSubCategory}
                isFullWidth={true}
                isModal={true}
              />
            </div>
          </div>
        </div>
  );
}
