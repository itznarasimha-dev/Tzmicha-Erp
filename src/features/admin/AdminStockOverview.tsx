import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/Input';
import {
  Warehouse,
  Boxes,
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  TrendingDown,
  Sparkles,
  Layers,
  ArrowRightLeft,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  PackageCheck,
  Eye,
} from 'lucide-react';
import { formatINR } from '../../services/formatters';
import { getEffectiveProductSellingPrice } from '../../services/pricingService';

export const AdminStockOverview: React.FC = () => {
  const {
    batches,
    warehouses,
    regions,
    products,
    selectedRegionId,
    setSelectedRegionId,
  } = useErpStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedBatchDetails, setSelectedBatchDetails] = useState<any | null>(null);

  // Filtered Batches List
  const filteredBatches = useMemo(() => {
    return (batches || []).filter((b) => {
      const matchesRegion = selectedRegionId === 'all' || b.regionId === selectedRegionId;
      const matchesWarehouse = selectedWarehouseId === 'all' || b.warehouseId === selectedWarehouseId;

      const q = (searchTerm || '').toLowerCase().trim();
      const matchesSearch =
        !q ||
        (b.productName || '').toLowerCase().includes(q) ||
        (b.batchNumber || '').toLowerCase().includes(q) ||
        (b.productSku || '').toLowerCase().includes(q);

      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'in_stock'
          ? b.availableQuantity > 0 && b.status === 'active'
          : statusFilter === 'low_stock'
          ? b.availableQuantity > 0 && b.availableQuantity <= 50
          : statusFilter === 'near_expiry'
          ? b.status === 'near_expiry'
          : statusFilter === 'quarantined'
          ? b.status === 'quarantined'
          : true;

      return matchesRegion && matchesWarehouse && matchesSearch && matchesStatus;
    });
  }, [batches, selectedRegionId, selectedWarehouseId, searchTerm, statusFilter]);

  // Aggregate Metrics
  const totalAvailable = filteredBatches.reduce((s, b) => s + (b.availableQuantity || 0), 0);
  const totalReserved = filteredBatches.reduce((s, b) => s + (b.reservedQuantity || 0), 0);
  const totalDispatched = filteredBatches.reduce((s, b) => s + (b.dispatchedQuantity || 0), 0);

  // Pagination calculation
  const totalItems = filteredBatches.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const paginatedBatches = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredBatches.slice(start, start + pageSize);
  }, [filteredBatches, currentPage, pageSize]);

  return (
    <div className="space-y-6">
      {/* ─── Header ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
              Regional Available Stock &amp; Pricing Master
            </h1>
            <Badge variant="primary" size="sm" className="bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800">
              Multi-Depot Real-time Ledger
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Consolidated inventory balances across all regional warehouses, storage bays, standard selling prices, and active promotional discounts.
          </p>
        </div>

        {/* Region & Warehouse Filters in Header */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Region Selector */}
          <div className="flex items-center gap-2 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 px-3 py-1.5 rounded-2xl text-xs shadow-xs">
            <Warehouse className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="font-semibold text-slate-700 dark:text-slate-300">Region:</span>
            <select
              value={selectedRegionId}
              onChange={(e) => {
                setSelectedRegionId(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent text-indigo-950 dark:text-indigo-200 font-bold focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-white dark:bg-slate-900">All Regions Consolidated</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id} className="bg-white dark:bg-slate-900">
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          {/* Warehouse Selector */}
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-2xl text-xs shadow-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Warehouse:</span>
            <select
              value={selectedWarehouseId}
              onChange={(e) => {
                setSelectedWarehouseId(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent text-slate-900 dark:text-slate-100 font-bold focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-white dark:bg-slate-900">All Warehouses / Depots</option>
              {warehouses
                .filter((w) => selectedRegionId === 'all' || w.regionId === selectedRegionId)
                .map((w) => (
                  <option key={w.id} value={w.id} className="bg-white dark:bg-slate-900">
                    {w.name} ({w.city || w.code})
                  </option>
                ))}
            </select>
          </div>
        </div>
      </div>

      {/* ─── Summary KPI Mini-cards ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
              Available For Immediate Order
            </p>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5 font-mono">
              {totalAvailable.toLocaleString('en-IN')} units
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Available in selected warehouses
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900/60 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider">
              Reserved Against Booked Orders
            </p>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5 font-mono">
              {totalReserved.toLocaleString('en-IN')} units
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Allocated to pending dispatch
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-purple-200/80 dark:border-purple-900/60 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-purple-800 dark:text-purple-300 uppercase tracking-wider">
              Completed Customer Deliveries
            </p>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-0.5 font-mono">
              {totalDispatched.toLocaleString('en-IN')} units
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Outward transit completed
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 flex items-center justify-center">
            <Warehouse className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ─── Search & Status Filters ─── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex-1 max-w-sm">
          <SearchInput
            value={searchTerm}
            onChange={(val) => {
              setSearchTerm(val);
              setCurrentPage(1);
            }}
            placeholder="Search by Product, Batch Number, or SKU..."
            className="text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-slate-700 dark:text-slate-200 font-medium focus:outline-none cursor-pointer"
          >
            <option value="all">All Stock Statuses</option>
            <option value="in_stock">In Stock (Active Available)</option>
            <option value="low_stock">Low Stock (≤ 50 units)</option>
            <option value="near_expiry">Near Expiry Warning</option>
            <option value="quarantined">Quarantined / QC Hold</option>
          </select>

          {/* Page Size Selector */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Show:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1 text-slate-700 dark:text-slate-200 font-bold focus:outline-none cursor-pointer"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </div>

      {/* ─── Batches Table ─── */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Physical Batch Registry with Standard &amp; Promo Selling Prices</CardTitle>
              <CardDescription>
                Shows landed unit cost, catalog standard price, active promotional rate, minimum floor price, and stock levels.
              </CardDescription>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Showing <strong>{filteredBatches.length}</strong> active batches
            </span>
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-500 font-semibold uppercase text-[10px]">
                <th className="pb-3 px-3">Batch Number</th>
                <th className="pb-3 px-3">Product Name &amp; SKU</th>
                <th className="pb-3 px-3">Warehouse &amp; Depot</th>
                <th className="pb-3 px-3 text-center">Available Units</th>
                <th className="pb-3 px-3 text-center">Reserved Units</th>
                <th className="pb-3 px-3">Actual Landed Cost</th>
                <th className="pb-3 px-3">Catalog Standard Price</th>
                <th className="pb-3 px-3">Effective Selling Price</th>
                <th className="pb-3 px-3">Floor Price</th>
                <th className="pb-3 px-3 text-right">Status</th>
                <th className="pb-3 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-medium">
              {paginatedBatches.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400 dark:text-slate-500">
                    No batches match the selected region, warehouse, or search criteria.
                  </td>
                </tr>
              ) : (
                paginatedBatches.map((b) => {
                  const wh = warehouses.find((w) => w.id === b.warehouseId);
                  const reg = regions.find((r) => r.id === b.regionId);
                  const prod = products.find((p) => p.id === b.productId || p.sku === b.productSku);

                  const pricing = prod ? getEffectiveProductSellingPrice(prod) : null;
                  const standardPrice = prod?.sellingPrice || prod?.price || b.actualUnitCost * 1.35;
                  const effectivePrice = pricing?.effectivePrice || standardPrice;
                  const floorPrice = prod?.minSellingPrice || Math.round(standardPrice * 0.85);
                  const isOnPromo = pricing?.isPromotional && pricing.discountPercent > 0;

                  return (
                    <tr key={b.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3 px-3 font-bold text-slate-900 dark:text-slate-100 font-mono">
                        {b.batchNumber}
                        <div className="text-[10px] text-slate-400 font-sans font-normal">Exp: {b.expiryDate}</div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{b.productName}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">SKU: {b.productSku}</div>
                      </td>

                      <td className="py-3 px-3">
                        <div className="text-slate-800 dark:text-slate-200">{wh?.name || 'Central Depot'}</div>
                        <div className="text-[10px] text-indigo-700 dark:text-indigo-400 font-semibold">{reg?.name}</div>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400 font-mono text-sm">
                          {b.availableQuantity}
                        </span>
                        {b.availableQuantity <= 50 && (
                          <span className="block text-[10px] text-amber-600 dark:text-amber-400 font-bold">Low Stock</span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-center font-bold text-blue-700 dark:text-blue-400 font-mono">
                        {b.reservedQuantity}
                      </td>

                      <td className="py-3 px-3 font-bold text-slate-700 dark:text-slate-300 font-mono">
                        ₹{b.actualUnitCost.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3 px-3 font-mono font-medium text-slate-600 dark:text-slate-400">
                        {isOnPromo ? (
                          <span className="line-through text-slate-400 mr-1.5">
                            ₹{standardPrice.toLocaleString('en-IN')}
                          </span>
                        ) : (
                          <span>₹{standardPrice.toLocaleString('en-IN')}</span>
                        )}
                      </td>

                      <td className="py-3 px-3 font-bold font-mono">
                        <span className="text-indigo-700 dark:text-indigo-400">
                          ₹{effectivePrice.toLocaleString('en-IN')}
                        </span>
                        {isOnPromo && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] bg-rose-50 text-rose-700 border border-rose-200 font-sans font-bold">
                            -{pricing?.discountPercent}% Promo
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        ₹{floorPrice.toLocaleString('en-IN')}
                      </td>

                      <td className="py-3 px-3 text-right">
                        <Badge
                          size="sm"
                          variant={b.status === 'active' ? 'success' : b.status === 'near_expiry' ? 'warning' : 'danger'}
                        >
                          {b.status.replace('_', ' ')}
                        </Badge>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-[11px] px-2 py-1"
                          onClick={() => setSelectedBatchDetails(b)}
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ─── Pagination Footer ─── */}
        {totalPages > 1 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Showing {(currentPage - 1) * pageSize + 1} to{' '}
              {Math.min(currentPage * pageSize, totalItems)} of {totalItems} batches
            </span>

            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Previous
              </Button>

              <span className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200">
                Page {currentPage} of {totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="flex items-center gap-1"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Batch Inspection Modal */}
      {selectedBatchDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Batch Detailed Provenance: {selectedBatchDetails.batchNumber}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedBatchDetails.productName} ({selectedBatchDetails.productSku})
                </p>
              </div>
              <Badge variant="success" size="sm">QC Passed</Badge>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-500 dark:text-slate-400 block">Available Quantity:</span>
                <strong className="text-sm font-mono text-emerald-700 dark:text-emerald-400">
                  {selectedBatchDetails.availableQuantity} units
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-500 dark:text-slate-400 block">Reserved Quantity:</span>
                <strong className="text-sm font-mono text-blue-700 dark:text-blue-400">
                  {selectedBatchDetails.reservedQuantity} units
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-500 dark:text-slate-400 block">Landed Unit Cost:</span>
                <strong className="text-sm font-mono text-slate-900 dark:text-slate-100">
                  ₹{selectedBatchDetails.actualUnitCost.toLocaleString('en-IN')}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
                <span className="text-slate-500 dark:text-slate-400 block">Expiry Date:</span>
                <strong className="text-sm font-mono text-slate-900 dark:text-slate-100">
                  {selectedBatchDetails.expiryDate}
                </strong>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button variant="primary" size="sm" onClick={() => setSelectedBatchDetails(null)}>
                Close Batch Inspector
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
