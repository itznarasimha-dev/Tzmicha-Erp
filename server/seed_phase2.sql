-- =============================================================================
-- SEED PHASE 2: Products, Suppliers, Customers, Sales Orders, Invoices
-- =============================================================================

DO $$
DECLARE
  v_org_id   uuid;
  v_north_id uuid;
  v_west_id  uuid;
  v_south_id uuid;
  v_vikram   uuid;
  v_amit     uuid;
  v_rahul    uuid;
  -- product ids
  p1 uuid; p2 uuid; p3 uuid; p4 uuid; p5 uuid;
  p6 uuid; p7 uuid; p8 uuid; p9 uuid; p10 uuid;
  -- supplier ids
  s1 uuid; s2 uuid;
  -- customer ids
  c1 uuid; c2 uuid; c3 uuid; c4 uuid; c5 uuid; c6 uuid;
  -- order ids
  o1 uuid; o2 uuid; o3 uuid; o4 uuid; o5 uuid;
  -- invoice ids
  i1 uuid; i2 uuid; i3 uuid;
BEGIN
  SELECT id INTO v_org_id   FROM erp.organizations WHERE team_id='APEX-2026';
  SELECT id INTO v_north_id FROM erp.regions WHERE org_id=v_org_id AND code='NORTH';
  SELECT id INTO v_west_id  FROM erp.regions WHERE org_id=v_org_id AND code='WEST';
  SELECT id INTO v_south_id FROM erp.regions WHERE org_id=v_org_id AND code='SOUTH';
  SELECT id INTO v_vikram   FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-002';
  SELECT id INTO v_amit     FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-005';
  SELECT id INTO v_rahul    FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-013';

  -- -----------------------------------------------------------------------
  -- Products
  -- -----------------------------------------------------------------------
  INSERT INTO erp.products (org_id,code,name,category,uom,standard_price,floor_price,status,track_expiry) VALUES
    (v_org_id,'PRIMER-500',   'Primer 500ml',         'Primer',  'Tin',   450.00,  360.00,'active',false),
    (v_org_id,'PRIMER-1L',    'Primer 1 Litre',       'Primer',  'Tin',   820.00,  650.00,'active',false),
    (v_org_id,'PAINT-EXT-4L', 'Exterior Paint 4L',    'Paint',   'Tin',  1850.00, 1480.00,'active',true),
    (v_org_id,'PAINT-INT-4L', 'Interior Paint 4L',    'Paint',   'Tin',  1650.00, 1320.00,'active',true),
    (v_org_id,'PUTTY-5KG',    'Wall Putty 5kg',       'Putty',   'Bag',   380.00,  300.00,'active',true),
    (v_org_id,'PUTTY-20KG',   'Wall Putty 20kg',      'Putty',   'Bag',  1200.00,  960.00,'active',true),
    (v_org_id,'THINNER-1L',   'Thinner 1 Litre',      'Thinner', 'Tin',   180.00,  140.00,'active',false),
    (v_org_id,'ENAMEL-1L',    'Enamel Paint 1L',      'Enamel',  'Tin',   620.00,  490.00,'active',false),
    (v_org_id,'WOOD-COAT-1L', 'Wood Coating 1L',      'Coating', 'Tin',   780.00,  620.00,'active',false),
    (v_org_id,'WATERPROOF-4L','Waterproof Coat 4L',   'Coating', 'Tin',  2100.00, 1680.00,'active',true)
  ON CONFLICT (org_id,code) DO NOTHING;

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

  -- -----------------------------------------------------------------------
  -- Suppliers
  -- -----------------------------------------------------------------------
  INSERT INTO erp.suppliers (org_id,code,name,phone,email,gstin) VALUES
    (v_org_id,'SUP-001','Hindustan Chemicals Pvt Ltd','+91 22 4001 0001','orders@hindchem.in','27AABCH1234M1ZK'),
    (v_org_id,'SUP-002','Apex Raw Materials Co',      '+91 40 4002 0002','supply@apexraw.in', '36AABCA5678M1ZK')
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO s1 FROM erp.suppliers WHERE org_id=v_org_id AND code='SUP-001';
  SELECT id INTO s2 FROM erp.suppliers WHERE org_id=v_org_id AND code='SUP-002';

  -- -----------------------------------------------------------------------
  -- Customers
  -- -----------------------------------------------------------------------
  INSERT INTO erp.customers (org_id,code,name,company,phone,email,gstin,city,state,region_id,owner_user_id,credit_limit,status) VALUES
    (v_org_id,'CUST-001','Ramesh Builders',      'Ramesh Builders Pvt Ltd',  '+91 98200 11001','ramesh@rbuild.in',  '09AABCR1234M1ZK','Noida',    'Uttar Pradesh',v_north_id,v_vikram,500000.00,'active'),
    (v_org_id,'CUST-002','Delhi Paint House',    'Delhi Paint House',        '+91 98200 11002','info@dph.in',       '07AABCD5678M1ZK','New Delhi', 'Delhi',        v_north_id,v_vikram,300000.00,'active'),
    (v_org_id,'CUST-003','Sharma Constructions', 'Sharma Constructions Ltd', '+91 98200 11003','sharma@scl.in',     '09AABCS9012M1ZK','Ghaziabad','Uttar Pradesh',v_north_id,v_vikram,200000.00,'active'),
    (v_org_id,'CUST-004','Mumbai Decor World',   'Mumbai Decor World',       '+91 98200 11004','info@mdw.in',       '27AABCM3456M1ZK','Mumbai',   'Maharashtra',  v_west_id, v_amit,  400000.00,'active'),
    (v_org_id,'CUST-005','Pune Hardware Hub',    'Pune Hardware Hub',        '+91 98200 11005','pune@phh.in',       '27AABCP7890M1ZK','Pune',     'Maharashtra',  v_west_id, v_amit,  250000.00,'active'),
    (v_org_id,'CUST-006','Chennai Paints Co',    'Chennai Paints Co',        '+91 98200 11006','info@cpc.in',       '33AABCC2345M1ZK','Chennai',  'Tamil Nadu',   v_south_id,v_rahul, 350000.00,'active')
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO c1 FROM erp.customers WHERE org_id=v_org_id AND code='CUST-001';
  SELECT id INTO c2 FROM erp.customers WHERE org_id=v_org_id AND code='CUST-002';
  SELECT id INTO c3 FROM erp.customers WHERE org_id=v_org_id AND code='CUST-003';
  SELECT id INTO c4 FROM erp.customers WHERE org_id=v_org_id AND code='CUST-004';
  SELECT id INTO c5 FROM erp.customers WHERE org_id=v_org_id AND code='CUST-005';
  SELECT id INTO c6 FROM erp.customers WHERE org_id=v_org_id AND code='CUST-006';

  -- -----------------------------------------------------------------------
  -- Sales Orders
  -- -----------------------------------------------------------------------
  INSERT INTO erp.sales_orders (org_id,code,customer_id,sales_user_id,status,order_date,discount_percent,total_amount) VALUES
    (v_org_id,'ORD-2026-00001',c1,v_vikram,'dispatched',   '2026-10-01',5.00, 92250.00),
    (v_org_id,'ORD-2026-00002',c2,v_vikram,'reserved',     '2026-10-15',3.00, 47970.00),
    (v_org_id,'ORD-2026-00003',c3,v_vikram,'pending_discount_approval','2026-11-01',12.00,38500.00),
    (v_org_id,'ORD-2026-00004',c4,v_amit,  'dispatched',   '2026-10-05',0.00, 74000.00),
    (v_org_id,'ORD-2026-00005',c5,v_amit,  'draft',        '2026-11-10',0.00, 28600.00)
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO o1 FROM erp.sales_orders WHERE org_id=v_org_id AND code='ORD-2026-00001';
  SELECT id INTO o2 FROM erp.sales_orders WHERE org_id=v_org_id AND code='ORD-2026-00002';
  SELECT id INTO o3 FROM erp.sales_orders WHERE org_id=v_org_id AND code='ORD-2026-00003';
  SELECT id INTO o4 FROM erp.sales_orders WHERE org_id=v_org_id AND code='ORD-2026-00004';
  SELECT id INTO o5 FROM erp.sales_orders WHERE org_id=v_org_id AND code='ORD-2026-00005';

  -- -----------------------------------------------------------------------
  -- Invoices
  -- -----------------------------------------------------------------------
  INSERT INTO erp.invoices (org_id,code,customer_id,sales_order_id,status,issue_date,due_date,subtotal,tax_amount,total_amount) VALUES
    (v_org_id,'INV-2026-00001',c1,o1,'paid',           '2026-10-02','2026-11-01', 78178.00,14072.00, 92250.00),
    (v_org_id,'INV-2026-00002',c2,o2,'issued',         '2026-10-16','2026-11-15', 40652.00, 7318.00, 47970.00),
    (v_org_id,'INV-2026-00003',c4,o4,'partially_paid', '2026-10-06','2026-11-05', 62712.00,11288.00, 74000.00)
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO i1 FROM erp.invoices WHERE org_id=v_org_id AND code='INV-2026-00001';
  SELECT id INTO i2 FROM erp.invoices WHERE org_id=v_org_id AND code='INV-2026-00002';
  SELECT id INTO i3 FROM erp.invoices WHERE org_id=v_org_id AND code='INV-2026-00003';

  -- -----------------------------------------------------------------------
  -- Payments
  -- -----------------------------------------------------------------------
  INSERT INTO erp.payments (org_id,code,customer_id,method,amount,paid_at,reference,created_by) VALUES
    (v_org_id,'PAY-2026-00001',c1,'Bank Transfer',92250.00,'2026-10-20 10:30:00','NEFT/HDFC/20261020',v_vikram),
    (v_org_id,'PAY-2026-00002',c4,'UPI',          40000.00,'2026-10-25 14:00:00','UPI/ICICI/20261025',v_amit)
  ON CONFLICT (org_id,code) DO NOTHING;

  -- Payment allocations
  INSERT INTO erp.payment_allocations (org_id,payment_id,invoice_id,amount)
  SELECT v_org_id, p.id, i1, 92250.00
  FROM erp.payments p
  WHERE p.org_id=v_org_id AND p.code='PAY-2026-00001'
    AND NOT EXISTS (
      SELECT 1 FROM erp.payment_allocations pa WHERE pa.payment_id = p.id AND pa.invoice_id = i1
    );

  INSERT INTO erp.payment_allocations (org_id,payment_id,invoice_id,amount)
  SELECT v_org_id, p.id, i3, 40000.00
  FROM erp.payments p
  WHERE p.org_id=v_org_id AND p.code='PAY-2026-00002'
    AND NOT EXISTS (
      SELECT 1 FROM erp.payment_allocations pa WHERE pa.payment_id = p.id AND pa.invoice_id = i3
    );

  RAISE NOTICE 'Phase 2 seed complete.';
END $$;
