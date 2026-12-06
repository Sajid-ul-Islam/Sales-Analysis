"use client";

import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  ListOrdered,
  RotateCcw,
  Truck,
  Store,
  Boxes,
  Layers,
  X,
  User,
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  LogOut,
  GitCompareArrows,
  GripVertical,
} from 'lucide-react';

import { DeenLogo, DeenLogoMark } from './DeenLogo';
import { useAuth } from '@/context/AuthContext';
import { tabIdToSlugPath } from '@/lib/viewRoutes';

export interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  returnCount: number;
  mismatchCount?: number;
  exchangeCount?: number;
  pendingEventsCount?: number;
  activeSourceMode?: 'UPLOAD' | 'API';
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  width?: number;
  onWidthChange?: (width: number) => void;
}

interface NavItemConfig {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  countBadge?: number;
  highlight?: boolean;
}

interface NavGroupConfig {
  title: string;
  items: NavItemConfig[];
}

const DEFAULT_SIDEBAR_WIDTH = 256;
const MIN_SIDEBAR_WIDTH = 200;
const MAX_SIDEBAR_WIDTH = 460;
const COLLAPSE_THRESHOLD = 140;
const STORAGE_KEY_WIDTH = 'deen_sidebar_width';

export function Sidebar({
  activeTab,
  setActiveTab,
  returnCount,
  mismatchCount = 0,
  exchangeCount = 0,
  pendingEventsCount = 0,
  activeSourceMode: _activeSourceMode = 'UPLOAD',
  mobileOpen = false,
  onCloseMobile,
  isCollapsed: propIsCollapsed,
  onToggleCollapse: propOnToggleCollapse,
  width: propWidth,
  onWidthChange: propOnWidthChange,
}: SidebarProps) {
  // Internal collapse state with localStorage persistence
  const { user, logout } = useAuth();
  const [internalCollapsed, setInternalCollapsed] = useState<boolean>(false);

  // Draggable sidebar width state
  const [internalWidth, setInternalWidth] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_WIDTH);
        if (saved !== null) {
          const parsed = Number(saved);
          if (!isNaN(parsed) && parsed >= MIN_SIDEBAR_WIDTH && parsed <= MAX_SIDEBAR_WIDTH) {
            return parsed;
          }
        }
      } catch {}
    }
    return DEFAULT_SIDEBAR_WIDTH;
  });

  const sidebarWidth = propWidth !== undefined ? propWidth : internalWidth;

  const updateWidth = React.useCallback((newWidth: number) => {
    if (propOnWidthChange) {
      propOnWidthChange(newWidth);
    } else {
      setInternalWidth(newWidth);
      try {
        localStorage.setItem(STORAGE_KEY_WIDTH, String(newWidth));
      } catch {}
    }
  }, [propOnWidthChange]);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragStartXRef = React.useRef<number>(0);
  const dragStartWidthRef = React.useRef<number>(DEFAULT_SIDEBAR_WIDTH);
  const wasCollapsedOnDragStart = React.useRef<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('deen_sidebar_collapsed');
        if (saved !== null) {
          setInternalCollapsed(saved === 'true');
        }
      } catch {}
    }
  }, []);

  const isCollapsed = propIsCollapsed !== undefined ? propIsCollapsed : internalCollapsed;

  const handleToggleCollapse = React.useCallback(() => {
    if (propOnToggleCollapse) {
      propOnToggleCollapse();
    } else {
      setInternalCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem('deen_sidebar_collapsed', String(next));
        } catch {}
        return next;
      });
    }
  }, [propOnToggleCollapse]);

  // Global keyboard shortcut: ⌘B or Ctrl+B toggles sidebar collapse
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'b' || e.key === 'B')) {
        e.preventDefault();
        handleToggleCollapse();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleToggleCollapse]);

  // Draggable sidebar handlers
  const handleStartDrag = React.useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    dragStartXRef.current = clientX;
    wasCollapsedOnDragStart.current = isCollapsed;
    dragStartWidthRef.current = isCollapsed ? 64 : sidebarWidth;
    setIsDragging(true);
  }, [isCollapsed, sidebarWidth]);

  const handleResetWidth = React.useCallback(() => {
    updateWidth(DEFAULT_SIDEBAR_WIDTH);
  }, [updateWidth]);

  const handleResizerKeyDown = React.useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (isCollapsed) {
        handleToggleCollapse();
      } else {
        updateWidth(Math.min(MAX_SIDEBAR_WIDTH, sidebarWidth + 16));
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (!isCollapsed) {
        if (sidebarWidth - 16 < COLLAPSE_THRESHOLD) {
          handleToggleCollapse();
        } else {
          updateWidth(Math.max(MIN_SIDEBAR_WIDTH, sidebarWidth - 16));
        }
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleResetWidth();
    }
  }, [isCollapsed, handleToggleCollapse, updateWidth, sidebarWidth, handleResetWidth]);

  useEffect(() => {
    if (!isDragging) return;

    const onMove = (clientX: number) => {
      const deltaX = clientX - dragStartXRef.current;
      const targetWidth = dragStartWidthRef.current + deltaX;

      if (wasCollapsedOnDragStart.current) {
        if (targetWidth > COLLAPSE_THRESHOLD) {
          if (isCollapsed) {
            handleToggleCollapse();
          }
          wasCollapsedOnDragStart.current = false;
          dragStartWidthRef.current = MIN_SIDEBAR_WIDTH;
          dragStartXRef.current = clientX;
          updateWidth(MIN_SIDEBAR_WIDTH);
        }
      } else {
        if (targetWidth < COLLAPSE_THRESHOLD) {
          if (!isCollapsed) {
            handleToggleCollapse();
          }
        } else {
          if (isCollapsed) {
            handleToggleCollapse();
          }
          const clamped = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, targetWidth));
          updateWidth(clamped);
        }
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      onMove(e.clientX);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        onMove(e.touches[0].clientX);
      }
    };

    const handleEndDrag = () => {
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleEndDrag);
    window.addEventListener('touchmove', handleTouchMove);
    window.addEventListener('touchend', handleEndDrag);

    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEndDrag);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEndDrag);
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
    };
  }, [isDragging, isCollapsed, handleToggleCollapse, sidebarWidth, updateWidth]);

  // Floating tooltip state for tablet icon rail
  const [activeTooltip, setActiveTooltip] = useState<{
    label: string;
    count?: number;
    top: number;
  } | null>(null);

  // Helper to determine active state across consolidated and legacy tabs
  const isNavActive = (itemId: string): boolean => {
    if (activeTab === itemId) return true;
    if (itemId === 'tabItemReturns') {
      return activeTab === 'tabItemReturns' || activeTab === 'tabExchanges' || activeTab === 'tabAfterSales';
    }
    if (itemId === 'tabOutlets') {
      return activeTab === 'tabOutlets' || activeTab === 'tabOutletDispatch' || activeTab === 'tabOutletSales';
    }
    if (itemId === 'tabChannelComparison') {
      return activeTab === 'tabChannelComparison';
    }
    if (itemId === 'tabProductAnalysis') {
      return activeTab === 'tabProductAnalysis' || activeTab === 'tabSku';
    }
    if (itemId === 'tabCampaigns') {
      return activeTab === 'tabCampaigns' || activeTab === 'tabMarketingAnalytics';
    }
    if (itemId === 'tabStatus') {
      return activeTab === 'tabStatus' || activeTab === 'tabUnitEconomics';
    }
    if (itemId === 'tabInventory') {
      return activeTab === 'tabInventory';
    }
    return false;
  };

  // Grouped Navigation Structure - Streamlined Core Operations
  const navGroups: NavGroupConfig[] = [
    {
      title: 'Core Operations',
      items: [
        { id: 'tabExecutive', label: 'Executive Overview', icon: LayoutDashboard },
        { id: 'tabLiveOps', label: 'Live Orders Terminal', icon: Activity, highlight: true, countBadge: pendingEventsCount },
        { id: 'tabOrders', label: 'Orders Ledger', icon: ListOrdered },
        { id: 'tabItemReturns', label: 'Returns & Exchanges', icon: RotateCcw, countBadge: (returnCount + exchangeCount), highlight: true },
        { id: 'tabCourierMismatch', label: 'Courier Audit', icon: Truck, countBadge: mismatchCount, highlight: true },
      ]
    },
    {
      title: 'Commercial & Retail',
      items: [
        { id: 'tabOutlets', label: 'Retail Outlets', icon: Store, highlight: true },
        { id: 'tabChannelComparison', label: 'Channel Comparison', icon: GitCompareArrows, highlight: true },
        { id: 'tabProductAnalysis', label: 'Product & SKU Analytics', icon: Layers, highlight: true },
        { id: 'tabInventory', label: 'Stock & Inventory', icon: Boxes, highlight: true },
        { id: 'tabCampaigns', label: 'Campaign & Ad Strategy', icon: Sparkles, highlight: true },
      ]
    }
  ];

  const handleItemClick = (id: string) => {
    setActiveTab(id);
    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  const handleItemNavigate = (id: string, e?: React.MouseEvent) => {
    if (e && (e.ctrlKey || e.metaKey || e.button === 1)) {
      e.preventDefault();
      if (typeof window !== 'undefined') {
        window.open(tabIdToSlugPath(id), '_blank', 'noopener,noreferrer');
      }
      return;
    }
    handleItemClick(id);
  };

  // Close mobile drawer on Escape key press
  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onCloseMobile) {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen, onCloseMobile]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [mobileOpen]);

  // Tooltip trigger helper for tablet rail
  const showTooltip = (label: string, count: number | undefined, target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    setActiveTooltip({
      label,
      count,
      top: rect.top + rect.height / 2
    });
  };

  const hideTooltip = () => {
    setActiveTooltip(null);
  };

  return (
    <>
      {/* ========================================================================= */}
      {/* 1. TABLET ICON RAIL: md:flex lg:hidden (Width: 64px / w-16)               */}
      {/* Maximizes screen real estate for wide data tables on 768px-1024px screens  */}
      {/* ========================================================================= */}
      <aside
        className={`${isCollapsed ? 'hidden md:flex w-16' : 'hidden md:flex lg:hidden w-16'} border-r border-slate-200 dark:border-[#1F1F1F] bg-white dark:bg-[#050505] flex-col justify-between shrink-0 h-screen sticky top-0 z-30 select-none shadow-2xs relative transition-all duration-200`}
        aria-label="Tablet navigation rail"
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Mark Header with Expand Button */}
          <div className="h-20 flex flex-col items-center justify-center border-b border-slate-100 dark:border-[#1F1F1F] shrink-0 gap-1 py-1.5">
            <button
              type="button"
              className="relative group cursor-pointer p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all focus:outline-none focus:ring-2 focus:ring-primary/40"
              onClick={() => handleItemClick('tabExecutive')}
              title="DEEN Commerce - Executive Overview"
              aria-label="DEEN Commerce Executive Overview"
            >
              <DeenLogoMark className="w-6 h-6 rounded-xl shadow-xs" />
              <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-black animate-pulse" />
            </button>
            <button
              type="button"
              onClick={handleToggleCollapse}
              className="min-w-[36px] min-h-[28px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
              title="Expand sidebar (⌘B)"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Icon List with Floating Tooltips */}
          <nav aria-label="Primary navigation" className="flex-1 px-2 py-2.5 space-y-1 overflow-y-auto overflow-x-hidden">
            {navGroups.map((group, groupIdx) => (
              <React.Fragment key={group.title}>
                {groupIdx > 0 && (
                  <div className="my-1.5 mx-1 border-t border-slate-100 dark:border-slate-800" />
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = isNavActive(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => handleItemNavigate(item.id, e)}
                      onAuxClick={(e) => {
                        if (e.button === 1) handleItemNavigate(item.id, e);
                      }}
                      onMouseEnter={(e) => showTooltip(item.label, item.countBadge, e.currentTarget)}
                      onMouseLeave={hideTooltip}
                      onFocus={(e) => showTooltip(item.label, item.countBadge, e.currentTarget)}
                      onBlur={hideTooltip}
                      aria-label={item.label}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full min-h-[44px] h-11 rounded-xl flex items-center justify-center relative transition-all group focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                        isActive
                          ? 'bg-orange-50 text-primary font-bold shadow-2xs dark:bg-orange-950/40 dark:text-orange-400'
                          : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {/* Active indicator bar */}
                      {isActive && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary rounded-r-full" />
                      )}

                      <Icon
                        className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-110 ${
                          isActive
                            ? 'text-primary dark:text-orange-400'
                            : item.highlight
                            ? 'text-amber-500/90 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white'
                        }`}
                      />

                      {/* Count badge pill */}
                      {item.countBadge !== undefined && item.countBadge > 0 && (
                        <span className="absolute -top-1 -right-1 text-[11px] font-bold px-1.5 py-0.5 rounded-full min-w-[16px] text-center shadow-xs bg-rose-500 text-white leading-tight flex items-center justify-center">
                          {item.countBadge > 99 ? '99+' : item.countBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </React.Fragment>
            ))}
          </nav>
        </div>

        {/* Tablet Rail Bottom Profile / Settings */}
        <div className="p-2 border-t border-slate-200 dark:border-[#1F1F1F] shrink-0 flex items-center justify-center">
          <button
            type="button"
            onClick={() => handleItemClick('tabSettings')}
            onMouseEnter={(e) => showTooltip('Settings & Themes (Admin)', undefined, e.currentTarget)}
            onMouseLeave={hideTooltip}
            onFocus={(e) => showTooltip('Settings & Themes (Admin)', undefined, e.currentTarget)}
            onBlur={hideTooltip}
            aria-label="Settings and Themes"
            className="w-11 h-11 min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#161616] relative group transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            <div className="relative w-8 h-8 rounded-full bg-slate-100 dark:bg-[#141414] border border-slate-200 dark:border-[#262626] flex items-center justify-center text-slate-700 dark:text-slate-200 font-bold text-xs shrink-0 group-hover:border-primary/50 group-hover:text-primary transition-all">
              <User className="w-4 h-4" />
              <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-1.5 ring-white dark:ring-black" />
            </div>
          </button>
        </div>

        {/* Floating Tooltip Portal Tethered to Screen Coordinates */}
        {activeTooltip && (
          <div
            role="tooltip"
            className="fixed z-50 px-2.5 py-1.5 bg-slate-900 dark:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-xl pointer-events-none flex items-center gap-1.5 border border-slate-700/60 transition-all duration-150 animate-in fade-in-0 zoom-in-95"
            style={{
              left: '4.5rem', // 72px (rail is 64px, + 8px gap)
              top: `${activeTooltip.top}px`,
              transform: 'translateY(-50%)'
            }}
          >
            <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-slate-900 dark:border-r-slate-800" />
            <span>{activeTooltip.label}</span>
            {activeTooltip.count !== undefined && activeTooltip.count > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500 text-white">
                {activeTooltip.count}
              </span>
            )}
          </div>
        )}

        {/* Draggable Expand Handle on Collapsed Rail */}
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-valuenow={64}
          aria-valuemin={64}
          aria-valuemax={MAX_SIDEBAR_WIDTH}
          aria-label="Drag right to expand sidebar"
          title="Drag right to expand sidebar"
          onMouseDown={handleStartDrag}
          onTouchStart={handleStartDrag}
          onDoubleClick={handleToggleCollapse}
          onKeyDown={handleResizerKeyDown}
          className={`hidden md:flex absolute top-0 -right-1.5 w-3 h-full cursor-col-resize z-40 select-none group/resizer items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            isDragging ? 'cursor-col-resize' : ''
          }`}
        >
          <div
            className={`w-[2px] h-full transition-colors duration-150 ${
              isDragging
                ? 'bg-primary'
                : 'bg-transparent group-hover/resizer:bg-primary/70 dark:group-hover/resizer:bg-primary/80'
            }`}
          />
          <div
            className={`absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 w-3.5 h-8 rounded-full bg-white dark:bg-[#1A1A1A] border border-slate-300 dark:border-[#333] shadow-xs flex items-center justify-center transition-all duration-150 pointer-events-none ${
              isDragging
                ? 'opacity-100 scale-105 border-primary ring-2 ring-primary/20'
                : 'opacity-0 group-hover/resizer:opacity-100'
            }`}
          >
            <GripVertical className="w-3 h-3 text-slate-400 group-hover/resizer:text-primary shrink-0" />
          </div>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* 2. DESKTOP PERSISTENT SIDEBAR: lg:flex (Width: 256px / w-64)              */}
      {/* Full-featured desktop navigation with brand header and workspace status   */}
      {/* ========================================================================= */}
      <aside
        style={{
          width: !isCollapsed ? `${sidebarWidth}px` : undefined,
          transition: isDragging ? 'none' : undefined,
        }}
        className={`${isCollapsed ? 'hidden' : 'hidden lg:flex w-64'} border-r border-slate-200 dark:border-[#1F1F1F] bg-white dark:bg-[#050505] flex-col justify-between shrink-0 h-screen sticky top-0 z-30 select-none shadow-2xs relative ${
          isDragging ? '' : 'transition-all duration-200'
        }`}
        aria-label="Desktop sidebar navigation"
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand Header */}
          <div className="h-16 px-4 border-b border-slate-100 dark:border-[#1F1F1F] flex items-center justify-between shrink-0">
            <DeenLogo size="md" />
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
              <button
                type="button"
                onClick={handleToggleCollapse}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                title="Collapse sidebar (⌘B)"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Grouped Navigation Links (WCAG AA >=44px) */}
          <nav aria-label="Primary navigation" className="flex-1 px-3 py-1 space-y-3 overflow-y-auto">
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <div className="px-2.5 pt-1 text-[11px] font-bold text-slate-600 dark:text-slate-400 tracking-wider uppercase font-headline">
                  {group.title}
                </div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = isNavActive(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => handleItemNavigate(item.id, e)}
                      onAuxClick={(e) => {
                        if (e.button === 1) handleItemNavigate(item.id, e);
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all text-left group relative focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                        isActive
                          ? 'bg-orange-50 text-primary font-bold shadow-2xs dark:bg-orange-950/40 dark:text-orange-400'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      {/* Active indicator bar */}
                      {isActive && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-full" />
                      )}

                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            isActive
                              ? 'text-primary dark:text-orange-400'
                              : item.highlight
                              ? 'text-amber-500 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>

                      {item.countBadge !== undefined && item.countBadge > 0 && (
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          isActive
                            ? 'bg-primary text-white'
                            : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                        }`}>
                          {item.countBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Desktop Account & Settings Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-[#1F1F1F] shrink-0">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-50 dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#1F1F1F]">
            <button
              type="button"
              onClick={() => handleItemClick('tabSettings')}
              className="flex-1 min-h-[38px] flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-slate-200/50 dark:hover:bg-[#161616] cursor-pointer transition-colors group text-left focus:outline-none focus:ring-2 focus:ring-primary/40 min-w-0"
              title="Open System Settings & Custom Themes"
            >
              <div className="relative w-8 h-8 rounded-full bg-slate-200 dark:bg-[#141414] border border-slate-300 dark:border-[#262626] flex items-center justify-center text-slate-700 dark:text-slate-200 font-bold text-xs shrink-0 group-hover:border-primary/50 group-hover:text-primary transition-all">
                <User className="w-4 h-4" />
                <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-black" />
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-primary transition-colors">
                  {user?.displayName || 'Operations Admin'}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                  {user?.displayName === 'Sajid Islam' || user?.displayName?.includes('Director') ? '👑 Executive Director' : (user?.role === 'admin' ) ? '👑 Operations Admin' : user?.outletName ? `🏬 ${user.outletName}` : 'Operations Staff'}
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 active:scale-95 transition-all cursor-pointer shrink-0"
              title="Log Out of System"
              aria-label="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Draggable Expandable Resizer Handle */}
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-valuenow={sidebarWidth}
          aria-valuemin={MIN_SIDEBAR_WIDTH}
          aria-valuemax={MAX_SIDEBAR_WIDTH}
          aria-label="Drag to resize sidebar width"
          title="Drag to resize sidebar • Double-click to reset (256px)"
          onMouseDown={handleStartDrag}
          onTouchStart={handleStartDrag}
          onDoubleClick={handleResetWidth}
          onKeyDown={handleResizerKeyDown}
          className={`hidden lg:flex absolute top-0 -right-1.5 w-3 h-full cursor-col-resize z-40 select-none group/resizer items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            isDragging ? 'cursor-col-resize' : ''
          }`}
        >
          {/* Subtle vertical indicator line */}
          <div
            className={`w-[2px] h-full transition-colors duration-150 ${
              isDragging
                ? 'bg-primary'
                : 'bg-transparent group-hover/resizer:bg-primary/70 dark:group-hover/resizer:bg-primary/80'
            }`}
          />

          {/* Floating grip pill handle on hover or drag */}
          <div
            className={`absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 w-3.5 h-8 rounded-full bg-white dark:bg-[#1A1A1A] border border-slate-300 dark:border-[#333] shadow-xs flex items-center justify-center transition-all duration-150 pointer-events-none ${
              isDragging
                ? 'opacity-100 scale-105 border-primary ring-2 ring-primary/20'
                : 'opacity-0 group-hover/resizer:opacity-100'
            }`}
          >
            <GripVertical className="w-3 h-3 text-slate-400 group-hover/resizer:text-primary shrink-0" />
          </div>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* 3. MOBILE SLIDE-OVER DRAWER: md:hidden (Triggered via mobileOpen)         */}
      {/* Slide-over off-canvas drawer with minimum 48px touch targets & backdrop  */}
      {/* ========================================================================= */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          {/* Backdrop Overlay */}
          <div
            className="fixed inset-0 bg-slate-900/60 dark:bg-black/80 backdrop-blur-xs transition-opacity duration-200"
            onClick={onCloseMobile}
            aria-hidden="true"
          />

          {/* Drawer Sheet */}
          <div className="relative w-72 sm:w-80 max-w-[85vw] bg-white dark:bg-[#050505] h-full flex flex-col justify-between shadow-2xl z-10 animate-in slide-in-from-left duration-200 select-none">
            <div className="flex flex-col min-h-0 flex-1">
              {/* Drawer Brand Header with 48px Close Button */}
              <div className="h-16 px-4 border-b border-slate-100 dark:border-[#1F1F1F] flex items-center justify-between shrink-0">
                <DeenLogo size="md" />
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="min-h-[48px] min-w-[48px] p-3 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161616] transition-colors flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-primary/40"
                  aria-label="Close menu"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Drawer Navigation Links (Mobile 48px minimum touch targets) */}
              <nav aria-label="Mobile primary navigation" className="flex-1 px-3 py-2 space-y-3 overflow-y-auto">
                {navGroups.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <div className="px-2 pt-1 text-[11px] font-bold text-slate-600 dark:text-slate-400 tracking-wider uppercase font-headline">
                      {group.title}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = isNavActive(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleItemClick(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`w-full min-h-[48px] flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium transition-all text-left group focus:outline-none focus:ring-2 focus:ring-primary/40 ${
                            isActive
                              ? 'bg-orange-50 text-primary font-bold shadow-2xs dark:bg-orange-950/50 dark:text-orange-400 border-l-4 border-primary'
                              : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-5 h-5 shrink-0 transition-colors ${
                                isActive
                                  ? 'text-primary dark:text-orange-400'
                                  : item.highlight
                                  ? 'text-amber-500 dark:text-amber-400'
                                  : 'text-slate-400 dark:text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>

                          {item.countBadge !== undefined && item.countBadge > 0 && (
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                              isActive
                                ? 'bg-primary text-white'
                                : 'bg-rose-50 text-rose-600 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                            }`}>
                              {item.countBadge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>
            </div>

            {/* Drawer Account / Settings Footer (Safe Area padded) */}
            <div className="p-3 border-t border-slate-200 dark:border-[#1F1F1F] shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom,0px))]">
              <div className="flex items-center gap-2 p-1.5 rounded-xl bg-slate-50 dark:bg-[#0A0A0A] border border-slate-200 dark:border-[#1F1F1F]">
                <button
                  type="button"
                  onClick={() => handleItemClick('tabSettings')}
                  className="flex-1 min-h-[44px] flex items-center gap-3 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#161616] transition-colors cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-primary/40 min-w-0"
                >
                  <div className="relative w-9 h-9 rounded-full bg-slate-200 dark:bg-[#121212] border border-slate-300 dark:border-[#262626] flex items-center justify-center text-slate-700 dark:text-slate-200 font-bold text-sm shrink-0">
                    <User className="w-5 h-5" />
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-black" />
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {user?.displayName || 'Operations Admin'}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-400 truncate">
                      {user?.displayName === 'Sajid Islam' || user?.displayName?.includes('Director') ? '👑 Executive Director' : (user?.role === 'admin' ) ? '👑 Operations Admin' : user?.outletName ? `🏬 ${user.outletName}` : 'Operations Staff'}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="p-2.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer shrink-0"
                  title="Log Out of System"
                  aria-label="Log Out"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
