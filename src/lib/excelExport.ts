/**
 * Excel Export Barrel Module
 * Re-exports modular Excel builders and formatters from src/lib/excel/.
 */
export {
  cleanProductMainName,
  extractMasterSku,
  autoFitSheetColumns,
  autoFitAoaColumns,
  compareOrdersByNumber,
  getExportCustomerName,
  getExportPhoneNumber,
  saveWorkbook,
  formatExportDateLabel,
} from './excel/formatting';

export { exportReconciledExcel } from './excel/reconciledReport';

export type { CategoryExportItem, MasterSkuExportItem } from './excel/performanceReport';
export { exportPerformanceReport } from './excel/performanceReport';

export type { LiveShippedOrdersExportOptions } from './excel/liveShippedReport';
export {
  buildLiveShippedOrdersWorkbook,
  exportLiveShippedOrdersExcel,
} from './excel/liveShippedReport';

export type { MonthlyNetSalesExportOptions } from './excel/monthlyNetSalesReport';
export {
  buildMonthlyNetSalesWorkbook,
  exportMonthlyNetSalesExcel,
} from './excel/monthlyNetSalesReport';
