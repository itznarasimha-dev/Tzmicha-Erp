import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useErpStore } from '../../store/useErpStore';
import { StoreManagerOverview } from './overview/StoreManagerOverview';
import { StoreManagerInwardConsignments } from './StoreManagerInwardConsignments';
import { StoreManagerSuppliersAndPOs } from './StoreManagerSuppliersAndPOs';
import { StoreManagerCustomerReturns } from './StoreManagerCustomerReturns';
import { StoreManagerRegionalStock } from './StoreManagerRegionalStock';
import { StoreManagerTransfers } from './StoreManagerTransfers';
import { StoreManagerTasks } from './StoreManagerTasks';
import { RoleQueriesChatView } from '../shared/RoleQueriesChatView';
import { FieldExpensesSettlement } from '../admin/FieldExpensesSettlement';
import './storeManager.css';

export const StoreKeeperPortalLayout: React.FC = () => {
  useEffect(() => {
    useErpStore.getState().fetchLiveDataFromApi();
  }, []);
  return (
    <div className="store-keeper-portal-workspace store-keeper-root w-full max-w-[1600px] mx-auto pb-12 flex flex-col">
      <Routes>
        {/* Regional Overview Command */}
        <Route path="overview" element={<StoreManagerOverview onMobileMenuOpen={() => {}} />} />

        {/* 4 Tabs: GRN Master, Damage Approval Desk, Shortage Log, Transit Incidents */}
        <Route path="inward-receipts" element={<StoreManagerInwardConsignments />} />
        <Route path="receiving" element={<StoreManagerInwardConsignments />} />
        <Route path="inward" element={<StoreManagerInwardConsignments />} />

        {/* Suppliers & POs sent by Admin/Finance with 1-click Dock Intake */}
        <Route path="suppliers-pos" element={<StoreManagerSuppliersAndPOs />} />
        <Route path="suppliers" element={<StoreManagerSuppliersAndPOs />} />

        {/* Customer Returns from Service approved by Admin */}
        <Route path="customer-returns" element={<StoreManagerCustomerReturns />} />
        <Route path="returns" element={<StoreManagerCustomerReturns />} />

        {/* Regional Stock & Category Traceability (Food FEFO, Electronics, Resins) */}
        <Route path="inventory" element={<StoreManagerRegionalStock />} />
        <Route path="batches" element={<StoreManagerRegionalStock />} />

        {/* Inter-Region Transfers */}
        <Route path="transfers" element={<StoreManagerTransfers />} />

        {/* Store Tasks & Admin Damage Rulings */}
        <Route path="tasks" element={<StoreManagerTasks />} />
        <Route path="rulings" element={<StoreManagerTasks />} />

        {/* Logistics & Dock Expenses */}
        <Route path="expenses" element={<FieldExpensesSettlement />} />

        {/* Support & Queries Chat */}
        <Route path="queries" element={<RoleQueriesChatView roleContext="store_manager" />} />
        <Route path="chat" element={<RoleQueriesChatView roleContext="store_manager" />} />

        {/* Default Fallback */}
        <Route path="*" element={<Navigate to="overview" replace />} />
      </Routes>
    </div>
  );
};
