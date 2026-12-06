import { resolveDataFilePath } from './dataDir';

const serverJsonCache = new Map<string, unknown>();

/**
 * Synchronously loads a JSON file from DATA_DIR / src/data ONLY in server/Node/Vitest environments.
 * Returns null in the browser and uses eval('require') so Webpack never bundles large JSON files
 * into client-side JavaScript chunks.
 */
export function loadServerDataJsonSync<T>(filename: string): T | null {
  if (typeof window !== 'undefined') return null;

  if (serverJsonCache.has(filename)) {
    return serverJsonCache.get(filename) as T;
  }

  try {
    // eslint-disable-next-line no-eval
    const req = eval('require') as NodeRequire;
    const fs = req('fs') as typeof import('fs');
    const filePath = resolveDataFilePath(filename);
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as T;
      serverJsonCache.set(filename, parsed);
      return parsed;
    }
  } catch {
    // Graceful fallback if unreadable
  }

  return null;
}

export function clearServerJsonCache(filename?: string): void {
  if (filename) {
    serverJsonCache.delete(filename);
  } else {
    serverJsonCache.clear();
  }
}
