/**
 * Universal Document Numbering & Lifecycle Chain Service
 * Standardizes prefixes, validation, parsing, and multi-entity breadcrumb chains.
 */

export type DocumentType =
  | 'lead'
  | 'quotation'
  | 'sales_order'
  | 'dispatch'
  | 'invoice'
  | 'payment'
  | 'credit_note'
  | 'refund'
  | 'purchase_order'
  | 'grn'
  | 'discrepancy'
  | 'rtv'
  | 'machinery';

export interface DocumentCodeMeta {
  prefix: string;
  label: string;
  domain: 'commercial' | 'procurement' | 'service';
  defaultPad: number;
}

export const DOCUMENT_TYPE_CONFIG: Record<DocumentType, DocumentCodeMeta> = {
  lead: { prefix: 'LED', label: 'Marketing Lead', domain: 'commercial', defaultPad: 5 },
  quotation: { prefix: 'QT', label: 'Sales Quotation', domain: 'commercial', defaultPad: 5 },
  sales_order: { prefix: 'SO', label: 'Sales Order', domain: 'commercial', defaultPad: 5 },
  dispatch: { prefix: 'DSP', label: 'Customer Dispatch', domain: 'commercial', defaultPad: 5 },
  invoice: { prefix: 'INV', label: 'Tax Invoice', domain: 'commercial', defaultPad: 5 },
  payment: { prefix: 'RCP', label: 'Payment Receipt', domain: 'commercial', defaultPad: 5 },
  credit_note: { prefix: 'CRN', label: 'Credit Note', domain: 'commercial', defaultPad: 5 },
  refund: { prefix: 'RFD', label: 'Customer Refund', domain: 'commercial', defaultPad: 5 },
  purchase_order: { prefix: 'PO', label: 'Purchase Order', domain: 'procurement', defaultPad: 5 },
  grn: { prefix: 'GRN', label: 'Goods Receipt Note', domain: 'procurement', defaultPad: 5 },
  discrepancy: { prefix: 'DISC', label: 'Supplier Discrepancy', domain: 'procurement', defaultPad: 5 },
  rtv: { prefix: 'RTV', label: 'Return to Vendor', domain: 'procurement', defaultPad: 5 },
  machinery: { prefix: 'MAC', label: 'Installed Machine Asset', domain: 'service', defaultPad: 5 },
};

export interface ChainStep {
  type: DocumentType;
  label: string;
  code?: string;
  id?: string;
  status?: string;
  amount?: number;
  date?: string;
  isCurrent?: boolean;
  isCompleted?: boolean;
  navUrl?: string;
}

/**
 * Parses any document code (e.g. "SO-2026-00001" or "INV-2026-00045")
 */
export function parseDocumentCode(code: string): { prefix: string; fiscalYear: string; sequence: number } | null {
  if (!code || typeof code !== 'string') return null;
  const match = code.trim().match(/^([A-Z]{2,5})-(\d{4})-(\d+)$/i);
  if (!match) return null;
  return {
    prefix: match[1].toUpperCase(),
    fiscalYear: match[2],
    sequence: parseInt(match[3], 10),
  };
}

/**
 * Formats a canonical document code
 */
export function formatCanonicalCode(type: DocumentType, sequence: number, fy: string = '2026'): string {
  const cfg = DOCUMENT_TYPE_CONFIG[type];
  if (!cfg) throw new Error(`Unknown document type: ${type}`);
  const padded = String(sequence).padStart(cfg.defaultPad, '0');
  return `${cfg.prefix}-${fy}-${padded}`;
}

/**
 * Builds the canonical commercial lifecycle chain
 */
export function buildCommercialChain(params: {
  currentType: DocumentType;
  leadCode?: string;
  quotationCode?: string;
  orderCode?: string;
  dispatchCode?: string;
  invoiceCode?: string;
  paymentCode?: string;
  creditNoteCode?: string;
  refundCode?: string;
  statusMap?: Partial<Record<DocumentType, string>>;
  amountMap?: Partial<Record<DocumentType, number>>;
  dateMap?: Partial<Record<DocumentType, string>>;
}): ChainStep[] {
  const stages: { type: DocumentType; code?: string; navUrl?: string }[] = [
    { type: 'lead', code: params.leadCode, navUrl: '/marketing/leads' },
    { type: 'quotation', code: params.quotationCode, navUrl: '/sales/quotations' },
    { type: 'sales_order', code: params.orderCode, navUrl: '/sales/orders' },
    { type: 'dispatch', code: params.dispatchCode, navUrl: '/store-manager/dispatch' },
    { type: 'invoice', code: params.invoiceCode, navUrl: '/finance/invoices' },
    { type: 'payment', code: params.paymentCode, navUrl: '/finance/payments' },
  ];

  if (params.creditNoteCode || params.refundCode || params.currentType === 'credit_note' || params.currentType === 'refund') {
    stages.push({ type: 'credit_note', code: params.creditNoteCode, navUrl: '/finance/credit-notes' });
    stages.push({ type: 'refund', code: params.refundCode, navUrl: '/finance/refunds' });
  }

  let foundCurrent = false;

  return stages.map((s) => {
    const isCurrent = s.type === params.currentType;
    if (isCurrent) foundCurrent = true;
    const isCompleted = !isCurrent && (Boolean(s.code) || !foundCurrent);

    return {
      type: s.type,
      label: DOCUMENT_TYPE_CONFIG[s.type]?.label || s.type,
      code: s.code,
      status: params.statusMap?.[s.type] || (s.code ? 'completed' : 'pending'),
      amount: params.amountMap?.[s.type],
      date: params.dateMap?.[s.type],
      isCurrent,
      isCompleted: isCompleted && Boolean(s.code),
      navUrl: s.navUrl,
    };
  });
}

/**
 * Builds the canonical procurement lifecycle chain
 */
export function buildProcurementChain(params: {
  currentType: DocumentType;
  poCode?: string;
  grnCode?: string;
  discrepancyCode?: string;
  rtvCode?: string;
  billCode?: string;
  statusMap?: Partial<Record<DocumentType, string>>;
  amountMap?: Partial<Record<DocumentType, number>>;
  dateMap?: Partial<Record<DocumentType, string>>;
}): ChainStep[] {
  const stages: { type: DocumentType; code?: string; navUrl?: string }[] = [
    { type: 'purchase_order', code: params.poCode, navUrl: '/store-manager/receiving' },
    { type: 'grn', code: params.grnCode, navUrl: '/store-manager/receiving' },
    { type: 'discrepancy', code: params.discrepancyCode, navUrl: '/store-manager/discrepancies' },
    { type: 'rtv', code: params.rtvCode, navUrl: '/store-manager/returns' },
  ];

  let foundCurrent = false;

  return stages.map((s) => {
    const isCurrent = s.type === params.currentType;
    if (isCurrent) foundCurrent = true;
    const isCompleted = !isCurrent && (Boolean(s.code) || !foundCurrent);

    return {
      type: s.type,
      label: DOCUMENT_TYPE_CONFIG[s.type]?.label || s.type,
      code: s.code,
      status: params.statusMap?.[s.type] || (s.code ? 'completed' : 'pending'),
      amount: params.amountMap?.[s.type],
      date: params.dateMap?.[s.type],
      isCurrent,
      isCompleted: isCompleted && Boolean(s.code),
      navUrl: s.navUrl,
    };
  });
}
