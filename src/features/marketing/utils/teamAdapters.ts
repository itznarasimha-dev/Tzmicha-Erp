/* ============================================================
   Shared adapters: derive dashboard analytics from the shared
   Marketing department store (no static demonstration data).
   ============================================================ */

import type { MarketingDepartmentState, MarketingEmployee, LeadStage } from '../types/marketingDepartment'
import type { EmployeePerformance, WorkspaceMetricSeries, BudgetLine, MonthlyBudgetPoint } from '../types/workspace'

export const QUALIFIED_STAGES = new Set<LeadStage>([
  'Qualification',
  'Manager Review',
  'Sent to Sales',
  'Sales Follow-up',
  'Won',
])

export const FUNNEL_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
]

export interface LeadView {
  id: string
  name: string
  company: string
  location: string
  source: string
  status: LeadStage
  assignedTo: string
  requirement: string
  createdAt: string
}

export interface CampaignView {
  id: string
  name: string
  objective: string
  budget: number
  spend: number
  status: string
  startDate: string
  endDate: string
  channel: string
  product: string
  owner: string
  audience: string
  kpis: {
    leads: number
    qualifiedLeads: number
    conversions: number
    revenue: number
  }
}

export interface MonthlyLeadPoint {
  month: string
  leads: number
  qualified: number
  conversions: number
}

export interface DailyLeadPoint {
  day: string
  leads: number
  qualified: number
}

type StateSlice = Pick<
  MarketingDepartmentState,
  | 'sectors'
  | 'employees'
  | 'tasks'
  | 'campaigns'
  | 'leads'
  | 'followUps'
  | 'expenses'
  | 'activities'
  | 'plans'
>

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function recentMonths(count: number): Array<{ key: string; label: string }> {
  const now = new Date()
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1)
    return {
      key: date.toISOString().slice(0, 7),
      label: date.toLocaleString('en-IN', { month: 'short' }),
    }
  })
}

export function monthKeyOf(value: string): string {
  return value.slice(0, 7)
}

function employeeById(state: StateSlice): Map<string, MarketingEmployee> {
  return new Map(state.employees.map((employee) => [employee.id, employee]))
}

export function buildEmployeePerformance(
  state: StateSlice,
  filter: (employee: MarketingEmployee) => boolean,
  months = recentMonths(6),
): EmployeePerformance[] {
  return state.employees
    .filter(filter)
    .map((employee) => {
      const ownLeads = state.leads.filter(
        (lead) =>
          lead.createdById === employee.id ||
          lead.assignedJuniorId === employee.id ||
          lead.assignedSeniorId === employee.id,
      )
      const qualified = ownLeads.filter((lead) => QUALIFIED_STAGES.has(lead.stage))
      const conversions = ownLeads.filter((lead) => lead.stage === 'Won')
      const followUps = state.followUps.filter((followUp) => followUp.employeeId === employee.id)
      const campaignParticipation = state.campaigns.filter((campaign) =>
        campaign.teamIds.includes(employee.id),
      ).length
      const expenseSubmitted = state.expenses
        .filter((expense) => expense.employeeId === employee.id)
        .reduce((sum, expense) => sum + expense.amount, 0)
      const monthlyTrend = months.map((month) =>
        ownLeads.filter((lead) => monthKeyOf(lead.createdAt) === month.key).length,
      )
      return {
        employeeId: employee.id,
        name: employee.name,
        roleId: (employee.role === 'senior' ? 'senior' : 'junior') as 'senior' | 'junior',
        roleLabel: employee.designation,
        initials: initialsOf(employee.name),
        seniorId: employee.seniorId,
        location: employee.location,
        targetLeads: employee.targetLeads,
        leadsGenerated: ownLeads.length,
        qualifiedLeads: qualified.length,
        conversions: conversions.length,
        followUps: followUps.length,
        campaignParticipation,
        expenseSubmitted,
        monthlyTrend,
      }
    })
}

export function buildCampaignViews(state: StateSlice): CampaignView[] {
  const byId = employeeById(state)
  return state.campaigns.map((campaign) => {
    const campaignLeads = state.leads.filter((lead) => lead.campaignId === campaign.id)
    const qualified = campaignLeads.filter((lead) => QUALIFIED_STAGES.has(lead.stage))
    const conversions = campaignLeads.filter((lead) => lead.stage === 'Won')
    const sector = state.sectors.find((item) => item.id === campaign.sectorId)
    const campaignTaskIds = new Set(
      state.tasks.filter((task) => task.campaignId === campaign.id).map((task) => task.id),
    )
    const spend = state.expenses
      .filter(
        (expense) =>
          expense.taskId &&
          campaignTaskIds.has(expense.taskId) &&
          (expense.status === 'Approved' || expense.status === 'Finance Review'),
      )
      .reduce((sum, expense) => sum + expense.amount, 0)
    return {
      id: campaign.id,
      name: campaign.name,
      objective: campaign.objective,
      budget: campaign.budget,
      spend,
      status: campaign.status,
      startDate: campaign.startDate,
      endDate: campaign.endDate,
      channel: sector?.name ?? 'Marketing',
      product: sector?.code ?? 'Campaign',
      owner: byId.get(campaign.createdById)?.name ?? 'Marketing team',
      audience: campaign.targetAudience,
      kpis: {
        leads: campaignLeads.length,
        qualifiedLeads: qualified.length,
        conversions: conversions.length,
        revenue: conversions.reduce((sum, lead) => sum + lead.expectedValue, 0),
      },
    }
  })
}

export function buildLeadViews(state: StateSlice): LeadView[] {
  const byId = employeeById(state)
  return state.leads.map((lead) => {
    const ownerId = lead.assignedJuniorId ?? lead.assignedSeniorId ?? lead.createdById
    return {
      id: lead.id,
      name: lead.name,
      company: lead.businessName,
      location: lead.location,
      source: lead.source,
      status: lead.stage,
      assignedTo: byId.get(ownerId)?.name ?? 'Unassigned',
      requirement: lead.requirements || lead.product,
      createdAt: lead.createdAt,
    }
  })
}

export function buildMonthlyLeadSeries(
  state: StateSlice,
  months = recentMonths(6),
): MonthlyLeadPoint[] {
  return months.map((month) => {
    const monthLeads = state.leads.filter((lead) => monthKeyOf(lead.createdAt) === month.key)
    return {
      month: month.label,
      leads: monthLeads.length,
      qualified: monthLeads.filter((lead) => QUALIFIED_STAGES.has(lead.stage)).length,
      conversions: monthLeads.filter((lead) => lead.stage === 'Won').length,
    }
  })
}

export function buildMonthlyBudgetSeries(
  state: StateSlice,
  months = recentMonths(6),
): MonthlyBudgetPoint[] {
  return months.map((month) => ({
    month: month.label,
    budget: state.plans
      .filter((plan) => monthKeyOf(plan.startDate) === month.key)
      .reduce((sum, plan) => sum + plan.budget, 0),
    spent: state.expenses
      .filter(
        (expense) =>
          monthKeyOf(expense.expenseDate || expense.createdAt) === month.key &&
          (expense.status === 'Approved' || expense.status === 'Finance Review'),
      )
      .reduce((sum, expense) => sum + expense.amount, 0),
    leads: state.leads.filter((lead) => monthKeyOf(lead.createdAt) === month.key).length,
  }))
}

export function buildDailyLeadSeries(state: StateSlice): DailyLeadPoint[] {
  const today = new Date()
  return Array.from({ length: 14 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (13 - index))
    const key = date.toISOString().slice(0, 10)
    const dayLeads = state.leads.filter((lead) => lead.createdAt.slice(0, 10) === key)
    return {
      day: date.toLocaleString('en-IN', { day: '2-digit', month: 'short' }),
      leads: dayLeads.length,
      qualified: dayLeads.filter((lead) => QUALIFIED_STAGES.has(lead.stage)).length,
    }
  })
}

export function buildBudgetLines(state: StateSlice): BudgetLine[] {
  return state.sectors.map((sector, index) => ({
    id: sector.id,
    label: sector.name,
    budget: sector.budget,
    spent: sector.spent,
    tone: sector.color || FUNNEL_COLORS[index % FUNNEL_COLORS.length],
  }))
}

export function buildConversionFunnel(state: StateSlice) {
  const generated = state.leads.length
  const followUps = state.followUps.length
  const qualified = state.leads.filter((lead) => QUALIFIED_STAGES.has(lead.stage)).length
  const converted = state.leads.filter((lead) => lead.stage === 'Won').length
  return [
    { label: 'Campaigns', value: state.campaigns.length, display: String(state.campaigns.length), color: FUNNEL_COLORS[0] },
    { label: 'Generated Leads', value: generated, display: String(generated), color: FUNNEL_COLORS[1] },
    { label: 'Follow-ups', value: followUps, display: String(followUps), color: FUNNEL_COLORS[2] },
    { label: 'Qualified Leads', value: qualified, display: String(qualified), color: FUNNEL_COLORS[3] },
    { label: 'Converted Customers', value: converted, display: String(converted), color: FUNNEL_COLORS[4] },
  ]
}

export function buildLocationSeries(state: StateSlice): WorkspaceMetricSeries[] {
  const counts = new Map<string, number>()
  state.leads.forEach((lead) => {
    const key = lead.location || 'Unspecified'
    counts.set(key, (counts.get(key) ?? 0) + 1)
  })
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, value], index) => ({ label, value, color: FUNNEL_COLORS[index % FUNNEL_COLORS.length] }))
}

export function buildSourceSeries(state: StateSlice): WorkspaceMetricSeries[] {
  const counts = new Map<string, number>()
  state.leads.forEach((lead) => {
    const key = lead.source || 'Other'
    counts.set(key, (counts.get(key) ?? 0) + 1)
  })
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, value], index) => ({ label, value, color: FUNNEL_COLORS[index % FUNNEL_COLORS.length] }))
}
