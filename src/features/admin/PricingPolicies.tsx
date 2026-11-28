import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import {
  Tag,
  ShieldCheck,
  Percent,
  Calendar,
  Clock,
  ArrowUp,
  ArrowDown,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  TrendingUp,
  Edit2,
  DollarSign,
  HelpCircle,
} from 'lucide-react';
import { Product } from '../../types';
import { getEffectiveProductSellingPrice } from '../../services/pricingService';

export const PricingPolicies: React.FC = () => {
  const {
    products,
    users,
    currentUser,
    currentRole,
    inwardReceipts,
    setSellingPriceAndDiscount,
    addNotification,
  } = useErpStore();

  const isFinanceOrAdmin =
    currentRole === 'admin' ||
    currentRole === 'finance' ||
    currentUser?.role === 'admin' ||
    currentUser?.role === 'finance';

  const salesUsers = users.filter((u) => u.role === 'sales');

  // Selected Product for Promo Discount Modal
  const [promoModalProduct, setPromoModalProduct] = useState<Product | null>(null);
  const [promoDiscountPct, setPromoDiscountPct] = useState<number>(10);
  const [promoReason, setPromoReason] = useState<string>('Seasonal Clearance');
  const [promoValidFrom, setPromoValidFrom] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [promoValidUntil, setPromoValidUntil] = useState<string>(
    new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]
  );

  // Selected Product for Inward Stock Pricing Modal
  const [inwardPricingProduct, setInwardPricingProduct] = useState<Product | null>(null);
  const [inwardSellingPrice, setInwardSellingPrice] = useState<number>(0);
  const [inwardFloorPrice, setInwardFloorPrice] = useState<number>(0);

  // Notice Toast State
  const [notice, setNotice] = useState<string | null>(null);
  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4500);
  };

  // Products awaiting pricing establishment
  const pendingPricingProducts = useMemo(() => {
    return products.filter(
      (p) =>
        p.pricingStatus === 'pending_pricing' ||
        !p.standardSellingPrice ||
        p.standardSellingPrice === 0
    );
  }, [products]);

  // Adjust base price helper (+/- delta or percent)
  const handleAdjustPrice = (productId: string, deltaPct: number) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const currentPrice = prod.standardSellingPrice || 1000;
    const newPrice = Math.max(
      prod.minAllowedPrice || Math.round(prod.actualCost * 1.1),
      Math.round(currentPrice * (1 + deltaPct / 100))
    );
    const newFloor = Math.round(newPrice * 0.85);

    setSellingPriceAndDiscount(productId, {
      standardSellingPrice: newPrice,
      minAllowedPrice: newFloor,
      promotionalDiscountPercent: prod.promotionalDiscountPercent,
      discountReason: prod.discountReason,
      discountValidFrom: prod.discountValidFrom,
      discountValidUntil: prod.discountValidUntil,
    });

    showNotice(
      `Selling price for ${prod.name} ${deltaPct > 0 ? 'increased' : 'decreased'} to ₹${newPrice.toLocaleString('en-IN')}`
    );
  };

  // Open Promo Discount Modal
  const handleOpenPromoModal = (prod: Product) => {
    setPromoModalProduct(prod);
    setPromoDiscountPct(prod.promotionalDiscountPercent || 10);
    setPromoReason(prod.discountReason || 'Promotional Campaign');
    setPromoValidFrom(
      prod.discountValidFrom || new Date().toISOString().split('T')[0]
    );
    setPromoValidUntil(
      prod.discountValidUntil ||
        new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]
    );
  };

  // Save Promo Discount Window
  const handleSavePromoDiscount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoModalProduct) return;

    setSellingPriceAndDiscount(promoModalProduct.id, {
      standardSellingPrice: promoModalProduct.standardSellingPrice,
      minAllowedPrice: promoModalProduct.minAllowedPrice,
      promotionalDiscountPercent: promoDiscountPct,
      discountReason: promoReason,
      discountValidFrom: promoValidFrom,
      discountValidUntil: promoValidUntil,
    });

    showNotice(
      `Promotional discount of ${promoDiscountPct}% scheduled for ${promoModalProduct.name} (${promoValidFrom} to ${promoValidUntil}). Price automatically reverts to ₹${promoModalProduct.standardSellingPrice.toLocaleString('en-IN')} after expiration.`
    );
    setPromoModalProduct(null);
  };

  // Open Inward Stock Pricing Modal
  const handleOpenInwardPricing = (prod: Product) => {
    const landedCost = prod.actualCost || 1000;
    const initialPrice = Math.round(landedCost * 1.35); // standard 35% margin markup
    setInwardPricingProduct(prod);
    setInwardSellingPrice(initialPrice);
    setInwardFloorPrice(Math.round(initialPrice * 0.88));
  };

  // Save Inward Stock Pricing
  const handleSaveInwardPricing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inwardPricingProduct) return;

    setSellingPriceAndDiscount(inwardPricingProduct.id, {
      standardSellingPrice: inwardSellingPrice,
      minAllowedPrice: inwardFloorPrice,
    });

    addNotification({
      userId: 'role:sales',
      title: `Product Ready for Sale: ${inwardPricingProduct.name}`,
      message: `${currentUser?.name} (${currentRole}) authorized Selling Price at ₹${inwardSellingPrice.toLocaleString('en-IN')}. Field sales reps can now quote this item.`,
      type: 'success',
      actionUrl: '/sales/products',
    });

    showNotice(
      `Selling price established for ${inwardPricingProduct.name} at ₹${inwardSellingPrice.toLocaleString('en-IN')}. Stock now active for sales quoting!`
    );
    setInwardPricingProduct(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Pricing Governance &amp; Time-Bound Discounts
            </h1>
            <Badge variant="purple" size="sm">
              Admin &amp; Finance Control
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Configure baseline selling prices, dynamic time-bound promotional discount windows, and establish prices for newly received store stock.
          </p>
        </div>
      </div>

      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold rounded-2xl flex items-center justify-between animate-in fade-in shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 text-xs font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── 1. Pending Inward Stock Pricing Alert (Stock Received from Store) ── */}
      {pendingPricingProducts.length > 0 && (
        <div className="p-5 rounded-3xl bg-amber-50/90 border border-amber-200/90 shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                <PackageCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                  <span>Store Stock Intake Awaiting Selling Price</span>
                  <Badge variant="warning" size="sm">
                    {pendingPricingProducts.length} Pending
                  </Badge>
                </h3>
                <p className="text-xs text-amber-800 mt-0.5">
                  The Store Manager received new stock batches. Admin or Finance Lead authorization is required to establish the standard selling price before field sales can generate quotations.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pendingPricingProducts.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl p-4 border border-amber-200/80 shadow-xs flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex justify-between items-start">
                    <span className="font-mono text-[10px] font-bold text-slate-500 uppercase">
                      {p.sku}
                    </span>
                    <Badge variant="warning" size="sm">Needs Price</Badge>
                  </div>
                  <h4 className="font-bold text-slate-900 text-xs mt-1">{p.name}</h4>
                  <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                    <span>Landed Unit Cost:</span>
                    <strong className="font-mono text-slate-900">
                      ₹{(p.actualCost || 1000).toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleOpenInwardPricing(p)}
                  className="w-full justify-center text-xs"
                >
                  <Tag className="w-3.5 h-3.5 mr-1" />
                  <span>Set Selling Price &amp; Markup</span>
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── 2. Rules Governance Overview ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card p-5 space-y-3 border-indigo-100 hover:border-indigo-300 transition-all duration-300 relative overflow-hidden group">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center shadow-xs">
            <Percent className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 tracking-wide">
            1. Time-Bound Promotional Windows
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Finance &amp; Admin can set promotional discounts for specific start and end dates. When the window expires, the system automatically reverts to the original baseline price.
          </p>
        </div>

        <div className="glass-card p-5 space-y-3 border-amber-100 hover:border-amber-300 transition-all duration-300 relative overflow-hidden group">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shadow-xs">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 tracking-wide">
            2. Mandatory Approval Triggers
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Quotes exceeding a sales rep's personal limit require Finance Lead or Admin review. Dispatch is blocked until verified.
          </p>
        </div>

        <div className="glass-card p-5 space-y-3 border-rose-100 hover:border-rose-300 transition-all duration-300 relative overflow-hidden group">
          <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shadow-xs">
            <Tag className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 tracking-wide">
            3. Absolute Product Floor Price
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Regardless of approval authority, no product can be quoted below its minimum floor price, strictly safeguarding positive gross contribution margins.
          </p>
        </div>
      </div>

      {/* ── 3. Product Price Bands & Promotional Discount Engine Table ── */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle>Product Selling Prices &amp; Promotional Discount Windows</CardTitle>
              <CardDescription>
                Live selling prices, quick percentage/amount adjustments, and time-bound promotional discount scheduler.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[10px]">
                <th className="pb-3 px-3">SKU &amp; Product</th>
                <th className="pb-3 px-3">Standard Selling Price</th>
                <th className="pb-3 px-3">Promotional Discount Window</th>
                <th className="pb-3 px-3">Effective Selling Price</th>
                <th className="pb-3 px-3">Floor Price</th>
                <th className="pb-3 px-3 text-right">Quick Price Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
              {products.map((p) => {
                const priceInfo = getEffectiveProductSellingPrice(p);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-3">
                      <div>
                        <span className="font-bold text-slate-900 font-mono text-indigo-700">
                          {p.sku}
                        </span>
                        <div className="font-semibold text-slate-800">{p.name}</div>
                        <div className="text-[10px] text-slate-400">Unit: {p.unit}</div>
                      </div>
                    </td>

                    {/* Standard Price */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-950 text-sm">
                          ₹{p.standardSellingPrice.toLocaleString('en-IN')}
                        </span>
                        {/* Quick +/- buttons */}
                        <div className="inline-flex rounded-lg border border-slate-200 bg-white shadow-2xs">
                          <button
                            type="button"
                            title="Increase price by 5%"
                            onClick={() => handleAdjustPrice(p.id, 5)}
                            className="p-1 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-l-md transition-colors"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            title="Decrease price by 5%"
                            onClick={() => handleAdjustPrice(p.id, -5)}
                            className="p-1 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-r-md transition-colors border-l border-slate-200"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </td>

                    {/* Promotional Window */}
                    <td className="py-3.5 px-3">
                      {priceInfo.isDiscountActive ? (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <Badge variant="success" size="sm">
                              <Sparkles className="w-3 h-3 mr-1" />
                              {priceInfo.discountPercent}% Promo Active
                            </Badge>
                            {priceInfo.daysRemaining !== undefined && (
                              <span className="text-[10px] text-emerald-800 font-bold bg-emerald-100/80 px-1.5 py-0.5 rounded">
                                {priceInfo.daysRemaining} days left
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {priceInfo.validFrom} to {priceInfo.validUntil}
                          </div>
                          {priceInfo.discountReason && (
                            <div className="text-[10px] italic text-slate-400">
                              "{priceInfo.discountReason}"
                            </div>
                          )}
                        </div>
                      ) : p.promotionalDiscountPercent ? (
                        <div className="space-y-0.5">
                          <Badge variant="neutral" size="sm">
                            <Clock className="w-3 h-3 mr-1" />
                            Promo Expired (Reverted)
                          </Badge>
                          <div className="text-[10px] text-slate-400 font-mono">
                            Expired on {p.discountValidUntil || 'N/A'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">No active promo</span>
                      )}
                    </td>

                    {/* Effective Price */}
                    <td className="py-3.5 px-3">
                      {priceInfo.isDiscountActive ? (
                        <div>
                          <div className="font-mono font-black text-emerald-700 text-sm">
                            ₹{priceInfo.effectivePrice.toLocaleString('en-IN')}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400 line-through">
                            ₹{priceInfo.basePrice.toLocaleString('en-IN')}
                          </div>
                        </div>
                      ) : (
                        <div className="font-mono font-bold text-slate-900 text-sm">
                          ₹{priceInfo.basePrice.toLocaleString('en-IN')}
                        </div>
                      )}
                    </td>

                    {/* Minimum Floor Price */}
                    <td className="py-3.5 px-3">
                      <span className="font-mono font-semibold text-rose-700">
                        ₹{p.minAllowedPrice.toLocaleString('en-IN')}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-3 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenPromoModal(p)}
                        className="text-xs"
                      >
                        <Calendar className="w-3.5 h-3.5 mr-1 text-indigo-600" />
                        <span>Promo Window</span>
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ── 4. Sales Representative Delegations Table ── */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Sales Representative Delegated Discount Authorities</CardTitle>
            <CardDescription>Individual discount limits configured for field sales personnel</CardDescription>
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[10px]">
                <th className="pb-3 px-3">Sales Representative</th>
                <th className="pb-3 px-3">Assigned Region</th>
                <th className="pb-3 px-3">Authorized Max Discount</th>
                <th className="pb-3 px-3">Requires Approval Above</th>
                <th className="pb-3 px-3">Current Month Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
              {salesUsers.map((rep) => (
                <tr key={rep.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
                        {rep.name.charAt(0)}
                      </div>
                      <div>
                        <span className="font-bold text-slate-900">{rep.name}</span>
                        <div className="text-[11px] text-slate-500">{rep.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 text-slate-600 capitalize">
                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-medium font-mono">
                      {rep.assignedRegionId}
                    </span>
                  </td>
                  <td className="py-3.5 px-3">
                    <Badge variant="warning" size="sm">
                      {rep.maxDiscountPercent}% Limit
                    </Badge>
                  </td>
                  <td className="py-3.5 px-3 text-amber-700 font-bold font-mono">
                    &gt; {rep.maxDiscountPercent}%
                  </td>
                  <td className="py-3.5 px-3 font-bold text-slate-900 font-mono">
                    ₹{rep.monthlySalesTarget?.toLocaleString('en-IN') || '1,200,000'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ── Modal: Set Promotional Discount Window ── */}
      {promoModalProduct && (
        <Modal
          isOpen={true}
          onClose={() => setPromoModalProduct(null)}
          title={`Set Time-Bound Promotional Discount: ${promoModalProduct.name}`}
        >
          <form onSubmit={handleSavePromoDiscount} className="space-y-4">
            <p className="text-xs text-slate-500 leading-relaxed">
              Configure a promotional discount for a specific timeframe. During this window, field sales and quotations will automatically apply this discount. Once expired, the selling price automatically reverts to standard baseline.
            </p>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Standard Base Price:</span>
                <strong className="font-mono text-slate-900">
                  ₹{promoModalProduct.standardSellingPrice.toLocaleString('en-IN')}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Absolute Floor Price:</span>
                <strong className="font-mono text-rose-700">
                  ₹{promoModalProduct.minAllowedPrice.toLocaleString('en-IN')}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Promotional Discount (%)
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={promoDiscountPct}
                  onChange={(e) => setPromoDiscountPct(Number(e.target.value))}
                  className="w-full text-xs font-mono font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Promotional Reason
                </label>
                <input
                  type="text"
                  value={promoReason}
                  onChange={(e) => setPromoReason(e.target.value)}
                  placeholder="e.g. Festive Offer, Q4 Clearance"
                  className="w-full text-xs bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Start Date (Valid From)
                </label>
                <input
                  type="date"
                  value={promoValidFrom}
                  onChange={(e) => setPromoValidFrom(e.target.value)}
                  className="w-full text-xs font-mono bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  End Date (Reverts After)
                </label>
                <input
                  type="date"
                  value={promoValidUntil}
                  onChange={(e) => setPromoValidUntil(e.target.value)}
                  className="w-full text-xs font-mono bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                  required
                />
              </div>
            </div>

            {/* Live Calculation Preview */}
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-950 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>Automatic Window Preview:</span>
              </div>
              <div>
                Promotional Selling Price: <strong>₹{Math.round(promoModalProduct.standardSellingPrice * (1 - promoDiscountPct / 100)).toLocaleString('en-IN')}</strong>
              </div>
              <div className="text-[11px] text-emerald-800">
                On <strong>{promoValidUntil}</strong> 23:59, discount expires and selling price automatically reverts back to ₹{promoModalProduct.standardSellingPrice.toLocaleString('en-IN')}.
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPromoModalProduct(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save &amp; Activate Promotional Window
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Modal: Set Inward Stock Selling Price & Markup ── */}
      {inwardPricingProduct && (
        <Modal
          isOpen={true}
          onClose={() => setInwardPricingProduct(null)}
          title={`Set Selling Price: ${inwardPricingProduct.name}`}
        >
          <form onSubmit={handleSaveInwardPricing} className="space-y-4">
            <p className="text-xs text-slate-500 leading-relaxed">
              Store received stock for this product. As Admin or Finance Lead, establish the standard commercial selling price and floor price threshold.
            </p>

            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Product SKU:</span>
                <span className="font-mono font-bold text-slate-900">{inwardPricingProduct.sku}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Landed Inward Unit Cost:</span>
                <span className="font-mono font-bold text-indigo-700">
                  ₹{(inwardPricingProduct.actualCost || 1000).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">
                Standard Selling Price (₹)
              </label>
              <input
                type="number"
                min={inwardPricingProduct.actualCost || 100}
                value={inwardSellingPrice}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setInwardSellingPrice(val);
                  setInwardFloorPrice(Math.round(val * 0.88));
                }}
                className="w-full text-sm font-mono font-bold bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-indigo-500"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">
                Minimum Floor Price (₹) — Strict Safeguard
              </label>
              <input
                type="number"
                min={inwardPricingProduct.actualCost || 100}
                max={inwardSellingPrice}
                value={inwardFloorPrice}
                onChange={(e) => setInwardFloorPrice(Number(e.target.value))}
                className="w-full text-sm font-mono font-bold bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 outline-none focus:border-indigo-500 text-rose-700"
                required
              />
              <span className="text-[11px] text-slate-400">
                Sales reps cannot quote below this price under any circumstances.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setInwardPricingProduct(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Establish Selling Price &amp; Activate Stock
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
