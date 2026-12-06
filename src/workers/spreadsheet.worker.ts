import * as XLSX from 'xlsx';
import {
  parseWorkbookFromBuffer,
  extractOrdersFromWorkbook,
  extractManifestRows,
} from '@/lib/spreadsheetIngestion';

export interface SpreadsheetWorkerRequest {
  requestId: number;
  kind: 'orders' | 'manifest';
  buffer: ArrayBuffer;
}

self.onmessage = (event: MessageEvent<SpreadsheetWorkerRequest>) => {
  const { requestId, kind, buffer } = event.data;
  try {
    const wb = parseWorkbookFromBuffer(buffer, XLSX);
    const rows =
      kind === 'orders'
        ? extractOrdersFromWorkbook(wb, XLSX)
        : extractManifestRows(wb, XLSX);
    self.postMessage({ requestId, success: true, rows });
  } catch (err: unknown) {
    self.postMessage({
      requestId,
      success: false,
      error: err instanceof Error ? err.message : 'Spreadsheet worker parsing failed',
    });
  }
};
