import { RawOrderRow } from '@/types';
import { SHIPPED_STATUSES } from './types';
import {
  getDhakaIsoDate,
  getDhakaDayName,
  getDhakaPreviousWorkingDay,
} from '../timezone';

export function getPreviousWorkingDay(date: Date): Date {
  return getDhakaPreviousWorkingDay(date).date;
}

export function formatDateToIsoDay(date: Date): string {
  return getDhakaIsoDate(date);
}

export function getDayName(date: Date): string {
  return getDhakaDayName(date);
}

export function parseOrderDateValue(val: unknown): Date | null {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }
  // Excel serial number epoch (days since 1899-12-30)
  if (typeof val === 'number') {
    if (val > 30000 && val < 70000) {
      return new Date(Math.round((val - 25569) * 86400 * 1000));
    }
    // Unix millisecond timestamp
    if (val > 1000000000000) {
      const d = new Date(val);
      return isNaN(d.getTime()) ? null : d;
    }
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    if (!isNaN(num) && num > 30000 && num < 70000) {
      return new Date(Math.round((num - 25569) * 86400 * 1000));
    }
    // If string has date & time without timezone offset or Z, pin it to Asia/Dhaka (+06:00).
    // WooCommerce and Bangladesh store databases persist wall-clock time in Dhaka (+06:00) without offset!
    // In Vercel serverless (TZ=UTC), unzoned new Date(str) parses as UTC and shifts Thursday evening orders into Friday!
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?/.test(trimmed) && !trimmed.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(trimmed)) {
      const normalized = trimmed.replace(' ', 'T');
      const d = new Date(`${normalized}+06:00`);
      return isNaN(d.getTime()) ? null : d;
    }
    // If date only (YYYY-MM-DD), parse at midday Dhaka (+06:00)
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const d = new Date(`${trimmed}T12:00:00+06:00`);
      return isNaN(d.getTime()) ? null : d;
    }
    const d = new Date(trimmed);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/**
 * Safely evaluates an ordered list of candidate date values and returns the first non-empty,
 * valid Date object. Skips null, undefined, empty strings (""), and whitespace.
 */
export function getFirstValidDate(candidates: unknown[]): Date | null {
  for (const c of candidates) {
    if (c === null || c === undefined || c === '' || (typeof c === 'string' && !c.trim())) continue;
    const d = parseOrderDateValue(c);
    if (d && !isNaN(d.getTime())) return d;
  }
  return null;
}

export function getStatusModificationDate(order: RawOrderRow): Date | null {
  const o = order as Record<string, unknown>;
  const status = String(order['Delivery Status'] || o.status || o.orderStatus || '').toLowerCase().trim();
  const isCompleted = SHIPPED_STATUSES.has(status);

  // If order is completed/shipped, its true shipped/completed date is 'Date Completed' if present and non-empty.
  // In WooCommerce REST API, Date Completed reflects the exact moment the status transitioned to completed.
  // When an order is marked with custom status 'shipped', Date Completed is empty (""), so Date Modified is the authoritative timestamp.
  // We strictly skip empty strings/falsy values so that Date Modified or courier dispatch date is reliably used.
  if (isCompleted) {
    return getFirstValidDate([
      o['Date Completed'],
      o.date_completed,
      o.dateCompleted,
      o['Status Modified Date'],
      o.status_modified_date,
      o['Date Modified'],
      o.dateModified,
      o.date_modified,
      o.date_modified_gmt,
      o.courierUpdatedAt,
      o['Courier Updated At'],
      o['Order status updated at'],
      o.order_status_updated_at,
      order['Order Date'],
      o.orderDate,
    ]);
  }

  return getFirstValidDate([
    o['Date Modified'],
    o.dateModified,
    o.date_modified,
    o.date_modified_gmt,
    o['Status Modified Date'],
    o.status_modified_date,
    o['Date Completed'],
    o.date_completed,
    o.dateCompleted,
    order['Order Date'],
    o.orderDate,
  ]);
}

export function parseOrderDate(order: RawOrderRow): Date | null {
  return getStatusModificationDate(order);
}

/**
 * Detects whether an order has been marked as returned via WooCommerce status,
 * custom delivery marks (Paid Return / Not Paid Return), order notes, refunds,
 * or Pathao courier status (Returned To Merchant / Return).
 */
