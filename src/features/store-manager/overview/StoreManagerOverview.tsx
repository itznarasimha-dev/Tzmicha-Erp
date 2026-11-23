import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useErpStore } from '../../../store/useErpStore';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import {
  Boxes,
  Truck,
  PackageCheck,
  RotateCcw,
  ShieldAlert,
  ArrowRightLeft,
  Receipt,
  MessageSquare,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  TrendingUp,
  Layers,
  UtensilsCrossed,
  Cpu,
  FlaskConical,
  Package,
  HardHat,
  Eye,
  Camera,
} from 'lucide-react';
import { formatINR } from '../../../services/formatters';

export function StoreManagerOverview({ onMobileMenuOpen }: { onMobileMenuOpen?: () => void }) {
  const navigate = useNavigate();
  void onMobileMenuOpen;

  const {
    currentUser,
    currentOrganization,
    batches,
    inwardReceipts,
    purchaseOrders,
    customerReturns,
    receivingDiscrepancies,
    transitDamageIncidents,
    regions,
    postGoodsReceiptToInventory,
  } = useErpStore();

  const storeRegionId = currentUser?.assignedRegionId || 'all';
  const [selectedRegionId, setSelectedRegionId] = useState<string>(storeRegionId);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  const getRegionName = (regId?: string) => {
    if (!regId || regId === 'all') return 'National (All Regions)';
    return regions.find((r) => r.id === regId)?.name || regId;
  };

  // Regional Batches & Valuation
  const regionalBatches = useMemo(() => {
    return batches.filter(
      (b) => selectedRegionId === 'all' || !b.regionId || b.regionId === selectedRegionId
    );
  }, [batches, selectedRegionId]);

  const totalStockValue = useMemo(() => {
    return regionalBatches.reduce(
      (sum, b) => sum + (b.availableQuantity * (b.actualUnitCost || 0)),
      0
    );
  }, [regionalBatches]);

  const totalStockQty = useMemo(() => {
    return regionalBatches.reduce(
      (sum, b) => sum + (b.availableQuantity || 0),
      0
    );
  }, [regionalBatches]);

  // Regional Inward Receipts
  const regionalInwards = useMemo(() => {
    return inwardReceipts.filter(
      (r) => selectedRegionId === 'all' || !r.regionId || r.regionId === selectedRegionId
    );
  }, [inwardReceipts, selectedRegionId]);

  // Pending Actions Counts
  const pendingQCInwards = useMemo(() => {
    return regionalInwards.filter(
      (r) => r.status === 'awaiting_inspection' || r.status === 'received'
    ).length;
  }, [regionalInwards]);

  const pendingDamageAdminClaims = useMemo(() => {
    return regionalInwards.filter(
      (r) => r.status === 'pending_admin_approval'
    ).length;
  }, [regionalInwards]);

  const approvedDamageReadyToRestock = useMemo(() => {
    return regionalInwards.filter(
      (r) => r.status === 'partially_accepted' && r.adminDecision === 'partial_acceptance'
    );
  }, [regionalInwards]);

  const pendingReturnsToRestock = useMemo(() => {
    return (customerReturns || []).filter(
      (r) =>
        (selectedRegionId === 'all' || !r.restockedRegionId || r.restockedRegionId === selectedRegionId) &&
        r.status === 'admin_approved_awaiting_store'
    );
  }, [customerReturns, selectedRegionId]);

  const incomingPosCount = useMemo(() => {
    return (purchaseOrders || []).filter(
      (po) =>
        (selectedRegionId === 'all' || !po.destinationRegionId || po.destinationRegionId === selectedRegionId) &&
        (po.status === 'approved' || po.status === 'sent_to_supplier')
    ).length;
  }, [purchaseOrders, selectedRegionId]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {actionSuccessMessage && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl flex items-center justify-between animate-fadeIn text-emerald-900 shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-semibold text-xs">{actionSuccessMessage}</span>
          </div>
          <button
            onClick={() => setActionSuccessMessage(null)}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Hero Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
              Store Keeper Command
            </span>
            <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              Regional Store Territory: <strong className="text-slate-800">{getRegionName(selectedRegionId)}</strong>
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Regional Store Command Overview
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Authoritative inventory control: Manage dock receipts, upload damage photo proof to Admin, receive customer returns, and track category lifecycles.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {(currentUser?.role === 'admin' || currentUser?.assignedRegionId === 'all') && (
            <select
              value={selectedRegionId}
              onChange={(e) => setSelectedRegionId(e.target.value)}
              className="glass-input rounded-xl px-3 py-2 text-xs text-slate-800 bg-white font-medium cursor-pointer"
            >
              <option value="all">National (All Regions)</option>
              {regions.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {reg.name}
                </option>
              ))}
            </select>
          )}

          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/store-manager/inward-receipts')}
            className="flex items-center gap-1.5 cursor-pointer"
          >
            <PackageCheck className="w-4 h-4" />
            <span>Open Inward Dock (4 Tabs)</span>
          </Button>
        </div>
      </div>

      {/* Action-Required Banners */}
      {approvedDamageReadyToRestock.length > 0 && (
        <div className="p-4 bg-purple-50/90 border border-purple-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-purple-950 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold block">
                Admin Approved Partial Rejection for {approvedDamageReadyToRestock.length} Consignment(s)!
              </span>
              <p className="text-[11px] text-purple-800">
                Admin issued Return Gate Pass for damaged units and instructed to preserve acceptable good units in regional stock.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/store-manager/inward-receipts')}
            className="bg-purple-600 hover:bg-purple-700 text-white text-xs cursor-pointer whitespace-nowrap"
          >
            Review Admin Rulings &amp; Restock
          </Button>
        </div>
      )}

      {pendingReturnsToRestock.length > 0 && (
        <div className="p-4 bg-emerald-50/90 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-950 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold block">
                {pendingReturnsToRestock.length} Customer Return(s) Approved by Admin Awaiting Regional Intake!
              </span>
              <p className="text-[11px] text-emerald-800">
                Service role returns validated by Admin: inspect physically at regional dock and 1-click restock to inventory.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/store-manager/customer-returns')}
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs cursor-pointer whitespace-nowrap"
          >
            Open Returns Desk
          </Button>
        </div>
      )}

      {/* 4 KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 border-l-4 border-l-indigo-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {currentUser?.role === 'store_manager' ? 'Regional Stock Inventory' : 'Regional Stock Valuation'}
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <Boxes className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900">
            {currentUser?.role === 'store_manager' ? `${totalStockQty} Units` : formatINR(totalStockValue)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {currentUser?.role === 'store_manager'
              ? `${regionalBatches.length} active batches ready for dispatch`
              : `Live value across ${regionalBatches.length} active lots`}
          </p>
        </Card>

        <Card className="p-5 border-l-4 border-l-amber-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Incoming Orders from Admin/Finance
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
              <Truck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-amber-900">
            {incomingPosCount} POs Ready
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Scheduled for dock delivery &amp; GRN generation</p>
        </Card>

        <Card className="p-5 border-l-4 border-l-rose-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Damage Claims Desk
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-rose-900">
            {pendingDamageAdminClaims} Awaiting Admin
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Damage photo proofs submitted to Admin</p>
        </Card>

        <Card className="p-5 border-l-4 border-l-purple-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Customer Returns Recovery
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
              <RotateCcw className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-purple-900">
            {pendingReturnsToRestock.length} Ready to Restock
          </div>
          <p className="text-[11px] text-slate-400 mt-1">From Service role approved by Admin</p>
        </Card>
      </div>

      {/* Quick Launchpad Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => navigate('/store-manager/inward-receipts')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-indigo-300 hover:shadow-sm transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <PackageCheck className="w-4 h-4" />
          </div>
          <span className="text-xs font-bold text-slate-900 block">Dock Inward (4 Tabs)</span>
          <span className="text-[10px] text-slate-400">GRN Master &amp; Damage Desk</span>
        </button>

        <button
          onClick={() => navigate('/store-manager/suppliers-pos')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-amber-300 hover:shadow-sm transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <Truck className="w-4 h-4" />
          </div>
          <span className="text-xs font-bold text-slate-900 block">Suppliers &amp; Inward POs</span>
          <span className="text-[10px] text-slate-400">1-Click Dock Intake</span>
        </button>

        <button
          onClick={() => navigate('/store-manager/customer-returns')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-purple-300 hover:shadow-sm transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <RotateCcw className="w-4 h-4" />
          </div>
          <span className="text-xs font-bold text-slate-900 block">Customer Returns</span>
          <span className="text-[10px] text-slate-400">Restock Valid Units</span>
        </button>

        <button
          onClick={() => navigate('/store-manager/inventory')}
          className="p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-emerald-300 hover:shadow-sm transition-all text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
            <Boxes className="w-4 h-4" />
          </div>
          <span className="text-xs font-bold text-slate-900 block">Regional Categories</span>
          <span className="text-[10px] text-slate-400">Food, Electronics, Resins</span>
        </button>
      </div>

      {/* Two Columns: Recent Inwards & Customer Returns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Inward Receipts */}
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Recent Dock Inward Consignments</h2>
              <p className="text-[11px] text-slate-400">Latest deliveries logged at regional dock gate</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/store-manager/inward-receipts')}
              className="text-[11px] py-1 px-2.5"
            >
              View All GRNs
            </Button>
          </div>

          <div className="divide-y divide-slate-100">
            {regionalInwards.slice(0, 4).length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No inward deliveries logged in this region yet.
              </div>
            ) : (
              regionalInwards.slice(0, 4).map((r) => (
                <div key={r.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-indigo-700">{r.receiptNumber}</span>
                      <Badge
                        variant={
                          r.status === 'stock_available'
                            ? 'success'
                            : r.status === 'pending_admin_approval'
                            ? 'danger'
                            : r.status === 'partially_accepted'
                            ? 'purple'
                            : 'warning'
                        }
                        size="sm"
                      >
                        {r.status === 'stock_available' ? 'Stock Available' : r.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <div className="text-xs font-medium text-slate-800 mt-0.5">{r.productName}</div>
                    <div className="text-[10px] text-slate-400">
                      Supplier: {r.supplierName} • Count: {r.receivedQuantity} {r.unit}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-xs text-slate-900">{formatINR(r.totalCost)}</div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      {new Date(r.date).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Customer Returns Pipeline */}
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Customer Returns Awaiting Restock</h2>
              <p className="text-[11px] text-slate-400">Validated by Admin from Service role</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/store-manager/customer-returns')}
              className="text-[11px] py-1 px-2.5"
            >
              Returns Desk
            </Button>
          </div>

          <div className="divide-y divide-slate-100">
            {pendingReturnsToRestock.slice(0, 4).length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No customer returns currently waiting for physical intake.
              </div>
            ) : (
              pendingReturnsToRestock.slice(0, 4).map((ret) => (
                <div key={ret.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50/70 transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-purple-700">{ret.returnNumber}</span>
                      <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                        Admin Approved
                      </span>
                    </div>
                    <div className="text-xs font-medium text-slate-800 mt-0.5">{ret.productName}</div>
                    <div className="text-[10px] text-slate-400">
                      Customer: {ret.customerName} • Qty: {ret.returnedQuantity} {ret.unit}
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate('/store-manager/customer-returns')}
                    className="bg-purple-600 hover:bg-purple-700 text-white text-[11px] py-1 px-2.5"
                  >
                    Restock
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
