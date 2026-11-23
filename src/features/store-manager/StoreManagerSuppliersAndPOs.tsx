import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import {
  Truck,
  Building2,
  PackageCheck,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  FileText,
  Clock,
  Layers,
  Camera,
  MapPin,
  ExternalLink,
  ShieldCheck,
  Search,
  Filter,
} from 'lucide-react';
import type { PurchaseOrder, Supplier, InwardReceipt } from '../../types';
import { formatINR } from '../../services/formatters';

export const StoreManagerSuppliersAndPOs: React.FC = () => {
  const {
    suppliers,
    purchaseOrders,
    products,
    regions,
    currentUser,
    createInwardReceipt,
    submitSupplierDamageClaim,
  } = useErpStore();

  const [activeSubTab, setActiveSubTab] = useState<'incoming_pos' | 'suppliers_list'>('incoming_pos');
  const [searchTerm, setSearchTerm] = useState('');
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Region filter: Store Keeper defaults to assignedRegionId or 'all'
  const storeRegionId = currentUser?.assignedRegionId || 'all';
  const [selectedRegionId, setSelectedRegionId] = useState<string>(storeRegionId);

  // Dock Receiving Modal State
  const [selectedPoForReceipt, setSelectedPoForReceipt] = useState<PurchaseOrder | null>(null);
  const [receivedQty, setReceivedQty] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [mfgDate, setMfgDate] = useState(new Date().toISOString().split('T')[0]);
  const [expDate, setExpDate] = useState(new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0]);
  const [warrantyMonths, setWarrantyMonths] = useState('12');
  const [damagedQty, setDamagedQty] = useState('0');
  const [dockNotes, setDockNotes] = useState('');
  const [damagePhotos, setDamagePhotos] = useState<string[]>([]);
  const [storageBay, setStorageBay] = useState('Bay 01 - Regional Dock');

  const getRegionName = (regId?: string) => {
    if (!regId || regId === 'all') return 'National (All Regions)';
    return regions.find((r) => r.id === regId)?.name || regId;
  };

  // Filtered POs
  const filteredPOs = useMemo(() => {
    return (purchaseOrders || []).filter((po) => {
      const matchesRegion =
        selectedRegionId === 'all' || !po.destinationRegionId || po.destinationRegionId === selectedRegionId;
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        po.poNumber.toLowerCase().includes(q) ||
        po.supplierName.toLowerCase().includes(q) ||
        (po.lines && po.lines.some((i) => i.productName.toLowerCase().includes(q)));
      return matchesRegion && matchesSearch;
    });
  }, [purchaseOrders, selectedRegionId, searchTerm]);

  // Filtered Suppliers
  const filteredSuppliers = useMemo(() => {
    return (suppliers || []).filter((s) => {
      const q = searchTerm.toLowerCase();
      return (
        !searchTerm ||
        s.name.toLowerCase().includes(q) ||
        (s.gstin && s.gstin.toLowerCase().includes(q)) ||
        (s.address && s.address.toLowerCase().includes(q)) ||
        (s.paymentTerms && s.paymentTerms.toLowerCase().includes(q))
      );
    });
  }, [suppliers, searchTerm]);

  // Handle Photo Upload
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setDamagePhotos((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  // Open Receiving Modal
  const handleStartReceivePO = (po: PurchaseOrder) => {
    setSelectedPoForReceipt(po);
    const firstItem = po.lines?.[0];
    setReceivedQty(firstItem ? String(firstItem.orderedQty || 100) : '100');
    setBatchNumber(`LOT-${Date.now().toString().slice(-5)}`);
    setMfgDate(new Date().toISOString().split('T')[0]);
    setExpDate(new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0]);
    setWarrantyMonths('12');
    setDamagedQty('0');
    setDockNotes(`Consignment received at regional dock from supplier ${po.supplierName} under PO ${po.poNumber}.`);
    setDamagePhotos([]);
    setStorageBay('Bay 01 - Regional Dock');
  };

  // Submit Dock Inward Receipt
  const handleSubmitReceipt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPoForReceipt) return;

    const rQty = parseFloat(receivedQty) || 0;
    const dQty = parseFloat(damagedQty) || 0;
    const firstItem = selectedPoForReceipt.lines?.[0];
    const targetProduct = products.find((p) => p.id === firstItem?.productId) || products[0];
    const targetRegion = selectedPoForReceipt.destinationRegionId || (selectedRegionId !== 'all' ? selectedRegionId : 'reg-west');
    const unitPrice = firstItem?.purchaseUnitPrice || 750;

    const newReceipt: InwardReceipt = createInwardReceipt({
      date: new Date().toISOString(),
      purchaseOrderId: selectedPoForReceipt.id,
      purchaseOrderNumber: selectedPoForReceipt.poNumber,
      supplierId: selectedPoForReceipt.supplierId,
      supplierName: selectedPoForReceipt.supplierName,
      supplierInvoiceNumber: `INV-SUP-${Math.floor(1000 + Math.random() * 9000)}`,
      supplierInvoiceDate: new Date().toISOString().split('T')[0],
      deliveryChallanNumber: `DC-${Math.floor(1000 + Math.random() * 9000)}`,
      deliveryChallanDate: new Date().toISOString().split('T')[0],
      productId: targetProduct?.id || 'prod-default',
      productName: targetProduct?.name || firstItem?.productName || 'Procured Inward Item',
      productSku: targetProduct?.sku || 'SKU-INW',
      batchNumber,
      manufacturingDate: mfgDate,
      expiryDate: expDate || new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
      receivedQuantity: rQty,
      expectedQuantity: firstItem?.orderedQty || rQty,
      acceptedQuantity: Math.max(0, rQty - dQty),
      damagedQuantity: dQty,
      shortageQuantity: Math.max(0, (firstItem?.orderedQty || rQty) - rQty),
      unit: targetProduct?.unit || 'Units',
      unitCostPo: unitPrice,
      actualUnitCost: unitPrice,
      landingCostPerUnit: unitPrice + 25,
      regionId: targetRegion,
      warehouseId: 'REGIONAL_STORE',
      storageLocationId: storageBay,
      status: dQty > 0 ? 'pending_admin_approval' : 'awaiting_inspection',
      inspectionNotes: dockNotes,
      inspectedByUserId: currentUser?.id,
      paymentTerms: 'Net 30 Days',
    });

    // If damage reported, attach photo evidence and escalate to Admin
    if (dQty > 0) {
      submitSupplierDamageClaim(newReceipt.id, {
        damagedQuantity: dQty,
        goodQuantity: Math.max(0, rQty - dQty),
        inspectionNotes: `Store Keeper dock intake: ${dQty} units damaged. ${dockNotes}`,
        damagePhotos,
      });
      setActionSuccessMessage(
        `GRN ${newReceipt.receiptNumber} generated! ${dQty} damaged units flagged with photo proof and escalated to Admin.`
      );
    } else {
      setActionSuccessMessage(`GRN ${newReceipt.receiptNumber} generated! Consignment ready for inventory posting.`);
    }

    setTimeout(() => setActionSuccessMessage(null), 5000);
    setSelectedPoForReceipt(null);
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
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
              Procurement &amp; Inbound
            </span>
            <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              Regional Store: <span className="font-bold text-slate-800">{getRegionName(selectedRegionId)}</span>
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Suppliers &amp; Incoming Purchase Orders
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            View supplier directory and incoming orders sent by Admin or Finance team with 1-click dock intake.
          </p>
        </div>

        {/* Action Controls */}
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
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-1 border-b border-slate-200">
        <button
          onClick={() => setActiveSubTab('incoming_pos')}
          className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeSubTab === 'incoming_pos'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Truck className="w-4 h-4 text-indigo-600" />
          <span>Incoming Purchase Orders from Admin / Finance</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-100 text-indigo-800 font-bold">
            {filteredPOs.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('suppliers_list')}
          className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeSubTab === 'suppliers_list'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-4 h-4 text-slate-600" />
          <span>Authorized Suppliers Directory</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-800 font-bold">
            {filteredSuppliers.length}
          </span>
        </button>
      </div>

      {/* Search Input */}
      <Card className="p-3">
        <div className="w-full md:w-84">
          <SearchInput
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder={
              activeSubTab === 'incoming_pos'
                ? 'Search by PO number, supplier, or product...'
                : 'Search by supplier name, GSTIN, or city...'
            }
          />
        </div>
      </Card>

      {/* ─── TAB 1: INCOMING PURCHASE ORDERS ─── */}
      {activeSubTab === 'incoming_pos' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Incoming Orders Scheduled for Regional Delivery</h2>
              <p className="text-[11px] text-slate-500">
                Purchase orders approved by Admin/Finance and dispatched by suppliers for physical intake at your regional store.
              </p>
            </div>
            <span className="text-xs text-slate-400 font-medium">{filteredPOs.length} Active Orders</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">PO Number</th>
                  <th className="py-3 px-4">Date &amp; Supplier</th>
                  <th className="py-3 px-4">Ordered Products</th>
                  <th className="py-3 px-4">Destination Region</th>
                  {currentUser?.role !== 'store_manager' ? (
                    <th className="py-3 px-4 text-right">Order Value</th>
                  ) : (
                    <th className="py-3 px-4 text-right">Total Ordered Units</th>
                  )}
                  <th className="py-3 px-4">PO Status</th>
                  <th className="py-3 px-4 text-right">Store Keeper Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPOs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <Truck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <span className="font-semibold text-xs">No pending incoming purchase orders found.</span>
                    </td>
                  </tr>
                ) : (
                  filteredPOs.map((po) => (
                    <tr key={po.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-700">
                        {po.poNumber}
                        <div className="text-[10px] text-slate-400 font-normal">
                          Terms: Net 30 Days
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{po.supplierName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {new Date(po.createdAt || po.orderDate || Date.now()).toLocaleDateString('en-IN')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        {po.lines && po.lines.length > 0 ? (
                          <div className="space-y-0.5">
                            {po.lines.slice(0, 2).map((item, idx) => (
                              <div key={idx} className="text-slate-800">
                                <span className="font-medium">{item.productName}</span>: {item.orderedQty} units
                              </div>
                            ))}
                            {po.lines.length > 2 && (
                              <div className="text-[10px] text-slate-400 italic">
                                +{po.lines.length - 2} more items
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Standard Inward Delivery</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{getRegionName(po.destinationRegionId)}</div>
                        <div className="text-[10px] text-slate-500">Regional Store Dock</div>
                      </td>
                      {currentUser?.role !== 'store_manager' ? (
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                          {formatINR(po.totalCost || 0)}
                        </td>
                      ) : (
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-800">
                          {(po.lines || []).reduce((s, l) => s + (l.orderedQty || 0), 0) || 'Std'} Units
                        </td>
                      )}
                      <td className="py-3.5 px-4">
                        <Badge
                          variant={
                            po.status === 'fully_received'
                              ? 'success'
                              : po.status === 'approved' || po.status === 'sent_to_supplier'
                              ? 'primary'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {po.status === 'approved' || po.status === 'sent_to_supplier'
                            ? 'Sent to Dock'
                            : po.status === 'fully_received'
                            ? 'Received at Dock'
                            : po.status}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleStartReceivePO(po)}
                          className="text-xs py-1 px-3 flex items-center gap-1.5 ml-auto cursor-pointer"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>Receive at Regional Dock</span>
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ─── TAB 2: AUTHORIZED SUPPLIERS DIRECTORY ─── */}
      {activeSubTab === 'suppliers_list' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Authorized Vendors &amp; Raw Material Suppliers</h2>
              <p className="text-[11px] text-slate-500">
                Suppliers verified by Finance and Admin with approved GSTIN and compliance ratings.
              </p>
            </div>
            <span className="text-xs text-slate-400 font-medium">{filteredSuppliers.length} Verified Suppliers</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Supplier Name</th>
                  <th className="py-3 px-4">GSTIN &amp; Pan</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">City &amp; Location</th>
                  <th className="py-3 px-4">Contact Info</th>
                  <th className="py-3 px-4">Compliance Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSuppliers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <span className="font-semibold text-xs">No suppliers found matching the search.</span>
                    </td>
                  </tr>
                ) : (
                  filteredSuppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {s.name}
                        <div className="text-[10px] text-slate-400 font-mono">ID: {s.id}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-medium text-slate-700">
                        {s.gstin || 'GST Unregistered'}
                        <div className="text-[10px] text-slate-400">PAN: {s.pan || 'N/A'}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {s.paymentTerms || 'Net 30 Days'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        {s.address || 'India Regional HQ'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        <div>{s.email || 'procurement@tzmicha.com'}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{s.phone || '+91-98000-00000'}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          {s.rating || '4.8 / 5.0'} Grade A
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ─── MODAL: RECEIVE PO AT REGIONAL DOCK (CREATE GRN) ─── */}
      {selectedPoForReceipt && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedPoForReceipt(null)}
          title={`Dock Inspection Intake: ${selectedPoForReceipt.poNumber}`}
          description={`Supplier: ${selectedPoForReceipt.supplierName} • Destination: ${getRegionName(selectedPoForReceipt.destinationRegionId)}`}
          maxWidth="lg"
        >
          <form onSubmit={handleSubmitReceipt} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Physical Quantity Received *</label>
                <input
                  type="number"
                  min="1"
                  value={receivedQty}
                  onChange={(e) => setReceivedQty(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Batch / Lot Number *</label>
                <input
                  type="text"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-slate-900 bg-white"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Manufacturing Date</label>
                <input
                  type="date"
                  value={mfgDate}
                  onChange={(e) => setMfgDate(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Expiry Date (Food/Chem)</label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Warranty (Months)</label>
                <input
                  type="number"
                  value={warrantyMonths}
                  onChange={(e) => setWarrantyMonths(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-slate-800 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-rose-700 mb-1">Damaged Units Count (if any)</label>
                <input
                  type="number"
                  min="0"
                  value={damagedQty}
                  onChange={(e) => setDamagedQty(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-rose-700 bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Regional Dock Bay</label>
                <input
                  type="text"
                  value={storageBay}
                  onChange={(e) => setStorageBay(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Dock Inspection Notes</label>
              <textarea
                value={dockNotes}
                onChange={(e) => setDockNotes(e.target.value)}
                rows={2}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              />
            </div>

            {/* Damage Photos Section if damagedQty > 0 */}
            {parseFloat(damagedQty) > 0 && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                <span className="text-[11px] font-bold text-rose-900 flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-rose-600" />
                  Attach Mandatory Photo Proof of Damaged Units
                </span>
                <p className="text-[10px] text-rose-700">
                  Photos will be immediately transmitted to Admin &amp; Finance desk for rejection / debit pass authorization.
                </p>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="text-xs text-slate-600 file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-rose-600 file:text-white cursor-pointer"
                />
                {damagePhotos.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {damagePhotos.map((p, idx) => (
                      <div key={idx} className="w-14 h-14 rounded-lg border border-slate-300 overflow-hidden relative">
                        <img src={p} alt="Damage Proof" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setDamagePhotos(damagePhotos.filter((_, i) => i !== idx))}
                          className="absolute top-0 right-0 bg-black/60 text-white w-4 h-4 text-[10px] flex items-center justify-center cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <Button variant="outline" size="sm" type="button" onClick={() => setSelectedPoForReceipt(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" className="flex items-center gap-1.5">
                <PackageCheck className="w-3.5 h-3.5" />
                <span>Confirm &amp; Generate GRN</span>
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
