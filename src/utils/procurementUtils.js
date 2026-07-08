const LEADS_KEY = 'crm_leads';
export const VENDORS_KEY = 'crm_vendors';
export const VENDOR_POS_KEY = 'crm_vendor_pos';
export const VENDOR_INVOICES_KEY = 'crm_vendor_invoices';

export const PROCUREMENT_UPDATE_EVENT = 'crm-procurement-update';

export function dispatchProcurementUpdate() {
  window.dispatchEvent(new CustomEvent(PROCUREMENT_UPDATE_EVENT));
}

export function normalizeVendor(vendor) {
  if (!vendor) return null;
  const products = vendor.productsSupplied || vendor.products || [];
  return {
    id: vendor.id,
    name: vendor.name || '',
    contactPerson: vendor.contactPerson || vendor.contact || '',
    phone: vendor.phone || '',
    email: vendor.email || '',
    gstin: vendor.gstin || '',
    address: vendor.address || '',
    productsSupplied: Array.isArray(products) ? products : [],
    notes: vendor.notes || '',
    createdAt: vendor.createdAt || new Date().toLocaleDateString(),
  };
}

export function loadVendors() {
  const raw = JSON.parse(localStorage.getItem(VENDORS_KEY) || '[]');
  return raw.map(normalizeVendor);
}

export function saveVendorsList(vendors) {
  localStorage.setItem(VENDORS_KEY, JSON.stringify(vendors));
  dispatchProcurementUpdate();
}

export function loadVendorPos() {
  return JSON.parse(localStorage.getItem(VENDOR_POS_KEY) || '[]');
}

export function loadVendorInvoices() {
  return JSON.parse(localStorage.getItem(VENDOR_INVOICES_KEY) || '[]');
}

export function getProcurementQueueLeads(allLeads, securityFilter) {
  const secured = securityFilter ? securityFilter(allLeads) : allLeads;
  return secured.filter((lead) => lead.status === 'Win' && (lead.poFile || lead.poName));
}

export function getPendingProcurementCount(securityFilter) {
  const allLeads = JSON.parse(localStorage.getItem(LEADS_KEY) || '[]');
  const queue = getProcurementQueueLeads(allLeads, securityFilter);
  return queue.filter((lead) => !lead.procurementVerified).length;
}

export function calculateLeadTotal(qty, amount, gst = 18) {
  const base = (Number(qty) || 0) * (Number(amount) || 0);
  const taxRate = (Number(gst) || 18) / 100;
  return base + base * taxRate;
}

export function fuzzyProductMatch(productName, query) {
  if (!query.trim()) return false;
  const q = query.toLowerCase().trim();
  const p = (productName || '').toLowerCase();
  return p.includes(q) || q.split(/\s+/).every((word) => p.includes(word));
}

export function searchVendorsByProduct(vendors, vendorPos, query) {
  if (!query.trim()) return [];

  const matchedIds = new Set();

  vendors.forEach((vendor) => {
    const supplies = (vendor.productsSupplied || []).some((p) => fuzzyProductMatch(p, query));
    if (supplies) matchedIds.add(vendor.id);
  });

  vendorPos.forEach((po) => {
    if (fuzzyProductMatch(po.product, query)) matchedIds.add(po.vendorId);
  });

  return vendors
    .filter((v) => matchedIds.has(v.id))
    .map((vendor) => {
      const posForProduct = vendorPos.filter(
        (po) => po.vendorId === vendor.id && fuzzyProductMatch(po.product, query)
      );
      const fromRegistry = (vendor.productsSupplied || []).some((p) => fuzzyProductMatch(p, query));
      return { vendor, poCount: posForProduct.length, fromRegistry, fromPastPos: posForProduct.length > 0 };
    })
    .sort((a, b) => b.poCount - a.poCount || a.vendor.name.localeCompare(b.vendor.name));
}

export function normalizeVendorPo(po) {
  if (!po) return null;
  return {
    id: po.id,
    vendorId: po.vendorId,
    leadId: po.leadId,
    product: po.product || '',
    qty: po.qty ?? 1,
    amount: po.amount ?? po.unitRate ?? '',
    unitRate: po.unitRate ?? po.amount ?? '',
    poNumber: po.poNumber || '',
    poDate: po.poDate || po.createdAt || new Date().toLocaleDateString('en-IN'),
    createdAt: po.createdAt || new Date().toLocaleDateString('en-IN'),
    poPdf: po.poPdf || null,
    clientName: po.clientName || '',
    total: po.total ?? null,
    deliveryTerms: po.deliveryTerms || '',
    paymentTerms: po.paymentTerms || '',
    notes: po.notes || '',
    gstPercent: po.gstPercent ?? 18,
  };
}

export function normalizeVendorInvoice(inv) {
  if (!inv) return null;
  return {
    id: inv.id,
    vendorId: inv.vendorId,
    vendorPoId: inv.vendorPoId || null,
    invoiceNumber: inv.invoiceNumber || '',
    invoiceDate: inv.invoiceDate || inv.uploadedAt || new Date().toLocaleDateString('en-IN'),
    amount: inv.amount ?? '',
    file: inv.file || inv.fileData || null,
    fileName: inv.fileName || 'invoice',
    uploadedAt: inv.uploadedAt || new Date().toLocaleDateString('en-IN'),
  };
}

export function saveVendorPoRecord(po, existing = null) {
  const list = existing ?? loadVendorPos();
  const normalized = normalizeVendorPo({ ...po, id: po.id || Date.now() });
  const next = [normalized, ...list.filter((p) => p.id !== normalized.id)];
  localStorage.setItem(VENDOR_POS_KEY, JSON.stringify(next));
  dispatchProcurementUpdate();
  return normalized;
}

export function saveVendorInvoiceRecord(invoice, existing = null) {
  const list = existing ?? loadVendorInvoices();
  const normalized = normalizeVendorInvoice({ ...invoice, id: invoice.id || Date.now() });
  const next = [normalized, ...list.filter((i) => i.id !== normalized.id)];
  localStorage.setItem(VENDOR_INVOICES_KEY, JSON.stringify(next));
  dispatchProcurementUpdate();
  return normalized;
}

export function hasVendorPoForLead(leadId, vendorPos = null) {
  const pos = vendorPos ?? loadVendorPos();
  return pos.some((po) => po.leadId === leadId);
}

export function getVendorPosForLead(leadId, vendorPos = null) {
  const pos = vendorPos ?? loadVendorPos();
  return pos.filter((po) => po.leadId === leadId);
}

export function getVendorPosForVendor(vendorId, vendorPos = null) {
  const pos = vendorPos ?? loadVendorPos();
  return pos.filter((po) => po.vendorId === vendorId);
}

export function getVendorInvoicesForVendor(vendorId, invoices = null) {
  const list = invoices ?? loadVendorInvoices();
  return list.filter((inv) => inv.vendorId === vendorId);
}

export function buildVendorHistory(vendorId, vendorPos = null, vendorInvoices = null) {
  const pos = getVendorPosForVendor(vendorId, vendorPos).map((po) => ({
    type: 'po',
    id: po.id,
    date: po.poDate || po.createdAt,
    sortKey: new Date(po.poDate || po.createdAt).getTime() || po.id,
    data: po,
  }));
  const invoices = getVendorInvoicesForVendor(vendorId, vendorInvoices).map((inv) => ({
    type: 'invoice',
    id: inv.id,
    date: inv.invoiceDate || inv.uploadedAt,
    sortKey: new Date(inv.invoiceDate || inv.uploadedAt).getTime() || inv.id,
    data: inv,
  }));
  return [...pos, ...invoices].sort((a, b) => b.sortKey - a.sortKey);
}

export function updateLeadProcurementVerification(leadId, verified, verifiedBy) {
  const allLeads = JSON.parse(localStorage.getItem(LEADS_KEY) || '[]');
  const updated = allLeads.map((lead) => {
    if (lead.id !== leadId) return lead;
    if (verified) {
      return {
        ...lead,
        procurementVerified: true,
        procurementVerifiedAt: new Date().toLocaleDateString(),
        procurementVerifiedBy: verifiedBy,
      };
    }
    return {
      ...lead,
      procurementVerified: false,
      procurementVerifiedAt: undefined,
      procurementVerifiedBy: undefined,
    };
  });
  localStorage.setItem(LEADS_KEY, JSON.stringify(updated));
  dispatchProcurementUpdate();
  return updated;
}
