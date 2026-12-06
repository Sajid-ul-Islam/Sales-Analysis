import { RawOrderRow } from '@/types';
import { getDhakaTodayIso, getDhakaIsoDate, parseDhakaMidday, getDhakaDayBoundaries, getDhakaDaysAgoIso } from '@/lib/timezone';

export type DateScope = 'all' | 'today' | '7d' | '30d' | 'month' | '90d' | 'custom';

export interface DateScopeBoundaries {
  scope: DateScope;
  startDate: string; // 'YYYY-MM-DD'
  endDate: string;   // 'YYYY-MM-DD'
  afterIso?: string;  // 'YYYY-MM-DDT00:00:00'
  beforeIso?: string; // 'YYYY-MM-DDT23:59:59'
  daysCount: number;
  label: string;
}


export interface CustomDateRange {
  startDate: string; // 'YYYY-MM-DD'
  endDate: string;   // 'YYYY-MM-DD'
  label?: string;    // e.g. 'Week 1', 'Week 2'
}

export interface AvailableMonth {
  id: string; // e.g. 'month-2026-10'
  year: number;
  month: number; // 0-11
  label: string; // 'October 2026'
  shortLabel: string; // 'Oct 2026'
  startDate: string; // 'YYYY-MM-DD'
  endDate: string; // 'YYYY-MM-DD'
  startMs: number;
  endMs: number;
  orderCount: number;
  isCurrentMonth: boolean;
}

export interface FileWeek {
  id: string; // e.g. 'week-1'
  weekIndex: number; // 1, 2, 3...
  label: string; // 'Week 1'
  dateRangeLabel: string; // '1 Sep – 7 Sep'
  startDate: string; // 'YYYY-MM-DD'
  endDate: string; // 'YYYY-MM-DD'
  startMs: number;
  endMs: number;
  orderCount: number;
}

export interface PeriodMetrics {
  label: string;
  subLabel: string;
  startMs: number;
  endMs: number;
  totalOrders: number;
  deliveredOrders: number;
  returnedOrders: number;
  partialOrders: number;
  exchangeOrders: number;
  deliveryRate: number; // %
  returnRate: number;   // %
  grossRevenue: number; // Total order amount in ৳
  deliveredRevenue: number; // Delivered revenue in ৳
  aov: number; // grossRevenue / totalOrders
}

export interface PeriodComparisonResult {
  periodA: PeriodMetrics;
  periodB: PeriodMetrics;
  deltas: {
    ordersDelta: number;
    ordersPct: number;
    deliveryRateDiff: number; // percentage points
    returnRateDiff: number;   // percentage points
    grossRevenueDelta: number;
    grossRevenuePct: number;
    deliveredRevenueDelta: number;
    deliveredRevenuePct: number;
    aovDelta: number;
    aovPct: number;
  };
}

export interface DateScopeCounts {
  all: number;
  today: number;
  '7d': number;
  '30d': number;
  month: number;
  '90d': number;
  custom?: number;
}

export interface DateFilterResult {
  scope: DateScope;
  customRange?: CustomDateRange;
  filteredOrders: RawOrderRow[];
  totalOrders: number;
  matchedOrders: number;
  label: string;
  subLabel?: string;
  startMs: number;
  endMs: number;
  counts: DateScopeCounts;
  isFiltered: boolean;
  minDateIso?: string;
  maxDateIso?: string;
  fileWeeks: FileWeek[];
  availableMonths: AvailableMonth[];
}

/**
 * Dynamic Column Alias Resolver.
 */
function findCol(row: Record<string, unknown>, candidates: string[]): unknown {
  if (!row || typeof row !== 'object') return null;
  const keys = Object.keys(row);
  for (const c of candidates) {
    const found = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === c.toLowerCase().replace(/[^a-z0-9]/g, ''));
    if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') {
      return row[found];
    }
  }
  return null;
}

/**
 * Parses varied Excel, CSV, ISO, and database date representations into a valid Date object.
 */
export function parseOrderDate(val: unknown): Date | null {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }

  // 1. Excel serial number (days since 1899-12-30)
  if (typeof val === 'number') {
    if (val > 20000 && val < 70000) {
      return new Date(Math.round((val - 25569) * 86400 * 1000));
    }
    // Unix timestamp in ms
    if (val > 1500000000000) {
      return new Date(val);
    }
    // Unix timestamp in seconds
    if (val > 1500000000 && val < 2500000000) {
      return new Date(val * 1000);
    }
  }

  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;

    // Numeric string representing Excel serial
    const num = Number(trimmed);
    if (!isNaN(num) && num > 20000 && num < 70000) {
      return new Date(Math.round((num - 25569) * 86400 * 1000));
    }

    // Common Bangladesh / UK date formats: DD/MM/YYYY or DD-MM-YYYY (with optional HH:mm:ss)
    // Explicitly pinned to Asia/Dhaka (+06:00) so UTC servers (e.g. Render) never shift evening orders to the next day.
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
    if (dmyMatch) {
      const dayNum = parseInt(dmyMatch[1], 10);
      const monthNum = parseInt(dmyMatch[2], 10);
      const yearStr = dmyMatch[3];
      if (monthNum < 1 || monthNum > 12 || dayNum < 1 || dayNum > 31) return null;
      const dd = String(dayNum).padStart(2, '0');
      const mm = String(monthNum).padStart(2, '0');
      if (dmyMatch[4] !== undefined) {
        const hh = String(parseInt(dmyMatch[4], 10)).padStart(2, '0');
        const min = String(parseInt(dmyMatch[5], 10)).padStart(2, '0');
        const sec = String(dmyMatch[6] ? parseInt(dmyMatch[6], 10) : 0).padStart(2, '0');
        const d = new Date(`${yearStr}-${mm}-${dd}T${hh}:${min}:${sec}+06:00`);
        return isNaN(d.getTime()) ? null : d;
      }
      // Date-only DD/MM/YYYY: anchor at midday Dhaka (+06:00) consistent with YYYY-MM-DD and parsers.ts
      const d = new Date(`${yearStr}-${mm}-${dd}T12:00:00+06:00`);
      return isNaN(d.getTime()) ? null : d;
    }

    // Pin unzoned ISO date & time strings to Asia/Dhaka (+06:00) to prevent serverless UTC boundary shift
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?/.test(trimmed) && !trimmed.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      const normalized = trimmed.replace(' ', 'T');
      const d = new Date(`${normalized}+06:00`);
      return isNaN(d.getTime()) ? null : d;
    }

    // Date-only YYYY-MM-DD: parse at midday Dhaka (+06:00) to keep day intact across timezones
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const d = new Date(`${trimmed}T12:00:00+06:00`);
      return isNaN(d.getTime()) ? null : d;
    }

    // Standard ISO / JS string parse fallback
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  return null;
}

/**
 * Extracts order date from an order row using common header aliases.
 */
export function getOrderDate(row: RawOrderRow): Date | null {
  const val = findCol(row, [
    'orderdate', 'order_date', 'date', 'createdat', 'created_at',
    'date_created', 'datecreated', 'date_modified', 'datemodified',
    'creationdate', 'creation_date', 'ordercreatedat', 'order_created_at',
    'Order Date', 'Date', 'Creation Date'
  ]);
  return parseOrderDate(val);
}

export interface DateAnalysis {
  validDatesCount: number;
  minDate: Date | null;
  maxDate: Date | null;
  anchorDay: Date;
  dominantYearMonth: { year: number; month: number };
  dominantMonthName: string;
  activeYearMonth: { year: number; month: number };
  activeMonthName: string;
}

/**
 * Analyzes the date distribution across the dataset to intelligently determine
 * the anchor date for 'Today' and 'This Month'.
 */
export function analyzeDates(orders: RawOrderRow[]): DateAnalysis {
  const dates: { d: Date; ms: number }[] = [];

  for (const r of orders) {
    const d = getOrderDate(r);
    if (d && !isNaN(d.getTime())) {
      dates.push({ d, ms: d.getTime() });
    }
  }

  const todayIso = getDhakaTodayIso();
  const todayBoundaries = getDhakaDayBoundaries(todayIso);

  if (dates.length === 0) {
    const todayMid = parseDhakaMidday(todayIso);
    const now = new Date();
    return {
      validDatesCount: 0,
      minDate: null,
      maxDate: null,
      anchorDay: todayMid,
      dominantYearMonth: { year: now.getFullYear(), month: now.getMonth() },
      dominantMonthName: now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' }),
      activeYearMonth: { year: now.getFullYear(), month: now.getMonth() },
      activeMonthName: now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' }),
    };
  }

  dates.sort((a, b) => a.ms - b.ms);
  const minDate = dates[0].d;
  const maxDate = dates[dates.length - 1].d;

  // Check if today exists in the dataset strictly in Asia/Dhaka time
  const hasOrdersToday = dates.some(e => e.ms >= todayBoundaries.startMs && e.ms < todayBoundaries.endMs);

  // If live orders from today exist, anchor is today; otherwise anchor is the latest day in the dataset
  const anchorDay = hasOrdersToday
    ? parseDhakaMidday(todayIso)
    : parseDhakaMidday(getDhakaIsoDate(maxDate));

  // Find dominant month in dataset
  const monthCounts = new Map<string, { count: number; year: number; month: number }>();
  dates.forEach(e => {
    const y = e.d.getFullYear();
    const m = e.d.getMonth();
    const k = `${y}-${m}`;
    const curr = monthCounts.get(k) || { count: 0, year: y, month: m };
    curr.count++;
    monthCounts.set(k, curr);
  });

  let best = { count: 0, year: anchorDay.getFullYear(), month: anchorDay.getMonth() };
  monthCounts.forEach(item => {
    if (item.count > best.count) {
      best = item;
    }
  });

  const domDate = new Date(best.year, best.month, 1);
  const dominantMonthName = domDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  const activeYear = anchorDay.getFullYear();
  const activeMonth = anchorDay.getMonth();
  const activeMonthDate = new Date(activeYear, activeMonth, 1);
  const activeMonthName = activeMonthDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  return {
    validDatesCount: dates.length,
    minDate,
    maxDate,
    anchorDay,
    dominantYearMonth: { year: best.year, month: best.month },
    dominantMonthName,
    activeYearMonth: { year: activeYear, month: activeMonth },
    activeMonthName,
  };
}

/**
 * Computes exact start and end timestamps (milliseconds) for a given date scope.
 */
export function getScopeRange(
  scope: DateScope,
  analysis: DateAnalysis,
  customRange?: CustomDateRange
): {
  startMs: number;
  endMs: number;
  label: string;
  subLabel?: string;
} {
  if (scope === 'all') {
    return {
      startMs: 0,
      endMs: Infinity,
      label: 'All Records',
      subLabel: analysis.validDatesCount > 0 && analysis.minDate && analysis.maxDate
        ? `${analysis.minDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – ${analysis.maxDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
        : undefined,
    };
  }

  const anchorIso = getDhakaIsoDate(analysis.anchorDay);
  const { startMs: anchorDayStartMs, endMs: anchorDayEndMs } = getDhakaDayBoundaries(anchorIso);

  if (scope === 'today') {
    const startMs = anchorDayStartMs;
    const endMs = anchorDayEndMs;
    const dayStr = analysis.anchorDay.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
    return {
      startMs,
      endMs,
      label: 'Today',
      subLabel: dayStr,
    };
  }

  if (scope === '7d') {
    const startMs = anchorDayStartMs - 6 * 86400000;
    const endMs = anchorDayEndMs;
    const sStr = new Date(startMs).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' });
    const eStr = analysis.anchorDay.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
    return {
      startMs,
      endMs,
      label: 'Last 7 Days',
      subLabel: `${sStr} – ${eStr}`,
    };
  }

  if (scope === '30d') {
    const startMs = anchorDayStartMs - 29 * 86400000;
    const endMs = anchorDayEndMs;
    const sStr = new Date(startMs).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' });
    const eStr = analysis.anchorDay.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
    return {
      startMs,
      endMs,
      label: 'Last 30 Days',
      subLabel: `${sStr} – ${eStr}`,
    };
  }

  if (scope === 'month') {
    const target = analysis.activeYearMonth || analysis.dominantYearMonth;
    const { year, month } = target;
    const mStartIso = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const mStartMs = new Date(`${mStartIso}T00:00:00+06:00`).getTime();
    const nextYear = month === 11 ? year + 1 : year;
    const nextMonth = month === 11 ? 0 : month + 1;
    const mNextIso = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-01`;
    const mEndMs = new Date(`${mNextIso}T00:00:00+06:00`).getTime();
    const monthName = new Date(year, month, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' });
    return {
      startMs: mStartMs,
      endMs: mEndMs,
      label: 'This Month',
      subLabel: monthName,
    };
  }

  if (scope === '90d') {
    const startMs = anchorDayStartMs - 89 * 86400000;
    const endMs = anchorDayEndMs;
    const sStr = new Date(startMs).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' });
    const eStr = analysis.anchorDay.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
    return {
      startMs,
      endMs,
      label: 'Last 90 Days',
      subLabel: `${sStr} – ${eStr}`,
    };
  }

  if (scope === 'custom') {
    if (customRange?.startDate && customRange?.endDate) {
      const sDate = new Date(`${customRange.startDate}T00:00:00+06:00`);
      const eDate = new Date(`${customRange.endDate}T23:59:59.999+06:00`);
      const startMs = isNaN(sDate.getTime()) ? 0 : sDate.getTime();
      const endMs = isNaN(eDate.getTime()) ? Infinity : eDate.getTime() + 1;
      const sStr = !isNaN(sDate.getTime())
        ? sDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' })
        : customRange.startDate;
      const eStr = !isNaN(eDate.getTime())
        ? eDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' })
        : customRange.endDate;
      return {
        startMs,
        endMs,
        label: customRange.label || 'Custom Range',
        subLabel: `${sStr} – ${eStr}`,
      };
    }
  }

  return { startMs: 0, endMs: Infinity, label: 'All Records' };
}

/**
 * Dynamically computes consecutive 7-day week chunks covering the uploaded file dataset.
 */
export function computeFileWeeks(orders: RawOrderRow[], analysis: DateAnalysis): FileWeek[] {
  if (!analysis.minDate || !analysis.maxDate || orders.length === 0) return [];

  const minYear = analysis.minDate.getFullYear();
  const minMonth = analysis.minDate.getMonth();
  const minDay = analysis.minDate.getDate();
  const minStartOfDay = new Date(minYear, minMonth, minDay, 0, 0, 0, 0);

  const maxYear = analysis.maxDate.getFullYear();
  const maxMonth = analysis.maxDate.getMonth();
  const maxDay = analysis.maxDate.getDate();
  const maxEndOfDay = new Date(maxYear, maxMonth, maxDay, 23, 59, 59, 999);

  const minMs = minStartOfDay.getTime();
  const maxMs = maxEndOfDay.getTime() + 1;

  // Extract order timestamps
  const orderTimestamps: number[] = [];
  for (const r of orders) {
    const d = getOrderDate(r);
    if (d && !isNaN(d.getTime())) {
      orderTimestamps.push(d.getTime());
    }
  }

  const weeks: FileWeek[] = [];
  let currStart = minMs;
  let weekIdx = 1;

  while (currStart < maxMs) {
    const nextStart = currStart + 7 * 86400000;
    const currEnd = Math.min(nextStart, maxMs);

    const sDate = new Date(currStart);
    const eDate = new Date(currEnd - 1000);

    const formatIso = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const sIso = formatIso(sDate);
    const eIso = formatIso(eDate);

    const sStr = sDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const eStr = eDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

    let count = 0;
    for (let i = 0; i < orderTimestamps.length; i++) {
      if (orderTimestamps[i] >= currStart && orderTimestamps[i] < currEnd) {
        count++;
      }
    }

    weeks.push({
      id: `week-${weekIdx}`,
      weekIndex: weekIdx,
      label: `Week ${weekIdx}`,
      dateRangeLabel: `${sStr} – ${eStr}`,
      startDate: sIso,
      endDate: eIso,
      startMs: currStart,
      endMs: currEnd,
      orderCount: count,
    });

    currStart = nextStart;
    weekIdx++;
  }

  return weeks;
}

/**
 * Dynamically computes all distinct calendar months represented in the dataset and current operational window.
 * Ensures months like October 2026 and September 2026 are 1-click selectable.
 */
export function computeAvailableMonths(orders: RawOrderRow[], analysis: DateAnalysis): AvailableMonth[] {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const formatIso = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // If no dates available, provide at least the current active month
  if (!analysis.minDate || !analysis.maxDate || orders.length === 0) {
    const start = new Date(currentYear, currentMonth, 1);
    const end = new Date(currentYear, currentMonth + 1, 0);
    return [{
      id: `month-${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`,
      year: currentYear,
      month: currentMonth,
      label: start.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
      shortLabel: start.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
      startDate: formatIso(start),
      endDate: formatIso(end),
      startMs: start.getTime(),
      endMs: new Date(currentYear, currentMonth + 1, 1).getTime(),
      orderCount: 0,
      isCurrentMonth: true,
    }];
  }

  // Pre-calculate timestamps of all orders
  const orderTimestamps: number[] = [];
  for (const r of orders) {
    const d = getOrderDate(r);
    if (d && !isNaN(d.getTime())) {
      orderTimestamps.push(d.getTime());
    }
  }

  // Find min year/month and max year/month across dataset + today
  const minYear = analysis.minDate.getFullYear();
  const minMonth = analysis.minDate.getMonth();
  const maxYear = Math.max(analysis.maxDate.getFullYear(), currentYear);
  const maxMonth = analysis.maxDate.getFullYear() === currentYear
    ? Math.max(analysis.maxDate.getMonth(), currentMonth)
    : (analysis.maxDate.getFullYear() > currentYear ? analysis.maxDate.getMonth() : currentMonth);

  const monthsMap = new Map<string, AvailableMonth>();

  // Iterate from min to max month
  let y = minYear;
  let m = minMonth;

  while (y < maxYear || (y === maxYear && m <= maxMonth)) {
    const mStart = new Date(y, m, 1, 0, 0, 0, 0);
    const mNext = new Date(y, m + 1, 1, 0, 0, 0, 0);
    const mEndDay = new Date(y, m + 1, 0, 23, 59, 59, 999);

    const startMs = mStart.getTime();
    const endMs = mNext.getTime();

    let count = 0;
    for (let i = 0; i < orderTimestamps.length; i++) {
      if (orderTimestamps[i] >= startMs && orderTimestamps[i] < endMs) {
        count++;
      }
    }

    const id = `month-${y}-${String(m + 1).padStart(2, '0')}`;
    const label = mStart.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const shortLabel = mStart.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    const isCurrentMonth = y === currentYear && m === currentMonth;

    // Include if orders > 0 OR if it's the current month OR the active month
    const isActiveMonth = (analysis.activeYearMonth && y === analysis.activeYearMonth.year && m === analysis.activeYearMonth.month);
    if (count > 0 || isCurrentMonth || isActiveMonth) {
      monthsMap.set(id, {
        id,
        year: y,
        month: m,
        label,
        shortLabel,
        startDate: formatIso(mStart),
        endDate: formatIso(mEndDay),
        startMs,
        endMs,
        orderCount: count,
        isCurrentMonth,
      });
    }

    m++;
    if (m > 11) {
      m = 0;
      y++;
    }
  }

  // Sort descending: newest month first (October 2026, then September 2026, etc.)
  return Array.from(monthsMap.values()).sort((a, b) => b.startMs - a.startMs);
}


/**
 * Computes essential order, realization, and return metrics for a specific timestamp interval.
 */
export function computePeriodMetrics(
  orders: RawOrderRow[],
  startMs: number,
  endMs: number,
  label: string,
  subLabel: string
): PeriodMetrics {
  let totalOrders = 0;
  let deliveredOrders = 0;
  let returnedOrders = 0;
  let partialOrders = 0;
  let exchangeOrders = 0;
  let grossRevenue = 0;
  let deliveredRevenue = 0;

  const seenOrderIds = new Set<string>();

  for (const r of orders) {
    const d = getOrderDate(r);
    const ms = d ? d.getTime() : null;
    if (ms === null || ms < startMs || ms >= endMs) continue;

    const rawId = findCol(r, ['order_id', 'orderid', 'id', 'order number', 'invoice', 'invoice_no']);
    const orderId = rawId !== null && rawId !== undefined ? String(rawId).trim() : '';

    const rawAmount = findCol(r, ['orderamount', 'order_amount', 'total_amount', 'total', 'amount', 'itemcost', 'item_cost', 'price', 'total price']);
    const amountNum = typeof rawAmount === 'number' ? rawAmount : parseFloat(String(rawAmount).replace(/[^0-9.-]/g, '')) || 0;

    const cat = (r.orderCategory || r.deliveryCategory || '').toString().toUpperCase();
    const status = (r.deliveryStatus || r.reconciledDeliveryStatus || r.status || '').toString().toLowerCase();

    const isCancelled = cat === 'CANCELLED' || status.includes('cancel');
    const isInTransit = cat === 'IN_TRANSIT' || status.includes('in transit') || status.includes('pending settlement');
    const isExchange = !isCancelled && (cat === 'EXCHANGE' || status.includes('exchange'));
    const isPartial = !isCancelled && !isInTransit && !isExchange && (cat === 'PARTIAL' || status.includes('partial'));
    const isReturned = !isCancelled && !isInTransit && !isExchange && !isPartial && (cat === 'FULL_RETURN' || status.includes('return') || status.includes('rto'));
    const isDelivered = !isCancelled && !isInTransit && !isExchange && !isPartial && !isReturned && (cat === 'DELIVERED' || status.includes('delivered') || status.includes('received') || status.includes('kept') || status === '' || status === 'completed');

    if (isCancelled || isInTransit) {
      continue;
    }

    const isFirstRowForOrder = !orderId || !seenOrderIds.has(orderId);
    if (isFirstRowForOrder) {
      if (orderId) seenOrderIds.add(orderId);
      if (isExchange) {
        exchangeOrders++;
      } else {
        totalOrders++;
        grossRevenue += amountNum;

        if (isPartial) partialOrders++;
        else if (isReturned) returnedOrders++;
        else deliveredOrders++;
      }
    }

    // Never book exchanges as delivered revenue, and avoid double-counting order-level totals across line items
    const rowNetImpact = typeof r.netRevenueImpact === 'number' ? r.netRevenueImpact : null;
    if (!isExchange) {
      if (rowNetImpact !== null) {
        deliveredRevenue += rowNetImpact;
      } else if (isFirstRowForOrder) {
        if (isDelivered) {
          deliveredRevenue += amountNum;
        }
      }
    }
  }

  const deliveryRate = totalOrders > 0 ? (deliveredOrders / totalOrders) * 100 : 0;
  const returnRate = totalOrders > 0 ? (returnedOrders / totalOrders) * 100 : 0;
  const aov = totalOrders > 0 ? Math.round(grossRevenue / totalOrders) : 0;

  return {
    label,
    subLabel,
    startMs,
    endMs,
    totalOrders,
    deliveredOrders,
    returnedOrders,
    partialOrders,
    exchangeOrders,
    deliveryRate,
    returnRate,
    grossRevenue,
    deliveredRevenue,
    aov,
  };
}

/**
 * Compares two periods side-by-side with delta analysis.
 */
export function comparePeriods(
  orders: RawOrderRow[],
  periodA: { startMs: number; endMs: number; label: string; subLabel?: string },
  periodB: { startMs: number; endMs: number; label: string; subLabel?: string }
): PeriodComparisonResult {
  const metricsA = computePeriodMetrics(orders, periodA.startMs, periodA.endMs, periodA.label, periodA.subLabel || '');
  const metricsB = computePeriodMetrics(orders, periodB.startMs, periodB.endMs, periodB.label, periodB.subLabel || '');

  const calcPct = (a: number, b: number) => {
    if (b === 0) return a === 0 ? 0 : 100;
    return ((a - b) / b) * 100;
  };

  return {
    periodA: metricsA,
    periodB: metricsB,
    deltas: {
      ordersDelta: metricsA.totalOrders - metricsB.totalOrders,
      ordersPct: calcPct(metricsA.totalOrders, metricsB.totalOrders),
      deliveryRateDiff: metricsA.deliveryRate - metricsB.deliveryRate,
      returnRateDiff: metricsA.returnRate - metricsB.returnRate,
      grossRevenueDelta: metricsA.grossRevenue - metricsB.grossRevenue,
      grossRevenuePct: calcPct(metricsA.grossRevenue, metricsB.grossRevenue),
      deliveredRevenueDelta: metricsA.deliveredRevenue - metricsB.deliveredRevenue,
      deliveredRevenuePct: calcPct(metricsA.deliveredRevenue, metricsB.deliveredRevenue),
      aovDelta: metricsA.aov - metricsB.aov,
      aovPct: calcPct(metricsA.aov, metricsB.aov),
    },
  };
}

/**
 * Filters orders by date scope and returns filtered rows along with metadata, counts, and dynamic file weeks.
 * Default is 'all' to ensure 100% of uploaded records are shown by default.
 */
export function filterOrdersByDateScope(
  orders: RawOrderRow[],
  scope: DateScope = '30d',
  customRange?: CustomDateRange
): DateFilterResult {
  const totalOrders = orders.length;
  if (!orders || orders.length === 0) {
    return {
      scope,
      customRange,
      filteredOrders: [],
      totalOrders: 0,
      matchedOrders: 0,
      label: 'All Records',
      startMs: 0,
      endMs: Infinity,
      counts: { all: 0, today: 0, '7d': 0, '30d': 0, month: 0, '90d': 0 },
      isFiltered: false,
      fileWeeks: [],
      availableMonths: [],
    };
  }

  const analysis = analyzeDates(orders);
  const minDateIso = analysis.minDate ? getDhakaIsoDate(analysis.minDate) : undefined;
  const maxDateIso = analysis.maxDate ? getDhakaIsoDate(analysis.maxDate) : undefined;
  const fileWeeks = computeFileWeeks(orders, analysis);
  const availableMonths = computeAvailableMonths(orders, analysis);

  // Calculate order counts for all preset scopes
  const allRange = getScopeRange('all', analysis);
  const todayRange = getScopeRange('today', analysis);
  const sevenDaysRange = getScopeRange('7d', analysis);
  const thirtyDaysRange = getScopeRange('30d', analysis);
  const monthRange = getScopeRange('month', analysis);
  const ninetyDaysRange = getScopeRange('90d', analysis);
  const customCalculatedRange = customRange ? getScopeRange('custom', analysis, customRange) : null;

  let countToday = 0;
  let count7d = 0;
  let count30d = 0;
  let countMonth = 0;
  let count90d = 0;
  let countCustom = 0;

  const orderDateMap: (number | null)[] = new Array(orders.length);

  for (let i = 0; i < orders.length; i++) {
    const d = getOrderDate(orders[i]);
    const ms = d ? d.getTime() : null;
    orderDateMap[i] = ms;

    if (ms !== null) {
      if (ms >= todayRange.startMs && ms < todayRange.endMs) countToday++;
      if (ms >= sevenDaysRange.startMs && ms < sevenDaysRange.endMs) count7d++;
      if (ms >= thirtyDaysRange.startMs && ms < thirtyDaysRange.endMs) count30d++;
      if (ms >= monthRange.startMs && ms < monthRange.endMs) countMonth++;
      if (ms >= ninetyDaysRange.startMs && ms < ninetyDaysRange.endMs) count90d++;
      if (customCalculatedRange && ms >= customCalculatedRange.startMs && ms < customCalculatedRange.endMs) {
        countCustom++;
      }
    }
  }

  const counts: DateScopeCounts = {
    all: totalOrders,
    today: countToday,
    '7d': count7d,
    '30d': count30d,
    month: countMonth,
    '90d': count90d,
    custom: customRange ? countCustom : undefined,
  };

  const targetRange = getScopeRange(scope, analysis, customRange);

  if (scope === 'all') {
    return {
      scope: 'all',
      customRange,
      filteredOrders: orders,
      totalOrders,
      matchedOrders: totalOrders,
      label: allRange.label,
      subLabel: allRange.subLabel,
      startMs: allRange.startMs,
      endMs: allRange.endMs,
      counts,
      isFiltered: false,
      minDateIso,
      maxDateIso,
      fileWeeks,
      availableMonths,
    };
  }

  const filteredOrders: RawOrderRow[] = [];
  for (let i = 0; i < orders.length; i++) {
    const ms = orderDateMap[i];
    if (ms !== null && ms >= targetRange.startMs && ms < targetRange.endMs) {
      filteredOrders.push(orders[i]);
    }
  }

  return {
    scope,
    customRange,
    filteredOrders,
    totalOrders,
    matchedOrders: filteredOrders.length,
    label: targetRange.label,
    subLabel: targetRange.subLabel,
    startMs: targetRange.startMs,
    endMs: targetRange.endMs,
    counts,
    isFiltered: true,
    minDateIso,
    maxDateIso,
    fileWeeks,
    availableMonths,
  };
}

/**
 * Generates a fully dynamic, human-readable dataset title based on record count, date span, and source mode.
 * Eliminates all hardcoded strings like "September Baseline (1,026 Clean)".
 */
export function getDynamicDatasetTitle(
  orders: RawOrderRow[],
  mode: 'UPLOAD' | 'API' = 'UPLOAD',
  customFallback?: string
): string {
  if (!orders || orders.length === 0) {
    return customFallback || 'Ready for Data Sync';
  }

  const analysis = analyzeDates(orders);
  const countStr = orders.length.toLocaleString();

  if (mode === 'API') {
    if (analysis.minDate && analysis.maxDate) {
      const s = analysis.minDate.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
      const e = analysis.maxDate.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
      const span = s === e ? s : `${s}–${e}`;
      return `⚡ Live Cloud Ledger (${countStr} Orders · ${span})`;
    }
    return `⚡ Live Cloud Ledger (${countStr} Orders)`;
  }

  // Upload / File Mode
  if (analysis.minDate && analysis.maxDate) {
    const s = analysis.minDate.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    const e = analysis.maxDate.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
    const span = s === e ? s : `${s}–${e}`;
    return `📁 Verified Ledger (${countStr} Orders · ${span})`;
  }

  return `📁 Verified Master Ledger (${countStr} Orders)`;
}

/**
 * Calculates authoritative, exact YYYY-MM-DD and ISO datetime boundaries for any DateScope.
 * Guarantees zero timezone drift between client UI and WooCommerce REST API.
 */
export function getDateScopeBoundaries(
  scope: DateScope,
  customRange?: CustomDateRange,
  analysis?: DateAnalysis
): DateScopeBoundaries {
  const todayIso = getDhakaTodayIso();

  if (scope === 'today') {
    return {
      scope,
      startDate: todayIso,
      endDate: todayIso,
      afterIso: `${todayIso}T00:00:00`,
      beforeIso: `${todayIso}T23:59:59`,
      daysCount: 1,
      label: 'Today',
    };
  }

  if (scope === '7d') {
    const startIso = getDhakaDaysAgoIso(6);
    return {
      scope,
      startDate: startIso,
      endDate: todayIso,
      afterIso: `${startIso}T00:00:00`,
      beforeIso: `${todayIso}T23:59:59`,
      daysCount: 7,
      label: 'Last 7 Days',
    };
  }

  if (scope === '30d') {
    const startIso = getDhakaDaysAgoIso(29);
    return {
      scope,
      startDate: startIso,
      endDate: todayIso,
      afterIso: `${startIso}T00:00:00`,
      beforeIso: `${todayIso}T23:59:59`,
      daysCount: 30,
      label: 'Last 30 Days',
    };
  }

  if (scope === 'month') {
    // Current or active calendar month in Asia/Dhaka
    const anchor = analysis?.anchorDay || parseDhakaMidday(todayIso);
    const y = anchor.getFullYear();
    const m = anchor.getMonth();
    const start = new Date(y, m, 1);
    const end = new Date(y, m + 1, 0);
    const formatIso = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };
    const startIso = formatIso(start);
    const endIso = formatIso(end);
    const monthName = start.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    const daysCount = end.getDate();
    return {
      scope,
      startDate: startIso,
      endDate: endIso,
      afterIso: `${startIso}T00:00:00`,
      beforeIso: `${endIso}T23:59:59`,
      daysCount,
      label: monthName,
    };
  }

  if (scope === '90d') {
    const startIso = getDhakaDaysAgoIso(89);
    return {
      scope,
      startDate: startIso,
      endDate: todayIso,
      afterIso: `${startIso}T00:00:00`,
      beforeIso: `${todayIso}T23:59:59`,
      daysCount: 90,
      label: 'Last 90 Days',
    };
  }

  if (scope === 'custom' && customRange?.startDate && customRange?.endDate) {
    const sDate = new Date(`${customRange.startDate}T00:00:00`);
    const eDate = new Date(`${customRange.endDate}T00:00:00`);
    const diffMs = Math.max(0, eDate.getTime() - sDate.getTime());
    const daysCount = Math.round(diffMs / 86400000) + 1;
    return {
      scope,
      startDate: customRange.startDate,
      endDate: customRange.endDate,
      afterIso: `${customRange.startDate}T00:00:00`,
      beforeIso: `${customRange.endDate}T23:59:59`,
      daysCount,
      label: customRange.label || `${customRange.startDate} – ${customRange.endDate}`,
    };
  }

  // 'all' scope: full historical ledger with no date boundaries
  return {
    scope,
    startDate: '',
    endDate: '',
    afterIso: undefined,
    beforeIso: undefined,
    daysCount: 0,
    label: 'All Records',
  };
}
