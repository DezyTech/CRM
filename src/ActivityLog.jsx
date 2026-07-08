import React, { useState, useEffect } from 'react';

const ActivityLog = () => {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    const data = JSON.parse(localStorage.getItem('crm_activity_log') || '[]');
    setLogs(data);
  }, []);

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm w-full">
      <h2 className="text-sm font-black text-slate-800 uppercase tracking-widest mb-6">Live Activity Feed</h2>
      <div className="space-y-6">
        {logs.length === 0 ? <p className="text-xs text-slate-400">No activity recorded.</p> : 
          logs.map(log => (
            <div key={log.id} className="relative pl-6 border-l border-slate-200">
              <div className="absolute -left-1 top-1 w-2 h-2 rounded-full bg-blue-500"></div>
              <p className="text-xs font-bold text-slate-800">{log.action}</p>
              <p className="text-[9px] text-slate-400 uppercase font-bold mt-0.5">{log.userName} • {log.timestamp}</p>
            </div>
          ))
        }
      </div>
    </div>
  );
};

export default ActivityLog;