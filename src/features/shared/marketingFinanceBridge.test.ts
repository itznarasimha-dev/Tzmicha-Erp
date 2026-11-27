import { afterEach, describe, expect, it } from 'vitest'
import { createCampaignBudgetRequest, listCampaignBudgetRequests } from './marketingFinanceBridge'

const STORAGE_KEY = 'totally-marketing-finance-bridge-v1'

function resetBridge() {
  localStorage.clear()
}

describe('marketingFinanceBridge', () => {
  afterEach(() => resetBridge())

  it('persists campaign duration, audience, products, expected sales/return and submission date', () => {
    const request = createCampaignBudgetRequest({
      campaignName: 'Spring Campaign',
      objective: 'Generate qualified leads',
      requestedAmount: 50000,
      expectedOutcomes: 'Return 5 times sales.',
      requestingUserId: 'usr-mkt-mgr',
      requestingUserName: 'Meera Iyer',
      campaignStartDate: '2026-04-01',
      campaignEndDate: '2026-06-30',
      targetAudience: 'SME owners',
      products: ['Product A', 'Product B'],
      expectedSales: 25000,
      expectedReturn: 50000,
    })

    expect(request.campaignStartDate).toBe('2026-04-01')
    expect(request.campaignEndDate).toBe('2026-06-30')
    expect(request.campaignDuration).toBe('2026-04-01 → 2026-06-30')
    expect(request.targetAudience).toBe('SME owners')
    expect(request.products).toEqual(['Product A', 'Product B'])
    expect(request.expectedSales).toBe(25000)
    expect(request.expectedReturn).toBe(50000)
    expect(request.submittedAt).toBeTruthy()
    expect(listCampaignBudgetRequests().some((item) => item.id === request.id)).toBe(true)
  })

  it('does not invent products, sales or return values when they are not supplied', () => {
    const request = createCampaignBudgetRequest({
      campaignName: 'Minimal Request',
      objective: 'Evaluate demand',
      requestedAmount: 10000,
      expectedOutcomes: 'Low certainty. No inventory was assigned.',
      requestingUserId: 'usr-mkt-mgr',
      requestingUserName: 'Meera Iyer',
    })
    expect(request.products).toBeUndefined()
    expect(request.expectedSales).toBeUndefined()
    expect(request.expectedReturn).toBeUndefined()
    expect(request.campaignDuration).toBeUndefined()
  })
})
