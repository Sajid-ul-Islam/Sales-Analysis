"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import type { SyncEvent } from '@/lib/sync/eventLog';

export interface UseRealtimeSyncOptions {
  enabled?: boolean;
  onEvent?: (event: SyncEvent) => void;
  maxStoredEvents?: number;
}

export interface UseRealtimeSyncReturn {
  isConnected: boolean;
  isReconnecting: boolean;
  events: SyncEvent[];
  pendingCount: number;
  lastEvent: SyncEvent | null;
  clearPending: () => void;
  reconnect: () => void;
}

export function useRealtimeSync(options: UseRealtimeSyncOptions = {}): UseRealtimeSyncReturn {
  const { enabled = true, onEvent, maxStoredEvents = 50 } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [events, setEvents] = useState<SyncEvent[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [lastEvent, setLastEvent] = useState<SyncEvent | null>(null);

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const lastEventIdRef = useRef<string | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const onEventRef = useRef(onEvent);

  const ingestEvent = useCallback(
    (parsed: SyncEvent) => {
      if (parsed.id) {
        if (seenIdsRef.current.has(parsed.id)) return;
        seenIdsRef.current.add(parsed.id);
        if (seenIdsRef.current.size > 500) {
          const oldest = seenIdsRef.current.values().next().value;
          if (oldest) seenIdsRef.current.delete(oldest);
        }
        lastEventIdRef.current = parsed.id;
      }

      setLastEvent(parsed);
      setPendingCount((prev) => prev + 1);
      setEvents((prev) => [parsed, ...prev].slice(0, maxStoredEvents));

      if (onEventRef.current) {
        onEventRef.current(parsed);
      }
    },
    [maxStoredEvents]
  );

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, []);

  const pollEventsOnce = useCallback(async () => {
    if (typeof window === 'undefined' || typeof document === 'undefined' || document.hidden) return;
    try {
      const url = new URL('/api/sync/events', window.location.origin);
      url.searchParams.set('limit', '50');
      if (lastEventIdRef.current) {
        url.searchParams.set('lastEventId', lastEventIdRef.current);
      }
      const res = await fetch(url.toString(), { credentials: 'include', cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { success?: boolean; events?: SyncEvent[] };
      if (data?.success && Array.isArray(data.events)) {
        setIsConnected(true);
        setIsReconnecting(false);
        for (const ev of data.events) {
          ingestEvent(ev);
        }
      }
    } catch {
      // Non-fatal network error during cursor poll
    }
  }, [ingestEvent]);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  const clearPending = useCallback(() => {
    setPendingCount(0);
  }, []);

  const connect = useCallback(() => {
    if (typeof window === 'undefined' || !enabled) return;

    // Clean up existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    const url = new URL('/api/sync/events/stream', window.location.origin);
    if (lastEventIdRef.current) {
      url.searchParams.set('lastEventId', lastEventIdRef.current);
    }

    const es = new EventSource(url.toString(), { withCredentials: true });
    eventSourceRef.current = es;

    es.onopen = () => {
      stopPolling();
      setIsConnected(true);
      setIsReconnecting(false);
      reconnectAttemptsRef.current = 0;
    };

    const handleMessage = (e: MessageEvent) => {
      if (!e.data || e.data.startsWith(':')) return;

      try {
        const parsed: SyncEvent = JSON.parse(e.data);
        ingestEvent(parsed);
      } catch {
        // Ignore non-JSON comments or keepalive
      }
    };

    // Listen to generic messages and specific event types
    es.onmessage = handleMessage;
    es.addEventListener('wc:order.updated', handleMessage);
    es.addEventListener('wc:order.created', handleMessage);
    es.addEventListener('wc:order.deleted', handleMessage);
    es.addEventListener('pathao:delivered', handleMessage);
    es.addEventListener('pathao:returned', handleMessage);
    es.addEventListener('pathao:in_transit', handleMessage);
    es.addEventListener('pathao:partial', handleMessage);

    es.onerror = () => {
      setIsConnected(false);
      es.close();
      eventSourceRef.current = null;

      // Exponential backoff: 1s, 2s, 4s... up to 30s; switch to serverless cursor polling after 2 drops
      const attempt = reconnectAttemptsRef.current;
      const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
      reconnectAttemptsRef.current += 1;

      if (reconnectAttemptsRef.current >= 2 && !pollIntervalRef.current) {
        void pollEventsOnce();
        pollIntervalRef.current = setInterval(() => {
          void pollEventsOnce();
        }, 15000);
      }

      setIsReconnecting(true);

      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }

      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, delay);
    };
  }, [enabled, ingestEvent, pollEventsOnce, stopPolling]);

  const reconnect = useCallback(() => {
    reconnectAttemptsRef.current = 0;
    connect();
  }, [connect]);

  useEffect(() => {
    if (!enabled) return;

    // Inactivity sleep: Only establish streaming connection when tab is active/visible
    if (typeof document !== 'undefined' && !document.hidden) {
      connect();
    }

    const handleVisibility = () => {
      if (typeof document === 'undefined') return;
      if (document.hidden) {
        // Sleep on background tab: disconnect to save Vercel serverless duration and bandwidth
        if (eventSourceRef.current) {
          eventSourceRef.current.close();
          eventSourceRef.current = null;
          setIsConnected(false);
        }
        stopPolling();
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
      } else {
        // Wake up on focus: reconnect and catch up on missed events
        reconnectAttemptsRef.current = 0;
        stopPolling();
        connect();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    return () => {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      stopPolling();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [enabled, connect, stopPolling]);

  return {
    isConnected,
    isReconnecting,
    events,
    pendingCount,
    lastEvent,
    clearPending,
    reconnect,
  };
}
