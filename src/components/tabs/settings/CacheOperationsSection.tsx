"use client";

import React from 'react';
import { HardDrive, RefreshCw, Cookie, History, Download, Upload, Trash2, Copy, Info, RotateCcw } from 'lucide-react';
import type { CookieDetail } from '@/lib/cookieManager';
import type { CacheEntrySummary, StorageEstimateResult } from '@/lib/cacheManager';
import { logAuditAction } from '@/lib/settingsStore';

export interface CacheOperationsSectionProps {
  storageEstimate: StorageEstimateResult | null;
  cacheEntries: CacheEntrySummary[];
  cookieDetails: CookieDetail[];
  auditLogs: { timestamp: string; action: string; details?: string }[];
  activeStorageTab: 'cache' | 'cookies' | 'audit';
  setActiveStorageTab: (tab: 'cache' | 'cookies' | 'audit') => void;
  isRefreshingStorage: boolean;
  onRefreshStorageData: () => void;
  onExportFullStorage: () => void;
  onImportStorage: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPurgeCacheItem: (key: string, name: string) => void;
  onPurgeAllCache: () => void;
  onDeleteCookieItem: (name: string) => void;
  onClearAllCookies: () => void;
  onPurgeApiCaches: () => void;
  onClearLocalOverrides: () => void;
  onResetBaseline?: () => void;
  onShowToast: (msg: string) => void;
}

export function CacheOperationsSection({
  storageEstimate,
  cacheEntries,
  cookieDetails,
  auditLogs,
  activeStorageTab,
  setActiveStorageTab,
  isRefreshingStorage,
  onRefreshStorageData,
  onExportFullStorage,
  onImportStorage,
  onPurgeCacheItem,
  onPurgeAllCache,
  onDeleteCookieItem,
  onClearAllCookies,
  onPurgeApiCaches,
  onClearLocalOverrides,
  onResetBaseline,
  onShowToast,
}: CacheOperationsSectionProps) {
  return (
        <div className="bg-white dark:bg-deepBlack-card rounded-2xl border border-slate-200 dark:border-deepBlack-border p-6 shadow-xs space-y-6 lg:col-span-2">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-deepBlack-border">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900/40 flex items-center justify-center text-primary shadow-2xs">
                <HardDrive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white font-headline flex items-center gap-2">
                  <span>Local Cache & Cookie Operations Center</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                    Offline First
                  </span>
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Inspect browser quota, manage TTL dataset caches, and control active session cookies
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={onRefreshStorageData}
                disabled={isRefreshingStorage}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-deepBlack-sidebar dark:hover:bg-deepBlack-hover text-slate-700 dark:text-slate-300 dark:border dark:border-deepBlack-border text-xs font-bold transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                title="Scan and calculate current browser storage usage"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingStorage ? 'animate-spin text-primary' : ''}`} />
                <span>Refresh Metrics</span>
              </button>
            </div>
          </div>

          {/* Real-Time Storage Health & Quota Overview */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-deepBlack-border bg-slate-50/60 dark:bg-deepBlack-sidebar space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-200">Browser Storage Consumption:</span>
                <span className="font-mono text-slate-600 dark:text-slate-400 font-semibold">
                  {storageEstimate?.formattedDeenCache || '0 B'} used of ~5.0 MB quota ({storageEstimate?.percentUsed || 0}%)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${
                  storageEstimate?.health === 'healthy' ? 'bg-emerald-500' : storageEstimate?.health === 'moderate' ? 'bg-amber-500' : 'bg-rose-500'
                }`}></span>
                <span className={`text-[11px] font-bold uppercase tracking-wider ${
                  storageEstimate?.health === 'healthy' ? 'text-emerald-700 dark:text-emerald-400' : storageEstimate?.health === 'moderate' ? 'text-amber-700 dark:text-amber-400' : 'text-rose-700 dark:text-rose-400'
                }`}>
                  Storage {storageEstimate?.health || 'healthy'}
                </span>
              </div>
            </div>

            {/* Visual Storage Quota Bar */}
            <div className="w-full bg-slate-200 dark:bg-deepBlack-canvas rounded-full h-2 overflow-hidden flex shadow-inner">
              <div
                className={`h-full transition-all duration-500 ${
                  storageEstimate?.health === 'healthy' ? 'bg-emerald-500' : storageEstimate?.health === 'moderate' ? 'bg-amber-500' : 'bg-rose-500'
                }`}
                style={{ width: `${Math.max(2, storageEstimate?.percentUsed || 0)}%` }}
              ></div>
            </div>

            {/* Metric Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="bg-white dark:bg-deepBlack-card p-3 rounded-lg border border-slate-200/90 dark:border-deepBlack-border shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider block">LocalStorage Cache</span>
                  <span className="text-sm font-black text-navy-deep dark:text-white font-headline">{storageEstimate?.formattedDeenCache || '0 B'}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 dark:bg-orange-950/30 text-primary border border-orange-200 dark:border-orange-800/40">
                  {cacheEntries.length} items
                </span>
              </div>

              <div className="bg-white dark:bg-deepBlack-card p-3 rounded-lg border border-slate-200/90 dark:border-deepBlack-border shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider block">Cookie Storage</span>
                  <span className="text-sm font-black text-navy-deep dark:text-white font-headline">{storageEstimate?.formattedCookieBytes || '0 B'}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/40">
                  {cookieDetails.length} cookies
                </span>
              </div>

              <div className="bg-white dark:bg-deepBlack-card p-3 rounded-lg border border-slate-200/90 dark:border-deepBlack-border shadow-2xs flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 uppercase font-bold tracking-wider block">Available Free Quota</span>
                  <span className="text-sm font-black text-emerald-700 dark:text-emerald-400 font-headline">
                    ~{(Math.max(0, 5 - ((storageEstimate?.totalStorageBytes || 0) / (1024 * 1024)))).toFixed(2)} MB Free
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                  Fast IO
                </span>
              </div>
            </div>
          </div>

          {/* Sub-Tab Navigation Bar */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 dark:bg-deepBlack-sidebar rounded-xl border border-slate-200/80 dark:border-deepBlack-border w-fit flex-wrap">
            <button
              onClick={() => setActiveStorageTab('cache')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeStorageTab === 'cache'
                  ? 'bg-white dark:bg-deepBlack-card text-navy-deep dark:text-white shadow-2xs border border-slate-200 dark:border-deepBlack-border'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-deepBlack-hover'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5 text-primary" />
              <span>Local Cache Inventory</span>
              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-orange-100 dark:bg-orange-950/40 text-primary font-bold">
                {cacheEntries.length}
              </span>
            </button>

            <button
              onClick={() => setActiveStorageTab('cookies')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeStorageTab === 'cookies'
                  ? 'bg-white dark:bg-deepBlack-card text-navy-deep dark:text-white shadow-2xs border border-slate-200 dark:border-deepBlack-border'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-deepBlack-hover'
              }`}
            >
              <Cookie className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Cookie Inspector</span>
              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 font-bold">
                {cookieDetails.length}
              </span>
            </button>

            <button
              onClick={() => setActiveStorageTab('audit')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeStorageTab === 'audit'
                  ? 'bg-white dark:bg-deepBlack-card text-navy-deep dark:text-white shadow-2xs border border-slate-200 dark:border-deepBlack-border'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-deepBlack-hover'
              }`}
            >
              <History className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
              <span>System Activity Audit Log</span>
              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-200 dark:bg-deepBlack-canvas text-slate-700 dark:text-slate-300 font-bold">
                {auditLogs.length}
              </span>
            </button>
          </div>

          {/* TAB 1: LOCAL CACHE INVENTORY */}
          {activeStorageTab === 'cache' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-deepBlack-border overflow-x-auto min-w-0 bg-white dark:bg-deepBlack-card w-full">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-deepBlack-sidebar border-b border-slate-200 dark:border-deepBlack-border text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Cache Entry & Key</th>
                      <th className="py-2.5 px-3">Category Tag</th>
                      <th className="py-2.5 px-3">Payload Size</th>
                      <th className="py-2.5 px-3">Last Modified</th>
                      <th className="py-2.5 px-3">TTL & Expiration</th>
                      <th className="py-2.5 px-3 text-right">Purge Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-deepBlack-border font-sans">
                    {cacheEntries && cacheEntries.length > 0 ? (
                      cacheEntries.map((entry) => (
                        <tr key={entry.key} className="hover:bg-slate-50/60 dark:hover:bg-deepBlack-hover transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900 dark:text-white">{entry.name}</div>
                            <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono block mt-0.5">{entry.key}</span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                              entry.tag === 'dataset' ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/40' :
                              entry.tag === 'reconciliation' ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40' :
                              entry.tag === 'api' ? 'bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-800/40' :
                              'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40'
                            }`}>
                              {entry.tag}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {entry.formattedSize}
                            {entry.itemCount !== undefined && (
                              <span className="text-[11px] text-slate-600 dark:text-slate-400 font-sans font-medium block">
                                {entry.itemCount.toLocaleString()} records
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {entry.formattedAge}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              entry.isExpired
                                ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/40'
                                : entry.ttlMs > 0
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40'
                                : 'bg-slate-100 dark:bg-deepBlack-sidebar text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-deepBlack-border'
                            }`}>
                              {entry.expiryStatus}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => onPurgeCacheItem(entry.key, entry.name)}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-deepBlack-sidebar hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:text-rose-700 border border-slate-200 dark:border-deepBlack-border hover:border-rose-200 dark:hover:border-rose-800/40 text-xs font-bold transition-all inline-flex items-center gap-1 active:scale-95 shadow-2xs"
                              title={`Evict ${entry.name} from localStorage`}
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Purge</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
                          No DEEN cache entries found in local storage.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Cache Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={onPurgeAllCache}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-deepBlack-sidebar hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs active:scale-95"
                    title="Purge all cached datasets & API payloads (preserves appearance parameters)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Purge Working Cache</span>
                  </button>

                  <button
                    onClick={onPurgeApiCaches}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-deepBlack-sidebar hover:bg-purple-50 dark:hover:bg-purple-950/30 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-900/40 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs active:scale-95"
                    title="Purge only cached API sync snapshots (WooCommerce and Pathao)"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Purge API Caches</span>
                  </button>

                  <button
                    onClick={() => {
                      if (onResetBaseline) onResetBaseline();
                      logAuditAction('Baseline Reset', 'Reloaded verified master baseline ledger.');
                      onShowToast('Reloaded verified master baseline ledger.');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-deepBlack-sidebar hover:bg-orange-50 dark:hover:bg-orange-950/30 text-primary border border-orange-200 dark:border-orange-900/40 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs active:scale-95"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reload Clean Baseline</span>
                  </button>

                  <button
                    onClick={onClearLocalOverrides}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-deepBlack-sidebar hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs active:scale-95"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Purge Overrides</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <label className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-deepBlack-sidebar dark:hover:bg-deepBlack-hover text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-deepBlack-border text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer active:scale-95">
                    <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>Import Storage JSON</span>
                    <input type="file" accept=".json" onChange={onImportStorage} className="hidden" />
                  </label>

                  <button
                    onClick={onExportFullStorage}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-primary dark:hover:bg-primary-hover text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs active:scale-95"
                    title="Export complete storage, cache, and cookies as backup"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Full Storage JSON</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: COOKIE INSPECTOR & MANAGEMENT */}
          {activeStorageTab === 'cookies' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-deepBlack-border overflow-x-auto min-w-0 bg-white dark:bg-deepBlack-card w-full">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-deepBlack-sidebar border-b border-slate-200 dark:border-deepBlack-border text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Cookie Identifier</th>
                      <th className="py-2.5 px-3">Current Value</th>
                      <th className="py-2.5 px-3">Operational Purpose</th>
                      <th className="py-2.5 px-3">Size</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-deepBlack-border font-sans">
                    {cookieDetails && cookieDetails.length > 0 ? (
                      cookieDetails.map((cookie) => (
                        <tr key={cookie.name} className="hover:bg-slate-50/60 dark:hover:bg-deepBlack-hover transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5">
                              <Cookie className={`w-3.5 h-3.5 ${cookie.isDeenCookie ? 'text-primary' : 'text-slate-400'}`} />
                              <span className="font-mono font-bold text-slate-900 dark:text-white">{cookie.name}</span>
                            </div>
                            {cookie.isDeenCookie && (
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/40 mt-1 inline-block">
                                DEEN Managed
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5 max-w-xs">
                              <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-deepBlack-sidebar border border-transparent dark:border-deepBlack-border px-2 py-0.5 rounded truncate">
                                {cookie.value}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(cookie.value);
                                  onShowToast(`Copied value of "${cookie.name}".`);
                                }}
                                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 transition-colors"
                                aria-label={`Copy cookie value for ${cookie.name}`}
                                title="Copy cookie value"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 text-[11px] max-w-sm">
                            {cookie.description}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {cookie.sizeBytes} B
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => onDeleteCookieItem(cookie.name)}
                              className="px-2.5 py-1 rounded-lg bg-white dark:bg-deepBlack-sidebar hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:text-rose-700 border border-slate-200 dark:border-deepBlack-border hover:border-rose-200 dark:hover:border-rose-800/40 text-xs font-bold transition-all inline-flex items-center gap-1 active:scale-95 shadow-2xs"
                              title={`Delete cookie "${cookie.name}"`}
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-slate-600 dark:text-slate-400">
                          No active cookies found in this browser origin.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Cookie Action Toolbar */}
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  onClick={onClearAllCookies}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-deepBlack-sidebar hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 text-xs font-bold transition-all flex items-center gap-1.5 shadow-2xs active:scale-95"
                  title="Purge all DEEN application session and preference cookies"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All DEEN Cookies</span>
                </button>

                <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5" />
                  <span>Cookies use SameSite=Lax and are path-scoped to current origin</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SYSTEM ACTIVITY AUDIT LOG */}
          {activeStorageTab === 'audit' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-deepBlack-border overflow-x-auto min-w-0 bg-white dark:bg-deepBlack-card w-full">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-deepBlack-sidebar border-b border-slate-200 dark:border-deepBlack-border text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Timestamp</th>
                      <th className="py-2.5 px-3">Action Event</th>
                      <th className="py-2.5 px-3">Operational Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-deepBlack-border font-sans">
                    {auditLogs && auditLogs.length > 0 ? (
                      auditLogs.slice(0, 15).map((log, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-deepBlack-hover transition-colors">
                          <td className="py-2 px-3 text-[11px] text-slate-500 dark:text-slate-400 font-mono whitespace-nowrap">
                            {new Date(log.timestamp).toLocaleString()}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 dark:bg-deepBlack-sidebar text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-deepBlack-border">
                              {log.action}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-[11px] text-slate-600 dark:text-slate-400">
                            {log.details || '—'}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-xs text-slate-600 dark:text-slate-400">
                          No activity recorded in this session.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
  );
}
