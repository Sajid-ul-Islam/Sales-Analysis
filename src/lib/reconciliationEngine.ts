/**
 * Reconciliation Engine Barrel Module
 * Re-exports modular types, parsers, and runner from src/lib/reconciliation/.
 */
export type { IngestionOptions, ReconciliationResult, FulfillmentBranch } from './reconciliation/types';

export {
  normalizeOrderId,
  extractBaseOrderId,
  detectFulfillmentBranch,
  cleanPhoneNumber,
  hasMultiParcelSuffix,
  parseExcelDate,
  detectWordPressAndWebhookMarks,
  classifyProductCategory,
  extractReturnsFromPathaoDelivery,
  extractPartialsFromPathaoDelivery,
  extractExchangesFromPathaoDelivery,
} from './reconciliation/parsers';

export { runReconciliationEngine } from './reconciliation/runReconciliation';
