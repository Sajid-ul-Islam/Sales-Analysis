"use client";

import React, { useEffect, useRef } from 'react';
import {
  Package,
  Truck,
  RefreshCw,
  Sparkles,
  ShieldAlert,
  ExternalLink,
  AlertTriangle,
  X,
  MessageSquare,
  Copy,
  Check,
  Zap,
} from 'lucide-react';
import { RawOrderRow } from '@/types';
import { generateWhatsAppConfirmationUrl } from '@/lib/liveOpsProcessor';
import { detectFulfillmentBranch } from '@/lib/fulfillmentUtils';
import { getExportCustomerName, getExportPhoneNumber } from '@/lib/exportUtils';
import type { OrderWiseGroup } from '@/lib/orderGrouping';
import { CustomerRatingBadge } from '@/components/courier/CustomerRatingBadge';
import type { CustomerRatingData } from '@/lib/customerRatingTypes';
import { SipInventoryBadge } from './LiveOpsHelpers';

export interface AiRtoResult {
  riskScore: number;
  riskTier: string;
  reasonBn: string;
  reasonEn: string;
  recommendedAction: string;
  source?: string;
}

export interface LiveOpsOrderModalProps {
  selectedDetailOrder: RawOrderRow | null;
  onClose: () => void;
  modalOrderGroup: OrderWiseGroup | null;
  getRatingForPhone: (phone: unknown) => CustomerRatingData | undefined;
  aiRtoLoading: boolean;
  aiRtoResult: AiRtoResult | null;
  onRunAiRtoCheck: () => void;
  copiedOrderId: string | null;
  onCopyMessage: (orderId: string, msg: string) => void;
  onSelectOrder?: (orderId: string) => void;
}

export function LiveOpsOrderModal({
  selectedDetailOrder,
  onClose,
  modalOrderGroup,
  getRatingForPhone,
  aiRtoLoading,
  aiRtoResult,
  onRunAiRtoCheck,
  copiedOrderId,
  onCopyMessage,
  onSelectOrder,
}: LiveOpsOrderModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!selectedDetailOrder || !el) return;
    if (typeof el.showModal === 'function' && !el.open) {
      el.showModal();
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (typeof el.close === 'function' && el.open) {
        el.close();
      }
    };
  }, [selectedDetailOrder, onClose]);

  if (!selectedDetailOrder) return null;

  return (
        <dialog
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={`Order #${String(selectedDetailOrder['Order ID'] || selectedDetailOrder.orderId || '')} Telemetry Details`}
          onCancel={(e) => {
            e.preventDefault();
            onClose();
          }}
          onClick={() => onClose()}
          className="fixed inset-0 z-50 m-0 h-dvh w-screen max-h-none max-w-none bg-transparent p-0 backdrop:bg-slate-900/60 dark:backdrop:bg-black/80 backdrop:backdrop-blur-xs open:flex items-end sm:items-center justify-center sm:p-4 overscroll-contain animate-in fade-in duration-200 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-deepBlack-card rounded-t-3xl sm:rounded-3xl max-w-2xl w-full border border-slate-200 dark:border-deepBlack-border shadow-2xl p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 space-y-5 overflow-y-auto max-h-[92dvh] cursor-default overscroll-contain"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto -mt-1 mb-1" aria-hidden="true" />
            <div className="flex items-start justify-between border-b border-slate-100 dark:border-deepBlack-border pb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-black text-slate-900 dark:text-white font-headline">
                    Order #{String(selectedDetailOrder['Order ID'] || selectedDetailOrder.orderId || '')}
                  </h3>
                  {(() => {
                    const branch = detectFulfillmentBranch(selectedDetailOrder);
                    if (!branch.isBranchFulfillment) return null;
                    return (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                        {branch.branchName}
                      </span>
                    );
                  })()}
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-deepBlack-hover text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-deepBlack-border">
                    WC: {(() => {
                      const raw = String(
                        (selectedDetailOrder as Record<string, unknown>).rawWcStatus ||
                        (selectedDetailOrder as Record<string, unknown>)['WooCommerce Status'] ||
                        (selectedDetailOrder as Record<string, unknown>).status ||
                        'shipped'
                      );
                      return raw === 'completed' ? 'Shipped (Completed)' : raw;
                    })()}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60">
                    Pathao: {String(selectedDetailOrder['Courier Status'] || selectedDetailOrder.courierStatus || 'Untracked')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  Placed on {String(selectedDetailOrder['Order Date'] || '')}
                  {Boolean(selectedDetailOrder['Date Completed'] || selectedDetailOrder['Date Modified']) &&
                   String(selectedDetailOrder['Date Completed'] || selectedDetailOrder['Date Modified']) !== String(selectedDetailOrder['Order Date']) && (
                    <span> • Fulfilled: {String(selectedDetailOrder['Date Completed'] || selectedDetailOrder['Date Modified'])}</span>
                  )}
                  <span> • Customer: {String(getExportCustomerName(selectedDetailOrder) || selectedDetailOrder['Customer Name'] || '')}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => onClose()}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-deepBlack-hover hover:bg-slate-200 dark:hover:bg-deepBlack-border flex items-center justify-center text-slate-500 dark:text-slate-300 font-bold transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Discrepancy Alert Banner inside Modal if applicable */}
            {Boolean(selectedDetailOrder.hasDiscrepancy) && (
              <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <h4 className="font-bold text-rose-900 dark:text-rose-200">
                    Courier Discrepancy Detected ({String(selectedDetailOrder.discrepancyType || '')})
                  </h4>
                  <p className="text-rose-700 dark:text-rose-300 mt-0.5">
                    {String(selectedDetailOrder.discrepancyMessage ||
                      'The status recorded in WooCommerce differs from the courier return status received from Pathao Hermes API.')}
                  </p>
                </div>
              </div>
            )}

            {/* Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {/* Product Info */}
              <div className="p-4 bg-slate-50/70 dark:bg-deepBlack-sidebar border border-slate-200/80 dark:border-deepBlack-border rounded-2xl space-y-2">
                <h4 className="font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between uppercase text-[11px] tracking-wider text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" /> Product & Apparel Line
                  </span>
                  {modalOrderGroup && modalOrderGroup.items.length > 1 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-bold text-[11px]">
                      {modalOrderGroup.items.length} items
                    </span>
                  )}
                </h4>
                {modalOrderGroup && modalOrderGroup.items.length > 1 ? (
                  <div className="space-y-2 max-h-36 overflow-y-auto pr-1 divide-y divide-slate-200/60 dark:divide-deepBlack-border">
                    {modalOrderGroup.items.map((it, itIdx) => (
                      <div key={itIdx} className="pt-1.5 first:pt-0">
                        <div className="flex justify-between items-start text-xs font-semibold text-slate-900 dark:text-white">
                          <span className="truncate pr-2">{it.itemName}</span>
                          <span className="font-bold shrink-0">x{it.quantity}</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                          <div className="flex items-center gap-1.5 truncate pr-2">
                            <span>SKU: {it.sku || 'N/A'}</span>
                            <SipInventoryBadge inventory={it.sipInventory} branchCode={it.branchCode} />
                          </div>
                          <span className="shrink-0">৳ {it.amount.toLocaleString()}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{String(selectedDetailOrder['Item Name'] || '')}</div>
                    <div className="text-slate-500 dark:text-slate-400 text-[11px] mt-0.5 flex items-center gap-2">
                      <span>SKU: {String(selectedDetailOrder.SKU || 'N/A')}</span>
                      <SipInventoryBadge
                        inventory={String(selectedDetailOrder.sipInventory || selectedDetailOrder.inventorySource || selectedDetailOrder.fulfillmentBranch || '')}
                        branchCode={String(selectedDetailOrder.branchCode || '')}
                      />
                    </div>
                  </div>
                )}
                <div className="flex justify-between items-center pt-2 border-t border-slate-200/60 dark:border-deepBlack-border text-slate-600 dark:text-slate-300">
                  <span>Quantity:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {modalOrderGroup ? modalOrderGroup.totalQuantity : Number(selectedDetailOrder.Quantity || 1)} pcs
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                  <span>Order Total:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    ৳ {Number(modalOrderGroup ? modalOrderGroup.totalAmount : selectedDetailOrder['Order Amount'] || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Pathao Telemetry */}
              <div className="p-4 bg-slate-50/70 dark:bg-deepBlack-sidebar border border-slate-200/80 dark:border-deepBlack-border rounded-2xl space-y-2">
                <h4 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 uppercase text-[11px] tracking-wider text-slate-500 dark:text-slate-400">
                  <Truck className="w-3.5 h-3.5" /> Pathao Courier Telemetry
                </h4>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-300">Consignment ID:</span>
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                    {String(selectedDetailOrder['Consignment ID'] || selectedDetailOrder.consignmentId || 'Untracked')}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-300">Courier Status:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {String(selectedDetailOrder['Courier Status'] || selectedDetailOrder.courierStatus || 'Untracked')}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-300">COD Collected:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    ৳ {Number(selectedDetailOrder.collectedAmount || 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-300">Fulfillment Hub:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {detectFulfillmentBranch(selectedDetailOrder).branchName}
                  </span>
                </div>
                {Boolean(selectedDetailOrder['Consignment ID']) && (
                  <div className="pt-2">
                    <a
                      href={`https://pathao.com/courier/tracking/?consignment_id=${encodeURIComponent(
                        String(selectedDetailOrder['Consignment ID'] || '')
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 transition-colors shadow-2xs"
                    >
                      <span>Track on Pathao</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Customer & Delivery Address */}
            <div className="p-4 bg-slate-50/70 dark:bg-deepBlack-sidebar border border-slate-200/80 dark:border-deepBlack-border rounded-2xl space-y-1.5 text-xs">
              <h4 className="font-bold text-slate-800 dark:text-slate-200 uppercase text-[11px] tracking-wider text-slate-500 dark:text-slate-400">
                Customer & Delivery Information
              </h4>
              <div className="grid grid-cols-2 gap-2 text-slate-700 dark:text-slate-300">
                <div>
                  <span className="text-slate-600 dark:text-slate-400 block text-[11px]">Name:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{String(getExportCustomerName(selectedDetailOrder) || selectedDetailOrder['Customer Name'] || 'Customer')}</span>
                </div>
                <div>
                  <span className="text-slate-600 dark:text-slate-400 block text-[11px]">Phone:</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-900 dark:text-white">{String(getExportPhoneNumber(selectedDetailOrder) || selectedDetailOrder.Phone || 'N/A')}</span>
                    <CustomerRatingBadge
                      rating={getRatingForPhone(getExportPhoneNumber(selectedDetailOrder) || selectedDetailOrder.Phone)}
                      phone={String(getExportPhoneNumber(selectedDetailOrder) || selectedDetailOrder.Phone)}
                    />
                  </div>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-600 dark:text-slate-400 block text-[11px]">City / Area:</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{String(selectedDetailOrder.City || 'Dhaka')}</span>
                </div>
                {(() => {
                  const detailPhone = String(getExportPhoneNumber(selectedDetailOrder) || selectedDetailOrder.Phone || '');
                  const r = getRatingForPhone(detailPhone);
                  if (!r) return null;
                  return (
                    <div className="col-span-2 pt-1.5 border-t border-slate-200/60 dark:border-deepBlack-border flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <span>Pathao / Store Rating:</span>
                        <strong className="text-slate-800 dark:text-slate-200">{r.ratingLabel}</strong>
                      </span>
                      <span className="text-slate-600 dark:text-slate-400 text-[11px]">
                        {r.totalOrders > 0
                          ? `${r.deliveredOrders} delivered / ${r.returnedOrders} returned (${r.totalOrders} total)`
                          : 'First-time buyer'}
                      </span>
                    </div>
                  );
                })()}
                {Boolean(selectedDetailOrder['Order Notes']) && (
                  <div className="col-span-2 pt-1 border-t border-slate-200/60 dark:border-deepBlack-border">
                    <span className="text-slate-600 dark:text-slate-400 block text-[11px]">Customer Note:</span>
                    <span className="italic text-slate-600 dark:text-slate-300">{String(selectedDetailOrder['Order Notes'] || '')}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Pre-Dispatch Predictive RTO Advisory Banner */}
            {(() => {
              const detailPhone = String(getExportPhoneNumber(selectedDetailOrder) || selectedDetailOrder.Phone || '');
              const r = getRatingForPhone(detailPhone);
              const isHighRisk = r && (r.ratingTier === 'RISKY' || r.riskLevel === 'HIGH' || (r.totalOrders >= 2 && r.deliveredOrders / r.totalOrders < 0.5));
              if (!isHighRisk) return null;
              return (
                <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/80 rounded-2xl flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-rose-900 dark:text-rose-200">
                        ⚠️ High Return (RTO) Risk Advisory ({r.successRate}% Delivery Success)
                      </h4>
                      <span className="px-1.5 py-0.5 rounded text-[11px] font-bold bg-rose-200 text-rose-800 dark:bg-rose-900 dark:text-rose-200">
                        High RTO Probability
                      </span>
                    </div>
                    <p className="text-rose-800 dark:text-rose-300 text-[11px] leading-relaxed">
                      This customer has a history of order cancellations or low courier delivery rate ({r.deliveredOrders} delivered of {r.totalOrders} total parcels).
                      <strong className="block sm:inline sm:ml-1">Recommended Action:</strong> Contact the customer via WhatsApp or phone call to verify sizing, address, and availability before dispatching parcel.
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* AI Pre-Dispatch RTO Predictor Hub (Gemini AI + Empirical Heuristics) */}
            <div className="p-4 bg-slate-50/80 dark:bg-deepBlack-sidebar border border-slate-200/90 dark:border-deepBlack-border rounded-2xl space-y-3 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 dark:text-purple-400">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white uppercase text-[11px] tracking-wider">
                      Gemini Pre-Dispatch RTO Predictor
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Predicts return likelihood using order size bracketing, notes, and delivery telemetry.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRunAiRtoCheck}
                  disabled={aiRtoLoading}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 shadow-2xs cursor-pointer"
                >
                  {aiRtoLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Analyzing...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{aiRtoResult ? 'Re-run AI Assessment' : 'Run AI RTO Check'}</span>
                    </>
                  )}
                </button>
              </div>

              {aiRtoResult && (
                <div className="p-3 bg-white dark:bg-deepBlack-card border border-purple-200 dark:border-purple-900/50 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 text-xs">
                        Predicted RTO Risk Score:
                      </span>
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                        aiRtoResult.riskScore >= 70
                          ? 'bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300'
                          : aiRtoResult.riskScore >= 40
                          ? 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300'
                      }`}>
                        {aiRtoResult.riskScore}% — {aiRtoResult.riskTier}
                      </span>
                    </div>
                    {aiRtoResult.source && (
                      <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        via {aiRtoResult.source}
                      </span>
                    )}
                  </div>

                  {aiRtoResult.reasonBn && (
                    <div className="text-[11px] text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-lg font-medium leading-relaxed">
                      🇧🇩 {aiRtoResult.reasonBn}
                    </div>
                  )}

                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {aiRtoResult.reasonEn}
                  </div>

                  <div className="flex items-center gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] uppercase font-bold text-slate-600 dark:text-slate-400">Action:</span>
                    <span className="font-semibold text-[11px] text-purple-700 dark:text-purple-300">
                      {aiRtoResult.recommendedAction === 'CALL_TO_VERIFY_SIZE'
                        ? '📞 Call customer to confirm size before packaging'
                        : aiRtoResult.recommendedAction === 'ADVANCE_REQUIRED'
                        ? '💰 Request bKash delivery fee advance'
                        : '🚀 Instant dispatch approved (Standard low-risk)'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* 1-Click WhatsApp Quick Action Hub inside Modal */}
            {(() => {
              const waVerify = generateWhatsAppConfirmationUrl(selectedDetailOrder, { type: 'address_verification' });
              const waAdvance = generateWhatsAppConfirmationUrl(selectedDetailOrder, { type: 'advance_token', advanceAmount: 200 });
              const orderId = String(selectedDetailOrder['Order ID'] || selectedDetailOrder.orderId || '');

              return (
                <div className="p-4 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/90 dark:border-emerald-800/50 rounded-2xl space-y-3 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-bold text-emerald-950 dark:text-emerald-300 flex items-center gap-1.5 uppercase text-[11px] tracking-wider">
                      <MessageSquare className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>WhatsApp Customer Operations</span>
                    </h4>
                    <span className="text-[11px] text-emerald-800 dark:text-emerald-200 font-mono font-semibold bg-emerald-100/70 dark:bg-emerald-900/60 px-2 py-0.5 rounded-md">
                      {waVerify.formattedPhone ? `+${waVerify.formattedPhone}` : 'No phone provided'}
                    </span>
                  </div>

                  <p className="text-[11px] text-emerald-800 dark:text-emerald-300">
                    Send one-click pre-composed WhatsApp message to confirm customer shipping address or request bKash advance delivery fee before courier cut-off.
                  </p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {waVerify.url ? (
                      <a
                        href={waVerify.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors shadow-2xs"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Send Address Verification</span>
                      </a>
                    ) : null}

                    {waAdvance.url ? (
                      <a
                        href={waAdvance.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs transition-colors shadow-2xs"
                      >
                        <Zap className="w-3.5 h-3.5 text-amber-300" />
                        <span>Request BDT 200 Advance (bKash)</span>
                      </a>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => {
                        if (waVerify.message) {
                          onCopyMessage(orderId, waVerify.message);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-deepBlack-card hover:bg-slate-50 dark:hover:bg-deepBlack-hover border border-emerald-300 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 font-bold text-xs transition-colors shadow-2xs"
                    >
                      {copiedOrderId === orderId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied to Clipboard!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copy Message Text</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Modal Actions */}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (onSelectOrder) onSelectOrder(String(selectedDetailOrder['Order ID'] || selectedDetailOrder.orderId));
                  onClose();
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 font-bold text-xs transition-colors shadow-xs"
              >
                Inspect in Reconciled Ledger
              </button>
              <button
                type="button"
                onClick={() => onClose()}
                className="px-4 py-2.5 min-h-[44px] sm:min-h-[36px] rounded-xl border border-slate-200 dark:border-deepBlack-border text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-50 dark:hover:bg-deepBlack-hover active:scale-95 transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </dialog>
  );
}
