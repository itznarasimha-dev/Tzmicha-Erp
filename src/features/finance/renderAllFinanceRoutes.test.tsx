import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { useErpStore } from '../../store/useErpStore';
import { AppLayout } from '../../components/layout/AppLayout';
import { FinanceDashboard } from './FinanceDashboard';
import { FinanceReceivablesPaymentsView } from './FinanceReceivablesPaymentsView';
import { FinanceInvoicesQuotationsView } from './FinanceInvoicesQuotationsView';
import { FinanceSuppliersPayablesView } from './FinanceSuppliersPayablesView';
import { FinanceRefundsClaimsView } from './FinanceRefundsClaimsView';
import { FinancePayrollAttendanceView } from './FinancePayrollAttendanceView';
import { FinanceIncentivesSettlementsView } from './FinanceIncentivesSettlementsView';
import { FinanceEmployeeExpensesView } from './FinanceEmployeeExpensesView';
import { FinanceDeliveryCostsView } from './FinanceDeliveryCostsView';
import { FinanceBudgetRequestsView } from './FinanceBudgetRequestsView';
import { FinanceFixedAssetsView } from './FinanceFixedAssetsView';
import { FinanceGeneralLedgerView } from './FinanceGeneralLedgerView';
import { FinanceReportsAuditView } from './FinanceReportsAuditView';
import { BillingSettingsView } from './BillingSettingsView';

describe('Finance routes inside AppLayout smoke test', () => {
  beforeEach(() => {
    useErpStore.setState({
      isAuthenticated: true,
      currentRole: 'finance',
      currentUser: {
        id: 'usr-fin-test',
        name: 'Finance Controller',
        email: 'cfo@apexflow-test.local',
        role: 'finance',
        avatar: '',
        phone: '',
        status: 'active',
        assignedRegionId: 'all',
        maxDiscountPercent: 15,
        walletBalance: 0,
      },
    });
  });

  const routes = [
    { path: '/finance', Component: FinanceDashboard },
    { path: '/finance/dashboard', Component: FinanceDashboard },
    { path: '/finance/billing-settings', Component: BillingSettingsView },
    { path: '/finance/receivables', Component: FinanceReceivablesPaymentsView },
    { path: '/finance/invoices', Component: FinanceInvoicesQuotationsView },
    { path: '/finance/quotations', Component: FinanceInvoicesQuotationsView },
    { path: '/finance/payables', Component: FinanceSuppliersPayablesView },
    { path: '/finance/refunds', Component: FinanceRefundsClaimsView },
    { path: '/finance/payroll', Component: FinancePayrollAttendanceView },
    { path: '/finance/attendance', Component: FinancePayrollAttendanceView },
    { path: '/finance/incentives', Component: FinanceIncentivesSettlementsView },
    { path: '/finance/expenses', Component: FinanceEmployeeExpensesView },
    { path: '/finance/delivery-costs', Component: FinanceDeliveryCostsView },
    { path: '/finance/budget-requests', Component: FinanceBudgetRequestsView },
    { path: '/finance/fixed-assets', Component: FinanceFixedAssetsView },
    { path: '/finance/general-ledger', Component: FinanceGeneralLedgerView },
    { path: '/finance/reports', Component: FinanceReportsAuditView },
  ];

  for (const { path, Component } of routes) {
    it(`renders route ${path} inside AppLayout with non-empty content`, () => {
      const { container } = render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/" element={<AppLayout />}>
              <Route path={path.replace(/^\//, '')} element={<Component />} />
            </Route>
          </Routes>
        </MemoryRouter>
      );
      expect(container).toBeDefined();
      expect(container.innerHTML.length).toBeGreaterThan(100);
    });
  }
});
