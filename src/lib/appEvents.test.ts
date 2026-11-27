import { describe, expect, it, vi } from 'vitest'
import {
  MARKETING_LEAD_HANDOVER_EVENT,
  publishMarketingLeadHandover,
  subscribeToMarketingLeadHandover,
} from './appEvents'

describe('marketing handover event', () => {
  it('notifies Sales subscribers after a confirmed handover and deduplicates the same event', () => {
    const handler = vi.fn()
    const unsubscribe = subscribeToMarketingLeadHandover(handler)
    const detail = { leadId: 'lead-1', at: 1_700_000_000_000 }
    window.dispatchEvent(new CustomEvent(MARKETING_LEAD_HANDOVER_EVENT, { detail }))
    window.dispatchEvent(new CustomEvent(MARKETING_LEAD_HANDOVER_EVENT, { detail }))

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith(detail)
    unsubscribe()
  })

  it('publishes a detail containing the lead id', () => {
    const handler = vi.fn()
    const unsubscribe = subscribeToMarketingLeadHandover(handler)
    publishMarketingLeadHandover('lead-2')

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0][0].leadId).toBe('lead-2')
    unsubscribe()
  })
})
