import React, { useEffect } from 'react'
import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MarketingDepartmentProvider, useMarketingDepartment } from './MarketingDepartmentContext'
import type { TaskDraft } from '../types/marketingDepartment'
import { useErpStore } from '../../../store/useErpStore'

const actor = { id: 'TOT-MKT-0087', name: 'Meera Iyer', role: 'manager', roleLabel: 'Marketing Manager' }
let assignedTask: { id: string } | null = null

function makeDraft(sectorId: string): TaskDraft {
  return {
    title: 'Test assignment task',
    sectorId,
    assigneeType: 'junior',
    assignedSeniorId: null,
    assignedJuniorId: 'TOT-MKT-0142',
    category: 'Research',
    description: 'Verify task assignment notifications.',
    expectedResult: 'Notification created and deep link is correct.',
    targetQuantity: 1,
    startDate: new Date().toISOString(),
    deadline: new Date(Date.now() + 86_400_000).toISOString(),
    priority: 'Medium',
    budget: 0,
    instructions: '',
    source: 'Manager',
  }
}

function Probe() {
  const { sectors, addTask } = useMarketingDepartment()
  useEffect(() => {
    assignedTask = addTask(makeDraft(sectors[0]?.id ?? ''), actor)
  }, [addTask, sectors])
  return null
}

describe('MarketingDepartmentContext task notifications', () => {
  it('creates a persistent user-specific notification with a deep link to the assigned task', () => {
    useErpStore.setState({
      users: [{ id: 'usr-mkt-junior', name: 'Ananya Rao', employeeId: 'TOT-MKT-0142' }],
      currentUser: { id: 'usr-mkt-mgr', name: 'Meera Iyer', role: 'marketing', employeeId: 'TOT-MKT-0087', marketingSubRole: 'marketing_manager' },
      currentRole: 'marketing',
    })

    render(
      <MarketingDepartmentProvider>
        <Probe />
      </MarketingDepartmentProvider>,
    )

    expect(assignedTask).toBeTruthy()
    const notifications = useErpStore
      .getState()
      .notifications.filter((notification) => notification.actionUrl?.includes(`task=${assignedTask!.id}`))
    expect(notifications.some((notification) => notification.userId === 'usr-mkt-junior')).toBe(true)
    expect(notifications.some((notification) => notification.userId === 'usr-mkt-mgr')).toBe(false)
  })
})
