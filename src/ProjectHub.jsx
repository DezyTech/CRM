import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

const ProjectHub = () => {
  const { securityFilter, activeUserContext } = useAuth();
  const [projects, setProjects] = useState([]);

  useEffect(() => {
    const allLeads = JSON.parse(localStorage.getItem("crm_leads") || "[]");
    // Apply security filter first, then filter for 'Win' status
    const securedLeads = securityFilter(allLeads);
    const wonLeads = securedLeads.filter(lead => lead.status === "Win");
    setProjects(wonLeads);
  }, [activeUserContext]);

  return (
    <div className="w-full">
      <h1 className="text-2xl font-bold text-slate-800 mb-8">Project Hub</h1>
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500 uppercase font-bold text-[10px]">
            <tr>
              <th className="px-6 py-4">Lead Date</th>
              <th className="px-6 py-4">Client/Company</th>
              <th className="px-6 py-4">Product/Service</th>
              <th className="px-6 py-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.length === 0 ? (
              <tr>
                <td colSpan="4" className="px-6 py-8 text-center text-slate-400">No active projects found. Win a lead to see it here.</td>
              </tr>
            ) : (
              projects.map((project) => (
                <tr key={project.id} className="hover:bg-slate-50/50">
                  <td className="px-6 py-4 font-mono text-slate-500">{project.date}</td>
                  <td className="px-6 py-4 font-bold text-slate-800">{project.companyName}</td>
                  <td className="px-6 py-4 text-slate-600">{project.product}</td>
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 bg-green-50 text-green-700 rounded-lg text-[10px] font-bold uppercase border border-green-100">
                      Active Deployment
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProjectHub;