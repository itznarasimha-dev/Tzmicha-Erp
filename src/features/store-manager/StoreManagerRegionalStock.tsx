import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import {
  Boxes,
  Layers,
  Calendar,
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  Clock,
  MapPin,
  UtensilsCrossed,
  Cpu,
  FlaskConical,
  Package,
  HardHat,
  Search,
  Filter,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react';
import type { Batch, Product, ProductCategory } from '../../types';
import { formatINR } from '../../services/formatters';

export const StoreManagerRegionalStock: React.FC = () => {
  const {
    batches,
    products,
    categories,
    regions,
    currentUser,
    requestStockAdjustment,
  } = useErpStore();

  const [selectedCategoryCode, setSelectedCategoryCode] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Region filter
  const storeRegionId = currentUser?.assignedRegionId || 'all';
  const [selectedRegionId, setSelectedRegionId] = useState<string>(storeRegionId);

  // Adjust stock modal
  const [adjustBatch, setAdjustBatch] = useState<Batch | null>(null);
  const [adjustedQty, setAdjustedQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('Physical stock count reconciliation');

  const getRegionName = (regId?: string) => {
    if (!regId || regId === 'all') return 'National (All Regions)';
    return regions.find((r) => r.id === regId)?.name || regId;
  };

  // Enriched Batches
  const enrichedBatches = useMemo(() => {
    return batches.map((b) => {
      const prod = products.find((p) => p.id === b.productId);
      const cat = categories.find((c) => c.id === prod?.categoryId || c.name === prod?.categoryName);
      return {
        ...b,
        product: prod,
        category: cat,
      };
    });
  }, [batches, products, categories]);

  // Filtered Batches
  const filteredBatches = useMemo(() => {
    return enrichedBatches.filter((b) => {
      const matchesRegion =
        selectedRegionId === 'all' || !b.regionId || b.regionId === selectedRegionId;

      let matchesCategory = true;
      if (selectedCategoryCode !== 'all') {
        const fam = b.category?.family;
        const code = b.category?.code;
        matchesCategory = fam === selectedCategoryCode || code === selectedCategoryCode;
      }

      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        b.batchNumber.toLowerCase().includes(q) ||
        b.productName.toLowerCase().includes(q) ||
        (b.productSku && b.productSku.toLowerCase().includes(q));

      return matchesRegion && matchesCategory && matchesSearch;
    });
  }, [enrichedBatches, selectedRegionId, selectedCategoryCode, searchTerm]);

  // Category Metrics
  const categoryCounts = useMemo(() => {
    const list = enrichedBatches.filter(
      (b) => selectedRegionId === 'all' || !b.regionId || b.regionId === selectedRegionId
    );
    return {
      all: list.length,
      food_agro: list.filter((b) => b.category?.family === 'food_agro' || b.category?.code === 'FOOD-AGRO').length,
      electronics_machinery: list.filter((b) => b.category?.family === 'electronics_machinery' || b.category?.code === 'ELEC-MACH').length,
      industrial_chemicals: list.filter((b) => b.category?.family === 'industrial_chemicals' || b.category?.code === 'IND-CHEM').length,
      packaging_raw: list.filter((b) => b.category?.family === 'packaging_raw' || b.category?.code === 'PACK-RAW').length,
      safety_hardware: list.filter((b) => b.category?.family === 'safety_hardware' || b.category?.code === 'SAFE-PPE').length,
    };
  }, [enrichedBatches, selectedRegionId]);

  // Expiry check helper
  const getExpiryHealth = (batch: Batch & { product?: Product }) => {
    if (!batch.expiryDate) return null;
    const exp = new Date(batch.expiryDate).getTime();
    const now = Date.now();
    const diffDays = Math.ceil((exp - now) / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) {
      return { status: 'expired', label: 'EXPIRED (FEFO Stop)', color: 'bg-rose-100 text-rose-800 border-rose-300' };
    }
    if (diffDays <= 60) {
      return { status: 'near_expiry', label: `Near Expiry (${diffDays}d) - FEFO Priority`, color: 'bg-amber-100 text-amber-800 border-amber-300' };
    }
    return { status: 'healthy', label: `Expires in ${diffDays}d`, color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  };

  const handleOpenAdjust = (b: Batch) => {
    setAdjustBatch(b);
    setAdjustedQty(String(b.availableQuantity));
    setAdjustReason('Physical stock count variance adjustment');
  };

  const handleConfirmAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustBatch) return;

    const newQty = parseFloat(adjustedQty);
    if (isNaN(newQty) || newQty < 0) {
      alert('Please enter a valid non-negative quantity.');
      return;
    }

    const variance = newQty - adjustBatch.availableQuantity;
    requestStockAdjustment(
      adjustBatch.id,
      variance,
      variance < 0 ? 'damage' : 'expired_writeoff',
      adjustReason
    );

    setActionSuccessMessage(
      `Batch ${adjustBatch.batchNumber} adjustment requested (${variance > 0 ? `+${variance}` : variance} units). Submitted for verification.`
    );
    setTimeout(() => setActionSuccessMessage(null), 4000);
    setAdjustBatch(null);
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {actionSuccessMessage && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl flex items-center justify-between animate-fadeIn text-emerald-900 shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-semibold text-xs">{actionSuccessMessage}</span>
          </div>
          <button onClick={() => setActionSuccessMessage(null)} className="text-xs font-bold text-emerald-700">
            Dismiss
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
              Regional Stock Inventory
            </span>
            <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              Regional Store: <span className="font-bold text-slate-800">{getRegionName(selectedRegionId)}</span>
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Regional Stock &amp; Category Traceability
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Multi-category stock management: Food &amp; Agro (FEFO/Expiry), Electronics (Warranty/Serials), Industrial Resins (Hazard class), Packaging, and Safety tools.
          </p>
        </div>

        {/* Region Switcher */}
        {(currentUser?.role === 'admin' || currentUser?.assignedRegionId === 'all') && (
          <select
            value={selectedRegionId}
            onChange={(e) => setSelectedRegionId(e.target.value)}
            className="glass-input rounded-xl px-3 py-1.5 text-xs text-slate-800 bg-white font-medium cursor-pointer"
          >
            <option value="all">National (All Regions)</option>
            {regions.map((reg) => (
              <option key={reg.id} value={reg.id}>
                {reg.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Category Pills Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedCategoryCode('all')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap border ${
            selectedCategoryCode === 'all'
              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Boxes className="w-3.5 h-3.5" />
          <span>All Categories ({categoryCounts.all})</span>
        </button>

        <button
          onClick={() => setSelectedCategoryCode('food_agro')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap border ${
            selectedCategoryCode === 'food_agro'
              ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-emerald-50'
          }`}
        >
          <UtensilsCrossed className="w-3.5 h-3.5 text-emerald-600" />
          <span>Food &amp; Agro (Expiry &amp; FEFO) ({categoryCounts.food_agro})</span>
        </button>

        <button
          onClick={() => setSelectedCategoryCode('electronics_machinery')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap border ${
            selectedCategoryCode === 'electronics_machinery'
              ? 'bg-blue-700 text-white border-blue-700 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-blue-50'
          }`}
        >
          <Cpu className="w-3.5 h-3.5 text-blue-600" />
          <span>Electronics &amp; Hardware (Warranty) ({categoryCounts.electronics_machinery})</span>
        </button>

        <button
          onClick={() => setSelectedCategoryCode('industrial_chemicals')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap border ${
            selectedCategoryCode === 'industrial_chemicals'
              ? 'bg-purple-700 text-white border-purple-700 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-purple-50'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5 text-purple-600" />
          <span>Resins &amp; Chemicals (Hazard/FEFO) ({categoryCounts.industrial_chemicals})</span>
        </button>

        <button
          onClick={() => setSelectedCategoryCode('packaging_raw')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap border ${
            selectedCategoryCode === 'packaging_raw'
              ? 'bg-amber-700 text-white border-amber-700 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-50'
          }`}
        >
          <Package className="w-3.5 h-3.5 text-amber-600" />
          <span>Packaging &amp; Raw Materials ({categoryCounts.packaging_raw})</span>
        </button>

        <button
          onClick={() => setSelectedCategoryCode('safety_hardware')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap border ${
            selectedCategoryCode === 'safety_hardware'
              ? 'bg-orange-700 text-white border-orange-700 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-orange-50'
          }`}
        >
          <HardHat className="w-3.5 h-3.5 text-orange-600" />
          <span>Safety PPE Tools ({categoryCounts.safety_hardware})</span>
        </button>
      </div>

      {/* Search Input */}
      <Card className="p-3">
        <div className="w-full md:w-84">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search by lot number, product name, or SKU..."
          />
        </div>
      </Card>

      {/* Stock Batches Table */}
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Regional Stock Lots &amp; Batches</h2>
            <p className="text-[11px] text-slate-500">
              Live physical inventory stored in your regional store with FEFO expiry and warranty tracking.
            </p>
          </div>
          <span className="text-xs text-slate-400 font-medium">{filteredBatches.length} Lots Found</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Product &amp; SKU</th>
                <th className="py-3 px-4">Category &amp; Specs</th>
                <th className="py-3 px-4">Lot / Batch #</th>
                <th className="py-3 px-4">Expiry / Warranty Health</th>
                <th className="py-3 px-4 text-right">Available Qty</th>
                <th className="py-3 px-4 text-right">Reserved Qty</th>
                {currentUser?.role !== 'store_manager' ? (
                  <th className="py-3 px-4 text-right">Unit Landed Cost</th>
                ) : (
                  <th className="py-3 px-4">Storage Bay Location</th>
                )}
                <th className="py-3 px-4 text-right">Store Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBatches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Boxes className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <span className="font-semibold text-xs">No stock batches found matching the selected filters.</span>
                  </td>
                </tr>
              ) : (
                filteredBatches.map((b) => {
                  const expHealth = getExpiryHealth(b);
                  const isFood = b.category?.family === 'food_agro' || b.category?.code === 'FOOD-AGRO';
                  const isElec = b.category?.family === 'electronics_machinery' || b.category?.code === 'ELEC-MACH';
                  const isChem = b.category?.family === 'industrial_chemicals' || b.category?.code === 'IND-CHEM';

                  return (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{b.productName}</div>
                        <div className="text-[10px] text-slate-400 font-mono">SKU: {b.productSku}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200 inline-block mb-1">
                          {b.category?.name || 'Standard SKU'}
                        </span>
                        {isFood && (
                          <div className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                            <span>FEFO Tracking Required</span>
                          </div>
                        )}
                        {isElec && (
                          <div className="text-[10px] text-blue-700 font-semibold">
                            {b.product?.warrantyPeriodMonths || 12}-Mo Warranty • Serialized
                          </div>
                        )}
                        {isChem && (
                          <div className="text-[10px] text-purple-700 font-semibold">
                            Hazard: {b.product?.hazardClass || 'Class 3 Flammable'}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-700">
                        {b.batchNumber}
                        <div className="text-[10px] text-slate-400 font-normal">
                          Mfg: {b.manufacturingDate || 'N/A'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {expHealth ? (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${expHealth.color}`}>
                            {expHealth.label}
                          </span>
                        ) : isElec ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                            12-Month Factory Warranty
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">Non-expiring</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 text-sm">
                        {b.availableQuantity}
                        <span className="text-[10px] text-slate-500 font-normal ml-1">
                          {b.product?.unit || 'Units'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-600">
                        {b.reservedQuantity || 0}
                      </td>
                      {currentUser?.role !== 'store_manager' ? (
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-800">
                          {formatINR(b.actualUnitCost || 0)}
                        </td>
                      ) : (
                        <td className="py-3.5 px-4">
                          <span className="font-mono text-slate-700 text-[11px] font-medium block">
                            {b.locationId || 'Bay 01 - Shelf A'}
                          </span>
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenAdjust(b)}
                          className="text-xs py-1 px-2.5 text-slate-700 border-slate-200 hover:bg-slate-100 cursor-pointer"
                        >
                          Adjust Count
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ─── MODAL: ADJUST STOCK COUNT ─── */}
      {adjustBatch && (
        <Modal
          isOpen={true}
          onClose={() => setAdjustBatch(null)}
          title={`Adjust Stock Count: ${adjustBatch.batchNumber}`}
          description={`Product: ${adjustBatch.productName} • Current Available: ${adjustBatch.availableQuantity}`}
          maxWidth="md"
        >
          <form onSubmit={handleConfirmAdjust} className="space-y-4 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                New Verified Available Quantity *
              </label>
              <input
                type="number"
                min="0"
                value={adjustedQty}
                onChange={(e) => setAdjustedQty(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 bg-white"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Adjustment Reason / Note *
              </label>
              <textarea
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                rows={3}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <Button variant="outline" size="sm" type="button" onClick={() => setAdjustBatch(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Confirm Adjustment
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
