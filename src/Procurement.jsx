import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { logActivity } from './App';
import VendorPoTemplate from './components/VendorPoTemplate';
import {
  DEFAULT_VENDOR_PO_DELIVERY_TERMS,
  DEFAULT_VENDOR_PO_NOTES,
  DEFAULT_VENDOR_PO_PAYMENT_TERMS,
} from './config/companyConfig';
import {
  savePdfFromElement,
  openVendorPoPrintPreview,
  viewStoredDocument,
  downloadBase64File,
  calculateDocumentTotals,
} from './utils/documentEngine';
import {
  normalizeVendor,
  loadVendors,
  saveVendorsList,
  loadVendorPos,
  loadVendorInvoices,
  getProcurementQueueLeads,
  calculateLeadTotal,
  searchVendorsByProduct,
  updateLeadProcurementVerification,
  saveVendorPoRecord,
  saveVendorInvoiceRecord,
  hasVendorPoForLead,
  getVendorPosForVendor,
  getVendorInvoicesForVendor,
  buildVendorHistory,
} from './utils/procurementUtils';

const TABS = [
  { id: 'orders', label: 'Order Queue' },
  { id: 'vendors', label: 'Vendors' },
  { id: 'search', label: 'Product Search' },
];

const todayIso = () => new Date().toISOString().split('T')[0];

const emptyVendorForm = {
  name: '',
  contactPerson: '',
  phone: '',
  email: '',
  gstin: '',
  address: '',
  productsSupplied: '',
  notes: '',
};

const emptyInvoiceForm = {
  invoiceNumber: '',
  invoiceDate: todayIso(),
  amount: '',
  vendorPoId: '',
};

const OrderStatusBadge = ({ verified }) => (
  <span
    className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
      verified
        ? 'bg-green-100 text-green-700 border-green-200'
        : 'bg-amber-100 text-amber-700 border-amber-200'
    }`}
  >
    {verified ? 'Verified' : 'Pending'}
  </span>
);

const VendorPoBadge = () => (
  <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border bg-indigo-100 text-indigo-700 border-indigo-200">
    Vendor PO Created
  </span>
);

const EmptyState = ({ icon, title, message }) => (
  <div className="py-12 px-6 text-center">
    <div className="text-3xl mb-3 opacity-40">{icon}</div>
    <p className="text-sm font-bold text-slate-600">{title}</p>
    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">{message}</p>
  </div>
);

const Procurement = () => {
  const { securityFilter, activeUserContext } = useAuth();
  const [activeTab, setActiveTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [vendorPos, setVendorPos] = useState([]);
  const [vendorInvoices, setVendorInvoices] = useState([]);
  const [orderFilter, setOrderFilter] = useState('pending');
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [vendorSearch, setVendorSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [selectedVendor, setSelectedVendor] = useState(null);
  const [showVendorForm, setShowVendorForm] = useState(false);
  const [editingVendorId, setEditingVendorId] = useState(null);
  const [vendorForm, setVendorForm] = useState(emptyVendorForm);
  const [showPoModal, setShowPoModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [poVendor, setPoVendor] = useState(null);
  const [poSaving, setPoSaving] = useState(false);
  const [orderVendorPick, setOrderVendorPick] = useState({});
  const [vendorDetailTab, setVendorDetailTab] = useState('history');
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState(emptyInvoiceForm);
  const [invoiceFile, setInvoiceFile] = useState(null);
  const poPreviewRef = useRef(null);
  const historySectionRef = useRef(null);

  const [poForm, setPoForm] = useState({
    poNumber: '',
    poDate: todayIso(),
    product: '',
    qty: 1,
    unitRate: '',
    gstPercent: 18,
    clientName: '',
    leadId: null,
    deliveryTerms: DEFAULT_VENDOR_PO_DELIVERY_TERMS,
    paymentTerms: DEFAULT_VENDOR_PO_PAYMENT_TERMS,
    notes: DEFAULT_VENDOR_PO_NOTES,
  });

  const loadData = useCallback(() => {
    const allLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
    setOrders(getProcurementQueueLeads(allLeads, securityFilter));
    setVendors(loadVendors());
    setVendorPos(loadVendorPos());
    setVendorInvoices(loadVendorInvoices());
  }, [securityFilter]);

  useEffect(() => {
    loadData();
  }, [loadData, activeUserContext]);

  useEffect(() => {
    const onUpdate = () => loadData();
    window.addEventListener('crm-procurement-update', onUpdate);
    return () => window.removeEventListener('crm-procurement-update', onUpdate);
  }, [loadData]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'verified') return orders.filter((o) => o.procurementVerified);
    if (orderFilter === 'pending') return orders.filter((o) => !o.procurementVerified);
    return orders;
  }, [orders, orderFilter]);

  const pendingCount = orders.filter((o) => !o.procurementVerified).length;

  const filteredVendors = useMemo(() => {
    if (!vendorSearch.trim()) return vendors;
    const q = vendorSearch.toLowerCase();
    return vendors.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.gstin || '').toLowerCase().includes(q) ||
        v.productsSupplied.some((p) => p.toLowerCase().includes(q))
    );
  }, [vendors, vendorSearch]);

  const productSearchResults = useMemo(
    () => searchVendorsByProduct(vendors, vendorPos, productSearch),
    [vendors, vendorPos, productSearch]
  );

  const poTotals = useMemo(
    () =>
      calculateDocumentTotals({
        qty: poForm.qty,
        unitCost: poForm.unitRate,
        gstPercent: poForm.gstPercent,
      }),
    [poForm.qty, poForm.unitRate, poForm.gstPercent]
  );

  const handleVerifyOrder = (order) => {
    updateLeadProcurementVerification(order.id, true, activeUserContext?.name || 'Procurement');
    logActivity(`Procurement verified order: ${order.companyName}`, activeUserContext?.name);
    loadData();
  };

  const handleUnverifyOrder = (order) => {
    if (!window.confirm('Mark this order as pending verification again?')) return;
    updateLeadProcurementVerification(order.id, false);
    loadData();
  };

  const openVendorForm = (vendor = null) => {
    if (vendor) {
      setEditingVendorId(vendor.id);
      setVendorForm({
        name: vendor.name,
        contactPerson: vendor.contactPerson,
        phone: vendor.phone,
        email: vendor.email,
        gstin: vendor.gstin,
        address: vendor.address,
        productsSupplied: vendor.productsSupplied.join(', '),
        notes: vendor.notes,
      });
    } else {
      setEditingVendorId(null);
      setVendorForm(emptyVendorForm);
    }
    setShowVendorForm(true);
  };

  const handleSaveVendor = (e) => {
    e.preventDefault();
    if (!vendorForm.name.trim()) return;

    const payload = normalizeVendor({
      id: editingVendorId || Date.now(),
      ...vendorForm,
      productsSupplied: vendorForm.productsSupplied
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
      createdAt: editingVendorId
        ? vendors.find((v) => v.id === editingVendorId)?.createdAt
        : new Date().toLocaleDateString(),
    });

    const next = editingVendorId
      ? vendors.map((v) => (v.id === editingVendorId ? payload : v))
      : [payload, ...vendors];

    saveVendorsList(next);
    setVendors(next);
    setVendorForm(emptyVendorForm);
    setShowVendorForm(false);
    setEditingVendorId(null);
    logActivity(
      editingVendorId ? `Updated vendor: ${payload.name}` : `Added vendor: ${payload.name}`,
      activeUserContext?.name
    );
  };

  const handleDeleteVendor = (vendor) => {
    if (!window.confirm(`Delete vendor "${vendor.name}"? This cannot be undone.`)) return;
    const next = vendors.filter((v) => v.id !== vendor.id);
    saveVendorsList(next);
    setVendors(next);
    if (selectedVendor?.id === vendor.id) setSelectedVendor(null);
    logActivity(`Deleted vendor: ${vendor.name}`, activeUserContext?.name);
  };

  const openVendorPo = (order, vendor) => {
    if (!vendor) return;
    setSelectedOrder(order);
    setPoVendor(vendor);
    setPoForm({
      poNumber: `VPO-${Date.now().toString().slice(-6)}`,
      poDate: todayIso(),
      product: order.product || '',
      qty: order.qty || 1,
      unitRate: order.amount ?? '',
      gstPercent: order.gst ?? 18,
      clientName: order.companyName || '',
      leadId: order.id,
      deliveryTerms: DEFAULT_VENDOR_PO_DELIVERY_TERMS,
      paymentTerms: DEFAULT_VENDOR_PO_PAYMENT_TERMS,
      notes: `${DEFAULT_VENDOR_PO_NOTES}\n\nClient reference: ${order.companyName} — ${order.product}`,
    });
    setShowPoModal(true);
  };

  const handleSaveVendorPo = async () => {
    if (!selectedOrder || !poVendor || !poPreviewRef.current) return;
    if (!poForm.poNumber.trim()) {
      alert('PO number is required.');
      return;
    }
    setPoSaving(true);
    try {
      const filename = `${poForm.poNumber.replace(/\s+/g, '_')}.pdf`;
      const pdfBase64 = await savePdfFromElement(poPreviewRef.current, filename);
      saveVendorPoRecord(
        {
          vendorId: poVendor.id,
          leadId: selectedOrder.id,
          poNumber: poForm.poNumber,
          poDate: poForm.poDate,
          product: poForm.product,
          clientName: poForm.clientName,
          qty: poForm.qty,
          amount: poForm.unitRate,
          unitRate: poForm.unitRate,
          total: poTotals.grandTotal,
          gstPercent: poForm.gstPercent,
          deliveryTerms: poForm.deliveryTerms,
          paymentTerms: poForm.paymentTerms,
          notes: poForm.notes,
          poPdf: pdfBase64,
          createdAt: new Date().toLocaleDateString('en-IN'),
        },
        vendorPos
      );
      loadData();
      setShowPoModal(false);
      logActivity(
        `Generated vendor PO ${poForm.poNumber} for ${poVendor.name}`,
        activeUserContext?.name
      );
      alert('Vendor PO saved to your downloads folder and linked to vendor & order.');
    } catch (err) {
      console.error(err);
      alert('Could not generate PDF. Try Print Preview instead.');
    } finally {
      setPoSaving(false);
    }
  };

  const handlePoPrintPreview = async () => {
    if (!poVendor) return;
    await openVendorPoPrintPreview({ data: poForm, vendor: poVendor });
  };

  const jumpToVendorHistory = (vendor) => {
    setSelectedVendor(vendor);
    setActiveTab('vendors');
    setVendorDetailTab('history');
    setTimeout(() => historySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  };

  const handleSubmitInvoice = (e) => {
    e.preventDefault();
    if (!selectedVendor || !invoiceFile) {
      alert('Please select a file to upload.');
      return;
    }
    if (!invoiceForm.invoiceNumber.trim()) {
      alert('Invoice number is required.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      saveVendorInvoiceRecord(
        {
          vendorId: selectedVendor.id,
          vendorPoId: invoiceForm.vendorPoId ? Number(invoiceForm.vendorPoId) : null,
          invoiceNumber: invoiceForm.invoiceNumber,
          invoiceDate: invoiceForm.invoiceDate,
          amount: invoiceForm.amount,
          fileName: invoiceFile.name,
          file: reader.result,
          uploadedAt: new Date().toLocaleDateString('en-IN'),
        },
        vendorInvoices
      );
      loadData();
      setInvoiceForm(emptyInvoiceForm);
      setInvoiceFile(null);
      setShowInvoiceForm(false);
      logActivity(
        `Uploaded tax invoice ${invoiceForm.invoiceNumber} for ${selectedVendor.name}`,
        activeUserContext?.name
      );
    };
    reader.readAsDataURL(invoiceFile);
  };

  const getPoById = (poId) => vendorPos.find((p) => p.id === poId);

  const renderHistoryItem = (item) => {
    if (item.type === 'po') {
      const po = item.data;
      return (
        <div key={`po-${po.id}`} className="text-xs border border-slate-100 rounded-lg p-3 mb-2 bg-white">
          <div className="flex justify-between items-start gap-2">
            <div>
              <span className="text-[9px] font-bold uppercase text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">
                Vendor PO
              </span>
              <p className="font-bold text-slate-800 mt-1">{po.poNumber}</p>
              <p className="text-slate-500">{po.product}</p>
              <p className="text-slate-400">Client: {po.clientName || '—'}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-blue-600 font-mono font-bold">₹{Number(po.total || 0).toFixed(2)}</p>
              <p className="text-slate-400">{po.poDate || po.createdAt}</p>
            </div>
          </div>
          {po.poPdf && (
            <div className="flex gap-2 mt-2 pt-2 border-t border-slate-50">
              <button
                type="button"
                onClick={() => viewStoredDocument(po.poPdf, `${po.poNumber}.pdf`)}
                className="text-[10px] font-bold text-blue-600 hover:underline"
              >
                View PO
              </button>
              <button
                type="button"
                onClick={() => downloadBase64File(po.poPdf, `${po.poNumber}.pdf`)}
                className="text-[10px] font-bold text-slate-500 hover:underline"
              >
                Download
              </button>
            </div>
          )}
        </div>
      );
    }

    const inv = item.data;
    const linkedPo = inv.vendorPoId ? getPoById(inv.vendorPoId) : null;
    return (
      <div key={`inv-${inv.id}`} className="text-xs border border-slate-100 rounded-lg p-3 mb-2 bg-white">
        <div className="flex justify-between items-start gap-2">
          <div>
            <span className="text-[9px] font-bold uppercase text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
              Tax Invoice
            </span>
            <p className="font-bold text-slate-800 mt-1">{inv.invoiceNumber}</p>
            {linkedPo && (
              <p className="text-slate-400">Linked PO: {linkedPo.poNumber}</p>
            )}
            {inv.amount && (
              <p className="text-slate-500">Amount: ₹{Number(inv.amount).toFixed(2)}</p>
            )}
          </div>
          <div className="text-right shrink-0">
            <p className="text-slate-400">{inv.invoiceDate || inv.uploadedAt}</p>
          </div>
        </div>
        <div className="flex gap-2 mt-2 pt-2 border-t border-slate-50">
          <button
            type="button"
            onClick={() => viewStoredDocument(inv.file, inv.fileName)}
            className="text-[10px] font-bold text-blue-600 hover:underline"
          >
            View
          </button>
          <button
            type="button"
            onClick={() => downloadBase64File(inv.file, inv.fileName)}
            className="text-[10px] font-bold text-slate-500 hover:underline"
          >
            Download
          </button>
        </div>
      </div>
    );
  };

  const renderVendorHistory = () => {
    if (!selectedVendor) return null;
    const pos = getVendorPosForVendor(selectedVendor.id, vendorPos);
    const invoices = getVendorInvoicesForVendor(selectedVendor.id, vendorInvoices);
    const unified = buildVendorHistory(selectedVendor.id, vendorPos, vendorInvoices);

    const items =
      vendorDetailTab === 'pos'
        ? unified.filter((i) => i.type === 'po')
        : vendorDetailTab === 'invoices'
          ? unified.filter((i) => i.type === 'invoice')
          : unified;

    return (
      <div ref={historySectionRef} className="border-t border-slate-100 pt-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            Vendor History · {pos.length} PO{pos.length !== 1 ? 's' : ''} · {invoices.length} invoice{invoices.length !== 1 ? 's' : ''}
          </p>
          <div className="flex gap-1">
            {[
              { id: 'history', label: 'All' },
              { id: 'pos', label: 'POs' },
              { id: 'invoices', label: 'Invoices' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setVendorDetailTab(tab.id)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition ${
                  vendorDetailTab === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">No records in this view.</p>
        ) : (
          <div className="max-h-[360px] overflow-y-auto pr-1">{items.map(renderHistoryItem)}</div>
        )}

        <div className="border-t border-slate-100 pt-4">
          {!showInvoiceForm ? (
            <button
              type="button"
              onClick={() => setShowInvoiceForm(true)}
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              + Upload Tax Invoice
            </button>
          ) : (
            <form onSubmit={handleSubmitInvoice} className="space-y-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <p className="text-[10px] font-bold uppercase text-slate-500">Upload Tax Invoice</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Invoice number *"
                  value={invoiceForm.invoiceNumber}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, invoiceNumber: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                  required
                />
                <input
                  type="date"
                  value={invoiceForm.invoiceDate}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, invoiceDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Amount (optional)"
                  value={invoiceForm.amount}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, amount: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                />
                <select
                  value={invoiceForm.vendorPoId}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, vendorPoId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                >
                  <option value="">Link to PO (optional)</option>
                  {pos.map((po) => (
                    <option key={po.id} value={po.id}>
                      {po.poNumber} — {po.product}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => setInvoiceFile(e.target.files[0] || null)}
                className="w-full text-xs"
                required
              />
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700">
                  Save Invoice
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowInvoiceForm(false);
                    setInvoiceForm(emptyInvoiceForm);
                    setInvoiceFile(null);
                  }}
                  className="px-4 py-2 text-xs font-bold text-slate-500 bg-white border border-slate-200 rounded-xl"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  };

  const toggleOrderExpand = (orderId) => {
    setExpandedOrderId((prev) => (prev === orderId ? null : orderId));
  };

  const renderOrderQueue = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'pending', label: 'Pending', count: pendingCount },
          { id: 'verified', label: 'Verified', count: orders.length - pendingCount },
          { id: 'all', label: 'All', count: orders.length },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setOrderFilter(f.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
              orderFilter === f.id
                ? 'bg-blue-600 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {f.label}
            {f.count > 0 && (
              <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[9px] ${orderFilter === f.id ? 'bg-blue-500' : 'bg-slate-100'}`}>
                {f.count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {filteredOrders.length === 0 ? (
          <EmptyState
            icon="📋"
            title="No orders in this view"
            message={
              orderFilter === 'pending'
                ? 'Won leads with uploaded client PO will appear here for verification.'
                : 'Try switching filters or wait for sales to upload client POs.'
            }
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredOrders.map((order) => {
              const isExpanded = expandedOrderId === order.id;
              const total = calculateLeadTotal(order.qty, order.amount, order.gst);
              const hasVendorPo = hasVendorPoForLead(order.id, vendorPos);
              const pickedVendorId = orderVendorPick[order.id] || '';
              const pickedVendor = vendors.find((v) => v.id === Number(pickedVendorId));

              return (
                <div key={order.id} className="transition-colors">
                  <button
                    type="button"
                    onClick={() => toggleOrderExpand(order.id)}
                    className="w-full text-left p-4 hover:bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-bold text-slate-800">{order.companyName}</p>
                        <OrderStatusBadge verified={order.procurementVerified} />
                        {hasVendorPo && <VendorPoBadge />}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {order.product} · Qty {order.qty} · ₹{total.toFixed(2)}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        PO uploaded {order.poUploadedAt || '—'} · Sales: {order.assignedTo || order.createdBy || '—'}
                      </p>
                    </div>
                    <span className="text-slate-400 text-xs shrink-0">{isExpanded ? '▲' : '▼'}</span>
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 bg-slate-50/80 border-t border-slate-100">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                        <div className="space-y-2">
                          <p className="text-[10px] font-bold uppercase text-slate-400">Client Details</p>
                          <p className="text-sm font-bold text-slate-800">{order.contactPerson || '—'}</p>
                          <p className="text-xs text-slate-500">{order.contactNumber || '—'}</p>
                          <p className="text-xs text-blue-600">{order.email || '—'}</p>
                          <p className="text-xs text-slate-500">{order.address || '—'}</p>
                        </div>
                        <div className="space-y-2">
                          <p className="text-[10px] font-bold uppercase text-slate-400">Order Details</p>
                          <p className="text-xs text-slate-600">
                            <span className="font-bold">Product:</span> {order.product}
                          </p>
                          <p className="text-xs text-slate-600">
                            <span className="font-bold">Qty:</span> {order.qty} ·{' '}
                            <span className="font-bold">Unit:</span> ₹{Number(order.amount || 0).toFixed(2)} ·{' '}
                            <span className="font-bold">GST:</span> {order.gst || 18}%
                          </p>
                          <p className="text-xs font-bold text-slate-800">
                            Total (inc. GST): ₹{total.toFixed(2)}
                          </p>
                          {order.procurementVerified && (
                            <p className="text-[10px] text-green-600">
                              Verified by {order.procurementVerifiedBy} on {order.procurementVerifiedAt}
                            </p>
                          )}
                          {hasVendorPo && (
                            <p className="text-[10px] text-indigo-600 font-bold">Vendor PO Created for this order</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-200">
                        {order.poFile && (
                          <>
                            <button
                              type="button"
                              onClick={() => viewStoredDocument(order.poFile, order.poName)}
                              className="text-xs font-bold text-green-700 bg-green-50 px-3 py-1.5 rounded-lg border border-green-200 hover:bg-green-100"
                            >
                              View Client PO
                            </button>
                            <a
                              href={order.poFile}
                              download={order.poName}
                              className="text-xs font-bold text-slate-600 bg-white px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                            >
                              Download PO
                            </a>
                          </>
                        )}
                        {!order.procurementVerified ? (
                          <button
                            type="button"
                            onClick={() => handleVerifyOrder(order)}
                            className="text-xs font-bold text-white bg-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-700"
                          >
                            Accept / Verify Order
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleUnverifyOrder(order)}
                              className="text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200"
                            >
                              Mark Pending
                            </button>
                            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto mt-1 md:mt-0">
                              <select
                                value={pickedVendorId}
                                onChange={(e) =>
                                  setOrderVendorPick({ ...orderVendorPick, [order.id]: e.target.value })
                                }
                                className="text-xs px-3 py-1.5 border border-slate-200 rounded-lg bg-white min-w-[160px]"
                              >
                                <option value="">Select vendor…</option>
                                {vendors.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={!pickedVendor}
                                onClick={() => openVendorPo(order, pickedVendor)}
                                className="text-xs font-bold text-white bg-indigo-600 px-3 py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                Generate Vendor PO
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const renderVendorForm = () => (
    <form onSubmit={handleSaveVendor} className="space-y-3 border border-slate-200 rounded-xl p-4 bg-slate-50">
      <p className="text-xs font-bold text-slate-700 uppercase">
        {editingVendorId ? 'Edit Vendor' : 'Add New Vendor'}
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        <input
          type="text"
          placeholder="Vendor Name *"
          value={vendorForm.name}
          onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
          required
        />
        <input
          type="text"
          placeholder="Contact Person"
          value={vendorForm.contactPerson}
          onChange={(e) => setVendorForm({ ...vendorForm, contactPerson: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
        />
        <input
          type="text"
          placeholder="Phone"
          value={vendorForm.phone}
          onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
        />
        <input
          type="email"
          placeholder="Email"
          value={vendorForm.email}
          onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
        />
        <input
          type="text"
          placeholder="GSTIN"
          value={vendorForm.gstin}
          onChange={(e) => setVendorForm({ ...vendorForm, gstin: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
        />
        <input
          type="text"
          placeholder="Address"
          value={vendorForm.address}
          onChange={(e) => setVendorForm({ ...vendorForm, address: e.target.value })}
          className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
        />
      </div>
      <input
        type="text"
        placeholder="Products supplied (comma separated)"
        value={vendorForm.productsSupplied}
        onChange={(e) => setVendorForm({ ...vendorForm, productsSupplied: e.target.value })}
        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
      />
      <textarea
        rows={2}
        placeholder="Notes"
        value={vendorForm.notes}
        onChange={(e) => setVendorForm({ ...vendorForm, notes: e.target.value })}
        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
      />
      <div className="flex gap-2">
        <button type="submit" className="flex-1 py-2 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700">
          {editingVendorId ? 'Update Vendor' : 'Save Vendor'}
        </button>
        <button
          type="button"
          onClick={() => {
            setShowVendorForm(false);
            setEditingVendorId(null);
            setVendorForm(emptyVendorForm);
          }}
          className="px-4 py-2 text-xs font-bold text-slate-500 bg-white border border-slate-200 rounded-xl"
        >
          Cancel
        </button>
      </div>
    </form>
  );

  const renderVendors = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          placeholder="Search by name, GSTIN, or product..."
          value={vendorSearch}
          onChange={(e) => setVendorSearch(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
        />
        <button
          type="button"
          onClick={() => openVendorForm()}
          className="text-xs font-bold text-white bg-blue-600 px-4 py-2 rounded-xl hover:bg-blue-700"
        >
          + Add Vendor
        </button>
      </div>

      {showVendorForm && renderVendorForm()}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-3 border-b border-slate-100 bg-slate-50">
            <p className="text-xs font-bold text-slate-600 uppercase">Vendor Registry ({filteredVendors.length})</p>
          </div>
          {filteredVendors.length === 0 ? (
            <EmptyState
              icon="🏢"
              title="No vendors yet"
              message="Add vendors manually to build your supplier registry."
            />
          ) : (
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {filteredVendors.map((vendor) => (
                <div
                  key={vendor.id}
                  className={`p-3 transition ${selectedVendor?.id === vendor.id ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedVendor(vendor);
                      setVendorDetailTab('history');
                    }}
                    className="w-full text-left"
                  >
                    <p className="font-bold text-sm text-slate-800">{vendor.name}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {vendor.gstin ? `GSTIN: ${vendor.gstin}` : 'No GSTIN'} · {vendor.phone || '—'}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1 truncate">
                      {vendor.productsSupplied.join(', ') || 'No products listed'}
                    </p>
                  </button>
                  <div className="flex gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => openVendorForm(vendor)}
                      className="text-[10px] font-bold text-blue-600 hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVendor(vendor)}
                      className="text-[10px] font-bold text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-4">
          {!selectedVendor ? (
            <EmptyState
              icon="👈"
              title="Select a vendor"
              message="Choose a vendor from the list to view contact details, PO history, and upload tax invoices."
            />
          ) : (
            <>
              <div>
                <h3 className="text-sm font-bold text-slate-800">{selectedVendor.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{selectedVendor.contactPerson || '—'}</p>
                <p className="text-xs text-slate-500">{selectedVendor.email || '—'} · {selectedVendor.phone || '—'}</p>
                <p className="text-xs text-slate-500">GSTIN: {selectedVendor.gstin || 'N/A'}</p>
                {selectedVendor.address && (
                  <p className="text-xs text-slate-400 mt-1">{selectedVendor.address}</p>
                )}
                {selectedVendor.notes && (
                  <p className="text-xs text-slate-400 italic mt-2">{selectedVendor.notes}</p>
                )}
                <div className="flex flex-wrap gap-1 mt-2">
                  {selectedVendor.productsSupplied.map((p) => (
                    <span key={p} className="text-[9px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-100">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
              {renderVendorHistory()}
            </>
          )}
        </div>
      </div>
    </div>
  );

  const renderProductSearch = () => (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
        <label className="block text-[10px] font-bold uppercase text-slate-400 mb-2">
          Search product → find vendors
        </label>
        <input
          type="text"
          placeholder="Type product name (e.g. Server Rack, UPS, Cable)..."
          value={productSearch}
          onChange={(e) => setProductSearch(e.target.value)}
          className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
        />
        <p className="text-[10px] text-slate-400 mt-2">
          Matches vendors by products supplied and past vendor POs for this product.
        </p>
      </div>

      {!productSearch.trim() ? (
        <EmptyState
          icon="🔍"
          title="Enter a product name"
          message="Search to find registered vendors and suppliers from previous purchase orders."
        />
      ) : productSearchResults.length === 0 ? (
        <EmptyState
          icon="📭"
          title="No vendors found"
          message={`No vendors supply "${productSearch}" in the registry or PO history. Add one in the Vendors tab.`}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {productSearchResults.map(({ vendor, poCount, fromRegistry, fromPastPos }) => (
            <div key={vendor.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className="font-bold text-slate-800">{vendor.name}</p>
                  <p className="text-xs text-slate-500">{vendor.contactPerson || '—'}</p>
                </div>
                {poCount > 0 && (
                  <span className="shrink-0 text-[10px] font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full border border-blue-200">
                    {poCount} PO{poCount !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <div className="text-xs space-y-0.5 text-slate-600">
                <p>GSTIN: {vendor.gstin || 'N/A'}</p>
                <p>{vendor.phone || '—'} · {vendor.email || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400 mb-1">Products supplied</p>
                <div className="flex flex-wrap gap-1">
                  {vendor.productsSupplied.length === 0 ? (
                    <span className="text-[10px] text-slate-400 italic">Not in registry</span>
                  ) : (
                    vendor.productsSupplied.map((p) => (
                      <span
                        key={p}
                        className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                          p.toLowerCase().includes(productSearch.toLowerCase())
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {p}
                      </span>
                    ))
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {fromRegistry && (
                  <span className="text-[9px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded border border-green-100">
                    Registry match
                  </span>
                )}
                {fromPastPos && (
                  <span className="text-[9px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                    Past PO history
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => jumpToVendorHistory(vendor)}
                className="text-xs font-bold text-white bg-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-700"
              >
                View Vendor History →
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="w-full space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-800">Procurement Hub</h1>
        <p className="text-sm text-slate-500">
          Verify closed orders, manage vendors, generate vendor POs, and track tax invoices.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl w-fit">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition ${
              activeTab === tab.id
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab.label}
            {tab.id === 'orders' && pendingCount > 0 && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px]">
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'orders' && renderOrderQueue()}
      {activeTab === 'vendors' && renderVendors()}
      {activeTab === 'search' && renderProductSearch()}

      {showPoModal && selectedOrder && poVendor && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl border shadow-xl max-w-6xl w-full my-4 flex flex-col max-h-[95vh]">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-slate-800">Generate Vendor PO</h3>
                <p className="text-xs text-slate-500">
                  {poVendor.name} · Client: {selectedOrder.companyName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPoModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold px-2"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 flex-1 overflow-hidden min-h-0">
              <div className="p-4 space-y-3 overflow-y-auto border-r border-slate-100">
                <p className="text-[10px] font-bold uppercase text-slate-400">Vendor (read-only)</p>
                <div className="text-xs bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-0.5">
                  <p className="font-bold">{poVendor.name}</p>
                  <p className="text-slate-500">{poVendor.contactPerson} · {poVendor.phone}</p>
                  <p className="text-slate-500">{poVendor.email}</p>
                  <p className="text-slate-500">{poVendor.address}</p>
                  <p className="text-slate-500">GSTIN: {poVendor.gstin || 'N/A'}</p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">PO Number</label>
                    <input
                      type="text"
                      value={poForm.poNumber}
                      onChange={(e) => setPoForm({ ...poForm, poNumber: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">PO Date</label>
                    <input
                      type="date"
                      value={poForm.poDate}
                      onChange={(e) => setPoForm({ ...poForm, poDate: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Client Reference</label>
                  <input
                    type="text"
                    value={poForm.clientName}
                    onChange={(e) => setPoForm({ ...poForm, clientName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Product Description</label>
                  <input
                    type="text"
                    value={poForm.product}
                    onChange={(e) => setPoForm({ ...poForm, product: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl text-xs font-semibold"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Qty</label>
                    <input
                      type="number"
                      min="1"
                      value={poForm.qty}
                      onChange={(e) => setPoForm({ ...poForm, qty: Number(e.target.value) })}
                      className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Unit Rate (₹)</label>
                    <input
                      type="number"
                      value={poForm.unitRate}
                      onChange={(e) => setPoForm({ ...poForm, unitRate: e.target.value })}
                      className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">GST %</label>
                    <input
                      type="number"
                      min="0"
                      value={poForm.gstPercent}
                      onChange={(e) => setPoForm({ ...poForm, gstPercent: Number(e.target.value) })}
                      className="w-full px-3 py-2 border rounded-xl text-xs font-mono"
                    />
                  </div>
                </div>

                <p className="text-xs text-right font-bold text-blue-600">
                  Grand Total: ₹{poTotals.grandTotal.toFixed(2)}
                </p>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Delivery Terms</label>
                  <input
                    type="text"
                    value={poForm.deliveryTerms}
                    onChange={(e) => setPoForm({ ...poForm, deliveryTerms: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={poForm.paymentTerms}
                    onChange={(e) => setPoForm({ ...poForm, paymentTerms: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Notes</label>
                  <textarea
                    rows={3}
                    value={poForm.notes}
                    onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })}
                    className="w-full px-3 py-2 border rounded-xl text-xs"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleSaveVendorPo}
                    disabled={poSaving}
                    className="w-full py-2.5 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700 disabled:opacity-60"
                  >
                    {poSaving ? 'Generating PDF…' : 'Save PDF to Laptop & Link'}
                  </button>
                  <button
                    type="button"
                    onClick={handlePoPrintPreview}
                    className="w-full py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-200"
                  >
                    Open Print Preview
                  </button>
                </div>
              </div>

              <div className="p-4 bg-slate-50 overflow-y-auto">
                <p className="text-[10px] font-bold uppercase text-slate-400 mb-3">Live Preview</p>
                <VendorPoTemplate ref={poPreviewRef} data={poForm} vendor={poVendor} compact />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Procurement;
