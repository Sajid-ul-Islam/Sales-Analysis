'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  loadSavedThemeSettings,
  saveThemeSettings,
  BackgroundStyleId,
} from '@/lib/themeManager';

export interface DashboardUIActionsValue {
  setMobileMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsWeekComparisonOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setComparisonMode: React.Dispatch<React.SetStateAction<'week' | 'month'>>;
  setIsCopilotOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setCopilotInitialQuery: React.Dispatch<React.SetStateAction<string>>;
  handleOpenCopilot: (initialQuery?: string) => void;
  setIsCommandPaletteOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsNotificationCenterOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setNotificationCount: React.Dispatch<React.SetStateAction<number>>;
  handleToggleTheme: () => void;
  handleToggleSidebarCollapse: () => void;
}

export interface DashboardUIStateValue extends DashboardUIActionsValue {
  mobileMenuOpen: boolean;
  isWeekComparisonOpen: boolean;
  comparisonMode: 'week' | 'month';
  isCopilotOpen: boolean;
  copilotInitialQuery: string;
  isCommandPaletteOpen: boolean;
  isNotificationCenterOpen: boolean;
  notificationCount: number;
  isDarkMode: boolean;
  isSidebarCollapsed: boolean;
}

const DashboardUIContext = createContext<DashboardUIStateValue | undefined>(undefined);
const DashboardUIActionsContext = createContext<DashboardUIActionsValue | undefined>(undefined);

export function DashboardUIProvider({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isWeekComparisonOpen, setIsWeekComparisonOpen] = useState(false);
  const [comparisonMode, setComparisonMode] = useState<'week' | 'month'>('week');
  const [isCopilotOpen, setIsCopilotOpen] = useState(false);
  const [copilotInitialQuery, setCopilotInitialQuery] = useState<string>('');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  const handleOpenCopilot = useCallback((initialQuery?: string) => {
    if (initialQuery) {
      setCopilotInitialQuery(initialQuery);
    }
    setIsCopilotOpen(true);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedCollapsed = localStorage.getItem('deen_sidebar_collapsed');
      if (savedCollapsed !== null) {
        setIsSidebarCollapsed(savedCollapsed === 'true');
      }
    } catch {}

    const savedTheme = loadSavedThemeSettings();
    const isDark =
      document.documentElement.classList.contains('dark') ||
      document.body.classList.contains('dark-canvas') ||
      savedTheme.backgroundId === 'dark-canvas' ||
      Boolean(savedTheme.darkModeCanvas);
    setIsDarkMode(isDark);

    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ isDark?: boolean }>;
      if (ce.detail?.isDark !== undefined) {
        setIsDarkMode(ce.detail.isDark);
      }
    };
    window.addEventListener('deen-theme-changed', handler);
    return () => window.removeEventListener('deen-theme-changed', handler);
  }, []);

  const handleToggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('deen_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    const currentlyDark =
      typeof document !== 'undefined'
        ? document.documentElement.classList.contains('dark') ||
          document.body.classList.contains('dark-canvas')
        : isDarkMode;
    const nextMode = !currentlyDark;

    const applyThemeChange = () => {
      if (typeof window !== 'undefined') {
        const saved = loadSavedThemeSettings();
        const updated = {
          ...saved,
          backgroundId: (nextMode ? 'dark-canvas' : 'super-white') as BackgroundStyleId,
          darkModeCanvas: nextMode,
        };
        saveThemeSettings(updated);
        window.dispatchEvent(new CustomEvent('deen-theme-changed', { detail: { isDark: nextMode } }));
      }
      setIsDarkMode(nextMode);
    };

    const docWithTransition =
      typeof document !== 'undefined'
        ? (document as Document & { startViewTransition?: (cb: () => void) => void })
        : null;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (docWithTransition?.startViewTransition && !prefersReducedMotion) {
      docWithTransition.startViewTransition(applyThemeChange);
    } else {
      applyThemeChange();
    }
  }, [isDarkMode]);

  // Stable action references — consumers calling only setters never re-render on UI state changes
  const actionsValue = useMemo<DashboardUIActionsValue>(
    () => ({
      setMobileMenuOpen,
      setIsWeekComparisonOpen,
      setComparisonMode,
      setIsCopilotOpen,
      setCopilotInitialQuery,
      handleOpenCopilot,
      setIsCommandPaletteOpen,
      setIsNotificationCenterOpen,
      setNotificationCount,
      handleToggleTheme,
      handleToggleSidebarCollapse,
    }),
    [handleOpenCopilot, handleToggleTheme, handleToggleSidebarCollapse]
  );

  const stateValue = useMemo<DashboardUIStateValue>(
    () => ({
      ...actionsValue,
      mobileMenuOpen,
      isWeekComparisonOpen,
      comparisonMode,
      isCopilotOpen,
      copilotInitialQuery,
      isCommandPaletteOpen,
      isNotificationCenterOpen,
      notificationCount,
      isDarkMode,
      isSidebarCollapsed,
    }),
    [
      actionsValue,
      mobileMenuOpen,
      isWeekComparisonOpen,
      comparisonMode,
      isCopilotOpen,
      copilotInitialQuery,
      isCommandPaletteOpen,
      isNotificationCenterOpen,
      notificationCount,
      isDarkMode,
      isSidebarCollapsed,
    ]
  );

  return (
    <DashboardUIActionsContext.Provider value={actionsValue}>
      <DashboardUIContext.Provider value={stateValue}>{children}</DashboardUIContext.Provider>
    </DashboardUIActionsContext.Provider>
  );
}

export function useDashboardUI(): DashboardUIStateValue {
  const ctx = useContext(DashboardUIContext);
  if (!ctx) {
    throw new Error('useDashboardUI must be used within a DashboardUIProvider');
  }
  return ctx;
}

export function useDashboardUIActions(): DashboardUIActionsValue {
  const ctx = useContext(DashboardUIActionsContext);
  if (!ctx) {
    throw new Error('useDashboardUIActions must be used within a DashboardUIProvider');
  }
  return ctx;
}
