/**
 * Cross-feature browser events. Kept in one place so the producer (HR) and the
 * consumer (Marketing) cannot drift apart.
 */
export const HR_UPDATED_EVENT = 'totally-erp:hr-updated'

/**
 * Fired only after Marketing receives backend confirmation of a Sales handover.
 * Sales uses it to refetch its inbound list instead of showing a stale snapshot.
 */
export const MARKETING_LEAD_HANDOVER_EVENT = 'totally-erp:marketing-lead-handover'

export interface MarketingLeadHandoverDetail {
  leadId: string
  at: number
}

function buildDetail(leadId: string): MarketingLeadHandoverDetail {
  return { leadId, at: Date.now() }
}

/** Notify mounted Sales sessions (same tab and other tabs) of a confirmed handover. */
export function publishMarketingLeadHandover(leadId: string): void {
  if (typeof window === 'undefined') return
  const detail = buildDetail(leadId)
  window.dispatchEvent(new CustomEvent<MarketingLeadHandoverDetail>(MARKETING_LEAD_HANDOVER_EVENT, { detail }))
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(MARKETING_LEAD_HANDOVER_EVENT)
      channel.postMessage(detail)
      channel.close()
    }
  } catch {
    // BroadcastChannel is an optimization; the window event still covers this tab.
  }
}

/** Subscribe to confirmed handovers. Returns an unsubscribe function. */
export function subscribeToMarketingLeadHandover(
  handler: (detail: MarketingLeadHandoverDetail) => void,
): () => void {
  if (typeof window === 'undefined') return () => {}

  const seen = new Set<string>()
  const receive = (detail: MarketingLeadHandoverDetail | null) => {
    if (!detail?.leadId) return
    const key = `${detail.leadId}:${detail.at}`
    if (seen.has(key)) return
    seen.add(key)
    handler(detail)
  }
  const onWindowEvent = (event: Event) => {
    receive((event as CustomEvent<MarketingLeadHandoverDetail>).detail)
  }
  window.addEventListener(MARKETING_LEAD_HANDOVER_EVENT, onWindowEvent)

  let channel: BroadcastChannel | null = null
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(MARKETING_LEAD_HANDOVER_EVENT)
      channel.onmessage = (event: MessageEvent<MarketingLeadHandoverDetail>) => receive(event.data)
    }
  } catch {
    channel = null
  }

  return () => {
    window.removeEventListener(MARKETING_LEAD_HANDOVER_EVENT, onWindowEvent)
    channel?.close()
  }
}
