import React, { useState, useMemo } from 'react';
import { useErpStore } from '../../store/useErpStore';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/Input';
import {
  ClipboardList,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  MapPin,
  PackageCheck,
  ShieldAlert,
  RotateCcw,
  Boxes,
  FileCheck,
} from 'lucide-react';
import type { StoreKeeperTask, StoreTaskType, StoreTaskStatus } from '../../types';

export const StoreManagerTasks: React.FC = () => {
  const {
    storeTasks,
    regions,
    currentUser,
    completeStoreKeeperTask,
  } = useErpStore();

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Complete Task Modal
  const [completingTask, setCompletingTask] = useState<StoreKeeperTask | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');

  const storeRegionId = currentUser?.assignedRegionId || 'all';
  const [selectedRegionId, setSelectedRegionId] = useState<string>(storeRegionId);

  const getRegionName = (regId?: string) => {
    if (!regId || regId === 'all') return 'National (All Regions)';
    return regions.find((r) => r.id === regId)?.name || regId;
  };

  const filteredTasks = useMemo(() => {
    return (storeTasks || []).filter((task) => {
      const matchesRegion =
        selectedRegionId === 'all' || !task.regionId || task.regionId === selectedRegionId;
      const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
      const matchesType = typeFilter === 'all' || task.taskType === typeFilter;
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        task.taskNumber.toLowerCase().includes(q) ||
        task.title.toLowerCase().includes(q) ||
        (task.productName && task.productName.toLowerCase().includes(q)) ||
        (task.batchNumber && task.batchNumber.toLowerCase().includes(q)) ||
        (task.sourceEntityId && task.sourceEntityId.toLowerCase().includes(q));

      return matchesRegion && matchesStatus && matchesType && matchesSearch;
    });
  }, [storeTasks, selectedRegionId, statusFilter, typeFilter, searchTerm]);

  const pendingCount = useMemo(() => {
    return (storeTasks || []).filter(
      (t) =>
        (selectedRegionId === 'all' || !t.regionId || t.regionId === selectedRegionId) &&
        t.status === 'pending'
    ).length;
  }, [storeTasks, selectedRegionId]);

  const completedCount = useMemo(() => {
    return (storeTasks || []).filter(
      (t) =>
        (selectedRegionId === 'all' || !t.regionId || t.regionId === selectedRegionId) &&
        t.status === 'completed'
    ).length;
  }, [storeTasks, selectedRegionId]);

  const handleOpenComplete = (task: StoreKeeperTask) => {
    setCompletingTask(task);
    setCompletionNotes(
      task.taskType === 'customer_replacement_dispatch'
        ? 'Replacement units inspected, packed in protective secondary carton, and dispatched via priority courier. Outward delivery challan attached.'
        : `Completed by Store Keeper ${currentUser?.name}: Movement and physical verification executed.`
    );
  };

  const handleConfirmComplete = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingTask) return;

    const res = completeStoreKeeperTask(completingTask.id, completionNotes);
    if (res.success) {
      setActionSuccessMessage(res.message);
      setTimeout(() => setActionSuccessMessage(null), 4000);
      setCompletingTask(null);
    } else {
      alert(res.message);
    }
  };

  const getTypeBadge = (type: StoreTaskType) => {
    switch (type) {
      case 'quarantine_movement':
        return <Badge variant="warning" size="sm">Quarantine Movement</Badge>;
      case 'return_to_vendor_gate_pass':
        return <Badge variant="danger" size="sm">RTV Gate Pass</Badge>;
      case 'scrap_record':
        return <Badge variant="danger" size="sm">Scrap Record</Badge>;
      case 'restock_after_inspection':
        return <Badge variant="success" size="sm">Restock Inspection</Badge>;
      case 'customer_replacement_dispatch':
        return <Badge variant="warning" size="sm">Customer Replacement</Badge>;
      case 'dispatch_prep':
        return <Badge variant="info" size="sm">Dispatch Prep</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{type}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {actionSuccessMessage && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl flex items-center justify-between animate-fadeIn text-emerald-900 shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-semibold text-xs">{actionSuccessMessage}</span>
          </div>
          <button
            onClick={() => setActionSuccessMessage(null)}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
              Store Tasks &amp; Admin Rulings
            </span>
            <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
              Regional Store: <span className="font-bold text-slate-800">{getRegionName(selectedRegionId)}</span>
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Store Keeper Action Desk
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Execute quarantine movements, return-to-vendor gate passes, scrap disposals, and restock tasks ordered by Admin.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          {(currentUser?.role === 'admin' || currentUser?.assignedRegionId === 'all') && (
            <select
              value={selectedRegionId}
              onChange={(e) => setSelectedRegionId(e.target.value)}
              className="glass-input rounded-xl px-3 py-1.5 text-xs text-slate-800 bg-white font-medium cursor-pointer"
            >
              <option value="all">National (All Regions)</option>
              {regions.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {reg.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pending Store Tasks
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-amber-900">
            {pendingCount} Tasks
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Awaiting physical dock execution</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Completed Tasks
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-emerald-900">
            {completedCount} Executed
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Confirmed with stock movements &amp; audit log</p>
        </Card>

        <Card className="p-4 border-l-4 border-l-indigo-600">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Recorded Tasks
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
              <ClipboardList className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-xl font-bold font-mono text-slate-900">
            {(storeTasks || []).length} Total
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Full operational ruling ledger</p>
        </Card>
      </div>

      {/* Filters & Search */}
      <Card className="p-3">
        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="w-full md:w-84">
            <SearchInput
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search by task #, product, lot, or GRN..."
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="glass-input rounded-xl px-3 py-1.5 text-xs text-slate-800 bg-white cursor-pointer font-medium"
            >
              <option value="all">All Task Statuses</option>
              <option value="pending">Pending Execution</option>
              <option value="completed">Completed</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="glass-input rounded-xl px-3 py-1.5 text-xs text-slate-800 bg-white cursor-pointer font-medium"
            >
              <option value="all">All Task Types</option>
              <option value="quarantine_movement">Quarantine Movements</option>
              <option value="return_to_vendor_gate_pass">Return to Vendor Gate Pass</option>
              <option value="scrap_record">Scrap Disposal</option>
              <option value="restock_after_inspection">Restock After Inspection</option>
              <option value="customer_replacement_dispatch">Customer Replacement Dispatches</option>
              <option value="dispatch_prep">Dispatch Preparation</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Task List */}
      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Store Tasks &amp; Disposition Orders</h2>
            <p className="text-[11px] text-slate-500">
              Execute Admin damage rulings: quarantine isolation, supplier return gate passes, or stock restocks.
            </p>
          </div>
          <span className="text-xs text-slate-400 font-medium">{filteredTasks.length} Tasks Found</span>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredTasks.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <ClipboardList className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <span className="font-semibold text-xs">No store keeper tasks found matching the filters.</span>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const isPending = task.status === 'pending';

              return (
                <div key={task.id} className="p-5 space-y-3 hover:bg-slate-50/50 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-sm text-indigo-700">{task.taskNumber}</span>
                      {getTypeBadge(task.taskType)}
                      <Badge variant={isPending ? 'warning' : 'success'} size="sm">
                        {isPending ? 'Pending Action' : 'Completed'}
                      </Badge>
                      <span className="text-xs font-semibold text-slate-800">{task.title}</span>
                    </div>
                    <span className="text-xs text-slate-400 font-mono">
                      Ref: {task.sourceEntityId || 'N/A'} â€¢ {new Date(task.createdAt).toLocaleDateString('en-IN')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Item &amp; Quantity
                      </span>
                      <span className="text-xs font-bold text-slate-800">
                        {task.productName || 'Assigned Product'}
                      </span>
                      <div className="text-[11px] text-slate-600 font-mono">
                        Count: <strong>{task.quantity} {task.unit || 'Units'}</strong> â€¢ Lot: {task.batchNumber || 'N/A'}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Movement Path
                      </span>
                      <div className="text-xs text-slate-700 flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-slate-600">{task.sourceLocation || 'Dock'}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span className="font-mono font-bold text-indigo-700">{task.targetLocation || 'Storage'}</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200">
                      <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider block">
                        Admin Disposition Instruction
                      </span>
                      <p className="text-[11px] text-indigo-950 font-medium italic">
                        "{task.dispositionInstructions || task.description || 'Follow standard operating procedure.'}"
                      </p>
                    </div>
                  </div>

                  {isPending ? (
                    <div className="flex items-center justify-end pt-1">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleOpenComplete(task)}
                        className="text-xs py-1 px-3 flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileCheck className="w-3.5 h-3.5" />
                        <span>Execute &amp; Confirm Task</span>
                      </Button>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200 text-[11px] text-emerald-900 flex items-center justify-between">
                      <span>
                        âœ“ Completed on {task.completedAt ? new Date(task.completedAt).toLocaleDateString('en-IN') : 'N/A'}: {task.completionNotes}
                      </span>
                      <span className="font-mono text-[10px] text-emerald-700 font-bold">Status: Completed</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </Card>

      {/* Complete Task Modal */}
      {completingTask && (
        <Modal
          isOpen={true}
          onClose={() => setCompletingTask(null)}
          title={`Confirm Completion: ${completingTask.taskNumber}`}
        >
          <form onSubmit={handleConfirmComplete} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <span className="text-xs font-bold text-slate-800">{completingTask.title}</span>
              <p className="text-[11px] text-slate-500">
                Quantity: <strong>{completingTask.quantity} {completingTask.unit}</strong> | Target: <strong>{completingTask.targetLocation}</strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Store Keeper Execution Notes &amp; Verification
              </label>
              <textarea
                value={completionNotes}
                onChange={(e) => setCompletionNotes(e.target.value)}
                rows={3}
                className="glass-input w-full rounded-xl p-3 text-xs text-slate-800 bg-white"
                placeholder="Confirm physical movement, gate pass handover, or quarantine seal placement..."
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCompletingTask(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Confirm Execution
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
