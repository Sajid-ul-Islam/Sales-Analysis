import * as XLSX from 'xlsx';
import { cleanCustomerPhone } from '../woocommerceClient';
import { cleanProductMainName, extractMasterSku } from '../exportUtils';

export { cleanProductMainName, extractMasterSku };

/**

 * Auto-fits column widths for JSON-based worksheet to avoid cell clipping and ### display errors in Excel.

 */

export function autoFitSheetColumns(

  ws: XLSX.WorkSheet,

  data: Record<string, unknown>[],

  minW = 10,

  maxW = 60

): void {

  if (!data || data.length === 0) return;

  const keys = Object.keys(data[0]);

  ws['!cols'] = keys.map((k) => {

    let max = k.length;

    const sampleLimit = Math.min(data.length, 1200);

    for (let i = 0; i < sampleLimit; i++) {

      const v = data[i][k];

      if (v !== null && v !== undefined) {

        const s = String(v);

        if (s.length > max) max = s.length;

      }

    }

    return { wch: Math.min(Math.max(max + 3, minW), maxW) };

  });

}

/**

 * Auto-fits column widths for Array-of-Arrays (AOA) based worksheet.

 */

export function autoFitAoaColumns(

  ws: XLSX.WorkSheet,

  aoa: (string | number | undefined | null)[][],

  minW = 12,

  maxW = 65

): void {

  if (!aoa || aoa.length === 0) return;

  const colCount = Math.max(...aoa.map((r) => (r ? r.length : 0)));

  const widths: number[] = new Array(colCount).fill(minW);

  for (const row of aoa) {

    if (!row) continue;

    for (let c = 0; c < row.length; c++) {

      const v = row[c];

      if (v !== null && v !== undefined) {

        const s = String(v);

        if (s.length > widths[c]) widths[c] = s.length;

      }

    }

  }

  ws['!cols'] = widths.map((w) => ({

    wch: Math.min(Math.max(w + 3, minW), maxW),

  }));

}

/**

 * Natural numerical order comparator for sorting orders.

 * Orders like "17263", "17263 c", "17264", "D-17265" sort in natural numerical order.

 */

export function compareOrdersByNumber(a: unknown, b: unknown): number {

  const rowA = a as Record<string, unknown> | null;

  const rowB = b as Record<string, unknown> | null;

  const idA = String(rowA?.['Order ID'] || rowA?.orderId || rowA?.orderNumber || rowA?.['WooCommerce Order #'] || rowA?.id || '').trim();

  const idB = String(rowB?.['Order ID'] || rowB?.orderId || rowB?.orderNumber || rowB?.['WooCommerce Order #'] || rowB?.id || '').trim();

  const numA = parseInt(idA.replace(/\D/g, ''), 10);

  const numB = parseInt(idB.replace(/\D/g, ''), 10);

  if (!isNaN(numA) && !isNaN(numB) && numA !== numB) {

    return numA - numB;

  }

  return idA.localeCompare(idB, undefined, { numeric: true, sensitivity: 'base' });

}

/**

 * Extracts the full, unmasked customer name for export manifests.

 */

export function getExportCustomerName(o: unknown): string {

  if (!o || typeof o !== 'object') return 'Customer';

  const obj = o as Record<string, unknown>;

  const billing = obj.billing as Record<string, unknown> | undefined;

  const shipping = obj.shipping as Record<string, unknown> | undefined;

  const candidates = [

    obj.rawCustomerName,

    obj['Customer Name'],

    obj.customerName,

    obj['Full Name (Shipping)'],

    obj['Billing Name'],

    obj.recipientName,

    obj['Recipient Name'],

    billing?.first_name ? `${billing.first_name} ${billing.last_name || ''}`.trim() : undefined,

    shipping?.first_name ? `${shipping.first_name} ${shipping.last_name || ''}`.trim() : undefined,

    obj.Name,

    obj.name,

  ];

  // 1. Prefer candidate without mask asterisks or redaction tokens

  for (const c of candidates) {

    if (typeof c === 'string') {

      const val = c.trim();

      if (val && !val.includes('***') && !val.includes('[REDACTED')) {

        return val;

      }

    }

  }

  // 2. Fallback to whatever is non-empty

  for (const c of candidates) {

    if (typeof c === 'string') {

      const val = c.trim();

      if (val) return val;

    }

  }

  return 'Customer';

}

/**

 * Extracts the full, unmasked 11-digit phone number for export manifests.

 */

export function getExportPhoneNumber(o: unknown): string {

  if (!o || typeof o !== 'object') return '';

  const obj = o as Record<string, unknown>;

  const billing = obj.billing as Record<string, unknown> | undefined;

  const shipping = obj.shipping as Record<string, unknown> | undefined;

  const candidates = [

    obj.rawPhone,

    obj.formattedPhone,

    obj.Phone,

    obj.phone,

    obj['Phone (Shipping)'],

    obj['Billing Phone'],

    obj.recipientPhone,

    obj['Recipient Phone'],

    billing?.phone,

    shipping?.phone,

    obj.contact,

  ];

  // 1. Prefer unmasked candidate

  for (const c of candidates) {

    if (typeof c === 'string' || typeof c === 'number') {

      const val = String(c).trim();

      if (val && !val.includes('*') && !val.includes('[PHONE REDACTED]')) {

        const { displayPhone } = cleanCustomerPhone(val);

        if (displayPhone) return displayPhone;

        return val;

      }

    }

  }

  // 2. Fallback to masked phone if no unmasked version exists

  for (const c of candidates) {

    if (typeof c === 'string' || typeof c === 'number') {

      const val = String(c).trim();

      if (val) return val;

    }

  }

  return '';

}



/**

 * Robust cross-browser Excel workbook downloader.

 * Fixes issue where Chromium cancels download if URL.revokeObjectURL is called prematurely.

 */

/**
 * Formats a Date or YYYY-MM-DD string into a human-readable day+month label like "27 Dec".
 */
export function formatExportDateLabel(dateInput?: string | Date): string {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    const [, m, d] = dateInput.trim().split('-').map(Number);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${d} ${MONTHS[m - 1]}`;
    }
  }
  const dt = dateInput instanceof Date && !isNaN(dateInput.getTime()) ? dateInput : new Date();
  return `${dt.getDate()} ${MONTHS[dt.getMonth()]}`;
}

export function saveWorkbook(wb: XLSX.WorkBook, filename: string) {

  if (typeof window === 'undefined') return;

  // 1. Primary: Use XLSX.writeFile which handles browser downloads natively

  try {

    if (typeof XLSX.writeFile === 'function') {

      XLSX.writeFile(wb, filename);

      return;

    }

  } catch (err) {

    console.warn('XLSX.writeFile failed, falling back to manual Blob download:', err);

  }

  // 2. Secondary fallback: Manual Blob generation with safe 60s lifecycle

  try {

    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

    const blob = new Blob([wbout], {

      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

    });

    const nav = window.navigator as unknown as { msSaveOrOpenBlob?: (blob: Blob, defaultName?: string) => boolean };

    if (nav?.msSaveOrOpenBlob) {

      nav.msSaveOrOpenBlob(blob, filename);

      return;

    }

    const url = window.URL.createObjectURL(blob);

    const a = document.createElement('a');

    a.style.display = 'none';

    a.href = url;

    a.setAttribute('download', filename);

    document.body.appendChild(a);

    a.click();

    // Clean up DOM and revoke object URL only after download stream has safely finished (60 seconds)

    setTimeout(() => {

      if (document.body.contains(a)) {

        document.body.removeChild(a);

      }

      window.URL.revokeObjectURL(url);

    }, 60000);

  } catch (err) {

    console.error('Failed to download Excel workbook:', err);

    throw err;

  }

}


