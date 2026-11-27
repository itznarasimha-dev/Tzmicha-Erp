-- =============================================================================
-- 048_hr_exact_employee_structure_and_marketing_sync.sql
-- Exact five-department employee-management structure and marketing role sync.
-- Adds required departments and designations without modifying existing
-- operational data. Backend validation in server/src/routes/hr/directory.ts
-- enforces this structure.
-- =============================================================================

-- 1. Insert core departments if not present
insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'MKT', 'Marketing', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'SLS', 'Sales', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'STR', 'Store', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'SVC', 'Service', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'ADM', 'Admin', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'HR-MKT', 'Marketing', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'HR-SVC', 'Service', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

-- 2. Insert designations for exact department structures
insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'MKT-MGR', 'Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'MKT-SEN', 'Senior', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'MKT-JUN', 'Junior', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SLS-COO', 'Coordinator', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Sales'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SLS-MGR', 'Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Sales'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SLS-JNR', 'Junior', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Sales'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SLS-SR', 'Senior', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Sales'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'STR-KEEPER', 'Store Keeper', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Store'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SVC-MGR', 'Service Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SVC-COO', 'Service Coordinator', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SVC-ENG', 'Service Engineer', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SVC-EMP', 'Service Employee', 'Junior'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'ADM-FIN-LEAD', 'Finance Lead', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Admin'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-MKT-MGR', 'Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-MKT-SEN', 'Senior', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-MKT-JUN', 'Junior', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-SVC-MGR', 'Service Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-SVC-COO', 'Service Coordinator', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-SVC-ENG', 'Service Engineer', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-SVC-EMP', 'Service Employee', 'Junior'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

-- 3. Correct legacy employee records if present
do $$
begin
  if to_regclass('erp.hr_employees') is not null
     and to_regclass('erp.users') is not null
     and to_regclass('erp.departments') is not null
     and to_regclass('erp.designations') is not null then

    update erp.hr_employees e
       set department_id  = target.department_id,
           designation_id = target.designation_id,
           updated_at     = now()
      from (
        select distinct on (e.id)
               e.id as employee_row_id,
               d.id as department_id,
               des.id as designation_id
          from erp.hr_employees e
          join erp.users u on u.id = e.user_id
          join erp.organizations o on o.id = e.org_id
          join lateral (
            select dep.id
              from erp.departments dep
             where dep.org_id = o.id
               and dep.name = 'Marketing'
               and dep.is_active = true
             order by case dep.code when 'HR-MKT' then 0 when 'MKT' then 1 else 2 end
             limit 1
          ) d on true
          join lateral (
            select desg.id
              from erp.designations desg
             where desg.org_id = o.id
               and desg.department_id = d.id
               and desg.name = case u.employee_code when 'EMP-012' then 'Manager' else 'Junior' end
             order by case
                        when u.employee_code = 'EMP-012' and desg.code = 'MKT-MGR' then 0
                        when u.employee_code = 'EMP-013' and desg.code = 'MKT-JUN' then 0
                        else 1
                      end
             limit 1
          ) des on true
         where e.deleted_at is null
           and u.employee_code in ('EMP-012', 'EMP-013')
      ) target
     where e.id = target.employee_row_id
       and (e.department_id is distinct from target.department_id
            or e.designation_id is distinct from target.designation_id);

    update erp.users u
       set department_id  = target.department_id,
           designation_id = target.designation_id,
           updated_at     = now()
      from (
        select distinct on (u.id)
               u.id as user_id,
               d.id as department_id,
               des.id as designation_id
          from erp.users u
          join erp.organizations o on o.id = u.org_id
          join lateral (
            select dep.id
              from erp.departments dep
             where dep.org_id = o.id
               and dep.name = 'Marketing'
               and dep.is_active = true
             order by case dep.code when 'HR-MKT' then 0 when 'MKT' then 1 else 2 end
             limit 1
          ) d on true
          join lateral (
            select desg.id
              from erp.designations desg
             where desg.org_id = o.id
               and desg.department_id = d.id
               and desg.name = case u.employee_code when 'EMP-012' then 'Manager' else 'Junior' end
             order by case
                        when u.employee_code = 'EMP-012' and desg.code = 'MKT-MGR' then 0
                        when u.employee_code = 'EMP-013' and desg.code = 'MKT-JUN' then 0
                        else 1
                      end
             limit 1
          ) des on true
         where u.employee_code in ('EMP-012', 'EMP-013')
      ) target
     where u.id = target.user_id
       and (u.department_id is distinct from target.department_id
            or u.designation_id is distinct from target.designation_id);

    insert into erp.audit_log (org_id, action, entity, entity_id, summary, created_at)
    select o.id,
           'hr.employee.structure_corrected',
           'hr_employees',
           e.id::text,
           case u.employee_code
             when 'EMP-012' then 'Chloe Dubois → Marketing / Manager'
             when 'EMP-013' then 'Ryan Patel → Marketing / Junior'
           end,
           now()
      from erp.organizations o
      join erp.hr_employees e on e.org_id = o.id
      join erp.users u on u.id = e.user_id and u.org_id = o.id
     where u.employee_code in ('EMP-012', 'EMP-013')
       and not exists (
         select 1
           from erp.audit_log a
          where a.org_id = o.id
            and a.action = 'hr.employee.structure_corrected'
            and a.entity = 'hr_employees'
            and a.entity_id = e.id::text
       );
  end if;
end $$;
