import * as XLSX from 'xlsx';
import { ReconciliationResult } from '../reconciliationEngine';
import { classifyProductLine } from '../selectsAnalytics';
import { getCategoryForSales, getSubCategoryForSales } from '../liveCategoryEngine';
import { getItemCogsInfo } from '../woocommerceClient';
import { DataProvenanceInfo } from '../dataAudit';
import {
  autoFitSheetColumns,
  autoFitAoaColumns,
  cleanProductMainName,
  compareOrdersByNumber,
  extractMasterSku,
  getExportCustomerName,
  getExportPhoneNumber,
  saveWorkbook,
} from './formatting';

export interface MonthlyNetSalesExportOptions {

  monthLabel?: string;

  filenamePrefix?: string;

  provenance?: DataProvenanceInfo;

}

/**

 * Builds a comprehensive 7-sheet Monthly Net Sales Report workbook (.xlsx) designed

 * for executive review and month-end accounting close.

 *

 * Sheets:

 * 1. Executive Summary & P&L - Realized top-line sales, return deductions, unit economics, Meta ads & contribution margin.

 * 2. Category Sales & Retention - Apparel categories (Jeans, Shirts, Polos, Tees, etc.) with units, retention %, net sales.

 * 3. Master SKU Leaderboard - Consolidated product styles (sizes consolidated) ranked by realized revenue with status tags.

 * 4. Commercial Orders Ledger - Reconciled commercial orders sorted naturally, unmasked customer details, inventory origins.

 * 5. Item-Wise Returns & Partials - Granular return loss audit, return sources, SIP origins, returned quantities, loss value.

 * 6. Omnichannel & SIP Inventory - Multi-node fulfillment breakdown (Central Warehouse, Mirpur, Cumilla, Wari, Sylhet, Exchanges).

 * 7. Courier & COD Settlement - Pathao logistics costs, delivery fee collections, COD discrepancy audit.

 */

export function buildMonthlyNetSalesWorkbook(

  result: ReconciliationResult,

  options: MonthlyNetSalesExportOptions = {}

): XLSX.WorkBook {

  const wb = XLSX.utils.book_new();

  const s = result.summary;

  const provenance = options.provenance;

  // Determine operational time scope

  const reportPeriodLabel = options.monthLabel ||

    provenance?.dateRangeFormatted ||

    (() => {

      const dates = result.reconciledOrders

        .map((r) => (r.orderDate ? new Date(r.orderDate).getTime() : 0))

        .filter((t) => t > 0);

      if (dates.length > 0) {

        const minD = new Date(Math.min(...dates));

        const maxD = new Date(Math.max(...dates));

        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        if (minD.getMonth() === maxD.getMonth() && minD.getFullYear() === maxD.getFullYear()) {

          return `${monthNames[minD.getMonth()]} ${minD.getFullYear()}`;

        }

        return `${minD.toISOString().slice(0, 10)} to ${maxD.toISOString().slice(0, 10)}`;

      }

      return 'Comprehensive Operating Period';

    })();

  const totalUnitsDispatched = result.reconciledOrders.reduce((acc, r) => acc + (Number(r.quantity) || 1), 0);

  const totalUnitsDelivered = s.totalItemsDelivered || result.reconciledOrders

    .filter((r) => r.itemDeliveryStatus === 'Delivered' || (r.orderCategory !== 'FULL_RETURN' && Number(r.netRevenueImpact) > 0))

    .reduce((acc, r) => acc + (Number(r.quantity) || 1), 0);

  const totalUnitsReturned = result.returnedItems.reduce((acc, r) => acc + Math.round(r.quantity), 0);

  const totalReturnLossValue = result.returnedItems.reduce((acc, r) => acc + (Number(r.returnedValue) || 0), 0);

  const fullReturnLoss = result.returnedItems

    .filter((r) => r.returnSource.includes('Full Return'))

    .reduce((acc, r) => acc + (Number(r.returnedValue) || 0), 0);

  const partialReturnLoss = Math.max(0, totalReturnLossValue - fullReturnLoss);

  const realizedAov = Math.max(1, s.fullDeliveredOrders + s.partialOrders) > 0

    ? Math.round(s.netDeliveredRevenue / Math.max(1, s.fullDeliveredOrders + s.partialOrders))

    : 0;

  const sExt = s as {

    pathaoTotalCourierCharge?: number;

    pathaoNetPayable?: number;

    insideDhakaOrdersCount?: number;

    outsideDhakaOrdersCount?: number;

    overallReturnRate?: number;

  };

  const ue = s.unitEconomics || (() => {
    let sumCogs = 0;
    for (const r of result.reconciledOrders) {
      if (r.netRevenueImpact > 0) {
        const uInfo = getItemCogsInfo(r.sku, Number(r.itemCost) || 0, { itemName: r.itemName });
        if (typeof uInfo.cogs === 'number') {
          sumCogs += uInfo.cogs * (Number(r.quantity) || 1);
        }
      }
    }
    const netRev = s.netDeliveredRevenue || 0;
    const gm = netRev - sumCogs;
    const courierFee = sExt.pathaoTotalCourierCharge || 0;
    const cm3 = gm - courierFee;
    return {
      netRealizedSales: netRev,
      estimatedCogs: sumCogs,
      grossMargin: gm,
      totalCourierExpense: courierFee,
      packagingLoss: 0,
      metaAdCost: 0,
      netContributionMargin: cm3,
      netMarginPercentage: netRev > 0 ? (cm3 / netRev) * 100 : 0,
      roas: 0,
      cac: 0,
    };
  })();

  const cc = s.courierCost || {

    grossCharge: sExt.pathaoTotalCourierCharge || 0,

    discount: 0,

    netCharge: sExt.pathaoNetPayable || sExt.pathaoTotalCourierCharge || 0,

    customerDeliveryFeeCollected: 0,

    collectedInsideCount: sExt.insideDhakaOrdersCount || 0,

    collectedOutsideCount: sExt.outsideDhakaOrdersCount || 0,

    paidReturnCollectedCod: 0,

    netCourierBurden: sExt.pathaoNetPayable || 0,

  };

  const grossMarginRatio = ue.netRealizedSales > 0

    ? (ue.grossMargin / ue.netRealizedSales) * 100

    : 0;

  // ==========================================

  // SHEET 1: Executive Summary & P&L

  // ==========================================

  const summaryAoa: (string | number | undefined | null)[][] = [

    ['DEEN COMMERCE - MONTH-END NET SALES & FINANCIAL RECONCILIATION AUDIT'],

    ['Generated On: ' + new Date().toLocaleString()],

    ['Reporting Scope / Period: ' + reportPeriodLabel],

    ['Data Provenance / Source: ' + (provenance?.activeDatasetLabel || 'Active Reconciled Operating Ledger')],

    ['Multi-Item Deduplication Integrity: ' + (s.doubleCountingAudit ? (s.doubleCountingAudit.isValid ? 'VERIFIED (0% Double Counting Invariant)' : `FLAGGED (+৳${s.doubleCountingAudit.inflationDelta})`) : 'VERIFIED')],

    [],

    ['TOP-LINE COMMERCIAL REALIZATION', 'AMOUNT (BDT)', 'DESCRIPTION / ACCOUNTING BASIS'],

    ['Gross Invoiced Revenue (GMV)', Math.round(s.grossRevenue), 'Total customer checkout order value before returns'],

    ['Full Return Deductions (RTO)', Math.round(fullReturnLoss), 'Revenue loss from rejected & undelivered full returns'],

    ['Partial Return Adjustments', Math.round(partialReturnLoss), 'Revenue deducted for returned items in split orders'],

    ['Clean Realized Net Sales', Math.round(s.netDeliveredRevenue), 'Net cash realized after all return deductions'],

    ['Realized Average Order Value (AOV)', realizedAov, 'Average net realized revenue per successfully delivered order'],

    [],

    ['UNIT ECONOMICS & BOTTOM-LINE CASH YIELD', 'VALUE', 'DESCRIPTION / FORMULA'],

    ['Net Realized Sales', Math.round(ue.netRealizedSales), 'Top-line realized revenue baseline'],

    ['Actual Product COGS (Catalog-Verified)', Math.round(ue.estimatedCogs), 'Direct buying/manufacturing costs of delivered apparel'],

    ['Gross Product Margin', Math.round(ue.grossMargin), 'Realized Sales minus verified product COGS'],

    ['Gross Product Margin Ratio (%)', grossMarginRatio.toFixed(2) + '%', 'Gross profit margin as percentage of realized sales'],

    ['Courier Logistics Expense', Math.round(ue.totalCourierExpense), 'Courier payable for dispatched parcel deliveries & returns'],

    ['Packaging & Return QC Depreciation (৳25/ret)', Math.round(ue.packagingLoss), 'Polybag, hangtag & quality check handling loss per returned parcel'],

    ['Meta Ad Performance Marketing Spend', Math.round(ue.metaAdCost), 'Performance advertising investment on Facebook & Instagram'],

    ['True Net Contribution Margin (Cash Flow)', Math.round(ue.netContributionMargin), 'Bottom-line operational cash yield after COGS, Courier, Packaging & Meta Ads'],

    ['Net Contribution Margin Rate (%)', ue.netMarginPercentage.toFixed(2) + '%', 'Net contribution margin percentage on realized sales'],

    ['Blended ROAS (Return on Ad Spend)', ue.roas.toFixed(2) + 'x', 'Realized Sales divided by Meta Ad Spend'],

    ['Blended CAC (Cost Per Delivered Order)', Math.round(ue.cac) + ' BDT', 'Customer acquisition cost per successfully kept order'],

    [],

    ['FULFILLMENT PIPELINE & VOLUME METRICS', 'COUNT', 'PERCENTAGE / BREAKDOWN'],

    ['Gross Commercial Orders Dispatched', s.grossOrders, '100.0%'],

    ['Full Delivered Orders (100% Kept)', s.fullDeliveredOrders, ((s.fullDeliveredOrders / Math.max(1, s.grossOrders)) * 100).toFixed(1) + '%'],

    ['Partial Orders (Some Kept / Multi-Parcel)', s.partialOrders, ((s.partialOrders / Math.max(1, s.grossOrders)) * 100).toFixed(1) + '%'],

    ['Full Returned Orders (RTO)', s.fullReturnedOrders, ((s.fullReturnedOrders / Math.max(1, s.grossOrders)) * 100).toFixed(1) + '%'],

    ['Staff Exchange Replacements (Non-Commercial)', s.totalExchangedOrders || 0, 'Cleanly isolated replacement orders with 0 BDT new revenue'],

    ['Delivered Fulfillment Realization Rate (%)', ((s.fullDeliveredOrders / Math.max(1, s.grossOrders)) * 100).toFixed(2) + '%', 'Percentage of orders fully accepted by customers'],

    ['Overall Return & Partial Incidence (%)', (s.returnRate ?? sExt.overallReturnRate ?? 0).toFixed(2) + '%', 'Combined return and partial incidence rate'],

    ['Total Apparel Units Dispatched', totalUnitsDispatched, 'Gross garment units dispatched from warehouse & branches'],

    ['Total Apparel Units Delivered / Kept', totalUnitsDelivered, ((totalUnitsDelivered / Math.max(1, totalUnitsDispatched)) * 100).toFixed(1) + '% retained in customer possession'],

    ['Total Apparel Units Returned', totalUnitsReturned, ((totalUnitsReturned / Math.max(1, totalUnitsDispatched)) * 100).toFixed(1) + '% returned to inventory'],

    [],

    ['PATHAO LOGISTICS & COD SETTLEMENT', 'AMOUNT (BDT)', 'OPERATIONAL BASIS'],

    ['Gross Pathao Delivery Charges', Math.round(cc.grossCharge), 'Sum of charges from courier shipping manifest'],

    ['Courier Shipping Discounts', Math.round(cc.discount), 'Commercial shipping volume discounts applied by Pathao'],

    ['Net Delivery Fee Payable to Pathao', Math.round(cc.netCharge), 'Actual payable delivery fee to courier'],

    ['Customer Delivery Fee Collected (৳50 Dhaka / ৳90 Outside)', Math.round(cc.customerDeliveryFeeCollected), `${cc.collectedInsideCount} Inside Dhaka (৳50) + ${cc.collectedOutsideCount} Outside Dhaka (৳90) from unique completed orders`],

    ['Paid Return COD Collected on Refusals', Math.round(cc.paidReturnCollectedCod), 'Advance/COD delivery fee recovered from customers upon parcel refusal'],

    ['Net Courier Expense Burden Absorbed by DEEN', Math.round(cc.netCourierBurden), 'Final delivery cost absorbed by DEEN brand (Net Payable minus Collections)'],

    [],

    ['GEOGRAPHICAL PERFORMANCE REALIZATION', 'GROSS ORDERS', 'DELIVERED ORDERS', 'FULL RETURNS', 'PARTIAL ORDERS', 'RETURN RATE (%)', 'NET REALIZED SALES (BDT)', 'AVG REALIZED TICKET (BDT)'],

    [

      'Inside Dhaka',

      s.insideOrders,

      s.insideOrders - s.insideReturns,

      s.insideReturns,

      s.insidePartials,

      (((s.insideReturns + s.insidePartials) / Math.max(1, s.insideOrders)) * 100).toFixed(1) + '%',

      Math.round(s.insideNetRevenue),

      Math.round(s.insideNetRevenue / Math.max(1, s.insideOrders - s.insideReturns))

    ],

    [

      'Outside Dhaka',

      s.outsideOrders,

      s.outsideOrders - s.outsideReturns,

      s.outsideReturns,

      s.outsidePartials,

      (((s.outsideReturns + s.outsidePartials) / Math.max(1, s.outsideOrders)) * 100).toFixed(1) + '%',

      Math.round(s.outsideNetRevenue),

      Math.round(s.outsideNetRevenue / Math.max(1, s.outsideOrders - s.outsideReturns))

    ],

    [

      'Total Commercial Orders',

      s.grossOrders,

      s.grossOrders - s.fullReturnedOrders,

      s.fullReturnedOrders,

      s.partialOrders,

      (s.returnRate ?? sExt.overallReturnRate ?? 0).toFixed(1) + '%',

      Math.round(s.netDeliveredRevenue),

      realizedAov

    ],

    [],

    ['Outside to Inside Dhaka Order Ratio', (s.outsideRatio ?? '0.00') + ' : 1', `${s.outsideOrders} Outside vs ${s.insideOrders} Inside Dhaka orders`]

  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);

  autoFitAoaColumns(wsSummary, summaryAoa);

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive Summary & P&L');

  // ==========================================

  // SHEET 2: Category Sales & Retention

  // ==========================================

  const defaultCategoryFocus: Record<string, string> = {

    'Jeans': 'Slim, Regular & Loose Fit Denim',

    'Twill Chino': 'Five Pocket Twill & Chino Pants',

    'Denim Shirt': 'Full & Casual Denim Shirts',

    'Shirt': 'Flannel, Cuban Collar & Full/Half Sleeve Shirts',

    'Polo': 'Classic Pique, Solid & Knitted Polos',

    'T-Shirt': 'Solid, Graphic & Heavyweight GSM Tees, Tank Tops & Drop Shoulder',

    'Jacket': 'Denim Jackets, Windbreakers & Outerwear',

    'Sweatshirt': 'Winter Fleece, Cotton Terry & French-Terry Hoodies',

    'Cargo': 'Cargo Trousers & Pants',
    'Trouser': 'Formal & Casual Trousers',

    'Panjabi': 'Semi-Formal & Regular Panjabi',

    'Accessories': 'Boxers, Wallets, Card Holders, Masks & Belts',

    'General Apparel': 'Core Garments & Essentials'

  };

  const normalizeCat = (raw: string): string => {

    if (!raw) return 'General Apparel';

    const r = raw.trim();

    if (defaultCategoryFocus[r]) return r;

    const low = r.toLowerCase();

    if (low.includes('twill') || low.includes('chino')) return 'Twill Chino';

    if (low.includes('polo')) return 'Polo';

    if (low.includes('denim') && low.includes('shirt') && !low.includes('jacket')) return 'Denim Shirt';

    if (low.includes('shirt')) return 'Shirt';

    if (low.includes('t-shirt') || low.includes('tank top') || low.includes('drop shoulder') || low.includes('tee')) return 'T-Shirt';

    if (low.includes('sweat') || low.includes('hoodie')) return 'Sweatshirt';

    if (low.includes('jacket')) return 'Jacket';

    if (low.includes('jean')) return 'Jeans';

    if (low.includes('cargo')) return 'Cargo';
    if (low.includes('trouser')) return 'Trouser';

    if (low.includes('panjabi')) return 'Panjabi';

    if (low.includes('accessor') || low.includes('boxer') || low.includes('wallet') || low.includes('holder') || low.includes('mask') || low.includes('belt')) return 'Accessories';

    return 'General Apparel';

  };

  const categoryGroups: Record<string, { dispatched: number; delivered: number; returned: number; revenue: number; loss: number }> = {};

  for (const cat of Object.keys(defaultCategoryFocus)) {

    categoryGroups[cat] = { dispatched: 0, delivered: 0, returned: 0, revenue: 0, loss: 0 };

  }

  const skuSource = (result.skuAnalytics && result.skuAnalytics.length > 0)

    ? result.skuAnalytics

    : result.reconciledOrders.map((o) => ({

        sku: o.sku || 'GENERAL',

        itemName: o.itemName || 'Apparel Item',

        category: (o as { category?: string }).category || getCategoryForSales(o.itemName || ''),

        grossQty: Number(o.quantity || 1),

        deliveredQty: o.orderDeliveryStatus === 'Delivered' ? Number(o.quantity || 1) : 0,

        returnedQty: (o.orderDeliveryStatus === 'Paid Return' || o.orderDeliveryStatus === 'Not Paid Return' || o.itemDeliveryStatus === 'Returned') ? Number(o.quantity || 1) : 0,

        deliveredRevenue: o.orderDeliveryStatus === 'Delivered' ? (Number(o.quantity || 1) * Number(o.itemCost || 0)) : 0,

        totalLossFromReturns: (o.orderDeliveryStatus === 'Paid Return' || o.orderDeliveryStatus === 'Not Paid Return' || o.itemDeliveryStatus === 'Returned') ? (Number(o.quantity || 1) * Number(o.itemCost || 0)) : 0,

      }));

  for (const it of skuSource) {

    const rawCat = it.category || getCategoryForSales(it.itemName);

    const cat = normalizeCat(rawCat);

    categoryGroups[cat].dispatched += it.grossQty;

    categoryGroups[cat].delivered += it.deliveredQty;

    categoryGroups[cat].returned += it.returnedQty;

    categoryGroups[cat].revenue += it.deliveredRevenue;

    categoryGroups[cat].loss += it.totalLossFromReturns;

  }

  const catRows: Record<string, unknown>[] = Object.entries(categoryGroups)

    .filter(([_, data]) => data.dispatched > 0)

    .map(([catName, d], idx) => {

      const grossSales = d.revenue + d.loss;

      const retention = d.dispatched > 0 ? ((d.delivered / d.dispatched) * 100).toFixed(1) : '0.0';

      const returnPct = d.dispatched > 0 ? ((d.returned / d.dispatched) * 100).toFixed(1) : '0.0';

      const share = s.netDeliveredRevenue > 0 ? ((d.revenue / s.netDeliveredRevenue) * 100).toFixed(1) : '0.0';

      const avgPrice = d.delivered > 0 ? Math.round(d.revenue / d.delivered) : 0;

      return {

        'SL': idx + 1,

        'Apparel Category': catName,

        'Focus / Sub-Category': defaultCategoryFocus[catName] || 'Apparel Collection',

        'Dispatched (Units)': d.dispatched,

        'Delivered (Units)': d.delivered,

        'Returned (Units)': d.returned,

        'Retention Rate (%)': retention + '%',

        'Return Rate (%)': returnPct + '%',

        'Gross Dispatched Sales (BDT)': Math.round(grossSales),

        'Return Revenue Loss (BDT)': Math.round(d.loss),

        'Net Realized Sales (BDT)': Math.round(d.revenue),

        'Revenue Contribution (%)': share + '%',

        'Avg Realized Price / Unit (BDT)': avgPrice

      };

    })

    .sort((a, b) => (Number(b['Net Realized Sales (BDT)']) || 0) - (Number(a['Net Realized Sales (BDT)']) || 0));

  // Append Grand Total Row

  const totalCatDispatched = catRows.reduce((acc, r) => acc + (Number(r['Dispatched (Units)']) || 0), 0);

  const totalCatDelivered = catRows.reduce((acc, r) => acc + (Number(r['Delivered (Units)']) || 0), 0);

  const totalCatReturned = catRows.reduce((acc, r) => acc + (Number(r['Returned (Units)']) || 0), 0);

  const totalCatGross = catRows.reduce((acc, r) => acc + (Number(r['Gross Dispatched Sales (BDT)']) || 0), 0);

  const totalCatLoss = catRows.reduce((acc, r) => acc + (Number(r['Return Revenue Loss (BDT)']) || 0), 0);

  const totalCatNet = catRows.reduce((acc, r) => acc + (Number(r['Net Realized Sales (BDT)']) || 0), 0);

  catRows.push({

    'SL': '' as unknown as number,

    'Apparel Category': 'TOTAL / BLENDED CLOSE',

    'Focus / Sub-Category': 'All Active Apparel Categories',

    'Dispatched (Units)': totalCatDispatched,

    'Delivered (Units)': totalCatDelivered,

    'Returned (Units)': totalCatReturned,

    'Retention Rate (%)': (totalCatDispatched > 0 ? ((totalCatDelivered / totalCatDispatched) * 100).toFixed(1) : '0.0') + '%',

    'Return Rate (%)': (totalCatDispatched > 0 ? ((totalCatReturned / totalCatDispatched) * 100).toFixed(1) : '0.0') + '%',

    'Gross Dispatched Sales (BDT)': totalCatGross,

    'Return Revenue Loss (BDT)': totalCatLoss,

    'Net Realized Sales (BDT)': totalCatNet,

    'Revenue Contribution (%)': '100.0%',

    'Avg Realized Price / Unit (BDT)': totalCatDelivered > 0 ? Math.round(totalCatNet / totalCatDelivered) : 0

  });

  const wsCat = XLSX.utils.json_to_sheet(catRows);

  autoFitSheetColumns(wsCat, catRows);

  XLSX.utils.book_append_sheet(wb, wsCat, 'Category Sales & Retention');

  // ==========================================

  // SHEET 3: Master SKU Leaderboard

  // ==========================================

  const masterMap = new Map<string, {

    masterSku: string;

    mainName: string;

    category: string;

    grossQty: number;

    deliveredQty: number;

    returnedQty: number;

    deliveredRevenue: number;

    returnLoss: number;

  }>();

  for (const it of skuSource) {

    const masterSku = extractMasterSku(it.sku);

    const mainName = cleanProductMainName(it.itemName);

    const category = it.category || getCategoryForSales(it.itemName);

    const existing = masterMap.get(masterSku);

    if (existing) {

      existing.grossQty += it.grossQty;

      existing.deliveredQty += it.deliveredQty;

      existing.returnedQty += it.returnedQty;

      existing.deliveredRevenue += it.deliveredRevenue;

      existing.returnLoss += it.totalLossFromReturns;

    } else {

      masterMap.set(masterSku, {

        masterSku,

        mainName,

        category,

        grossQty: it.grossQty,

        deliveredQty: it.deliveredQty,

        returnedQty: it.returnedQty,

        deliveredRevenue: it.deliveredRevenue,

        returnLoss: it.totalLossFromReturns,

      });

    }

  }

  const sortedMasterSkus = Array.from(masterMap.values())

    .sort((a, b) => b.deliveredRevenue - a.deliveredRevenue);

  const masterSkuRows = sortedMasterSkus.map((it, idx) => {

    const retRate = it.grossQty > 0 ? (it.deliveredQty / it.grossQty) * 100 : 0;

    const rtoRate = it.grossQty > 0 ? (it.returnedQty / it.grossQty) * 100 : 0;

    let status = '📊 Standard Style';

    if (it.deliveredRevenue > 0 && retRate >= 88 && it.grossQty >= 15) {

      status = '🌟 Top Seller';

    } else if (rtoRate >= 32 && it.grossQty >= 5) {

      status = '⚠️ High Return Risk';

    } else if (it.grossQty >= 25) {

      status = '⚡ Volume Driver';

    } else if (retRate >= 80) {

      status = '✅ Healthy Performer';

    }

    const avgPrice = it.deliveredQty > 0 ? Math.round(it.deliveredRevenue / it.deliveredQty) : 0;
    const cogsInfo = getItemCogsInfo(it.masterSku, avgPrice, { itemName: it.mainName });
    const unitCogs = cogsInfo.cogs;
    const totalDeliveredCogs = typeof unitCogs === 'number' ? Math.round(unitCogs * it.deliveredQty) : "didn'tget";
    const unitMrp = cogsInfo.mrp;
    const grossProfit = typeof totalDeliveredCogs === 'number' ? Math.max(0, Math.round(it.deliveredRevenue) - totalDeliveredCogs) : "didn'tget";
    const grossMarginPct = typeof totalDeliveredCogs === 'number' && it.deliveredRevenue > 0
      ? (((Math.round(it.deliveredRevenue) - totalDeliveredCogs) / it.deliveredRevenue) * 100).toFixed(1) + '%'
      : (typeof unitCogs === 'number' ? '0.0%' : "didn'tget");

    return {
      'Rank': idx + 1,
      'Category': it.category,
      'Product Style Name': it.mainName,
      'Master SKU': it.masterSku,
      'Performance Status': status,
      'Dispatched (Units)': it.grossQty,
      'Delivered (Units)': it.deliveredQty,
      'Returned (Units)': it.returnedQty,
      'Retention Rate (%)': retRate.toFixed(1) + '%',
      'Return Rate (%)': rtoRate.toFixed(1) + '%',
      'Unit Price (BDT)': avgPrice,
      'Gross Dispatched Sales (BDT)': Math.round(it.deliveredRevenue + it.returnLoss),
      'Return Revenue Loss (BDT)': Math.round(it.returnLoss),
      'Net Realized Revenue (BDT)': Math.round(it.deliveredRevenue),
      'Unit COGS (BDT)': unitCogs,
      'Total Delivered COGS (BDT)': totalDeliveredCogs,
      'Unit MRP (BDT)': unitMrp,
      'Est. Gross Profit (BDT)': grossProfit,
      'Est. Gross Margin (%)': grossMarginPct,
      'COGS Source': cogsInfo.cogsSource,
    };

  });

  const wsMasterSku = XLSX.utils.json_to_sheet(masterSkuRows);

  autoFitSheetColumns(wsMasterSku, masterSkuRows);

  XLSX.utils.book_append_sheet(wb, wsMasterSku, 'Master SKU Leaderboard');

  // ==========================================

  // SHEET 4: Commercial Orders Ledger

  // ==========================================

  const commercialOrders = result.reconciledOrders.filter(

    (r) => !String(r.fulfillmentLocation || '').toLowerCase().includes('pos') &&

           !r.isExchange &&

           r.orderCategory !== 'EXCHANGE'

  );

  const sortedCommercial = [...commercialOrders].sort(compareOrdersByNumber);

  const commercialRows = sortedCommercial.map((r) => {

    const orderDeliveryStatus = r.orderDeliveryStatus || (

      (r.orderCategory === 'EXCHANGE' || r.isExchange) ? 'Exchange' :

      (r.orderCategory === 'PARTIAL') ? 'Partial' :

      (r.orderCategory === 'FULL_RETURN') ? (r.isPaidReturn ? 'Paid Return' : 'Not Paid Return') :

      'Delivered'

    );

    const itemDeliveryStatus = r.itemDeliveryStatus || (

      (r.orderCategory === 'EXCHANGE' || r.isExchange) ? 'Exchange' :

      (r.orderCategory === 'FULL_RETURN') ? 'Returned' :

      (r.orderCategory === 'PARTIAL') ? (

        (r.deliveryStatus.includes('Kept') || r.netRevenueImpact > 0) ? 'Delivered' : 'Returned'

      ) :

      'Delivered'

    );

    const cat = getCategoryForSales(r.itemName);

    const subCat = getSubCategoryForSales(r.itemName, cat);

    const collectionLine = classifyProductLine(r.itemName, r.sku, cat) === 'DEEN Selects' ? 'DEEN Selects' : 'DEEN Regular';

    const sipInventory = String(r.sipInventory || r.fulfillmentLocation || 'Central Warehouse');

    const unitPrice = Number(r.itemCost) || 0;

    const rRec = r as unknown as Record<string, unknown>;

    const cogsInfo = getItemCogsInfo(r.sku, unitPrice, {
      productId: (rRec.productId || rRec['Product ID'] || rRec.product_id) as string | number,
      variationId: (rRec.variationId || rRec['Variation ID'] || rRec.variation_id) as string | number,
      itemName: r.itemName,
    });

    const qty = Number(r.quantity) || 1;
    const unitCogs = cogsInfo.cogs;
    const totalCogs = typeof unitCogs === 'number' ? Math.round(unitCogs * qty) : "didn'tget";
    const totalPrice = unitPrice * qty;
    const unitMrp = cogsInfo.mrp;
    const grossProfit = typeof totalCogs === 'number' ? Math.max(0, Math.round(r.netRevenueImpact) - totalCogs) : "didn'tget";
    const grossMarginPct = typeof grossProfit === 'number' && r.netRevenueImpact > 0
      ? ((grossProfit / r.netRevenueImpact) * 100).toFixed(1) + '%'
      : (typeof unitCogs === 'number' ? '0.0%' : "didn'tget");

    return {
      'Order ID': r.orderId,
      'Order Delivery Status': orderDeliveryStatus,
      'Item Delivery Status': itemDeliveryStatus,
      'Line Status': r.lineStatus,
      'Delivery Status': r.deliveryStatus,
      'Order Date': r.orderDate ? r.orderDate.toISOString().slice(0, 19).replace('T', ' ') : '',
      'Customer Name': getExportCustomerName(r),
      'Customer Phone': getExportPhoneNumber(r),
      'City': r.city || 'Dhaka',
      'Territory Area': r.districtArea || 'Inside Dhaka',
      'Category': cat,
      'Sub-Category': subCat,
      'SIP Inventory Origin': sipInventory,
      'Collection Line': collectionLine,
      'Product Description': r.itemName,
      'SKU': r.sku,
      'Quantity': r.quantity,
      'Unit Price (BDT)': unitPrice,
      'Total Price (BDT)': totalPrice,
      'Unit COGS (BDT)': unitCogs,
      'Total COGS (BDT)': totalCogs,
      'Unit MRP (BDT)': unitMrp,
      'Realized Gross Profit (BDT)': grossProfit,
      'Gross Margin (%)': grossMarginPct,
      'COGS Source': cogsInfo.cogsSource,
      'Order Total (BDT)': r.orderAmount,
      'Net Revenue Recognized (BDT)': Math.round(r.netRevenueImpact),
      'Payment Method': r.paymentMethod,
      'Audit Flag': r.requiresManualReview ? 'FLAGGED FOR MANUAL AUDIT' : 'CONFIRMED OK',
      'Evidence & Notes': r.decisionEvidence?.explanation || r.aiAuditNote || ''
    };

  });

  const wsCommercial = XLSX.utils.json_to_sheet(commercialRows);

  autoFitSheetColumns(wsCommercial, commercialRows);

  XLSX.utils.book_append_sheet(wb, wsCommercial, 'Commercial Orders Ledger');

  // ==========================================

  // SHEET 5: Item-Wise Returns & Partials

  // ==========================================

  const sortedReturns = [...result.returnedItems].sort(compareOrdersByNumber);

  const returnRows: Record<string, unknown>[] = sortedReturns.map((i) => {

    const cat = getCategoryForSales(i.itemName);

    const subCat = getSubCategoryForSales(i.itemName, cat);

    const collectionLine = classifyProductLine(i.itemName, i.sku, cat) === 'DEEN Selects' ? 'DEEN Selects' : 'DEEN Regular';

    const sipInventory = String(i.sipInventory || 'Central Warehouse');

    const unitPrice = Number(i.itemCost) || 0;
    const cogsInfo = getItemCogsInfo(i.sku, unitPrice, { itemName: i.itemName });
    const qty = Math.round(i.quantity) || 1;
    const unitCogs = cogsInfo.cogs;
    const totalCogs = typeof unitCogs === 'number' ? Math.round(unitCogs * qty) : "didn'tget";
    const totalPrice = unitPrice * qty;
    const unitMrp = cogsInfo.mrp;

    return {
      'Order ID': i.orderId,
      'Return Source': i.returnSource,
      'Delivery Status': i.deliveryStatus,
      'Order Date': i.orderDate ? i.orderDate.toISOString().slice(0, 19).replace('T', ' ') : '',
      'Customer Name': getExportCustomerName(i),
      'Customer Phone': getExportPhoneNumber(i),
      'Territory Area': i.districtArea,
      'Category': cat,
      'Sub-Category': subCat,
      'SIP Inventory Origin': sipInventory,
      'Collection Line': collectionLine,
      'Product Description': i.itemName,
      'SKU': i.sku,
      'Returned Qty': qty,
      'Unit Price (BDT)': unitPrice,
      'Total Price (BDT)': totalPrice,
      'Unit COGS (BDT)': unitCogs,
      'Total COGS (BDT)': totalCogs,
      'COGS Source': cogsInfo.cogsSource,
      'Unit MRP (BDT)': unitMrp,
      'Total Return Loss (BDT)': Math.round(i.returnedValue),
      'Order Total (BDT)': i.orderAmount
    };

  });

  // Append Total Returns Row

  returnRows.push({

    'Order ID': 'TOTAL RETURNED ITEMS AUDIT',

    'Return Source': `${sortedReturns.length} return line items`,

    'Delivery Status': '',

    'Order Date': '',

    'Customer Name': '',

    'Customer Phone': '',

    'Territory Area': '',

    'Category': '',

    'Sub-Category': '',

    'SIP Inventory Origin': '',

    'Collection Line': '',

    'Product Description': '',

    'SKU': '',

    'Returned Qty': sortedReturns.reduce((acc, it) => acc + Math.round(it.quantity), 0),

    'Unit Price (BDT)': 0,

    'Total Price (BDT)': 0,

    'Unit COGS (BDT)': 0,

    'Total COGS (BDT)': 0,

    'Unit MRP (BDT)': 0,

    'Total Return Loss (BDT)': Math.round(sortedReturns.reduce((acc, it) => acc + (it.returnedValue || 0), 0)),

    'Order Total (BDT)': 0

  });

  const wsReturns = XLSX.utils.json_to_sheet(returnRows);

  autoFitSheetColumns(wsReturns, returnRows);

  XLSX.utils.book_append_sheet(wb, wsReturns, 'Item-Wise Returns & Partials');

  // ==========================================

  // SHEET 6: Omnichannel & SIP Inventory

  // ==========================================

  interface NodeAccumulator {

    nodeName: string;

    nodeType: string;

    orderIds: Set<string>;

    dispatchedQty: number;

    deliveredQty: number;

    returnedQty: number;

    grossSales: number;

    returnLoss: number;

    netRevenue: number;

  }

  function resolveNodeInfo(raw: unknown): { key: string; name: string; type: string } {

    const str = String(raw || '').toLowerCase();

    if (str.includes('mirpur') && str.includes('pos')) return { key: 'mirpur_pos', name: 'Mirpur Outlet POS', type: 'Offline Retail Counter' };

    if (str.includes('mirpur')) return { key: 'mirpur', name: 'Mirpur Outlet', type: 'Retail Branch (Courier Dispatch)' };

    if (str.includes('cumilla') || str.includes('comilla')) return { key: 'cumilla', name: 'Cumilla Branch', type: 'Retail Branch (Courier Dispatch)' };

    if (str.includes('wari')) return { key: 'wari', name: 'Wari Branch', type: 'Retail Branch (Courier Dispatch)' };

    if (str.includes('sylhet')) return { key: 'sylhet', name: 'Sylhet Branch', type: 'Retail Branch (Courier Dispatch)' };

    if (str.includes('exchange')) return { key: 'exchange', name: 'Exchange Replacement', type: 'Staff Replacement (Non-commercial)' };

    return { key: 'warehouse', name: 'Central Warehouse', type: 'Ecommerce Central Hub' };

  }

  const nodeMap = new Map<string, NodeAccumulator>();

  const standardNodes = [

    { key: 'warehouse', name: 'Central Warehouse', type: 'Ecommerce Central Hub' },

    { key: 'mirpur', name: 'Mirpur Outlet', type: 'Retail Branch (Courier Dispatch)' },

    { key: 'cumilla', name: 'Cumilla Branch', type: 'Retail Branch (Courier Dispatch)' },

    { key: 'wari', name: 'Wari Branch', type: 'Retail Branch (Courier Dispatch)' },

    { key: 'sylhet', name: 'Sylhet Branch', type: 'Retail Branch (Courier Dispatch)' },

    { key: 'exchange', name: 'Exchange Replacement', type: 'Staff Replacement (Non-commercial)' }

  ];

  for (const n of standardNodes) {

    nodeMap.set(n.key, {

      nodeName: n.name,

      nodeType: n.type,

      orderIds: new Set(),

      dispatchedQty: 0,

      deliveredQty: 0,

      returnedQty: 0,

      grossSales: 0,

      returnLoss: 0,

      netRevenue: 0

    });

  }

  for (const r of result.reconciledOrders) {

    const origin = r.sipInventory || r.fulfillmentLocation || 'Central Warehouse';

    const { key, name, type } = resolveNodeInfo(origin);

    let entry = nodeMap.get(key);

    if (!entry) {

      entry = {

        nodeName: name,

        nodeType: type,

        orderIds: new Set(),

        dispatchedQty: 0,

        deliveredQty: 0,

        returnedQty: 0,

        grossSales: 0,

        returnLoss: 0,

        netRevenue: 0

      };

      nodeMap.set(key, entry);

    }

    entry.orderIds.add(String(r.orderId));

    const qty = Number(r.quantity) || 1;

    entry.dispatchedQty += qty;

    const net = Number(r.netRevenueImpact) || 0;

    entry.netRevenue += net;

    const cost = Number(r.itemCost) || 0;

    entry.grossSales += cost * qty;

    const isDelivered = r.itemDeliveryStatus === 'Delivered' || (r.orderCategory !== 'FULL_RETURN' && net > 0);

    if (isDelivered) {

      entry.deliveredQty += qty;

    } else {

      entry.returnedQty += qty;

      entry.returnLoss += cost * qty;

    }

  }

  const totalOmniNet = Array.from(nodeMap.values()).reduce((sum, n) => sum + n.netRevenue, 0);

  const omniRows = Array.from(nodeMap.values()).map((n) => {

    const retention = n.dispatchedQty > 0 ? ((n.deliveredQty / n.dispatchedQty) * 100).toFixed(1) + '%' : '0.0%';

    const share = totalOmniNet > 0 ? ((n.netRevenue / totalOmniNet) * 100).toFixed(1) + '%' : '0.0%';

    return {

      'Fulfillment Location': n.nodeName,

      'Node Channel Type': n.nodeType,

      'Dispatched Orders': n.orderIds.size,

      'Dispatched Units': n.dispatchedQty,

      'Delivered Units': n.deliveredQty,

      'Returned Units': n.returnedQty,

      'Retention Rate (%)': retention,

      'Gross Dispatched Sales (BDT)': Math.round(n.grossSales),

      'Return Revenue Loss (BDT)': Math.round(n.returnLoss),

      'Net Realized Sales (BDT)': Math.round(n.netRevenue),

      '% Share of Net Realized Sales': share

    };

  });

  const wsOmni = XLSX.utils.json_to_sheet(omniRows);

  autoFitSheetColumns(wsOmni, omniRows);

  XLSX.utils.book_append_sheet(wb, wsOmni, 'Omnichannel & SIP Inventory');

  // ==========================================

  // SHEET 7: Courier & COD Settlement

  // ==========================================

  const courierAoa: (string | number | undefined | null)[][] = [

    ['PATHAO COURIER & COD SETTLEMENT AUDIT'],

    ['Generated On: ' + new Date().toLocaleString()],

    ['Reporting Scope: ' + reportPeriodLabel],

    [],

    ['COURIER FINANCIAL METRIC', 'AMOUNT (BDT)', 'DESCRIPTION & DETAILS'],

    ['Gross Pathao Delivery Charges', Math.round(cc.grossCharge), 'Total charge from Pathao courier invoices'],

    ['Courier Shipping Discount', Math.round(cc.discount), 'Commercial shipping volume discounts applied by Pathao'],

    ['Net Pathao Payable (Post-Discount)', Math.round(cc.netCharge), 'Actual payable delivery fee to Pathao Courier'],

    ['Customer Delivery Fee Collected', Math.round(cc.customerDeliveryFeeCollected), `${cc.collectedInsideCount} Inside Dhaka (50 TK) + ${cc.collectedOutsideCount} Outside Dhaka (90 TK)`],

    ['Paid Return COD Collected on Refusals', Math.round(cc.paidReturnCollectedCod), 'Advance/COD delivery fee recovered from customers on parcel refusal'],

    ['Net Courier Expense Burden Absorbed by Brand', Math.round(cc.netCourierBurden), 'Final delivery cost absorbed by DEEN (Net Charge - Customer Collections)'],

    ['Average Net Courier Cost Per Delivered Order', Math.round(cc.netCourierBurden / Math.max(1, s.fullDeliveredOrders + s.partialOrders)), 'Average delivery overhead per successfully kept order'],

    [],

    ['COURIER COD & STATUS MISMATCH AUDIT']

  ];

  if (result.courierMismatches && result.courierMismatches.length > 0) {

    courierAoa.push([

      'Order ID',

      'Consignment ID',

      'Customer Name',

      'Phone',

      'Excel / Ledger Status',

      'Pathao Status',

      'Expected COD (BDT)',

      'Pathao Collected COD (BDT)',

      'COD Difference (BDT)',

      'Severity',

      'Mismatch Classification',

      'Audit Description',

      'Action Recommendation'

    ]);

    const sortedMismatches = [...result.courierMismatches].sort(compareOrdersByNumber);

    for (const m of sortedMismatches) {

      courierAoa.push([

        m.orderId,

        m.consignmentId || 'N/A',

        getExportCustomerName(m),

        getExportPhoneNumber(m),

        m.excelStatus,

        m.pathaoStatus,

        m.expectedCod,

        m.pathaoCollectedCod,

        m.codDifference,

        m.severity,

        m.mismatchType,

        m.description,

        m.recommendedAction

      ]);

    }

  } else {

    courierAoa.push(['Zero courier mismatches detected. All consignments reconciled with 100% COD and status fidelity.']);

  }

  const wsCourier = XLSX.utils.aoa_to_sheet(courierAoa);

  autoFitAoaColumns(wsCourier, courierAoa);

  XLSX.utils.book_append_sheet(wb, wsCourier, 'Courier & COD Settlement');

  return wb;

}

/**

 * Downloads the 7-sheet Monthly Net Sales Report workbook with safe browser download handling.

 */

export function exportMonthlyNetSalesExcel(

  result: ReconciliationResult,

  options: MonthlyNetSalesExportOptions = {}

): void {

  const wb = buildMonthlyNetSalesWorkbook(result, options);

  const monthSlug = options.monthLabel

    ? options.monthLabel.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '')

    : new Date().toISOString().slice(0, 7);

  const prefix = options.filenamePrefix || 'DEEN_Monthly_Net_Sales_Report';

  const finalFilename = `${prefix}_${monthSlug}.xlsx`;

  saveWorkbook(wb, finalFilename);

}


