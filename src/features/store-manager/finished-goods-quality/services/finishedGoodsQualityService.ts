// ============================================================
// SERVICE — FINISHED GOODS & QUALITY
// ============================================================

import type {
  ProductionOutputReceipt,
  QCRecord,
  FinishedGoodsStock,
  StockException,
  FinishedGoodsMetrics,
} from '../types';

export async function fetchFGMetrics(): Promise<FinishedGoodsMetrics> {
  // Simulating API call
  return {
    awaitingReceipt: { count: 12, qty: 1200 },
    partialReceipts: { count: 4, qty: 450 },
    awaitingQC: { count: 8, qty: 800 },
    qualityHold: { count: 3, qty: 150 },
    qcRejected: { count: 2, qty: 100 },
    releasedForStock: { count: 45, qty: 5000 },
    receiptDiscrepancies: { count: 5, qty: 200 },
    overdueHandoffs: { count: 3, qty: 300 },
    lastRefresh: new Date().toISOString(),
  };
}

export async function fetchProductionReceipts(_warehouseId: string, _category: string): Promise<ProductionOutputReceipt[]> {
  return [];
}

export async function postPhysicalReceipt(receiptId: string, qty: number, locationId: string, batch: string): Promise<{ success: boolean; transactionId: string }> {
  console.log(`Posting receipt ${receiptId} with qty ${qty} at ${locationId} batch ${batch}`);
  return { success: true, transactionId: `TRX-${Math.random().toString(36).substr(2, 9).toUpperCase()}` };
}

export async function fetchQCQueue(_warehouseId: string): Promise<QCRecord[]> {
  return [];
}

export async function fetchFGStock(_warehouseId: string, _category: string): Promise<FinishedGoodsStock[]> {
  return [
    {
      id: 'stk-001',
      productId: 'prod-101',
      productName: 'Industrial Gearbox G-200',
      sku: 'IGB-200-X',
      description: 'Heavy duty gearbox for conveyor systems',
      category: 'Manufactured',
      source: 'Production',
      warehouseId: 'WH-001',
      warehouseName: 'Main Production Warehouse',
      binLocation: 'BIN-A-101',
      batchNumber: 'BATCH-2026-A',
      serialNumbers: [],
      onHandQty: 450,
      reservedQty: 100,
      heldQty: 0,
      inTransitQty: 0,
      availableQty: 350,
      uom: 'units',
      qcStatus: 'Approved',
      expiryDate: null,
      condition: 'New',
      lastMovementDate: '2026-10-21T14:00:00Z',
      sourceTransactionId: 'RPT-2026-001',
    },
  ];
}

export async function fetchStockExceptions(_warehouseId: string): Promise<StockException[]> {
  return [
    {
      id: 'exc-001',
      exceptionNumber: 'EXC-2026-001',
      productId: 'prod-103',
      productName: 'Hydraulic Pump P-50',
      sku: 'HPP-50-S',
      sourceTransactionId: 'RPT-2026-003',
      warehouseId: 'WH-001',
      warehouseName: 'Main Production Warehouse',
      locationId: 'QNT-01',
      locationName: 'Quarantine Zone A',
      batchNumber: 'BATCH-2026-C',
      serialNumbers: [],
      quantity: 50,
      uom: 'units',
      exceptionType: 'Physical Damage',
      reason: 'Damage during internal transfer from production line.',
      status: 'Under Review',
      reportedDate: '2026-10-22T09:00:00Z',
      reportedBy: 'Bob Store',
      responsibleDepartment: 'Production',
      qcReferenceId: 'QC-REF-2026-005',
      evidenceUrl: null,
      dueDate: '2026-10-25T17:00:00Z',
      updatedAt: new Date().toISOString(),
    },
  ];
}

export async function createStockException(exception: Partial<StockException>): Promise<{ success: boolean; exceptionNumber: string }> {
  console.log('Creating stock exception:', exception);
  return { success: true, exceptionNumber: `EXC-2026-${Math.floor(Math.random() * 1000)}` };
}
