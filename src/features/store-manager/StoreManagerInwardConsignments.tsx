import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import {
  PackageCheck,
  ShieldAlert,
  AlertTriangle,
  Truck,
  Plus,
  Camera,
  CheckCircle2,
  FileText,
  Clock,
  ArrowRight,
  ExternalLink,
  RotateCcw,
  Boxes,
  MapPin,
  Eye,
  Check,
  Building2,
  Calendar,
  Layers,
  AlertCircle,
  FileCheck,
} from 'lucide-react';
import type { InwardReceipt, TransitDamageIncident, ReceivingDiscrepancy } from '../../types';
import { formatINR } from '../../services/formatters';

export const StoreManagerInwardConsignments: React.FC = () => {
  const {
    inwardReceipts,
    receivingDiscrepancies,
    transitDamageIncidents,
    regions,
    suppliers,
    products,
    currentUser,
    createInwardReceipt,
    submitSupplierDamageClaim,
    postGoodsReceiptToInventory,
    addTransitIncident,
    reportReceivingDiscrepancy,
  } = useErpStore();

  const [activeTab, setActiveTab] = useState<'grn' | 'damage_approvals' | 'discrepancies' | 'transit_incidents'>('grn');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Region filter: Store Keeper defaults to their assignedRegionId or 'all'
  const storeRegionId = currentUser?.assignedRegionId || 'all';
  const [selectedRegionId, setSelectedRegionId] = useState<string>(storeRegionId);

  // Modal States
  const [isPlanConsignmentOpen, setIsPlanConsignmentOpen] = useState(false);
  const [isReportDamageOpen, setIsReportDamageOpen] = useState(false);
  const [isReportTransitOpen, setIsReportTransitOpen] = useState(false);
  const [isLogDiscrepancyOpen, setIsLogDiscrepancyOpen] = useState(false);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // Report Damage Form State
  const [damageReceiptId, setDamageReceiptId] = useState('');
  const [damagedUnits, setDamagedUnits] = useState('5');
  const [shortageUnits, setShortageUnits] = useState('0');
  const [damageNotes, setDamageNotes] = useState('');
  const [damagePhotos, setDamagePhotos] = useState<string[]>([]);

  // Plan Consignment Form State
  const [planSupplierId, setPlanSupplierId] = useState(suppliers[0]?.id || '');
  const [customSupplierName, setCustomSupplierName] = useState('');
  const [planProductId, setPlanProductId] = useState(products[0]?.id || '');
  const [customProductName, setCustomProductName] = useState('');
  const [planQuantity, setPlanQuantity] = useState('50');
  const [planUnitCost, setPlanUnitCost] = useState('850');
  const [planBatchNumber, setPlanBatchNumber] = useState(`LOT-${Date.now().toString().slice(-5)}`);
  const [planInvoiceNumber, setPlanInvoiceNumber] = useState(`INV-SUP-${Math.floor(1000 + Math.random() * 9000)}`);
  const [planPoNumber, setPlanPoNumber] = useState(`PO-2026-${Math.floor(100 + Math.random() * 900)}`);
  const [planCarrier, setPlanCarrier] = useState('V-Trans Logistics Ltd');
  const [planMfgDate, setPlanMfgDate] = useState(new Date().toISOString().split('T')[0]);
  const [planExpDate, setPlanExpDate] = useState(new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0]);
  const [planArrivedDate, setPlanArrivedDate] = useState(new Date().toISOString().split('T')[0]);

  // Report Transit Form State
  const [transitDirection, setTransitDirection] = useState<'inward_supplier' | 'outward_customer'>('inward_supplier');
  const [transitCustomerName, setTransitCustomerName] = useState('Apex Infrastructure Ltd');
  const [transitSalesOrderNumber, setTransitSalesOrderNumber] = useState('SO-2026-9041');
  const [transitDeliveryAddress, setTransitDeliveryAddress] = useState('Plot 42, Sector 18, Industrial Area, Pune 411019');
  const [transitCarrier, setTransitCarrier] = useState('SafeXpress Supply Chain');
  const [transitVehicle, setTransitVehicle] = useState('MH-04-AZ-8812');
  const [transitWaybill, setTransitWaybill] = useState(`WB-${Math.floor(100000 + Math.random() * 900000)}`);
  const [transitProductId, setTransitProductId] = useState(products[0]?.id || '');
  const [transitDamagedQty, setTransitDamagedQty] = useState('10');
  const [transitClaimAmount, setTransitClaimAmount] = useState('24500');
  const [transitIncidentType, setTransitIncidentType] = useState<string>('carrier_damage');
  const [transitDescription, setTransitDescription] = useState('Pallet collapsed during heavy rain transit. Water ingress into 10 master cartons.');
  const [transitPhotos, setTransitPhotos] = useState<string[]>([]);

  // Discrepancy Form State
  const [discReceiptId, setDiscReceiptId] = useState('');
  const [discDiscrepantQty, setDiscDiscrepantQty] = useState('10');
  const [discReason, setDiscReason] = useState('physical_shortage');
  const [discNotes, setDiscNotes] = useState('Dock physical count was 10 units less than invoice count.');

  const getRegionName = (regId: string) => {
    return regions.find((r) => r.id === regId)?.name || (regId === 'all' ? 'All Territories' : regId);
  };

  // Filtered Receipts for Regional Store
  const filteredReceipts = useMemo(() => {
    return inwardReceipts.filter((r) => {
      const matchesRegion = selectedRegionId === 'all' || r.regionId === selectedRegionId;
      const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        (r.receiptNumber || '').toLowerCase().includes(q) ||
        (r.supplierName || '').toLowerCase().includes(q) ||
        (r.productName || '').toLowerCase().includes(q) ||
        (r.batchNumber || '').toLowerCase().includes(q) ||
        (r.supplierInvoiceNumber || '').toLowerCase().includes(q);
      return matchesRegion && matchesStatus && matchesSearch;
    });
  }, [inwardReceipts, selectedRegionId, statusFilter, searchTerm]);

  // Filtered Damage Reviews (Desk Tab)
  const pendingDamageReviews = useMemo(() => {
    return inwardReceipts.filter((r) => {
      const matchesRegion = selectedRegionId === 'all' || r.regionId === selectedRegionId;
      const hasDamage =
        (r.damagedQuantity || 0) > 0 ||
        r.status === 'pending_admin_approval' ||
        r.status === 'partially_accepted' ||
        r.status === 'rejected';
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        (r.receiptNumber || '').toLowerCase().includes(q) ||
        (r.supplierName || '').toLowerCase().includes(q) ||
        (r.productName || '').toLowerCase().includes(q);
      return matchesRegion && hasDamage && matchesSearch;
    });
  }, [inwardReceipts, selectedRegionId, searchTerm]);

  // Filtered Discrepancies
  const filteredDiscrepancies = useMemo(() => {
    return receivingDiscrepancies.filter((d) => {
      const q = searchTerm.toLowerCase();
      return (
        !searchTerm ||
        (d.discrepancyNumber || d.id || '').toLowerCase().includes(q) ||
        (d.supplierName || '').toLowerCase().includes(q) ||
        (d.productName || '').toLowerCase().includes(q) ||
        (d.receiptNumber || '').toLowerCase().includes(q)
      );
    });
  }, [receivingDiscrepancies, searchTerm]);

  // Filtered Transit Incidents
  const filteredTransitIncidents = useMemo(() => {
    return (transitDamageIncidents || []).filter((t) => {
      const q = searchTerm.toLowerCase();
      return (
        !searchTerm ||
        (t.incidentNumber || '').toLowerCase().includes(q) ||
        (t.transporterName || '').toLowerCase().includes(q) ||
        (t.vehicleNumber || '').toLowerCase().includes(q) ||
        (t.consignmentNoteNumber || '').toLowerCase().includes(q) ||
        (t.productName || '').toLowerCase().includes(q)
      );
    });
  }, [transitDamageIncidents, searchTerm]);

  // KPI Calculations
  const totalInwardValue = useMemo(() => {
    return inwardReceipts
      .filter((r) => selectedRegionId === 'all' || r.regionId === selectedRegionId)
      .reduce((sum, r) => sum + r.totalCost, 0);
  }, [inwardReceipts, selectedRegionId]);

  const availableStockCount = useMemo(() => {
    return inwardReceipts.filter(
      (r) => (selectedRegionId === 'all' || r.regionId === selectedRegionId) && r.status === 'stock_available'
    ).length;
  }, [inwardReceipts, selectedRegionId]);

  const openDamageApprovalsCount = useMemo(() => {
    return inwardReceipts.filter(
      (r) =>
        (selectedRegionId === 'all' || r.regionId === selectedRegionId) &&
        (r.status === 'pending_admin_approval' || ((r.damagedQuantity || 0) > 0 && !r.adminDecision))
    ).length;
  }, [inwardReceipts, selectedRegionId]);

  const handlePostToStock = (receiptId: string) => {
    const res = postGoodsReceiptToInventory(receiptId);
    if (res.success) {
      setActionSuccessMessage(
        'Stock successfully verified and posted to regional inventory! Routed to Admin and Finance to set commercial selling price.'
      );
      setTimeout(() => setActionSuccessMessage(null), 5000);
    } else {
      alert(res.message);
    }
  };

  // Handle Photo Drop / Selection
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'damage' | 'transit') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          if (target === 'damage') {
            setDamagePhotos((prev) => [...prev, reader.result as string]);
          } else {
            setTransitPhotos((prev) => [...prev, reader.result as string]);
          }
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleCreateDamageClaim = (e: React.FormEvent) => {
    e.preventDefault();
    if (!damageReceiptId) {
      alert('Please select a receipt.');
      return;
    }

    const targetReceipt = inwardReceipts.find((r) => r.id === damageReceiptId);
    const dQty = parseInt(damagedUnits) || 0;
    const totalRec = targetReceipt?.receivedQuantity || dQty;

    const res = submitSupplierDamageClaim(damageReceiptId, {
      damagedQuantity: dQty,
      goodQuantity: Math.max(0, totalRec - dQty),
      inspectionNotes: damageNotes || 'Physical damage identified during regional dock unloading.',
      damagePhotos,
    });

    if (res.success) {
      setActionSuccessMessage(res.message);
      setTimeout(() => setActionSuccessMessage(null), 4000);
      setIsReportDamageOpen(false);
      setDamageReceiptId('');
      setDamageNotes('');
      setDamagePhotos([]);
    } else {
      alert(res.message);
    }
  };

  const handleCreateTransitIncident = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === transitProductId);
    const targetReceipt = inwardReceipts[0];
    const isOutward = transitDirection === 'outward_customer';
    const newInc = addTransitIncident({
      receiptId: targetReceipt?.id || 'inw-default',
      receiptNumber: targetReceipt?.receiptNumber || 'INW-2026-001',
      poNumber: targetReceipt?.purchaseOrderNumber || 'PO-2026-001',
      supplierName: isOutward ? 'Regional Store Dispatch' : (targetReceipt?.supplierName || 'Primary Supplier'),
      direction: transitDirection,
      customerName: isOutward ? transitCustomerName : undefined,
      salesOrderNumber: isOutward ? transitSalesOrderNumber : undefined,
      deliveryAddress: isOutward ? transitDeliveryAddress : undefined,
      productId: transitProductId,
      productName: prod?.name || 'Selected Product',
      productSku: prod?.sku || 'SKU-TRN',
      damagedQuantity: parseInt(transitDamagedQty) || 0,
      unit: prod?.unit || 'Units',
      unitCost: 850,
      totalDamageValue: parseFloat(transitClaimAmount) || 0,
      transporterName: transitCarrier,
      vehicleNumber: transitVehicle,
      consignmentNoteNumber: transitWaybill,
      route: `${transitCarrier} (${isOutward ? `Store Dispatch -> ${transitCustomerName}` : 'Supplier -> Regional Dock'})`,
      damageLocationDescription: transitDescription,
      reportedDate: new Date().toISOString(),
      reportedByUserName: currentUser?.name || 'Store Keeper',
      evidenceAttachments: transitPhotos,
      responsibilityStatus: 'transporter_responsibility',
      resolutionStatus: 'transporter_claim_filed',
      resolutionNotes: `Logged by Store Manager: ${isOutward ? `Customer delivery transit damage for ${transitCustomerName} (Order: ${transitSalesOrderNumber})` : 'Supplier inbound consignment transit damage'}. Photo proof submitted for Admin & Finance assessment.`,
    });

    setActionSuccessMessage(
      `Transit Incident ${newInc.incidentNumber} (${isOutward ? 'Customer Delivery' : 'Inward Sourcing'}) logged with photo evidence! Sent to Admin and Finance.`
    );
    setTimeout(() => setActionSuccessMessage(null), 4000);
    setIsReportTransitOpen(false);
    setTransitPhotos([]);
  };

  const handleCreatePlannedConsignment = (e: React.FormEvent) => {
    e.preventDefault();
    const sup = suppliers.find((s) => s.id === planSupplierId);
    const prod = products.find((p) => p.id === planProductId);
    const targetRegion = selectedRegionId !== 'all' ? selectedRegionId : storeRegionId !== 'all' ? storeRegionId : 'reg-west';
    const finalSupplierName = sup?.name || customSupplierName.trim() || 'Authorized Supplier';
    const finalSupplierId = planSupplierId || `sup-${Date.now().toString().slice(-4)}`;
    const finalProductName = prod?.name || customProductName.trim() || 'Inward Goods';
    const finalProductId = planProductId || `prod-${Date.now().toString().slice(-4)}`;

    const newReceipt = createInwardReceipt({
      date: new Date().toISOString(),
      purchaseOrderId: planPoNumber,
      purchaseOrderNumber: planPoNumber,
      supplierId: finalSupplierId,
      supplierName: finalSupplierName,
      supplierInvoiceNumber: planInvoiceNumber,
      supplierInvoiceDate: new Date().toISOString().split('T')[0],
      deliveryChallanNumber: `DC-${Math.floor(1000 + Math.random() * 9000)}`,
      deliveryChallanDate: new Date().toISOString().split('T')[0],
      productId: finalProductId,
      productName: finalProductName,
      productSku: prod?.sku || 'SKU-INW',
      batchNumber: planBatchNumber,
      manufacturingDate: planMfgDate,
      expiryDate: planExpDate || new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
      receivedQuantity: parseFloat(planQuantity),
      expectedQuantity: parseFloat(planQuantity),
      acceptedQuantity: parseFloat(planQuantity),
      damagedQuantity: 0,
      shortageQuantity: 0,
      unit: prod?.unit || 'Units',
      unitCostPo: parseFloat(planUnitCost),
      actualUnitCost: parseFloat(planUnitCost),
      freightCharges: 1200,
      unloadingCharges: 400,
      landingCostPerUnit: parseFloat(planUnitCost) + 32,
      regionId: targetRegion,
      warehouseId: 'REGIONAL_STORE',
      storageLocationId: 'Bay 01 - Regional Dock',
      status: 'awaiting_inspection',
      inspectionNotes: `Physical consignment received via ${planCarrier}. Awaiting store QC count.`,
      inspectedByUserId: currentUser?.id,
      paymentTerms: 'Net 30 Days',
    });

    setActionSuccessMessage(`Inward GRN ${newReceipt.receiptNumber} registered at regional dock.`);
    setTimeout(() => setActionSuccessMessage(null), 4000);
    setIsPlanConsignmentOpen(false);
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
              Dock Inward &amp; QC
            </span>
            <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              Regional Store: <span className="font-bold text-slate-800">{getRegionName(selectedRegionId)}</span>
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Inward Consignments &amp; Dock Inspections
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            4-Tab Inward Receiving Desk: GRN Master, Supplier Damage Approvals with photo proof, Shortage Logs, and Freight Transit Incidents.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Region Switcher (if admin or national) */}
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
            variant="outline"
            size="sm"
            onClick={() => setIsReportDamageOpen(true)}
            className="text-rose-700 border-rose-200 hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            <span>Report Delivery Damage</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsReportTransitOpen(true)}
            className="text-blue-700 border-blue-200 hover:bg-blue-50 flex items-center gap-1.5 cursor-pointer"
          >
            <Truck className="w-4 h-4 text-blue-600" />
            <span>Log Transit Incident</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsPlanConsignmentOpen(true)}
            className="flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Plan Inward Consignment</span>
          </Button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-l-4 border-l-indigo-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {currentUser?.role === 'store_manager' ? 'Total Inward Consignments' : 'Total Inward Value'}
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">
            {currentUser?.role === 'store_manager'
              ? `${filteredReceipts.length} Consignments`
              : formatINR(totalInwardValue)}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {currentUser?.role === 'store_manager'
              ? 'Physical deliveries logged at regional dock'
              : 'Authoritative landed procurement cost'}
          </p>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Stock In Active Inventory
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">
            {availableStockCount} Lots
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Posted &amp; ready for regional dispatch</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-rose-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Damage Approval Desk
            </span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">
            {openDamageApprovalsCount} Action Required
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Partial accept, full reject, or RTV</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-blue-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Transit Freight Incidents
            </span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">
            {(transitDamageIncidents || []).length} Incidents
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Carrier liability &amp; insurance claims</p>
        </Card>
      </div>

      {/* The 4 Tab Headers */}
      <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
        <button
          onClick={() => setActiveTab('grn')}
          className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'grn'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4 text-indigo-600" />
          <span>Goods Receipt Notes (GRN Master)</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-100 text-indigo-800 font-bold">
            {filteredReceipts.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('damage_approvals')}
          className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'damage_approvals'
              ? 'border-rose-600 text-rose-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-rose-600" />
          <span>Supplier Damage Approval Desk</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-100 text-rose-800 font-bold">
            {pendingDamageReviews.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('discrepancies')}
          className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'discrepancies'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          <span>Shortage &amp; Discrepancy Log</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-800 font-bold">
            {filteredDiscrepancies.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('transit_incidents')}
          className={`pb-3 px-4 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'transit_incidents'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Truck className="w-4 h-4 text-blue-600" />
          <span>Freight Transit Incidents</span>
          <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-100 text-blue-800 font-bold">
            {filteredTransitIncidents.length}
          </span>
        </button>
      </div>

      {/* Search and Quick Filters */}
      <Card className="p-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="w-full md:w-84">
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search by ID, supplier, product, carrier, or batch..."
            />
          </div>

          {activeTab === 'grn' && (
            <div className="flex items-center gap-2 w-full md:w-auto">
              <span className="text-xs font-bold text-slate-500">Filter Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="glass-input rounded-xl px-3 py-1.5 text-xs text-slate-800 bg-white cursor-pointer font-medium"
              >
                <option value="all">All Receipt Statuses</option>
                <option value="stock_available">Stock Available (Posted)</option>
                <option value="pending_admin_approval">Pending Damage Approval</option>
                <option value="partially_accepted">Partially Accepted</option>
                <option value="rejected">Rejected (Full Return)</option>
                <option value="received">Awaiting QC</option>
                <option value="expected">Expected Consignments</option>
              </select>
            </div>
          )}
        </div>
      </Card>

      {/* ─── TAB 1: GRN MASTER ─── */}
      {activeTab === 'grn' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Inward Goods Receipt Notes (GRN Master)</h2>
              <p className="text-[11px] text-slate-500">
                Authoritative physical deliveries logged at regional dock with single-click inventory posting.
              </p>
            </div>
            <span className="text-xs text-slate-400 font-medium">{filteredReceipts.length} Consignments Found</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">GRN Number</th>
                  <th className="py-3 px-4">Date &amp; Supplier</th>
                  <th className="py-3 px-4">Product &amp; Sourcing</th>
                  <th className="py-3 px-4">Region &amp; Location</th>
                  <th className="py-3 px-4 text-right">Physical Count</th>
                  <th className="py-3 px-4 text-right">Damage / Shortage</th>
                  {currentUser?.role !== 'store_manager' ? (
                    <th className="py-3 px-4 text-right">Actual Landed Cost</th>
                  ) : (
                    <th className="py-3 px-4">Storage Bay &amp; QC</th>
                  )}
                  <th className="py-3 px-4">Consignment Status</th>
                  <th className="py-3 px-4 text-right">Store Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReceipts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <PackageCheck className="w-8 h-8 text-slate-300" />
                        <span className="font-semibold text-xs">No inward consignment receipts found matching the filters.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredReceipts.map((r) => {
                    const isPosted = r.status === 'stock_available';
                    const isDamagePending = r.status === 'pending_admin_approval';
                    const hasDamage = (r.damagedQuantity || 0) > 0;

                    return (
                      <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-indigo-700">
                          {r.receiptNumber}
                          <div className="text-[10px] text-slate-400 font-normal">
                            PO: {r.purchaseOrderNumber || 'N/A'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-900">{r.supplierName}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {new Date(r.date).toLocaleDateString('en-IN')} • Inv: {r.supplierInvoiceNumber || 'N/A'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-800">{r.productName}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            Lot: {r.batchNumber} • SKU: {r.productSku}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-900">{getRegionName(r.regionId)}</div>
                          <div className="text-[11px] text-slate-500">
                            Bay: {r.storageLocationId || 'Dock Area'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                          {r.receivedQuantity} <span className="text-[10px] text-slate-500 font-normal">{r.unit}</span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono">
                          {hasDamage ? (
                            <span className="font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                              {r.damagedQuantity} Damaged
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-medium">0 Clean</span>
                          )}
                        </td>
                        {currentUser?.role !== 'store_manager' ? (
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                            {formatINR(r.totalCost)}
                          </td>
                        ) : (
                          <td className="py-3.5 px-4">
                            <span className="font-mono text-slate-800 text-[11px] font-medium block">
                              {r.storageLocationId || 'Bay 01 - Regional Dock'}
                            </span>
                            <span className="text-[10px] text-emerald-700 font-medium">QC Verified</span>
                          </td>
                        )}
                        <td className="py-3.5 px-4">
                          {isPosted ? (
                            <Badge variant="success" size="sm">
                              Stock Available
                            </Badge>
                          ) : isDamagePending ? (
                            <Badge variant="danger" size="sm">
                              Damage Review Pending
                            </Badge>
                          ) : r.status === 'partially_accepted' ? (
                            <Badge variant="purple" size="sm">
                              Partially Accepted
                            </Badge>
                          ) : r.status === 'rejected' ? (
                            <Badge variant="danger" size="sm">
                              Full Reject
                            </Badge>
                          ) : (
                            <Badge variant="warning" size="sm">
                              Awaiting QC
                            </Badge>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {isPosted ? (
                            <span className="text-[11px] text-emerald-600 font-semibold flex items-center justify-end gap-1">
                              <Check className="w-3.5 h-3.5" /> Posted
                            </span>
                          ) : isDamagePending ? (
                            <span className="text-[11px] text-rose-600 italic">Admin verifying</span>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePostToStock(r.id)}
                              className="text-emerald-700 border-emerald-300 hover:bg-emerald-50 text-[11px] py-1 px-2.5 cursor-pointer"
                            >
                              Post to Inventory
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ─── TAB 2: SUPPLIER DAMAGE APPROVAL DESK ─── */}
      {activeTab === 'damage_approvals' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-rose-50/40">
            <div>
              <h2 className="text-sm font-bold text-rose-950 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                Supplier Damage Approval Desk
              </h2>
              <p className="text-[11px] text-slate-500">
                Incoming supplier goods damaged at delivery: store keeper reports with photo proof; admin issues decision &amp; preservation notes.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReportDamageOpen(true)}
              className="text-rose-700 border-rose-300 hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Report Damage with Photos</span>
            </Button>
          </div>

          <div className="divide-y divide-slate-100">
            {pendingDamageReviews.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <ShieldAlert className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <span className="font-semibold text-xs">No active supplier damage claims pending in this region.</span>
              </div>
            ) : (
              pendingDamageReviews.map((r) => {
                const goodQty = r.receivedQuantity - (r.damagedQuantity || 0);
                const hasAdminRuling = !!r.adminDecision;

                return (
                  <div key={r.id} className="p-5 space-y-4 hover:bg-slate-50/50 transition-colors">
                    {/* Top Row: Meta & Status */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-sm text-indigo-700">{r.receiptNumber}</span>
                        <Badge
                          variant={
                            r.status === 'pending_admin_approval'
                              ? 'danger'
                              : r.status === 'partially_accepted'
                              ? 'purple'
                              : r.status === 'rejected'
                              ? 'danger'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {r.status === 'pending_admin_approval'
                            ? 'Awaiting Admin Ruling'
                            : r.status === 'partially_accepted'
                            ? 'Admin Approved: Partial Reject (RTV)'
                            : r.status === 'rejected'
                            ? 'Admin Approved: Full Rejection'
                            : r.status}
                        </Badge>
                        <span className="text-xs text-slate-500">
                          Supplier: <strong className="text-slate-800">{r.supplierName}</strong>
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono">
                        {new Date(r.date).toLocaleDateString('en-IN')} • Region: {getRegionName(r.regionId)}
                      </span>
                    </div>

                    {/* Breakdown Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Total Received
                        </span>
                        <span className="text-sm font-bold font-mono text-slate-900">
                          {r.receivedQuantity} {r.unit}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                        <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">
                          Acceptable (Good)
                        </span>
                        <span className="text-sm font-bold font-mono text-emerald-800">
                          {goodQty} {r.unit}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                        <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">
                          Physical Damage
                        </span>
                        <span className="text-sm font-bold font-mono text-rose-800">
                          {r.damagedQuantity || 0} {r.unit}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                        <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">
                          Shortage Variance
                        </span>
                        <span className="text-sm font-bold font-mono text-amber-800">
                          {r.shortageQuantity || 0} {r.unit}
                        </span>
                      </div>
                    </div>

                    {/* Inspection Notes & Photos */}
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Store Keeper Dock Notes
                      </span>
                      <p className="text-slate-700 italic text-xs">
                        "{r.notes || r.inspectionNotes || 'Damage reported during physical dock inspection.'}"
                      </p>

                      {/* Photo Evidence Thumbnails */}
                      {r.damageEvidenceAttachments && r.damageEvidenceAttachments.length > 0 ? (
                        <div className="space-y-1 pt-1">
                          <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                            <Camera className="w-3.5 h-3.5 text-indigo-600" />
                            {r.damageEvidenceAttachments.length} Photo Proof Attachment(s):
                          </span>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {r.damageEvidenceAttachments.map((photo, pIdx) => (
                              <button
                                key={pIdx}
                                type="button"
                                onClick={() => setPreviewPhotoUrl(photo)}
                                className="w-16 h-16 rounded-lg border border-slate-200 overflow-hidden relative group cursor-pointer hover:ring-2 hover:ring-indigo-500"
                              >
                                <img
                                  src={photo}
                                  alt={`Damage Proof ${pIdx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                  <Eye className="w-4 h-4 text-white" />
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400 italic">No photo attachments uploaded.</div>
                      )}
                    </div>

                    {/* Admin Ruling & Preservation Remarks */}
                    {hasAdminRuling ? (
                      <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-purple-600" />
                            Authoritative Admin Disposition Ruling
                          </span>
                          {r.returnGatePassNumber && (
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-purple-200/70 text-purple-900">
                              Gate Pass: {r.returnGatePassNumber}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-purple-950 font-medium">
                          <strong>Admin Instruction &amp; Preservation Remark:</strong> "{r.adminDecisionNotes}"
                        </p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-purple-700">
                            {r.adminDecision === 'partial_acceptance'
                              ? `Preserve ${goodQty} ${r.unit} in regional store; return ${r.damagedQuantity} damaged units.`
                              : `Entire batch of ${r.receivedQuantity} ${r.unit} marked for full return to supplier.`}
                          </span>
                          {r.adminDecision === 'partial_acceptance' && r.status !== 'stock_available' && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handlePostToStock(r.id)}
                              className="text-xs py-1 px-3 bg-purple-600 hover:bg-purple-700 text-white cursor-pointer"
                            >
                              Execute Admin Ruling: Restock Preserved Units ({goodQty} {r.unit})
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
                        <span className="text-xs text-amber-900 font-medium flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-amber-600" />
                          Complaint escalated to Admin. Awaiting verification and preservation instructions.
                        </span>
                        <span className="text-[10px] text-amber-700 font-mono">Status: pending_admin_approval</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </Card>
      )}

      {/* ─── TAB 3: SHORTAGE & DISCREPANCY LOG ─── */}
      {activeTab === 'discrepancies' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-amber-50/40">
            <div>
              <h2 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Shortage &amp; Discrepancy Log
              </h2>
              <p className="text-[11px] text-slate-500">
                Variances between PO/Supplier invoice quantities and physical counts verified at dock gate.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsLogDiscrepancyOpen(true)}
              className="text-amber-700 border-amber-300 hover:bg-amber-50 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Log Dock Shortage</span>
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/75 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Discrepancy ID</th>
                  <th className="py-3 px-4">Receipt &amp; PO</th>
                  <th className="py-3 px-4">Supplier &amp; Product</th>
                  <th className="py-3 px-4 text-right">Invoice Count</th>
                  <th className="py-3 px-4 text-right">Physical Count</th>
                  <th className="py-3 px-4 text-right">Shortage</th>
                  <th className="py-3 px-4">Reason / Notes</th>
                  <th className="py-3 px-4">Resolution Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDiscrepancies.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <AlertTriangle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <span className="font-semibold text-xs">No open delivery shortages logged in this regional store.</span>
                    </td>
                  </tr>
                ) : (
                  filteredDiscrepancies.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-amber-700">
                        {d.discrepancyNumber || d.id}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{d.receiptNumber}</div>
                        <div className="text-[10px] text-slate-400 font-mono">PO: {d.poNumber || 'N/A'}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">{d.productName}</div>
                        <div className="text-[11px] text-slate-500">{d.supplierName}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">
                        {d.expectedQuantity} {d.unit || 'Units'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">
                        {d.actualCountedQuantity} {d.unit || 'Units'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-rose-600">
                        -{d.shortageQuantity} {d.unit || 'Units'}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs truncate text-slate-600">
                        {d.reason || d.discrepancyType}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant={d.status === 'resolved' ? 'success' : 'warning'} size="sm">
                          {d.status === 'resolved' ? 'Resolved' : 'Pending Review'}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ─── TAB 4: FREIGHT TRANSIT INCIDENTS ─── */}
      {activeTab === 'transit_incidents' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-blue-50/40">
            <div>
              <h2 className="text-sm font-bold text-blue-950 flex items-center gap-2">
                <Truck className="w-4 h-4 text-blue-600" />
                Freight Transit &amp; Travel Damage Incidents
              </h2>
              <p className="text-[11px] text-slate-500">
                Log and track carrier road freight damages, vehicle collisions, water spills, and outward travel damages.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReportTransitOpen(true)}
              className="text-blue-700 border-blue-300 hover:bg-blue-50 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Report Travel Damage</span>
            </Button>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredTransitIncidents.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <Truck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <span className="font-semibold text-xs">No freight transit damage incidents logged.</span>
              </div>
            ) : (
              filteredTransitIncidents.map((t) => (
                <div key={t.id} className="p-5 space-y-3 hover:bg-slate-50/50 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-blue-700">{t.incidentNumber}</span>
                      {t.direction === 'outward_customer' ? (
                        <Badge variant="warning" size="sm">Customer Outward Delivery</Badge>
                      ) : (
                        <Badge variant="info" size="sm">Supplier Inward Sourcing</Badge>
                      )}
                      <Badge variant="neutral" size="sm">
                        {t.transporterName}
                      </Badge>
                      <span className="text-xs text-slate-600">
                        Vehicle: <strong>{t.vehicleNumber}</strong>
                      </span>
                    </div>
                    <span className="text-xs font-mono text-slate-400">
                      Waybill: {t.consignmentNoteNumber} • Date: {new Date(t.reportedDate).toLocaleDateString('en-IN')}
                    </span>
                  </div>

                  {t.direction === 'outward_customer' && (
                    <div className="p-2.5 bg-amber-50/60 rounded-xl border border-amber-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-3">
                        <span className="text-amber-800 font-bold">Client: {t.customerName || 'Direct Client'}</span>
                        <span className="text-slate-500 font-mono">Order: {t.salesOrderNumber || 'SO-DIRECT'}</span>
                      </div>
                      {t.deliveryAddress && (
                        <span className="text-[11px] text-slate-600 truncate max-w-md">Dest: {t.deliveryAddress}</span>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Affected Goods
                      </span>
                      <span className="text-xs font-bold text-slate-800">{t.productName}</span>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {t.damagedQuantity} {t.unit} damaged
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                      <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">
                        Finance Assessment
                      </span>
                      {t.lossType ? (
                        <div>
                          <span className="text-xs font-bold font-mono text-rose-900 block capitalize">
                            {t.lossType.replace(/_/g, ' ')}: {formatINR(t.lossType === 'complete_loss' ? (t.lossAmount || 0) : (t.repairAmount || 0))}
                          </span>
                          <span className="text-[10px] text-slate-500">By {t.financeAssessedBy || 'Finance'}</span>
                        </div>
                      ) : (
                        <div>
                          <span className="text-sm font-bold font-mono text-rose-900">
                            {formatINR(t.totalDamageValue)}
                          </span>
                          <span className="text-[10px] text-rose-600 block">Awaiting Finance Loss/Repair Check</span>
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                      <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider block">
                        Admin Disposition &amp; Resolution
                      </span>
                      {t.adminDecision ? (
                        <div>
                          <span className="text-xs font-bold text-indigo-900 block capitalize">
                            {t.adminDecision.replace(/_/g, ' ')}
                          </span>
                          {t.replacementDispatched ? (
                            <Badge variant="success" size="sm" className="mt-1">Replacement Dispatched to Client</Badge>
                          ) : t.adminDecision === 'send_replacement' ? (
                            <Badge variant="warning" size="sm" className="mt-1">Store Keeper Dispatch Task Active</Badge>
                          ) : null}
                        </div>
                      ) : (
                        <div>
                          <span className="text-xs font-bold text-blue-900 block">
                            {t.resolutionStatus.replace(/_/g, ' ').toUpperCase()}
                          </span>
                          <div className="text-[10px] text-blue-700">{t.responsibilityStatus.replace(/_/g, ' ')}</div>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-700 italic bg-white p-3 rounded-xl border border-slate-200">
                    "{t.damageLocationDescription}"
                  </p>

                  {/* Photos */}
                  {t.evidenceAttachments && t.evidenceAttachments.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                        <Camera className="w-3.5 h-3.5 text-blue-600" />
                        {t.evidenceAttachments.length} Photo Evidence:
                      </span>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {t.evidenceAttachments.map((p, pIdx) => (
                          <button
                            key={pIdx}
                            type="button"
                            onClick={() => setPreviewPhotoUrl(p)}
                            className="w-16 h-16 rounded-lg border border-slate-200 overflow-hidden relative group cursor-pointer hover:ring-2 hover:ring-blue-500"
                          >
                            <img src={p} alt={`Transit Evidence ${pIdx + 1}`} className="w-full h-full object-cover" />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Eye className="w-4 h-4 text-white" />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* ─── MODAL: REPORT DELIVERY DAMAGE WITH PHOTOS ─── */}
      <Modal
        isOpen={isReportDamageOpen}
        onClose={() => setIsReportDamageOpen(false)}
        title="Report Supplier Delivery Damage"
        description="Submit damaged units count with mandatory photo evidence for Admin and Finance authorization."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateDamageClaim} className="space-y-4 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Select Incoming Consignment (GRN)</label>
            <select
              value={damageReceiptId}
              onChange={(e) => setDamageReceiptId(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              required
            >
              <option value="">-- Select Consignment Receipt --</option>
              {inwardReceipts
                .filter((r) => selectedRegionId === 'all' || r.regionId === selectedRegionId)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.receiptNumber} - {r.productName} ({r.supplierName}) - Total: {r.receivedQuantity} {r.unit}
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-rose-700 mb-1">Damaged Units Count *</label>
              <input
                type="number"
                min="1"
                value={damagedUnits}
                onChange={(e) => setDamagedUnits(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-rose-800 bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-amber-700 mb-1">Shortage Units Count</label>
              <input
                type="number"
                min="0"
                value={shortageUnits}
                onChange={(e) => setShortageUnits(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-slate-800 bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Dock Inspection Notes *</label>
            <textarea
              value={damageNotes}
              onChange={(e) => setDamageNotes(e.target.value)}
              placeholder="Describe physical damage condition (e.g. punctured drums, leaked chemical rims, damaged carton lids)..."
              rows={3}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              required
            />
          </div>

          {/* Photo Upload Zone */}
          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-700">Attach Damage Photo Proof (Camera / File)</label>
            <div className="border-2 border-dashed border-indigo-200 hover:border-indigo-400 bg-indigo-50/30 p-4 rounded-xl text-center transition-colors">
              <Camera className="w-6 h-6 text-indigo-600 mx-auto mb-1" />
              <p className="text-xs font-semibold text-slate-700">Click or tap to capture / upload damage photos</p>
              <p className="text-[10px] text-slate-400">PNG, JPG, WebP up to 10MB each</p>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => handlePhotoUpload(e, 'damage')}
                className="mt-2 text-xs text-slate-500 file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white cursor-pointer"
              />
            </div>

            {/* Thumbnails */}
            {damagePhotos.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {damagePhotos.map((photo, idx) => (
                  <div key={idx} className="relative w-16 h-16 rounded-lg border border-slate-300 overflow-hidden">
                    <img src={photo} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setDamagePhotos(damagePhotos.filter((_, i) => i !== idx))}
                      className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center cursor-pointer hover:bg-rose-600"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsReportDamageOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" className="bg-rose-600 hover:bg-rose-700 text-white">
              Submit to Admin &amp; Finance Desk
            </Button>
          </div>
        </form>
      </Modal>

      {/* ─── MODAL: REPORT FREIGHT TRANSIT DAMAGE ─── */}
      <Modal
        isOpen={isReportTransitOpen}
        onClose={() => setIsReportTransitOpen(false)}
        title="Report Transportation Damage Incident"
        description="Log transit damage, carrier breakages, or outward delivery damages to customer orders with photo evidence."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateTransitIncident} className="space-y-4 text-xs">
          {/* Direction Selector */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <label className="block text-[11px] font-bold text-slate-700">Transportation Transit Direction *</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTransitDirection('inward_supplier')}
                className={`p-2.5 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer ${
                  transitDirection === 'inward_supplier'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-900 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <span>Supplier Inward Consignment</span>
                {transitDirection === 'inward_supplier' && <Check className="w-3.5 h-3.5 text-indigo-600" />}
              </button>
              <button
                type="button"
                onClick={() => setTransitDirection('outward_customer')}
                className={`p-2.5 rounded-lg border text-xs font-bold transition-all text-left flex items-center justify-between cursor-pointer ${
                  transitDirection === 'outward_customer'
                    ? 'border-rose-600 bg-rose-50 text-rose-900 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <span>Customer Outward Delivery</span>
                {transitDirection === 'outward_customer' && <Check className="w-3.5 h-3.5 text-rose-600" />}
              </button>
            </div>
          </div>

          {/* Customer Delivery Fields (if outward) */}
          {transitDirection === 'outward_customer' && (
            <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
              <div className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                Customer Delivery &amp; Sales Order Details
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    value={transitCustomerName}
                    onChange={(e) => setTransitCustomerName(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white font-medium"
                    placeholder="e.g. Apex Infrastructure Ltd"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Sales Order / Dispatch Ref # *</label>
                  <input
                    type="text"
                    value={transitSalesOrderNumber}
                    onChange={(e) => setTransitSalesOrderNumber(e.target.value)}
                    className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white font-mono"
                    placeholder="e.g. SO-2026-9041"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Customer Delivery Destination *</label>
                <input
                  type="text"
                  value={transitDeliveryAddress}
                  onChange={(e) => setTransitDeliveryAddress(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                  placeholder="e.g. Plot 42, Sector 18, Industrial Area, Pune 411019"
                  required
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Transporter / Carrier *</label>
              <input
                type="text"
                value={transitCarrier}
                onChange={(e) => setTransitCarrier(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Vehicle Number *</label>
              <input
                type="text"
                value={transitVehicle}
                onChange={(e) => setTransitVehicle(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">LR / Waybill Number *</label>
              <input
                type="text"
                value={transitWaybill}
                onChange={(e) => setTransitWaybill(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Incident Type</label>
              <select
                value={transitIncidentType}
                onChange={(e) => setTransitIncidentType(e.target.value as any)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              >
                <option value="carrier_damage">Carrier In-Transit Damage</option>
                <option value="water_damage">Rain / Water Ingress</option>
                <option value="rough_handling">Rough Handling / Crushed Packaging</option>
                <option value="vehicle_accident">Vehicle Accident / Collision</option>
                <option value="short_delivery">Carrier Short Delivery</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Affected Product</label>
              <select
                value={transitProductId}
                onChange={(e) => setTransitProductId(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-rose-700 mb-1">Damaged Qty</label>
              <input
                type="number"
                min="1"
                value={transitDamagedQty}
                onChange={(e) => setTransitDamagedQty(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-rose-700 bg-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Estimated Loss / Claim Amount (₹)</label>
            <input
              type="number"
              value={transitClaimAmount}
              onChange={(e) => setTransitClaimAmount(e.target.value)}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 bg-white"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Incident Description</label>
            <textarea
              value={transitDescription}
              onChange={(e) => setTransitDescription(e.target.value)}
              rows={3}
              className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              required
            />
          </div>

          {/* Photo Upload Zone */}
          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-700">Attach Damage Photo Proof</label>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handlePhotoUpload(e, 'transit')}
              className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white cursor-pointer"
            />
            {transitPhotos.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {transitPhotos.map((p, idx) => (
                  <div key={idx} className="relative w-16 h-16 rounded-lg border border-slate-300 overflow-hidden">
                    <img src={p} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setTransitPhotos(transitPhotos.filter((_, i) => i !== idx))}
                      className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center cursor-pointer hover:bg-rose-600"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsReportTransitOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
              Log Transit Incident
            </Button>
          </div>
        </form>
      </Modal>

      {/* ─── MODAL: PLAN INWARD CONSIGNMENT ─── */}
      <Modal
        isOpen={isPlanConsignmentOpen}
        onClose={() => setIsPlanConsignmentOpen(false)}
        title="Schedule Inward Consignment at Dock Gate"
        description="Register incoming PO consignment for physical count verification and GRN inventory posting."
        maxWidth="lg"
      >
        <form onSubmit={handleCreatePlannedConsignment} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Supplier *</label>
              {suppliers.length > 0 ? (
                <select
                  value={planSupplierId}
                  onChange={(e) => setPlanSupplierId(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                >
                  <option value="">-- Select Registered Supplier --</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code || s.address || 'HQ'})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="e.g. Kaveri Polymers & Resins Ltd"
                  value={customSupplierName}
                  onChange={(e) => setCustomSupplierName(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                  required
                />
              )}
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Product *</label>
              {products.length > 0 ? (
                <select
                  value={planProductId}
                  onChange={(e) => setPlanProductId(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                >
                  <option value="">-- Select Catalog Product --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  placeholder="e.g. UltraCoat Epoxy Primer 500"
                  value={customProductName}
                  onChange={(e) => setCustomProductName(e.target.value)}
                  className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                  required
                />
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Expected Qty *</label>
              <input
                type="number"
                min="1"
                value={planQuantity}
                onChange={(e) => setPlanQuantity(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Unit Cost (₹) *</label>
              <input
                type="number"
                min="0"
                value={planUnitCost}
                onChange={(e) => setPlanUnitCost(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-slate-900 bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Batch / Lot # *</label>
              <input
                type="text"
                value={planBatchNumber}
                onChange={(e) => setPlanBatchNumber(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-slate-900 bg-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Supplier Invoice #</label>
              <input
                type="text"
                value={planInvoiceNumber}
                onChange={(e) => setPlanInvoiceNumber(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-slate-900 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">PO Reference #</label>
              <input
                type="text"
                value={planPoNumber}
                onChange={(e) => setPlanPoNumber(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono text-slate-900 bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Dock Arrived Date *</label>
              <input
                type="date"
                value={planArrivedDate}
                onChange={(e) => setPlanArrivedDate(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Carrier / Transporter</label>
              <input
                type="text"
                value={planCarrier}
                onChange={(e) => setPlanCarrier(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Mfg Date</label>
              <input
                type="date"
                value={planMfgDate}
                onChange={(e) => setPlanMfgDate(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Expiry Date (Perishable/Batch)</label>
              <input
                type="date"
                value={planExpDate}
                onChange={(e) => setPlanExpDate(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsPlanConsignmentOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Register Consignment at Dock
            </Button>
          </div>
        </form>
      </Modal>

      {/* ─── FULL RESOLUTION PHOTO PREVIEW MODAL ─── */}
      {previewPhotoUrl && (
        <Modal
          isOpen={true}
          onClose={() => setPreviewPhotoUrl(null)}
          title="Inspection Photo Evidence - Full Resolution"
          description="Authoritative dock proof image uploaded by store personnel."
          maxWidth="2xl"
        >
          <div className="flex flex-col items-center justify-center p-2">
            <img
              src={previewPhotoUrl}
              alt="Full Resolution Evidence"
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
