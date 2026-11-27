import type { Batch, Product } from '../../../types'

/**
 * A selectable, catalogue-backed offer for a marketing lead.
 *
 * Pricing is never invented here: it is copied from the product's list price
 * and the Admin-configured promotional/clearance discount. Expired discounts
 * and expired/empty batches are filtered out before they reach the UI.
 */
export interface ProductOfferOption {
  id: string
  productId: string
  productSku: string
  productName: string
  source: 'product' | 'batch' | 'catalog'
  label: string
  listPrice: number
  unitPrice: number
  discountPercent: number
  discountReason: string
  validUntil: string | null
  batchId: string | null
  batchNumber: string | null
  availableQuantity: number | null
  minOrderQuantity: number
}

function startOfDay(value: Date): number {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
}

/** A discount/batch date is usable through the end of its calendar day. */
export function isOfferDateValid(value: string | null | undefined, now: Date = new Date()): boolean {
  if (!value) return true
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return false
  return startOfDay(parsed) >= startOfDay(now)
}

function money(value: number): number {
  return Math.round(value * 100) / 100
}

function offerFromDiscount(
  product: Product,
  discountPercent: number,
  source: 'product' | 'batch',
  label: string,
  discountReason: string,
  validUntil: string | null,
  batch?: Batch,
): ProductOfferOption {
  const listPrice = Number(product.standardSellingPrice) || 0
  const safeDiscount = Math.max(0, Math.min(100, Number(discountPercent) || 0))
  return {
    id:
      source === 'batch' && batch
        ? `${product.id}:batch:${batch.id}`
        : `${product.id}:promo`,
    productId: product.id,
    productSku: product.sku,
    productName: product.name,
    source,
    label,
    listPrice,
    unitPrice: money(listPrice * (1 - safeDiscount / 100)),
    discountPercent: safeDiscount,
    discountReason,
    validUntil,
    batchId: batch?.id ?? null,
    batchNumber: batch?.batchNumber ?? null,
    availableQuantity: batch ? Math.max(0, Number(batch.availableQuantity) || 0) : null,
    minOrderQuantity: Math.max(1, Number(product.minOrderQuantity) || 1),
  }
}

/**
 * Build every currently valid offer from the real ERP product and batch
 * records. Each product always gets a zero-discount list-price option so a
 * lead can still be captured when no promotion is running.
 */
export function buildProductOffers(
  products: Product[],
  batches: Batch[],
  now: Date = new Date(),
): ProductOfferOption[] {
  const offers: ProductOfferOption[] = []

  for (const product of products ?? []) {
    if (!product?.id || !Number.isFinite(Number(product.standardSellingPrice))) continue
    const listPrice = Number(product.standardSellingPrice)
    if (listPrice <= 0) continue

    offers.push({
      id: `${product.id}:list`,
      productId: product.id,
      productSku: product.sku,
      productName: product.name,
      source: 'catalog',
      label: 'List price (no active offer)',
      listPrice,
      unitPrice: money(listPrice),
      discountPercent: 0,
      discountReason: '',
      validUntil: null,
      batchId: null,
      batchNumber: null,
      availableQuantity: null,
      minOrderQuantity: Math.max(1, Number(product.minOrderQuantity) || 1),
    })

    const promoPercent = Number(product.promotionalDiscountPercent) || 0
    if (promoPercent > 0 && isOfferDateValid(product.discountValidUntil, now)) {
      offers.push(
        offerFromDiscount(
          product,
          promoPercent,
          'product',
          `Promotional offer · ${promoPercent}% off`,
          product.discountReason?.trim() || 'Admin-configured promotional discount',
          product.discountValidUntil ?? null,
        ),
      )
    }

    for (const batch of batches ?? []) {
      if (batch.productId !== product.id) continue
      if (batch.status === 'expired' || batch.status === 'exhausted') continue
      if (!isOfferDateValid(batch.expiryDate, now)) continue
      if ((Number(batch.availableQuantity) || 0) <= 0) continue
      const clearancePercent = Number(batch.clearanceDiscountPercent) || 0
      if (clearancePercent <= 0) continue
      if (!isOfferDateValid(batch.discountValidUntil, now)) continue
      offers.push(
        offerFromDiscount(
          product,
          clearancePercent,
          'batch',
          `Batch clearance · ${clearancePercent}% off`,
          batch.discountReason?.trim() || 'Near-expiry batch clearance',
          batch.discountValidUntil ?? batch.expiryDate ?? null,
          batch,
        ),
      )
    }
  }

  return offers
}

export function offersForProduct(offers: ProductOfferOption[], productId: string | undefined): ProductOfferOption[] {
  if (!productId) return []
  return offers.filter((offer) => offer.productId === productId)
}

export function findProductOffer(
  offers: ProductOfferOption[],
  offerId: string | undefined,
): ProductOfferOption | undefined {
  if (!offerId) return undefined
  return offers.find((offer) => offer.id === offerId)
}

/** Human-readable price line used in marketing and Sales detail views. */
export function describeOfferPricing(offer: {
  listPrice?: number
  unitPrice?: number
  discountPercent?: number
}): string {
  const list = Number(offer.listPrice) || 0
  const unit = Number(offer.unitPrice) || 0
  const discount = Number(offer.discountPercent) || 0
  if (!list && !unit) return 'Pricing not captured'
  if (!discount) return `₹${list.toLocaleString('en-IN')} (list price)`
  return `₹${unit.toLocaleString('en-IN')} after ${discount}% off (list ₹${list.toLocaleString('en-IN')})`
}
