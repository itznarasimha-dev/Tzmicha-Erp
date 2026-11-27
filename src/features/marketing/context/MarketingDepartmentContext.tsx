import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type {
  ApprovalRequestDraft,
  CampaignDraft,
  FollowUpExtensionRequest,
  IdeaDraft,
  LeadDraft,
  LeadFollowUp,
  LeadStage,
  SalesHandoverStatus,
  MarketingActivity,
  MarketingApprovalRequest,
  MarketingCampaign,
  MarketingDepartmentState,
  MarketingEmployee,
  MarketingExpense,
  MarketingFollowUp,
  MarketingIdea,
  MarketingLead,
  MarketingPlan,
  MarketingSector,
  MarketingTask,
  MarketingTeamRequest,
  MarketingTimelineEntry,
  MarketingWalletAllocation,
  PlanDraft,
  PlanStatus,
  SectorDraft,
  TaskDraft,
  ExpenseDraft,
} from '../types/marketingDepartment'
import { buildEmptyMarketingDepartmentState } from '../utils/marketingHelpers'
import { uid } from '../utils/format'
import { dateOnlyFromNow } from '../utils/dates'
import { forwardMarketingLeadToSales } from '../utils/salesLeadForward'
import { mapApiLeadToWorkspaceLead } from '../utils/apiWorkspaceLeads'
import { useOptionalDemoData } from './DemoDataContext'
import {
  SALES_LEAD_BRIDGE_EVENT,
  listSalesLeadUpdates,
  type SalesLeadUpdate,
} from '../../shared/marketingSalesBridge'
import {
  createCampaignBudgetRequest,
  listCampaignBudgetRequests,
  resubmitFinanceRequestFor,
  addSharedNotification,
  SHARED_BRIDGE_EVENT,
} from '../../shared/marketingFinanceBridge'
import { useErpStore } from '../../../store/useErpStore'
import { getAuthToken } from '../../../api/client'
import { assignLead as assignMarketingLeadApi } from '../../../lib/api/marketing'
import type { ApiLeadAssignment } from '../../../lib/api/marketing'
import { publishMarketingLeadHandover } from '../../../lib/appEvents'
import {
  HR_STORAGE_KEY,
  HR_UPDATED_EVENT,
  mergeHrMarketingEmployees,
  readHrMarketingEmployees,
} from '../utils/hrEmployeeSync'

const STORAGE_KEY = 'totally-erp-marketing-department-v1'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function workspaceSalesStatus(value: string | undefined): SalesHandoverStatus {
  switch (value) {
    case 'Assigned':
      return 'Assigned'
    case 'Won':
    case 'Lost':
      return 'Closed'
    case 'Customer Follow-up':
      return 'Customer Follow-up'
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

export interface Actor {
  id: string
  name: string
  role: string
  roleLabel: string
}

interface HandoverDraft {
  salesRepId: string
  salesRepName: string
  salesManagerId?: string
  notes: string
  priority: MarketingLead['priority']
  nextActionDate: string
}

interface TeamRequestDraft {
  employeeName: string
  employeeEmail: string
  reason: string
  targetLeads: number
  sectorId: string
}

interface ReassignmentInput {
  assigneeType: MarketingTask['assigneeType']
  assignedSeniorId: string | null
  assignedJuniorId: string | null
  deadline?: string
  note: string
}

interface LeadCallInput {
  mode: MarketingFollowUp['mode']
  outcome: LeadFollowUp['result']
  notes: string
  nextActionAt: string | null
}

interface SalesHandoverInput {
  salesStatus: NonNullable<MarketingLead['handover']>['salesStatus']
  salesProgress: number
  note: string
}

interface MarketingDepartmentContextValue extends MarketingDepartmentState {
  createSector: (draft: SectorDraft, actor: Actor) => MarketingSector
  updateSector: (id: string, patch: Partial<MarketingSector>) => void
  deactivateSector: (id: string) => void
  assignSectorLeader: (sectorId: string, seniorId: string | null) => void
  addEmployee: (draft: {
    name: string
    email: string
    phone?: string
    role: 'senior' | 'junior'
    designation: string
    sectorId: string
    location: string
    targetLeads: number
  }) => MarketingEmployee
  transferEmployee: (employeeId: string, sectorId: string) => void
  setSectorTargets: (sectorId: string, monthlyLeadTarget: number, monthlyActivityTarget: number) => void
  allocateBudget: (sectorId: string, totalBudget: number, actor: Actor) => void

  addTask: (draft: TaskDraft, actor: Actor) => MarketingTask
  updateTask: (id: string, patch: Partial<MarketingTask>) => void
  addTaskNote: (
    id: string,
    note: string,
    actor: Actor,
    kind: MarketingTask['notes'][number]['kind'],
  ) => void
  reviewTask: (id: string, decision: 'approve' | 'return', actor: Actor, note: string) => void
  reassignTask: (id: string, input: ReassignmentInput, actor: Actor) => void
  requestTaskExtension: (
    id: string,
    reason: string,
    proposedDeadline: string,
    actor: Actor,
  ) => void
  decideTaskExtension: (
    taskId: string,
    requestId: string,
    decision: 'approve' | 'reject',
    actor: Actor,
    note: string,
  ) => void

  createPlan: (draft: PlanDraft, actor: Actor) => MarketingPlan
  updatePlan: (id: string, patch: Partial<MarketingPlan>, actor: Actor, note?: string) => void
  updatePlanStatus: (id: string, status: MarketingPlan['status'], actor: Actor, note?: string) => void
  submitPlan: (id: string, actor: Actor) => void
  decidePlanManager: (
    id: string,
    decision: 'approve' | 'reject' | 'changes',
    actor: Actor,
    note: string,
  ) => void
  decidePlanFinance: (
    id: string,
    decision: 'approve' | 'reject',
    actor: Actor,
    note: string,
  ) => void
  createCampaign: (draft: CampaignDraft, actor: Actor) => MarketingCampaign
  updateCampaignStatus: (id: string, status: MarketingCampaign['status'], actor: Actor, note?: string) => void

  addLead: (draft: LeadDraft, actor: Actor) => MarketingLead
  updateLeadStage: (
    id: string,
    stage: LeadStage,
    actor: Actor,
    action: string,
    note: string,
    patch?: Partial<MarketingLead>,
  ) => void
  scheduleFollowUp: (input: {
    leadId: string
    dueAt: string
    mode: MarketingFollowUp['mode']
    employeeId: string
    notes: string
  }) => MarketingFollowUp
  completeFollowUp: (
    id: string,
    result: string,
    notes: string,
    nextActionAt: string | null,
    actor: Actor,
  ) => void
  rescheduleFollowUp: (id: string, dueAt: string, notes: string) => void
  requestFollowUpExtension: (
    id: string,
    reason: string,
    proposedDueAt: string,
    actor: Actor,
  ) => void
  requestFollowUpInProgress: (id: string, reason: string, actor: Actor) => void
  decideFollowUpExtension: (
    followUpId: string,
    requestId: string,
    decision: 'approve' | 'reject',
    actor: Actor,
    note: string,
  ) => void
  addLeadRemark: (leadId: string, note: string, actor: Actor) => void
  logLeadCall: (leadId: string, input: LeadCallInput, actor: Actor) => void

  submitExpense: (draft: ExpenseDraft, actor: Actor) => MarketingExpense
  advanceExpense: (
    id: string,
    status: MarketingExpense['status'],
    action: string,
    actor: Actor,
    comments: string,
  ) => void

  submitIdea: (draft: IdeaDraft, actor: Actor) => MarketingIdea
  reviewIdea: (
    id: string,
    status: MarketingIdea['status'],
    actor: Actor,
    feedback: { managerFeedback?: string; seniorFeedback?: string },
    action: string,
  ) => void

  createApprovalRequest: (draft: ApprovalRequestDraft, actor: Actor) => MarketingApprovalRequest
  decideApprovalRequest: (
    id: string,
    status: MarketingApprovalRequest['status'],
    actor: Actor,
    note: string,
  ) => void
  /** Re-send a changes-requested/rejected request for the next review stage. */
  resubmitApprovalRequest: (id: string, actor: Actor, note?: string) => void

  logActivity: (draft: Omit<MarketingActivity, 'id' | 'employeeName'>, actor: Actor) => MarketingActivity
  assignHandover: (leadId: string, draft: HandoverDraft, actor: Actor) => Promise<boolean>
  updateSalesHandover: (leadId: string, input: SalesHandoverInput, actor: Actor) => void
  createTeamRequest: (draft: TeamRequestDraft, actor: Actor) => MarketingTeamRequest
  decideTeamRequest: (
    id: string,
    decision: 'approve' | 'reject',
    actor: Actor,
    note: string,
  ) => void
  allocateWallet: (employeeId: string, month: string, amount: number, actor: Actor) => void
  resetDepartment: () => void
}

const MarketingDepartmentContext = createContext<MarketingDepartmentContextValue | null>(null)

const LEGACY_PLAN_STATUS: Record<string, PlanStatus> = {
  'In Review': 'Pending Manager Review',
  Approved: 'Pending Finance Approval',
}

function hydrate(): MarketingDepartmentState {
  const seed = buildEmptyMarketingDepartmentState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seed
    const parsed = JSON.parse(raw) as Partial<MarketingDepartmentState>
    if (!parsed || typeof parsed !== 'object') return seed
    const now = new Date().toISOString()
    const plans = (Array.isArray(parsed.plans) ? parsed.plans : seed.plans).map((plan) => {
      const normalized = LEGACY_PLAN_STATUS[plan.status] ?? plan.status
      return {
        ...plan,
        status: normalized,
        history: Array.isArray(plan.history) ? plan.history : [],
      }
    })
    const tasks = (Array.isArray(parsed.tasks) ? parsed.tasks : seed.tasks).map((task) => ({
      ...task,
      originalDeadline: task.originalDeadline ?? task.deadline,
      assignmentHistory: Array.isArray(task.assignmentHistory) ? task.assignmentHistory : [],
      extensionRequests: Array.isArray(task.extensionRequests) ? task.extensionRequests : [],
    }))
    const followUps = (Array.isArray(parsed.followUps) ? parsed.followUps : seed.followUps).map((followUp) => ({
      ...followUp,
      originalDueAt: followUp.originalDueAt ?? followUp.dueAt,
      extensionRequests: Array.isArray(followUp.extensionRequests) ? followUp.extensionRequests : [],
    }))
    const leads = (Array.isArray(parsed.leads) ? parsed.leads : seed.leads).map((lead) => ({
      ...lead,
      // Legacy rows created before the simplified workflow went through a
      // senior review step. They now belong to the manager's queue.
      stage: lead.stage === 'Senior Review' ? ('Manager Review' as LeadStage) : lead.stage,
      handover: lead.handover
        ? {
            ...lead.handover,
            salesManagerId: lead.handover.salesManagerId ?? null,
            salesManagerName: lead.handover.salesManagerName ?? 'Sales Manager',
            salesStatus: lead.handover.salesStatus ?? 'Assigned',
            salesProgress: typeof lead.handover.salesProgress === 'number' ? lead.handover.salesProgress : 10,
            lastUpdatedAt: lead.handover.lastUpdatedAt ?? lead.handover.handoverAt ?? now,
            updates: Array.isArray(lead.handover.updates) ? lead.handover.updates : [],
          }
        : null,
    }))
    const expenses = (Array.isArray(parsed.expenses) ? parsed.expenses : seed.expenses).map((expense) => ({
      ...expense,
      status:
        expense.status === 'Under Senior Review'
          ? ('Manager Review' as MarketingExpense['status'])
          : expense.status,
    }))
    const ideas = (Array.isArray(parsed.ideas) ? parsed.ideas : seed.ideas).map((idea) => ({
      ...idea,
      status:
        idea.status === 'Under Senior Review'
          ? ('Pending Manager Review' as MarketingIdea['status'])
          : idea.status,
    }))
    return {
      sectors: Array.isArray(parsed.sectors) ? parsed.sectors : seed.sectors,
      employees: Array.isArray(parsed.employees) ? parsed.employees : seed.employees,
      tasks,
      plans,
      campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : seed.campaigns,
      leads,
      followUps,
      expenses,
      ideas,
      approvalRequests: Array.isArray(parsed.approvalRequests) ? parsed.approvalRequests : seed.approvalRequests,
      activities: Array.isArray(parsed.activities) ? parsed.activities : seed.activities,
      monthly: Array.isArray(parsed.monthly) ? parsed.monthly : seed.monthly,
      teamRequests: Array.isArray(parsed.teamRequests) ? parsed.teamRequests : seed.teamRequests,
      walletAllocations: Array.isArray(parsed.walletAllocations) ? parsed.walletAllocations : seed.walletAllocations,
    }
  } catch {
    return seed
  }
}

function timeline(actor: Actor, action: string, note: string, tone: MarketingTimelineEntry['tone'] = 'info'): MarketingTimelineEntry {
  return {
    id: uid('MTL'),
    at: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.roleLabel,
    action,
    note,
    tone,
  }
}

/** Shared notification to the Marketing Manager (common header, green dot). */
const MARKETING_ERP_USERS: Record<string, string> = {
  'TOT-MKT-0087': 'usr-mkt-mgr',
  'TOT-MKT-0218': 'usr-mkt-senior',
  'TOT-MKT-0142': 'usr-mkt-junior',
}

function addMarketingSharedNotification(
  title: string,
  message: string,
  actionUrl: string,
  recipientUserId: string = 'usr-mkt-mgr',
) {
  addSharedNotification({
    userId: recipientUserId,
    title,
    message,
    type: 'info',
    actionUrl,
    sourceModule: 'Marketing',
  })
}

/**
 * Register (or re-register) a finance review for a marketing item. Reuses the
 * existing bridge record whenever possible so a plan/request keeps one finance
 * ticket across resubmissions — never a duplicate.
 */
function ensureFinanceReview(reference: {
  campaignName: string
  objective: string
  requestedAmount: number
  expectedOutcomes: string
  marketingPlanId?: string | null
  approvalRequestId?: string | null
  requesterName: string
  campaignStartDate?: string | null
  campaignEndDate?: string | null
  targetAudience?: string | null
  products?: string[] | null
  expectedSales?: number | null
  expectedReturn?: number | null
}) {
  if (!reference.requestedAmount || reference.requestedAmount <= 0) return null
  const store = useErpStore.getState?.() as
    | { currentUser?: { id?: string; name?: string } | null }
    | undefined
  const existing = listCampaignBudgetRequests().find(
    (item) =>
      (reference.marketingPlanId && item.marketingPlanId === reference.marketingPlanId) ||
      (reference.approvalRequestId && item.approvalRequestId === reference.approvalRequestId),
  )
  if (existing) {
    if (existing.status === 'pending' || existing.status === 'approved' || existing.status === 'partially_approved') {
      return existing
    }
    return resubmitFinanceRequestFor(
      {
        marketingPlanId: reference.marketingPlanId,
        approvalRequestId: reference.approvalRequestId,
      },
      { note: 'Resubmitted for finance review.', resubmittedBy: reference.requesterName },
    )
  }
  return createCampaignBudgetRequest({
    campaignName: reference.campaignName,
    objective: reference.objective,
    requestedAmount: reference.requestedAmount,
    expectedOutcomes: reference.expectedOutcomes,
    marketingPlanId: reference.marketingPlanId ?? null,
    approvalRequestId: reference.approvalRequestId ?? null,
    requestingUserId: store?.currentUser?.id ?? 'usr-mkt-mgr',
    requestingUserName: reference.requesterName,
    department: 'Marketing',
    campaignStartDate: reference.campaignStartDate ?? undefined,
    campaignEndDate: reference.campaignEndDate ?? undefined,
    targetAudience: reference.targetAudience ?? undefined,
    products: reference.products ?? undefined,
    expectedSales: reference.expectedSales ?? undefined,
    expectedReturn: reference.expectedReturn ?? undefined,
  })
}

export function MarketingDepartmentProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MarketingDepartmentState>(hydrate)
  const demoData = useOptionalDemoData()
  const dataSource = demoData?.dataSource ?? 'demo'
  const apiLeads = demoData?.data.leads
  const refreshFromApi = demoData?.refreshFromApi

  /** API mode uses canonical ERP leads so the handover target is a real UUID. */
  useEffect(() => {
    if (dataSource !== 'api' || !apiLeads) return
    setState((current) => {
      const fallbackSectorId = current.sectors[0]?.id ?? 'SEC-FIELD'
      const leads = apiLeads.map((apiLead) => {
        const existing = current.leads.find(
          (item) => item.id === apiLead.id || item.backendId === apiLead.id,
        )
        return mapApiLeadToWorkspaceLead(apiLead, existing?.sectorId ?? fallbackSectorId)
      })
      return { ...current, leads }
    })
  }, [apiLeads, dataSource])

  /** Pull HR-owned Marketing employees into the department roster. */
  const withHrEmployees = useCallback((current: MarketingDepartmentState): MarketingDepartmentState => {
    const hrEmployees = readHrMarketingEmployees()
    if (!hrEmployees) return current
    const merged = mergeHrMarketingEmployees(current.employees, hrEmployees, current.sectors)
    return merged.changed ? { ...current, employees: merged.employees } : current
  }, [])

  useEffect(() => {
    if (dataSource === 'api') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* Session-only when browser storage is unavailable. */
    }
  }, [dataSource, state])

  // HR is the source of truth for people. Re-read its demo store on mount and
  // whenever HR changes, so new hires and deactivations reach Marketing without
  // a refresh or a duplicated employee record.
  useEffect(() => {
    const syncEmployees = () => setState((current) => withHrEmployees(current))
    syncEmployees()
    const handleStorage = (event: StorageEvent) => {
      if (event.key === HR_STORAGE_KEY) syncEmployees()
    }
    window.addEventListener(HR_UPDATED_EVENT, syncEmployees)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener(HR_UPDATED_EVENT, syncEmployees)
      window.removeEventListener('storage', handleStorage)
    }
  }, [withHrEmployees])

  // Finance decisions made in the Finance dashboard flow back into marketing
  // records through the shared bridge: plans become Active/Rejected and
  // approval requests leave the finance stage. Applied exactly once per
  // decision and never duplicated.
  useEffect(() => {
    const applyFinanceDecisions = () => {
      const requests = listCampaignBudgetRequests()
      if (!requests.length) return
      const financeApprovedStatuses = ['approved', 'partially_approved'] as const
      const isDecided = (status: string) =>
        status === 'approved' ||
        status === 'partially_approved' ||
        status === 'rejected' ||
        status === 'changes_requested'
      setState((current) => {
        let changed = false
        const now = new Date().toISOString()

        const plans = current.plans.map((plan) => {
          if (plan.status !== 'Pending Finance Approval') return plan
          const decided = requests.find(
            (item) => item.marketingPlanId === plan.id && isDecided(item.status),
          )
          if (!decided) return plan
          changed = true
          const reviewer = decided.reviewedByUserName || 'Finance'
          const approved = financeApprovedStatuses.includes(decided.status as (typeof financeApprovedStatuses)[number])
          const changes = decided.status === 'changes_requested'
          const status: PlanStatus = approved ? 'Active' : changes ? 'Changes Requested' : 'Rejected'
          return {
            ...plan,
            status,
            financeReviewedAt: decided.reviewedAt ?? now,
            financeReviewerName: reviewer,
            financeRemarks: decided.reviewNotes ?? '',
            updatedAt: now,
            history: [
              timeline(
                { id: decided.reviewedByUserId ?? 'finance', name: reviewer, role: 'finance', roleLabel: 'Finance' },
                approved
                  ? decided.status === 'partially_approved'
                    ? `Finance partially approved — ₹${(decided.approvedAmount ?? 0).toLocaleString('en-IN')} released`
                    : 'Finance approved — plan active'
                  : changes
                    ? 'Finance requested changes'
                    : 'Finance rejected the plan',
                decided.reviewNotes || `Finance decision recorded by ${reviewer}.`,
                approved ? 'success' : changes ? 'warning' : 'danger',
              ),
              ...(plan.history ?? []),
            ],
          }
        })

        const approvalRequests = current.approvalRequests.map((request) => {
          if (request.stage !== 'finance' || request.status !== 'Pending Finance Approval') return request
          const decided = requests.find(
            (item) => item.approvalRequestId === request.id && isDecided(item.status),
          )
          if (!decided) return request
          changed = true
          const reviewer = decided.reviewedByUserName || 'Finance'
          const approved = financeApprovedStatuses.includes(decided.status as (typeof financeApprovedStatuses)[number])
          const changes = decided.status === 'changes_requested'
          const status: MarketingApprovalRequest['status'] = approved
            ? 'Approved'
            : changes
              ? 'Changes Requested'
              : 'Rejected'
          const stage: MarketingApprovalRequest['stage'] = approved || !changes ? 'closed' : 'finance'
          return {
            ...request,
            status,
            stage,
            updatedAt: now,
            timeline: [
              timeline(
                { id: decided.reviewedByUserId ?? 'finance', name: reviewer, role: 'finance', roleLabel: 'Finance' },
                approved
                  ? decided.status === 'partially_approved'
                    ? `Finance partially approved — ₹${(decided.approvedAmount ?? 0).toLocaleString('en-IN')} released`
                    : 'Finance approved'
                  : changes
                    ? 'Finance requested changes'
                    : 'Finance rejected',
                decided.reviewNotes || `Finance decision recorded by ${reviewer}.`,
                approved ? 'success' : changes ? 'warning' : 'danger',
              ),
              ...request.timeline,
            ],
          }
        })

        return changed ? { ...current, plans, approvalRequests } : current
      })
    }
    applyFinanceDecisions()
    const handleBridge = () => applyFinanceDecisions()
    window.addEventListener(SHARED_BRIDGE_EVENT, handleBridge)
    window.addEventListener('storage', handleBridge)
    return () => {
      window.removeEventListener(SHARED_BRIDGE_EVENT, handleBridge)
      window.removeEventListener('storage', handleBridge)
    }
  }, [])

  // Sales owns the outcome after handover. Apply any Sales-side progress
  // updates (accept / assign / reject / convert) recorded through the shared
  // bridge so the Marketing handover tracker reflects reality. Updates are
  // applied by id exactly once and never create new lead records.
  useEffect(() => {
    const applySalesUpdates = () => {
      const updates = listSalesLeadUpdates()
      if (!updates.length) return
      setState((current) => {
        let changed = false
        const leads = current.leads.map((lead) => {
          if (!lead.handover) return lead
          const appliedIds = new Set((lead.handover.updates ?? []).map((item) => item.id))
          const relevant = updates
            .filter((update) => update.marketingRecordRef === lead.id && !appliedIds.has(update.id))
            .sort((a, b) => a.at.localeCompare(b.at))
          if (!relevant.length) return lead
          changed = true
          const mapStatus = (status: string): NonNullable<MarketingLead['handover']>['salesStatus'] => {
            switch (status) {
              case 'Assigned':
                return 'Assigned'
              case 'Accepted':
              case 'In Progress':
              case 'Contacted':
              case 'Qualified':
                return 'In Progress'
              case 'Follow-up':
              case 'Follow Up':
                return 'Customer Follow-up'
              case 'Converted':
              case 'Won':
              case 'Closed Won':
              case 'Rejected':
              case 'Lost':
              case 'Closed Lost':
                return 'Closed'
              default:
                return 'In Progress'
            }
          }
          const last = relevant[relevant.length - 1]
          const bridgeNoteSuffix = (update: SalesLeadUpdate) => {
            const assignee = update.assignedEmployeeName ?? ''
            const note = update.note ?? ''
            // Avoid doubling "Assigned to X — assigned to X" when the Sales
            // note already names the assignee.
            if (note && assignee && note.toLowerCase().includes(assignee.toLowerCase())) {
              return note
            }
            return [assignee ? `Assigned to ${assignee}.` : '', note]
              .filter(Boolean)
              .join(' ')
              .trim()
          }
          const applied = relevant.map((update) => ({
            id: update.id,
            at: update.at,
            byId: 'sales',
            byName: update.by ?? 'Sales',
            status: mapStatus(update.status) ?? 'In Progress',
            progress: update.progress,
            note: bridgeNoteSuffix(update) || `Sales updated the lead to ${update.status}.`,
          }))
          return {
            ...lead,
            stage: last.status === 'Converted' ? ('Won' as const) : lead.stage,
            updatedAt: last.at,
            handover: {
              ...lead.handover,
              salesStatus: mapStatus(last.status),
              salesProgress: Math.max(lead.handover.salesProgress ?? 0, last.progress),
              salesRepId: last.assignedEmployeeId ?? lead.handover.salesRepId,
              salesRepName: last.assignedEmployeeName ?? lead.handover.salesRepName,
              lastUpdatedAt: last.at,
              updates: [...applied.reverse(), ...(lead.handover.updates ?? [])],
            },
          }
        })
        return changed ? { ...current, leads } : current
      })
    }
    applySalesUpdates()
    const handleBridge = () => applySalesUpdates()
    window.addEventListener(SALES_LEAD_BRIDGE_EVENT, handleBridge)
    window.addEventListener('storage', handleBridge)
    return () => {
      window.removeEventListener(SALES_LEAD_BRIDGE_EVENT, handleBridge)
      window.removeEventListener('storage', handleBridge)
    }
  }, [])

  const createSector = useCallback<MarketingDepartmentContextValue['createSector']>((draft, actor) => {
    const now = new Date().toISOString()
    const baseCode = draft.name
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .toUpperCase()
      .slice(0, 14)
    const sector: MarketingSector = {
      id: uid('SEC'),
      name: draft.name,
      code: baseCode || 'SECTOR',
      description: draft.description,
      objective: draft.objective,
      leaderId: draft.leaderId,
      monthlyLeadTarget: draft.monthlyLeadTarget,
      monthlyActivityTarget: draft.monthlyActivityTarget,
      budget: draft.budget,
      spent: 0,
      startDate: draft.startDate,
      endDate: draft.endDate,
      priority: draft.priority,
      status: 'Active',
      color: 'var(--chart-6)',
      createdAt: now,
    }
    setState((current) => {
      const senior = current.employees.find((employee) => employee.id === draft.leaderId)
      const employees = current.employees.map((employee) => {
        if (draft.leaderId && employee.id === draft.leaderId) {
          return { ...employee, sectorId: sector.id }
        }
        if (draft.juniorIds.includes(employee.id)) {
          return { ...employee, sectorId: sector.id, seniorId: draft.leaderId ?? senior?.id ?? null }
        }
        return employee
      })
      return {
        ...current,
        sectors: [sector, ...current.sectors],
        employees,
        activities: [
          {
            id: uid('ACT'),
            employeeId: actor.id,
            employeeName: actor.name,
            sectorId: sector.id,
            type: 'Meeting',
            title: `Created sector: ${sector.name}`,
            detail: `New marketing sector created with a monthly lead target of ${draft.monthlyLeadTarget}.`,
            at: now,
            duration: 0,
            leadsCaptured: 0,
            status: 'Completed',
          },
          ...current.activities,
        ],
      }
    })
    return sector
  }, [])

  const updateSector = useCallback<MarketingDepartmentContextValue['updateSector']>((id, patch) => {
    setState((current) => ({
      ...current,
      sectors: current.sectors.map((sector) => (sector.id === id ? { ...sector, ...patch } : sector)),
    }))
  }, [])

  const deactivateSector = useCallback<MarketingDepartmentContextValue['deactivateSector']>((id) => {
    setState((current) => ({
      ...current,
      sectors: current.sectors.map((sector) =>
        sector.id === id
          ? { ...sector, status: sector.status === 'Deactivated' ? 'Active' : 'Deactivated' }
          : sector,
      ),
    }))
  }, [])

  const assignSectorLeader = useCallback<MarketingDepartmentContextValue['assignSectorLeader']>(
    (sectorId, seniorId) => {
      setState((current) => {
        const sector = current.sectors.find((item) => item.id === sectorId)
        if (!sector) return current
        const employees = current.employees.map((employee) => {
          if (employee.role !== 'senior') return employee
          if (employee.id === seniorId) return { ...employee, sectorId }
          if (employee.id === sector.leaderId) return { ...employee, sectorId: null }
          return employee
        })
        return {
          ...current,
          sectors: current.sectors.map((item) =>
            item.id === sectorId ? { ...item, leaderId: seniorId } : item,
          ),
          employees: employees.map((employee) =>
            employee.sectorId === sectorId && employee.role === 'junior'
              ? { ...employee, seniorId }
              : employee,
          ),
        }
      })
    },
    [],
  )

  const addEmployee = useCallback<MarketingDepartmentContextValue['addEmployee']>((draft) => {
    const now = new Date().toISOString()
    const sector = state.sectors.find((item) => item.id === draft.sectorId)
    const employee: MarketingEmployee = {
      id: uid('MKT-EMP'),
      name: draft.name,
      email: draft.email,
      phone: draft.phone ?? '+91 90000 00000',
      role: draft.role,
      designation: draft.designation,
      sectorId: draft.sectorId,
      seniorId: draft.role === 'junior' ? sector?.leaderId ?? null : null,
      location: draft.location,
      joinDate: dateOnlyFromNow(0),
      status: 'Active',
      targetLeads: draft.targetLeads,
      activityStatus: 'Available',
      skills: [],
    }
    setState((current) => ({ ...current, employees: [...current.employees, employee] }))
    return employee
  }, [state.sectors])

  const transferEmployee = useCallback<MarketingDepartmentContextValue['transferEmployee']>(
    (employeeId, sectorId) => {
      setState((current) => {
        const sector = current.sectors.find((item) => item.id === sectorId)
        return {
          ...current,
          employees: current.employees.map((employee) =>
            employee.id === employeeId
              ? {
                  ...employee,
                  sectorId,
                  seniorId: employee.role === 'junior' ? sector?.leaderId ?? null : employee.seniorId,
                }
              : employee,
          ),
        }
      })
    },
    [],
  )

  const setSectorTargets = useCallback<MarketingDepartmentContextValue['setSectorTargets']>(
    (sectorId, monthlyLeadTarget, monthlyActivityTarget) => {
      setState((current) => ({
        ...current,
        sectors: current.sectors.map((sector) =>
          sector.id === sectorId ? { ...sector, monthlyLeadTarget, monthlyActivityTarget } : sector,
        ),
      }))
    },
    [],
  )

  const allocateBudget = useCallback<MarketingDepartmentContextValue['allocateBudget']>(
    (sectorId, totalBudget, actor) => {
      setState((current) => ({
        ...current,
        sectors: current.sectors.map((sector) =>
          sector.id === sectorId
            ? {
                ...sector,
                budget: Math.max(0, totalBudget),
              }
            : sector,
        ),
        activities: [
          {
            id: uid('ACT'),
            employeeId: actor.id,
            employeeName: actor.name,
            sectorId,
            type: 'Meeting',
            title: 'Sector budget updated',
            detail: `Total sector budget set to ₹${Math.round(totalBudget).toLocaleString('en-IN')}.`,
            at: new Date().toISOString(),
            duration: 0,
            leadsCaptured: 0,
            status: 'Completed',
          },
          ...current.activities,
        ],
      }))
    },
    [],
  )

  const notifyTaskAssignment = useCallback<
    (task: MarketingTask, actor: Actor, actionLabel: string) => void
  >(
    (task, actor, actionLabel) => {
      const employeeIds = [task.assignedSeniorId, task.assignedJuniorId].filter(
        (id): id is string => Boolean(id),
      )
      if (!employeeIds.length && task.assigneeType === 'sector') {
        const leaderId = state.sectors.find((sector) => sector.id === task.sectorId)?.leaderId
        if (leaderId) employeeIds.push(leaderId)
      }
      const store = useErpStore.getState() as {
        users?: Array<{ id: string; name: string; email?: string; employeeId?: string }>
        addNotification?: (n: {
          userId: string
          title: string
          message: string
          type: 'info' | 'warning' | 'success' | 'alert'
          actionUrl?: string
          sourceModule?: string
        }) => void
      }
      const users = store.users ?? []
      const addNotification = store.addNotification
      if (typeof addNotification !== 'function') return
      for (const employeeId of employeeIds) {
        if (employeeId === actor.id) continue
        const employee = state.employees.find((item) => item.id === employeeId)
        const employeeEmail = employee?.email
        const user =
          users.find((item) => item.employeeId === employeeId) ??
          (employeeEmail
            ? users.find((item) => (item.email ?? '').trim().toLowerCase() === employeeEmail.trim().toLowerCase())
            : undefined)
        const userId = user?.id ?? MARKETING_ERP_USERS[employeeId]
        if (!userId) continue
        addNotification({
          userId,
          title: actionLabel === 'reassigned the task' ? 'Marketing task reassigned' : 'Marketing task assigned',
          message: `${actor.name} ${actionLabel} "${task.title}"${task.deadline ? ` due ${task.deadline}` : ''}.`,
          type: 'info',
          actionUrl: `/marketing/workspace/tasks?task=${encodeURIComponent(task.id)}`,
          sourceModule: 'Marketing',
        })
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.employees, state.sectors],
  )

  const addTask = useCallback<MarketingDepartmentContextValue['addTask']>((draft, actor) => {
    const now = new Date().toISOString()
    const task: MarketingTask = {
      ...draft,
      id: uid('TSK'),
      createdById: actor.id,
      createdByName: actor.name,
      assignedSeniorId: draft.assignedSeniorId,
      assignedJuniorId: draft.assignedJuniorId,
      status: 'Not Started',
      progress: 0,
      parentId: draft.parentId ?? null,
      notes: [],
      originalDeadline: draft.deadline,
      assignmentHistory: [
        {
          id: uid('TSKA'),
          at: now,
          assignedById: actor.id,
          assignedByName: actor.name,
          fromSeniorId: null,
          fromJuniorId: null,
          toSeniorId: draft.assignedSeniorId,
          toJuniorId: draft.assignedJuniorId,
          note: 'Assigned at task creation.',
        },
      ],
      extensionRequests: [],
      createdAt: now,
      updatedAt: now,
    }
    setState((current) => ({ ...current, tasks: [task, ...current.tasks] }))
    notifyTaskAssignment(task, actor, 'assigned a task to you')
    return task
  }, [notifyTaskAssignment])

  const updateTask = useCallback<MarketingDepartmentContextValue['updateTask']>((id, patch) => {
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === id ? { ...task, ...patch, updatedAt: new Date().toISOString() } : task,
      ),
    }))
  }, [])

  const addTaskNote = useCallback<MarketingDepartmentContextValue['addTaskNote']>(
    (id, note, actor, kind) => {
      const entry = {
        id: uid('TSKN'),
        at: new Date().toISOString(),
        authorId: actor.id,
        authorName: actor.name,
        note,
        kind,
      }
      setState((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === id
            ? { ...task, notes: [entry, ...task.notes], updatedAt: entry.at }
            : task,
        ),
      }))
    },
    [],
  )

  const reviewTask = useCallback<MarketingDepartmentContextValue['reviewTask']>((id, decision, actor, note) => {
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((task) => {
        if (task.id !== id) return task
        const entry = {
          id: uid('TSKN'),
          at: new Date().toISOString(),
          authorId: actor.id,
          authorName: actor.name,
          note,
          kind: 'review' as const,
        }
        return {
          ...task,
          status: decision === 'approve' ? ('Completed' as const) : ('In Progress' as const),
          progress: decision === 'approve' ? 100 : Math.min(90, task.progress),
          reviewNote: note,
          notes: [entry, ...task.notes],
          updatedAt: entry.at,
        }
      }),
    }))
  }, [])

  const reassignTask = useCallback<MarketingDepartmentContextValue['reassignTask']>((id, input, actor) => {
    const now = new Date().toISOString()
    const task = state.tasks.find((item) => item.id === id)
    if (!task) return
    const event = {
      id: uid('TSKA'),
      at: now,
      assignedById: actor.id,
      assignedByName: actor.name,
      fromSeniorId: task.assignedSeniorId,
      fromJuniorId: task.assignedJuniorId,
      toSeniorId: input.assignedSeniorId,
      toJuniorId: input.assignedJuniorId,
      note: input.note || 'Assignment updated by the manager.',
    }
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((item) =>
        item.id === id
          ? {
              ...item,
              assigneeType: input.assigneeType,
              assignedSeniorId: input.assignedSeniorId,
              assignedJuniorId: input.assignedJuniorId,
              deadline: input.deadline || item.deadline,
              originalDeadline: item.originalDeadline ?? item.deadline,
              assignmentHistory: [event, ...(item.assignmentHistory ?? [])],
              updatedAt: now,
            }
          : item,
      ),
      activities: [
        {
          id: uid('ACT'),
          employeeId: actor.id,
          employeeName: actor.name,
          sectorId: task.sectorId,
          type: 'Meeting',
          title: 'Task reassigned',
          detail: `${task.title} was reassigned. ${event.note}`,
          at: now,
          duration: 0,
          leadsCaptured: 0,
          status: 'Completed',
        },
        ...current.activities,
      ],
    }))
    notifyTaskAssignment(
      {
        ...task,
        assigneeType: input.assigneeType,
        assignedSeniorId: input.assignedSeniorId,
        assignedJuniorId: input.assignedJuniorId,
        deadline: input.deadline || task.deadline,
      },
      actor,
      'reassigned the task',
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.tasks, notifyTaskAssignment])

  const requestTaskExtension = useCallback<MarketingDepartmentContextValue['requestTaskExtension']>(
    (id, reason, proposedDeadline, actor) => {
      setState((current) => ({
        ...current,
        tasks: current.tasks.map((task) =>
          task.id === id
            ? {
                ...task,
                originalDeadline: task.originalDeadline ?? task.deadline,
                extensionRequests: [
                  {
                    id: uid('TSKX'),
                    requestedAt: new Date().toISOString(),
                    requestedById: actor.id,
                    requestedByName: actor.name,
                    reason,
                    originalDeadline: task.originalDeadline ?? task.deadline,
                    proposedDeadline,
                    status: 'Pending',
                    decidedAt: null,
                    decidedById: null,
                    decidedByName: null,
                    decisionNote: '',
                  },
                  ...(task.extensionRequests ?? []),
                ],
                updatedAt: new Date().toISOString(),
              }
            : task,
        ),
      }))
    },
    [],
  )

  const decideTaskExtension = useCallback<MarketingDepartmentContextValue['decideTaskExtension']>(
    (taskId, requestId, decision, actor, note) => {
      const now = new Date().toISOString()
      setState((current) => ({
        ...current,
        tasks: current.tasks.map((task) => {
          if (task.id !== taskId) return task
          const request = (task.extensionRequests ?? []).find((item) => item.id === requestId)
          if (!request) return task
          const approved = decision === 'approve'
          return {
            ...task,
            deadline: approved ? request.proposedDeadline : task.deadline,
            originalDeadline: task.originalDeadline ?? request.originalDeadline,
            extensionRequests: (task.extensionRequests ?? []).map((item) =>
              item.id === requestId
                ? {
                    ...item,
                    status: approved ? ('Approved' as const) : ('Rejected' as const),
                    decidedAt: now,
                    decidedById: actor.id,
                    decidedByName: actor.name,
                    decisionNote: note,
                  }
                : item,
            ),
            notes: [
              {
                id: uid('TSKN'),
                at: now,
                authorId: actor.id,
                authorName: actor.name,
                note: approved
                  ? `Extension approved to ${request.proposedDeadline}. ${note}`.trim()
                  : `Extension rejected. ${note}`.trim(),
                kind: 'review' as const,
              },
              ...task.notes,
            ],
            updatedAt: now,
          }
        }),
      }))
    },
    [],
  )

  const createPlan = useCallback<MarketingDepartmentContextValue['createPlan']>((draft, actor) => {
    const now = new Date().toISOString()
    const plan: MarketingPlan = {
      ...draft,
      id: uid('PLN'),
      createdById: actor.id,
      createdAt: now,
      updatedAt: now,
      submittedAt: draft.status === 'Draft' ? null : now,
      history: [
        timeline(actor, 'Plan created', `${draft.title} was created for ${draft.type.toLowerCase()} planning.`, 'info'),
      ],
    }
    setState((current) => ({ ...current, plans: [plan, ...current.plans] }))
    return plan
  }, [])

  const updatePlan = useCallback<MarketingDepartmentContextValue['updatePlan']>(
    (id, patch, actor, note = 'Plan details updated.') => {
      const now = new Date().toISOString()
      setState((current) => ({
        ...current,
        plans: current.plans.map((plan) =>
          plan.id === id
            ? {
                ...plan,
                ...patch,
                updatedAt: now,
                history: [
                  timeline(actor, 'Plan updated', note, 'neutral'),
                  ...(plan.history ?? []),
                ],
              }
            : plan,
        ),
      }))
    },
    [],
  )

  const submitPlan = useCallback<MarketingDepartmentContextValue['submitPlan']>((id, actor) => {
    const now = new Date().toISOString()
    setState((current) => ({
      ...current,
      plans: current.plans.map((plan) =>
        plan.id === id
          ? {
              ...plan,
              status: 'Pending Manager Review',
              submittedAt: now,
              updatedAt: now,
              managerRemarks: '',
              financeRemarks: '',
              history: [
                timeline(
                  actor,
                  'Submitted to manager',
                  'Plan submitted for manager review. Finance review follows manager approval.',
                  'info',
                ),
                ...(plan.history ?? []),
              ],
            }
          : plan,
      ),
    }))
  }, [])

  const decidePlanManager = useCallback<MarketingDepartmentContextValue['decidePlanManager']>(
    (id, decision, actor, note) => {
      const now = new Date().toISOString()
      const plan = state.plans.find((item) => item.id === id)
      setState((current) => ({
        ...current,
        plans: current.plans.map((plan) => {
          if (plan.id !== id) return plan
          const status: PlanStatus =
            decision === 'approve'
              ? 'Pending Finance Approval'
              : decision === 'reject'
                ? 'Rejected'
                : 'Changes Requested'
          const action =
            decision === 'approve'
              ? 'Manager approved and forwarded to Finance'
              : decision === 'reject'
                ? 'Manager rejected the plan'
                : 'Manager requested changes'
          return {
            ...plan,
            status,
            managerReviewedAt: now,
            managerReviewerName: actor.name,
            managerRemarks: note,
            updatedAt: now,
            history: [
              timeline(
                actor,
                action,
                note || 'Manager review recorded.',
                decision === 'approve' ? 'success' : decision === 'reject' ? 'danger' : 'warning',
              ),
              ...(plan.history ?? []),
            ],
          }
        }),
      }))
      // Manager approval forwards the plan to Finance: register a finance
      // review so the request reaches the Finance dashboard exactly once.
      if (decision === 'approve' && plan) {
        ensureFinanceReview({
          campaignName: plan.title,
          objective: plan.objective,
          requestedAmount: plan.budget,
          expectedOutcomes: plan.expectedResults || plan.objective,
          marketingPlanId: plan.id,
          requesterName: actor.name,
          campaignStartDate: plan.startDate,
          campaignEndDate: plan.deadline,
          targetAudience: plan.targetAudience,
          expectedSales: plan.expectedLeads,
        })
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.plans],
  )

  const decidePlanFinance = useCallback<MarketingDepartmentContextValue['decidePlanFinance']>(
    (id, decision, actor, note) => {
      const now = new Date().toISOString()
      setState((current) => ({
        ...current,
        plans: current.plans.map((plan) => {
          if (plan.id !== id) return plan
          return {
            ...plan,
            status: decision === 'approve' ? 'Active' : 'Rejected',
            financeReviewedAt: now,
            financeReviewerName: actor.name,
            financeRemarks: note,
            updatedAt: now,
            history: [
              timeline(
                actor,
                decision === 'approve' ? 'Finance approved — plan active' : 'Finance rejected the plan',
                note || 'Finance/Admin decision recorded.',
                decision === 'approve' ? 'success' : 'danger',
              ),
              ...(plan.history ?? []),
            ],
          }
        }),
      }))
    },
    [],
  )

  const updatePlanStatus = useCallback<MarketingDepartmentContextValue['updatePlanStatus']>(
    (id, status, actor, note = '') => {
      setState((current) => ({
        ...current,
        plans: current.plans.map((plan) =>
          plan.id === id
            ? {
                ...plan,
                status,
                updatedAt: new Date().toISOString(),
                history: [
                  timeline(actor, `Plan status: ${status}`, note || `Marketing plan moved to ${status}.`, 'info'),
                  ...(plan.history ?? []),
                ],
              }
            : plan,
        ),
        activities: [
          {
            id: uid('ACT'),
            employeeId: actor.id,
            employeeName: actor.name,
            sectorId: current.plans.find((plan) => plan.id === id)?.sectorId ?? '',
            type: 'Meeting',
            title: `Plan status: ${status}`,
            detail: note || `Marketing plan moved to ${status}.`,
            at: new Date().toISOString(),
            duration: 0,
            leadsCaptured: 0,
            status: 'Completed',
          },
          ...current.activities,
        ],
      }))
    },
    [],
  )

  const createCampaign = useCallback<MarketingDepartmentContextValue['createCampaign']>((draft, actor) => {
    const now = new Date().toISOString()
    const campaign: MarketingCampaign = {
      ...draft,
      id: uid('CMP'),
      baselineLeads: 0,
      createdById: actor.id,
      createdAt: now,
      updatedAt: now,
    }
    setState((current) => ({ ...current, campaigns: [campaign, ...current.campaigns] }))
    return campaign
  }, [])

  const updateCampaignStatus = useCallback<MarketingDepartmentContextValue['updateCampaignStatus']>(
    (id, status, _actor, _note = '') => {
      setState((current) => ({
        ...current,
        campaigns: current.campaigns.map((campaign) =>
          campaign.id === id
            ? { ...campaign, status, updatedAt: new Date().toISOString() }
            : campaign,
        ),
      }))
    },
    [],
  )

  const addLead = useCallback<MarketingDepartmentContextValue['addLead']>((draft, actor) => {
    const now = new Date().toISOString()
    const employee = state.employees.find((item) => item.id === actor.id)
    const seniorId =
      actor.role === 'senior'
        ? actor.id
        : actor.role === 'manager'
          ? state.sectors.find((sector) => sector.id === draft.sectorId)?.leaderId ?? null
          : employee?.seniorId ?? null
    const lead: MarketingLead = {
      ...draft,
      id: uid('LD'),
      assignedSeniorId: seniorId,
      assignedJuniorId: actor.role === 'junior' ? actor.id : null,
      createdById: actor.id,
      stage: 'New Lead',
      rejectionReason: '',
      createdAt: now,
      updatedAt: now,
      followUps: [],
      reviews: [
        {
          id: uid('LRV'),
          at: now,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.roleLabel,
          action: 'Lead created',
          fromStage: 'New Lead',
          toStage: 'New Lead',
          note: `Lead registered from ${draft.source}.`,
        },
      ],
      handover: null,
      salesOutcome: null,
    }
    setState((current) => {
      const followUps = draft.nextFollowUpAt
        ? [
            {
              id: uid('FU'),
              leadId: lead.id,
              sectorId: lead.sectorId,
              employeeId: actor.id,
              dueAt: draft.nextFollowUpAt,
              mode: 'Phone Call' as const,
              status: 'Scheduled' as const,
              result: '',
              notes: 'First follow-up scheduled during lead creation.',
              completedAt: null,
              createdAt: now,
              originalDueAt: draft.nextFollowUpAt,
              extensionRequests: [],
            },
            ...current.followUps,
          ]
        : current.followUps
      return { ...current, leads: [lead, ...current.leads], followUps }
    })
    return lead
  }, [state.employees, state.sectors])

  const updateLeadStage = useCallback<MarketingDepartmentContextValue['updateLeadStage']>(
    (id, stage, actor, action, note, patch) => {
      const lead = state.leads.find((item) => item.id === id)
      setState((current) => ({
        ...current,
        leads: current.leads.map((lead) => {
          if (lead.id !== id) return lead
          const review = {
            id: uid('LRV'),
            at: new Date().toISOString(),
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.roleLabel,
            action,
            fromStage: lead.stage,
            toStage: stage,
            note,
          }
          return {
            ...lead,
            ...patch,
            stage,
            updatedAt: review.at,
            reviews: [review, ...lead.reviews],
          }
        }),
      }))
      // Juniors/seniors submitting a lead to manager review must notify the
      // Marketing Manager — the common header shows the green unread dot.
      if (stage === 'Manager Review' && actor.role !== 'manager' && lead) {
        addMarketingSharedNotification(
          `${lead.name} is ready for your review`,
          `${actor.name} (${actor.roleLabel}) submitted ${lead.businessName || lead.name} for manager review. Lead ${lead.id}.`,
          '/marketing/workspace/pipeline',
        )
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.leads],
  )

  const scheduleFollowUp = useCallback<MarketingDepartmentContextValue['scheduleFollowUp']>((input) => {
    const followUp: MarketingFollowUp = {
      id: uid('FU'),
      leadId: input.leadId,
      sectorId: state.leads.find((lead) => lead.id === input.leadId)?.sectorId ?? '',
      employeeId: input.employeeId,
      dueAt: input.dueAt,
      mode: input.mode,
      status: 'Scheduled',
      result: '',
      notes: input.notes,
      completedAt: null,
      createdAt: new Date().toISOString(),
      originalDueAt: input.dueAt,
      extensionRequests: [],
    }
    setState((current) => ({ ...current, followUps: [followUp, ...current.followUps] }))
    return followUp
  }, [state.leads])

  const completeFollowUp = useCallback<MarketingDepartmentContextValue['completeFollowUp']>(
    (id, result, notes, nextActionAt, actor) => {
      const now = new Date().toISOString()
      setState((current) => {
        const followUp = current.followUps.find((item) => item.id === id)
        if (!followUp) return current
        const lead = current.leads.find((item) => item.id === followUp.leadId)
        const leadFollowUp = {
          id: uid('LFU'),
          at: now,
          mode: followUp.mode,
          employeeId: actor.id,
          employeeName: actor.name,
          result: result as MarketingLead['followUps'][number]['result'],
          notes,
          nextActionAt,
        }
        const nextFollowUp: MarketingFollowUp | null = nextActionAt
          ? {
              id: uid('FU'),
              leadId: followUp.leadId,
              sectorId: followUp.sectorId,
              employeeId: followUp.employeeId,
              dueAt: nextActionAt,
              mode: 'Phone Call',
              status: 'Scheduled',
              result: '',
              notes: 'Next follow-up scheduled from the previous conversation.',
              completedAt: null,
              createdAt: now,
              originalDueAt: nextActionAt,
              extensionRequests: [],
            }
          : null
        return {
          ...current,
          followUps: [
            ...(nextFollowUp ? [nextFollowUp] : []),
            ...current.followUps.map((item) =>
              item.id === id
                ? {
                    ...item,
                    status: 'Completed' as const,
                    result,
                    notes,
                    completedAt: now,
                  }
                : item,
            ),
          ],
          leads: current.leads.map((item) =>
            item.id === followUp.leadId
              ? {
                  ...item,
                  stage:
                    item.stage === 'New Lead' && result !== 'Not Interested'
                      ? ('Follow-up' as const)
                      : item.stage,
                  updatedAt: now,
                  followUps: [leadFollowUp, ...item.followUps],
                }
              : item,
          ),
          activities: lead
            ? [
                {
                  id: uid('ACT'),
                  employeeId: actor.id,
                  employeeName: actor.name,
                  sectorId: lead.sectorId,
                  type: 'Follow-up' as const,
                  title: `Follow-up completed — ${lead.name}`,
                  detail: `${followUp.mode}: ${result}. ${notes}`,
                  at: now,
                  duration: 15,
                  leadsCaptured: 0,
                  status: 'Completed' as const,
                },
                ...current.activities,
              ]
            : current.activities,
        }
      })
    },
    [],
  )

  const rescheduleFollowUp = useCallback<MarketingDepartmentContextValue['rescheduleFollowUp']>(
    (id, dueAt, notes) => {
      setState((current) => ({
        ...current,
        followUps: current.followUps.map((followUp) =>
          followUp.id === id
            ? { ...followUp, dueAt, notes, status: 'Scheduled' as const, completedAt: null }
            : followUp,
        ),
      }))
    },
    [],
  )

  const requestFollowUpExtension = useCallback<MarketingDepartmentContextValue['requestFollowUpExtension']>(
    (id, reason, proposedDueAt, actor) => {
      setState((current) => ({
        ...current,
        followUps: current.followUps.map((followUp) =>
          followUp.id === id
            ? {
                ...followUp,
                originalDueAt: followUp.originalDueAt ?? followUp.dueAt,
                extensionRequests: [
                  {
                    id: uid('FUX'),
                    kind: 'extension',
                    requestedAt: new Date().toISOString(),
                    requestedById: actor.id,
                    requestedByName: actor.name,
                    reason,
                    originalDueAt: followUp.originalDueAt ?? followUp.dueAt,
                    proposedDueAt,
                    status: 'Pending',
                    decidedAt: null,
                    decidedById: null,
                    decidedByName: null,
                    decisionNote: '',
                  },
                  ...(followUp.extensionRequests ?? []),
                ],
              }
            : followUp,
        ),
      }))
    },
    [],
  )

  const requestFollowUpInProgress = useCallback<MarketingDepartmentContextValue['requestFollowUpInProgress']>(
    (id, reason, actor) => {
      setState((current) => ({
        ...current,
        followUps: current.followUps.map((followUp) =>
          followUp.id === id
            ? {
                ...followUp,
                originalDueAt: followUp.originalDueAt ?? followUp.dueAt,
                inProgressReason: reason,
                extensionRequests: [
                  {
                    id: uid('FUX'),
                    kind: 'in-progress',
                    requestedAt: new Date().toISOString(),
                    requestedById: actor.id,
                    requestedByName: actor.name,
                    reason,
                    originalDueAt: followUp.originalDueAt ?? followUp.dueAt,
                    proposedDueAt: null,
                    status: 'Pending',
                    decidedAt: null,
                    decidedById: null,
                    decidedByName: null,
                    decisionNote: '',
                  },
                  ...(followUp.extensionRequests ?? []),
                ],
              }
            : followUp,
        ),
      }))
    },
    [],
  )

  const decideFollowUpExtension = useCallback<MarketingDepartmentContextValue['decideFollowUpExtension']>(
    (followUpId, requestId, decision, actor, note) => {
      const now = new Date().toISOString()
      setState((current) => ({
        ...current,
        followUps: current.followUps.map((followUp) => {
          if (followUp.id !== followUpId) return followUp
          const request = (followUp.extensionRequests ?? []).find((item) => item.id === requestId)
          if (!request) return followUp
          const approved = decision === 'approve'
          return {
            ...followUp,
            dueAt:
              approved && request.kind === 'extension' && request.proposedDueAt
                ? request.proposedDueAt
                : followUp.dueAt,
            status:
              approved && request.kind === 'in-progress'
                ? ('In Progress' as const)
                : approved && request.kind === 'extension'
                  ? ('Scheduled' as const)
                  : followUp.status,
            originalDueAt: followUp.originalDueAt ?? request.originalDueAt,
            inProgressReason:
              request.kind === 'in-progress' ? request.reason : followUp.inProgressReason,
            extensionRequests: (followUp.extensionRequests ?? []).map((item) =>
              item.id === requestId
                ? {
                    ...item,
                    status: approved ? ('Approved' as const) : ('Rejected' as const),
                    decidedAt: now,
                    decidedById: actor.id,
                    decidedByName: actor.name,
                    decisionNote: note,
                  }
                : item,
            ),
          }
        }),
      }))
    },
    [],
  )

  const addLeadRemark = useCallback<MarketingDepartmentContextValue['addLeadRemark']>(
    (leadId, note, actor) => {
      const now = new Date().toISOString()
      setState((current) => ({
        ...current,
        leads: current.leads.map((lead) =>
          lead.id === leadId
            ? {
                ...lead,
                updatedAt: now,
                reviews: [
                  {
                    id: uid('LRV'),
                    at: now,
                    actorId: actor.id,
                    actorName: actor.name,
                    actorRole: actor.roleLabel,
                    action: 'Remark added',
                    fromStage: lead.stage,
                    toStage: lead.stage,
                    note,
                  },
                  ...lead.reviews,
                ],
              }
            : lead,
        ),
      }))
    },
    [],
  )

  const logLeadCall = useCallback<MarketingDepartmentContextValue['logLeadCall']>(
    (leadId, input, actor) => {
      const now = new Date().toISOString()
      setState((current) => {
        const lead = current.leads.find((item) => item.id === leadId)
        if (!lead) return current
        const entry: LeadFollowUp = {
          id: uid('LFU'),
          at: now,
          mode: input.mode,
          employeeId: actor.id,
          employeeName: actor.name,
          result: input.outcome,
          notes: input.notes,
          nextActionAt: input.nextActionAt,
        }
        return {
          ...current,
          leads: current.leads.map((item) =>
            item.id === leadId
              ? {
                  ...item,
                  stage:
                    item.stage === 'New Lead' && input.outcome !== 'Not Interested'
                      ? ('Follow-up' as const)
                      : item.stage,
                  followUps: [entry, ...item.followUps],
                  updatedAt: now,
                  reviews: [
                    {
                      id: uid('LRV'),
                      at: now,
                      actorId: actor.id,
                      actorName: actor.name,
                      actorRole: actor.roleLabel,
                      action: 'Call logged',
                      fromStage: item.stage,
                      toStage:
                        item.stage === 'New Lead' && input.outcome !== 'Not Interested'
                          ? ('Follow-up' as const)
                          : item.stage,
                      note: `${input.mode}: ${input.outcome}. ${input.notes}`.trim(),
                    },
                    ...item.reviews,
                  ],
                }
              : item,
          ),
          activities: [
            {
              id: uid('ACT'),
              employeeId: actor.id,
              employeeName: actor.name,
              sectorId: lead.sectorId,
              type: 'Phone Call',
              title: `Call logged — ${lead.name}`,
              detail: `${input.mode}: ${input.outcome}. ${input.notes}`.trim(),
              at: now,
              duration: 15,
              leadsCaptured: 0,
              status: 'Completed',
              customerName: lead.name,
              customerPhone: lead.phone,
              callOutcome: input.outcome,
              followUpAt: input.nextActionAt,
              leadId: lead.id,
              remarks: input.notes,
            },
            ...current.activities,
          ],
        }
      })
    },
    [],
  )

  const submitExpense = useCallback<MarketingDepartmentContextValue['submitExpense']>((draft, actor) => {
    const now = new Date().toISOString()
    // Junior and senior expenses both route straight to the manager; finance
    // takes over only after the manager approves.
    const status: MarketingExpense['status'] = 'Manager Review'
    const expense: MarketingExpense = {
      ...draft,
      id: uid('EXP'),
      employeeId: actor.id,
      employeeName: actor.name,
      status,
      comments: '',
      createdAt: now,
      updatedAt: now,
      timeline: [timeline(actor, 'Expense submitted', draft.description, 'info')],
    }
    setState((current) => ({ ...current, expenses: [expense, ...current.expenses] }))
    if (actor.role !== 'manager') {
      addMarketingSharedNotification(
        `Expense from ${actor.name} awaits your review`,
        `${actor.name} (${actor.roleLabel}) submitted ${draft.description || draft.category || 'an expense'} for ${
          typeof draft.amount === 'number' ? `₹${draft.amount.toLocaleString('en-IN')}` : 'review'
        }.`,
        '/marketing/workspace/expenses',
      )
    }
    return expense
  }, [])

  const advanceExpense = useCallback<MarketingDepartmentContextValue['advanceExpense']>(
    (id, status, action, actor, comments) => {
      setState((current) => ({
        ...current,
        expenses: current.expenses.map((expense) =>
          expense.id === id
            ? {
                ...expense,
                status,
                comments,
                updatedAt: new Date().toISOString(),
                timeline: [
                  timeline(
                    actor,
                    action,
                    comments,
                    status === 'Rejected'
                      ? 'danger'
                      : status === 'Changes Requested'
                        ? 'warning'
                        : status === 'Approved'
                          ? 'success'
                          : 'info',
                  ),
                  ...expense.timeline,
                ],
              }
            : expense,
        ),
      }))
    },
    [],
  )

  const submitIdea = useCallback<MarketingDepartmentContextValue['submitIdea']>((draft, actor) => {
    const now = new Date().toISOString()
    const employee = state.employees.find((item) => item.id === actor.id)
    // Ideas from juniors and seniors go directly to the manager.
    const status: MarketingIdea['status'] = 'Pending Manager Review'
    const idea: MarketingIdea = {
      ...draft,
      id: uid('IDEA'),
      submittedById: actor.id,
      submittedByName: actor.name,
      submittedByRole: actor.role === 'senior' ? 'senior' : actor.role === 'manager' ? 'manager' : 'junior',
      seniorId: employee?.seniorId ?? null,
      status,
      managerFeedback: '',
      seniorFeedback: '',
      createdAt: now,
      updatedAt: now,
      timeline: [timeline(actor, 'Idea submitted', draft.description, 'info')],
    }
    setState((current) => ({ ...current, ideas: [idea, ...current.ideas] }))
    if (actor.role !== 'manager') {
      addMarketingSharedNotification(
        `Idea from ${actor.name} awaits your review`,
        `${actor.name} (${actor.roleLabel}) submitted "${idea.title}"${
          typeof draft.estimatedBudget === 'number' && draft.estimatedBudget > 0
            ? ` (est. ₹${draft.estimatedBudget.toLocaleString('en-IN')})`
            : ''
        }.`,
        '/marketing/workspace/ideas',
      )
    }
    return idea
  }, [state.employees])

  const reviewIdea = useCallback<MarketingDepartmentContextValue['reviewIdea']>(
    (id, status, actor, feedback, action) => {
      setState((current) => ({
        ...current,
        ideas: current.ideas.map((idea) =>
          idea.id === id
            ? {
                ...idea,
                status,
                managerFeedback: feedback.managerFeedback ?? idea.managerFeedback,
                seniorFeedback: feedback.seniorFeedback ?? idea.seniorFeedback,
                updatedAt: new Date().toISOString(),
                timeline: [
                  timeline(
                    actor,
                    action || status,
                    feedback.managerFeedback ?? feedback.seniorFeedback ?? '',
                    status === 'Rejected'
                      ? 'danger'
                      : status === 'Changes Requested'
                        ? 'warning'
                        : 'success',
                  ),
                  ...idea.timeline,
                ],
              }
            : idea,
        ),
      }))
    },
    [],
  )

  const createApprovalRequest = useCallback<MarketingDepartmentContextValue['createApprovalRequest']>(
    (draft, actor) => {
      const now = new Date().toISOString()
      const request: MarketingApprovalRequest = {
        ...draft,
        id: uid('APR'),
        submittedById: actor.id,
        submittedByName: actor.name,
        status: 'Pending Manager Review',
        stage: 'manager',
        createdAt: now,
        updatedAt: now,
        timeline: [timeline(actor, `Submitted ${draft.kind.toLowerCase()}`, draft.summary, 'info')],
      }
      setState((current) => ({ ...current, approvalRequests: [request, ...current.approvalRequests] }))
      return request
    },
    [],
  )

  const decideApprovalRequest = useCallback<MarketingDepartmentContextValue['decideApprovalRequest']>(
    (id, status, actor, note) => {
      const request = state.approvalRequests.find((item) => item.id === id)
      const forwarding = status === 'Approved' && request?.stage === 'manager'
      setState((current) => ({
        ...current,
        approvalRequests: current.approvalRequests.map((request) => {
          if (request.id !== id) return request
          const forwardsHere = status === 'Approved' && request.stage === 'manager'
          return {
            ...request,
            status: forwardsHere ? 'Pending Finance Approval' : status,
            stage: forwardsHere ? 'finance' : status === 'Approved' ? 'closed' : 'closed',
            updatedAt: new Date().toISOString(),
            timeline: [
              timeline(
                actor,
                forwardsHere ? 'Approved and forwarded to Finance/Admin' : status,
                note,
                status === 'Rejected' ? 'danger' : status === 'Changes Requested' ? 'warning' : 'success',
              ),
              ...request.timeline,
            ],
          }
        }),
      }))
      // Manager approval forwards the request to Finance: register a finance
      // review so the item actually reaches the Finance dashboard. No-budget
      // items (e.g. content approvals) are not financial and stay marketing-side.
      if (forwarding && request && request.amount && request.amount > 0) {
        ensureFinanceReview({
          campaignName: request.title,
          objective: request.summary,
          requestedAmount: request.amount,
          expectedOutcomes: request.summary,
          approvalRequestId: request.id,
          requesterName: actor.name,
        })
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.approvalRequests],
  )

  const resubmitApprovalRequest = useCallback<MarketingDepartmentContextValue['resubmitApprovalRequest']>(
    (id, actor, note) => {
      const request = state.approvalRequests.find((item) => item.id === id)
      if (!request) return
      const atFinanceStage = request.stage === 'finance'
      const targetStatus = atFinanceStage ? 'Pending Finance Approval' : 'Pending Manager Review'
      setState((current) => ({
        ...current,
        approvalRequests: current.approvalRequests.map((item) =>
          item.id === id
            ? {
                ...item,
                status: targetStatus,
                stage: atFinanceStage ? 'finance' : 'manager',
                updatedAt: new Date().toISOString(),
                timeline: [
                  timeline(
                    actor,
                    atFinanceStage ? 'Resubmitted to Finance' : 'Resubmitted for manager review',
                    note || 'Resubmitted after requested changes.',
                    'info',
                  ),
                  ...item.timeline,
                ],
              }
            : item,
        ),
      }))
      if (atFinanceStage) {
        resubmitFinanceRequestFor(
          { approvalRequestId: id },
          { note: note || 'Resubmitted after requested changes.', resubmittedBy: actor.name },
        )
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.approvalRequests],
  )

  const logActivity = useCallback<MarketingDepartmentContextValue['logActivity']>((draft, actor) => {
    const activity: MarketingActivity = {
      ...draft,
      id: uid('ACT'),
      employeeId: actor.id,
      employeeName: actor.name,
    }
    setState((current) => ({ ...current, activities: [activity, ...current.activities] }))
    return activity
  }, [])

  const assignHandover = useCallback<MarketingDepartmentContextValue['assignHandover']>(
    async (leadId, draft, actor) => {
      const lead = state.leads.find((item) => item.id === leadId)
      if (!lead || lead.handover) return false

      let assignment: ApiLeadAssignment | null = null
      let salesLeadId: string | null = null
      let bridgeNote: string

      if (getAuthToken()) {
        if (dataSource !== 'api') {
          throw new Error('Live ERP data is still loading. Retry the handover when Marketing has finished syncing.')
        }
        const backendId = lead.backendId ?? (UUID_PATTERN.test(lead.id) ? lead.id : null)
        if (!backendId) {
          throw new Error(
            'This workspace lead is demo data, not a persisted ERP lead. Open the live Marketing lead before sending it to Sales.',
          )
        }
        const expectedDate = draft.nextActionDate
          ? new Date(`${draft.nextActionDate}T00:00:00Z`)
          : null
        const result = await assignMarketingLeadApi(backendId, {
          salesRepId: draft.salesRepId,
          salesManagerId: draft.salesManagerId,
          expectedFirstContact:
            expectedDate && !Number.isNaN(expectedDate.getTime()) ? expectedDate.toISOString() : undefined,
          handoffNote: draft.notes,
          requirementSummary: lead.requirements || lead.product || undefined,
        })
        // sendData() wraps mutation results in `{ data }`.
        assignment = ((result as unknown as { data?: ApiLeadAssignment })?.data ?? result) as ApiLeadAssignment
        salesLeadId = assignment.leadId
        bridgeNote = ` Sent to Sales through the live ERP API (handover ${assignment.handoverId}).`
      } else {
        const bridge = forwardMarketingLeadToSales(
          lead,
          draft.salesRepId,
          draft.salesRepName,
          actor,
          draft.notes,
          draft.priority,
        )
        if (!bridge.ok) throw new Error(bridge.reason || 'The Sales receiver blocked this handover.')
        salesLeadId = bridge.salesLeadId ?? null
        bridgeNote =
          bridge.mode === 'storage-bridge'
            ? ' Sales receiver was not mounted; the lead was queued into the Sales demo queue for the Sales Manager.'
            : ` Sales receiver accepted the handover (${bridge.salesLeadId ?? 'Sales lead created'}).`
      }

      const now = assignment?.assignedAt ?? new Date().toISOString()
      const salesRepId = assignment?.salesRepId ?? draft.salesRepId
      const salesRepName = assignment?.salesRepName ?? draft.salesRepName
      const salesManagerId = assignment
        ? assignment.salesManagerId ?? null
        : draft.salesManagerId ?? (dataSource === 'api' ? undefined : 'SALES-MGR-01')
      const salesManagerName =
        !assignment && salesManagerId === 'SALES-MGR-01'
          ? 'Vikram Sethi'
          : salesManagerId
            ? 'Sales Manager'
            : undefined
      const salesStatus = workspaceSalesStatus(assignment?.salesStatus)

      setState((current) => ({
        ...current,
        leads: current.leads.map((item) =>
          item.id === leadId
            ? {
                ...item,
                stage: 'Sent to Sales',
                updatedAt: now,
                handover: {
                  id: assignment?.handoverId ?? uid('HO'),
                  handoverAt: now,
                  handoverById: assignment?.assignedBy ?? actor.id,
                  handoverByName: actor.name,
                  salesRepId,
                  salesRepName,
                  salesManagerId,
                  salesManagerName,
                  salesStatus,
                  salesProgress: 10,
                  salesLeadId,
                  lastUpdatedAt: now,
                  updates: [
                    {
                      id: uid('HOU'),
                      at: now,
                      byId: actor.id,
                      byName: actor.name,
                      status: salesStatus,
                      progress: 10,
                      note: `Handed over to ${salesRepName}. ${draft.notes}${bridgeNote}`.trim(),
                    },
                  ],
                  notes: draft.notes,
                  priority: draft.priority,
                  nextActionDate: draft.nextActionDate,
                },
                reviews: [
                  {
                    id: uid('LRV'),
                    at: now,
                    actorId: actor.id,
                    actorName: actor.name,
                    actorRole: actor.roleLabel,
                    action: 'Sales handover completed',
                    fromStage: item.stage,
                    toStage: 'Sent to Sales',
                    note: `Assigned to ${salesRepName}. ${draft.notes}${bridgeNote}`,
                  },
                  ...item.reviews,
                ],
              }
            : item,
        ),
      }))

      if (assignment) await refreshFromApi?.()
      // Backend/demo handover is confirmed; tell any mounted Sales view to
      // refetch its inbound list instead of keeping a stale snapshot.
      publishMarketingLeadHandover(salesLeadId ?? leadId)
      return true
    },
    [dataSource, refreshFromApi, state.leads],
  )

  const updateSalesHandover = useCallback<MarketingDepartmentContextValue['updateSalesHandover']>(
    (leadId, input, actor) => {
      const now = new Date().toISOString()
      setState((current) => ({
        ...current,
        leads: current.leads.map((lead) =>
          lead.id === leadId && lead.handover
            ? {
                ...lead,
                updatedAt: now,
                handover: {
                  ...lead.handover,
                  salesStatus: input.salesStatus,
                  salesProgress: Math.max(0, Math.min(100, input.salesProgress)),
                  lastUpdatedAt: now,
                  updates: [
                    {
                      id: uid('HOU'),
                      at: now,
                      byId: actor.id,
                      byName: actor.name,
                      status: input.salesStatus ?? 'In Progress',
                      progress: input.salesProgress,
                      note: input.note,
                    },
                    ...(lead.handover.updates ?? []),
                  ],
                },
              }
            : lead,
        ),
      }))
    },
    [],
  )

  const createTeamRequest = useCallback<MarketingDepartmentContextValue['createTeamRequest']>(
    (draft, actor) => {
      const now = new Date().toISOString()
      const request: MarketingTeamRequest = {
        id: uid('TRQ'),
        seniorId: actor.id,
        seniorName: actor.name,
        sectorId: draft.sectorId,
        employeeName: draft.employeeName,
        employeeEmail: draft.employeeEmail,
        reason: draft.reason,
        targetLeads: draft.targetLeads,
        status: 'Pending',
        requestedAt: now,
        decidedAt: null,
        decidedById: null,
        decidedByName: null,
        decisionNote: '',
        addedEmployeeId: null,
        addedAt: null,
      }
      setState((current) => ({ ...current, teamRequests: [request, ...current.teamRequests] }))
      addMarketingSharedNotification(
        `Team hiring request from ${actor.name}`,
        `${actor.name} (${actor.roleLabel}) requested a new junior for ${request.sectorId}: ${request.employeeName}. Review in the Approval Center.`,
        '/marketing/workspace/approvals',
      )
      return request
    },
    [],
  )

  const decideTeamRequest = useCallback<MarketingDepartmentContextValue['decideTeamRequest']>(
    (id, decision, actor, note) => {
      const now = new Date().toISOString()
      const existing = state.teamRequests.find((item) => item.id === id)
      setState((current) => {
        const request = current.teamRequests.find((item) => item.id === id)
        if (!request) return current
        let employee: MarketingEmployee | null = null
        if (decision === 'approve' && !request.addedEmployeeId) {
          const sector = current.sectors.find((item) => item.id === request.sectorId)
          employee = {
            id: uid('MKT-EMP'),
            name: request.employeeName,
            email: request.employeeEmail,
            phone: '+91 90000 00000',
            role: 'junior',
            designation: sector ? `Junior ${sector.name} Executive` : 'Junior Marketing Executive',
            sectorId: request.sectorId,
            seniorId: request.seniorId,
            location: 'Bengaluru, India',
            joinDate: dateOnlyFromNow(0),
            status: 'Active',
            targetLeads: request.targetLeads,
            activityStatus: 'Onboarding · team request approved',
            skills: [],
          }
        }
        return {
          ...current,
          employees:
            decision === 'approve' && employee
              ? [...current.employees, employee]
              : current.employees,
          teamRequests: current.teamRequests.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: decision === 'approve' ? ('Approved' as const) : ('Rejected' as const),
                  decidedAt: now,
                  decidedById: actor.id,
                  decidedByName: actor.name,
                  decisionNote: note,
                  addedEmployeeId: employee?.id ?? item.addedEmployeeId ?? null,
                  addedAt: employee ? now : item.addedAt ?? null,
                }
              : item,
          ),
          activities: [
            {
              id: uid('ACT'),
              employeeId: actor.id,
              employeeName: actor.name,
              sectorId: request.sectorId,
              type: 'Meeting',
              title: decision === 'approve' ? 'Team member request approved' : 'Team member request rejected',
              detail: employee
                ? `${employee.name} was added to the team. ${note}`.trim()
                : `${request.employeeName}'s request was rejected. ${note}`.trim(),
              at: now,
              duration: 0,
              leadsCaptured: 0,
              status: 'Completed',
            },
            ...current.activities,
          ],
        }
      })
      if (existing) {
        const recipient = MARKETING_ERP_USERS[existing.seniorId]
        if (recipient) {
          addMarketingSharedNotification(
            decision === 'approve'
              ? `Your team request for ${existing.employeeName} was approved`
              : `Your team request for ${existing.employeeName} was rejected`,
            decision === 'approve'
              ? `${actor.name} approved the request. ${note}`.trim()
              : `${actor.name} rejected the request. ${note}`.trim(),
            '/marketing/workspace/department',
            recipient,
          )
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.teamRequests],
  )

  const allocateWallet = useCallback<MarketingDepartmentContextValue['allocateWallet']>(
    (employeeId, month, amount, actor) => {
      setState((current) => {
        const employee = current.employees.find((item) => item.id === employeeId)
        const existing = current.walletAllocations.find(
          (allocation) => allocation.employeeId === employeeId && allocation.month === month,
        )
        const now = new Date().toISOString()
        if (existing) {
          return {
            ...current,
            walletAllocations: current.walletAllocations.map((allocation) =>
              allocation.id === existing.id
                ? {
                    ...allocation,
                    amount: Math.max(0, amount),
                    allocatedById: actor.id,
                    allocatedByName: actor.name,
                    updatedAt: now,
                  }
                : allocation,
            ),
          }
        }
        const allocation: MarketingWalletAllocation = {
          id: uid('WAL'),
          employeeId,
          employeeName: employee?.name ?? 'Marketing executive',
          month,
          amount: Math.max(0, amount),
          allocatedById: actor.id,
          allocatedByName: actor.name,
          createdAt: now,
          updatedAt: now,
        }
        return { ...current, walletAllocations: [allocation, ...current.walletAllocations] }
      })
    },
    [],
  )

  const resetDepartment = useCallback(() => {
    setState(withHrEmployees(buildEmptyMarketingDepartmentState()))
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
  }, [withHrEmployees])

  const value = useMemo<MarketingDepartmentContextValue>(
    () => ({
      ...state,
      createSector,
      updateSector,
      deactivateSector,
      assignSectorLeader,
      addEmployee,
      transferEmployee,
      setSectorTargets,
      allocateBudget,
      addTask,
      updateTask,
      addTaskNote,
      reviewTask,
      reassignTask,
      requestTaskExtension,
      decideTaskExtension,
      createPlan,
      updatePlan,
      updatePlanStatus,
      submitPlan,
      decidePlanManager,
      decidePlanFinance,
      createCampaign,
      updateCampaignStatus,
      addLead,
      updateLeadStage,
      scheduleFollowUp,
      completeFollowUp,
      rescheduleFollowUp,
      requestFollowUpExtension,
      requestFollowUpInProgress,
      decideFollowUpExtension,
      addLeadRemark,
      logLeadCall,
      submitExpense,
      advanceExpense,
      submitIdea,
      reviewIdea,
      createApprovalRequest,
      decideApprovalRequest,
      resubmitApprovalRequest,
      logActivity,
      assignHandover,
      updateSalesHandover,
      createTeamRequest,
      decideTeamRequest,
      allocateWallet,
      resetDepartment,
    }),
    [
      state,
      createSector,
      updateSector,
      deactivateSector,
      assignSectorLeader,
      addEmployee,
      transferEmployee,
      setSectorTargets,
      allocateBudget,
      addTask,
      updateTask,
      addTaskNote,
      reviewTask,
      reassignTask,
      requestTaskExtension,
      decideTaskExtension,
      createPlan,
      updatePlan,
      updatePlanStatus,
      submitPlan,
      decidePlanManager,
      decidePlanFinance,
      createCampaign,
      updateCampaignStatus,
      addLead,
      updateLeadStage,
      scheduleFollowUp,
      completeFollowUp,
      rescheduleFollowUp,
      requestFollowUpExtension,
      requestFollowUpInProgress,
      decideFollowUpExtension,
      addLeadRemark,
      logLeadCall,
      submitExpense,
      advanceExpense,
      submitIdea,
      reviewIdea,
      createApprovalRequest,
      decideApprovalRequest,
      resubmitApprovalRequest,
      logActivity,
      assignHandover,
      updateSalesHandover,
      createTeamRequest,
      decideTeamRequest,
      allocateWallet,
      resetDepartment,
    ],
  )

  return (
    <MarketingDepartmentContext.Provider value={value}>{children}</MarketingDepartmentContext.Provider>
  )
}

export function useMarketingDepartment(): MarketingDepartmentContextValue {
  const ctx = useContext(MarketingDepartmentContext)
  if (!ctx) throw new Error('useMarketingDepartment must be used inside MarketingDepartmentProvider')
  return ctx
}
