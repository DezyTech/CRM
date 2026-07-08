import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

const FinanceDashboard = () => {
  const { securityFilter, activeUserContext } = useAuth();
  const [wonLeads, setWonLeads] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    type: 'Vendor Payment',
    vendorName: '',
    amount: '',
    status: 'Pending',
    date: new Date().toISOString().split('T')[0]
  });

  const loadFinanceData = () => {
    // Load leads to calculate invoice revenues and PO values
    const allLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const securedLeads = securityFilter(allLeads);
    const won = securedLeads.filter(lead => lead.status === 'Win');
    setWonLeads(won);

    // Load expenses
    const storedExpenses = JSON.parse(localStorage.getItem('crm_expenses') || '[]');
    // Seed default expenses if empty for realistic P&L visibility
    if (storedExpenses.length === 0) {
      const defaultExpenses = [
        { id: 1, type: 'Vendor Payment', vendorName: 'NetApp Servers Inc.', amount: 450000, status: 'Paid', date: '2026-06-15' },
        { id: 2, type: 'Vendor Payment', vendorName: 'Dezy Cloud Provider', amount: 150000, status: 'Pending', date: '2026-06-20' },
        { id: 3, type: 'Operating Expense', vendorName: 'Noida Office Rent', amount: 80000, status: 'Paid', date: '2026-06-01' },
        { id: 4, type: 'Operating Expense', vendorName: 'High-speed Fiber Internet', amount: 12000, status: 'Paid', date: '2026-06-05' }
      ];
      localStorage.setItem('crm_expenses', JSON.stringify(defaultExpenses));
      setExpenses(defaultExpenses);
    } else {
      setExpenses(storedExpenses);
    }
  };

  useEffect(() => {
    loadFinanceData();
  }, []);

  const calculateTotal = (qty, amt, gst) => {
    const base = (Number(qty) || 0) * (Number(amt) || 0);
    const taxRate = (Number(gst) || 18) / 100;
    return base + (base * taxRate);
  };

  // Calculations
  // 1. Received POs: Total value of all won leads with an uploaded PO file
  const poReceivedLeads = wonLeads.filter(lead => !!lead.poName);
  const totalReceivedPOVal = poReceivedLeads.reduce((acc, lead) => {
    return acc + calculateTotal(lead.qty, lead.amount, lead.gst);
  }, 0);

  // 2. Revenue from Paid Invoices
  const revenueFromPaidInvoices = wonLeads
    .filter(lead => lead.invoiceGenerated && lead.invoiceStatus === 'Paid')
    .reduce((acc, lead) => {
      const base = calculateTotal(lead.qty, lead.amount, lead.gst);
      const discount = lead.discount || 0;
      return acc + Math.max(0, base - discount);
    }, 0);

  // Total Invoiced Value (all generated invoices)
  const totalInvoicedValue = wonLeads
    .filter(lead => lead.invoiceGenerated)
    .reduce((acc, lead) => {
      const base = calculateTotal(lead.qty, lead.amount, lead.gst);
      const discount = lead.discount || 0;
      return acc + Math.max(0, base - discount);
    }, 0);

  // 3. Pending Payments (Invoiced but Pending, or Won Leads but not yet Paid)
  // We can calculate this as: Total Invoiced Value (Pending status) + Won Leads without generated Invoices
  const pendingInvoicedValue = wonLeads
    .filter(lead => lead.invoiceGenerated && lead.invoiceStatus === 'Pending')
    .reduce((acc, lead) => {
      const base = calculateTotal(lead.qty, lead.amount, lead.gst);
      const discount = lead.discount || 0;
      return acc + Math.max(0, base - discount);
    }, 0);

  const uninvoicedWonValue = wonLeads
    .filter(lead => !lead.invoiceGenerated)
    .reduce((acc, lead) => acc + calculateTotal(lead.qty, lead.amount, lead.gst), 0);

  const totalPendingPayments = pendingInvoicedValue + uninvoicedWonValue;

  // 4. Vendor Payments paid vs. pending
  const vendorPaid = expenses
    .filter(e => e.type === 'Vendor Payment' && e.status === 'Paid')
    .reduce((acc, e) => acc + Number(e.amount), 0);

  const vendorPending = expenses
    .filter(e => e.type === 'Vendor Payment' && e.status === 'Pending')
    .reduce((acc, e) => acc + Number(e.amount), 0);

  // 5. Total Expenses (Paid Expenses and Vendor Payments)
  const totalPaidExpenses = expenses
    .filter(e => e.status === 'Paid')
    .reduce((acc, e) => acc + Number(e.amount), 0);

  const totalPendingExpenses = expenses
    .filter(e => e.status === 'Pending')
    .reduce((acc, e) => acc + Number(e.amount), 0);

  // Live Profit & Loss (P&L) based on Generated Invoices (Revenue) vs Total Expenses (Paid/Committed)
  // Revenue = Generated Invoices
  // Expenses = Stored Expenses
  const liveNetPL = totalInvoicedValue - (totalPaidExpenses + totalPendingExpenses);

  const handleAddExpense = (e) => {
    e.preventDefault();
    const newExpense = {
      id: Date.now(),
      type: expenseForm.type,
      vendorName: expenseForm.vendorName,
      amount: Number(expenseForm.amount) || 0,
      status: expenseForm.status,
      date: expenseForm.date
    };

    const updated = [newExpense, ...expenses];
    localStorage.setItem('crm_expenses', JSON.stringify(updated));
    setExpenses(updated);
    setShowExpenseModal(false);
    setExpenseForm({
      type: 'Vendor Payment',
      vendorName: '',
      amount: '',
      status: 'Pending',
      date: new Date().toISOString().split('T')[0]
    });
  };

  const toggleExpenseStatus = (id) => {
    const updated = expenses.map(e => {
      if (e.id === id) {
        return { ...e, status: e.status === 'Paid' ? 'Pending' : 'Paid' };
      }
      return e;
    });
    localStorage.setItem('crm_expenses', JSON.stringify(updated));
    setExpenses(updated);
  };

  const deleteExpense = (id) => {
    if (confirm('Are you sure you want to delete this financial record?')) {
      const updated = expenses.filter(e => e.id !== id);
      localStorage.setItem('crm_expenses', JSON.stringify(updated));
      setExpenses(updated);
    }
  };

  return (
    <div className="w-full space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">Finance Dashboard</h1>
          <p className="text-sm text-slate-500">Authorized Access Only (Director Dashboard). Live Sales-to-Billing health metrics.</p>
        </div>
        <button 
          onClick={() => setShowExpenseModal(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm px-5 py-2.5 rounded-xl transition-all shadow-sm flex items-center gap-2"
        >
          <span>+ Log Expense / Payout</span>
        </button>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* KPI 1: Pending Payments */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Pending Payments</span>
            <span className="text-2xl font-black text-slate-800">₹{totalPendingPayments.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between text-xs text-slate-500">
            <span>Invoiced Pending:</span>
            <span className="font-mono font-bold text-amber-600">₹{pendingInvoicedValue.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* KPI 2: Received POs */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Received POs</span>
            <span className="text-2xl font-black text-green-700">₹{totalReceivedPOVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between text-xs text-slate-500">
            <span>POs Count:</span>
            <span className="font-bold text-green-700">{poReceivedLeads.length} Active POs</span>
          </div>
        </div>

        {/* KPI 3: Vendor Payments */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Vendor Payments</span>
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-slate-500">Paid: <b className="text-slate-800">₹{vendorPaid.toLocaleString('en-IN')}</b></span>
              <span className="text-sm font-semibold text-slate-500">Pending: <b className="text-amber-600">₹{vendorPending.toLocaleString('en-IN')}</b></span>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between text-xs text-slate-500">
            <span>Overall Expenses:</span>
            <span className="font-bold text-slate-700">₹{totalPaidExpenses.toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* KPI 4: Profit & Loss */}
        <div className={`p-6 rounded-2xl border shadow-sm flex flex-col justify-between ${liveNetPL >= 0 ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900' : 'bg-rose-50/50 border-rose-200 text-rose-900'}`}>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest block mb-2 opacity-70">Live Net Profit & Loss</span>
            <span className={`text-2xl font-black ${liveNetPL >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              {liveNetPL >= 0 ? '+' : ''}₹{liveNetPL.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-200/50 flex justify-between text-xs opacity-80">
            <span>Total Rev: ₹{totalInvoicedValue.toLocaleString('en-IN')}</span>
            <span>Total Exp: ₹{(totalPaidExpenses + totalPendingExpenses).toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>

      {/* DASHBOARD GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* VENDOR PAYMENTS AND EXPENSES LIST */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-base text-slate-800">Vendor Payments & General Expenses</h2>
            <span className="text-xs text-slate-400">P&L outflows ledger</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase font-bold border-b">
                <tr>
                  <th className="p-3">Expense/Vendor</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="p-4 text-center text-slate-400">No expenses recorded yet. Click above to log one.</td>
                  </tr>
                ) : (
                  expenses.map((exp) => (
                    <tr key={exp.id} className="hover:bg-slate-50/30">
                      <td className="p-3 font-semibold text-slate-800">
                        <p>{exp.vendorName}</p>
                        <p className="text-[10px] text-slate-400 font-mono font-normal">{exp.date}</p>
                      </td>
                      <td className="p-3">
                        <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded font-medium">{exp.type}</span>
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-900">
                        ₹{Number(exp.amount).toLocaleString('en-IN')}
                      </td>
                      <td className="p-3">
                        <button 
                          onClick={() => toggleExpenseStatus(exp.id)}
                          className={`px-2 py-1 rounded text-[10px] font-bold uppercase transition-all border ${exp.status === 'Paid' ? 'bg-green-50 text-green-700 border-green-100' : 'bg-amber-50 text-amber-700 border-amber-100 hover:bg-amber-100'}`}
                        >
                          {exp.status}
                        </button>
                      </td>
                      <td className="p-3 text-right">
                        <button 
                          onClick={() => deleteExpense(exp.id)}
                          className="text-xs font-bold text-red-500 hover:text-red-700 hover:underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* CLIENT BILLING STATUS / SALES PIPELINE CORRELATION */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-base text-slate-800">Lead Payments Pipeline</h2>
            <span className="text-xs text-slate-400">Won Sales (Revenue)</span>
          </div>

          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
            {wonLeads.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-8">No won accounts available for billing.</p>
            ) : (
              wonLeads.map((lead) => {
                const total = calculateTotal(lead.qty, lead.amount, lead.gst);
                return (
                  <div key={lead.id} className="border border-slate-100 p-3.5 rounded-xl hover:border-slate-200 transition-all flex flex-col gap-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-sm text-slate-800 truncate max-w-[150px]">{lead.companyName}</p>
                        <p className="text-[10px] text-slate-400">{lead.product} (x{lead.qty})</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${lead.invoiceGenerated ? (lead.invoiceStatus === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700') : 'bg-slate-100 text-slate-600'}`}>
                        {lead.invoiceGenerated ? `INV: ${lead.invoiceStatus}` : 'NO INVOICE'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-2 border-t border-slate-50 text-xs">
                      <span className="text-slate-500">Total Valuation:</span>
                      <span className="font-mono font-extrabold text-slate-900">₹{total.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ADD EXPENSE MODAL */}
      {showExpenseModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddExpense} className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-5">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-800 text-base">Log Financial Expense</h3>
              <button 
                type="button" 
                onClick={() => setShowExpenseModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Category</label>
                <select 
                  className="w-full px-3 py-2 border rounded-xl text-sm"
                  value={expenseForm.type}
                  onChange={(e) => setExpenseForm({...expenseForm, type: e.target.value})}
                >
                  <option value="Vendor Payment">Vendor Payment</option>
                  <option value="Operating Expense">Operating Expense</option>
                  <option value="Salary">Salary Payment</option>
                  <option value="Marketing">Marketing Expense</option>
                  <option value="Other">Other Payout</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Vendor / Description</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Server hosting, Noida Rent..."
                  className="w-full px-3 py-2 border rounded-xl text-sm"
                  value={expenseForm.vendorName}
                  onChange={(e) => setExpenseForm({...expenseForm, vendorName: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Amount (₹)</label>
                  <input 
                    type="number" 
                    required
                    min="1"
                    placeholder="Amount in INR"
                    className="w-full px-3 py-2 border rounded-xl text-sm"
                    value={expenseForm.amount}
                    onChange={(e) => setExpenseForm({...expenseForm, amount: e.target.value})}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Log Date</label>
                  <input 
                    type="date" 
                    required
                    className="w-full px-3 py-2 border rounded-xl text-sm"
                    value={expenseForm.date}
                    onChange={(e) => setExpenseForm({...expenseForm, date: e.target.value})}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Payment Status</label>
                <select 
                  className="w-full px-3 py-2 border rounded-xl text-sm"
                  value={expenseForm.status}
                  onChange={(e) => setExpenseForm({...expenseForm, status: e.target.value})}
                >
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button 
                type="button" 
                onClick={() => setShowExpenseModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700"
              >
                Cancel
              </button>
              <button 
                type="submit"
                className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
              >
                Log Transaction
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default FinanceDashboard;
