import React, { useState, useEffect, useCallback } from 'react';
import companyLogo from './assets/logo.png';
import { useAuth } from './AuthContext';
import { getPendingProcurementCount, PROCUREMENT_UPDATE_EVENT } from './utils/procurementUtils';

const ALL_NAV_ITEMS = [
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

const Sidebar = ({ onNavigate }) => {
  const {
    isDirector,
    startImpersonation,
    stopImpersonation,
    impersonatedEmployee,
    activeUserContext,
    securityFilter,
    canAccessPage,
    userRole,
    isImpersonating,
  } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [pendingProcurement, setPendingProcurement] = useState(0);

  const refreshPendingCount = useCallback(() => {
    setPendingProcurement(getPendingProcurementCount(securityFilter));
  }, [securityFilter]);

  useEffect(() => {
    if (isDirector) {
      const storedEmployees = JSON.parse(localStorage.getItem('crm_employees') || '[]');
      setEmployees(storedEmployees.filter((emp) => emp.status === 'Active'));
    }
  }, [isDirector]);

  useEffect(() => {
    refreshPendingCount();
    window.addEventListener(PROCUREMENT_UPDATE_EVENT, refreshPendingCount);
    return () => window.removeEventListener(PROCUREMENT_UPDATE_EVENT, refreshPendingCount);
  }, [refreshPendingCount, activeUserContext]);

  const visibleNavItems = ALL_NAV_ITEMS.filter((item) => canAccessPage(item));

  const handleImpersonationChange = (e) => {
    const selectedEmail = e.target.value;
    if (!selectedEmail) {
      stopImpersonation();
    } else {
      const emp = employees.find((emp) => emp.email === selectedEmail);
      if (emp) {
        startImpersonation(emp);
      }
    }
  };

  const roleBadgeColor = {
    Director: 'bg-purple-100 text-purple-700',
    Sales: 'bg-blue-100 text-blue-700',
    Accounts: 'bg-emerald-100 text-emerald-700',
    Procurement: 'bg-amber-100 text-amber-700',
  };

  return (
    <aside className="w-64 h-screen bg-white border-r border-slate-200 flex flex-col fixed left-0 top-0 z-40">
      <div className="h-28 flex items-center justify-center px-4 border-b border-slate-100">
        <img
          src={companyLogo}
          alt="Dezy Tech"
          className="w-full max-w-[180px] h-auto object-contain scale-110"
        />
      </div>

      <nav className="flex-1 py-6 px-4 space-y-1 overflow-y-auto">
        {visibleNavItems.map((item) => (
          <button
            key={item}
            onClick={() => onNavigate(item)}
            className="w-full text-left px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-500 hover:text-blue-700 hover:bg-blue-50/80 rounded-xl transition-all duration-200 flex items-center justify-between"
          >
            <span>{item}</span>
            {item === 'Procurement' && pendingProcurement > 0 && (
              <span className="min-w-[1.25rem] h-5 px-1.5 flex items-center justify-center rounded-full bg-amber-500 text-white text-[9px] font-black">
                {pendingProcurement}
              </span>
            )}
          </button>
        ))}
      </nav>

      {isDirector && (
        <div className="p-4 border-t border-slate-100 bg-slate-50">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse"></span>
            Global Control View
          </p>
          <div className="space-y-2">
            <select
              value={impersonatedEmployee?.email || ''}
              onChange={handleImpersonationChange}
              className="w-full text-xs p-2 border border-slate-200 rounded-lg bg-white font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Full Global View</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.email}>
                  View: {emp.name} ({emp.crmRole || 'Sales'})
                </option>
              ))}
            </select>

            {impersonatedEmployee && (
              <div className="flex flex-col gap-1.5 p-2 bg-blue-50 rounded-lg border border-blue-100">
                <span className="text-[10px] text-blue-700 font-bold">
                  Active Portal: {impersonatedEmployee.name}
                </span>
                <button
                  onClick={stopImpersonation}
                  className="w-full text-center text-[9px] font-bold uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-700 py-1.5 rounded transition"
                >
                  Exit Control
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="p-4 border-t border-slate-100 text-center bg-slate-50/50 space-y-2">
        <span
          className={`inline-block text-[9px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${roleBadgeColor[userRole] || 'bg-slate-100 text-slate-600'}`}
        >
          {isImpersonating ? `Viewing as ${userRole}` : `Logged in as ${userRole}`}
        </span>
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Dezy Tech // V.1.1
        </p>
      </div>
    </aside>
  );
};

export default Sidebar;
