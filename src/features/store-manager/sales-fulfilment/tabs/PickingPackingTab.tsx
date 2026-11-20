// ============================================================
// TAB 2 — PICKING & PACKING
// ============================================================

import { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { format } from 'date-fns';
import * as sfService from '../services/salesFulfilmentService';
import type { PickList } from '../types';

interface PickingPackingTabProps {
  warehouseId: string;
  isLoading: boolean;
}

export function PickingPackingTab({ warehouseId, isLoading }: PickingPackingTabProps) {
  const [pickLists, setPickLists] = useState<PickList[]>([]);
  const [search, setSearch] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [activePickList, setActivePickList] = useState<PickList | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  useEffect(() => {
    async function load() {
      setIsFetching(true);
      try {
        const data = await sfService.fetchPickLists(warehouseId);
        setPickLists(data);
      } finally {
        setIsFetching(false);
      }
    }
    load();
  }, [warehouseId]);

  const filtered = pickLists.filter(p => {
    const q = search.toLowerCase();
    return !q || p.pickListNumber.toLowerCase().includes(q) || p.orderNumber.toLowerCase().includes(q);
  });

  if (isLoading || isFetching) return <div className="skeleton-container">{[...Array(5)].map((_, i) => <div key={i} className="skeleton" style={{ height: '48px', marginBottom: '8px' }} />)}</div>;

  return (
    <div>
      {feedbackMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.25)', borderRadius: '12px', color: '#166534', fontSize: '13px', fontWeight: 600, marginBottom: '16px' }}>
          ✓ {feedbackMsg}
        </div>
      )}

      {activePickList && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 200, display: 'flex',
            background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          }}
          onClick={() => setActivePickList(null)}
        >
          <div
            style={{
              marginLeft: 'auto', width: '100%', maxWidth: '600px',
              background: 'var(--clr-bg-surface, #ffffff)', height: '100%', overflowY: 'auto',
              borderLeft: '1px solid var(--clr-border, #e2e8f0)', padding: '28px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
              <div>
                <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--clr-text-primary)' }}>
                  {activePickList.pickListNumber}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                  Order: {activePickList.orderNumber} · Picker: {activePickList.assignedPicker}
                </div>
              </div>
              <button className="btn-icon" onClick={() => setActivePickList(null)}>✕</button>
            </div>

            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
              Items to Pick from Warehouse Bins
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '24px' }}>
              {activePickList.lines.map((l) => (
                <div key={l.id} style={{ background: 'var(--clr-bg-card, #f8fafc)', padding: '12px', borderRadius: '8px', border: '1px solid var(--clr-border, #e2e8f0)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 600, fontSize: '13px' }}>SKU: {l.sku}</span>
                    <span style={{ fontSize: '11px', background: 'rgba(99,102,241,0.1)', color: '#4f46e5', padding: '2px 8px', borderRadius: '6px', fontWeight: 600 }}>Bin: {l.binLocation}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '16px', marginTop: '6px', fontSize: '12px' }}>
                    <span>Required: <strong>{l.requiredQty} {l.uom}</strong></span>
                    <span>Batch: <strong>{l.batchNumber || 'N/A'}</strong></span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setPickLists((prev) =>
                    prev.map((pl) => (pl.id === activePickList.id ? { ...pl, status: 'Picked' } : pl))
                  );
                  setFeedbackMsg(`Pick list ${activePickList.pickListNumber} completed and ready for packing!`);
                  setActivePickList(null);
                  setTimeout(() => setFeedbackMsg(''), 4000);
                }}
              >
                Complete Picking &amp; Verify
              </button>
              <button className="btn btn-ghost" onClick={() => setActivePickList(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--clr-text-muted)' }} />
          <input className="form-input" placeholder="Search pick lists..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: '30px', width: '100%' }} />
        </div>
      </div>

      <div className="erp-table-wrapper">
        <table className="erp-table">
          <thead>
            <tr>
              <th>Pick List #</th>
              <th>Order #</th>
              <th>Warehouse</th>
              <th>Lines</th>
              <th>Status</th>
              <th>Picker</th>
              <th>Created Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p.id}>
                <td style={{ fontFamily: 'monospace', fontSize: '11px' }}>{p.pickListNumber}</td>
                <td style={{ fontFamily: 'monospace', fontSize: '11px' }}>{p.orderNumber}</td>
                <td style={{ fontSize: '11px' }}>{p.warehouseId}</td>
                <td style={{ fontSize: '11px' }}>{p.lines.length}</td>
                <td>
                  <span className={`status-badge ${p.status === 'Picked' ? 'badge-green' : 'badge-blue'}`}>
                    {p.status}
                  </span>
                </td>
                <td style={{ fontSize: '11px' }}>{p.assignedPicker}</td>
                <td style={{ fontSize: '11px' }}>{format(new Date(p.createdAt), 'dd MMM')}</td>
                <td>
                  <button className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => setActivePickList(p)}>
                    Start Picking
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
