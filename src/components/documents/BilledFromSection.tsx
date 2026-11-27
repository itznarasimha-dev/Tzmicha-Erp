import React, { useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Badge } from '../ui/Badge';
import {
  Building2,
  Landmark,
  Receipt,
  FileText,
  ShieldCheck,
  CheckCircle2,
  Lock,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { maskAccountNumber } from '../../services/formatters';
import { INDIAN_GST_STATES } from '../../services/gstService';

export interface BilledFromSelection {
  gstin: string;
  legalName: string;
  tradeName?: string;
  state: string;
  stateCode: string;
  address: string;
  bankAccountId: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId?: string;
  templateId: string;
  selectedTerms: string[];
  placeOfSupplyState: string;
  isInterstate: boolean;
}

export interface BilledFromSectionProps {
  value: BilledFromSelection;
  onChange: (val: BilledFromSelection) => void;
  customerState?: string;
  customerGstin?: string;
  readOnly?: boolean;
  className?: string;
}

export interface DocumentBillingSnapshot {
  identity: {
    legalName: string;
    tradeName?: string;
    pan: string;
    cin?: string;
    address: string;
    phone?: string;
    email?: string;
    logoUrl?: string;
    signatureUrl?: string;
  };
  gstRegistration: {
    gstin: string;
    legalName: string;
    state: string;
    stateCode: string;
    registrationType: string;
  };
  bankAccount: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    ifscCode: string;
    branch?: string;
    upiId?: string;
  };
  template: {
    id: string;
    name: string;
    accentColor: string;
  };
  terms: string[];
  placeOfSupply: string;
  isInterstate: boolean;
  snapshotTimestamp: string;
}

export function createDocumentBillingSnapshot(
  selection: BilledFromSelection,
  extra?: { logoUrl?: string; signatureUrl?: string; pan?: string; cin?: string }
): DocumentBillingSnapshot {
  return {
    identity: {
      legalName: selection.legalName,
      tradeName: selection.tradeName,
      pan: extra?.pan || 'AABCT1332M',
      cin: extra?.cin || 'U24290TG2022PTC160000',
      address: selection.address,
      logoUrl: extra?.logoUrl,
      signatureUrl: extra?.signatureUrl,
    },
    gstRegistration: {
      gstin: selection.gstin,
      legalName: selection.legalName,
      state: selection.state,
      stateCode: selection.stateCode,
      registrationType: 'regular',
    },
    bankAccount: {
      bankName: selection.bankName,
      accountName: selection.legalName,
      accountNumber: selection.accountNumber,
      ifscCode: selection.ifscCode,
      upiId: selection.upiId,
    },
    template: {
      id: selection.templateId,
      name: 'Modern Glassmorphic Enterprise',
      accentColor: '#4f46e5',
    },
    terms: selection.selectedTerms || [],
    placeOfSupply: selection.placeOfSupplyState,
    isInterstate: selection.isInterstate,
    snapshotTimestamp: new Date().toISOString(),
  };
}

export const BilledFromSection: React.FC<BilledFromSectionProps> = ({
  value,
  onChange,
  customerState = 'Maharashtra',
  customerGstin,
  readOnly = false,
  className = '',
}) => {
  const { companyProfiles, documentTemplates } = useErpStore();

  const profile = companyProfiles?.[0];

  // GST Registrations available
  const availableGstRegistrations = useMemo(() => [
    {
      gstin: '36AABCT1332M1Z4',
      legalName: 'Tzmicha Enterprise Pvt. Ltd.',
      tradeName: 'ApexFlow Industrial Solutions',
      state: 'Telangana',
      stateCode: '36',
      address: 'Plot No. 42/A, Industrial Development Area, Phase II, Cherlapally, Hyderabad - 500051',
      defaultBankId: 'bank-1',
    },
    {
      gstin: '27AABCT1332M1Z2',
      legalName: 'Tzmicha Enterprise Pvt. Ltd. (MH Branch)',
      tradeName: 'ApexFlow West Depot',
      state: 'Maharashtra',
      stateCode: '27',
      address: 'Unit 14, Bhiwandi Logistics Industrial Park, Sonale, Thane, Mumbai - 421302',
      defaultBankId: 'bank-2',
    },
    {
      gstin: '07AABCT1332M1Z8',
      legalName: 'Tzmicha Enterprise Pvt. Ltd. (Delhi Unit)',
      tradeName: 'ApexFlow North Depot',
      state: 'Delhi',
      stateCode: '07',
      address: 'Plot 18, Phase 2, Okhla Industrial Area, New Delhi - 110020',
      defaultBankId: 'bank-1',
    },
  ], []);

  // Bank Accounts available
  const availableBankAccounts = useMemo(() => [
    {
      id: 'bank-1',
      bankName: 'HDFC Bank Ltd.',
      accountName: 'Tzmicha Enterprise Pvt. Ltd.',
      accountNumber: '50200088991122',
      ifscCode: 'HDFC0000452',
      branch: 'Cherlapally Industrial Estate Branch, Hyderabad',
      upiId: 'tzmicha@hdfcbank',
    },
    {
      id: 'bank-2',
      bankName: 'State Bank of India',
      accountName: 'Tzmicha Enterprise Pvt. Ltd. (Operations)',
      accountNumber: '381928491024',
      ifscCode: 'SBIN0001824',
      branch: 'Bhiwandi Commercial Branch, Thane',
      upiId: 'tzmicha.ops@sbi',
    },
  ], []);

  // Available Terms
  const availableTerms = useMemo(() => [
    'Payment due within 30 days from invoice issuance date. Delayed remittances accrue 18% p.a. interest.',
    'Ex-Works warehouse dispatch. Transit risk transfers upon loading onto carrier vehicle.',
    'Standard CoA specification warranty valid for 12 months in unopened sealed drums.',
    'All commercial disputes subject to exclusive jurisdiction of Hyderabad courts.',
  ], []);

  // Compute Place of Supply & Tax split
  const isInterstate = useMemo(() => {
    let custCode = '';
    if (customerGstin && customerGstin.length >= 2) {
      custCode = customerGstin.substring(0, 2);
    } else if (customerState) {
      const match = INDIAN_GST_STATES.find(
        (s) => s.name.toLowerCase() === customerState.trim().toLowerCase()
      );
      if (match) custCode = match.code;
    }
    return custCode ? custCode !== value.stateCode : value.state !== customerState;
  }, [customerGstin, customerState, value.stateCode, value.state]);

  const handleGstChange = (selectedGstin: string) => {
    const reg = availableGstRegistrations.find((r) => r.gstin === selectedGstin);
    if (!reg) return;

    const linkedBank = availableBankAccounts.find((b) => b.id === reg.defaultBankId) || availableBankAccounts[0];

    onChange({
      ...value,
      gstin: reg.gstin,
      legalName: reg.legalName,
      tradeName: reg.tradeName,
      state: reg.state,
      stateCode: reg.stateCode,
      address: reg.address,
      bankAccountId: linkedBank.id,
      bankName: linkedBank.bankName,
      accountNumber: linkedBank.accountNumber,
      ifscCode: linkedBank.ifscCode,
      upiId: linkedBank.upiId,
      placeOfSupplyState: customerState,
      isInterstate,
    });
  };

  const handleBankChange = (bankId: string) => {
    const bank = availableBankAccounts.find((b) => b.id === bankId);
    if (!bank) return;
    onChange({
      ...value,
      bankAccountId: bank.id,
      bankName: bank.bankName,
      accountNumber: bank.accountNumber,
      ifscCode: bank.ifscCode,
      upiId: bank.upiId,
    });
  };

  const handleToggleTerm = (term: string) => {
    const current = value.selectedTerms || [];
    const updated = current.includes(term)
      ? current.filter((t) => t !== term)
      : [...current, term];
    onChange({
      ...value,
      selectedTerms: updated,
    });
  };

  return (
    <div className={`p-4 bg-slate-50/80 border border-slate-200/90 rounded-2xl space-y-4 text-xs ${className}`}>
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-indigo-100 rounded-xl text-indigo-700">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-slate-900 block text-xs">Billed From (Issuing Entity &amp; GST Account)</span>
            <span className="text-[10px] text-slate-500">Configured in Billing Settings • Selection mode only</span>
          </div>
        </div>

        {/* Live Place of Supply Tag */}
        <div className="flex items-center gap-2">
          <Badge variant={isInterstate ? 'purple' : 'success'} size="sm" className="font-mono text-[10px]">
            {isInterstate ? 'Interstate (IGST 18%)' : 'Intrastate (CGST 9% + SGST 9%)'}
          </Badge>
          <span className="text-[10px] text-slate-500 font-semibold">
            Place of Supply: {customerState}
          </span>
        </div>
      </div>

      {/* Selectors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* 1. GST Registration */}
        <div>
          <label className="font-bold text-slate-700 block mb-1 text-[11px] flex items-center justify-between">
            <span>Issuing GST Account</span>
            <span className="text-[9px] text-indigo-600 font-mono">Rule 46</span>
          </label>
          <select
            disabled={readOnly}
            value={value.gstin}
            onChange={(e) => handleGstChange(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium focus:border-indigo-500 outline-none"
          >
            {availableGstRegistrations.map((g) => (
              <option key={g.gstin} value={g.gstin}>
                {g.state} ({g.stateCode}) • {g.gstin}
              </option>
            ))}
          </select>
        </div>

        {/* 2. Remittance Bank */}
        <div>
          <label className="font-bold text-slate-700 block mb-1 text-[11px] flex items-center justify-between">
            <span>Remittance Bank Account</span>
            <span className="text-[9px] text-slate-400 font-mono">Verified</span>
          </label>
          <select
            disabled={readOnly}
            value={value.bankAccountId}
            onChange={(e) => handleBankChange(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium focus:border-indigo-500 outline-none"
          >
            {availableBankAccounts.map((b) => (
              <option key={b.id} value={b.id}>
                {b.bankName} (A/C: {maskAccountNumber(b.accountNumber)})
              </option>
            ))}
          </select>
        </div>

        {/* 3. Document Template */}
        <div>
          <label className="font-bold text-slate-700 block mb-1 text-[11px]">Print Template Layout</label>
          <select
            disabled={readOnly}
            value={value.templateId || 'tmpl-glass-inv-01'}
            onChange={(e) => onChange({ ...value, templateId: e.target.value })}
            className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium focus:border-indigo-500 outline-none"
          >
            <option value="tmpl-glass-inv-01">Modern Glassmorphic Enterprise (A4)</option>
            <option value="tmpl-quot-pro-02">Corporate Commercial Quotation (A4)</option>
            <option value="tmpl-thermal-03">Compact Thermal Receipt (80mm)</option>
          </select>
        </div>
      </div>

      {/* Selected Address Display */}
      <div className="p-2.5 bg-white border border-slate-200/70 rounded-xl flex items-start gap-2 text-[11px] text-slate-600">
        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
        <span className="truncate">
          <strong>Dispatch From:</strong> {value.address || 'Corporate Plant, Cherlapally, Hyderabad'}
        </span>
      </div>

      {/* Terms and Conditions selection checklist */}
      <div className="space-y-1.5 pt-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
          Applicable Contract Clauses (From Terms Library):
        </span>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
          {availableTerms.map((term, idx) => {
            const isChecked = (value.selectedTerms || []).includes(term);
            return (
              <label
                key={idx}
                className={`flex items-start gap-2 p-2 rounded-xl border text-[11px] cursor-pointer transition-all ${
                  isChecked
                    ? 'bg-indigo-50/70 border-indigo-200 text-indigo-950 font-medium'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={readOnly}
                  checked={isChecked}
                  onChange={() => handleToggleTerm(term)}
                  className="rounded text-indigo-600 focus:ring-indigo-500 mt-0.5 shrink-0"
                />
                <span className="leading-tight">{term}</span>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};
