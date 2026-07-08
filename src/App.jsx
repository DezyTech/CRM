import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import ProjectHub from './ProjectHub';
import SalesPipeline from './SalesPipeline';
import EmployeeStats from './EmployeeStats';
import Settings from './Settings';
import LeadManager from './LeadManager';
import Dashboard from './Dashboard';
import MobileDashboard from './MobileDashboard';
import Accounts from './Accounts';
import FinanceDashboard from './FinanceDashboard';
import DocumentGenerator from './DocumentGenerator';
import Procurement from './Procurement';
import { AuthProvider, useAuth } from './AuthContext';
import Login from './Login';
import ProtectedRoute, { AuthLoading } from './ProtectedRoute';
import {
  ALL_PAGES,
  getDefaultAllowedFeatures,
  resolveCrmRole,
} from './utils/roleAccess';

const PAGE_ROUTES = {
  Dashboard: '/',
  'Sales Pipeline': '/sales-pipeline',
  'Lead Manager': '/lead-manager',
  'Project Hub': '/project-hub',
  Accounts: '/accounts',
  Procurement: '/procurement',
  'Document Generator': '/document-generator',
  Finance: '/finance',
  'Employee Stats': '/employee-stats',
  Settings: '/settings',
  'Mobile View': '/mobile',
};

const ROUTE_TO_PAGE = Object.fromEntries(
  Object.entries(PAGE_ROUTES).map(([page, route]) => [route, page])
);

const LOGIN_ROUTE = '/login';

function normalizePath(pathname) {
  return pathname.toLowerCase().replace(/\/$/, '') || '/';
}

function isLoginPath(pathname) {
  return normalizePath(pathname) === LOGIN_ROUTE;
}

function getPageFromPath(pathname) {
  const path = normalizePath(pathname);
  if (path === LOGIN_ROUTE) return null;
  return ROUTE_TO_PAGE[path] || 'Dashboard';
}

export const logActivity = (action, userName) => {
  const logs = JSON.parse(localStorage.getItem('crm_activity_log') || '[]');
  const newLog = {
    id: Date.now(),
    action,
    userName: userName || 'System',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
  const updatedLogs = [newLog, ...logs].slice(0, 50);
  localStorage.setItem('crm_activity_log', JSON.stringify(updatedLogs));
};

const SEED_EMPLOYEES = [
  {
    id: 'dir-01',
    email: 'sales@dezytech.in',
    name: 'Director',
    role: 'Director',
    crmRole: 'Director',
    domain: 'Manager',
    status: 'Active',
    password: 'demo',
    allowedFeatures: ALL_PAGES,
  },
  {
    id: 'emp-sales-01',
    email: 'sales.rep@dezytech.in',
    name: 'Priya Sharma',
    role: 'Employee',
    crmRole: 'Sales',
    domain: 'Sales',
    status: 'Active',
    password: 'demo',
    allowedFeatures: getDefaultAllowedFeatures('Sales'),
  },
  {
    id: 'emp-acct-01',
    email: 'accounts@dezytech.in',
    name: 'Raj Mehta',
    role: 'Employee',
    crmRole: 'Accounts',
    domain: 'Accounts',
    status: 'Active',
    password: 'demo',
    allowedFeatures: getDefaultAllowedFeatures('Accounts'),
  },
  {
    id: 'emp-proc-01',
    email: 'procurement@dezytech.in',
    name: 'Anita Desai',
    role: 'Employee',
    crmRole: 'Procurement',
    domain: 'Procurement',
    status: 'Active',
    password: 'demo',
    allowedFeatures: getDefaultAllowedFeatures('Procurement'),
  },
];

function migrateEmployees(employees) {
  let changed = false;
  const migrated = employees.map((emp) => {
    const crmRole = emp.crmRole || resolveCrmRole(emp);
    const allowedFeatures = emp.allowedFeatures?.length
      ? emp.allowedFeatures
      : getDefaultAllowedFeatures(crmRole);
    if (emp.crmRole !== crmRole || !emp.allowedFeatures?.length) {
      changed = true;
      return { ...emp, crmRole, allowedFeatures };
    }
    return emp;
  });
  return { employees: migrated, changed };
}

function seedEmployees() {
  const existing = JSON.parse(localStorage.getItem('crm_employees') || '[]');
  let merged = [...existing];

  SEED_EMPLOYEES.forEach((seed) => {
    if (!merged.find((e) => e.email.toLowerCase() === seed.email.toLowerCase())) {
      merged.push(seed);
    }
  });

  const { employees, changed } = migrateEmployees(merged);
  if (changed || merged.length !== existing.length) {
    localStorage.setItem('crm_employees', JSON.stringify(employees));
  }
}

function AppContent() {
  const { user, loading, canAccessPage, allowedPages, userRole } = useAuth();
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [activePage, setActivePage] = useState(() => getPageFromPath(window.location.pathname) || 'Dashboard');
  const [userProfile, setUserProfile] = useState(
    JSON.parse(localStorage.getItem('user_profile')) || { name: 'Chandan Yadav', userId: '', phone: '', photo: '' }
  );

  const handleNavigate = (page) => {
    setActivePage(page);
    const route = PAGE_ROUTES[page] || '/';
    setPathname(route);
    window.history.pushState({ page }, '', route);
  };

  useEffect(() => {
    const onPopState = () => {
      const nextPath = window.location.pathname;
      setPathname(nextPath);
      setActivePage(getPageFromPath(nextPath) || 'Dashboard');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (loading) return;

    if (!user && !isLoginPath(pathname)) {
      window.history.replaceState(null, '', LOGIN_ROUTE);
      setPathname(LOGIN_ROUTE);
      return;
    }

    if (user && isLoginPath(pathname)) {
      const route = PAGE_ROUTES.Dashboard;
      window.history.replaceState({ page: 'Dashboard' }, '', route);
      setPathname(route);
      setActivePage('Dashboard');
    }
  }, [user, loading, pathname]);

  useEffect(() => {
    const savedProfile = localStorage.getItem('user_profile');
    if (savedProfile) setUserProfile(JSON.parse(savedProfile));

    const savedTarget = localStorage.getItem('crm_fiscal_target');
    if (!savedTarget) {
      localStorage.setItem('crm_fiscal_target', JSON.stringify({ value: 10, unit: 'Cr' }));
    }

    seedEmployees();

    if (user && !localStorage.getItem('current_user')) {
      localStorage.setItem('current_user', JSON.stringify(user));
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (!canAccessPage(activePage)) {
      const fallback = allowedPages[0] || 'Dashboard';
      if (fallback !== activePage) {
        handleNavigate(fallback);
      }
    }
  }, [user, activePage, userRole, allowedPages, canAccessPage]);

  const AccessDenied = ({ page }) => (
    <div className="p-8 text-red-600 font-bold">
      Access Denied: Your role ({userRole}) cannot access {page}.
    </div>
  );

  const renderContent = (page) => {
    if (!canAccessPage(page)) {
      return <AccessDenied page={page} />;
    }

    switch (page) {
      case 'Dashboard':
        return <Dashboard />;
      case 'Project Hub':
        return <ProjectHub />;
      case 'Sales Pipeline':
        return <SalesPipeline onNavigate={setActivePage} />;
      case 'Accounts':
        return <Accounts />;
      case 'Procurement':
        return <Procurement />;
      case 'Finance':
        return <FinanceDashboard />;
      case 'Document Generator':
        return <DocumentGenerator />;
      case 'Employee Stats':
        return <EmployeeStats />;
      case 'Settings':
        return <Settings userProfile={userProfile} setUserProfile={setUserProfile} />;
      case 'Lead Manager':
        return <LeadManager onNavigate={setActivePage} />;
      case 'Mobile View':
        return <MobileDashboard />;
      default:
        return <h1 className="text-2xl font-bold text-slate-800">{page}</h1>;
    }
  };

  if (loading) {
    return <AuthLoading />;
  }

  if (!user) {
    return <Login />;
  }

  return (
    <ProtectedRoute>
      <div className="flex w-full min-h-screen bg-slate-50">
        <Sidebar onNavigate={handleNavigate} />
        <div className="flex-1 flex flex-col ml-64">
          <Header userProfile={userProfile} setUserProfile={setUserProfile} onNavigate={handleNavigate} />
          <main className="p-8">
            {renderContent(activePage)}
          </main>
        </div>
      </div>
    </ProtectedRoute>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
