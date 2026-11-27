-- Rollback 048_hr_exact_employee_structure_and_marketing_sync.sql
-- Note: Additive department and designation inserts and audit records do not need forced deletion,
-- but designation and department rows specific to HR-MKT and HR-SVC can be safely pruned if needed.
delete from erp.designations where code like 'HR-MKT%' or code like 'HR-SVC%';
delete from erp.departments where code in ('HR-MKT', 'HR-SVC');
