import { getSecretsWithOverrides } from '../secrets';
import { getCogsDataSync } from '../cogsStore';
import {
  SkuCogsRecord,
  WcCogsData,
  FetchCogsOptions,
  ItemCogsInfo,
} from './types';

export async function fetchWooCommerceCogsMap(
  options: FetchCogsOptions = {}
): Promise<WcCogsData> {
  const { woocommerce: wc } = getSecretsWithOverrides({ woocommerce: options.credentials });
  if (!wc.store_url || !wc.consumer_key || !wc.consumer_secret) {
    throw new Error('WooCommerce credentials not configured.');
  }

  const cleanStoreUrl = wc.store_url.replace(/\/+$/, '');
  const authHeader = 'Basic ' + Buffer.from(`${wc.consumer_key}:${wc.consumer_secret}`).toString('base64');
  const maxPages = options.maxPages || 10;
  const concurrency = options.concurrency || 8;

  const allProducts: Array<{
    id: number;
    name: string;
    type: string;
    sku?: string;
    regular_price?: string | number;
    price?: string | number;
    meta_data?: Array<{ key: string; value: unknown }>;
  }> = [];

  // 1. Fetch catalog products using lean field projection
  for (let page = 1; page <= maxPages; page++) {
    const url = `${cleanStoreUrl}/wp-json/wc/v3/products?per_page=100&page=${page}&_fields=id,name,type,sku,price,regular_price,meta_data`;
    const res = await fetch(url, {
      headers: {
        'Accept': 'application/json',
        'Authorization': authHeader,
      },
    });
    if (!res.ok) break;
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    allProducts.push(...batch);
    if (batch.length < 100) break;
  }

  const bySku: Record<string, SkuCogsRecord> = {};
  const byId: Record<string, SkuCogsRecord> = {};
  const variableProducts: typeof allProducts = [];

  for (const p of allProducts) {
    if (p.type === 'variable') {
      variableProducts.push(p);
    } else {
      const buyingMeta = p.meta_data?.find((m) => m.key === '_sip_buying_price');
      const buyingPrice = buyingMeta ? parseFloat(String(buyingMeta.value)) : 0;
      const regularPrice = parseFloat(String(p.regular_price || p.price || 0));
      const sku = (p.sku || '').trim();

      if (!isNaN(buyingPrice) && buyingPrice > 0) {
        const margin = regularPrice > 0 ? ((regularPrice - buyingPrice) / regularPrice) * 100 : 0;
        const record: SkuCogsRecord = {
          sku: sku || `PROD-${p.id}`,
          productId: p.id,
          productName: p.name,
          cogs: Math.round(buyingPrice),
          regularPrice: Math.round(regularPrice),
          grossMarginPercent: Number(margin.toFixed(1)),
        };
        if (sku) {
          bySku[sku] = record;
        }
        byId[`${p.id}`] = record;
      }
    }
  }

  // 2. Fetch variations for variable products
  async function fetchVariations(p: (typeof allProducts)[0]) {
    try {
      const vUrl = `${cleanStoreUrl}/wp-json/wc/v3/products/${p.id}/variations?per_page=100&_fields=id,sku,price,regular_price,attributes,meta_data`;
      const res = await fetch(vUrl, {
        headers: {
          'Accept': 'application/json',
          'Authorization': authHeader,
        },
      });
      if (!res.ok) return;
      const variations = await res.json();
      if (!Array.isArray(variations)) return;

      const parentBuyingMeta = p.meta_data?.find((m) => m.key === '_sip_buying_price');
      const parentBuyingPrice = parentBuyingMeta ? parseFloat(String(parentBuyingMeta.value)) : 0;

      for (const v of variations) {
        const vBuyingMeta = v.meta_data?.find((m: { key?: string; value?: unknown }) => m.key === '_sip_buying_price');
        let vBuyingPrice = vBuyingMeta ? parseFloat(String(vBuyingMeta.value)) : NaN;
        if (isNaN(vBuyingPrice) || vBuyingPrice <= 0) {
          if (!isNaN(parentBuyingPrice) && parentBuyingPrice > 0) {
            vBuyingPrice = parentBuyingPrice;
          }
        }

        const sku = (v.sku || p.sku || '').trim();
        const regularPrice = parseFloat(String(v.regular_price || v.price || p.regular_price || 0));

        if (!isNaN(vBuyingPrice) && vBuyingPrice > 0) {
          const margin = regularPrice > 0 ? ((regularPrice - vBuyingPrice) / regularPrice) * 100 : 0;
          const attrText = Array.isArray(v.attributes) ? v.attributes.map((a: { option?: string }) => a.option || '').join(' ') : '';
          const record: SkuCogsRecord = {
            sku: sku || `VAR-${v.id}`,
            productId: p.id,
            variationId: v.id,
            productName: `${p.name}${attrText ? ` - ${attrText}` : ''}`.trim(),
            cogs: Math.round(vBuyingPrice),
            regularPrice: Math.round(regularPrice),
            grossMarginPercent: Number(margin.toFixed(1)),
          };

          if (sku) {
            bySku[sku] = record;
          }
          byId[`${p.id}:${v.id}`] = record;
          byId[`${v.id}`] = record;
        }
      }
    } catch {
      // ignore individual variation failure
    }
  }

  for (let i = 0; i < variableProducts.length; i += concurrency) {
    const chunk = variableProducts.slice(i, i + concurrency);
    await Promise.all(chunk.map((p) => fetchVariations(p)));
  }

  return {
    fetchedAt: new Date().toISOString(),
    totalProducts: allProducts.length,
    totalSkusWithCogs: Object.keys(bySku).length,
    bySku,
    byId,
  };
}


export function getItemCogsInfo(
  sku?: string,
  salePrice: number = 0,
  options: {
    productId?: number | string;
    variationId?: number | string;
    fallbackPercent?: number;
    itemName?: string;
  } = {}
): ItemCogsInfo {
  const cleanSku = (sku || '').trim();
  const lowerSku = cleanSku.toLowerCase();
  const lowerName = (options.itemName || '').toLowerCase();
  let cogs = 0;
  let regularPrice = 0;
  let isExact = false;
  let cogsSource: 'EXACT_WOOCOMMERCE' | 'MANAGEMENT_SPECIFIED' | "didn'tget" = "didn'tget";

  // 1. Management Specified Fixed COGS Rules:
  // - All Aluminum Water Bottle COGS is 195 BDT
  // - All Mask COGS is 120 BDT
  // - All Card Holder COGS is 280 BDT
  const isApparelColorBottle =
    lowerName.includes('sweatshirt') ||
    lowerName.includes('hoodie') ||
    lowerName.includes('polo') ||
    lowerName.includes('shirt') ||
    lowerName.includes('jeans') ||
    lowerName.includes('pant') ||
    lowerName.includes('chino') ||
    lowerName.includes('trouser');

  if (
    lowerSku.startsWith('109-0501-') ||
    lowerName.includes('water bottle') ||
    (lowerName.includes('bottle') && !isApparelColorBottle)
  ) {
    cogs = 195;
    regularPrice = 498;
    isExact = true;
    cogsSource = 'MANAGEMENT_SPECIFIED';
  } else if (lowerSku.startsWith('109-0502-') || lowerName.includes('mask') || lowerName.includes('face mask')) {
    cogs = 120;
    regularPrice = 280;
    isExact = true;
    cogsSource = 'MANAGEMENT_SPECIFIED';
  } else if (lowerSku.startsWith('109-0104-') || lowerName.includes('card holder') || lowerName.includes('cardholder')) {
    cogs = 280;
    regularPrice = 590;
    isExact = true;
    cogsSource = 'MANAGEMENT_SPECIFIED';
  }

  const dataset = getCogsDataSync();

  // Resolve exact catalog regularPrice even when a management rule already set COGS
  if (cleanSku && dataset?.bySku?.[cleanSku]?.regularPrice) {
    regularPrice = Number(dataset.bySku[cleanSku].regularPrice) || regularPrice;
  }

  // 2. Exact match in dataset by SKU
  if (!isExact && cleanSku && dataset?.bySku?.[cleanSku]?.cogs) {
    cogs = Number(dataset.bySku[cleanSku].cogs) || 0;
    regularPrice = Number(dataset.bySku[cleanSku].regularPrice) || 0;
    isExact = true;
    cogsSource = 'EXACT_WOOCOMMERCE';
  } else if (!isExact && cleanSku && dataset?.bySku?.[cleanSku]?.regularPrice) {
    regularPrice = Number(dataset.bySku[cleanSku].regularPrice) || 0;
  }

  // 3. Case-insensitive or size-stripped master SKU lookup
  if (!isExact && cleanSku && dataset?.bySku) {
    const upperSku = cleanSku.toUpperCase();
    if (dataset.bySku[upperSku]?.cogs) {
      cogs = Number(dataset.bySku[upperSku].cogs) || 0;
      regularPrice = Number(dataset.bySku[upperSku].regularPrice) || 0;
      isExact = true;
      cogsSource = 'EXACT_WOOCOMMERCE';
    } else {
      const strippedSku = cleanSku.replace(/[-_](?:(?:[2-5]?X[SL])|[SML]|(?:[2-5]?XL)|XS|XXL|XXXL|\d{2})\s*$/i, '').trim();
      if (strippedSku && strippedSku !== cleanSku && dataset.bySku[strippedSku]?.cogs) {
        cogs = Number(dataset.bySku[strippedSku].cogs) || 0;
        regularPrice = Number(dataset.bySku[strippedSku].regularPrice) || 0;
        isExact = true;
        cogsSource = 'EXACT_WOOCOMMERCE';
      }
    }
  }

  // 4. Exact match by Product ID / Variation ID
  if (!isExact && dataset?.byId) {
    const pId = options.productId ? String(options.productId).trim() : '';
    const vId = options.variationId ? String(options.variationId).trim() : '';
    if (pId && vId && dataset.byId[`${pId}:${vId}`]?.cogs) {
      cogs = Number(dataset.byId[`${pId}:${vId}`].cogs) || 0;
      regularPrice = Number(dataset.byId[`${pId}:${vId}`].regularPrice) || 0;
      isExact = true;
      cogsSource = 'EXACT_WOOCOMMERCE';
    } else if (vId && dataset.byId[vId]?.cogs) {
      cogs = Number(dataset.byId[vId].cogs) || 0;
      regularPrice = Number(dataset.byId[vId].regularPrice) || 0;
      isExact = true;
      cogsSource = 'EXACT_WOOCOMMERCE';
    } else if (pId && dataset.byId[pId]?.cogs) {
      cogs = Number(dataset.byId[pId].cogs) || 0;
      regularPrice = Number(dataset.byId[pId].regularPrice) || 0;
      isExact = true;
      cogsSource = 'EXACT_WOOCOMMERCE';
    }
  }

  const mrp = regularPrice > 0 ? Math.round(regularPrice) : (salePrice > 0 ? Math.round(salePrice) : 0);

  // If exact COGS is missing: DO NOT FALLBACK, return "didn'tget"
  if (!isExact || cogs <= 0) {
    return {
      cogs: "didn'tget",
      salePrice,
      regularPrice: Math.round(regularPrice),
      mrp,
      marginAmount: "didn'tget",
      marginPercent: "didn'tget",
      isExact: false,
      cogsSource: "didn'tget",
    };
  }

  const marginAmount = salePrice - cogs;
  const marginPercent = salePrice > 0 ? Number(((marginAmount / salePrice) * 100).toFixed(1)) : 0;

  return {
    cogs,
    salePrice,
    regularPrice: Math.round(regularPrice),
    mrp,
    marginAmount,
    marginPercent,
    isExact: true,
    cogsSource,
  };
}



