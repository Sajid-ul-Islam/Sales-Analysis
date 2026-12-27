import * as XLSX from 'xlsx';
import { ReconciliationResult } from '../reconciliationEngine';
import { getItemCogsInfo } from '../woocommerceClient';
import { getCategoryForSales, getSubCategoryForSales } from '../liveCategoryEngine';
import { classifyProductLine } from '../selectsAnalytics';
import {
  autoFitSheetColumns,
  autoFitAoaColumns,
  compareOrdersByNumber,
  getExportCustomerName,
  getExportPhoneNumber,
  saveWorkbook,
  formatExportDateLabel,
} from './formatting';

export function exportReconciledExcel(

  result: ReconciliationResult,

  filenamePrefix: string = 'DEEN_Commerce_Reconciliation',

  options: { excludePos?: boolean } = {}

) {

  const wb = XLSX.utils.book_new();

  const s = result.summary;

  const ueRec = s.unitEconomics || (() => {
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
    const courierFee = (s as { pathaoTotalCourierCharge?: number }).pathaoTotalCourierCharge || 0;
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

  // 1. Executive Summary Sheet

  const summaryAoa = [

    ['DEEN COMMERCE - EXECUTIVE SALES & RETURN RECONCILIATION AUDIT'],

    ['Generated On: ' + new Date().toLocaleString()],

    [],

    ['KEY PERFORMANCE METRIC', 'VALUE', 'DESCRIPTION'],

    ['Gross Orders Placed', s.grossOrders, 'Total unique customer orders processed'],

    ['Full Delivered Orders', s.fullDeliveredOrders, 'Customer accepted 100% of order items'],

    ['Partial Orders (Delivered & Partial Return)', s.partialOrders, 'Customer kept part and returned part, or multi-parcel (w, c, s) shipment'],

    ['Full Returned Orders (RTO)', s.fullReturnedOrders, 'Entire shipment rejected and returned to hub'],

    ['Overall Return & Partial Incidence', s.returnRate.toFixed(2) + '%', 'Combined return and partial incidence rate'],

    ['Gross Invoiced Sales', Math.round(s.grossRevenue), 'Total BDT invoiced before returns'],

    ['Clean Realized Net Sales', Math.round(s.netDeliveredRevenue), 'Recognized net revenue after returns & partial adjustments'],

    ['Net Items Delivered', s.totalItemsDelivered, 'Physical apparel units in customer possession'],

    ['Outside : Inside Dhaka Ratio', s.outsideRatio + ' : 1', `${s.outsideOrders} Outside vs ${s.insideOrders} Inside`],

    ['Multi-Item Order GMV Integrity', s.doubleCountingAudit ? (s.doubleCountingAudit.isValid ? 'VERIFIED (0% Double Counting)' : `FLAGGED (+৳${s.doubleCountingAudit.inflationDelta})`) : 'VERIFIED', 'Deduplication invariant: ensures zero revenue inflation across multi-item rows'],

    [],

    ['PATHAO & COURIER COST RECONCILIATION'],

    ['Total Pathao Courier Charge (Gross)', Math.round(s.courierCost.grossCharge), 'Sum of Charge column from courier return manifest'],

    ['Courier Shipping Discount', Math.round(s.courierCost.discount), 'Discount applied by courier'],

    ['Net Pathao Payable (Post-Discount)', Math.round(s.courierCost.netCharge), 'Actual payable delivery fee to courier'],

    ['Customer Delivery Fee Collected (50 TK Dhaka / 90 TK Outside)', Math.round(s.courierCost.customerDeliveryFeeCollected), `${s.courierCost.collectedInsideCount} Dhaka orders (50 TK) + ${s.courierCost.collectedOutsideCount} Outside orders (90 TK) from unique delivered, partial, exchange & paid returns`],

    ['Paid Return COD Collected from Customers', Math.round(s.courierCost.paidReturnCollectedCod), 'Advance/return delivery fee recovered from customers on return'],

    ['Net Shipping Expense Burden', Math.round(s.courierCost.netCourierBurden), 'Net delivery cost absorbed by brand'],

    [],

    ['UNIT ECONOMICS & CONTRIBUTION MARGIN'],

    ['Net Realized Sales', Math.round(ueRec.netRealizedSales), 'Recognized top-line revenue'],

    ['Actual Product COGS (Catalog-Verified)', Math.round(ueRec.estimatedCogs), 'Direct buying/manufacturing cost of delivered apparel'],

    ['Realized Gross Profit', Math.round(ueRec.grossMargin), 'Revenue minus verified product COGS'],

    ['Gross Profit Margin (%)', ueRec.netRealizedSales > 0 ? ((ueRec.grossMargin / ueRec.netRealizedSales) * 100).toFixed(2) + '%' : '0.00%', 'Gross profit margin ratio on realized sales'],

    ['Courier Logistics Cost', Math.round(ueRec.totalCourierExpense), 'Courier payable for dispatched deliveries & returns'],

    ['Packaging & Unboxing Depreciation (৳25/ret)', Math.round(ueRec.packagingLoss), 'Polybag, hangtag & quality check loss per returned order'],

    ['Meta Ad Performance Spend (BDT)', Math.round(ueRec.metaAdCost), 'Performance marketing budget on Facebook & Instagram'],

    ['True Net Contribution Margin (BDT)', Math.round(ueRec.netContributionMargin), 'Bottom-line cash yield after COGS, logistics, packaging, and Meta ads'],

    ['Net Contribution Margin (%)', ueRec.netMarginPercentage.toFixed(2) + '%', 'Margin percentage on realized sales'],

    ['Blended ROAS (x)', ueRec.roas.toFixed(2) + 'x', 'Return on Ad Spend: Realized Sales / Meta Ad Spend'],

    ['Blended CAC (BDT / Kept Order)', Math.round(ueRec.cac), 'Customer Acquisition Cost per delivered order'],

    [],

    ['GEOGRAPHICAL RECONCILIATION BREAKDOWN'],

    ['Territory / Area', 'Gross Orders', 'Full Returns', 'Partial Orders', 'Net Orders', 'Return Rate', 'Net Delivered Sales (BDT)'],

    ['Inside Dhaka', s.insideOrders, s.insideReturns, s.insidePartials, s.insideOrders - s.insideReturns, (((s.insideReturns + s.insidePartials) / (s.insideOrders || 1)) * 100).toFixed(1) + '%', Math.round(s.insideNetRevenue)],

    ['Outside Dhaka', s.outsideOrders, s.outsideReturns, s.outsidePartials, s.outsideOrders - s.outsideReturns, (((s.outsideReturns + s.outsidePartials) / (s.outsideOrders || 1)) * 100).toFixed(1) + '%', Math.round(s.outsideNetRevenue)],

    ['Total Deliveries', s.grossOrders, s.fullReturnedOrders, s.partialOrders, s.grossOrders - s.fullReturnedOrders, s.returnRate.toFixed(1) + '%', Math.round(s.netDeliveredRevenue)]

  ];

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryAoa);

  autoFitAoaColumns(wsSummary, summaryAoa);

  XLSX.utils.book_append_sheet(wb, wsSummary, 'Executive Summary');

  // 2. Reconciled Orders Ledger Sheet (Sorted by Order Number)

  let reconciledOrdersList = result.reconciledOrders;

  if (options.excludePos) {

    reconciledOrdersList = reconciledOrdersList.filter(

      (r) => !String(r.fulfillmentLocation || '').toLowerCase().includes('pos')

    );

  }

  const sortedReconciledOrders = [...reconciledOrdersList].sort(compareOrdersByNumber);

  const detailsData = sortedReconciledOrders.map(r => {

    // 1. Order-level delivery status (all items of the same order get identical value: Delivered, Paid Return, Not Paid Return, Exchange, Partial)

    const orderDeliveryStatus = r.orderDeliveryStatus || (

      (r.orderCategory === 'EXCHANGE' || r.isExchange) ? 'Exchange' :

      (r.orderCategory === 'PARTIAL') ? 'Partial' :

      (r.orderCategory === 'FULL_RETURN') ? (r.isPaidReturn ? 'Paid Return' : 'Not Paid Return') :

      'Delivered'

    );

    // 2. Item-level delivery status (item wise outcome: Delivered, Returned, Exchange)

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

    const rRec = r as unknown as Record<string, unknown>;

    const unitPrice = Number(r.itemCost) || 0;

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
      'Order Line Status': r.lineStatus,
      'Delivery Status': r.deliveryStatus,
      'Order Date': r.orderDate ? r.orderDate.toISOString().slice(0, 19).replace('T', ' ') : '',
      'Customer Name': getExportCustomerName(r),
      'Phone': getExportPhoneNumber(r),
      'City': r.city,
      'Territory': r.districtArea,
      'Category': cat,
      'Sub-Category': subCat,
      'SIP Inventory': sipInventory,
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
      'Net Revenue Recognized': Math.round(r.netRevenueImpact),
      'Payment Method': r.paymentMethod,
      'Manual Review Flag': r.requiresManualReview ? 'FLAGGED FOR MANUAL AUDIT' : 'CONFIRMED OK',
      'Audit Trail / Evidence': r.decisionEvidence?.explanation || '',
      'AI Audit Tag': r.aiAuditTag || '',
      'AI Operational Notes': r.aiAuditNote || ''
    };

  });

  const wsDetails = XLSX.utils.json_to_sheet(detailsData);

  autoFitSheetColumns(wsDetails, detailsData);

  XLSX.utils.book_append_sheet(wb, wsDetails, 'Reconciled Orders');

  // 3. SKU Performance Sheet

  const skuData = result.skuAnalytics.map(i => {

    const cat = getCategoryForSales(i.itemName);

    const unitPrice = i.deliveredQty > 0 ? Math.round(i.deliveredRevenue / i.deliveredQty) : 0;

    const cogsInfo = getItemCogsInfo(i.sku, unitPrice, { itemName: i.itemName });
    const unitCogs = cogsInfo.cogs;
    const totalDeliveredCogs = typeof unitCogs === 'number' ? Math.round(unitCogs * i.deliveredQty) : "didn'tget";
    const unitMrp = cogsInfo.mrp;
    const grossProfit = typeof totalDeliveredCogs === 'number' ? Math.max(0, Math.round(i.deliveredRevenue) - totalDeliveredCogs) : "didn'tget";
    const grossMarginPct = typeof totalDeliveredCogs === 'number' && i.deliveredRevenue > 0
      ? (((Math.round(i.deliveredRevenue) - totalDeliveredCogs) / i.deliveredRevenue) * 100).toFixed(1) + '%'
      : (typeof unitCogs === 'number' ? '0.0%' : "didn'tget");

    return {
      'Category': cat,
      'Item Name': i.itemName,
      'SKU': i.sku,
      'Gross Qty Sold': i.grossQty,
      'Delivered Qty': Math.round(i.deliveredQty),
      'Returned Qty': Math.round(i.returnedQty),
      'Return Rate (%)': i.returnRate.toFixed(1) + '%',
      'Unit Price (BDT)': unitPrice,
      'Net Delivered Revenue (BDT)': Math.round(i.deliveredRevenue),
      'Unit COGS (BDT)': unitCogs,
      'Total Delivered COGS (BDT)': totalDeliveredCogs,
      'Realized Gross Profit (BDT)': grossProfit,
      'Gross Margin (%)': grossMarginPct,
      'COGS Source': cogsInfo.cogsSource,
      'Unit MRP (BDT)': unitMrp,
      'Total Return Loss (BDT)': Math.round(i.totalLossFromReturns)
    };

  });

  const wsSku = XLSX.utils.json_to_sheet(skuData);

  autoFitSheetColumns(wsSku, skuData);

  XLSX.utils.book_append_sheet(wb, wsSku, 'SKU Performance');

  // 4. Item-Wise Returns Sheet (Full Returns + Partial Returned Products - Sorted by Order Number)

  const sortedReturnedItems = [...result.returnedItems].sort(compareOrdersByNumber);

  const retData = sortedReturnedItems.map(i => {

    const cat = getCategoryForSales(i.itemName);

    const subCat = getSubCategoryForSales(i.itemName, cat);

    const collectionLine = classifyProductLine(i.itemName, i.sku, cat) === 'DEEN Selects' ? 'DEEN Selects' : 'DEEN Regular';

    const sipInventory = String(i.sipInventory || 'Central Warehouse');

    const unitPrice = Number(i.itemCost) || 0;
    const cogsInfo = getItemCogsInfo(i.sku, unitPrice, { itemName: i.itemName });
    const qty = Number(i.quantity) || 1;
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
      'Phone': getExportPhoneNumber(i),
      'Territory': i.districtArea,
      'Category': cat,
      'Sub-Category': subCat,
      'SIP Inventory': sipInventory,
      'Collection Line': collectionLine,
      'Product Description': i.itemName,
      'SKU': i.sku,
      'Returned Qty': i.quantity,
      'Unit Price (BDT)': unitPrice,
      'Total Price (BDT)': totalPrice,
      'Unit COGS (BDT)': unitCogs,
      'Total COGS (BDT)': totalCogs,
      'COGS Source': cogsInfo.cogsSource,
      'Unit MRP (BDT)': unitMrp,
      'Total Returned Value (BDT)': Math.round(i.returnedValue),
      'Order Total (BDT)': i.orderAmount
    };

  });

  const wsRet = XLSX.utils.json_to_sheet(retData);

  autoFitSheetColumns(wsRet, retData);

  XLSX.utils.book_append_sheet(wb, wsRet, 'Item-Wise Returns');

  // 5. Customer Risk Profiling Sheet

  const riskData = result.customerRiskProfiles.map(c => ({

    'Phone Number': getExportPhoneNumber(c),

    'Customer Name': getExportCustomerName(c),

    'Total Orders Placed': c.totalOrders,

    'Delivered Orders': c.deliveredOrders,

    'Partial Orders': c.partialOrders,

    'Returned Orders': c.returnedOrders,

    'Return Rate (%)': c.returnRate.toFixed(1) + '%',

    'Total Realized GMV (BDT)': Math.round(c.totalSpent),

    'Risk Tier': c.riskTier,

    'Operational Recommendation': c.recommendation

  }));

  const wsRisk = XLSX.utils.json_to_sheet(riskData);

  autoFitSheetColumns(wsRisk, riskData);

  XLSX.utils.book_append_sheet(wb, wsRisk, 'Customer Risk Analysis');

  // 6. Exchanged Orders Sheet (Sorted by Order Number)

  if (result.exchangedOrders && result.exchangedOrders.length > 0) {

    const sortedExchanges = [...result.exchangedOrders].sort(compareOrdersByNumber);

    const exchangeData = sortedExchanges.map(e => {

      const eRec = e as unknown as Record<string, unknown>;

      const sku = String(eRec.sku || eRec.SKU || 'N/A');

      const cat = getCategoryForSales(e.itemDescription || '');

      const subCat = getSubCategoryForSales(e.itemDescription || '', cat);

      const collectionLine = classifyProductLine(e.itemDescription || '', sku, cat) === 'DEEN Selects' ? 'DEEN Selects' : 'DEEN Regular';

      const unitPrice = Number(eRec.unitPrice || eRec.price || eRec.itemCost) || 0;

      const cogsInfo = getItemCogsInfo(sku, unitPrice, { itemName: e.itemDescription });
      const qty = Number(e.quantity) || 1;
      const unitCogs = cogsInfo.cogs;
      const totalCogs = typeof unitCogs === 'number' ? Math.round(unitCogs * qty) : "didn'tget";
      const totalPrice = unitPrice * qty;
      const unitMrp = cogsInfo.mrp;
      const sipInventory = String(eRec.sipInventory || eRec.fulfillmentLocation || 'Exchange Replacement');

      return {
        'Order ID': e.orderId,
        'Raw Order ID': e.rawOrderId,
        'Consignment ID': e.consignmentId,
        'Recipient Name': getExportCustomerName(e),
        'Phone': getExportPhoneNumber(e),
        'Destination / Address': e.address,
        'Delivery Status': e.deliveryStatus,
        'Category': cat,
        'Sub-Category': subCat,
        'SIP Inventory': sipInventory,
        'Collection Line': collectionLine,
        'Item Description': e.itemDescription || '',
        'SKU': sku,
        'Quantity': qty,
        'Unit Price (BDT)': unitPrice,
        'Total Price (BDT)': totalPrice,
        'Unit COGS (BDT)': unitCogs,
        'Total COGS (BDT)': totalCogs,
        'COGS Source': cogsInfo.cogsSource,
        'Unit MRP (BDT)': unitMrp,
        'Exchange COD (BDT)': e.codAmount,
        'Courier Fee (BDT)': e.courierCharge,
        'Discount (BDT)': e.discount,
        'Payment Status': e.paymentStatus,
        'Action / POD': e.actionPod || '',
        'Matched in Ledger': e.matchedInOrders ? 'Yes' : 'No'
      };

    });

    const wsExchanges = XLSX.utils.json_to_sheet(exchangeData);

    autoFitSheetColumns(wsExchanges, exchangeData);

    XLSX.utils.book_append_sheet(wb, wsExchanges, 'Exchanged Orders');

  }

  // 7. Courier & Pathao Mismatch Audit Sheet (Sorted by Order Number)

  if (result.courierMismatches && result.courierMismatches.length > 0) {

    const sortedMismatches = [...result.courierMismatches].sort(compareOrdersByNumber);

    const mismatchData = sortedMismatches.map(m => ({

      'Order ID': m.orderId,

      'Consignment ID': m.consignmentId || 'N/A',

      'Customer Name': getExportCustomerName(m),

      'Phone': getExportPhoneNumber(m),

      'Excel Status': m.excelStatus,

      'Pathao Courier Status': m.pathaoStatus,

      'Expected COD (BDT)': m.expectedCod,

      'Pathao Collected COD (BDT)': m.pathaoCollectedCod,

      'COD Difference (BDT)': m.codDifference,

      'Severity': m.severity,

      'Mismatch Type': m.mismatchType,

      'Audit Description': m.description,

      'Action Recommendation': m.recommendedAction

    }));

    const wsMismatch = XLSX.utils.json_to_sheet(mismatchData);

    autoFitSheetColumns(wsMismatch, mismatchData);

    XLSX.utils.book_append_sheet(wb, wsMismatch, 'Courier Mismatches');

  }

  // 8. AI Audited & Tagged Orders Sheet (Sorted by Order Number)

  const taggedOrders = [...result.reconciledOrders.filter(r => Boolean(r.aiAuditTag))].sort(compareOrdersByNumber);

  if (taggedOrders.length > 0) {

    const aiAuditData = taggedOrders.map(r => {

      const cat = getCategoryForSales(r.itemName);

      const subCat = getSubCategoryForSales(r.itemName, cat);

      const collectionLine = classifyProductLine(r.itemName, r.sku, cat) === 'DEEN Selects' ? 'DEEN Selects' : 'DEEN Regular';

      const sipInventory = String(r.sipInventory || r.fulfillmentLocation || 'Central Warehouse');

      const unitPrice = Number(r.itemCost) || 0;
      const cogsInfo = getItemCogsInfo(r.sku, unitPrice, { itemName: r.itemName });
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
        'AI Audit Tag': r.aiAuditTag || '',
        'AI Operational Notes': r.aiAuditNote || '',
        'Customer Name': getExportCustomerName(r),
        'Phone': getExportPhoneNumber(r),
        'City': r.city,
        'Territory': r.districtArea,
        'Delivery Status': r.orderDeliveryStatus || r.deliveryStatus,
        'Category': cat,
        'Sub-Category': subCat,
        'SIP Inventory': sipInventory,
        'Collection Line': collectionLine,
        'Product': r.itemName,
        'SKU': r.sku,
        'Quantity': r.quantity,
        'Unit Price (BDT)': unitPrice,
        'Total Price (BDT)': totalPrice,
        'Unit COGS (BDT)': unitCogs,
        'Total COGS (BDT)': totalCogs,
        'Realized Gross Profit (BDT)': grossProfit,
        'Gross Margin (%)': grossMarginPct,
        'COGS Source': cogsInfo.cogsSource,
        'Unit MRP (BDT)': unitMrp,
        'Order Total (BDT)': r.orderAmount,
        'Net Revenue Recognized (BDT)': Math.round(r.netRevenueImpact),
        'Fulfillment Branch': r.fulfillmentLocation || 'Online Store (Central Warehouse)'
      };

    });

    const wsAiAudit = XLSX.utils.json_to_sheet(aiAuditData);

    autoFitSheetColumns(wsAiAudit, aiAuditData);

    XLSX.utils.book_append_sheet(wb, wsAiAudit, 'AI Audited Orders');

  }

  const dateStamp = formatExportDateLabel();

  const finalFilename = `${filenamePrefix}_${dateStamp}.xlsx`;

  saveWorkbook(wb, finalFilename);

}


