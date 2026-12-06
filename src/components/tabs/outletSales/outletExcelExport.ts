import {
  compareOrdersByNumber,
  getExportCustomerName,
  getExportPhoneNumber,
} from '@/lib/exportUtils';
import { getItemCogsInfo } from '@/lib/woocommerceClient';
import type { WcOrderRecord } from './outletConstants';

export interface OutletMetricRow {
  name: string;
  channelType: string;
  ordersCount: number;
  unitsSold: number;
  grossSales: number;
  discounts: number;
  netSales: number;
  aov: number;
  revenueShare: number;
}

export interface CategorySalesExportRow {
  name: string;
  sub: string;
  unitsSold: number;
  revenue: number;
  asp: number;
  hasExactCogs: boolean;
  totalCogsRounded: number | null;
  grossProfit: number | null;
  marginPercent: number | null;
  cogsCoveragePercent: number;
  revenueShare: number;
  topBranchName: string;
}

export interface ItemSalesExportRow {
  masterSku: string;
  mainName: string;
  category: string;
  unitsSold: number;
  revenue: number;
  asp: number;
  unitCogs: number | null;
  totalCogsRounded: number | null;
  grossProfit: number | null;
  marginPercent: number | null;
  cogsSource: string;
  revenueShare: number;
  branchesList: string;
}

export async function exportOutletSalesWorkbook({
  outletMetrics,
  categorySales,
  itemWiseSales,
  filteredOrders,
  dateScope,
}: {
  outletMetrics: OutletMetricRow[];
  categorySales: CategorySalesExportRow[];
  itemWiseSales: ItemSalesExportRow[];
  filteredOrders: WcOrderRecord[];
  dateScope: string;
}): Promise<void> {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();

    // Sheet 1: Outlet Sales Summary
    const summaryData = outletMetrics.map((m, idx) => ({
      'SL': idx + 1,
      'Outlet / Branch': m.name,
      'Channel Type': m.channelType,
      'Orders Pulled': m.ordersCount,
      'Units Sold': m.unitsSold,
      'Gross Sales (BDT)': m.grossSales,
      'Discounts Given (BDT)': m.discounts,
      'Net Sales Revenue (BDT)': m.netSales,
      'Average Order Value (BDT)': m.aov,
      'Revenue Share (%)': m.revenueShare.toFixed(1) + '%'
    }));
    const wsSummary = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Outlet Sales Summary');

    // Sheet 2: Category Wise Sales
    const categoryData = categorySales.map((c, idx) => {
      const hasExactCatCogs = c.hasExactCogs && c.totalCogsRounded !== null;
      const totalCatCogs = hasExactCatCogs ? c.totalCogsRounded! : "didn'tget";
      const catProfit = hasExactCatCogs && c.grossProfit !== null ? c.grossProfit : "didn'tget";
      const catMargin = hasExactCatCogs && c.marginPercent !== null ? `${c.marginPercent}%` : "didn'tget";
      return {
        'SL': idx + 1,
        'Category': c.name,
        'Sub Category': c.sub,
        'Units Sold (Pcs)': c.unitsSold,
        'Net Revenue (BDT)': c.revenue,
        'Unit ASP (BDT)': c.asp,
        'Total COGS (BDT)': totalCatCogs,
        'Realized Gross Profit (BDT)': catProfit,
        'Gross Margin (%)': catMargin,
        'COGS Coverage (%)': `${c.cogsCoveragePercent}%`,
        'Revenue Share (%)': c.revenueShare.toFixed(1) + '%',
        'Top Performing Branch': c.topBranchName
      };
    });
    const wsCategory = XLSX.utils.json_to_sheet(categoryData);
    XLSX.utils.book_append_sheet(wb, wsCategory, 'Category Wise Sales');
    // Sheet 3: Item Wise Sales
    const itemData = itemWiseSales.map((item, idx) => {
      const cogsInfo = getItemCogsInfo(item.masterSku, item.asp, { itemName: item.mainName });
      const unitCogs = item.unitCogs ?? cogsInfo.cogs;
      const totalCogs =
        item.totalCogsRounded !== null && item.totalCogsRounded !== undefined
          ? item.totalCogsRounded
          : typeof unitCogs === 'number'
          ? Math.round(unitCogs * item.unitsSold)
          : "didn'tget";
      const grossProfit =
        item.grossProfit !== null && item.grossProfit !== undefined
          ? item.grossProfit
          : typeof totalCogs === 'number'
          ? Math.round(item.revenue) - totalCogs
          : "didn'tget";
      const grossMarginPct =
        item.marginPercent !== null && item.marginPercent !== undefined
          ? `${item.marginPercent}%`
          : typeof grossProfit === 'number' && item.revenue > 0
          ? ((grossProfit / item.revenue) * 100).toFixed(1) + '%'
          : typeof unitCogs === 'number'
          ? '0.0%'
          : "didn'tget";
      const src = item.cogsSource !== "didn'tget" ? item.cogsSource : cogsInfo.cogsSource;
      return {
        'SL': idx + 1,
        'Master SKU': item.masterSku,
        'Product Name': item.mainName,
        'Category': item.category,
        'Units Sold (Pcs)': item.unitsSold,
        'Net Revenue (BDT)': item.revenue,
        'Unit ASP (BDT)': item.asp,
        'Unit COGS (BDT)': unitCogs,
        'Total COGS (BDT)': totalCogs,
        'Realized Gross Profit (BDT)': grossProfit,
        'Gross Margin (%)': grossMarginPct,
        'COGS Source': src,
        'Revenue Share (%)': item.revenueShare.toFixed(1) + '%',
        'Branches Active': item.branchesList
      };
    });
    const wsItem = XLSX.utils.json_to_sheet(itemData);
    XLSX.utils.book_append_sheet(wb, wsItem, 'Item Wise Sales');

    // Sheet 4: In-Store POS Orders Stream (Sorted by Order Number)
    const sortedOrders = [...filteredOrders].sort(compareOrdersByNumber);
    const ordersData = sortedOrders.map(o => ({
      'WooCommerce Order #': o.orderNumber,
      'Outlet Branch': o.outletName,
      'Order Date': o.dateCreated ? o.dateCreated.slice(0, 19).replace('T', ' ') : '',
      'Customer Name': getExportCustomerName(o),
      'Phone': getExportPhoneNumber(o),
      'City': o.city,
      'Items Count': o.itemsCount,
      'Items Summary': o.itemsSummary,
      'Total Amount (BDT)': o.total,
      'Status': o.status,
      'Payment Method': o.paymentMethodTitle
    }));
    const wsOrders = XLSX.utils.json_to_sheet(ordersData);
    XLSX.utils.book_append_sheet(wb, wsOrders, 'POS Orders Stream');

    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `DEEN_Branch_Outlet_Sales_Report_${dateScope}_${dateStamp}.xlsx`;

    try {
      XLSX.writeFile(wb, filename);
    } catch {
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        if (document.body.contains(a)) document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }, 60000);
    }

}
