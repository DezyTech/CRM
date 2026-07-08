import React, { useState, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import { Pencil, Check, X, Users, Award, TrendingUp, Clock, AlertTriangle } from 'lucide-react';
import ActivityLog from './ActivityLog';
import { logActivity } from './App';
import AccessControlModal from './AccessControlModal';
import { useAuth } from './AuthContext';

// Executive Dashboard (Director View)
const ExecutiveDashboard = ({ selectedYear, setSelectedYear }) => {
  const [data, setData] = useState({ 
    totalSales: 0, 
    winRate: 0, 
    dailyLeads: 0, 
    target: 100000000 
  });
  const [isEditing, setIsEditing] = useState(false);
  const [tempTarget, setTempTarget] = useState('');
  const [employeeList, setEmployeeList] = useState([]);
  const [selectedEmp, setSelectedEmp] = useState(null);

  const loadDashboardData = () => {
    const savedTarget = JSON.parse(localStorage.getItem('crm_fiscal_target') || '{"value": 10, "unit": "Cr"}');
    const targetValue = savedTarget.unit === 'Cr' ? savedTarget.value * 10000000 : savedTarget.value * 100000;

    const leads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const today = new Date().toISOString().split('T')[0];
    
    const yearLeads = leads.filter(l => new Date(l.date).getFullYear() === parseInt(selectedYear));
    const wins = yearLeads.filter(l => l.status === 'Win');
    const winRate = yearLeads.length > 0 ? ((wins.length / yearLeads.length) * 100).toFixed(1) : 0;
    
    const totalSales = wins.reduce((acc, lead) => {
      const base = (Number(lead.qty) || 0) * (Number(lead.amount) || 0);
      const gstAmount = base * ((Number(lead.gst) || 18) / 100);
      return acc + base + gstAmount;
    }, 0);

    const dailyLeads = leads.filter(l => l.date === today).length;
    
    const employees = JSON.parse(localStorage.getItem('crm_employees') || '[]');
    setEmployeeList(employees);

    setData({ totalSales, winRate, dailyLeads, target: targetValue });
  };

  useEffect(() => {
    loadDashboardData();
  }, [selectedYear]);

  const handleSaveTarget = () => {
    if (window.confirm("Are you sure you want to update the company fiscal target?")) {
      localStorage.setItem('crm_fiscal_target', JSON.stringify({ value: Number(tempTarget), unit: 'Cr' }));
      logActivity(`Company target updated to ${tempTarget} Cr`, "Director");
      setIsEditing(false);
      loadDashboardData();
    }
  };

  const handleSaveAccess = (id, updates) => {
    const updated = employeeList.map((emp) => (emp.id === id ? { ...emp, ...updates } : emp));
    localStorage.setItem('crm_employees', JSON.stringify(updated));
    setEmployeeList(updated);
    setSelectedEmp(null);
    logActivity(`Role updated for employee ID: ${id} → ${updates.crmRole}`, 'Director');
  };

  const chartData = [
    { name: 'Achieved', value: data.totalSales },
    { name: 'Remaining', value: Math.max(0, data.target - data.totalSales) }
  ];

  return (
    <div className="space-y-6">
      {selectedEmp && (
        <AccessControlModal 
          employee={selectedEmp} 
          onClose={() => setSelectedEmp(null)} 
          onSave={handleSaveAccess} 
        />
      )}

      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Executive Dashboard</h1>
          <p className="text-sm text-slate-500">Corporate summary & employee privilege controller.</p>
        </div>
        <input 
          type="number" 
          value={selectedYear} 
          onChange={(e) => setSelectedYear(e.target.value)}
          className="bg-white border border-slate-200 px-4 py-2 rounded-xl font-bold text-sm text-slate-600 focus:outline-none w-28 shadow-sm"
        />
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-slate-400 text-xs font-bold uppercase">Achieved in {selectedYear}</p>
              <h2 className="text-2xl font-bold text-slate-800 mt-2">₹{(data.totalSales / 10000000).toFixed(2)} Cr</h2>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-slate-400 text-xs font-bold uppercase">Win Rate</p>
              <h2 className="text-2xl font-bold text-blue-600 mt-2">{data.winRate}%</h2>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <p className="text-slate-400 text-xs font-bold uppercase">Leads Distributed Today</p>
              <h2 className="text-2xl font-bold text-slate-800 mt-2">{data.dailyLeads}</h2>
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest">Company Fiscal Target</h2>
              {isEditing ? (
                <div className="flex gap-2">
                  <input type="number" className="w-20 border rounded px-2 text-sm" placeholder="Value" onChange={(e) => setTempTarget(e.target.value)} />
                  <button onClick={handleSaveTarget} className="text-green-600"><Check size={18}/></button>
                  <button onClick={() => setIsEditing(false)} className="text-red-600"><X size={18}/></button>
                </div>
              ) : (
                <button onClick={() => setIsEditing(true)} className="text-blue-600"><Pencil size={18}/></button>
              )}
            </div>
            <div className="text-3xl font-black text-slate-800">₹{(data.target / 10000000).toFixed(1)} Cr</div>
            <div className="w-full bg-slate-100 h-4 rounded-full mt-4 overflow-hidden">
              <div 
                className="bg-blue-600 h-full transition-all duration-1000" 
                style={{ width: `${Math.min((data.totalSales / data.target) * 100, 100)}%` }} 
              />
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="text-xs font-bold text-slate-400 uppercase mb-4">Employee Status Monitor</h3>
            <div className="space-y-2">
              {employeeList.map(emp => (
                <div key={emp.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl text-sm">
                  <div className="flex items-center gap-3">
                    <div className={`h-2 w-2 rounded-full ${emp.status === 'Active' ? 'bg-green-500' : 'bg-slate-300'}`} />
                    <span className="font-bold text-slate-700">{emp.name}</span>
                    <span className="text-xs text-slate-400">({emp.email})</span>
                  </div>
                  <button 
                    onClick={() => setSelectedEmp(emp)}
                    className="text-[10px] bg-blue-100 text-blue-700 px-3 py-1 rounded-lg font-bold hover:bg-blue-200 transition"
                  >
                    Give Access ({emp.crmRole || 'Sales'})
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 h-64 shadow-sm">
            <h3 className="text-xs font-bold text-slate-400 uppercase mb-4">Target Visualization</h3>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={chartData} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                  <Cell fill="#2563eb" />
                  <Cell fill="#e2e8f0" />
                </Pie>
                <RechartsTooltip formatter={(val) => `₹${val.toLocaleString()}`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ActivityLog />
        </div>
      </div>
    </div>
  );
};

// Salesperson Dashboard Component
const SalespersonDashboard = () => {
  const { activeUserContext, securityFilter } = useAuth();
  const [leads, setLeads] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All'); // 'All' | 'Pending' | 'Win' | 'Loss' | 'Negotiation'

  useEffect(() => {
    const rawLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    // Secure Filtering through the context security middleware
    const filteredLeads = securityFilter(rawLeads);
    setLeads(filteredLeads);
  }, [activeUserContext]);

  // Aggregate stats
  const totalLeads = leads.length;
  const pendingLeads = leads.filter(l => ['New', 'Negotiation', 'Assigned'].includes(l.status)).length;
  const winLeads = leads.filter(l => l.status === 'Win').length;
  const lossLeads = leads.filter(l => l.status === 'Loss').length;
  const negoLeads = leads.filter(l => l.status === 'Negotiation').length;

  // Filter client drill-down list
  const getDrillDownLeads = () => {
    switch (activeFilter) {
      case 'Pending':
        return leads.filter(l => ['New', 'Negotiation', 'Assigned'].includes(l.status));
      case 'Win':
        return leads.filter(l => l.status === 'Win');
      case 'Loss':
        return leads.filter(l => l.status === 'Loss');
      case 'Negotiation':
        return leads.filter(l => l.status === 'Negotiation');
      default:
        return leads;
    }
  };

  const drillDownLeads = getDrillDownLeads();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-800">My Sales Portal</h1>
        <p className="text-sm text-slate-500 font-medium">Hello, <span className="font-bold text-blue-600">{activeUserContext.name}</span>. Real-time statistics & pipeline drilldown.</p>
      </div>

      {/* STAT CARDS (Interactive counts with drill-down trigger) */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        
        {/* Card 1: Total Leads */}
        <div 
          onClick={() => setActiveFilter('All')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer shadow-sm ${activeFilter === 'All' ? 'bg-blue-600 text-white border-blue-600 scale-[1.02]' : 'bg-white text-slate-800 border-slate-200 hover:border-blue-400'}`}
        >
          <div className="flex justify-between items-center mb-3">
            <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-80">Total Leads</span>
            <Users size={16} />
          </div>
          <h2 className="text-3xl font-black">{totalLeads}</h2>
          <p className="text-[10px] mt-2 font-medium opacity-70">Entire pipeline reach</p>
        </div>

        {/* Card 2: Pending Leads */}
        <div 
          onClick={() => setActiveFilter('Pending')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer shadow-sm ${activeFilter === 'Pending' ? 'bg-amber-500 text-white border-amber-500 scale-[1.02]' : 'bg-white text-slate-800 border-slate-200 hover:border-amber-400'}`}
        >
          <div className="flex justify-between items-center mb-3">
            <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-80">Pending Leads</span>
            <Clock size={16} />
          </div>
          <h2 className="text-3xl font-black">{pendingLeads}</h2>
          <p className="text-[10px] mt-2 font-medium opacity-70">Awaiting engagement</p>
        </div>

        {/* Card 3: Total Win */}
        <div 
          onClick={() => setActiveFilter('Win')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer shadow-sm ${activeFilter === 'Win' ? 'bg-green-600 text-white border-green-600 scale-[1.02]' : 'bg-white text-slate-800 border-slate-200 hover:border-green-400'}`}
        >
          <div className="flex justify-between items-center mb-3">
            <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-80">Total Win</span>
            <Award size={16} />
          </div>
          <h2 className="text-3xl font-black">{winLeads}</h2>
          <p className="text-[10px] mt-2 font-medium opacity-70">Successful conversions</p>
        </div>

        {/* Card 4: Total Loss */}
        <div 
          onClick={() => setActiveFilter('Loss')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer shadow-sm ${activeFilter === 'Loss' ? 'bg-rose-600 text-white border-rose-600 scale-[1.02]' : 'bg-white text-slate-800 border-slate-200 hover:border-rose-400'}`}
        >
          <div className="flex justify-between items-center mb-3">
            <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-80">Total Loss</span>
            <AlertTriangle size={16} />
          </div>
          <h2 className="text-3xl font-black">{lossLeads}</h2>
          <p className="text-[10px] mt-2 font-medium opacity-70">Lost opportunities</p>
        </div>

        {/* Card 5: In Negotiation */}
        <div 
          onClick={() => setActiveFilter('Negotiation')}
          className={`p-5 rounded-2xl border transition-all cursor-pointer shadow-sm ${activeFilter === 'Negotiation' ? 'bg-purple-600 text-white border-purple-600 scale-[1.02]' : 'bg-white text-slate-800 border-slate-200 hover:border-purple-400'}`}
        >
          <div className="flex justify-between items-center mb-3">
            <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-80">In Negotiation</span>
            <TrendingUp size={16} />
          </div>
          <h2 className="text-3xl font-black">{negoLeads}</h2>
          <p className="text-[10px] mt-2 font-medium opacity-70">Contracts in review</p>
        </div>

      </div>

      {/* DRILL-DOWN DISPLAY LIST */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-extrabold text-slate-800 text-base">
              Interactive Drill-down list: <span className="text-blue-600 font-black">{activeFilter}</span> Status
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Showing client records matching selection</p>
          </div>
          <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg font-mono">
            Count: {drillDownLeads.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                <th className="p-4">Company Name</th>
                <th className="p-4">Contact Person</th>
                <th className="p-4">Product / service</th>
                <th className="p-4">Total Amount</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {drillDownLeads.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-8 text-center text-slate-400 italic font-medium">
                    No leads found for this category.
                  </td>
                </tr>
              ) : (
                drillDownLeads.map(lead => (
                  <tr key={lead.id} className="hover:bg-slate-50/50 transition">
                    <td className="p-4">
                      <p className="font-bold text-slate-800">{lead.companyName}</p>
                      <p className="text-[10px] text-slate-400">Created: {lead.date || '-'}</p>
                    </td>
                    <td className="p-4">
                      <p className="font-semibold text-slate-700">{lead.contactPerson || '-'}</p>
                      <p className="text-xs text-blue-500 underline font-mono">{lead.email || '-'}</p>
                    </td>
                    <td className="p-4 font-medium text-slate-700">{lead.product} (x{lead.qty || 1})</td>
                    <td className="p-4 font-bold text-slate-900">
                      ₹{(Number(lead.qty || 1) * Number(lead.amount || 0) * 1.18).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 rounded-lg text-[9px] font-bold uppercase border ${
                        lead.status === 'Win' ? 'bg-green-50 text-green-700 border-green-100' : 
                        lead.status === 'Loss' ? 'bg-red-50 text-red-700 border-red-100' : 
                        lead.status === 'Negotiation' ? 'bg-purple-50 text-purple-700 border-purple-100' : 
                        'bg-blue-50 text-blue-700 border-blue-100'
                      }`}>
                        {lead.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const Dashboard = () => {
  const { userRole, impersonatedEmployee } = useAuth();
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const isViewingAsStaff = userRole !== 'Director';

  return (
    <div className="p-2 space-y-6">
      {impersonatedEmployee && (
        <div className="bg-amber-500 text-white px-6 py-3 rounded-2xl font-bold flex justify-between items-center shadow-md animate-pulse">
          <span className="text-sm">
            🚨 GLOBAL CONTROL ACTIVE: Viewing portal as staff <span className="underline font-black">{impersonatedEmployee.name}</span> ({impersonatedEmployee.email})
          </span>
        </div>
      )}

      {isViewingAsStaff ? (
        <SalespersonDashboard />
      ) : (
        <ExecutiveDashboard selectedYear={selectedYear} setSelectedYear={setSelectedYear} />
      )}
    </div>
  );
};

export default Dashboard;
