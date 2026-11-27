/* ============================================================
   Shared local bridge for the Sales -> Marketing writeback.

   Marketing creates/hands over the lead; Sales acts on it (accept,
   assign, reject, convert to pipeline). Sales cannot import the
   Marketing module's React context, so it persists handover progress
   updates here and Marketing applies them on mount / on the bridge
   change event. The marketing lead record is updated in place —
   never duplicated. Demo-mode persistence; production replaces this
   with the existing approved-API seam.
   ============================================================ */

const STORAGE_KEY = 'totally-marketing-sales-bridge-v1'
const BRIDGE_EVENT = 'totally-marketing-sales-bridge:change'
export const SALES_LEAD_BRIDGE_EVENT = BRIDGE_EVENT

export interface SalesLeadUpdate {
  /** Unique update id; Marketing applies each id exactly once. */
  id: string
  /** Marketing lead id (LD-xxxx) — the shared record to update. */
  marketingRecordRef: string
  /** Sales-side lead id (ML-2026-xxx) for cross-referencing. */
  salesLeadId?: string | null
  /** Canonical sales workflow status: Assigned | Accepted | In Progress | Converted | Rejected. */
  status: string
  /** 0–100 progress estimate for the handover tracker. */
  progress: number
  /** Assigned sales employee, when relevant. */
  assignedEmployeeId?: string | null
  assignedEmployeeName?: string | null
  note?: string
  /** Who performed the action in Sales. */
  by?: string
  byRole?: string
  at: string
}

function safeParseList(): SalesLeadUpdate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as SalesLeadUpdate[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function listSalesLeadUpdates(marketingRecordRef?: string): SalesLeadUpdate[] {
  const updates = safeParseList()
  return marketingRecordRef
    ? updates.filter((item) => item.marketingRecordRef === marketingRecordRef)
    : updates
}

export function recordSalesLeadUpdate(
  input: Omit<SalesLeadUpdate, 'id' | 'at'> & { id?: string; at?: string },
): SalesLeadUpdate {
  const update: SalesLeadUpdate = {
    ...input,
    id: input.id ?? `SLU-${Date.now()}-${Math.floor(Math.random() * 10_000)}`,
    at: input.at ?? new Date().toISOString(),
  }
  const list = safeParseList()
  // Idempotent per sales lead + status + timestamp minute — a double
  // invocation of the same action must not create two updates.
  const duplicate = list.find(
    (item) =>
      item.marketingRecordRef === update.marketingRecordRef &&
      item.status === update.status &&
      (item.assignedEmployeeId ?? null) === (update.assignedEmployeeId ?? null) &&
      Math.abs(new Date(item.at).getTime() - new Date(update.at).getTime()) < 5_000,
  )
  if (duplicate) return duplicate
  const next = [...list, update].slice(-200)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(BRIDGE_EVENT))
  } catch {
    /* storage full — Sales remains functional in memory */
  }
  return update
}

/** Progress estimates per status (marketing handover tracker). */
export function progressForSalesStatus(status: string): number {
  switch (status) {
    case 'New':
      return 10
    case 'Accepted':
      return 25
    case 'Assigned':
      return 40
    case 'Contacted':
    case 'In Progress':
      return 55
    case 'Follow-up':
    case 'Follow Up':
      return 65
    case 'Qualified':
      return 75
    case 'Converted':
    case 'Closed Won':
    case 'Won':
      return 100
    case 'Rejected':
    case 'Closed Lost':
    case 'Lost':
      return 100
    default:
      return 40
  }
}
