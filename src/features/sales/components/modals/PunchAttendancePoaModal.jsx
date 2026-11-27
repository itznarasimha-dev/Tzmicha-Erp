import { useState, useMemo } from 'react';
import Modal from '../common/Modal';
import FormField from '../common/FormField';
import { useSales } from '../../context/SalesContext';
import { useToast } from '../../context/ToastContext';
import {
  CalendarCheck,
  Clock,
  Target,
  Plus,
  Trash2,
  PhoneCall,
  Users,
  FileText,
  DollarSign,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';

export default function PunchAttendancePoaModal({ isOpen, onClose, onCheckInSuccess }) {
  const { checkInEmployee, userProfile } = useSales();
  const { showToast } = useToast();

  const [currentTimeStr] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  const [planSummary, setPlanSummary] = useState('');
  const [tasks, setTasks] = useState([
    {
      id: 'task-1',
      task: 'Client Meeting: Review machinery quotation & delivery timelines',
      targetMetric: '1 Visit',
      completed: false,
    },
    {
      id: 'task-2',
      task: 'Prospect Calls: Reach out to industrial accounts in Deccan region',
      targetMetric: '8 Calls',
      completed: false,
    },
  ]);
  const [newTaskInput, setNewTaskInput] = useState('');
  const [newMetricInput, setNewMetricInput] = useState('');

  // Daily Numerical Targets
  const [targetCalls, setTargetCalls] = useState('8');
  const [targetVisits, setTargetVisits] = useState('2');
  const [targetQuotations, setTargetQuotations] = useState('2');
  const [targetCollections, setTargetCollections] = useState('50000');
  const [fieldRemarks, setFieldRemarks] = useState('');

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddTask = (taskText, metricText) => {
    const textToAdd = (taskText || newTaskInput).trim();
    if (!textToAdd) return;

    const metricToAdd = (metricText || newMetricInput).trim();
    setTasks((prev) => [
      ...prev,
      {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        task: textToAdd,
        targetMetric: metricToAdd || undefined,
        completed: false,
      },
    ]);
    if (!taskText) {
      setNewTaskInput('');
      setNewMetricInput('');
    }
  };

  const handleRemoveTask = (taskId) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const validate = () => {
    const errs = {};
    if (!planSummary.trim() || planSummary.trim().length < 10) {
      errs.planSummary =
        'Plan of Action summary is required (minimum 10 characters detailing daily focus).';
    }
    if (tasks.length === 0) {
      errs.tasks = 'At least 1 action item or target activity is required for check-in.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) {
      showToast('Please provide a complete Plan of Action before checking in.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const poaPayload = {
        planOfAction: planSummary.trim(),
        planOfActionItems: tasks,
        targets: {
          calls: Number(targetCalls) || 0,
          visits: Number(targetVisits) || 0,
          quotations: Number(targetQuotations) || 0,
          collections: Number(targetCollections) || 0,
        },
        fieldRemarks: fieldRemarks.trim(),
      };

      checkInEmployee(userProfile.employeeId, fieldRemarks.trim() || planSummary.trim(), poaPayload);
      showToast('Shift checked in successfully with committed Plan of Action!', 'success');
      onCheckInSuccess?.();
      onClose();
    } catch (err) {
      showToast(err.message || 'Check-in failed', 'danger');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Sales Shift Check-In & Daily Plan of Action (POA)"
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Banner with Employee and Mandatory Rule Notice */}
        <div
          style={{
            background: 'linear-gradient(135deg, #eff6ff 0%, #e0e7ff 100%)',
            border: '1px solid #c7d2fe',
            borderRadius: '8px',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} color="#4338ca" />
              <strong style={{ color: '#1e1b4b', fontSize: '13px' }}>
                Sales Policy Compliance: Mandatory Check-In Plan of Action
              </strong>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#3730a3' }}>
              Sales personnel must commit today&apos;s field visits, calls, quotations, and target objectives upon punching in.
              This plan is automatically shared with your Sales Manager and Operations Admin.
            </p>
          </div>
          <div
            style={{
              textAlign: 'right',
              minWidth: '110px',
              borderLeft: '1px solid #c7d2fe',
              paddingLeft: '12px',
            }}
          >
            <div style={{ fontSize: '11px', color: '#6366f1', fontWeight: 600 }}>PUNCH TIME</div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#1e1b4b' }}>
              {currentTimeStr}
            </div>
          </div>
        </div>

        {/* 1. Daily Objectives & Plan of Action Summary */}
        <div className="form-group">
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 700,
              color: '#1e293b',
              marginBottom: '4px',
            }}
          >
            Daily Plan of Action Summary <span style={{ color: '#ef4444' }}>*</span>
          </label>
          <textarea
            className={`form-control ${errors.planSummary ? 'is-invalid' : ''}`}
            rows={3}
            value={planSummary}
            onChange={(e) => {
              setPlanSummary(e.target.value);
              if (errors.planSummary) setErrors((prev) => ({ ...prev, planSummary: null }));
            }}
            placeholder="e.g. Conduct client demonstrations at Peenya Industrial cluster, negotiate revised pricing for Q-2026-081, follow up on 8 leads from South zone, and collect pending payment."
            style={{
              fontSize: '13px',
              padding: '10px',
              borderRadius: '6px',
              border: errors.planSummary ? '1px solid #ef4444' : '1px solid #cbd5e1',
              width: '100%',
            }}
          />
          {errors.planSummary && (
            <div
              style={{
                color: '#ef4444',
                fontSize: '11px',
                marginTop: '4px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <AlertCircle size={12} />
              <span>{errors.planSummary}</span>
            </div>
          )}
        </div>

        {/* 2. Key Action Items / Planned Activities */}
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '6px',
            }}
          >
            <label
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#1e293b',
                margin: 0,
              }}
            >
              Action Items & Specific Tasks <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <span style={{ fontSize: '11px', color: '#64748b' }}>
              {tasks.length} item{tasks.length === 1 ? '' : 's'} committed
            </span>
          </div>

          {/* Quick task presets */}
          <div
            style={{
              display: 'flex',
              gap: '6px',
              flexWrap: 'wrap',
              marginBottom: '8px',
            }}
          >
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '11px', padding: '3px 8px' }}
              onClick={() => handleAddTask('Customer Visit: Machine Demo & Requirement Gathering', '1 Visit')}
            >
              + Client Visit
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '11px', padding: '3px 8px' }}
              onClick={() => handleAddTask('Prospect Follow-up: Call warm inbound leads', '5 Calls')}
            >
              + Calls Follow-up
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '11px', padding: '3px 8px' }}
              onClick={() => handleAddTask('Quotation Review: Submit formal commercial offer', '1 Quote')}
            >
              + Submit Quote
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '11px', padding: '3px 8px' }}
              onClick={() => handleAddTask('Payment Collection: Follow up on overdue invoice balance', '₹ Balance')}
            >
              + Payment Collection
            </button>
          </div>

          {/* Task List */}
          <div
            style={{
              border: errors.tasks ? '1px solid #ef4444' : '1px solid #e2e8f0',
              borderRadius: '6px',
              backgroundColor: '#f8fafc',
              padding: '8px',
              maxHeight: '170px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            {tasks.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '12px', color: '#94a3b8', fontSize: '12px' }}>
                No action items added yet. Click preset buttons above or add custom tasks below.
              </div>
            ) : (
              tasks.map((t, idx) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '5px',
                    padding: '6px 10px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: '#6366f1',
                        backgroundColor: '#eef2ff',
                        padding: '2px 6px',
                        borderRadius: '4px',
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <span style={{ fontSize: '12px', color: '#0f172a', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {t.task}
                    </span>
                  </div>
                  {t.targetMetric && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        color: '#059669',
                        backgroundColor: '#ecfdf5',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {t.targetMetric}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveTask(t.id)}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: '#94a3b8',
                      padding: '2px',
                    }}
                    title="Remove task"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
          {errors.tasks && (
            <div
              style={{
                color: '#ef4444',
                fontSize: '11px',
                marginTop: '4px',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <AlertCircle size={12} />
              <span>{errors.tasks}</span>
            </div>
          )}

          {/* Add custom task inputs */}
          <div
            style={{
              display: 'flex',
              gap: '6px',
              marginTop: '6px',
            }}
          >
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Add custom task or client commitment..."
              value={newTaskInput}
              onChange={(e) => setNewTaskInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTask();
                }
              }}
              style={{ fontSize: '12px', flex: 2 }}
            />
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Target (e.g. 2 Hrs / 1 Deal)"
              value={newMetricInput}
              onChange={(e) => setNewMetricInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTask();
                }
              }}
              style={{ fontSize: '12px', flex: 1 }}
            />
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleAddTask()}
              style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
            >
              <Plus size={14} />
              <span>Add</span>
            </button>
          </div>
        </div>

        {/* 3. Daily Numerical Targets Grid */}
        <div>
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 700,
              color: '#1e293b',
              marginBottom: '6px',
            }}
          >
            Daily Target Commitments
          </label>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: '8px',
            }}
          >
            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
                padding: '8px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: '#2563eb',
                  fontSize: '11px',
                  fontWeight: 600,
                  marginBottom: '4px',
                }}
              >
                <Users size={12} />
                <span>Visits</span>
              </div>
              <input
                type="number"
                min="0"
                className="form-control form-control-sm"
                value={targetVisits}
                onChange={(e) => setTargetVisits(e.target.value)}
                style={{ fontSize: '12px', fontWeight: 600 }}
              />
            </div>

            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
                padding: '8px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: '#7c3aed',
                  fontSize: '11px',
                  fontWeight: 600,
                  marginBottom: '4px',
                }}
              >
                <PhoneCall size={12} />
                <span>Calls</span>
              </div>
              <input
                type="number"
                min="0"
                className="form-control form-control-sm"
                value={targetCalls}
                onChange={(e) => setTargetCalls(e.target.value)}
                style={{ fontSize: '12px', fontWeight: 600 }}
              />
            </div>

            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
                padding: '8px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: '#0891b2',
                  fontSize: '11px',
                  fontWeight: 600,
                  marginBottom: '4px',
                }}
              >
                <FileText size={12} />
                <span>Quotes</span>
              </div>
              <input
                type="number"
                min="0"
                className="form-control form-control-sm"
                value={targetQuotations}
                onChange={(e) => setTargetQuotations(e.target.value)}
                style={{ fontSize: '12px', fontWeight: 600 }}
              />
            </div>

            <div
              style={{
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
                padding: '8px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: '#16a34a',
                  fontSize: '11px',
                  fontWeight: 600,
                  marginBottom: '4px',
                }}
              >
                <DollarSign size={12} />
                <span>Collection (₹)</span>
              </div>
              <input
                type="number"
                min="0"
                step="1000"
                className="form-control form-control-sm"
                value={targetCollections}
                onChange={(e) => setTargetCollections(e.target.value)}
                style={{ fontSize: '12px', fontWeight: 600 }}
              />
            </div>
          </div>
        </div>

        {/* 4. Field Remarks / Travel Notes */}
        <div className="form-group">
          <label
            style={{
              display: 'block',
              fontSize: '12px',
              fontWeight: 700,
              color: '#1e293b',
              marginBottom: '4px',
            }}
          >
            Field Location & Remarks (Optional)
          </label>
          <input
            type="text"
            className="form-control form-control-sm"
            placeholder="e.g. Field territory: Peenya 2nd Phase & Yeshwanthpur Industrial Suburb"
            value={fieldRemarks}
            onChange={(e) => setFieldRemarks(e.target.value)}
            style={{ fontSize: '12px' }}
          />
        </div>

        {/* Action Buttons */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
            paddingTop: '12px',
            borderTop: '1px solid #e2e8f0',
          }}
        >
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-icon-text"
            disabled={isSubmitting}
            style={{
              backgroundColor: '#16a34a',
              borderColor: '#16a34a',
              fontWeight: 600,
            }}
          >
            <CheckCircle2 size={16} />
            <span>Confirm Check-In & Submit Plan of Action</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
