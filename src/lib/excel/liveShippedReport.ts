import * as XLSX from 'xlsx';
import { getItemCogsInfo } from '../woocommerceClient';
import { RawOrderRow } from '@/types';
import { isOrderExchange, isOrderOnline, extractExchangeInfo, LiveOpsReport } from '../liveOpsProcessor';
import { getCategoryForSales, getSubCategoryForSales } from '../liveCategoryEngine';
import { classifyProductLine } from '../selectsAnalytics';
import {
  autoFitSheetColumns,
  compareOrdersByNumber,
  getExportCustomerName,
  getExportPhoneNumber,
  saveWorkbook,
  formatExportDateLabel,
} from './formatting';

export interface LiveShippedOrdersExportOptions {

  isExchangesView?: boolean;

  filenamePrefix?: string;

}

/**

 * Builds the official multi-sheet Excel workbook for Live Shipped Orders.

 * Invariant Rule: Strictly excludes POS retail store orders and non-checkout exchange orders from commercial sales.

 * When replacement/non-checkout orders exist, they are isolated on a dedicated 'Exchanges & Non-Checkout' sheet

 * with zero commercial revenue impact.

 */

export function buildLiveShippedOrdersWorkbook(

  orders: RawOrderRow[],

  report: LiveOpsReport,

  options: LiveShippedOrdersExportOptions = {}

): XLSX.WorkBook {

  const wb = XLSX.utils.book_new();

  const isExchangesView = Boolean(options.isExchangesView);

  // 1. Determine commercial orders to export

  // Invariant Rule: Strictly exclude POS outlet orders and non-checkout exchange orders from commercial sales

  const commercialOrders = isExchangesView

    ? orders.filter(isOrderExchange)

    : orders.filter((o) => isOrderOnline(o) && !isOrderExchange(o));

  const sortedOrders = [...commercialOrders].sort(compareOrdersByNumber);

  const exportData = sortedOrders.map((o) => {

    const itemName = String(o['Item Name'] || o.itemName || o.name || '');

    const sku = String(o.SKU || o.sku || '');

    const cat = getCategoryForSales(itemName);

    const subCat = getSubCategoryForSales(itemName, cat);

    const isSelects = classifyProductLine(itemName, sku, cat) === 'DEEN Selects';

    const sipInventory = String(o.sipInventory || o.sip_inventory || o['SIP Inventory'] || o.fulfillmentBranch || o['Fulfillment Branch'] || 'Central Warehouse');

    const qty = Number(o.Quantity ?? o.quantity ?? o.qty) || 1;

    const unitPrice = Number(o['Item Cost'] ?? o.itemCost ?? o.price) || 0;

    const orderAmt = Number(o['Order Amount'] ?? o.orderAmount ?? o.amount ?? o.total) || 0;

    const oRec = o as unknown as Record<string, unknown>;
    const cogsInfo = getItemCogsInfo(sku, unitPrice, {
      productId: (oRec.productId || oRec['Product ID'] || oRec.product_id) as string | number,
      variationId: (oRec.variationId || oRec['Variation ID'] || oRec.variation_id) as string | number,
      itemName,
    });

    const unitCogs = cogsInfo.cogs;
    const totalCogs = typeof unitCogs === 'number' ? Math.round(unitCogs * qty) : "didn'tget";
    const totalPrice = unitPrice * qty;
    const unitMrp = cogsInfo.mrp;
    const grossProfit = typeof totalCogs === 'number' ? Math.max(0, totalPrice - totalCogs) : "didn'tget";
    const grossMarginPct = typeof totalCogs === 'number' && totalPrice > 0
      ? (((totalPrice - totalCogs) / totalPrice) * 100).toFixed(1) + '%'
      : (typeof unitCogs === 'number' ? '0.0%' : "didn'tget");

    return {
      'Order ID': o['Order ID'] || o.orderId,
      'Date': o['Order Date'] || o.orderDate || o.date_created || '',
      'Customer Name': getExportCustomerName(o),
      'Phone': getExportPhoneNumber(o),
      'City': o.City || o.city || 'Dhaka',
      'Category': cat,
      'Sub-Category': subCat,
      'SIP Inventory': sipInventory,
      'Collection Line': isSelects ? 'DEEN Selects' : 'DEEN Regular',
      'Item Name': itemName,
      'SKU': sku,
      'Quantity': qty,
      'Unit Price (TK)': unitPrice,
      'Total Price (TK)': totalPrice,
      'Unit COGS (TK)': unitCogs,
      'Total COGS (TK)': totalCogs,
      'Est. Gross Profit (TK)': grossProfit,
      'Gross Margin (%)': grossMarginPct,
      'COGS Source': cogsInfo.cogsSource,
      'Unit MRP (TK)': unitMrp,
      'Order Amount (TK)': orderAmt,
      'WooCommerce Status': String((o as Record<string, unknown>).rawWcStatus || (o as Record<string, unknown>)['WooCommerce Status'] || (o as Record<string, unknown>).status || 'completed'),
      'Pathao Courier Status': String(o['Courier Status'] || o.courierStatus || 'Untracked'),
      'Pathao Consignment ID': String(o['Consignment ID'] || o.consignmentId || o.tracking_number || 'N/A'),
      'Collected Amount (TK)': Number(o.collectedAmount ?? o['Collected Amount']) || 0,
      'Courier Discrepancy': o.hasDiscrepancy ? `Yes (${o.discrepancyType})` : 'None',
    };

  });

  const mainSheetName = isExchangesView ? 'Exchanges Only' : 'Shipped Orders (Online)';

  const wsMain = XLSX.utils.json_to_sheet(exportData);

  autoFitSheetColumns(wsMain, exportData);

  XLSX.utils.book_append_sheet(wb, wsMain, mainSheetName);

  // 2. Dedicated Sheet 2: Exchanges & Non-Checkout Replacements (if not already in exchanges view)

  if (!isExchangesView) {

    const exchangePool = report?.exchangeStats?.replacementOrders?.length

      ? report.exchangeStats.replacementOrders

      : orders.filter(isOrderExchange);

    if (exchangePool.length > 0) {

      const sortedExchanges = [...exchangePool].sort(compareOrdersByNumber);

      const exData = sortedExchanges.map((o) => {

        const info = extractExchangeInfo(o);

        const itemName = String(o['Item Name'] || o.itemName || o.name || '');

        const sku = String(o.SKU || o.sku || '');

        const cat = getCategoryForSales(itemName);

        const subCat = getSubCategoryForSales(itemName, cat);

        const isSelects = classifyProductLine(itemName, sku, cat) === 'DEEN Selects';

        const sipInventory = String(o.sipInventory || o.sip_inventory || o['SIP Inventory'] || 'Exchange Replacement');

        const qty = Number(o.Quantity ?? o.quantity ?? o.qty) || 1;

        const unitPrice = Number(o['Item Cost'] ?? o.itemCost ?? o.price) || 0;

        const oRec = o as unknown as Record<string, unknown>;

        const cogsInfo = getItemCogsInfo(sku, unitPrice, {

          productId: (oRec.productId || oRec['Product ID'] || oRec.product_id) as string | number,

          variationId: (oRec.variationId || oRec['Variation ID'] || oRec.variation_id) as string | number,

        });

        const unitCogs = cogsInfo.cogs;
        const totalCogs = typeof unitCogs === 'number' ? Math.round(unitCogs * qty) : "didn'tget";
        const totalPrice = unitPrice * qty;

        const unitMrp = cogsInfo.mrp;

        return {

          'Replacement Order ID': o['Order ID'] || o.orderId,

          'Original Order ID': info.referencedOrderId || 'N/A',

          'Exchange Tag': info.displayTag || 'Exchange',

          'Date': o['Order Date'] || o.orderDate || o.date_created || '',

          'Customer Name': getExportCustomerName(o),

          'Phone': getExportPhoneNumber(o),

          'City': o.City || o.city || 'Dhaka',

          'Category': cat,

          'Sub-Category': subCat,

          'SIP Inventory': sipInventory,

          'Collection Line': isSelects ? 'DEEN Selects' : 'DEEN Regular',

          'Item Name': itemName,

          'SKU': sku,

          'Quantity': qty,

          'Unit Price (TK)': unitPrice,

          'Total Price (TK)': totalPrice,

          'Unit COGS (TK)': unitCogs,

          'Total COGS (TK)': totalCogs,

          'Unit MRP (TK)': unitMrp,

          'Courier Status': String(o['Courier Status'] || o.courierStatus || 'Untracked'),

          'Pathao Consignment ID': String(o['Consignment ID'] || o.consignmentId || o.tracking_number || 'N/A'),

          'Commercial Revenue Recognized': 0, // Invariant: zero revenue inflation

          'Operational Notes': 'Customer exchange replacement parcel created manually via staff admin (zero new revenue)',

        };

      });

      const wsExchanges = XLSX.utils.json_to_sheet(exData);

      autoFitSheetColumns(wsExchanges, exData);

      XLSX.utils.book_append_sheet(wb, wsExchanges, 'Exchanges & Non-Checkout');

    }

  }

  // 3. Product Listing (Warehouse-only Item Name, SKU & Total Ordered Quantity)
  const isWarehouseOrder = (o: RawOrderRow): boolean => {
    const oRec = o as unknown as Record<string, unknown>;
    if (oRec.isBranchFulfillment === true) return false;

    const branchCode = String(oRec.branchCode || oRec.inventoryCode || '').toUpperCase().trim();
    if (branchCode && branchCode !== 'ONLINE' && branchCode !== 'WAREHOUSE' && branchCode !== 'EXCHANGE') {
      return false;
    }

    const sipOutletId = String(
      oRec.sipOutletId || oRec.sip_outlet_id || oRec.outletId || oRec['Outlet ID'] || oRec._sip_outlet_id || ''
    ).trim();
    if (sipOutletId && sipOutletId !== '0' && sipOutletId !== '1') {
      return false;
    }

    const inv = String(
      oRec.sipInventory ||
      oRec.sip_inventory ||
      oRec['SIP Inventory'] ||
      oRec.inventorySource ||
      oRec.fulfillmentBranch ||
      oRec['Fulfillment Branch'] ||
      ''
    ).toLowerCase().trim();

    if (inv) {
      if (inv.includes('warehouse') || inv.includes('central') || inv.includes('online store')) {
        return true;
      }
      if (
        inv.includes('mirpur outlet') ||
        inv.includes('mirpur-12') ||
        inv.includes('cumilla') ||
        inv.includes('comilla') ||
        inv.includes('wari') ||
        inv.includes('sylhet') ||
        inv.includes('outlet')
      ) {
        return false;
      }
    }

    return true;
  };

  const productListingMap = new Map<
    string,
    {
      itemName: string;
      sku: string;
      totalQty: number;
    }
  >();

  for (const o of sortedOrders) {
    if (!isWarehouseOrder(o)) continue;

    const itemName = String(o['Item Name'] || o.itemName || o.name || '').trim();
    const sku = String(o.SKU || o.sku || '').trim() || 'N/A';
    const qty = Number(o.Quantity ?? o.quantity ?? o.qty ?? 1) || 1;

    const key = `${sku}||${itemName}`;
    const existing = productListingMap.get(key);
    if (existing) {
      existing.totalQty += qty;
    } else {
      productListingMap.set(key, {
        itemName,
        sku,
        totalQty: qty,
      });
    }
  }

  const productListingRows = Array.from(productListingMap.values())
    .sort((a, b) => b.totalQty - a.totalQty || a.sku.localeCompare(b.sku) || a.itemName.localeCompare(b.itemName))
    .map((entry) => ({
      'Item Name': entry.itemName,
      SKU: entry.sku,
      'Total Quantity': entry.totalQty,
    }));

  if (productListingRows.length > 0) {
    const itemCount = productListingRows.length;
    const totalListingQty = productListingRows.reduce((sum, r) => sum + r['Total Quantity'], 0);
    productListingRows.push({
      'Item Name': `TOTAL (${itemCount} Items)`,
      SKU: '',
      'Total Quantity': totalListingQty,
    });
  }

  const wsProductListing = XLSX.utils.json_to_sheet(productListingRows);
  autoFitSheetColumns(wsProductListing, productListingRows);
  XLSX.utils.book_append_sheet(wb, wsProductListing, 'Product Listing');

  return wb;

}

export function exportLiveShippedOrdersExcel(

  orders: RawOrderRow[],

  report: LiveOpsReport,

  options: LiveShippedOrdersExportOptions = {}

) {

  const wb = buildLiveShippedOrdersWorkbook(orders, report, options);

  const prefix = options.filenamePrefix || 'DEEN_Live_Shipped_Orders';

  const dateLabel = formatExportDateLabel(report.referenceDate);

  const finalFilename = `${prefix}_${dateLabel}.xlsx`;

  saveWorkbook(wb, finalFilename);

}


