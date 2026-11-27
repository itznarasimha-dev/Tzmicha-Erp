/**
 * Adapter from the canonical Marketing API lead shape to the workspace lead
 * shape. API-mode workspace leads keep their ERP UUID so a Sales handover
 * updates the real database record instead of the demo queue.
 */

import type {
  Lead as ApiLead,
  LeadFollowUp as ApiFollowUp,
  LeadSalesAssignment,
} from '../types/marketing'
import type {
  LeadFollowUp,
  LeadReview,
  LeadStage,
  MarketingLead,
  SalesHandover,
  SalesHandoverStatus,
} from '../types/marketingDepartment'

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function workspaceStage(lead: ApiLead): LeadStage {
  if (lead.conversion || lead.status === 'Converted') return 'Won'
  if (lead.status === 'Rejected' || lead.status === 'Not Interested') return 'Rejected'
  if (lead.status === 'Lost') return 'Lost'
  if (lead.status === 'Sent to Sales' || lead.salesAssignment) return 'Sent to Sales'
  if (lead.status === 'Qualified') return 'Manager Review'
  if (lead.status === 'Contacted' || lead.status === 'Interested') return 'Qualification'
  return 'Follow-up'
}

function workspaceSalesStatus(value: string | undefined): SalesHandoverStatus {
  switch (value) {
    case 'Assigned':
      return 'Assigned'
    case 'Won':
    case 'Lost':
      return 'Closed'
    case 'Contacted':
    case 'Meeting Scheduled':
    case 'Proposal Sent':
    case 'Negotiation':
    case 'In Progress':
      return 'In Progress'
    default:
      return 'Assigned'
  }
}

function progressForStatus(status: SalesHandoverStatus): number {
  if (status === 'Closed') return 100
  if (status === 'Customer Follow-up') return 60
  if (status === 'In Progress') return 35
  return 10
}

function mapFollowUp(item: ApiFollowUp): LeadFollowUp {
  const outcome = (item.outcome ?? '').toLowerCase()
  const result: LeadFollowUp['result'] = outcome.includes('not interested')
    ? 'Not Interested'
    : outcome.includes('call later')
      ? 'Call Later'
      : outcome.includes('no response')
        ? 'No Response'
        : outcome.includes('meeting')
          ? 'Meeting Scheduled'
          : item.status === 'Completed'
            ? 'Interested'
            : 'Call Later'
  const modeByMethod: Record<ApiFollowUp['method'], LeadFollowUp['mode']> = {
    Call: 'Phone Call',
    WhatsApp: 'WhatsApp',
    Email: 'Email',
    Meeting: 'Meeting',
    Visit: 'Phone Call',
    Other: 'Phone Call',
  }
  return {
    id: item.id,
    at: item.completedAt || item.dueAt || item.createdAt,
    mode: modeByMethod[item.method] ?? 'Phone Call',
    employeeId: item.createdBy || 'api',
    employeeName: item.createdBy || 'Marketing',
    result,
    notes: [item.reason, item.latestResponse, item.outcome].filter(Boolean).join(' · '),
    nextActionAt: item.agreedNextSteps ? item.dueAt : null,
  }
}

function mapHandover(
  assignment: LeadSalesAssignment | undefined,
  leadId: string,
): SalesHandover | null {
  if (!assignment) return null
  const salesStatus = workspaceSalesStatus(assignment.salesStatus)
  const assignedAt = assignment.assignedAt || new Date().toISOString()
  return {
    id: assignment.handoverId || `HO-${assignment.salesRepId}`,
    handoverAt: assignedAt,
    handoverById: 'api',
    handoverByName: 'Marketing',
    salesRepId: assignment.salesRepId,
    salesRepName: assignment.salesRepName || 'Sales Representative',
    salesManagerId: assignment.salesManagerId ?? null,
    salesManagerName: 'Sales Manager',
    salesStatus,
    salesProgress: progressForStatus(salesStatus),
    salesLeadId: leadId,
    lastUpdatedAt: assignment.updatedAt || assignedAt,
    updates: (assignment.handoverHistory ?? []).map((event, index) => ({
      id: event.id || `HOU-${index}`,
      at: event.at || assignedAt,
      byId: 'api',
      byName: event.by || 'Sales',
      status: salesStatus,
      progress: progressForStatus(salesStatus),
      note: event.summary,
    })),
    notes: assignment.handoffNote || assignment.requirementSummary || '',
    priority: 'High',
    nextActionDate: asString(assignment.expectedFirstContact).slice(0, 10),
  }
}

/** Map one API lead into the workspace shape without changing its identity. */
export function mapApiLeadToWorkspaceLead(lead: ApiLead, sectorId: string): MarketingLead {
  const stage = workspaceStage(lead)
  const estimatedValue = lead.qualification?.estimatedValue
  const budgetMatch = asString(lead.qualification?.budgetRange).match(/\d[\d,]*/)
  const followUps = (lead.followUps ?? []).map(mapFollowUp)
  const reviews: LeadReview[] = (lead.activities ?? []).map((activity) => ({
    id: activity.id,
    at: activity.at,
    actorId: 'api',
    actorName: activity.by || 'Marketing',
    actorRole: 'ERP',
    action: activity.type,
    fromStage: 'New Lead',
    toStage: stage,
    note: activity.summary,
  }))

  return {
    id: lead.id,
    backendId: lead.id,
    backendCode: lead.code,
    name: lead.name,
    phone: lead.phone,
    whatsapp: lead.whatsapp || lead.phone,
    email: lead.email,
    businessName: lead.company || lead.name,
    address: lead.address || '',
    location: lead.location || lead.city || '',
    product: lead.product || '',
    requirements: lead.notes || lead.qualification?.mainRequirement || '',
    source: lead.source,
    campaignId: lead.campaignId,
    expectedValue: typeof estimatedValue === 'number' ? estimatedValue : 0,
    customerBudget: budgetMatch ? Number(budgetMatch[0].replace(/,/g, '')) : 0,
    priority: lead.priority,
    sectorId,
    createdById: lead.generatedBy || lead.assignedTo || 'api',
    assignedSeniorId: null,
    assignedJuniorId: null,
    stage,
    rejectionReason: lead.rejection?.reason || lead.lostReason || '',
    createdAt: lead.createdAt || new Date().toISOString(),
    updatedAt: lead.lastContact || lead.createdAt || new Date().toISOString(),
    followUps,
    reviews,
    handover: mapHandover(lead.salesAssignment, lead.id),
    salesOutcome: lead.conversion
      ? {
          status: 'Won',
          value: typeof estimatedValue === 'number' ? estimatedValue : 0,
          closedAt: lead.conversion.convertedAt,
          recordedBy: lead.conversion.convertedBy,
          note: lead.conversion.outcome || '',
        }
      : null,
  }
}
