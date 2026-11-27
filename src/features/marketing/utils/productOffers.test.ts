import { describe, expect, it } from 'vitest'
import type { Batch, Product } from '../../types'
import { buildProductOffers, isOfferDateValid } from './productOffers'

const future = new Date().toISOString().slice(0, 10)
const past = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)

function product(overrides: Partial<Product>): Product {
  return {
    id: 'PROD-1',
    sku: 'SKU-1',
    name: 'Product A',
    categoryId: 'CAT-1',
    categoryName: 'Cat A',
    unit: 'Unit',
    minOrderQuantity: 1,
    lowStockThreshold: 0,
    actualCost: 1,
    standardSellingPrice: 10000,
    hsnCode: '1234',
    taxRatePercent: 0,
    ...overrides,
  } as Product
}

function batch(overrides: Partial<Batch>): Batch {
  return {
    id: 'BATCH-1',
    batchNumber: 'BATCH-001',
    productId: 'PROD-1',
    productSku: 'SKU-1',
    productName: 'Product A',
    regionId: 'REG-1',
    warehouseId: 'WH-1',
    locationId: 'LOC-1',
    initialQuantity: 100,
    totalQuantity: 100,
    availableQuantity: 10,
    reservedQuantity: 0,
    dispatchedQuantity: 0,
    manufacturingDate: '2026-01-01',
    expiryDate: future,
    actualUnitCost: 1,
    status: 'active',
    ...overrides,
  } as Batch
}

describe('productOffers', () => {
  it('shows a zero-discount list-price option and excludes expired promotions', () => {
    const offers = buildProductOffers([product({ promotionalDiscountPercent: 10, discountValidUntil: past })], [], new Date())
    expect(offers.some((offer) => offer.source === 'catalog' && offer.discountPercent === 0)).toBe(true)
    expect(offers.some((offer) => offer.discountPercent === 10)).toBe(false)
  })

  it('shows a valid promotion when the admin discount is current', () => {
    const offers = buildProductOffers([product({ promotionalDiscountPercent: 15, discountValidUntil: future })], [], new Date())
    const promo = offers.find((offer) => offer.discountPercent === 15)
    expect(promo).toBeTruthy()
    expect(promo?.unitPrice).toBe(8500)
  })

  it('includes valid batch clearance offers and excludes exhausted or expired batches', () => {
    const offers = buildProductOffers(
      [product()],
      [
        batch({ clearanceDiscountPercent: 20, discountValidUntil: future, status: 'active' }),
        batch({ id: 'BATCH-2', batchNumber: 'BATCH-002', availableQuantity: 0, clearanceDiscountPercent: 30 }),
        batch({ id: 'BATCH-3', batchNumber: 'BATCH-003', expiryDate: past, status: 'expired', clearanceDiscountPercent: 30 }),
      ],
      new Date(),
    )
    expect(offers.some((offer) => offer.source === 'batch' && offer.discountPercent === 20)).toBe(true)
    expect(offers.some((offer) => offer.discountPercent === 30)).toBe(false)
  })

  it('treats a date-only offer as valid through its calendar day', () => {
    const now = new Date()
    expect(isOfferDateValid(new Date().toISOString().slice(0, 10), now)).toBe(true)
    expect(isOfferDateValid(new Date(now.getTime() - 1).toISOString().slice(0, 10), now)).toBe(true)
  })
})
