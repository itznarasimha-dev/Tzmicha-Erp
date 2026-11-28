import React from 'react';
import { formatINR, numberToIndianWords } from '../../services/formatters';

export type DocumentPrintType =
  | 'QT'   // Quotation
  | 'SO'   // Sales Order
  | 'INV'  // Tax Invoice
  | 'DSP'  // Delivery Challan / Dispatch Note
  | 'GRN'  // Goods Receipt Note
  | 'PO'   // Purchase Order
  | 'GP'   // Return Gate Pass / Outward Movement
  | 'CRN'  // Credit Note
  | 'DBN'  // Debit Note
  | 'PAY'  // Payment Receipt
  | 'SR';  // Field Service Report

export interface PrintableDocumentParty {
  name: string;
  code?: string;
  gstin?: string;
  pan?: string;
  address?: string;
  city?: string;
  state?: string;
  stateCode?: string;
  pincode?: string;
  phone?: string;
  email?: string;
}

export interface PrintableDocumentItem {
  id: string | number;
  itemCode?: string;
  description: string;
  hsnCode?: string;
  batchNumber?: string;
  expiryDate?: string;
  quantity: number;
  unit: string;
  rate: number;
  discountPercent?: number;
  discountAmount?: number;
  taxRatePercent?: number;
  taxAmount?: number;
  amount: number;
}

export interface PrintableDocumentHsnSummary {
  hsnCode: string;
  taxableValue: number;
  cgstRate?: number;
  cgstAmount?: number;
  sgstRate?: number;
  sgstAmount?: number;
  igstRate?: number;
  igstAmount?: number;
  totalTax: number;
}

export interface UniversalPrintableDocumentProps {
  docType: DocumentPrintType;
  documentNumber: string;
  documentDate: string;
  dueDate?: string;
  referenceNumber?: string;
  eWayBillNumber?: string;
  vehicleNumber?: string;
  transportMode?: string;
  gatePassType?: 'Returnable' | 'Non-Returnable';
  copyType?: 'ORIGINAL FOR RECIPIENT' | 'DUPLICATE FOR TRANSPORTER' | 'TRIPLICATE FOR SUPPLIER' | 'OFFICE COPY';
  company?: {
    legalName?: string;
    tradeName?: string;
    gstin?: string;
    pan?: string;
    cin?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    state?: string;
    stateCode?: string;
    pincode?: string;
    phone?: string;
    email?: string;
    website?: string;
    logoUrl?: string;
  };
  party: PrintableDocumentParty;
  consignee?: PrintableDocumentParty;
  items: PrintableDocumentItem[];
  hsnSummary?: PrintableDocumentHsnSummary[];
  subtotal: number;
  totalDiscount?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  totalTax?: number;
  roundOff?: number;
  grandTotal: number;
  paidAmount?: number;
  balanceDue?: number;
  amountInWords?: string;
  bankDetails?: {
    bankName: string;
    accountNumber: string;
    accountName?: string;
    ifscCode: string;
    branch?: string;
    upiId?: string;
  };
  termsAndConditions?: string[];
  serviceDetails?: {
    engineerName?: string;
    equipmentModel?: string;
    serialNumber?: string;
    issueReported?: string;
    actionTaken?: string;
    status?: string;
    workHours?: number;
  };
  gatePassDetails?: {
    carrierName?: string;
    driverName?: string;
    driverPhone?: string;
    purpose?: string;
    securityOfficerName?: string;
  };
  preparedBy?: string;
  verifiedBy?: string;
  authorizedSignatory?: string;
  isCompactThermal?: boolean;
}

const DOC_TYPE_TITLES: Record<DocumentPrintType, { title: string; subtitle: string; code: string }> = {
  QT: { title: 'FORMAL SALES QUOTATION', subtitle: 'Pro-forma Commercial Offer', code: 'QT' },
  SO: { title: 'SALES ORDER ACKNOWLEDGEMENT', subtitle: 'Confirmed Commercial Booking', code: 'SO' },
  INV: { title: 'TAX INVOICE', subtitle: 'Issued Under Section 31 of CGST Act, 2017', code: 'INV' },
  DSP: { title: 'DELIVERY CHALLAN & DISPATCH NOTE', subtitle: 'Issued Under Rule 55 of CGST Rules, 2017', code: 'DSP' },
  GRN: { title: 'GOODS RECEIPT NOTE (GRN)', subtitle: 'Depot Inward Inspection & Verification Register', code: 'GRN' },
  PO: { title: 'COMMERCIAL PURCHASE ORDER', subtitle: 'Official Procurement Contract', code: 'PO' },
  GP: { title: 'MATERIALS GATE PASS', subtitle: 'Security Checkpoint Authorized Goods Movement', code: 'GP' },
  CRN: { title: 'TAX CREDIT NOTE', subtitle: 'Issued Under Section 34(1) of CGST Act, 2017', code: 'CRN' },
  DBN: { title: 'TAX DEBIT NOTE', subtitle: 'Issued Under Section 34(3) of CGST Act, 2017', code: 'DBN' },
  PAY: { title: 'OFFICIAL PAYMENT RECEIPT', subtitle: 'Monetary Settlement Acknowledgment', code: 'PAY' },
  SR: { title: 'FIELD SERVICE REPORT & JOB CARD', subtitle: 'On-Site Technical Execution & Customer Sign-off', code: 'SR' },
};

const DEFAULT_TERMS: Record<DocumentPrintType, string[]> = {
  INV: [
    '1. Goods once sold will not be taken back or exchanged without prior written RMA authorization.',
    '2. Interest @ 18% per annum will be charged on all delayed payments exceeding the agreed credit period.',
    '3. Any disputes arising out of this invoice are strictly subject to local jurisdictional courts only.',
    '4. Title of goods remains with the seller until full payment is realized by our bank.',
  ],
  QT: [
    '1. Prices quoted are valid for 30 calendar days from the date of quotation issuance.',
    '2. Taxes, freight, and transit insurance are charged extra as applicable at actual time of dispatch.',
    '3. Standard delivery lead time is 7-10 business days from the receipt of confirmed purchase order.',
  ],
  SO: [
    '1. Order is subject to manufacturing schedule and raw material availability.',
    '2. Payment terms as agreed upon in the credit agreement.',
  ],
  DSP: [
    '1. Goods dispatched are in sound condition and properly packaged.',
    '2. Consignee must inspect and endorse both copies of the delivery challan upon receipt.',
  ],
  GRN: [
    '1. Verification is provisional subject to quality control testing and weight check.',
  ],
  PO: [
    '1. Material must strictly comply with agreed chemical and physical specifications.',
    '2. Certificate of Analysis (CoA) and MSDS must accompany each shipment batch.',
  ],
  GP: [
    '1. Security must verify physical quantities against the items listed before allowing vehicle exit.',
    '2. For returnable gate passes, materials must be returned within the authorized duration.',
  ],
  CRN: [
    '1. Credit note issued towards sales returns / rate difference as mutually agreed.',
  ],
  DBN: [
    '1. Debit note issued towards supplementary charges / price escalation.',
  ],
  PAY: [
    '1. Receipts issued against cheques/drafts/NEFT are subject to realization.',
  ],
  SR: [
    '1. All repairs and services carried out as per standard operational engineering protocol.',
    '2. Replaced defective parts returned to depot or handed to client as per agreement.',
  ],
};

export const UniversalPrintableDocument: React.FC<UniversalPrintableDocumentProps> = ({
  docType,
  documentNumber,
  documentDate,
  dueDate,
  referenceNumber,
  eWayBillNumber,
  vehicleNumber,
  transportMode = 'Road (Surface Transport)',
  gatePassType = 'Non-Returnable',
  copyType = 'ORIGINAL FOR RECIPIENT',
  company = {
    legalName: 'Tzmicha Enterprise Pvt. Ltd.',
    tradeName: 'ApexFlow Industrial Solutions',
    gstin: '36AABCT1332M1Z4',
    pan: 'AABCT1332M',
    cin: 'U24290TG2022PTC160000',
    addressLine1: 'Plot No. 42/A, Industrial Development Area, Phase II',
    addressLine2: 'Cherlapally, Medchal-Malkajgiri',
    city: 'Hyderabad',
    state: 'Telangana',
    stateCode: '36',
    pincode: '500051',
    phone: '+91 40 2712 4499',
    email: 'billing@apexflow-erp.com',
    website: 'https://apexflow-erp.com',
  },
  party,
  consignee,
  items = [],
  hsnSummary,
  subtotal,
  totalDiscount = 0,
  cgstAmount = 0,
  sgstAmount = 0,
  igstAmount = 0,
  totalTax = 0,
  roundOff = 0,
  grandTotal,
  paidAmount = 0,
  balanceDue = 0,
  amountInWords,
  bankDetails = {
    bankName: 'HDFC Bank Ltd.',
    accountName: 'Tzmicha Enterprise Pvt. Ltd.',
    accountNumber: '50200088991122',
    ifscCode: 'HDFC0000452',
    branch: 'Cherlapally Industrial Estate Branch, Hyderabad',
    upiId: 'tzmicha@hdfcbank',
  },
  termsAndConditions,
  serviceDetails,
  gatePassDetails,
  preparedBy = 'Staff Admin',
  verifiedBy = 'Operations Controller',
  authorizedSignatory = 'Authorized Officer',
  isCompactThermal = false,
}) => {
  const docMeta = DOC_TYPE_TITLES[docType] || { title: 'COMMERCIAL DOCUMENT', subtitle: 'Standard Operating Record', code: docType };
  const effectiveTerms = termsAndConditions && termsAndConditions.length > 0 ? termsAndConditions : (DEFAULT_TERMS[docType] || []);
  const words = amountInWords || numberToIndianWords(grandTotal);

  // Derived HSN summary if not explicitly provided
  const computedHsnSummary: PrintableDocumentHsnSummary[] = React.useMemo(() => {
    if (hsnSummary && hsnSummary.length > 0) return hsnSummary;
    const map: Record<string, PrintableDocumentHsnSummary> = {};
    items.forEach((item) => {
      const code = item.hsnCode || '38140000';
      if (!map[code]) {
        map[code] = {
          hsnCode: code,
          taxableValue: 0,
          cgstRate: igstAmount > 0 ? 0 : (item.taxRatePercent ? item.taxRatePercent / 2 : 9),
          cgstAmount: 0,
          sgstRate: igstAmount > 0 ? 0 : (item.taxRatePercent ? item.taxRatePercent / 2 : 9),
          sgstAmount: 0,
          igstRate: igstAmount > 0 ? (item.taxRatePercent || 18) : 0,
          igstAmount: 0,
          totalTax: 0,
        };
      }
      const itemTaxable = (item.quantity * item.rate) - (item.discountAmount || 0);
      map[code].taxableValue += itemTaxable;
      const tax = item.taxAmount || (itemTaxable * (item.taxRatePercent || 18)) / 100;
      map[code].totalTax += tax;
      if (igstAmount > 0) {
        map[code].igstAmount = (map[code].igstAmount || 0) + tax;
      } else {
        map[code].cgstAmount = (map[code].cgstAmount || 0) + (tax / 2);
        map[code].sgstAmount = (map[code].sgstAmount || 0) + (tax / 2);
      }
    });
    return Object.values(map);
  }, [items, hsnSummary, igstAmount]);

  // ─── 1. COMPACT THERMAL / 80MM RECEIPT VIEW ───
  if (isCompactThermal) {
    return (
      <div className="printable-document font-mono text-[11px] leading-tight text-black bg-white p-3 max-w-[80mm] mx-auto border border-dashed border-slate-300 print:border-none print:p-0">
        <div className="text-center pb-2 border-b border-black">
          <h2 className="text-xs font-black uppercase tracking-wider">{company.legalName}</h2>
          {company.tradeName && <p className="text-[10px] font-bold">{company.tradeName}</p>}
          <p className="text-[10px]">{company.addressLine1}, {company.city} - {company.pincode}</p>
          <p className="text-[10px]">GSTIN: {company.gstin}</p>
          <p className="text-[10px]">Ph: {company.phone}</p>
        </div>

        <div className="py-2 border-b border-black text-center">
          <span className="font-bold text-xs uppercase block">{docMeta.title}</span>
          <span className="text-[10px] font-semibold">{copyType}</span>
        </div>

        <div className="py-2 border-b border-dashed border-black space-y-0.5">
          <div className="flex justify-between">
            <span>Doc No:</span>
            <span className="font-bold">{documentNumber}</span>
          </div>
          <div className="flex justify-between">
            <span>Date:</span>
            <span>{documentDate}</span>
          </div>
          {referenceNumber && (
            <div className="flex justify-between">
              <span>Ref No:</span>
              <span>{referenceNumber}</span>
            </div>
          )}
          <div className="pt-1">
            <span className="font-bold block">Party:</span>
            <span className="block truncate">{party.name}</span>
            {party.gstin && <span className="block text-[10px]">GSTIN: {party.gstin}</span>}
          </div>
        </div>

        {/* Compact Items List */}
        <div className="py-2 border-b border-black">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-black text-[10px]">
                <th className="pb-1">Item</th>
                <th className="pb-1 text-center">Qty</th>
                <th className="pb-1 text-right">Rate</th>
                <th className="pb-1 text-right">Amt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dotted divide-slate-300">
              {items.map((it, idx) => (
                <tr key={it.id || idx}>
                  <td className="py-1 pr-1">
                    <span className="font-bold block truncate max-w-[36mm]">{it.description}</span>
                    <span className="text-[9px] text-slate-600 block">{it.hsnCode ? `HSN:${it.hsnCode}` : ''} {it.batchNumber ? `B:${it.batchNumber}` : ''}</span>
                  </td>
                  <td className="py-1 text-center font-bold align-top">{it.quantity}</td>
                  <td className="py-1 text-right align-top">{formatINR(it.rate, false)}</td>
                  <td className="py-1 text-right font-bold align-top">{formatINR(it.amount, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Compact Monetary Totals */}
        <div className="py-2 border-b border-black space-y-1">
          <div className="flex justify-between">
            <span>Subtotal:</span>
            <span>{formatINR(subtotal)}</span>
          </div>
          {totalDiscount > 0 && (
            <div className="flex justify-between">
              <span>Discount:</span>
              <span>-{formatINR(totalDiscount)}</span>
            </div>
          )}
          {igstAmount > 0 ? (
            <div className="flex justify-between">
              <span>IGST:</span>
              <span>{formatINR(igstAmount)}</span>
            </div>
          ) : (
            <>
              {cgstAmount > 0 && (
                <div className="flex justify-between">
                  <span>CGST:</span>
                  <span>{formatINR(cgstAmount)}</span>
                </div>
              )}
              {sgstAmount > 0 && (
                <div className="flex justify-between">
                  <span>SGST:</span>
                  <span>{formatINR(sgstAmount)}</span>
                </div>
              )}
            </>
          )}
          {roundOff !== 0 && (
            <div className="flex justify-between">
              <span>Round Off:</span>
              <span>{formatINR(roundOff)}</span>
            </div>
          )}
          <div className="flex justify-between text-xs font-black border-t border-black pt-1">
            <span>TOTAL:</span>
            <span>{formatINR(grandTotal)}</span>
          </div>
          {paidAmount > 0 && (
            <div className="flex justify-between font-bold">
              <span>Paid:</span>
              <span>{formatINR(paidAmount)}</span>
            </div>
          )}
          {balanceDue > 0 && (
            <div className="flex justify-between font-bold">
              <span>Balance Due:</span>
              <span>{formatINR(balanceDue)}</span>
            </div>
          )}
        </div>

        {/* Compact Footer & Barcode/QR Placeholder */}
        <div className="pt-2 text-center text-[9px] space-y-1">
          <p className="italic">Thank you for your business!</p>
          <div className="border border-black p-1 text-center font-mono font-bold tracking-widest text-[10px]">
            *{documentNumber}*
          </div>
          <p className="text-[8px] text-slate-500">Computer generated receipt. No physical signature required.</p>
        </div>
      </div>
    );
  }

  // ─── 2. STANDARD FORMAL A4 / ENTERPRISE TAX INVOICE FORMAT ───
  return (
    <div className="printable-document font-sans text-slate-800 bg-white p-6 max-w-[210mm] mx-auto border border-slate-300 shadow-sm print:border-none print:shadow-none print:p-0 print:max-w-none text-xs leading-normal">
      {/* ── Top Copy Banner ── */}
      <div className="flex justify-between items-center border-b border-slate-400 pb-1.5 mb-3 text-[10px]">
        <div className="flex items-center gap-2">
          <span className="font-bold uppercase tracking-wider text-slate-600">GST Registration State Code: {company.stateCode || '36'}</span>
        </div>
        <div className="font-black tracking-wider text-slate-900 border border-slate-900 px-2 py-0.5 rounded-sm uppercase text-[9px] bg-slate-50">
          {copyType}
        </div>
      </div>

      {/* ── Enterprise Header (Grid) ── */}
      <div className="grid grid-cols-12 gap-4 pb-4 border-b-2 border-slate-900">
        {/* Left: Organization Details with optional Logo */}
        <div className="col-span-7 space-y-1">
          <div className="flex items-start gap-3.5">
            {company.logoUrl && (
              <div className="shrink-0 p-1 bg-white border border-slate-200 rounded-lg shadow-xs">
                <img
                  src={company.logoUrl}
                  alt={company.legalName || 'Company Logo'}
                  className="max-h-14 max-w-[130px] object-contain"
                />
              </div>
            )}
            <div className="space-y-0.5">
              <h1 className="text-lg font-black text-slate-950 uppercase tracking-tight">{company.legalName}</h1>
              {company.tradeName && (
                <h2 className="text-xs font-bold text-indigo-900 uppercase tracking-wide">{company.tradeName}</h2>
              )}
            </div>
          </div>
          <p className="text-slate-600 text-[11px] leading-relaxed pt-0.5">
            {company.addressLine1}{company.addressLine2 ? `, ${company.addressLine2}` : ''}<br />
            {company.city}, {company.state} - {company.pincode}, India
          </p>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[10px] text-slate-700 pt-1">
            <div><span className="font-bold text-slate-900">GSTIN:</span> <span className="font-mono font-bold">{company.gstin}</span></div>
            <div><span className="font-bold text-slate-900">PAN:</span> <span className="font-mono">{company.pan}</span></div>
            {company.cin && <div><span className="font-bold text-slate-900">CIN:</span> <span className="font-mono">{company.cin}</span></div>}
            <div><span className="font-bold text-slate-900">Email:</span> {company.email}</div>
            <div><span className="font-bold text-slate-900">Phone:</span> {company.phone}</div>
          </div>
        </div>

        {/* Right: Document Title & Metadata Box */}
        <div className="col-span-5 flex flex-col justify-between border-l border-slate-300 pl-4 space-y-2">
          <div className="text-right">
            <span className="inline-block bg-slate-900 text-white font-black text-sm px-3 py-1 uppercase tracking-wider rounded-xs">
              {docMeta.title}
            </span>
            <p className="text-[9px] text-slate-500 mt-0.5">{docMeta.subtitle}</p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded p-2 text-[10px] space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500 font-bold uppercase">Doc No:</span>
              <span className="font-mono font-black text-slate-950 text-xs">{documentNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-bold uppercase">Date:</span>
              <span className="font-semibold">{documentDate}</span>
            </div>
            {dueDate && (
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold uppercase">Due Date:</span>
                <span className="font-semibold text-rose-700">{dueDate}</span>
              </div>
            )}
            {referenceNumber && (
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold uppercase">Order/PO Ref:</span>
                <span className="font-mono font-semibold">{referenceNumber}</span>
              </div>
            )}
            {eWayBillNumber && (
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold uppercase">E-Way Bill:</span>
                <span className="font-mono font-bold">{eWayBillNumber}</span>
              </div>
            )}
            {vehicleNumber && (
              <div className="flex justify-between">
                <span className="text-slate-500 font-bold uppercase">Vehicle / LR:</span>
                <span className="font-mono font-bold">{vehicleNumber}</span>
              </div>
            )}
            {docType === 'GP' && (
              <div className="flex justify-between border-t border-slate-200 pt-1 text-slate-900 font-bold">
                <span>Gate Pass Type:</span>
                <span className="text-indigo-800 uppercase">{gatePassType}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Bill To & Ship To / Consignee Blocks ── */}
      <div className="grid grid-cols-2 gap-4 py-3 border-b border-slate-300">
        {/* Bill To */}
        <div className="space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block border-b border-slate-200 pb-0.5">
            Billed To / Recipient Details:
          </span>
          <h3 className="font-black text-slate-900 text-xs">{party.name}</h3>
          <p className="text-slate-600 text-[11px] leading-relaxed">
            {party.address || 'Standard Registered Business Address'}<br />
            {party.city ? `${party.city}, ` : ''}{party.state ? `${party.state} ` : ''}{party.pincode ? `- ${party.pincode}` : ''}
          </p>
          <div className="text-[10px] space-y-0.5 pt-0.5 text-slate-700">
            {party.gstin && (
              <div><span className="font-bold text-slate-900">GSTIN:</span> <span className="font-mono font-bold">{party.gstin}</span></div>
            )}
            {party.pan && (
              <div><span className="font-bold text-slate-900">PAN:</span> <span className="font-mono">{party.pan}</span></div>
            )}
            {party.state && (
              <div><span className="font-bold text-slate-900">State / Code:</span> {party.state} {party.stateCode ? `(${party.stateCode})` : ''}</div>
            )}
            {party.phone && (
              <div><span className="font-bold text-slate-900">Phone:</span> {party.phone}</div>
            )}
          </div>
        </div>

        {/* Ship To / Delivery Destination */}
        <div className="space-y-1 border-l border-slate-200 pl-4">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 block border-b border-slate-200 pb-0.5">
            Shipped To / Consignee Address:
          </span>
          {consignee ? (
            <>
              <h3 className="font-black text-slate-900 text-xs">{consignee.name}</h3>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                {consignee.address}<br />
                {consignee.city ? `${consignee.city}, ` : ''}{consignee.state ? `${consignee.state} ` : ''}{consignee.pincode ? `- ${consignee.pincode}` : ''}
              </p>
              {consignee.gstin && (
                <div className="text-[10px] pt-0.5"><span className="font-bold text-slate-900">Consignee GSTIN:</span> <span className="font-mono">{consignee.gstin}</span></div>
              )}
            </>
          ) : (
            <>
              <p className="text-slate-500 italic text-[11px] pt-1">Same as Billed To Address</p>
              <div className="text-[10px] text-slate-700 pt-1 space-y-0.5">
                <div><span className="font-bold">Place of Supply:</span> {party.state || company.state}</div>
                <div><span className="font-bold">Transport Mode:</span> {transportMode}</div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Line Items Table ── */}
      <div className="py-3">
        <table className="w-full text-left border-collapse border border-slate-300 text-xs">
          <thead>
            <tr className="bg-slate-100 text-slate-900 border-b border-slate-300 font-bold text-[10px] uppercase">
              <th className="p-2 border-r border-slate-300 w-8 text-center">#</th>
              <th className="p-2 border-r border-slate-300">Item Description</th>
              <th className="p-2 border-r border-slate-300 text-center w-20">HSN/SAC</th>
              <th className="p-2 border-r border-slate-300 text-center w-16">Qty</th>
              <th className="p-2 border-r border-slate-300 text-right w-20">Rate</th>
              {totalDiscount > 0 && <th className="p-2 border-r border-slate-300 text-right w-16">Disc %</th>}
              <th className="p-2 border-r border-slate-300 text-right w-20">Taxable</th>
              <th className="p-2 border-r border-slate-300 text-center w-16">GST %</th>
              <th className="p-2 text-right w-24">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((it, idx) => {
              const itemTaxable = (it.quantity * it.rate) - (it.discountAmount || 0);
              return (
                <tr key={it.id || idx} className="hover:bg-slate-50/50">
                  <td className="p-2 border-r border-slate-200 text-center font-mono text-[10px]">{idx + 1}</td>
                  <td className="p-2 border-r border-slate-200">
                    <span className="font-bold text-slate-900 block">{it.description}</span>
                    <div className="flex flex-wrap gap-x-2 text-[10px] text-slate-500 font-mono">
                      {it.itemCode && <span>SKU: {it.itemCode}</span>}
                      {it.batchNumber && <span>Batch: {it.batchNumber}</span>}
                      {it.expiryDate && <span>Exp: {it.expiryDate}</span>}
                    </div>
                  </td>
                  <td className="p-2 border-r border-slate-200 text-center font-mono text-[10px]">{it.hsnCode || '38140000'}</td>
                  <td className="p-2 border-r border-slate-200 text-center font-bold">
                    {it.quantity} <span className="text-[10px] font-normal text-slate-500">{it.unit}</span>
                  </td>
                  <td className="p-2 border-r border-slate-200 text-right font-mono">{formatINR(it.rate, false)}</td>
                  {totalDiscount > 0 && (
                    <td className="p-2 border-r border-slate-200 text-right font-mono text-[10px]">
                      {it.discountPercent ? `${it.discountPercent}%` : '-'}
                    </td>
                  )}
                  <td className="p-2 border-r border-slate-200 text-right font-mono font-semibold">{formatINR(itemTaxable, false)}</td>
                  <td className="p-2 border-r border-slate-200 text-center font-mono text-[10px]">{it.taxRatePercent || 18}%</td>
                  <td className="p-2 text-right font-mono font-black text-slate-950">{formatINR(it.amount, false)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Commercial Summary & Totals Grid ── */}
      <div className="grid grid-cols-12 gap-4 pb-3 border-b border-slate-300">
        {/* Left: Amount in Words, Bank Details, and Special Notes */}
        <div className="col-span-7 space-y-3">
          {/* Amount in words */}
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
            <span className="text-[9px] font-black uppercase text-slate-400 block tracking-wider">Total Amount in Words</span>
            <span className="text-xs font-bold text-slate-900 block mt-0.5 capitalize">{words}</span>
          </div>

          {/* Bank Payment Information */}
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded space-y-1 text-[10px]">
            <span className="font-black uppercase text-slate-500 block tracking-wider text-[9px]">Direct Bank Remittance Particulars</span>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-slate-700">
              <div><span className="font-bold text-slate-900">Bank Name:</span> {bankDetails.bankName}</div>
              <div><span className="font-bold text-slate-900">Account Name:</span> {bankDetails.accountName || company.legalName}</div>
              <div><span className="font-bold text-slate-900">A/C Number:</span> <span className="font-mono font-bold text-slate-950">{bankDetails.accountNumber}</span></div>
              <div><span className="font-bold text-slate-900">IFSC Code:</span> <span className="font-mono font-bold text-slate-950">{bankDetails.ifscCode}</span></div>
              <div className="col-span-2"><span className="font-bold text-slate-900">Branch:</span> {bankDetails.branch}</div>
              {bankDetails.upiId && <div className="col-span-2"><span className="font-bold text-slate-900">UPI VPA:</span> <span className="font-mono font-bold text-indigo-800">{bankDetails.upiId}</span></div>}
            </div>
          </div>

          {/* Field Service / Gate Pass Extra Metadata */}
          {serviceDetails && (
            <div className="p-2 bg-indigo-50/60 border border-indigo-200 rounded text-[10px] space-y-1">
              <span className="font-bold text-indigo-950 uppercase tracking-wider block">Service Execution Log</span>
              <div><span className="font-bold">Engineer:</span> {serviceDetails.engineerName}</div>
              <div><span className="font-bold">Equipment / Serial:</span> {serviceDetails.equipmentModel} ({serviceDetails.serialNumber})</div>
              <div><span className="font-bold">Action Taken:</span> {serviceDetails.actionTaken}</div>
            </div>
          )}

          {gatePassDetails && (
            <div className="p-2 bg-amber-50/60 border border-amber-200 rounded text-[10px] space-y-1">
              <span className="font-bold text-amber-950 uppercase tracking-wider block">Security Gate Log</span>
              <div><span className="font-bold">Carrier / Driver:</span> {gatePassDetails.carrierName} ({gatePassDetails.driverName} - {gatePassDetails.driverPhone})</div>
              <div><span className="font-bold">Authorized Officer:</span> {gatePassDetails.securityOfficerName}</div>
            </div>
          )}
        </div>

        {/* Right: Itemized Monetary Totals */}
        <div className="col-span-5 space-y-1.5 text-xs">
          <div className="flex justify-between py-1 text-slate-600 border-b border-slate-100">
            <span>Taxable Subtotal:</span>
            <span className="font-mono font-semibold">{formatINR(subtotal)}</span>
          </div>
          {totalDiscount > 0 && (
            <div className="flex justify-between py-1 text-emerald-700 border-b border-slate-100">
              <span>Total Trade Discount:</span>
              <span className="font-mono font-semibold">-{formatINR(totalDiscount)}</span>
            </div>
          )}
          {igstAmount > 0 ? (
            <div className="flex justify-between py-1 text-slate-700 border-b border-slate-100">
              <span>Integrated GST (IGST):</span>
              <span className="font-mono font-semibold">{formatINR(igstAmount)}</span>
            </div>
          ) : (
            <>
              {cgstAmount > 0 && (
                <div className="flex justify-between py-1 text-slate-700 border-b border-slate-100">
                  <span>Central GST (CGST):</span>
                  <span className="font-mono font-semibold">{formatINR(cgstAmount)}</span>
                </div>
              )}
              {sgstAmount > 0 && (
                <div className="flex justify-between py-1 text-slate-700 border-b border-slate-100">
                  <span>State GST (SGST):</span>
                  <span className="font-mono font-semibold">{formatINR(sgstAmount)}</span>
                </div>
              )}
            </>
          )}
          {roundOff !== 0 && (
            <div className="flex justify-between py-1 text-slate-600 border-b border-slate-100">
              <span>Round Off:</span>
              <span className="font-mono">{formatINR(roundOff)}</span>
            </div>
          )}
          <div className="flex justify-between py-2 border-t-2 border-b-2 border-slate-900 text-slate-950 font-black text-sm">
            <span>GRAND TOTAL:</span>
            <span className="font-mono">{formatINR(grandTotal)}</span>
          </div>
          {paidAmount > 0 && (
            <div className="flex justify-between py-1 text-emerald-700 font-bold border-b border-slate-100">
              <span>Amount Paid:</span>
              <span className="font-mono">{formatINR(paidAmount)}</span>
            </div>
          )}
          {balanceDue > 0 && (
            <div className="flex justify-between py-1 text-rose-700 font-bold">
              <span>Balance Due:</span>
              <span className="font-mono">{formatINR(balanceDue)}</span>
            </div>
          )}
        </div>
      </div>

      {/* ── Statutory HSN / SAC Tax Summary Breakup ── */}
      {computedHsnSummary.length > 0 && (
        <div className="py-2.5 border-b border-slate-300">
          <span className="text-[9px] font-black uppercase text-slate-500 block mb-1 tracking-wider">
            Statutory GST HSN / SAC Tax Breakup Summary (Rule 46(d))
          </span>
          <table className="w-full text-left border border-slate-300 text-[10px]">
            <thead>
              <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-300">
                <th className="p-1 border-r border-slate-300">HSN/SAC</th>
                <th className="p-1 border-r border-slate-300 text-right">Taxable Value</th>
                {igstAmount > 0 ? (
                  <>
                    <th className="p-1 border-r border-slate-300 text-center">IGST Rate</th>
                    <th className="p-1 border-r border-slate-300 text-right">IGST Amount</th>
                  </>
                ) : (
                  <>
                    <th className="p-1 border-r border-slate-300 text-center">CGST Rate</th>
                    <th className="p-1 border-r border-slate-300 text-right">CGST Amount</th>
                    <th className="p-1 border-r border-slate-300 text-center">SGST Rate</th>
                    <th className="p-1 border-r border-slate-300 text-right">SGST Amount</th>
                  </>
                )}
                <th className="p-1 text-right">Total Tax Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono">
              {computedHsnSummary.map((hsn, idx) => (
                <tr key={idx}>
                  <td className="p-1 border-r border-slate-200 font-bold">{hsn.hsnCode}</td>
                  <td className="p-1 border-r border-slate-200 text-right">{formatINR(hsn.taxableValue, false)}</td>
                  {igstAmount > 0 ? (
                    <>
                      <td className="p-1 border-r border-slate-200 text-center">{hsn.igstRate || 18}%</td>
                      <td className="p-1 border-r border-slate-200 text-right">{formatINR(hsn.igstAmount || 0, false)}</td>
                    </>
                  ) : (
                    <>
                      <td className="p-1 border-r border-slate-200 text-center">{hsn.cgstRate || 9}%</td>
                      <td className="p-1 border-r border-slate-200 text-right">{formatINR(hsn.cgstAmount || 0, false)}</td>
                      <td className="p-1 border-r border-slate-200 text-center">{hsn.sgstRate || 9}%</td>
                      <td className="p-1 border-r border-slate-200 text-right">{formatINR(hsn.sgstAmount || 0, false)}</td>
                    </>
                  )}
                  <td className="p-1 text-right font-bold text-slate-900">{formatINR(hsn.totalTax, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── Terms & Declarations + Authorized Signatures Block ── */}
      <div className="grid grid-cols-12 gap-4 pt-3">
        {/* Terms */}
        <div className="col-span-7 space-y-1 text-[9px] text-slate-600">
          <span className="font-black uppercase tracking-wider text-slate-700 block">Terms, Warranties &amp; Declarations</span>
          <ul className="space-y-0.5 list-none">
            {effectiveTerms.map((term, i) => (
              <li key={i}>{term}</li>
            ))}
          </ul>
          <p className="pt-1 italic text-slate-500">
            Certified that the particulars given above are true and correct and that the amount indicated represents the price actually charged.
          </p>
        </div>

        {/* Signatures */}
        <div className="col-span-5 flex flex-col justify-between border border-slate-300 rounded p-3 text-center bg-slate-50/50">
          <span className="font-black text-slate-900 text-[10px] uppercase">
            For {company.legalName}
          </span>

          <div className="h-12 flex items-center justify-center">
            <span className="text-[9px] text-slate-400 italic">(Digitally Authenticated Signature Block)</span>
          </div>

          <div className="border-t border-slate-300 pt-1 text-[9px] space-y-0.5">
            <span className="font-bold text-slate-900 block">{authorizedSignatory}</span>
            <span className="text-slate-500 block">Authorized Signatory / Executive Controller</span>
          </div>
        </div>
      </div>

      {/* ── Security Checkpoint / Receiver Sign-off (For Gate Pass / Delivery Challan / GRN) ── */}
      {(docType === 'GP' || docType === 'DSP' || docType === 'GRN') && (
        <div className="grid grid-cols-3 gap-3 pt-3 mt-3 border-t border-dashed border-slate-300 text-[10px] text-center">
          <div className="border border-slate-200 rounded p-2">
            <span className="text-slate-500 block text-[9px] uppercase font-bold">Prepared By</span>
            <div className="h-8 flex items-center justify-center font-semibold text-slate-800">{preparedBy}</div>
            <span className="text-[8px] text-slate-400 border-t border-slate-100 block pt-0.5">Store / Dispatch Staff</span>
          </div>
          <div className="border border-slate-200 rounded p-2">
            <span className="text-slate-500 block text-[9px] uppercase font-bold">Gate Security Check</span>
            <div className="h-8 flex items-center justify-center font-semibold text-slate-800">{verifiedBy}</div>
            <span className="text-[8px] text-slate-400 border-t border-slate-100 block pt-0.5">Outward / Inward Gate Stamp</span>
          </div>
          <div className="border border-slate-200 rounded p-2">
            <span className="text-slate-500 block text-[9px] uppercase font-bold">Receiver Signature &amp; Stamp</span>
            <div className="h-8 flex items-center justify-center text-slate-400 italic">Signature &amp; Date</div>
            <span className="text-[8px] text-slate-400 border-t border-slate-100 block pt-0.5">Customer / Consignee Agent</span>
          </div>
        </div>
      )}
    </div>
  );
};
