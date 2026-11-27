/**
 * Non-PII structural defaults and attendance policy configuration for the Sales workspace.
 */
export const COMPANY_ATTENDANCE_POLICY = {
  policyName: 'Standard Industrial Shift Policy',
  shiftStartTime: '09:30',
  shiftEndTime: '18:30',
  gracePeriodMinutes: 15,
  halfDayThresholdTime: '13:30',
  minHoursFullDay: 8.0,
  minHoursHalfDay: 4.5,
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  weekendDays: ['Sunday'],
  publicHolidays: [
    { date: '2026-01-26', name: 'Republic Day' },
    { date: '2026-08-15', name: 'Independence Day' },
    { date: '2026-10-02', name: 'Mahatma Gandhi Jayanti' },
    { date: '2026-10-20', name: 'Dussehra / Vijayadashami' },
    { date: '2026-11-08', name: 'Diwali (Laxmi Pujan)' },
    { date: '2026-11-09', name: 'Diwali (Govardhan Puja)' },
    { date: '2026-12-25', name: 'Christmas Day' },
  ],
};

export const EMPTY_SALES_PROFILE = {
  fullName: '',
  employeeId: '',
  email: '',
  phone: '',
  jobTitle: '',
  department: 'Commercial Sales',
  reportingManager: '',
  officeLocation: '',
  role: 'Sales Representative',
  level: 3,
  regionId: 'all',
  territoryId: '',
  territoryName: '',
  avatarUrl: '',
  bio: '',
};
