// ============================================================
// TAB 1 — ORDERS AWAITING FULFILMENT
// ============================================================

import { useState, useEffect, useMemo } from 'react';
import { Search } from 'lucide-react';
import { format } from 'date-fns';
import * as sfService from '../services/salesFulfilmentService';
import type { SalesOrder } from '../types';
import { Pagination } from '../../../../components/ui/Pagination';

interface OrdersAwaitingFulfilmentTabProps {
  warehouseId: string;
  isLoading: boolean;
  initialFilter?: string;
}

export function OrdersAwaitingFulfilmentTab({ warehouseId, isLoading, initialFilter }: OrdersAwaitingFulfilmentTabProps) {
  const [orders, setOrders] = useState<SalesOrder[]>([]);
  const [search, setSearch] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const [selectedOrder, setSelectedOrder] = useState<SalesOrder | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    async function load() {
      setIsFetching(true);
      try {
        const data = await sfService.fetchAuthorizedOrders(warehouseId);
        setOrders(data);
      } finally {
        setIsFetching(false);
      }
    }
    load();
  }, [warehouseId]);

  const filtered = orders.filter(o => {
    const q = search.toLowerCase();
    const matchSearch = !q || o.orderNumber.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q);
    const matchFilter = !initialFilter || (initialFilter === 'partial' && o.fulfilmentStatus === 'Partially Fulfilled');
    return matchSearch && matchFilter;
  });

  const paginated = useMemo(() => {
    return filtered.slice((page - 1) * pageSize, page * pageSize);
  }, [filtered, page, pageSize]);

  if (isLoading || isFetching) return <div className="skeleton-container">{[...Array(5)].map((_, i) => <div key={i} className="skeleton" style={{ height: '48px', marginBottom: '8px' }} />)}</div>;

  return (
    <div>
      {feedbackMsg && (
        <div style={{ padding: '12px 16px', background: 'rgba(22,163,74,0.1)', border: '1px solid rgba(22,163,74,0.25)', borderRadius: '12px', color: '#166534', fontSize: '13px', fontWeight: 600, marginBottom: '16px' }}>
          ✓ {feedbackMsg}
        </div>
      )}

      {selectedOrder && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 200, display: 'flex',
            background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          }}
          onClick={() => setSelectedOrder(null)}
        >
          <div
            style={{
              marginLeft: 'auto', width: '100%', maxWidth: '640px',
              background: 'var(--clr-bg-surface, #ffffff)', height: '100%', overflowY: 'auto',
              borderLeft: '1px solid var(--clr-border, #e2e8f0)', padding: '28px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
              <div>
                <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--clr-text-primary)' }}>
                  {selectedOrder.orderNumber}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--clr-text-muted)' }}>
                  Customer: {selectedOrder.customerName}
                </div>
              </div>
              <button className="btn-icon" onClick={() => setSelectedOrder(null)}>✕</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
              <div style={{ background: 'var(--clr-bg-card, #f8fafc)', padding: '10px 14px', borderRadius: '10px' }}>
                <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>Required Dispatch</div>
                <div style={{ fontSize: '13px', fontWeight: 600 }}>{format(new Date(selectedOrder.requiredDispatchDate), 'dd MMM yyyy')}</div>
              </div>
              <div style={{ background: 'var(--clr-bg-card, #f8fafc)', padding: '10px 14px', borderRadius: '10px' }}>
                <div style={{ fontSize: '10px', color: 'var(--clr-text-muted)', textTransform: 'uppercase' }}>Priority</div>
                <div style={{ fontSize: '13px', fontWeight: 600 }}>{selectedOrder.priority}</div>
              </div>
            </div>

            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--clr-text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
              Order Items ({selectedOrder.lines.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '24px' }}>
              {selectedOrder.lines.map((l) => (
                <div key={l.id} style={{ background: 'var(--clr-bg-card, #f8fafc)', padding: '12px', borderRadius: '8px', border: '1px solid var(--clr-border, #e2e8f0)' }}>
                  <div style={{ fontWeight: 600, fontSize: '13px' }}>{l.productName}</div>
                  <div style={{ fontSize: '11px', color: 'var(--clr-text-muted)' }}>SKU: {l.sku}</div>
                  <div style={{ display: 'flex', gap: '16px', marginTop: '6px', fontSize: '12px' }}>
                    <span>Ordered: <strong>{l.orderedQty} {l.uom}</strong></span>
                    <span>Fulfilled: <strong>{l.fulfilledQty} {l.uom}</strong></span>
                    <span>Outstanding: <strong style={{ color: 'var(--clr-warning, #d97706)' }}>{l.outstandingQty} {l.uom}</strong></span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                className="btn btn-primary"
                disabled={isProcessing}
                onClick={async () => {
                  setIsProcessing(true);
                  try {
                    await sfService.createPickList(selectedOrder.id);
                    setFeedbackMsg(`Pick list created for ${selectedOrder.orderNumber}! Moved to Picking queue.`);
                    setSelectedOrder(null);
                    const updated = await sfService.fetchAuthorizedOrders(warehouseId);
                    setOrders(updated);
                    setTimeout(() => setFeedbackMsg(''), 5000);
                  } finally {
                    setIsProcessing(false);
                  }
                }}
              >
                {isProcessing ? 'Generating...' : 'Generate Pick List & Start Picking'}
              </button>
              <button className="btn btn-ghost" onClick={() => setSelectedOrder(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--clr-text-muted)' }} />
          <input className="form-input" placeholder="Search orders, customers..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} style={{ paddingLeft: '30px', width: '100%' }} />
        </div>
      </div>

      <div className="erp-table-wrapper">
        <table className="erp-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Customer</th>
              <th>Date</th>
              <th>Items</th>
              <th>Outstanding</th>
              <th>Priority</th>
              <th>Status</th>
              <th>Dispatch Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paginated.map(o => (
              <tr key={o.id}>
                <td style={{ fontFamily: 'monospace', fontSize: '11px' }}>{o.orderNumber}</td>
                <td style={{ fontSize: '12px' }}>{o.customerName}</td>
                <td style={{ fontSize: '11px' }}>{format(new Date(o.orderDate), 'dd MMM')}</td>
                <td style={{ fontSize: '11px' }}>{o.totalItems}</td>
                <td style={{ fontWeight: 600 }}>
                  {o.lines.reduce((acc, l) => acc + l.outstandingQty, 0)}
                </td>
                <td style={{ fontSize: '11px', fontWeight: 600 }}>{o.priority}</td>
                <td>
                  <span className={`status-badge ${o.fulfilmentStatus === 'Fulfilled' ? 'badge-green' : 'badge-blue'}`}>
                    {o.fulfilmentStatus}
                  </span>
                </td>
                <td style={{ fontSize: '11px' }}>{format(new Date(o.requiredDispatchDate), 'dd MMM')}</td>
                <td>
                  <button className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: '11px' }} onClick={() => setSelectedOrder(o)}>
                    Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length > pageSize && (
        <div style={{ marginTop: '16px' }}>
          <Pagination
            currentPage={page}
            totalPages={Math.ceil(filtered.length / pageSize)}
            totalItems={filtered.length}
            itemsPerPage={pageSize}
            onPageChange={setPage}
            onItemsPerPageChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      )}
    </div>
  );
}
