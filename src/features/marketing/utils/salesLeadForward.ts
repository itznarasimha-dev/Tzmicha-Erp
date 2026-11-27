/* ============================================================
   Marketing → Sales lead handover bridge (demo-mode safe).
   Prefers the live in-memory Sales receiver when the Sales portal is
   already mounted; otherwise persists an equivalent Sales-side record
   in the Sales localStorage bucket so the Sales Manager sees the lead
   on next mount. Never silently reports a backend success.
   ============================================================ */

import type { MarketingLead } from '../types/marketingDepartment'
import { addSharedNotification } from '../../shared/marketingFinanceBridge'

const SALES_STORAGE_KEY = 'apex_erp_sales_state_v11'
const SALES_LEADS_KEY = `${SALES_STORAGE_KEY}_marketing_leads`
const SALES_NOTIFICATIONS_KEY = `${SALES_STORAGE_KEY}_notifications`

/** Canonical Sales Manager account (see store SEED_USERS). */
const SALES_MANAGER_USER_ID = 'usr-sales-mgr'
const SALES_MANAGER_ID = 'SALES-MGR-01'
const SALES_MANAGER_NAME = 'Vikram Sethi'

export interface SalesForwardResult {
  ok: boolean
  salesLeadId?: string
  mode: 'sales-receiver' | 'storage-bridge'
  reason?: string
}

function parseList(raw: string | null): Record<string, unknown>[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : []
  } catch {
    return []
  }
}

export function buildMarketingHandoverPayload(
  lead: MarketingLead,
  actor: { id: string; name: string; roleLabel: string },
  notes: string,
  priority: string,
) {
  const forwardedAt = new Date().toISOString()
  return {
    /* Original marketing identity and the complete offer snapshot. */
    marketingRecordRef: lead.id,
    marketingLeadId: lead.id,
    customerName: lead.name,
    companyName: lead.businessName || lead.name,
    mobile: lead.phone,
    whatsapp: lead.whatsapp || lead.phone,
    email: lead.email,
    city: lead.location,
    location: lead.location,
    address: lead.address,
    state: '',
    interestedProduct: lead.product,
    requirement: lead.requirements || lead.product,
    estimatedValue: lead.expectedValue,
    customerBudget: lead.customerBudget,
    productId: lead.productId ?? null,
    productSku: lead.productSku ?? null,
    offerId: lead.offerId ?? null,
    offerLabel: lead.offerLabel ?? null,
    offerSource: lead.offerSource ?? null,
    listPrice: lead.listPrice ?? null,
    unitPrice: lead.unitPrice ?? null,
    discountPercent: lead.discountPercent ?? null,
    discountReason: lead.discountReason ?? null,
    offerValidUntil: lead.offerValidUntil ?? null,
    quantity: lead.quantity ?? null,
    batchId: lead.batchId ?? null,
    batchNumber: lead.batchNumber ?? null,
    offer: lead.offerId
      ? {
          id: lead.offerId,
          label: lead.offerLabel ?? 'Catalogue offer',
          source: lead.offerSource ?? 'catalog',
          listPrice: lead.listPrice ?? null,
          unitPrice: lead.unitPrice ?? null,
          discountPercent: lead.discountPercent ?? 0,
          discountReason: lead.discountReason ?? '',
          validUntil: lead.offerValidUntil ?? null,
          quantity: lead.quantity ?? null,
          batchId: lead.batchId ?? null,
          batchNumber: lead.batchNumber ?? null,
        }
      : null,
    followUpHistory: (lead.followUps ?? []).map((followUp) => ({
      id: followUp.id,
      at: followUp.at,
      mode: followUp.mode,
      employeeId: followUp.employeeId,
      employeeName: followUp.employeeName,
      result: followUp.result,
      notes: followUp.notes,
      nextActionAt: followUp.nextActionAt,
    })),
    marketingReviews: (lead.reviews ?? []).map((review) => ({
      at: review.at,
      actorName: review.actorName,
      actorRole: review.actorRole,
      action: review.action,
      fromStage: review.fromStage,
      toStage: review.toStage,
      note: review.note,
    })),
    remarks: notes,
    sentBy: actor.name,
    sentByRole: actor.roleLabel,
    salesManagerId: SALES_MANAGER_ID,
    salesManagerName: SALES_MANAGER_NAME,
    campaignName: lead.campaignId ?? 'Marketing handover',
    campaignId: lead.campaignId ?? null,
    regionId: null,
    dateReceived: forwardedAt.slice(0, 10),
    forwardedAt,
    handoverAt: forwardedAt,
    notes,
    priority,
  }
}

export function forwardMarketingLeadToSales(
  lead: MarketingLead,
  salesRepId: string,
  salesRepName: string,
  actor: { id: string; name: string; roleLabel: string },
  notes: string,
  priority: string,
): SalesForwardResult {
  const leadData = buildMarketingHandoverPayload(lead, actor, notes, priority)
  const receiver =
    typeof window !== 'undefined'
      ? (window as unknown as { ApexERP_SalesReceiver?: { receiveMarketingLead?: (data: unknown) => { leadId?: string } } })
          .ApexERP_SalesReceiver?.receiveMarketingLead
      : undefined

  if (typeof receiver === 'function') {
    try {
      const created = receiver(leadData) as { leadId?: string }
      return { ok: true, salesLeadId: created.leadId, mode: 'sales-receiver' }
    } catch (error) {
      return {
        ok: false,
        mode: 'sales-receiver',
        reason: error instanceof Error ? error.message : 'Sales receiver rejected the handover.',
      }
    }
  }

  // No Sales receiver is mounted in this tab. Seed/update the same localStorage
  // slice Sales reads on mount so the lead is visible in the Sales Manager's
  // Marketing Leads module. This is explicitly demo wiring, not a backend call.
  const leads = parseList(localStorage.getItem(SALES_LEADS_KEY))
  const existingRef = leads.find((item) => item.marketingRecordRef === lead.id)
  if (existingRef) {
    return {
      ok: false,
      mode: 'storage-bridge',
      reason: `Duplicate transfer rejected. Marketing record ${lead.id} is already in Sales as ${String(existingRef.leadId ?? existingRef.id ?? 'an existing lead')}.`,
    }
  }

  let maxNum = 0
  leads.forEach((item) => {
    const match = String(item.leadId ?? '').match(/ML-2026-(\d+)/)
    if (match) {
      const value = Number.parseInt(match[1], 10)
      if (!Number.isNaN(value) && value > maxNum) maxNum = value
    }
  })
  const leadId = `ML-2026-${String(maxNum + 1).padStart(3, '0')}`
  const now = new Date().toISOString()
  const newLead = {
    ...leadData,
    leadId,
    marketingRecordRef: lead.id,
    status: 'New',
    statusHistory: [
      {
        status: 'New',
        changedBy: actor.name,
        role: actor.roleLabel,
        changedAt: now,
        notes: `Transferred from Marketing: ${leadData.campaignName}`,
      },
    ],
    assignedEmployeeId: null,
    assignedEmployeeName: null,
    linkedCustomerId: null,
    linkedCustomerName: null,
    pipelineOpportunityId: null,
    handoverSalesRepId: salesRepId,
    handoverSalesRepName: salesRepName,
  }

  try {
    localStorage.setItem(SALES_LEADS_KEY, JSON.stringify([newLead, ...leads]))
    const notification = {
      id: `NOTIF-${Date.now()}-MKT-LEAD`,
      time: 'Just now',
      type: 'info',
      title: 'New Marketing Lead Received',
      message: `${newLead.companyName} (${newLead.customerName}) forwarded by ${actor.name}`,
      page: 'marketing-leads',
      marketingRecordRef: lead.id,
      salesLeadId: leadId,
      createdAt: now,
      read: false,
    }
    const notifications = parseList(localStorage.getItem(SALES_NOTIFICATIONS_KEY))
    localStorage.setItem(
      SALES_NOTIFICATIONS_KEY,
      JSON.stringify([notification, ...notifications].slice(0, 30)),
    )
    // Also raise a shared notification the common header renders for the
    // Sales Manager (green dot + unread count) on every dashboard.
    addSharedNotification({
      userId: SALES_MANAGER_USER_ID,
      title: 'New Marketing Lead Received',
      message: `${newLead.companyName} (${newLead.customerName}) forwarded by ${actor.name} · ${leadId}`,
      type: 'info',
      actionUrl: `/sales/marketing-leads?lead=${encodeURIComponent(leadId)}`,
      sourceModule: 'Marketing',
    })
    return { ok: true, salesLeadId: leadId, mode: 'storage-bridge' }
  } catch (error) {
    return {
      ok: false,
      mode: 'storage-bridge',
      reason: error instanceof Error ? error.message : 'Unable to write the Sales demo queue.',
    }
  }
}
