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
  ApprovalStatus,
  ExpenseStageStatus,
  WorkspaceActivity,
  WorkspaceActivityType,
  WorkspaceApproval,
  WorkspaceExpense,
  WorkspaceExpenseDraft,
  WorkspaceIdea,
  WorkspaceIdeaDraft,
  WorkspaceLead,
  WorkspaceLeadDraft,
  WorkspaceLeadStatus,
  WorkspacePlan,
  WorkspacePlanDraft,
  WorkspaceTask,
  WorkspaceTaskDraft,
  WorkspaceTimelineEntry,
} from '../types/workspace'
import {
  SEED_ACTIVITIES,
  SEED_APPROVALS,
  SEED_EXPENSES,
  SEED_IDEAS,
  SEED_PLANS,
  SEED_TASKS,
  SEED_WORKSPACE_LEADS,
} from '../data/marketing/workspace'
import { uid } from '../utils/format'
import { useMarketingDepartment } from './MarketingDepartmentContext'
import type { Actor } from './MarketingDepartmentContext'
import type {
  MarketingApprovalRequest,
  MarketingEmployee,
  MarketingExpense,
  MarketingIdea,
  MarketingLead,
  MarketingPlan,
  MarketingTask,
} from '../types/marketingDepartment'

const STORAGE_KEY = 'totally-erp-marketing-role-workspace-v1'

interface WorkspaceState {
  tasks: WorkspaceTask[]
  ideas: WorkspaceIdea[]
  expenses: WorkspaceExpense[]
  approvals: WorkspaceApproval[]
  plans: WorkspacePlan[]
  activities: WorkspaceActivity[]
  leads: WorkspaceLead[]
  leadIncrements: Record<string, number>
}

interface UpdateMeta {
  actor: string
  role: string
  note?: string
  tone?: WorkspaceTimelineEntry['tone']
}

interface RoleWorkspaceContextValue extends WorkspaceState {
  addTask: (draft: WorkspaceTaskDraft) => WorkspaceTask
  updateTask: (id: string, patch: Partial<WorkspaceTask>) => void
  addIdea: (draft: WorkspaceIdeaDraft) => WorkspaceIdea
  updateIdeaStatus: (
    id: string,
    status: WorkspaceIdea['status'],
    meta: UpdateMeta,
    feedback?: { managerFeedback?: string; seniorFeedback?: string },
  ) => void
  addExpense: (draft: WorkspaceExpenseDraft) => WorkspaceExpense
  updateExpenseStatus: (
    id: string,
    status: ExpenseStageStatus,
    meta: UpdateMeta,
    comments?: string,
  ) => void
  addApproval: (approval: Omit<WorkspaceApproval, 'id' | 'createdAt' | 'updatedAt' | 'timeline'> & {
    timeline?: WorkspaceTimelineEntry[]
  }) => WorkspaceApproval
  updateApprovalStatus: (
    id: string,
    status: ApprovalStatus,
    stage: WorkspaceApproval['currentStage'],
    meta: UpdateMeta,
  ) => void
  addPlan: (draft: WorkspacePlanDraft) => WorkspacePlan
  updatePlan: (id: string, patch: Partial<WorkspacePlan>) => void
  logActivity: (activity: Omit<WorkspaceActivity, 'id'>) => WorkspaceActivity
  addLead: (draft: WorkspaceLeadDraft) => WorkspaceLead
  updateLead: (id: string, patch: Partial<WorkspaceLead>) => void
  resetWorkspace: () => void
}

const RoleWorkspaceContext = createContext<RoleWorkspaceContextValue | null>(null)

function seedState(): WorkspaceState {
  return {
    tasks: structuredClone(SEED_TASKS),
    ideas: structuredClone(SEED_IDEAS),
    expenses: structuredClone(SEED_EXPENSES),
    approvals: structuredClone(SEED_APPROVALS),
    plans: structuredClone(SEED_PLANS),
    activities: structuredClone(SEED_ACTIVITIES),
    leads: structuredClone(SEED_WORKSPACE_LEADS),
    leadIncrements: {},
  }
}

function hydrate(): WorkspaceState {
  const seed = seedState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seed
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>
    if (!parsed || typeof parsed !== 'object') return seed
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : seed.tasks,
      ideas: (Array.isArray(parsed.ideas) ? parsed.ideas : seed.ideas).map((idea) => ({
        ...idea,
        status: idea.status === 'Under Senior Review' ? 'Pending Manager Review' : idea.status,
      })),
      expenses: (Array.isArray(parsed.expenses) ? parsed.expenses : seed.expenses).map((expense) => ({
        ...expense,
        status: expense.status === 'Under Senior Review' ? 'Manager Review' : expense.status,
      })),
      approvals: Array.isArray(parsed.approvals) ? parsed.approvals : seed.approvals,
      plans: Array.isArray(parsed.plans) ? parsed.plans : seed.plans,
      activities: Array.isArray(parsed.activities) ? parsed.activities : seed.activities,
      leads: Array.isArray(parsed.leads) ? parsed.leads : seed.leads,
      leadIncrements:
        parsed.leadIncrements && typeof parsed.leadIncrements === 'object'
          ? parsed.leadIncrements
          : seed.leadIncrements,
    }
  } catch {
    return seed
  }
}

/* ------------------------------------------------------------------ */
/* Department → workspace adapters                                     */
/* ------------------------------------------------------------------ */

const DEPARTMENT_LEAD_STATUS: Record<MarketingLead['stage'], WorkspaceLeadStatus> = {
  'New Lead': 'New Lead',
  'Follow-up': 'Follow-up',
  Qualification: 'Qualified',
  'Senior Review': 'Qualified',
  'Manager Review': 'Qualified',
  'Sent to Sales': 'Qualified',
  'Sales Follow-up': 'Qualified',
  Won: 'Qualified',
  Lost: 'Rejected',
  Rejected: 'Rejected',
}

const WORKSPACE_LEAD_STAGE: Record<WorkspaceLeadStatus, MarketingLead['stage']> = {
  'New Lead': 'New Lead',
  'Follow-up': 'Follow-up',
  Qualified: 'Manager Review',
  Rejected: 'Rejected',
}

function mapTimeline(
  timeline: Array<{
    id: string
    at: string
    actorName: string
    actorRole: string
    action: string
    note: string
    tone: 'info' | 'success' | 'warning' | 'danger' | 'neutral'
  }>,
): WorkspaceTimelineEntry[] {
  return timeline.map((item) => ({
    id: item.id,
    at: item.at,
    actor: item.actorName,
    role: item.actorRole,
    action: item.action,
    note: item.note,
    tone: item.tone,
  }))
}

function toWorkspaceExpense(expense: MarketingExpense, seniorId: string | null): WorkspaceExpense {
  return {
    id: expense.id,
    title: expense.title,
    amount: expense.amount,
    category: expense.category,
    expenseDate: expense.expenseDate,
    taskId: expense.taskId,
    taskTitle: expense.taskTitle,
    description: expense.description,
    receiptName: expense.receiptName,
    submittedById: expense.employeeId,
    submittedByName: expense.employeeName,
    seniorId,
    status: expense.status,
    comments: expense.comments,
    createdAt: expense.createdAt,
    updatedAt: expense.updatedAt,
    timeline: mapTimeline(expense.timeline),
  }
}

function toWorkspaceIdea(idea: MarketingIdea): WorkspaceIdea {
  return {
    id: idea.id,
    title: idea.title,
    description: idea.description,
    expectedBenefits: idea.expectedBenefit,
    estimatedBudget: idea.estimatedBudget,
    supportingInfo: idea.supportingDetails,
    submittedById: idea.submittedById,
    submittedByName: idea.submittedByName,
    submittedByRole: idea.submittedByRole,
    seniorId: idea.seniorId,
    status: idea.status,
    managerFeedback: idea.managerFeedback,
    seniorFeedback: idea.seniorFeedback,
    createdAt: idea.createdAt,
    updatedAt: idea.updatedAt,
    timeline: mapTimeline(idea.timeline),
  }
}

function toWorkspaceLead(lead: MarketingLead, employeeNames: Map<string, string>): WorkspaceLead {
  const ownerId = lead.assignedJuniorId ?? lead.assignedSeniorId ?? lead.createdById
  return {
    id: lead.id,
    name: lead.name,
    company: lead.businessName,
    phone: lead.phone,
    email: lead.email,
    requirement: lead.requirements || lead.product,
    source: lead.source,
    location: lead.location,
    followUpAt: lead.followUps[0]?.at ?? lead.createdAt,
    status: DEPARTMENT_LEAD_STATUS[lead.stage] ?? 'New Lead',
    ownerId,
    ownerName: employeeNames.get(ownerId) ?? 'Marketing team',
    createdAt: lead.createdAt,
    updatedAt: lead.updatedAt,
    notes: lead.requirements,
  }
}

function toWorkspaceApproval(request: MarketingApprovalRequest): WorkspaceApproval {
  const kind: WorkspaceApproval['kind'] =
    request.kind === 'Resource Request'
      ? 'Budget Request'
      : request.kind === 'Marketing Proposal'
        ? 'Campaign Proposal'
        : request.kind
  return {
    id: request.id,
    kind,
    title: request.title,
    summary: request.summary,
    submittedById: request.submittedById,
    submittedByName: request.submittedByName,
    submittedByLabel: 'Marketing team',
    amount: request.amount,
    status: request.status === 'Returned' ? 'Changes Requested' : request.status,
    currentStage: request.stage === 'closed' ? 'finance' : request.stage,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    timeline: mapTimeline(request.timeline),
  }
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function isOverdue(deadline: string, status: MarketingTask['status']): boolean {
  if (status === 'Completed' || !deadline) return false
  return deadline.slice(0, 10) < todayIso()
}

function toWorkspaceTask(task: MarketingTask, employees: MarketingEmployee[]): WorkspaceTask {
  const assigneeId = task.assignedJuniorId ?? task.assignedSeniorId
  const assignee = employees.find((employee) => employee.id === assigneeId)
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    assignedToId: assigneeId ?? '',
    assignedToName: assignee?.name ?? 'Unassigned',
    assignedById: task.createdById,
    assignedByName: task.createdByName,
    priority: task.priority,
    status: isOverdue(task.deadline, task.status) ? 'Overdue' : task.status,
    deadline: task.deadline,
    expectedResult: task.expectedResult,
    instructions: task.instructions,
    progress: task.progress,
    category: task.category,
    campaignId: task.campaignId,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    reviewNote: task.reviewNote,
    managerTask: task.source === 'Manager',
  }
}

function workspacePlanStatus(status: MarketingPlan['status']): WorkspacePlan['status'] {
  if (status === 'Pending Manager Review' || status === 'Pending Finance Approval') return 'In Review'
  if (status === 'Rejected' || status === 'Changes Requested') return 'Draft'
  return status
}

function monthLabel(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
}

function monthStart(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return todayIso()
  return new Date(parsed.getFullYear(), parsed.getMonth(), 1).toISOString().slice(0, 10)
}

function monthEnd(start: string): string {
  const parsed = new Date(start)
  if (Number.isNaN(parsed.getTime())) return todayIso()
  return new Date(parsed.getFullYear(), parsed.getMonth() + 1, 0).toISOString().slice(0, 10)
}

function toWorkspacePlan(plan: MarketingPlan, employees: MarketingEmployee[]): WorkspacePlan {
  const owner = employees.find((employee) => employee.id === plan.createdById)?.name ?? 'Marketing Manager'
  return {
    id: plan.id,
    title: plan.title,
    month: plan.month ?? monthLabel(plan.startDate),
    objective: plan.objective,
    targetAudience: plan.targetAudience,
    locations: plan.locations ?? '',
    digitalActivities: plan.digitalActivities ?? '',
    offlineActivities: plan.offlineActivities ?? '',
    campaignGoals: plan.campaignGoals ?? plan.expectedResults,
    expectedLeads: plan.expectedLeads ?? 0,
    expectedConversionRate: plan.expectedConversionRate ?? 0,
    totalBudget: plan.budget,
    digitalBudget: plan.digitalBudget ?? 0,
    offlineBudget: plan.offlineBudget ?? 0,
    leadGenBudget: plan.leadGenBudget ?? 0,
    status: workspacePlanStatus(plan.status),
    owner,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
  }
}

export function RoleWorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WorkspaceState>(hydrate)
  const department = useMarketingDepartment()

  const actorFor = useCallback(
    (id: string, name: string): Actor => {
      const employee = department.employees.find((item) => item.id === id)
      return {
        id,
        name: name || employee?.name || 'Marketing team',
        role: employee?.role ?? 'junior',
        roleLabel: employee?.designation ?? 'Marketing team',
      }
    },
    [department.employees],
  )

  const departmentExpenses = useMemo(
    () =>
      department.expenses.map((expense) =>
        toWorkspaceExpense(
          expense,
          department.employees.find((employee) => employee.id === expense.employeeId)?.seniorId ?? null,
        ),
      ),
    [department.expenses, department.employees],
  )

  const departmentIdeas = useMemo(
    () => department.ideas.map(toWorkspaceIdea),
    [department.ideas],
  )

  const departmentLeads = useMemo(() => {
    const names = new Map(department.employees.map((employee) => [employee.id, employee.name]))
    return department.leads.map((lead) => toWorkspaceLead(lead, names))
  }, [department.leads, department.employees])

  const departmentApprovals = useMemo(
    () => department.approvalRequests.map(toWorkspaceApproval),
    [department.approvalRequests],
  )

  const departmentTasks = useMemo(
    () => department.tasks.map((task) => toWorkspaceTask(task, department.employees)),
    [department.tasks, department.employees],
  )

  const departmentPlans = useMemo(
    () => department.plans.map((plan) => toWorkspacePlan(plan, department.employees)),
    [department.plans, department.employees],
  )

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* The workspace remains in memory if browser storage is unavailable. */
    }
  }, [state])

  const addTask = useCallback((draft: WorkspaceTaskDraft) => {
    const assignee = department.employees.find((employee) => employee.id === draft.assignedToId)
    const assigner = department.employees.find((employee) => employee.id === draft.assignedById)
    const sectorId =
      assignee?.sectorId ??
      department.sectors.find((sector) => sector.status === 'Active')?.id ??
      department.sectors[0]?.id ??
      ''
    const actor: Actor = {
      id: draft.assignedById,
      name: draft.assignedByName || assigner?.name || 'Marketing Manager',
      role: assigner?.role ?? 'manager',
      roleLabel: assigner?.designation ?? 'Marketing Manager',
    }
    const task = department.addTask(
      {
        title: draft.title,
        sectorId,
        assigneeType: assignee?.role === 'senior' ? 'senior' : 'junior',
        assignedSeniorId: assignee?.role === 'senior' ? assignee.id : null,
        assignedJuniorId: assignee && assignee.role !== 'senior' ? assignee.id : null,
        category: draft.category,
        description: draft.description,
        expectedResult: draft.expectedResult,
        targetQuantity: 0,
        startDate: todayIso(),
        deadline: draft.deadline,
        priority: draft.priority,
        budget: 0,
        instructions: draft.instructions,
        source: assigner?.role === 'senior' ? 'Senior' : 'Manager',
        parentId: null,
      },
      actor,
    )
    return toWorkspaceTask(task, department.employees)
  }, [department])

  const updateTask = useCallback((id: string, patch: Partial<WorkspaceTask>) => {
    const task = department.tasks.find((item) => item.id === id)
    if (!task) return
    const deptPatch: Partial<MarketingTask> = {}
    if (patch.title) deptPatch.title = patch.title
    if (patch.description !== undefined) deptPatch.description = patch.description
    if (patch.expectedResult !== undefined) deptPatch.expectedResult = patch.expectedResult
    if (patch.instructions !== undefined) deptPatch.instructions = patch.instructions
    if (patch.category) deptPatch.category = patch.category
    if (patch.deadline) deptPatch.deadline = patch.deadline
    if (patch.priority) deptPatch.priority = patch.priority
    if (patch.progress !== undefined) deptPatch.progress = patch.progress
    if (patch.reviewNote !== undefined) deptPatch.reviewNote = patch.reviewNote
    if (patch.status) {
      deptPatch.status = patch.status === 'Overdue' ? 'Blocked' : patch.status
    }
    if (Object.keys(deptPatch).length) department.updateTask(id, deptPatch)

    const currentAssignee = task.assignedJuniorId ?? task.assignedSeniorId
    if (patch.assignedToId && patch.assignedToId !== currentAssignee) {
      const assignee = department.employees.find((employee) => employee.id === patch.assignedToId)
      department.reassignTask(
        id,
        {
          assigneeType: assignee?.role === 'senior' ? 'senior' : 'junior',
          assignedSeniorId: assignee?.role === 'senior' ? assignee.id : null,
          assignedJuniorId: assignee && assignee.role !== 'senior' ? assignee.id : null,
          note: 'Reassigned from the role workspace.',
        },
        actorFor(task.createdById, task.createdByName),
      )
    }
  }, [actorFor, department])

  const addIdea = useCallback((draft: WorkspaceIdeaDraft) => {
    const employee = department.employees.find((item) => item.id === draft.submittedById)
    const sectorId = employee?.sectorId ?? department.sectors[0]?.id ?? ''
    const idea = department.submitIdea(
      {
        title: draft.title,
        description: draft.description,
        expectedBenefit: draft.expectedBenefits,
        sectorId,
        estimatedBudget: draft.estimatedBudget,
        supportingDetails: draft.supportingInfo,
      },
      actorFor(draft.submittedById, draft.submittedByName),
    )
    return toWorkspaceIdea(idea)
  }, [actorFor, department])

  const updateIdeaStatus = useCallback<RoleWorkspaceContextValue['updateIdeaStatus']>(
    (id, status, meta, feedback) => {
      const idea = department.ideas.find((item) => item.id === id)
      if (!idea) return
      const next: MarketingIdea['status'] =
        status === 'Draft' || status === 'Submitted' ? 'Pending Manager Review' : status
      department.reviewIdea(
        id,
        next,
        actorFor(idea.submittedById, meta.actor),
        feedback ?? {},
        meta.note || next,
      )
    },
    [actorFor, department],
  )

  const addExpense = useCallback((draft: WorkspaceExpenseDraft) => {
    const employee = department.employees.find((item) => item.id === draft.submittedById)
    const task = department.tasks.find((item) => item.id === draft.taskId)
    const sectorId = task?.sectorId ?? employee?.sectorId ?? department.sectors[0]?.id ?? ''
    const expense = department.submitExpense(
      {
        title: draft.title,
        amount: draft.amount,
        category: draft.category,
        expenseDate: draft.expenseDate,
        taskId: draft.taskId,
        taskTitle: draft.taskTitle,
        description: draft.description,
        receiptName: draft.receiptName,
        sectorId,
      },
      actorFor(draft.submittedById, draft.submittedByName),
    )
    return toWorkspaceExpense(expense, employee?.seniorId ?? draft.seniorId)
  }, [actorFor, department])

  const updateExpenseStatus = useCallback<RoleWorkspaceContextValue['updateExpenseStatus']>(
    (id, status, meta, comments) => {
      if (!department.expenses.some((expense) => expense.id === id)) return
      department.advanceExpense(
        id,
        status,
        meta.note ? `${meta.role} · ${meta.note}` : `${meta.role} decision`,
        actorFor(meta.actor, meta.actor),
        comments ?? '',
      )
    },
    [actorFor, department],
  )

  const addApproval = useCallback<RoleWorkspaceContextValue['addApproval']>((approval) => {
    const kind: MarketingApprovalRequest['kind'] =
      approval.kind === 'Expense'
        ? 'Resource Request'
        : approval.kind === 'Campaign Proposal' || approval.kind === 'Lead Generation Proposal'
          ? 'Campaign Proposal'
          : approval.kind === 'Budget Request'
            ? 'Budget Request'
            : 'Marketing Proposal'
    const actor = actorFor(approval.submittedById, approval.submittedByName)
    const created = department.createApprovalRequest(
      {
        kind,
        title: approval.title,
        summary: approval.summary,
        sectorId: department.sectors[0]?.id ?? '',
        amount: approval.amount,
      },
      actor,
    )
    if (approval.status === 'Pending Finance Approval') {
      department.decideApprovalRequest(created.id, 'Approved', actor, 'Submitted for Finance/Admin approval.')
      return toWorkspaceApproval({ ...created, status: 'Pending Finance Approval', stage: 'finance' })
    }
    return toWorkspaceApproval(created)
  }, [actorFor, department])

  const updateApprovalStatus = useCallback<RoleWorkspaceContextValue['updateApprovalStatus']>(
    (id, status, stage, meta) => {
      const request = department.approvalRequests.find((item) => item.id === id)
      if (!request) return
      const actor = actorFor(request.submittedById, meta.actor)
      if (status === 'Pending Finance Approval') {
        department.decideApprovalRequest(id, 'Approved', actor, meta.note ?? 'Approved and forwarded to Finance/Admin.')
        return
      }
      const next: MarketingApprovalRequest['status'] =
        status === 'Draft' || status === 'Pending Senior Review' ? 'Pending Manager Review' : status
      department.decideApprovalRequest(id, next, actor, meta.note ?? `${stage} decision: ${status}`)
    },
    [actorFor, department],
  )

  const addPlan = useCallback((draft: WorkspacePlanDraft) => {
    const manager =
      department.employees.find((employee) => employee.role === 'manager' && employee.status === 'Active') ??
      department.employees.find((employee) => employee.role === 'manager')
    const actor: Actor = manager
      ? { id: manager.id, name: manager.name, role: manager.role, roleLabel: manager.designation }
      : { id: 'marketing-manager', name: 'Marketing Manager', role: 'manager', roleLabel: 'Marketing Manager' }
    const sector =
      department.sectors.find((item) => item.status === 'Active') ?? department.sectors[0]
    const startDate = monthStart(draft.month)
    const plan = department.createPlan(
      {
        title: draft.title,
        type: 'Monthly',
        objective: draft.objective,
        sectorId: sector?.id ?? '',
        seniorId: null,
        targetAudience: draft.targetAudience,
        expectedResults: `${draft.expectedLeads} expected leads · ${draft.expectedConversionRate}% conversion`,
        budget: draft.totalBudget,
        startDate,
        deadline: monthEnd(startDate),
        priority: 'Medium',
        status: 'Draft',
        month: draft.month,
        locations: draft.locations,
        digitalActivities: draft.digitalActivities,
        offlineActivities: draft.offlineActivities,
        campaignGoals: draft.campaignGoals,
        expectedLeads: draft.expectedLeads,
        expectedConversionRate: draft.expectedConversionRate,
        digitalBudget: draft.digitalBudget,
        offlineBudget: draft.offlineBudget,
        leadGenBudget: draft.leadGenBudget,
      },
      actor,
    )
    return toWorkspacePlan(plan, department.employees)
  }, [department])

  const updatePlan = useCallback((id: string, patch: Partial<WorkspacePlan>) => {
    const plan = department.plans.find((item) => item.id === id)
    if (!plan) return
    const actor = actorFor(plan.createdById, 'Marketing team')
    const deptPatch: Partial<MarketingPlan> = {}
    if (patch.title) deptPatch.title = patch.title
    if (patch.objective) deptPatch.objective = patch.objective
    if (patch.targetAudience) deptPatch.targetAudience = patch.targetAudience
    if (patch.locations !== undefined) deptPatch.locations = patch.locations
    if (patch.digitalActivities !== undefined) deptPatch.digitalActivities = patch.digitalActivities
    if (patch.offlineActivities !== undefined) deptPatch.offlineActivities = patch.offlineActivities
    if (patch.campaignGoals !== undefined) deptPatch.campaignGoals = patch.campaignGoals
    if (patch.expectedLeads !== undefined) deptPatch.expectedLeads = patch.expectedLeads
    if (patch.expectedConversionRate !== undefined) deptPatch.expectedConversionRate = patch.expectedConversionRate
    if (patch.totalBudget !== undefined) deptPatch.budget = patch.totalBudget
    if (patch.digitalBudget !== undefined) deptPatch.digitalBudget = patch.digitalBudget
    if (patch.offlineBudget !== undefined) deptPatch.offlineBudget = patch.offlineBudget
    if (patch.leadGenBudget !== undefined) deptPatch.leadGenBudget = patch.leadGenBudget
    if (patch.month !== undefined) deptPatch.month = patch.month
    if (Object.keys(deptPatch).length) {
      department.updatePlan(id, deptPatch, actor, 'Plan details updated from the role workspace.')
    }

    if (patch.status === 'In Review') {
      if (plan.status === 'Draft' || plan.status === 'Changes Requested' || plan.status === 'Rejected') {
        department.submitPlan(id, actor)
        department.decidePlanManager(
          id,
          'approve',
          actor,
          'Manager approved the plan and forwarded it to Finance/Admin.',
        )
      } else if (plan.status === 'Pending Manager Review') {
        department.decidePlanManager(
          id,
          'approve',
          actor,
          'Manager approved the plan and forwarded it to Finance/Admin.',
        )
      }
      return
    }

    if (patch.status === 'Active') {
      // Plans can only become active after Finance/Admin approval.
      if (plan.status === 'Pending Finance Approval') {
        department.decidePlanFinance(id, 'approve', actor, 'Finance/Admin approval recorded.')
      }
      return
    }

    if (patch.status === 'Completed' || patch.status === 'Draft') {
      department.updatePlanStatus(id, patch.status, actor, `Plan moved to ${patch.status}.`)
    }
  }, [actorFor, department])

  const logActivity = useCallback((activity: Omit<WorkspaceActivity, 'id'>) => {
    const record: WorkspaceActivity = { ...activity, id: uid('ACT') }
    setState((current) => ({ ...current, activities: [record, ...current.activities] }))
    return record
  }, [])

  const addLead = useCallback((draft: WorkspaceLeadDraft) => {
    const owner = department.employees.find((item) => item.id === draft.ownerId)
    const sectorId = owner?.sectorId ?? department.sectors[0]?.id ?? ''
    const lead = department.addLead(
      {
        name: draft.name,
        phone: draft.phone,
        whatsapp: draft.phone,
        email: draft.email,
        businessName: draft.company,
        address: draft.location,
        location: draft.location,
        product: draft.requirement,
        requirements: draft.requirement,
        source: draft.source,
        campaignId: null,
        expectedValue: 0,
        customerBudget: 0,
        priority: 'Medium',
        sectorId,
        nextFollowUpAt: draft.followUpAt || null,
      },
      actorFor(draft.ownerId, draft.ownerName),
    )
    const names = new Map(department.employees.map((employee) => [employee.id, employee.name]))
    return toWorkspaceLead(lead, names)
  }, [actorFor, department])

  const updateLead = useCallback((id: string, patch: Partial<WorkspaceLead>) => {
    const lead = department.leads.find((item) => item.id === id)
    if (!lead) return
    if (patch.status) {
      const stage = WORKSPACE_LEAD_STAGE[patch.status]
      if (stage !== lead.stage) {
        department.updateLeadStage(
          id,
          stage,
          actorFor(lead.createdById, 'Marketing team'),
          'Lead status updated',
          patch.notes ?? '',
        )
      }
    }
    if (patch.notes && !patch.status) {
      department.addLeadRemark(id, patch.notes, actorFor(lead.createdById, 'Marketing team'))
    }
  }, [actorFor, department])

  const resetWorkspace = useCallback(() => {
    setState(seedState())
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo(
    () => ({
      ...state,
      tasks: departmentTasks,
      expenses: departmentExpenses,
      ideas: departmentIdeas,
      plans: departmentPlans,
      leads: departmentLeads,
      approvals: departmentApprovals,
      addTask,
      updateTask,
      addIdea,
      updateIdeaStatus,
      addExpense,
      updateExpenseStatus,
      addApproval,
      updateApprovalStatus,
      addPlan,
      updatePlan,
      logActivity,
      addLead,
      updateLead,
      resetWorkspace,
    }),
    [
      state,
      departmentTasks,
      departmentExpenses,
      departmentIdeas,
      departmentPlans,
      departmentLeads,
      departmentApprovals,
      addTask,
      updateTask,
      addIdea,
      updateIdeaStatus,
      addExpense,
      updateExpenseStatus,
      addApproval,
      updateApprovalStatus,
      addPlan,
      updatePlan,
      logActivity,
      addLead,
      updateLead,
      resetWorkspace,
    ],
  )

  return <RoleWorkspaceContext.Provider value={value}>{children}</RoleWorkspaceContext.Provider>
}

export function useRoleWorkspace(): RoleWorkspaceContextValue {
  const ctx = useContext(RoleWorkspaceContext)
  if (!ctx) throw new Error('useRoleWorkspace must be used inside RoleWorkspaceProvider')
  return ctx
}

export const ACTIVITY_TYPES: WorkspaceActivityType[] = [
  'Customer Visit',
  'Phone Call',
  'Follow-up',
  'Field Marketing',
  'Campaign Participation',
  'Digital Marketing',
  'Lead Collection',
]

export const LEAD_STATUSES: WorkspaceLeadStatus[] = ['New Lead', 'Follow-up', 'Qualified', 'Rejected']
