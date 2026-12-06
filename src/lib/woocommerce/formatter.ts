import { RawOrderRow } from '@/types';
import { getCategoryForSales, getSubCategoryForSales } from '../liveCategoryEngine';
import { classifyProductLine } from '../selectsAnalytics';
import { WcOrder } from './types';
import {
  cleanCustomerPhone,
  detectDistrictArea,
  classifyPayment,
  detectBranchFromOrder,
  isEcomPaymentMethod,
  extractPathaoPluginOrderInfo,
  detectWordPressStatusMarks,
  extractConsignmentTracking,
  extractVariationAttributes,
  extractLineItemSipInventory,
} from './parsers';

export function formatWooCommerceToOrderRows(orders: WcOrder[]): RawOrderRow[] {
  const rows: RawOrderRow[] = [];

  for (const order of orders) {
    const orderId = String(order.id || order.number || '');
    const dateCreated = order.date_created || '';
    const dateModified = order.date_modified || order.date_modified_gmt || dateCreated;
    const dateCompleted = order.date_completed || order.date_completed_gmt || '';
    const customerName = `${order.billing?.first_name || ''} ${order.billing?.last_name || ''}`.trim() || order.shipping?.first_name || 'Customer';
    const rawPhone = order.billing?.phone || order.shipping?.phone || '';
    const { displayPhone, whatsappPhone } = cleanCustomerPhone(rawPhone);
    const email = order.billing?.email || '';
    const address = [order.billing?.address_1, order.billing?.address_2].filter(Boolean).join(', ') || [order.shipping?.address_1, order.shipping?.address_2].filter(Boolean).join(', ') || '';
    const city = order.billing?.city || order.shipping?.city || '';
    const state = order.billing?.state || order.shipping?.state || '';
    const districtArea = detectDistrictArea(city, state, address);

    const orderTotal = typeof order.total === 'number' ? order.total : parseFloat(String(order.total || '0')) || 0;
    const { paymentMethod, isPrepaid, isCod } = classifyPayment(order.payment_method_title, order.payment_method);
    const note = order.customer_note || '';
    const status = order.status || 'processing';

    const meta = order.meta_data || [];
    const branchInfo = detectBranchFromOrder(order, meta, orderId);
    const pathaoInfo = extractPathaoPluginOrderInfo(order, meta);
    const wpMarks = detectWordPressStatusMarks(order, meta);
    const trackingId = pathaoInfo.consignmentId || extractConsignmentTracking(order, meta);
    const shippingFee = (order.shipping_lines && order.shipping_lines[0]) ? parseFloat(String(order.shipping_lines[0].total || '0')) || 0 : 0;
    const discountTotal = typeof order.discount_total === 'number' ? order.discount_total : parseFloat(String(order.discount_total || '0')) || 0;
    const couponCodes = (order.coupon_lines || []).map((c: { code?: string }) => c.code).filter(Boolean).join(', ');

    // Extract substatus or custom order status badge (e.g. "Exchange for #17839" or "Exchanged")
    let substatus = '';
    for (const m of meta) {
      const k = String(m.key || '').toLowerCase();
      const v = String(m.value || '').trim();
      if (/substatus|sub_status|custom_order_status|order_status_label|ywcos_custom_status/i.test(k) && v) {
        substatus = v;
        break;
      }
    }
    if (!substatus) {
      const notesText = `${order.customer_note || ''} ${order.order_notes || ''}`;
      const match = notesText.match(/exchange\s+for\s+#?\d+/i) || notesText.match(/\bexchanged\b/i);
      if (match) substatus = match[0];
    }

    const exchangeOfMeta = meta.find((m) => m.key === '_sip_exchange_of');
    const replacementOrdersMeta = meta.find((m) => m.key === '_sip_replacement_orders');
    const hasSipExchangeMeta = meta.some((m) =>
      (m.key === '_sip_exchange_order' && String(m.value) === '1') ||
      m.key === '_sip_exchange_of' ||
      m.key === '_sip_exchange_code' ||
      (m.key === '_sip_replacement_orders' && Boolean(m.value) && String(m.value) !== '[]')
    );
    if (!substatus && exchangeOfMeta && exchangeOfMeta.value) {
      substatus = `Exchange for #${exchangeOfMeta.value}`;
    } else if (!substatus && replacementOrdersMeta && replacementOrdersMeta.value) {
      const reps = Array.isArray(replacementOrdersMeta.value)
        ? replacementOrdersMeta.value.join(', #')
        : String(replacementOrdersMeta.value).replace(/[[\]"]/g, '');
      if (reps && reps !== '[]') {
        substatus = `Exchanged (Replacement #${reps})`;
      }
    }

    // Extract created_via source
    const rawCreatedVia = String(order.created_via || '').toLowerCase().trim();
    let metaCreatedVia = '';
    for (const m of meta) {
      if (m.key === '_created_via' || m.key === 'created_via') {
        metaCreatedVia = String(m.value || '').toLowerCase().trim();
        break;
      }
    }
    const effectiveCreatedVia = rawCreatedVia || metaCreatedVia;
    const isNoCheckout =
      effectiveCreatedVia === 'admin' ||
      effectiveCreatedVia === 'manual' ||
      effectiveCreatedVia === 'sip_exchange' ||
      effectiveCreatedVia.includes('exchange') ||
      hasSipExchangeMeta ||
      effectiveCreatedVia.includes('no-checkout') ||
      effectiveCreatedVia.includes('no_checkout') ||
      effectiveCreatedVia.includes('non-checkout') ||
      (Boolean(effectiveCreatedVia) && !branchInfo.isPos && effectiveCreatedVia !== 'checkout' && effectiveCreatedVia !== 'store-api' && effectiveCreatedVia !== 'pos');

    const notesLower = `${order.customer_note || ''} ${order.order_notes || ''}`.toLowerCase();
    const paymentMethodLower = `${order.payment_method || ''} ${order.payment_method_title || ''}`.toLowerCase();
    const hasNoCheckoutNotice =
      isNoCheckout ||
      hasSipExchangeMeta ||
      notesLower.includes('no checkout') ||
      notesLower.includes('no-checkout') ||
      notesLower.includes('non-checkout') ||
      notesLower.includes('without checkout') ||
      paymentMethodLower.includes('no checkout') ||
      paymentMethodLower.includes('no-checkout');

    const isOrderExchangeRow = branchInfo.branchCode === 'EXCHANGE' || /exchange/i.test(substatus) || hasNoCheckoutNotice || wpMarks.isExchangeFromWp;
    if (!substatus) {
      if (hasNoCheckoutNotice || branchInfo.branchCode === 'EXCHANGE' || wpMarks.isExchangeFromWp) {
        substatus = hasNoCheckoutNotice ? 'Exchange (No Checkout)' : 'Exchange Replacement';
      } else if (wpMarks.isPartialFromWp) {
        substatus = 'Partial Delivery';
      } else if (wpMarks.isReturnFromWp) {
        substatus = wpMarks.isPaidReturnFromWp ? 'Paid Return' : 'Return';
      }
    }
    const isEcomPayment = isEcomPaymentMethod(order.payment_method, order.payment_method_title);
    const isOutletOrder = !isOrderExchangeRow && (branchInfo.isPos || (Boolean(branchInfo.outletId) && !trackingId && !isEcomPayment));
    const orderCreatedVia = effectiveCreatedVia || (isOrderExchangeRow ? 'sip_exchange' : isOutletOrder ? 'pos' : (hasNoCheckoutNotice ? 'admin' : (isEcomPayment ? 'pos-ecom' : 'checkout')));

    const lineItems = order.line_items || [];
    if (lineItems.length === 0) {
      const prodName = 'Apparel Order';
      const cat = getCategoryForSales(prodName);
      const subCat = getSubCategoryForSales(prodName);
      const lineClass = classifyProductLine(prodName, 'GENERAL', cat);
      const isSelects = lineClass === 'DEEN Selects';
      const sipInfo = extractLineItemSipInventory(undefined, order, meta, orderId);

      rows.push({
        'Order ID': orderId,
        'orderId': orderId,
        'orderNumber': String(order.number || orderId),
        'Order Date': dateCreated,
        'orderDate': dateCreated,
        'Date Modified': dateModified,
        'dateModified': dateModified,
        'Date Completed': dateCompleted,
        'dateCompleted': dateCompleted,
        'date_completed': dateCompleted,
        'Substatus': substatus,
        'substatus': substatus,
        'isExchange': isOrderExchangeRow,
        'Customer Name': customerName,
        'customerName': customerName,
        'rawCustomerName': customerName,
        'Phone': displayPhone || rawPhone,
        'phone': displayPhone || rawPhone,
        'rawPhone': displayPhone || rawPhone,
        'formattedPhone': whatsappPhone,
        'Email': email,
        'email': email,
        'Address': address,
        'address': address,
        'City': city,
        'city': city,
        'State': state,
        'state': state,
        'districtArea': districtArea,
        'District Area': districtArea,
        'LocationType': districtArea,
        'Item Cost': orderTotal,
        'itemCost': orderTotal,
        'Order Amount': orderTotal,
        'orderAmount': orderTotal,
        'Payment Method': paymentMethod,
        'paymentMethod': paymentMethod,
        'isPrepaid': isPrepaid,
        'isCod': isCod,
        'Order Notes': note,
        'orderNotes': note,
        'Delivery Status': wpMarks.wpDeliveryStatus || (status === 'completed' ? 'Shipped' : status),
        'status': wpMarks.wpDeliveryStatus || (status === 'completed' ? 'Shipped' : status),
        'rawWcStatus': status,
        'Quantity': 1,
        'quantity': 1,
        'SKU': 'GENERAL',
        'sku': 'GENERAL',
        'Item Name': prodName,
        'itemName': prodName,
        'Category': cat,
        'category': cat,
        'Subcategory': subCat,
        'subCategory': subCat,
        'Apparel Line': lineClass,
        'isSelects': isSelects,
        'Order Source': branchInfo.isPos ? 'POS' : 'Online',
        'Outlet ID': branchInfo.outletId,
        'outletId': branchInfo.outletId,
        'fulfillmentBranch': branchInfo.fulfillmentBranch,
        'branchCode': branchInfo.branchCode,
        'sipInventory': sipInfo.inventorySource,
        'sip_inventory': sipInfo.inventorySource,
        'sipOutletId': sipInfo.outletId,
        'sip_outlet_id': sipInfo.outletId,
        'sipOutletSlug': sipInfo.outletSlug,
        'inventorySource': sipInfo.inventorySource,
        'Created Via': orderCreatedVia,
        'created_via': orderCreatedVia,
        'createdVia': orderCreatedVia,
        'isNoCheckout': hasNoCheckoutNotice,
        'Shipping Fee': shippingFee,
        'shippingFee': shippingFee,
        'Discount Total': discountTotal,
        'Coupon Codes': couponCodes,
        'Consignment ID': trackingId,
        'consignmentId': trackingId,
        'tracking_number': trackingId,
        'Pathao Status': pathaoInfo.status,
        'pathaoStatus': pathaoInfo.status,
        'Pathao Delivery Fee': pathaoInfo.deliveryFee,
        'pathaoDeliveryFee': pathaoInfo.deliveryFee,
        'Pathao Collected Amount': wpMarks.pathaoCollectedAmount,
        'pathaoCollectedAmount': wpMarks.pathaoCollectedAmount,
        'wpDeliveryStatus': wpMarks.wpDeliveryStatus,
        'wpMarkSource': wpMarks.wpMarkSource,
        'wpMarkReason': wpMarks.wpMarkReason,
        'isReturnFromWp': wpMarks.isReturnFromWp,
        'isPartialFromWp': wpMarks.isPartialFromWp,
        'isExchangeFromWp': wpMarks.isExchangeFromWp,
        'isPaidReturnFromWp': wpMarks.isPaidReturnFromWp,
        'isCancelledFromWp': wpMarks.isCancelledFromWp,
        isPos: branchInfo.isPos,
        isBranchFulfillment: branchInfo.branchCode !== 'ONLINE' && !branchInfo.isPos,
      });
    } else {
      for (const item of lineItems) {
        const qty = Number(item.quantity) || 1;
        const subtotal = parseFloat(String(item.total || item.subtotal || 0)) || 0;
        const itemCost = qty > 0 ? subtotal / qty : subtotal;
        const sku = String(item.sku || '').trim() || 'GENERAL';
        const prodName = String(item.name || 'Apparel Item').trim();
        const { size, color } = extractVariationAttributes(item);
        const cat = getCategoryForSales(prodName);
        const subCat = getSubCategoryForSales(prodName);
        const lineClass = classifyProductLine(prodName, sku, cat);
        const isSelects = lineClass === 'DEEN Selects';
        const sipInfo = extractLineItemSipInventory(item, order, meta, orderId);

        rows.push({
          'Order ID': orderId,
          'orderId': orderId,
          'orderNumber': String(order.number || orderId),
          'Order Date': dateCreated,
          'orderDate': dateCreated,
          'Date Modified': dateModified,
          'dateModified': dateModified,
          'Date Completed': dateCompleted,
          'dateCompleted': dateCompleted,
          'date_completed': dateCompleted,
          'Substatus': substatus,
          'substatus': substatus,
          'isExchange': isOrderExchangeRow,
          'Customer Name': customerName,
          'customerName': customerName,
          'rawCustomerName': customerName,
          'Phone': displayPhone || rawPhone,
          'phone': displayPhone || rawPhone,
          'rawPhone': displayPhone || rawPhone,
          'formattedPhone': whatsappPhone,
          'Email': email,
          'email': email,
          'Address': address,
          'address': address,
          'City': city,
          'city': city,
          'State': state,
          'state': state,
          'districtArea': districtArea,
          'District Area': districtArea,
          'LocationType': districtArea,
          'SKU': sku,
          'sku': sku,
          'Item Name': prodName,
          'itemName': prodName,
          'Size': size,
          'size': size,
          'Color': color,
          'color': color,
          'Category': cat,
          'category': cat,
          'Subcategory': subCat,
          'subCategory': subCat,
          'Apparel Line': lineClass,
          'isSelects': isSelects,
          'Quantity': qty,
          'quantity': qty,
          'Item Cost': itemCost,
          'itemCost': itemCost,
          'Order Amount': orderTotal,
          'orderAmount': orderTotal,
          'Payment Method': paymentMethod,
          'paymentMethod': paymentMethod,
          'isPrepaid': isPrepaid,
          'isCod': isCod,
          'Order Notes': note,
          'orderNotes': note,
          'Delivery Status': wpMarks.wpDeliveryStatus || (status === 'completed' ? 'Shipped' : status),
          'status': wpMarks.wpDeliveryStatus || (status === 'completed' ? 'Shipped' : status),
          'rawWcStatus': status,
          'Order Source': branchInfo.isPos ? 'POS' : 'Online',
          'Outlet ID': branchInfo.outletId,
          'outletId': branchInfo.outletId,
          'fulfillmentBranch': branchInfo.fulfillmentBranch,
          'branchCode': branchInfo.branchCode,
          'sipInventory': sipInfo.inventorySource,
          'sip_inventory': sipInfo.inventorySource,
          'sipOutletId': sipInfo.outletId,
          'sip_outlet_id': sipInfo.outletId,
          'sipOutletSlug': sipInfo.outletSlug,
          'inventorySource': sipInfo.inventorySource,
          'Created Via': orderCreatedVia,
          'created_via': orderCreatedVia,
          'createdVia': orderCreatedVia,
          'isNoCheckout': hasNoCheckoutNotice,
          'Shipping Fee': shippingFee,
          'shippingFee': shippingFee,
          'Discount Total': discountTotal,
          'Coupon Codes': couponCodes,
          'Consignment ID': trackingId,
          'consignmentId': trackingId,
          'tracking_number': trackingId,
          'Pathao Status': pathaoInfo.status,
          'pathaoStatus': pathaoInfo.status,
          'Pathao Delivery Fee': pathaoInfo.deliveryFee,
          'pathaoDeliveryFee': pathaoInfo.deliveryFee,
          'Pathao Collected Amount': wpMarks.pathaoCollectedAmount,
          'pathaoCollectedAmount': wpMarks.pathaoCollectedAmount,
          'wpDeliveryStatus': wpMarks.wpDeliveryStatus,
          'wpMarkSource': wpMarks.wpMarkSource,
          'wpMarkReason': wpMarks.wpMarkReason,
          'isReturnFromWp': wpMarks.isReturnFromWp,
          'isPartialFromWp': wpMarks.isPartialFromWp,
          'isExchangeFromWp': wpMarks.isExchangeFromWp,
          'isPaidReturnFromWp': wpMarks.isPaidReturnFromWp,
        'isCancelledFromWp': wpMarks.isCancelledFromWp,
          isPos: branchInfo.isPos,
          isBranchFulfillment: branchInfo.branchCode !== 'ONLINE' && !branchInfo.isPos,
        });
      }
    }
  }

  return rows;
}

// ---------------------------------------------------------------------------
// SKU COGS (Cost of Goods Sold) Extraction from WooCommerce REST API
// ---------------------------------------------------------------------------

