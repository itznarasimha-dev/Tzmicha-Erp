import React, { useState, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useErpStore } from '../../store/useErpStore';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import {
  Printer,
  FileText,
  Receipt,
  Download,
  Share2,
  ArrowLeft,
  Filter,
  Image,
  Upload,
  Trash2,
  Building2,
  Check,
} from 'lucide-react';
import {
  UniversalPrintableDocument,
  DocumentPrintType,
  UniversalPrintableDocumentProps,
} from '../../components/documents/UniversalPrintableDocument';

export const StandaloneDocumentPrintView: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    invoices,
    quotations,
    salesOrders,
    purchaseOrders,
    inwardReceipts,
    customerDispatches,
    creditNotes,
    receiptsPaymentsIn,
    companyProfiles,
    customers,
    suppliers,
    products,
  } = useErpStore();

  const requestedType = (searchParams.get('type') || 'INV').toUpperCase() as DocumentPrintType;
  const requestedId = searchParams.get('id') || '';

  const [activeType, setActiveType] = useState<DocumentPrintType>(requestedType);
  const [selectedDocId, setSelectedDocId] = useState<string>(requestedId);
  const [format, setFormat] = useState<'standard' | 'thermal'>('standard');
  const [copyType, setCopyType] = useState<'ORIGINAL FOR RECIPIENT' | 'DUPLICATE FOR TRANSPORTER' | 'TRIPLICATE FOR SUPPLIER' | 'OFFICE COPY'>('ORIGINAL FOR RECIPIENT');
  const [notice, setNotice] = useState<string | null>(null);

  // Custom Logo State with localStorage Persistence
  const [customLogo, setCustomLogo] = useState<string>(() => {
    return localStorage.getItem('apexflow_brand_logo') || '';
  });

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setNotice('Logo image size must be under 2MB.');
      setTimeout(() => setNotice(null), 3000);
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setCustomLogo(result);
      localStorage.setItem('apexflow_brand_logo', result);
      setNotice('Brand logo updated and saved across all bill and document formats.');
      setTimeout(() => setNotice(null), 3500);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setCustomLogo('');
    localStorage.removeItem('apexflow_brand_logo');
    setNotice('Custom logo removed. Using standard typographic header.');
    setTimeout(() => setNotice(null), 3000);
  };

  const activeCompany = useMemo(() => {
    const base = companyProfiles?.find((c) => c.isDefault) || companyProfiles?.[0] || {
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
    };
    return {
      ...base,
      logoUrl: customLogo || base.logoUrl || undefined,
    };
  }, [companyProfiles, customLogo]);

  // Build document model based on selected type and record
  const documentProps: UniversalPrintableDocumentProps = useMemo(() => {
    if (activeType === 'INV') {
      const inv = invoices.find((i) => i.id === selectedDocId || i.invoiceNumber === selectedDocId) || invoices[0];
      if (inv) {
        return {
          docType: 'INV',
          documentNumber: inv.invoiceNumber,
          documentDate: inv.invoiceDate,
          dueDate: inv.dueDate,
          referenceNumber: inv.orderNumber,
          company: activeCompany,
          party: {
            name: inv.customerName,
            gstin: inv.customerGstin,
            address: inv.customerAddress,
            phone: inv.customerPhone,
            email: inv.customerEmail,
          },
          items: (inv.items || []).map((it) => ({
            id: it.id,
            itemCode: it.productSku,
            description: it.productName,
            hsnCode: '38140000',
            batchNumber: it.batchNumber,
            quantity: it.quantity,
            unit: it.unit || 'NOS',
            rate: it.unitPrice,
            discountPercent: it.discountPercent,
            discountAmount: it.discountAmount,
            taxRatePercent: it.taxRatePercent || 18,
            taxAmount: it.taxAmount,
            amount: it.netAmount,
          })),
          subtotal: inv.subtotal,
          totalDiscount: inv.totalDiscount,
          cgstAmount: inv.cgstAmount || (inv.isInterstate ? 0 : inv.totalTax / 2),
          sgstAmount: inv.sgstAmount || (inv.isInterstate ? 0 : inv.totalTax / 2),
          igstAmount: inv.isInterstate ? inv.totalTax : 0,
          totalTax: inv.totalTax,
          grandTotal: inv.totalAmount,
          paidAmount: inv.paidAmount,
          balanceDue: inv.outstandingBalance,
        };
      }
    }

    if (activeType === 'QT') {
      const qt = quotations.find((q) => q.id === selectedDocId || q.quotationNo === selectedDocId) || quotations[0];
      if (qt) {
        return {
          docType: 'QT',
          documentNumber: qt.quotationNo,
          documentDate: qt.createdDate,
          dueDate: qt.validUntil,
          company: activeCompany,
          party: {
            name: qt.customerName || qt.senderCompany || 'Valued Client',
            gstin: (qt as any).customerGstin || (qt.companySnapshot as any)?.gstin,
            address: (qt as any).customerAddress || (qt.companySnapshot as any)?.address,
            phone: qt.senderPhone,
            email: qt.senderEmail,
          },
          items: (qt.items || []).map((it, idx) => ({
            id: (it as any).id || idx,
            itemCode: it.productId,
            description: it.productName,
            hsnCode: '38140000',
            quantity: it.qty,
            unit: 'NOS',
            rate: it.unitPrice,
            discountPercent: it.discountPercent,
            taxRatePercent: it.taxRate || 18,
            taxAmount: (it.lineTotal * (it.taxRate || 18)) / 100,
            amount: it.lineTotal,
          })),
          subtotal: qt.subtotal,
          totalDiscount: qt.discountTotal || 0,
          cgstAmount: qt.isInterstate ? 0 : qt.taxTotal / 2,
          sgstAmount: qt.isInterstate ? 0 : qt.taxTotal / 2,
          igstAmount: qt.isInterstate ? qt.taxTotal : 0,
          totalTax: qt.taxTotal,
          grandTotal: qt.grandTotal,
        };
      }
    }

    if (activeType === 'SO') {
      const so = salesOrders.find((s) => s.id === selectedDocId || s.orderNumber === selectedDocId) || salesOrders[0];
      if (so) {
        return {
          docType: 'SO',
          documentNumber: so.orderNumber,
          documentDate: so.createdAt ? so.createdAt.split('T')[0] : new Date().toISOString().split('T')[0],
          referenceNumber: (so as any).customerPoNumber || 'Direct Order',
          company: activeCompany,
          party: {
            name: so.customerName,
            gstin: (so as any).customerGstin,
            address: (so as any).shippingAddress || (so as any).address,
            phone: (so as any).customerPhone || (so as any).phone,
          },
          items: (so.items || []).map((it, idx) => ({
            id: (it as any).id || idx,
            itemCode: it.productSku,
            description: it.productName,
            hsnCode: '38140000',
            quantity: it.quantity,
            unit: it.unit || 'NOS',
            rate: it.quotedUnitPrice || it.standardPrice || 0,
            amount: it.netAmount || it.totalAmount || 0,
          })),
          subtotal: so.subtotal || Math.round(so.totalAmount * 0.82),
          totalTax: so.totalTax || Math.round(so.totalAmount * 0.18),
          grandTotal: so.totalAmount,
        };
      }
    }

    if (activeType === 'DSP' || activeType === 'GP') {
      const dsp = customerDispatches[0];
      const so = salesOrders[0];
      return {
        docType: activeType,
        documentNumber: activeType === 'GP' ? 'GP-2026-0041' : 'DSP-2026-0082',
        documentDate: new Date().toISOString().split('T')[0],
        referenceNumber: so?.orderNumber || 'SO-2026-0012',
        vehicleNumber: dsp?.vehicleNumber || 'TS 08 UB 4519',
        transportMode: 'Surface Logistics (TCI Express)',
        eWayBillNumber: '241198440192',
        gatePassType: 'Non-Returnable',
        company: activeCompany,
        party: {
          name: so?.customerName || 'Godrej Aerospace Ltd.',
          address: 'Gate 4, Pirojshanagar, Vikhroli, Mumbai - 400079',
          gstin: '27AAACG0000A1Z5',
          state: 'Maharashtra',
          stateCode: '27',
        },
        items: [
          {
            id: 1,
            itemCode: 'SKU-PU-200',
            description: 'Polyurethane Industrial Floor Coating - High Gloss',
            hsnCode: '38140000',
            batchNumber: 'B-2607-08',
            quantity: 50,
            unit: 'LTR',
            rate: 450,
            amount: 22500,
          },
          {
            id: 2,
            itemCode: 'SKU-EP-500',
            description: 'Epoxy Solvent Primer High Solid Formulation',
            hsnCode: '32089090',
            batchNumber: 'B-2608-01',
            quantity: 25,
            unit: 'KGS',
            rate: 620,
            amount: 15500,
          },
        ],
        subtotal: 38000,
        totalTax: 6840,
        igstAmount: 6840,
        grandTotal: 44840,
        gatePassDetails: {
          carrierName: 'TCI Express Logistics Ltd.',
          driverName: 'Ram Singh',
          driverPhone: '+91 98765 43210',
          securityOfficerName: 'Rameshwar Yadav (Head of Gate Security)',
        },
      };
    }

    if (activeType === 'GRN') {
      const grn = inwardReceipts[0];
      return {
        docType: 'GRN',
        documentNumber: grn?.receiptNumber || 'GRN-2026-0019',
        documentDate: grn?.date || new Date().toISOString().split('T')[0],
        referenceNumber: grn?.poNumber || grn?.purchaseOrderNumber || 'PO-2026-0005',
        vehicleNumber: (grn as any)?.vehicleNumber || 'MH 12 QX 9821',
        company: activeCompany,
        party: {
          name: grn?.supplierName || 'Gujarat Alkalies & Chemicals Ltd.',
          address: 'P.O. Petrochemicals, Ranoli, Vadodara, Gujarat - 391346',
          gstin: '24AAACG1234F1Z8',
          state: 'Gujarat',
          stateCode: '24',
        },
        items: [
          {
            id: 1,
            itemCode: 'RAW-MDI-01',
            description: grn?.productName || 'Methylene Diphenyl Diisocyanate (Pure Grade)',
            hsnCode: '29291090',
            batchNumber: (grn as any)?.batchNumber || 'GACL-BATCH-882',
            quantity: grn?.receivedQuantity || grn?.acceptedQuantity || 1000,
            unit: 'KGS',
            rate: 210,
            amount: 210000,
          },
        ],
        subtotal: 210000,
        totalTax: 37800,
        igstAmount: 37800,
        grandTotal: 247800,
      };
    }

    if (activeType === 'PO') {
      const po = purchaseOrders[0];
      return {
        docType: 'PO',
        documentNumber: po?.poNumber || 'PO-2026-0005',
        documentDate: po?.orderDate || po?.createdAt?.split('T')[0] || new Date().toISOString().split('T')[0],
        dueDate: po?.expectedDeliveryDate,
        company: activeCompany,
        party: {
          name: po?.supplierName || 'Reliance Industries Polymer Division',
          address: 'Maker Chambers IV, Nariman Point, Mumbai - 400021',
          gstin: '27AAACR7148J1ZR',
          state: 'Maharashtra',
          stateCode: '27',
        },
        items: (po?.lines || []).map((it, idx) => ({
          id: it.id || idx,
          itemCode: it.productSku,
          description: it.productName || 'Polymer Pre-polymer Grade A',
          hsnCode: '39095000',
          quantity: it.orderedQty,
          unit: it.unit || 'KGS',
          rate: it.purchaseUnitPrice,
          amount: it.lineTotal,
        })),
        subtotal: po?.subtotal || (po?.totalCost ? Math.round(po.totalCost * 0.82) : 150000),
        totalTax: po?.taxAmount || (po?.totalCost ? Math.round(po.totalCost * 0.18) : 27000),
        igstAmount: po?.taxAmount || (po?.totalCost ? Math.round(po.totalCost * 0.18) : 27000),
        grandTotal: po?.totalCost || po?.totalAmount || 177000,
      };
    }

    if (activeType === 'CRN' || activeType === 'DBN') {
      const crn = creditNotes[0];
      const totalTax = crn ? (crn.cgstAmount + crn.sgstAmount + crn.igstAmount) : 2160;
      return {
        docType: activeType,
        documentNumber: activeType === 'CRN' ? (crn?.noteNumber || 'CRN-2026-0003') : 'DBN-2026-0001',
        documentDate: crn?.issueDate || new Date().toISOString().split('T')[0],
        referenceNumber: crn?.originalInvoiceNumber || 'INV-2026-0012',
        company: activeCompany,
        party: {
          name: crn?.customerName || 'L&T Heavy Engineering Division',
          address: 'L&T House, Ballard Estate, Mumbai - 400001',
          gstin: crn?.customerGstin || '27AAACL0149P1ZZ',
          state: 'Maharashtra',
          stateCode: '27',
        },
        items: [
          {
            id: 1,
            description: 'Rate Difference and Goods Return Allowance Adjustment',
            hsnCode: '38140000',
            quantity: 1,
            unit: 'LOT',
            rate: crn?.taxableAmount || 12000,
            amount: crn?.taxableAmount || 12000,
          },
        ],
        subtotal: crn?.taxableAmount || 12000,
        cgstAmount: crn?.cgstAmount || 0,
        sgstAmount: crn?.sgstAmount || 0,
        igstAmount: crn?.igstAmount || totalTax,
        totalTax: totalTax,
        grandTotal: crn?.totalAmount || 14160,
      };
    }

    if (activeType === 'PAY') {
      const pay = receiptsPaymentsIn[0];
      return {
        docType: 'PAY',
        documentNumber: pay?.receiptNumber || 'PAY-2026-0104',
        documentDate: pay?.receiptDate || new Date().toISOString().split('T')[0],
        referenceNumber: pay?.bankReference || 'HDFC-NEFT-8899120',
        company: activeCompany,
        party: {
          name: pay?.customerName || 'Tata Steel Construction Solutions',
          address: 'Bombay House, 24 Homi Mody Street, Fort, Mumbai - 400001',
          gstin: '27AAACT2727Q1ZW',
          state: 'Maharashtra',
          stateCode: '27',
        },
        items: [
          {
            id: 1,
            description: `Payment received in full via ${(pay?.paymentMode || 'NEFT').toUpperCase()} for outstanding invoices`,
            hsnCode: '997119',
            quantity: 1,
            unit: 'TXN',
            rate: pay?.amountReceived || 85000,
            amount: pay?.amountReceived || 85000,
          },
        ],
        subtotal: pay?.amountReceived || 85000,
        grandTotal: pay?.amountReceived || 85000,
        paidAmount: pay?.amountReceived || 85000,
        balanceDue: 0,
      };
    }

    // Default / Field Service Report (SR)
    return {
      docType: 'SR',
      documentNumber: 'SR-2026-0027',
      documentDate: new Date().toISOString().split('T')[0],
      referenceNumber: 'JOB-9912-A',
      company: activeCompany,
      party: {
        name: 'JSW Energy Project Site',
        address: 'Vijayanagar Plant, Toranagallu, Bellary, Karnataka - 583123',
        gstin: '29AAACJ4321K1ZO',
        state: 'Karnataka',
        stateCode: '29',
      },
      items: [
        {
          id: 1,
          description: 'Anti-Corrosion Polyurethane Primer Touch-Up & Quality Verification',
          hsnCode: '998719',
          quantity: 8,
          unit: 'HRS',
          rate: 1500,
          amount: 12000,
        },
        {
          id: 2,
          description: 'High-Temperature Silicone Sealant Application Beads (10 Cartridges)',
          hsnCode: '32141000',
          quantity: 10,
          unit: 'NOS',
          rate: 850,
          amount: 8500,
        },
      ],
      subtotal: 20500,
      totalTax: 3690,
      igstAmount: 3690,
      grandTotal: 24190,
      serviceDetails: {
        engineerName: 'Vikas Sharma (Senior Field Engineer)',
        equipmentModel: 'Turbine Housing Coating Seal',
        serialNumber: 'JSW-TRB-409',
        issueReported: 'Surface degradation detected around flange seals.',
        actionTaken: 'Sandblasted surface to SA 2.5, applied epoxy coat, finished with silicone bead sealant. Leak test passed.',
      },
    };
  }, [activeType, selectedDocId, invoices, quotations, salesOrders, purchaseOrders, inwardReceipts, customerDispatches, creditNotes, receiptsPaymentsIn, activeCompany]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    window.print();
    setNotice('Opening print system. Choose "Save as PDF" to download file.');
    setTimeout(() => setNotice(null), 4000);
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/documents/print?type=${activeType}&id=${encodeURIComponent(documentProps.documentNumber)}`;
    navigator.clipboard?.writeText(url);
    setNotice('Sharable link copied to clipboard.');
    setTimeout(() => setNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Global Print Isolation CSS */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #standalone-printable-doc, #standalone-printable-doc * {
            visibility: visible !important;
          }
          #standalone-printable-doc {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* ── Screen Header Bar (Hidden in Print) ── */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="rounded-xl">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">Enterprise Document Printing Engine</h1>
              <Badge variant="success" size="sm">GST Compliant</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Multi-format receipt &amp; formal A4 engine for Quotations, Invoices, Delivery Challans, Gate Passes, and GRNs.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleCopyLink}>
            <Share2 className="w-3.5 h-3.5 mr-1" />
            <span>Copy Link</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownloadPdf}>
            <Download className="w-3.5 h-3.5 mr-1" />
            <span>Save PDF</span>
          </Button>
          <Button variant="primary" size="sm" onClick={handlePrint}>
            <Printer className="w-3.5 h-3.5 mr-1" />
            <span>Print Document</span>
          </Button>
        </div>
      </div>

      {notice && (
        <div className="no-print p-3 bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs font-semibold rounded-2xl animate-in fade-in">
          {notice}
        </div>
      )}

      {/* ── Document Type Selector & Formatting Options (Hidden in Print) ── */}
      <div className="no-print p-4 rounded-3xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        {/* Document Type Pills (10 Types) */}
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
            Select Document Category (10 Enterprise Document Types)
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { code: 'INV', label: 'Tax Invoice' },
              { code: 'QT', label: 'Quotation' },
              { code: 'SO', label: 'Sales Order' },
              { code: 'DSP', label: 'Delivery Challan' },
              { code: 'GRN', label: 'Goods Receipt (GRN)' },
              { code: 'PO', label: 'Purchase Order' },
              { code: 'GP', label: 'Material Gate Pass' },
              { code: 'CRN', label: 'Credit Note' },
              { code: 'DBN', label: 'Debit Note' },
              { code: 'PAY', label: 'Payment Receipt' },
              { code: 'SR', label: 'Field Service Report' },
            ].map((d) => (
              <button
                key={d.code}
                type="button"
                onClick={() => {
                  setActiveType(d.code as DocumentPrintType);
                  setSearchParams({ type: d.code });
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeType === d.code
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Document Record Selector & Logo Customization ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
          {/* Document Record Selector */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-slate-600 block">
              Active Record Source ({activeType}):
            </label>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="w-full text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-indigo-500 focus:bg-white transition-all font-mono"
            >
              {activeType === 'INV' && (
                invoices.length > 0 ? (
                  invoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoiceNumber} — {inv.customerName} (₹{inv.totalAmount.toLocaleString('en-IN')})
                    </option>
                  ))
                ) : <option value="">INV-2026-0001 (Default Commercial Invoice)</option>
              )}
              {activeType === 'QT' && (
                quotations.length > 0 ? (
                  quotations.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.quotationNo || q.id} — {q.customerName} (₹{q.grandTotal.toLocaleString('en-IN')})
                    </option>
                  ))
                ) : <option value="">QT-2026-0001 (Default Formal Quotation)</option>
              )}
              {activeType === 'SO' && (
                salesOrders.length > 0 ? (
                  salesOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {o.customerName} (₹{o.totalAmount.toLocaleString('en-IN')})
                    </option>
                  ))
                ) : <option value="">SO-2026-0001 (Default Confirmed Booking)</option>
              )}
              {activeType === 'PO' && (
                purchaseOrders.length > 0 ? (
                  purchaseOrders.map((po: any) => (
                    <option key={po.id} value={po.id}>
                      {po.poNumber || po.id} — {po.supplierName || 'Primary Supplier'} (₹{(po.totalAmount || po.totalCost || 177000).toLocaleString('en-IN')})
                    </option>
                  ))
                ) : <option value="">PO-2026-0001 (Procurement Order)</option>
              )}
              {activeType === 'DSP' && (
                customerDispatches.length > 0 ? (
                  customerDispatches.map((d: any) => (
                    <option key={d.id} value={d.id}>
                      {d.dispatchNumber || d.id} — {d.customerName || 'Consignee'}
                    </option>
                  ))
                ) : <option value="">DSP-2026-0001 (Standard Delivery Challan)</option>
              )}
              {['GRN', 'GP', 'CRN', 'DBN', 'PAY', 'SR'].includes(activeType) && (
                <option value="default">Default Live {activeType} Template Record</option>
              )}
            </select>
          </div>

          {/* Logo Adding & Image Option */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                <Image className="w-3.5 h-3.5 text-indigo-600" />
                <span>Document Brand Logo Option</span>
              </label>
              {customLogo && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="text-[10px] text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Remove Logo</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />

              {customLogo ? (
                <div className="flex items-center gap-2.5 p-1.5 px-3 bg-indigo-50/80 border border-indigo-200 rounded-xl">
                  <img
                    src={customLogo}
                    alt="Current Brand Logo"
                    className="h-7 w-auto max-w-[80px] object-contain rounded bg-white p-0.5 border border-indigo-100"
                  />
                  <div className="text-[11px] text-indigo-950 font-medium">Logo Applied</div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-[10px] px-2 py-0"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Change Image
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs flex items-center gap-1.5 rounded-xl border-dashed border-slate-300 hover:border-indigo-400 bg-slate-50/60"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Upload Brand Logo (PNG, JPG, SVG)</span>
                </Button>
              )}

              <span className="text-[10px] text-slate-400">
                Placement: Top-left of formal Bill / Invoice / Quotation
              </span>
            </div>
          </div>
        </div>

        {/* Format & Copy Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
          {/* Format: Standard A4 vs Thermal */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setFormat('standard')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                format === 'standard' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Standard A4 / Letter</span>
            </button>
            <button
              type="button"
              onClick={() => setFormat('thermal')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                format === 'thermal' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Compact Thermal (80mm)</span>
            </button>
          </div>

          {/* Copy Type */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Legal Copy:</span>
            <select
              value={copyType}
              onChange={(e) => setCopyType(e.target.value as any)}
              className="text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 outline-none focus:border-indigo-500"
            >
              <option value="ORIGINAL FOR RECIPIENT">Original for Recipient</option>
              <option value="DUPLICATE FOR TRANSPORTER">Duplicate for Transporter</option>
              <option value="TRIPLICATE FOR SUPPLIER">Triplicate for Supplier</option>
              <option value="OFFICE COPY">Office Record Copy</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── Rendered Document Preview ── */}
      <div className="bg-slate-100/70 p-4 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs overflow-x-auto">
        <div id="standalone-printable-doc">
          <UniversalPrintableDocument
            {...documentProps}
            isCompactThermal={format === 'thermal'}
            copyType={copyType}
          />
        </div>
      </div>
    </div>
  );
};
