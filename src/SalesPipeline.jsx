import React, { useState, useEffect } from 'react';
import LeadModal from './LeadModal';
import LeadTable from './LeadTable';
import { useAuth } from './AuthContext';

const SalesPipeline = ({ onNavigate }) => {
  const { securityFilter, activeUserContext } = useAuth();
  const [leads, setLeads] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [fromDate, setFromDate] = useState(new Date().toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);

  const loadData = () => {
    const allLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    
    // Security filtering by active context / role with JWT validation
    const securedLeads = securityFilter(allLeads);
    setLeads(securedLeads);
  };

  useEffect(() => {
    loadData();
  }, [activeUserContext]);

  // This function receives the updated data from LeadTable and saves it to localStorage
  const updateLead = (id, updatedData) => {
    const masterLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const updatedMaster = masterLeads.map(lead => 
      lead.id === id ? { ...lead, ...updatedData } : lead
    );
    
    localStorage.setItem('crm_leads', JSON.stringify(updatedMaster));
    loadData(); // Refresh the list
  };

  const addLead = (newLead) => {
    const masterLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const leadWithId = { 
      ...newLead, 
      id: Date.now(), 
      status: 'New',
      date: new Date().toISOString().split('T')[0]
    };
    
    localStorage.setItem('crm_leads', JSON.stringify([...masterLeads, leadWithId]));
    setShowModal(false);
    loadData(); 
  };

  const filteredLeads = leads.filter(lead => {
    const leadDate = lead.date || new Date().toISOString().split('T')[0];
    return leadDate >= fromDate && leadDate <= toDate;
  });

  return (
    <div className="w-full p-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-slate-800">Sales Pipeline</h1>
        
        <div className="flex gap-3 items-center">
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="p-2 border border-slate-200 rounded-lg text-sm" />
          <span className="text-slate-400 font-bold">to</span>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="p-2 border border-slate-200 rounded-lg text-sm" />
          <button onClick={loadData} className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg font-bold text-sm hover:bg-slate-200">Refresh</button>
          <button onClick={() => setShowModal(true)} className="bg-blue-600 text-white px-6 py-2 rounded-xl font-bold text-sm hover:bg-blue-700 transition-all shadow-sm">+ New Lead</button>
        </div>
      </div>

      {/* The table now handles the Edit/Save logic via the updateLead prop */}
      <LeadTable
        leads={filteredLeads}
        onUpdateLead={updateLead}
        onNavigate={onNavigate}
      />

      {showModal && (
        <LeadModal 
          onClose={() => setShowModal(false)} 
          onAddLead={addLead} 
        />
      )}
    </div>
  );
};

export default SalesPipeline;