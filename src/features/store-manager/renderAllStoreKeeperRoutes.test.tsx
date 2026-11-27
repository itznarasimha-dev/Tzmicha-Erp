import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AppLayout } from '../../components/layout/AppLayout';
import { StoreManagerOverview } from './overview/StoreManagerOverview';
import { StoreManagerInwardConsignments } from './StoreManagerInwardConsignments';
import { StoreManagerSuppliersAndPOs } from './StoreManagerSuppliersAndPOs';
import { StoreManagerCustomerReturns } from './StoreManagerCustomerReturns';
import { StoreManagerRegionalStock } from './StoreManagerRegionalStock';
import { StoreManagerTransfers } from './StoreManagerTransfers';
import { StoreManagerTasks } from './StoreManagerTasks';
import { useErpStore } from '../../store/useErpStore';

describe('Store Keeper Role: Route Rendering & Zero Mock Data Guarantee', () => {
  beforeEach(() => {
    useErpStore.setState({
      isAuthenticated: true,
      currentRole: 'store_manager',
      currentUser: {
        id: 'usr-store-01',
        name: 'Venkatesh Rao (Store Lead)',
        email: 'store.west@tzmicha.com',
        role: 'store_manager',
        avatar: '',
        status: 'active',
        assignedRegionId: 'reg-west',
      },
    });
  });

  const routes = [
    { path: '/store-manager/overview', Component: StoreManagerOverview, name: 'Overview' },
    { path: '/store-manager/inward-receipts', Component: StoreManagerInwardConsignments, name: 'Dock Inward & QC' },
    { path: '/store-manager/suppliers-pos', Component: StoreManagerSuppliersAndPOs, name: 'Suppliers & Incoming POs' },
    { path: '/store-manager/customer-returns', Component: StoreManagerCustomerReturns, name: 'Customer Returns' },
    { path: '/store-manager/inventory', Component: StoreManagerRegionalStock, name: 'Regional Stock Lots' },
    { path: '/store-manager/transfers', Component: StoreManagerTransfers, name: 'Inter-Region Transfers' },
    { path: '/store-manager/tasks', Component: StoreManagerTasks, name: 'Store Tasks & Admin Rulings' },
  ];

  for (const { path, Component, name } of routes) {
    it(`renders Store Keeper route ${path} (${name}) inside AppLayout with non-empty content`, () => {
      const { container } = render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/" element={<AppLayout />}>
              <Route path={path.replace(/^\//, '')} element={<Component />} />
            </Route>
          </Routes>
        </MemoryRouter>
      );

      expect(container.textContent).toBeTruthy();
      expect(container.innerHTML.length).toBeGreaterThan(100);
    });
  }

  it('renders clean empty state when inward receipts list is empty (no fake fallback)', () => {
    useErpStore.setState({ inwardReceipts: [] });
    render(
      <MemoryRouter initialEntries={['/store-manager/inward-receipts']}>
        <StoreManagerInwardConsignments />
      </MemoryRouter>
    );

    expect(screen.getByText(/no inward consignment receipts found matching the filters/i)).toBeDefined();
  });

  it('enforces price redaction for Store Keeper on Inward Consignments page', () => {
    render(
      <MemoryRouter initialEntries={['/store-manager/inward-receipts']}>
        <StoreManagerInwardConsignments />
      </MemoryRouter>
    );

    // Store keeper sees "Total Inward Consignments" instead of "Total Inward Value"
    expect(screen.getByText(/Total Inward Consignments/i)).toBeDefined();
    // Store keeper does NOT see "Actual Landed Cost" column
    expect(screen.queryByText('Actual Landed Cost')).toBeNull();
  });

  it('enforces price redaction for Store Keeper on Regional Stock page', () => {
    render(
      <MemoryRouter initialEntries={['/store-manager/inventory']}>
        <StoreManagerRegionalStock />
      </MemoryRouter>
    );

    // Store keeper does NOT see "Unit Landed Cost"
    expect(screen.queryByText('Unit Landed Cost')).toBeNull();
    // Instead sees storage location bay
    expect(screen.getByText(/Storage Bay Location/i)).toBeDefined();
  });

  it('enforces order value redaction for Store Keeper on Incoming POs page', () => {
    render(
      <MemoryRouter initialEntries={['/store-manager/suppliers-pos']}>
        <StoreManagerSuppliersAndPOs />
      </MemoryRouter>
    );

    // Store keeper does NOT see "Order Value"
    expect(screen.queryByText('Order Value')).toBeNull();
    // Instead sees Total Ordered Units
    expect(screen.getByText(/Total Ordered Units/i)).toBeDefined();
  });
});
