-- =============================================================================
-- full_organization_seed.sql
-- Complete, idempotent, production-grade Organization, Employees, Credentials,
-- Master Catalog, Warehouses, Commercial Chain, Service Assets & Ledger Seed
--
-- Organization: ApexFlow Manufacturing & Technologies Ltd (team_id: APEX-2026)
-- All 14 enterprise personas provisioned in erp.users + erp.hr_employees
-- with salted scrypt password hashes and complete RBAC permissions.
-- Zero hardcoded passwords or credentials remain in the frontend application.
-- =============================================================================

-- 1. Ensure Primary Organization
insert into erp.organizations (team_id, name, legal_name, gstin, plan_code, currency, timezone)
values (
  'APEX-2026',
  'ApexFlow Manufacturing & Technologies Ltd',
  'ApexFlow Manufacturing & Technologies Pvt Ltd',
  '29AABCA4821M1Z5',
  'Enterprise',
  'INR',
  'Asia/Kolkata'
)
on conflict (team_id) do update
  set name = excluded.name,
      legal_name = excluded.legal_name,
      gstin = excluded.gstin,
      plan_code = excluded.plan_code;

-- 2. Billing Profile & Bank Account (Migration 038 & 046)
insert into erp.company_profiles (
  org_id, legal_name, brand_name, gstin, pan, cin, registered_address,
  primary_bank_name, primary_account_no, primary_ifsc, invoice_prefix, fy_start_month, is_active
)
select
  o.id,
  'ApexFlow Manufacturing & Technologies Pvt Ltd',
  'ApexFlow Industrial',
  '29AABCA4821M1Z5',
  'AABCA4821M',
  'U29100TG2020PTC140812',
  'Plot 42, Phase II, IDA Cherlapally Industrial Estate, Hyderabad, Telangana - 500051',
  'Kotak Mahindra Bank',
  '741188220099',
  'KKBK0000642',
  'INV',
  4,
  true
from erp.organizations o where o.team_id = 'APEX-2026'
on conflict (org_id, gstin) do nothing;

insert into erp.billing_identities (
  org_id, legal_name, trade_name, pan, cin, registered_address, city, state, state_code, pincode,
  phone, email, website, signatory_title, is_default, is_active
)
select
  o.id,
  'ApexFlow Manufacturing & Technologies Pvt Ltd',
  'ApexFlow Industrial',
  'AABCA4821M',
  'U29100TG2020PTC140812',
  'Plot 42, Phase II, IDA Cherlapally Industrial Estate',
  'Hyderabad',
  'Telangana',
  '36',
  '500051',
  '+91 40 2726 4400',
  'billing@apexflow-erp.com',
  'https://apexflow-erp.com',
  'Director & Authorized Signatory',
  true,
  true
from erp.organizations o
where o.team_id = 'APEX-2026'
  and not exists (select 1 from erp.billing_identities b where b.org_id = o.id and b.pan = 'AABCA4821M');

insert into erp.bank_accounts (
  org_id, account_name, account_number, ifsc_code, bank_name, branch,
  opening_balance, current_balance, is_primary, status
)
select
  o.id,
  'ApexFlow Manufacturing & Technologies Pvt Ltd',
  '741188220099',
  'KKBK0000642',
  'Kotak Mahindra Bank',
  'Secunderabad Corporate Branch',
  4500000.00,
  5840000.00,
  true,
  'active'
from erp.organizations o where o.team_id = 'APEX-2026'
on conflict (org_id, account_number) do nothing;

-- 3. Document Sequences (FY 26-27)
insert into erp.document_sequences (org_id, doc_type, fy, last_number)
select o.id, dt.code, '26-27', 0
from erp.organizations o
cross join erp.doc_types dt
where o.team_id = 'APEX-2026'
on conflict (org_id, doc_type, fy) do nothing;

-- 4. Regions & Warehouses
insert into erp.regions (org_id, code, name, state)
select o.id, r.code, r.name, r.state
from erp.organizations o
cross join (values
  ('REG-HYD',   'Hyderabad & Deccan Hub',  'Telangana'),
  ('REG-WEST',  'Mumbai & Western Depot',  'Maharashtra'),
  ('REG-NORTH', 'Delhi NCR & North Hub',   'Delhi')
) as r(code, name, state)
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.warehouses (org_id, region_id, code, name, address, is_active)
select o.id, reg.id, w.code, w.name, w.address, true
from erp.organizations o
join (values
  ('REG-HYD',   'WH-HYD-01', 'Hyderabad Central Depot',   'Plot 42, IDA Cherlapally, Hyderabad 500051'),
  ('REG-WEST',  'WH-BOM-01', 'Bhiwandi Logistics Park',   'Unit 14, Bhiwandi Hub, Thane 421302'),
  ('REG-NORTH', 'WH-DEL-01', 'Okhla Industrial Depot',    'Block B-19, Okhla Phase III, New Delhi 110020')
) as w(reg_code, code, name, address) on true
join erp.regions reg on reg.org_id = o.id and reg.code = w.reg_code
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

-- 5. All Core Departments & Designations
insert into erp.departments (org_id, code, name, is_active)
select o.id, d.code, d.name, true
from erp.organizations o
cross join (values
  ('ADM',  'Admin'),
  ('FIN',  'Finance & Accounts'),
  ('SLS',  'Sales'),
  ('STR',  'Store'),
  ('MKT',  'Marketing'),
  ('SVC',  'Service'),
  ('HR',   'Human Resources')
) as d(code, name)
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, des.code, des.name, des.level
from erp.organizations o
join (values
  ('ADM', 'ADM-EXEC', 'Executive Administrator',  'Lead'),
  ('FIN', 'FIN-CTRL', 'Finance Controller',       'Lead'),
  ('FIN', 'FIN-ACC',  'Ledger Accountant',        'Mid'),
  ('HR',  'HR-MGR',   'HR Manager',               'Lead'),
  ('STR', 'STR-KPR',  'Store Keeper',             'Mid'),
  ('SLS', 'SLS-MGR',  'Sales Manager',            'Lead'),
  ('SLS', 'SLS-COO',  'Coordinator',              'Mid'),
  ('SLS', 'SLS-SEN',  'Senior',                   'Senior'),
  ('SLS', 'SLS-JUN',  'Junior',                   'Junior'),
  ('MKT', 'MKT-MGR',  'Manager',                  'Lead'),
  ('MKT', 'MKT-SEN',  'Senior',                   'Senior'),
  ('MKT', 'MKT-JUN',  'Junior',                   'Junior'),
  ('SVC', 'SVC-MGR',  'Service Manager',          'Lead'),
  ('SVC', 'SVC-ENG',  'Engineer',                 'Mid')
) as des(dept_code, code, name, level) on true
join erp.departments d on d.org_id = o.id and d.code = des.dept_code
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

-- 6. Enterprise Users (with salted scrypt hashes — password verified on /api/auth/login)
insert into erp.users (
  org_id, employee_code, name, email, phone, role_id, sub_role,
  department_id, designation_id, region_id, warehouse_id, status, joined_on, password_hash
)
select
  o.id,
  u.emp_code,
  u.full_name,
  lower(u.email),
  u.phone,
  r.id,
  u.sub_role,
  d.id,
  des.id,
  reg.id,
  wh.id,
  'active',
  '2025-04-01'::date,
  'scrypt$67a15fb1237adbe4d3b1151b8b2ad900$a6c25ee4fad664f8b6a40bf2719a635fafa9ae3f2da036ad3ae5f4271237225fdce94f1dc8fa4a156e61a953093f3eeb85621f10e081493581ad4fd44acb3771'
from erp.organizations o
join (values
  ('EMP-001', 'Rajesh Verma',       'rajesh.verma@apexflow-erp.com',   '+91 98490 10001', 'admin',             'admin',               'ADM', 'ADM-EXEC', 'REG-HYD',   'WH-HYD-01'),
  ('EMP-002', 'Suresh Singhania',   'cfo@apexflow-erp.com',            '+91 98490 10002', 'finance',           'finance_manager',     'FIN', 'FIN-CTRL', 'REG-HYD',   null),
  ('EMP-003', 'Rohan Sharma',       'accountant@apexflow-erp.com',     '+91 98200 10003', 'accountant',        'accountant',          'FIN', 'FIN-ACC',  'REG-WEST',  null),
  ('EMP-004', 'Suman Rao',          'hr@apexflow-erp.com',             '+91 98490 10004', 'hr_manager',        'hr_manager',          'HR',  'HR-MGR',   'REG-HYD',   null),
  ('EMP-005', 'Devendra Rawat',     'store.south@apexflow-erp.com',    '+91 98110 10005', 'store_manager',     'store_keeper',        'STR', 'STR-KPR',  'REG-HYD',   'WH-HYD-01'),
  ('EMP-006', 'Venkatesh Iyer',     'store.west@apexflow-erp.com',     '+91 98110 10006', 'store_manager',     'store_keeper',        'STR', 'STR-KPR',  'REG-WEST',  'WH-BOM-01'),
  ('EMP-007', 'Ananya Roy',         'sales.manager@apexflow-erp.com',  '+91 98200 10007', 'sales_manager',     'sales_manager',       'SLS', 'SLS-MGR',  'REG-HYD',   null),
  ('EMP-008', 'Sneha Patil',        'sales.coord@apexflow-erp.com',    '+91 98200 10008', 'sales_coordinator', 'sales_coordinator',   'SLS', 'SLS-COO',  'REG-WEST',  null),
  ('EMP-009', 'Vikram Mehta',       'vikram.sales@apexflow-erp.com',   '+91 98200 10009', 'sales',             'sales_rep',           'SLS', 'SLS-SEN',  'REG-HYD',   null),
  ('EMP-010', 'Aditya Joshi',       'aditya.sales@apexflow-erp.com',   '+91 98200 10010', 'junior_sales',      'junior_sales',        'SLS', 'SLS-JUN',  'REG-NORTH', null),
  ('EMP-011', 'Meera Iyer',         'marketing.mgr@apexflow-erp.com',  '+91 98450 10011', 'marketing_manager', 'marketing_manager',   'MKT', 'MKT-MGR',  'REG-HYD',   null),
  ('EMP-012', 'Rohit Menon',        'marketing.sen@apexflow-erp.com',  '+91 98450 10012', 'marketing_senior',  'marketing_senior',    'MKT', 'MKT-SEN',  'REG-WEST',  null),
  ('EMP-013', 'Ananya Rao',         'marketing.jun@apexflow-erp.com',  '+91 98450 10013', 'marketing_junior',  'marketing_junior',    'MKT', 'MKT-JUN',  'REG-NORTH', null),
  ('EMP-014', 'Deepak Chawla',      'service@apexflow-erp.com',        '+91 98180 10014', 'service_manager',   'manager',             'SVC', 'SVC-MGR',  'REG-HYD',   null)
) as u(emp_code, full_name, email, phone, role_code, sub_role, dept_code, des_code, reg_code, wh_code) on true
join erp.roles r on r.org_id = o.id and r.code = u.role_code
left join erp.departments d on d.org_id = o.id and d.code = u.dept_code
left join erp.designations des on des.org_id = o.id and des.code = u.des_code
left join erp.regions reg on reg.org_id = o.id and reg.code = u.reg_code
left join erp.warehouses wh on wh.org_id = o.id and wh.code = u.wh_code
where o.team_id = 'APEX-2026'
on conflict (org_id, email) do update
  set password_hash = coalesce(erp.users.password_hash, excluded.password_hash),
      sub_role = coalesce(erp.users.sub_role, excluded.sub_role),
      role_id = excluded.role_id,
      region_id = excluded.region_id,
      warehouse_id = excluded.warehouse_id;

-- 7. Security Profiles & Employee HR Records (1:1 linked)
insert into erp.user_security_profiles (org_id, user_id, mfa_enabled, mfa_enforced)
select u.org_id, u.id, false, false
from erp.users u
join erp.organizations o on o.id = u.org_id and o.team_id = 'APEX-2026'
on conflict (user_id) do nothing;

insert into erp.hr_employees (
  org_id, user_id, first_name, last_name, phone, joining_date,
  employment_type, employee_status, department_id, designation_id, work_location
)
select
  u.org_id,
  u.id,
  split_part(u.name, ' ', 1),
  coalesce(nullif(substring(u.name from position(' ' in u.name) + 1), ''), 'Staff'),
  u.phone,
  coalesce(u.joined_on, '2025-04-01'::date),
  'Full-time',
  'Active',
  u.department_id,
  u.designation_id,
  coalesce(reg.name, 'Headquarters')
from erp.users u
join erp.organizations o on o.id = u.org_id and o.team_id = 'APEX-2026'
left join erp.regions reg on reg.id = u.region_id
where not exists (select 1 from erp.hr_employees e where e.user_id = u.id);

-- 8. HR Salary Structures, Leave Types, Leave Balances & Attendance with Sales POA
insert into erp.hr_salary_structures (
  org_id, employee_id, effective_from, currency, annual_ctc, basic, hra, allowances, deductions, employer_pf, status
)
select
  e.org_id,
  e.id,
  '2026-04-01'::date,
  'INR',
  case when u.employee_code in ('EMP-001','EMP-002') then 1800000 when u.employee_code in ('EMP-004','EMP-007','EMP-011','EMP-014') then 1440000 else 840000 end,
  case when u.employee_code in ('EMP-001','EMP-002') then 75000 when u.employee_code in ('EMP-004','EMP-007','EMP-011','EMP-014') then 60000 else 35000 end,
  case when u.employee_code in ('EMP-001','EMP-002') then 37500 when u.employee_code in ('EMP-004','EMP-007','EMP-011','EMP-014') then 30000 else 17500 end,
  15000,
  3600,
  1800,
  'Active'
from erp.hr_employees e
join erp.users u on u.id = e.user_id
join erp.organizations o on o.id = e.org_id and o.team_id = 'APEX-2026'
on conflict (org_id, employee_id, effective_from) do nothing;

insert into erp.hr_leave_types (org_id, code, name, allocation_days, paid, carry_forward, requires_approval, color)
select o.id, lt.code, lt.name, lt.days, true, lt.carry, true, lt.color
from erp.organizations o
cross join (values
  ('CL', 'Casual Leave', 12.0, false, '#6366f1'),
  ('SL', 'Sick Leave',   10.0, false, '#ef4444'),
  ('PL', 'Privilege Leave', 15.0, true, '#10b981')
) as lt(code, name, days, carry, color)
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.hr_leave_balances (org_id, employee_id, leave_type_id, year, allocated, used, pending)
select e.org_id, e.id, lt.id, 2026, lt.allocation_days, 1.0, 0
from erp.hr_employees e
join erp.organizations o on o.id = e.org_id and o.team_id = 'APEX-2026'
join erp.hr_leave_types lt on lt.org_id = o.id
on conflict (org_id, employee_id, leave_type_id, year) do nothing;

insert into erp.hr_attendance (
  org_id, employee_id, attendance_date, check_in, status, hours, note, source,
  plan_of_action, plan_of_action_items, plan_status, poa_progress_percent, targets
)
select
  e.org_id,
  e.id,
  current_date,
  now() - interval '3 hours',
  'Present',
  3.0,
  'Checked in at Regional Hub',
  'Web',
  'Execute client product demonstrations in Cherlapally cluster, submit revised quotation QT-2026-0001, and follow up on overdue receivables.',
  '[{"id":"poa-1","task":"Client Visit: Deccan Heavy Engineering","targetMetric":"1 Visit","completed":true},{"id":"poa-2","task":"Follow-up Calls: Warm Industrial Leads","targetMetric":"8 Calls","completed":false}]'::jsonb,
  'partially_completed',
  50.00,
  '{"visits":2,"calls":8,"quotations":2,"collections":125000}'::jsonb
from erp.hr_employees e
join erp.users u on u.id = e.user_id and u.employee_code = 'EMP-009'
join erp.organizations o on o.id = e.org_id and o.team_id = 'APEX-2026'
on conflict (org_id, employee_id, attendance_date) do nothing;

-- 9. Products Catalog, Inventory Batches & Warehouses Stock
insert into erp.products (org_id, code, name, category, uom, standard_price, floor_price, track_expiry, status)
select o.id, p.code, p.name, p.category, p.uom, p.std_price, p.floor_price, p.exp_flag, 'active'
from erp.organizations o
cross join (values
  ('HV-25-IND', 'ApexFlow HV25 High-Pressure Hydraulic Valve', 'Hydraulics & Fluid Control', 'Nos', 18500.00, 15200.00, false),
  ('FP-40-PNE', 'ApexFlow FP40 Pneumatic Rotary Actuator',      'Pneumatic Automation',       'Nos', 24000.00, 19800.00, false),
  ('DM-60-CNC', 'ApexFlow DM60 Precision CNC Spindle Module',   'CNC Drive Modules',          'Nos', 86000.00, 74000.00, false),
  ('FG-20-LUB', 'Food-Grade Synthetic Bearing Coolant (20L)',   'Industrial Consumables',     'Can',  6800.00,  5600.00, true),
  ('HT-12-SEL', 'High-Temp Hydraulic Seal Overhaul Kit',        'Spare Parts & Seals',        'Kit',  4200.00,  3400.00, false),
  ('CH-50-COT', 'Epoxy Industrial Protective Polymer (25Kg)',   'Specialty Coatings',         'Drum', 12500.00, 10200.00, true)
) as p(code, name, category, uom, std_price, floor_price, exp_flag)
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.product_batches (
  org_id, batch_number, product_id, warehouse_id, location_bin,
  manufacturing_date, expiry_date, quantity_on_hand, quantity_reserved, quantity_dispatched, actual_unit_cost, status
)
select
  o.id,
  'BCH-2026-' || p.code,
  p.id,
  wh.id,
  'BAY-A-01',
  '2026-08-01'::date,
  case when p.track_expiry then '2027-07-31'::date else null end,
  120,
  10,
  15,
  round(p.floor_price * 0.78, 2),
  'active'
from erp.organizations o
join erp.products p on p.org_id = o.id
join erp.warehouses wh on wh.org_id = o.id and wh.code = 'WH-HYD-01'
where o.team_id = 'APEX-2026'
on conflict (org_id, batch_number, warehouse_id) do nothing;

-- 10. Suppliers & Customers
insert into erp.suppliers (org_id, code, name, phone, email, gstin)
select o.id, s.code, s.name, s.phone, s.email, s.gstin
from erp.organizations o
cross join (values
  ('SUP-001', 'Bharat Precision Forgings Ltd',  '+91 20 6612 3300', 'orders@bharatforgings.in',   '27AABCB4410M1Z9'),
  ('SUP-002', 'Meenakshi Hydraulics & Alloys',  '+91 44 2625 9910', 'dispatch@meenakshialloys.in', '33AABCM7721E1Z4'),
  ('SUP-003', 'chemTech Polymer Distributors',  '+91 22 4019 8820', 'supply@chemtechpoly.in',     '27AAACC9102K1Z1')
) as s(code, name, phone, email, gstin)
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.customers (
  org_id, code, name, company, phone, email, gstin, address, city, state, industry, region_id, owner_user_id, credit_limit, status
)
select
  o.id, c.code, c.name, c.company, c.phone, c.email, c.gstin, c.address, c.city, c.state, c.industry,
  reg.id, u.id, c.credit_limit, 'active'
from erp.organizations o
join (values
  ('CUS-0001', 'Deccan Heavy Engineering Ltd',  'Deccan Heavy Engineering Ltd',  '+91 40 2309 4411', 'procurement@deccanheavy.in', '36AABCD8812N1Z7', 'Plot 18, Balanagar Industrial Area', 'Hyderabad', 'Telangana', 'Heavy Machinery', 'REG-HYD', 1500000.00),
  ('CUS-0002', 'Western Precision Automotive',  'Western Precision Automotive',  '+91 20 2740 2290', 'sourcing@westernprecision.in','27AABCW9011P1Z2', 'MIDC Chakan Phase III',             'Pune',      'Maharashtra','Automotive OEM',  'REG-WEST',2500000.00),
  ('CUS-0003', 'Godavari Food Processing Unit', 'Godavari Food Processing Pvt',  '+91 88 1224 5500', 'plants@godavarifoods.in',    '37AABCG5519L1Z8', 'IDA Dowleswaram',                   'Rajahmundry','Andhra Pradesh','Food Processing','REG-HYD', 800000.00),
  ('CUS-0004', 'Northern Steel & Rollings',     'Northern Steel & Rollings Ltd', '+91 11 4501 7788', 'buyers@northernsteel.in',    '07AABCN3391K1Z5', 'Bawana Industrial Sector 2',        'New Delhi', 'Delhi',     'Steel & Metallurgy','REG-NORTH',1200000.00)
) as c(code, name, company, phone, email, gstin, address, city, state, industry, reg_code, credit_limit) on true
join erp.regions reg on reg.org_id = o.id and reg.code = c.reg_code
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-009'
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

-- 11. Marketing Campaigns, Offers & Qualified Leads
insert into erp.mkt_campaigns (
  org_id, code, name, objective, channel, audience, start_date, end_date, budget, spend, status, owner_user_id
)
select
  o.id, 'CMP-2026-001', 'Q3 Industrial Hydraulic Automation Drive',
  'Acquire OEM manufacturers upgrading hydraulic control lines across South and West India.',
  'Trade', 'Factory Plant Heads & OEM Procurement Directors',
  '2026-10-01'::date, '2026-12-31'::date, 450000.00, 185000.00, 'Active', u.id
from erp.organizations o
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-011'
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.mkt_leads (
  org_id, code, name, company, phone, email, city, state, industry, source, source_category,
  campaign_id, product_id, assigned_to, generated_by, status, priority, notes
)
select
  o.id, l.code, l.name, l.company, l.phone, l.email, l.city, l.state, l.industry, 'Industrial Expo', 'Trade Marketing',
  cmp.id, prod.id, assignee.id, creator.id, l.status, l.priority, l.notes
from erp.organizations o
join erp.mkt_campaigns cmp on cmp.org_id = o.id and cmp.code = 'CMP-2026-001'
join erp.products prod on prod.org_id = o.id and prod.code = 'HV-25-IND'
join erp.users creator on creator.org_id = o.id and creator.employee_code = 'EMP-013'
join erp.users assignee on assignee.org_id = o.id and assignee.employee_code = 'EMP-009'
join (values
  ('LD-2026-0001', 'Karan Malhotra', 'Sahyadri Machines Pvt Ltd', '+91 98220 55411', 'karan@sahyadrimachines.in', 'Pune', 'Maharashtra', 'Industrial Machinery', 'Sent to Sales', 'High',   'Qualified for 25 units HV25 valves; handed over to Senior Sales.'),
  ('LD-2026-0002', 'Lakshmi Narayanan', 'Kaveri Precision Castings', '+91 98401 33890', 'lakshmi@kavericast.in', 'Coimbatore', 'Tamil Nadu', 'Foundry & Castings', 'Qualified', 'Medium', 'Scheduled product technical datasheet walkthrough.')
) as l(code, name, company, phone, email, city, state, industry, status, priority, notes) on true
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

-- 12. Commercial Chain: Quotation -> Sales Order -> Invoice -> Payment -> Dispatch
insert into erp.quotations (org_id, code, customer_id, sales_user_id, status, valid_until, total_amount)
select o.id, 'QT-2026-0001', c.id, u.id, 'accepted', current_date + 30, 525100.00
from erp.organizations o
join erp.customers c on c.org_id = o.id and c.code = 'CUS-0001'
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-009'
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.sales_orders (org_id, code, customer_id, quotation_id, sales_user_id, status, order_date, discount_percent, total_amount)
select o.id, 'SO-2026-0001', c.id, q.id, u.id, 'confirmed', current_date - 5, 5.00, 525100.00
from erp.organizations o
join erp.customers c on c.org_id = o.id and c.code = 'CUS-0001'
join erp.quotations q on q.org_id = o.id and q.code = 'QT-2026-0001'
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-009'
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.invoices (org_id, code, customer_id, sales_order_id, status, issue_date, due_date, total_amount)
select o.id, 'INV-2026-0001', c.id, so.id, 'partially_paid', current_date - 3, current_date + 27, 525100.00
from erp.organizations o
join erp.customers c on c.org_id = o.id and c.code = 'CUS-0001'
join erp.sales_orders so on so.org_id = o.id and so.code = 'SO-2026-0001'
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.payments (org_id, code, customer_id, method, amount, reference, created_by)
select o.id, 'PAY-2026-0001', c.id, 'NEFT / RTGS', 300000.00, 'UTR-KKBK2026991842', u.id
from erp.organizations o
join erp.customers c on c.org_id = o.id and c.code = 'CUS-0001'
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-002'
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.payment_allocations (org_id, payment_id, invoice_id, amount)
select o.id, p.id, inv.id, 300000.00
from erp.organizations o
join erp.payments p on p.org_id = o.id and p.code = 'PAY-2026-0001'
join erp.invoices inv on inv.org_id = o.id and inv.code = 'INV-2026-0001'
where o.team_id = 'APEX-2026'
  and not exists (select 1 from erp.payment_allocations pa where pa.payment_id = p.id and pa.invoice_id = inv.id);

insert into erp.customer_dispatches (
  org_id, dispatch_number, sales_order_id, warehouse_id, carrier_name, vehicle_number, tracking_number, status, total_packages, notes, dispatched_by
)
select
  o.id, 'DSP-2026-0001', so.id, wh.id, 'SafeExpress Industrial Freight', 'TS09UB4821', 'SFX-99401288', 'dispatched', 4,
  'Dispatched under FEFO batch control with signed delivery challan.', u.id
from erp.organizations o
join erp.sales_orders so on so.org_id = o.id and so.code = 'SO-2026-0001'
join erp.warehouses wh on wh.org_id = o.id and wh.code = 'WH-HYD-01'
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-005'
where o.team_id = 'APEX-2026'
on conflict (org_id, dispatch_number) do nothing;

-- 13. Store Procurement, GRN & Operational Expenses
insert into erp.purchase_orders (
  org_id, code, supplier_id, warehouse_id, status, order_date, expected_arrival_date, total_amount, transporter_name, vehicle_number, lr_number, notes, created_by
)
select
  o.id, 'PO-2026-0001', s.id, wh.id, 'received', current_date - 10, current_date - 2, 420000.00,
  'TCI Freight', 'MH04DK7712', 'LR-2026-8812', 'Replenishment batch for HV25 & FP40 industrial control units', u.id
from erp.organizations o
join erp.suppliers s on s.org_id = o.id and s.code = 'SUP-001'
join erp.warehouses wh on wh.org_id = o.id and wh.code = 'WH-HYD-01'
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-001'
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.goods_receipt_notes (
  org_id, grn_number, purchase_order_id, warehouse_id, supplier_delivery_ref, transporter_name, vehicle_number, lr_number, received_by, status, notes
)
select
  o.id, 'GRN-2026-0001', po.id, wh.id, 'BPF-INV-9021', 'TCI Freight', 'MH04DK7712', 'LR-2026-8812', u.id, 'verified',
  'All units inspected and cleared for pricing review by Finance/Admin.'
from erp.organizations o
join erp.purchase_orders po on po.org_id = o.id and po.code = 'PO-2026-0001'
join erp.warehouses wh on wh.org_id = o.id and wh.code = 'WH-HYD-01'
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-005'
where o.team_id = 'APEX-2026'
on conflict (org_id, grn_number) do nothing;

insert into erp.store_charges (
  org_id, charge_number, warehouse_id, charge_category, reference_type, reference_id,
  vendor_name, amount, tax_amount, total_amount, remarks, status
)
select
  o.id, 'EXP-STR-0001', wh.id, 'freight', 'grn', grn.id,
  'TCI Freight Logistics', 8500.00, 1530.00, 10030.00, 'Inbound freight & dock unloading charges for GRN-2026-0001', 'submitted'
from erp.organizations o
join erp.warehouses wh on wh.org_id = o.id and wh.code = 'WH-HYD-01'
join erp.goods_receipt_notes grn on grn.org_id = o.id and grn.grn_number = 'GRN-2026-0001'
where o.team_id = 'APEX-2026'
on conflict (org_id, charge_number) do nothing;

-- 14. Service Machinery Assets & Spare Parts Requisition
insert into erp.customer_machinery (
  org_id, customer_id, machine_serial_number, model_name, manufacturer,
  installation_date, warranty_start_date, warranty_end_date, is_under_warranty,
  amc_status, amc_start_date, amc_end_date, operating_location, notes
)
select
  o.id, c.id, 'APX-MAC-2026-8801', 'ApexFlow CNC-DM60 Automated Cell', 'ApexFlow Industrial',
  '2026-02-15'::date, '2026-02-15'::date, '2027-02-14'::date, true,
  'active', '2026-02-15'::date, '2027-02-14'::date, 'Balanagar Plant Bay 3, Hyderabad', 'Quarterly preventive maintenance enabled'
from erp.organizations o
join erp.customers c on c.org_id = o.id and c.code = 'CUS-0001'
where o.team_id = 'APEX-2026'
on conflict (org_id, machine_serial_number) do nothing;

insert into erp.service_spare_parts_requests (
  org_id, request_number, service_ticket_id, technician_name, warehouse_id, status, urgency, notes, requested_by
)
select
  o.id, 'SPR-2026-0001', 'SR-2026-001', 'Deepak Chawla', wh.id, 'pending', 'Medium',
  'Scheduled preventive seal kit replacement at Deccan Heavy Engineering', u.id
from erp.organizations o
join erp.warehouses wh on wh.org_id = o.id and wh.code = 'WH-HYD-01'
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-014'
where o.team_id = 'APEX-2026'
on conflict (org_id, request_number) do nothing;

-- 15. Finance Chart of Accounts & Sample Posted Journal Entry
insert into erp.chart_of_accounts (org_id, code, name, type, category, opening_balance, current_balance, is_reconciled, is_active)
select o.id, a.code, a.name, a.type, a.cat, a.bal, a.bal, true, true
from erp.organizations o
cross join (values
  ('1010', 'Kotak Corporate Bank A/c',   'asset',     'Cash & Bank',        5840000.00),
  ('1120', 'Accounts Receivable (A/R)',  'asset',     'Current Assets',      225100.00),
  ('1210', 'Finished Goods Inventory',   'asset',     'Inventory Assets',   2450000.00),
  ('2010', 'Accounts Payable (A/P)',     'liability', 'Current Liabilities', 420000.00),
  ('2210', 'Output GST Payable (18%)',   'liability', 'Statutory Tax',        80100.00),
  ('4010', 'Industrial Equipment Sales', 'revenue',   'Operating Revenue',  2480000.00),
  ('5010', 'Freight & Warehouse Ops',    'expense',   'Operating Expenses',   94500.00)
) as a(code, name, type, cat, bal)
where o.team_id = 'APEX-2026'
on conflict (org_id, code) do nothing;

insert into erp.journal_entries (
  org_id, voucher_number, entry_date, reference_type, reference_id, description, total_debit, total_credit, status, created_by
)
select
  o.id, 'JV-2026-0001', current_date - 3, 'sales_invoice', 'INV-2026-0001',
  'Sales revenue & GST recognition for INV-2026-0001 (Deccan Heavy Engineering Ltd)', 525100.00, 525100.00, 'posted', u.id
from erp.organizations o
join erp.users u on u.org_id = o.id and u.employee_code = 'EMP-003'
where o.team_id = 'APEX-2026'
on conflict (org_id, voucher_number) do nothing;
