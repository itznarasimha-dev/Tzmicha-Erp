import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useErpStore } from '../../store/useErpStore';
import { useMarketingFinanceRequests } from '../shared/useMarketingFinanceRequests';
import { decideCampaignBudgetRequest } from '../shared/marketingFinanceBridge';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import {
  Sparkles,
  DollarSign,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  Eye,
  Check,
  X,
  FileText,
  Calendar,
  Percent,
  Layers,
  AlertTriangle,
  Building2,
  PieChart,
  HelpCircle,
  TrendingDown,
} from 'lucide-react';
import { MarketingBudgetRequest } from '../../types';
import { formatINR, numberToIndianWords } from '../../services/formatters';

interface DepartmentBudgetOverview {
  department: string;
  category: string;
  allocated: number;
  committed: number;
  spent: number;
  remaining: number;
  utilizationPercent: number;
}

export const FinanceBudgetRequestsView: React.FC = () => {
  const budgetRequests = useMarketingFinanceRequests();
  const {
    approveBudgetRequest,
    rejectBudgetRequest,
    partiallyApproveBudgetRequest,
    requestBudgetChanges,
    currentUser,
    currentRole,
  } = useErpStore();

  const isAuthorizedApprover =
    (currentRole === 'admin' || currentRole === 'finance') &&
    currentUser?.financeSubRole !== 'accountant';

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'department_budgets' | 'campaign_requests'>(() =>
    searchParams.get('tab') === 'campaign_requests' ? 'campaign_requests' : 'department_budgets',
  );
  const switchTab = (tab: 'department_budgets' | 'campaign_requests') => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    if (tab === 'campaign_requests') next.set('tab', 'campaign_requests');
    else next.delete('tab');
    setSearchParams(next, { replace: true });
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedRequest, setSelectedRequest] = useState<MarketingBudgetRequest | null>(null);

  // Approve / Partial Modal
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [approvedAmount, setApprovedAmount] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');

  // Reject Modal
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Request Changes modal
  const [changesModalOpen, setChangesModalOpen] = useState(false);
  const [changesRequest, setChangesRequest] = useState('');

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Multi-Department Budget Matrix derived from real budget request records.
  // Allocated = sum of approved campaign allocations; Committed = pending
  // campaign requests; Spent = actual spend; Remaining = allocated − spent.
  const departmentBudgets: DepartmentBudgetOverview[] = useMemo(() => {
    const byDepartment = new Map<string, { allocated: number; committed: number; spent: number }>();
    (budgetRequests ?? []).forEach((request) => {
      const name = request.department?.trim() || 'Unassigned Department';
      const entry = byDepartment.get(name) ?? { allocated: 0, committed: 0, spent: 0 };
      entry.spent += Number(request.spentAmount) || 0;
      if (request.status === 'approved' || request.status === 'partially_approved') {
        entry.allocated += Number(request.approvedAmount ?? request.requestedAmount) || 0;
      } else if (request.status === 'pending') {
        entry.committed += Number(request.requestedAmount) || 0;
      }
      byDepartment.set(name, entry);
    });
    return Array.from(byDepartment.entries())
      .map(([department, values]) => ({
        department,
        category: values.allocated || values.committed ? `${(budgetRequests ?? []).filter((r) => r.department === department).length} campaign request(s)` : 'No approved allocations yet',
        allocated: values.allocated,
        committed: values.committed,
        spent: values.spent,
        remaining: values.allocated - values.spent,
        utilizationPercent: values.allocated ? Math.round(((values.spent + values.committed) / values.allocated) * 100) : 0,
      }))
      .sort((a, b) => b.allocated - a.allocated)
  }, [budgetRequests]);

  // Filtered Requests
  const filteredRequests = useMemo(() => {
    return (budgetRequests || []).filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        return (
          b.campaignName.toLowerCase().includes(q) ||
          b.requestingUserName.toLowerCase().includes(q) ||
          b.objective.toLowerCase().includes(q) ||
          b.id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [budgetRequests, statusFilter, searchTerm]);

  // Overall Portfolio Metrics
  const metrics = useMemo(() => {
    const list = budgetRequests || [];
    const totalAllocated = departmentBudgets.reduce((s, d) => s + d.allocated, 0);
    const totalCommitted = departmentBudgets.reduce((s, d) => s + d.committed, 0);
    const totalSpent = departmentBudgets.reduce((s, d) => s + d.spent, 0);
    const pendingCampaignsCount = list.filter((b) => b.status === 'pending').length;

    return { totalAllocated, totalCommitted, totalSpent, pendingCampaignsCount };
  }, [budgetRequests, departmentBudgets]);

  const handleOpenApprove = (b: MarketingBudgetRequest) => {
    setSelectedRequest(b);
    setApprovedAmount(b.requestedAmount.toString());
    setApprovalNotes('Budget authorized based on projected dealer acquisition ROI.');
    setApproveModalOpen(true);
  };

  const handleConfirmApprove = () => {
    if (!selectedRequest || !approvedAmount) return;
    const amt = Number(approvedAmount);
    if (isNaN(amt) || amt <= 0) return;

    const isShared = String(selectedRequest.id ?? '').startsWith('MBR-BRIDGE-');
    if (isShared) {
      decideCampaignBudgetRequest(selectedRequest.id, amt < selectedRequest.requestedAmount ? 'partially_approve' : 'approve', {
        approvedAmount: amt,
        notes: approvalNotes,
        reviewerUserId: currentUser?.id,
        reviewerUserName: currentUser?.name,
      });
    } else if (amt < selectedRequest.requestedAmount) {
      partiallyApproveBudgetRequest(selectedRequest.id, amt, approvalNotes);
    } else {
      approveBudgetRequest(selectedRequest.id, amt, approvalNotes);
    }
    setToastMessage(`${amt < selectedRequest.requestedAmount ? 'Partially authorized' : 'Authorized'} budget of ${formatINR(amt)} for "${selectedRequest.campaignName}".`);
    setTimeout(() => setToastMessage(null), 4000);
    setApproveModalOpen(false);
  };

  const handleOpenReject = (b: MarketingBudgetRequest) => {
    setSelectedRequest(b);
    setRejectReason('');
    setRejectModalOpen(true);
  };

  const handleOpenChanges = (b: MarketingBudgetRequest) => {
    setSelectedRequest(b);
    setChangesRequest('');
    setChangesModalOpen(true);
  };

  const handleConfirmChanges = () => {
    if (!selectedRequest || !changesRequest.trim()) return;

    const isShared = String(selectedRequest.id ?? '').startsWith('MBR-BRIDGE-');
    if (isShared) {
      decideCampaignBudgetRequest(selectedRequest.id, 'changes_requested', {
        notes: changesRequest.trim(),
        reviewerUserId: currentUser?.id,
        reviewerUserName: currentUser?.name,
      });
    } else {
      requestBudgetChanges(selectedRequest.id, changesRequest.trim());
    }
    setToastMessage(`Changes requested for "${selectedRequest.campaignName}". Marketing has been notified.`);
    setTimeout(() => setToastMessage(null), 4000);
    setChangesModalOpen(false);
  };

  const handleConfirmReject = () => {
    if (!selectedRequest || !rejectReason.trim()) return;

    const isShared = String(selectedRequest.id ?? '').startsWith('MBR-BRIDGE-');
    if (isShared) {
      decideCampaignBudgetRequest(selectedRequest.id, 'reject', {
        notes: rejectReason.trim(),
        reviewerUserId: currentUser?.id,
        reviewerUserName: currentUser?.name,
      });
    } else {
      rejectBudgetRequest(selectedRequest.id, rejectReason);
    }
    setToastMessage(`Campaign proposal "${selectedRequest.campaignName}" rejected.`);
    setTimeout(() => setToastMessage(null), 4000);
    setRejectModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {toastMessage && (
        <div className="p-3.5 bg-emerald-50/90 backdrop-blur-md border border-emerald-200 text-emerald-900 text-xs rounded-2xl flex items-center justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold">{toastMessage}</span>
          </div>
          <Badge variant="success" size="sm">Updated</Badge>
        </div>
      )}

      {/* ─── HEADER & TAB SWITCHER ─── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 p-4 rounded-3xl backdrop-blur-xl bg-white/70 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-700/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Corporate Budgets &amp; Marketing Campaign Allocation
            </h1>
            <Badge variant="neutral" size="sm" className="font-mono text-[10px]">
              Q3 FY 2026-27
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Departmental spending controls (Allocated vs Committed vs Spent) with 80%/100% threshold over-budget hard stops.
          </p>
        </div>

        <div className="flex items-center p-1 bg-slate-100/80 rounded-2xl border border-slate-200 text-xs shrink-0">
          <button
            type="button"
            onClick={() => switchTab('department_budgets')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              activeTab === 'department_budgets' ? 'bg-white text-indigo-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Department Budgets Matrix ({departmentBudgets.length})
          </button>
          <button
            type="button"
            onClick={() => switchTab('campaign_requests')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
              activeTab === 'campaign_requests' ? 'bg-white text-indigo-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Campaign Requests ({budgetRequests.length})
          </button>
        </div>
      </div>

      {/* ─── OVERALL BUDGET CARDS ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="backdrop-blur-md bg-white/80 p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Allocated Budget</span>
          <div className="text-xl font-bold text-slate-900 font-mono mt-0.5">
            {formatINR(metrics.totalAllocated)}
          </div>
          <span className="text-[10px] text-slate-400">Board approved fiscal cap</span>
        </div>

        <div className="backdrop-blur-md bg-indigo-50/60 p-3.5 rounded-2xl border border-indigo-200/80 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-indigo-800 block">Committed Funds (POs/Claims)</span>
          <div className="text-xl font-bold text-indigo-950 font-mono mt-0.5">
            {formatINR(metrics.totalCommitted)}
          </div>
          <span className="text-[10px] text-indigo-600">Pending disbursement</span>
        </div>

        <div className="backdrop-blur-md bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-200/80 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-emerald-800 block">Total Spent to Date</span>
          <div className="text-xl font-bold text-emerald-950 font-mono mt-0.5">
            {formatINR(metrics.totalSpent)}
          </div>
          <span className="text-[10px] text-emerald-700">Actual financial outflows</span>
        </div>

        <div className="backdrop-blur-md bg-purple-50/60 p-3.5 rounded-2xl border border-purple-200/80 shadow-xs">
          <span className="text-[10px] font-bold uppercase text-purple-800 block">Pending Campaign Proposals</span>
          <div className="text-xl font-bold text-purple-950 font-mono mt-0.5">
            {metrics.pendingCampaignsCount} Proposals
          </div>
          <span className="text-[10px] text-purple-700">Awaiting Finance authorization</span>
        </div>
      </div>

      {/* ─── DEPARTMENT BUDGETS MATRIX TAB ─── */}
      {activeTab === 'department_budgets' && (
        <Card className="backdrop-blur-md bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4 p-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Active Department Spending &amp; Threshold Tracking</h3>
              <p className="text-xs text-slate-500">
                Visual progress: Green &lt; 80% • Yellow 80-100% • Red &gt; 100% (Hard block on purchase orders).
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Safe
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block ml-2" /> Alert
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block ml-2" /> Breached
            </div>
          </div>

          {!budgetRequests.length ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No allocation ledger: no Marketing campaign budget requests have been recorded yet.
            </div>
          ) : null}
          <div className="divide-y divide-slate-100">
            {departmentBudgets.map((db) => {
              const pct = db.utilizationPercent;
              const isOver = pct > 100;
              const isWarning = pct >= 80 && pct <= 100;

              return (
                <div key={db.department} className="py-4 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <div>
                      <span className="font-bold text-slate-900 text-sm">{db.department}</span>
                      <span className="text-[11px] text-slate-400 block">{db.category}</span>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-mono">
                      <div>
                        <span className="text-[9px] uppercase text-slate-400 block">Allocated</span>
                        <span className="font-bold text-slate-900">{formatINR(db.allocated)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase text-indigo-700 block">Committed</span>
                        <span className="font-bold text-indigo-900">{formatINR(db.committed)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase text-emerald-700 block">Spent</span>
                        <span className="font-bold text-emerald-900">{formatINR(db.spent)}</span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase text-slate-400 block">Remaining</span>
                        <span className={`font-bold ${db.remaining < 0 ? 'text-rose-600' : 'text-slate-700'}`}>
                          {formatINR(db.remaining)}
                        </span>
                      </div>
                      <Badge
                        size="sm"
                        variant={isOver ? 'danger' : isWarning ? 'warning' : 'success'}
                      >
                        {pct}%
                      </Badge>
                    </div>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOver
                          ? 'bg-rose-500'
                          : isWarning
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>

                  {isOver && (
                    <div className="p-2 bg-rose-50 rounded-xl border border-rose-200 text-[11px] text-rose-800 flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>
                        <strong>Over-Budget Warning:</strong> Spending has exceeded the board allocation by {formatINR(Math.abs(db.remaining))}. Purchase order approvals are locked until a budget expansion is submitted.
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* ─── MARKETING CAMPAIGN REQUESTS TAB ─── */}
      {activeTab === 'campaign_requests' && (
        <>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 backdrop-blur-md bg-white/80 p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex-1 max-w-sm">
              <SearchInput
                value={searchTerm}
                onChange={(val) => setSearchTerm(val)}
                placeholder="Search campaign name, requester, objective..."
                className="text-xs"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-slate-700 font-medium focus:outline-none cursor-pointer"
            >
              <option value="all">All Campaign Proposals</option>
              <option value="pending">Pending Approval</option>
              <option value="approved">Fully Approved</option>
              <option value="partially_approved">Partially Approved</option>
              <option value="rejected">Rejected</option>
              <option value="changes_requested">Changes Requested</option>
            </select>
          </div>

          <Card className="backdrop-blur-md bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[10px] bg-slate-50/70 dark:text-slate-300 dark:bg-slate-800/50 dark:border-slate-800">
                    <th className="py-3 px-4 text-slate-600 dark:text-slate-300">Campaign Name</th>
                    <th className="py-3 px-4 text-slate-600 dark:text-slate-300">Requesting User &amp; Dept</th>
                    <th className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">Requested</th>
                    <th className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">Approved</th>
                    <th className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">Spent to Date</th>
                    <th className="py-3 px-4 text-center text-slate-600 dark:text-slate-300">Status</th>
                    <th className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                  {filteredRequests.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                        {b.campaignName}
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal block font-sans truncate max-w-xs">
                          {b.objective}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-800 block">{b.requestingUserName}</span>
                        <span className="text-[10px] text-slate-400 block">{b.department}</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        {formatINR(b.requestedAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700">
                        {b.approvedAmount ? formatINR(b.approvedAmount) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        {b.spentAmount ? formatINR(b.spentAmount) : '₹0.00'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge
                          size="sm"
                          variant={
                            b.status === 'approved'
                              ? 'success'
                              : b.status === 'partially_approved'
                              ? 'primary'
                              : b.status === 'rejected'
                              ? 'danger'
                              : b.status === 'changes_requested'
                              ? 'warning'
                              : 'warning'
                          }
                        >
                          {b.status.replace(/_/g, ' ').toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setSelectedRequest(b)}
                            className="h-7 text-xs px-2"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            View
                          </Button>
                          {b.status === 'pending' && isAuthorizedApprover && (
                            <>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => handleOpenApprove(b)}
                                className="h-7 text-xs px-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenChanges(b)}
                                className="h-7 text-xs px-2 text-amber-800 border-amber-300"
                              >
                                Changes
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenReject(b)}
                                className="h-7 text-xs px-2 text-rose-700 border-rose-200"
                              >
                                Reject
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* ─── APPROVE MODAL ─── */}
      {approveModalOpen && selectedRequest && (
        <Modal
          isOpen={approveModalOpen}
          onClose={() => setApproveModalOpen(false)}
          title={`Approve Campaign Budget: ${selectedRequest.campaignName}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs text-slate-800">
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">Requested Amount:</span>
                <span className="font-mono font-bold text-slate-900">{formatINR(selectedRequest.requestedAmount)}</span>
              </div>
              <div className="flex justify-between mt-1">
                <span className="text-slate-500">Requester:</span>
                <span className="font-bold text-slate-900">{selectedRequest.requestingUserName}</span>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Authorized Amount (₹)</label>
              <input
                type="number"
                value={approvedAmount}
                onChange={(e) => setApprovedAmount(e.target.value)}
                className="w-full text-xs p-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none"
              />
              <p className="text-[10px] text-slate-400">
                If lower than requested, the system will record a Partial Approval.
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Finance Review Notes</label>
              <textarea
                value={approvalNotes}
                onChange={(e) => setApprovalNotes(e.target.value)}
                rows={2}
                className="w-full text-xs p-2 rounded-xl border border-slate-200 text-slate-800 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setApproveModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmApprove}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Check className="w-4 h-4 mr-1" />
                Confirm Authorization
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ─── REJECT MODAL ─── */}
      {rejectModalOpen && selectedRequest && (
        <Modal
          isOpen={rejectModalOpen}
          onClose={() => setRejectModalOpen(false)}
          title={`Reject Campaign Budget: ${selectedRequest.campaignName}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs text-slate-800">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">Reason for Rejection</label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                className="w-full text-xs p-2 rounded-xl border border-slate-200 focus:outline-none"
                placeholder="State budget ceiling constraint or non-aligned ROI rationale..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setRejectModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmReject}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ─── REQUEST CHANGES MODAL ─── */}
      {changesModalOpen && selectedRequest && (
        <Modal
          isOpen={changesModalOpen}
          onClose={() => setChangesModalOpen(false)}
          title={`Request Changes: ${selectedRequest.campaignName}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs text-slate-800">
            <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-[11px] text-amber-900">
              The request stays open for the Marketing Manager, who can update the campaign
              and resubmit. The original request ID ({selectedRequest.id}) and full review
              history are preserved.
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700 block">What must change?</label>
              <textarea
                value={changesRequest}
                onChange={(e) => setChangesRequest(e.target.value)}
                rows={3}
                className="w-full text-xs p-2 rounded-xl border border-slate-200 focus:outline-none"
                placeholder="e.g. Break down the ₹1.2 L social spend, or attach the media plan before approval..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setChangesModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmChanges}
                className="bg-amber-600 hover:bg-amber-700 text-white"
              >
                Send Changes Request
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ─── VIEW DETAIL MODAL ─── */}
      {selectedRequest && !approveModalOpen && !rejectModalOpen && (
        <Modal
          isOpen={!!selectedRequest}
          onClose={() => setSelectedRequest(null)}
          title={`Campaign Proposal: ${selectedRequest.campaignName}`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs text-slate-800">
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-bold text-slate-900 text-sm">{selectedRequest.campaignName}</span>
                <Badge
                  variant={
                    selectedRequest.status === 'approved'
                      ? 'success'
                      : selectedRequest.status === 'rejected'
                      ? 'danger'
                      : selectedRequest.status === 'changes_requested'
                      ? 'warning'
                      : 'warning'
                  }
                  size="sm"
                >
                  {selectedRequest.status.replace(/_/g, ' ').toUpperCase()}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500">Department: {selectedRequest.department} · Requested by {selectedRequest.requestingUserName}</p>
              <p className="text-[11px] text-slate-500">
                Request ID: <span className="font-mono font-bold">{selectedRequest.id}</span>
                {selectedRequest.createdAt ? ` · Submitted ${new Date(selectedRequest.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                {selectedRequest.marketingPlanId ? ` · Plan ${selectedRequest.marketingPlanId}` : ''}
              </p>
            </div>

            <div className="space-y-1.5 p-3 bg-slate-50 rounded-2xl border border-slate-200">
              <div className="flex justify-between">
                <span className="text-slate-500">Requested Amount:</span>
                <span className="font-mono font-bold text-slate-900">{formatINR(selectedRequest.requestedAmount)}</span>
              </div>
              {selectedRequest.approvedAmount && (
                <div className="flex justify-between text-emerald-800 font-bold">
                  <span>Approved Budget:</span>
                  <span className="font-mono">{formatINR(selectedRequest.approvedAmount)}</span>
                </div>
              )}
              {selectedRequest.spentAmount && (
                <div className="flex justify-between text-slate-600">
                  <span>Spent to Date:</span>
                  <span className="font-mono">{formatINR(selectedRequest.spentAmount)}</span>
                </div>
              )}
            </div>

            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-500 uppercase text-[9px] block">Proposed Expense Breakdown</span>
              {selectedRequest.proposedExpensesBreakdown?.length ? (
                <ul className="mt-1 space-y-0.5">
                  {selectedRequest.proposedExpensesBreakdown.map((item, index) => (
                    <li key={index} className="flex justify-between text-slate-800 text-[11px]">
                      <span>{item.item}</span>
                      <span className="font-mono">{formatINR(item.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-slate-500 mt-0.5 text-[11px]">No itemised breakdown was submitted.</p>
              )}
            </div>

            {selectedRequest.reviewNotes ? (
              <div className="p-2.5 bg-indigo-50/60 rounded-xl border border-indigo-200">
                <span className="font-bold text-indigo-800 uppercase text-[9px] block">
                  Finance Review {selectedRequest.reviewedAt ? `· ${new Date(selectedRequest.reviewedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                  {selectedRequest.reviewedByUserName ? ` · ${selectedRequest.reviewedByUserName}` : ''}
                </span>
                <p className="text-slate-800 mt-0.5 text-[11px] italic">{selectedRequest.reviewNotes}</p>
              </div>
            ) : null}

            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-500 uppercase text-[9px] block">Objective &amp; Expected Outcomes</span>
              <p className="text-slate-800 mt-0.5">{selectedRequest.objective}</p>
              {selectedRequest.expectedOutcomes && (
                <p className="text-slate-600 text-[11px] mt-1 italic">{selectedRequest.expectedOutcomes}</p>
              )}
            </div>

            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <span className="font-bold text-slate-500 uppercase text-[9px] block">Campaign Details</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-500 block text-[10px]">Campaign duration</span>
                  <strong className="text-slate-900">{selectedRequest.campaignDuration || 'Not captured'}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Expected audience</span>
                  <strong className="text-slate-900">{selectedRequest.targetAudience || 'Not captured'}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Expected sales</span>
                  <strong className="text-slate-900">{selectedRequest.expectedSales ? formatINR(selectedRequest.expectedSales) : '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">Expected return</span>
                  <strong className="text-slate-900">{selectedRequest.expectedReturn ? formatINR(selectedRequest.expectedReturn) : '—'}</strong>
                </div>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Products / services</span>
                <strong className="text-slate-900">{selectedRequest.products?.length ? selectedRequest.products.join(', ') : 'Not captured'}</strong>
              </div>
              {selectedRequest.submittedAt && (
                <div>
                  <span className="text-slate-500 block text-[10px]">Submission date</span>
                  <strong className="text-slate-900">{new Date(selectedRequest.submittedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</strong>
                </div>
              )}
              {selectedRequest.supportingDocuments?.length ? (
                <div>
                  <span className="text-slate-500 block text-[10px]">Supporting documents</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {selectedRequest.supportingDocuments.map((document) => (
                      <span key={document} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">{document}</span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <Button variant="outline" size="sm" onClick={() => setSelectedRequest(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
