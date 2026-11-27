/**
 * fetchLiveDataFromApi — loads all live data from the backend API into Zustand store.
 * Called after login and on session hydration.
 * Each fetch is independent; failures are silently skipped to avoid blocking the UI.
 */

import { apiClient, ApiError } from '../api/client';
import {
  mapApiCustomerToStore,
  mapApiProductToStore,
  mapApiBatchToStore,
  mapApiSalesOrderToStore,
  mapApiQuotationToStore,
  mapApiInvoiceToStore,
  mapApiLeaveToStore,
  mapApiExpenseToStore,
  mapApiAuditLogToStore,
} from './apiSyncHelpers';
import type { Region, Warehouse, User, Supplier, Notification } from '../types';

async function safe<T>(
  label: string,
  fn: () => Promise<T>,
  fallback: T,
  failures: string[]
): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
      return fallback;
    }
    const detail = err instanceof Error ? err.message : 'Request failed';
    failures.push(`${label}: ${detail}`);
    return fallback;
  }
}

function mapRegion(r: any): Region {
  return {
    id: String(r.id),
    name: String(r.name || ''),
    code: String(r.code || ''),
    state: String(r.state || ''),
    currency: String(r.currency || 'INR'),
    headquarters: String(r.headquarters || r.name || ''),
    activeWarehousesCount: Number(r.warehousesCount ?? r.activeWarehousesCount ?? 0),
  };
}

function mapWarehouse(w: any): Warehouse {
  return {
    id: String(w.id),
    regionId: String(w.regionId || ''),
    code: String(w.code || ''),
    name: String(w.name || ''),
    address: String(w.address || ''),
    capacitySqFt: Number(w.capacitySqFt ?? w.capacity ?? 0),
    managerId: w.managerId ? String(w.managerId) : undefined,
    managerName: w.managerName ? String(w.managerName) : undefined,
    locations: [],
  };
}

function mapUser(u: any): User {
  return {
    id: String(u.id),
    name: String(u.name || ''),
    email: String(u.email || ''),
    role: u.role as any,
    salesSubRole: u.salesSubRole,
    marketingSubRole: u.marketingSubRole,
    serviceSubRole: u.serviceSubRole,
    financeSubRole: u.financeSubRole,
    employeeId: String(u.employeeCode || u.employeeId || ''),
    department: u.department,
    designation: u.designation || u.roleName,
    status: u.status || 'active',
    avatar: u.avatar || '',
    phone: u.phone || '',
    assignedRegionId: String(u.regionId || 'all'),
    maxDiscountPercent: Number(u.maxDiscountPercent ?? 10),
    walletBalance: Number(u.walletBalance ?? 0),
    teamId: u.teamId,
    organizationId: u.organizationId || u.orgId,
  };
}

function mapSupplier(s: any): Supplier {
  return {
    id: String(s.id),
    code: String(s.code || ''),
    name: String(s.name || ''),
    contactPerson: s.contactPerson || '',
    phone: s.phone || '',
    email: s.email || '',
    address: s.address || '',
    gstin: s.gstin || '',
    paymentTerms: s.paymentTerms || 'Net 30',
    status: s.status || 'active',
    createdAt: s.createdAt || new Date().toISOString().split('T')[0],
    totalPurchasesAmount: Number(s.totalPurchasesAmount ?? 0),
    outstandingPayable: Number(s.outstandingPayable ?? 0),
  };
}

function mapNotification(n: any): Notification {
  return {
    id: String(n.id),
    userId: String(n.userId || 'all'),
    title: String(n.title || ''),
    message: String(n.message || ''),
    type: (n.type || 'info') as Notification['type'],
    read: Boolean(n.isRead),
    createdAt: String(n.createdAt || new Date().toISOString()),
    actionUrl: n.actionUrl || undefined,
  };
}

export async function fetchAllLiveData(set: any, get: any) {
  const auth = get().currentUser;
  if (!auth?.id) return;

  const failures: string[] = [];
  const role = get().currentRole;
  const isAdmin = role === 'admin';
  const isSales = role === 'sales';
  const isStore = role === 'store_manager';
  const isMarketing = role === 'marketing';
  const isFinance = role === 'finance' || role === 'accountant';
  const isHR = role === 'hr';

  // Always fetch: regions, warehouses, users, notifications
  const [regions, warehouses, users, notifications] = await Promise.all([
    safe('Regions', () => apiClient.get<any>('/admin/regions').then(r => (Array.isArray(r) ? r : r?.data ?? r?.regions ?? []).map(mapRegion)), [], failures),
    safe('Warehouses', () => apiClient.get<any>('/admin/warehouses').then(r => (Array.isArray(r) ? r : r?.data ?? r?.warehouses ?? []).map(mapWarehouse)), [], failures),
    safe('Users', () => apiClient.get<any>('/admin/users').then(r => (Array.isArray(r) ? r : r?.data ?? r?.users ?? []).map(mapUser)), [], failures),
    safe('Notifications', () => apiClient.get<any>('/notifications').then(r => (Array.isArray(r) ? r : r?.data ?? r?.notifications ?? []).map(mapNotification)), [], failures),
  ]);

  set({ regions, warehouses, users, notifications });

  // Products — all roles need this
  const products = await safe(
    'Products',
    () => apiClient.get<any>('/admin/products').then(r => (Array.isArray(r) ? r : r?.data ?? r?.products ?? []).map(mapApiProductToStore)),
    [],
    failures
  );
  set({ products });

  // Customers
  if (isAdmin || isSales || isFinance) {
    const customers = await safe(
      'Customers',
      () => apiClient.get<any>('/sales/customers').then(r => (Array.isArray(r) ? r : r?.data ?? r?.customers ?? []).map(mapApiCustomerToStore)),
      [],
      failures
    );
    set({ customers });
  }

  // Sales Orders + Quotations + Invoices
  if (isAdmin || isSales || isFinance || isStore) {
    const [orders, quotations, invoices] = await Promise.all([
      safe('Sales Orders', () => apiClient.get<any>('/sales/orders').then(r => (Array.isArray(r) ? r : r?.data ?? r?.orders ?? []).map(mapApiSalesOrderToStore)), [], failures),
      safe('Quotations', () => apiClient.get<any>('/sales/quotations').then(r => (Array.isArray(r) ? r : r?.data ?? r?.quotations ?? []).map(mapApiQuotationToStore)), [], failures),
      safe('Invoices', () => apiClient.get<any>('/finance/invoices').then(r => (Array.isArray(r) ? r : r?.data ?? r?.invoices ?? []).map(mapApiInvoiceToStore)), [], failures),
    ]);
    set({ salesOrders: orders, quotations, invoices });
  }

  // Inventory batches + stock movements
  if (isAdmin || isStore || isSales) {
    const batches = await safe(
      'Inventory',
      () => apiClient.get<any>('/store/inventory').then(r => (Array.isArray(r) ? r : r?.data ?? r?.batches ?? []).map(mapApiBatchToStore)),
      [],
      failures
    );
    set({ batches });
  }

  // Suppliers + Purchase Orders
  if (isAdmin || isStore) {
    const [suppliers, purchaseOrders] = await Promise.all([
      safe('Suppliers', () => apiClient.get<any>('/admin/suppliers').then(r => (Array.isArray(r) ? r : r?.data ?? r?.suppliers ?? []).map(mapSupplier)), [], failures),
      safe('Purchase Orders', () => apiClient.get<any>('/store/purchase-orders').then(r => (Array.isArray(r) ? r : r?.data ?? r?.purchaseOrders ?? [])), [], failures),
    ]);
    set({ suppliers, purchaseOrders });
  }

  // HR data
  if (isAdmin || isHR) {
    const [leaveRequests, expenseClaims, auditLogs] = await Promise.all([
      safe('HR Leaves', () => apiClient.get<any>('/hr/leaves').then(r => (Array.isArray(r) ? r : r?.data ?? r?.leaves ?? []).map(mapApiLeaveToStore)), [], failures),
      safe('HR Expenses', () => apiClient.get<any>('/hr/expenses').then(r => (Array.isArray(r) ? r : r?.data ?? r?.claims ?? []).map(mapApiExpenseToStore)), [], failures),
      safe('Audit Logs', () => apiClient.get<any>('/admin/audit-logs').then(r => (Array.isArray(r) ? r : r?.data ?? r?.logs ?? []).map(mapApiAuditLogToStore)), [], failures),
    ]);
    set({ leaveRequests, expenseClaims, auditLogs });
  }

  // Self attendance for all roles
  const attendanceRecords = await safe(
    'Attendance',
    () => apiClient.get<any>('/hr/attendance').then(r => {
      const rows = Array.isArray(r) ? r : r?.data ?? r?.records ?? [];
      return rows.map((a: any) => ({
        id: String(a.id),
        userId: String(a.userId || auth.id),
        employeeId: String(a.employeeId || auth.employeeId || ''),
        employeeName: String(a.employeeName || auth.name || ''),
        date: String(a.date || a.attendanceDate || ''),
        checkInTime: a.checkIn ? new Date(a.checkIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : undefined,
        checkOutTime: a.checkOut ? new Date(a.checkOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : undefined,
        status: (a.status || 'present').toLowerCase() as any,
        planOfAction: a.planOfAction || undefined,
        planOfActionItems: a.planOfActionItems || [],
        planStatus: a.planStatus || 'planned',
        poaProgressPercent: Number(a.poaProgressPercent ?? 0),
        supervisorFeedback: a.supervisorFeedback || undefined,
        notes: a.note || undefined,
        linkedLeaveId: a.linkedLeaveId || undefined,
      }));
    }),
    [],
    failures
  );
  set({ attendanceRecords });

  // Marketing data
  if (isAdmin || isMarketing) {
    const [fieldVisits, marketSurveys, marketingTargets] = await Promise.all([
      safe('Field Visits', () => apiClient.get<any>('/marketing/field/visits').then(r => Array.isArray(r) ? r : r?.data ?? r?.visits ?? []), [], failures),
      safe('Market Surveys', () => apiClient.get<any>('/marketing/field/surveys').then(r => Array.isArray(r) ? r : r?.data ?? r?.surveys ?? []), [], failures),
      safe('Marketing Targets', () => apiClient.get<any>('/marketing/targets').then(r => Array.isArray(r) ? r : r?.data ?? r?.targets ?? []), [], failures),
    ]);
    set({ fieldVisits, marketSurveys, marketingTargets });
  }

  // Finance data
  if (isAdmin || isFinance) {
    const [chartOfAccounts, journalEntries] = await Promise.all([
      safe('Chart of Accounts', () => apiClient.get<any>('/finance/accounts').then(r => Array.isArray(r) ? r : r?.data ?? r?.accounts ?? []), [], failures),
      safe('Journal Entries', () => apiClient.get<any>('/finance/journal').then(r => Array.isArray(r) ? r : r?.data ?? r?.entries ?? []), [], failures),
    ]);
    set({ chartOfAccounts, journalEntries });
  }

  // Approvals
  if (isAdmin || isFinance || isHR) {
    const approvals = await safe(
      'Approvals',
      () => apiClient.get<any>('/approvals').then(r => Array.isArray(r) ? r : r?.data ?? r?.approvals ?? []),
      [],
      failures
    );
    // Map approvals to stock adjustments pending approval
    const stockAdjustments = approvals
      .filter((a: any) => a.entityType === 'stock_adjustment')
      .map((a: any) => ({
        id: String(a.id),
        adjustmentNumber: String(a.entityId || a.id),
        regionId: 'all',
        warehouseId: '',
        productId: '',
        productName: String(a.title || ''),
        batchId: '',
        batchNumber: '',
        previousQuantity: 0,
        newQuantity: 0,
        difference: 0,
        reason: 'damage',
        status: 'pending_approval' as const,
        requestedByUserId: String(a.requestedBy || ''),
        requestedByUserName: String(a.requestedByName || ''),
        date: String(a.createdAt || '').split('T')[0],
        notes: a.comments || '',
      }));
    set({ stockAdjustments });
  }

  if (failures.length > 0) {
    set({
      apiError:
        failures.length === 1
          ? `Live sync warning (${failures[0]})`
          : `Live sync partially failed across ${failures.length} endpoints (first: ${failures[0]})`,
    });
  } else {
    set({ apiError: null });
  }
}
