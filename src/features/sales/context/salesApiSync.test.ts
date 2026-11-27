import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { salesApi } from '../../../api/sales'
import { setAccessToken } from '../../../lib/api/client'
// The sync adapter is plain JS; the app builds it with allowJs.
import { fetchSalesLeads, mapBackendFollowUp, mapBackendLead, mapBackendLeadStatus } from './salesApiSync'

const LEAD_ID = '11111111-1111-1111-1111-111111111111'
const ASSIGNMENT_ID = '22222222-2222-2222-2222-222222222222'
const REP_ID = '33333333-3333-3333-3333-333333333333'

describe('mapBackendLead', () => {
  it('maps a canonical marketing lead plus its current assignment into the Sales inbound shape', () => {
    const mapped = mapBackendLead({
      id: LEAD_ID,
      code: 'ML-2026-001',
      name: 'Priya Sharma',
      company: 'Sharma Textiles',
      phone: '+91 98765 43210',
      email: 'priya@example.com',
      city: 'Hyderabad',
      state: 'Telangana',
      product: 'Product A',
      status: 'Sent to Sales',
      priority: 'High',
      notes: 'Needs 5 units.',
      generatedByName: 'Neha Sharma',
      createdAt: '2026-01-01T10:00:00.000Z',
      updatedAt: '2026-01-01T11:00:00.000Z',
      assignment: {
        handoverId: ASSIGNMENT_ID,
        leadId: LEAD_ID,
        salesRepId: REP_ID,
        salesRepName: 'Arjun Nair',
        assignedAt: '2026-01-01T10:30:00.000Z',
        handoffNote: 'Call before noon.',
        salesStatus: 'Assigned',
      },
    })

    expect(mapped.backendId).toBe(LEAD_ID)
    expect(mapped.leadId).toBe('ML-2026-001')
    expect(mapped.marketingRecordRef).toBe(LEAD_ID)
    expect(mapped.companyName).toBe('Sharma Textiles')
    expect(mapped.customerName).toBe('Priya Sharma')
    expect(mapped.mobile).toBe('+91 98765 43210')
    expect(mapped.interestedProduct).toBe('Product A')
    expect(mapped.status).toBe('Assigned')
    expect(mapped.assignedEmployeeId).toBe(REP_ID)
    expect(mapped.assignedEmployeeName).toBe('Arjun Nair')
    expect(mapped.assignmentInstructions).toBe('Call before noon.')
    expect(mapped.sentBy).toBe('Neha Sharma')
    expect(mapped.handoverAt).toBe('2026-01-01T10:30:00.000Z')
    expect(mapped.assignment).toBeTruthy()
  })

  it('keeps a handed-over lead without an assignment visible as New', () => {
    const mapped = mapBackendLead({
      id: LEAD_ID,
      code: 'ML-2026-002',
      name: 'Anand Kumar',
      company: 'Kaveri Precision',
      phone: '+91 98450 33412',
      status: 'Sent to Sales',
      assignment: null,
    })

    expect(mapped.status).toBe('New')
    expect(mapped.assignedEmployeeId).toBeNull()
    expect(mapped.leadId).toBe('ML-2026-002')
  })
})

describe('mapBackendLeadStatus', () => {
  it('maps terminal lead states', () => {
    expect(mapBackendLeadStatus({ status: 'Converted' })).toBe('Converted')
    expect(mapBackendLeadStatus({ status: 'Rejected' })).toBe('Rejected')
    expect(mapBackendLeadStatus({ status: 'Sent to Sales', assignment: { salesStatus: 'Won' } })).toBe('Converted')
    expect(mapBackendLeadStatus({ status: 'Sent to Sales', assignment: { salesStatus: 'Lost' } })).toBe('Rejected')
  })

  it('maps active assignment progress', () => {
    expect(mapBackendLeadStatus({ status: 'Sent to Sales', assignment: { salesStatus: 'Assigned' } })).toBe('Assigned')
    expect(mapBackendLeadStatus({ status: 'Sent to Sales', assignment: { salesStatus: 'Contacted' } })).toBe('Under Review')
    expect(mapBackendLeadStatus({ status: 'Qualified', assignment: null })).toBe('Accepted')
  })
})

describe('mapBackendFollowUp', () => {
  it('maps canonical mkt_lead_follow_ups columns into the Sales follow-up shape', () => {
    const mapped = mapBackendFollowUp({
      id: '44444444-4444-4444-4444-444444444444',
      leadId: LEAD_ID,
      leadCode: 'ML-2026-001',
      leadName: 'Priya Sharma',
      dueAt: '2026-01-05T09:30:00.000Z',
      method: 'Call',
      reason: 'Confirm delivery schedule',
      status: 'Scheduled',
      latestResponse: 'Customer asked for a quote',
    })

    expect(mapped.leadId).toBe(LEAD_ID)
    expect(mapped.dueDate).toBe('2026-01-05')
    expect(mapped.dueAt).toBe('2026-01-05T09:30:00.000Z')
    expect(mapped.mode).toBe('Phone Call')
    expect(mapped.subject).toBe('Confirm delivery schedule')
    expect(mapped.latestResponse).toBe('Customer asked for a quote')
  })
})

describe('fetchSalesLeads', () => {
  beforeEach(() => {
    setAccessToken('test-token')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    setAccessToken(null)
  })

  it('maps every API lead so new transfers appear alongside previous ones', async () => {
    vi.spyOn(salesApi, 'listLeads').mockResolvedValue([
      {
        id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        code: 'ML-2026-002',
        name: 'Second Customer',
        company: 'Second Co',
        phone: '9000000002',
        status: 'Sent to Sales',
        assignment: null,
      },
      {
        id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        code: 'ML-2026-001',
        name: 'First Customer',
        company: 'First Co',
        phone: '9000000001',
        status: 'Sent to Sales',
        assignment: {
          handoverId: ASSIGNMENT_ID,
          leadId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
          salesRepId: REP_ID,
          salesRepName: 'Arjun Nair',
          assignedAt: '2026-01-01T10:30:00.000Z',
          salesStatus: 'Assigned',
        },
      },
    ] as never)

    const leads = await fetchSalesLeads()

    expect(leads).toHaveLength(2)
    expect(leads?.map((lead: { leadId: string }) => lead.leadId)).toEqual(['ML-2026-002', 'ML-2026-001'])
    expect(leads?.[0].companyName).toBe('Second Co')
    expect(leads?.[1].assignedEmployeeId).toBe(REP_ID)
  })

  it('returns an empty list when the API has no leads', async () => {
    vi.spyOn(salesApi, 'listLeads').mockResolvedValue([])
    expect(await fetchSalesLeads()).toEqual([])
  })

  it('does not read localStorage-backed demo leads without a token', async () => {
    setAccessToken(null)
    const listLeads = vi.spyOn(salesApi, 'listLeads')
    expect(await fetchSalesLeads()).toBeNull()
    expect(listLeads).not.toHaveBeenCalled()
  })
})
