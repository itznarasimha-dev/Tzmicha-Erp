// ============================================================
// STORE MANAGER OVERVIEW — MOCK SERVICE LAYER
// ⚠️  MOCK DATA — For development/demonstration only.
//     Replace with real API calls before going to production.
// ============================================================

import type {
  StoreManagerOverviewData,
  WorkspaceStatus,
  DashboardMetrics,
  Task,
  StockAlert,
  DepartmentHandoff,
  InventoryMovement,
  Warehouse,
  CurrentUser,
} from '../types';
import { useErpStore } from '../../../../store/useErpStore';

// ─── Authorized Warehouses ───────────────────────────────────
export const MOCK_WAREHOUSES: Warehouse[] = [];

// ─── Current User ────────────────────────────────────────────
export const MOCK_CURRENT_USER: CurrentUser = {
  id: 'USR-SM-001',
  name: 'Arjun Mehta',
  role: 'Store Manager',
  assignedWarehouses: MOCK_WAREHOUSES,
  permissions: [
    'receive_goods',
    'view_inventory',
    'issue_materials',
    'receive_finished_goods',
    'transfer_stock',
    'pick_dispatch',
    'start_stock_count',
    'report_stock_exception',
  ],
};

// ─── Dashboard Metrics ───────────────────────────────────────
function getMockMetrics(): DashboardMetrics {
  return {
    pendingReceipts: 0,
    qualityInspectionPending: 0,
    materialIssuesPending: 0,
    finishedGoodsAwaitingReceipt: 0,
    transfersInTransit: 0,
    ordersAwaitingPicking: 0,
    stockCountVariances: 0,
    openStockExceptions: 0,
  };
}

// ─── Workspace Statuses ──────────────────────────────────────
function getMockWorkspaceStatuses(): WorkspaceStatus[] {
  return [];
}

// ─── Today's Tasks ───────────────────────────────────────────
function getMockTasks(): Task[] {
  return [];
}

// ─── Stock Alerts ────────────────────────────────────────────
function getMockAlerts(): StockAlert[] {
  return [];
}

// ─── Department Hand-Offs ────────────────────────────────────
function getMockHandoffs(): DepartmentHandoff[] {
  return [];
}

// ─── Recent Inventory Activity ────────────────────────────────
function getMockRecentActivity(): InventoryMovement[] {
  return [];
}

// ─── Main Service Function ────────────────────────────────────
export async function fetchStoreManagerOverview(
  warehouseId: string
): Promise<StoreManagerOverviewData> {
  // Simulate API latency
  await new Promise((resolve) => setTimeout(resolve, 300));
  void warehouseId;

  const store = useErpStore.getState();

  const livePendingInwards = (store.inwardReceipts || []).filter((r) => r.status === 'received').length;
  const liveOrdersAwaiting = (store.salesOrders || []).filter((o) => o.status === 'reserved' || o.status === 'picking').length;
  const liveDiscrepancies = (store.receivingDiscrepancies || []).filter((d) => d.status !== 'resolved').length;
  const liveDamagedBatches = (store.batches || []).filter((b) => (b.damagedQuantity || 0) > 0).length;

  const metrics: DashboardMetrics = {
    pendingReceipts: livePendingInwards,
    qualityInspectionPending: 0,
    materialIssuesPending: 0,
    finishedGoodsAwaitingReceipt: 0,
    transfersInTransit: 0,
    ordersAwaitingPicking: liveOrdersAwaiting,
    stockCountVariances: liveDiscrepancies,
    openStockExceptions: liveDamagedBatches,
  };

  const workspaceStatuses = getMockWorkspaceStatuses().map((ws) => {
    if (ws.workspaceId === 2) {
      return { ...ws, openItems: metrics.pendingReceipts };
    }
    if (ws.workspaceId === 6) {
      return { ...ws, openItems: metrics.stockCountVariances };
    }
    if (ws.workspaceId === 7) {
      return { ...ws, openItems: metrics.ordersAwaitingPicking };
    }
    return ws;
  });

  return {
    metrics,
    workspaceStatuses,
    tasks: [],
    alerts: [],
    handoffs: [],
    recentActivity: [],
    lastRefresh: new Date().toISOString(),
    isMockData: false,
  };
}

export async function fetchAuthorizedWarehouses(): Promise<{ warehouses: Warehouse[]; currentUser: CurrentUser }> {
  await new Promise((resolve) => setTimeout(resolve, 200));
  const store = useErpStore.getState();
  const erpWarehouses: Warehouse[] = (store.warehouses || []).map((w) => ({
    id: w.id,
    code: w.id.toUpperCase(),
    name: w.name,
    location: w.address || w.name || 'Regional Depot',
  }));
  const combinedWarehouses = erpWarehouses;
  const user: CurrentUser = store.currentUser
    ? {
        id: store.currentUser.id,
        name: store.currentUser.name,
        role: store.currentUser.role === 'store_manager' ? 'Store Manager' : store.currentUser.role,
        assignedWarehouses: combinedWarehouses,
        permissions: MOCK_CURRENT_USER.permissions,
      }
    : MOCK_CURRENT_USER;
  return { warehouses: combinedWarehouses, currentUser: user };
}
