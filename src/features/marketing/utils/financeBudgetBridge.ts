/* ============================================================
   Marketing → Finance campaign budget bridge (demo-mode).
   Persists campaign budget requests in a shared localStorage
   bridge so Marketing and Finance see the same records after a
   reload. Production swaps this for the existing Supabase API.
   ============================================================ */

import {
  createCampaignBudgetRequest,
  decideCampaignBudgetRequest,
} from '../../shared/marketingFinanceBridge'
import { useErpStore } from '../../../store/useErpStore'

export interface FinanceBudgetDraft {
  campaignName: string
  objective: string
  requestedAmount: number
  expectedOutcomes: string
  proposedExpensesBreakdown?: { item: string; amount: number }[]
  marketingPlanId?: string | null
  regionName?: string | null
  regionId?: string | null
  department?: string | null
}

export function submitCampaignBudgetToFinance(draft: FinanceBudgetDraft) {
  const store = useErpStore.getState?.()
  const request = createCampaignBudgetRequest({
    campaignName: draft.campaignName,
    objective: draft.objective,
    requestedAmount: draft.requestedAmount,
    expectedOutcomes: draft.expectedOutcomes || draft.objective,
    proposedExpensesBreakdown: draft.proposedExpensesBreakdown,
    marketingPlanId: draft.marketingPlanId ?? null,
    regionName: draft.regionName ?? null,
    regionId: draft.regionId ?? null,
    department: draft.department ?? 'Marketing',
    requestingUserId: store?.currentUser?.id,
    requestingUserName: store?.currentUser?.name,
  })
  return request
}

export function decideCampaignBudgetFromFinance(
  id: string,
  decision: 'approve' | 'partially_approve' | 'reject' | 'changes_requested',
  options: { approvedAmount?: number; notes?: string } = {},
) {
  const store = useErpStore.getState?.()
  return decideCampaignBudgetRequest(id, decision, {
    approvedAmount: options.approvedAmount,
    notes: options.notes,
    reviewerUserId: store?.currentUser?.id,
    reviewerUserName: store?.currentUser?.name,
  })
}
