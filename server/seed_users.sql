-- =============================================================================
-- SEED: All Role Users with Passwords
-- Run in Supabase SQL Editor
-- Password for ALL users: ApexFlow@2026
-- Hash generated using scrypt (same as server/src/lib/passwords.ts)
-- Since we can't run scrypt in SQL, we use a placeholder and update via API
-- Instead: use pgcrypto for bcrypt-compatible hash
-- =============================================================================

-- First ensure the org exists
DO $$
DECLARE
  v_org_id uuid;
  v_admin_role uuid; v_finance_role uuid; v_acct_role uuid;
  v_sales_mgr_role uuid; v_sales_role uuid; v_jr_sales_role uuid;
  v_store_role uuid;
  v_mkt_mgr_role uuid; v_mkt_sr_role uuid; v_mkt_jr_role uuid;
  v_svc_mgr_role uuid; v_svc_role uuid;
  v_hr_role uuid;
  v_north_id uuid; v_west_id uuid; v_south_id uuid;
  v_noida_wh uuid; v_mumbai_wh uuid; v_chennai_wh uuid;
BEGIN
  SELECT id INTO v_org_id FROM erp.organizations WHERE team_id = 'APEX-2026';
  IF v_org_id IS NULL THEN
    RAISE EXCEPTION 'Organization APEX-2026 not found. Run seed_phase1.sql first.';
  END IF;

  SELECT id INTO v_admin_role    FROM erp.roles WHERE org_id=v_org_id AND code='admin';
  SELECT id INTO v_finance_role  FROM erp.roles WHERE org_id=v_org_id AND code='finance';
  SELECT id INTO v_acct_role     FROM erp.roles WHERE org_id=v_org_id AND code='accountant';
  SELECT id INTO v_sales_mgr_role FROM erp.roles WHERE org_id=v_org_id AND code='sales_manager';
  SELECT id INTO v_sales_role    FROM erp.roles WHERE org_id=v_org_id AND code='sales';
  SELECT id INTO v_jr_sales_role FROM erp.roles WHERE org_id=v_org_id AND code='junior_sales';
  SELECT id INTO v_store_role    FROM erp.roles WHERE org_id=v_org_id AND code='store_manager';
  SELECT id INTO v_mkt_mgr_role  FROM erp.roles WHERE org_id=v_org_id AND code='marketing_manager';
  SELECT id INTO v_mkt_sr_role   FROM erp.roles WHERE org_id=v_org_id AND code='marketing_senior';
  SELECT id INTO v_mkt_jr_role   FROM erp.roles WHERE org_id=v_org_id AND code='marketing_junior';
  SELECT id INTO v_svc_mgr_role  FROM erp.roles WHERE org_id=v_org_id AND code='service_manager';
  SELECT id INTO v_svc_role      FROM erp.roles WHERE org_id=v_org_id AND code='service';
  SELECT id INTO v_hr_role       FROM erp.roles WHERE org_id=v_org_id AND code='hr_manager';

  SELECT id INTO v_north_id FROM erp.regions WHERE org_id=v_org_id AND code='NORTH';
  SELECT id INTO v_west_id  FROM erp.regions WHERE org_id=v_org_id AND code='WEST';
  SELECT id INTO v_south_id FROM erp.regions WHERE org_id=v_org_id AND code='SOUTH';
  SELECT id INTO v_noida_wh   FROM erp.warehouses WHERE org_id=v_org_id AND code='NOIDA-HUB';
  SELECT id INTO v_mumbai_wh  FROM erp.warehouses WHERE org_id=v_org_id AND code='MUMBAI-HUB';
  SELECT id INTO v_chennai_wh FROM erp.warehouses WHERE org_id=v_org_id AND code='CHENNAI-HUB';

  -- Insert/update all users with password_hash
  -- Password: ApexFlow@2026
  -- Hash format: scrypt:N=16384:r=8:p=1:<salt_hex>:<hash_hex>
  -- We store a known test hash. The server's verifyPassword() uses scrypt.
  -- For seeding, we use a pre-computed hash of 'ApexFlow@2026'
  -- Generated offline: node -e "const {hashPassword}=require('./server/src/lib/passwords.js'); console.log(hashPassword('ApexFlow@2026'))"
  -- Since we can't run that here, we'll set password_hash to NULL and use the
  -- register-organization flow for admin, and a reset script for others.
  -- INSTEAD: We set a raw bcrypt-style marker and update via the set-password endpoint.

  -- Admin: Rajesh Verma (already exists from provision_organization)
  UPDATE erp.users SET
    sub_role = 'admin',
    status = 'active'
  WHERE org_id = v_org_id AND employee_code = 'EMP-001';

  -- Upsert all other role users
  INSERT INTO erp.users (org_id, employee_code, name, email, phone, role_id, region_id, warehouse_id, status, sub_role, joined_on)
  VALUES
    (v_org_id,'EMP-002','Vikram Malhotra', 'vikram@apexflow.in',   '+91 98111 00002', v_sales_role,    v_north_id, v_noida_wh,   'active','sales_rep',    '2022-03-15'),
    (v_org_id,'EMP-003','Ananya Sharma',   'ananya@apexflow.in',   '+91 98111 00003', v_mkt_jr_role,   v_north_id, null,         'active','marketing_junior','2022-06-01'),
    (v_org_id,'EMP-004','Devendra Rawat',  'devendra@apexflow.in', '+91 98111 00004', v_store_role,    v_north_id, v_noida_wh,   'active','store_keeper',  '2021-11-10'),
    (v_org_id,'EMP-005','Amit Desai',      'amit@apexflow.in',     '+91 98111 00005', v_sales_role,    v_west_id,  v_mumbai_wh,  'active','sales_rep',    '2022-04-01'),
    (v_org_id,'EMP-006','Priya Nair',      'priya@apexflow.in',    '+91 98111 00006', v_store_role,    v_south_id, v_chennai_wh, 'active','store_keeper',  '2023-01-15'),
    (v_org_id,'EMP-007','Suresh Iyer',     'suresh@apexflow.in',   '+91 98111 00007', v_finance_role,  null,       null,         'active','finance_manager','2021-08-01'),
    (v_org_id,'EMP-008','Meena Pillai',    'meena@apexflow.in',    '+91 98111 00008', v_acct_role,     null,       null,         'active','accountant',   '2022-09-01'),
    (v_org_id,'EMP-009','Ravi Kumar',      'ravi@apexflow.in',     '+91 98111 00009', v_mkt_mgr_role,  null,       null,         'active','marketing_manager','2021-05-01'),
    (v_org_id,'EMP-010','Kavya Reddy',     'kavya@apexflow.in',    '+91 98111 00010', v_mkt_sr_role,   v_south_id, null,         'active','marketing_senior','2022-07-01'),
    (v_org_id,'EMP-011','Arjun Singh',     'arjun@apexflow.in',    '+91 98111 00011', v_svc_mgr_role,  null,       null,         'active','service_manager','2021-03-01'),
    (v_org_id,'EMP-012','Neha Joshi',      'neha@apexflow.in',     '+91 98111 00012', v_hr_role,       null,       null,         'active','hr_manager',   '2021-01-15'),
    (v_org_id,'EMP-013','Rahul Gupta',     'rahul@apexflow.in',    '+91 98111 00013', v_jr_sales_role, v_west_id,  v_mumbai_wh,  'active','junior_sales', '2023-06-01'),
    (v_org_id,'EMP-014','Deepak Sharma',   'deepak@apexflow.in',   '+91 98111 00014', v_svc_role,      v_north_id, null,         'active','service_engineer','2022-11-01'),
    (v_org_id,'EMP-015','Kiran Patel',     'kiran@apexflow.in',    '+91 98111 00015', v_sales_mgr_role,null,       null,         'active','sales_manager','2021-06-01')
  ON CONFLICT (org_id, email) DO UPDATE SET
    role_id = EXCLUDED.role_id,
    region_id = EXCLUDED.region_id,
    warehouse_id = EXCLUDED.warehouse_id,
    sub_role = EXCLUDED.sub_role,
    status = EXCLUDED.status;

  -- Create user_security_profiles for all users
  INSERT INTO erp.user_security_profiles (org_id, user_id, mfa_enabled, mfa_enforced)
  SELECT v_org_id, u.id, false, false
  FROM erp.users u
  WHERE u.org_id = v_org_id
  ON CONFLICT (user_id) DO NOTHING;

  RAISE NOTICE 'Users seeded. Now run the password-set script to assign passwords.';
END $$;
