import { beforeEach, describe, expect, it } from 'vitest'
import type { MarketingLead } from '../types/marketingDepartment'
import { buildMarketingHandoverPayload, forwardMarketingLeadToSales } from './salesLeadForward'

const SALES_LEADS_KEY = 'apex_erp_sales_state_v11_marketing_leads'
const SALES_NOTIFICATIONS_KEY = 'apex_erp_sales_state_v11_notifications'
const SHARED_NOTIFICATIONS_KEY = 'totally-shared-notifications-v1'

function lead(): MarketingLead {
  return {
    id: 'LD-001',
    name: 'Priya Sharma',
    phone: '+91 98765 43210',
    whatsapp: '+91 98765 43210',
    email: 'priya@example.com',
    businessName: 'Sharma Textiles',
    address: 'Hyderabad',
    location: 'Hyderabad',
    product: 'Product A',
    requirements: 'Need 5 units delivered in January.',
    source: 'Website Enquiry',
    campaignId: 'CMP-001',
    expectedValue: 42500,
    customerBudget: 50000,
    priority: 'High',
    sectorId: 'SEC-DIGITAL',
    createdById: 'TOT-MKT-0142',
    assignedSeniorId: 'TOT-MKT-0218',
    assignedJuniorId: 'TOT-MKT-0142',
    stage: 'Manager Review',
    rejectionReason: '',
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
    followUps: [
      {
        id: 'FU-001',
        at: '2026-01-01T10:30:00.000Z',
        mode: 'Phone Call',
        employeeId: 'TOT-MKT-0142',
        employeeName: 'Priya (Marketing)',
        result: 'Interested',
        notes: 'Asked about lead time.',
        nextActionAt: '2026-01-02T09:00:00.000Z',
      },
    ],
    reviews: [
      {
        id: 'LRV-001',
        at: '2026-01-01T11:00:00.000Z',
        actorId: 'TOT-MKT-0142',
        actorName: 'Priya (Marketing)',
        actorRole: 'Junior',
        action: 'Created',
        fromStage: 'New Lead',
        toStage: 'New Lead',
        note: '',
      },
    ],
    handover: null,
    salesOutcome: null,
    productId: 'PROD-1',
    productSku: 'SKU-1',
    offerId: 'PROD-1:promo',
    offerLabel: 'Promotional offer · 15% off',
    offerSource: 'product',
    listPrice: 10000,
    unitPrice: 8500,
    discountPercent: 15,
    discountReason: 'Admin-configured promotional discount',
    offerValidUntil: '2026-02-01',
    quantity: 5,
    batchId: null,
    batchNumber: null,
  } as MarketingLead
}

beforeEach(() => {
  localStorage.clear()
  delete (window as unknown as { ApexERP_SalesReceiver?: unknown }).ApexERP_SalesReceiver
})

describe('buildMarketingHandoverPayload', () => {
  it('preserves the original marketing lead ID, offer, follow-up history and sender/manager', () => {
    const payload = buildMarketingHandoverPayload(lead(), { id: 'EMP-MKT-201', name: 'Sender', roleLabel: 'Marketing Junior' }, 'Needs an invoice.', 'High')

    expect(payload.marketingLeadId).toBe('LD-001')
    expect(payload.offerId).toBe('PROD-1:promo')
    expect(payload.offerLabel).toBe('Promotional offer · 15% off')
    expect(payload.unitPrice).toBe(8500)
    expect(payload.discountPercent).toBe(15)
    expect(payload.quantity).toBe(5)
    expect(payload.followUpHistory).toHaveLength(1)
    expect(payload.followUpHistory[0].result).toBe('Interested')
    expect(payload.marketingReviews).toHaveLength(1)
    expect(payload.remarks).toBe('Needs an invoice.')
    expect(payload.sentBy).toBe('Sender')
    expect(payload.salesManagerName).toBeTruthy()
    expect(payload.handoverAt).toBeTruthy()
  })
})

describe('forwardMarketingLeadToSales (demo storage bridge)', () => {
  const actor = { id: 'EMP-MKT-201', name: 'Neha Sharma', roleLabel: 'Marketing Manager' }

  it('writes the original lead into the Sales queue with a manager notification', () => {
    const result = forwardMarketingLeadToSales(lead(), 'EMP-SLS-001', 'Arjun Nair', actor, 'Ready for Sales', 'High')

    expect(result.ok).toBe(true)
    expect(result.mode).toBe('storage-bridge')
    const stored = JSON.parse(localStorage.getItem(SALES_LEADS_KEY) || '[]')
    expect(stored).toHaveLength(1)
    expect(stored[0].marketingRecordRef).toBe('LD-001')
    expect(stored[0].offerId).toBe('PROD-1:promo')
    expect(stored[0].followUpHistory).toHaveLength(1)
    expect(stored[0].assignedEmployeeId).toBeNull()

    const salesNotifications = JSON.parse(localStorage.getItem(SALES_NOTIFICATIONS_KEY) || '[]')
    expect(salesNotifications[0].marketingRecordRef).toBe('LD-001')
    const shared = JSON.parse(localStorage.getItem(SHARED_NOTIFICATIONS_KEY) || '[]')
    expect(shared.some((item: { userId?: string }) => item.userId === 'usr-sales-mgr')).toBe(true)
  })

  it('rejects a second handover of the same marketing lead without creating another record', () => {
    const first = forwardMarketingLeadToSales(lead(), 'EMP-SLS-001', 'Arjun Nair', actor, '', 'High')
    const duplicate = forwardMarketingLeadToSales(lead(), 'EMP-SLS-001', 'Arjun Nair', actor, '', 'High')

    expect(first.ok).toBe(true)
    expect(duplicate.ok).toBe(false)
    expect(duplicate.reason).toMatch(/Duplicate transfer rejected/)
    expect(JSON.parse(localStorage.getItem(SALES_LEADS_KEY) || '[]')).toHaveLength(1)
  })

  it('keeps earlier transfers when a different lead is handed over', () => {
    const first = forwardMarketingLeadToSales(lead(), 'EMP-SLS-001', 'Arjun Nair', actor, '', 'High')
    const second = forwardMarketingLeadToSales(
      { ...lead(), id: 'LD-002', name: 'Anand Kumar', email: 'anand@example.com' },
      'EMP-SLS-002',
      'Riya Kapoor',
      actor,
      '',
      'High',
    )

    expect(first.ok).toBe(true)
    expect(second.ok).toBe(true)
    const stored = JSON.parse(localStorage.getItem(SALES_LEADS_KEY) || '[]')
    expect(stored).toHaveLength(2)
    expect(stored.map((item: { marketingRecordRef: string }) => item.marketingRecordRef)).toEqual(['LD-002', 'LD-001'])
  })
})
