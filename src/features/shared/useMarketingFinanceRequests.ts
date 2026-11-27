/* ============================================================
   Combined read model for the Marketing → Finance campaign
   budget bridge. Shared bridge records win over seeded ERP
   store requests on id so one source of truth per request.
   ============================================================ */

import { useEffect, useState } from 'react'
import { useErpStore } from '../../store/useErpStore'
import type { MarketingBudgetRequest } from '../../types'
import { listCampaignBudgetRequests, SHARED_BRIDGE_EVENT } from './marketingFinanceBridge'

export function useMarketingFinanceRequests(): MarketingBudgetRequest[] {
  const storeBudgetRequests = useErpStore((state) => state.budgetRequests)
  const [shared, setShared] = useState<MarketingBudgetRequest[]>(() => listCampaignBudgetRequests())

  useEffect(() => {
    setShared(listCampaignBudgetRequests())
    const refresh = () => setShared(listCampaignBudgetRequests())
    window.addEventListener('storage', refresh)
    window.addEventListener(SHARED_BRIDGE_EVENT, refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener(SHARED_BRIDGE_EVENT, refresh)
    }
  }, [])

  const storeItems = storeBudgetRequests ?? []
  const merged: MarketingBudgetRequest[] = [
    ...shared,
    ...storeItems.filter((item) => !shared.some((owned) => owned.id === item.id)),
  ]
  return merged
}
