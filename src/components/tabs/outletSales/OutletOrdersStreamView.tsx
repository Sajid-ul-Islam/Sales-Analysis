"use client";

import React from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { getExportCustomerName, getExportPhoneNumber } from '@/lib/exportUtils';
import { PHYSICAL_OUTLETS } from './outletConstants';
import type { WcOrderRecord } from './outletConstants';

interface OutletOrdersStreamViewProps {
  selectedOutletFilter: string;
  onChangeOutletFilter: (val: string) => void;
  statusFilter: string;
  onChangeStatusFilter: (val: string) => void;
  searchTerm: string;
  onChangeSearchTerm: (val: string) => void;
  dateFilteredOrdersCount: number;
  filteredOrdersCount: number;
  paginatedOrders: WcOrderRecord[];
  currentPage: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (nextPage: number | ((prev: number) => number)) => void;
}

export function OutletOrdersStreamView({
  selectedOutletFilter,
  onChangeOutletFilter,
  statusFilter,
  onChangeStatusFilter,
  searchTerm,
  onChangeSearchTerm,
  dateFilteredOrdersCount,
  filteredOrdersCount,
  paginatedOrders,
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
}: OutletOrdersStreamViewProps) {
  return (
    <div className="bg-white dark:bg-deepBlack-card rounded-2xl border border-slate-200 dark:border-deepBlack-border shadow-sm overflow-hidden">
      {/* Filter Toolbar */}
      <div className="p-4 border-b border-slate-200 dark:border-deepBlack-border flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Outlet Selector Dropdown (Physical Outlets Only) */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Branch:</span>
            <select aria-label="Filter by outlet branch"
              value={selectedOutletFilter}
              onChange={(e) => onChangeOutletFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="ALL">All Branches ({dateFilteredOrdersCount} orders)</option>
              {PHYSICAL_OUTLETS.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Status:</span>
            <select aria-label="Filter by delivery status"
              value={statusFilter}
              onChange={(e) => onChangeStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="processing">Processing</option>
              <option value="on-hold">On Hold</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Search Box */}
        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input aria-label="Search Order #, customer, phone, items"
            type="text"
            value={searchTerm}
            onChange={(e) => onChangeSearchTerm(e.target.value)}
            placeholder="Search Order #, customer, phone, items..."
            className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 placeholder:dark:text-slate-500 focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto min-w-0 w-full">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50/90 dark:bg-deepBlack-sidebar text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-deepBlack-border">
            <tr>
              <th className="py-3 px-4">Order # & Timestamp</th>
              <th className="py-3 px-3">Branch Location</th>
              <th className="py-3 px-3">Customer Info</th>
              <th className="py-3 px-3">Items Ordered</th>
              <th className="py-3 px-3 text-right">Order Total</th>
              <th className="py-3 px-3 text-center">Payment</th>
              <th className="py-3 px-4 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-deepBlack-border font-medium text-slate-800 dark:text-slate-200">
            {paginatedOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-600 dark:text-slate-400">
                  No outlet POS orders matched the active branch and date filter criteria.
                </td>
              </tr>
            ) : (
              paginatedOrders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-deepBlack-hover transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex flex-col">
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-xs">
                        #{o.orderNumber}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono mt-0.5">
                        {o.dateCreated ? o.dateCreated.slice(0, 16).replace('T', ' ') : 'N/A'}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-800 dark:text-slate-200">{o.outletName}</div>
                    <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/40">
                      In-Store POS
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-800 dark:text-slate-200">{getExportCustomerName(o) || o.customerName}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">{o.city} {getExportPhoneNumber(o) || o.phone ? `• ${getExportPhoneNumber(o) || o.phone}` : ''}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="text-slate-800 dark:text-slate-200 font-medium truncate max-w-xs">{o.itemsSummary}</div>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400">{o.itemsCount} total units</span>
                  </td>
                  <td className="py-3 px-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                    ৳ {o.total.toLocaleString()}
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-deepBlack-sidebar text-slate-700 dark:text-slate-300">
                      {o.paymentMethodTitle}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      o.status === 'completed'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/40'
                        : o.status === 'processing'
                        ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40'
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/40'
                    }`}>
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="p-3 border-t border-slate-200 dark:border-deepBlack-border bg-slate-50/70 dark:bg-deepBlack-sidebar flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <div>
          Showing {filteredOrdersCount > 0 ? (currentPage - 1) * pageSize + 1 : 0} to{' '}
          {Math.min(currentPage * pageSize, filteredOrdersCount)} of {filteredOrdersCount.toLocaleString()} POS orders
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            aria-label="Previous outlet orders page"
            title="Previous page"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-deepBlack-border bg-white dark:bg-deepBlack-card hover:bg-slate-50 dark:hover:bg-deepBlack-hover text-slate-700 dark:text-slate-300 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2 font-bold text-slate-800 dark:text-slate-200">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => onPageChange((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            aria-label="Next outlet orders page"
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
