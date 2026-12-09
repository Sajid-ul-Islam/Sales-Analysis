import { describe, it, expect, vi } from 'vitest';
import { runReconciliationEngine } from '@/lib/reconciliationEngine';
import { detectFulfillmentBranch as detectParserBranch, hasMultiParcelSuffix } from '@/lib/reconciliation/parsers';
import { detectFulfillmentBranch as detectOrderBranch } from '@/lib/fulfillmentUtils';
import { matchPartialItemsAdvanced, OrderItemEntry } from '@/lib/subsetSum';
import { computeProductAnalytics } from '@/lib/productAnalytics';
import { processLiveOpsData, isOrderProcessing, isOrderInQueue } from '@/lib/liveOpsProcessor';
import { parseOrderDate, computePeriodMetrics } from '@/lib/dateFilter';
import { isLegacyBaselineSnapshot, runBaselineDatasetLoad } from '@/lib/clientBaselineLoader';
import { syncLiveTerminalData } from '@/lib/sync/liveTerminalSync';
import * as wcClient from '@/lib/woocommerceClient';
import { RawOrderRow, ReconciledOrderRow } from '@/types';

describe('Whole-App Business Logic Audit — Regression Suite', () => {
  describe('1. Exchange Isolation (AGENTS.md §3.1.4)', () => {
    it('isolates EXCHANGE orders from commercial netDeliveredRevenue, grossOrders, grossRevenue, COGS, and skuAnalytics', () => {
      const orders: RawOrderRow[] = [
        {
          'Order ID': '50001',
          'Order Date': '2026-10-18',
          'Customer Name': 'Commercial Buyer',
          'Phone': '01711000001',
          'City': 'Dhaka',
          'SKU': '109-0102-085', // Exact WC COGS = 450
          'Item Name': 'DEEN Catalog Shirt',
          'Quantity': 1,
          'Item Cost': 1000,
          'Order Amount': 1050,
          'Delivery Status': 'delivered',
          'status': 'completed',
          'wpDeliveryStatus': 'Delivered',
        },
        {
          'Order ID': 'D-50001',
          'Order Date': '2026-10-19',
          'Customer Name': 'Commercial Buyer',
          'Phone': '01711000001',
          'City': 'Dhaka',
          'SKU': '109-0102-085',
          'Item Name': 'DEEN Catalog Shirt',
          'Quantity': 1,
          'Item Cost': 1000,
          'Order Amount': 1000,
          'Delivery Status': 'exchange',
          'status': 'exchange',
          'isExchangeFromWp': true,
          'wpDeliveryStatus': 'Exchange',
        },
      ];

      // Use distinct orderId for exchange so both rows exist independently
      orders[1]['Order ID'] = 'D-50099';

      const result = runReconciliationEngine(
        orders,
        [],
        [],
        { excludeAugust: false, excludePOS: false, metaAdCost: 0 },
        [],
        []
      );

      const exchRow = result.reconciledOrders.find(r => r.orderCategory === 'EXCHANGE');
      expect(exchRow).toBeDefined();
      expect(exchRow!.netRevenueImpact).toBe(0);
      expect(exchRow!.actualCogs).toBe(0);
      expect(exchRow!.exchangeValue).toBe(1000);

      // Commercial KPIs must reflect ONLY order 50001 (merchandise GMV = 1000, excluding 50 shipping & exchange)
      expect(result.summary.grossOrders).toBe(1);
      expect(result.summary.fullDeliveredOrders).toBe(1);
      expect(result.summary.grossRevenue).toBe(1000);
      expect(result.summary.netDeliveredRevenue).toBe(1000);
      expect(result.summary.unitEconomics.actualCogs).toBe(450);
      expect(result.summary.totalExchangedOrders).toBe(1);

      const sku = result.skuAnalytics.find(s => s.sku === '109-0102-085');
      expect(sku).toBeDefined();
      expect(sku!.grossQty).toBe(1);
      expect(sku!.deliveredQty).toBe(1);
      expect(sku!.deliveredRevenue).toBe(1000);
    });
  });

  describe('2. Zero Phantom October Courier Fallback Constants', () => {
    it('reports zero courier charges with courierDataMissing=true when no courier manifest is provided', () => {
      const orders: RawOrderRow[] = [
        {
          'Order ID': '50010',
          'Order Date': '2026-10-20',
          'Customer Name': 'Single Buyer',
          'Phone': '01711000010',
          'City': 'Dhaka',
          'SKU': '109-0102-085',
          'Item Name': 'DEEN Shirt',
          'Quantity': 1,
          'Item Cost': 1200,
          'Order Amount': 1250,
          'Delivery Status': 'delivered',
          'status': 'completed',
        },
      ];

      const result = runReconciliationEngine(
        orders,
        [],
        [],
        { excludeAugust: false, excludePOS: false, metaAdCost: 0 },
        [],
        []
      );

      expect(result.summary.courierCost.grossCharge).toBe(0);
      expect(result.summary.courierCost.discount).toBe(0);
      expect(result.summary.courierCost.netCharge).toBe(0);
      expect(result.summary.courierCost.paidReturnCollectedCod).toBe(0);
      expect(result.summary.courierCost.consignmentsCount).toBe(0);
      expect(result.summary.courierCost.courierDataMissing).toBe(true);
    });
  });

  describe('3. Unsettled / In-Transit Orders Not Prematurely Booked as Delivered', () => {
    it('classifies Pathao In Transit and WooCommerce processing/waiting/shipped orders as IN_TRANSIT with 0 delivered revenue', () => {
      const orders: RawOrderRow[] = [
        {
          'Order ID': '50020',
          'Order Date': '2026-10-20',
          'Customer Name': 'In Transit Pathao',
          'Phone': '01711000020',
          'City': 'Dhaka',
          'SKU': 'SKU-TR-1',
          'Item Name': 'Denim Jeans',
          'Quantity': 1,
          'Item Cost': 1800,
          'Order Amount': 1850,
        },
        {
          'Order ID': '50021',
          'Order Date': '2026-10-20',
          'Customer Name': 'WC Processing',
          'Phone': '01711000021',
          'City': 'Dhaka',
          'SKU': 'SKU-TR-2',
          'Item Name': 'Oxford Shirt',
          'Quantity': 1,
          'Item Cost': 1400,
          'Order Amount': 1450,
          'Delivery Status': 'processing',
          'status': 'processing',
        },
      ];

      const pathaoRows: RawOrderRow[] = [
        {
          'Merchant Order ID': '50020',
          'Consignment ID': 'CN-50020',
          'Order Status': 'At Sorting Hub',
          'Collected Amount': 0,
          'Collectable Amount': 1850,
          'Total Fee': 60,
        },
      ];

      const result = runReconciliationEngine(
        orders,
        [],
        [],
        { excludeAugust: false, excludePOS: false, metaAdCost: 0 },
        [],
        pathaoRows
      );

      const r1 = result.reconciledOrders.find(r => r.orderId === '50020');
      const r2 = result.reconciledOrders.find(r => r.orderId === '50021');
      expect(r1?.orderCategory).toBe('IN_TRANSIT');
      expect(r1?.netRevenueImpact).toBe(0);
      expect(r2?.orderCategory).toBe('IN_TRANSIT');
      expect(r2?.netRevenueImpact).toBe(0);

      expect(result.summary.inTransitOrders).toBe(2);
      expect(result.summary.grossOrders).toBe(0);
      expect(result.summary.fullDeliveredOrders).toBe(0);
      expect(result.summary.netDeliveredRevenue).toBe(0);
      expect(result.customerRiskProfiles.length).toBe(0);
    });
  });

  describe('4. COGS-Covered Gross Margin, Ad Spend Proration & CAC Denominator', () => {
    it('computes grossMargin strictly over COGS-covered revenue and includes kept partials in CAC', () => {
      const orders: RawOrderRow[] = [
        {
          'Order ID': '50030',
          'Order Date': '2026-10-18',
          'Customer Name': 'Known SKU Buyer',
          'Phone': '01711000030',
          'City': 'Dhaka',
          'SKU': '109-0102-085', // Exact WC COGS = 450
          'Item Name': 'Catalog Shirt',
          'Quantity': 1,
          'Item Cost': 850,
          'Order Amount': 900,
          'Delivery Status': 'delivered',
          'status': 'completed',
        },
        {
          'Order ID': '50031',
          'Order Date': '2026-10-18',
          'Customer Name': 'Unknown SKU Buyer',
          'Phone': '01711000031',
          'City': 'Dhaka',
          'SKU': 'UNCATALOGED-XYZ-999', // Missing COGS
          'Item Name': 'Custom Piece',
          'Quantity': 1,
          'Item Cost': 1000,
          'Order Amount': 1050,
          'Delivery Status': 'delivered',
          'status': 'completed',
        },
        {
          'Order ID': '50032',
          'Order Date': '2026-10-18',
          'Customer Name': 'Partial Buyer',
          'Phone': '01711000032',
          'City': 'Dhaka',
          'SKU': '109-0502-001', // Management COGS = 120
          'Item Name': 'DEEN Face Mask',
          'Quantity': 1,
          'Item Cost': 280,
          'Order Amount': 1280,
          'Delivery Status': 'partial',
          'status': 'partial',
          'isPartialFromWp': true,
          'pathaoCollectedAmount': 330, // 280 + 50 fee
        },
        {
          'Order ID': '50032',
          'Order Date': '2026-10-18',
          'Customer Name': 'Partial Buyer',
          'Phone': '01711000032',
          'City': 'Dhaka',
          'SKU': 'RETURNED-ITEM-01',
          'Item Name': 'Returned Pants',
          'Quantity': 1,
          'Item Cost': 1000,
          'Order Amount': 1280,
          'Delivery Status': 'partial',
          'status': 'partial',
          'isPartialFromWp': true,
          'pathaoCollectedAmount': 330,
        },
      ];

      // Omitting metaAdCost tests automatic 1-day proration of default 150,000 => 5,000
      const result = runReconciliationEngine(
        orders,
        [],
        [],
        { excludeAugust: false, excludePOS: false },
        [],
        []
      );

      // COGS-covered revenue = 850 + 280 = 1130; actualCogs = 450 + 120 = 570
      // Gross Margin must be 1130 - 570 = 560 (NOT 2130 - 570 = 1560)
      expect(result.summary.unitEconomics.cogsCoveredRevenue).toBe(1130);
      expect(result.summary.unitEconomics.uncoveredCogsRevenue).toBe(1000);
      expect(result.summary.unitEconomics.actualCogs).toBe(570);
      expect(result.summary.unitEconomics.grossMargin).toBe(560);

      // Default 150,000 prorated to 1 day = 5,000
      expect(result.summary.unitEconomics.metaAdCost).toBe(5000);
      // CAC denominator = 2 fullDelivered + 1 partialWithKeptItems = 3 orders
      expect(result.summary.unitEconomics.cac).toBeCloseTo(5000 / 3, 2);
    });
  });

  describe('5. Gross Revenue Multi-Item & Partial Order Fidelity', () => {
    it('sums all items when Order Total Amount is omitted and keeps full invoice total on partial orders', () => {
      const orders: RawOrderRow[] = [
        // Multi-item delivered order WITHOUT Order Total Amount column
        {
          'Order ID': '50040',
          'Order Date': '2026-10-18',
          'Customer Name': 'Multi Buyer',
          'Phone': '01711000040',
          'City': 'Dhaka',
          'SKU': 'SKU-A',
          'Item Name': 'Item A',
          'Quantity': 1,
          'Item Cost': 1000,
          'Delivery Status': 'delivered',
        },
        {
          'Order ID': '50040',
          'Order Date': '2026-10-18',
          'Customer Name': 'Multi Buyer',
          'Phone': '01711000040',
          'City': 'Dhaka',
          'SKU': 'SKU-B',
          'Item Name': 'Item B',
          'Quantity': 2,
          'Item Cost': 750,
          'Delivery Status': 'delivered',
        },
        // Partial order with 2 items totaling 3000 (kept 1000, returned 2000)
        {
          'Order ID': '50041',
          'Order Date': '2026-10-18',
          'Customer Name': 'Partial Buyer',
          'Phone': '01711000041',
          'City': 'Dhaka',
          'SKU': 'SKU-P1',
          'Item Name': 'Shirt',
          'Quantity': 1,
          'Item Cost': 1000,
          'Order Amount': 3000,
          'Delivery Status': 'partial',
          'isPartialFromWp': true,
          'pathaoCollectedAmount': 1050,
        },
        {
          'Order ID': '50041',
          'Order Date': '2026-10-18',
          'Customer Name': 'Partial Buyer',
          'Phone': '01711000041',
          'City': 'Dhaka',
          'SKU': 'SKU-P2',
          'Item Name': 'Jacket',
          'Quantity': 1,
          'Item Cost': 2000,
          'Order Amount': 3000,
          'Delivery Status': 'partial',
          'isPartialFromWp': true,
          'pathaoCollectedAmount': 1050,
        },
      ];

      const result = runReconciliationEngine(
        orders,
        [],
        [],
        { excludeAugust: false, excludePOS: false, metaAdCost: 0 },
        [],
        []
      );

      // Order 50040 = 1000 + 2*750 = 2500; Order 50041 = 3000 -> total grossRevenue = 5500
      expect(result.summary.grossRevenue).toBe(5500);
      // Realized = 2500 (50040) + 1000 (50041 kept) = 3500
      expect(result.summary.netDeliveredRevenue).toBe(3500);
    });
  });

  describe('6. Multi-Parcel Partial COD Preservation & Zero 50% COD Fabrication', () => {
    it('sums collected COD across both delivered and partial parcels in a split order', () => {
      const orders: RawOrderRow[] = [
        {
          'Order ID': '50050',
          'Order Date': '2026-10-18',
          'Customer Name': 'Split Partial Buyer',
          'Phone': '01711000050',
          'City': 'Dhaka',
          'SKU': 'SKU-1',
          'Item Name': 'Jeans',
          'Quantity': 1,
          'Item Cost': 1200,
          'Order Amount': 2700,
        },
        {
          'Order ID': '50050',
          'Order Date': '2026-10-18',
          'Customer Name': 'Split Partial Buyer',
          'Phone': '01711000050',
          'City': 'Dhaka',
          'SKU': 'SKU-2',
          'Item Name': 'Shirt',
          'Quantity': 1,
          'Item Cost': 650,
          'Order Amount': 2700,
        },
        {
          'Order ID': '50050',
          'Order Date': '2026-10-18',
          'Customer Name': 'Split Partial Buyer',
          'Phone': '01711000050',
          'City': 'Dhaka',
          'SKU': 'SKU-3',
          'Item Name': 'Polo',
          'Quantity': 1,
          'Item Cost': 850,
          'Order Amount': 2700,
        },
      ];

      const pathao: RawOrderRow[] = [
        {
          'Merchant Order ID': '50050',
          'Consignment ID': 'CN-A',
          'Order Status': 'Delivered',
          'Collected Amount': 1200,
          'Collectable Amount': 1200,
          'Total Fee': 60,
        },
        {
          'Merchant Order ID': '50050 c',
          'Consignment ID': 'CN-B',
          'Order Status': 'Partial_Delivery',
          'Collected Amount': 650,
          'Collectable Amount': 1500,
          'Total Fee': 60,
        },
      ];

      const result = runReconciliationEngine(
        orders,
        [],
        [],
        { excludeAugust: false, excludePOS: false, metaAdCost: 0 },
        [],
        pathao
      );

      // Total collected = 1200 + 650 = 1850 -> SKU-1 (1200) + SKU-2 (650) kept; SKU-3 (850) returned
      expect(result.summary.netDeliveredRevenue).toBe(1850);
      const returnedSku = result.returnedItems.find(it => it.orderId === '50050');
      expect(returnedSku?.sku).toBe('SKU-3');
    });

    it('flags missing partial COD for manual review instead of fabricating 50% delivered revenue', () => {
      const orders: RawOrderRow[] = [
        {
          'Order ID': '50051',
          'Order Date': '2026-10-18',
          'Customer Name': 'Missing COD Buyer',
          'Phone': '01711000051',
          'City': 'Dhaka',
          'SKU': 'SKU-X',
          'Item Name': 'Item X',
          'Quantity': 1,
          'Item Cost': 1000,
          'Order Amount': 2000,
          'Delivery Status': 'partial',
          'isPartialFromWp': true,
          'pathaoCollectedAmount': 0,
        },
        {
          'Order ID': '50051',
          'Order Date': '2026-10-18',
          'Customer Name': 'Missing COD Buyer',
          'Phone': '01711000051',
          'City': 'Dhaka',
          'SKU': 'SKU-Y',
          'Item Name': 'Item Y',
          'Quantity': 1,
          'Item Cost': 1000,
          'Order Amount': 2000,
          'Delivery Status': 'partial',
          'isPartialFromWp': true,
          'pathaoCollectedAmount': 0,
        },
      ];

      const result = runReconciliationEngine(
        orders,
        [],
        [],
        { excludeAugust: false, excludePOS: false, metaAdCost: 0 },
        [],
        []
      );

      expect(result.summary.netDeliveredRevenue).toBe(0);
      const rows = result.reconciledOrders.filter(r => r.orderId === '50051');
      expect(rows.length).toBe(2);
      expect(rows.every(r => r.requiresManualReview === true)).toBe(true);
      expect(rows.every(r => r.aiAuditTag === 'Unresolved Partial COD')).toBe(true);
    });
  });

  describe('7. Knapsack Solver Reverse-Target & Custom Fee Fallback', () => {
    it('does not invert kept vs returned items when a discount makes total - collectedCod match another SKU price', () => {
      // Order has Shirt (৳800) and Jacket (৳1500), total product cost = ৳2300.
      // Customer kept the Jacket (৳1500) with a ৳50 promo discount -> paid ৳1450 + ৳50 fee = ৳1500 COD.
      // Without reverse-target removal, totalProductCost - collectedCod = 2300 - 1500 = 800 (EXACT_MATCH on Shirt!).
      const items: OrderItemEntry[] = [
        { idx: 0, cost: 800, qty: 1 },  // Shirt (returned)
        { idx: 1, cost: 1500, qty: 1 }, // Jacket (kept)
      ];

      // Collected ৳1500 direct (or ৳1450 + ৳50 fee -> direct COD 1500 matches Jacket 1500)
      const res = matchPartialItemsAdvanced(items, 1500, 2350, 50, 90);
      expect(res.itemAssignments.get(1)?.keptQty).toBe(1);
      expect(res.itemAssignments.get(0)?.returnedQty).toBe(1);

      // Even when collectedCod is ৳1530 (1500 Jacket - 20 discount + 50 fee = 1530 -> 1480 net;
      // complement 2300 - 1500 = 800 would have inverted if reverse target were checked!)
      const resDiscounted = matchPartialItemsAdvanced(items, 1550 - 20, 2350, 50, 90);
      expect(resDiscounted.itemAssignments.get(1)?.keptQty).toBe(1);
      expect(resDiscounted.itemAssignments.get(0)?.returnedQty).toBe(1);
    });

    it('uses configured/calculated delivery fee in Pass 3 fallback instead of hardcoded 90', () => {
      const items: OrderItemEntry[] = [
        { idx: 0, cost: 1000, qty: 1 },
        { idx: 1, cost: 1800, qty: 1 },
      ];
      // Custom outsideFee = 150, orderTotal = 2950 (calculated fee = 150), collectedCod = 1400 -> fallback target = 1250
      const res = matchPartialItemsAdvanced(items, 1400, 2950, 60, 150);
      expect(res.confidence).toBe('CLOSEST_DISCRETE_MATCH');
      expect(res.targetUsed).toBe(1250);
    });
  });

  describe('8 & 9. Fulfillment Classification & Branch Note Hygiene', () => {
    it('classifies created_via="no-checkout" as EXCHANGE (never ONLINE) and standardizes Mirpur Outlet POS', () => {
      const noCheckout = detectOrderBranch({ 'Order ID': '18001', created_via: 'no-checkout' });
      expect(noCheckout.branchCode).toBe('EXCHANGE');
      expect(noCheckout.branchName).toBe('Exchange Replacement');

      const webMirpur = detectOrderBranch({ 'Order ID': '18002 m', created_via: 'checkout' });
      expect(webMirpur.branchCode).toBe('MIRPUR');
      expect(webMirpur.branchName).toBe('Mirpur Outlet POS');
    });

    it('does not misattribute warehouse orders based on customer delivery addresses in notes', () => {
      const mirpurAddr = detectParserBranch('18010', 'Please deliver to Mirpur 10, Road 5 before 5pm');
      expect(mirpurAddr.branch).toBe('Online Store (Central Warehouse)');
      expect(mirpurAddr.suffix).toBe('');

      const sylhetAddr = detectParserBranch('18011', 'Customer lives in Sylhet town near Zindabazar');
      expect(sylhetAddr.branch).toBe('Online Store (Central Warehouse)');

      const explicitBranchNote = detectParserBranch('18012', 'Dispatched from Mirpur branch');
      expect(explicitBranchNote.branch).toBe('Mirpur Outlet POS');
      expect(explicitBranchNote.suffix).toBe('m');

      expect(hasMultiParcelSuffix('Split parcel 18012 m')).toBe(true);
      expect(hasMultiParcelSuffix('Order ID 18012 m')).toBe(true);
    });
  });

  describe('10. Customer Risk Profile & Product Analytics Return/Exchange Hygiene', () => {
    it('does not penalize customers for CANCELLED or EXCHANGE orders', () => {
      const orders: RawOrderRow[] = [
        {
          'Order ID': '50060',
          'Order Date': '2026-10-18',
          'Customer Name': 'Clean Customer',
          'Phone': '01711000060',
          'City': 'Dhaka',
          'SKU': 'SKU-1',
          'Item Name': 'Shirt',
          'Quantity': 1,
          'Item Cost': 1200,
          'Order Amount': 1250,
          'Delivery Status': 'cancelled',
          'isCancelledFromWp': true,
        },
        {
          'Order ID': '50061',
          'Order Date': '2026-10-19',
          'Customer Name': 'Clean Customer',
          'Phone': '01711000060',
          'City': 'Dhaka',
          'SKU': 'SKU-1',
          'Item Name': 'Shirt',
          'Quantity': 1,
          'Item Cost': 1200,
          'Order Amount': 1250,
          'Delivery Status': 'cancelled',
          'isCancelledFromWp': true,
        },
        {
          'Order ID': 'D-50062',
          'Order Date': '2026-10-20',
          'Customer Name': 'Clean Customer',
          'Phone': '01711000060',
          'City': 'Dhaka',
          'SKU': 'SKU-1',
          'Item Name': 'Shirt',
          'Quantity': 1,
          'Item Cost': 1200,
          'Order Amount': 1200,
          'Delivery Status': 'exchange',
          'isExchangeFromWp': true,
        },
      ];

      const result = runReconciliationEngine(
        orders,
        [],
        [],
        { excludeAugust: false, excludePOS: false, metaAdCost: 0 },
        [],
        []
      );

      expect(result.customerRiskProfiles.length).toBe(0);
    });

    it('excludes EXCHANGE/CANCELLED/IN_TRANSIT in computeProductAnalytics and trusts split partial rows', () => {
      const rows: ReconciledOrderRow[] = [
        {
          orderId: '60001',
          lineStatus: 'Primary Item',
          deliveryStatus: 'Exchanged (Exchange)',
          orderCategory: 'EXCHANGE',
          orderDate: new Date('2026-10-15T12:00:00+06:00'),
          customerName: 'A',
          phone: '01700000001',
          city: 'Dhaka',
          districtArea: 'Inside Dhaka',
          sku: '101-001-32',
          itemName: 'DEEN Jeans - 32',
          quantity: 1,
          itemCost: 1500,
          orderAmount: 1500,
          netRevenueImpact: 0,
          paymentMethod: 'COD',
          hasSplitSuffix: false,
          cogsEstimate: 0,
        },
        {
          orderId: '60002',
          lineStatus: 'Primary Item',
          deliveryStatus: 'Cancelled (Pre-Dispatch)',
          orderCategory: 'CANCELLED',
          orderDate: new Date('2026-10-15T12:00:00+06:00'),
          customerName: 'B',
          phone: '01700000002',
          city: 'Dhaka',
          districtArea: 'Inside Dhaka',
          sku: '101-001-32',
          itemName: 'DEEN Jeans - 32',
          quantity: 1,
          itemCost: 1500,
          orderAmount: 1500,
          netRevenueImpact: 0,
          paymentMethod: 'COD',
          hasSplitSuffix: false,
          cogsEstimate: 0,
        },
        // Already-split partial kept row with 2 units discounted from 2000 to 1300
        {
          orderId: '60003',
          lineStatus: 'Primary Item',
          deliveryStatus: 'Delivered (Kept in Partial)',
          orderCategory: 'PARTIAL',
          orderDeliveryStatus: 'Partial',
          itemDeliveryStatus: 'Delivered',
          orderDate: new Date('2026-10-15T12:00:00+06:00'),
          customerName: 'C',
          phone: '01700000003',
          city: 'Dhaka',
          districtArea: 'Inside Dhaka',
          sku: '102-001-L',
          itemName: 'DEEN Shirt - L',
          quantity: 2,
          itemCost: 1000,
          orderAmount: 2000,
          netRevenueImpact: 1300,
          paymentMethod: 'COD',
          hasSplitSuffix: false,
          cogsEstimate: 0,
        },
      ];

      const analytics = computeProductAnalytics(rows);
      expect(analytics.products.find(p => p.title === 'DEEN Jeans')).toBeUndefined();
      const shirt = analytics.products.find(p => p.title === 'DEEN Shirt');
      expect(shirt).toBeDefined();
      expect(shirt!.totalDeliveredUnits).toBe(2);
      expect(shirt!.totalReturnedUnits).toBe(0);
      expect(shirt!.deliveredRevenue).toBe(1300);
    });
  });

  describe('11 & 12. Live Ops Pipeline Multi-Item Amounts & Processing Guards', () => {
    it('sums all line items of multi-item orders in Live Ops pipeline breakdown while counting order once', () => {
      const liveOrders: RawOrderRow[] = [
        {
          'Order ID': '70001',
          'Order Date': '2026-10-20 10:00:00',
          'Delivery Status': 'processing',
          status: 'processing',
          rawWcStatus: 'processing',
          'Created Via': 'checkout',
          'Item Cost': 1200,
          Quantity: 1,
          'Order Amount': 3200,
        },
        {
          'Order ID': '70001',
          'Order Date': '2026-10-20 10:00:00',
          'Delivery Status': 'processing',
          status: 'processing',
          rawWcStatus: 'processing',
          'Created Via': 'checkout',
          'Item Cost': 2000,
          Quantity: 1,
          'Order Amount': 3200,
        },
      ];

      const report = processLiveOpsData(liveOrders, {
        view: 'Today Orders',
        anchorDate: '2026-10-20',
      });

      expect(report.allOrdersBreakdown.processingCount).toBe(1);
      expect(report.allOrdersBreakdown.processingAmount).toBe(3200);
    });

    it('rejects POS, exchange, returned, and in-transit/delivered orders in isOrderProcessing', () => {
      expect(
        isOrderProcessing({
          'Order ID': '70010',
          status: 'processing',
          'Courier Status': 'In Transit',
          'Created Via': 'checkout',
        })
      ).toBe(false);

      expect(
        isOrderProcessing({
          'Order ID': 'D-70011',
          status: 'processing',
          isExchange: true,
        })
      ).toBe(false);

      expect(
        isOrderProcessing({
          'Order ID': '70012',
          status: 'processing',
          'Created Via': 'pos',
          outletId: '2',
        })
      ).toBe(false);

      expect(
        isOrderProcessing({
          'Order ID': '70013',
          status: 'processing',
          'Created Via': 'checkout',
        })
      ).toBe(true);
    });
  });

  describe('13. Dhaka Timezone Pinning on DD/MM/YYYY & Period Metrics Isolation', () => {
    it('parses DD/MM/YYYY timestamps pinned to Asia/Dhaka (+06:00) regardless of host timezone', () => {
      const evening = parseOrderDate('15/10/2026 21:30:00');
      expect(evening).not.toBeNull();
      // 21:30:00+06:00 === 15:30:00.000Z
      expect(evening!.toISOString()).toBe('2026-10-15T15:30:00.000Z');

      const dateOnly = parseOrderDate('15/10/2026');
      expect(dateOnly).not.toBeNull();
      // 12:00:00+06:00 === 06:00:00.000Z
      expect(dateOnly!.toISOString()).toBe('2026-10-15T06:00:00.000Z');
    });

    it('excludes cancelled and exchange orders from commercial period return/delivered metrics', () => {
      const startMs = new Date('2026-10-01T00:00:00+06:00').getTime();
      const endMs = new Date('2026-11-01T00:00:00+06:00').getTime();
      const rows: RawOrderRow[] = [
        { orderId: '80001', orderDate: '2026-10-10', orderAmount: 2000, orderCategory: 'DELIVERED', netRevenueImpact: 1200 },
        { orderId: '80001', orderDate: '2026-10-10', orderAmount: 2000, orderCategory: 'DELIVERED', netRevenueImpact: 800 },
        { orderId: '80002', orderDate: '2026-10-11', orderAmount: 1500, orderCategory: 'CANCELLED', netRevenueImpact: 0 },
        { orderId: 'D-80003', orderDate: '2026-10-12', orderAmount: 1500, orderCategory: 'EXCHANGE', netRevenueImpact: 0 },
      ];

      const metrics = computePeriodMetrics(rows, startMs, endMs, 'Oct', '');
      expect(metrics.totalOrders).toBe(1);
      expect(metrics.deliveredOrders).toBe(1);
      expect(metrics.returnedOrders).toBe(0);
      expect(metrics.exchangeOrders).toBe(1);
      expect(metrics.grossRevenue).toBe(2000);
      expect(metrics.deliveredRevenue).toBe(2000);
    });
  });

  describe('14. No Static Baseline Auto-Load & Ghost Processing Cleanup (18 vs 40)', () => {
    it('identifies legacy baselineSample snapshots while preserving user spreadsheet uploads & live syncs', () => {
      expect(
        isLegacyBaselineSnapshot(
          { orders: [], returns: [], partials: [], exchanges: [], pathaoDelivery: [], sourceName: '📁 Verified Master Ledger (6,191 Orders)' },
          null
        )
      ).toBe(true);
      expect(
        isLegacyBaselineSnapshot(
          { orders: [], returns: [], partials: [], exchanges: [], pathaoDelivery: [], sourceName: 'Custom' },
          'W/"baseline-6191-1-priv"'
        )
      ).toBe(true);
      expect(
        isLegacyBaselineSnapshot(
          { orders: [], returns: [], partials: [], exchanges: [], pathaoDelivery: [], sourceName: '📂 Oct Orders.xlsx (120 rows)' },
          null
        )
      ).toBe(false);
      expect(
        isLegacyBaselineSnapshot(
          { orders: [], returns: [], partials: [], exchanges: [], pathaoDelivery: [], sourceName: '☁️ Live Cloud (45 orders total)' },
          null
        )
      ).toBe(false);
    });

    it('never fetches /api/sample-data when starting cleanly with empty storage', async () => {
      let fetchedSampleData = false;
      const origFetch = globalThis.fetch;
      globalThis.fetch = (async () => {
        fetchedSampleData = true;
        throw new Error('Unexpected fetch to /api/sample-data');
      }) as unknown as typeof fetch;

      let loadedOrdersCount = -1;
      let statusMsg = '';
      try {
        await runBaselineDatasetLoad({
          forceBypassCache: false,
          dateScope: '30d',
          excludeAugust: true,
          excludePOS: true,
          applySampling: (ds) => ds,
          setUploadedDataset: () => {},
          setDataSourceMode: () => {},
          setRawOrders: (o) => { loadedOrdersCount = o.length; },
          setRawPathaoDelivery: () => {},
          setRawReturns: () => {},
          setRawPartials: () => {},
          setRawExchanges: () => {},
          setDataSourceName: () => {},
          setDataProvenance: () => {},
          setStatusMessage: (m) => { statusMsg = m; },
          setIsProcessing: () => {},
          setInitialLoading: () => {},
          computeReconciliation: () => {},
        });
      } finally {
        globalThis.fetch = origFetch;
      }

      expect(fetchedSampleData).toBe(false);
      expect(loadedOrdersCount).toBe(0);
      expect(statusMsg).toContain('Ready');
    });

    it('reconciles stale historical processing ghost orders when live WooCommerce sync runs (18 live + 22 stale -> 18)', async () => {
      const liveWcOrders = Array.from({ length: 18 }, (_, i) => ({
        id: 21000 + i,
        number: String(21000 + i),
        status: 'processing',
        total: '1500',
        date_created: '2026-12-08T09:00:00',
        date_modified: '2026-12-08T09:05:00',
        created_via: 'checkout',
        billing: { first_name: 'Buyer', phone: `017100000${String(i).padStart(2, '0')}`, city: 'Dhaka' },
        line_items: [{ id: i + 1, name: 'DEEN Shirt - L', sku: 'SKU-LIVE', quantity: 1, price: 1500, total: '1500' }],
        meta_data: [],
      }));

      const staleHistoricalOrders: RawOrderRow[] = Array.from({ length: 22 }, (_, i) => ({
        'Order ID': String(20760 + i),
        orderId: String(20760 + i),
        'Order Date': '2026-11-19 11:00:00',
        'Delivery Status': 'processing',
        status: 'processing',
        rawWcStatus: 'processing',
        'Created Via': 'checkout',
        'Order Amount': 1800,
        Quantity: 1,
      }));

      const spyTest = vi.spyOn(wcClient, 'testWooCommerceConnection').mockResolvedValue({
        success: true,
        status: 200,
        message: 'ok',
      });
      const spyFetch = vi.spyOn(wcClient, 'fetchWooCommerceOrders').mockResolvedValue(liveWcOrders as never);

      try {
        const res = await syncLiveTerminalData({
          fetchLiveWc: true,
          activeOrders: staleHistoricalOrders,
          limitConsignments: 0,
        });

        const stillOpen = res.orders.filter(o => isOrderProcessing(o) || isOrderInQueue(o));
        expect(stillOpen.length).toBe(18);
        expect(stillOpen.every(o => Number(o['Order ID']) >= 21000)).toBe(true);
      } finally {
        spyTest.mockRestore();
        spyFetch.mockRestore();
      }
    });
  });
});
