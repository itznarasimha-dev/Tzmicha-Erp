// ============================================================
// INVENTORY & TRACEABILITY — MOCK SERVICE LAYER
// ⚠️  MOCK DATA — Development/demonstration only.
//     Replace with real API calls before production.
// ============================================================

import type {
  InventoryRecord, InventoryMovement, InventoryAlert,
  InventoryMetrics, InventoryPageData, TraceabilityResult,
  BarcodeScanResult, TraceabilityEvent,
} from '../types';
import { useErpStore } from '../../../../store/useErpStore';

// ─── Constants ────────────────────────────────────────────────
const d = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 86400000).toISOString();
const dStr = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 86400000).toISOString().split('T')[0];

// ─── Mock Inventory Records ────────────────────────────────────
function getMockRecords(): InventoryRecord[] {
  return [];
}

// ─── Mock Movement History ─────────────────────────────────────
function getMockMovements(): InventoryMovement[] {
  return [];
}

// ─── Mock Alerts ───────────────────────────────────────────────
function getMockAlerts(): InventoryAlert[] {
  return [];
}

// ─── Computed Metrics ──────────────────────────────────────────
function computeMetrics(records: InventoryRecord[]): InventoryMetrics {
  const distinctProducts = new Set(records.map((r) => r.productCode)).size;
  const rawMats = new Set(
    records.filter((r) => r.productCategory === 'Raw Material' || r.productCategory === 'Component').map((r) => r.productCode)
  ).size;
  const finishedGoods = new Set(
    records.filter((r) => r.productCategory === 'Manufactured Finished Good' || r.productCategory === 'Purchased Finished Good').map((r) => r.productCode)
  ).size;
  const lowStock = new Set(
    records.filter((r) => r.stockStatus === 'Low Stock' || r.stockStatus === 'No Stock').map((r) => r.productCode)
  ).size;
  const heldQty = records.reduce((sum, r) => sum + r.heldQty, 0);
  const exceptions = records.reduce((sum, r) => sum + r.traceabilityExceptions.length, 0);

  return {
    totalProductItems: distinctProducts,
    rawMaterialItems: rawMats,
    finishedGoodItems: finishedGoods,
    lowStockItems: lowStock,
    stockOnHoldQty: heldQty,
    traceabilityExceptions: exceptions,
  };
}

// ─── Traceability Service ──────────────────────────────────────
export function searchTraceability(query: string, records: InventoryRecord[], movements: InventoryMovement[]): TraceabilityResult[] {
  if (!query.trim()) return [];
  const q = query.toLowerCase();
  const matched = records.filter((r) =>
    r.productCode.toLowerCase().includes(q) ||
    r.productName.toLowerCase().includes(q) ||
    (r.batchNumber?.toLowerCase().includes(q)) ||
    r.serialNumbers.some((s) => s.toLowerCase().includes(q)) ||
    (r.supplierBatchNumber?.toLowerCase().includes(q)) ||
    (r.grnReference?.toLowerCase().includes(q)) ||
    (r.productionOrderRef?.toLowerCase().includes(q))
  );

  return matched.map((r) => {
    const isMfg = r.productCategory === 'Manufactured Finished Good' || r.productCategory === 'Work in Progress';
    const relatedMovements = movements.filter((m) =>
      m.productCode === r.productCode && (m.batchSerial?.includes(r.batchNumber ?? '') || true)
    ).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    const events: TraceabilityEvent[] = relatedMovements.slice(0, 6).map((m, idx) => ({
      id: `EVT-${idx}`,
      timestamp: m.timestamp,
      eventType: movementTypeToEventType(m.movementType),
      transactionRef: m.referenceDoc,
      qty: m.qty,
      uom: m.uom,
      sourceLocation: m.sourceLocation,
      destinationLocation: m.destinationLocation,
      performedBy: m.performedBy,
      department: 'Store Manager',
      resultingStatus: r.stockStatus,
      notes: m.notes,
    }));

    return {
      productCode: r.productCode,
      productName: r.productName,
      productCategory: r.productCategory,
      batchSerial: r.batchNumber ?? (r.serialNumbers[0] ?? null),
      sourceType: isMfg ? 'Manufactured' : 'Purchased',
      sourceDocument: r.grnReference ?? r.productionOrderRef ?? '—',
      currentWarehouse: r.warehouseName,
      currentLocation: `${r.warehouseName}${r.bin ? ` / ${r.bin}` : ''}`,
      currentStatus: r.stockStatus,
      remainingQty: r.onHandQty,
      uom: r.uom,
      qualityStatus: r.qualityInspectionRef ? 'Inspected' : 'Not Inspected',
      latestMovement: relatedMovements[0]?.movementType ?? '—',
      missingFields: r.traceabilityExceptions,
      events,
    };
  });
}

function movementTypeToEventType(mt: string): TraceabilityEvent['eventType'] {
  const map: Record<string, TraceabilityEvent['eventType']> = {
    'Goods Receipt': 'Goods Received (GRN)',
    'Material Issue': 'Material Issued to Production',
    'Material Return': 'Goods Received (GRN)',
    'Finished Goods Receipt': 'Finished Goods Received',
    'Internal Bin Transfer': 'Transfer Initiated',
    'Warehouse Transfer': 'Transfer Initiated',
    'Transfer Dispatch': 'Transfer Initiated',
    'Transfer Receipt': 'Transfer Received',
    'Sales Dispatch': 'Goods Dispatched',
    'Supplier Return': 'Goods Dispatched',
    'Customer Return Receipt': 'Customer Return Received',
    'Inventory Adjustment': 'Inventory Adjustment',
    'Reversal': 'Reversal',
  };
  return map[mt] ?? 'Inventory Adjustment';
}

// ─── Barcode lookup ────────────────────────────────────────────
export function lookupBarcode(code: string, records: InventoryRecord[]): BarcodeScanResult {
  const q = code.trim().toLowerCase();
  const match = records.find((r) =>
    r.productCode.toLowerCase() === q ||
    r.batchNumber?.toLowerCase() === q ||
    r.serialNumbers.some((s) => s.toLowerCase() === q) ||
    r.supplierBatchNumber?.toLowerCase() === q
  );

  if (!match) {
    return {
      code,
      type: 'Unknown',
      productCode: null,
      productName: null,
      productCategory: null,
      batchSerial: null,
      warehouseId: null,
      warehouseName: null,
      bin: null,
      onHandQty: null,
      availableQty: null,
      uom: null,
      status: null,
      errorMessage: `No inventory record found for code: "${code}". Check the code and try again.`,
      foundAt: new Date().toISOString(),
    };
  }

  const isSerial = match.serialNumbers.some((s) => s.toLowerCase() === q);
  const isBatch = match.batchNumber?.toLowerCase() === q;
  const type = isSerial ? 'Serial' : isBatch ? 'Batch' : 'Product';

  return {
    code,
    type,
    productCode: match.productCode,
    productName: match.productName,
    productCategory: match.productCategory,
    batchSerial: match.batchNumber ?? (match.serialNumbers[0] ?? null),
    warehouseId: match.warehouseId,
    warehouseName: match.warehouseName,
    bin: match.bin,
    onHandQty: match.onHandQty,
    availableQty: match.availableQty,
    uom: match.uom,
    status: match.stockStatus,
    errorMessage: null,
    foundAt: new Date().toISOString(),
  };
}

// ─── Main fetch ────────────────────────────────────────────────
export async function fetchInventoryData(_warehouseId: string): Promise<InventoryPageData> {
  await new Promise((r) => setTimeout(r, 400));
  const store = useErpStore.getState();
  const mockRecords = getMockRecords();
  const mockMovements = getMockMovements();
  const alerts = getMockAlerts();

  // Convert live central store batches to InventoryRecords
  const erpRecords: InventoryRecord[] = store.batches.map((b) => {
    const p = store.products.find((prod) => prod.id === b.productId);
    const w = store.warehouses.find((wh) => wh.id === b.warehouseId);
    const onHand = b.availableQuantity + b.reservedQuantity;
    const isLow = b.availableQuantity < 50;
    const status: import('../types').StockStatus = b.status === 'expired' ? 'Expired'
      : b.availableQuantity === 0 && b.reservedQuantity > 0 ? 'Fully Reserved'
      : b.availableQuantity === 0 ? 'No Stock'
      : b.reservedQuantity > 0 ? 'Partially Reserved'
      : isLow ? 'Low Stock' : 'Available';

    return {
      id: b.id,
      productCode: b.productSku,
      productName: b.productName,
      productCategory: (p?.categoryName as any) || 'Raw Material',
      trackingType: 'Batch' as const,
      warehouseId: b.warehouseId,
      warehouseName: w?.name || 'Central Warehouse',
      bin: b.locationId || 'A-01',
      batchNumber: b.batchNumber,
      serialNumbers: [],
      onHandQty: onHand,
      reservedQty: b.reservedQuantity,
      heldQty: 0,
      inTransitQty: 0,
      availableQty: b.availableQuantity,
      uom: (p?.unit as any) || 'Units',
      expiryDate: b.expiryDate || null,
      manufacturingDate: b.manufacturingDate || null,
      stockStatus: status,
      lastUpdated: new Date().toISOString(),
      supplierName: 'Verified Supplier',
      grnReference: `GRN-${b.batchNumber.replace(/[^0-9]/g, '').slice(-4) || '2026'}`,
      poReference: 'PO-ERP-LIVE',
      productionOrderRef: null,
      qualityInspectionRef: null,
      supplierBatchNumber: b.batchNumber,
      traceabilityExceptions: [],
    };
  });

  // Convert live central store movements to InventoryMovements
  const erpMovements: InventoryMovement[] = store.stockMovements.map((m) => {
    let mt: import('../types').MovementType = 'Inventory Adjustment';
    if (m.movementType === 'inward_receipt') mt = 'Goods Receipt';
    else if (m.movementType === 'outward_dispatch') mt = 'Sales Dispatch';
    else if (m.movementType === 'transfer_in') mt = 'Transfer Receipt';
    else if (m.movementType === 'transfer_out') mt = 'Transfer Dispatch';

    return {
      id: m.id,
      movementId: m.id.toUpperCase(),
      timestamp: m.timestamp,
      movementType: mt,
      productCode: m.productSku,
      productName: m.productName,
      qty: m.quantity,
      uom: 'Units',
      batchSerial: m.batchNumber || null,
      sourceLocation: m.movementType === 'inward_receipt' ? 'Supplier Gate' : (m.warehouseName || null),
      destinationLocation: m.movementType === 'outward_dispatch' ? 'Customer Dispatch' : (m.warehouseName || null),
      referenceDoc: m.referenceId || m.referenceType,
      performedBy: m.performedByUserName,
      status: 'Posted',
      balanceBefore: null,
      balanceAfter: null,
      notes: m.remarks,
    };
  });

  // Combine live data with base records without batch collision
  const combinedRecords = erpRecords;

  const combinedMovements = erpMovements;

  return {
    metrics: computeMetrics(combinedRecords),
    records: combinedRecords,
    movements: combinedMovements,
    alerts: [],
    lastRefresh: new Date().toISOString(),
    isMockData: false,
  };
}
