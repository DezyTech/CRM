import React, { useState, useEffect } from 'react';
import LeadTable from './LeadTable';
import LeadUpload from './LeadUpload';
import { useAuth } from './AuthContext';
import { canManageLeads, getSalesEmployees, getEmployeeByEmail } from './utils/roleAccess';

const LeadManager = ({ onNavigate }) => {
  const { activeUserContext, securityFilter, userRole } = useAuth();
  const [leads, setLeads] = useState([]);
  const [salesEmployees, setSalesEmployees] = useState([]);
  const canAssign = canManageLeads(userRole, getEmployeeByEmail(activeUserContext?.email));
  
  const [leadData, setLeadData] = useState({ 
    companyName: '', 
    contactPerson: '', 
    contactNumber: '', 
    email: '', 
    address: '', // Added for Quotation/Invoice
    product: '', 
    qty: 0, 
    amount: 0, 
    assignedTo: '',
    assignedToEmail: '' // Added for security filter
  });

  useEffect(() => {
    const rawLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const filteredLeads = securityFilter(rawLeads);
    setLeads(filteredLeads);

    setSalesEmployees(getSalesEmployees());
  }, [activeUserContext]);

  const handleManualSubmit = () => {
    const assignedEmployee = salesEmployees.find(emp => emp.name === leadData.assignedTo);

    const newLead = { 
      ...leadData, 
      id: Date.now(), 
      date: new Date().toISOString().split('T')[0],
      status: leadData.assignedTo ? 'Assigned' : 'New', // Auto-set status if assigned
      gst: 18,
      createdBy: activeUserContext.email, // Assign current user as creator
      assignedToEmail: assignedEmployee ? assignedEmployee.email : ''
    };

    const allLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const updatedAllLeads = [...allLeads, newLead];
    localStorage.setItem('crm_leads', JSON.stringify(updatedAllLeads));
    
    const filteredUpdatedLeads = securityFilter(updatedAllLeads);
    setLeads(filteredUpdatedLeads);
    setLeadData({ companyName: '', contactPerson: '', contactNumber: '', email: '', address: '', product: '', qty: 0, amount: 0, assignedTo: '', assignedToEmail: '' });
  };

  const handleExcelUpload = (importedLeads) => {
    const formattedLeads = importedLeads.map(l => ({
      id: Date.now() + Math.random(),
      companyName: l['Company Name'] || '',
      contactPerson: l['Contact Person'] || '',
      contactNumber: l['Contact Number'] || '',
      email: l['Email'] || '',
      address: l['Address'] || '', // Added for Quotation/Invoice
      product: l['Product'] || '',
      qty: l['Qty'] || 0,
      amount: 0,
      assignedTo: '',
      assignedToEmail: '', // Added for security
      createdBy: activeUserContext.email, // Assign current user as creator
      status: 'New',
      date: new Date().toISOString().split('T')[0],
      gst: 18
    }));
    const allLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const updatedAllLeads = [...allLeads, ...formattedLeads];
    localStorage.setItem('crm_leads', JSON.stringify(updatedAllLeads));
    
    const filteredUpdatedLeads = securityFilter(updatedAllLeads);
    setLeads(filteredUpdatedLeads);
  };

  const handleUpdateLead = (id, updatedData) => {
    const allLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');

    const updatedAllLeads = allLeads.map(l => {
      if (l.id === id) {
        const merged = { ...l, ...updatedData };
        if (updatedData.assignedTo !== undefined) {
          if (updatedData.assignedTo) {
            const assignedEmployee = salesEmployees.find(emp => emp.name === updatedData.assignedTo);
            merged.assignedToEmail = assignedEmployee ? assignedEmployee.email : merged.assignedToEmail || '';
          } else {
            merged.assignedToEmail = '';
          }
        }
        return merged;
      }
      return l;
    });
    localStorage.setItem('crm_leads', JSON.stringify(updatedAllLeads));

    const filteredUpdatedLeads = securityFilter(updatedAllLeads);
    setLeads(filteredUpdatedLeads);
  };

  const handleRemoveLead = (id) => {
    const lead = leads.find((l) => l.id === id);
    const label = lead?.companyName || 'this lead';
    if (!window.confirm(`Remove "${label}" from Lead Manager? This cannot be undone.`)) {
      return;
    }

    const allLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const updatedAllLeads = allLeads.filter((l) => l.id !== id);
    localStorage.setItem('crm_leads', JSON.stringify(updatedAllLeads));

    const filteredUpdatedLeads = securityFilter(updatedAllLeads);
    setLeads(filteredUpdatedLeads);
  };

  return (
    <div className="p-8 space-y-8">
      <LeadUpload onUpload={handleExcelUpload} />

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <h2 className="font-bold text-lg mb-4">Direct Lead Entry</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input placeholder="Company Name" className="border p-3 rounded-xl" value={leadData.companyName} onChange={(e) => setLeadData({...leadData, companyName: e.target.value})} />
          <input placeholder="Contact Person" className="border p-3 rounded-xl" value={leadData.contactPerson} onChange={(e) => setLeadData({...leadData, contactPerson: e.target.value})} />
          <input placeholder="Contact Number" className="border p-3 rounded-xl" value={leadData.contactNumber} onChange={(e) => setLeadData({...leadData, contactNumber: e.target.value})} />
          <input placeholder="Email Address" className="border p-3 rounded-xl" value={leadData.email} onChange={(e) => setLeadData({...leadData, email: e.target.value})} />
          <textarea placeholder="Client Address" rows="2" className="border p-3 rounded-xl md:col-span-3" value={leadData.address} onChange={(e) => setLeadData({...leadData, address: e.target.value})} />
          <input placeholder="Product" className="border p-3 rounded-xl" value={leadData.product} onChange={(e) => setLeadData({...leadData, product: e.target.value})} />
          <input type="number" placeholder="Quantity" className="border p-3 rounded-xl" value={leadData.qty} onChange={(e) => setLeadData({...leadData, qty: Number(e.target.value)})} />
          <input type="number" placeholder="Amount" className="border p-3 rounded-xl" value={leadData.amount} onChange={(e) => setLeadData({...leadData, amount: Number(e.target.value)})} />
          
          {canAssign && (
            <select className="border p-3 rounded-xl md:col-span-2" value={leadData.assignedTo} onChange={(e) => setLeadData({...leadData, assignedTo: e.target.value})}>
              <option value="">Assign To Employee (Optional)</option>
              {salesEmployees.map(emp => <option key={emp.email} value={emp.name}>{emp.name}</option>)}
            </select>
          )}
        </div>
        <button onClick={handleManualSubmit} className="mt-6 bg-blue-600 text-white px-8 py-3 rounded-xl font-bold">
          Send Lead
        </button>
      </div>

      <LeadTable
        leads={leads}
        onUpdateLead={handleUpdateLead}
        onRemoveLead={canAssign ? handleRemoveLead : undefined}
        onNavigate={onNavigate}
        canManageLeads={canAssign}
        salesEmployees={salesEmployees}
      />
    </div>
  );
};

export default LeadManager;