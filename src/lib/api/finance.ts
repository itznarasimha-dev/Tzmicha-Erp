/**
 * Finance API Client Module (Typed & Live Backend Connected)
 *
 * Responsibilities:
 * - Executive Finance Dashboard KPIs & Unified Collections Reconciliation
 * - GST Tax Invoices & Proforma Quotations with Rule 46 Compliance
 * - Customer Payments, Receipt Allocations, and Bank Reconciliations
 * - Chart of Accounts, Double-Entry Journal Vouchers, and Ledger Drilldowns
 * - Statutory Reports: Trial Balance, Profit & Loss, GSTR-1 / GSTR-3B
 * - Employee Expense Reimbursements & Company Vendor Payments
 * - Monthly Payroll Runs, Statutory Deductions, and Bank Disbursement Exports
 * - Customer Refunds & Return Damage Claims with Maker-Checker Dual-Auth
 * - Cross-Role Exceptions & Operational Variance Center
 */

import { get, post, patch } from './client'
import type { QueryParams } from './client'

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface FinanceDashboardKpis {
  totalInvoicedGross: number
  totalCollectedAmount: number
  outstandingReceivables: number
  pendingDisbursementsSum: number
  pendingDisbursementsCount: number
  overdueInvoicesCount: number
  cashBankBalance: number
  netProfitLoss: number
  generatedAt: string
}

export interface FinanceInvoiceRecord {
  id: string
  code: string
  invoice_number?: string
  customer_id: string
  customer_name: string
  customer_gstin?: string | null
  subtotal: number
  tax_amount: number
  total_amount: number
  paid_amount: number
  outstanding_balance?: number
  status: 'draft' | 'pending_approval' | 'issued' | 'partially_paid' | 'paid' | 'cancelled'
  payment_status: 'unpaid' | 'partially_paid' | 'paid'
  issue_date: string
  due_date: string
  items?: Array<{
    id: string
    product_name: string
    hsn_code?: string
    quantity: number
    unit_price: number
    tax_rate: number
    line_total: number
  }>
  created_at: string
}

export interface CreateInvoiceInput {
  customerId: string
  items: Array<{
    productId?: string
    productName: string
    quantity: number
    unitPrice: number
    taxRate?: number
    hsnCode?: string
  }>
  dueDate?: string
  paymentTerms?: string
  notes?: string
}

export interface FinancePaymentRecord {
  id: string
  receipt_number: string
  customer_id: string
  customer_name: string
  amount: number
  payment_method: 'neft_rtgs' | 'upi' | 'cheque' | 'cash'
  payment_reference: string
  payment_date: string
  status: 'recorded' | 'verified' | 'flagged' | 'reconciled'
  bank_account_name?: string
  notes?: string
  created_at: string
}

export interface RecordPaymentInput {
  customerId: string
  invoiceId?: string
  amount: number
  paymentMethod: string
  paymentReference: string
  paymentDate?: string
  bankAccountId?: string
  notes?: string
}

export interface AccountHeadRecord {
  id: string
  code: string
  name: string
  account_type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
  description?: string
  parent_code?: string
  is_active: boolean
}

export interface JournalEntryLineInput {
  accountCode: string
  debit: number
  credit: number
  narration?: string
}

export interface CreateJournalEntryInput {
  entryDate: string
  narration: string
  reference?: string
  lines: JournalEntryLineInput[]
}

export interface TrialBalanceReport {
  accounts: Array<{
    code: string
    name: string
    account_type: string
    total_debit: number
    total_credit: number
  }>
  totalDebits: number
  totalCredits: number
  isBalanced: boolean
  generatedAt: string
}

export interface ProfitAndLossReport {
  revenue: number
  expenses: number
  netProfit: number
  generatedAt: string
}

export interface GstSummaryReport {
  gstr1Outward: {
    taxableValue: number
    taxLiability: number
  }
  gstr3bInwardITC: {
    taxableValue: number
    itcAvailable: number
  }
  netGstPayable: number
  generatedAt: string
}

export interface AccountingPeriodRecord {
  id: string
  period: string
  status: 'open' | 'locked'
  locked_by?: string | null
  locked_by_name?: string | null
  locked_at?: string | null
  notes?: string | null
}

export interface FinanceExpenseRecord {
  id: string
  claim_number: string
  claimant_id: string
  claimant_name: string
  department: string
  category: string
  amount: number
  tax_amount?: number
  receipt_url?: string
  status: 'submitted' | 'approved' | 'rejected' | 'paid'
  created_at: string
}

export interface PayrollRunRecord {
  id: string
  run_number: string
  period_month: string
  total_gross: number
  total_deductions: number
  total_net: number
  employee_count: number
  status: 'draft' | 'pending_approval' | 'approved' | 'disbursed'
  created_at: string
}

export interface FinanceRefundRecord {
  id: string
  refund_number: string
  customer_id: string
  customer_name: string
  reason: string
  amount: number
  status: 'draft' | 'pending_finance_review' | 'pending_admin_approval' | 'approved' | 'disbursed' | 'rejected'
  created_at: string
}

export interface FinanceExceptionsSummary {
  summary: {
    creditHoldOrdersCount: number
    openDiscrepanciesCount: number
    matchVariancesCount: number
    pendingPayoutsCount: number
    overdueReceivablesCount: number
    totalPendingPayoutValue: number
    totalOverdueReceivableValue: number
  }
  items: {
    creditHeldOrders: any[]
    openDiscrepancies: any[]
    matchVariances: any[]
    pendingPayouts: any[]
    overdueReceivables: any[]
  }
}

// -----------------------------------------------------------------------------
// API Endpoints
// -----------------------------------------------------------------------------

export async function fetchFinanceDashboardKpis(): Promise<FinanceDashboardKpis> {
  // Aggregate from backend oversight and exception queues
  const [oversight, exceptions, pnl] = await Promise.all([
    get<any>('/admin/oversight/finance'),
    get<FinanceExceptionsSummary>('/finance/exceptions'),
    get<ProfitAndLossReport>('/finance/ledger/reports/profit-and-loss').catch(() => ({ netProfit: 0 })),
  ])

  return {
    totalInvoicedGross: Number(oversight?.totalInvoicedGross || 0),
    totalCollectedAmount: Number(oversight?.totalCollectedAmount || 0),
    outstandingReceivables: Number(oversight?.outstandingReceivables || 0),
    pendingDisbursementsSum: Number(oversight?.pendingDisbursementsSum || 0),
    pendingDisbursementsCount: Number(oversight?.pendingDisbursementsCount || 0),
    overdueInvoicesCount: Number(oversight?.overdueInvoicesCount || 0),
    cashBankBalance: Math.max(0, Number(oversight?.totalCollectedAmount || 0) - Number(oversight?.pendingDisbursementsSum || 0)),
    netProfitLoss: Number(pnl?.netProfit || 0),
    generatedAt: new Date().toISOString(),
  }
}

export async function fetchFinanceInvoices(params?: QueryParams): Promise<FinanceInvoiceRecord[]> {
  const res = await get<{ invoices: FinanceInvoiceRecord[] } | FinanceInvoiceRecord[]>('/finance/invoices', { query: params })
  if (Array.isArray(res)) return res
  return (res as any)?.invoices || (res as any)?.data || []
}

export async function createFinanceInvoice(data: CreateInvoiceInput): Promise<FinanceInvoiceRecord> {
  return post<FinanceInvoiceRecord>('/finance/invoices', { body: data })
}

export async function approveFinanceInvoice(id: string): Promise<any> {
  return post<any>(`/finance/invoices/${encodeURIComponent(id)}/approve`)
}

export async function rejectFinanceInvoice(id: string, reason?: string): Promise<any> {
  return post<any>(`/finance/invoices/${encodeURIComponent(id)}/reject`, { body: { reason } })
}

export async function fetchFinancePayments(params?: QueryParams): Promise<FinancePaymentRecord[]> {
  const res = await get<{ payments: FinancePaymentRecord[] } | FinancePaymentRecord[]>('/finance/payments', { query: params })
  if (Array.isArray(res)) return res
  return (res as any)?.payments || (res as any)?.data || []
}

export async function recordFinancePayment(data: RecordPaymentInput): Promise<FinancePaymentRecord> {
  return post<FinancePaymentRecord>('/finance/payments', { body: data })
}

export async function verifyFinancePayment(id: string): Promise<any> {
  return post<any>(`/finance/payments/${encodeURIComponent(id)}/verify`)
}

export async function flagFinancePayment(id: string, reason: string): Promise<any> {
  return post<any>(`/finance/payments/${encodeURIComponent(id)}/flag`, { body: { reason } })
}

export async function fetchChartOfAccounts(): Promise<AccountHeadRecord[]> {
  const res = await get<AccountHeadRecord[]>('/finance/ledger/chart-of-accounts')
  return Array.isArray(res) ? res : (res as any)?.data || []
}

export async function createAccountHead(data: Partial<AccountHeadRecord>): Promise<AccountHeadRecord> {
  return post<AccountHeadRecord>('/finance/ledger/chart-of-accounts', { body: data })
}

export async function fetchJournalEntries(params?: QueryParams): Promise<any[]> {
  const res = await get<any[]>('/finance/ledger/journal-entries', { query: params })
  return Array.isArray(res) ? res : (res as any)?.data || []
}

export async function createJournalEntry(data: CreateJournalEntryInput): Promise<any> {
  return post<any>('/finance/ledger/journal-entries', { body: data })
}

export async function reverseJournalEntry(id: string, reason: string): Promise<any> {
  return post<any>(`/finance/ledger/journal-entries/${encodeURIComponent(id)}/reverse`, { body: { reason } })
}

export async function fetchTrialBalance(params?: QueryParams): Promise<TrialBalanceReport> {
  return get<TrialBalanceReport>('/finance/ledger/reports/trial-balance', { query: params })
}

export async function fetchProfitAndLoss(params?: QueryParams): Promise<ProfitAndLossReport> {
  return get<ProfitAndLossReport>('/finance/ledger/reports/profit-and-loss', { query: params })
}

export async function fetchGstSummary(params?: QueryParams): Promise<GstSummaryReport> {
  return get<GstSummaryReport>('/finance/ledger/reports/gst-summary', { query: params })
}

export async function fetchAccountingPeriods(): Promise<AccountingPeriodRecord[]> {
  const res = await get<AccountingPeriodRecord[]>('/finance/ledger/periods')
  return Array.isArray(res) ? res : (res as any)?.data || []
}

export async function lockAccountingPeriod(period: string, notes?: string): Promise<any> {
  return post<any>(`/finance/ledger/periods/${encodeURIComponent(period)}/lock`, { body: { notes } })
}

export async function unlockAccountingPeriod(period: string, reason?: string): Promise<any> {
  return post<any>(`/finance/ledger/periods/${encodeURIComponent(period)}/unlock`, { body: { reason } })
}

export async function fetchFinanceExpenses(params?: QueryParams): Promise<FinanceExpenseRecord[]> {
  const res = await get<FinanceExpenseRecord[]>('/finance/expenses', { query: params })
  return Array.isArray(res) ? res : (res as any)?.data || []
}

export async function createFinanceExpense(data: any): Promise<FinanceExpenseRecord> {
  return post<FinanceExpenseRecord>('/finance/expenses', { body: data })
}

export async function payFinanceExpense(id: string, data: { paymentMethod: string; reference: string }): Promise<any> {
  return post<any>(`/finance/expenses/${encodeURIComponent(id)}/pay`, { body: data })
}

export async function fetchPayrollRuns(params?: QueryParams): Promise<PayrollRunRecord[]> {
  const res = await get<PayrollRunRecord[]>('/finance/payroll/runs', { query: params })
  return Array.isArray(res) ? res : (res as any)?.data || []
}

export async function createPayrollRun(data: { periodMonth: string }): Promise<PayrollRunRecord> {
  return post<PayrollRunRecord>('/finance/payroll/runs', { body: data })
}

export async function approvePayrollRun(id: string): Promise<any> {
  return post<any>(`/finance/payroll/runs/${encodeURIComponent(id)}/approve`)
}

export async function disbursePayrollRun(id: string, data: { bankAccountId?: string }): Promise<any> {
  return post<any>(`/finance/payroll/runs/${encodeURIComponent(id)}/disburse`, { body: data })
}

export async function fetchFinanceRefunds(params?: QueryParams): Promise<FinanceRefundRecord[]> {
  const res = await get<FinanceRefundRecord[]>('/finance/refunds', { query: params })
  return Array.isArray(res) ? res : (res as any)?.data || []
}

export async function createFinanceRefund(data: any): Promise<FinanceRefundRecord> {
  return post<FinanceRefundRecord>('/finance/refunds', { body: data })
}

export async function reviewFinanceRefund(id: string, data: { verified: boolean; notes?: string }): Promise<any> {
  return post<any>(`/finance/refunds/${encodeURIComponent(id)}/review`, { body: data })
}

export async function adminApproveFinanceRefund(id: string): Promise<any> {
  return post<any>(`/finance/refunds/${encodeURIComponent(id)}/admin-approve`)
}

export async function disburseFinanceRefund(id: string, data: { utrReference: string; bankAccountId?: string }): Promise<any> {
  return post<any>(`/finance/refunds/${encodeURIComponent(id)}/disburse`, { body: data })
}

export async function fetchFinanceExceptions(): Promise<FinanceExceptionsSummary> {
  return get<FinanceExceptionsSummary>('/finance/exceptions')
}
