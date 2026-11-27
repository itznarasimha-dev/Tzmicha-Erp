import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import {
  ArrowRightLeft,
  Truck,
  CheckCircle2,
  MapPin,
  Calendar,
  Layers,
  Boxes,
  Plus,
  SendHorizontal,
} from 'lucide-react';
import type { StockMovement } from '../../types';

export const StoreManagerTransfers: React.FC = () => {
  const {
    batches,
    regions,
    stockMovements,
    currentUser,
    transferStockBetweenRegions,
    transferStock,
    warehouses,
  } = useErpStore();

  const storeRegionId = currentUser?.assignedRegionId || 'all';
  const [selectedRegionId, setSelectedRegionId] = useState<string>(storeRegionId);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Form State
  const [sourceBatchId, setSourceBatchId] = useState('');
  const [targetRegionId, setTargetRegionId] = useState('');
  const [transferQty, setTransferQty] = useState('20');
  const [carrierName, setCarrierName] = useState('V-Trans Regional Logistics');
  const [vehicleNumber, setVehicleNumber] = useState('MH-12-DE-4419');
  const [transferNotes, setTransferNotes] = useState('Rebalancing regional store inventory to meet dealer orders.');

  const getRegionName = (regId?: string) => {
    if (!regId || regId === 'all') return 'National (All Regions)';
    return regions.find((r) => r.id === regId)?.name || regId;
  };

  // Available batches in this region
  const availableBatches = useMemo(() => {
    return batches.filter(
      (b) =>
        (selectedRegionId === 'all' || !b.regionId || b.regionId === selectedRegionId) &&
        b.availableQuantity > 0
    );
  }, [batches, selectedRegionId]);

  // Transfer stock movements
  const transferLedger = useMemo(() => {
    return (stockMovements || []).filter(
      (m) =>
        m.referenceType === 'transfer' ||
        m.movementType === 'transfer_in' ||
        m.movementType === 'transfer_out'
    );
  }, [stockMovements]);

  const handleOpenTransfer = () => {
    if (availableBatches.length > 0) {
      setSourceBatchId(availableBatches[0].id);
    }
    const otherRegion = regions.find((r) => r.id !== selectedRegionId);
    setTargetRegionId(otherRegion?.id || (regions[0]?.id !== selectedRegionId ? regions[0]?.id : 'reg-north'));
    setTransferQty('20');
    setIsTransferModalOpen(true);
  };

  const handleExecuteTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceBatchId || !targetRegionId) {
      alert('Please select both a source batch and a target destination region.');
      return;
    }

    const qty = parseFloat(transferQty);
    if (isNaN(qty) || qty <= 0) {
      alert('Please enter a valid positive quantity.');
      return;
    }

    let res: { success: boolean; message: string };
    if (transferStockBetweenRegions) {
      res = transferStockBetweenRegions(
        sourceBatchId,
        targetRegionId,
        qty,
        `Carrier: ${carrierName} (${vehicleNumber}). ${transferNotes}`
      );
    } else {
      const targetWh = warehouses.find((w) => w.regionId === targetRegionId) || warehouses[0];
      res = transferStock(
        sourceBatchId,
        targetWh?.id || 'wh-default',
        qty,
        `Inter-region dispatch to ${targetRegionId}. Carrier: ${carrierName}`
      );
    }

    if (res.success) {
      setActionSuccessMessage(res.message);
      setTimeout(() => setActionSuccessMessage(null), 4000);
      setIsTransferModalOpen(false);
    } else {
      alert(res.message);
    }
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
              Logistics &amp; Fulfillment
            </span>
            <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              Regional Store: <span className="font-bold text-slate-800">{getRegionName(selectedRegionId)}</span>
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Inter-Region Stock Transfers
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Dispatch inventory between regional stores with vehicle tracking and immutable stock movement ledger entries.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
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

          <Button
            variant="primary"
            size="sm"
            onClick={handleOpenTransfer}
            className="flex items-center gap-1.5 cursor-pointer"
          >
            <SendHorizontal className="w-4 h-4" />
            <span>Initiate Inter-Region Transfer</span>
          </Button>
        </div>
      </div>

      {/* Transfers Ledger Table */}
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Inter-Region Transfers Ledger</h2>
            <p className="text-[11px] text-slate-500">
              Audit record of regional dispatch movements, receiving stores, and transporter carrier details.
            </p>
          </div>
          <span className="text-xs text-slate-400 font-medium">{transferLedger.length} Records</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-3 px-4">Date &amp; Movement ID</th>
                <th className="py-3 px-4">Product &amp; SKU</th>
                <th className="py-3 px-4">Batch / Lot #</th>
                <th className="py-3 px-4">Transfer Type</th>
                <th className="py-3 px-4 text-right">Quantity</th>
                <th className="py-3 px-4">Dispatcher / User</th>
                <th className="py-3 px-4">Carrier &amp; Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transferLedger.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <ArrowRightLeft className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <span className="font-semibold text-xs">No inter-region stock transfers logged yet.</span>
                  </td>
                </tr>
              ) : (
                transferLedger.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono">
                      <div className="font-bold text-indigo-700">{m.id}</div>
                      <div className="text-[10px] text-slate-400">
                        {new Date(m.timestamp).toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{m.productName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">SKU: {m.productSku}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                      {m.batchNumber || 'LOT-AUTO'}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant="purple" size="sm">
                        {m.movementType.replace(/_/g, ' ').toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      {m.quantity}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {m.performedByUserName}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs truncate text-slate-600">
                      {m.remarks}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ─── MODAL: INITIATE INTER-REGION TRANSFER ─── */}
      {isTransferModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setIsTransferModalOpen(false)}
          title="Dispatch Inter-Region Stock Transfer"
          description="Move verified inventory batch from your regional store to another regional territory."
          maxWidth="lg"
        >
          <form onSubmit={handleExecuteTransfer} className="space-y-4 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Select Source Batch in Regional Store *
              </label>
              <select
                value={sourceBatchId}
                onChange={(e) => setSourceBatchId(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              >
                {availableBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNumber} - {b.productName} (Available: {b.availableQuantity})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Destination Region *
                </label>
                <select
                  value={targetRegionId}
                  onChange={(e) => setTargetRegionId(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                  required
                >
                  {regions
                    .filter((r) => r.id !== selectedRegionId)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Transfer Quantity *
                </label>
                <input
                  type="number"
                  min="1"
                  value={transferQty}
                  onChange={(e) => setTransferQty(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 bg-white"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Transporter / Carrier</label>
                <input
                  type="text"
                  value={carrierName}
                  onChange={(e) => setCarrierName(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Vehicle Number</label>
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Transfer Remarks / Reason</label>
              <textarea
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                rows={2}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <Button variant="outline" size="sm" type="button" onClick={() => setIsTransferModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Confirm &amp; Dispatch Transfer
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
