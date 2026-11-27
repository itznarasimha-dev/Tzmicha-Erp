import React from 'react'
import React from 'react'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RoleGuard } from './RoleGuard'

const erpState = {
  isAuthenticated: true,
  currentUser: { id: 'user-1', role: 'admin' } as any,
  currentRole: 'sales' as any,
}

vi.mock('../../store/useErpStore', () => ({
  useErpStore: () => erpState,
}))

describe('RoleGuard', () => {
  beforeEach(() => {
    erpState.isAuthenticated = true
    erpState.currentUser = { id: 'user-1', role: 'admin' }
    erpState.currentRole = 'sales'
  })

  it('uses the active role instead of a stale identity role', () => {
    render(
      <MemoryRouter initialEntries={['/admin/dashboard']}>
        <Routes>
          <Route
            path="/admin/dashboard"
            element={
              <RoleGuard allowedRoles={['admin']}>
                <div>admin-only</div>
              </RoleGuard>
            }
          />
          <Route path="/access-denied" element={<div>access-denied</div>} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('access-denied')).toBeTruthy()
  })

  it('allows the selected permitted role', () => {
    render(
      <MemoryRouter initialEntries={['/sales/dashboard']}>
        <Routes>
          <Route
            path="/sales/dashboard"
            element={
              <RoleGuard allowedRoles={['sales', 'admin']}>
                <div>sales-page</div>
              </RoleGuard>
            }
          />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText('sales-page')).toBeTruthy()
  })
})
