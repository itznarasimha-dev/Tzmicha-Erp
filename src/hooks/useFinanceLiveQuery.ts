import { useState, useEffect, useCallback, useRef } from 'react';
import {
  fetchFinanceDashboardKpis,
  fetchFinanceInvoices,
  createFinanceInvoice,
  approveFinanceInvoice,
  rejectFinanceInvoice,
  fetchFinancePayments,
  recordFinancePayment,
  verifyFinancePayment,
  flagFinancePayment,
  fetchChartOfAccounts,
  createAccountHead,
  fetchJournalEntries,
  createJournalEntry,
  reverseJournalEntry,
  fetchTrialBalance,
  fetchProfitAndLoss,
  fetchGstSummary,
  fetchAccountingPeriods,
  lockAccountingPeriod,
  unlockAccountingPeriod,
  fetchFinanceExpenses,
  createFinanceExpense,
  payFinanceExpense,
  fetchPayrollRuns,
  createPayrollRun,
  approvePayrollRun,
  disbursePayrollRun,
  fetchFinanceRefunds,
  createFinanceRefund,
  reviewFinanceRefund,
  adminApproveFinanceRefund,
  disburseFinanceRefund,
  fetchFinanceExceptions,
  type FinanceDashboardKpis,
  type FinanceInvoiceRecord,
  type FinancePaymentRecord,
  type AccountHeadRecord,
  type TrialBalanceReport,
  type ProfitAndLossReport,
  type GstSummaryReport,
  type AccountingPeriodRecord,
  type FinanceExpenseRecord,
  type PayrollRunRecord,
  type FinanceRefundRecord,
  type FinanceExceptionsSummary,
} from '../lib/api/finance';

/**
 * Live Finance Dashboard Hook
 * Aggregates net invoiced revenue, cash collections, and exceptions directly from the database.
 */
export function useFinanceDashboardLive(pollIntervalMs = 30000) {
  const [kpis, setKpis] = useState<FinanceDashboardKpis | null>(null);
  const [exceptions, setExceptions] = useState<FinanceExceptionsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const isMounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [kpiRes, excRes] = await Promise.all([
        fetchFinanceDashboardKpis().catch((err) => {
          console.warn('Dashboard KPIs error:', err.message);
          return null;
        }),
        fetchFinanceExceptions().catch(() => null),
      ]);

      if (isMounted.current) {
        if (kpiRes) setKpis(kpiRes);
        if (excRes) setExceptions(excRes);
        setLastUpdated(new Date().toLocaleTimeString());
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err?.message || 'Failed to fetch financial metrics from database');
      }
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;
    refresh();

    const interval = setInterval(refresh, pollIntervalMs);
    return () => {
      isMounted.current = false;
      clearInterval(interval);
    };
  }, [refresh, pollIntervalMs]);

  return {
    kpis,
    exceptions,
    loading,
    error,
    lastUpdated,
    refresh,
  };
}

/**
 * Live Finance Invoices Hook
 */
export function useFinanceInvoicesLive() {
  const [invoices, setInvoices] = useState<FinanceInvoiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchFinanceInvoices();
      if (isMounted.current) {
        setInvoices(data);
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err?.message || 'Failed to fetch invoices from database');
      }
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;
    refresh();
    return () => {
      isMounted.current = false;
    };
  }, [refresh]);

  const addInvoice = async (input: any) => {
    const created = await createFinanceInvoice(input);
    setInvoices((prev) => [created, ...prev]);
    return created;
  };

  const approve = async (id: string) => {
    await approveFinanceInvoice(id);
    setInvoices((prev) => prev.map((inv) => (inv.id === id ? { ...inv, status: 'issued' as const } : inv)));
  };

  const reject = async (id: string, reason?: string) => {
    await rejectFinanceInvoice(id, reason);
    setInvoices((prev) => prev.map((inv) => (inv.id === id ? { ...inv, status: 'cancelled' as const } : inv)));
  };

  return {
    invoices,
    loading,
    error,
    refresh,
    addInvoice,
    approve,
    reject,
  };
}

/**
 * Live Finance Payments & Receipts Hook
 */
export function useFinancePaymentsLive() {
  const [payments, setPayments] = useState<FinancePaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchFinancePayments();
      if (isMounted.current) {
        setPayments(data);
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err?.message || 'Failed to fetch receipts from database');
      }
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;
    refresh();
    return () => {
      isMounted.current = false;
    };
  }, [refresh]);

  const addPayment = async (input: any) => {
    const created = await recordFinancePayment(input);
    setPayments((prev) => [created, ...prev]);
    return created;
  };

  const verify = async (id: string) => {
    await verifyFinancePayment(id);
    setPayments((prev) => prev.map((p) => (p.id === id ? { ...p, status: 'verified' as const } : p)));
  };

  const flag = async (id: string, reason: string) => {
    await flagFinancePayment(id, reason);
    setPayments((prev) => prev.map((p) => (p.id === id ? { ...p, status: 'flagged' as const } : p)));
  };

  return {
    payments,
    loading,
    error,
    refresh,
    addPayment,
    verify,
    flag,
  };
}

/**
 * Live Finance Ledger & Reports Hook
 */
export function useFinanceLedgerLive() {
  const [chartOfAccounts, setChartOfAccounts] = useState<AccountHeadRecord[]>([]);
  const [periods, setPeriods] = useState<AccountingPeriodRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [coa, prds] = await Promise.all([
        fetchChartOfAccounts().catch(() => []),
        fetchAccountingPeriods().catch(() => []),
      ]);
      if (isMounted.current) {
        setChartOfAccounts(coa);
        setPeriods(prds);
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err?.message || 'Failed to fetch accounting ledger from database');
      }
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;
    refresh();
    return () => {
      isMounted.current = false;
    };
  }, [refresh]);

  const addAccount = async (input: any) => {
    const created = await createAccountHead(input);
    setChartOfAccounts((prev) => [...prev, created]);
    return created;
  };

  const addJournal = async (input: any) => {
    return createJournalEntry(input);
  };

  const reverseJournal = async (id: string, reason: string) => {
    return reverseJournalEntry(id, reason);
  };

  const lock = async (period: string, notes?: string) => {
    await lockAccountingPeriod(period, notes);
    setPeriods((prev) => prev.map((p) => (p.period === period ? { ...p, status: 'locked' as const } : p)));
  };

  const unlock = async (period: string, reason?: string) => {
    await unlockAccountingPeriod(period, reason);
    setPeriods((prev) => prev.map((p) => (p.period === period ? { ...p, status: 'open' as const } : p)));
  };

  return {
    chartOfAccounts,
    periods,
    loading,
    error,
    refresh,
    addAccount,
    addJournal,
    reverseJournal,
    lock,
    unlock,
  };
}
