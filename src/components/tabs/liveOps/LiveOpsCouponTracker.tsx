"use client";

import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { Tag, CheckCircle2, RotateCcw, Search, RefreshCw } from 'lucide-react';
import { RawOrderRow } from '@/types';
import { cleanOrderId } from '@/lib/fulfillmentUtils';
import { getClientAuthHeaders } from '@/lib/auth/clientAuth';

const SALESPERSON_COUPONS: Record<string, { salesperson: string; outlet: string }> = {
  DEEN10YS: { salesperson: 'Yousuf Sarif', outlet: 'Wari' },
  DEEN10SR: { salesperson: 'Sadman', outlet: 'Mirpur' },
  DEEN10NA: { salesperson: 'Nasir', outlet: 'Mirpur' },
  DEEN10RA: { salesperson: 'Rasel', outlet: 'Sylhet' },
  DEEN10AT: { salesperson: 'Tanvir', outlet: 'Sylhet' },
  DEEN10JJ: { salesperson: 'Jamil', outlet: 'Cumilla' },
  DEEN10AA: { salesperson: 'Ariyan Abir', outlet: 'Cumilla' },
  DEEN10IK: { salesperson: 'Ibrahim Khalil', outlet: 'Cumilla' },
  DEEN10TS: { salesperson: 'Towhid Sahil', outlet: 'Cumilla' },
};

const RETURN_STATUS_RE = /return|cancel|failed|refund/i;

interface CouponOrderEntry {
  orderId: string;
  status: string;
  isReturned: boolean;
  grossValue: number;
  customerComm10: number;
  salesComm5: number;
  netValue: number;
  date: string;
}

interface CouponSummaryRow {
  code: string;
  salesperson: string;
  outlet: string;
  orderCount: number;
  returnedCount: number;
  activeCount: number;
  statusCounts: Record<string, number>;
  grossValue: number;
  customerComm10: number;
  salesComm5: number;
  netValue: number;
  orders: CouponOrderEntry[];
}

interface LiveOpsCouponTrackerProps {
  orders: RawOrderRow[];
  onSelectOrder?: (orderId: string) => void;
}

export function LiveOpsCouponTracker({ orders, onSelectOrder }: LiveOpsCouponTrackerProps) {
  const [search, setSearch] = useState('');
  const [expandedCode, setExpandedCode] = useState<string | null>(null);
  const [rangeMonths, setRangeMonths] = useState<1 | 3 | 6>(3);
  const [apiOrders, setApiOrders] = useState<RawOrderRow[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchCouponOrders = useCallback(async (months: 1 | 3 | 6) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const now = new Date();
      const afterDate = new Date(now);
      afterDate.setMonth(afterDate.getMonth() - months);

      const res = await fetch('/api/sync/woocommerce', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getClientAuthHeaders(),
        },
        body: JSON.stringify({
          after: afterDate.toISOString(),
          before: now.toISOString(),
          status: 'any',
          perPage: 100,
          fetchAllPages: true,
          maxPages: 50,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || `Sync failed (HTTP ${res.status})`);
      } else if (Array.isArray(data.orders)) {
        setApiOrders(data.orders);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to fetch WooCommerce orders');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCouponOrders(rangeMonths);
  }, [rangeMonths, fetchCouponOrders]);

  const activeOrders = apiOrders ?? orders;

  const summaryRows = useMemo(() => {
    // Group rows by unique orderId first so multi-item orders aren't double-counted
    const orderMap = new Map<
      string,
      {
        orderId: string;
        couponCode: string;
        status: string;
        date: string;
        orderTotal: number;
        discountAmount: number;
        itemSum: number;
      }
    >();

    for (const row of activeOrders) {
      const rawCoupon = String(row['Coupon Codes'] || '').trim().toUpperCase();
      if (!rawCoupon) continue;

      // Support comma-separated coupon codes if an order has multiple
      const firstCode = rawCoupon.split(',')[0].trim();
      if (!firstCode) continue;

      const oid = cleanOrderId(String(row['Order Number'] || ''));
      if (!oid) continue;

      const qty = Number(row['Quantity'] || 1) || 1;
      const cost = Number(row['Item Cost'] || 0) || 0;
      const total = Number(row['Order Total Amount'] || 0) || 0;
      const disc = Number(row['Discount Total'] ?? row['Discount Amount'] ?? 0) || 0;
      const status = String(row['Order Status'] || 'Unknown').trim();
      const date = String(row['Order Date'] || '').trim();

      const existing = orderMap.get(oid);
      if (!existing) {
        orderMap.set(oid, {
          orderId: oid,
          couponCode: firstCode,
          status,
          date,
          orderTotal: total,
          discountAmount: disc,
          itemSum: qty * cost,
        });
      } else {
        existing.itemSum += qty * cost;
        if (total > existing.orderTotal) existing.orderTotal = total;
        if (disc > existing.discountAmount) existing.discountAmount = disc;
      }
    }

    const byCode = new Map<string, CouponSummaryRow>();
    // Seed all 9 known salesperson coupons so 0-order coupons are visible too
    for (const [code, meta] of Object.entries(SALESPERSON_COUPONS)) {
      byCode.set(code, {
        code,
        salesperson: meta.salesperson,
        outlet: meta.outlet,
        orderCount: 0,
        returnedCount: 0,
        activeCount: 0,
        statusCounts: {},
        grossValue: 0,
        customerComm10: 0,
        salesComm5: 0,
        netValue: 0,
        orders: [],
      });
    }

    for (const ord of orderMap.values()) {
      const code = ord.couponCode;
      if (!byCode.has(code)) {
        const meta = SALESPERSON_COUPONS[code];
        byCode.set(code, {
          code,
          salesperson: meta?.salesperson || 'Other / Campaign',
          outlet: meta?.outlet || '—',
          orderCount: 0,
          returnedCount: 0,
          activeCount: 0,
          statusCounts: {},
          grossValue: 0,
          customerComm10: 0,
          salesComm5: 0,
          netValue: 0,
          orders: [],
        });
      }

      const bucket = byCode.get(code)!;
      const isReturned = RETURN_STATUS_RE.test(ord.status);
      const gross = ord.orderTotal > 0 ? ord.orderTotal : ord.itemSum;
      const cust10 = ord.discountAmount > 0 ? ord.discountAmount : Math.round(gross * 0.1);
      const net = isReturned ? 0 : Math.max(0, gross - cust10);
      const sales5 = isReturned ? 0 : Math.round(net * 0.05 * 100) / 100;

      bucket.orderCount += 1;
      if (isReturned) bucket.returnedCount += 1;
      else bucket.activeCount += 1;

      bucket.statusCounts[ord.status] = (bucket.statusCounts[ord.status] || 0) + 1;
      bucket.grossValue += gross;
      bucket.customerComm10 += cust10;
      if (!isReturned) {
        bucket.netValue += net;
        bucket.salesComm5 += sales5;
      }

      bucket.orders.push({
        orderId: ord.orderId,
        status: ord.status,
        isReturned,
        grossValue: gross,
        customerComm10: cust10,
        salesComm5: sales5,
        netValue: net,
        date: ord.date,
      });
    }

    return Array.from(byCode.values()).sort((a, b) => b.netValue - a.netValue || b.orderCount - a.orderCount);
  }, [activeOrders]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return summaryRows;
    return summaryRows.filter(
      (r) =>
        r.code.toLowerCase().includes(q) ||
        r.salesperson.toLowerCase().includes(q) ||
        r.outlet.toLowerCase().includes(q)
    );
  }, [summaryRows, search]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        orders: acc.orders + r.orderCount,
        returned: acc.returned + r.returnedCount,
        gross: acc.gross + r.grossValue,
        cust10: acc.cust10 + r.customerComm10,
        sales5: acc.sales5 + r.salesComm5,
        net: acc.net + r.netValue,
      }),
      { orders: 0, returned: 0, gross: 0, cust10: 0, sales5: 0, net: 0 }
    );
  }, [filteredRows]);

  return (
    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-slate-200 dark:border-[#242424] shadow-xs p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Tag className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Coupon Tracker &amp; Commission Ledger
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              10% Customer Commission · 5% Sales Commission · Net Value excludes Returned/Cancelled orders · {activeOrders.length.toLocaleString()} line items loaded
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 dark:bg-[#1C1C1C] p-0.5 rounded-xl border border-slate-200 dark:border-[#2A2A2A] text-xs font-semibold">
            {([1, 3, 6] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setRangeMonths(m)}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  rangeMonths === m
                    ? 'bg-white dark:bg-[#2A2A2A] text-indigo-600 dark:text-indigo-400 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {m}M
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchCouponOrders(rangeMonths)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Syncing...' : 'Refresh'}</span>
          </button>

          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter coupon, salesperson..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-[#2A2A2A] bg-slate-50 dark:bg-[#1C1C1C] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="text-xs px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
          REST API sync note: {errorMsg} (showing cached/loaded orders)
        </div>
      )}

      <div className="overflow-x-auto min-w-0 w-full">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-[#262626] bg-slate-50 dark:bg-[#1A1A1A] text-slate-600 dark:text-slate-300">
              <th className="py-2.5 px-3 font-bold">Coupon</th>
              <th className="py-2.5 px-3 font-bold">Salesperson / Outlet</th>
              <th className="py-2.5 px-3 font-bold text-right">Orders</th>
              <th className="py-2.5 px-3 font-bold">Order Statuses</th>
              <th className="py-2.5 px-3 font-bold text-right">Gross Value</th>
              <th className="py-2.5 px-3 font-bold text-right">Cust. Comm (10%)</th>
              <th className="py-2.5 px-3 font-bold text-right">Sales Comm (5%)</th>
              <th className="py-2.5 px-3 font-bold text-right">Returned</th>
              <th className="py-2.5 px-3 font-bold text-right">Net Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-[#222222]">
            {filteredRows.map((row) => {
              const isExpanded = expandedCode === row.code;
              const statusBadges = Object.entries(row.statusCounts);
              return (
                <React.Fragment key={row.code}>
                  <tr
                    onClick={() => setExpandedCode(isExpanded ? null : row.code)}
                    className="hover:bg-slate-50/80 dark:hover:bg-[#1C1C1C] cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-3 font-mono font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                      {row.code}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">{row.salesperson}</div>
                      <div className="text-[11px] text-slate-500">{row.outlet}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white">
                      {row.orderCount}
                    </td>
                    <td className="py-2.5 px-3">
                      {statusBadges.length === 0 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {statusBadges.map(([st, cnt]) => (
                            <span
                              key={st}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                                RETURN_STATUS_RE.test(st)
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              }`}
                            >
                              {st}: {cnt}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      ৳{row.grossValue.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
                      ৳{row.customerComm10.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                      ৳{row.salesComm5.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {row.returnedCount > 0 ? (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold">
                          <RotateCcw className="w-3.5 h-3.5" />
                          {row.returnedCount}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          0
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      ৳{row.netValue.toLocaleString()}
                    </td>
                  </tr>

                  {isExpanded && row.orders.length > 0 && (
                    <tr className="bg-slate-50/70 dark:bg-[#181818]">
                      <td colSpan={9} className="p-3">
                        <div className="overflow-x-auto min-w-0 w-full">
                          <table className="w-full text-[11px] border-collapse">
                            <thead>
                              <tr className="text-slate-500 border-b border-slate-200 dark:border-[#2A2A2A]">
                                <th className="py-1.5 px-2 text-left">Order #</th>
                                <th className="py-1.5 px-2 text-left">Date</th>
                                <th className="py-1.5 px-2 text-left">Status</th>
                                <th className="py-1.5 px-2 text-right">Gross</th>
                                <th className="py-1.5 px-2 text-right">Cust 10%</th>
                                <th className="py-1.5 px-2 text-right">Sales 5%</th>
                                <th className="py-1.5 px-2 text-right">Net Value</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-[#242424]">
                              {row.orders.map((ord) => (
                                <tr key={ord.orderId}>
                                  <td className="py-1.5 px-2 font-mono font-semibold">
                                    {onSelectOrder ? (
                                      <button
                                        type="button"
                                        onClick={() => onSelectOrder(ord.orderId)}
                                        className="text-indigo-600 hover:underline cursor-pointer"
                                      >
                                        #{ord.orderId}
                                      </button>
                                    ) : (
                                      `#${ord.orderId}`
                                    )}
                                  </td>
                                  <td className="py-1.5 px-2 text-slate-500">{ord.date}</td>
                                  <td className="py-1.5 px-2">
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                        ord.isReturned
                                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      }`}
                                    >
                                      {ord.status} {ord.isReturned ? '(Returned)' : ''}
                                    </span>
                                  </td>
                                  <td className="py-1.5 px-2 text-right">৳{ord.grossValue.toLocaleString()}</td>
                                  <td className="py-1.5 px-2 text-right">৳{ord.customerComm10.toLocaleString()}</td>
                                  <td className="py-1.5 px-2 text-right">৳{ord.salesComm5.toFixed(2)}</td>
                                  <td className="py-1.5 px-2 text-right font-bold">৳{ord.netValue.toLocaleString()}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-300 dark:border-[#333333] bg-slate-100/80 dark:bg-[#1E1E1E] font-bold text-slate-900 dark:text-white">
              <td className="py-2.5 px-3" colSpan={2}>
                TOTAL ({filteredRows.length} Coupons)
              </td>
              <td className="py-2.5 px-3 text-right">{totals.orders}</td>
              <td className="py-2.5 px-3" />
              <td className="py-2.5 px-3 text-right">৳{totals.gross.toLocaleString()}</td>
              <td className="py-2.5 px-3 text-right text-amber-700 dark:text-amber-400">
                ৳{totals.cust10.toLocaleString()}
              </td>
              <td className="py-2.5 px-3 text-right text-indigo-700 dark:text-indigo-300">
                ৳{totals.sales5.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </td>
              <td className="py-2.5 px-3 text-right text-rose-600 dark:text-rose-400">{totals.returned}</td>
              <td className="py-2.5 px-3 text-right">৳{totals.net.toLocaleString()}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
