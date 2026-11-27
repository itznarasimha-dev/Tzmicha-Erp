/* ============================================================
   HR → department-manager notifications for employee lifecycle events.
   Shared by HR pages so any department employee add/update notifies
   the correct department manager instead of broadcasting to all users.
   ============================================================ */

import { useErpStore } from '../../store/useErpStore'

const DEPARTMENT_MANAGERS: Array<{
  match: RegExp
  userId: string
  actionUrl: string
  title: string
}> = [
  { match: /market/i, userId: 'usr-mkt-mgr', actionUrl: '/marketing/workspace/department', title: 'New Marketing Employee' },
  { match: /sales/i, userId: 'usr-sales-mgr', actionUrl: '/sales/dashboard', title: 'New Sales Employee' },
  { match: /finance|account/i, userId: 'usr-fin-01', actionUrl: '/finance', title: 'New Finance Employee' },
  { match: /service|field|installation/i, userId: 'usr-svc-mgr', actionUrl: '/service', title: 'New Service Employee' },
  { match: /hr|human\s*resources|people/i, userId: 'usr-hr-01', actionUrl: '/hr/employees', title: 'New HR Employee' },
]

const FALLBACK = {
  userId: 'usr-hr-01',
  actionUrl: '/hr/employees',
  title: 'New Employee',
}

export function notifyDepartmentManagerForEmployee(input: {
  id: string
  firstName: string
  lastName: string
  department?: string | null
  designation?: string | null
}) {
  const department = input.department?.trim() ?? ''
  const recipient = DEPARTMENT_MANAGERS.find((item) => item.match.test(department)) ?? FALLBACK
  const name = `${input.firstName ?? ''} ${input.lastName ?? ''}`.trim() || input.id
  const getState = useErpStore.getState as (() => { addNotification?: (n: { userId: string; actionUrl?: string; type?: 'info' | 'success' | 'warning' | 'alert'; title: string; message: string }) => void }) | undefined
  const addNotification = getState?.().addNotification
  if (typeof addNotification !== 'function') return
  addNotification({
    userId: recipient.userId,
    title: recipient.title,
    message: `HR added ${name} to ${department || 'your department'}${input.designation ? ` (${input.designation})` : ''}. They are available in the department roster and assignment selectors.`,
    type: 'info',
    actionUrl: recipient.actionUrl,
  })
}

export function notifyDepartmentManagerForJobOpening(input: {
  id?: string
  title: string
  department?: string | null
  location?: string | null
  openings?: number
  deadline?: string | null
}) {
  const department = input.department?.trim() ?? ''
  const recipient = DEPARTMENT_MANAGERS.find((item) => item.match.test(department)) ?? FALLBACK
  const getState = useErpStore.getState as (() => { addNotification?: (n: { userId: string; actionUrl?: string; type?: 'info' | 'success' | 'warning' | 'alert'; title: string; message: string }) => void }) | undefined
  const addNotification = getState?.().addNotification
  if (typeof addNotification !== 'function') return
  addNotification({
    userId: recipient.userId,
    title: `${recipient.title.replace(/^New /, '')} job open`,
    message: `${input.title}${input.location ? ` in ${input.location}` : ''} is open for ${input.openings ?? 1} role(s) in ${department || 'your department'}. ${recipient.userId === 'usr-hr-01' ? 'Review candidates and interview stages in HR Recruitment' : 'Coordinate with HR on candidates from your workspace'}${input.deadline ? ` before ${input.deadline}` : ''}.`,
    type: 'info',
    // Deep-link to the department manager's own workspace — HR Recruitment is
    // HR-only and would land them on the access-denied page.
    actionUrl: recipient.actionUrl,
  })
}
