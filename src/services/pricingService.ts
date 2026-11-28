import { Product, User } from '../types';

export interface RepPricingView {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  standardSellingPrice: number;
  minAllowedPrice: number;
  userMaxDiscountPercent: number;
  maxPermittedDiscountAmount: number;
  minimumPermittedPriceForUser: number;
  taxRatePercent: number;
}

export interface EffectivePriceResult {
  basePrice: number;
  effectivePrice: number;
  isDiscountActive: boolean;
  discountPercent: number;
  discountReason?: string;
  validFrom?: string;
  validUntil?: string;
  daysRemaining?: number;
}

/**
 * Calculates the dynamic effective selling price for a product.
 * If a promotional discount is configured and current date is within the
 * [discountValidFrom, discountValidUntil] window, the discounted price is applied.
 * Outside of this date window, the price automatically reverts to standardSellingPrice.
 */
export function getEffectiveProductSellingPrice(
  product: Product,
  targetDate: string | Date = new Date()
): EffectivePriceResult {
  const checkDateStr = typeof targetDate === 'string'
    ? targetDate.split('T')[0]
    : targetDate.toISOString().split('T')[0];

  const basePrice = Number(product.standardSellingPrice || 0);
  const discountPercent = Number(product.promotionalDiscountPercent || 0);
  const validFrom = product.discountValidFrom;
  const validUntil = product.discountValidUntil;

  let isDiscountActive = false;
  let daysRemaining: number | undefined;

  if (discountPercent > 0 && discountPercent < 100) {
    if (validFrom && validUntil) {
      isDiscountActive = checkDateStr >= validFrom && checkDateStr <= validUntil;
    } else if (validUntil) {
      isDiscountActive = checkDateStr <= validUntil;
    } else if (validFrom) {
      isDiscountActive = checkDateStr >= validFrom;
    } else {
      isDiscountActive = true;
    }

    if (isDiscountActive && validUntil) {
      const today = new Date(checkDateStr).getTime();
      const expiry = new Date(validUntil).getTime();
      const diffMs = expiry - today;
      daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    }
  }

  const effectivePrice = isDiscountActive
    ? Math.max(
        Number(product.minAllowedPrice || 0),
        Math.round(basePrice * (1 - discountPercent / 100))
      )
    : basePrice;

  return {
    basePrice,
    effectivePrice,
    isDiscountActive,
    discountPercent: isDiscountActive ? discountPercent : 0,
    discountReason: isDiscountActive ? product.discountReason : undefined,
    validFrom,
    validUntil,
    daysRemaining,
  };
}

export function getRepPricing(product: Product, user: User): RepPricingView {
  const userMaxDisc = user.maxDiscountPercent || 0;
  const maxPermittedDiscountAmount = (product.standardSellingPrice * userMaxDisc) / 100;
  const minimumPermittedPriceForUser = Math.max(
    product.minAllowedPrice,
    product.standardSellingPrice - maxPermittedDiscountAmount
  );

  return {
    productId: product.id,
    sku: product.sku,
    name: product.name,
    unit: product.unit,
    standardSellingPrice: product.standardSellingPrice,
    minAllowedPrice: product.minAllowedPrice,
    userMaxDiscountPercent: userMaxDisc,
    maxPermittedDiscountAmount,
    minimumPermittedPriceForUser,
    taxRatePercent: product.taxRatePercent,
  };
}

export function calculateQuotationLine(
  standardPrice: number,
  quantity: number,
  discountPercent: number,
  taxRatePercent: number = 18
) {
  const baseTotal = quantity * standardPrice;
  const discountAmount = (baseTotal * discountPercent) / 100;
  const taxableAmount = baseTotal - discountAmount;
  const taxAmount = (taxableAmount * taxRatePercent) / 100;
  const netTotal = taxableAmount + taxAmount;
  const effectiveUnitPrice = standardPrice * (1 - discountPercent / 100);

  return {
    baseTotal,
    discountAmount,
    taxableAmount,
    taxAmount,
    netTotal,
    effectiveUnitPrice,
  };
}
