import fs from 'fs';
import path from 'path';

const BUNDLED_DATA_DIR = path.join(process.cwd(), 'src', 'data');

/**
 * Resolves the active data directory.
 * On Render, set `DATA_DIR=/var/data` (mounted Render Persistent Disk) so synced
 * baselines, COGS, stock, and event logs survive restarts and deploys.
 */
export function getConfiguredDataDir(): string {
  const custom = (process.env.DATA_DIR || '').trim();
  return custom ? path.resolve(custom) : BUNDLED_DATA_DIR;
}

/**
 * Resolves a data file path for reading:
 * prefers DATA_DIR if the file already exists there, otherwise falls back to bundled src/data/.
 */
export function resolveDataFilePath(filename: string): string {
  const configuredDir = getConfiguredDataDir();
  const configuredPath = path.join(configuredDir, filename);
  if (configuredPath !== path.join(BUNDLED_DATA_DIR, filename) && fs.existsSync(configuredPath)) {
    return configuredPath;
  }
  const bundledPath = path.join(BUNDLED_DATA_DIR, filename);
  if (fs.existsSync(bundledPath)) {
    return bundledPath;
  }
  return configuredPath;
}

/**
 * Resolves a data file path for writing (ensuring parent directory exists).
 */
export function resolveWritableDataFilePath(filename: string): string {
  const targetDir = getConfiguredDataDir();
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  return path.join(targetDir, filename);
}
