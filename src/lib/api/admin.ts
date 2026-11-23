/**
 * Admin API Client Module (Typed & Live Backend Connected)
 *
 * Responsibilities:
 * - System dashboard overview & cross-role oversight parity
 * - Organization users, roles, territory assignments, and suspensions
 * - Regions & Depots / Warehouses lifecycle with plan tier limits
 * - Approval requests & maker-checker enforcement
 * - Configurable approval limits & commercial discount matrix
 * - Subscription usage & plan quotas
 * - Audit logs & data health diagnostics
 */

import { get, post, patch } from './client'
import type { QueryParams } from './client'

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface AdminSystemDashboard {
  activeUsers: number
  totalInvoiced: number
  totalCollected: number
  pendingApprovals: number
  systemHealth: string
  timestamp: string
}

export interface FinanceOversight {
  role: 'finance'
  totalInvoicedGross: number
  totalCollectedAmount: number
  outstandingReceivables: number
  pendingDisbursementsSum: number
  pendingDisbursementsCount: number
  overdueInvoicesCount: number
}

export interface StoreOversight {
  role: 'store'
  activeSkusCount: number
  totalUnitsInStock: number
  pendingDispatchesCount: number
  nearExpiryCount: number
}

export interface SalesOversight {
  role: 'sales'
  bookedSalesSum: number
  activeDealsCount: number
  wonDealsCount: number
  totalProspectsCount: number
}

export interface ServiceOversight {
  role: 'service'
  openTicketsCount: number
  criticalTicketsCount: number
  resolvedThisMonth: number
  pendingPartsOrders: number
}

export interface HrOversight {
  role: 'hr'
  totalActiveEmployees: number
  pendingLeavesCount: number
  attendanceRatePercent: number
  totalMonthlyGrossPayroll: number
}

export interface MarketingOversight {
  role: 'marketing'
  activeCampaignsCount: number
  leadsGeneratedSum: number
  totalSpentBudget: number
  activeFieldVisits: number
}

export type RoleOversight =
  | FinanceOversight
  | StoreOversight
  | SalesOversight
  | ServiceOversight
  | HrOversight
  | MarketingOversight

export interface AdminUserRecord {
  id: string
  email: string
  full_name: string
  role: string
  phone?: string | null
  department?: string | null
  employee_id?: string | null
  region_id?: string | null
  warehouse_id?: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface CreateAdminUserInput {
  email: string
  fullName: string
  role: string
  phone?: string
  department?: string
  employeeId?: string
  regionId?: string
  warehouseId?: string
}

export interface UpdateAdminUserInput {
  fullName?: string
  role?: string
  phone?: string
  department?: string
  regionId?: string
  warehouseId?: string
  isActive?: boolean
}

export interface AdminRegionRecord {
  id: string
  name: string
  code: string
  headquarters?: string | null
  state?: string | null
  manager_id?: string | null
  manager_name?: string | null
  target_revenue?: number
  created_at: string
}

export interface CreateAdminRegionInput {
  name: string
  code: string
  headquarters?: string
  state?: string
  managerId?: string
  targetRevenue?: number
}

export interface AdminWarehouseRecord {
  id: string
  name: string
  code: string
  address?: string | null
  capacity_sqft?: number
  region_id?: string | null
  region_name?: string | null
  is_active: boolean
  created_at: string
}

export interface CreateAdminWarehouseInput {
  name: string
  code: string
  address?: string
  capacitySqFt?: number
  regionId?: string
}

export interface SubscriptionUsageReport {
  planTier: string
  status: string
  quotas: {
    maxEmployees: number
    maxRegions: number
    maxWarehouses: number
    storageGb: number
    apiRateLimit: number
  }
  currentUsage: {
    employeesCount: number
    regionsCount: number
    warehousesCount: number
    storageUsedGb: number
  }
  isOverLimit: boolean
  gracePeriodExpiresAt?: string | null
}

export interface ApprovalRequestRecord {
  id: string
  entity_type: string
  entity_id: string
  action: string
  amount?: number
  requester_id: string
  requester_name: string
  approver_id?: string | null
  approver_name?: string | null
  status: 'Pending' | 'Approved' | 'Rejected' | 'Clarification Requested'
  reason?: string | null
  created_at: string
  details?: Record<string, any>
}

// -----------------------------------------------------------------------------
// API Endpoints
// -----------------------------------------------------------------------------

export async function fetchAdminSystemDashboard(): Promise<AdminSystemDashboard> {
  return get<AdminSystemDashboard>('/admin/system-dashboard')
}

export async function fetchAdminRoleOversight<T = RoleOversight>(role: string): Promise<T> {
  return get<T>(`/admin/oversight/${encodeURIComponent(role)}`)
}

export async function fetchAdminUsers(params?: QueryParams): Promise<AdminUserRecord[]> {
  const res = await get<{ users: AdminUserRecord[] } | AdminUserRecord[]>('/admin/users', { query: params })
  if (Array.isArray(res)) return res
  return (res as any)?.users || (res as any)?.data || []
}

export async function createAdminUser(data: CreateAdminUserInput): Promise<AdminUserRecord> {
  return post<AdminUserRecord>('/admin/users', { body: data })
}

export async function updateAdminUser(id: string, data: UpdateAdminUserInput): Promise<AdminUserRecord> {
  return patch<AdminUserRecord>(`/admin/users/${encodeURIComponent(id)}`, { body: data })
}

export async function fetchAdminRegions(): Promise<AdminRegionRecord[]> {
  const res = await get<{ regions: AdminRegionRecord[] } | AdminRegionRecord[]>('/admin/regions')
  if (Array.isArray(res)) return res
  return (res as any)?.regions || (res as any)?.data || []
}

export async function createAdminRegion(data: CreateAdminRegionInput): Promise<AdminRegionRecord> {
  return post<AdminRegionRecord>('/admin/regions', { body: data })
}

export async function updateAdminRegion(id: string, data: Partial<CreateAdminRegionInput>): Promise<AdminRegionRecord> {
  return patch<AdminRegionRecord>(`/admin/regions/${encodeURIComponent(id)}`, { body: data })
}

export async function fetchAdminWarehouses(): Promise<AdminWarehouseRecord[]> {
  const res = await get<{ warehouses: AdminWarehouseRecord[] } | AdminWarehouseRecord[]>('/admin/warehouses')
  if (Array.isArray(res)) return res
  return (res as any)?.warehouses || (res as any)?.data || []
}

export async function createAdminWarehouse(data: CreateAdminWarehouseInput): Promise<AdminWarehouseRecord> {
  return post<AdminWarehouseRecord>('/admin/warehouses', { body: data })
}

export async function fetchAdminSubscriptionUsage(): Promise<SubscriptionUsageReport> {
  return get<SubscriptionUsageReport>('/admin/subscription/usage')
}

export async function requestSubscriptionUpgrade(data: { targetPlan: string; reason?: string }): Promise<{ success: boolean; message: string }> {
  return post<{ success: boolean; message: string }>('/admin/subscription/upgrade-request', { body: data })
}

export async function fetchAdminAuditLogs(params?: QueryParams): Promise<any[]> {
  const res = await get<{ logs: any[] } | any[]>('/admin/audit-logs', { query: params })
  if (Array.isArray(res)) return res
  return (res as any)?.logs || (res as any)?.data || []
}

export async function fetchAdminDataHealth(): Promise<any> {
  return get<any>('/admin/data-health')
}

export async function fetchAdminCompanyProfiles(): Promise<any[]> {
  const res = await get<any[]>('/admin/company-profiles')
  return Array.isArray(res) ? res : (res as any)?.data || []
}

export async function createAdminCompanyProfile(data: any): Promise<any> {
  return post<any>('/admin/company-profiles', { body: data })
}

export async function fetchAdminBankAccounts(): Promise<any[]> {
  const res = await get<any[]>('/admin/bank-accounts')
  return Array.isArray(res) ? res : (res as any)?.data || []
}

export async function createAdminBankAccount(data: any): Promise<any> {
  return post<any>('/admin/bank-accounts', { body: data })
}

export async function fetchApprovalRequests(): Promise<ApprovalRequestRecord[]> {
  const res = await get<ApprovalRequestRecord[]>('/approvals')
  return Array.isArray(res) ? res : (res as any)?.data || []
}

export async function approveApprovalRequest(id: string, notes?: string): Promise<any> {
  return post<any>(`/approvals/${encodeURIComponent(id)}/approve`, { body: { notes } })
}

export async function rejectApprovalRequest(id: string, reason: string): Promise<any> {
  return post<any>(`/approvals/${encodeURIComponent(id)}/reject`, { body: { reason } })
}

export async function requestInfoOnApproval(id: string, question: string): Promise<any> {
  return post<any>(`/approvals/${encodeURIComponent(id)}/request-info`, { body: { question } })
}

export async function fetchApprovalLimits(): Promise<any> {
  return get<any>('/admin/exceptions/approval-limits')
}

export async function updateApprovalLimit(id: string, data: any): Promise<any> {
  return patch<any>(`/admin/exceptions/approval-limits/${encodeURIComponent(id)}`, { body: data })
}

export async function fetchDiscountMatrix(): Promise<any> {
  return get<any>('/admin/exceptions/discount-matrix')
}

export async function updateDiscountMatrix(data: any): Promise<any> {
  return patch<any>('/admin/exceptions/discount-matrix', { body: data })
}
