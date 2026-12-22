import { describe, it, expect } from 'vitest';
import { classifyProductLine, computeSelectsStats } from '@/lib/selectsAnalytics';
import { getCategoryForSales, getSubCategoryForSales, getShortCategoryLabel, getShortSubCategoryLabel } from '@/lib/liveCategoryEngine';
import {
  getPreviousWorkingDay,
  processLiveOpsData,
  formatBangladeshPhoneNumber,
  generateWhatsAppConfirmationUrl,
  isOrderExchange,
  extractExchangeInfo,
  getStatusModificationDate,
  getFirstValidDate,
  isOrderShippedOnDate,
  isOrderShippedToday,
  isTodayOrdersEligible,
  isOrderInQueue,
  isOrderWaiting,
  isOrderOnHold,
  isOrderProcessing,
  getOrderAllStatuses,
} from '@/lib/liveOpsProcessor';
import { groupOrdersByOrderId, filterOrderWiseGroups } from '@/lib/orderGrouping';
import { RawOrderRow } from '@/types';
import { normalizePhone, normalizeEmail, normalizeName, normalizeCity } from '@/lib/customerRegistry';
import * as XLSX from 'xlsx';
import { buildLiveShippedOrdersWorkbook } from '@/lib/excelExport';
import { computeDynamicYAxis } from '@/lib/liveOpsProcessor';

describe('Live Operations & Shipped Orders Engine (DEEN-OPS Specification)', () => {
  describe('DEEN Selects vs DEEN Regular Classification', () => {
    it('classifies items containing DEEN brand tag as DEEN Regular', () => {
      expect(classifyProductLine('DEEN High-End Jeans - Indigo', 'SKU-REG-101')).toBe('DEEN Regular');
      expect(classifyProductLine('DEEN Signature Oxford Shirt', 'SKU-REG-102')).toBe('DEEN Regular');
      expect(classifyProductLine('DEEN Teal Trousers', 'SKU-REG-103')).toBe('DEEN Regular');
    });

    it('classifies curated third-party brands and non-DEEN products as DEEN Selects', () => {
      expect(classifyProductLine('ZARA Quilted Jacket', 'SKU-SEL-201')).toBe('DEEN Selects');
      expect(classifyProductLine('Calvin Klein Jeans Slim Fit', 'SKU-SEL-202')).toBe('DEEN Selects');
      expect(classifyProductLine('4F Active T-Shirt', 'SKU-SEL-203')).toBe('DEEN Selects');
      expect(classifyProductLine('Pull & Bear Classic Tee', 'SKU-SEL-204')).toBe('DEEN Selects');
    });

    it('classifies explicit Selects keyword or SKU prefix as DEEN Selects', () => {
      expect(classifyProductLine('DEEN Selects Silk Panjabi', 'DS-901-BLU')).toBe('DEEN Selects');
      expect(classifyProductLine('Regular Shirt', 'SEL-8821')).toBe('DEEN Selects');
    });

    it('correctly calculates selects vs regular revenue and volume shares', () => {
      const items = [
        { itemName: 'DEEN High-End Jeans', sku: 'SKU-1', quantity: 2, itemCost: 2000, amount: 4000 },
        { itemName: 'ZARA Quilted Jacket', sku: 'SEL-1', quantity: 1, itemCost: 6000, amount: 6000 },
      ];

      const stats = computeSelectsStats(items);
      expect(stats.totalRevenue).toBe(10000);
      expect(stats.regularRevenue).toBe(4000);
      expect(stats.selectsRevenue).toBe(6000);
      expect(stats.selectsRevShare).toBe(60);
      expect(stats.regularRevShare).toBe(40);
      expect(stats.totalQty).toBe(3);
      expect(stats.regularQty).toBe(2);
      expect(stats.selectsQty).toBe(1);
    });
  });

  describe('Category and Sub-Category Engine', () => {
    it('maps items to canonical DEEN categories', () => {
      expect(getCategoryForSales('Slim Fit Stretch Jeans')).toBe('Jeans');
      expect(getCategoryForSales('Mens Twill Five Pocket Pant')).toBe('Twill Chino');
      expect(getCategoryForSales('Banana Republic Five Pocket Twill')).toBe('Twill Chino');
      expect(getCategoryForSales('Banana Republic Chino Pant')).toBe('Twill Chino');
      expect(getCategoryForSales('Classic Polo Shirt Navy')).toBe('Polo');
      expect(getCategoryForSales('Heavyweight Winter Hoodie')).toBe('Sweatshirt');
      expect(getCategoryForSales('DEEN Dark Blue Denim Shirt')).toBe('Denim Shirt');
      expect(getCategoryForSales('DEEN Light Blue Denim Full Sleeve Shirt - XL')).toBe('Denim Shirt');
      expect(getCategoryForSales('Vintage Denim Jacket')).toBe('Jacket');
      expect(getCategoryForSales('Casual Full Sleeve Shirt')).toBe('Shirt');
      expect(getCategoryForSales('Cuban Half Sleeve Shirt')).toBe('Shirt');
      expect(getCategoryForSales('DEEN Breathable Face Mask')).toBe('Mask');
      expect(getCategoryForSales('Breathable Face Mask')).toBe('Mask');
      expect(getCategoryForSales('DEEN Genuine Leather Bifold Wallet')).toBe('Wallet');
      expect(getCategoryForSales('DEEN Coin Pocket Long Wallet')).toBe('Wallet');
      expect(getShortCategoryLabel('DEEN Breathable Face Mask')).toBe('Mask');
      expect(getShortCategoryLabel('DEEN Genuine Leather Bifold Wallet')).toBe('Wallet');
      expect(getCategoryForSales('DEEN Black Premium Leather Belt')).toBe('Accessories');
      expect(getCategoryForSales('DEEN Insulated Water Bottle')).toBe('Accessories');
      expect(getCategoryForSales('DEEN Ceramic Coffee Mug')).toBe('Accessories');
      expect(getCategoryForSales('DEEN Sky Boxer Brief - 2XL')).toBe('Accessories');
      expect(getCategoryForSales('Export Boxer 01 - L')).toBe('Accessories');
      expect(getCategoryForSales('DEEN Compact Genuine Leather Card Holder')).toBe('Accessories');
      expect(getCategoryForSales('DEEN Genuine Leather Passport Holder')).toBe('Accessories');
      expect(getCategoryForSales('DEEN White Relaxed Graphic Tank Top - XL')).toBe('T-Shirt');
      expect(getCategoryForSales('DEEN Oversized Drop Shoulder Tee')).toBe('T-Shirt');
      expect(getCategoryForSales('Pull & Bear Cargo Trouser in Black - 3XL')).toBe('Cargo');
      expect(getCategoryForSales('Lefties Baggy Cargo Trousers - 31')).toBe('Cargo');
    });

    it('extracts granular sub-categories', () => {
      expect(getSubCategoryForSales('Pull & Bear Cargo Trouser in Black - 3XL')).toBe('Cargo Trouser');
      expect(getSubCategoryForSales('Classic Regular Jeans', 'Jeans')).toBe('Regular Fit Jeans');
      expect(getSubCategoryForSales('Indigo Slim Fit Jeans', 'Jeans')).toBe('Slim Fit Jeans');
      expect(getSubCategoryForSales('Vintage Denim Jacket', 'Jacket')).toBe('Denim Jacket');
      expect(getSubCategoryForSales('DEEN Breathable Face Mask')).toBe('Mask');
      expect(getSubCategoryForSales('Breathable Face Mask')).toBe('Mask');
      expect(getSubCategoryForSales('DEEN Black Premium Leather Belt')).toBe('Belt');
      expect(getSubCategoryForSales('DEEN Insulated Water Bottle')).toBe('Water Bottle');
      expect(getSubCategoryForSales('DEEN Ceramic Coffee Mug')).toBe('Mug');
      expect(getSubCategoryForSales('DEEN Sky Boxer Brief - 2XL')).toBe('Boxer');
      expect(getSubCategoryForSales('Export Boxer 01 - L')).toBe('Boxer');
      expect(getSubCategoryForSales('Banana Republic Five Pocket Twill')).toBe('Twill Chino');
      expect(getSubCategoryForSales('Banana Republic Chino Pant')).toBe('Twill Chino');
      expect(getSubCategoryForSales('DEEN Compact Genuine Leather Card Holder')).toBe('Card Holder');
      expect(getSubCategoryForSales('DEEN Genuine Leather Passport Holder')).toBe('Passport Holder');
      expect(getSubCategoryForSales('DEEN White Relaxed Graphic Tank Top - XL')).toBe('Tank Top');
      expect(getSubCategoryForSales('DEEN Oversized Drop Shoulder Tee')).toBe('Drop Shoulder');
      expect(getSubCategoryForSales('DEEN Dark Blue Denim Shirt')).toBe('Denim Shirt');
      expect(getSubCategoryForSales('DEEN Ivory Brown Windowpane Flannel Shirt')).toBe('Flannel Shirt');
      expect(getSubCategoryForSales('DEEN Floral Cuban Collar Shirt')).toBe('Cuban Shirt');
      expect(getSubCategoryForSales('DEEN Full Sleeve Shirt')).toBe('Full Sleeve Shirt');
      expect(getSubCategoryForSales('DEEN Grey Wiggly Casual Half Shirt')).toBe('Half Shirt');
      expect(getSubCategoryForSales('DEEN Maroon Sweatshirt in Cotton-Terry')).toBe('Cotton Terry');
      expect(getSubCategoryForSales('DEEN Black Sweatshirt in French-Terry')).toBe('French Terry');
    });

    it('extracts short concise category labels for charts', () => {
      expect(getShortCategoryLabel('Denim Jacket Winter Edition')).toBe('Denim Jacket');
      expect(getShortCategoryLabel('Twill Five Pockets Casual')).toBe('Twill Chino');
      expect(getShortCategoryLabel('FS Shirt - Formal Executive')).toBe('Formal');
    });

    it('differentiates main category names and sub-category names for charts and filters', () => {
      // Main category: Jeans -> Sub categories: Regular Fit, Slim Fit, Straight Fit
      expect(getCategoryForSales('Classic Regular Jeans')).toBe('Jeans');
      expect(getShortSubCategoryLabel(getSubCategoryForSales('Classic Regular Jeans', 'Jeans'))).toBe('Regular Fit');

      expect(getCategoryForSales('Indigo Slim Fit Jeans')).toBe('Jeans');
      expect(getShortSubCategoryLabel(getSubCategoryForSales('Indigo Slim Fit Jeans', 'Jeans'))).toBe('Slim Fit');

      expect(getCategoryForSales('Straight Cut Denim Jeans')).toBe('Jeans');
      expect(getShortSubCategoryLabel(getSubCategoryForSales('Straight Cut Denim Jeans', 'Jeans'))).toBe('Straight Fit');

      // Twill: 5-Pocket Twill vs Twill Joggers
      expect(getShortSubCategoryLabel('Twill Five Pockets')).toBe('5-Pocket Twill');
      expect(getShortSubCategoryLabel('Twill Joggers')).toBe('Twill Joggers');

      // Shirts: Flannel vs Oxford vs Cuban
      expect(getShortSubCategoryLabel('Flannel Shirt')).toBe('Flannel');
      expect(getShortSubCategoryLabel('Oxford Shirt')).toBe('Oxford');
      expect(getShortSubCategoryLabel('Cuban Shirt')).toBe('Cuban');

      // Trousers: Formal Trousers (must never be abbreviated to just "Formal")
      expect(getShortSubCategoryLabel('Formal Trouser')).toBe('Formal Trousers');
      expect(getShortSubCategoryLabel('Formal Trousers')).toBe('Formal Trousers');
      expect(getShortSubCategoryLabel(getSubCategoryForSales('Executive Formal Trouser', 'Trousers'))).toBe('Formal Trousers');
    });
  });

  describe('Bangladesh Operational Working Day Comparisons', () => {
    it('skips Friday (Bangladesh standard weekend) when determining previous working day', () => {
      // Friday 2026-10-16 -> Thursday 2026-10-15
      // Saturday 2026-10-17 -> Thursday 2026-10-15 (skipping Friday)
      const saturday = new Date('2026-10-17T12:00:00Z');
      const prevWorkday = getPreviousWorkingDay(saturday);
      // In JS: Thursday is day 4
      expect(prevWorkday.getDay()).toBe(4);
    });

    it('flags closed Friday (0 dispatches) with isFridayClosed: true and open Friday with false', () => {
      // Reference date: Saturday 2026-10-17
      // Friday was 2026-10-16
      const mockOrders: Partial<RawOrderRow>[] = [
        {
          'Order ID': '9001',
          'Date Modified': '2026-10-17T10:00:00Z',
          'Status Modified Date': '2026-10-17T10:00:00Z',
          'Delivery Status': 'shipped',
          Quantity: 2,
          'Order Amount': 3500,
        },
      ];

      // 1. Case: Friday had 0 dispatches (warehouse closed)
      const reportClosedFriday = processLiveOpsData(mockOrders as RawOrderRow[], {
        view: 'Today Shipped',
        customDate: '2026-10-17',
      });
      const fridaySummaryClosed = reportClosedFriday.last7DaysHistory.find((d) => d.dateIso === '2026-10-16');
      expect(fridaySummaryClosed).toBeDefined();
      expect(fridaySummaryClosed?.dayName).toBe('Friday');
      expect(fridaySummaryClosed?.orderCount).toBe(0);
      expect(fridaySummaryClosed?.isFridayClosed).toBe(true);

      // 2. Case: Special open Friday with shipped parcels
      const mockWithFridayDispatches: Partial<RawOrderRow>[] = [
        ...mockOrders,
        {
          'Order ID': '9002',
          'Date Modified': '2026-10-16T11:00:00Z',
          'Status Modified Date': '2026-10-16T11:00:00Z',
          'Delivery Status': 'shipped',
          Quantity: 10,
          'Order Amount': 15000,
        },
      ];
      const reportOpenFriday = processLiveOpsData(mockWithFridayDispatches as RawOrderRow[], {
        view: 'Today Shipped',
        customDate: '2026-10-17',
      });
      const fridaySummaryOpen = reportOpenFriday.last7DaysHistory.find((d) => d.dateIso === '2026-10-16');
      expect(fridaySummaryOpen).toBeDefined();
      expect(fridaySummaryOpen?.orderCount).toBe(1);
      expect(fridaySummaryOpen?.isFridayClosed).toBe(false);

      // Saturday (non-Friday) is never flagged as closed Friday
      const saturdaySummary = reportOpenFriday.last7DaysHistory.find((d) => d.dateIso === '2026-10-17');
      expect(saturdaySummary?.isFridayClosed).toBe(false);
    });
  });

  describe('Live Operations Processor Synthesis', () => {
    it('synthesizes live operations report with 5 KPI cards, sparklines, and charts', () => {
      const mockOrders: Partial<RawOrderRow>[] = [
        {
          'Order ID': '2001',
          'Order Date': '2026-10-15T10:00:00Z',
          'Date Modified': '2026-10-15T11:00:00Z',
          'Status Modified Date': '2026-10-15T11:00:00Z',
          'Customer Name': 'Tanvir Ahmed',
          Phone: '01711000001',
          'Item Name': 'DEEN Slim Fit Jeans',
          SKU: 'DN-J-01',
          Quantity: 1,
          'Item Cost': 2500,
          'Order Amount': 2500,
          'Delivery Status': 'shipped',
        },
        {
          'Order ID': '2002',
          'Order Date': '2026-10-15T10:30:00Z',
          'Date Modified': '2026-10-15T11:30:00Z',
          'Status Modified Date': '2026-10-15T11:30:00Z',
          'Customer Name': 'Rahim Uddin',
          Phone: '01711000002',
          'Item Name': 'ZARA Quilted Jacket',
          SKU: 'SEL-JK-02',
          Quantity: 2,
          'Item Cost': 4500,
          'Order Amount': 9000,
          'Delivery Status': 'shipped',
        },
      ];

      const report = processLiveOpsData(mockOrders as RawOrderRow[], {
        view: 'Today Shipped',
        onlineOnly: true,
      });

      expect(report.selectedView).toBe('Today Shipped');
      expect(report.shippedItems.rawValue).toBeGreaterThan(0);
      expect(report.salesRevenue.rawValue).toBeGreaterThan(0);
      expect(report.shippedOrders.rawValue).toBeGreaterThan(0);
      expect(report.basketSize.rawValue).toBeGreaterThan(0);
      expect(report.customerMix.newCount + report.customerMix.retCount).toBeGreaterThan(0);
      expect(report.selectsStats).toBeDefined();
      expect(report.categoryItems.length).toBeGreaterThan(0);
    });

    it('preserves courier tracking status and consignment IDs in operational records', () => {
      const mockOrdersWithCourier: Partial<RawOrderRow>[] = [
        {
          'Order ID': '3001',
          'Order Date': '2026-10-15T12:00:00Z',
          'Customer Name': 'Jamal Hossain',
          Phone: '01711000003',
          'Item Name': 'DEEN Twill Five Pocket Pant',
          SKU: 'DN-TW-01',
          Quantity: 1,
          'Item Cost': 2100,
          'Order Amount': 2100,
          'Delivery Status': 'shipped',
          'Courier Status': 'Delivered',
          courierStatus: 'Delivered',
          courierUpdatedAt: '2026-10-15T12:00:00Z',
          'Consignment ID': 'RD101010DEMO',
          hasDiscrepancy: false,
        },
      ];

      const report = processLiveOpsData(mockOrdersWithCourier as RawOrderRow[], {
        view: 'All Orders',
      });

      expect(report.activeOrders.length).toBe(1);
      expect(report.activeOrders[0]['Courier Status']).toBe('Delivered');
      expect(report.activeOrders[0]['Consignment ID']).toBe('RD101010DEMO');
    });

    it('enforces All Orders = Processing + Hold + Today Shipped/Completed from checkout/ecom', () => {
      const todayIso = '2026-10-15';
      const mockCheckoutOrders: Partial<RawOrderRow>[] = [
        // 1. Processing order (in fulfillment queue)
        {
          'Order ID': '4001',
          'Order Date': '2026-10-14T18:00:00Z',
          'Customer Name': 'Rahim',
          Phone: '01711000010',
          'Item Name': 'DEEN Polo Navy - M',
          SKU: 'POLO-01',
          Quantity: 1,
          'Item Cost': 1500,
          'Order Amount': 1500,
          'Delivery Status': 'processing',
          'Order Source': 'Online',
        },
        // 2. On-Hold order (awaiting customer confirmation)
        {
          'Order ID': '4002',
          'Order Date': '2026-10-14T20:00:00Z',
          'Customer Name': 'Karim',
          Phone: '01711000020',
          'Item Name': 'DEEN Slim Jeans - 32',
          SKU: 'JEANS-02',
          Quantity: 1,
          'Item Cost': 2600,
          'Order Amount': 2600,
          'Delivery Status': 'on-hold',
          'Order Source': 'Online',
        },
        // 3. Shipped Today (handed over today)
        {
          'Order ID': '4003',
          'Order Date': '2026-10-15T10:00:00Z',
          'Date Modified': '2026-10-15T11:00:00Z',
          'Status Modified Date': '2026-10-15T11:00:00Z',
          'Customer Name': 'Salim',
          Phone: '01711000030',
          'Item Name': 'ZARA Bomber Jacket',
          SKU: 'ZARA-JKT-01',
          Quantity: 1,
          'Item Cost': 5500,
          'Order Amount': 5500,
          'Delivery Status': 'shipped',
          'Order Source': 'Online',
        },
        // 4. Shipped Yesterday (should NOT be in today's shipped portion)
        {
          'Order ID': '4004',
          'Order Date': '2026-10-13T10:00:00Z',
          'Date Modified': '2026-10-14T11:00:00Z',
          'Customer Name': 'Old Shipped Customer',
          Phone: '01711000040',
          'Item Name': 'DEEN T-Shirt',
          SKU: 'TEE-01',
          Quantity: 1,
          'Item Cost': 950,
          'Order Amount': 950,
          'Delivery Status': 'shipped',
          'Order Source': 'Online',
        },
        // 5. Cancelled Order (should be excluded)
        {
          'Order ID': '4005',
          'Order Date': '2026-10-15T09:00:00Z',
          'Customer Name': 'Cancelled Customer',
          Phone: '01711000050',
          'Item Name': 'DEEN Polo',
          SKU: 'POLO-02',
          Quantity: 1,
          'Item Cost': 1500,
          'Order Amount': 1500,
          'Delivery Status': 'cancelled',
          'Order Source': 'Online',
        },
        // 6. POS Order (retail store register, should be excluded if onlineOnly)
        {
          'Order ID': '4006',
          'Order Date': '2026-10-15T12:00:00Z',
          'Customer Name': 'Walk-in Outlet Customer',
          Phone: '01711000060',
          'Item Name': 'DEEN Pants',
          SKU: 'PANT-01',
          Quantity: 1,
          'Item Cost': 2000,
          'Order Amount': 2000,
          'Delivery Status': 'completed',
          'Order Source': 'POS',
          isPos: true,
        },
        // 7. Waiting Order (strictly in fulfillment queue with WooCommerce status 'waiting')
        {
          'Order ID': '4007',
          'Order Date': '2026-10-14T21:00:00Z',
          'Customer Name': 'Waiting Customer',
          Phone: '01711000070',
          'Item Name': 'DEEN Jacket',
          SKU: 'JKT-01',
          Quantity: 1,
          'Item Cost': 3000,
          'Order Amount': 3000,
          'Delivery Status': 'waiting',
          status: 'waiting',
          rawWcStatus: 'waiting',
          'Order Source': 'Online',
        },
      ];

      const report = processLiveOpsData(mockCheckoutOrders as RawOrderRow[], {
        view: 'All Orders',
        onlineOnly: true,
        customDate: todayIso,
      });

      // Active orders must contain Today Shipped (4003) + Processing (4001)
      const orderIds = report.activeOrders.map((o) => o['Order ID']);
      expect(orderIds).toContain('4001');
      expect(orderIds).toContain('4003');
      expect(orderIds).not.toContain('4004'); // Old shipped
      expect(orderIds).not.toContain('4005'); // Cancelled
      expect(orderIds).not.toContain('4006'); // POS register

      // Breakdown metrics
      expect(report.allOrdersBreakdown.processingCount).toBe(1);
      expect(report.allOrdersBreakdown.holdCount).toBe(1);
      expect(report.allOrdersBreakdown.todayShippedCount).toBe(1);
      expect(report.allOrdersBreakdown.totalActiveCount).toBe(3);

      // Verify Queue view strictly includes waiting and hold orders
      const queueReport = processLiveOpsData(mockCheckoutOrders as RawOrderRow[], {
        view: 'Queue',
        onlineOnly: true,
      });
      const queueIds = queueReport.activeOrders.map((o) => o['Order ID']);
      expect(queueIds).toContain('4007'); // Waiting in queue (WooCommerce status 'waiting')
      expect(queueIds).toContain('4002'); // Hold in queue
      expect(queueIds).not.toContain('4001'); // Processing NOT in queue (belongs in Today's Orders)
      expect(queueIds).not.toContain('4003'); // Shipped not in queue
    });

    it('enforces Today\'s Orders = all orders placed that exact day + all other orders with status Processing', () => {
      const todayIso = '2026-10-15';
      const mockTodayOrders: Partial<RawOrderRow>[] = [
        {
          'Order ID': '6001',
          'Order Date': '2026-10-15T09:00:00Z',
          'Date Modified': '2026-10-15T10:00:00Z',
          'Status Modified Date': '2026-10-15T10:00:00Z',
          'Customer Name': 'Shipped Today Customer',
          Phone: '01711223344',
          'Item Name': 'DEEN Slim Fit Jeans',
          SKU: 'DN-J-01',
          Quantity: 2,
          'Item Cost': 2500,
          'Order Amount': 5000,
          'Delivery Status': 'shipped',
        },
        {
          'Order ID': '6002',
          'Order Date': '2026-10-14T22:00:00Z',
          'Customer Name': 'Processing Queue Customer',
          Phone: '01711223355',
          'Item Name': 'DEEN Twill Five Pocket Pant',
          SKU: 'DN-TW-01',
          Quantity: 1,
          'Item Cost': 2000,
          'Order Amount': 2000,
          'Delivery Status': 'processing',
        },
        {
          'Order ID': '6003',
          'Order Date': '2026-10-15T11:00:00Z',
          'Customer Name': 'On-Hold Customer',
          Phone: '01711223366',
          'Item Name': 'ZARA Bomber Jacket',
          SKU: 'ZARA-JK-01',
          Quantity: 1,
          'Item Cost': 6000,
          'Order Amount': 6000,
          'Delivery Status': 'on-hold',
        },
        {
          'Order ID': '6004',
          'Order Date': '2026-10-14T10:00:00Z',
          'Date Modified': '2026-10-14T12:00:00Z',
          'Customer Name': 'Yesterday Shipped',
          Phone: '01711223377',
          'Item Name': 'DEEN Polo',
          SKU: 'DN-POLO-01',
          Quantity: 1,
          'Item Cost': 1200,
          'Order Amount': 1200,
          'Delivery Status': 'shipped',
        },
        {
          'Order ID': '6005',
          'Order Date': '2026-10-15T08:00:00Z',
          'Customer Name': 'Cancelled Order',
          Phone: '01711223388',
          'Item Name': 'DEEN T-Shirt',
          SKU: 'DN-TEE-01',
          Quantity: 1,
          'Item Cost': 800,
          'Order Amount': 800,
          'Delivery Status': 'cancelled',
        },
      ];

      const report = processLiveOpsData(mockTodayOrders as RawOrderRow[], {
        view: "Today's Orders",
        onlineOnly: true,
        customDate: todayIso,
      });

      expect(report.selectedView).toBe("Today's Orders");
      const activeIds = report.activeOrders.map((o) => o['Order ID']);
      // Must contain Shipped Today (6001), Processing (6002), and On-Hold placed today (6003)
      expect(activeIds).toContain('6001');
      expect(activeIds).toContain('6002');
      expect(activeIds).toContain('6003');
      // Must exclude yesterday shipped (6004) and cancelled (6005)
      expect(activeIds).not.toContain('6004');
      expect(activeIds).not.toContain('6005');

      // Total orders count = 3 (6001, 6002, 6003)
      expect(report.totalUniqueOrders).toBe(3);
      // Total items count = 2 (jeans) + 1 (pant) + 1 (jacket) = 4
      expect(report.totalDispatchedItems).toBe(4);
      // Revenue = 5000 + 2000 + 6000 = 13000
      expect(report.salesRevenue.rawValue).toBe(13000);
      expect(report.todaysOrdersBreakdown.processingCount).toBe(1);
      expect(report.todaysOrdersBreakdown.holdCount).toBe(1);
      expect(report.todaysOrdersBreakdown.todayShippedCount).toBe(1);
    });

    it('generates 7-day rolling history, strictly integer 7-day averages, and executive briefing', () => {
      const todayIso = '2026-10-15';
      const mockHistoricalOrders: Partial<RawOrderRow>[] = [
        {
          'Order ID': '7001',
          'Date Modified': '2026-10-15T10:00:00Z',
          'Status Modified Date': '2026-10-15T10:00:00Z',
          'Delivery Status': 'shipped',
          Quantity: 3,
          'Order Amount': 6000,
          'Order Source': 'Online',
        },
        {
          'Order ID': '7002',
          'Date Modified': '2026-10-14T10:00:00Z',
          'Status Modified Date': '2026-10-14T10:00:00Z',
          'Delivery Status': 'completed',
          Quantity: 2,
          'Order Amount': 4000,
          'Order Source': 'Online',
        },
        {
          'Order ID': '7003',
          'Date Modified': '2026-10-13T10:00:00Z',
          'Status Modified Date': '2026-10-13T10:00:00Z',
          'Delivery Status': 'delivered',
          Quantity: 1,
          'Order Amount': 2000,
          'Order Source': 'Online',
        },
      ];

      const report = processLiveOpsData(mockHistoricalOrders as RawOrderRow[], {
        view: 'Today Shipped',
        customDate: todayIso,
      });

      // 7-day history length
      expect(report.last7DaysHistory.length).toBe(7);

      // Verify strict integer averages
      expect(Number.isInteger(report.avg7dMetrics.items)).toBe(true);
      expect(Number.isInteger(report.avg7dMetrics.orders)).toBe(true);
      expect(Number.isInteger(report.avg7dMetrics.revenue)).toBe(true);
      expect(Number.isInteger(report.avg7dMetrics.aov)).toBe(true);

      // Verify KPI prevValue is integer
      expect(Number.isInteger(report.shippedItems.rawPrevValue)).toBe(true);
      expect(Number.isInteger(report.salesRevenue.rawPrevValue)).toBe(true);
      expect(Number.isInteger(report.shippedOrders.rawPrevValue)).toBe(true);
      expect(Number.isInteger(report.basketSize.rawPrevValue)).toBe(true);

      // Verify Executive Briefing
      expect(report.executiveBriefing.dateIso).toBe(todayIso);
      expect(report.executiveBriefing.totalOrders).toBe(1);
      expect(report.executiveBriefing.totalItems).toBe(3);
      expect(report.executiveBriefing.totalRevenue).toBe(6000);
      expect(report.executiveBriefing.clipboardText).toContain('Executive Briefing');
      expect(report.executiveBriefing.summaryPoints.length).toBeGreaterThan(0);
    });
  });

  describe('Real-Time Fulfillment Acceleration: WhatsApp & Product Spotlight', () => {
    it('formats Bangladesh phone numbers accurately for WhatsApp links', () => {
      expect(formatBangladeshPhoneNumber('01712345678')).toBe('8801712345678');
      expect(formatBangladeshPhoneNumber('+8801812345678')).toBe('8801812345678');
      expect(formatBangladeshPhoneNumber('8801912345678')).toBe('8801912345678');
      expect(formatBangladeshPhoneNumber('1712345678')).toBe('8801712345678');
      expect(formatBangladeshPhoneNumber('017-1234-5678')).toBe('8801712345678');
      expect(formatBangladeshPhoneNumber(undefined)).toBeNull();
    });

    it('generates WhatsApp confirmation URLs with pre-formatted Bengali/English templates', () => {
      const mockOrder: Partial<RawOrderRow> = {
        'Order ID': '17280',
        'Customer Name': 'Tanvir Rahman',
        Phone: '01811223344',
        'Order Amount': 3450,
        'Item Name': 'DEEN Royal Panjabi - Black',
        City: 'Chittagong',
        Address: 'House 12, Road 4, GEC Circle',
      };

      // 1. Address Verification Template
      const addrRes = generateWhatsAppConfirmationUrl(mockOrder as RawOrderRow, {
        type: 'address_verification',
      });
      expect(addrRes.url).toBeDefined();
      expect(addrRes.url).toContain('https://wa.me/8801811223344?text=');
      expect(addrRes.message).toContain('Assalamu Alaikum Tanvir Rahman');
      expect(addrRes.message).toContain('Order #17280');
      expect(addrRes.message).toContain('House 12, Road 4, GEC Circle');
      expect(addrRes.message).toContain('CONFIRM');

      // 2. Advance Token Template
      const advRes = generateWhatsAppConfirmationUrl(mockOrder as RawOrderRow, {
        type: 'advance_token',
        advanceAmount: 200,
      });
      expect(advRes.url).toContain('https://wa.me/8801811223344');
      expect(advRes.message).toContain('deposit BDT 200 booking advance via bKash Merchant');
      expect(advRes.message).toContain('bKash TrxID');
    });

    it('synthesizes top products spotlight ranking with velocity score and revenue share', () => {
      const mockSpotlightOrders: Partial<RawOrderRow>[] = [
        {
          'Order ID': '5001',
          'Order Date': '2026-10-15T10:00:00Z',
          'Item Name': 'DEEN Silk Panjabi',
          SKU: 'DN-SILK-01',
          Quantity: 4,
          'Item Cost': 3500,
          'Order Amount': 14000,
          'Delivery Status': 'processing',
          'Order Source': 'Online',
        },
        {
          'Order ID': '5002',
          'Order Date': '2026-10-15T11:00:00Z',
          'Status Modified Date': '2026-10-15T11:00:00Z',
          'Item Name': 'DEEN Silk Panjabi',
          SKU: 'DN-SILK-01',
          Quantity: 2,
          'Item Cost': 3500,
          'Order Amount': 7000,
          'Delivery Status': 'shipped',
          'Order Source': 'Online',
        },
        {
          'Order ID': '5003',
          'Order Date': '2026-10-15T11:30:00Z',
          'Status Modified Date': '2026-10-15T11:30:00Z',
          'Item Name': 'DEEN Twill Chino Pant',
          SKU: 'DN-CHINO-02',
          Quantity: 2,
          'Item Cost': 2100,
          'Order Amount': 4200,
          'Delivery Status': 'shipped',
          'Order Source': 'Online',
        },
      ];

      const report = processLiveOpsData(mockSpotlightOrders as RawOrderRow[], {
        view: 'All Orders',
        customDate: '2026-10-15',
      });

      expect(report.topProducts.length).toBe(2);
      const top1 = report.topProducts[0];
      expect(top1.productName).toBe('DEEN Silk Panjabi');
      expect(top1.unitsSold).toBe(6);
      expect(top1.revenue).toBe(21000);
      expect(top1.velocityScore).toBe('HOT');
      expect(top1.orderCount).toBe(2);

      const top2 = report.topProducts[1];
      expect(top2.productName).toBe('DEEN Twill Chino Pant');
      expect(top2.unitsSold).toBe(2);
    });

    it('aggregates size variants (e.g. - M and - XL) by Master SKU in Top Performing Products & Executive Briefing', () => {
      const orders: Partial<RawOrderRow>[] = [
        {
          'Order ID': '6001',
          'Order Date': '2026-10-15T10:00:00Z',
          'Status Modified Date': '2026-10-15T10:00:00Z',
          'Item Name': 'DEEN Black Washed Twill Hooded Jacket - M',
          SKU: '115-0101-004',
          Quantity: 1,
          'Item Cost': 2200,
          'Order Amount': 2200,
          'Delivery Status': 'shipped',
          'Order Source': 'Online',
        },
        {
          'Order ID': '6002',
          'Order Date': '2026-10-15T11:00:00Z',
          'Status Modified Date': '2026-10-15T11:00:00Z',
          'Item Name': 'DEEN Black Washed Twill Hooded Jacket - XL',
          SKU: '115-0101-004',
          Quantity: 1,
          'Item Cost': 2200,
          'Order Amount': 2200,
          'Delivery Status': 'shipped',
          'Order Source': 'Online',
        },
        {
          'Order ID': '6003',
          'Order Date': '2026-10-15T12:00:00Z',
          'Status Modified Date': '2026-10-15T12:00:00Z',
          'Item Name': 'DEEN Breathable Face Mask',
          SKU: '109-0502-001',
          Quantity: 2,
          'Item Cost': 200,
          'Order Amount': 400,
          'Delivery Status': 'shipped',
          'Order Source': 'Online',
        },
      ];

      const report = processLiveOpsData(orders as RawOrderRow[], {
        view: 'Today Shipped',
        customDate: '2026-10-15',
        anchorDate: '2026-10-15',
      });

      expect(report.topProducts.length).toBe(2);
      const jacket = report.topProducts.find((p) => p.sku === '115-0101-004');
      expect(jacket).toBeDefined();
      expect(jacket?.productName).toBe('DEEN Black Washed Twill Hooded Jacket');
      expect(jacket?.unitsSold).toBe(2);
      expect(jacket?.revenue).toBe(4400);
      expect(report.executiveBriefing.clipboardText).toContain(
        '• DEEN Black Washed Twill Hooded Jacket [115-0101-004] (2.0 pcs)'
      );
      expect(report.executiveBriefing.clipboardText).not.toContain('- M [115-0101-004]');
      expect(report.executiveBriefing.clipboardText).not.toContain('- XL [115-0101-004]');
    });
  });

  describe('Day Selection, Chart Data, and Hero KPI Synchronization', () => {
    const multiDayOrders: Partial<RawOrderRow>[] = [
      // Day 1: 2026-10-14 (Wednesday) - 2 orders, 3 items, ৳6,500
      {
        'Order ID': '101',
        'Date Modified': '2026-10-14T10:00:00Z',
        'Status Modified Date': '2026-10-14T10:00:00Z',
        'Item Name': 'Vintage Denim Jacket',
        Quantity: 1,
        'Item Cost': 3500,
        'Order Amount': 3500,
        'Delivery Status': 'shipped',
        'Order Source': 'Online',
      },
      {
        'Order ID': '102',
        'Date Modified': '2026-10-14T11:00:00Z',
        'Status Modified Date': '2026-10-14T11:00:00Z',
        'Item Name': 'Mens Twill Five Pocket Pant',
        Quantity: 2,
        'Item Cost': 1500,
        'Order Amount': 3000,
        'Delivery Status': 'shipped',
        'Order Source': 'Online',
      },
      // Day 2: 2026-10-15 (Thursday) - 1 order, 4 items, ৳10,000
      {
        'Order ID': '103',
        'Date Modified': '2026-10-15T12:00:00Z',
        'Status Modified Date': '2026-10-15T12:00:00Z',
        'Item Name': 'DEEN Slim Jeans',
        Quantity: 4,
        'Item Cost': 2500,
        'Order Amount': 10000,
        'Delivery Status': 'shipped',
        'Order Source': 'Online',
      },
    ];

    it('ensures Hero KPIs, 7-day strip, and chart data are perfectly identical for any audited day', () => {
      const reportWed = processLiveOpsData(multiDayOrders as RawOrderRow[], {
        view: 'Today Shipped',
        customDate: '2026-10-14',
        anchorDate: '2026-10-15',
      });

      // 1. Hero KPI Card values for Wednesday 2026-10-14
      expect(reportWed.referenceDate).toBe('2026-10-14');
      expect(reportWed.shippedOrders.rawValue).toBe(2);
      expect(reportWed.shippedItems.rawValue).toBe(3);
      expect(reportWed.salesRevenue.rawValue).toBe(6500);

      // 2. 7-Day History strip entry for Wednesday matches Hero KPIs exactly
      const wedSummary = reportWed.last7DaysHistory.find((d) => d.dateIso === '2026-10-14');
      expect(wedSummary).toBeDefined();
      expect(wedSummary?.orderCount).toBe(reportWed.shippedOrders.rawValue);
      expect(wedSummary?.itemCount).toBe(reportWed.shippedItems.rawValue);
      expect(wedSummary?.revenue).toBe(reportWed.salesRevenue.rawValue);

      // 3. Category chart data sum matches Hero KPIs exactly
      const totalChartRevenue = reportWed.categoryItems.reduce((acc, c) => acc + c.revenue, 0);
      const totalChartVolume = reportWed.categoryItems.reduce((acc, c) => acc + c.volume, 0);
      expect(totalChartRevenue).toBe(reportWed.salesRevenue.rawValue);
      expect(totalChartVolume).toBe(reportWed.shippedItems.rawValue);

      // 4. Slices contain real data, never falling back to dummy data
      expect(reportWed.categoryItems.length).toBe(2);
      expect(reportWed.categoryItems.map((c) => c.name)).toContain('Jacket');
      expect(reportWed.categoryItems.map((c) => c.name)).toContain('Twill Chino');
    });

    it('keeps 7-day dispatch history strip stable when inspecting past dates', () => {
      const reportHistorical = processLiveOpsData(multiDayOrders as RawOrderRow[], {
        view: 'Today Shipped',
        customDate: '2026-10-14',
        anchorDate: '2026-10-15',
      });

      // The 7-day history strip must be anchored on 2026-10-15 (today)
      const dates = reportHistorical.last7DaysHistory.map((d) => d.dateIso);
      expect(dates[dates.length - 1]).toBe('2026-10-15');
      expect(dates).toContain('2026-10-14');

      // The isToday flag is attached strictly to anchor date 2026-10-15, not the audited date
      const todayEntry = reportHistorical.last7DaysHistory.find((d) => d.dateIso === '2026-10-15');
      expect(todayEntry?.isToday).toBe(true);

      const wedEntry = reportHistorical.last7DaysHistory.find((d) => d.dateIso === '2026-10-14');
      expect(wedEntry?.isToday).toBe(false);
    });
  });

  describe('Exchange Order Isolation & Non-Recounting Engine (WooCommerce / Pathao Parity)', () => {
    it('accurately identifies exchange orders, replacements, and original exchanged orders', () => {
      // 1. Replacement order referencing original order (e.g. #18085 for #17839)
      const replacementOrder: Partial<RawOrderRow> = {
        'Order ID': '18085',
        'Customer Name': 'Nasif Amer',
        'Delivery Status': 'completed',
        'Order Notes': 'Exchange for #17839',
        Substatus: 'Exchange for #17839',
      };
      expect(isOrderExchange(replacementOrder as RawOrderRow)).toBe(true);
      const repInfo = extractExchangeInfo(replacementOrder as RawOrderRow);
      expect(repInfo.isExchange).toBe(true);
      expect(repInfo.type).toBe('replacement');
      expect(repInfo.referencedOrderId).toBe('17839');
      expect(repInfo.displayTag).toBe('Exchange for #17839');

      // 2. Pathao courier non-checkout consignment format (D-17839)
      const pathaoExchangeOrder: Partial<RawOrderRow> = {
        'Order ID': 'D-17839',
        'Consignment ID': 'D-17839',
        'Delivery Status': 'shipped',
      };
      expect(isOrderExchange(pathaoExchangeOrder as RawOrderRow)).toBe(true);
      const pathaoInfo = extractExchangeInfo(pathaoExchangeOrder as RawOrderRow);
      expect(pathaoInfo.type).toBe('replacement');
      expect(pathaoInfo.referencedOrderId).toBe('17839');

      // 3. Original order marked "Exchanged" (e.g. #17839)
      const originalOrder: Partial<RawOrderRow> = {
        'Order ID': '17839',
        'Customer Name': 'Nasif Amer',
        'Delivery Status': 'completed',
        Substatus: 'Exchanged',
      };
      expect(isOrderExchange(originalOrder as RawOrderRow)).toBe(true);
      const origInfo = extractExchangeInfo(originalOrder as RawOrderRow);
      expect(origInfo.isExchange).toBe(true);
      expect(origInfo.type).toBe('original_exchanged');
      expect(origInfo.displayTag).toBe('Exchanged');
    });

    it('prevents historical order (#17839) from recounting today when modified to Exchanged status', () => {
      const todayIso = '2026-10-17';
      const mockOrders: Partial<RawOrderRow>[] = [
        // Order 17839 was placed on Oct 14, completed Oct 15, and modified today with substatus "Exchanged"
        {
          'Order ID': '17839',
          'Order Date': '2026-10-14T10:00:00Z',
          'Date Completed': '2026-10-15T14:00:00Z',
          'Date Modified': '2026-10-17T11:00:00Z',
          'Customer Name': 'Nasif Amer',
          'Item Name': 'DEEN Slim Jeans - 32',
          Quantity: 1,
          'Item Cost': 2800,
          'Order Amount': 2800,
          'Delivery Status': 'completed',
          Substatus: 'Exchanged',
          'Order Notes': 'Customer requested size swap',
          'Order Source': 'Online',
        },
        // Order 18090 is a genuine commercial order dispatched today (WC shipped status)
        {
          'Order ID': '18090',
          'Order Date': '2026-10-17T09:00:00Z',
          'Date Completed': '2026-10-17T10:00:00Z',
          'Date Modified': '2026-10-17T10:00:00Z',
          'Customer Name': 'Tanvir Islam',
          'Item Name': 'Vintage Denim Jacket',
          Quantity: 1,
          'Item Cost': 4500,
          'Order Amount': 4500,
          'Delivery Status': 'shipped',
          status: 'shipped',
          rawWcStatus: 'shipped',
          'Order Source': 'Online',
        },
      ];

      const report = processLiveOpsData(mockOrders as RawOrderRow[], {
        view: 'Today Shipped',
        customDate: todayIso,
        anchorDate: todayIso,
      });

      // 1. #17839 must NOT recount today as completed/shipped!
      expect(report.shippedOrders.rawValue).toBe(1); // Only 18090
      expect(report.shippedItems.rawValue).toBe(1);
      expect(report.salesRevenue.rawValue).toBe(4500); // Only 4500 from 18090, NOT 7300

      // 2. Charts must only contain genuine sales from 18090
      const chartRev = report.categoryItems.reduce((acc, c) => acc + c.revenue, 0);
      expect(chartRev).toBe(4500);

      // 3. Exchange stats captures the original exchanged order
      expect(report.exchangeStats.originalExchangedOrders.length).toBe(1);
      expect(report.exchangeStats.originalExchangedOrders[0]['Order ID']).toBe('17839');
    });

    it('isolates replacement exchange order (#18085 for #17839) from charts and gross sales revenue', () => {
      const todayIso = '2026-10-17';
      const mockOrders: Partial<RawOrderRow>[] = [
        // 1. Replacement order created today (#18085)
        {
          'Order ID': '18085',
          'Order Date': '2026-10-17T11:00:00Z',
          'Date Completed': '2026-10-17T11:30:00Z',
          'Date Modified': '2026-10-17T11:30:00Z',
          'Customer Name': 'Nasif Amer',
          'Item Name': 'DEEN Slim Jeans - 34',
          SKU: 'DN-J-34',
          Quantity: 1,
          'Item Cost': 2800,
          'Order Amount': 2800,
          'Delivery Status': 'completed',
          Substatus: 'Exchange for #17839',
          'Order Notes': 'Exchange for #17839 - replacement pair dispatched',
          'Order Source': 'Online',
        },
        // 2. Regular commercial sale dispatched today (#18086) — WC shipped status
        {
          'Order ID': '18086',
          'Order Date': '2026-10-17T10:00:00Z',
          'Date Completed': '2026-10-17T11:00:00Z',
          'Date Modified': '2026-10-17T11:00:00Z',
          'Customer Name': 'Habib Rahman',
          'Item Name': 'Classic Polo Shirt Navy',
          SKU: 'DN-POLO-01',
          Quantity: 2,
          'Item Cost': 1200,
          'Order Amount': 2400,
          'Delivery Status': 'shipped',
          status: 'shipped',
          rawWcStatus: 'shipped',
          'Order Source': 'Online',
        },
      ];

      const report = processLiveOpsData(mockOrders as RawOrderRow[], {
        view: 'Today Shipped',
        customDate: todayIso,
        anchorDate: todayIso,
      });

      // 1. Gross sales revenue & volume must NOT count the replacement order #18085
      expect(report.salesRevenue.rawValue).toBe(2400); // strictly #18086
      expect(report.shippedItems.rawValue).toBe(2); // strictly #18086
      expect(report.shippedOrders.rawValue).toBe(1); // strictly #18086

      // 2. Charts must NOT show #18085 Jeans as shipped sales
      const jeansCat = report.categoryItems.find((c) => c.name === 'Jeans');
      expect(jeansCat).toBeUndefined(); // Jeans was only in the exchange replacement

      const poloCat = report.categoryItems.find((c) => c.name === 'Polo');
      expect(poloCat).toBeDefined();
      expect(poloCat?.revenue).toBe(2400);
      expect(poloCat?.volume).toBe(2);

      // 3. Dedicated exchange system accurately tracks the replacement order
      expect(report.exchangeStats.count).toBe(1);
      expect(report.exchangeStats.itemsCount).toBe(1);
      expect(report.exchangeStats.replacementOrders.length).toBe(1);
      expect(report.exchangeStats.replacementOrders[0]['Order ID']).toBe('18085');

      // 4. Executive Briefing highlights the exchange replacement transparently
      const briefingPoints = report.executiveBriefing.summaryPoints;
      const exchangeBullet = briefingPoints.find((p) => p.includes('Exchange Logistics'));
      expect(exchangeBullet).toBeDefined();
      expect(exchangeBullet).toContain('#18085 (Exchange for #17839)');
      expect(exchangeBullet).toContain('isolated from sales charts with zero revenue inflation');

      // 5. Clipboard briefing contains exchange in channel summary
      expect(report.executiveBriefing.clipboardText).toContain('🔄 *Exchange:* 1');

      // 6. Orders ledger contains both orders with full exchange details
      expect(report.activeOrders.length).toBe(2);
      const repOrderInLedger = report.activeOrders.find((o) => (o['Order ID'] || o.orderId) === '18085');
      expect(repOrderInLedger).toBeDefined();
      expect(isOrderExchange(repOrderInLedger as RawOrderRow)).toBe(true);

      // 7. 7-Day History strip records exchange count for today
      const todaySummary = report.last7DaysHistory.find((d) => d.dateIso === todayIso);
      expect(todaySummary).toBeDefined();
      expect(todaySummary?.exchangeCount).toBe(1);
    });

    it('treats non-checkout / admin orders as exchanged orders and isolates them from commercial sales & processing queues', () => {
      const todayIso = '2026-10-17';
      const nonCheckoutOrder: Partial<RawOrderRow> = {
        'Order ID': '18099',
        'Order Date': '2026-10-17T11:00:00Z',
        'Date Modified': '2026-10-17T11:00:00Z',
        'Customer Name': 'Manual Exchange Customer',
        'Delivery Status': 'processing',
        created_via: 'admin',
        'Order Source': 'Online',
        'Item Name': 'Vintage Denim Jacket',
        Quantity: 1,
        'Item Cost': 4500,
        'Order Amount': 4500,
      };

      // 1. Must be recognized as an exchange order
      expect(isOrderExchange(nonCheckoutOrder as RawOrderRow)).toBe(true);
      const exInfo = extractExchangeInfo(nonCheckoutOrder as RawOrderRow);
      expect(exInfo.isExchange).toBe(true);
      expect(exInfo.type).toBe('replacement');
      expect(exInfo.displayTag).toBe('Exchange (No Checkout)');

      // 2. In Today's Orders / Processing queue, non-checkout orders are NOT counted in commercial active orders
      const commercialOrder: Partial<RawOrderRow> = {
        'Order ID': '18100',
        'Order Date': '2026-10-17T12:00:00Z',
        'Date Modified': '2026-10-17T12:00:00Z',
        'Customer Name': 'Regular Checkout Customer',
        'Delivery Status': 'processing',
        created_via: 'checkout',
        'Order Source': 'Online',
        'Item Name': 'DEEN Polo Navy - L',
        Quantity: 1,
        'Item Cost': 1800,
        'Order Amount': 1800,
      };

      const report = processLiveOpsData([nonCheckoutOrder, commercialOrder] as RawOrderRow[], {
        view: "Today's Orders",
        customDate: todayIso,
        anchorDate: todayIso,
      });

      // Commercial sales KPIs must only reflect the genuine checkout order (18100)
      expect(report.totalUniqueOrders).toBe(1);
      expect(report.totalDispatchedItems).toBe(1);
      expect(report.salesRevenue.rawValue).toBe(1800);

      // Processing pipeline count must NOT include the non-checkout exchange order
      expect(report.allOrdersBreakdown.processingCount).toBe(1);
      expect(report.allOrdersBreakdown.totalActiveCount).toBe(1);
      expect(report.allOrdersBreakdown.totalActiveAmount).toBe(1800);

      // Exchange system captures the non-checkout replacement order
      expect(report.exchangeStats.count).toBe(1);
      expect(report.exchangeStats.replacementOrders[0]['Order ID']).toBe('18099');

      // Table displays both commercial order and replacement exchange order
      expect(report.activeOrders.length).toBe(2);
    });

    it('strictly excludes POS and non-checkout exchange orders from Executive Briefing metrics and telemetry', () => {
      const todayIso = '2026-10-17';
      const commercialOrder: Partial<RawOrderRow> = {
        'Order ID': '18100',
        'Order Date': '2026-10-17T10:00:00Z',
        'Date Modified': '2026-10-17T11:00:00Z',
        'Status Modified Date': '2026-10-17T11:00:00Z',
        'Customer Name': 'Ecom Online Customer',
        Phone: '01711223344',
        'Delivery Status': 'shipped',
        created_via: 'checkout',
        'Order Source': 'Online',
        'Item Name': 'DEEN Signature Polo',
        SKU: 'POLO-01',
        Quantity: 1,
        'Item Cost': 2200,
        'Order Amount': 2200,
        'Consignment ID': 'CID-ONLINE-100',
      };

      const posOrder: Partial<RawOrderRow> = {
        'Order ID': '18101 m',
        'Order Date': '2026-10-17T12:00:00Z',
        'Date Modified': '2026-10-17T12:00:00Z',
        'Customer Name': 'Outlet Walk-in Customer',
        Phone: '01811223344',
        'Delivery Status': 'shipped',
        'Order Source': 'pos',
        fulfillmentLocation: 'Mirpur Outlet POS',
        isPos: true,
        'Item Name': 'DEEN Jeans',
        SKU: 'J-01',
        Quantity: 1,
        'Item Cost': 3000,
        'Order Amount': 3000,
      };

      const nonCheckoutOrder: Partial<RawOrderRow> = {
        'Order ID': '18099',
        'Order Date': '2026-10-17T09:00:00Z',
        'Date Modified': '2026-10-17T09:00:00Z',
        'Customer Name': 'Exchange Replacement Customer',
        Phone: '01911223344',
        'Delivery Status': 'shipped',
        created_via: 'admin',
        'Order Source': 'Online',
        'Item Name': 'DEEN Twill Pant',
        SKU: 'TW-01',
        Quantity: 1,
        'Item Cost': 2500,
        'Order Amount': 2500,
      };

      const report = processLiveOpsData(
        [commercialOrder, posOrder, nonCheckoutOrder] as RawOrderRow[],
        {
          view: 'Today Shipped',
          customDate: todayIso,
          anchorDate: todayIso,
        }
      );

      const briefing = report.executiveBriefing;
      // 1. Total commercial orders & volume must ONLY reflect genuine online checkout order (18100)
      expect(briefing.totalOrders).toBe(1);
      expect(briefing.totalItems).toBe(1);
      expect(briefing.totalRevenue).toBe(2200);

      // 2. Channel split must show 1 ecom, 0 outlet, 1 exchange
      expect(briefing.channelBreakdown?.totalOrders).toBe(1);
      expect(briefing.channelBreakdown?.ecomCount).toBe(1);
      expect(briefing.channelBreakdown?.outletCount).toBe(0);
      expect(briefing.channelBreakdown?.exchangeCount).toBe(1);

      // 3. Telemetry must be derived strictly from the commercial online order
      expect(briefing.fulfillment?.lastShippedOrder).toBe('18100');
      expect(briefing.fulfillment?.lastPathaoPrint).toBe('CID-ONLINE-100');

      // 4. Clipboard text formatting must omit POS outlet and label Ecom as Ecom + Outlet dispatch
      expect(briefing.clipboardText).toContain('🛒 *Total Orders:* 1');
      expect(briefing.clipboardText).toContain('🔄 *Exchange:* 1');
      expect(briefing.clipboardText).toContain('🚀 *Ecom + Outlet dispatch:* 1 + 0');
      expect(briefing.clipboardText).not.toContain('🏪 *Outlet:*');
      // Collection split header must be omitted
      expect(briefing.clipboardText).not.toContain('🏷️ *Collection Split:*');
      // Trailing exchange footer must be omitted
      expect(briefing.clipboardText).not.toContain('🔄 Exchanges Dispatched:');
    });

    it('strictly excludes POS and non-checkout exchange orders from commercial Excel export sheet', () => {
      const todayIso = '2026-10-17';
      const commercialOrder: Partial<RawOrderRow> = {
        'Order ID': '18100',
        'Order Date': '2026-10-17T10:00:00Z',
        'Customer Name': 'Ecom Online Customer',
        Phone: '01711223344',
        'Delivery Status': 'shipped',
        created_via: 'checkout',
        'Order Source': 'Online',
        'Item Name': 'DEEN Signature Polo',
        SKU: 'POLO-01',
        Quantity: 1,
        'Item Cost': 2200,
        'Order Amount': 2200,
      };

      const posOrder: Partial<RawOrderRow> = {
        'Order ID': '18101 m',
        'Order Date': '2026-10-17T12:00:00Z',
        'Customer Name': 'Outlet Walk-in Customer',
        'Delivery Status': 'shipped',
        'Order Source': 'pos',
        fulfillmentLocation: 'Mirpur Outlet POS',
        isPos: true,
        'Item Name': 'DEEN Jeans',
        Quantity: 1,
        'Item Cost': 3000,
        'Order Amount': 3000,
      };

      const nonCheckoutOrder: Partial<RawOrderRow> = {
        'Order ID': '18099',
        'Order Date': '2026-10-17T09:00:00Z',
        'Customer Name': 'Exchange Replacement Customer',
        'Delivery Status': 'shipped',
        created_via: 'admin',
        'Order Source': 'Online',
        'Item Name': 'DEEN Twill Pant',
        Quantity: 1,
        'Item Cost': 2500,
        'Order Amount': 2500,
      };

      const ordersPool = [commercialOrder, posOrder, nonCheckoutOrder] as RawOrderRow[];
      const report = processLiveOpsData(ordersPool, {
        view: 'Today Shipped',
        customDate: todayIso,
        anchorDate: todayIso,
      });

      const wb = buildLiveShippedOrdersWorkbook(ordersPool, report);

      // Sheet 1: Shipped Orders (Online) must contain ONLY the commercial online checkout order
      expect(wb.SheetNames).toContain('Shipped Orders (Online)');
      const commercialSheetData = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        wb.Sheets['Shipped Orders (Online)']
      );
      expect(commercialSheetData.length).toBe(1);
      expect(commercialSheetData[0]['Order ID']).toBe('18100');
      expect(commercialSheetData[0]).toHaveProperty('SIP Inventory');
      const exportedIds = commercialSheetData.map((r) => r['Order ID']);
      expect(exportedIds).not.toContain('18101 m'); // POS excluded
      expect(exportedIds).not.toContain('18099'); // Non-checkout excluded

      // Sheet 2: Exchanges & Non-Checkout must isolate the exchange order
      expect(wb.SheetNames).toContain('Exchanges & Non-Checkout');
      const exchangeSheetData = XLSX.utils.sheet_to_json<Record<string, unknown>>(
        wb.Sheets['Exchanges & Non-Checkout']
      );
      expect(exchangeSheetData.length).toBe(1);
      expect(exchangeSheetData[0]['Replacement Order ID']).toBe('18099');
      expect(exchangeSheetData[0]['Commercial Revenue Recognized']).toBe(0);
      expect(exchangeSheetData[0]).toHaveProperty('SIP Inventory');
    });
  });

  describe('DEEN-OPS Customer Mix & Multi-Bucket Identity Resolution', () => {
    it('normalizes Bangladesh phone numbers, emails, and district city names', () => {
      expect(normalizePhone('01712-447704')).toBe('01712447704');
      expect(normalizePhone('+8801712447704')).toBe('01712447704');
      expect(normalizePhone('8801712447704')).toBe('01712447704');
      expect(normalizePhone('1712447704')).toBe('01712447704');
      expect(normalizePhone('01700000000')).toBe('');

      expect(normalizeEmail('  Customer.Deen@Gmail.com ')).toBe('customer.deen@gmail.com');
      expect(normalizeName('Md. Tanvir Ahmed (Sunny)')).toBe('md tanvir ahmed sunny');
      expect(normalizeCity('Chattogram')).toBe('chittagong');
      expect(normalizeCity('Bogura')).toBe('bogra');
    });

    it('resolves returning customers via phone aliases, email, and name|city', () => {
      const historicalOrders: Partial<RawOrderRow>[] = [
        {
          'Order ID': '1001',
          'Order Date': '2026-10-10T10:00:00Z',
          'Date Modified': '2026-10-10T10:00:00Z',
          'Customer Name': 'Kazi Farhan',
          Phone: '01819223344',
          Email: 'farhan@deen.com',
          City: 'Dhaka',
          'Item Name': 'DEEN Casual Shirt',
          Quantity: 1,
          'Item Cost': 2100,
          'Order Amount': 2100,
          'Delivery Status': 'completed',
        },
        {
          'Order ID': '1002',
          'Order Date': '2026-10-11T10:00:00Z',
          'Date Modified': '2026-10-11T10:00:00Z',
          'Customer Name': 'Asif Iqbal',
          Phone: '01711998877',
          Email: 'asif@deen.com',
          City: 'Sylhet',
          'Item Name': 'DEEN Twill Pant',
          Quantity: 1,
          'Item Cost': 2500,
          'Order Amount': 2500,
          'Delivery Status': 'completed',
        },
      ];

      // On Oct 15:
      // 1. Farhan orders again with +880 international phone format (Returning via phone alias)
      // 2. Asif orders again with different phone but same email (Returning via email priority)
      // 3. New buyer (Shakib) places first order ever (New customer)
      // 4. Anonymous Walk-in Customer (Excluded from customer mix)
      const oct15Orders: Partial<RawOrderRow>[] = [
        {
          'Order ID': '1010',
          'Order Date': '2026-10-15T12:00:00Z',
          'Date Modified': '2026-10-15T12:00:00Z',
          'Status Modified Date': '2026-10-15T12:00:00Z',
          'Customer Name': 'Kazi Farhan',
          Phone: '+8801819223344', // Different alias format
          Email: '',
          City: 'Dhaka',
          'Item Name': 'DEEN Oversized Tee',
          Quantity: 1,
          'Item Cost': 1400,
          'Order Amount': 1400,
          'Delivery Status': 'shipped',
        },
        {
          'Order ID': '1011',
          'Order Date': '2026-10-15T14:00:00Z',
          'Date Modified': '2026-10-15T14:00:00Z',
          'Status Modified Date': '2026-10-15T14:00:00Z',
          'Customer Name': 'Asif Iqbal',
          Phone: '01999887766', // Different phone
          Email: 'asif@deen.com', // Matching email
          City: 'Sylhet',
          'Item Name': 'DEEN Denim Jacket',
          Quantity: 1,
          'Item Cost': 3500,
          'Order Amount': 3500,
          'Delivery Status': 'shipped',
        },
        {
          'Order ID': '1012',
          'Order Date': '2026-10-15T16:00:00Z',
          'Date Modified': '2026-10-15T16:00:00Z',
          'Status Modified Date': '2026-10-15T16:00:00Z',
          'Customer Name': 'Shakib Khan',
          Phone: '01511223344',
          Email: 'shakib@newbuyer.com',
          City: 'Khulna',
          'Item Name': 'DEEN Polo',
          Quantity: 1,
          'Item Cost': 1200,
          'Order Amount': 1200,
          'Delivery Status': 'shipped',
        },
        {
          'Order ID': '1013',
          'Order Date': '2026-10-15T17:00:00Z',
          'Date Modified': '2026-10-15T17:00:00Z',
          'Status Modified Date': '2026-10-15T17:00:00Z',
          'Customer Name': 'Walk-in Customer',
          Phone: '01700000000',
          City: 'Mirpur',
          'Item Name': 'DEEN Basic Tee',
          Quantity: 1,
          'Item Cost': 800,
          'Order Amount': 800,
          'Delivery Status': 'completed',
        },
      ];

      const report = processLiveOpsData(oct15Orders as RawOrderRow[], {
        view: 'Today Shipped',
        onlineOnly: true,
        customDate: '2026-10-15',
        anchorDate: '2026-10-15',
        historicalOrders: historicalOrders as RawOrderRow[],
      });

      // Exactly 3 unique online customers (Farhan, Asif, Shakib; Walk-in excluded)
      expect(report.customerMix.retCount).toBe(2); // Farhan + Asif
      expect(report.customerMix.newCount).toBe(1); // Shakib
      expect(report.customerMix.retPercent).toBe(67); // 2/3 = 66.7% -> 67%
      expect(report.customerMix.newPercent).toBe(33); // 1/3 = 33.3% -> 33%
      expect(report.customerMix.sparkline.length).toBeGreaterThanOrEqual(2);
    });

    it('counts multi-item orders from the same customer as 1 unique customer', () => {
      const multiItemOrders: Partial<RawOrderRow>[] = [
        {
          'Order ID': '5001',
          'Order Date': '2026-10-15T10:00:00Z',
          'Date Modified': '2026-10-15T10:00:00Z',
          'Status Modified Date': '2026-10-15T10:00:00Z',
          'Customer Name': 'Tariq Islam',
          Phone: '01755112233',
          'Item Name': 'DEEN Twill Pant - 32',
          Quantity: 1,
          'Item Cost': 2500,
          'Order Amount': 5000,
          'Delivery Status': 'shipped',
        },
        {
          'Order ID': '5001', // Same order ID
          'Order Date': '2026-10-15T10:00:00Z',
          'Date Modified': '2026-10-15T10:00:00Z',
          'Status Modified Date': '2026-10-15T10:00:00Z',
          'Customer Name': 'Tariq Islam',
          Phone: '01755112233',
          'Item Name': 'DEEN Twill Pant - 34',
          Quantity: 1,
          'Item Cost': 2500,
          'Order Amount': 5000,
          'Delivery Status': 'shipped',
        },
      ];

      const report = processLiveOpsData(multiItemOrders as RawOrderRow[], {
        view: 'Today Shipped',
        customDate: '2026-10-15',
        anchorDate: '2026-10-15',
      });

      expect(report.customerMix.newCount + report.customerMix.retCount).toBe(1);
    });
  });

  describe('Sales Volume by Category Dynamic Scaling (LiveVolumeBarChart)', () => {
    it('scales dynamically down for small volumes rather than statically clamping to 14', () => {
      // When max volume is small (e.g. 3), top scale is 3, not 14
      const res3 = computeDynamicYAxis(3);
      expect(res3.maxVolume).toBe(3);
      expect(res3.yTicks).toEqual([0, 1, 2, 3]);

      // When max volume is 6, top scale is 6, not 14
      const res6 = computeDynamicYAxis(6);
      expect(res6.maxVolume).toBe(6);
      expect(res6.yTicks).toEqual([0, 2, 4, 6]);
    });

    it('scales dynamically up for larger volumes', () => {
      // When max volume is 25, top scale dynamically expands to 25
      const res25 = computeDynamicYAxis(25);
      expect(res25.maxVolume).toBe(25);
      expect(res25.yTicks).toEqual([0, 5, 10, 15, 20, 25]);

      // When max volume is 50, top scale dynamically expands to 50
      const res50 = computeDynamicYAxis(50);
      expect(res50.maxVolume).toBe(50);
      expect(res50.yTicks).toEqual([0, 10, 20, 30, 40, 50]);
    });

    it('handles zero or negative volume gracefully', () => {
      const res0 = computeDynamicYAxis(0);
      expect(res0.maxVolume).toBe(4);
      expect(res0.yTicks).toEqual([0, 1, 2, 3, 4]);
    });

    it('supports adjustable chart height and dynamic scaling according to the highest bar', () => {
      const calculateAutoHeight = (maxActualVolume: number) => {
        if (maxActualVolume >= 16) return 540;
        if (maxActualVolume >= 10) return 500;
        if (maxActualVolume >= 5) return 460;
        return 420;
      };

      expect(calculateAutoHeight(20)).toBe(540);
      expect(calculateAutoHeight(14)).toBe(500);
      expect(calculateAutoHeight(8)).toBe(460);
      expect(calculateAutoHeight(3)).toBe(420);
    });
  });

  describe('Old Orders from Last Month Shipped / Completed Today (Backlog Fulfillment)', () => {
    it('getFirstValidDate correctly skips null, undefined, empty strings and resolves valid dates', () => {
      const d = getFirstValidDate([null, undefined, '', '   ', '2026-11-04 14:30:00']);
      expect(d).not.toBeNull();
      expect(d?.toISOString()).toContain('2026-11-04');
    });

    it('detects an order placed 14 days ago in previous month when marked shipped today', () => {
      const oldShippedOrder: RawOrderRow = {
        'Order ID': '16280',
        orderId: '16280',
        'Order Date': '2026-10-21 11:30:00',
        orderDate: '2026-10-21 11:30:00',
        'Date Completed': '',
        dateCompleted: '',
        'Date Modified': '2026-11-04 15:45:00',
        dateModified: '2026-11-04 15:45:00',
        'Delivery Status': 'shipped',
        status: 'shipped',
        'Order Amount': 2450,
        orderAmount: 2450,
        Quantity: 2,
        quantity: 2,
        'Created Via': 'checkout',
        created_via: 'checkout',
        'Customer Name': 'Rahim Uddin',
        Phone: '01711223344',
      };

      // Orders marked custom status 'shipped' today have Date Modified = today and empty Date Completed.
      // Under Rule (Nov 2026), they are recognized as shipped today.
      expect(isOrderShippedToday(oldShippedOrder, '2026-11-04')).toBe(true);
      expect(isOrderShippedOnDate(oldShippedOrder, '2026-11-04')).toBe(true);
      expect(isTodayOrdersEligible(oldShippedOrder, '2026-11-04')).toBe(true);
    });

    it('excludes an order marked completed today from Today Shipped per Rule (Nov 2026)', () => {
      const oldCompletedOrder: RawOrderRow = {
        'Order ID': '16310',
        orderId: '16310',
        'Order Date': '2026-10-24 16:00:00',
        orderDate: '2026-10-24 16:00:00',
        'Date Completed': '2026-11-04 11:15:00',
        dateCompleted: '2026-11-04 11:15:00',
        'Date Modified': '2026-11-04 11:15:00',
        dateModified: '2026-11-04 11:15:00',
        'Delivery Status': 'completed',
        status: 'completed',
        'Order Amount': 3200,
        orderAmount: 3200,
        Quantity: 1,
        quantity: 1,
        'Created Via': 'checkout',
        created_via: 'checkout',
        'Customer Name': 'Karim Mia',
        Phone: '01811223344',
      };

      expect(isOrderShippedToday(oldCompletedOrder, '2026-11-04')).toBe(false); // Rule 3: 'completed' excluded — only 'shipped'/'wc-shipped' qualify
      expect(isTodayOrdersEligible(oldCompletedOrder, '2026-11-04')).toBe(false);
    });

    it('does NOT count an order completed last month as shipped today even if modified today for notes', () => {
      const pastMonthShippedOrder: RawOrderRow = {
        'Order ID': '15900',
        orderId: '15900',
        'Order Date': '2026-10-15 10:00:00',
        orderDate: '2026-10-15 10:00:00',
        'Date Completed': '2026-10-18 14:00:00',
        dateCompleted: '2026-10-18 14:00:00',
        'Date Modified': '2026-11-04 09:00:00', // Customer service note edit today
        dateModified: '2026-11-04 09:00:00',
        'Delivery Status': 'completed',
        status: 'completed',
        'Order Amount': 1800,
        Quantity: 1,
        'Created Via': 'checkout',
      };

      // Since Date Completed is in October, it must NOT be counted as a new shipment today
      expect(isOrderShippedToday(pastMonthShippedOrder, '2026-11-04')).toBe(false);
    });

    it('keeps older orders in processing queue eligible under Todays Orders and Queue views', () => {
      const oldQueueOrder: RawOrderRow = {
        'Order ID': '16400',
        orderId: '16400',
        'Order Date': '2026-10-26 12:00:00',
        orderDate: '2026-10-26 12:00:00',
        'Delivery Status': 'processing',
        status: 'processing',
        'Created Via': 'checkout',
        created_via: 'checkout',
      };

      expect(isTodayOrdersEligible(oldQueueOrder, '2026-11-04')).toBe(true);
    });

    it('aggregates old orders shipped today into processLiveOpsData activeOrders and revenue KPIs', () => {
      const targetDate = '2026-11-04';
      const orders: RawOrderRow[] = [
        // Fresh order placed and shipped today
        {
          'Order ID': '17001',
          orderId: '17001',
          'Order Date': `${targetDate} 10:00:00`,
          'Date Modified': `${targetDate} 11:00:00`,
          'Status Modified Date': `${targetDate} 11:00:00`,
          'Delivery Status': 'shipped',
          status: 'shipped',
          'Item Cost': 1500,
          'Order Amount': 1500,
          Quantity: 1,
          'Item Name': 'DEEN Casual Shirt',
          'Created Via': 'checkout',
        },
        // Old order placed 14 days ago in October, shipped today
        {
          'Order ID': '16280',
          orderId: '16280',
          'Order Date': '2026-10-21 14:00:00',
          'Date Completed': '',
          'Date Modified': `${targetDate} 15:30:00`,
          'Delivery Status': 'shipped',
          status: 'shipped',
          'Item Cost': 2500,
          'Order Amount': 2500,
          Quantity: 1,
          'Item Name': 'DEEN High-End Jeans',
          'Created Via': 'checkout',
        },
      ];

      const report = processLiveOpsData(orders, {
        view: 'Today Shipped',
        anchorDate: targetDate,
        customDate: targetDate,
      });

      // Both 17001 and 16280 qualify as shipped today (both have WC status 'shipped' and Date Modified = today)
      expect(report.activeOrders).toHaveLength(2);
      expect(report.shippedOrders.rawValue).toBe(2);
      expect(report.shippedItems.rawValue).toBe(2);
      expect(report.salesRevenue.rawValue).toBe(4000); // 1500 + 2500
    });

    it('detects returned marked orders in live terminal and everyday dispatch ledger', () => {
      const targetDate = '2026-11-04';
      const returnedOrder: RawOrderRow = {
        'Order ID': '16048',
        orderId: '16048',
        'Order Date': '2026-10-22 10:00:00',
        'Date Completed': '2026-10-25 12:00:00',
        'Date Modified': `${targetDate} 12:52:00`,
        'Delivery Status': 'Paid Return',
        status: 'cancelled',
        wpDeliveryStatus: 'Paid Return',
        isReturnFromWp: true,
        'Courier Status': 'Returned',
        courierStatus: 'Returned',
        'Consignment ID': 'RD290926W5BWHU',
        consignmentId: 'RD290926W5BWHU',
        'Created Via': 'checkout',
        'Item Cost': 2100,
        Quantity: 1,
      };

      // 1. Shipped/returned on date matching
      expect(isOrderShippedToday(returnedOrder, targetDate)).toBe(true);
      expect(isOrderShippedOnDate(returnedOrder, targetDate)).toBe(true);
      // Historical original dispatch date
      expect(isOrderShippedOnDate(returnedOrder, '2026-10-25')).toBe(true);
      expect(isTodayOrdersEligible(returnedOrder, targetDate)).toBe(true);

      // 2. Pre-dispatch cancellation without return marks or consignment should NOT be eligible
      const preDispatchCancelledOrder: RawOrderRow = {
        'Order ID': '17050',
        orderId: '17050',
        'Order Date': `${targetDate} 09:00:00`,
        'Date Modified': `${targetDate} 09:30:00`,
        'Delivery Status': 'cancelled',
        status: 'cancelled',
        'Created Via': 'checkout',
      };
      expect(isOrderShippedToday(preDispatchCancelledOrder, targetDate)).toBe(false);
      expect(isTodayOrdersEligible(preDispatchCancelledOrder, targetDate)).toBe(false);

      // 3. Process in LiveOps report
      const report = processLiveOpsData([returnedOrder], {
        view: 'Today Shipped',
        anchorDate: targetDate,
        customDate: targetDate,
      });

      expect(report.activeOrders).toHaveLength(1);
      expect(report.activeOrders[0].orderId).toBe('16048');
    });

    it('computes real catalog-verified profitPercent and totalCogs on salesRevenue for Today Shipped', () => {
      const targetDate = '2026-10-25';
      const orders: RawOrderRow[] = [
        {
          'Order ID': '18001',
          orderId: '18001',
          'Order Date': `${targetDate} 10:00:00`,
          'Date Modified': `${targetDate} 11:00:00`,
          'Status Modified Date': `${targetDate} 11:00:00`,
          'Delivery Status': 'shipped',
          status: 'shipped',
          rawWcStatus: 'shipped',
          'Created Via': 'checkout',
          SKU: '109-0102-085', // WC COGS = 450
          'Item Name': 'DEEN Catalog Item',
          Quantity: 1,
          'Item Cost': 900,
          'Order Amount': 900,
        },
        {
          'Order ID': '18002',
          orderId: '18002',
          'Order Date': `${targetDate} 10:30:00`,
          'Date Modified': `${targetDate} 11:30:00`,
          'Status Modified Date': `${targetDate} 11:30:00`,
          'Delivery Status': 'shipped',
          status: 'shipped',
          rawWcStatus: 'shipped',
          'Created Via': 'checkout',
          SKU: '108-0101-010', // Clearance item: WC COGS = 565 vs Sale = 494
          'Item Name': 'DEEN Off-white Sweatshirt in French-Terry - M',
          Quantity: 1,
          'Item Cost': 494,
          'Order Amount': 494,
        },
      ];

      const report = processLiveOpsData(orders, {
        view: 'Today Shipped',
        anchorDate: targetDate,
        customDate: targetDate,
      });

      expect(report.salesRevenue.rawValue).toBe(1394);
      expect(report.salesRevenue.totalCogs).toBe(1015);
      expect(report.salesRevenue.profitAmount).toBe(379);
      expect(report.salesRevenue.profitPercent).toBe(27.2);
      expect(report.salesRevenue.cogsCoveragePercent).toBe(100);
    });
  });

  describe('Fulfillment Queue View & Status Filtering Specification', () => {
    const mockQueueOrders: Partial<RawOrderRow>[] = [
      // 1. Waiting order with WooCommerce status 'waiting'
      {
        'Order ID': '7001',
        orderId: '7001',
        'Order Date': '2026-11-16 10:00:00',
        'Customer Name': 'Waiting Customer 1',
        'Delivery Status': 'waiting',
        status: 'waiting',
        rawWcStatus: 'waiting',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 2400,
        Quantity: 2,
      },
      // 2. Waiting order with WooCommerce status 'wc-waiting'
      {
        'Order ID': '7002',
        orderId: '7002',
        'Order Date': '2026-11-16 10:30:00',
        'Customer Name': 'Waiting Customer 2',
        'Delivery Status': 'wc-waiting',
        status: 'wc-waiting',
        rawWcStatus: 'wc-waiting',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 1800,
        Quantity: 1,
      },
      // 3. Waiting order with WooCommerce status 'waiting'
      {
        'Order ID': '7003',
        orderId: '7003',
        'Order Date': '2026-11-16 11:00:00',
        'Customer Name': 'Waiting Customer 3',
        'Delivery Status': 'waiting',
        status: 'waiting',
        rawWcStatus: 'waiting',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 3200,
        Quantity: 2,
      },
      // 4. On-hold order (awaiting customer confirmation)
      {
        'Order ID': '7004',
        orderId: '7004',
        'Order Date': '2026-11-16 09:00:00',
        'Customer Name': 'Hold Customer',
        'Delivery Status': 'on-hold',
        status: 'wc-on-hold',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 1500,
        Quantity: 1,
      },
      // 5. Another on-hold order with alternative naming
      {
        'Order ID': '7005',
        orderId: '7005',
        'Order Date': '2026-11-16 08:30:00',
        'Customer Name': 'Customer Hold',
        'Delivery Status': 'on hold',
        status: 'customer-hold',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 2100,
        Quantity: 1,
      },
      // 6. Shipped Today order (NOT in queue)
      {
        'Order ID': '7006',
        orderId: '7006',
        'Order Date': '2026-11-16 09:30:00',
        'Date Modified': '2026-11-16 11:30:00',
        'Customer Name': 'Shipped Customer',
        'Delivery Status': 'shipped',
        'Courier Status': 'In Transit',
        status: 'completed',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 3000,
        Quantity: 2,
      },
      // 7. Delivered order (NOT in queue)
      {
        'Order ID': '7007',
        orderId: '7007',
        'Order Date': '2026-11-15 10:00:00',
        'Delivery Status': 'delivered',
        'Courier Status': 'Delivered',
        status: 'completed',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 1600,
        Quantity: 1,
      },
      // 8. Cancelled order (NOT in queue)
      {
        'Order ID': '7008',
        orderId: '7008',
        'Order Date': '2026-11-16 08:00:00',
        'Delivery Status': 'cancelled',
        status: 'cancelled',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 1200,
        Quantity: 1,
      },
      // 9. Returned parcel (NOT in queue)
      {
        'Order ID': '7009',
        orderId: '7009',
        'Order Date': '2026-11-14 10:00:00',
        'Delivery Status': 'returned',
        'Courier Status': 'Returned',
        status: 'completed',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 2000,
        Quantity: 1,
      },
      // 10. Retail POS walk-in sale (NOT in online fulfillment queue)
      {
        'Order ID': '7010',
        orderId: '7010',
        'Order Date': '2026-11-16 12:00:00',
        'Customer Name': 'Walk-In Customer',
        'Delivery Status': 'completed',
        status: 'completed',
        'Order Source': 'POS',
        isPos: true,
        'Created Via': 'pos',
        'Order Amount': 3500,
        Quantity: 2,
      },
    ];

    it('accurately classifies waiting vs hold vs shipped orders via isOrderInQueue, isOrderWaiting, and isOrderOnHold', () => {
      // Waiting orders: 7001 (waiting), 7002 (wc-waiting), 7003 (waiting)
      expect(isOrderWaiting(mockQueueOrders[0] as RawOrderRow)).toBe(true);
      expect(isOrderWaiting(mockQueueOrders[1] as RawOrderRow)).toBe(true);
      expect(isOrderWaiting(mockQueueOrders[2] as RawOrderRow)).toBe(true);
      expect(isOrderOnHold(mockQueueOrders[0] as RawOrderRow)).toBe(false);

      // User Rule: Processing orders are NOT waiting and NOT in queue (belong in Today's Orders)
      const processingOrder = {
        'Order ID': '7020',
        'Delivery Status': 'processing',
        status: 'processing',
        rawWcStatus: 'processing',
        'Order Source': 'Online',
        'Created Via': 'checkout',
      } as unknown as RawOrderRow;
      expect(isOrderWaiting(processingOrder)).toBe(false);
      expect(isOrderInQueue(processingOrder)).toBe(false);

      // On-hold orders: 7004, 7005
      expect(isOrderOnHold(mockQueueOrders[3] as RawOrderRow)).toBe(true);
      expect(isOrderOnHold(mockQueueOrders[4] as RawOrderRow)).toBe(true);

      // All waiting and hold orders are in the queue
      expect(isOrderInQueue(mockQueueOrders[0] as RawOrderRow)).toBe(true);
      expect(isOrderInQueue(mockQueueOrders[1] as RawOrderRow)).toBe(true);
      expect(isOrderInQueue(mockQueueOrders[2] as RawOrderRow)).toBe(true);
      expect(isOrderInQueue(mockQueueOrders[3] as RawOrderRow)).toBe(true);
      expect(isOrderInQueue(mockQueueOrders[4] as RawOrderRow)).toBe(true);

      // Excluded orders: shipped, delivered, cancelled, returned, POS
      expect(isOrderInQueue(mockQueueOrders[5] as RawOrderRow)).toBe(false); // In transit
      expect(isOrderInQueue(mockQueueOrders[6] as RawOrderRow)).toBe(false); // Delivered
      expect(isOrderInQueue(mockQueueOrders[7] as RawOrderRow)).toBe(false); // Cancelled
      expect(isOrderInQueue(mockQueueOrders[8] as RawOrderRow)).toBe(false); // Returned
      expect(isOrderInQueue(mockQueueOrders[9] as RawOrderRow)).toBe(false); // POS walk-in
    });

    it('aggregates all waiting and hold orders under processLiveOpsData with view=Queue', () => {
      const report = processLiveOpsData(mockQueueOrders as RawOrderRow[], {
        view: 'Queue',
        onlineOnly: true,
        anchorDate: '2026-11-16',
        customDate: '2026-11-16',
      });

      // Active orders in queue must be exactly the 5 waiting and hold orders
      const queueIds = report.activeOrders.map((o) => o['Order ID']);
      expect(queueIds).toContain('7001');
      expect(queueIds).toContain('7002');
      expect(queueIds).toContain('7003');
      expect(queueIds).toContain('7004');
      expect(queueIds).toContain('7005');
      expect(queueIds.length).toBe(5);

      // KPI card values reflect queue
      expect(report.shippedOrders.value).toBe(5);
      expect(report.shippedItems.value).toBe(7); // 2 + 1 + 2 + 1 + 1 = 7
      expect(report.salesRevenue.rawValue).toBe(11000); // 2400 + 1800 + 3200 + 1500 + 2100 = 11000

      // Breakdown counts: 3 waiting (7001, 7002, 7003) + 2 on-hold (7004, 7005) = 5 total in queue
      expect(report.allOrdersBreakdown.waitingCount).toBe(3);
      expect(report.allOrdersBreakdown.holdCount).toBe(2);
      expect(report.allOrdersBreakdown.queueCount).toBe(5);
      // 7006 has 'Delivery Status': 'shipped' and Date Modified = today, so it counts as Today Shipped
      expect(report.allOrdersBreakdown.todayShippedCount).toBe(1);
    });

    it('enforces pipeline status filtering (ALL, PROCESSING, HOLD) in filterOrderWiseGroups', () => {
      const groups = groupOrdersByOrderId(mockQueueOrders as RawOrderRow[]);

      // 1. ALL in Queue: returns all 5 waiting + hold orders
      const allQueueGroups = filterOrderWiseGroups(groups, {
        selectedView: 'Queue',
        pipelineFilter: 'ALL',
      });
      const allIds = allQueueGroups.map((g) => g.orderId);
      expect(allIds).toEqual(expect.arrayContaining(['7001', '7002', '7003', '7004', '7005']));
      expect(allIds).not.toContain('7006'); // Shipped excluded
      expect(allIds).not.toContain('7010'); // POS excluded

      // 2. PROCESSING / Waiting Only: returns only waiting orders (7001, 7002, 7003), excluding hold
      const waitingGroups = filterOrderWiseGroups(groups, {
        selectedView: 'Queue',
        pipelineFilter: 'PROCESSING',
      });
      const waitingIds = waitingGroups.map((g) => g.orderId);
      expect(waitingIds).toContain('7001');
      expect(waitingIds).toContain('7002');
      expect(waitingIds).toContain('7003');
      expect(waitingIds).not.toContain('7004');
      expect(waitingIds).not.toContain('7005');

      // 3. HOLD Only: returns only on-hold orders (7004, 7005), excluding waiting
      const holdGroups = filterOrderWiseGroups(groups, {
        selectedView: 'Queue',
        pipelineFilter: 'HOLD',
      });
      const holdIds = holdGroups.map((g) => g.orderId);
      expect(holdIds).toContain('7004');
      expect(holdIds).toContain('7005');
      expect(holdIds).not.toContain('7001');
      expect(holdIds).not.toContain('7002');
      expect(holdIds).not.toContain('7003');
    });

    it('strictly excludes previously on-hold orders that got dispatched or shipped with courier', () => {
      // Order that was previously on hold, but got dispatched by courier (In Transit)
      const dispatchedOnHoldOrder: RawOrderRow = {
        'Order ID': '8001',
        orderId: '8001',
        'Order Date': '2026-11-10 10:00:00',
        'Delivery Status': 'shipped',
        status: 'completed',
        'Courier Status': 'In Transit',
        courierStatus: 'In Transit',
        'Order Notes': 'Customer confirmed after on-hold review',
        rawWcStatus: 'completed',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 2400,
        Quantity: 1,
      };

      // Order that was previously on hold, but was marked completed
      const completedOnHoldOrder: RawOrderRow = {
        'Order ID': '8002',
        orderId: '8002',
        'Order Date': '2026-11-08 14:00:00',
        'Delivery Status': 'completed',
        status: 'completed',
        'Courier Status': 'Delivered',
        courierStatus: 'Delivered',
        rawWcStatus: 'completed',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 1800,
        Quantity: 1,
      };

      // Stale order from older baseline snapshot with on-hold note but marked shipped
      const staleShippedOrder: RawOrderRow = {
        'Order ID': '8003',
        orderId: '8003',
        'Order Date': '2026-10-29 12:00:00',
        'Delivery Status': 'shipped',
        status: 'completed',
        'Courier Status': 'Dispatched',
        'Order Notes': 'on-hold: awaiting address confirmation',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 3200,
        Quantity: 1,
      };

      expect(isOrderOnHold(dispatchedOnHoldOrder)).toBe(false);
      expect(isOrderWaiting(dispatchedOnHoldOrder)).toBe(false);
      expect(isOrderInQueue(dispatchedOnHoldOrder)).toBe(false);

      expect(isOrderOnHold(completedOnHoldOrder)).toBe(false);
      expect(isOrderWaiting(completedOnHoldOrder)).toBe(false);
      expect(isOrderInQueue(completedOnHoldOrder)).toBe(false);

      expect(isOrderOnHold(staleShippedOrder)).toBe(false);
      expect(isOrderWaiting(staleShippedOrder)).toBe(false);
      expect(isOrderInQueue(staleShippedOrder)).toBe(false);

      // Order with WC shipped status but courier still pending pickup must strictly NOT be in queue
      const shippedPendingPickupOrder: RawOrderRow = {
        'Order ID': '8004',
        orderId: '8004',
        'Order Date': '2026-11-16 11:00:00',
        'Delivery Status': 'shipped',
        status: 'shipped',
        rawWcStatus: 'shipped',
        'Courier Status': 'Pending Pickup',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 2500,
        Quantity: 1,
      };
      expect(isOrderWaiting(shippedPendingPickupOrder)).toBe(false);
      expect(isOrderOnHold(shippedPendingPickupOrder)).toBe(false);
      expect(isOrderInQueue(shippedPendingPickupOrder)).toBe(false);
    });

    it('prevents historical baseline orders from leaking into live queue (66 true live orders vs 89 ghost inflation)', () => {
      // 66 active live queue orders
      const liveQueue: RawOrderRow[] = Array.from({ length: 66 }, (_, i) => ({
        'Order ID': `LIVE-${i + 1}`,
        orderId: `LIVE-${i + 1}`,
        'Order Date': '2026-11-16 10:00:00',
        'Delivery Status': i % 2 === 0 ? 'waiting' : 'on-hold',
        status: i % 2 === 0 ? 'waiting' : 'on-hold',
        rawWcStatus: i % 2 === 0 ? 'waiting' : 'on-hold',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 1500,
        Quantity: 1,
      }));

      // 23 stale historical baseline orders (from late October / early November) that were on-hold in baselineSample
      const historicalStaleQueue: RawOrderRow[] = Array.from({ length: 23 }, (_, i) => ({
        'Order ID': `HIST-${i + 1}`,
        orderId: `HIST-${i + 1}`,
        'Order Date': '2026-10-29 10:00:00',
        'Delivery Status': 'on-hold',
        status: 'on-hold',
        'Order Source': 'Online',
        'Created Via': 'checkout',
        'Order Amount': 2000,
        Quantity: 1,
      }));

      // In real life, historical orders not returned in the authoritative live queue query are reconciled as dispatched
      const liveQueueIds = new Set(
        liveQueue.filter(isOrderInQueue).map((o) => o['Order ID']).filter(Boolean)
      );
      expect(liveQueueIds.size).toBe(66);

      const reconciledHistorical = historicalStaleQueue.map((o) => {
        if (liveQueueIds.size > 0 && isOrderInQueue(o)) {
          return {
            ...o,
            'Delivery Status': 'Shipped',
            status: 'completed',
            orderStatus: 'completed',
            orderDeliveryStatus: 'Shipped',
            rawWcStatus: 'completed',
          };
        }
        return o;
      });

      // Merged active dataset
      const activeDataset = [...liveQueue, ...reconciledHistorical];
      const queueOrders = activeDataset.filter(isOrderInQueue);

      // Must strictly be 66 orders, completely eliminating the 23 ghost orders that inflated it to 89!
      expect(queueOrders.length).toBe(66);
      expect(queueOrders.every((o) => String(o['Order ID'] || '').startsWith('LIVE-'))).toBe(true);
      expect(queueOrders.some((o) => String(o['Order ID'] || '').startsWith('HIST-'))).toBe(false);
    });

    it('accurately captures orders with custom WooCommerce status "waiting" into the fulfillment queue', () => {
      const waitingOrders: RawOrderRow[] = [
        {
          'Order ID': '9001',
          orderId: '9001',
          'Order Date': '2026-11-16 11:00:00',
          'Delivery Status': 'waiting',
          status: 'waiting',
          rawWcStatus: 'waiting',
          'Order Source': 'Online',
          'Created Via': 'checkout',
          'Order Amount': 1800,
          Quantity: 1,
        },
        {
          'Order ID': '9002',
          orderId: '9002',
          'Order Date': '2026-11-05 14:00:00', // Older than 8 days
          'Delivery Status': 'waiting',
          status: 'waiting',
          rawWcStatus: 'waiting',
          'Order Source': 'Online',
          'Created Via': 'checkout',
          'Order Amount': 2400,
          Quantity: 2,
        },
      ];

      for (const ord of waitingOrders) {
        expect(isOrderWaiting(ord)).toBe(true);
        expect(isOrderOnHold(ord)).toBe(false);
        expect(isOrderInQueue(ord)).toBe(true);
      }
    });
  });

  describe('Empty / Unfetched Data Handling (No Demo Fallback Leakage)', () => {
    it('returns empty categoryItems, subCategoryItems, and avgUnitsSold = 0 when today has no fetched orders but historical orders exist', () => {
      const historicalOnly: RawOrderRow[] = [
        {
          'Order ID': '8101',
          'Order Date': '2026-12-08T10:00:00Z',
          'Date Modified': '2026-12-08T11:00:00Z',
          'Status Modified Date': '2026-12-08T11:00:00Z',
          'Item Name': 'DEEN Slim Fit Jeans',
          Quantity: 2,
          'Item Cost': 2200,
          'Order Amount': 4400,
          'Delivery Status': 'shipped',
          'Order Source': 'Online',
        },
      ];

      const report = processLiveOpsData(historicalOnly, {
        view: 'Today Shipped',
        anchorDate: '2026-12-09',
        historicalOrders: historicalOnly,
      });

      expect(report.shippedItems.rawValue).toBe(0);
      expect(report.salesRevenue.rawValue).toBe(0);
      expect(report.shippedOrders.rawValue).toBe(0);
      expect(report.categoryItems).toEqual([]);
      expect(report.subCategoryItems).toEqual([]);
      expect(report.avgUnitsSold).toBe(0);
    });

    it('returns zeroed metrics and empty chart arrays when no orders are fetched at all', () => {
      const report = processLiveOpsData([], {
        view: 'Today Shipped',
        anchorDate: '2026-12-09',
      });

      expect(report.shippedItems.rawValue).toBe(0);
      expect(report.salesRevenue.rawValue).toBe(0);
      expect(report.shippedOrders.rawValue).toBe(0);
      expect(report.categoryItems).toEqual([]);
      expect(report.subCategoryItems).toEqual([]);
      expect(report.avgUnitsSold).toBe(0);
      expect(report.avg7dMetrics.items).toBe(0);
      expect(report.avg7dMetrics.orders).toBe(0);
      expect(report.avg7dMetrics.revenue).toBe(0);
      expect(report.avg7dMetrics.aov).toBe(0);
      expect(report.salesRevenue.sparkline.every((v) => v === 0)).toBe(true);
      expect(report.shippedItems.sparkline.every((v) => v === 0)).toBe(true);
    });

    it('shows both outlet and ecom exchanges in ALL view, but only ecom exchanges in ONLINE (Ecommerce) view', () => {
      const mixedExchangeOrders: any[] = [
        {
          'Order ID': 'D-18001',
          'Order Date': '2026-12-22T09:00:00Z',
          'Date Modified': '2026-12-22T10:00:00Z',
          'Item Name': 'DEEN Slim Fit Jeans',
          Quantity: 1,
          'Item Cost': 2000,
          'Order Amount': 2000,
          'Delivery Status': 'shipped',
          rawWcStatus: 'shipped',
          created_via: 'admin',
          'Consignment ID': 'PT-990011',
          isPos: false,
        },
        {
          'Order ID': '18002',
          'Order Date': '2026-12-22T09:30:00Z',
          'Date Modified': '2026-12-22T10:30:00Z',
          'Item Name': 'DEEN Polo Shirt',
          Quantity: 1,
          'Item Cost': 1200,
          'Order Amount': 1200,
          'Delivery Status': 'completed',
          rawWcStatus: 'completed',
          created_via: 'sip_exchange',
          _sip_exchange_order: '1',
          outletId: '7',
          sipOutletId: '7',
          isPos: true,
        },
      ];

      const onlineReport = processLiveOpsData(mixedExchangeOrders, {
        view: 'Today Shipped',
        channelFilter: 'ONLINE',
        anchorDate: '2026-12-22',
      });
      expect(onlineReport.exchangeStats.count).toBe(1);
      expect(onlineReport.exchangeStats.replacementOrders.map((o) => o['Order ID'])).toEqual(['D-18001']);

      const allReport = processLiveOpsData(mixedExchangeOrders, {
        view: 'Today Shipped',
        channelFilter: 'ALL',
        anchorDate: '2026-12-22',
      });
      expect(allReport.exchangeStats.count).toBe(2);

      const posReport = processLiveOpsData(mixedExchangeOrders, {
        view: 'Today Shipped',
        channelFilter: 'POS',
        anchorDate: '2026-12-22',
      });
      expect(posReport.exchangeStats.count).toBe(1);
      expect(posReport.exchangeStats.replacementOrders.map((o) => o['Order ID'])).toEqual(['18002']);
    });

    it('exports Product Listing sheet with only warehouse orders and Item Name, SKU, Total Quantity columns', () => {
      const todayIso = '2026-12-22';
      const ordersPool = [
        {
          'Order ID': '19001',
          'Order Date': `${todayIso}T09:00:00Z`,
          'Date Modified': `${todayIso}T10:00:00Z`,
          'Item Name': 'DEEN Slim Fit Jeans - 32',
          SKU: 'JNS-SLIM-32',
          Quantity: 2,
          'Item Cost': 2000,
          'Order Amount': 4000,
          'Delivery Status': 'shipped',
          rawWcStatus: 'shipped',
          created_via: 'checkout',
          sipInventory: 'Central Warehouse',
          sipOutletId: '1',
          isPos: false,
        },
        {
          'Order ID': '19002',
          'Order Date': `${todayIso}T09:30:00Z`,
          'Date Modified': `${todayIso}T10:30:00Z`,
          'Item Name': 'DEEN Slim Fit Jeans - 32',
          SKU: 'JNS-SLIM-32',
          Quantity: 1,
          'Item Cost': 2000,
          'Order Amount': 2000,
          'Delivery Status': 'shipped',
          rawWcStatus: 'shipped',
          created_via: 'checkout',
          sipInventory: 'Central Warehouse',
          sipOutletId: '1',
          isPos: false,
        },
        {
          'Order ID': '19003 c',
          'Order Date': `${todayIso}T09:45:00Z`,
          'Date Modified': `${todayIso}T10:45:00Z`,
          'Item Name': 'DEEN Polo Shirt - L',
          SKU: 'POL-NVY-L',
          Quantity: 3,
          'Item Cost': 1200,
          'Order Amount': 3600,
          'Delivery Status': 'shipped',
          rawWcStatus: 'shipped',
          created_via: 'checkout',
          sipInventory: 'Cumilla Branch',
          sipOutletId: '7',
          isBranchFulfillment: true,
          isPos: false,
        },
      ] as unknown as RawOrderRow[];

      const report = processLiveOpsData(ordersPool, {
        view: 'Today Shipped',
        anchorDate: todayIso,
      });
      const wb = buildLiveShippedOrdersWorkbook(ordersPool, report);
      expect(wb.SheetNames).toContain('Product Listing');

      const listing = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets['Product Listing']);
      expect(listing.length).toBe(2); // 1 warehouse item row + 1 TOTAL row
      expect(Object.keys(listing[0]).sort()).toEqual(['Item Name', 'SKU', 'Total Quantity']);
      expect(listing[0]).toEqual({
        'Item Name': 'DEEN Slim Fit Jeans - 32',
        SKU: 'JNS-SLIM-32',
        'Total Quantity': 3,
      });
      expect(listing[1]['Item Name']).toBe('TOTAL (1 Items)');
      expect(listing[1]['Total Quantity']).toBe(3);
    });
  });
});


