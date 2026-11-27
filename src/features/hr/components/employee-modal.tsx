import { useEffect, useMemo, useState } from 'react'
import { Building2, UserRound } from 'lucide-react'
import type { Employee, EmploymentType, EmployeeStatus } from '../types'
import { useStore } from '../store'
import { fullName, todayISO } from '../lib/utils'
import { runHrApiAction, hrActions } from '../api-actions'
import { Button, Field, Input, Modal, Select, Textarea } from './ui'
import { notifyDepartmentManagerForEmployee } from '../notifications'

interface EmployeeModalProps {
  open: boolean
  onClose: () => void
  employee?: Employee | null
}

const blank = {
  employeeId: '',
  firstName: '', lastName: '', email: '', phone: '', gender: 'Female', dob: '', address: '', emergencyContact: '',
  department: '', designation: '', role: '', managerId: '', employmentType: 'Full-time' as EmploymentType, joiningDate: todayISO(),
  status: 'Active' as EmployeeStatus, location: '', salary: '', bankAccount: '', photo: '', bio: '', skills: '',
}

const ROLE_OPTIONS_BY_DEPARTMENT: Record<string, string[]> = {
  Marketing: ['Manager', 'Senior', 'Junior'],
  Sales: ['Coordinator', 'Manager', 'Junior', 'Senior'],
  Store: ['Store Keeper'],
  Service: ['Service Manager', 'Service Coordinator', 'Service Engineer', 'Service Employee'],
  Admin: ['Finance Lead'],
}

function roleOptionsForDepartment(department: string): string[] {
  return ROLE_OPTIONS_BY_DEPARTMENT[department] ?? []
}

function roleCodeForLabel(role: string, department?: string): string | undefined {
  const label = role.trim().toLowerCase()
  if (!label) return undefined
  if (label === 'marketing manager') return 'marketing_manager'
  if (label === 'marketing senior') return 'marketing_senior'
  if (label === 'marketing junior') return 'marketing_junior'
  if (label === 'sales coordinator' || label === 'sales manager' || label === 'sales junior' || label === 'sales senior') return 'sales'
  if (label === 'store keeper') return 'store_manager'
  if (label === 'service manager' || label === 'service coordinator' || label === 'service engineer' || label === 'service employee') return 'service'
  if (label === 'finance lead') return 'finance_controller'
  if (department === 'Admin') return 'finance_controller'
  return 'employee'
}

export function EmployeeModal({ open, onClose, employee }: EmployeeModalProps) {
  const { db, update, logActivity, toast, dataSource, refreshFromApi } = useStore()
  const [form, setForm] = useState(blank)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setErrors({})
    if (employee) {
      setForm({
        employeeId: employee.id,
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email,
        phone: employee.phone,
        gender: employee.gender,
        dob: employee.dob,
        address: employee.address,
        emergencyContact: employee.emergencyContact,
        department: employee.department,
        designation: employee.designation,
        role: employee.role ?? '',
        managerId: employee.managerId || '',
        employmentType: employee.employmentType,
        joiningDate: employee.joiningDate,
        status: employee.status,
        location: employee.location,
        salary: String(employee.salary),
        bankAccount: employee.bankAccount,
        photo: employee.photo,
        bio: employee.bio || '',
        skills: employee.skills.join(', '),
      })
    } else {
      setForm({ ...blank, department: db.settings.departments[0]?.name || '', designation: '' })
    }
  }, [open, employee, db.settings.departments])

  const designations = useMemo(() => {
    if (!form.department) return []
    return db.settings.designations.filter((d) => d.department === form.department)
  }, [db.settings.designations, form.department])

  const managerOptions = useMemo(
    () =>
      db.employees.filter(
        (e) => e.status !== 'Terminated' && e.id !== employee?.id && (!form.department || e.department === form.department),
      ),
    [db.employees, employee?.id, form.department],
  )

  const set = (key: keyof typeof blank, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  const validate = () => {
    const next: Record<string, string> = {}
    if (!form.firstName.trim()) next.firstName = 'First name is required'
    if (!form.lastName.trim()) next.lastName = 'Last name is required'
    if (!form.email.trim()) next.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email address'
    else if (db.employees.some((e) => e.email.toLowerCase() === form.email.toLowerCase() && e.id !== employee?.id)) next.email = 'This email is already in use'
    if (!employee && form.employeeId.trim() && db.employees.some((e) => e.id === form.employeeId.trim())) next.employeeId = 'Employee ID is already in use'
    if (!form.department) next.department = 'Select a department'
    if (form.department && !roleOptionsForDepartment(form.department).includes(form.designation)) next.designation = 'Select a valid designation for this department'
    if (form.role && form.department && !roleOptionsForDepartment(form.department).includes(form.role)) next.role = 'Select a valid role for this department'
    if (!form.phone.trim()) next.phone = 'Phone is required'
    if (!form.joiningDate) next.joiningDate = 'Joining date is required'
    if (!form.salary || Number(form.salary) <= 0) next.salary = 'Enter a valid annual salary'
    if (form.dob && form.dob >= form.joiningDate) next.dob = 'Date of birth must be before joining date'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const save = async () => {
    if (!validate() || saving) return
    const manager = db.employees.find((e) => e.id === form.managerId)
    const skills = form.skills.split(',').map((s) => s.trim()).filter(Boolean)

    if (dataSource === 'api') {
      const dept = (db.settings.departments as Array<{ id?: string; name: string }>).find((d) => d.name === form.department)
      const desig = (db.settings.designations as Array<{ id?: string; name: string; department?: string }>).find(
        (d) => d.name === form.designation && d.department === form.department,
      )
      if (!dept?.id) {
        toast('Invalid department', 'error', 'The selected department is not available for employee management.')
        return
      }
      if (!desig?.id) {
        toast('Invalid designation', 'error', 'The selected designation is not valid for the selected department.')
        return
      }
      setSaving(true)
      const ui = { dataSource, refreshFromApi, toast }
      const basePayload = {
        roleCode: roleCodeForLabel(form.role, dept.name),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        departmentId: dept.id,
        designationId: desig.id,
        managerId: form.managerId || undefined,
        employmentType: form.employmentType,
        joiningDate: form.joiningDate,
        workLocation: form.location.trim() || undefined,
        gender: form.gender as Employee['gender'],
        dateOfBirth: form.dob || undefined,
        address: form.address.trim() || undefined,
        emergencyContact: form.emergencyContact.trim() || undefined,
        bankAccountMasked: form.bankAccount.trim() || undefined,
        currentCtc: Number(form.salary),
        skills,
        bio: form.bio.trim() || undefined,
      }
      const res = employee
        ? await runHrApiAction(ui, {
            action: () => hrActions.updateEmployee(employee.id, { ...basePayload, employeeStatus: form.status }),
            successMessage: 'Employee profile updated',
            successDescription: `${form.firstName.trim()} ${form.lastName.trim()} has been saved.`,
            errorTitle: 'Could not update employee',
          })
        : await runHrApiAction(ui, {
            action: () => hrActions.createEmployee({ ...basePayload, employeeStatus: form.status }),
            successMessage: 'Employee added',
            successDescription: `${form.firstName.trim()} ${form.lastName.trim()} was created in the ERP.`,
            errorTitle: 'Could not create employee',
          })
      setSaving(false)
      if (res.ok) onClose()
      return
    }

    setSaving(true)
    window.setTimeout(() => {
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        gender: form.gender as Employee['gender'],
        dob: form.dob || '1995-01-01',
        address: form.address.trim(),
        emergencyContact: form.emergencyContact.trim(),
        department: form.department,
        designation: form.designation,
        role: form.role.trim(),
        managerId: form.managerId || null,
        manager: manager ? fullName(manager) : 'Executive Office',
        employmentType: form.employmentType,
        joiningDate: form.joiningDate,
        status: form.status,
        location: form.location.trim(),
        salary: Number(form.salary),
        bankAccount: form.bankAccount.trim(),
        photo: form.photo.trim(),
        bio: form.bio.trim(),
        skills,
      }
      if (employee) {
        update((d) => ({
          ...d,
          employees: d.employees.map((e) => (e.id === employee.id ? { ...e, ...payload } : e)),
        }))
        logActivity('employee', 'Employee profile updated', `${payload.firstName} ${payload.lastName} - ${payload.designation}`)
        toast('Employee profile updated (demo)', 'success', `${payload.firstName} ${payload.lastName} saved in demo data only.`)
      } else {
        const maxId = Math.max(...db.employees.map((e) => Number(e.id.replace(/\D/g, '')) || 0), 0)
        const generatedId = `EMP-${String(maxId + 1).padStart(3, '0')}`
        const id = form.employeeId.trim() || generatedId
        const newEmployee: Employee = {
          ...payload,
          id,
          role: form.role.trim(),
          photo: form.photo.trim(),
          documents: [],
        }
        update((d) => ({ ...d, employees: [newEmployee, ...d.employees] }))
        notifyDepartmentManagerForEmployee({ ...newEmployee })
        logActivity('employee', 'New employee added', `${newEmployee.firstName} ${newEmployee.lastName} - ${newEmployee.designation}`)
        toast('Employee added (demo)', 'success', `${newEmployee.firstName} ${newEmployee.lastName} added as ${id} (demo data only).`)
      }
      setSaving(false)
      onClose()
    }, 400)
  }


  return (
    <Modal
      open={open}
      onClose={onClose}
      title={employee ? 'Edit employee' : 'Add a new employee'}
      description={employee
        ? `Update the profile and employment details for ${fullName(employee)}.`
        : dataSource === 'api'
          ? 'Create a new employee record in the ERP. This does not automatically create a login/auth account unless your backend provisioning flow does so.'
          : 'Create a new employee record. This is demo data stored only in your browser.'}
      size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={saving}>{employee ? 'Save changes' : 'Add employee'}</Button></>}
    >
      <div className="space-y-6">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"><UserRound className="h-3.5 w-3.5" /></span>
            <h3 className="text-sm font-semibold">Personal information</h3>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employee ID" required error={errors.employeeId} hint={dataSource === 'api' ? 'API mode: server-generated employee ID' : undefined}>
              <Input value={form.employeeId} disabled={dataSource === 'api' && !employee} onChange={(e) => set('employeeId', e.target.value)} placeholder={employee ? 'Employee ID' : 'e.g. EMP-2026-07'} invalid={!!errors.employeeId} />
            </Field>
            <Field label="First name" required error={errors.firstName}><Input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} placeholder="e.g. Nadia" invalid={!!errors.firstName} /></Field>
            <Field label="Last name" required error={errors.lastName}><Input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} placeholder="e.g. Rahman" invalid={!!errors.lastName} /></Field>
            <Field label="Work email" required error={errors.email}><Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="name@titanhr.demo" invalid={!!errors.email} /></Field>
            <Field label="Phone" required error={errors.phone}><Input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+1 555 000 0000" invalid={!!errors.phone} /></Field>
            <Field label="Gender"><Select value={form.gender} onChange={(e) => set('gender', e.target.value)}><option>Female</option><option>Male</option><option>Other</option></Select></Field>
            <Field label="Date of birth" error={errors.dob}><Input type="date" value={form.dob} onChange={(e) => set('dob', e.target.value)} invalid={!!errors.dob} /></Field>
            <Field label="Home address" className="sm:col-span-2"><Input value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Street, city, country" /></Field>
            <Field label="Emergency contact" className="sm:col-span-2"><Input value={form.emergencyContact} onChange={(e) => set('emergencyContact', e.target.value)} placeholder="Name · phone number" /></Field>
            <Field label="Profile photo URL" hint="Optional — initials are used when no photo is available." className="sm:col-span-2"><Input value={form.photo} onChange={(e) => set('photo', e.target.value)} placeholder="https://…" /></Field>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-5 dark:border-white/[0.06]">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"><Building2 className="h-3.5 w-3.5" /></span>
            <h3 className="text-sm font-semibold">Employment details</h3>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Department" required error={errors.department}>
              <Select value={form.department} onChange={(e) => { set('department', e.target.value); setForm((f) => ({ ...f, department: e.target.value, designation: '', role: roleOptionsForDepartment(e.target.value)[0] || '' })) }}>
                <option value="">Select department</option>
                {db.settings.departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
              </Select>
            </Field>
            <Field label="Designation" required error={errors.designation}>
              <Select value={form.designation} onChange={(e) => set('designation', e.target.value)} disabled={!form.department || designations.length === 0}>
                <option value="">Select designation</option>
                {designations.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
              </Select>
            </Field>
            <Field label="Role">
              <Select value={form.role} onChange={(e) => set('role', e.target.value)}>
                <option value="">None</option>
                {roleOptionsForDepartment(form.department).map((role) => <option key={role} value={role}>{role}</option>)}
              </Select>
            </Field>
            <Field label="Reporting manager">
              <Select value={form.managerId} onChange={(e) => set('managerId', e.target.value)}>
                <option value="">No reporting manager</option>
                {managerOptions.map((e) => <option key={e.id} value={e.id}>{fullName(e)} · {e.designation} · {e.department}</option>)}
              </Select>
            </Field>
            <Field label="Employment type">
              <Select value={form.employmentType} onChange={(e) => set('employmentType', e.target.value)}>
                {db.settings.employmentTypes.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
              </Select>
            </Field>
            <Field label="Joining date" required error={errors.joiningDate}><Input type="date" value={form.joiningDate} onChange={(e) => set('joiningDate', e.target.value)} invalid={!!errors.joiningDate} /></Field>
            <Field label="Employment status">
              <Select value={form.status} onChange={(e) => set('status', e.target.value)}>
                {db.settings.employeeStatuses.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Location"><Input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="City, country" /></Field>
            <Field label="Annual salary (USD)" required error={errors.salary}><Input type="number" min={0} value={form.salary} onChange={(e) => set('salary', e.target.value)} placeholder="120000" invalid={!!errors.salary} /></Field>
            <Field label="Bank account"><Input value={form.bankAccount} onChange={(e) => set('bankAccount', e.target.value)} placeholder="•••• 0000" /></Field>
            <Field label="Skills" hint="Comma separated"><Input value={form.skills} onChange={(e) => set('skills', e.target.value)} placeholder="Leadership, Analytics, Recruiting" /></Field>
            <Field label="Short bio" className="sm:col-span-2"><Textarea value={form.bio} onChange={(e) => set('bio', e.target.value)} placeholder="A short summary of the employee's role and experience." /></Field>
          </div>
        </div>
      </div>
    </Modal>
  )
}
