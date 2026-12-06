import { describe, it, expect } from 'vitest';
import {
  VIEW_ROUTES,
  DEFAULT_TAB_ID,
  slugToTabId,
  tabIdToSlugPath,
  isValidTabId,
  normalizeTabId,
  getRouteMetaForTab,
  parseViewFiltersFromSearch,
  buildViewSearchQuery,
} from '@/lib/viewRoutes';

describe('Canonical View Slug Routing Registry (viewRoutes)', () => {
  it('maps every canonical tabId cleanly to a unique slug path and back', () => {
    const seenSlugs = new Set<string>();
    const seenTabs = new Set<string>();

    for (const route of VIEW_ROUTES) {
      expect(seenSlugs.has(route.slug)).toBe(false);
      expect(seenTabs.has(route.tabId)).toBe(false);
      seenSlugs.add(route.slug);
      seenTabs.add(route.tabId);

      expect(route.path).toBe(`/${route.slug}`);
      expect(tabIdToSlugPath(route.tabId)).toBe(route.path);
      expect(slugToTabId(route.slug)).toBe(route.tabId);
      expect(slugToTabId(route.path)).toBe(route.tabId);
      expect(isValidTabId(route.tabId)).toBe(true);
    }
  });

  it('resolves aliases and case/slash-insensitive URL slugs accurately', () => {
    expect(slugToTabId('LIVE-OPS')).toBe('tabLiveOps');
    expect(slugToTabId('/live-ops/')).toBe('tabLiveOps');
    expect(slugToTabId(['returns-exchanges'])).toBe('tabItemReturns');
    expect(slugToTabId('executive')).toBe('tabExecutive');
    expect(slugToTabId('retail-outlets')).toBe('tabOutlets');
    expect(slugToTabId('courier')).toBe('tabCourierMismatch');
    expect(slugToTabId('stock')).toBe('tabInventory');
  });

  it('returns null for unknown slugs so App Router can trigger HTTP 404', () => {
    expect(slugToTabId('')).toBeNull();
    expect(slugToTabId(null)).toBeNull();
    expect(slugToTabId('non-existent-module-123')).toBeNull();
  });

  it('normalizes legacy tab IDs or slug values with safe default fallback', () => {
    expect(normalizeTabId('tabOrders')).toBe('tabOrders');
    expect(normalizeTabId('outlet-sales')).toBe('tabOutletSales');
    expect(normalizeTabId('invalid_tab')).toBe(DEFAULT_TAB_ID);
    expect(normalizeTabId(undefined, 'tabLiveOps')).toBe('tabLiveOps');
  });

  it('provides human-readable metadata for page titles', () => {
    expect(getRouteMetaForTab('tabLiveOps').title).toBe('Live Orders Terminal');
    expect(getRouteMetaForTab('tabSettings').title).toBe('Settings & Theme Customizer');
    expect(getRouteMetaForTab('unknown_id').tabId).toBe(DEFAULT_TAB_ID);
  });

  it('parses and serializes URL search filter params cleanly without leaking defaults', () => {
    expect(buildViewSearchQuery({ tabId: 'tabOrders', dateScope: '30d', ledgerStatusFilter: 'ALL', ledgerTerritoryFilter: 'ALL' })).toBe('');

    const q = buildViewSearchQuery({
      tabId: 'tabOrders',
      dateScope: '7d',
      ledgerStatusFilter: 'FULL_RETURN',
      ledgerTerritoryFilter: 'Inside Dhaka',
    });
    expect(q).toBe('?scope=7d&status=FULL_RETURN&territory=Inside+Dhaka');

    const parsed = parseViewFiltersFromSearch(q);
    expect(parsed).toEqual({
      scope: '7d',
      status: 'FULL_RETURN',
      territory: 'Inside Dhaka',
    });

    const invalid = parseViewFiltersFromSearch('?scope=invalid_scope&status=Partial');
    expect(invalid.scope).toBeUndefined();
    expect(invalid.status).toBe('Partial');
  });
});
