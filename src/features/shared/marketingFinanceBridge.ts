/* ============================================================
   Shared local bridge for demo-mode cross-module workflows.
   Persists Finance ↔ Marketing campaign budget records and the
   notifications they raise so a refresh or re-login keeps them.
   In production this remains the seam where Supabase RLS/API
   owns the same records instead.
   ============================================================ */

import type { MarketingBudgetRequest } from '../../types'

const STORAGE_KEY = 'totally-marketing-finance-bridge-v1'
const NOTIFICATION_KEY = 'totally-shared-notifications-v1'
const BRIDGE_EVENT = 'totally-shared-bridge:change'

export type CampaignRequestDecision = 'approve' | 'partially_approve' | 'reject' | 'changes_requested'

export function listCampaignBudgetRequests(): MarketingBudgetRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as MarketingBudgetRequest[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveCampaignBudgetRequests(items: MarketingBudgetRequest[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    window.dispatchEvent(new CustomEvent(BRIDGE_EVENT))
  } catch {
    /* quota/unavailable */
  }
}

export function createCampaignBudgetRequest(input: {
  campaignName: string
  objective: string
  requestedAmount: number
  expectedOutcomes: string
  proposedExpensesBreakdown?: { item: string; amount: number }[]
  supportingDocuments?: string[]
  regionName?: string | null
  regionId?: string | null
  marketingPlanId?: string | null
  approvalRequestId?: string | null
  requestingUserId?: string | null
  requestingUserName?: string | null
  department?: string | null
  campaignStartDate?: string
  campaignEndDate?: string
  campaignDuration?: string
  targetAudience?: string
  products?: string[]
  expectedSales?: number
  expectedReturn?: number
  submittedAt?: string
}): MarketingBudgetRequest {
  const now = new Date().toISOString()
  const existing = listCampaignBudgetRequests()
  const duplicate = existing.find(
    (item) =>
      item.status === 'pending' &&
      ((input.marketingPlanId && item.marketingPlanId === input.marketingPlanId) ||
        (input.approvalRequestId && item.approvalRequestId === input.approvalRequestId) ||
        item.campaignName.trim().toLowerCase() === input.campaignName.trim().toLowerCase()),
  )
  if (duplicate) return duplicate

  const maxNum = existing.reduce((max, item) => {
    const match = String(item.id ?? '').match(/MBR-BRIDGE-(\d+)/)
    if (!match) return max
    const value = Number.parseInt(match[1], 10)
    return Number.isFinite(value) ? Math.max(max, value) : max
  }, 0)

  const next: MarketingBudgetRequest = {
    id: `MBR-BRIDGE-${String(maxNum + 1).padStart(3, '0')}`,
    campaignName: input.campaignName.trim(),
    requestingUserId: input.requestingUserId ?? 'unknown-user',
    requestingUserName: input.requestingUserName ?? 'Marketing Manager',
    department: input.department ?? 'Marketing',
    regionId: input.regionId ?? 'all',
    regionName: input.regionName ?? undefined,
    objective: input.objective.trim(),
    requestedAmount: Number(input.requestedAmount) || 0,
    expectedOutcomes: input.expectedOutcomes?.trim() || input.objective.trim(),
    proposedExpensesBreakdown: input.proposedExpensesBreakdown ?? [
      { item: input.campaignName.trim(), amount: Number(input.requestedAmount) || 0 },
    ],
    supportingDocuments: input.supportingDocuments ?? [],
    spentAmount: 0,
    status: 'pending',
    marketingPlanId: input.marketingPlanId ?? null,
    approvalRequestId: input.approvalRequestId ?? null,
    campaignStartDate: input.campaignStartDate || undefined,
    campaignEndDate: input.campaignEndDate || undefined,
    campaignDuration: input.campaignDuration || (input.campaignStartDate && input.campaignEndDate ? `${input.campaignStartDate} → ${input.campaignEndDate}` : undefined),
    targetAudience: input.targetAudience?.trim() || undefined,
    products: input.products?.filter(Boolean).map((product) => product.trim()) || undefined,
    expectedSales: typeof input.expectedSales === 'number' && input.expectedSales > 0 ? input.expectedSales : undefined,
    expectedReturn: typeof input.expectedReturn === 'number' && input.expectedReturn > 0 ? input.expectedReturn : undefined,
    submittedAt: input.submittedAt ?? now,
    history: [
      {
        at: now,
        action: 'Submitted to Finance',
        by: input.requestingUserName ?? 'Marketing',
        note: input.expectedOutcomes?.trim() || input.objective.trim(),
      },
    ],
    createdAt: now,
  }
  saveCampaignBudgetRequests([next, ...existing])
  addSharedNotification({
    userId: 'usr-fin-01',
    title: 'New Marketing Budget Request',
    message: `${next.requestingUserName} requested ₹${next.requestedAmount.toLocaleString('en-IN')} for "${next.campaignName}" (${next.id}).`,
    type: 'warning',
    actionUrl: '/finance/budget-requests?tab=campaign_requests',
    sourceModule: 'Marketing',
  })
  return next
}

export function decideCampaignBudgetRequest(
  id: string,
  decision: CampaignRequestDecision,
  options: { approvedAmount?: number; notes?: string; reviewerUserId?: string; reviewerUserName?: string } = {},
): MarketingBudgetRequest | null {
  const items = listCampaignBudgetRequests()
  const index = items.findIndex((item) => item.id === id)
  if (index < 0) return null
  const current = items[index]
  const now = new Date().toISOString()
  const next: MarketingBudgetRequest =
    decision === 'approve'
      ? {
          ...current,
          status: 'approved' as const,
          approvedAmount: options.approvedAmount ?? current.requestedAmount,
          reviewNotes: options.notes || 'Approved by Finance',
          reviewedByUserId: options.reviewerUserId,
          reviewedByUserName: options.reviewerUserName,
          reviewedAt: now,
        }
      : decision === 'partially_approve'
        ? {
            ...current,
            status: 'partially_approved' as const,
            approvedAmount: options.approvedAmount ?? current.requestedAmount,
            reviewNotes: options.notes || 'Partially approved with revised allocation',
            reviewedByUserId: options.reviewerUserId,
            reviewedByUserName: options.reviewerUserName,
            reviewedAt: now,
          }
        : decision === 'changes_requested'
          ? {
              ...current,
              status: 'changes_requested' as const,
              reviewNotes:
                options.notes || 'Finance requested changes before this request can be approved.',
              reviewedByUserId: options.reviewerUserId,
              reviewedByUserName: options.reviewerUserName,
              reviewedAt: now,
            }
          : {
              ...current,
              status: 'rejected' as const,
              reviewNotes: options.notes || 'Rejected by Finance',
              reviewedByUserId: options.reviewerUserId,
              reviewedByUserName: options.reviewerUserName,
              reviewedAt: now,
            }
  const nextItems = items.slice()
  nextItems[index] = {
    ...next,
    history: [
      ...(current.history ?? [
        { at: current.createdAt, action: 'Submitted to Finance', by: current.requestingUserName, note: current.objective },
      ]),
      {
        at: now,
        action:
          decision === 'approve'
            ? 'Approved by Finance'
            : decision === 'partially_approve'
              ? 'Partially approved by Finance'
              : decision === 'changes_requested'
                ? 'Finance requested changes'
                : 'Rejected by Finance',
        by: options.reviewerUserName ?? 'Finance',
        note: options.notes,
      },
    ],
  }
  saveCampaignBudgetRequests(nextItems)
  const finalRequest = nextItems[index]

  addSharedNotification({
    userId: current.requestingUserId || 'usr-mkt-mgr',
    title:
      decision === 'approve'
        ? 'Marketing budget request approved'
        : decision === 'partially_approve'
          ? 'Marketing budget request partially approved'
          : decision === 'changes_requested'
            ? 'Finance requested changes to a budget request'
            : 'Marketing budget request rejected',
    message:
      decision === 'approve'
        ? `Finance approved ₹${(finalRequest.approvedAmount ?? finalRequest.requestedAmount).toLocaleString('en-IN')} for "${finalRequest.campaignName}".`
        : decision === 'partially_approve'
          ? `Finance approved a revised ₹${(finalRequest.approvedAmount ?? finalRequest.requestedAmount).toLocaleString('en-IN')} for "${finalRequest.campaignName}". Note: ${finalRequest.reviewNotes}`
          : decision === 'changes_requested'
            ? `Finance requested changes for "${finalRequest.campaignName}". Review the note and resubmit: ${finalRequest.reviewNotes}`
            : `Finance rejected "${finalRequest.campaignName}". Reason: ${finalRequest.reviewNotes}`,
    type: decision === 'reject' ? 'alert' : decision === 'changes_requested' ? 'warning' : 'success',
    actionUrl: '/marketing/workspace/budgets',
    sourceModule: 'Finance',
  })
  // The Marketing Manager must see every finance outcome even when the
  // request was created on a junior/senior's behalf.
  if (current.requestingUserId !== 'usr-mkt-mgr') {
    addSharedNotification({
      userId: 'usr-mkt-mgr',
      title:
        decision === 'approve'
          ? `Finance approved "${finalRequest.campaignName}"`
          : decision === 'changes_requested'
            ? `Finance requested changes for "${finalRequest.campaignName}"`
            : `Finance decision on "${finalRequest.campaignName}"`,
      message:
        decision === 'approve' || decision === 'partially_approve'
          ? `Finance approved ₹${(finalRequest.approvedAmount ?? finalRequest.requestedAmount).toLocaleString('en-IN')} (requested ₹${finalRequest.requestedAmount.toLocaleString('en-IN')}).`
          : `Note: ${finalRequest.reviewNotes}`,
      type: decision === 'reject' ? 'alert' : decision === 'changes_requested' ? 'warning' : 'success',
      actionUrl: '/marketing/workspace/budgets',
      sourceModule: 'Finance',
    })
  }

  return finalRequest
}

/**
 * Put a previously-decided request back into the finance review queue after
 * marketing resubmits it. Preserves the original request id and history.
 */
export function resubmitCampaignBudgetRequest(
  id: string,
  options: { note?: string; resubmittedBy?: string | null } = {},
): MarketingBudgetRequest | null {
  const items = listCampaignBudgetRequests()
  const index = items.findIndex((item) => item.id === id)
  if (index < 0) return null
  const current = items[index]
  const now = new Date().toISOString()
  const next: MarketingBudgetRequest = {
    ...current,
    status: 'pending',
    history: [
      ...(current.history ?? [
        { at: current.createdAt, action: 'Submitted to Finance', by: current.requestingUserName, note: current.objective },
      ]),
      {
        at: now,
        action: 'Resubmitted to Finance',
        by: options.resubmittedBy ?? 'Marketing',
        note: options.note ?? 'Resubmitted after requested changes.',
      },
    ],
  }
  const nextItems = items.slice()
  nextItems[index] = next
  saveCampaignBudgetRequests(nextItems)
  addSharedNotification({
    userId: 'usr-fin-01',
    title: 'Marketing budget request resubmitted',
    message: `"${next.campaignName}" (${next.id}) was resubmitted for Finance review${options.note ? `: ${options.note}` : '.'}`,
    type: 'warning',
    actionUrl: '/finance/budget-requests?tab=campaign_requests',
    sourceModule: 'Marketing',
  })
  return next
}

/** Resubmit the finance request tracked for a plan (or approval request), if decided earlier. */
export function resubmitFinanceRequestFor(reference: {
  marketingPlanId?: string | null
  approvalRequestId?: string | null
}, options: { note?: string; resubmittedBy?: string | null } = {}): MarketingBudgetRequest | null {
  const items = listCampaignBudgetRequests()
  const match = items.find(
    (item) =>
      (reference.marketingPlanId && item.marketingPlanId === reference.marketingPlanId) ||
      (reference.approvalRequestId && item.approvalRequestId === reference.approvalRequestId),
  )
  if (!match) return null
  if (match.status === 'pending') return match
  return resubmitCampaignBudgetRequest(match.id, options)
}

export interface SharedNotification {
  id: string
  userId: string
  title: string
  message: string
  type: 'info' | 'warning' | 'success' | 'alert'
  createdAt: string
  read: boolean
  actionUrl?: string
  sourceModule?: string
}

function safeParseList(): SharedNotification[] {
  try {
    const raw = localStorage.getItem(NOTIFICATION_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as SharedNotification[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function addSharedNotification(
  input: Omit<SharedNotification, 'id' | 'createdAt' | 'read'>,
): SharedNotification {
  const next: SharedNotification = {
    ...input,
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 10_000)}`,
    createdAt: new Date().toISOString(),
    read: false,
    type: input.type ?? 'info',
  }
  const list = safeParseList()
  const nextList = [next, ...list].slice(0, 50)
  try {
    localStorage.setItem(NOTIFICATION_KEY, JSON.stringify(nextList))
    window.dispatchEvent(new CustomEvent(BRIDGE_EVENT))
  } catch {
    /* quota */
  }
  return next
}

export function listSharedNotifications(userId: string, role?: string): SharedNotification[] {
  const list = safeParseList()
  const roleTag = role ? `role:${role}` : null
  return list.filter(
    (item) =>
      item.userId === 'all' ||
      item.userId === userId ||
      (roleTag !== null && item.userId === roleTag),
  )
}

export function markSharedNotificationRead(id: string) {
  const list = safeParseList()
  const next = list.map((item) => (item.id === id ? { ...item, read: true } : item))
  try {
    localStorage.setItem(NOTIFICATION_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(BRIDGE_EVENT))
  } catch {
    /* quota */
  }
}

export function markAllSharedNotificationsRead(userId: string, role?: string) {
  const roleTag = role ? `role:${role}` : null
  const next = safeParseList().map((item) =>
    item.userId === 'all' || item.userId === userId || (roleTag !== null && item.userId === roleTag)
      ? { ...item, read: true }
      : item,
  )
  try {
    localStorage.setItem(NOTIFICATION_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(BRIDGE_EVENT))
  } catch {
    /* quota */
  }
}

export const SHARED_BRIDGE_EVENT = BRIDGE_EVENT
