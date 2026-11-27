-- =============================================================================
-- SEED PHASE 4: HR — Employees, Attendance, Leaves, Payroll, Expenses
-- =============================================================================

DO $$
DECLARE
  v_org_id  uuid;
  v_neha    uuid; -- HR manager
  v_rajesh  uuid;
  v_vikram  uuid;
  v_ananya  uuid;
  v_devendra uuid;
  v_amit    uuid;
  v_suresh  uuid;
  v_dept_sales uuid; v_dept_store uuid; v_dept_mkt uuid; v_dept_adm uuid;
  v_desg_sales uuid; v_desg_store uuid; v_desg_mkt uuid;
  e_rajesh  uuid; e_vikram uuid; e_ananya uuid; e_devendra uuid; e_amit uuid; e_suresh uuid;
  lt_annual uuid; lt_sick uuid; lt_casual uuid;
  pr1 uuid;
BEGIN
  SELECT id INTO v_org_id   FROM erp.organizations WHERE team_id='APEX-2026';
  SELECT id INTO v_neha     FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-012';
  SELECT id INTO v_rajesh   FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-001';
  SELECT id INTO v_vikram   FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-002';
  SELECT id INTO v_ananya   FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-003';
  SELECT id INTO v_devendra FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-004';
  SELECT id INTO v_amit     FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-005';
  SELECT id INTO v_suresh   FROM erp.users WHERE org_id=v_org_id AND employee_code='EMP-007';
  SELECT id INTO v_dept_sales FROM erp.departments WHERE org_id=v_org_id AND code='SLS';
  SELECT id INTO v_dept_store FROM erp.departments WHERE org_id=v_org_id AND code='STR';
  SELECT id INTO v_dept_mkt   FROM erp.departments WHERE org_id=v_org_id AND code='MKT';
  SELECT id INTO v_dept_adm   FROM erp.departments WHERE org_id=v_org_id AND code='ADM';

  -- Designations
  INSERT INTO erp.designations (org_id,department_id,code,name,level) VALUES
    (v_org_id,v_dept_sales,'SLS-SR', 'Senior Sales Rep',  'Senior'),
    (v_org_id,v_dept_store,'STR-KPR','Store Keeper',      'Mid'),
    (v_org_id,v_dept_mkt,  'MKT-JUN','Junior Mkt Exec',   'Junior'),
    (v_org_id,v_dept_adm,  'ADM-DIR','Director',          'Executive')
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO v_desg_sales FROM erp.designations WHERE org_id=v_org_id AND code='SLS-SR';
  SELECT id INTO v_desg_store FROM erp.designations WHERE org_id=v_org_id AND code='STR-KPR';
  SELECT id INTO v_desg_mkt   FROM erp.designations WHERE org_id=v_org_id AND code='MKT-JUN';

  -- HR Employee profiles
  INSERT INTO erp.hr_employees (org_id,user_id,first_name,last_name,date_of_birth,gender,phone,joining_date,employment_type,employee_status,department_id,designation_id,current_ctc,work_location) VALUES
    (v_org_id,v_rajesh,  'Rajesh',  'Verma',   '1978-05-12','Male',  '+91 98000 00001','2022-01-01','Full-time','Active',v_dept_adm,  null,          2400000.00,'Head Office, Hyderabad'),
    (v_org_id,v_vikram,  'Vikram',  'Malhotra','1985-08-22','Male',  '+91 98111 00002','2022-03-15','Full-time','Active',v_dept_sales,v_desg_sales,  960000.00, 'Noida Central Hub'),
    (v_org_id,v_ananya,  'Ananya',  'Sharma',  '1992-03-10','Female','+91 98111 00003','2022-06-01','Full-time','Active',v_dept_mkt,  v_desg_mkt,    720000.00, 'Noida Central Hub'),
    (v_org_id,v_devendra,'Devendra','Rawat',   '1988-11-30','Male',  '+91 98111 00004','2021-11-10','Full-time','Active',v_dept_store,v_desg_store,  780000.00, 'Noida Central Hub'),
    (v_org_id,v_amit,    'Amit',    'Desai',   '1987-07-04','Male',  '+91 98111 00005','2022-04-01','Full-time','Active',v_dept_sales,v_desg_sales,  900000.00, 'Mumbai Regional Depot'),
    (v_org_id,v_suresh,  'Suresh',  'Iyer',    '1980-01-15','Male',  '+91 98111 00007','2021-08-01','Full-time','Active',v_dept_adm,  null,          1440000.00,'Head Office, Hyderabad')
  ON CONFLICT (org_id,user_id) DO NOTHING;

  SELECT id INTO e_rajesh   FROM erp.hr_employees WHERE org_id=v_org_id AND user_id=v_rajesh;
  SELECT id INTO e_vikram   FROM erp.hr_employees WHERE org_id=v_org_id AND user_id=v_vikram;
  SELECT id INTO e_ananya   FROM erp.hr_employees WHERE org_id=v_org_id AND user_id=v_ananya;
  SELECT id INTO e_devendra FROM erp.hr_employees WHERE org_id=v_org_id AND user_id=v_devendra;
  SELECT id INTO e_amit     FROM erp.hr_employees WHERE org_id=v_org_id AND user_id=v_amit;
  SELECT id INTO e_suresh   FROM erp.hr_employees WHERE org_id=v_org_id AND user_id=v_suresh;

  -- Leave Types
  INSERT INTO erp.hr_leave_types (org_id,code,name,allocation_days,paid,carry_forward,requires_approval) VALUES
    (v_org_id,'EL','Earned Leave',     18,true, true, true),
    (v_org_id,'SL','Sick Leave',       12,true, false,true),
    (v_org_id,'CL','Casual Leave',     6, true, false,false)
  ON CONFLICT (org_id,code) DO NOTHING;

  SELECT id INTO lt_annual FROM erp.hr_leave_types WHERE org_id=v_org_id AND code='EL';
  SELECT id INTO lt_sick   FROM erp.hr_leave_types WHERE org_id=v_org_id AND code='SL';
  SELECT id INTO lt_casual FROM erp.hr_leave_types WHERE org_id=v_org_id AND code='CL';

  -- Leave Balances
  INSERT INTO erp.hr_leave_balances (org_id,employee_id,leave_type_id,year,allocated,used,pending) VALUES
    (v_org_id,e_vikram,  lt_annual,2026,18,5,0),
    (v_org_id,e_vikram,  lt_sick,  2026,12,2,0),
    (v_org_id,e_vikram,  lt_casual,2026,6, 1,0),
    (v_org_id,e_ananya,  lt_annual,2026,18,3,2),
    (v_org_id,e_ananya,  lt_sick,  2026,12,0,0),
    (v_org_id,e_devendra,lt_annual,2026,18,7,0),
    (v_org_id,e_devendra,lt_sick,  2026,12,3,0),
    (v_org_id,e_amit,    lt_annual,2026,18,4,0),
    (v_org_id,e_amit,    lt_sick,  2026,12,1,0)
  ON CONFLICT (org_id,employee_id,leave_type_id,year) DO NOTHING;

  -- Leave Requests
  INSERT INTO erp.hr_leave_requests (org_id,employee_id,leave_type_id,start_date,end_date,days,reason,status,applied_on,reviewer_id) VALUES
    (v_org_id,e_vikram,  lt_annual,'2026-10-20','2026-10-22',3,'Family function','Approved','2026-10-10 09:00:00',v_neha),
    (v_org_id,e_ananya,  lt_annual,'2026-11-15','2026-11-16',2,'Personal work',  'Pending', '2026-11-05 10:00:00',v_neha),
    (v_org_id,e_devendra,lt_sick,  '2026-10-05','2026-10-07',3,'Fever',          'Approved','2026-10-05 08:00:00',v_neha)
  ON CONFLICT DO NOTHING;

  -- Attendance (last 10 working days for key employees)
  INSERT INTO erp.hr_attendance (org_id,employee_id,attendance_date,check_in,check_out,status,hours,source) VALUES
    (v_org_id,e_vikram,'2026-11-11','2026-11-11 09:05:00','2026-11-11 18:30:00','Present',9.4,'Web'),
    (v_org_id,e_vikram,'2026-11-10','2026-11-10 09:15:00','2026-11-10 18:00:00','Present',8.7,'Web'),
    (v_org_id,e_vikram,'2026-11-07','2026-11-07 09:30:00','2026-11-07 18:15:00','Late',   8.7,'Web'),
    (v_org_id,e_ananya,'2026-11-11','2026-11-11 09:00:00','2026-11-11 18:00:00','Present',9.0,'Mobile'),
    (v_org_id,e_ananya,'2026-11-10','2026-11-10 09:10:00','2026-11-10 17:45:00','Present',8.5,'Mobile'),
    (v_org_id,e_devendra,'2026-11-11','2026-11-11 08:45:00','2026-11-11 17:30:00','Present',8.7,'Biometric'),
    (v_org_id,e_devendra,'2026-11-10','2026-11-10 08:50:00','2026-11-10 17:45:00','Present',8.9,'Biometric'),
    (v_org_id,e_amit,'2026-11-11','2026-11-11 09:20:00','2026-11-11 18:30:00','Present',9.1,'Web'),
    (v_org_id,e_amit,'2026-11-10','2026-11-10 09:00:00','2026-11-10 18:00:00','Present',9.0,'Web')
  ON CONFLICT (org_id,employee_id,attendance_date) DO NOTHING;

  -- Salary Structures
  INSERT INTO erp.hr_salary_structures (org_id,employee_id,effective_from,annual_ctc,basic,hra,allowances,deductions,employer_pf,status,created_by) VALUES
    (v_org_id,e_vikram,  '2026-04-01',960000.00, 40000.00,16000.00,10000.00,5200.00,4800.00,'Active',v_neha),
    (v_org_id,e_ananya,  '2026-04-01',720000.00, 30000.00,12000.00,8000.00, 3900.00,3600.00,'Active',v_neha),
    (v_org_id,e_devendra,'2026-04-01',780000.00, 32500.00,13000.00,8500.00, 4225.00,3900.00,'Active',v_neha),
    (v_org_id,e_amit,    '2026-04-01',900000.00, 37500.00,15000.00,9500.00, 4875.00,4500.00,'Active',v_neha)
  ON CONFLICT (org_id,employee_id,effective_from) DO NOTHING;

  -- Payroll Run
  INSERT INTO erp.hr_payroll_runs (org_id,period,status,total_gross,total_deductions,total_net,prepared_by,approved_by,approved_at,paid_at) VALUES
    (v_org_id,'2026-10','Paid',680000.00,52000.00,628000.00,v_neha,v_rajesh,'2026-10-28 15:00:00','2026-10-31 10:00:00')
  ON CONFLICT (org_id,period) DO NOTHING;

  SELECT id INTO pr1 FROM erp.hr_payroll_runs WHERE org_id=v_org_id AND period='2026-10';

  -- Payslips
  INSERT INTO erp.hr_payslips (org_id,payroll_run_id,employee_id,period,basic,allowances,overtime,deductions,leave_deduction,tax,net_pay,attendance_days,leave_days,status,payslip_code) VALUES
    (v_org_id,pr1,e_vikram,  '2026-10',40000.00,26000.00,0,5200.00,0,4800.00,56000.00,26,0,'Paid','PSL-2026-10-002'),
    (v_org_id,pr1,e_ananya,  '2026-10',30000.00,20000.00,0,3900.00,0,3600.00,42500.00,26,0,'Paid','PSL-2026-10-003'),
    (v_org_id,pr1,e_devendra,'2026-10',32500.00,21500.00,0,4225.00,0,3900.00,45875.00,26,0,'Paid','PSL-2026-10-004'),
    (v_org_id,pr1,e_amit,    '2026-10',37500.00,24500.00,0,4875.00,0,4500.00,52625.00,26,0,'Paid','PSL-2026-10-005')
  ON CONFLICT (org_id,payroll_run_id,employee_id) DO NOTHING;

  -- HR Expenses
  INSERT INTO erp.hr_expenses (org_id,code,employee_id,category,amount,expense_date,description,status,submitted_at,decided_by,decided_at) VALUES
    (v_org_id,'HRE-2026-00001',e_vikram,  'Travel',  2800.00,'2026-10-15','Client visit to Ramesh Builders, Noida — cab + toll','Approved','2026-10-16 09:00:00',v_neha,'2026-10-17 11:00:00'),
    (v_org_id,'HRE-2026-00002',e_ananya,  'Travel',  1500.00,'2026-10-20','Field visit to dealer in Ghaziabad — fuel','Approved','2026-10-21 09:00:00',v_neha,'2026-10-22 10:00:00'),
    (v_org_id,'HRE-2026-00003',e_amit,    'Travel',  3200.00,'2026-11-02','Client meetings in Pune — train + local','Pending', '2026-11-03 09:00:00',null,  null),
    (v_org_id,'HRE-2026-00004',e_devendra,'Meals',    850.00,'2026-11-05','Team lunch during stock audit','Pending', '2026-11-05 14:00:00',null,  null)
  ON CONFLICT (org_id,code) DO NOTHING;

  -- Holidays
  INSERT INTO erp.hr_holidays (org_id,name,holiday_date,holiday_type) VALUES
    (v_org_id,'Diwali',          '2026-10-20','Public'),
    (v_org_id,'Diwali Holiday',  '2026-10-21','Public'),
    (v_org_id,'Republic Day',    '2027-01-26','Public'),
    (v_org_id,'Independence Day','2026-08-15','Public'),
    (v_org_id,'Gandhi Jayanti',  '2026-10-02','Public'),
    (v_org_id,'Christmas',       '2026-12-25','Public'),
    (v_org_id,'New Year',        '2027-01-01','Public'),
    (v_org_id,'Company Foundation Day','2026-11-01','Company')
  ON CONFLICT (org_id,holiday_date,name) DO NOTHING;

  RAISE NOTICE 'Phase 4 HR seed complete.';
END $$;
