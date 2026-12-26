"use client";

import React, { useState, useRef } from 'react';
import { ReconciledOrderRow, SkuAnalytics } from '@/types';
import {
  X,
  Shirt,
  Search,
  ExternalLink
} from 'lucide-react';
import {
  compareOrdersByNumber,
  getExportCustomerName,
  getExportPhoneNumber,
} from '@/lib/exportUtils';

interface SkuHistoryModalProps {
  sku: string | null;
  skuData?: SkuAnalytics | null;
  allOrderItems: ReconciledOrderRow[];
  isOpen: boolean;
  onClose: () => void;
  onSelectOrder?: (orderId: string) => void;
}

export function SkuHistoryModal({
  sku,
  skuData,
  allOrderItems,
  isOpen,
  onClose,
  onSelectOrder
}: SkuHistoryModalProps) {
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'DELIVERED' | 'RETURNED' | 'EXCHANGE'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!isOpen || !sku) return null;

  // Filter orders containing this SKU
  const matchedRows = allOrderItems.filter((o) => o.sku === sku);

  const filteredRows = matchedRows
    .filter((r) => {
      if (filterStatus === 'DELIVERED') {
        if (r.itemDeliveryStatus !== 'Delivered' && r.orderCategory !== 'DELIVERED') return false;
      } else if (filterStatus === 'RETURNED') {
        if (r.itemDeliveryStatus !== 'Returned' && r.orderCategory !== 'FULL_RETURN') return false;
      } else if (filterStatus === 'EXCHANGE') {
        if (!r.isExchange && r.itemDeliveryStatus !== 'Exchange') return false;
      }

      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchesOid = r.orderId.toLowerCase().includes(q);
        const matchesCustomer = (getExportCustomerName(r) || r.customerName || '').toLowerCase().includes(q);
        const matchesPhone = (getExportPhoneNumber(r) || r.phone || '').toLowerCase().includes(q);
        if (!matchesOid && !matchesCustomer && !matchesPhone) return false;
      }

      return true;
    })
    .sort(compareOrdersByNumber);

  const totalDispatched = matchedRows.reduce((sum, r) => sum + (r.quantity || 1), 0);
  const totalDelivered = matchedRows
    .filter((r) => r.itemDeliveryStatus === 'Delivered' || r.orderCategory === 'DELIVERED')
    .reduce((sum, r) => sum + (r.quantity || 1), 0);
  const totalReturned = matchedRows
    .filter((r) => r.itemDeliveryStatus === 'Returned' || r.orderCategory === 'FULL_RETURN')
    .reduce((sum, r) => sum + (r.quantity || 1), 0);
  const totalRevenue = matchedRows
    .filter((r) => r.itemDeliveryStatus === 'Delivered' || r.orderCategory === 'DELIVERED')
    .reduce((sum, r) => sum + (r.netRevenueImpact || 0), 0);

  const returnRate = totalDispatched > 0 ? ((totalReturned / totalDispatched) * 100).toFixed(1) : '0';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-deep/60 dark:bg-black/80 backdrop-blur-xs animate-in fade-in duration-200 cursor-pointer"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="SKU Order History"
        className="bg-white dark:bg-deepBlack-card w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200/90 dark:border-deepBlack-border overflow-hidden flex flex-col max-h-[90vh] transition-all cursor-default"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="p-5 border-b border-slate-100 dark:border-deepBlack-border bg-gradient-to-r from-slate-50 via-white to-slate-50 dark:from-deepBlack-sidebar dark:via-deepBlack-card dark:to-deepBlack-sidebar flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/60 dark:border-orange-800/50 flex items-center justify-center text-primary shrink-0 mt-0.5">
              <Shirt className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/60 text-primary border border-orange-200 dark:border-orange-800/60">
                  {sku}
                </span>
                <h2 className="font-headline font-black text-lg text-navy-deep dark:text-white">
                  {skuData?.itemName || matchedRows[0]?.itemName || 'Product Order History'}
                </h2>
                {skuData?.category && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-deepBlack-hover text-slate-700 dark:text-slate-300">
                    {skuData.category}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Order-by-order audit log and customer delivery outcomes across all recorded manifests.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close SKU order history"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-deepBlack-hover active:scale-95 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Aggregate KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 dark:bg-deepBlack-sidebar border-b border-slate-200/80 dark:border-deepBlack-border">
          <div className="p-3 bg-white dark:bg-deepBlack-card rounded-xl border border-slate-200 dark:border-deepBlack-border shadow-2xs">
            <span className="text-[11px] uppercase font-bold text-slate-600 dark:text-slate-400 block">Total Dispatched</span>
            <span className="text-lg font-black text-navy-deep dark:text-white font-headline">{totalDispatched} units</span>
            <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-0.5">{matchedRows.length} distinct orders</span>
          </div>

          <div className="p-3 bg-white dark:bg-deepBlack-card rounded-xl border border-slate-200 dark:border-deepBlack-border shadow-2xs">
            <span className="text-[11px] uppercase font-bold text-emerald-700 dark:text-emerald-400 block">Net Delivered</span>
            <span className="text-lg font-black text-emerald-700 dark:text-emerald-400 font-headline">{totalDelivered} units</span>
            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold block mt-0.5">৳ {Math.round(totalRevenue).toLocaleString()}</span>
          </div>

          <div className="p-3 bg-white dark:bg-deepBlack-card rounded-xl border border-slate-200 dark:border-deepBlack-border shadow-2xs">
            <span className="text-[11px] uppercase font-bold text-rose-700 dark:text-rose-400 block">Total Returned</span>
            <span className="text-lg font-black text-rose-700 dark:text-rose-400 font-headline">{totalReturned} units</span>
            <span className="text-[11px] text-rose-700 dark:text-rose-400 font-semibold block mt-0.5">{returnRate}% return rate</span>
          </div>

          <div className="p-3 bg-white dark:bg-deepBlack-card rounded-xl border border-slate-200 dark:border-deepBlack-border shadow-2xs">
            <span className="text-[11px] uppercase font-bold text-slate-600 dark:text-slate-400 block">Unit Cost</span>
            <span className="text-lg font-black text-slate-800 dark:text-white font-headline">
              ৳ {Math.round(skuData?.unitPrice || matchedRows[0]?.itemCost || 0).toLocaleString()}
            </span>
            <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-0.5">Catalog base price</span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="p-4 border-b border-slate-100 dark:border-deepBlack-border flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-deepBlack-card">
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-deepBlack-sidebar p-1 rounded-xl border border-transparent dark:border-deepBlack-border">
            {(['ALL', 'DELIVERED', 'RETURNED', 'EXCHANGE'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterStatus(tab)}
                className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold active:scale-95 transition-all cursor-pointer ${
                  filterStatus === tab
                    ? 'bg-white dark:bg-deepBlack-card text-navy-deep dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-navy-deep dark:hover:text-white'
                }`}
              >
                {tab === 'ALL' ? 'All Orders' : tab.charAt(0) + tab.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchRef}
              type="text"
              placeholder="Search order ID, phone..."
              aria-label="Search SKU orders by order ID, customer name, or phone"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 dark:bg-deepBlack-sidebar border border-slate-200 dark:border-deepBlack-border rounded-xl pl-8 pr-8 py-2 text-xs text-slate-800 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus:border-primary dark:focus:border-primary focus:bg-white dark:focus:bg-deepBlack-sidebar"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  searchRef.current?.focus();
                }}
                aria-label="Clear SKU order search"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[28px] min-h-[28px] inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 active:scale-95 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Orders Table */}
        <div className="p-4 overflow-y-auto flex-1 bg-white dark:bg-deepBlack-card">
          <div className="w-full min-w-0 overflow-x-auto border border-slate-200 dark:border-deepBlack-border rounded-xl shadow-2xs">
            <table className="w-full text-left text-xs min-w-[640px]">
              <thead className="bg-slate-50 dark:bg-deepBlack-sidebar border-b border-slate-200 dark:border-deepBlack-border text-slate-600 dark:text-slate-300 font-bold">
                <tr>
                  <th className="py-2.5 px-3">Order ID</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Territory</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-3 text-right">Net Impact</th>
                  <th className="py-2.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-deepBlack-border">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-600 dark:text-slate-400 text-xs">
                      No matching orders found for this SKU filter.
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((r, idx) => {
                    const isDelivered = r.itemDeliveryStatus === 'Delivered' || r.orderCategory === 'DELIVERED';
                    const isReturned = r.itemDeliveryStatus === 'Returned' || r.orderCategory === 'FULL_RETURN';

                    return (
                      <tr key={`${r.orderId}_${idx}`} className="hover:bg-slate-50/60 dark:hover:bg-deepBlack-hover/50 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-navy-deep dark:text-white font-mono">
                          #{r.orderId}
                        </td>

                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 block">{getExportCustomerName(r) || r.customerName || 'Customer'}</span>
                          <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">{getExportPhoneNumber(r) || r.phone || 'N/A'}</span>
                        </td>

                        <td className="py-2.5 px-3">
                          <span className={`text-[11px] font-semibold ${r.districtArea === 'Inside Dhaka' ? 'text-blue-600 dark:text-blue-400' : 'text-amber-600 dark:text-amber-400'}`}>
                            {r.districtArea || 'Outside Dhaka'}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              isDelivered
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800/60'
                                : isReturned
                                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-800/60'
                                : 'bg-purple-50 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300 border-purple-300 dark:border-purple-800/60'
                            }`}
                          >
                            {r.itemDeliveryStatus || r.orderDeliveryStatus || r.orderCategory}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 text-center font-bold text-slate-900 dark:text-white">
                          {r.quantity}
                        </td>

                        <td className="py-2.5 px-3 text-right font-bold">
                          {isDelivered ? (
                            <span className="text-emerald-700 dark:text-emerald-400">৳ {Math.round(r.netRevenueImpact).toLocaleString()}</span>
                          ) : (
                            <span className="text-slate-600 dark:text-slate-400">৳ 0</span>
                          )}
                        </td>

                        <td className="py-2.5 px-3 text-center">
                          {onSelectOrder && (
                            <button
                              onClick={() => {
                                onSelectOrder(r.orderId);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold text-primary dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40 border border-orange-200 dark:border-orange-800/60 transition-colors"
                            >
                              <span>Inspect</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Bar */}
        <div className="p-3.5 border-t border-slate-100 dark:border-deepBlack-border bg-slate-50 dark:bg-deepBlack-sidebar flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            Showing {filteredRows.length} of {matchedRows.length} order entries
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-200 dark:bg-deepBlack-hover hover:bg-slate-300 dark:hover:bg-deepBlack-border text-slate-800 dark:text-slate-200 font-bold transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
