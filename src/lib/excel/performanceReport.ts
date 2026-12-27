import * as XLSX from 'xlsx';
import { getItemCogsInfo } from '../woocommerceClient';
import { autoFitSheetColumns, saveWorkbook, formatExportDateLabel } from './formatting';

export interface CategoryExportItem {

  name: string;

  sub?: string;

  dispatched: number;

  returns: number;

  net: number;

  retention: string;

  revenue: number;

}

export interface MasterSkuExportItem {

  masterSku: string;

  name?: string;

  mainName?: string;

  category: string;

  grossQty: number;

  returnedQty: number;

  deliveredQty: number;

  retentionRate?: number;

  returnRate?: number;

  deliveredRevenue: number;

  returnLoss: number;

}

export function exportPerformanceReport(

  categories: CategoryExportItem[],

  masterSkuItems: MasterSkuExportItem[],

  viewMode: 'CATEGORY' | 'ITEM' = 'CATEGORY'

) {

  const wb = XLSX.utils.book_new();

  // 1. Category Performance Data
  const catData = categories.map((c, i) => {
    let catCogs = 0;
    let hasMissingCogs = false;
    let matchingItemsCount = 0;

    for (const it of masterSkuItems) {
      if ((it.category || '').toLowerCase().trim() === (c.name || '').toLowerCase().trim()) {
        matchingItemsCount++;
        const avgPrice = it.deliveredQty > 0 ? it.deliveredRevenue / it.deliveredQty : 0;
        const info = getItemCogsInfo(it.masterSku, avgPrice, { itemName: it.mainName || it.name });
        if (typeof info.cogs === 'number') {
          catCogs += info.cogs * it.deliveredQty;
        } else {
          hasMissingCogs = true;
        }
      }
    }

    const finalCatCogs = (matchingItemsCount > 0 && !hasMissingCogs) ? Math.round(catCogs) : "didn'tget";
    const catProfit = typeof finalCatCogs === 'number' ? Math.max(0, Math.round(c.revenue) - finalCatCogs) : "didn'tget";
    const catMargin = typeof catProfit === 'number' && c.revenue > 0
      ? ((catProfit / c.revenue) * 100).toFixed(1) + '%'
      : (typeof finalCatCogs === 'number' ? '0.0%' : "didn'tget");

    return {
      'SL': i + 1,
      'Category': c.name,
      'Focus / Subcategory': c.sub || '',
      'Dispatched (Units)': c.dispatched,
      'Returned (Units)': c.returns,
      'Net Delivered (Units)': c.net,
      'Retention Rate': c.retention + '%',
      'Delivered Revenue (BDT)': c.revenue,
      'Total COGS (BDT)': finalCatCogs,
      'Realized Gross Profit (BDT)': catProfit,
      'Gross Margin (%)': catMargin,
    };
  });
  const wsCat = XLSX.utils.json_to_sheet(catData);
  autoFitSheetColumns(wsCat, catData);

  // 2. Item Wise Master SKU Data
  const itemData = masterSkuItems.map((it, i) => {
    const itemName = it.mainName || it.name || 'DEEN Apparel';
    const retentionPct = it.retentionRate !== undefined
      ? it.retentionRate.toFixed(1)
      : (it.grossQty > 0 ? ((it.deliveredQty / it.grossQty) * 100).toFixed(1) : '0.0');

    const avgDeliveredPrice = it.deliveredQty > 0 ? it.deliveredRevenue / it.deliveredQty : 0;
    const cogsInfo = getItemCogsInfo(it.masterSku, avgDeliveredPrice, { itemName });
    const unitCogs = cogsInfo.cogs;
    const totalDeliveredCogs = typeof unitCogs === 'number' ? Math.round(unitCogs * it.deliveredQty) : "didn'tget";
    const grossProfit = typeof totalDeliveredCogs === 'number' ? Math.max(0, Math.round(it.deliveredRevenue) - totalDeliveredCogs) : "didn'tget";
    const grossMarginPct = typeof grossProfit === 'number' && it.deliveredRevenue > 0
      ? ((grossProfit / it.deliveredRevenue) * 100).toFixed(1) + '%'
      : (typeof unitCogs === 'number' ? '0.0%' : "didn'tget");

    return {
      'SL': i + 1,
      'Master SKU': it.masterSku,
      'Product Style Name': itemName,
      'Category': it.category,
      'Dispatched (Units)': it.grossQty,
      'Returned (Units)': it.returnedQty,
      'Net Delivered (Units)': it.deliveredQty,
      'Retention Rate': retentionPct + '%',
      'Delivered Revenue (BDT)': Math.round(it.deliveredRevenue),
      'Return Revenue Loss (BDT)': Math.round(it.returnLoss),
      'Unit COGS (BDT)': unitCogs,
      'Total COGS (BDT)': totalDeliveredCogs,
      'Realized Gross Profit (BDT)': grossProfit,
      'Gross Margin (%)': grossMarginPct,
      'COGS Source': cogsInfo.cogsSource,
    };
  });
  const wsItem = XLSX.utils.json_to_sheet(itemData);
  autoFitSheetColumns(wsItem, itemData);

  // Arrange active sheet first based on current viewMode

  if (viewMode === 'CATEGORY') {

    XLSX.utils.book_append_sheet(wb, wsCat, 'Category Wise Performance');

    XLSX.utils.book_append_sheet(wb, wsItem, 'Item Wise (Master SKU)');

  } else {

    XLSX.utils.book_append_sheet(wb, wsItem, 'Item Wise (Master SKU)');

    XLSX.utils.book_append_sheet(wb, wsCat, 'Category Wise Performance');

  }

  const dateStamp = formatExportDateLabel();

  const prefix = viewMode === 'CATEGORY' ? 'DEEN_Category_Wise_Performance' : 'DEEN_Item_Wise_Performance';

  const finalFilename = `${prefix}_${dateStamp}.xlsx`;

  saveWorkbook(wb, finalFilename);

}


