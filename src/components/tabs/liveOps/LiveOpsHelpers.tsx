"use client";

import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { parseOrderDateValue } from '@/lib/liveOpsProcessor';

export function formatOrderDateTime(val: unknown): string {
  const d = parseOrderDateValue(val);
  if (!d) return String(val || 'N/A').slice(0, 16);
  return (
    d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'Asia/Dhaka',
    }) +
    ' • ' +
    d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Dhaka',
    })
  );
}

export function SipInventoryBadge({
  inventory,
  branchCode,
  className = '',
}: {
  inventory?: string;
  branchCode?: string;
  className?: string;
}) {
  const inv = String(inventory || '').trim();
  const code = String(branchCode || '').toUpperCase();

  if (code === 'MIRPUR' || /mirpur/i.test(inv)) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 font-sans shadow-2xs ${className}`}
        title="SIP Inventory: Mirpur Outlet"
      >
        <span>🏬</span>
        <span>Mirpur Outlet</span>
      </span>
    );
  }
  if (code === 'CUMILLA' || /cumilla|comilla/i.test(inv)) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 font-sans shadow-2xs ${className}`}
        title="SIP Inventory: Cumilla Branch"
      >
        <span>🏬</span>
        <span>Cumilla Branch</span>
      </span>
    );
  }
  if (code === 'WARI' || /wari/i.test(inv)) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 border border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800 font-sans shadow-2xs ${className}`}
        title="SIP Inventory: Wari Branch"
      >
        <span>🏬</span>
        <span>Wari Branch</span>
      </span>
    );
  }
  if (code === 'SYLHET' || /sylhet/i.test(inv)) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800 font-sans shadow-2xs ${className}`}
        title="SIP Inventory: Sylhet Branch"
      >
        <span>🏬</span>
        <span>Sylhet Branch</span>
      </span>
    );
  }
  if (code === 'EXCHANGE' || /exchange/i.test(inv)) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-100 text-violet-800 border border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800 font-sans shadow-2xs ${className}`}
        title="Exchange Replacement"
      >
        <span>🔄</span>
        <span>Exchange</span>
      </span>
    );
  }
  // Default: Central Warehouse
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800 font-sans shadow-2xs ${className}`}
      title="SIP Inventory: Central Warehouse"
    >
      <span>🌐</span>
      <span>Central Warehouse</span>
    </span>
  );
}

export interface AutoSyncCountdownButtonProps {
  onManualSync: () => void;
  onAutoSync: () => void;
  isSyncing: boolean;
}

/**
 * Isolated, memoized leaf component for the 60-second background revalidation countdown.
 * By keeping countdown state inside this leaf component, the 1-second interval never
 * triggers a re-render of the parent LiveOpsTab or its virtualized data tables.
 */
export const AutoSyncCountdownButton = React.memo(function AutoSyncCountdownButton({
  onManualSync,
  onAutoSync,
  isSyncing,
}: AutoSyncCountdownButtonProps) {
  const [countdown, setCountdown] = useState(60);
  const onAutoSyncRef = useRef(onAutoSync);

  useEffect(() => {
    onAutoSyncRef.current = onAutoSync;
  }, [onAutoSync]);

  useEffect(() => {
    if (isSyncing) {
      setCountdown(60);
      return;
    }
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setCountdown((prev) => {
        if (prev <= 1) {
          setTimeout(() => {
            onAutoSyncRef.current();
          }, 0);
          return 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isSyncing]);

  return (
    <button
      type="button"
      onClick={onManualSync}
      disabled={isSyncing}
      className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs hover:bg-slate-800 dark:hover:bg-slate-100 active:scale-95 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
      title={`Next auto-sync in ${countdown}s`}
    >
      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
      <span>{isSyncing ? 'Syncing...' : 'Sync Now (WC + Pathao)'}</span>
      <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">({countdown}s)</span>
    </button>
  );
});
