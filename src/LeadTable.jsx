import React, { useState } from 'react';
import { setDocumentContext } from './utils/documentEngine';

const QUOTATION_STATUSES = ['New', 'Negotiation'];

const LeadTable = ({ leads, onUpdateLead, onRemoveLead, onNavigate, canManageLeads = false, salesEmployees = [] }) => {
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});

  const startEdit = (lead) => {
    setEditingId(lead.id);
    setEditForm({ ...lead });
  };

  const saveEdit = (id) => {
    onUpdateLead(id, editForm);
    setEditingId(null);
  };

  const calculateTotal = (qty, amt, gst) => {
    const base = (Number(qty) || 0) * (Number(amt) || 0);
    const taxRate = (Number(gst) || 18) / 100;
    return (base + (base * taxRate)).toFixed(2);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <table className="w-full text-left border-collapse">
        <thead className="bg-slate-50 border-b border-slate-100">
          <tr>
            {['Company', 'Contact', 'Product', 'Qty', 'Total (inc. GST)', 'Status', ...(canManageLeads ? ['Assignment'] : []), 'Action'].map((head) => (
              <th key={head} className="p-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider">{head}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {leads.map((lead) => (
            <tr key={lead.id} className="hover:bg-slate-50 transition-colors">
              <td className="p-4">
                {editingId === lead.id ? (
                  <input className="border-b border-blue-500 w-full text-sm" value={editForm.companyName} onChange={(e) => setEditForm({...editForm, companyName: e.target.value})} />
                ) : (
                  <span className="font-bold text-slate-800 text-sm">{lead.companyName}</span>
                )}
              </td>
              <td className="p-4">
                {editingId === lead.id ? (
                  <div className="space-y-1">
                    <input className="border-b border-blue-500 w-full text-xs" placeholder="Name" value={editForm.contactPerson} onChange={(e) => setEditForm({...editForm, contactPerson: e.target.value})} />
                    <input className="border-b border-blue-500 w-full text-xs" placeholder="Number" value={editForm.contactNumber} onChange={(e) => setEditForm({...editForm, contactNumber: e.target.value})} />
                    <input className="border-b border-blue-500 w-full text-xs" placeholder="Email" value={editForm.email} onChange={(e) => setEditForm({...editForm, email: e.target.value})} />
                  </div>
                ) : (
                  <>
                    <p className="text-sm font-bold">{lead.contactPerson || '-'}</p>
                    <p className="text-xs text-slate-400">{lead.contactNumber || '-'}</p>
                    <p className="text-xs text-blue-500 underline">{lead.email || '-'}</p>
                  </>
                )}
              </td>
              <td className="p-4"><span className="text-sm text-slate-600">{lead.product}</span></td>
              <td className="p-4"><span className="text-sm">{lead.qty}</span></td>
              
              {/* EDITABLE AMOUNT COLUMN */}
              <td className="p-4 font-bold text-slate-900">
                {editingId === lead.id ? (
                   <input 
                     type="number" 
                     className="border-b border-blue-500 w-20 text-sm" 
                     value={editForm.amount || 0} 
                     onChange={(e) => setEditForm({...editForm, amount: Number(e.target.value)})} 
                   />
                ) : (
                  `₹${calculateTotal(lead.qty, lead.amount, lead.gst)}`
                )}
              </td>

              <td className="p-4">
                {editingId === lead.id ? (
                  <select className="border rounded text-xs p-1" value={editForm.status} onChange={(e) => setEditForm({...editForm, status: e.target.value})}>
                    {['New', 'Negotiation', 'Win', 'Loss', 'Closed', 'Dead', 'Assigned'].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                ) : (
                  <div className="flex flex-col gap-1.5 items-start">
                    <span className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase ${lead.status === 'Win' ? 'bg-green-100 text-green-700' : lead.status === 'Loss' ? 'bg-red-100 text-red-700' : 'bg-blue-50 text-blue-700'}`}>{lead.status}</span>
                    {lead.status === 'Win' && (
                      <div className="flex flex-col gap-1 items-start">
                        {lead.poName ? (
                          <div className="text-[10px] text-green-600 font-semibold flex flex-col bg-green-50 px-1.5 py-0.5 rounded border border-green-100">
                            <span className="truncate max-w-[120px]" title={lead.poName}>📄 {lead.poName}</span>
                            <span className="text-[8px] text-slate-400 font-normal">Date: {lead.poUploadedAt}</span>
                          </div>
                        ) : (
                          <label className="cursor-pointer bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 font-bold text-[9px] px-2 py-1 rounded transition-all">
                            Upload PO
                            <input 
                              type="file" 
                              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                              className="hidden" 
                              onChange={(e) => {
                                const file = e.target.files[0];
                                if (file) {
                                  const reader = new FileReader();
                                  reader.onloadend = () => {
                                    onUpdateLead(lead.id, { 
                                      poFile: reader.result, 
                                      poName: file.name,
                                      poUploadedAt: new Date().toLocaleDateString()
                                    });
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }} 
                            />
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </td>

              {canManageLeads && (
                <td className="p-4">
                  {lead.assignedTo ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-blue-600">✔ {lead.assignedTo}</span>
                      <button
                        onClick={() => onUpdateLead(lead.id, { status: 'New', assignedTo: '', assignedToEmail: '' })}
                        className="text-[10px] text-red-500 underline font-bold hover:text-red-700"
                      >
                        UNDO
                      </button>
                    </div>
                  ) : (
                    <select
                      className="border rounded p-1 text-xs w-full"
                      defaultValue=""
                      onChange={(e) => {
                        const name = e.target.value;
                        if (!name) return;
                        onUpdateLead(lead.id, { status: 'Assigned', assignedTo: name });
                      }}
                    >
                      <option value="">Assign To...</option>
                      {salesEmployees.map(emp => <option key={emp.email} value={emp.name}>{emp.name}</option>)}
                    </select>
                  )}
                </td>
              )}

              <td className="p-4">
                {editingId === lead.id ? (
                  <button onClick={() => saveEdit(lead.id)} className="text-xs font-bold text-green-600 hover:underline">SAVE</button>
                ) : (
                  <div className="flex flex-col gap-1.5 items-start">
                    <button onClick={() => startEdit(lead)} className="text-xs font-bold text-slate-400 hover:underline">EDIT</button>
                    {canManageLeads && onRemoveLead && (
                      <button
                        onClick={() => onRemoveLead(lead.id)}
                        className="text-xs font-bold text-red-500 hover:underline"
                      >
                        REMOVE
                      </button>
                    )}
                    {QUOTATION_STATUSES.includes(lead.status) && onNavigate && (
                      <button
                        onClick={() => {
                          setDocumentContext({ leadId: lead.id, mode: 'quotation' });
                          onNavigate('Document Generator');
                        }}
                        className="text-[10px] font-bold text-white bg-blue-600 hover:bg-blue-700 px-2 py-1 rounded-lg transition"
                      >
                        Generate Quotation
                      </button>
                    )}
                    {lead.quotationGenerated && (
                      <span className="text-[9px] font-semibold text-green-700 bg-green-50 px-1.5 py-0.5 rounded border border-green-100">
                        QTN: {lead.quotationNumber || 'Saved'}
                      </span>
                    )}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default LeadTable;