import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth } from './AuthContext';
import DocumentTemplate from './components/DocumentTemplate';
import { DEFAULT_INVOICE_TERMS, DEFAULT_PAYMENT_TERMS_INVOICE } from './config/companyConfig';
import {
  calculateDocumentTotals,
  savePdfFromElement,
  openPrintPreview,
  updateLeadDocument,
  defaultValidUntil,
  formatDisplayDate,
  leadHasDocuments,
  searchDocumentLeads,
  groupLeadsByCompany,
  getClientDocumentCounts,
  snapshotToTemplateData,
  viewStoredDocument,
  downloadBase64File,
} from './utils/documentEngine';

const Badge = ({ count, label, color }) => {
  if (!count) return null;
  const colors = {
    green: 'bg-green-100 text-green-700 border-green-200',
    blue: 'bg-blue-100 text-blue-700 border-blue-200',
    amber: 'bg-amber-100 text-amber-700 border-amber-200',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${colors[color]}`}>
      {count} {label}
    </span>
  );
};

const EmptySection = ({ message }) => (
  <p className="text-xs text-slate-400 italic py-3 px-4 bg-slate-50 rounded-lg border border-dashed border-slate-200">
    {message}
  </p>
);

const Accounts = () => {
  const { securityFilter, activeUserContext } = useAuth();
  const [wonLeads, setWonLeads] = useState([]);
  const [documentLeads, setDocumentLeads] = useState([]);
  const [selectedLead, setSelectedLead] = useState(null);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [tableSearch, setTableSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [hubLeads, setHubLeads] = useState(null);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [saving, setSaving] = useState(false);
  const previewRef = useRef(null);
  const searchRef = useRef(null);

  const [invoiceForm, setInvoiceForm] = useState({
    invoiceNumber: '',
    docDate: new Date().toISOString().split('T')[0],
    paymentTerms: DEFAULT_PAYMENT_TERMS_INVOICE,
    invoiceStatus: 'Pending',
    additionalNotes: DEFAULT_INVOICE_TERMS,
    discount: 0,
    dueDate: defaultValidUntil(15),
  });

  const loadAccounts = () => {
    const allLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    const securedLeads = securityFilter(allLeads);
    setWonLeads(securedLeads.filter((lead) => lead.status === 'Win'));
    setDocumentLeads(securedLeads.filter(leadHasDocuments));
  };

  useEffect(() => {
    loadAccounts();
  }, [activeUserContext]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSearchResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleUpdateLead = (id, updatedFields) => {
    updateLeadDocument(id, updatedFields);
    loadAccounts();
    if (hubLeads) {
      setHubLeads((prev) =>
        prev ? prev.map((l) => (l.id === id ? { ...l, ...updatedFields } : l)) : prev
      );
    }
  };

  const openInvoiceGenerator = (lead) => {
    setSelectedLead(lead);
    setInvoiceForm({
      invoiceNumber: lead.invoiceNumber || `INV-${Date.now().toString().slice(-6)}`,
      docDate: new Date().toISOString().split('T')[0],
      paymentTerms: lead.paymentTerms || DEFAULT_PAYMENT_TERMS_INVOICE,
      invoiceStatus: lead.invoiceStatus || 'Pending',
      additionalNotes: lead.invoiceNotes || DEFAULT_INVOICE_TERMS,
      discount: lead.discount || 0,
      dueDate: lead.dueDate || defaultValidUntil(15),
    });
    setShowInvoiceModal(true);
  };

  const openClientHub = (leads) => {
    setHubLeads(leads);
    setClientSearch(leads[0]?.companyName || '');
    setShowSearchResults(false);
  };

  const handleRegenerateQuotation = async (lead) => {
    const data = snapshotToTemplateData(lead.quotationSnapshot);
    if (!data) {
      alert('No quotation snapshot saved. Use Document Generator to create one.');
      return;
    }
    await openPrintPreview({ mode: 'quotation', data });
  };

  const templateData = selectedLead
    ? {
        docNumber: invoiceForm.invoiceNumber,
        docDate: invoiceForm.docDate,
        dueDate: invoiceForm.dueDate,
        companyName: selectedLead.companyName,
        contactPerson: selectedLead.contactPerson,
        email: selectedLead.email,
        address: selectedLead.address || '',
        product: selectedLead.product,
        qty: selectedLead.qty,
        unitCost: selectedLead.amount,
        gstPercent: selectedLead.gst ?? 18,
        paymentTerms: invoiceForm.paymentTerms,
        notes: invoiceForm.additionalNotes,
      }
    : null;

  const handleSaveInvoice = async (withPdf = false) => {
    if (!selectedLead) return;
    setSaving(true);
    try {
      let pdfBase64 = null;
      if (withPdf && previewRef.current) {
        pdfBase64 = await savePdfFromElement(
          previewRef.current,
          `${invoiceForm.invoiceNumber.replace(/\s+/g, '_')}.pdf`
        );
      }

      handleUpdateLead(selectedLead.id, {
        invoiceNumber: invoiceForm.invoiceNumber,
        paymentTerms: invoiceForm.paymentTerms,
        invoiceStatus: invoiceForm.invoiceStatus,
        invoiceNotes: invoiceForm.additionalNotes,
        discount: Number(invoiceForm.discount) || 0,
        dueDate: invoiceForm.dueDate,
        invoiceGenerated: true,
        invoiceGeneratedAt: new Date().toISOString(),
        ...(pdfBase64 ? { invoicePdf: pdfBase64 } : {}),
      });

      if (withPdf) {
        alert('Invoice PDF saved to downloads and linked to the lead.');
      }
      setShowInvoiceModal(false);
    } catch (err) {
      console.error(err);
      alert('Could not save PDF. Invoice metadata was not updated.');
    } finally {
      setSaving(false);
    }
  };

  const handlePrintPreview = async () => {
    if (!templateData) return;
    await openPrintPreview({
      mode: 'invoice',
      data: templateData,
      discount: invoiceForm.discount,
      invoiceStatus: invoiceForm.invoiceStatus,
    });
  };

  const searchResults = useMemo(() => {
    if (!clientSearch.trim()) return [];
    return groupLeadsByCompany(searchDocumentLeads(documentLeads, clientSearch));
  }, [clientSearch, documentLeads]);

  const hubCounts = hubLeads ? getClientDocumentCounts(hubLeads) : null;
  const hubPos = hubLeads?.filter((l) => l.poFile || l.poName) || [];
  const hubQuotations = hubLeads?.filter((l) => l.quotationGenerated) || [];
  const hubInvoices = hubLeads?.filter((l) => l.invoiceGenerated) || [];

  const filteredAccounts = wonLeads.filter(
    (lead) =>
      lead.companyName.toLowerCase().includes(tableSearch.toLowerCase()) ||
      lead.product.toLowerCase().includes(tableSearch.toLowerCase()) ||
      (lead.contactPerson || '').toLowerCase().includes(tableSearch.toLowerCase()) ||
      (lead.invoiceNumber || '').toLowerCase().includes(tableSearch.toLowerCase()) ||
      (lead.quotationNumber || '').toLowerCase().includes(tableSearch.toLowerCase())
  );

  return (
    <div className="w-full space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">Accounts Portal</h1>
          <p className="text-sm text-slate-500">Manage client accounts, POs, and generate billing invoices.</p>
        </div>
      </div>

      {/* Client Document Search */}
      <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 shadow-lg" ref={searchRef}>
        <div className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-white">Client Document Search</h2>
            <p className="text-xs text-blue-100">
              Search by company, contact, invoice #, or quotation # to view all documents in one place.
            </p>
          </div>
          <div className="relative">
            <input
              type="text"
              placeholder="Search clients — company name, contact, INV-xxx, QTN-xxx..."
              className="w-full px-5 py-3 rounded-xl bg-white text-sm font-medium text-slate-800 shadow-inner placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/50"
              value={clientSearch}
              onChange={(e) => {
                setClientSearch(e.target.value);
                setShowSearchResults(true);
                if (!e.target.value.trim()) setHubLeads(null);
              }}
              onFocus={() => setShowSearchResults(true)}
            />
            {clientSearch && (
              <button
                onClick={() => {
                  setClientSearch('');
                  setHubLeads(null);
                  setShowSearchResults(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            )}

            {showSearchResults && clientSearch.trim() && (
              <div className="absolute z-20 top-full left-0 right-0 mt-2 bg-white rounded-xl border border-slate-200 shadow-xl max-h-72 overflow-y-auto">
                {searchResults.length === 0 ? (
                  <p className="p-4 text-sm text-slate-400 text-center">No clients with documents match your search.</p>
                ) : (
                  searchResults.map((group) => {
                    const counts = getClientDocumentCounts(group.leads);
                    return (
                      <button
                        key={group.companyName}
                        onClick={() => openClientHub(group.leads)}
                        className="w-full text-left px-4 py-3 hover:bg-blue-50 border-b border-slate-100 last:border-0 transition-colors"
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div>
                            <p className="font-bold text-slate-800 text-sm">{group.companyName}</p>
                            <p className="text-xs text-slate-500">
                              {group.leads[0]?.contactPerson || 'No contact'}
                              {group.leads.length > 1 && ` · ${group.leads.length} leads`}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1 justify-end">
                            <Badge count={counts.pos} label="PO" color="green" />
                            <Badge count={counts.quotations} label="QTN" color="blue" />
                            <Badge count={counts.invoices} label="INV" color="amber" />
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Client Document Hub */}
      {hubLeads && hubLeads.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-slate-50 border-b border-slate-100 px-6 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <h3 className="font-extrabold text-slate-800 text-lg">Client Document Hub</h3>
              <p className="text-xs text-slate-500">
                {hubLeads[0].companyName}
                {hubLeads[0].contactPerson && ` · ${hubLeads[0].contactPerson}`}
                {hubLeads[0].email && ` · ${hubLeads[0].email}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge count={hubCounts.pos} label="PO uploaded" color="green" />
              <Badge count={hubCounts.quotations} label="Quotations" color="blue" />
              <Badge count={hubCounts.invoices} label="Invoices" color="amber" />
              <button
                onClick={() => {
                  setHubLeads(null);
                  setClientSearch('');
                }}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 px-2"
              >
                Close
              </button>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Summary */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {hubLeads.map((lead) => (
                <div key={lead.id} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Lead</p>
                  <p className="text-xs font-bold text-slate-800 truncate">{lead.product}</p>
                  <span
                    className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${lead.status === 'Win' ? 'bg-green-100 text-green-700' : 'bg-blue-50 text-blue-700'}`}
                  >
                    {lead.status}
                  </span>
                </div>
              ))}
            </div>

            {/* Client PO */}
            <section>
              <h4 className="text-xs font-bold uppercase text-slate-500 tracking-wider mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500" />
                Client PO
              </h4>
              {hubPos.length === 0 ? (
                <EmptySection message="No purchase orders uploaded for this client yet." />
              ) : (
                <div className="space-y-2">
                  {hubPos.map((lead) => (
                    <div
                      key={`po-${lead.id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-green-50/50 rounded-xl border border-green-100"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-800">{lead.poName}</p>
                        <p className="text-[10px] text-slate-500">
                          {lead.product} · Uploaded {lead.poUploadedAt || formatDisplayDate(lead.date)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => viewStoredDocument(lead.poFile, lead.poName)}
                          className="px-3 py-1.5 text-[10px] font-bold text-green-700 bg-white border border-green-200 rounded-lg hover:bg-green-50"
                        >
                          View
                        </button>
                        <a
                          href={lead.poFile}
                          download={lead.poName}
                          className="px-3 py-1.5 text-[10px] font-bold text-white bg-green-600 rounded-lg hover:bg-green-700"
                        >
                          Download
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Quotations */}
            <section>
              <h4 className="text-xs font-bold uppercase text-slate-500 tracking-wider mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Quotations
              </h4>
              {hubQuotations.length === 0 ? (
                <EmptySection message="No quotations generated for this client yet." />
              ) : (
                <div className="space-y-2">
                  {hubQuotations.map((lead) => (
                    <div
                      key={`qtn-${lead.id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-blue-50/50 rounded-xl border border-blue-100"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-800">
                          <span className="font-mono text-blue-600">{lead.quotationNumber || '—'}</span>
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {lead.product} · Generated {formatDisplayDate(lead.quotationGeneratedAt)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {lead.quotationPdf ? (
                          <>
                            <button
                              onClick={() =>
                                viewStoredDocument(lead.quotationPdf, `${lead.quotationNumber || 'quotation'}.pdf`)
                              }
                              className="px-3 py-1.5 text-[10px] font-bold text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50"
                            >
                              View
                            </button>
                            <button
                              onClick={() =>
                                downloadBase64File(
                                  lead.quotationPdf,
                                  `${(lead.quotationNumber || 'quotation').replace(/\s+/g, '_')}.pdf`
                                )
                              }
                              className="px-3 py-1.5 text-[10px] font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
                            >
                              Download
                            </button>
                          </>
                        ) : lead.quotationSnapshot ? (
                          <button
                            onClick={() => handleRegenerateQuotation(lead)}
                            className="px-3 py-1.5 text-[10px] font-bold text-blue-700 bg-white border border-blue-200 rounded-lg hover:bg-blue-50"
                          >
                            Re-generate from snapshot
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Metadata only — no PDF</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Invoices */}
            <section>
              <h4 className="text-xs font-bold uppercase text-slate-500 tracking-wider mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Invoices
              </h4>
              {hubInvoices.length === 0 ? (
                <EmptySection message="No invoices generated for this client yet." />
              ) : (
                <div className="space-y-2">
                  {hubInvoices.map((lead) => (
                    <div
                      key={`inv-${lead.id}`}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-amber-50/50 rounded-xl border border-amber-100"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-800">
                          <span className="font-mono text-amber-700">{lead.invoiceNumber || '—'}</span>
                          <span
                            className={`ml-2 inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${lead.invoiceStatus === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}
                          >
                            {lead.invoiceStatus || 'Pending'}
                          </span>
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {lead.product} · Generated {formatDisplayDate(lead.invoiceGeneratedAt)}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {lead.invoicePdf ? (
                          <>
                            <button
                              onClick={() =>
                                viewStoredDocument(lead.invoicePdf, `${lead.invoiceNumber || 'invoice'}.pdf`)
                              }
                              className="px-3 py-1.5 text-[10px] font-bold text-amber-700 bg-white border border-amber-200 rounded-lg hover:bg-amber-50"
                            >
                              View
                            </button>
                            <button
                              onClick={() =>
                                downloadBase64File(
                                  lead.invoicePdf,
                                  `${(lead.invoiceNumber || 'invoice').replace(/\s+/g, '_')}.pdf`
                                )
                              }
                              className="px-3 py-1.5 text-[10px] font-bold text-white bg-amber-600 rounded-lg hover:bg-amber-700"
                            >
                              Download
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => openInvoiceGenerator(lead)}
                            className="px-3 py-1.5 text-[10px] font-bold text-amber-700 bg-white border border-amber-200 rounded-lg hover:bg-amber-50"
                          >
                            Open in generator
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Won Leads Table */}
      <div>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
          <h2 className="text-lg font-extrabold text-slate-800">Won Accounts</h2>
          <div className="w-full sm:w-72">
            <input
              type="text"
              placeholder="Filter won accounts..."
              className="w-full px-4 py-2 border border-slate-200 rounded-xl bg-white text-sm"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="p-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Company</th>
                <th className="p-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Client Contact</th>
                <th className="p-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Service/Product</th>
                <th className="p-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider">PO Status</th>
                <th className="p-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Invoice Details</th>
                <th className="p-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-slate-400">
                    No won accounts found. Mark a lead as &quot;Win&quot; in the Sales Pipeline to view it here.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((lead) => {
                  const totals = calculateDocumentTotals({
                    qty: lead.qty,
                    unitCost: lead.amount,
                    gstPercent: lead.gst,
                    discount: lead.discount,
                  });
                  const docCounts = getClientDocumentCounts([lead]);
                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4">
                        <button
                          onClick={() => openClientHub([lead])}
                          className="text-left group"
                        >
                          <p className="font-bold text-slate-800 group-hover:text-blue-600 transition-colors">
                            {lead.companyName}
                          </p>
                          <p className="text-[10px] text-slate-400">Won Date: {lead.date || '-'}</p>
                          {leadHasDocuments(lead) && (
                            <div className="flex gap-1 mt-1">
                              <Badge count={docCounts.pos} label="PO" color="green" />
                              <Badge count={docCounts.quotations} label="QTN" color="blue" />
                              <Badge count={docCounts.invoices} label="INV" color="amber" />
                            </div>
                          )}
                        </button>
                      </td>
                      <td className="p-4">
                        <p className="font-semibold text-slate-700">{lead.contactPerson || '-'}</p>
                        <p className="text-xs text-slate-400">{lead.email || '-'}</p>
                      </td>
                      <td className="p-4">
                        <p className="font-medium text-slate-800">{lead.product}</p>
                        <p className="text-xs text-blue-600 font-bold">
                          Qty: {lead.qty} | {totals.grandTotal.toFixed(2)} INR
                        </p>
                      </td>
                      <td className="p-4">
                        {lead.poName ? (
                          <div className="flex flex-col items-start gap-1">
                            <a
                              href={lead.poFile}
                              download={lead.poName}
                              className="text-xs text-green-700 bg-green-50 px-2 py-1 rounded border border-green-200 font-bold inline-flex items-center gap-1 hover:bg-green-100 transition"
                            >
                              Download PO
                            </a>
                            <span className="text-[9px] text-slate-400 font-mono truncate max-w-[130px]">{lead.poName}</span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-xs text-yellow-700 bg-yellow-50 border border-yellow-200 px-2 py-0.5 rounded font-medium">
                              Pending PO
                            </span>
                            <label className="cursor-pointer text-[10px] font-bold text-blue-600 hover:text-blue-700 hover:underline">
                              Upload Now
                              <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files[0];
                                  if (file) {
                                    const reader = new FileReader();
                                    reader.onloadend = () => {
                                      handleUpdateLead(lead.id, {
                                        poFile: reader.result,
                                        poName: file.name,
                                        poUploadedAt: new Date().toLocaleDateString(),
                                      });
                                    };
                                    reader.readAsDataURL(file);
                                  }
                                }}
                              />
                            </label>
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        {lead.invoiceGenerated ? (
                          <div className="space-y-0.5 text-xs">
                            <p className="font-semibold text-slate-800">
                              No: <span className="font-mono text-blue-600 font-bold">{lead.invoiceNumber}</span>
                            </p>
                            <p className="text-[10px] text-slate-500">Terms: {lead.paymentTerms}</p>
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${lead.invoiceStatus === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}
                            >
                              {lead.invoiceStatus}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">No Invoice Generated</span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          <button
                            onClick={() => openInvoiceGenerator(lead)}
                            className="px-3 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-all"
                          >
                            {lead.invoiceGenerated ? 'Manage Invoice' : 'Generate Invoice'}
                          </button>
                          {leadHasDocuments(lead) && (
                            <button
                              onClick={() => openClientHub([lead])}
                              className="text-[10px] font-bold text-slate-500 hover:text-blue-600"
                            >
                              View Documents
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showInvoiceModal && selectedLead && templateData && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-4xl w-full p-6 space-y-6 max-h-[95vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-extrabold text-slate-800 text-lg">Invoice Generator</h3>
                <p className="text-xs text-slate-400">Branded invoice with locked header and bank details.</p>
              </div>
              <button
                onClick={() => setShowInvoiceModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Company</label>
                    <p className="font-bold text-slate-800 text-sm">{selectedLead.companyName}</p>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Product</label>
                    <p className="font-semibold text-slate-700 text-sm">
                      {selectedLead.product} (x{selectedLead.qty})
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Invoice Number</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border rounded-xl text-sm font-mono"
                    value={invoiceForm.invoiceNumber}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, invoiceNumber: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Invoice Date</label>
                    <input
                      type="date"
                      className="w-full px-3 py-2 border rounded-xl text-sm"
                      value={invoiceForm.docDate}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, docDate: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Due Date</label>
                    <input
                      type="date"
                      className="w-full px-3 py-2 border rounded-xl text-sm"
                      value={invoiceForm.dueDate}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Payment Terms</label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 border rounded-xl text-sm"
                    value={invoiceForm.paymentTerms}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, paymentTerms: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Status</label>
                    <select
                      className="w-full px-3 py-2 border rounded-xl text-sm"
                      value={invoiceForm.invoiceStatus}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, invoiceStatus: e.target.value })}
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Discount (₹)</label>
                    <input
                      type="number"
                      className="w-full px-3 py-2 border rounded-xl text-sm"
                      value={invoiceForm.discount}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, discount: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Terms & Notes</label>
                  <textarea
                    rows="2"
                    className="w-full px-3 py-2 border rounded-xl text-sm"
                    value={invoiceForm.additionalNotes}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, additionalNotes: e.target.value })}
                  />
                </div>
              </div>

              <div className="max-h-[420px] overflow-y-auto">
                <DocumentTemplate
                  ref={previewRef}
                  mode="invoice"
                  data={templateData}
                  discount={invoiceForm.discount}
                  invoiceStatus={invoiceForm.invoiceStatus}
                  compact
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                onClick={() => setShowInvoiceModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handlePrintPreview}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Print Preview
              </button>
              <button
                onClick={() => handleSaveInvoice(false)}
                className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm"
              >
                Save Metadata
              </button>
              <button
                onClick={() => handleSaveInvoice(true)}
                disabled={saving}
                className="px-5 py-2 text-xs font-bold text-white bg-green-600 hover:bg-green-700 rounded-lg shadow-sm disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save PDF & Link to Lead'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Accounts;
