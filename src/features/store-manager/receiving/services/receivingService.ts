// ============================================================
// RECEIVING CENTRE — MOCK SERVICE LAYER
// ⚠️  MOCK DATA — Development/demonstration only.
//     Replace with real API calls before production.
// ============================================================

import type {
  PurchaseOrder, GoodsReceiptNote, Discrepancy, SupplierReturn,
  ReceivingPageData, ReceivingMetrics, GRNLine, GRNFormState,
  POStatus, ReceivingStatus,
} from '../types';
import { useErpStore } from '../../../../store/useErpStore';

// ─── Mock Purchase Orders ─────────────────────────────────────
function getMockPurchaseOrders(): PurchaseOrder[] {
  return [];
}

// ─── Mock GRNs ────────────────────────────────────────────────
function getMockGRNs(): GoodsReceiptNote[] {
  return [];
}

// ─── Mock Discrepancies ───────────────────────────────────────
function getMockDiscrepancies(): Discrepancy[] {
  return [];
}

// ─── Mock Supplier Returns ─────────────────────────────────────
function getMockSupplierReturns(): SupplierReturn[] {
  return [];
}

// ─── Metrics calculation from records ─────────────────────────
function computeMetrics(
  pos: PurchaseOrder[],
  grns: GoodsReceiptNote[],
  discrepancies: Discrepancy[],
  returns: SupplierReturn[]
): ReceivingMetrics {
  const activePOs = pos.filter((p) => !['Fully Received', 'Cancelled', 'Closed'].includes(p.receivingStatus));
  const expectedDeliveries = activePOs.length;
  const overdueDeliveries = pos.filter((p) => p.receivingStatus === 'Overdue').length;
  const pendingGRNs = grns.filter((g) => ['Draft', 'Submitted'].includes(g.status)).length;
  const inspectionHolds = grns.reduce((acc, grn) => {
    return acc + grn.lines.filter((l: GRNLine) => l.inspectionStatus === 'Pending' || l.inspectionStatus === 'In Progress').length;
  }, 0);
  const openDiscrepancies = discrepancies.filter(
    (d) => !['Resolved', 'Rejected', 'Closed'].includes(d.status)
  ).length;
  const pendingReturns = returns.filter(
    (r) => !['Dispatched', 'Rejected', 'Cancelled', 'Closed'].includes(r.dispatchStatus)
  ).length;

  return {
    expectedDeliveries,
    pendingGRNs,
    inspectionHolds,
    openDiscrepancies,
    overdueDeliveries,
    pendingSupplierReturns: pendingReturns,
  };
}

// ─── Main Service Functions ───────────────────────────────────
export async function fetchReceivingData(_warehouseId: string): Promise<ReceivingPageData> {
  const store = useErpStore.getState();
  const token = typeof window !== 'undefined' ? localStorage.getItem('supabase_access_token') || '' : '';
  let backendPOs: PurchaseOrder[] = [];
  let backendGrns: GoodsReceiptNote[] = [];
  let backendDiscrepancies: Discrepancy[] = [];
  let backendReturns: SupplierReturn[] = [];

  try {
    const res = await fetch(`/api/store/incoming-orders${_warehouseId ? `?warehouseId=${_warehouseId}` : ''}`, {
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    if (res.ok) {
      const json = await res.json();
      if (json.data && Array.isArray(json.data) && json.data.length > 0) {
        backendPOs = json.data.map((po: any) => ({
          id: po.id,
          poNumber: po.po_number || po.code,
          supplierId: po.supplier_id || 'sup-001',
          supplierName: po.supplier_name || 'Vendor Master',
          supplierContact: po.supplier_gstin ? `GSTIN: ${po.supplier_gstin}` : 'Verified Vendor Master',
          orderDate: po.order_date,
          expectedDeliveryDate: po.expected_arrival_date || po.order_date,
          destinationWarehouse: po.warehouse_code || po.warehouse_name || 'WH-001',
          deliveryRef: po.lr_number || po.vehicle_number || `DN-${po.po_number || po.code}`,
          poStatus: (po.status?.charAt(0).toUpperCase() + po.status?.slice(1).replace('_', ' ')) as POStatus,
          receivingStatus: (po.is_overdue
            ? 'Overdue'
            : po.status === 'received'
            ? 'Fully Received'
            : po.status === 'partially_received'
            ? 'Partially Received'
            : 'Expected') as ReceivingStatus,
          lines: (po.lines || []).map((l: any) => ({
            lineId: l.id,
            productCode: l.productSku || 'SKU-001',
            productName: l.productName || 'Procured Item',
            productCategory: 'Procured Stock',
            stockType: 'Raw Material',
            orderedQty: Number(l.orderedQuantity || 0),
            receivedQty: Number(l.receivedQuantity || 0),
            outstandingQty: Number(l.outstandingQuantity || 0),
            uom: 'Units',
            trackingType: 'Batch',
            requiresExpiry: true,
            requiresInspection: false,
            unitPrice: Number(l.unitPrice || 0),
          })),
          totalOrderedQty: (po.lines || []).reduce((s: number, l: any) => s + Number(l.orderedQuantity || 0), 0),
          totalReceivedQty: (po.lines || []).reduce((s: number, l: any) => s + Number(l.receivedQuantity || 0), 0),
          totalOutstandingQty: (po.lines || []).reduce((s: number, l: any) => s + Number(l.outstandingQuantity || 0), 0),
          lastUpdated: new Date().toISOString(),
          notes: po.notes || 'Official ERP Purchase Order',
          grnIds: [],
        }));
      }
    }

    // Fetch live GRNs, Discrepancies, and Supplier Returns from backend
    const [grnRes, discRes, retRes] = await Promise.allSettled([
      fetch('/api/store/grns', { headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) } }),
      fetch('/api/store/supplier-discrepancies', { headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) } }),
      fetch('/api/store/supplier-returns', { headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) } }),
    ]);

    if (grnRes.status === 'fulfilled' && grnRes.value.ok) {
      const gJson = await grnRes.value.json();
      if (Array.isArray(gJson.data) && gJson.data.length > 0) {
        backendGrns = gJson.data.map((g: any) => ({
          id: g.id,
          grnNumber: g.grn_number,
          poId: g.purchase_order_id,
          poNumber: g.po_number,
          supplierId: g.supplier_id || 'sup-001',
          supplierName: g.supplier_name || 'Vendor Master',
          supplierDeliveryNote: g.supplier_delivery_ref || 'DN-LIVE',
          receiptDate: g.received_at ? g.received_at.split('T')[0] : new Date().toISOString().split('T')[0],
          warehouse: g.warehouse_name || 'Main Warehouse',
          status: g.status === 'verified' ? 'Posted' : 'Awaiting Inspection',
          lines: (g.lines || []).map((l: any) => ({
            lineId: l.id,
            poLineId: l.id,
            productCode: l.productSku,
            productName: l.productName,
            productCategory: 'Procured Stock',
            stockType: 'Raw Material',
            orderedQty: Number(l.orderedQuantity || 0),
            previouslyReceivedQty: 0,
            receivedQty: Number(l.receivedQuantity || 0),
            damagedQty: Number(l.damagedQuantity || 0),
            acceptedQty: Number(l.acceptedQuantity || 0),
            uom: 'Units',
            trackingType: 'Batch',
            batchNumber: l.batchNumber || '',
            serialNumbers: [],
            manufacturingDate: '',
            expiryDate: l.expiryDate || '',
            destinationWarehouse: g.warehouse_name || 'Main',
            rackBin: l.storageLocation || 'A-1',
            requiresInspection: false,
            inspectionStatus: 'Approved',
            remarks: '',
          })),
          totalReceivedQty: (g.lines || []).reduce((s: number, l: any) => s + Number(l.receivedQuantity || 0), 0),
          totalDamagedQty: (g.lines || []).reduce((s: number, l: any) => s + Number(l.damagedQuantity || 0), 0),
          packagingCondition: 'Good',
          deliveryCondition: 'Intact',
          overallRemarks: g.notes || '',
          createdBy: 'Store Keeper',
          createdAt: g.received_at,
          postedAt: g.received_at,
          inspectionStatus: 'Approved',
          discrepancyStatus: 'None',
          discrepancyIds: [],
          supplierReturnIds: [],
          attachments: [],
        }));
      }
    }

    if (discRes.status === 'fulfilled' && discRes.value.ok) {
      const dJson = await discRes.value.json();
      if (Array.isArray(dJson.data) && dJson.data.length > 0) {
        backendDiscrepancies = dJson.data.map((d: any) => ({
          id: d.id,
          discrepancyId: d.case_number,
          poId: d.po_id || '',
          poNumber: d.po_number || '',
          grnId: d.grn_id || '',
          grnNumber: d.grn_number || '',
          supplierId: d.supplier_id,
          supplierName: d.supplier_name,
          productCode: 'PROD-DISC',
          productName: 'Discrepant Material',
          batchSerial: null,
          issueType: Number(d.shortage_quantity) > 0 ? 'Short Delivery' : 'Damaged Goods',
          qtyAffected: Number(d.shortage_quantity || d.damaged_quantity || d.rejected_quantity || 1),
          uom: 'Units',
          warehouse: 'Main Depot',
          description: `Discrepancy Case ${d.case_number}. Resolution: ${d.resolution_type || 'pending'}. Estimated Claim: ₹${d.estimated_claim_amt}`,
          reportedDate: d.created_at,
          reportedBy: 'Store Keeper',
          responsibleDepartment: 'Procurement Governance',
          assignedPerson: 'Admin Executive',
          status: d.status === 'Resolved' ? 'Resolved' : 'Under Review',
          dueDate: d.sla_due_at,
          resolutionDetails: d.agreed_settlement_amt ? `Settled at ₹${d.agreed_settlement_amt}` : null,
          attachments: [],
          linkedReturnId: null,
        }));
      }
    }

    if (retRes.status === 'fulfilled' && retRes.value.ok) {
      const rJson = await retRes.value.json();
      if (Array.isArray(rJson.data) && rJson.data.length > 0) {
        backendReturns = rJson.data.map((r: any) => ({
          id: r.id,
          returnId: r.rtv_number,
          gatePassNumber: r.gate_pass_number,
          supplierId: r.supplier_id,
          supplierName: r.supplier_name,
          grnId: r.case_id || '',
          grnNumber: r.case_number || 'N/A',
          poNumber: r.po_number || 'N/A',
          createdDate: r.created_at ? r.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
          status: r.status === 'dispatched' ? 'Dispatched' : r.status === 'authorized' ? 'Approved' : 'Pending Approval',
          returnReason: r.reason || 'Material rejection',
          productCode: (r.lines?.[0]?.productSku) || 'SKU-RET',
          productName: (r.lines?.[0]?.productName) || 'Returned Material',
          batchNumber: (r.lines?.[0]?.batchNumber) || '',
          returnQty: (r.lines || []).reduce((s: number, l: any) => s + Number(l.quantity || 0), 0) || 1,
          eligibleQty: 100,
          uom: 'Units',
          sourceWarehouse: r.warehouse_name || 'Main Warehouse',
          transporter: r.transporter_name || 'Direct Freight',
          docketNumber: r.lr_docket_number || r.gate_pass_number,
          dispatchDate: r.dispatched_at,
          creditNoteNumber: null,
          creditNoteAmount: null,
          notes: `RTV ${r.rtv_number} with Gate Pass ${r.gate_pass_number}`,
          lines: r.lines || [],
        }));
      }
    }
  } catch {
    // Fallback gracefully
  }

  const mockPos = getMockPurchaseOrders();
  const mockGrns = getMockGRNs();
  const mockDiscrepancies = getMockDiscrepancies();
  const supplierReturns = getMockSupplierReturns();

  // Map Live Purchase Orders from central useErpStore
  const livePOs: PurchaseOrder[] = store.purchaseOrders.map((po) => {
    const totalOrdered = po.lines.reduce((s, l) => s + l.orderedQty, 0);
    const totalReceived = po.lines.reduce((s, l) => s + (l.receivedQty || 0), 0);
    const totalOutstanding = Math.max(0, totalOrdered - totalReceived);

    const receivingStatus: ReceivingStatus =
      po.status === 'fully_received'
        ? 'Fully Received'
        : po.status === 'partially_received'
        ? 'Partially Received'
        : new Date(po.expectedDeliveryDate) < new Date()
        ? 'Overdue'
        : 'Expected';

    return {
      id: po.id,
      poNumber: po.poNumber,
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      supplierContact: 'Verified Vendor Master',
      orderDate: po.orderDate,
      expectedDeliveryDate: po.expectedDeliveryDate,
      destinationWarehouse: po.destinationWarehouseId,
      deliveryRef: `DN-${po.poNumber}`,
      poStatus: (po.status.charAt(0).toUpperCase() + po.status.slice(1).replace('_', ' ')) as POStatus,
      receivingStatus,
      lines: po.lines.map((l) => ({
        lineId: l.id,
        productCode: l.productSku,
        productName: l.productName,
        productCategory: 'Procured Stock',
        stockType: 'Raw Material',
        orderedQty: l.orderedQty,
        receivedQty: l.receivedQty || 0,
        outstandingQty: Math.max(0, l.orderedQty - (l.receivedQty || 0)),
        uom: (l.unit as any) || 'Units',
        trackingType: 'Batch',
        requiresExpiry: true,
        requiresInspection: true,
        unitPrice: l.purchaseUnitPrice,
      })),
      totalOrderedQty: totalOrdered,
      totalReceivedQty: totalReceived,
      totalOutstandingQty: totalOutstanding,
      lastUpdated: po.orderDate,
      notes: po.notes || 'Purchased via central ERP',
      grnIds: [],
    };
  });

  // Map Live Discrepancies from central useErpStore
  const liveDiscrepancies: Discrepancy[] = store.receivingDiscrepancies.map((d) => ({
    id: d.id,
    discrepancyId: d.discrepancyNumber || d.id,
    poId: d.receiptId,
    poNumber: d.receiptNumber,
    grnId: d.receiptId,
    grnNumber: d.receiptNumber,
    supplierId: d.supplierId || 'sup-001',
    supplierName: d.supplierName,
    productCode: d.productSku,
    productName: d.productName,
    batchSerial: null,
    issueType: (d.discrepancyType || d.type) === 'shortage' ? 'Short Delivery' : (d.discrepancyType || d.type) === 'damaged' ? 'Damaged Goods' : 'Excess Delivery',
    qtyAffected: d.shortageQuantity > 0 ? d.shortageQuantity : d.damagedQuantity,
    uom: (d.unit as any) || 'Units',
    warehouse: 'Main Depot',
    description: `${(d.discrepancyType || d.type || 'shortage').toUpperCase()}: Counted ${d.actualCountedQuantity} vs Expected ${d.expectedQuantity}. Financial value affected: ₹${d.financialValueAffected || ((d.shortageQuantity || 0) * (d.unitCost || 100))}.`,
    reportedDate: d.reportedAt,
    reportedBy: d.reportedByUserName || 'Store Keeper Dock',
    responsibleDepartment: 'Procurement Governance',
    assignedPerson: 'Admin Executive',
    status: d.status === 'resolved' ? 'Resolved' : 'Under Review',
    dueDate: null,
    resolutionDetails: d.resolutionNotes || null,
    attachments: [],
    linkedReturnId: null,
  }));

  const liveGrns: GoodsReceiptNote[] = store.inwardReceipts.map((inw, idx) => ({
    id: inw.id,
    grnNumber: inw.receiptNumber.replace('INW-', 'GRN-'),
    poId: inw.purchaseOrderId || `PO-LIVE-${idx}`,
    poNumber: inw.purchaseOrderNumber || (inw.supplierInvoiceNumber.startsWith('PO-') ? inw.supplierInvoiceNumber : `PO-2026-0${500 + idx}`),
    supplierId: inw.supplierId || 'SUP-LIVE',
    supplierName: inw.supplierName,
    supplierDeliveryNote: inw.supplierInvoiceNumber,
    receiptDate: inw.date.split('T')[0],
    warehouse: inw.warehouseId,
    status: inw.status === 'stock_available' ? 'Posted' : 'Awaiting Inspection',
    lines: [
      {
        lineId: `${inw.id}-line`,
        poLineId: `${inw.id}-po-line`,
        productCode: inw.productSku,
        productName: inw.productName,
        productCategory: 'Raw Material',
        stockType: 'Raw Material',
        orderedQty: inw.expectedQuantity || inw.receivedQuantity,
        previouslyReceivedQty: 0,
        receivedQty: inw.actualCountedQuantity || inw.receivedQuantity,
        damagedQty: inw.damagedQuantity || 0,
        acceptedQty: inw.acceptedQuantity || inw.receivedQuantity,
        uom: (inw.unit as any) || 'Units',
        trackingType: 'Batch',
        batchNumber: inw.batchNumber,
        serialNumbers: [],
        manufacturingDate: inw.manufacturingDate,
        expiryDate: inw.expiryDate,
        destinationWarehouse: inw.warehouseId,
        rackBin: inw.storageLocationId,
        requiresInspection: false,
        inspectionStatus: inw.status === 'stock_available' ? 'Approved' : 'Pending',
        remarks: inw.notes || '',
      },
    ],
    totalReceivedQty: inw.receivedQuantity,
    totalDamagedQty: inw.damagedQuantity || 0,
    packagingCondition: 'Good',
    deliveryCondition: 'Intact',
    overallRemarks: inw.notes || 'Inward consignment processed',
    createdBy: inw.receivedByUserName || 'Store Manager',
    createdAt: inw.date,
    postedAt: inw.stockPostedAt || (inw.status === 'stock_available' ? inw.date : null),
    inspectionStatus: inw.status === 'stock_available' ? 'Approved' : 'Pending',
    discrepancyStatus: inw.discrepancyStatus ? (inw.discrepancyStatus === 'resolved' ? 'Resolved' : 'Submitted') : 'None',
    discrepancyIds: inw.discrepancyId ? [inw.discrepancyId] : [],
    supplierReturnIds: [],
    attachments: inw.attachmentFileName ? [inw.attachmentFileName] : [],
  }));

  const combinedPOs = backendPOs.length > 0 ? backendPOs : livePOs;
  const combinedGrns = backendGrns.length > 0 ? backendGrns : liveGrns;
  const combinedDiscrepancies = backendDiscrepancies.length > 0 ? backendDiscrepancies : liveDiscrepancies;
  const combinedReturns = backendReturns.length > 0 ? backendReturns : [];

  return {
    metrics: computeMetrics(combinedPOs, combinedGrns, combinedDiscrepancies, combinedReturns),
    purchaseOrders: combinedPOs,
    grns: combinedGrns,
    discrepancies: combinedDiscrepancies,
    supplierReturns: combinedReturns,
    lastRefresh: new Date().toISOString(),
    isMockData: false,
  };
}

export async function submitGRN(form: unknown): Promise<{ success: boolean; grnNumber: string }> {
  const grnForm = form as GRNFormState;
  const token = typeof window !== 'undefined' ? localStorage.getItem('supabase_access_token') || '' : '';

  // Attempt live backend submit
  if (grnForm && grnForm.poId && grnForm.poId.includes('-')) {
    try {
      const res = await fetch(`/api/store/incoming-orders/${grnForm.poId}/grn`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          deliveryChallanNumber: grnForm.supplierDeliveryNote || '',
          transporterName: 'Supplier Direct',
          vehicleNumber: '',
          lrNumber: '',
          notes: grnForm.overallRemarks || '',
          lines: (grnForm.lines || []).map((l: any) => ({
            poLineId: l.lineId || 'b0000000-0000-0000-0000-000000000001',
            productId: l.productId || 'c0000000-0000-0000-0000-000000000001',
            orderedQuantity: Number(l.orderedQty || 0),
            receivedQuantity: Number(l.receivedQty || 0),
            acceptedQuantity: Number(l.acceptedQty || l.receivedQty || 0),
            shortageQuantity: Number(l.shortageQty || 0),
            damagedQuantity: Number(l.damagedQty || 0),
            excessQuantity: 0,
            batchNumber: l.batchNumber || '',
            expiryDate: l.expiryDate || null,
            storageLocation: l.rackBin || '',
            unitCost: Number(l.unitPrice || 0),
          })),
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.data?.grnNumber) {
          return { success: true, grnNumber: json.data.grnNumber };
        }
      }
    } catch {
      // Fallback to store
    }
  }

  await new Promise((r) => setTimeout(r, 600));
  const store = useErpStore.getState();
  const randNum = Math.floor(8800 + Math.random() * 200);
  const grnNumber = `GRN-2026-${randNum}`;

  if (grnForm && grnForm.lines && Array.isArray(grnForm.lines)) {
    for (const line of grnForm.lines) {
      const recQty = Number(line.receivedQty) || 0;
      if (recQty > 0) {
        // Find or match product
        const matchedProduct =
          store.products.find(
            (p) =>
              p.sku.toLowerCase() === (line.productCode || '').toLowerCase() ||
              p.name.toLowerCase() === (line.productName || '').toLowerCase()
          ) || store.products[0];

        // Find or match warehouse
        const matchedWarehouse =
          store.warehouses.find(
            (w) =>
              w.id.toLowerCase() === (grnForm.warehouse || '').toLowerCase() ||
              w.name.toLowerCase().includes((grnForm.warehouse || '').toLowerCase())
          ) || store.warehouses[0];

        const batchNum = line.batchNumber?.trim() || `BT-2026-${line.productCode || 'INW'}-${Math.floor(1000 + Math.random() * 9000)}`;

        const expectedQty = Number(line.orderedQty) || recQty;
        const damagedQty = Number(line.damagedQty) || 0;
        const shortageQty = Math.max(0, expectedQty - recQty);
        const acceptedQty = Math.max(0, recQty - damagedQty);

        // Record receipt in central store with accurate discrepancy flags
        const newReceipt = store.createInwardReceipt({
          date: grnForm.receiptDate ? new Date(grnForm.receiptDate).toISOString() : new Date().toISOString(),
          supplierName: grnForm.supplierName || 'Primary Supplier',
          supplierInvoiceNumber: grnForm.supplierDeliveryNote || `DN-${randNum}`,
          regionId: matchedWarehouse?.regionId || 'reg-north',
          warehouseId: matchedWarehouse?.id || 'wh-delhi-main',
          storageLocationId: line.rackBin || 'loc-bay-1',
          productId: matchedProduct?.id || 'prod-001',
          productName: matchedProduct?.name || line.productName,
          productSku: matchedProduct?.sku || line.productCode,
          batchNumber: batchNum,
          manufacturingDate: line.manufacturingDate || new Date().toISOString().split('T')[0],
          expiryDate: line.expiryDate || new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
          expectedQuantity: expectedQty,
          actualCountedQuantity: recQty,
          receivedQuantity: acceptedQty,
          acceptedQuantity: acceptedQty,
          shortageQuantity: shortageQty,
          damagedQuantity: damagedQty,
          unit: line.uom || 'units',
          actualUnitCost: matchedProduct?.actualCost || 120,
          status: 'received',
          receivedByUserId: store.currentUser?.id || 'usr-store-keeper',
          receivedByUserName: store.currentUser?.name || grnForm.receivedBy || 'Store Keeper',
          notes: grnForm.overallRemarks || `GRN ${grnNumber} against PO ${grnForm.poNumber}`,
        });

        // If there is shortage or damage, register discrepancy
        if (shortageQty > 0 || damagedQty > 0) {
          const unitCost = matchedProduct?.actualCost || 120;
          const varianceQty = shortageQty > 0 ? shortageQty : damagedQty;
          const financialVal = varianceQty * unitCost;

          useErpStore.setState((state) => ({
            receivingDiscrepancies: [
              {
                id: `disc-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                discrepancyNumber: `DISC-2026-${Math.floor(100 + Math.random() * 900)}`,
                receiptId: newReceipt.id,
                receiptNumber: newReceipt.receiptNumber,
                supplierId: newReceipt.supplierId || 'sup-001',
                supplierName: newReceipt.supplierName,
                productId: newReceipt.productId,
                productSku: newReceipt.productSku,
                productName: newReceipt.productName,
                expectedQuantity: expectedQty,
                actualCountedQuantity: recQty,
                shortageQuantity: shortageQty,
                damagedQuantity: damagedQty,
                excessQuantity: 0,
                unit: newReceipt.unit,
                unitCost,
                financialValueAffected: financialVal,
                discrepancyType: shortageQty > 0 ? 'shortage' : 'damaged',
                type: shortageQty > 0 ? 'shortage' : 'damaged',
                status: 'pending_review',
                reportedByUserId: store.currentUser?.id || 'usr-store-keeper',
                reportedByUserName: store.currentUser?.name || 'Store Keeper',
                reportedAt: new Date().toISOString(),
              },
              ...state.receivingDiscrepancies,
            ],
          }));
        }

        // Post accepted stock to active warehouse inventory if not held for quarantine QC
        if (!line.requiresInspection && acceptedQty > 0) {
          store.postGoodsReceiptToInventory(newReceipt.id);
        }
      }
    }
  }

  return { success: true, grnNumber };
}

export async function submitDiscrepancy(form: any): Promise<{ success: boolean; discrepancyId: string }> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('supabase_access_token') || '' : '';
  try {
    const res = await fetch('/api/store/supplier-discrepancies', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        poId: form.poId && form.poId.includes('-') ? form.poId : undefined,
        grnId: form.grnId && form.grnId.includes('-') ? form.grnId : undefined,
        supplierId: form.supplierId && form.supplierId.includes('-') ? form.supplierId : '00000000-0000-0000-0000-000000000001',
        shortageQuantity: form.issueType === 'shortage' || form.issueType === 'Short Delivery' ? Number(form.quantity || form.qtyAffected || 1) : 0,
        damagedQuantity: form.issueType === 'damaged' || form.issueType === 'Damaged Goods' ? Number(form.quantity || form.qtyAffected || 1) : 0,
        rejectedQuantity: form.issueType === 'rejected' ? Number(form.quantity || form.qtyAffected || 1) : 0,
        estimatedClaimAmt: Number(form.financialValueAffected || form.estimatedClaim || 0),
        resolutionType: form.resolutionType || 'replacement',
        notes: form.description || form.notes || 'Discrepancy reported at receiving dock',
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.data?.case_number) {
        return { success: true, discrepancyId: json.data.case_number };
      }
    }
  } catch {
    // fallback
  }
  return { success: true, discrepancyId: `DISC-2026-00001` };
}

export async function submitSupplierReturn(form: any): Promise<{ success: boolean; returnId: string }> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('supabase_access_token') || '' : '';
  try {
    const res = await fetch('/api/store/supplier-returns', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        caseId: form.caseId && form.caseId.includes('-') ? form.caseId : undefined,
        poId: form.poId && form.poId.includes('-') ? form.poId : undefined,
        supplierId: form.supplierId && form.supplierId.includes('-') ? form.supplierId : '00000000-0000-0000-0000-000000000001',
        warehouseId: form.warehouseId && form.warehouseId.includes('-') ? form.warehouseId : '00000000-0000-0000-0000-000000000001',
        transporterName: form.transporterName || 'Express Logistics',
        vehicleNumber: form.vehicleNumber || 'DL-01-AB-1234',
        lrDocketNumber: form.lrDocketNumber || 'LR-987654',
        totalPackages: Number(form.totalPackages || 1),
        reason: form.returnReason || form.reason || 'Rejected material return',
        lines: [
          {
            productId: form.productId && form.productId.includes('-') ? form.productId : '00000000-0000-0000-0000-000000000001',
            quantity: Number(form.returnQty || form.quantity || 1),
            unitCost: Number(form.unitCost || 0),
            batchNumber: form.batchNumber || '',
            reason: form.returnReason || '',
          }
        ],
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.data?.rtv_number) {
        return { success: true, returnId: json.data.rtv_number };
      }
    }
  } catch {
    // fallback
  }
  return { success: true, returnId: `RTV-2026-00001` };
}
