import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: new URL('.env', import.meta.url) });

const allowedDepartments = ['Marketing', 'Sales', 'Store', 'Service', 'Admin'];
const allowedDesignations = {
  Marketing: ['Manager', 'Senior', 'Junior'],
  Sales: ['Coordinator', 'Manager', 'Junior', 'Senior'],
  Store: ['Store Keeper'],
  Service: ['Service Manager', 'Service Coordinator', 'Service Engineer', 'Service Employee'],
  Admin: ['Finance Lead'],
};

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 2,
  connectionTimeoutMillis: 10000,
  statement_timeout: 15000,
});

const q = async (sql, values) => {
  const result = await pool.query(sql, values);
  return result.rows;
};

const run = async () => {
  const departments = await q(
    "select id, name, code from erp.departments order by name",
  );
  console.log('ALLOWED_DEPARTMENTS=' + allowedDepartments.join(','));
  console.log('ALL_DEPARTMENTS_IN_DB=' + JSON.stringify(departments, null, 2));
  console.log('EXACT_DEPARTMENTS_IN_DB=' + departments.map((row) => row.name).sort().join(','));

  const designations = await q(
    `select dg.name as designation, dg.level, dg.code, d.name as department
       from erp.designations dg
       join erp.departments d on d.id = dg.department_id
      order by d.name, dg.name`,
  );
  console.log('ALLOWED_DESIGNATIONS_BY_DEPARTMENT=' + JSON.stringify(allowedDesignations));
  console.log('ALL_DESIGNATIONS_IN_DB=' + JSON.stringify(designations, null, 2));
  console.log('EXACT_DESIGNATIONS_IN_DB=' + JSON.stringify(designations.map((row) => `${row.department}:${row.designation}`).sort()));

  const employees = await q(
    `select e.id, u.employee_code, d.name as department, dg.name as designation, r.code as role_code,
            e.employee_status, e.manager_id, m.first_name || ' ' || m.last_name as manager_name,
            e.created_at, e.updated_at, u.auth_user_id is not null as has_auth_user
       from erp.hr_employees e
       join erp.users u on u.id = e.user_id
       join erp.roles r on r.id = u.role_id
       join erp.departments d on d.id = e.department_id
       join erp.designations dg on dg.id = e.designation_id
       left join erp.hr_employees m on m.id = e.manager_id
      where e.deleted_at is null
      order by d.name, dg.name`,
  );
  console.log('EXACT_STRUCTURE_EMPLOYEES_COUNT=' + employees.length);
  console.log('EXACT_STRUCTURE_EMPLOYEES=' + JSON.stringify(employees, null, 2));

  const legacy = employees.filter((employee) => !allowedDepartments.includes(employee.department));
  console.log('LEGACY_EMPLOYEE_COUNT=' + legacy.length);
  console.log('LEGACY_EMPLOYEES=' + JSON.stringify(legacy, null, 2));

  const invalidStructure = employees.filter((employee) => !allowedDepartments.includes(employee.department) || !(allowedDesignations[employee.department] || []).includes(employee.designation));
  const legacyEmployeeCount = legacy.length;
  const missingExactDepartments = allowedDepartments.filter((name) => !departments.some((department) => department.name === name));
  const missingExactDesignations = allowedDepartments.flatMap((department) => allowedDesignations[department].map((designation) => ({ department, designation })).filter((entry) => !designations.some((row) => row.department === entry.department && row.designation === entry.designation)));
  console.log('MISSING_EXACT_DEPARTMENTS=' + JSON.stringify(missingExactDepartments, null, 2));
  console.log('MISSING_EXACT_DESIGNATIONS=' + JSON.stringify(missingExactDesignations, null, 2));
  console.log('LEGACY_EMPLOYEE_COUNT_RECALCULATED=' + legacyEmployeeCount);
  console.log('VALID_EXACT_STRUCTURE_EMPLOYEES=' + (employees.length - invalidStructure.length));
  console.log('INVALID_EXACT_STRUCTURE_EMPLOYEES=' + invalidStructure.length);
  console.log('INVALID_EXACT_STRUCTURE_EMPLOYEES_DETAIL=' + JSON.stringify(invalidStructure, null, 2));

  await pool.end();
};

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => pool.end().catch(() => {}));
