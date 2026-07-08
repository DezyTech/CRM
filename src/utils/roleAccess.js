export const ALL_PAGES = [
  'Dashboard',
  'Sales Pipeline',
  'Lead Manager',
  'Project Hub',
  'Accounts',
  'Procurement',
  'Document Generator',
  'Finance',
  'Employee Stats',
  'Settings',
];

export const DEFAULT_PAGES_BY_ROLE = {
  Director: ALL_PAGES,
  Sales: ['Dashboard', 'Sales Pipeline', 'Lead Manager', 'Project Hub', 'Document Generator'],
  Accounts: ['Dashboard', 'Accounts', 'Document Generator'],
  Procurement: ['Dashboard', 'Procurement'],
  Staff: ['Dashboard', 'Sales Pipeline', 'Lead Manager', 'Project Hub', 'Document Generator'],
};

const DIRECTOR_EMAIL = 'sales@dezytech.in';

export function resolveCrmRole(employeeRecord) {
  if (!employeeRecord) return 'Sales';

  if (
    employeeRecord.email?.toLowerCase() === DIRECTOR_EMAIL ||
    employeeRecord.role === 'Director' ||
    employeeRecord.crmRole === 'Director'
  ) {
    return 'Director';
  }

  if (employeeRecord.crmRole && DEFAULT_PAGES_BY_ROLE[employeeRecord.crmRole]) {
    return employeeRecord.crmRole;
  }

  const domain = (employeeRecord.domain || '').toLowerCase();
  if (domain === 'accounts') return 'Accounts';
  if (domain === 'procurement') return 'Procurement';

  return 'Sales';
}

export function getAllowedPages(userRole) {
  return DEFAULT_PAGES_BY_ROLE[userRole] || DEFAULT_PAGES_BY_ROLE.Sales;
}

export function canAccessPage(userRole, pageName) {
  if (userRole === 'Director') return true;
  return getAllowedPages(userRole).includes(pageName);
}

export function getDefaultAllowedFeatures(crmRole) {
  return [...(DEFAULT_PAGES_BY_ROLE[crmRole] || DEFAULT_PAGES_BY_ROLE.Sales)];
}

export function getEmployeeByEmail(email) {
  if (!email) return null;
  const employees = JSON.parse(localStorage.getItem('crm_employees') || '[]');
  return employees.find((e) => e.email.toLowerCase() === email.toLowerCase()) || null;
}

/** Director or Manager may assign leads and remove them from the pool. */
export function canManageLeads(userRole, employeeRecord) {
  if (userRole === 'Director') return true;
  const crmRole = employeeRecord?.crmRole || '';
  const role = employeeRecord?.role || '';
  if (crmRole === 'Manager' || role === 'Manager') return true;
  return false;
}

/** Active employees whose CRM role is Sales (assignable sales persons). */
export function getSalesEmployees() {
  const employees = JSON.parse(localStorage.getItem('crm_employees') || '[]');
  return employees.filter(
    (emp) => emp.status === 'Active' && resolveCrmRole(emp) === 'Sales'
  );
}

export const CRM_ROLE_OPTIONS = ['Sales', 'Accounts', 'Procurement'];

export const DEMO_ACCOUNTS = [
  { email: 'sales@dezytech.in', role: 'Director', hint: 'Full access + impersonation' },
  { email: 'sales.rep@dezytech.in', role: 'Sales', hint: 'Pipeline, leads, quotes' },
  { email: 'accounts@dezytech.in', role: 'Accounts', hint: 'Invoices & billing' },
  { email: 'procurement@dezytech.in', role: 'Procurement', hint: 'Vendor orders' },
];
