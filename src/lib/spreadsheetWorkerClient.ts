import type { RawOrderRow } from '@/types';
import {
  parseWorkbookFromBuffer,
  extractOrdersFromWorkbook,
  extractManifestRows,
} from './spreadsheetIngestion';

let sharedWorker: Worker | null = null;
let nextRequestId = 0;

interface PendingParse {
  resolve: (rows: RawOrderRow[]) => void;
  reject: (err: Error) => void;
}

const pending = new Map<number, PendingParse>();

function getOrCreateSpreadsheetWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (sharedWorker) return sharedWorker;
  try {
    const worker = new Worker(new URL('../workers/spreadsheet.worker.ts', import.meta.url));
    worker.onmessage = (
      e: MessageEvent<{ requestId: number; success: boolean; rows?: RawOrderRow[]; error?: string }>
    ) => {
      const { requestId, success, rows, error } = e.data;
      const entry = pending.get(requestId);
      if (!entry) return;
      pending.delete(requestId);
      if (success && rows) {
        entry.resolve(rows);
      } else {
        entry.reject(new Error(error || 'Spreadsheet parsing failed'));
      }
    };
    const rejectAll = (msg: string) => {
      sharedWorker = null;
      for (const [id, entry] of pending.entries()) {
        pending.delete(id);
        entry.reject(new Error(msg));
      }
    };
    worker.onerror = () => rejectAll('Spreadsheet Worker error');
    worker.onmessageerror = () => rejectAll('Spreadsheet Worker deserialization error');
    sharedWorker = worker;
    return sharedWorker;
  } catch {
    return null;
  }
}

async function readFileToBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === 'function') {
    return file.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as ArrayBuffer);
    reader.onerror = () => reject(new Error('Failed to read file buffer'));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Parses an uploaded Excel/CSV file off the main thread via Web Worker when available,
 * transparently falling back to dynamic main-thread SheetJS execution on unsupported hosts/tests.
 */
export async function parseSpreadsheetFileAsync(
  file: File,
  kind: 'orders' | 'manifest'
): Promise<RawOrderRow[]> {
  const buffer = await readFileToBuffer(file);
  const worker = getOrCreateSpreadsheetWorker();

  if (worker) {
    try {
      const requestId = ++nextRequestId;
      const workerBuffer = buffer.slice(0);
      return await new Promise<RawOrderRow[]>((resolve, reject) => {
        pending.set(requestId, { resolve, reject });
        worker.postMessage({ requestId, kind, buffer: workerBuffer }, [workerBuffer]);
      });
    } catch {
      // Fallback transparently to main-thread SheetJS parsing
    }
  }

  const XLSX = await import('xlsx');
  const wb = parseWorkbookFromBuffer(buffer, XLSX);
  return kind === 'orders' ? extractOrdersFromWorkbook(wb, XLSX) : extractManifestRows(wb, XLSX);
}
