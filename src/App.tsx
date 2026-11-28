import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { SignInPage } from './features/shared/SignInPage';
import { RegisterOrganizationPage } from './features/shared/RegisterOrganizationPage';
import { VerifyEmailPage } from './features/shared/VerifyEmailPage';
import { AccessDeniedPage } from './features/shared/AccessDeniedPage';
import { PublicDocumentShareView } from './features/shared/PublicDocumentShareView';

// Admin Views (Core Production Module)
import { ExecutiveDashboard } from './features/admin/ExecutiveDashboard';
import { ProductMaster } from './features/admin/ProductMaster';
import { PricingPolicies } from './features/admin/PricingPolicies';
import { UserManagement } from './features/admin/UserManagement';
import { AdminStockOverview } from './features/admin/AdminStockOverview';
import { AdminOrdersView } from './features/admin/AdminOrdersView';
import { ApprovalsView } from './features/admin/ApprovalsView';
import { AdminFieldMarketingView } from './features/admin/AdminFieldMarketingView';
import { AuditLogsView } from './features/admin/AuditLogsView';
import { RegionsManagement } from './features/admin/RegionsManagement';
import { SalesDiscountMatrix } from './features/admin/SalesDiscountMatrix';
import { FieldExpensesSettlement } from './features/admin/FieldExpensesSettlement';
import { TargetsManagement } from './features/admin/TargetsManagement';
import { AllRolesActivityTracking } from './features/admin/AllRolesActivityTracking';
import { QuotationsManagement } from './features/admin/QuotationsManagement';
import { SalesPersonLedgers } from './features/admin/SalesPersonLedgers';
import { AdminInwardReceivingView } from './features/admin/AdminInwardReceivingView';
import { AdminSuppliersView } from './features/admin/AdminSuppliersView';
import { AdminWarehouseTransfersAudits } from './features/admin/AdminWarehouseTransfersAudits';
import { AdminCustomerCreditLedger } from './features/admin/AdminCustomerCreditLedger';
import { AdminSalesPerformanceCommissions } from './features/admin/AdminSalesPerformanceCommissions';
import { AdminOrganizationsOverview } from './features/admin/AdminOrganizationsOverview';
import { SubscriptionBillingView } from './features/admin/SubscriptionBillingView';
import { AdminAttendanceLeaveView } from './features/admin/AdminAttendanceLeaveView';
import { AdminInvoicesView } from './features/admin/AdminInvoicesView';
import { AdminDataHealthView } from './features/admin/AdminDataHealthView';
import { CustomersDirectoryView } from './features/shared/CustomersDirectoryView';
import { FinanceComingSoonView } from './features/shared/FinanceComingSoonView';
import { ServicePortalLayout } from './features/service/ServicePortalLayout';
import { RoleQueriesChatView } from './features/shared/RoleQueriesChatView';
import { DesignSystemShowcase } from './features/dev/DesignSystemShowcase';

// Dedicated Finance Role Portal Views
import { FinanceDashboard } from './features/finance/FinanceDashboard';
import { FinanceReceivablesPaymentsView } from './features/finance/FinanceReceivablesPaymentsView';
import { FinanceInvoicesQuotationsView } from './features/finance/FinanceInvoicesQuotationsView';
import { FinanceSuppliersPayablesView } from './features/finance/FinanceSuppliersPayablesView';
import { FinanceRefundsClaimsView } from './features/finance/FinanceRefundsClaimsView';
import { FinancePayrollAttendanceView } from './features/finance/FinancePayrollAttendanceView';
import { FinanceIncentivesSettlementsView } from './features/finance/FinanceIncentivesSettlementsView';
import { FinanceEmployeeExpensesView } from './features/finance/FinanceEmployeeExpensesView';
import { FinanceDeliveryCostsView } from './features/finance/FinanceDeliveryCostsView';
import { FinanceBudgetRequestsView } from './features/finance/FinanceBudgetRequestsView';
import { FinanceGeneralLedgerView } from './features/finance/FinanceGeneralLedgerView';
import { FinanceReportsAuditView } from './features/finance/FinanceReportsAuditView';
import { FinanceCompanyProfilesView } from './features/finance/FinanceCompanyProfilesView';
import { FinanceFixedAssetsView } from './features/finance/FinanceFixedAssetsView';
import { BillingSettingsView } from './features/finance/BillingSettingsView';
import { UserSecuritySettingsView } from './features/shared/UserSecuritySettingsView';
import { StandaloneDocumentPrintView } from './features/shared/StandaloneDocumentPrintView';
import { useErpStore } from './store/useErpStore';

import { RoleGuard } from './components/auth/RoleGuard';

// Dedicated Sales Role Portal (12-Page Standalone Workspace)
import { SalesPortalLayout } from './features/sales/SalesPortalLayout';

// Dedicated Store Keeper Role Portal (8 Workspaces)
import { StoreKeeperPortalLayout } from './features/store-manager/StoreKeeperPortalLayout';

// Dedicated Marketing Role Portal (Multi-Tier Hierarchical & Field Workspaces)
import { MarketingPortalLayout } from './features/marketing/MarketingPortalLayout';

// Dedicated Human Resources Role Portal (14 Workspaces)
import { HRPortalLayout } from './features/hr/HRPortalLayout';

const RoleBasedRedirect: React.FC = () => {
  const { currentRole } = useErpStore();
  if (currentRole === 'sales') return <Navigate to="/sales/dashboard" replace />;
  if (currentRole === 'store_manager') return <Navigate to="/store-manager/overview" replace />;
  if (currentRole === 'marketing') return <Navigate to="/marketing" replace />;
  if (currentRole === 'finance') return <Navigate to="/finance" replace />;
  if (currentRole === 'accountant') return <Navigate to="/finance/general-ledger" replace />;
  if (currentRole === 'service') return <Navigate to="/service" replace />;
  if (currentRole === 'hr') return <Navigate to="/hr" replace />;
  return <Navigate to="/admin/dashboard" replace />;
};

const AttendanceRedirect: React.FC = () => {
  const { currentRole } = useErpStore();
  if (currentRole === 'hr') return <Navigate to="/hr/attendance" replace />;
  if (currentRole === 'sales') return <Navigate to="/sales/attendance" replace />;
  return <Navigate to="/admin/attendance" replace />;
};

const EmployeesRedirect: React.FC = () => {
  const { currentRole } = useErpStore();
  if (currentRole === 'hr') return <Navigate to="/hr/employees" replace />;
  return <Navigate to="/admin/users" replace />;
};

const PerformanceRedirect: React.FC = () => {
  const { currentRole } = useErpStore();
  if (currentRole === 'hr') return <Navigate to="/hr/performance" replace />;
  return <Navigate to="/admin/sales-performance" replace />;
};

const LeavesRedirect: React.FC = () => {
  const { currentRole } = useErpStore();
  if (currentRole === 'hr') return <Navigate to="/hr/leave" replace />;
  return <Navigate to="/admin/leaves" replace />;
};

const PayrollRedirect: React.FC = () => {
  const { currentRole } = useErpStore();
  if (currentRole === 'hr') return <Navigate to="/hr/payroll" replace />;
  if (currentRole === 'finance') return <Navigate to="/finance/payroll" replace />;
  return <Navigate to="/admin/dashboard" replace />;
};

const PaymentsRedirect: React.FC = () => {
  const { currentRole } = useErpStore();
  if (currentRole === 'hr') return <Navigate to="/hr/payments" replace />;
  if (currentRole === 'finance' || currentRole === 'accountant') return <Navigate to="/finance/general-ledger" replace />;
  return <Navigate to="/admin/dashboard" replace />;
};

const RequestsRedirect: React.FC = () => {
  const { currentRole } = useErpStore();
  if (currentRole === 'hr') return <Navigate to="/hr/requests" replace />;
  if (currentRole === 'service') return <Navigate to="/service/requests" replace />;
  return <Navigate to="/admin/dashboard" replace />;
};

const SessionHydrator: React.FC = () => {
  const hydrateSessionFromToken = useErpStore((s) => s.hydrateSessionFromToken);
  useEffect(() => {
    void hydrateSessionFromToken();
  }, [hydrateSessionFromToken]);
  return null;
};

const AdminRouteGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <RoleGuard allowedRoles={['admin']}>{children}</RoleGuard>
);

const FinanceRouteGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <RoleGuard allowedRoles={['finance', 'accountant', 'admin']}>{children}</RoleGuard>
);

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <SessionHydrator />
      <Routes>
        {/* Public / Entry Routes */}
        <Route path="/dev/design-system" element={<DesignSystemShowcase />} />
        <Route path="/login" element={<SignInPage />} />
        <Route path="/register" element={<RegisterOrganizationPage />} />
        <Route path="/register-organization" element={<RegisterOrganizationPage />} />
        <Route path="/register-team" element={<RegisterOrganizationPage />} />
        <Route path="/create-organization" element={<RegisterOrganizationPage />} />
        <Route path="/create-team" element={<RegisterOrganizationPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/access-denied" element={<AccessDeniedPage />} />
        <Route path="/documents/share/:token" element={<PublicDocumentShareView />} />
        <Route path="/share/:token" element={<PublicDocumentShareView />} />

        {/* Authenticated Application Shell (All Roles: Admin, Sales, Store Keeper, Marketing, Finance, Service, HR) */}
        <Route
          path="/"
          element={
            <RoleGuard allowedRoles={['admin', 'sales', 'store_manager', 'marketing', 'finance', 'accountant', 'service', 'hr']}>
              <AppLayout />
            </RoleGuard>
          }
        >
          <Route index element={<RoleBasedRedirect />} />

          {/* Sales Role Workspaces */}
          <Route
            path="sales/*"
            element={
              <RoleGuard allowedRoles={['sales', 'admin']}>
                <SalesPortalLayout />
              </RoleGuard>
            }
          />
          <Route
            path="sales"
            element={
              <RoleGuard allowedRoles={['sales', 'admin']}>
                <SalesPortalLayout />
              </RoleGuard>
            }
          />

          {/* Store Keeper Role Workspaces (8 Workspaces) */}
          <Route
            path="store-manager/*"
            element={
              <RoleGuard allowedRoles={['store_manager', 'admin']}>
                <StoreKeeperPortalLayout />
              </RoleGuard>
            }
          />
          <Route path="store-manager" element={<Navigate to="/store-manager/overview" replace />} />
          <Route
            path="store/*"
            element={
              <RoleGuard allowedRoles={['store_manager', 'admin']}>
                <StoreKeeperPortalLayout />
              </RoleGuard>
            }
          />
          <Route path="store" element={<Navigate to="/store-manager/overview" replace />} />

          {/* Field Marketing Role Workspaces (6 Workspaces) */}
          <Route
            path="marketing/*"
            element={
              <RoleGuard allowedRoles={['marketing', 'admin']}>
                <MarketingPortalLayout />
              </RoleGuard>
            }
          />
          <Route
            path="marketing"
            element={
              <RoleGuard allowedRoles={['marketing', 'admin']}>
                <MarketingPortalLayout />
              </RoleGuard>
            }
          />

          {/* Finance Role Dedicated Portal */}
          <Route path="finance" element={<FinanceRouteGuard><FinanceDashboard /></FinanceRouteGuard>} />
          <Route path="finance/dashboard" element={<FinanceRouteGuard><FinanceDashboard /></FinanceRouteGuard>} />
          <Route path="finance/billing-settings" element={<FinanceRouteGuard><BillingSettingsView /></FinanceRouteGuard>} />
          <Route path="finance/companies" element={<Navigate to="/finance/billing-settings" replace />} />
          <Route path="finance/templates" element={<Navigate to="/finance/billing-settings" replace />} />
          <Route path="finance/profiles" element={<Navigate to="/finance/billing-settings" replace />} />
          <Route path="billing-settings" element={<Navigate to="/finance/billing-settings" replace />} />
          <Route path="finance/customers" element={<FinanceRouteGuard><CustomersDirectoryView role="finance" /></FinanceRouteGuard>} />
          <Route path="finance/dealers" element={<Navigate to="/finance/customers" replace />} />
          <Route path="finance/receivables" element={<FinanceRouteGuard><FinanceReceivablesPaymentsView /></FinanceRouteGuard>} />
          <Route path="finance/payments" element={<Navigate to="/finance/receivables" replace />} />
          <Route path="finance/invoices" element={<FinanceRouteGuard><FinanceInvoicesQuotationsView /></FinanceRouteGuard>} />
          <Route path="finance/quotations" element={<FinanceRouteGuard><FinanceInvoicesQuotationsView /></FinanceRouteGuard>} />
          <Route path="finance/stock" element={<FinanceRouteGuard><AdminStockOverview /></FinanceRouteGuard>} />
          <Route path="finance/inventory" element={<Navigate to="/finance/stock" replace />} />
          <Route path="finance/pricing" element={<FinanceRouteGuard><PricingPolicies /></FinanceRouteGuard>} />
          <Route path="finance/payables" element={<FinanceRouteGuard><FinanceSuppliersPayablesView /></FinanceRouteGuard>} />
          <Route path="finance/suppliers" element={<Navigate to="/finance/payables" replace />} />
          <Route path="finance/inward-receipts" element={<FinanceRouteGuard><AdminInwardReceivingView /></FinanceRouteGuard>} />
          <Route path="finance/inward" element={<Navigate to="/finance/inward-receipts" replace />} />
          <Route path="finance/damage-desk" element={<Navigate to="/finance/inward-receipts" replace />} />
          <Route path="finance/refunds" element={<FinanceRouteGuard><FinanceRefundsClaimsView /></FinanceRouteGuard>} />
          <Route path="finance/claims" element={<Navigate to="/finance/refunds" replace />} />
          <Route path="finance/payroll" element={<FinanceRouteGuard><FinancePayrollAttendanceView /></FinanceRouteGuard>} />
          <Route path="finance/attendance" element={<FinanceRouteGuard><FinancePayrollAttendanceView /></FinanceRouteGuard>} />
          <Route path="finance/incentives" element={<FinanceRouteGuard><FinanceIncentivesSettlementsView /></FinanceRouteGuard>} />
          <Route path="finance/settlements" element={<Navigate to="/finance/incentives" replace />} />
          <Route path="finance/expenses" element={<FinanceRouteGuard><FinanceEmployeeExpensesView /></FinanceRouteGuard>} />
          <Route path="finance/delivery-costs" element={<FinanceRouteGuard><FinanceDeliveryCostsView /></FinanceRouteGuard>} />
          <Route path="finance/logistics" element={<Navigate to="/finance/delivery-costs" replace />} />
          <Route path="finance/budget-requests" element={<FinanceRouteGuard><FinanceBudgetRequestsView /></FinanceRouteGuard>} />
          <Route path="finance/fixed-assets" element={<FinanceRouteGuard><FinanceFixedAssetsView /></FinanceRouteGuard>} />
          <Route path="finance/assets" element={<Navigate to="/finance/fixed-assets" replace />} />
          <Route path="finance/day-book" element={<FinanceRouteGuard><FinanceGeneralLedgerView initialTab="day_book" /></FinanceRouteGuard>} />
          <Route path="finance/journal-vouchers" element={<FinanceRouteGuard><FinanceGeneralLedgerView initialTab="journal" /></FinanceRouteGuard>} />
          <Route path="finance/journal" element={<FinanceRouteGuard><FinanceGeneralLedgerView initialTab="journal" /></FinanceRouteGuard>} />
          <Route path="finance/cash-bank-book" element={<FinanceRouteGuard><FinanceGeneralLedgerView initialTab="reconciliation" /></FinanceRouteGuard>} />
          <Route path="finance/bank-book" element={<FinanceRouteGuard><FinanceGeneralLedgerView initialTab="reconciliation" /></FinanceRouteGuard>} />
          <Route path="finance/period-lock" element={<FinanceRouteGuard><FinanceGeneralLedgerView initialTab="period_close" /></FinanceRouteGuard>} />
          <Route path="finance/gst-center" element={<FinanceRouteGuard><FinanceReportsAuditView initialTab="gst_tax_center" /></FinanceRouteGuard>} />
          <Route path="finance/tax" element={<FinanceRouteGuard><FinanceReportsAuditView initialTab="gst_tax_center" /></FinanceRouteGuard>} />
          <Route path="finance/general-ledger" element={<FinanceRouteGuard><FinanceGeneralLedgerView /></FinanceRouteGuard>} />
          <Route path="finance/ledger" element={<Navigate to="/finance/general-ledger" replace />} />
          <Route path="finance/reports" element={<FinanceRouteGuard><FinanceReportsAuditView /></FinanceRouteGuard>} />
          <Route path="finance/audit-trail" element={<FinanceRouteGuard><FinanceReportsAuditView initialTab="audit_trail" /></FinanceRouteGuard>} />

          {/* Service Role Dedicated Portal (Coming Soon Experience) */}
          <Route
            path="service/*"
            element={
              <RoleGuard allowedRoles={['service', 'admin']}>
                <ServicePortalLayout />
              </RoleGuard>
            }
          />
          <Route
            path="service"
            element={
              <RoleGuard allowedRoles={['service', 'admin']}>
                <ServicePortalLayout />
              </RoleGuard>
            }
          />

          {/* Service Department Direct Shortcuts */}
          <Route path="service-requests" element={<Navigate to="/service/service-requests" replace />} />
          <Route path="work-assignment" element={<Navigate to="/service/service-requests/work-assignment" replace />} />
          <Route path="service-execution" element={<Navigate to="/service/service-execution" replace />} />
          <Route path="service-billing" element={<Navigate to="/service/service-billing" replace />} />
          <Route path="service-history" element={<Navigate to="/service/service-history" replace />} />
          <Route path="my-scheduled" element={<Navigate to="/service/action-plan/my-schedule" replace />} />
          <Route path="my-schedule" element={<Navigate to="/service/action-plan/my-schedule" replace />} />
          <Route path="team-schedule" element={<Navigate to="/service/action-plan/team-schedule" replace />} />
          <Route path="warranty-amc" element={<Navigate to="/service/customers/warranty-amc" replace />} />

          {/* Human Resources Role Portal (14 Workspaces) */}
          <Route
            path="hr/*"
            element={
              <RoleGuard allowedRoles={['hr', 'admin']}>
                <HRPortalLayout />
              </RoleGuard>
            }
          />
          <Route
            path="hr"
            element={
              <RoleGuard allowedRoles={['hr', 'admin']}>
                <HRPortalLayout />
              </RoleGuard>
            }
          />

          {/* Admin Core Production Routes */}
          <Route path="admin/dashboard" element={<AdminRouteGuard><ExecutiveDashboard /></AdminRouteGuard>} />
          <Route path="admin/finance" element={<Navigate to="/finance" replace />} />
          <Route path="admin/products" element={<AdminRouteGuard><ProductMaster /></AdminRouteGuard>} />
          <Route path="admin/pricing-policies" element={<AdminRouteGuard><PricingPolicies /></AdminRouteGuard>} />
          <Route path="admin/discounts" element={<AdminRouteGuard><SalesDiscountMatrix /></AdminRouteGuard>} />
          <Route path="admin/discount-matrix" element={<Navigate to="/admin/discounts" replace />} />
          <Route path="discounts" element={<Navigate to="/admin/discounts" replace />} />
          <Route path="admin/users" element={<AdminRouteGuard><UserManagement /></AdminRouteGuard>} />
          <Route path="users" element={<Navigate to="/admin/users" replace />} />
          <Route path="employees" element={<EmployeesRedirect />} />
          <Route path="admin/organizations" element={<AdminRouteGuard><AdminOrganizationsOverview /></AdminRouteGuard>} />
          <Route path="admin/organization" element={<Navigate to="/admin/organizations" replace />} />
          <Route path="organization" element={<Navigate to="/admin/organizations" replace />} />
          <Route path="admin/create-organization" element={<Navigate to="/admin/organizations" replace />} />
          <Route path="admin/customers" element={<AdminRouteGuard><CustomersDirectoryView role="admin" /></AdminRouteGuard>} />
          <Route path="customers" element={<Navigate to="/admin/customers" replace />} />
          <Route path="admin/targets" element={<AdminRouteGuard><TargetsManagement /></AdminRouteGuard>} />
          <Route path="targets" element={<Navigate to="/admin/targets" replace />} />
          <Route path="admin/regions" element={<AdminRouteGuard><RegionsManagement /></AdminRouteGuard>} />
          <Route path="admin/stock" element={<AdminRouteGuard><AdminStockOverview /></AdminRouteGuard>} />
          <Route path="admin/suppliers" element={<AdminRouteGuard><AdminSuppliersView /></AdminRouteGuard>} />
          <Route path="suppliers" element={<Navigate to="/admin/suppliers" replace />} />
          <Route path="admin/inward-receipts" element={<AdminRouteGuard><AdminInwardReceivingView /></AdminRouteGuard>} />
          <Route path="admin/grn" element={<Navigate to="/admin/inward-receipts" replace />} />
          <Route path="inward" element={<Navigate to="/admin/inward-receipts" replace />} />
          <Route path="admin/transfers-audits" element={<AdminRouteGuard><AdminWarehouseTransfersAudits /></AdminRouteGuard>} />
          <Route path="admin/transfers" element={<Navigate to="/admin/transfers-audits" replace />} />
          <Route path="transfers" element={<Navigate to="/admin/transfers-audits" replace />} />
          <Route path="admin/orders" element={<AdminRouteGuard><AdminOrdersView /></AdminRouteGuard>} />
          <Route path="orders" element={<Navigate to="/admin/orders" replace />} />
          <Route path="admin/quotations" element={<AdminRouteGuard><QuotationsManagement /></AdminRouteGuard>} />
          <Route path="quotations" element={<Navigate to="/admin/quotations" replace />} />
          <Route path="admin/sales-ledger" element={<AdminRouteGuard><SalesPersonLedgers /></AdminRouteGuard>} />
          <Route path="admin/collections-ledger" element={<Navigate to="/admin/sales-ledger" replace />} />
          <Route path="sales-ledger" element={<Navigate to="/admin/sales-ledger" replace />} />
          <Route path="admin/customer-credit" element={<AdminRouteGuard><AdminCustomerCreditLedger /></AdminRouteGuard>} />
          <Route path="admin/credit" element={<Navigate to="/admin/customer-credit" replace />} />
          <Route path="credit" element={<Navigate to="/admin/customer-credit" replace />} />
          <Route path="admin/sales-performance" element={<AdminRouteGuard><AdminSalesPerformanceCommissions /></AdminRouteGuard>} />
          <Route path="admin/commissions" element={<Navigate to="/admin/sales-performance" replace />} />
          <Route path="performance" element={<PerformanceRedirect />} />
          <Route path="admin/approvals" element={<AdminRouteGuard><ApprovalsView /></AdminRouteGuard>} />
          <Route path="admin/field-marketing" element={<AdminRouteGuard><AdminFieldMarketingView /></AdminRouteGuard>} />
          <Route path="admin/expenses" element={<AdminRouteGuard><FieldExpensesSettlement /></AdminRouteGuard>} />
          <Route path="admin/settlements" element={<Navigate to="/admin/expenses" replace />} />
          <Route path="admin/activity" element={<AdminRouteGuard><AllRolesActivityTracking /></AdminRouteGuard>} />
          <Route path="admin/activity-tracking" element={<Navigate to="/admin/activity" replace />} />
          <Route path="activity" element={<Navigate to="/admin/activity" replace />} />
          <Route path="admin/period-lock" element={<AdminRouteGuard><FinanceGeneralLedgerView initialTab="period_close" /></AdminRouteGuard>} />
          <Route path="admin/system-health" element={<Navigate to="/admin/data-health" replace />} />
          <Route path="admin/security" element={<AdminRouteGuard><UserSecuritySettingsView /></AdminRouteGuard>} />
          <Route path="admin/mfa" element={<Navigate to="/admin/security" replace />} />
          <Route path="admin/sessions" element={<Navigate to="/admin/security" replace />} />
          <Route path="settings/security" element={<UserSecuritySettingsView />} />
          <Route path="settings/mfa" element={<Navigate to="/settings/security" replace />} />
          <Route path="settings/sessions" element={<Navigate to="/settings/security" replace />} />
          <Route path="security" element={<Navigate to="/settings/security" replace />} />
          <Route path="admin/data-health" element={<RoleGuard allowedRoles={['admin']}><AdminDataHealthView /></RoleGuard>} />
          <Route path="admin/health" element={<Navigate to="/admin/data-health" replace />} />
          <Route path="data-health" element={<Navigate to="/admin/data-health" replace />} />
          <Route path="admin/audit-logs" element={<RoleGuard allowedRoles={['admin']}><AuditLogsView /></RoleGuard>} />
          <Route path="admin/subscription" element={<RoleGuard allowedRoles={['admin']}><SubscriptionBillingView /></RoleGuard>} />
          <Route path="subscription" element={<Navigate to="/admin/subscription" replace />} />
          <Route path="admin/invoices" element={<AdminRouteGuard><AdminInvoicesView /></AdminRouteGuard>} />
          <Route path="invoices" element={<Navigate to="/admin/invoices" replace />} />
          <Route path="admin/billing-settings" element={<AdminRouteGuard><BillingSettingsView /></AdminRouteGuard>} />
          <Route path="admin/billing" element={<Navigate to="/admin/billing-settings" replace />} />
          <Route path="billing" element={<Navigate to="/admin/invoices" replace />} />
          <Route path="admin/attendance" element={<AdminRouteGuard><AdminAttendanceLeaveView /></AdminRouteGuard>} />
          <Route path="admin/leaves" element={<AdminRouteGuard><AdminAttendanceLeaveView /></AdminRouteGuard>} />
          <Route path="attendance" element={<AttendanceRedirect />} />
          <Route path="leaves" element={<LeavesRedirect />} />
          <Route path="leave" element={<LeavesRedirect />} />
          <Route path="payroll" element={<PayrollRedirect />} />
          <Route path="contracts" element={<Navigate to="/hr/contracts" replace />} />
          <Route path="contracts/:id" element={<Navigate to="/hr/contracts" replace />} />
          <Route path="recruitment" element={<Navigate to="/hr/recruitment" replace />} />
          <Route path="onboarding" element={<Navigate to="/hr/onboarding" replace />} />
          <Route path="offboarding" element={<Navigate to="/hr/offboarding" replace />} />
          <Route path="payments" element={<PaymentsRedirect />} />
          <Route path="requests" element={<RequestsRedirect />} />

          {/* Universal Document Printing & PDF Engine */}
          <Route path="documents/print" element={<StandaloneDocumentPrintView />} />
          <Route path="print" element={<StandaloneDocumentPrintView />} />
          <Route path="print/:docType" element={<StandaloneDocumentPrintView />} />
          <Route path="print/:docType/:docId" element={<StandaloneDocumentPrintView />} />

          {/* Role Queries & Helpdesk Chat Module (All Roles) */}
          <Route path="queries" element={<RoleQueriesChatView />} />
          <Route path="chat" element={<RoleQueriesChatView />} />
          <Route path="admin/queries" element={<RoleQueriesChatView roleContext="admin" />} />
          <Route path="admin/chat" element={<Navigate to="/admin/queries" replace />} />
          <Route path="service/queries" element={<RoleQueriesChatView roleContext="service" />} />
          <Route path="service/chat" element={<Navigate to="/service/queries" replace />} />
          <Route path="finance/queries" element={<RoleQueriesChatView roleContext="finance" />} />
          <Route path="finance/chat" element={<Navigate to="/finance/queries" replace />} />
          <Route path="hr/queries" element={<RoleQueriesChatView roleContext="hr" />} />
          <Route path="hr/chat" element={<Navigate to="/hr/queries" replace />} />

          {/* Legacy / Direct shortcuts */}
          <Route path="admin/sales/*" element={<Navigate to="/sales" replace />} />
          <Route path="admin/sales" element={<Navigate to="/sales" replace />} />
          <Route path="approvals" element={<Navigate to="/admin/approvals" replace />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
