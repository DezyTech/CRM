import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import DocumentTemplate from './components/DocumentTemplate';
import {
  DEFAULT_QUOTATION_TERMS,
  DEFAULT_INVOICE_TERMS,
  DEFAULT_PAYMENT_TERMS_QUOTATION,
  DEFAULT_PAYMENT_TERMS_INVOICE,
} from './config/companyConfig';
import {
  getDocumentContext,
  clearDocumentContext,
  updateLeadDocument,
  savePdfFromElement,
  openPrintPreview,
  defaultValidUntil,
} from './utils/documentEngine';

const todayIso = () => new Date().toISOString().split('T')[0];

const DocumentGenerator = () => {
  const { securityFilter } = useAuth();
  const [leads, setLeads] = useState([]);
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [docType, setDocType] = useState('Quotation');
  const [saving, setSaving] = useState(false);
  const previewRef = useRef(null);

  const [formData, setFormData] = useState({
    docNumber: `QTN-${Date.now().toString().slice(-6)}`,
    docDate: todayIso(),
    validUntil: defaultValidUntil(15),
    dueDate: defaultValidUntil(15),
    companyName: '',
    contactPerson: '',
    email: '',
    address: '',
    product: '',
    qty: 1,
    unitCost: '',
    gstPercent: 18,
    paymentTerms: DEFAULT_PAYMENT_TERMS_QUOTATION,
    notes: DEFAULT_QUOTATION_TERMS,
  });

  const loadLeads = () => {
    const rawLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    setLeads(securityFilter(rawLeads));
  };

  useEffect(() => {
    loadLeads();
  }, []);

  useEffect(() => {
    const ctx = getDocumentContext();
    if (!ctx?.leadId) return;

    const lead = JSON.parse(localStorage.getItem('crm_leads') || '[]').find(
      (l) => l.id === ctx.leadId
    );
    if (!lead) {
      clearDocumentContext();
      return;
    }

    const mode = ctx.mode === 'invoice' ? 'Invoice' : 'Quotation';
    setDocType(mode);
    setSelectedLeadId(String(lead.id));
    prefillFromLead(lead, mode);
    clearDocumentContext();
  }, []);

  const prefillFromLead = (lead, mode = docType) => {
    const isQuotation = mode === 'Quotation';
    setFormData((prev) => ({
      ...prev,
      docNumber: isQuotation
        ? lead.quotationNumber || `QTN-${String(lead.id).slice(-6)}`
        : lead.invoiceNumber || `INV-${String(lead.id).slice(-6)}`,
      docDate: lead.date || todayIso(),
      validUntil: defaultValidUntil(15),
      dueDate: lead.dueDate || defaultValidUntil(15),
      companyName: lead.companyName || '',
      contactPerson: lead.contactPerson || '',
      email: lead.email || '',
      address: lead.address || '',
      product: lead.product || '',
      qty: lead.qty || 1,
      unitCost: lead.amount ?? '',
      gstPercent: lead.gst ?? 18,
      paymentTerms: lead.paymentTerms || (isQuotation ? DEFAULT_PAYMENT_TERMS_QUOTATION : DEFAULT_PAYMENT_TERMS_INVOICE),
      notes: isQuotation
        ? lead.quotationNotes || DEFAULT_QUOTATION_TERMS
        : lead.invoiceNotes || DEFAULT_INVOICE_TERMS,
    }));
  };

  const handleLeadSelect = (e) => {
    const leadId = e.target.value;
    setSelectedLeadId(leadId);
    if (!leadId) return;
    const lead = leads.find((l) => l.id === Number(leadId));
    if (lead) prefillFromLead(lead);
  };

  const switchDocType = (type) => {
    setDocType(type);
    setFormData((prev) => ({
      ...prev,
      docNumber: type === 'Quotation'
        ? `QTN-${Date.now().toString().slice(-6)}`
        : `INV-${Date.now().toString().slice(-6)}`,
      paymentTerms: type === 'Quotation' ? DEFAULT_PAYMENT_TERMS_QUOTATION : DEFAULT_PAYMENT_TERMS_INVOICE,
      notes: type === 'Quotation' ? DEFAULT_QUOTATION_TERMS : DEFAULT_INVOICE_TERMS,
    }));
  };

  const templateData = {
    docNumber: formData.docNumber,
    docDate: formData.docDate,
    validUntil: formData.validUntil,
    dueDate: formData.dueDate,
    companyName: formData.companyName,
    contactPerson: formData.contactPerson,
    email: formData.email,
    address: formData.address,
    product: formData.product,
    qty: formData.qty,
    unitCost: formData.unitCost,
    gstPercent: formData.gstPercent,
    paymentTerms: formData.paymentTerms,
    notes: formData.notes,
  };

  const persistToLead = (pdfBase64 = null) => {
    if (!selectedLeadId) return null;
    const leadId = Number(selectedLeadId);
    const now = new Date().toISOString();
    const snapshot = { ...formData };

    if (docType === 'Quotation') {
      return updateLeadDocument(leadId, {
        quotationNumber: formData.docNumber,
        quotationGenerated: true,
        quotationGeneratedAt: now,
        quotationNotes: formData.notes,
        paymentTerms: formData.paymentTerms,
        quotationSnapshot: snapshot,
        ...(pdfBase64 ? { quotationPdf: pdfBase64 } : {}),
      });
    }

    return updateLeadDocument(leadId, {
      invoiceNumber: formData.docNumber,
      invoiceGenerated: true,
      invoiceGeneratedAt: now,
      invoiceNotes: formData.notes,
      paymentTerms: formData.paymentTerms,
      dueDate: formData.dueDate,
      invoiceSnapshot: snapshot,
      ...(pdfBase64 ? { invoicePdf: pdfBase64 } : {}),
    });
  };

  const handleSavePdf = async () => {
    if (!previewRef.current) return;
    setSaving(true);
    try {
      const filename = `${formData.docNumber.replace(/\s+/g, '_')}.pdf`;
      const pdfBase64 = await savePdfFromElement(previewRef.current, filename);
      if (selectedLeadId) {
        persistToLead(pdfBase64);
        loadLeads();
        alert(`PDF saved to your downloads folder and linked to the lead.`);
      } else {
        alert('PDF saved to your downloads folder. Select a lead before saving to link it to a record.');
      }
    } catch (err) {
      console.error(err);
      alert('Could not generate PDF. Try Print Preview instead.');
    } finally {
      setSaving(false);
    }
  };

  const handlePrintPreview = async () => {
    await openPrintPreview({
      mode: docType === 'Invoice' ? 'invoice' : 'quotation',
      data: templateData,
    });
  };

  const handleSaveAndLink = () => {
    if (!selectedLeadId) {
      alert('Please select a lead to link this document.');
      return;
    }
    persistToLead();
    loadLeads();
    alert(`${docType} metadata saved to lead record. Use Save PDF to download and attach the file.`);
  };

  return (
    <div className="w-full space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-800">Professional Document Generator</h1>
        <p className="text-sm text-slate-500">
          Create branded quotations and invoices with a locked company header. Save PDFs to your laptop and link them to leads.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm lg:col-span-2 space-y-5">
          <div className="flex gap-4 border-b border-slate-100 pb-4">
            <button
              onClick={() => switchDocType('Quotation')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all ${docType === 'Quotation' ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-600 border-slate-200'}`}
            >
              Quotation
            </button>
            <button
              onClick={() => switchDocType('Invoice')}
              className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all ${docType === 'Invoice' ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-600 border-slate-200'}`}
            >
              Invoice
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">
                Link to Lead
              </label>
              <select
                value={selectedLeadId}
                onChange={handleLeadSelect}
                className="w-full px-3 py-2 border rounded-xl text-xs bg-slate-50 text-slate-700"
              >
                <option value="">Select a lead...</option>
                {leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.companyName} ({lead.status}) — {lead.product}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Document Number</label>
                <input
                  type="text"
                  value={formData.docNumber}
                  onChange={(e) => setFormData({ ...formData, docNumber: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Document Date</label>
                <input
                  type="date"
                  value={formData.docDate}
                  onChange={(e) => setFormData({ ...formData, docDate: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl text-xs"
                />
              </div>
            </div>

            {docType === 'Quotation' ? (
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Valid Until</label>
                <input
                  type="date"
                  value={formData.validUntil}
                  onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl text-xs"
                />
              </div>
            ) : (
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Due Date</label>
                <input
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl text-xs"
                />
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Client Name</label>
              <input
                type="text"
                placeholder="Company / client name"
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Contact Person</label>
                <input
                  type="text"
                  value={formData.contactPerson}
                  onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Client Address</label>
              <textarea
                rows="2"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-xs"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Product / Service</label>
              <input
                type="text"
                value={formData.product}
                onChange={(e) => setFormData({ ...formData, product: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-xs font-semibold text-slate-700"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Qty</label>
                <input
                  type="number"
                  min="1"
                  value={formData.qty}
                  onChange={(e) => setFormData({ ...formData, qty: Number(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Unit Cost (₹)</label>
                <input
                  type="number"
                  value={formData.unitCost}
                  onChange={(e) => setFormData({ ...formData, unitCost: e.target.value })}
                  className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">GST %</label>
                <input
                  type="number"
                  min="0"
                  value={formData.gstPercent}
                  onChange={(e) => setFormData({ ...formData, gstPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Payment Terms</label>
              <input
                type="text"
                value={formData.paymentTerms}
                onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-xs font-semibold text-blue-600 bg-blue-50/50"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1.5">Terms & Notes</label>
              <textarea
                rows="3"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-xs"
              />
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={handleSavePdf}
                disabled={saving}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-black text-xs uppercase tracking-wider rounded-xl transition shadow"
              >
                {saving ? 'Generating PDF…' : 'Save PDF to Laptop'}
              </button>
              <button
                onClick={handlePrintPreview}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs uppercase tracking-wider rounded-xl transition"
              >
                Open Print Preview
              </button>
              {selectedLeadId && (
                <button
                  onClick={handleSaveAndLink}
                  className="w-full py-2.5 border border-blue-200 text-blue-700 font-bold text-xs uppercase tracking-wider rounded-xl hover:bg-blue-50 transition"
                >
                  Link Metadata to Lead
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 bg-slate-50 p-6 rounded-2xl border border-slate-200 flex flex-col space-y-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Live Preview — header is locked (logo, GSTIN, PAN{docType === 'Invoice' ? ', bank details' : ''})
          </span>
          <div className="flex-1 max-h-[700px] overflow-y-auto">
            <DocumentTemplate
              ref={previewRef}
              mode={docType === 'Invoice' ? 'invoice' : 'quotation'}
              data={templateData}
              compact
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default DocumentGenerator;
