import type * as XlsxNamespace from 'xlsx';
import { RawOrderRow } from '@/types';

export interface FileDateBoundaries {
  hasDates: boolean;
  minMs: number;
  maxMs: number;
  dateFrom: string;
  dateTo: string;
  durationDays: number;
  formattedRange: string;
}

export function parseWorkbookFromBuffer(
  buffer: ArrayBuffer,
  XLSX: typeof XlsxNamespace
): XlsxNamespace.WorkBook {
  const data = new Uint8Array(buffer);
  try {
    return XLSX.read(data, { type: 'array', cellDates: true });
  } catch {
    const decoder = new TextDecoder('utf-8');
    const text = decoder.decode(data);
    return XLSX.read(text, { type: 'string', raw: true });
  }
}

export async function readFileWorkbook(
  file: File,
  XLSX: typeof XlsxNamespace
): Promise<XlsxNamespace.WorkBook> {
  if (typeof file.arrayBuffer === 'function') {
    const buffer = await file.arrayBuffer();
    return parseWorkbookFromBuffer(buffer, XLSX);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        resolve(parseWorkbookFromBuffer(e.target?.result as ArrayBuffer, XLSX));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsArrayBuffer(file);
  });
}

export function extractFileDateBoundaries(orders: RawOrderRow[]): FileDateBoundaries {
    let minMs = Infinity;
    let maxMs = -Infinity;
    let minIso = '';
    let maxIso = '';

    for (const r of orders) {
      const rawDate = r['Order Date'] || r.Date || r.date || r.date_created || r['Created at'] || r.dateModified;
      if (!rawDate) continue;
      const ms = new Date(String(rawDate)).getTime();
      if (!isNaN(ms) && ms > 0) {
        if (ms < minMs) {
          minMs = ms;
          minIso = new Date(ms).toISOString();
        }
        if (ms > maxMs) {
          maxMs = ms;
          maxIso = new Date(ms).toISOString();
        }
      }
    }

    const hasDates = minMs !== Infinity && maxMs !== -Infinity;
    const durationDays = hasDates ? Math.max(1, Math.round((maxMs - minMs) / 86400000)) : 0;

    const formatDate = (iso: string) => {
      try {
        const d = new Date(iso);
        return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
          ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      } catch {
        return iso;
      }
    };

    const formattedRange = hasDates
      ? `${formatDate(minIso)} → ${formatDate(maxIso)} (${durationDays} Day${durationDays === 1 ? '' : 's'})`
      : 'No timestamps detected';

    return {
      hasDates,
      minMs,
      maxMs,
      dateFrom: minIso,
      dateTo: maxIso,
      durationDays,
      formattedRange,
    };
  };

export function extractOrdersFromWorkbook(
  wb: XlsxNamespace.WorkBook,
  XLSX: typeof XlsxNamespace
): RawOrderRow[] {
        let matchedRows: RawOrderRow[] = [];

        const isOrderKey = (k: string) => {
          const clean = k.toLowerCase().replace(/[^a-z0-9]/g, '');
          return clean === 'orderid' || clean === 'order' || clean === 'id' || clean === 'orderno' || clean === 'ordernumber' || clean === 'consignmentid' || clean === 'invoice' || clean === 'trackingcode' || clean === 'trackingid' || clean === 'oid' || clean === 'number' || clean === 'uniqueorder' || clean === 'merchantorderid';
        };

        // 1. Check non-summary sheets
        for (const sheetName of wb.SheetNames) {
          const sLower = sheetName.toLowerCase();
          if (sLower.includes('executive') || sLower.includes('summary') || sLower.includes('dashboard') || sLower.includes('cover')) {
            continue;
          }
          const sheet = wb.Sheets[sheetName];
          if (!sheet) continue;
          const rows = XLSX.utils.sheet_to_json<RawOrderRow>(sheet, { defval: '' });
          if (rows.length === 0) continue;

          // Check if sheet contains order IDs
          const validOrderRows = rows.filter(r => {
            const keys = Object.keys(r);
            return keys.some(k => isOrderKey(k) && String(r[k]).trim() !== '');
          });

          if (validOrderRows.length > 0) {
            matchedRows = [...matchedRows, ...validOrderRows];
          }
        }

        // 2. If non-summary sheets had nothing, check all sheets
        if (matchedRows.length === 0) {
          for (const sheetName of wb.SheetNames) {
            const sheet = wb.Sheets[sheetName];
            if (!sheet) continue;
            const rows = XLSX.utils.sheet_to_json<RawOrderRow>(sheet, { defval: '' });
            const validOrderRows = rows.filter(r => {
              const keys = Object.keys(r);
              return keys.some(k => isOrderKey(k) && String(r[k]).trim() !== '');
            });
            if (validOrderRows.length > 0) {
              matchedRows = [...matchedRows, ...validOrderRows];
              break;
            }
          }
        }

        // 3. Fallback to first sheet
        if (matchedRows.length === 0 && wb.SheetNames.length > 0) {
          const defaultSheet = wb.Sheets[wb.SheetNames[0]];
          matchedRows = defaultSheet ? XLSX.utils.sheet_to_json<RawOrderRow>(defaultSheet, { defval: '' }) : [];
        }

        return matchedRows;
}

export function extractManifestRows(
  wb: XlsxNamespace.WorkBook,
  XLSX: typeof XlsxNamespace
): RawOrderRow[] {
        for (const sheetName of wb.SheetNames) {
          const sLower = sheetName.toLowerCase();
          if (sLower.includes('summary') || sLower.includes('executive') || sLower.includes('dashboard')) {
            continue;
          }
          const sheet = wb.Sheets[sheetName];
          if (!sheet) continue;
          const rows = XLSX.utils.sheet_to_json<RawOrderRow>(sheet, { defval: '' });
          if (rows.length > 0) return rows;
        }
        return wb.SheetNames.length > 0 ? XLSX.utils.sheet_to_json<RawOrderRow>(wb.Sheets[wb.SheetNames[0]], { defval: '' }) : [];
      };
