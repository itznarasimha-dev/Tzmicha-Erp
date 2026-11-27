import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import {
  Receipt,
  Plus,
  Truck,
  Package,
  Wrench,
  Zap,
  Building2,
  CheckCircle2,
  Clock,
  XCircle,
  FileText,
  DollarSign,
  Camera,
  ExternalLink,
  Filter,
  Warehouse,
  Coins,
  ShieldCheck,
} from 'lucide-react';
import type { ExpenseCategory, ExpenseClaim } from '../../types';
import { formatINR } from '../../services/formatters';

export const StoreManagerStoreExpenses: React.FC = () => {
  const {
    expenseClaims,
    regions,
    currentUser,
    submitExpenseClaim,
  } = useErpStore();

  const storeRegionId = currentUser?.assignedRegionId || 'all';
  const [selectedRegionId, setSelectedRegionId] = useState<string>(storeRegionId);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'submitted' | 'approved' | 'paid' | 'rejected'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Form State for Adding Store/Firm Expense
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('transportation_freight');
  const [expAmount, setExpAmount] = useState('4500');
  const [expDate, setExpDate] = useState(new Date().toISOString().split('T')[0]);
  const [expPayee, setExpPayee] = useState('V-Trans Express Logistics');
  const [expBillNumber, setExpBillNumber] = useState(`BILL-STR-${Math.floor(1000 + Math.random() * 9000)}`);
  const [expPaymentMode, setExpPaymentMode] = useState<'bank_transfer' | 'upi' | 'wallet_credit' | 'petty_cash'>('petty_cash');
  const [expDescription, setExpDescription] = useState('Urgent dock pallet unloading and forklift battery recharge');
  const [receiptPhoto, setReceiptPhoto] = useState<string>('');

  // Store & Firm ONLY Categories
  const storeCategories: { label: string; value: ExpenseCategory; icon: any }[] = [
    { label: 'Inward Freight & Logistics', value: 'transportation_freight', icon: Truck },
    { label: 'Dock Handling & Hamali Labor', value: 'loading_unloading', icon: Coins },
    { label: 'Packaging Materials & Cartons', value: 'packaging_handling', icon: Package },
    { label: 'Equipment & Maintenance', value: 'vehicle_maintenance', icon: Wrench },
    { label: 'Depot Utilities & Supplies', value: 'general_operational', icon: Zap },
    { label: 'Firm Office & Facility Overhead', value: 'general_operational', icon: Building2 },
  ];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expAmount);
    if (isNaN(amt) || amt <= 0) {
      alert('Please enter a valid expense amount.');
      return;
    }

    const targetRegion = selectedRegionId !== 'all' ? selectedRegionId : storeRegionId !== 'all' ? storeRegionId : 'reg-west';

    submitExpenseClaim({
      userId: currentUser?.id || 'usr-store-01',
      userName: currentUser?.name || 'Store Keeper',
      userRole: 'store_manager',
      department: 'Store & Depot Operations',
      regionId: targetRegion,
      date: expDate,
      category: expCategory,
      amount: amt,
      description: `${expDescription} (Vendor: ${expPayee}, Bill: ${expBillNumber})`,
      paymentMode: expPaymentMode,
      receiptAttachment: receiptPhoto || undefined,
      proofType: receiptPhoto ? 'image' : 'receipt',
    });

    setActionSuccessMessage(`Store operational expense of ${formatINR(amt)} submitted to Admin & Finance for verification.`);
    setTimeout(() => setActionSuccessMessage(null), 4000);
    setIsAddExpenseOpen(false);
    setReceiptPhoto('');
    setExpDescription('');
  };

  // Filter Store Manager and Logistics Claims ONLY (Strictly zero Sales or Marketing)
  const storeClaims = useMemo(() => {
    return (expenseClaims || []).filter((claim) => {
      const isStoreExpense =
        claim.userRole === 'store_manager' ||
        claim.department === 'Store & Depot Operations' ||
        claim.department === 'Store' ||
        claim.department === 'Logistics' ||
        claim.category === 'transportation_freight' ||
        claim.category === 'loading_unloading' ||
        claim.category === 'packaging_handling' ||
        claim.category === 'vehicle_maintenance';

      if (!isStoreExpense) return false;

      const matchesRegion = selectedRegionId === 'all' || claim.regionId === selectedRegionId;
      const matchesStatus = statusFilter === 'all' || claim.status === statusFilter;
      const matchesCategory = categoryFilter === 'all' || claim.category === categoryFilter;
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        claim.claimNumber.toLowerCase().includes(q) ||
        claim.description.toLowerCase().includes(q) ||
        claim.userName.toLowerCase().includes(q);

      return matchesRegion && matchesStatus && matchesCategory && matchesSearch;
    });
  }, [expenseClaims, selectedRegionId, statusFilter, categoryFilter, searchTerm]);

  // Aggregate Metrics
  const totalIncurred = useMemo(() => {
    return storeClaims.reduce((sum, c) => sum + (c.amount || 0), 0);
  }, [storeClaims]);

  const totalApproved = useMemo(() => {
    return storeClaims
      .filter((c) => c.status === 'approved' || c.status === 'paid')
      .reduce((sum, c) => sum + (c.amount || 0), 0);
  }, [storeClaims]);

  const totalPending = useMemo(() => {
    return storeClaims
      .filter((c) => c.status === 'submitted' || c.status === 'draft')
      .reduce((sum, c) => sum + (c.amount || 0), 0);
  }, [storeClaims]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {actionSuccessMessage && (
        <div className="fixed top-5 right-5 z-50 bg-emerald-600 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 text-xs font-semibold animate-in fade-in slide-in-from-top-4">
          <CheckCircle2 className="w-5 h-5 text-white" />
          <span>{actionSuccessMessage}</span>
        </div>
      )}

      {/* Top Command Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
              <Receipt className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              Store &amp; Firm Operational Expenses
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Authoritative logging of regional dock freight, unloading labor, packing materials, equipment repairs, utilities, and depot disbursements.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Regional Territory Scope */}
          <div className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-xs shadow-xs">
            <Warehouse className="w-4 h-4 text-indigo-600" />
            <span className="font-semibold text-slate-700">Territory:</span>
            <select
              value={selectedRegionId}
              onChange={(e) => setSelectedRegionId(e.target.value)}
              className="bg-transparent text-indigo-700 font-bold focus:outline-none cursor-pointer"
            >
              <option value="all">All Regional Depots</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          {/* Record Expense Button */}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddExpenseOpen(true)}
            icon={<Plus className="w-4 h-4" />}
          >
            Record Store / Firm Expense
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Total Store Incurred
              </span>
              <p className="text-xl font-black text-slate-900 mt-0.5">
                {formatINR(totalIncurred)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[10px] text-slate-500 mt-2 block font-medium">
            {storeClaims.length} total operational claims logged
          </span>
        </Card>

        <Card className="p-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
                Approved &amp; Reimbursed
              </span>
              <p className="text-xl font-black text-emerald-700 mt-0.5">
                {formatINR(totalApproved)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[10px] text-slate-500 mt-2 block font-medium">
            Verified by Finance &amp; settled via bank/imprest
          </span>
        </Card>

        <Card className="p-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">
                Pending Finance Review
              </span>
              <p className="text-xl font-black text-amber-700 mt-0.5">
                {formatINR(totalPending)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[10px] text-slate-500 mt-2 block font-medium">
            Under audit review by Central Finance &amp; Admin
          </span>
        </Card>

        <Card className="p-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
                Store Imprest Policy
              </span>
              <p className="text-xl font-black text-indigo-900 mt-0.5">
                100% Audit Tracked
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <span className="text-[10px] text-slate-500 mt-2 block font-medium">
            Strict bill/voucher photographic verification
          </span>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4 border-slate-200 shadow-xs">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="w-full md:w-80">
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search by claim #, vendor, or description..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
            {/* Status Filter */}
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span>Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="submitted">Under Review</option>
                <option value="approved">Approved</option>
                <option value="paid">Reimbursed / Paid</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            {/* Category Filter */}
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <span>Category:</span>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="all">All Operational Types</option>
                <option value="transportation_freight">Freight &amp; Cartage</option>
                <option value="loading_unloading">Dock Labor / Hamali</option>
                <option value="packaging_handling">Packaging &amp; Cartons</option>
                <option value="vehicle_maintenance">Equipment Maintenance</option>
                <option value="general_operational">Depot Utilities &amp; Overhead</option>
              </select>
            </div>
          </div>
        </div>
      </Card>

      {/* Expenses Table */}
      <Card className="overflow-hidden border-slate-200 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-3 flex flex-row items-center justify-between">
          <div>
            <CardTitle>Regional Store &amp; Depot Operational Claims</CardTitle>
            <CardDescription>
              Authoritative list of dock disbursements with attached bill vouchers and payment tracking.
            </CardDescription>
          </div>
          <Badge variant="neutral" className="font-mono text-xs">
            {storeClaims.length} Claims Found
          </Badge>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[10px] bg-slate-50/60">
                <th className="py-3 px-4">Claim # &amp; Date</th>
                <th className="py-3 px-4">Category &amp; Department</th>
                <th className="py-3 px-4">Vendor &amp; Description</th>
                <th className="py-3 px-4">Payment Method</th>
                <th className="py-3 px-4 text-right">Amount (₹)</th>
                <th className="py-3 px-4 text-center">Receipt Proof</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {storeClaims.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Receipt className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    No store operational expenses found matching the selected filters.
                  </td>
                </tr>
              ) : (
                storeClaims.map((claim) => (
                  <tr key={claim.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-indigo-700">
                      {claim.claimNumber}
                      <span className="block text-[10px] font-normal text-slate-400 font-sans mt-0.5">
                        {new Date(claim.date).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200 uppercase">
                        {claim.category.replace(/_/g, ' ')}
                      </span>
                      <span className="block text-[10px] text-slate-400 mt-1">
                        {claim.department || 'Store & Logistics'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-semibold text-slate-900 truncate">
                        {claim.description}
                      </div>
                      <span className="text-[10px] text-slate-400">
                        Incurred by: {claim.userName}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-600 capitalize">
                      {claim.paymentMode?.replace(/_/g, ' ') || 'Petty Cash'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                      {formatINR(claim.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {claim.receiptAttachment ? (
                        <button
                          type="button"
                          onClick={() => setPreviewReceiptUrl(claim.receiptAttachment || null)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" /> View Bill
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">No voucher</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {claim.status === 'approved' || claim.status === 'paid' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> {claim.status === 'paid' ? 'Reimbursed' : 'Approved'}
                        </span>
                      ) : claim.status === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle className="w-3 h-3" /> Rejected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3" /> Under Review
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ─── MODAL: RECORD STORE / FIRM EXPENSE ─── */}
      <Modal
        isOpen={isAddExpenseOpen}
        onClose={() => setIsAddExpenseOpen(false)}
        title="Record Store &amp; Firm Operational Expense"
        description="Submit regional dock freight, unloading labor, packaging, or depot overhead directly to Finance &amp; Admin."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveExpense} className="space-y-4 text-xs pt-1">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Operational Category *</label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as any)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              >
                {storeCategories.map((c) => (
                  <option key={c.label} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Amount Incurred (₹) *</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 bg-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Service Vendor / Transporter *</label>
              <input
                type="text"
                placeholder="e.g. V-Trans Logistics Ltd"
                value={expPayee}
                onChange={(e) => setExpPayee(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Bill / Invoice Reference # *</label>
              <input
                type="text"
                placeholder="e.g. INV-LOG-8912"
                value={expBillNumber}
                onChange={(e) => setExpBillNumber(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Expense Date *</label>
              <input
                type="date"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Disbursement Mode *</label>
              <select
                value={expPaymentMode}
                onChange={(e) => setExpPaymentMode(e.target.value as any)}
                className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
                required
              >
                <option value="petty_cash">Store Imprest / Petty Cash</option>
                <option value="bank_transfer">Direct Vendor Bank NEFT/RTGS</option>
                <option value="upi">Instant UPI / QR Code</option>
                <option value="wallet_credit">Personal Out-of-Pocket Reimbursement</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Operational Purpose / Remarks *</label>
            <textarea
              rows={2}
              value={expDescription}
              onChange={(e) => setExpDescription(e.target.value)}
              placeholder="e.g. Unloading labor wages for 50 drums delivery challan DC-9012"
              className="glass-input w-full rounded-xl px-3 py-2 text-xs text-slate-800 bg-white"
              required
            />
          </div>

          {/* Photo / Receipt Voucher Upload */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Attach Bill / Receipt Photo Proof
            </label>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors text-slate-600 text-xs font-semibold">
                <Camera className="w-4 h-4 text-indigo-600" />
                <span>Upload Bill Photo</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={handlePhotoUpload}
                />
              </label>
              {receiptPhoto && (
                <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-xl text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Voucher Attached</span>
                  <button
                    type="button"
                    onClick={() => setReceiptPhoto('')}
                    className="text-rose-500 hover:text-rose-700 ml-1 text-xs"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsAddExpenseOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Submit Expense for Approval
            </Button>
          </div>
        </form>
      </Modal>

      {/* ─── MODAL: VIEW BILL PHOTO / PROOF ─── */}
      {previewReceiptUrl && (
        <Modal
          isOpen={Boolean(previewReceiptUrl)}
          onClose={() => setPreviewReceiptUrl(null)}
          title="Expense Voucher Photographic Proof"
          maxWidth="md"
        >
          <div className="space-y-3 text-center">
            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50 max-h-96 flex items-center justify-center p-2">
              <img
                src={previewReceiptUrl}
                alt="Receipt voucher"
                className="max-h-80 w-auto object-contain rounded-xl shadow-xs"
              />
            </div>
            <div className="flex justify-end pt-2">
              <Button size="sm" variant="outline" onClick={() => setPreviewReceiptUrl(null)}>
                Close Preview
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
