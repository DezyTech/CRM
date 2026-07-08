import React, { useState } from 'react';
import { productCatalog } from './productCatalog';

const LeadModal = ({ onClose, onAddLead }) => {
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    status: 'New',
    companyName: '',
    city: '',
    product: '',
    qty: 0,
    amount: 0,
    gst: 18, // Added default GST
    contactPerson: '',
    email: '',
    remarks: ''
  });

  const handleProductChange = (e) => {
    const model = e.target.value;
    const info = productCatalog[model];
    setFormData({
      ...formData,
      product: info ? info.name : model,
      amount: info ? info.price : 0
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onAddLead(formData);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center z-50">
      <div className="bg-white p-8 rounded-2xl w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl font-bold text-slate-800 mb-6">Add New Lead</h2>
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">
          <input placeholder="Company Name" required className="p-3 border rounded-xl" onChange={(e) => setFormData({...formData, companyName: e.target.value})} />
          <input placeholder="City" className="p-3 border rounded-xl" onChange={(e) => setFormData({...formData, city: e.target.value})} />
          
          <select className="p-3 border rounded-xl" onChange={handleProductChange}>
            <option value="">Select Product Model</option>
            {Object.keys(productCatalog).map(model => <option key={model} value={model}>{model}</option>)}
          </select>
          
          <input type="number" placeholder="Quantity" required className="p-3 border rounded-xl" onChange={(e) => setFormData({...formData, qty: Number(e.target.value)})} />
          <input type="number" placeholder="Amount" value={formData.amount} className="p-3 border rounded-xl" onChange={(e) => setFormData({...formData, amount: Number(e.target.value)})} />
          
          {/* GST Selection added for consistency with table */}
          <select className="p-3 border rounded-xl" value={formData.gst} onChange={(e) => setFormData({...formData, gst: Number(e.target.value)})}>
            {[5, 12, 18, 28].map(rate => <option key={rate} value={rate}>GST {rate}%</option>)}
          </select>

          <input placeholder="Contact Person" className="p-3 border rounded-xl" onChange={(e) => setFormData({...formData, contactPerson: e.target.value})} />
          <input placeholder="Email" className="col-span-2 p-3 border rounded-xl" onChange={(e) => setFormData({...formData, email: e.target.value})} />
          
          <div className="col-span-2 flex justify-end gap-4 mt-4">
            <button type="button" onClick={onClose} className="px-6 py-2 text-slate-500 font-bold">Cancel</button>
            <button type="submit" className="px-6 py-2 bg-blue-600 text-white font-bold rounded-xl">Save Lead</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default LeadModal;