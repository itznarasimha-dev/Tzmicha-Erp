import type { Campaign, ChatMessage, DemoData } from '../types/marketing'
import type { MarketingDepartmentState, MonthlyPerformancePoint } from '../types/marketingDepartment'
import type {
  DemoRoleProfile,
  WorkflowConfig,
} from '../types/workflow'
import type {
  HRAttendancePolicy,
  HRDataState,
  HRDepartment,
  HRDesignation,
  HRHoliday,
  HRLeavePolicy,
  HRReviewTemplate,
  HRWorkingHours,
} from '../types/hr'
import { dateOnlyFromNow, toISODate } from './dates'

export type WorkflowStatus = 'Not Started' | 'In Progress' | 'Pending Approval' | 'Completed'

export interface WorkflowStage {
  id: string
  label: string
  description: string
  status: WorkflowStatus
  metric: string
  progress?: number
  href: string
  tone: string
}

export const DEFAULT_WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: 'plan',
    label: 'Plan & Budget',
    description: 'Define goals and allocate the annual, quarterly and campaign budget.',
    status: 'Not Started',
    metric: 'No active plan',
    progress: 0,
    href: '/marketing/plans/annual-plans',
    tone: 'indigo',
  },
  {
    id: 'approval',
    label: 'Approvals & Contracts',
    description: 'Track campaign, budget and offer requests in the marketing approval queue.',
    status: 'Not Started',
    metric: '0 pending requests',
    progress: 0,
    href: '/marketing/approvals/pending-approvals',
    tone: 'amber',
  },
  {
    id: 'execute',
    label: 'Campaign Execution',
    description: 'Launch and run paid, social, field, trade and creator activities.',
    status: 'Not Started',
    metric: '0 active campaigns',
    progress: 0,
    href: '/marketing/digital/campaigns',
    tone: 'teal',
  },
  {
    id: 'expenses',
    label: 'Expense Tracking',
    description: 'Record campaign spend, submit claims and track payment status.',
    status: 'Not Started',
    metric: 'No expenses logged',
    progress: 0,
    href: '/marketing/expenses/campaign-expenses',
    tone: 'violet',
  },
  {
    id: 'leads',
    label: 'Lead Generation',
    description: 'Capture enquiries from digital, field, retail and partner channels.',
    status: 'Not Started',
    metric: '0 leads captured',
    progress: 0,
    href: '/marketing/leads/campaign-leads',
    tone: 'rose',
  },
  {
    id: 'qualification',
    label: 'Lead Qualification',
    description: 'Review, score and qualify leads before they enter the sales pipeline.',
    status: 'Not Started',
    metric: '0 qualified leads',
    progress: 0,
    href: '/marketing/leads/lead-tracking',
    tone: 'blue',
  },
  {
    id: 'convert',
    label: 'Customer Conversion',
    description: 'Convert qualified leads into customers and linked opportunities.',
    status: 'Not Started',
    metric: '0 conversions',
    progress: 0,
    href: '/marketing/leads/campaign-to-sales',
    tone: 'amber',
  },
  {
    id: 'assign',
    label: 'Sales Representative Assignment',
    description: 'Assign every converted customer and opportunity to a sales representative.',
    status: 'Not Started',
    metric: '0 assigned accounts',
    progress: 0,
    href: '/marketing/leads/sales-opportunities',
    tone: 'indigo',
  },
  {
    id: 'roi',
    label: 'ROI Analysis',
    description: 'Measure attribution, acquisition cost, pipeline and campaign ROI.',
    status: 'Not Started',
    metric: 'No campaign ROI recorded',
    progress: 0,
    href: '/marketing/leads/roi-analysis',
    tone: 'slate',
  },
]

export const STRATEGY_WORKFLOW_STAGES = [
  { id: 'strategy', label: 'Strategy', detail: 'Monthly objective and audience', status: 'Pending' },
  { id: 'budget', label: 'Budget Allocation', detail: 'Finance-approved campaign budgets', status: 'Pending' },
  { id: 'campaign', label: 'Campaign Planning', detail: 'Campaign planning and scheduling', status: 'Pending' },
  { id: 'team', label: 'Team Assignment', detail: 'Sector & task allocation', status: 'Pending' },
  { id: 'execution', label: 'Execution', detail: 'Field and digital campaign delivery', status: 'Pending' },
  { id: 'analysis', label: 'Performance Analysis', detail: 'Monthly review and conversion tracking', status: 'Pending' },
]

export const DEFAULT_WORKFLOW_CONFIG: WorkflowConfig = {
  financeThreshold: 25000,
  expenseManagerThreshold: 5000,
  managerId: '',
  financeId: '',
  seniorId: '',
  reviewersByEmployee: {},
}

export const ROLE_PROFILE_DEFS: DemoRoleProfile[] = [
  {
    id: 'junior',
    employeeId: '',
    name: '',
    email: '',
    roleLabel: 'Junior Marketing Executive',
    shortLabel: 'Junior',
    initials: 'JM',
    department: 'Marketing',
    scope: 'Own monthly plan, execution, leads and expenses',
  },
  {
    id: 'senior',
    employeeId: '',
    name: '',
    email: '',
    roleLabel: 'Senior Marketing Executive',
    shortLabel: 'Senior',
    initials: 'SM',
    department: 'Marketing',
    scope: 'Own plan plus assigned junior reviews',
  },
  {
    id: 'manager',
    employeeId: '',
    name: '',
    email: '',
    roleLabel: 'Marketing Manager',
    shortLabel: 'Manager',
    initials: 'MM',
    department: 'Marketing',
    scope: 'Team plans, budgets, performance and results',
  },
  {
    id: 'hr',
    employeeId: '',
    name: '',
    email: '',
    roleLabel: 'HR Manager',
    shortLabel: 'HR',
    initials: 'HR',
    department: 'Human Resources',
    scope: 'Employee lifecycle, recruitment, attendance, leave, onboarding, performance, payroll coordination',
    isHR: true,
  },
  {
    id: 'finance',
    employeeId: '',
    name: '',
    email: '',
    roleLabel: 'Finance Manager',
    shortLabel: 'Finance',
    initials: 'FN',
    department: 'Finance',
    scope: 'Payroll processing, salary disbursement, financial approvals',
    isFinance: true,
  },
  {
    id: 'employee',
    employeeId: '',
    name: '',
    email: '',
    roleLabel: 'Employee',
    shortLabel: 'Employee',
    initials: 'EM',
    department: 'Operations',
    scope: 'Personal profile, attendance, leave requests, employee service requests',
  },
]

export const INITIAL_ASSISTANT_MESSAGE: ChatMessage = {
  id: 'AI-WELCOME',
  role: 'assistant',
  content: 'Ask questions about live campaigns, lead funnel metrics, or marketing plans in your organization workspace.',
  at: new Date().toISOString(),
  bullets: [
    'Review active campaigns and conversion performance',
    'Inspect follow-ups due across sectors',
    'Summarize monthly plan allocations and expenditure',
  ],
}

export function buildEmptyDemoData(): DemoData {
  return {
    campaigns: [],
    plans: [],
    monthlyPlans: [],
    marketingExpenses: [],
    workflowConfig: { ...DEFAULT_WORKFLOW_CONFIG, reviewersByEmployee: {} },
    leads: [],
    opportunities: [],
    fieldTeams: [],
    fieldVisits: [],
    research: [],
    socialPosts: [],
    paidAds: [],
    emails: [],
    seoTasks: [],
    keywords: [],
    content: [],
    influencers: [],
    videos: [],
    storeActivities: [],
    posters: [],
    promotions: [],
    dealerSchemes: [],
    storeAgreements: [],
    tradeEvents: [],
    agencies: [],
    assets: [],
    expenses: [],
    invoices: [],
    celebrityPayments: [],
    fieldClaims: [],
    customers: [],
    salesReps: [],
    approvals: [],
    contracts: [],
    notifications: [],
    aiHistory: [],
    assistantPlans: [],
  }
}

export function campaignName(campaigns: Campaign[], id: string | null | undefined): string {
  if (!id) return 'Unattributed'
  return campaigns.find((c) => c.id === id)?.name ?? 'Unknown campaign'
}

function emptyMonthLabels(count = 6): MonthlyPerformancePoint[] {
  const now = new Date()
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1)
    return {
      month: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(date),
      leads: 0,
      qualified: 0,
      converted: 0,
      spend: 0,
    }
  })
}

export function buildEmptyMarketingDepartmentState(): MarketingDepartmentState {
  return {
    sectors: [],
    employees: [],
    tasks: [],
    plans: [],
    campaigns: [],
    leads: [],
    followUps: [],
    expenses: [],
    ideas: [],
    approvalRequests: [],
    activities: [],
    monthly: emptyMonthLabels(6),
    teamRequests: [],
    walletAllocations: [],
  }
}

const DEFAULT_DEPARTMENTS: HRDepartment[] = [
  { id: 'dept-1', name: 'Marketing', head: '', costCentre: 'CC-MKT-01' },
  { id: 'dept-2', name: 'Sales', head: '', costCentre: 'CC-SAL-01' },
  { id: 'dept-3', name: 'Human Resources', head: '', costCentre: 'CC-HR-01' },
  { id: 'dept-4', name: 'Finance', head: '', costCentre: 'CC-FIN-01' },
  { id: 'dept-5', name: 'Operations', head: '', costCentre: 'CC-OPS-01' },
]

const DEFAULT_DESIGNATIONS: HRDesignation[] = [
  { id: 'des-1', title: 'Marketing Manager', department: 'Marketing', level: 'M3' },
  { id: 'des-2', title: 'Senior Marketing Executive', department: 'Marketing', level: 'E3' },
  { id: 'des-3', title: 'Junior Marketing Executive', department: 'Marketing', level: 'E1' },
  { id: 'des-4', title: 'HR Manager', department: 'Human Resources', level: 'M2' },
  { id: 'des-5', title: 'Finance Manager', department: 'Finance', level: 'M2' },
  { id: 'des-6', title: 'Sales Executive', department: 'Sales', level: 'E2' },
]

const DEFAULT_ATTENDANCE_POLICIES: HRAttendancePolicy[] = [
  {
    id: 'pol-1',
    name: 'Corporate Standard',
    department: 'All departments',
    checkIn: '09:00',
    checkOut: '18:00',
    graceMinutes: 15,
    fullDayHours: 8,
    halfDayHours: 4,
    workingDays: 'Monday to Friday',
    lateMarkAfter: '09:15',
  },
]

const DEFAULT_WORKING_HOURS: HRWorkingHours[] = [
  {
    id: 'wh-1',
    name: 'Corporate standard',
    start: '09:00',
    end: '18:00',
    breakMinutes: 60,
    weeklyHours: 40,
    appliesTo: 'All departments',
  },
]

const DEFAULT_HOLIDAYS: HRHoliday[] = [
  { id: 'hol-1', name: 'Republic Day', date: `${new Date().getFullYear()}-01-26`, type: 'Public' },
  { id: 'hol-2', name: 'Independence Day', date: `${new Date().getFullYear()}-08-15`, type: 'Public' },
  { id: 'hol-3', name: 'Gandhi Jayanti', date: `${new Date().getFullYear()}-10-02`, type: 'Public' },
]

const DEFAULT_LEAVE_POLICIES: HRLeavePolicy[] = [
  {
    id: 'lp-1',
    leaveType: 'Casual Leave',
    annualQuota: 12,
    carryForward: 3,
    paid: true,
    approval: 'Reporting manager',
    description: 'Personal errands and short breaks.',
  },
  {
    id: 'lp-2',
    leaveType: 'Sick Leave',
    annualQuota: 8,
    carryForward: 0,
    paid: true,
    approval: 'Reporting manager',
    description: 'Medical appointments and recovery.',
  },
  {
    id: 'lp-3',
    leaveType: 'Earned Leave',
    annualQuota: 15,
    carryForward: 5,
    paid: true,
    approval: 'HR Manager',
    description: 'Planned annual leave accrued monthly.',
  },
]

const DEFAULT_REVIEW_TEMPLATES: HRReviewTemplate[] = [
  {
    id: 'tpl-1',
    name: 'Annual Performance Review',
    cycle: 'Annual',
    sections: ['Goals', 'Competencies', 'Development plan'],
    ratingScale: '1 to 5',
    status: 'Active',
  },
]

const DEFAULT_EMPLOYMENT_TYPES: HRDataState['employmentTypes'] = [
  { id: 'et-1', name: 'Full Time', description: 'Permanent payroll employee', active: true },
  { id: 'et-2', name: 'Part Time', description: 'Fixed part-time schedule', active: true },
  { id: 'et-3', name: 'Contract', description: 'Fixed-term contract', active: true },
  { id: 'et-4', name: 'Intern', description: 'Internship or trainee engagement', active: true },
]

export function buildEmptyHrState(): HRDataState {
  return {
    employees: [],
    attendance: [],
    leaveRequests: [],
    leaveBalances: [],
    leavePolicies: [...DEFAULT_LEAVE_POLICIES],
    correctionRequests: [],
    attendancePolicies: [...DEFAULT_ATTENDANCE_POLICIES],
    holidays: [...DEFAULT_HOLIDAYS],
    jobOpenings: [],
    candidates: [],
    interviews: [],
    documents: [],
    onboarding: [],
    payrolls: [],
    payrollLines: [],
    performanceReviews: [],
    employeeRequests: [],
    offboarding: [],
    departments: [...DEFAULT_DEPARTMENTS],
    designations: [...DEFAULT_DESIGNATIONS],
    employmentTypes: [...DEFAULT_EMPLOYMENT_TYPES],
    workingHours: [...DEFAULT_WORKING_HOURS],
    reviewTemplates: [...DEFAULT_REVIEW_TEMPLATES],
    activity: [],
  }
}

function monthKey(offset = 0): string {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function monthLabel(offset = 0): string {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() + offset)
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(date)
}

function dayInMonth(month: string, day: number): string {
  const [year, m] = month.split('-').map(Number)
  const last = new Date(year, m, 0).getDate()
  const safeDay = Math.min(day, last)
  return `${month}-${String(safeDay).padStart(2, '0')}`
}

export const HR_TODAY = dateOnlyFromNow(0)
export const HR_CURRENT_MONTH_KEY = monthKey(0)
export const HR_PREVIOUS_MONTH_KEY = monthKey(-1)
export const HR_MONTH_LABEL = monthLabel(0)

export function periodDays(month: string): string[] {
  const [year, m] = month.split('-').map(Number)
  const total = new Date(year, m, 0).getDate()
  return Array.from({ length: total }, (_, index) => dayInMonth(month, index + 1))
}

export function workingDaysInMonth(month: string): number {
  return periodDays(month).filter((date) => {
    const day = new Date(`${date}T00:00:00`).getDay()
    return day !== 0 && day !== 6
  }).length
}

export function monthFromDate(date: string): string {
  return date.slice(0, 7)
}

export function dateLabel(date: string): string {
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(
    new Date(`${date}T00:00:00`),
  )
}

export function currentTimeValue(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}

export function isoToday(): string {
  return toISODate(new Date())
}

export const workflowMonthLabel = (month: string): string => {
  const [year, value] = month.split('-').map(Number)
  const date = new Date(year, (value || 1) - 1, 1)
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(date)
}

export const workflowMonthShort = (month: string): string => {
  const [year, value] = month.split('-').map(Number)
  const date = new Date(year, (value || 1) - 1, 1)
  return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric' }).format(date)
}

export const workflowDateInMonth = (month: string, day: number): string => dayInMonth(month, day)
export const workflowToday = (): string => toISODate(new Date())
