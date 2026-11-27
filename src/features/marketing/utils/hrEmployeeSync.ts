import type { Employee as HrEmployee } from '../../hr/types'
import type { DepartmentRole, MarketingEmployee, MarketingSector } from '../types/marketingDepartment'
import { HR_UPDATED_EVENT } from '../../../lib/appEvents'

/**
 * HR owns the employee record. Marketing only extends it with department data
 * (sector, reporting line, targets) and must never create a second person for
 * the same HR employee.
 */
export const HR_STORAGE_KEY = 'titan-hr-db-v1'
export { HR_UPDATED_EVENT }

const HR_IMPORTED_ID = /^EMP-\d+$/i

const SENIOR_DESIGNATION = /\b(lead|senior|principal|staff)\b/i
const MANAGER_DESIGNATION = /\b(manager|director|head|chief|vp|vice president)\b/i

const SECTOR_HINTS: Array<{ sectorId: string; pattern: RegExp }> = [
  { sectorId: 'SEC-FIELD', pattern: /\b(field|regional|territory|on[-\s]?ground|door[-\s]?to[-\s]?door)\b/i },
  { sectorId: 'SEC-DIGITAL', pattern: /\b(digital|content|social|seo|sem|copy|editorial|web|performance|creative)\b/i },
  { sectorId: 'SEC-TRADE', pattern: /\b(trade|retail|channel|partner|dealer|distributor|merchandis)\b/i },
  { sectorId: 'SEC-LEADGEN', pattern: /\b(lead\s?gen|demand\s?gen|prospect|inside sales|appointment)\b/i },
  { sectorId: 'SEC-CAMPAIGN', pattern: /\b(campaign|brand|event|promotion|activation|communications?)\b/i },
]

const MARKETING_DEPARTMENT = 'marketing'
const SALES_DEPARTMENT = 'sales'
const APPROVED_SALES_DESIGNATIONS = new Set(['coordinator', 'manager', 'junior', 'senior'])

/** HR is authoritative for whether a person is assignable to Sales work. */
export function isAssignableSalesEmployee(
  employee: Pick<HrEmployee, 'department' | 'designation' | 'status'>,
  requireApprovedDesignation = false,
): boolean {
  const status = String(employee.status ?? '').trim().toLowerCase()
  const active = status === 'active' || status === 'probation'
  const department = String(employee.department ?? '').trim().toLowerCase() === SALES_DEPARTMENT
  const designation = String(employee.designation ?? '').trim().toLowerCase()
  const approvedDesignation =
    !requireApprovedDesignation || APPROVED_SALES_DESIGNATIONS.has(designation)
  return active && department && approvedDesignation
}

/** Read only active Sales people from the HR demo database. */
export function readHrSalesEmployees(): HrEmployee[] | null {
  try {
    const raw = localStorage.getItem(HR_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { employees?: unknown }
    if (!Array.isArray(parsed?.employees)) return null
    return (parsed.employees as HrEmployee[]).filter((employee) =>
      isAssignableSalesEmployee(employee),
    )
  } catch {
    return null
  }
}

function normalizeEmail(email: string | null | undefined): string {
  return (email ?? '').trim().toLowerCase()
}

function fullName(employee: HrEmployee): string {
  return `${employee.firstName ?? ''} ${employee.lastName ?? ''}`.trim() || employee.email || employee.id
}

function isActiveHrStatus(status: HrEmployee['status']): boolean {
  return status !== 'Terminated' && status !== 'Notice Period'
}

function roleFromDesignation(designation: string): DepartmentRole {
  if (MANAGER_DESIGNATION.test(designation)) return 'manager'
  if (SENIOR_DESIGNATION.test(designation)) return 'senior'
  return 'junior'
}

function roleFromHRRole(role: string | undefined, designation: string): DepartmentRole {
  const normalized = (role ?? '').trim().toLowerCase()
  if (normalized) {
    if (normalized.includes('manager') || normalized.includes('lead') && normalized.includes('marketing')) return 'manager'
    if (normalized.includes('senior') || normalized.includes('lead')) return 'senior'
    if (normalized.includes('junior') || normalized.includes('representative') && !normalized.includes('manager')) return 'junior'
  }
  return roleFromDesignation(designation)
}

function inferSectorId(designation: string, skills: string[], sectors: MarketingSector[]): string | null {
  const haystack = `${designation} ${skills.join(' ')}`
  for (const hint of SECTOR_HINTS) {
    if (hint.pattern.test(haystack) && sectors.some((sector) => sector.id === hint.sectorId)) {
      return hint.sectorId
    }
  }
  return sectors[0]?.id ?? null
}

/** Read the HR demo database from localStorage. `null` means no usable HR data. */
export function readHrMarketingEmployees(): HrEmployee[] | null {
  try {
    const raw = localStorage.getItem(HR_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { employees?: unknown }
    if (!Array.isArray(parsed?.employees)) return null
    return (parsed.employees as HrEmployee[]).filter(
      (employee) =>
        typeof employee?.department === 'string' &&
        employee.department.trim().toLowerCase() === MARKETING_DEPARTMENT,
    )
  } catch {
    return null
  }
}

function mapHrEmployee(
  employee: HrEmployee,
  sectors: MarketingSector[],
): MarketingEmployee {
  const designation = employee.designation?.trim() || 'Marketing Executive'
  const role = roleFromHRRole(employee.role, designation)
  const sectorId = inferSectorId(designation, employee.skills ?? [], sectors)
  const sector = sectors.find((item) => item.id === sectorId)
  const joiningDate = (employee.joiningDate ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10)
  return {
    id: employee.id,
    name: fullName(employee),
    email: normalizeEmail(employee.email),
    phone: employee.phone?.trim() || '+91 90000 00000',
    role,
    designation,
    sectorId,
    seniorId: role === 'junior' ? sector?.leaderId ?? null : null,
    location: employee.location?.trim() || 'Unassigned',
    joinDate: joiningDate,
    status: isActiveHrStatus(employee.status) ? 'Active' : 'Inactive',
    targetLeads: role === 'junior' ? 100 : role === 'senior' ? 180 : 0,
    activityStatus:
      employee.status === 'On Leave'
        ? 'On leave'
        : employee.status === 'Probation'
          ? 'Probation'
          : isActiveHrStatus(employee.status)
            ? 'Available'
            : 'Not available',
    skills: Array.isArray(employee.skills) ? employee.skills : [],
  }
}

function sameEmployee(a: MarketingEmployee, b: MarketingEmployee): boolean {
  return (
    a.name === b.name &&
    a.email === b.email &&
    a.phone === b.phone &&
    a.role === b.role &&
    a.designation === b.designation &&
    a.location === b.location &&
    a.joinDate === b.joinDate &&
    a.status === b.status &&
    a.skills.length === b.skills.length &&
    a.skills.every((skill, index) => skill === b.skills[index])
  )
}

export interface HrEmployeeMergeResult {
  employees: MarketingEmployee[]
  changed: boolean
}

/**
 * Merge HR's Marketing employees into the Marketing department roster.
 * HR-authoritative fields are refreshed; Marketing-owned fields (role, sector,
 * reporting line, targets, activity state) are preserved for existing people.
 */
export function mergeHrMarketingEmployees(
  current: MarketingEmployee[],
  hrEmployees: HrEmployee[],
  sectors: MarketingSector[],
): HrEmployeeMergeResult {
  let changed = false
  const next = current.map((employee) => ({ ...employee, skills: [...employee.skills] }))
  const used = new Set<number>()

  for (const hrEmployee of hrEmployees) {
    const email = normalizeEmail(hrEmployee.email)
    const mapped = mapHrEmployee(hrEmployee, sectors)
    let index = next.findIndex((employee, position) => employee.id === hrEmployee.id && !used.has(position))
    if (index < 0 && email) {
      index = next.findIndex((employee) => normalizeEmail(employee.email) === email)
    }

    if (index >= 0) {
      const existing = next[index]
      used.add(index)
      const merged: MarketingEmployee = {
        ...existing,
        name: mapped.name,
        email: existing.email || mapped.email,
        phone: mapped.phone,
        designation: mapped.designation,
        location: mapped.location,
        joinDate: mapped.joinDate,
        status: mapped.status,
        skills: mapped.skills,
      }
      if (!sameEmployee(existing, merged)) {
        next[index] = merged
        changed = true
      }
      continue
    }

    next.push(mapped)
    used.add(next.length - 1)
    changed = true
  }

  // Remove duplicate HR imports that share an email with a merged record.
  const resolvedEmails = new Set(
    next
      .filter((_, index) => used.has(index))
      .map((employee) => normalizeEmail(employee.email))
      .filter(Boolean),
  )
  for (let index = next.length - 1; index >= 0; index -= 1) {
    if (used.has(index)) continue
    const employee = next[index]
    if (HR_IMPORTED_ID.test(employee.id) && resolvedEmails.has(normalizeEmail(employee.email))) {
      next.splice(index, 1)
      changed = true
    }
  }

  // A person who left HR (or moved out of Marketing) must stop being assignable.
  const hrEmails = new Set(hrEmployees.map((employee) => normalizeEmail(employee.email)).filter(Boolean))
  const hrIds = new Set(hrEmployees.map((employee) => employee.id))
  for (let index = 0; index < next.length; index += 1) {
    const employee = next[index]
    if (
      employee.status === 'Active' &&
      HR_IMPORTED_ID.test(employee.id) &&
      !hrIds.has(employee.id) &&
      !hrEmails.has(normalizeEmail(employee.email))
    ) {
      next[index] = { ...employee, status: 'Inactive', activityStatus: 'No longer in HR Marketing roster' }
      changed = true
    }
  }

  return { employees: next, changed }
}
