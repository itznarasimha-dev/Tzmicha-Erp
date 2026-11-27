-- =============================================================================
-- SEED PHASE 1: Organization, Roles, Regions, Warehouses, Users, Products
-- Run this first in Supabase SQL Editor
-- =============================================================================

DO $$
DECLARE
  v_org_id        uuid;
  v_north_id      uuid;
  v_west_id       uuid;
  v_south_id      uuid;
  v_noida_wh      uuid;
  v_mumbai_wh     uuid;
  v_chennai_wh    uuid;
  v_admin_role    uuid;
  v_finance_role  uuid;
  v_acct_role     uuid;
  v_sales_role    uuid;
  v_jr_sales_role uuid;
  v_store_role    uuid;
  v_mkt_mgr_role  uuid;
  v_mkt_sr_role   uuid;
  v_mkt_jr_role   uuid;
  v_svc_role      uuid;
  v_hr_role       uuid;
  v_dept_sales    uuid;
  v_dept_store    uuid;
  v_dept_mkt      uuid;
  v_dept_svc      uuid;
  v_dept_adm      uuid;
  v_dept_hr       uuid;
BEGIN

  -- -----------------------------------------------------------------------
  -- 1. Organization (idempotent)
  -- -----------------------------------------------------------------------
  INSERT INTO erp.organizations (team_id, name, legal_name, gstin, plan_code, currency, timezone, fiscal_year_start_month, is_active)
  VALUES ('APEX-2026','ApexFlow Manufacturing','ApexFlow Manufacturing Pvt Ltd','36AABCT1332M1ZK','Enterprise','INR','Asia/Kolkata',4,true)
  ON CONFLICT (team_id) DO NOTHING;

  SELECT id INTO v_org_id FROM erp.organizations WHERE team_id = 'APEX-2026';

  -- -----------------------------------------------------------------------
  -- 2. Roles
  -- -----------------------------------------------------------------------
  INSERT INTO erp.roles (org_id, code, name, tier, is_system) VALUES
    (v_org_id,'admin',            'Executive Administrator',    1, true),
    (v_org_id,'finance',          'Finance Controller',         1, true),
    (v_org_id,'accountant',       'Ledger Accountant',          3, true),
    (v_org_id,'sales_manager',    'Sales Manager',              1, true),
    (v_org_id,'sales',            'Senior Sales Representative',2, true),
    (v_org_id,'junior_sales',     'Junior Sales Executive',     3, true),
    (v_org_id,'store_manager',    'Store Keeper & Warehouse',   2, true),
    (v_org_id,'marketing_manager','Marketing Manager',          1, true),
    (v_org_id,'marketing_senior', 'Senior Marketing Executive', 2, true),
    (v_org_id,'marketing_junior', 'Junior Marketing Executive', 3, true),
    (v_org_id,'service_manager',  'Service Operations Lead',    1, true),
    (v_org_id,'service',          'Service Engineer',           3, true),
    (v_org_id,'hr_manager',       'HR & People Manager',        1, true),
    (v_org_id,'employee',         'Employee',                   4, true)
  ON CONFLICT (org_id, code) DO NOTHING;

  SELECT id INTO v_admin_role    FROM erp.roles WHERE org_id=v_org_id AND code='admin';
  SELECT id INTO v_finance_role  FROM erp.roles WHERE org_id=v_org_id AND code='finance';
  SELECT id INTO v_acct_role     FROM erp.roles WHERE org_id=v_org_id AND code='accountant';
  SELECT id INTO v_sales_role    FROM erp.roles WHERE org_id=v_org_id AND code='sales';
  SELECT id INTO v_jr_sales_role FROM erp.roles WHERE org_id=v_org_id AND code='junior_sales';
  SELECT id INTO v_store_role    FROM erp.roles WHERE org_id=v_org_id AND code='store_manager';
  SELECT id INTO v_mkt_mgr_role  FROM erp.roles WHERE org_id=v_org_id AND code='marketing_manager';
  SELECT id INTO v_mkt_sr_role   FROM erp.roles WHERE org_id=v_org_id AND code='marketing_senior';
  SELECT id INTO v_mkt_jr_role   FROM erp.roles WHERE org_id=v_org_id AND code='marketing_junior';
  SELECT id INTO v_svc_role      FROM erp.roles WHERE org_id=v_org_id AND code='service_manager';
  SELECT id INTO v_hr_role       FROM erp.roles WHERE org_id=v_org_id AND code='hr_manager';

  -- -----------------------------------------------------------------------
  -- 3. Departments
  -- -----------------------------------------------------------------------
  INSERT INTO erp.departments (org_id, code, name) VALUES
    (v_org_id,'SLS','Sales'),
    (v_org_id,'STR','Store'),
    (v_org_id,'MKT','Marketing'),
    (v_org_id,'SVC','Service'),
    (v_org_id,'ADM','Admin & Finance'),
    (v_org_id,'HR', 'Human Resources')
  ON CONFLICT (org_id, code) DO NOTHING;

  SELECT id INTO v_dept_sales FROM erp.departments WHERE org_id=v_org_id AND code='SLS';
  SELECT id INTO v_dept_store FROM erp.departments WHERE org_id=v_org_id AND code='STR';
  SELECT id INTO v_dept_mkt   FROM erp.departments WHERE org_id=v_org_id AND code='MKT';
  SELECT id INTO v_dept_svc   FROM erp.departments WHERE org_id=v_org_id AND code='SVC';
  SELECT id INTO v_dept_adm   FROM erp.departments WHERE org_id=v_org_id AND code='ADM';
  SELECT id INTO v_dept_hr    FROM erp.departments WHERE org_id=v_org_id AND code='HR';

  -- -----------------------------------------------------------------------
  -- 4. Regions
  -- -----------------------------------------------------------------------
  INSERT INTO erp.regions (org_id, code, name, state) VALUES
    (v_org_id,'NORTH','North Region','Uttar Pradesh'),
    (v_org_id,'WEST', 'West Region', 'Maharashtra'),
    (v_org_id,'SOUTH','South Region','Tamil Nadu')
  ON CONFLICT (org_id, code) DO NOTHING;

  SELECT id INTO v_north_id FROM erp.regions WHERE org_id=v_org_id AND code='NORTH';
  SELECT id INTO v_west_id  FROM erp.regions WHERE org_id=v_org_id AND code='WEST';
  SELECT id INTO v_south_id FROM erp.regions WHERE org_id=v_org_id AND code='SOUTH';

  -- -----------------------------------------------------------------------
  -- 5. Warehouses
  -- -----------------------------------------------------------------------
  INSERT INTO erp.warehouses (org_id, region_id, code, name, address) VALUES
    (v_org_id, v_north_id,'NOIDA-HUB',   'Noida Central Distribution Hub','Sector 63, Noida, UP 201301'),
    (v_org_id, v_west_id, 'MUMBAI-HUB',  'Mumbai Regional Depot',         'Andheri East, Mumbai, MH 400069'),
    (v_org_id, v_south_id,'CHENNAI-HUB', 'Chennai Southern Depot',        'Ambattur Industrial Estate, Chennai, TN 600058')
  ON CONFLICT (org_id, code) DO NOTHING;

  SELECT id INTO v_noida_wh   FROM erp.warehouses WHERE org_id=v_org_id AND code='NOIDA-HUB';
  SELECT id INTO v_mumbai_wh  FROM erp.warehouses WHERE org_id=v_org_id AND code='MUMBAI-HUB';
  SELECT id INTO v_chennai_wh FROM erp.warehouses WHERE org_id=v_org_id AND code='CHENNAI-HUB';

  -- -----------------------------------------------------------------------
  -- 6. Users (all roles)
  -- -----------------------------------------------------------------------
  INSERT INTO erp.users (org_id, employee_code, name, email, phone, role_id, department_id, region_id, warehouse_id, status, joined_on) VALUES
    (v_org_id,'EMP-001','Rajesh Verma',    'rajesh@apexflow.in',   '+91 98000 00001', v_admin_role,    v_dept_adm,  null,       null,         'active','2022-01-01'),
    (v_org_id,'EMP-002','Vikram Malhotra', 'vikram@apexflow.in',   '+91 98111 00002', v_sales_role,    v_dept_sales,v_north_id, v_noida_wh,   'active','2022-03-15'),
    (v_org_id,'EMP-003','Ananya Sharma',   'ananya@apexflow.in',   '+91 98111 00003', v_mkt_jr_role,   v_dept_mkt,  v_north_id, null,         'active','2022-06-01'),
    (v_org_id,'EMP-004','Devendra Rawat',  'devendra@apexflow.in', '+91 98111 00004', v_store_role,    v_dept_store,v_north_id, v_noida_wh,   'active','2021-11-10'),
    (v_org_id,'EMP-005','Amit Desai',      'amit@apexflow.in',     '+91 98111 00005', v_sales_role,    v_dept_sales,v_west_id,  v_mumbai_wh,  'active','2022-04-01'),
    (v_org_id,'EMP-006','Priya Nair',      'priya@apexflow.in',    '+91 98111 00006', v_store_role,    v_dept_store,v_south_id, v_chennai_wh, 'active','2023-01-15'),
    (v_org_id,'EMP-007','Suresh Iyer',     'suresh@apexflow.in',   '+91 98111 00007', v_finance_role,  v_dept_adm,  null,       null,         'active','2021-08-01'),
    (v_org_id,'EMP-008','Meena Pillai',    'meena@apexflow.in',    '+91 98111 00008', v_acct_role,     v_dept_adm,  null,       null,         'active','2022-09-01'),
    (v_org_id,'EMP-009','Ravi Kumar',      'ravi@apexflow.in',     '+91 98111 00009', v_mkt_mgr_role,  v_dept_mkt,  null,       null,         'active','2021-05-01'),
    (v_org_id,'EMP-010','Kavya Reddy',     'kavya@apexflow.in',    '+91 98111 00010', v_mkt_sr_role,   v_dept_mkt,  v_south_id, null,         'active','2022-07-01'),
    (v_org_id,'EMP-011','Arjun Singh',     'arjun@apexflow.in',    '+91 98111 00011', v_svc_role,      v_dept_svc,  null,       null,         'active','2021-03-01'),
    (v_org_id,'EMP-012','Neha Joshi',      'neha@apexflow.in',     '+91 98111 00012', v_hr_role,       v_dept_hr,   null,       null,         'active','2021-01-15'),
    (v_org_id,'EMP-013','Rahul Gupta',     'rahul@apexflow.in',    '+91 98111 00013', v_jr_sales_role, v_dept_sales,v_west_id,  v_mumbai_wh,  'active','2023-06-01'),
    (v_org_id,'EMP-014','Deepak Sharma',   'deepak@apexflow.in',   '+91 98111 00014', v_svc_role,      v_dept_svc,  v_north_id, null,         'active','2022-11-01')
  ON CONFLICT (org_id, email) DO NOTHING;

  RAISE NOTICE 'Phase 1 seed complete. org_id = %', v_org_id;
END $$;
