-- =============================================================================
-- SEED PHASE 3: Inventory — Batches, Stock Movements, POs, GRNs, Dispatches
-- =============================================================================

DO $$
DECLARE
  v_org_id    uuid;
  v_noida_wh  uuid;
  v_mumbai_wh uuid;
  v_devendra  uuid;
  v_priya     uuid;
  v_rajesh    uuid;
  v_suresh    uuid;
  p1 uuid; p2 uuid; p3 uuid; p4 uuid; p5 uuid;
  p6 uuid; p7 uuid; p8 uuid; p9 uuid; p10 uuid;
  s1 uuid; s2 uuid;
  o1 uuid; o4 uuid;
  po1 uuid; po2 uuid;
  grn1 uuid;
  b1 uuid; b2 uuid; b3 uuid; b4 uuid; b5 uuid; b6 uuid;
BEGIN
  SELECT id INTO v_org_id    FROM erp.organizations WHERE team_id='APEX-2026';
  SELECT id INTO v_noida_wh  FROM erp.warehouses WHERE org_id=v_org_id AND code='NOIDA-HUB';
  SELECT id INTO v_mumbai_wh FROM erp.warehouses WHERE org_id=v_org_id AND code='MUMBAI-HUB';
  SELECT id INTO v_devendra  FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-004';
  SELECT id INTO v_priya     FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-006';
  SELECT id INTO v_rajesh    FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-001';
  SELECT id INTO v_suresh    FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-007';
  SELECT id INTO p1  FROM erp.products WHERE org_id=v_org_id AND code='PRIMER-500';
  SELECT id INTO p2  FROM erp.products WHERE org_id=v_org_id AND code='PRIMER-1L';
  SELECT id INTO p3  FROM erp.products WHERE org_id=v_org_id AND code='PAINT-EXT-4L';
  SELECT id INTO p4  FROM erp.products WHERE org_id=v_org_id AND code='PAINT-INT-4L';
  SELECT id INTO p5  FROM erp.products WHERE org_id=v_org_id AND code='PUTTY-5KG';
  SELECT id INTO p6  FROM erp.products WHERE org_id=v_org_id AND code='PUTTY-20KG';
  SELECT id INTO p7  FROM erp.products WHERE org_id=v_org_id AND code='THINNER-1L';
  SELECT id INTO p8  FROM erp.products WHERE org_id=v_org_id AND code='ENAMEL-1L';
  SELECT id INTO p9  FROM erp.products WHERE org_id=v_org_id AND code='WOOD-COAT-1L';
  SELECT id INTO p10 FROM erp.products WHERE org_id=v_org_id AND code='WATERPROOF-4L';
  SELECT id INTO s1  FROM erp.suppliers WHERE org_id=v_org_id AND code='SUP-001';
  SELECT id INTO s2  FROM erp.suppliers WHERE org_id=v_org_id AND code='SUP-002';
  SELECT id INTO o1  FROM erp.sales_orders WHERE org_id=v_org_id AND code='ORD-2026-00001';
  SELECT id INTO o4  FROM erp.sales_orders WHERE org_id=v_org_id AND code='ORD-2026-00004';

  -- -----------------------------------------------------------------------
  -- Purchase Orders
  -- -----------------------------------------------------------------------
  INSERT INTO erp.purchase_orders (org_id,code,supplier_id,warehouse_id,status,order_date,expected_arrival_date,total_amount,created_by) VALUES
    (v_org_id,'PO-2026-00001',s1,v_noida_wh, 'received',  '2026-09-01','2026-09-15',285000.00,v_rajesh),
    (v_org_id,'PO-2026-00002',s2,v_mumbai_wh,'sent',      '2026-11-01','2026-11-20',142000.00,v_rajesh)
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO po1 FROM erp.purchase_orders WHERE org_id=v_org_id AND code='PO-2026-00001';
  SELECT id INTO po2 FROM erp.purchase_orders WHERE org_id=v_org_id AND code='PO-2026-00002';

  INSERT INTO erp.purchase_order_lines (org_id,purchase_order_id,product_id,quantity,received_quantity,unit_price,tax_rate,net_amount) VALUES
    (v_org_id,po1,p1,500,500,320.00,18,188800.00),
    (v_org_id,po1,p3,100,100,1300.00,18,153400.00),
    (v_org_id,po2,p4,80, 0,  1150.00,18,108560.00),
    (v_org_id,po2,p5,200,0,  260.00, 18, 61360.00)
  ON CONFLICT DO NOTHING;

  -- -----------------------------------------------------------------------
  -- GRN
  -- -----------------------------------------------------------------------
  INSERT INTO erp.goods_receipt_notes (org_id,grn_number,purchase_order_id,warehouse_id,supplier_delivery_ref,received_by,received_at,status) VALUES
    (v_org_id,'GRN-2026-00001',po1,v_noida_wh,'HDFC-DEL-20260915',v_devendra,'2026-09-15 10:00:00','verified')
  ON CONFLICT (org_id,grn_number) DO NOTHING;

  SELECT id INTO grn1 FROM erp.goods_receipt_notes WHERE org_id=v_org_id AND grn_number='GRN-2026-00001';

  INSERT INTO erp.goods_receipt_lines (org_id,grn_id,product_id,ordered_quantity,received_quantity,accepted_quantity,batch_number,expiry_date,unit_cost) VALUES
    (v_org_id,grn1,p1,500,500,500,'B-PRIMER500-001','2028-09-15',320.00),
    (v_org_id,grn1,p3,100,98, 98, 'B-PAINTEXT-001', '2027-09-15',1300.00)
  ON CONFLICT DO NOTHING;

  -- -----------------------------------------------------------------------
  -- Product Batches (live inventory)
  -- -----------------------------------------------------------------------
  INSERT INTO erp.product_batches (org_id,batch_number,product_id,warehouse_id,manufacturing_date,expiry_date,quantity_on_hand,quantity_reserved,quantity_dispatched,actual_unit_cost,status) VALUES
    (v_org_id,'B-PRIMER500-001',p1,v_noida_wh, '2026-03-15','2028-09-15',350,50, 100,320.00,'active'),
    (v_org_id,'B-PRIMER1L-001', p2,v_noida_wh, '2026-04-01','2028-10-01',200,20, 30, 580.00,'active'),
    (v_org_id,'B-PAINTEXT-001', p3,v_noida_wh, '2026-03-20','2027-09-15',80, 10, 18, 1300.00,'active'),
    (v_org_id,'B-PAINTINT-001', p4,v_noida_wh, '2026-04-10','2027-10-10',120,15, 0,  1150.00,'active'),
    (v_org_id,'B-PUTTY5-001',   p5,v_noida_wh, '2026-05-01','2027-05-01',300,30, 0,  260.00,'active'),
    (v_org_id,'B-PUTTY20-001',  p6,v_noida_wh, '2026-05-01','2027-05-01',150,0,  0,  850.00,'active'),
    (v_org_id,'B-THINNER-001',  p7,v_noida_wh, '2026-06-01',null,        180,0,  0,  130.00,'active'),
    (v_org_id,'B-ENAMEL-001',   p8,v_noida_wh, '2026-06-15',null,        90, 0,  0,  440.00,'active'),
    (v_org_id,'B-PAINTEXT-MUM', p3,v_mumbai_wh,'2026-04-01','2027-10-01',60, 0,  0,  1300.00,'active'),
    (v_org_id,'B-PUTTY5-MUM',   p5,v_mumbai_wh,'2026-05-15','2027-05-15',200,0,  0,  260.00,'active')
  ON CONFLICT (org_id,batch_number,warehouse_id) DO NOTHING;

  SELECT id INTO b1 FROM erp.product_batches WHERE org_id=v_org_id AND batch_number='B-PRIMER500-001';
  SELECT id INTO b2 FROM erp.product_batches WHERE org_id=v_org_id AND batch_number='B-PAINTEXT-001';

  -- -----------------------------------------------------------------------
  -- Stock Movements
  -- -----------------------------------------------------------------------
  INSERT INTO erp.stock_movements (org_id,product_id,warehouse_id,movement_type,quantity,reference_type,reference_id,occurred_at,created_by) VALUES
    (v_org_id,p1,v_noida_wh,'inward',  500,'grn',  grn1,'2026-09-15 10:30:00',v_devendra),
    (v_org_id,p3,v_noida_wh,'inward',  98, 'grn',  grn1,'2026-09-15 10:30:00',v_devendra),
    (v_org_id,p1,v_noida_wh,'outward', 100,'order',o1,  '2026-10-03 09:00:00',v_devendra),
    (v_org_id,p3,v_noida_wh,'outward', 18, 'order',o1,  '2026-10-03 09:00:00',v_devendra),
    (v_org_id,p4,v_noida_wh,'outward', 40, 'order',o4,  '2026-10-07 11:00:00',v_devendra)
  ON CONFLICT DO NOTHING;

  -- -----------------------------------------------------------------------
  -- Customer Dispatches
  -- -----------------------------------------------------------------------
  INSERT INTO erp.customer_dispatches (org_id,dispatch_number,sales_order_id,warehouse_id,carrier_name,vehicle_number,status,dispatched_by,dispatched_at) VALUES
    (v_org_id,'DSP-2026-00001',o1,v_noida_wh, 'BlueDart Logistics','DL 01 AB 1234','dispatched',v_devendra,'2026-10-03 09:00:00'),
    (v_org_id,'DSP-2026-00002',o4,v_mumbai_wh,'DTDC Courier',      'MH 02 CD 5678','delivered', v_priya,   '2026-10-07 11:00:00')
  ON CONFLICT (org_id,dispatch_number) DO NOTHING;

  -- Dispatch lines
  INSERT INTO erp.customer_dispatch_lines (org_id,dispatch_id,product_id,batch_id,batch_number,quantity,uom)
  SELECT v_org_id,d.id,p1,b1,'B-PRIMER500-001',100,'Tin'
  FROM erp.customer_dispatches d WHERE d.org_id=v_org_id AND d.dispatch_number='DSP-2026-00001'
  ON CONFLICT DO NOTHING;

  INSERT INTO erp.customer_dispatch_lines (org_id,dispatch_id,product_id,batch_id,batch_number,quantity,uom)
  SELECT v_org_id,d.id,p3,b2,'B-PAINTEXT-001',18,'Tin'
  FROM erp.customer_dispatches d WHERE d.org_id=v_org_id AND d.dispatch_number='DSP-2026-00001'
  ON CONFLICT DO NOTHING;

  -- -----------------------------------------------------------------------
  -- Inventory Adjustments
  -- -----------------------------------------------------------------------
  INSERT INTO erp.inventory_adjustments (org_id,adjustment_number,warehouse_id,product_id,batch_number,adjustment_type,variance_quantity,unit_cost,financial_impact,reason,status,adjusted_by) VALUES
    (v_org_id,'ADJ-2026-00001',v_noida_wh,p1,'B-PRIMER500-001','shrinkage',-5,320.00,-1600.00,'Physical count variance Oct cycle count','approved',v_devendra),
    (v_org_id,'ADJ-2026-00002',v_noida_wh,p3,'B-PAINTEXT-001', 'damage',   -2,1300.00,-2600.00,'2 tins damaged during stacking','approved',v_devendra)
  ON CONFLICT (org_id,adjustment_number) DO NOTHING;

  RAISE NOTICE 'Phase 3 seed complete.';
END $$;
