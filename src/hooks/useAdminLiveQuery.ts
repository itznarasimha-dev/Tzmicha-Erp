import { useState, useEffect, useCallback, useRef } from 'react';
import {
  fetchAdminSystemDashboard,
  fetchAdminRoleOversight,
  fetchAdminUsers,
  createAdminUser,
  updateAdminUser,
  fetchAdminRegions,
  createAdminRegion,
  fetchAdminWarehouses,
  createAdminWarehouse,
  fetchApprovalRequests,
  approveApprovalRequest,
  rejectApprovalRequest,
  requestInfoOnApproval,
  fetchAdminSubscriptionUsage,
  fetchAdminAuditLogs,
  fetchAdminDataHealth,
  type AdminSystemDashboard,
  type RoleOversight,
  type AdminUserRecord,
  type AdminRegionRecord,
  type AdminWarehouseRecord,
  type ApprovalRequestRecord,
  type SubscriptionUsageReport,
} from '../lib/api/admin';

export interface LiveState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  lastUpdated: string | null;
  refresh: () => Promise<void>;
}

/**
 * Live Admin Dashboard Query Hook
 * Connects directly to /api/admin/system-dashboard and /api/admin/oversight/:role.
 * Never uses mock or hardcoded state.
 */
export function useAdminDashboardLive(pollIntervalMs = 30000) {
  const [dashboard, setDashboard] = useState<AdminSystemDashboard | null>(null);
  const [financeOversight, setFinanceOversight] = useState<any | null>(null);
  const [storeOversight, setStoreOversight] = useState<any | null>(null);
  const [salesOversight, setSalesOversight] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const isMounted = useRef(true);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [dash, fin, store, sales] = await Promise.all([
        fetchAdminSystemDashboard().catch((err) => {
          console.warn('Backend system-dashboard error:', err.message);
          return null;
        }),
        fetchAdminRoleOversight('finance').catch(() => null),
        fetchAdminRoleOversight('store').catch(() => null),
        fetchAdminRoleOversight('sales').catch(() => null),
      ]);

      if (isMounted.current) {
        if (dash) setDashboard(dash);
        if (fin) setFinanceOversight(fin);
        if (store) setStoreOversight(store);
        if (sales) setSalesOversight(sales);
        setLastUpdated(new Date().toLocaleTimeString());
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err?.message || 'Failed to communicate with live API server');
      }
    } finally {
      if (isMounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;
    fetchAll();

    const interval = setInterval(fetchAll, pollIntervalMs);
    return () => {
      isMounted.current = false;
      clearInterval(interval);
    };
  }, [fetchAll, pollIntervalMs]);

  return {
    dashboard,
    financeOversight,
    storeOversight,
    salesOversight,
    loading,
    error,
    lastUpdated,
    refresh: fetchAll,
  };
}

/**
 * Live Admin Users Management Hook
 */
export function useAdminUsersLive() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchAdminUsers();
      if (isMounted.current) {
        setUsers(data);
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err?.message || 'Failed to fetch users from database');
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

  const addUser = async (input: any) => {
    const created = await createAdminUser(input);
    setUsers((prev) => [created, ...prev]);
    return created;
  };

  const editUser = async (id: string, input: any) => {
    const updated = await updateAdminUser(id, input);
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, ...updated } : u)));
    return updated;
  };

  return {
    users,
    loading,
    error,
    refresh,
    addUser,
    editUser,
  };
}

/**
 * Live Admin Regions & Warehouses Hook
 */
export function useAdminRegionsWarehousesLive() {
  const [regions, setRegions] = useState<AdminRegionRecord[]>([]);
  const [warehouses, setWarehouses] = useState<AdminWarehouseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [regs, whs] = await Promise.all([
        fetchAdminRegions().catch(() => []),
        fetchAdminWarehouses().catch(() => []),
      ]);
      if (isMounted.current) {
        setRegions(regs);
        setWarehouses(whs);
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err?.message || 'Failed to fetch territory records from database');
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

  const addRegion = async (input: any) => {
    const created = await createAdminRegion(input);
    setRegions((prev) => [...prev, created]);
    return created;
  };

  const addWarehouse = async (input: any) => {
    const created = await createAdminWarehouse(input);
    setWarehouses((prev) => [...prev, created]);
    return created;
  };

  return {
    regions,
    warehouses,
    loading,
    error,
    refresh,
    addRegion,
    addWarehouse,
  };
}

/**
 * Live Admin Approvals Hook
 */
export function useAdminApprovalsLive() {
  const [requests, setRequests] = useState<ApprovalRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchApprovalRequests();
      if (isMounted.current) {
        setRequests(data);
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err?.message || 'Failed to fetch approval queue from database');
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

  const approve = async (id: string, notes?: string) => {
    await approveApprovalRequest(id, notes);
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'Approved' as const } : r)));
  };

  const reject = async (id: string, reason: string) => {
    await rejectApprovalRequest(id, reason);
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'Rejected' as const, reason } : r)));
  };

  const requestInfo = async (id: string, question: string) => {
    await requestInfoOnApproval(id, question);
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: 'Clarification Requested' as const, reason: question } : r)));
  };

  return {
    requests,
    loading,
    error,
    refresh,
    approve,
    reject,
    requestInfo,
  };
}

/**
 * Live Admin Subscription Usage Hook
 */
export function useAdminSubscriptionLive() {
  const [usage, setUsage] = useState<SubscriptionUsageReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchAdminSubscriptionUsage();
      if (isMounted.current) {
        setUsage(data);
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err?.message || 'Failed to fetch subscription quota from database');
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

  return {
    usage,
    loading,
    error,
    refresh,
  };
}
