import React, { useState, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { logActivity } from './App'; // This is now correctly imported as a named export

const EmployeeStats = () => {
  const [stats, setStats] = useState([]);
  const [selectedEmp, setSelectedEmp] = useState(null);
  const [editingTarget, setEditingTarget] = useState({ email: null, value: '' });

  const loadData = () => {
    const leads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const targets = JSON.parse(localStorage.getItem('employee_targets') || '{}');
    const allEmployees = JSON.parse(localStorage.getItem('crm_employees') || '[]');
    
    const activeEmployees = allEmployees.filter(emp => emp.status !== 'Inactive');

    const performanceMap = activeEmployees.reduce((acc, emp) => {
      acc[emp.email] = { 
        email: emp.email,
        name: emp.name, 
        deals: 0, 
        totalValue: 0,
        win: 0,
        loss: 0,
        nego: 0,
        target: targets[emp.email]?.monthly || 1000000 
      };
      return acc;
    }, {});

    leads.forEach((lead) => {
      const email = lead.createdBy;
      if (performanceMap[email]) {
        if (lead.status === 'Win') {
          performanceMap[email].win += 1;
          performanceMap[email].totalValue += (Number(lead.qty || 0) * Number(lead.amount || 0));
        }
        if (lead.status === 'Loss') performanceMap[email].loss += 1;
        if (lead.status === 'Negotiation') performanceMap[email].nego += 1;
        performanceMap[email].deals = performanceMap[email].win;
      }
    });

    setStats(Object.values(performanceMap));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveTarget = (email) => {
    const targets = JSON.parse(localStorage.getItem('employee_targets') || '{}');
    const empName = stats.find(e => e.email === email)?.name || "Staff";
    
    targets[email] = { monthly: Number(editingTarget.value) };
    localStorage.setItem('employee_targets', JSON.stringify(targets));
    
    // LOG THE ACTION
    logActivity(`Updated ${empName} target to ₹${Number(editingTarget.value).toLocaleString()}`, "Director");
    
    setEditingTarget({ email: null, value: '' });
    loadData();
  };

  const getDaysLeft = () => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  };

  const chartData = (emp) => [
    { name: 'Achieved', value: emp.totalValue },
    { name: 'Pending', value: Math.max(0, emp.target - emp.totalValue) }
  ];

  return (
    <div className="w-full p-8 space-y-8">
      <h1 className="text-2xl font-bold text-slate-800">Employee Performance Analytics</h1>
      
      <div className="grid grid-cols-1 gap-6">
        {stats.map((emp, index) => (
          <div key={index} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-800">{emp.name}</h3>
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">{emp.email}</p>
              </div>
              <button onClick={() => setSelectedEmp(emp)} className="text-blue-600 font-bold text-sm hover:underline">
                More Details →
              </button>
            </div>

            <div className="grid grid-cols-5 gap-4 items-center">
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={chartData(emp)} innerRadius={30} outerRadius={50} dataKey="value">
                      <Cell fill="#2563eb" /> 
                      <Cell fill="#e2e8f0" />
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-col">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Achieved</p>
                <p className="text-lg font-bold text-slate-800">₹{emp.totalValue.toLocaleString()}</p>
              </div>
              <div className="flex flex-col">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Target</p>
                {editingTarget.email === emp.email ? (
                  <div className="flex gap-2">
                    <input type="number" className="w-24 border rounded px-1 text-sm" value={editingTarget.value} onChange={(e) => setEditingTarget({...editingTarget, value: e.target.value})} />
                    <button onClick={() => handleSaveTarget(emp.email)} className="bg-blue-600 text-white text-[10px] px-2 rounded">Save</button>
                  </div>
                ) : (
                  <p className="text-lg font-bold text-slate-800 cursor-pointer hover:text-blue-600" onClick={() => setEditingTarget({email: emp.email, value: emp.target})}>₹{emp.target.toLocaleString()}</p>
                )}
              </div>
              <div className="flex flex-col">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Pending</p>
                <p className="text-lg font-bold text-red-600">₹{Math.max(0, emp.target - emp.totalValue).toLocaleString()}</p>
              </div>
              <div className="flex flex-col">
                <p className="text-[10px] text-slate-400 font-bold uppercase">Days Left</p>
                <p className="text-lg font-bold text-slate-800">{getDaysLeft()} Days</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedEmp && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-8 z-50">
          <div className="bg-white p-8 rounded-2xl w-full max-w-md shadow-2xl">
            <h2 className="text-xl font-bold mb-6 text-slate-800">{selectedEmp.name} - Performance Overview</h2>
            <div className="space-y-4">
              <div className="flex justify-between py-2 border-b"><span>Total Wins:</span><span className="font-bold text-green-600">{selectedEmp.win}</span></div>
              <div className="flex justify-between py-2 border-b"><span>Total Loss:</span><span className="font-bold text-red-600">{selectedEmp.loss}</span></div>
              <div className="flex justify-between py-2 border-b"><span>In Negotiation:</span><span className="font-bold text-orange-500">{selectedEmp.nego}</span></div>
              <button onClick={() => setSelectedEmp(null)} className="w-full mt-6 bg-slate-800 text-white py-3 rounded-xl font-bold">Close Details</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeStats;