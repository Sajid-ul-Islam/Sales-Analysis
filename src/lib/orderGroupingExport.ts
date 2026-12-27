import * as XLSX from 'xlsx';
import { LiveOpsReport } from './liveOpsProcessor';
import { saveWorkbook, formatExportDateLabel } from './excelExport';
import { groupOrdersByOrderId, OrderWiseGroup } from './orderGrouping';

/**
 * Builds the official multi-sheet Excel workbook for Order-Wise Consolidated Ledger.
 * Invariant Rule: Strictly excludes POS retail store orders and isolates exchanges.
 */
export function buildOrderWiseWorkbook(
  groups: OrderWiseGroup[],
  report: LiveOpsReport,
  options: {
    isExchangesView?: boolean;
    ratings?: Record<string, { ratingLabel?: string; successRate?: number }>;
  } = {}
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const isExchangesView = Boolean(options.isExchangesView);

  const exportData = groups.map((g) => {
    const r = options.ratings?.[g.phone];
    const sipInventory =
      Array.from(new Set(g.items.map((i) => i.sipInventory).filter(Boolean))).join(', ') ||
      g.branch.branchName ||
      'Central Warehouse';

    const allHaveCogs = g.items.every((i) => typeof i.cogs === 'number');
    const totalCogs = allHaveCogs
      ? g.items.reduce((sum, i) => sum + (typeof i.cogs === 'number' ? i.cogs : 0) * i.quantity, 0)
      : "didn'tget";
    const estProfit = typeof totalCogs === 'number' ? Math.max(0, g.totalAmount - totalCogs) : "didn'tget";
    const grossMarginPct =
      typeof estProfit === 'number' && g.totalAmount > 0
        ? ((estProfit / g.totalAmount) * 100).toFixed(1) + '%'
        : typeof totalCogs === 'number'
        ? '0.0%'
        : "didn'tget";

    return {
      'Order ID': g.orderId,
      'Order Date': g.orderDate,
      'Customer Name': g.customerName,
      'Phone': g.phone,
      'Customer Rating': r?.ratingLabel || 'Standard Buyer',
      'Delivery Success Rate': r?.successRate !== undefined ? `${r.successRate}%` : 'N/A',
      'City': g.city,
      'Total Items (Pcs)': g.totalQuantity,
      'Items Summary': g.items.map((i) => `[${i.sku || 'SKU'}] (x${i.quantity}) ${i.itemName}`).join('; '),
      'SIP Inventory': sipInventory,
      'Collection Type':
        g.collectionType === 'SELECTS'
          ? 'DEEN Selects'
          : g.collectionType === 'REGULAR'
          ? 'DEEN Regular'
          : 'Mixed (Selects + Regular)',
      'Order Total (TK)': g.totalAmount,
      'Total COGS (TK)': totalCogs,
      'Est. Gross Profit (TK)': estProfit,
      'Gross Margin (%)': grossMarginPct,
      'WooCommerce Status': g.wcStatus,
      'Pathao Courier Status': g.courierStatus,
      'Pathao Consignment ID': g.consignmentIds.join(', ') || 'N/A',
      'Fulfillment Branch': g.branch.branchName,
      'Courier Discrepancy': g.hasDiscrepancy ? `Yes (${g.discrepancyType || 'Mismatch'})` : 'None',
    };
  });

  const sheetName = isExchangesView ? 'Exchanges (Order-Wise)' : 'Shipped Orders (Order-Wise)';
  const ws = XLSX.utils.json_to_sheet(exportData);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  // If there are replacement/non-checkout orders and not already on exchanges view, include sheet 2
  if (!isExchangesView && report?.exchangeStats?.replacementOrders?.length) {
    const exchangeGroups = groupOrdersByOrderId(report.exchangeStats.replacementOrders);
    const exData = exchangeGroups.map((g) => {
      const r = options.ratings?.[g.phone];
      const sipInventory =
        Array.from(new Set(g.items.map((i) => i.sipInventory).filter(Boolean))).join(', ') ||
        'Exchange Replacement';

      const allExHaveCogs = g.items.every((i) => typeof i.cogs === 'number');
      const totalCogs = allExHaveCogs
        ? g.items.reduce((sum, i) => sum + (typeof i.cogs === 'number' ? i.cogs : 0) * i.quantity, 0)
        : "didn'tget";

      return {
        'Replacement Order ID': g.orderId,
        'Original Order ID': g.exchangeInfo.referencedOrderId || 'N/A',
        'Exchange Tag': g.exchangeInfo.displayTag || 'Exchange',
        'Date': g.orderDate,
        'Customer Name': g.customerName,
        'Phone': g.phone,
        'Customer Rating': r?.ratingLabel || 'Standard Buyer',
        'Delivery Success Rate': r?.successRate !== undefined ? `${r.successRate}%` : 'N/A',
        'City': g.city,
        'Total Items (Pcs)': g.totalQuantity,
        'Items Summary': g.items.map((i) => `[${i.sku || 'SKU'}] (x${i.quantity}) ${i.itemName}`).join('; '),
        'SIP Inventory': sipInventory,
        'Total COGS (TK)': totalCogs,
        'Courier Status': g.courierStatus,
        'Pathao Consignment ID': g.consignmentIds.join(', ') || 'N/A',
        'Commercial Revenue Recognized': 0,
        'Operational Notes': 'Customer exchange replacement parcel created manually via staff admin (zero new revenue)',
      };
    });
    const wsEx = XLSX.utils.json_to_sheet(exData);
    XLSX.utils.book_append_sheet(wb, wsEx, 'Exchanges & Non-Checkout');
  }

  return wb;
}

/**
 * Downloads the Order-Wise Excel report with cross-browser reliability.
 */
export function exportOrderWiseLedgerExcel(
  groups: OrderWiseGroup[],
  report: LiveOpsReport,
  options: {
    isExchangesView?: boolean;
    filenamePrefix?: string;
    ratings?: Record<string, { ratingLabel?: string; successRate?: number }>;
  } = {}
) {
  const wb = buildOrderWiseWorkbook(groups, report, options);
  const prefix = options.filenamePrefix || 'DEEN_Live_OrderWise_Ledger';
  const dateLabel = formatExportDateLabel(report.referenceDate);
  const finalFilename = `${prefix}_${dateLabel}.xlsx`;
  saveWorkbook(wb, finalFilename);
}
