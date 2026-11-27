import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: new URL('.env', import.meta.url) });

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
  connectionTimeoutMillis: 10000,
  statement_timeout: 20000,
});

const q = async (sql, values) => (await pool.query(sql, values)).rows;

const run = async () => {
  console.log('--- ORGANIZATIONS ---');
  console.log(JSON.stringify(await q('select id, name, team_id, is_active from erp.organizations'), null, 2));

  console.log('--- ERP USERS (no secrets) ---');
  console.log(JSON.stringify(await q(`
    select u.id, u.employee_code, u.name, u.email, r.code as role_code, u.status,
           (u.auth_user_id is not null) as has_auth_user, u.auth_user_id,
           e.id as hr_employee_id
      from erp.users u
      join erp.roles r on r.id = u.role_id
      left join erp.hr_employees e on e.user_id = u.id and e.deleted_at is null
     order by u.employee_code
  `), null, 2));

  console.log('--- SUPABASE AUTH USERS ---');
  try {
    console.log(JSON.stringify(await q(`
      select id, email, created_at, last_sign_in_at,
             (encrypted_password is not null and encrypted_password <> '') as has_password,
             raw_app_meta_data
        from auth.users order by created_at
    `), null, 2));
  } catch (error) {
    console.log('auth.users read failed: ' + error.message);
  }

  console.log('--- DEPARTMENTS ---');
  console.log(JSON.stringify(await q('select id, code, name, is_active from erp.departments order by name'), null, 2));

  console.log('--- DESIGNATIONS ---');
  console.log(JSON.stringify(await q(`
    select dg.id, dg.code, dg.name, dg.level, d.name as department
      from erp.designations dg
      left join erp.departments d on d.id = dg.department_id
     order by d.name nulls last, dg.name
  `), null, 2));

  console.log('--- HR EMPLOYEES ---');
  console.log(JSON.stringify(await q(`
    select e.id, u.employee_code, u.name, u.email, r.code as role_code,
           e.department_id, d.name as department,
           e.designation_id, dg.name as designation,
           e.manager_id, m_u.name as manager_name,
           e.employee_status, e.deleted_at, e.created_at, e.updated_at
      from erp.hr_employees e
      join erp.users u on u.id = e.user_id
      join erp.roles r on r.id = u.role_id
      left join erp.departments d on d.id = e.department_id
      left join erp.designations dg on dg.id = e.designation_id
      left join erp.hr_employees m on m.id = e.manager_id
      left join erp.users m_u on m_u.id = m.user_id
     where e.deleted_at is null
     order by u.employee_code
  `), null, 2));

  console.log('--- MKT LEADS SUMMARY ---');
  console.log(JSON.stringify(await q(`
    select status, count(*)::int as count from erp.mkt_leads group by status order by status
  `), null, 2));

  console.log('--- MKT LEADS (latest 20) ---');
  console.log(JSON.stringify(await q(`
    select l.id, l.code, l.name, l.company, l.phone, l.email, l.status,
           l.assigned_to, l.generated_by, l.created_at, l.updated_at
      from erp.mkt_leads l order by l.created_at desc limit 20
  `), null, 2));

  console.log('--- MKT LEAD ASSIGNMENTS (latest 20) ---');
  console.log(JSON.stringify(await q(`
    select a.id, a.lead_id, a.sales_rep_id, a.sales_manager_id, a.sales_status,
           a.is_current, a.assigned_by, a.created_at
      from erp.mkt_lead_assignments a order by a.created_at desc limit 20
  `), null, 2));

  console.log('--- NOTIFICATION TABLES ---');
  console.log(JSON.stringify(await q(`
    select table_name from information_schema.tables
     where table_schema='erp' and table_name like '%notif%'
  `), null, 2));

  await pool.end();
};

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => pool.end().catch(() => {}));
