// ============================================================
// PRODUCTION MATERIALS — MOCK SERVICE LAYER
// ⚠️  MOCK DATA — Development/demonstration only.
//     Replace with real API calls before production.
// ============================================================

import type {
  MaterialRequest,
  MaterialReturn,
  MaterialShortage,
  ProductionMaterialMetrics,
  ProductionMaterialPageData,
  MaterialIssueNote,
  ReturnLineItem,
  UnitOfMeasure,
} from '../types';

const d = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 86400000).toISOString();
const dStr = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 86400000).toISOString().split('T')[0];

// ─── Mock Requests ─────────────────────────────────────────────
function getMockRequests(): MaterialRequest[] {
  return [];
}

// ─── Mock Returns ──────────────────────────────────────────────
function getMockReturns(): MaterialReturn[] {
  return [];
}

// ─── Mock Shortages ────────────────────────────────────────────
function getMockShortages(): MaterialShortage[] {
  return [];
}

// ─── Metrics ───────────────────────────────────────────────────
function computeMetrics(
  requests: MaterialRequest[],
  returns: MaterialReturn[],
  shortages: MaterialShortage[],
): ProductionMaterialMetrics {
  const now = new Date();
  return {
    pendingRequests: requests.filter(
      r => ['Approved', 'Partially Issued'].includes(r.requestStatus)
    ).length,
    partiallyIssued: requests.filter(r => r.requestStatus === 'Partially Issued').length,
    materialShortages: shortages.filter(s => !['Resolved', 'Cancelled'].includes(s.status)).length,
    awaitingIssue: requests.filter(
      r => r.requestStatus === 'Approved' && r.issueStatus === 'Not Started'
    ).length,
    returnsPending: returns.filter(
      r => ['Submitted', 'Awaiting Warehouse Check', 'Awaiting Inspection'].includes(r.returnStatus)
    ).length,
    overdueRequests: requests.filter(
      r => ['Approved', 'Partially Issued'].includes(r.requestStatus) && new Date(r.requiredDate) < now
    ).length,
  };
}

// ─── Simulated network delay ───────────────────────────────────
const delay = (ms = 400) => new Promise<void>(res => setTimeout(res, ms));

// ─── Public API ────────────────────────────────────────────────
export async function fetchProductionMaterialData(
  _warehouseId: string,
): Promise<ProductionMaterialPageData> {
  await delay();
  const requests = getMockRequests();
  const returns = getMockReturns();
  const shortages = getMockShortages();
  return {
    metrics: computeMetrics(requests, returns, shortages),
    requests,
    returns,
    shortages,
    lastRefresh: new Date().toISOString(),
    isMockData: false,
  };
}

export async function fetchIssueNoteDetails(issueNoteId: string): Promise<{
  issueNote: MaterialIssueNote;
  eligibleReturns: ReturnLineItem[];
}> {
  await delay(400);
  // Mock lookup: finding a note or generating one based on the ID
  const issueNote: MaterialIssueNote = {
    id: 'in-1',
    issueNoteId: issueNoteId,
    materialRequestId: 'MR-2026-0119',
    productionOrderId: 'WO-2026-0114',
    warehouseId: 'WH-001',
    warehouseName: 'Main Production Warehouse',
    destinationProductionArea: 'Machining Floor B',
    issuedBy: 'Kavitha Reddy',
    receivedBy: 'Anil Sharma',
    issueDate: d(-5),
    status: 'Confirmed',
    remarks: 'Standard issue for Gear Set assembly',
    createdAt: d(-5),
    lines: [
      {
        lineId: 'il-1',
        materialCode: 'SKU-20045',
        materialName: 'Bearing Assembly Type-C',
        bomLineId: 'ML-004',
        warehouseId: 'WH-001',
        warehouseName: 'Main Production Warehouse',
        bin: 'E-03',
        batchSerial: null,
        qtyIssued: 10,
        uom: 'Units',
        trackingType: 'Serial',
        serialNumbers: ['SN-BRG-001', 'SN-BRG-002', 'SN-BRG-003'],
      },
    ],
  };

  // Calculate eligible returns (in real app, this subtracts previous returns)
  const eligibleReturns: ReturnLineItem[] = issueNote.lines.map((l) => ({
    lineId: `rl-${l.lineId}`,
    originalIssueLineId: l.lineId,
    materialCode: l.materialCode,
    materialName: l.materialName,
    originalBatch: l.batchSerial,
    originalSerials: l.serialNumbers,
    qtyOriginallyIssued: l.qtyIssued,
    qtyPreviouslyReturned: 0,
    qtyEligibleToReturn: l.qtyIssued,
    qtyReturning: 0,
    uom: l.uom as UnitOfMeasure,
    condition: 'Good',
    destinationBin: null,
    inspectionRequired: true,
    remarks: '',
  }));

  return { issueNote, eligibleReturns };
}

export async function submitMaterialIssue(payload: {

  materialRequestId: string;
  productionOrderId: string;
  lines: { bomLineId: string; qty: number; batch: string; bin: string }[];
  receivedBy: string;
  remarks: string;
}): Promise<{ issueNoteId: string }> {
  await delay(600);
  // Simulate validation — in production this hits the inventory service
  const issueNoteId = `MI-2026-${String(Math.floor(Math.random() * 9000) + 1000)}`;
  console.log('[MOCK] Material Issue posted:', payload, '→', issueNoteId);
  return { issueNoteId };
}

export async function submitMaterialReturn(payload: {
  originalIssueNoteId: string;
  productionOrderId: string;
  lines: { lineId: string; qty: number; condition: string }[];
  remarks: string;
}): Promise<{ returnNoteId: string }> {
  await delay(600);
  const returnNoteId = `MRN-2026-${String(Math.floor(Math.random() * 9000) + 1000)}`;
  console.log('[MOCK] Material Return posted:', payload, '→', returnNoteId);
  return { returnNoteId };
}

export async function addShortageNote(shortageId: string, note: string): Promise<void> {
  await delay(300);
  console.log('[MOCK] Shortage note added:', shortageId, note);
}
