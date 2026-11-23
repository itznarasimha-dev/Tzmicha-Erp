import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import {
  RotateCcw,
  CheckCircle2,
  AlertOctagon,
  PackageCheck,
  ShieldCheck,
  Camera,
  Eye,
  Clock,
  MapPin,
  Calendar,
  Layers,
  Check,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import type { CustomerReturnRecord } from '../../types';
import { formatINR } from '../../services/formatters';

export const StoreManagerCustomerReturns: React.FC = () => {
  const {
    customerReturns,
    regions,
    currentUser,
    receiveAndRestockCustomerReturn,
  } = useErpStore();

  const [statusFilter, setStatusFilter] = useState<'all' | 'admin_approved_awaiting_store' | 'restocked_to_inventory' | 'scrapped_by_store'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Region filter
  const storeRegionId = currentUser?.assignedRegionId || 'all';
  const [selectedRegionId, setSelectedRegionId] = useState<string>(storeRegionId);

  // Action Modals State
  const [selectedReturnForRestock, setSelectedReturnForRestock] = useState<CustomerReturnRecord | null>(null);
  const [restockBatchNumber, setRestockBatchNumber] = useState('');
  const [restockNotes, setRestockNotes] = useState('');
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  const getRegionName = (regId?: string) => {
    if (!regId || regId === 'all') return 'National (All Regions)';
    return regions.find((r) => r.id === regId)?.name || regId;
  };

  // Filtered Returns
  const filteredReturns = useMemo(() => {
    return (customerReturns || []).filter((ret) => {
      const matchesRegion =
        selectedRegionId === 'all' ||
        !ret.restockedRegionId ||
        ret.restockedRegionId === selectedRegionId;
      const matchesStatus = statusFilter === 'all' || ret.status === statusFilter;
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        ret.returnNumber.toLowerCase().includes(q) ||
        ret.customerName.toLowerCase().includes(q) ||
        ret.productName.toLowerCase().includes(q) ||
        (ret.invoiceNumber && ret.invoiceNumber.toLowerCase().includes(q));
      return matchesRegion && matchesStatus && matchesSearch;
    });
  }, [customerReturns, selectedRegionId, statusFilter, searchTerm]);

  // Counts
  const readyToRestockCount = useMemo(() => {
    return (customerReturns || []).filter(
      (r) =>
        (selectedRegionId === 'all' || !r.restockedRegionId || r.restockedRegionId === selectedRegionId) &&
        r.status === 'admin_approved_awaiting_store'
    ).length;
  }, [customerReturns, selectedRegionId]);

  const restockedCount = useMemo(() => {
    return (customerReturns || []).filter(
      (r) =>
        (selectedRegionId === 'all' || !r.restockedRegionId || r.restockedRegionId === selectedRegionId) &&
        r.status === 'restocked_to_inventory'
    ).length;
  }, [customerReturns, selectedRegionId]);

  // Open Restock Modal
  const handleOpenRestock = (ret: CustomerReturnRecord) => {
    setSelectedReturnForRestock(ret);
    setRestockBatchNumber(`RET-${ret.productSku.slice(0, 4)}-${Date.now().toString().slice(-4)}`);
    setRestockNotes(`Inspected customer return ${ret.returnNumber}; seals verified and restocked into regional store.`);
  };

  // Execute Restock
  const handleConfirmRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReturnForRestock) return;

    const targetRegion = selectedRegionId !== 'all' ? selectedRegionId : storeRegionId !== 'all' ? storeRegionId : 'reg-west';

    const res = receiveAndRestockCustomerReturn(
      selectedReturnForRestock.id,
      'restock',
      targetRegion,
      `Lot: ${restockBatchNumber}. ${restockNotes}`
    );

    if (res.success) {
      setActionSuccessMessage(res.message);
      setTimeout(() => setActionSuccessMessage(null), 5000);
      setSelectedReturnForRestock(null);
    } else {
      alert(res.message);
    }
  };

  // Mark as Scrap
  const handleMarkAsScrap = (ret: CustomerReturnRecord) => {
    const confirmScrap = window.confirm(
      `Mark return ${ret.returnNumber} (${ret.returnedQuantity} units of ${ret.productName}) as SCRAP / UNSALVAGEABLE?`
    );
    if (!confirmScrap) return;

    const targetRegion = selectedRegionId !== 'all' ? selectedRegionId : storeRegionId !== 'all' ? storeRegionId : 'reg-west';
    const res = receiveAndRestockCustomerReturn(
      ret.id,
      'scrap',
      targetRegion,
      `Marked as scrapped by Store Keeper ${currentUser?.name}: Product damaged/unfit for inventory.`
    );

    if (res.success) {
      setActionSuccessMessage(res.message);
      setTimeout(() => setActionSuccessMessage(null), 4000);
    } else {
      alert(res.message);
    }
  };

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

      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 uppercase tracking-wider">
              Customer Returns Recovery
            </span>
            <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
              <MapPin className="w-3.5 h-3.5 text-purple-600" />
              Regional Store: <span className="font-bold text-slate-800">{getRegionName(selectedRegionId)}</span>
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Customer Returns Receiving Desk
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Service role customer returns verified &amp; approved by Admin: inspect physically at regional dock and restock or scrap.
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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-purple-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Approved Returns Awaiting Restock
            </span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-purple-900">
            {readyToRestockCount} Returns
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Admin approved; ready for physical dock intake</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Successfully Restocked to Store
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-emerald-900">
            {restockedCount} Returns
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Units added back to active regional stock lots</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-slate-400">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Returns Handled
            </span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-600">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">
            {(customerReturns || []).length} Records
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Complete Service → Admin → Store Keeper chain</p>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="w-full md:w-84">
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search by RMA number, customer, product, or invoice..."
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <span className="text-xs font-bold text-slate-500">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="glass-input rounded-xl px-3 py-1.5 text-xs text-slate-800 bg-white cursor-pointer font-medium"
            >
              <option value="all">All Return Statuses</option>
              <option value="admin_approved_awaiting_store">Admin Approved (Ready for Store)</option>
              <option value="restocked_to_inventory">Restocked to Inventory</option>
              <option value="scrapped_by_store">Scrapped by Store</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Returns List */}
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Customer Product Returns Pipeline</h2>
            <p className="text-[11px] text-slate-500">
              Inspect physical customer returns, verify Admin approval notes, and restock acceptable units into regional batches.
            </p>
          </div>
          <span className="text-xs text-slate-400 font-medium">{filteredReturns.length} Records</span>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredReturns.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <RotateCcw className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <span className="font-semibold text-xs">No customer return records matching current filters.</span>
            </div>
          ) : (
            filteredReturns.map((ret) => {
              const isReadyForStore = ret.status === 'admin_approved_awaiting_store';
              const isRestocked = ret.status === 'restocked_to_inventory';
              const isScrapped = ret.status === 'scrapped_by_store';

              return (
                <div key={ret.id} className="p-5 space-y-4 hover:bg-slate-50/50 transition-colors">
                  {/* Top Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-sm text-purple-700">{ret.returnNumber}</span>
                      <Badge
                        variant={
                          isReadyForStore
                            ? 'purple'
                            : isRestocked
                            ? 'success'
                            : isScrapped
                            ? 'danger'
                            : 'neutral'
                        }
                        size="sm"
                      >
                        {isReadyForStore
                          ? 'Admin Approved: Awaiting Store Restock'
                          : isRestocked
                          ? 'Restocked to Regional Inventory'
                          : isScrapped
                          ? 'Scrapped / Defective'
                          : ret.status}
                      </Badge>
                      <span className="text-xs text-slate-500">
                        Customer: <strong className="text-slate-800">{ret.customerName}</strong>
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 font-mono">
                      Date: {new Date(ret.returnDate).toLocaleDateString('en-IN')} • Inv: {ret.invoiceNumber || 'N/A'}
                    </span>
                  </div>

                  {/* Return Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Product &amp; SKU
                      </span>
                      <span className="text-xs font-bold text-slate-800">{ret.productName}</span>
                      <div className="text-[10px] text-slate-500 font-mono">SKU: {ret.productSku}</div>
                    </div>

                    <div className="p-3 rounded-xl bg-purple-50 border border-purple-200">
                      <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider block">
                        Returned Quantity
                      </span>
                      <span className="text-sm font-bold font-mono text-purple-900">
                        {ret.returnedQuantity} {ret.unit}
                      </span>
                      <div className="text-[10px] text-purple-600">
                        {currentUser?.role === 'store_manager'
                          ? 'Physical Dock Intake Required'
                          : `Credit Value: ${formatINR(ret.refundOrCreditAmount)}`}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Service Ticket &amp; Inspector
                      </span>
                      <span className="text-xs font-bold text-slate-800">
                        {ret.serviceTicketId || 'SRV-TKT-2026-01'}
                      </span>
                      <div className="text-[10px] text-slate-500">{ret.inspectedByUserName || 'Service Lead'}</div>
                    </div>
                  </div>

                  {/* Return Reason & Service Notes */}
                  <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-1.5">
                    <div className="text-xs text-slate-800">
                      <strong>Customer Stated Reason:</strong> "{ret.returnReason}"
                    </div>
                    {ret.serviceInspectionNotes && (
                      <div className="text-[11px] text-slate-500 italic">
                        <strong>Service Intake Note:</strong> "{ret.serviceInspectionNotes}"
                      </div>
                    )}
                  </div>

                  {/* Admin Authorization Remarks */}
                  {ret.adminApprovalNotes ? (
                    <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                      <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        Admin Approval Remark &amp; Restock Instructions:
                      </span>
                      <p className="text-xs text-emerald-950 font-medium">
                        "{ret.adminApprovalNotes}"
                      </p>
                      {ret.adminApprovedAt && (
                        <div className="text-[10px] text-emerald-700 font-mono">
                          Approved on: {new Date(ret.adminApprovedAt).toLocaleString('en-IN')}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 italic">
                      Admin review verified return criteria.
                    </div>
                  )}

                  {/* Photos */}
                  {ret.evidencePhotos && ret.evidencePhotos.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                        <Camera className="w-3.5 h-3.5 text-purple-600" />
                        {ret.evidencePhotos.length} Service Evidence Photo(s):
                      </span>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {ret.evidencePhotos.map((p, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => setPreviewPhotoUrl(p)}
                            className="w-16 h-16 rounded-lg border border-slate-200 overflow-hidden relative group cursor-pointer hover:ring-2 hover:ring-purple-500"
                          >
                            <img src={p} alt={`Return Proof ${pIdx + 1}`} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Eye className="w-4 h-4 text-white" />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Action Buttons for Store Keeper */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-500">
                      {isRestocked
                        ? `Restocked into regional store on ${ret.restockedAt ? new Date(ret.restockedAt).toLocaleDateString('en-IN') : 'N/A'}`
                        : isScrapped
                        ? 'Scrapped by store personnel.'
                        : 'Action required: Physically verify item and restock into inventory or mark as scrap.'}
                    </span>

                    {isReadyForStore && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleMarkAsScrap(ret)}
                          className="text-rose-700 border-rose-300 hover:bg-rose-50 text-xs cursor-pointer"
                        >
                          <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
                          <span>Mark as Scrap</span>
                        </Button>

                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleOpenRestock(ret)}
                          className="bg-purple-600 hover:bg-purple-700 text-white text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>Inspect &amp; Restock to Inventory</span>
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* ─── MODAL: RESTOCK CUSTOMER RETURN INTO REGIONAL STORE ─── */}
      {selectedReturnForRestock && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedReturnForRestock(null)}
          title={`Restock Customer Return: ${selectedReturnForRestock.returnNumber}`}
          description={`Product: ${selectedReturnForRestock.productName} • Quantity: ${selectedReturnForRestock.returnedQuantity} ${selectedReturnForRestock.unit}`}
          maxWidth="lg"
        >
          <form onSubmit={handleConfirmRestock} className="space-y-4 text-xs">
            <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl">
              <span className="text-[11px] font-bold text-purple-900 block mb-1">
                Admin Approval Instruction:
              </span>
              <p className="text-xs text-purple-950 italic">
                "{selectedReturnForRestock.adminApprovalNotes || 'Admin approved physical recovery into store inventory.'}"
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Assign Restock Lot / Batch Number *
              </label>
              <input
                type="text"
                value={restockBatchNumber}
                onChange={(e) => setRestockBatchNumber(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 bg-white"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Store Keeper Physical Inspection Remarks *
              </label>
              <textarea
                value={restockNotes}
                onChange={(e) => setRestockNotes(e.target.value)}
                rows={3}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <Button variant="outline" size="sm" type="button" onClick={() => setSelectedReturnForRestock(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" className="bg-purple-600 hover:bg-purple-700 text-white">
                Post {selectedReturnForRestock.returnedQuantity} {selectedReturnForRestock.unit} to Regional Stock
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ─── FULL RESOLUTION PHOTO PREVIEW MODAL ─── */}
      {previewPhotoUrl && (
        <Modal
          isOpen={true}
          onClose={() => setPreviewPhotoUrl(null)}
          title="Return Evidence Photo"
          description="Service team intake proof image."
          maxWidth="2xl"
        >
          <div className="flex flex-col items-center justify-center p-2">
            <img
              src={previewPhotoUrl}
              alt="Return Evidence"
              className="max-h-[70vh] rounded-xl object-contain border border-slate-200 shadow-md"
            />
            <div className="mt-4 flex justify-end w-full">
              <Button variant="outline" size="sm" onClick={() => setPreviewPhotoUrl(null)}>
                Close Preview
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
