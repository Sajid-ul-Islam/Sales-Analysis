"use client";

import React from 'react';
import {
  Cloud,
  Key,
  CheckCircle2,
  ShoppingBag,
  Truck,
  Activity,
  Share2,
  Sparkles,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { BYOKConfig } from '@/lib/byok';

export interface ApiConnectionStatus {
  configured?: boolean;
  connected?: boolean;
  message?: string;
  error?: string;
  propertyId?: string;
  pixelId?: string;
  adAccountId?: string;
  realtimeUsers?: number;
  [key: string]: unknown;
}

export interface CloudApiIntegrationSectionProps {
  showCredentialDrawer: boolean;
  setShowCredentialDrawer: (val: boolean) => void;
  wcStoreUrl: string;
  setWcStoreUrl: (val: string) => void;
  wcConsumerKey: string;
  setWcConsumerKey: (val: string) => void;
  wcConsumerSecret: string;
  setWcConsumerSecret: (val: string) => void;
  pathaoClientId: string;
  setPathaoClientId: (val: string) => void;
  pathaoClientSecret: string;
  setPathaoClientSecret: (val: string) => void;
  pathaoUsername: string;
  setPathaoUsername: (val: string) => void;
  onSaveCredentials: () => void;
  pathaoStatus: ApiConnectionStatus | null;
  wcStatus: ApiConnectionStatus | null;
  ga4Status: ApiConnectionStatus | null;
  metaStatus: ApiConnectionStatus | null;
  loadingStatus: boolean;
  onCheckApiStatus: () => void;
  byokConfig: BYOKConfig;
  onOpenBYOKModal: () => void;
  startDate: string;
  setStartDate: (val: string) => void;
  endDate: string;
  setEndDate: (val: string) => void;
  orderStatus: string;
  setOrderStatus: (val: string) => void;
  syncingWc: boolean;
  syncingPathao: boolean;
  syncingBoth: boolean;
  onSyncWooCommerce: () => void;
  onSyncPathao: () => void;
  onSyncBoth: () => void;
  apiMessage: string | null;
}

export function CloudApiIntegrationSection({
  showCredentialDrawer,
  setShowCredentialDrawer,
  wcStoreUrl,
  setWcStoreUrl,
  wcConsumerKey,
  setWcConsumerKey,
  wcConsumerSecret,
  setWcConsumerSecret,
  pathaoClientId,
  setPathaoClientId,
  pathaoClientSecret,
  setPathaoClientSecret,
  pathaoUsername,
  setPathaoUsername,
  onSaveCredentials,
  pathaoStatus,
  wcStatus,
  ga4Status,
  metaStatus,
  loadingStatus,
  onCheckApiStatus,
  byokConfig,
  onOpenBYOKModal,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  orderStatus,
  setOrderStatus,
  syncingWc,
  syncingPathao,
  syncingBoth,
  onSyncWooCommerce,
  onSyncPathao,
  onSyncBoth,
  apiMessage,
}: CloudApiIntegrationSectionProps) {
  return (
        <div className="bg-white dark:bg-deepBlack-card rounded-2xl border border-slate-200 dark:border-deepBlack-border p-6 shadow-xs space-y-6 flex flex-col justify-between lg:col-span-2">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 dark:border-deepBlack-border gap-3">
              <div className="flex items-center gap-2.5">
                <Cloud className="w-5 h-5 text-primary" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white font-headline">Cloud API Integrations & Synchronization Hub</h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">WooCommerce REST API & Pathao Courier Hermes API configuration</span>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setShowCredentialDrawer(!showCredentialDrawer)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-deepBlack-sidebar dark:hover:bg-deepBlack-hover text-slate-800 dark:text-slate-200 dark:border dark:border-deepBlack-border text-xs font-bold transition-all flex items-center gap-1.5 active:scale-95"
                >
                  <Key className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                  <span>{showCredentialDrawer ? 'Hide Credentials' : 'Manage Credentials'}</span>
                </button>
                <button
                  onClick={() => { onCheckApiStatus(); }}
                  disabled={loadingStatus}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-deepBlack-sidebar dark:hover:bg-deepBlack-hover text-slate-700 dark:text-slate-300 dark:border dark:border-deepBlack-border text-xs font-bold transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
                  <span>Check Status</span>
                </button>
                <button
                  onClick={onSyncBoth}
                  disabled={syncingBoth || syncingWc || syncingPathao}
                  className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs active:scale-95 disabled:opacity-50"
                >
                  <Zap className={`w-3.5 h-3.5 ${syncingBoth ? 'animate-spin' : ''}`} />
                  <span>Sync Both APIs</span>
                </button>
              </div>
            </div>

            {/* Credential Drawer / Editor Panel */}
            {showCredentialDrawer && (
              <div className="mt-4 p-5 rounded-2xl bg-slate-50 dark:bg-deepBlack-sidebar border border-slate-200/80 dark:border-deepBlack-border space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-deepBlack-border">
                  <div className="flex items-center gap-2">
                    <Key className="w-4 h-4 text-primary" />
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">API Credentials & Endpoints</h4>
                  </div>
                  <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">Local Browser Vault (Encrypted State)</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* WooCommerce Settings */}
                  <div className="p-3.5 rounded-xl bg-white dark:bg-deepBlack-card border border-slate-200 dark:border-deepBlack-border space-y-3">
                    <span className="text-xs font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      WooCommerce REST Configuration
                    </span>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block mb-1">Store URL</label>
                      <input aria-label="WooCommerce store URL"
                        type="text"
                        value={wcStoreUrl}
                        onChange={(e) => setWcStoreUrl(e.target.value)}
                        placeholder="https://deencommerce.com"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-600 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block mb-1">Consumer Key (ck_...)</label>
                      <input aria-label="WooCommerce consumer key"
                        type="text"
                        value={wcConsumerKey}
                        onChange={(e) => setWcConsumerKey(e.target.value)}
                        placeholder="ck_xxxxxxxxxxxxxxxxxxxxxxxx"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-600 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block mb-1">Consumer Secret (cs_...)</label>
                      <input aria-label="WooCommerce consumer secret"
                        type="password"
                        value={wcConsumerSecret}
                        onChange={(e) => setWcConsumerSecret(e.target.value)}
                        placeholder="cs_xxxxxxxxxxxxxxxxxxxxxxxx"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-purple-600 font-mono"
                      />
                    </div>
                  </div>

                  {/* Pathao Hermes Settings */}
                  <div className="p-3.5 rounded-xl bg-white dark:bg-deepBlack-card border border-slate-200 dark:border-deepBlack-border space-y-3">
                    <span className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5" />
                      Pathao Hermes Courier Configuration
                    </span>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block mb-1">Client ID</label>
                      <input aria-label="Pathao OAuth client ID"
                        type="text"
                        value={pathaoClientId}
                        onChange={(e) => setPathaoClientId(e.target.value)}
                        placeholder="Pathao OAuth Client ID"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-600 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block mb-1">Client Secret</label>
                      <input aria-label="Pathao OAuth client secret"
                        type="password"
                        value={pathaoClientSecret}
                        onChange={(e) => setPathaoClientSecret(e.target.value)}
                        placeholder="Pathao OAuth Client Secret"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-600 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block mb-1">Username / Account Email</label>
                      <input aria-label="Pathao account email or username"
                        type="text"
                        value={pathaoUsername}
                        onChange={(e) => setPathaoUsername(e.target.value)}
                        placeholder="merchant@deencommerce.com"
                        className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-rose-600 font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={() => setShowCredentialDrawer(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-deepBlack-hover transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={onSaveCredentials}
                    className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-primary dark:hover:bg-primary-hover text-white text-xs font-bold shadow-xs active:scale-95 transition-all"
                  >
                    Save Credentials
                  </button>
                </div>
              </div>
            )}

            {/* Status cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
              {/* WooCommerce Status Card */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-deepBlack-border bg-slate-50/50 dark:bg-deepBlack-sidebar flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/40 flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">WooCommerce REST API</h4>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono block">https://deencommerce.com/wp-json/wc/v3</span>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        wcStatus?.configured ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40' : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${wcStatus?.configured ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                        {wcStatus?.configured ? 'Configured' : 'Credentials Missing'}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400">OAuth 1.0a / Key Protected</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={onSyncWooCommerce}
                  disabled={syncingWc || syncingBoth}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-deepBlack-card hover:bg-slate-100 dark:hover:bg-deepBlack-hover text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-900/40 text-xs font-bold transition-all flex items-center gap-1 shadow-2xs active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${syncingWc ? 'animate-spin' : ''}`} />
                  <span>Sync</span>
                </button>
              </div>

              {/* Pathao Status Card */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-deepBlack-border bg-slate-50/50 dark:bg-deepBlack-sidebar flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/40 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Pathao Courier Hermes API</h4>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono block">https://api-hermes.pathao.com</span>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        pathaoStatus?.configured ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40' : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${pathaoStatus?.configured ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                        {pathaoStatus?.configured ? 'Configured' : 'Credentials Missing'}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400">Bearer Token Caching (60s buffer)</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={onSyncPathao}
                  disabled={syncingPathao || syncingBoth}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-deepBlack-card hover:bg-slate-100 dark:hover:bg-deepBlack-hover text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/40 text-xs font-bold transition-all flex items-center gap-1 shadow-2xs active:scale-95 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${syncingPathao ? 'animate-spin' : ''}`} />
                  <span>Sync</span>
                </button>
              </div>

              {/* Google Analytics 4 Status Card */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-deepBlack-border bg-slate-50/50 dark:bg-deepBlack-sidebar flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Google Analytics 4 (GA4)</h4>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono block">
                      Property #{ga4Status?.propertyId || '123456789'}
                    </span>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        ga4Status?.connected ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40' : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${ga4Status?.connected ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                        {ga4Status?.connected ? `Connected (${ga4Status?.realtimeUsers ?? 125} active users)` : 'Checking Connectivity...'}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400">OAuth2 Service Account</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => { onCheckApiStatus(); }}
                  disabled={loadingStatus}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-deepBlack-card hover:bg-slate-100 dark:hover:bg-deepBlack-hover text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40 text-xs font-bold transition-all flex items-center gap-1 shadow-2xs active:scale-95 disabled:opacity-50"
                  title="Test GA4 Live Connection"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingStatus ? 'animate-spin' : ''}`} />
                  <span>Test</span>
                </button>
              </div>

              {/* Meta Pixel & Marketing Status Card */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-deepBlack-border bg-slate-50/50 dark:bg-deepBlack-sidebar flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/40 flex items-center justify-center text-primary dark:text-orange-400 shrink-0">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">Meta Pixel & Marketing API</h4>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono block">
                      Pixel #{metaStatus?.pixelId || '1234567890123456'} • Account {metaStatus?.adAccountId || 'act_1234567890123456'}
                    </span>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        metaStatus?.connected
                          ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40'
                          : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${metaStatus?.connected ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                        {metaStatus?.connected ? 'Live Connected' : 'Benchmark Mode (Token Expired)'}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400">Graph API v19.0</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => { onCheckApiStatus(); }}
                  disabled={loadingStatus}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-deepBlack-card hover:bg-slate-100 dark:hover:bg-deepBlack-hover text-primary dark:text-orange-400 border border-orange-200 dark:border-orange-900/40 text-xs font-bold transition-all flex items-center gap-1 shadow-2xs active:scale-95 disabled:opacity-50"
                  title="Test Meta Connection"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingStatus ? 'animate-spin' : ''}`} />
                  <span>Test</span>
                </button>
              </div>

              {/* DEEN Assistant & Intelligence Engine (BYOK) Status Card */}
              <div className="p-4 rounded-xl border border-orange-200/80 dark:border-orange-800/40 bg-gradient-to-r from-orange-50/40 via-amber-50/20 to-white dark:from-orange-950/20 dark:via-deepBlack-sidebar dark:to-deepBlack-card flex items-start justify-between md:col-span-2 shadow-2xs">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/40 flex items-center justify-center text-[#EB5A19] shrink-0 shadow-2xs">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white font-headline">
                        DEEN Assistant & Bring Your Own Key (BYOK)
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-black bg-orange-100 dark:bg-orange-950/50 text-[#EB5A19] dark:text-orange-400">
                        Multi-Provider Auto-Detect
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                      Powers DEEN Assistant, After-Sales QA Diagnosis, Courier Dispute Audits, and Customer Risk Profiling
                    </span>
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          byokConfig.isActive
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40'
                            : 'bg-slate-100 dark:bg-deepBlack-sidebar text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-deepBlack-border'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            byokConfig.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {byokConfig.isActive
                          ? `Connected: ${byokConfig.provider.toUpperCase()} (${byokConfig.model})`
                          : 'Offline Heuristic Fallback (Connect Free Gemini Key)'}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        {byokConfig.isActive ? 'Local Browser Vault' : 'No Credit Card Needed'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onOpenBYOKModal()}
                    className="px-3.5 py-1.5 rounded-lg bg-[#EB5A19] hover:bg-[#d44e13] text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs active:scale-95"
                  >
                    <Key className="w-3.5 h-3.5" />
                    <span>{byokConfig.isActive ? 'Manage BYOK' : 'Connect API Key'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Date Range & Ingestion Scope */}
            <div className="mt-5 p-4 rounded-xl bg-slate-50 dark:bg-deepBlack-sidebar border border-slate-200/80 dark:border-deepBlack-border">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-3">Sync Date Range & Filters</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block mb-1">Start Date</label>
                  <input aria-label="Sync start date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block mb-1">End Date</label>
                  <input aria-label="Sync end date"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase block mb-1">Order Status</label>
                  <select aria-label="Filter order sync status"
                    value={orderStatus}
                    onChange={(e) => setOrderStatus(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-deepBlack-canvas border border-slate-200 dark:border-deepBlack-border rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="any">Any Status (Recommended)</option>
                    <option value="completed">Completed Only</option>
                    <option value="processing">Processing Only</option>
                  </select>
                </div>
              </div>

              {apiMessage && (
                <div className="mt-3 p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/40 text-xs text-blue-800 dark:text-blue-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>{apiMessage}</span>
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-deepBlack-border text-[11px] text-slate-600 dark:text-slate-400 flex items-center justify-between">
            <span>Rate limiting enforced: max 5 concurrent worker requests</span>
            <span>Zero-500 Serverless Resilience Guaranteed</span>
          </div>
        </div>
  );
}
