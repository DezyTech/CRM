import React, { useState, useEffect } from 'react';

const MobileDashboard = () => {
  const [data, setData] = useState({ totalSales: 0, winRate: 0 });

  useEffect(() => {
    const leads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const wins = leads.filter(l => l.status === 'Win');
    const totalSales = wins.reduce((acc, lead) => acc + (Number(lead.qty || 0) * Number(lead.amount || 0)), 0);
    setData({ totalSales: (totalSales / 10000000).toFixed(2), winRate: wins.length });
  }, []);

  return (
    <div className="p-4 space-y-4 bg-slate-50 min-h-screen">
      <h2 className="text-xl font-black text-slate-800 uppercase">Director View</h2>
      
      {/* Quick Metrics */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[9px] font-bold text-slate-400 uppercase">Sales (Cr)</p>
          <p className="text-xl font-black text-blue-600">₹{data.totalSales}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <p className="text-[9px] font-bold text-slate-400 uppercase">Total Wins</p>
          <p className="text-xl font-black text-slate-800">{data.winRate}</p>
        </div>
      </div>

      {/* Simplified Log */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <p className="text-[10px] font-bold text-slate-400 uppercase mb-4">Latest Activity</p>
        <div className="space-y-4">
           {/* Just the first 5 logs for speed */}
           {JSON.parse(localStorage.getItem('crm_activity_log') || '[]').slice(0, 5).map(log => (
             <div key={log.id} className="border-b border-slate-100 pb-2">
               <p className="text-xs font-bold text-slate-700">{log.action}</p>
               <p className="text-[9px] text-slate-400">{log.timestamp}</p>
             </div>
           ))}
        </div>
      </div>
    </div>
  );
};

export default MobileDashboard;