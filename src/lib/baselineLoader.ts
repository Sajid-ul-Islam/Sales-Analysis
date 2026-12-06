import fs from 'fs';
import { DatasetSnapshot } from '@/types';
import { resolveDataFilePath } from '@/lib/server/dataDir';
import { hydrateOrderRows } from '@/lib/orderRowCompact';

let memoryBaseline: DatasetSnapshot | null = null;

export function clearBaselineMemoryCache(): void {
  memoryBaseline = null;
}

/**
 * High-Efficiency Lazy Loader for Baseline Dataset
 *
 * Avoids inlining baselineSample.json directly into Webpack serverless bundles.
 * Supports Render Persistent Disk (`DATA_DIR`) and auto-hydrates compacted rows in memory.
 */
export function getBaselineDataset(): DatasetSnapshot {
  if (memoryBaseline) return memoryBaseline;

  try {
    const filePath = resolveDataFilePath('baselineSample.json');
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as DatasetSnapshot;
      if (parsed && Array.isArray(parsed.orders)) {
        parsed.orders = hydrateOrderRows(parsed.orders);
      }
      memoryBaseline = parsed;
      return memoryBaseline;
    }
  } catch (err) {
    console.warn('[baselineLoader] Notice: Could not read baselineSample.json from disk:', err);
  }

  return { orders: [], returns: [], partials: [], exchanges: [], pathaoDelivery: [] };
}
