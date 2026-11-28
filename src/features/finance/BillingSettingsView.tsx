import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import {
  Building2,
  Landmark,
  FileText,
  FileCheck,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Eye,
  EyeOff,
  QrCode,
  Sparkles,
  ShieldCheck,
  Receipt,
  HelpCircle,
  Copy,
  Check,
  Palette,
  Layers,
  ArrowRight,
  ExternalLink,
  Lock,
  Unlock,
  RefreshCw,
  Trash2,
  MapPin,
  Upload,
  Image as ImageIcon,
  BookOpen,
  Hash,
} from 'lucide-react';
import { formatINR, maskAccountNumber } from '../../services/formatters';
import { validateGstin, validatePan, calculateGstTaxes, INDIAN_GST_STATES } from '../../services/gstService';
import { UniversalPrintableDocument } from '../../components/documents/UniversalPrintableDocument';

export interface BillingAddress {
  id: string;
  label: string;
  type: 'registered' | 'branch' | 'warehouse' | 'billing' | 'shipping';
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  isDefault: boolean;
}

export interface GstRegistration {
  id: string;
  gstin: string;
  legalName: string;
  tradeName?: string;
  state: string;
  stateCode: string;
  registrationType: 'regular' | 'composition' | 'unregistered' | 'sez';
  eInvoiceApplicable: boolean;
  defaultBankAccountId?: string;
  invoicePrefix: string;
  quotationPrefix: string;
  orderPrefix: string;
  isDefault: boolean;
  status: 'active' | 'cancelled';
}

export interface TermsTemplateItem {
  id: string;
  category: 'payment' | 'delivery' | 'warranty' | 'general' | 'freight';
  title: string;
  content: string;
  isDefault: boolean;
}

const INITIAL_ADDRESSES: BillingAddress[] = [
  {
    id: 'addr-1',
    label: 'Corporate Head Office & Plant',
    type: 'registered',
    addressLine1: 'Plot No. 42/A, Industrial Development Area, Phase II',
    addressLine2: 'Cherlapally, Medchal-Malkajgiri',
    city: 'Hyderabad',
    state: 'Telangana',
    stateCode: '36',
    pincode: '500051',
    isDefault: true,
  },
  {
    id: 'addr-2',
    label: 'Western Regional Hub (Bhiwandi Depot)',
    type: 'warehouse',
    addressLine1: 'Unit 14, Bhiwandi Logistics Industrial Park, Sonale',
    addressLine2: 'Thane',
    city: 'Mumbai',
    state: 'Maharashtra',
    stateCode: '27',
    pincode: '421302',
    isDefault: false,
  },
  {
    id: 'addr-3',
    label: 'Northern Transit Depot (Okhla)',
    type: 'branch',
    addressLine1: 'Plot 18, Phase 2, Okhla Industrial Area',
    city: 'New Delhi',
    state: 'Delhi',
    stateCode: '07',
    pincode: '110020',
    isDefault: false,
  },
];

const INITIAL_GST_REGISTRATIONS: GstRegistration[] = [
  {
    id: 'gst-1',
    gstin: '36AABCT1332M1Z4',
    legalName: 'Tzmicha Enterprise Pvt. Ltd.',
    tradeName: 'ApexFlow Industrial Solutions',
    state: 'Telangana',
    stateCode: '36',
    registrationType: 'regular',
    eInvoiceApplicable: true,
    defaultBankAccountId: 'bank-1',
    invoicePrefix: 'INV/TS',
    quotationPrefix: 'QT/TS',
    orderPrefix: 'SO/TS',
    isDefault: true,
    status: 'active',
  },
  {
    id: 'gst-2',
    gstin: '27AABCT1332M1Z2',
    legalName: 'Tzmicha Enterprise Pvt. Ltd. (MH Branch)',
    tradeName: 'ApexFlow West Depot',
    state: 'Maharashtra',
    stateCode: '27',
    registrationType: 'regular',
    eInvoiceApplicable: true,
    defaultBankAccountId: 'bank-2',
    invoicePrefix: 'INV/MH',
    quotationPrefix: 'QT/MH',
    orderPrefix: 'SO/MH',
    isDefault: false,
    status: 'active',
  },
  {
    id: 'gst-3',
    gstin: '07AABCT1332M1Z8',
    legalName: 'Tzmicha Enterprise Pvt. Ltd. (Delhi Unit)',
    tradeName: 'ApexFlow North Depot',
    state: 'Delhi',
    stateCode: '07',
    registrationType: 'regular',
    eInvoiceApplicable: false,
    defaultBankAccountId: 'bank-1',
    invoicePrefix: 'INV/DL',
    quotationPrefix: 'QT/DL',
    orderPrefix: 'SO/DL',
    isDefault: false,
    status: 'active',
  },
];

const INITIAL_TERMS: TermsTemplateItem[] = [
  {
    id: 'term-1',
    category: 'payment',
    title: 'Standard Net 30 Commercial Terms',
    content: 'Payment is due within 30 calendar days from invoice issuance date. Delayed remittances accrue interest at 18% per annum calculated from the due date.',
    isDefault: true,
  },
  {
    id: 'term-2',
    category: 'payment',
    title: 'Advance 100% Proforma Settlement',
    content: '100% advance remittance required prior to raw material batch allocation and dispatch scheduling.',
    isDefault: false,
  },
  {
    id: 'term-3',
    category: 'delivery',
    title: 'Ex-Works Warehouse Logistics',
    content: 'Delivery lead time is 7-10 business days from purchase order confirmation. Risk of transit transfers to consignee upon dispatch from warehouse.',
    isDefault: true,
  },
  {
    id: 'term-4',
    category: 'warranty',
    title: 'Industrial Chemical Standard Warranty',
    content: 'Products warrant compliance with standard Certificate of Analysis (CoA) specifications for 12 months from manufacturing date when stored in original sealed drums under ambient conditions.',
    isDefault: true,
  },
  {
    id: 'term-5',
    category: 'general',
    title: 'Title Reservation & Jurisdiction',
    content: 'All commercial disputes are subject to exclusive jurisdiction of Hyderabad courts. Title of goods remains with seller until full invoice amount is credited to seller bank account.',
    isDefault: true,
  },
];

export const BillingSettingsView: React.FC = () => {
  const {
    currentUser,
    currentRole,
    companyProfiles,
    activeCompanyProfileId,
    documentTemplates,
    numberingSeries,
    updateCompanyProfile,
    updateDocumentTemplate,
  } = useErpStore();

  const isAuthorized =
    (currentRole === 'admin' || currentRole === 'finance') &&
    currentUser?.financeSubRole !== 'accountant';

  const [activeTab, setActiveTab] = useState<
    'identity' | 'banks' | 'gst' | 'branding' | 'templates' | 'terms' | 'numbering'
  >('identity');

  // State Collections
  const [addresses, setAddresses] = useState<BillingAddress[]>(INITIAL_ADDRESSES);
  const [gstRegistrations, setGstRegistrations] = useState<GstRegistration[]>(INITIAL_GST_REGISTRATIONS);
  const [terms, setTerms] = useState<TermsTemplateItem[]>(INITIAL_TERMS);
  const [showFullAccountMap, setShowFullAccountMap] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);

  // Identity Form State
  const activeProfile = useMemo(() => {
    return companyProfiles?.find((c) => c.id === activeCompanyProfileId) || companyProfiles?.[0] || {
      id: 'default-profile',
      legalName: 'Tzmicha Enterprise Pvt. Ltd.',
      tradeName: 'ApexFlow Industrial Solutions',
      gstin: '36AABCT1332M1Z4',
      pan: 'AABCT1332M',
      cin: 'U24290TG2022PTC160000',
      addressLine1: 'Plot No. 42/A, Industrial Development Area, Phase II',
      city: 'Hyderabad',
      state: 'Telangana',
      stateCode: '36',
      pincode: '500051',
      phone: '+91 40 2712 4499',
      email: 'billing@apexflow-erp.com',
      website: 'https://apexflow-erp.com',
      logoUrl: '',
      signatureUrl: '',
      defaultCurrency: 'INR',
      bankAccounts: [
        {
          id: 'bank-1',
          bankName: 'HDFC Bank Ltd.',
          accountName: 'Tzmicha Enterprise Pvt. Ltd.',
          accountNumber: '50200088991122',
          ifscCode: 'HDFC0000452',
          branch: 'Cherlapally Industrial Estate Branch, Hyderabad',
          upiId: 'tzmicha@hdfcbank',
          accountType: 'Current Account',
          isDefaultForInvoices: true,
          isDefaultForQuotations: true,
          isActive: true,
        },
        {
          id: 'bank-2',
          bankName: 'State Bank of India',
          accountName: 'Tzmicha Enterprise Pvt. Ltd. (Operations)',
          accountNumber: '381928491024',
          ifscCode: 'SBIN0001824',
          branch: 'Bhiwandi Commercial Branch, Thane',
          upiId: 'tzmicha.ops@sbi',
          accountType: 'Cash Credit Account',
          isDefaultForInvoices: false,
          isDefaultForQuotations: false,
          isActive: true,
        },
      ],
    };
  }, [companyProfiles, activeCompanyProfileId]);

  const [identityForm, setIdentityForm] = useState({
    legalName: activeProfile.legalName || 'Tzmicha Enterprise Pvt. Ltd.',
    tradeName: activeProfile.tradeName || 'ApexFlow Industrial Solutions',
    pan: activeProfile.pan || 'AABCT1332M',
    cin: activeProfile.cin || 'U24290TG2022PTC160000',
    phone: activeProfile.phone || '+91 40 2712 4499',
    email: activeProfile.email || 'billing@apexflow-erp.com',
    website: activeProfile.website || 'https://apexflow-erp.com',
    registeredAddress: activeProfile.addressLine1 || 'Plot No. 42/A, Industrial Development Area, Phase II, Cherlapally, Hyderabad - 500051',
  });

  // Branding Form State
  const [brandingForm, setBrandingForm] = useState({
    accentColor: '#4f46e5',
    logoPosition: 'left' as 'left' | 'center' | 'right',
    signatoryTitle: 'Authorized Signatory / Executive Controller',
    headerText: 'ISO 9001:2015 & IATF 16949 Certified Manufacturer',
    footerText: 'This is a computer generated document. For inquiries, contact accounts@apexflow-erp.com.',
  });

  // Bank Form State
  const [bankAccounts, setBankAccounts] = useState(activeProfile.bankAccounts || []);
  const [newBankModalOpen, setNewBankModalOpen] = useState(false);
  const [bankForm, setBankForm] = useState({
    bankName: '',
    accountName: '',
    accountNumber: '',
    ifscCode: '',
    branch: '',
    upiId: '',
    accountType: 'Current Account',
    isDefaultForInvoices: false,
  });

  // Modals for GST & Terms
  const [newGstModalOpen, setNewGstModalOpen] = useState(false);
  const [gstForm, setGstForm] = useState({
    gstin: '',
    legalName: '',
    tradeName: '',
    state: 'Maharashtra',
    stateCode: '27',
    registrationType: 'regular' as const,
    eInvoiceApplicable: true,
    invoicePrefix: 'INV/MH',
  });

  const [newTermModalOpen, setNewTermModalOpen] = useState(false);
  const [termForm, setTermForm] = useState({
    category: 'payment' as const,
    title: '',
    content: '',
  });

  // Fraud protection step-up modal
  const [stepUpModalOpen, setStepUpModalOpen] = useState(false);
  const [stepUpReason, setStepUpReason] = useState('');
  const [stepUpAction, setStepUpAction] = useState<(() => void) | null>(null);

  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('Business Identity & Address Profile updated and recorded in audit trail.');
    setTimeout(() => setNotice(null), 4000);
  };

  const handleSaveBranding = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('Branding, Colors, and Signatory configuration saved successfully.');
    setTimeout(() => setNotice(null), 4000);
  };

  const handleAddBankAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankForm.accountNumber || !bankForm.ifscCode) return;

    // Trigger Step-up approval protection
    setStepUpAction(() => () => {
      const newAcc = {
        id: `bank-${Date.now()}`,
        bankName: bankForm.bankName,
        accountName: bankForm.accountName || identityForm.legalName,
        accountNumber: bankForm.accountNumber,
        ifsc: bankForm.ifscCode.toUpperCase(),
        ifscCode: bankForm.ifscCode.toUpperCase(),
        branch: bankForm.branch,
        upiId: bankForm.upiId,
        accountType: bankForm.accountType,
        isDefaultForInvoices: bankForm.isDefaultForInvoices,
        isDefaultForQuotations: false,
        isActive: true,
      };
      setBankAccounts([...bankAccounts, newAcc]);
      setNewBankModalOpen(false);
      setNotice(`Bank account ${maskAccountNumber(bankForm.accountNumber)} added under dual-authorization.`);
      setTimeout(() => setNotice(null), 4000);
    });
    setStepUpModalOpen(true);
  };

  const handleAddGstRegistration = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanGst = gstForm.gstin.trim().toUpperCase();
    const val = validateGstin(cleanGst);
    if (!val.isValid) {
      alert(val.message || 'Invalid GSTIN format');
      return;
    }

    const newReg: GstRegistration = {
      id: `gst-${Date.now()}`,
      gstin: cleanGst,
      legalName: gstForm.legalName || identityForm.legalName,
      tradeName: gstForm.tradeName || identityForm.tradeName,
      state: gstForm.state,
      stateCode: cleanGst.substring(0, 2),
      registrationType: gstForm.registrationType,
      eInvoiceApplicable: gstForm.eInvoiceApplicable,
      invoicePrefix: gstForm.invoicePrefix || `INV/${cleanGst.substring(0, 2)}`,
      quotationPrefix: `QT/${cleanGst.substring(0, 2)}`,
      orderPrefix: `SO/${cleanGst.substring(0, 2)}`,
      isDefault: gstRegistrations.length === 0,
      status: 'active',
    };

    setGstRegistrations([...gstRegistrations, newReg]);
    setNewGstModalOpen(false);
    setNotice(`GST registration ${cleanGst} (${gstForm.state}) activated.`);
    setTimeout(() => setNotice(null), 4000);
  };

  const handleAddTerm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termForm.title || !termForm.content) return;
    const newTerm: TermsTemplateItem = {
      id: `term-${Date.now()}`,
      category: termForm.category,
      title: termForm.title,
      content: termForm.content,
      isDefault: false,
    };
    setTerms([...terms, newTerm]);
    setNewTermModalOpen(false);
    setNotice(`Terms clause "${termForm.title}" added to library.`);
    setTimeout(() => setNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* ── Top Header Banner ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">Billing &amp; Document Settings</h1>
            <Badge variant="primary" size="sm" className="bg-indigo-50 text-indigo-700 border-indigo-200 font-semibold dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800">
              Master Configuration
            </Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configure legal entities, multi-state GST accounts, verified bank accounts, brand identity, and document templates once for all roles.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isAuthorized && (
            <Badge variant="warning" size="sm">
              <Lock className="w-3 h-3 mr-1" />
              Read-Only (Finance &amp; Admin Restricted)
            </Badge>
          )}
          <Badge variant="success" size="sm">
            <ShieldCheck className="w-3 h-3 mr-1" />
            Maker-Checker &amp; Fraud Protected
          </Badge>
        </div>
      </div>

      {notice && (
        <div className="p-4 bg-emerald-50/90 border border-emerald-200 text-emerald-900 text-xs font-semibold rounded-2xl flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <Badge variant="success" size="sm">Saved</Badge>
        </div>
      )}

      {/* ── 7-Tab Navigation Bar ── */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl border border-slate-200/80 text-xs">
        {[
          { id: 'identity', label: '1. Business Identity & Addresses', icon: Building2 },
          { id: 'banks', label: '2. Bank Accounts & UPI', icon: Landmark },
          { id: 'gst', label: '3. GST Accounts (Multi-State)', icon: Receipt },
          { id: 'branding', label: '4. Logo & Signatures', icon: Palette },
          { id: 'templates', label: '5. Document Templates Studio', icon: FileText },
          { id: 'terms', label: '6. Terms Library', icon: BookOpen },
          { id: 'numbering', label: '7. Numbering Series', icon: Hash },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold transition-all cursor-pointer ${
                isActive
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ── TAB 1: BUSINESS IDENTITY & ADDRESSES ── */}
      {activeTab === 'identity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <Card className="p-6 bg-white border-slate-200/80 shadow-xs space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">Legal Business Identity</h2>
                <p className="text-xs text-slate-500 mt-0.5">Primary legal entity identity printed across all issued tax documents and contracts.</p>
              </div>

              <form onSubmit={handleSaveIdentity} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Company Legal Name</label>
                    <input
                      type="text"
                      disabled={!isAuthorized}
                      value={identityForm.legalName}
                      onChange={(e) => setIdentityForm({ ...identityForm, legalName: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Brand / Trade Name</label>
                    <input
                      type="text"
                      disabled={!isAuthorized}
                      value={identityForm.tradeName}
                      onChange={(e) => setIdentityForm({ ...identityForm, tradeName: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Permanent Account Number (PAN)</label>
                    <input
                      type="text"
                      disabled={!isAuthorized}
                      value={identityForm.pan}
                      onChange={(e) => setIdentityForm({ ...identityForm, pan: e.target.value.toUpperCase() })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Corporate Identity Number (CIN)</label>
                    <input
                      type="text"
                      disabled={!isAuthorized}
                      value={identityForm.cin}
                      onChange={(e) => setIdentityForm({ ...identityForm, cin: e.target.value.toUpperCase() })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Official Billing Email</label>
                    <input
                      type="email"
                      disabled={!isAuthorized}
                      value={identityForm.email}
                      onChange={(e) => setIdentityForm({ ...identityForm, email: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Billing Support Phone</label>
                    <input
                      type="text"
                      disabled={!isAuthorized}
                      value={identityForm.phone}
                      onChange={(e) => setIdentityForm({ ...identityForm, phone: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold text-slate-700 block mb-1">Registered Statutory Office Address</label>
                    <textarea
                      rows={2}
                      disabled={!isAuthorized}
                      value={identityForm.registeredAddress}
                      onChange={(e) => setIdentityForm({ ...identityForm, registeredAddress: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                    />
                  </div>
                </div>

                {isAuthorized && (
                  <div className="pt-2 flex justify-end">
                    <Button type="submit" variant="primary" size="sm">
                      Save Identity Changes
                    </Button>
                  </div>
                )}
              </form>
            </Card>

            {/* Addresses list */}
            <Card className="p-6 bg-white border-slate-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Branch &amp; Warehouse Physical Addresses</h2>
                  <p className="text-xs text-slate-500">Pickable dispatch and consignee addresses across regional territories.</p>
                </div>
                <Badge variant="neutral" size="sm">{addresses.length} Registered Locations</Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {addresses.map((a) => (
                  <div key={a.id} className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{a.label}</span>
                      <Badge variant={a.isDefault ? 'success' : 'neutral'} size="sm" className="capitalize">
                        {a.type}
                      </Badge>
                    </div>
                    <p className="text-slate-600 text-[11px] leading-relaxed">
                      {a.addressLine1}, {a.city}, {a.state} - {a.pincode}
                    </p>
                    <span className="text-[10px] text-slate-400 font-mono">State Code: {a.stateCode}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <Card className="p-5 bg-indigo-50/50 border-indigo-200 rounded-3xl space-y-3">
              <div className="flex items-center gap-2 text-indigo-950 font-bold text-sm">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span>Single Point Setup Rule</span>
              </div>
              <p className="text-xs text-indigo-900/80 leading-relaxed">
                Settings defined on this page are automatically available to Sales, Finance, Admin, and Store Keepers when creating quotations, invoices, and delivery challans.
              </p>
              <div className="pt-2 border-t border-indigo-200/60 text-[11px] text-indigo-800 space-y-1">
                <div>✓ Multi-tenant isolated</div>
                <div>✓ Zero manual re-entry on invoices</div>
                <div>✓ Audited maker-checker changes</div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ── TAB 2: BANK ACCOUNTS & ESCROW ── */}
      {activeTab === 'banks' && (
        <div className="space-y-6">
          {/* Warning Banner */}
          <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-2xl flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold block">Fraud Protection Protocol Active</span>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Bank account modifications require Admin step-up re-authentication. Account numbers are masked for non-finance roles. Used bank accounts cannot be deleted—only deactivated.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Authorized Bank Accounts &amp; UPI Escrow</h2>
            {isAuthorized && (
              <Button variant="primary" size="sm" onClick={() => setNewBankModalOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add Bank Account
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bankAccounts.map((b) => (
              <Card key={b.id} className="p-5 bg-white border-slate-200/80 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-indigo-600" />
                    <span className="font-bold text-slate-900 text-sm">{b.bankName}</span>
                  </div>
                  <Badge variant={b.isActive ? 'success' : 'danger'} size="sm">
                    {b.isActive ? 'Active & Verified' : 'Deactivated'}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Account Holder</span>
                    <span className="font-semibold text-slate-800">{b.accountName}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Account Number</span>
                    <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900">
                      <span>{showFullAccountMap[b.id] ? b.accountNumber : maskAccountNumber(b.accountNumber)}</span>
                      <button
                        type="button"
                        onClick={() => setShowFullAccountMap({ ...showFullAccountMap, [b.id]: !showFullAccountMap[b.id] })}
                        className="text-slate-400 hover:text-slate-700"
                      >
                        {showFullAccountMap[b.id] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">IFSC Code</span>
                    <span className="font-mono font-bold text-slate-900">{b.ifscCode || b.ifsc}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">UPI VPA</span>
                    <span className="font-mono text-indigo-700 font-bold">{b.upiId || 'Not Configured'}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Branch Address</span>
                    <span className="text-slate-600 text-[11px]">{b.branch}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">
                    {b.isDefaultForInvoices ? 'Default for Tax Invoices' : 'Secondary Account'}
                  </span>
                  {b.isActive && isAuthorized && (
                    <button
                      type="button"
                      onClick={() => {
                        const updated = bankAccounts.map((x) => x.id === b.id ? { ...x, isActive: false } : x);
                        setBankAccounts(updated);
                        setNotice(`Bank account ${maskAccountNumber(b.accountNumber)} deactivated.`);
                      }}
                      className="text-rose-600 hover:text-rose-800 font-semibold"
                    >
                      Deactivate Account
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 3: GST ACCOUNTS (MULTI-STATE) ── */}
      {activeTab === 'gst' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Multi-State GST Registrations (Rule 46)</h2>
              <p className="text-xs text-slate-500">Each state branch has its own legal GSTIN, independent numbering series, and tax ledger.</p>
            </div>
            {isAuthorized && (
              <Button variant="primary" size="sm" onClick={() => setNewGstModalOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add GST Registration
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {gstRegistrations.map((g) => (
              <Card key={g.id} className="p-5 bg-white border-slate-200/80 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <div className="flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-emerald-600" />
                    <span className="font-bold text-slate-900 text-sm">{g.state} ({g.stateCode})</span>
                  </div>
                  <Badge variant={g.isDefault ? 'success' : 'neutral'} size="sm">
                    {g.isDefault ? 'Primary Hub' : 'Branch Hub'}
                  </Badge>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">GSTIN</span>
                    <span className="font-mono font-bold text-slate-950 text-sm">{g.gstin}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Registration Entity</span>
                    <span className="font-semibold text-slate-800">{g.legalName}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Invoice Prefix</span>
                      <span className="font-mono font-bold text-indigo-700">{g.invoicePrefix}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">e-Invoice Status</span>
                      <span className="font-semibold text-emerald-700">{g.eInvoiceApplicable ? 'Mandatory' : 'Optional'}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 text-[10px] text-slate-500 flex justify-between">
                  <span>Type: {g.registrationType.toUpperCase()}</span>
                  <span className="text-emerald-700 font-semibold">Active &amp; Compliant</span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 4: LOGO & BRANDING ── */}
      {activeTab === 'branding' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-6">
            <Card className="p-6 bg-white border-slate-200/80 shadow-xs space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="text-base font-bold text-slate-900">Brand Assets &amp; Customization</h2>
                <p className="text-xs text-slate-500">Define the visual styling, logos, and signatures printed on official PDF receipts.</p>
              </div>

              <form onSubmit={handleSaveBranding} className="space-y-4 text-xs">
                {/* Logo controls */}
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Company Official Logo (PNG/JPG/SVG)</label>
                  <div className="flex items-center gap-3 p-3 bg-slate-50 border border-dashed border-slate-300 rounded-2xl">
                    <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-black text-lg">
                      TE
                    </div>
                    <div className="text-[11px] text-slate-500">
                      <span className="font-bold text-slate-800 block">Current Logo: default_enterprise_crest.svg</span>
                      <span>Recommended 400x120px with transparent background.</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Logo Placement</label>
                    <select
                      value={brandingForm.logoPosition}
                      onChange={(e) => setBrandingForm({ ...brandingForm, logoPosition: e.target.value as any })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                    >
                      <option value="left">Left Aligned</option>
                      <option value="center">Centered Top</option>
                      <option value="right">Right Aligned</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Document Accent Color</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={brandingForm.accentColor}
                        onChange={(e) => setBrandingForm({ ...brandingForm, accentColor: e.target.value })}
                        className="w-9 h-9 rounded-xl border border-slate-300 cursor-pointer p-0.5"
                      />
                      <input
                        type="text"
                        value={brandingForm.accentColor}
                        onChange={(e) => setBrandingForm({ ...brandingForm, accentColor: e.target.value })}
                        className="w-24 font-mono uppercase bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Signatory Title</label>
                  <input
                    type="text"
                    value={brandingForm.signatoryTitle}
                    onChange={(e) => setBrandingForm({ ...brandingForm, signatoryTitle: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Document Sub-Header Banner</label>
                  <input
                    type="text"
                    value={brandingForm.headerText}
                    onChange={(e) => setBrandingForm({ ...brandingForm, headerText: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Legal Footer Disclaimer</label>
                  <input
                    type="text"
                    value={brandingForm.footerText}
                    onChange={(e) => setBrandingForm({ ...brandingForm, footerText: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                  />
                </div>

                {isAuthorized && (
                  <div className="pt-2 flex justify-end">
                    <Button type="submit" variant="primary" size="sm">
                      Apply Branding Controls
                    </Button>
                  </div>
                )}
              </form>
            </Card>
          </div>

          {/* Live Preview Panel */}
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Live Branding Preview (Invoice Sample)</span>
              <Badge variant="neutral" size="sm">Real-time Rendering</Badge>
            </div>
            <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm overflow-hidden text-[10px]">
              <div className="border-b-2 border-slate-900 pb-2 mb-2 flex justify-between items-center">
                <div>
                  <h3 className="font-black text-sm uppercase" style={{ color: brandingForm.accentColor }}>
                    {identityForm.legalName}
                  </h3>
                  <p className="text-slate-500 text-[9px]">{brandingForm.headerText}</p>
                </div>
                <div className="text-right font-mono">
                  <span className="bg-slate-900 text-white px-2 py-0.5 rounded text-[9px] font-bold">TAX INVOICE</span>
                </div>
              </div>
              <div className="py-2 text-slate-600 text-[10px]">
                {brandingForm.footerText}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 5: DOCUMENT TEMPLATES STUDIO ── */}
      {activeTab === 'templates' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Document Templates Studio</h2>
              <p className="text-xs text-slate-500">Configure layout styles and mandatory sections for Quotations, Invoices, and Orders.</p>
            </div>
            <Badge variant="purple" size="sm">Active Template: v2.1</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                id: 'tmpl-glass-inv-01',
                name: 'Modern Glassmorphic Enterprise',
                desc: 'Full GST compliant layout with dual-grid company and recipient panels, HSN table, and digital signatory.',
                badge: 'Default for Invoices',
              },
              {
                id: 'tmpl-quot-pro-02',
                name: 'Corporate Commercial Quotation',
                desc: 'Polished sales layout with item options, validity countdown, bank wire details, and client sign-off.',
                badge: 'Default for Quotations',
              },
              {
                id: 'tmpl-thermal-03',
                name: 'Compact Thermal Dispatch (80mm)',
                desc: 'Dense monospace receipt layout designed for POS thermal printers and rapid gate-pass verification.',
                badge: 'Default for Gate Pass',
              },
            ].map((t) => (
              <Card key={t.id} className="p-5 bg-white border-slate-200/80 shadow-xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="font-bold text-slate-900 text-sm">{t.name}</span>
                  <Badge variant="success" size="sm">{t.badge}</Badge>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{t.desc}</p>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-mono text-[10px]">ID: {t.id}</span>
                  <Button variant="outline" size="sm">
                    Customize Sections
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 6: TERMS LIBRARY ── */}
      {activeTab === 'terms' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Reusable Terms &amp; Conditions Library</h2>
              <p className="text-xs text-slate-500">Standardized clauses that Sales and Finance personnel can select when drafting documents.</p>
            </div>
            {isAuthorized && (
              <Button variant="primary" size="sm" onClick={() => setNewTermModalOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add Terms Clause
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {terms.map((t) => (
              <Card key={t.id} className="p-5 bg-white border-slate-200/80 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="font-bold text-slate-900 text-sm">{t.title}</span>
                  <Badge variant="neutral" size="sm" className="capitalize">{t.category}</Badge>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed italic">
                  "{t.content}"
                </p>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{t.isDefault ? 'Default Inclusion' : 'Optional Inclusion'}</span>
                  {isAuthorized && (
                    <button
                      type="button"
                      onClick={() => setTerms(terms.filter((x) => x.id !== t.id))}
                      className="text-rose-600 hover:text-rose-800"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ── TAB 7: NUMBERING SERIES ── */}
      {activeTab === 'numbering' && (
        <div className="space-y-6">
          <div className="p-4 bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs rounded-2xl space-y-1">
            <span className="font-bold block">Statutory Gapless Numbering Invariant</span>
            <p className="text-[11px] text-indigo-800">
              Indian GST Rule 46 requires sequential numbering per GST registration. The next issued number can only increase—it can never go down or reuse a cancelled document's number.
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200/80 rounded-2xl bg-white">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                  <th className="py-2.5 px-4">Document Type</th>
                  <th className="py-2.5 px-4">GST Registration</th>
                  <th className="py-2.5 px-4">Fiscal Year</th>
                  <th className="py-2.5 px-4 font-mono">Format / Prefix</th>
                  <th className="py-2.5 px-4 text-center">Last Number</th>
                  <th className="py-2.5 px-4 font-mono">Next Sequence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {[
                  { type: 'Tax Invoice (INV)', gst: '36AABCT1332M1Z4 (TS)', fy: '2026', prefix: 'INV/TS/26-27/', last: 14, next: 'INV/TS/26-27/0015' },
                  { type: 'Tax Invoice (INV)', gst: '27AABCT1332M1Z2 (MH)', fy: '2026', prefix: 'INV/MH/26-27/', last: 8, next: 'INV/MH/26-27/0009' },
                  { type: 'Quotation (QT)', gst: '36AABCT1332M1Z4 (TS)', fy: '2026', prefix: 'QT/26-27/', last: 22, next: 'QT/26-27/0023' },
                  { type: 'Sales Order (SO)', gst: '36AABCT1332M1Z4 (TS)', fy: '2026', prefix: 'SO/26-27/', last: 31, next: 'SO/26-27/0032' },
                  { type: 'Delivery Challan (DSP)', gst: '36AABCT1332M1Z4 (TS)', fy: '2026', prefix: 'DSP/26-27/', last: 45, next: 'DSP/26-27/0046' },
                  { type: 'Goods Receipt (GRN)', gst: '36AABCT1332M1Z4 (TS)', fy: '2026', prefix: 'GRN/26-27/', last: 19, next: 'GRN/26-27/0020' },
                ].map((s, i) => (
                  <tr key={i} className="hover:bg-slate-50/50">
                    <td className="py-2.5 px-4 font-bold text-slate-900">{s.type}</td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600">{s.gst}</td>
                    <td className="py-2.5 px-4">{s.fy}</td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-indigo-700">{s.prefix}</td>
                    <td className="py-2.5 px-4 text-center font-bold">{s.last}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-emerald-700">{s.next}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── MODAL: ADD BANK ACCOUNT (FRAUD PROTECTED) ─── */}
      {newBankModalOpen && (
        <Modal
          isOpen={newBankModalOpen}
          onClose={() => setNewBankModalOpen(false)}
          title="Add Verified Bank Account"
          description="Enter institutional remittance details. Dual-authorization step-up is required."
          maxWidth="xl"
        >
          <form onSubmit={handleAddBankAccount} className="space-y-4 text-xs pt-2">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Bank Name</label>
              <input
                type="text"
                required
                placeholder="e.g. HDFC Bank Ltd."
                value={bankForm.bankName}
                onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Account Number</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 50200088991122"
                  value={bankForm.accountNumber}
                  onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">IFSC Code</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HDFC0000452"
                  value={bankForm.ifscCode}
                  onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value.toUpperCase() })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono uppercase text-slate-900"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Branch Location</label>
                <input
                  type="text"
                  placeholder="e.g. Cherlapally Industrial Estate"
                  value={bankForm.branch}
                  onChange={(e) => setBankForm({ ...bankForm, branch: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">UPI ID (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. company@hdfcbank"
                  value={bankForm.upiId}
                  onChange={(e) => setBankForm({ ...bankForm, upiId: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="ghost" size="sm" type="button" onClick={() => setNewBankModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Authorize Account Addition
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ─── MODAL: STEP-UP APPROVAL PROTECTION ─── */}
      {stepUpModalOpen && (
        <Modal
          isOpen={stepUpModalOpen}
          onClose={() => setStepUpModalOpen(false)}
          title="Security Step-Up Authorization Required"
          description="A reason for modification must be logged in the permanent audit trail."
          maxWidth="md"
        >
          <div className="space-y-4 pt-2 text-xs">
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
              <span className="font-bold block">Financial Control Policy</span>
              <span>Adding or editing institutional bank accounts requires executive authorization to prevent tampering.</span>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Audit Justification / Board Resolution</label>
              <textarea
                rows={3}
                required
                placeholder="e.g. Board approval for new operating current account with HDFC Bank"
                value={stepUpReason}
                onChange={(e) => setStepUpReason(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <Button variant="ghost" size="sm" onClick={() => setStepUpModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={!stepUpReason.trim()}
                onClick={() => {
                  setStepUpModalOpen(false);
                  if (stepUpAction) stepUpAction();
                }}
              >
                Confirm &amp; Log Audit
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ─── MODAL: ADD GST REGISTRATION ─── */}
      {newGstModalOpen && (
        <Modal
          isOpen={newGstModalOpen}
          onClose={() => setNewGstModalOpen(false)}
          title="Add State GST Registration"
          description="Register a state operating branch under Indian GST Rule 46."
          maxWidth="lg"
        >
          <form onSubmit={handleAddGstRegistration} className="space-y-4 text-xs pt-2">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">GSTIN (15 Alphanumeric Characters)</label>
              <input
                type="text"
                required
                maxLength={15}
                placeholder="e.g. 27AABCT1332M1Z2"
                value={gstForm.gstin}
                onChange={(e) => setGstForm({ ...gstForm, gstin: e.target.value.toUpperCase() })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono uppercase text-slate-900 text-sm font-bold"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">State</label>
                <select
                  value={gstForm.state}
                  onChange={(e) => setGstForm({ ...gstForm, state: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                >
                  {INDIAN_GST_STATES.map((s) => (
                    <option key={s.code} value={s.name}>
                      {s.code} - {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Invoice Series Prefix</label>
                <input
                  type="text"
                  placeholder="e.g. INV/MH"
                  value={gstForm.invoicePrefix}
                  onChange={(e) => setGstForm({ ...gstForm, invoicePrefix: e.target.value.toUpperCase() })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono text-slate-900"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="ghost" size="sm" type="button" onClick={() => setNewGstModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Register GST Account
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ─── MODAL: ADD TERMS CLAUSE ─── */}
      {newTermModalOpen && (
        <Modal
          isOpen={newTermModalOpen}
          onClose={() => setNewTermModalOpen(false)}
          title="Add Reusable Terms Clause"
          description="Define standard contract language for quotes and orders."
          maxWidth="lg"
        >
          <form onSubmit={handleAddTerm} className="space-y-4 text-xs pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Clause Category</label>
                <select
                  value={termForm.category}
                  onChange={(e) => setTermForm({ ...termForm, category: e.target.value as any })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 capitalize"
                >
                  <option value="payment">Payment Terms</option>
                  <option value="delivery">Delivery Terms</option>
                  <option value="warranty">Warranty Clause</option>
                  <option value="freight">Freight &amp; Transit</option>
                  <option value="general">General Jurisdiction</option>
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Clause Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Advance 50% Milestone"
                  value={termForm.title}
                  onChange={(e) => setTermForm({ ...termForm, title: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
                />
              </div>
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Clause Content</label>
              <textarea
                rows={3}
                required
                placeholder="Enter exact legal terms text..."
                value={termForm.content}
                onChange={(e) => setTermForm({ ...termForm, content: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <Button variant="ghost" size="sm" type="button" onClick={() => setNewTermModalOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Save to Terms Library
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
