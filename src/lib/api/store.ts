/**
 * Store Keeper & Store Manager API endpoint wrappers.
 *
 * Paths and payload shapes mirror `server/src/routes/store/*`.
 * Provides full lifecycle coverage for:
 * - Procurement Incoming Orders & GRN Receiving
 * - Discrepancies & 3-Way Match
 * - Sales Order Outward Dispatches & RMA Customer Returns
 * - Inter-Warehouse Stock Transfers
 * - Field Service Spare Parts Requisitions & Issuance
 * - Inventory On-Hand, Lot Batches, Stock Movements Ledger, and Physical Adjustments
 */

import { get, post } from './client'

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface StoreOverviewMetrics {
  pendingIncoming: number
  overdueIncoming: number
  openDiscrepancies: number
  pendingDispatches: number
  activeTransfers: number
  pendingServiceRequests: number
  warehouseCount: number
  systemHealth: string
}

export interface StoreOverviewResponse {
  metrics: StoreOverviewMetrics
  recentEvents: Array<{
    action: string
    entity_type: string
    entity_id: string | null
    message: string
    created_at: string
  }>
  updatedAt: string
}

export interface StoreIncomingOrder {
  id: string
  po_number: string
  status: string
  order_date: string
  expected_arrival_date: string | null
  is_overdue: boolean
  total_amount: number
  transporter_name?: string | null
  vehicle_number?: string | null
  lr_number?: string | null
  notes?: string | null
  warehouse_id?: string | null
  warehouse_name?: string | null
  warehouse_code?: string | null
  supplier_id?: string | null
  supplier_name?: string | null
  supplier_gstin?: string | null
  lines: Array<{
    id: string
    productId: string
    productName: string
    productSku: string
    orderedQuantity: number
    receivedQuantity: number
    outstandingQuantity: number
    unitPrice: number
    taxRate: number
  }>
}

export interface CreateGrnPayload {
  deliveryChallanNumber?: string
  transporterName?: string
  vehicleNumber?: string
  lrNumber?: string
  notes?: string
  lines: Array<{
    poLineId: string
    productId: string
    orderedQuantity: number
    receivedQuantity: number
    acceptedQuantity: number
    shortageQuantity?: number
    damagedQuantity?: number
    excessQuantity?: number
    batchNumber?: string
    expiryDate?: string
    storageLocation?: string
    unitCost?: number
  }>
}

export interface DispatchLineItem {
  productId: string
  batchNumber?: string
  quantity: number
  uom?: string
}

export interface ConfirmDispatchPayload {
  warehouseId?: string
  carrierName?: string
  vehicleNumber?: string
  trackingNumber?: string
  totalPackages?: number
  notes?: string
  lines: DispatchLineItem[]
}

export interface CreateTransferPayload {
  sourceWarehouseId: string
  destinationWarehouseId: string
  priority?: 'Low' | 'Medium' | 'High' | 'Urgent'
  carrierName?: string
  notes?: string
  lines: Array<{
    productId: string
    requestedQty: number
    batchNumber?: string
  }>
}

export interface CreateAdjustmentPayload {
  warehouseId: string
  productId: string
  batchNumber?: string
  adjustmentType: 'shrinkage' | 'damage' | 'surplus' | 'expiry' | 'cycle_count'
  varianceQuantity: number
  unitCost?: number
  reason: string
}

// -----------------------------------------------------------------------------
// 1. Store Overview Command
// -----------------------------------------------------------------------------
export async function fetchStoreOverview(): Promise<StoreOverviewResponse> {
  return get<StoreOverviewResponse>('/api/store/overview')
}

// -----------------------------------------------------------------------------
// 2. Receiving Centre (Procurement POs, GRN, Discrepancies, 3-Way Match)
// -----------------------------------------------------------------------------
export async function fetchIncomingOrders(status?: string): Promise<StoreIncomingOrder[]> {
  const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : ''
  return get<StoreIncomingOrder[]>(`/api/store/incoming-orders${query}`)
}

export async function acknowledgeIncomingOrder(poId: string): Promise<any> {
  return post(`/api/store/incoming-orders/${encodeURIComponent(poId)}/acknowledge`)
}

export async function updateIncomingOrderEta(
  poId: string,
  payload: { expectedArrivalDate: string; reason: string }
): Promise<any> {
  return post(`/api/store/incoming-orders/${encodeURIComponent(poId)}/update-eta`, payload)
}

export async function createGoodsReceiptNote(poId: string, payload: CreateGrnPayload): Promise<any> {
  return post(`/api/store/incoming-orders/${encodeURIComponent(poId)}/grn`, payload)
}

export async function fetchReceivingDiscrepancies(): Promise<any[]> {
  return get<any[]>('/api/store/discrepancies')
}

export async function fetch3WayMatchDetails(poId: string): Promise<any> {
  return get<any>(`/api/store/3-way-match/${encodeURIComponent(poId)}`)
}

export async function fetchStoreCharges(): Promise<any[]> {
  return get<any[]>('/api/store/charges')
}

// -----------------------------------------------------------------------------
// 3. Sales Order Outward Dispatches & RMA Customer Returns
// -----------------------------------------------------------------------------
export async function fetchDispatchQueue(): Promise<any[]> {
  return get<any[]>('/api/store/dispatches/queue')
}

export async function startPickingOrder(orderId: string): Promise<any> {
  return post(`/api/store/dispatches/queue/${encodeURIComponent(orderId)}/pick`)
}

export async function confirmOrderDispatch(orderId: string, payload: ConfirmDispatchPayload): Promise<any> {
  return post(`/api/store/dispatches/queue/${encodeURIComponent(orderId)}/dispatch`, payload)
}

export async function fetchCustomerReturns(): Promise<any[]> {
  return get<any[]>('/api/store/dispatches/returns')
}

export async function processCustomerReturn(
  returnId: string,
  payload: {
    condition: 'Good / Restock' | 'Damaged / Quarantine' | 'Scrap'
    restockWarehouseId?: string
    productId?: string
    quantity?: number
    notes?: string
  }
): Promise<any> {
  return post(`/api/store/dispatches/returns/${encodeURIComponent(returnId)}/process`, payload)
}

// -----------------------------------------------------------------------------
// 4. Inter-Warehouse Transfers
// -----------------------------------------------------------------------------
export async function fetchStockTransfers(): Promise<any[]> {
  return get<any[]>('/api/store/transfers')
}
export const fetchTransfers = fetchStockTransfers;

export async function createStockTransfer(payload: CreateTransferPayload): Promise<any> {
  return post('/api/store/transfers', payload)
}

export async function dispatchStockTransfer(
  transferId: string,
  payload?: { carrierName?: string; vehicleNumber?: string; trackingNumber?: string }
): Promise<any> {
  return post(`/api/store/transfers/${encodeURIComponent(transferId)}/dispatch`, payload || {})
}

export async function receiveStockTransfer(transferId: string): Promise<any> {
  return post(`/api/store/transfers/${encodeURIComponent(transferId)}/receive`)
}

// -----------------------------------------------------------------------------
// 5. Field Service Spare Parts Requisitions
// -----------------------------------------------------------------------------
export async function fetchServiceSparePartsRequests(): Promise<any[]> {
  return get<any[]>('/api/store/service-spares')
}

export async function issueServiceSpareParts(
  requestId: string,
  payload: {
    lines: Array<{
      lineId?: string
      productId: string
      quantity: number
      binLocation?: string
      batchNumber?: string
    }>
    notes?: string
  }
): Promise<any> {
  return post(`/api/store/service-spares/${encodeURIComponent(requestId)}/issue`, payload)
}

// -----------------------------------------------------------------------------
// 6. Inventory Levels, Batches, Movements Ledger & Physical Adjustments
// -----------------------------------------------------------------------------
export async function fetchWarehouseInventory(): Promise<any[]> {
  return get<any[]>('/api/store/inventory')
}

export async function fetchProductBatches(): Promise<any[]> {
  return get<any[]>('/api/store/inventory/batches')
}

export async function fetchStockMovementsLedger(): Promise<any[]> {
  return get<any[]>('/api/store/inventory/movements')
}

export async function fetchStockAdjustments(): Promise<any[]> {
  return get<any[]>('/api/store/inventory/adjustments')
}

export async function createStockAdjustment(payload: CreateAdjustmentPayload): Promise<any> {
  return post('/api/store/inventory/adjustments', payload)
}

// -----------------------------------------------------------------------------
// 7. Store Keeper Tasks, Expenses, Returns & Files
// -----------------------------------------------------------------------------
export async function fetchStoreTasks(params?: { status?: string; taskType?: string }): Promise<any[]> {
  const query = params ? '?' + new URLSearchParams(params as Record<string, string>).toString() : ''
  return get<any[]>(`/api/store/tasks${query}`)
}

export async function completeStoreTask(
  taskId: string,
  payload: { completionNotes?: string; actualQuantity?: number; targetLocation?: string }
): Promise<any> {
  return post(`/api/store/tasks/${encodeURIComponent(taskId)}/complete`, payload)
}

export async function fetchStoreExpenses(): Promise<any[]> {
  return get<any[]>('/api/store/expenses')
}

export async function fetchStorePaidExpenses(): Promise<any[]> {
  return get<any[]>('/api/store/expenses/paid-history')
}

export async function createStoreExpense(payload: {
  category: string
  amount: number
  description: string
  receiptAttachment?: string
}): Promise<any> {
  return post('/api/store/expenses', payload)
}

export async function fetchStoreReturns(): Promise<any[]> {
  return get<any[]>('/api/store/returns')
}

export async function receiveAndInspectStoreReturn(
  returnId: string,
  payload: { disposition: 'restock' | 'scrap'; notes?: string; restockBatchNumber?: string; targetLocation?: string }
): Promise<any> {
  return post(`/api/store/returns/${encodeURIComponent(returnId)}/receive-and-inspect`, payload)
}

export async function uploadStoreFile(payload: {
  fileName: string
  fileType: string
  fileSize: number
  fileBase64: string
  entityType?: string
  entityId?: string
}): Promise<any> {
  return post('/api/store/files/upload', payload)
}

