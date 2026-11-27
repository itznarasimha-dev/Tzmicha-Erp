-- =============================================================================
-- SEED PHASE 5: Marketing, Finance, Approvals, Notifications, Audit Logs
-- =============================================================================

DO $$
DECLARE
  v_org_id  uuid;
  v_rajesh  uuid; v_vikram uuid; v_ananya uuid; v_devendra uuid;
  v_amit    uuid; v_suresh uuid; v_ravi   uuid; v_kavya   uuid;
  v_arjun   uuid; v_neha   uuid;
  p1 uuid; p3 uuid; p4 uuid; p5 uuid;
  c1 uuid; c2 uuid; c3 uuid; c4 uuid;
  o3 uuid;
  noida_wh uuid;
  north_id uuid; south_id uuid;
  camp1 uuid; lead1 uuid; lead2 uuid; lead3 uuid;
  src1 uuid;
BEGIN
  SELECT id INTO v_org_id   FROM erp.organizations WHERE team_id='APEX-2026';
  SELECT id INTO v_rajesh   FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-001';
  SELECT id INTO v_vikram   FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-002';
  SELECT id INTO v_ananya   FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-003';
  SELECT id INTO v_devendra FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-004';
  SELECT id INTO v_amit     FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-005';
  SELECT id INTO v_suresh   FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-007';
  SELECT id INTO v_ravi     FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-009';
  SELECT id INTO v_kavya    FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-010';
  SELECT id INTO v_arjun    FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-011';
  SELECT id INTO v_neha     FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-012';
  SELECT id INTO p1  FROM erp.products WHERE org_id=v_org_id AND code='PRIMER-500';
  SELECT id INTO p3  FROM erp.products WHERE org_id=v_org_id AND code='PAINT-EXT-4L';
  SELECT id INTO p4  FROM erp.products WHERE org_id=v_org_id AND code='PAINT-INT-4L';
  SELECT id INTO p5  FROM erp.products WHERE org_id=v_org_id AND code='PUTTY-5KG';
  SELECT id INTO c1  FROM erp.customers WHERE org_id=v_org_id AND code='CUST-001';
  SELECT id INTO c2  FROM erp.customers WHERE org_id=v_org_id AND code='CUST-002';
  SELECT id INTO c3  FROM erp.customers WHERE org_id=v_org_id AND code='CUST-003';
  SELECT id INTO c4  FROM erp.customers WHERE org_id=v_org_id AND code='CUST-004';
  SELECT id INTO o3  FROM erp.sales_orders WHERE org_id=v_org_id AND code='ORD-2026-00003';
  SELECT id INTO noida_wh  FROM erp.warehouses WHERE org_id=v_org_id AND code='NOIDA-HUB';
  SELECT id INTO north_id  FROM erp.regions WHERE org_id=v_org_id AND code='NORTH';
  SELECT id INTO south_id  FROM erp.regions WHERE org_id=v_org_id AND code='SOUTH';

  -- -----------------------------------------------------------------------
  -- Marketing Lead Sources
  -- -----------------------------------------------------------------------
  INSERT INTO erp.mkt_lead_sources (org_id,code,name,category) VALUES
    (v_org_id,'FIELD','Field Visit',    'Field Marketing'),
    (v_org_id,'REF',  'Referral',       'Referral'),
    (v_org_id,'TRADE','Trade Show',     'Trade Marketing'),
    (v_org_id,'WEB',  'Website Enquiry','Website')
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO src1 FROM erp.mkt_lead_sources WHERE org_id=v_org_id AND code='FIELD';

  -- -----------------------------------------------------------------------
  -- Marketing Campaigns
  -- -----------------------------------------------------------------------
  INSERT INTO erp.mkt_campaigns (org_id,code,name,objective,channel,start_date,end_date,budget,spend,status,owner_user_id) VALUES
    (v_org_id,'CMP-2026-0001','Diwali Dealer Push 2026','Increase dealer offtake before Diwali season','Field','2026-09-15','2026-10-25',150000.00,98000.00,'Completed',v_ravi),
    (v_org_id,'CMP-2026-0002','North India Contractor Drive','Onboard 20 new contractors in North region','Field','2026-10-01','2026-12-31',200000.00,45000.00,'Active',v_ravi),
    (v_org_id,'CMP-2026-0003','South Premium Paint Launch','Launch premium exterior paint in South','Trade','2026-11-01','2027-01-31',300000.00,12000.00,'Active',v_kavya)
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO camp1 FROM erp.mkt_campaigns WHERE org_id=v_org_id AND code='CMP-2026-0001';

  -- -----------------------------------------------------------------------
  -- Marketing Leads
  -- -----------------------------------------------------------------------
  INSERT INTO erp.mkt_leads (org_id,code,name,company,phone,city,state,industry,source_id,source,assigned_to,generated_by,status,priority,product_id,next_follow_up) VALUES
    (v_org_id,'LED-2026-00001','Sunil Agarwal',  'Agarwal Paints & Hardware','9810011001','Noida',    'UP',  'Retail Hardware',src1,'Field Visit',v_vikram,v_ananya,'Qualified',    'High',  p3,'2026-11-20 10:00:00'),
    (v_org_id,'LED-2026-00002','Pradeep Mehta',  'Mehta Construction Co',    '9820022002','Gurgaon',  'HR',  'Construction',   src1,'Field Visit',v_vikram,v_ananya,'Interested',   'Medium',p4,'2026-11-25 11:00:00'),
    (v_org_id,'LED-2026-00003','Lakshmi Stores', 'Lakshmi Building Materials','9830033003','Coimbatore','TN', 'Retail Hardware',src1,'Field Visit',v_kavya, v_kavya, 'New',          'Medium',p5,'2026-11-22 09:00:00'),
    (v_org_id,'LED-2026-00004','Rajiv Contractors','Rajiv & Sons Contractors','9840044004','Pune',    'MH',  'Construction',   src1,'Field Visit',v_amit,  v_kavya, 'Contacted',    'High',  p3,'2026-11-18 14:00:00'),
    (v_org_id,'LED-2026-00005','Mohan Traders',  'Mohan Paint Traders',      '9850055005','Delhi',    'DL',  'Retail Hardware',src1,'Field Visit',v_vikram,v_ananya,'Follow-up Required','Low',p1,'2026-12-01 10:00:00')
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO lead1 FROM erp.mkt_leads WHERE org_id=v_org_id AND code='LED-2026-00001';
  SELECT id INTO lead2 FROM erp.mkt_leads WHERE org_id=v_org_id AND code='LED-2026-00002';
  SELECT id INTO lead3 FROM erp.mkt_leads WHERE org_id=v_org_id AND code='LED-2026-00003';

  -- Lead Activities
  INSERT INTO erp.mkt_lead_activities (org_id,lead_id,activity_type,summary,actor_user_id,actor_name,occurred_at) VALUES
    (v_org_id,lead1,'Field Visit',  'Visited store, showed product catalogue, strong interest in Exterior Paint',v_ananya,'Ananya Sharma','2026-11-05 11:00:00'::timestamptz),
    (v_org_id,lead1,'Phone Call',   'Follow-up call, confirmed interest, requested pricing',v_vikram,'Vikram Malhotra','2026-11-10 15:00:00'::timestamptz),
    (v_org_id,lead2,'Field Visit',  'Met site engineer, discussed primer requirements for 3 projects',v_ananya,'Ananya Sharma','2026-11-08 10:00:00'::timestamptz),
    (v_org_id,lead3,'WhatsApp',     'Sent product brochure and price list via WhatsApp',v_kavya,'Kavya Reddy','2026-11-12 09:00:00'::timestamptz)
  ON CONFLICT DO NOTHING;

  -- Field Visits
  INSERT INTO erp.mkt_field_visits (org_id,code,business,contact_name,contact_phone,lead_id,purpose,visit_type,visit_date,location,check_in_at,check_out_at,assigned_to,outcome,status,created_by) VALUES
    (v_org_id,'VIS-2026-00001','Agarwal Paints & Hardware','Sunil Agarwal','9810011001',lead1,'Product demo and pricing discussion','Store Visit','2026-11-05','Shop No 12, Sector 18, Noida','2026-11-05 10:30:00','2026-11-05 12:00:00',v_ananya,'Strong interest in Exterior Paint 4L. Will place trial order of 20 tins.','Completed',v_ananya),
    (v_org_id,'VIS-2026-00002','Mehta Construction Co',   'Pradeep Mehta','9820022002',lead2,'Site visit for primer requirement','Field Visit','2026-11-08','DLF Phase 2, Gurgaon',          '2026-11-08 09:45:00','2026-11-08 11:30:00',v_ananya,'3 active construction sites. Needs 200 tins primer monthly.','Completed',v_ananya),
    (v_org_id,'VIS-2026-00003','Mohan Paint Traders',     'Mohan Kumar', '9850055005',null, 'New dealer onboarding visit',       'Dealer Visit','2026-11-12','Karol Bagh, New Delhi',         '2026-11-12 11:00:00','2026-11-12 12:30:00',v_ananya,'Interested in dealership. Requested credit terms.','Completed',v_ananya)
  ON CONFLICT (org_id,code) DO NOTHING;

  -- Market Surveys
  INSERT INTO erp.mkt_market_surveys (org_id,competitor,region_id,observation,product_feedback,interest,pricing_observation,submitted_by,survey_date) VALUES
    (v_org_id,'Asian Paints',north_id,'Strong shelf presence in Noida hardware stores. 60% shelf share.','Dealers prefer Asian Paints due to brand pull. Our primer priced 8% lower.','Medium','Asian Paints Primer 1L @ ₹890 vs our ₹820',v_ananya,'2026-11-05'),
    (v_org_id,'Berger Paints',north_id,'Berger running dealer scheme — 2% extra margin on bulk orders.','Dealers neutral on quality. Price sensitivity high.','Low','Berger Exterior 4L @ ₹1950 vs our ₹1850',v_ananya,'2026-11-08'),
    (v_org_id,'Pidilite',south_id,'Pidilite Fevicol dominates putty segment in South.','Contractors loyal to Pidilite brand. Need sampling push.','Low','Pidilite Putty 5kg @ ₹420 vs our ₹380',v_kavya,'2026-11-10')
  ON CONFLICT DO NOTHING;

  -- Dealer Prospects
  INSERT INTO erp.mkt_dealer_prospects (org_id,code,business_name,contact_name,phone,city,state,category,stage,owner_user_id,notes,next_follow_up) VALUES
    (v_org_id,'DLR-2026-001','Agarwal Paints & Hardware','Sunil Agarwal','9810011001','Noida',    'UP','Retail Hardware','Interested',v_ananya,'Strong interest. Needs credit terms of 30 days.','2026-11-20'),
    (v_org_id,'DLR-2026-002','Mohan Paint Traders',      'Mohan Kumar', '9850055005','New Delhi', 'DL','Retail Hardware','Contacted', v_ananya,'Visited store. Requested product samples.','2026-12-01'),
    (v_org_id,'DLR-2026-003','Coimbatore Build Mart',    'Rajan S',     '9860066006','Coimbatore','TN','Building Materials','Prospect',v_kavya, 'Cold lead from trade show.','2026-11-25')
  ON CONFLICT (org_id,code) DO NOTHING;

  -- -----------------------------------------------------------------------
  -- Finance: Chart of Accounts
  -- -----------------------------------------------------------------------
  INSERT INTO erp.chart_of_accounts (org_id,code,name,type,category,opening_balance,current_balance) VALUES
    (v_org_id,'1001','Cash & Bank',              'asset',    'Current Asset',  500000.00,  1250000.00),
    (v_org_id,'1002','Accounts Receivable',      'asset',    'Current Asset',  0.00,        74000.00),
    (v_org_id,'1003','Inventory Asset',          'asset',    'Current Asset',  0.00,       850000.00),
    (v_org_id,'2001','Accounts Payable',         'liability','Current Liability',0.00,     142000.00),
    (v_org_id,'2002','GST Payable',              'liability','Tax Liability',  0.00,        25000.00),
    (v_org_id,'3001','Share Capital',            'equity',   'Equity',         5000000.00, 5000000.00),
    (v_org_id,'4001','Sales Revenue',            'revenue',  'Operating Revenue',0.00,     214220.00),
    (v_org_id,'5001','Cost of Goods Sold',       'expense',  'COGS',           0.00,       142000.00),
    (v_org_id,'5002','Salaries & Wages',         'expense',  'Operating Expense',0.00,     628000.00),
    (v_org_id,'5003','Travel & Conveyance',      'expense',  'Operating Expense',0.00,      8350.00),
    (v_org_id,'5004','Marketing & Promotions',   'expense',  'Operating Expense',0.00,     143000.00)
  ON CONFLICT (org_id,code) DO NOTHING;

  -- Tax Rates
  INSERT INTO erp.tax_rates (org_id,code,name,rate,type,is_active) VALUES
    (v_org_id,'GST18','GST 18%',18.00,'GST',true),
    (v_org_id,'GST12','GST 12%',12.00,'GST',true),
    (v_org_id,'GST5', 'GST 5%', 5.00, 'GST',true),
    (v_org_id,'TDS10','TDS 10%',10.00,'TDS',true)
  ON CONFLICT (org_id,code) DO NOTHING;

  -- Bank Accounts
  INSERT INTO erp.bank_accounts (org_id,account_name,account_number,ifsc_code,bank_name,branch,opening_balance,current_balance,is_primary,status) VALUES
    (v_org_id,'ApexFlow Current Account','50100123456789','HDFC0001234','HDFC Bank','Sector 18 Noida',500000.00,1250000.00,true,'active'),
    (v_org_id,'ApexFlow Savings Account','38001234567890','SBIN0001234','State Bank of India','Connaught Place Delhi',100000.00,185000.00,false,'active')
  ON CONFLICT (org_id,account_number) DO NOTHING;

  -- Company Profile
  INSERT INTO erp.company_profiles (org_id,legal_name,brand_name,gstin,pan,registered_address,invoice_prefix,fy_start_month) VALUES
    (v_org_id,'ApexFlow Manufacturing Pvt Ltd','ApexFlow','36AABCT1332M1ZK','AABCT1332M','Plot 45, IDA Phase II, Cherlapally, Hyderabad - 500051','INV',4)
  ON CONFLICT (org_id,gstin) DO NOTHING;

  -- Accounting Periods
  INSERT INTO erp.accounting_periods (org_id,period_name,start_date,end_date,is_locked) VALUES
    (v_org_id,'2026-04','2026-04-01','2026-04-30',true),
    (v_org_id,'2026-05','2026-05-01','2026-05-31',true),
    (v_org_id,'2026-06','2026-06-01','2026-06-30',true),
    (v_org_id,'2026-07','2026-07-01','2026-07-31',true),
    (v_org_id,'2026-08','2026-08-01','2026-08-31',true),
    (v_org_id,'2026-09','2026-09-01','2026-09-30',true),
    (v_org_id,'2026-10','2026-10-01','2026-10-31',true),
    (v_org_id,'2026-11','2026-11-01','2026-11-30',false)
  ON CONFLICT (org_id,period_name) DO NOTHING;

  -- -----------------------------------------------------------------------
  -- Approval Requests (discount exception for ORD-2026-00003)
  -- -----------------------------------------------------------------------
  INSERT INTO erp.approval_requests (org_id,entity_type,entity_id,title,stage,status,requested_by,assigned_role,amount,approved_percent,payload) VALUES
    (v_org_id,'mkt_discount',o3,'Discount Exception: ORD-2026-00003 — 12% requested (limit 8%)','manager','Pending',v_vikram,'admin',38500.00,12.00,
     '{"order_code":"ORD-2026-00003","customer":"Sharma Constructions","requested_percent":12,"rep_limit":8,"reason":"Bulk order commitment for 3 sites"}'::jsonb)
  ON CONFLICT DO NOTHING;

  -- -----------------------------------------------------------------------
  -- Notifications
  -- -----------------------------------------------------------------------
  INSERT INTO erp.notifications (org_id,user_id,recipient_role,title,message,type,is_read) VALUES
    (v_org_id,v_rajesh,  'admin',  'Discount Approval Required','ORD-2026-00003 from Vikram Malhotra requires 12% discount approval (limit: 8%)','warning',false),
    (v_org_id,v_vikram,  'sales',  'Order Dispatched','ORD-2026-00001 for Ramesh Builders has been dispatched via BlueDart','success',false),
    (v_org_id,v_devendra,'store',  'New Order in Picking Queue','ORD-2026-00002 for Delhi Paint House is ready for dispatch preparation','info',false),
    (v_org_id,v_suresh,  'finance','Invoice Overdue','INV-2026-00002 for Delhi Paint House is due on 2026-11-15','alert',false),
    (v_org_id,null,      'all',    'System Maintenance','Scheduled maintenance on 2026-11-30 02:00–04:00 IST. System will be unavailable.','info',false)
  ON CONFLICT DO NOTHING;

  -- -----------------------------------------------------------------------
  -- Audit Logs
  -- -----------------------------------------------------------------------
  INSERT INTO erp.audit_logs (org_id,actor_user_id,action,entity,entity_id,summary) VALUES
    (v_org_id,v_vikram,  'sales_order.created',  'sales_orders',o3,  'Created ORD-2026-00003 for Sharma Constructions — ₹38,500'),
    (v_org_id,v_devendra,'dispatch.confirmed',   'customer_dispatches',null,'Dispatched DSP-2026-00001 for ORD-2026-00001 via BlueDart'),
    (v_org_id,v_rajesh,  'product.price_updated','products',p3,       'Updated standard price of PAINT-EXT-4L from ₹1800 to ₹1850'),
    (v_org_id,v_neha,    'payroll.approved',     'hr_payroll_runs',null,'Approved payroll run for 2026-10 — Net ₹6,28,000'),
    (v_org_id,v_suresh,  'payment.received',     'payments',null,      'Received ₹92,250 from Ramesh Builders against INV-2026-00001')
  ON CONFLICT DO NOTHING;

  -- -----------------------------------------------------------------------
  -- Company Expenses
  -- -----------------------------------------------------------------------
  INSERT INTO erp.company_expenses (org_id,expense_number,category,description,amount,tax_amount,total_amount,vendor_name,payment_mode,status,created_by) VALUES
    (v_org_id,'EXP-2026-00001','Marketing','Diwali dealer gift hampers — 50 units',42000.00,7560.00,49560.00,'Gift World Pvt Ltd','Bank Transfer','paid',v_ravi),
    (v_org_id,'EXP-2026-00002','Travel',   'Sales team North India tour — Oct 2026',28000.00,0.00,28000.00,'Self','Cash','paid',v_vikram),
    (v_org_id,'EXP-2026-00003','Office',   'Printer cartridges and stationery',3500.00,630.00,4130.00,'Staples India','UPI','approved',v_neha)
  ON CONFLICT (org_id,expense_number) DO NOTHING;

  -- -----------------------------------------------------------------------
  -- Marketing Targets
  -- -----------------------------------------------------------------------
  INSERT INTO erp.marketing_targets (org_id,user_id,period_start,period_end,metric,target_value,achieved_value,unit) VALUES
    (v_org_id,v_ananya,'2026-11-01','2026-11-30','visits',   20,14,'count'),
    (v_org_id,v_ananya,'2026-11-01','2026-11-30','leads',    10,5, 'count'),
    (v_org_id,v_kavya, '2026-11-01','2026-11-30','visits',   15,8, 'count'),
    (v_org_id,v_kavya, '2026-11-01','2026-11-30','leads',    8, 3, 'count'),
    (v_org_id,v_vikram,'2026-11-01','2026-11-30','revenue',  500000,214220,'INR'),
    (v_org_id,v_amit,  '2026-11-01','2026-11-30','revenue',  400000,74000, 'INR')
  ON CONFLICT (org_id,user_id,period_start,period_end,metric) DO NOTHING;

  -- Wallet Accounts (field marketing advances)
  INSERT INTO erp.wallet_accounts (org_id,user_id,currency,balance) VALUES
    (v_org_id,v_ananya,'INR',3500.00),
    (v_org_id,v_kavya, 'INR',2000.00),
    (v_org_id,v_vikram,'INR',5000.00)
  ON CONFLICT (org_id,user_id) DO NOTHING;

  RAISE NOTICE 'Phase 5 seed complete.';
END $$;
