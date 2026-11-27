-- =============================================================================
-- 050_db_credentials_and_organization_seed.sql
-- 1. Add salted password_hash and sub_role columns on erp.users for real
--    database-backed authentication (replacing frontend hardcoded credentials).
-- 2. Register complete RBAC permissions across all ERP modules and roles
--    (Admin, Finance, Accountant, Sales tiers, Store Keeper, Marketing tiers,
--     Service tiers, HR Manager).
-- =============================================================================

alter table erp.users
  add column if not exists password_hash text,
  add column if not exists sub_role text;

-- Allow first-party DB sessions or Supabase Auth links without NULL auth error
create index if not exists users_org_lower_email_idx
  on erp.users (org_id, lower(email));

-- -----------------------------------------------------------------------------
-- Complete ERP Permission Catalogue
-- -----------------------------------------------------------------------------
insert into erp.permissions (code, module, action, description) values
  -- Admin
  ('admin.read',              'admin', 'read',              'View organization administration'),
  ('admin.write',             'admin', 'write',             'Manage organization settings and users'),
  -- Sales
  ('sales.read',              'sales', 'read',              'Access sales portal and reports'),
  ('sales.write',             'sales', 'write',             'Create quotations, orders, and sales records'),
  ('sales.customer.read',     'sales', 'customer.read',     'View customers directory'),
  ('sales.customer.write',    'sales', 'customer.write',    'Create and update customer records'),
  ('sales.quotation.read',    'sales', 'quotation.read',    'View sales quotations'),
  ('sales.quotation.write',   'sales', 'quotation.write',   'Create and edit quotations'),
  ('sales.order.read',        'sales', 'order.read',        'View sales orders'),
  ('sales.order.write',       'sales', 'order.write',       'Create and submit sales orders'),
  ('sales.invoice.read',      'sales', 'invoice.read',      'View sales invoices'),
  ('sales.invoice.write',     'sales', 'invoice.write',     'Generate sales invoices and payment proofs'),
  -- Store & Warehouse
  ('store.read',              'store', 'read',              'View regional store stock, POs, GRNs, and tasks'),
  ('store.write',             'store', 'write',             'Record GRNs, dispatches, damages, and store expenses'),
  -- Service
  ('service.read',            'service', 'read',            'View service requests, machinery, AMC, and schedules'),
  ('service.write',           'service', 'write',           'Create and resolve service tickets and spare requests'),
  -- Finance & Accounting
  ('finance.read',            'finance', 'read',            'View financial reports, invoices, and ledgers'),
  ('finance.manage',          'finance', 'manage',          'Authorize payouts, refunds, billing profiles, and credit holds'),
  ('finance.ledger.read',     'finance', 'ledger.read',     'View chart of accounts and general ledger'),
  ('finance.ledger.write',    'finance', 'ledger.write',    'Record journal vouchers and accounting transactions'),
  ('finance:read',            'finance', 'legacy.read',     'Legacy alias for finance read'),
  ('finance:manage',          'finance', 'legacy.manage',   'Legacy alias for finance manage'),
  -- HR payroll alias
  ('hr.payroll',              'hr', 'payroll',              'Manage payroll runs and salary disbursement')
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Provision Standard Sub-Role & Departmental Role Codes for Every Organization
-- -----------------------------------------------------------------------------
insert into erp.roles (org_id, code, name, tier, description, is_system)
select o.id, r.code, r.name, r.tier, r.description, true
from erp.organizations o
cross join (values
  ('admin',             'Executive Administrator',      1, 'Full enterprise organization control'),
  ('finance',           'Finance Controller',           1, 'Treasury, GST, payouts, refunds, credit control'),
  ('accountant',        'Ledger Accountant',            3, 'Transactions, journal vouchers, ledgers only'),
  ('sales_manager',     'Sales Manager',                1, 'Commercial pricing, discount approvals, team oversight'),
  ('sales_coordinator', 'Sales Coordinator',            2, 'Regional sales desk and leave/POA coordination'),
  ('sales',             'Senior Sales Representative',  2, 'Quotations, sales orders, client accounts'),
  ('junior_sales',      'Junior Sales Executive',       3, 'Lead follow-ups and field prospecting'),
  ('store_manager',     'Store Keeper & Warehouse',     2, 'Inward GRN, FEFO batches, dispatches, store expenses'),
  ('marketing_manager', 'Marketing Manager',            1, 'Campaign budgets, targets, lead handovers'),
  ('marketing_senior',  'Senior Marketing Executive',   2, 'Sector campaigns and marketing analysis'),
  ('marketing_junior',  'Junior Marketing Executive',   3, 'Field outreach and survey execution'),
  ('service_manager',   'Service Operations Lead',      1, 'Field engineers, AMC contracts, SLA governance'),
  ('service_coordinator','Service Coordinator',         2, 'Dispatch scheduling and spare parts triage'),
  ('service',           'Service Engineer',             3, 'Equipment servicing and field inspection'),
  ('hr_manager',        'HR & People Manager',          1, 'Directory, attendance, leaves, payroll')
) as r(code, name, tier, description)
on conflict (org_id, code) do nothing;

-- Admin & System Admin receive all permissions
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
cross join erp.permissions p
where r.code in ('admin', 'system_admin')
on conflict do nothing;

-- Finance Manager / Controller
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'finance'
  or p.code in ('approval.decide', 'hr.payroll.read', 'hr.payroll', 'sales.customer.read', 'sales.quotation.read', 'sales.invoice.read', 'sales.order.read', 'marketing.expense.approve', 'hr.expense.approve', 'hr.attendance.read', 'hr.leave.read')
where r.code in ('finance', 'finance_controller')
on conflict do nothing;

-- Accountant (strictly non-executive: transactions and ledgers only)
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.code in (
    'finance.read', 'finance:read', 'finance.ledger.read', 'finance.ledger.write',
    'finance.payment.read', 'finance.expense.read', 'finance.document.read', 'finance.document.write',
    'sales.customer.read', 'sales.invoice.read', 'sales.quotation.read', 'sales.order.read',
    'hr.attendance.read', 'hr.leave.read'
  )
where r.code = 'accountant'
on conflict do nothing;

-- Sales Roles
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'sales'
  or p.code in ('marketing.lead.read', 'marketing.lead.update', 'store.read', 'hr.attendance.read', 'hr.leave.create', 'hr.leave.read')
where r.code in ('sales_manager', 'sales_coordinator', 'sales', 'junior_sales')
on conflict do nothing;

-- Store Keeper
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'store'
  or p.code in ('sales.order.read', 'service.read', 'hr.attendance.read', 'hr.leave.create', 'hr.leave.read')
where r.code in ('store_manager', 'store_keeper')
on conflict do nothing;

-- Service Roles
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'service'
  or p.code in ('sales.customer.read', 'store.read', 'hr.attendance.read', 'hr.leave.create', 'hr.leave.read')
where r.code in ('service_manager', 'service_coordinator', 'service')
on conflict do nothing;

-- Marketing Roles
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on (p.module = 'marketing' and (r.code = 'marketing_manager' or p.action not like '%.approve'))
  or p.code in ('hr.attendance.read', 'hr.leave.create', 'hr.leave.read')
where r.code in ('marketing_manager', 'marketing_senior', 'marketing_junior')
on conflict do nothing;

-- HR Manager
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'hr' or p.code in ('approval.decide', 'finance.payroll.read')
where r.code = 'hr_manager'
on conflict do nothing;
