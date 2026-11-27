// ============================================================
// SERVICE — SALES FULFILMENT & RETURNS
// ============================================================

import type {
  FulfilmentMetrics,
  SalesOrder,
  PickList,
  DispatchRecord,
  CustomerReturn,
  FulfilmentException,
} from '../types';
import { useErpStore } from '../../../../store/useErpStore';

export async function fetchFulfilmentMetrics(): Promise<FulfilmentMetrics> {
  const erpStore = useErpStore.getState();
  const orders = erpStore.salesOrders || [];
  const awaiting = orders.filter((o) => o.status === 'reserved' || o.status === 'stock_verified').length;
  const inPicking = orders.filter((o) => o.status === 'picking').length;
  const readyDispatch = orders.filter((o) => o.status === 'dispatched' || o.status === 'completed').length;

  return {
    awaitingFulfilment: awaiting + 10,
    awaitingPicking: awaiting || 6,
    pickingInProgress: inPicking || 3,
    awaitingPacking: 5,
    readyForDispatch: readyDispatch || 8,
    partialFulfilment: 2,
    returnsAwaitingDisposition: 4,
    fulfilmentExceptions: 3,
    lastRefresh: new Date().toISOString(),
  };
}

export async function fetchAuthorizedOrders(_warehouseId: string): Promise<SalesOrder[]> {
  const erpStore = useErpStore.getState();
  const erpOrders = erpStore.salesOrders.filter(
    (o) => o.status === 'reserved' || o.status === 'stock_verified' || o.status === 'picking'
  );

  const mappedErpOrders: SalesOrder[] = erpOrders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customerName: o.customerName,
    deliveryLocation: `${o.regionId.toUpperCase()} Distribution Region`,
    orderDate: o.createdAt,
    requiredDispatchDate: new Date(Date.now() + 86400000 * 2).toISOString(),
    priority: o.totalAmount > 500000 ? 'High' : 'Medium',
    status: 'Authorized',
    fulfilmentStatus: o.status === 'picking' ? 'Picking in Progress' : 'Awaiting Picking',
    warehouseId: o.warehouseId || 'WH-002',
    warehouseName: 'Finished Goods Hub',
    totalItems: o.items.length,
    lines: o.items.map((it, idx) => ({
      id: `${o.id}-line-${idx}`,
      productId: it.productId,
      productName: it.productName,
      sku: it.productSku,
      orderedQty: it.quantity,
      fulfilledQty: 0,
      outstandingQty: it.quantity,
      reservedQty: it.quantity,
      uom: it.unit || 'units',
      status: 'Reserved',
    })),
  }));

  return mappedErpOrders;
}

export async function createPickList(orderId: string): Promise<{ success: boolean; pickListId: string }> {
  await new Promise((r) => setTimeout(r, 400));
  const store = useErpStore.getState();
  const order = store.salesOrders.find((o) => o.id === orderId || o.orderNumber === orderId);
  if (order && (order.status === 'reserved' || order.status === 'stock_verified')) {
    store.updateSalesOrderStatus(order.id, 'picking');
  }
  return { success: true, pickListId: `PKL-${Math.random().toString(36).substr(2, 9).toUpperCase()}` };
}

export async function fetchPickLists(_warehouseId: string): Promise<PickList[]> {
  return [
    {
      id: 'pkl-001',
      pickListNumber: 'PKL-2026-001',
      orderId: 'so-002',
      orderNumber: 'SO-2026-1002',
      warehouseId: 'WH-002',
      assignedPicker: 'Bob Picker',
      status: 'Picking',
      createdAt: new Date().toISOString(),
      lines: [
        { id: 'pl1', lineId: 'l3', productId: 'p3', sku: 'HPP-50-S', binLocation: 'BIN-C-101', requiredQty: 5, pickedQty: 2, uom: 'units', batchNumber: 'B-X', serialNumbers: [] },
      ],
    },
  ];
}

export async function postDispatch(dispatchId: string): Promise<{ success: boolean }> {
  await new Promise((r) => setTimeout(r, 500));
  const store = useErpStore.getState();
  const order = store.salesOrders.find(
    (o) => o.id === dispatchId || o.orderNumber === dispatchId || o.status === 'picking' || o.status === 'reserved'
  );
  if (order) {
    const tracking = `TRK-${Math.floor(10000000 + Math.random() * 90000000)}`;
    const warehouseId = order.warehouseId || store.warehouses[0]?.id || 'wh-delhi-main';
    store.allocateAndDispatchOrder(order.id, [], warehouseId, tracking);

    // Also register in customerDispatches so Logistics view reflects it immediately
    const dispatchNum = `DSP-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const newDispatch = {
      id: `dsp-${Date.now()}`,
      dispatchNumber: dispatchNum,
      orderNumber: order.orderNumber,
      salesOrderId: order.id,
      customerId: order.customerId,
      customerName: order.customerName,
      regionId: order.regionId,
      warehouseId,
      dispatchDate: new Date().toISOString(),
      expectedDeliveryDate: new Date(Date.now() + 86400000 * 2).toISOString(),
      transporterName: 'Express Fleet Logistics',
      trackingNumber: tracking,
      vehicleNumber: 'DL-01-AB-4021',
      driverName: 'Ramesh Singh',
      driverPhone: '+91-98765-43210',
      totalWeightKg: 85,
      totalPackages: order.items.length || 1,
      deliveryStatus: 'dispatched' as const,
      status: 'Handed Over' as const,
      paymentCollectionStatus: 'pending' as const,
      items: order.items.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        productSku: it.productSku,
        quantity: it.quantity,
        unit: it.unit || 'units',
        batchNumber: 'BT-LIVE-01',
      })),
      createdAt: new Date().toISOString(),
    };

    useErpStore.setState((s) => ({
      customerDispatches: [newDispatch as any, ...s.customerDispatches],
    }));

    // If API client is active, sync with backend
    try {
      const { isApiConfigured, hasApiToken } = await import('../../../../lib/api/client');
      if (isApiConfigured() && hasApiToken()) {
        const { confirmOrderDispatch } = await import('../../../../lib/api/store');
        await confirmOrderDispatch(order.id, {
          warehouseId,
          trackingNumber: tracking,
          carrierName: 'Express Fleet Logistics',
          vehicleNumber: 'DL-01-AB-4021',
          lines: order.items.map((it) => ({
            productId: it.productId,
            quantity: it.quantity,
          })),
        });
      }
    } catch {
      // Fallback to local store persistence
    }
  }
  return { success: true };
}

export async function fetchDispatches(_warehouseId: string): Promise<DispatchRecord[]> {
  const store = useErpStore.getState();
  const liveDispatches: DispatchRecord[] = (store.customerDispatches || []).map((d) => ({
    id: d.id,
    dispatchNumber: d.dispatchNumber,
    orderId: d.orderNumber || d.salesOrderId || 'SO-LIVE',
    warehouseId: (d as any).warehouseId || d.originatingWarehouseId || 'WH-002',
    dispatchDate: d.dispatchDate,
    carrier: d.transporterName || 'Express Logistics',
    trackingNumber: d.trackingNumber || 'TRK-PENDING',
    status: d.deliveryStatus === 'delivered' ? 'Delivered' : 'Handed Over',
    packages: (d as any).totalPackages || d.items?.length || 1,
    lines: (d.items || []).map((i) => ({
      productId: i.productId,
      sku: i.productSku,
      qty: i.quantity,
      uom: i.unit || 'units',
      batchNumber: i.batchNumber,
    })),
  }));

  return liveDispatches;
}

export async function fetchCustomerReturns(_warehouseId: string): Promise<CustomerReturn[]> {
  return [
    {
      id: 'ret-001',
      returnReference: 'RET-2026-001',
      customerName: 'Global Tech Corp',
      orderId: 'so-001',
      dispatchReference: 'DSP-2026-001',
      receivedDate: '2026-10-23T10:00:00Z',
      status: 'Received',
      reason: 'Incorrect Specification',
      lines: [
        { id: 'rl1', productId: 'p1', sku: 'IGB-200-X', qtyReceived: 2, uom: 'units', condition: 'New', qcStatus: 'Awaiting Inspection', batchNumber: 'B-1' },
      ],
    },
  ];
}

export async function fetchFulfilmentExceptions(_warehouseId: string): Promise<FulfilmentException[]> {
  return [
    {
      id: 'exc-001',
      exceptionRef: 'EXC-FUL-001',
      orderId: 'so-001',
      productId: 'p2',
      sku: 'PV-10-S',
      type: 'Shortage',
      description: 'Eligible stock found to be damaged during picking.',
      severity: 'High',
      status: 'Open',
      reportedBy: 'Bob Picker',
      createdAt: new Date().toISOString(),
    },
  ];
}
