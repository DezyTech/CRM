import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { getCompanyProfile, getLogoDataUrl, renderLetterheadHTML } from './companyProfile';

export const DOC_CONTEXT_KEY = 'crm_doc_context';

export function formatCurrency(value) {
  return `₹${(Number(value) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDisplayDate(dateInput) {
  if (!dateInput) return new Date().toLocaleDateString('en-IN');
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return d.toLocaleDateString('en-IN');
}

export function defaultValidUntil(days = 15) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

export function calculateDocumentTotals({ qty, unitCost, gstPercent = 18, discount = 0 }) {
  const quantity = Number(qty) || 0;
  const unit = Number(unitCost) || 0;
  const gst = Number(gstPercent) || 0;
  const subtotal = quantity * unit;
  const taxAmount = subtotal * (gst / 100);
  const grossTotal = subtotal + taxAmount;
  const discountAmt = Number(discount) || 0;
  const grandTotal = Math.max(0, grossTotal - discountAmt);
  return { subtotal, taxAmount, grossTotal, discountAmt, grandTotal, gstPercent: gst };
}

export function setDocumentContext({ leadId, mode = 'quotation' }) {
  localStorage.setItem(
    DOC_CONTEXT_KEY,
    JSON.stringify({ leadId, mode, timestamp: Date.now() })
  );
}

export function getDocumentContext() {
  try {
    return JSON.parse(localStorage.getItem(DOC_CONTEXT_KEY) || 'null');
  } catch {
    return null;
  }
}

export function clearDocumentContext() {
  localStorage.removeItem(DOC_CONTEXT_KEY);
}

export function updateLeadDocument(leadId, fields) {
  const allLeads = JSON.parse(localStorage.getItem('crm_leads') || '[]');
  const updated = allLeads.map((l) => (l.id === leadId ? { ...l, ...fields } : l));
  localStorage.setItem('crm_leads', JSON.stringify(updated));
  return updated.find((l) => l.id === leadId);
}

export function leadHasDocuments(lead) {
  return !!(lead?.poFile || lead?.quotationGenerated || lead?.invoiceGenerated);
}

export function searchDocumentLeads(leads, query) {
  const q = (query || '').toLowerCase().trim();
  if (!q) return [];
  return leads.filter((lead) => {
    if (!leadHasDocuments(lead)) return false;
    const haystack = [
      lead.companyName,
      lead.contactPerson,
      lead.invoiceNumber,
      lead.quotationNumber,
      lead.email,
      lead.product,
    ];
    return haystack.some((field) => (field || '').toLowerCase().includes(q));
  });
}

export function groupLeadsByCompany(leads) {
  const groups = {};
  leads.forEach((lead) => {
    const key = (lead.companyName || 'Unknown').trim().toLowerCase();
    if (!groups[key]) {
      groups[key] = { companyName: lead.companyName || 'Unknown', leads: [] };
    }
    groups[key].leads.push(lead);
  });
  return Object.values(groups).sort((a, b) => a.companyName.localeCompare(b.companyName));
}

export function getClientDocumentCounts(leads) {
  return {
    pos: leads.filter((l) => l.poFile || l.poName).length,
    quotations: leads.filter((l) => l.quotationGenerated).length,
    invoices: leads.filter((l) => l.invoiceGenerated).length,
  };
}

export function snapshotToTemplateData(snapshot) {
  if (!snapshot) return null;
  return {
    docNumber: snapshot.docNumber,
    docDate: snapshot.docDate,
    validUntil: snapshot.validUntil,
    dueDate: snapshot.dueDate,
    companyName: snapshot.companyName,
    contactPerson: snapshot.contactPerson,
    email: snapshot.email,
    address: snapshot.address,
    product: snapshot.product,
    qty: snapshot.qty,
    unitCost: snapshot.unitCost,
    gstPercent: snapshot.gstPercent,
    paymentTerms: snapshot.paymentTerms,
    notes: snapshot.notes,
  };
}

export function downloadBase64File(dataUrl, filename) {
  if (!dataUrl) return;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename || 'document';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function viewStoredDocument(dataUrl, filename = 'document') {
  if (!dataUrl) return;
  const lowerName = (filename || '').toLowerCase();
  const isPdf = dataUrl.includes('application/pdf') || lowerName.endsWith('.pdf');
  const isImage = dataUrl.startsWith('data:image/');

  if (!isPdf && !isImage) {
    downloadBase64File(dataUrl, filename);
    return;
  }

  const win = window.open('', '_blank');
  if (!win) {
    alert('Pop-up blocked. Please allow pop-ups to view documents.');
    return;
  }

  if (isPdf) {
    win.document.write(
      `<!DOCTYPE html><html><head><title>${filename}</title><style>body{margin:0;height:100vh;}iframe{width:100%;height:100%;border:0;}</style></head><body><iframe src="${dataUrl}"></iframe></body></html>`
    );
  } else {
    win.document.write(
      `<!DOCTYPE html><html><head><title>${filename}</title><style>body{margin:0;display:flex;justify-content:center;background:#f1f5f9;padding:16px;}img{max-width:100%;height:auto;box-shadow:0 4px 12px rgba(0,0,0,.1);}</style></head><body><img src="${dataUrl}" alt="${filename}"/></body></html>`
    );
  }
  win.document.close();
}

export async function savePdfFromElement(element, filename) {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
  });
  const imgData = canvas.toDataURL('image/jpeg', 0.92);
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const imgHeight = (canvas.height * pageWidth) / canvas.width;

  let heightLeft = imgHeight;
  let position = 0;

  pdf.addImage(imgData, 'JPEG', 0, position, pageWidth, imgHeight);
  heightLeft -= pageHeight;

  while (heightLeft > 0) {
    position = heightLeft - imgHeight;
    pdf.addPage();
    pdf.addImage(imgData, 'JPEG', 0, position, pageWidth, imgHeight);
    heightLeft -= pageHeight;
  }

  pdf.save(filename);
  return imgData;
}

export async function openPrintPreview({ mode, data, discount = 0, invoiceStatus }) {
  const profile = getCompanyProfile();
  const logoSrc = await getLogoDataUrl();
  const totals = calculateDocumentTotals({
    qty: data.qty,
    unitCost: data.unitCost,
    gstPercent: data.gstPercent,
    discount,
  });
  const isInvoice = mode === 'invoice';
  const docLabel = isInvoice ? 'INVOICE' : 'QUOTATION';
  const letterhead = renderLetterheadHTML(profile, logoSrc);

  const bankBlock = isInvoice
    ? `
      <div style="margin-top:16px;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
        <p style="font-size:10px;font-weight:700;text-transform:uppercase;color:#94a3b8;margin:0 0 6px;">Bank Details</p>
        <p style="font-size:11px;color:#475569;line-height:1.6;margin:0;">
          <strong>Account Name:</strong> ${profile.bankDetails.accountName}<br/>
          <strong>Bank:</strong> ${profile.bankDetails.bankName}<br/>
          <strong>Account No:</strong> ${profile.bankDetails.accountNumber}<br/>
          <strong>IFSC:</strong> ${profile.bankDetails.ifscCode}<br/>
          <strong>Branch:</strong> ${profile.bankDetails.branch}
        </p>
      </div>
    `
    : '';

  const discountRow =
    totals.discountAmt > 0
      ? `<div style="display:flex;justify-content:space-between;color:#dc2626;"><span>Discount:</span><span style="font-family:monospace;">-${formatCurrency(totals.discountAmt)}</span></div>`
      : '';

  const statusRow =
    isInvoice && invoiceStatus
      ? `<p style="font-size:12px;font-weight:600;color:#475569;margin-top:4px;">Status: <span style="text-transform:uppercase;color:#d97706;">${invoiceStatus}</span></p>`
      : '';

  const dateRows = isInvoice
    ? `<p style="font-size:12px;color:#64748b;margin:2px 0;">Date: ${formatDisplayDate(data.docDate)}</p>
         <p style="font-size:12px;color:#64748b;margin:2px 0;">Due Date: ${formatDisplayDate(data.dueDate)}</p>`
    : `<p style="font-size:12px;color:#64748b;margin:2px 0;">Date: ${formatDisplayDate(data.docDate)}</p>
         <p style="font-size:12px;color:#64748b;margin:2px 0;">Valid Until: ${formatDisplayDate(data.validUntil)}</p>`;

  const htmlContent = `
    <html>
      <head>
        <title>${docLabel} - ${data.docNumber}</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: system-ui, -apple-system, sans-serif; background: #fff; color: #1e293b; padding: 32px; margin: 0; }
          .doc { max-width: 800px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 32px; border-radius: 8px; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #e2e8f0; padding-bottom: 24px; margin-bottom: 24px; }
          .doc-title { font-size: 24px; font-weight: 800; text-transform: uppercase; color: #334155; margin: 0; }
          table { width: 100%; border-collapse: collapse; margin: 24px 0; border: 1px solid #f1f5f9; }
          th { background: #f8fafc; font-size: 11px; text-transform: uppercase; color: #64748b; padding: 12px; text-align: left; border-bottom: 1px solid #f1f5f9; }
          td { padding: 12px; font-size: 13px; border-bottom: 1px solid #f1f5f9; }
          .totals { width: 280px; margin-left: auto; font-size: 12px; color: #475569; }
          .totals > div { display: flex; justify-content: space-between; margin-bottom: 6px; }
          .grand { font-size: 14px; font-weight: 800; color: #1e293b; padding-top: 8px; border-top: 1px solid #e2e8f0; }
          .section-label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #94a3b8; margin-bottom: 6px; }
          @media print { .no-print { display: none; } body { padding: 16px; } }
        </style>
      </head>
      <body>
        <div class="doc">
          <div class="header">
            <div>${letterhead}${bankBlock}</div>
            <div style="text-align:right;">
              <h2 class="doc-title">${docLabel}</h2>
              <p style="font-size:12px;font-weight:600;color:#64748b;margin-top:8px;">Reference #: <span style="font-family:monospace;color:#2563eb;">${data.docNumber}</span></p>
              ${dateRows}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-bottom:24px;">
            <div>
              <p class="section-label">Prepared For</p>
              <p style="font-weight:700;font-size:15px;margin:0;">${data.companyName || 'N/A'}</p>
              <p style="font-size:12px;color:#475569;margin:4px 0;">${data.contactPerson || 'N/A'}</p>
              <p style="font-size:12px;color:#64748b;margin:0;">${data.email || 'N/A'}</p>
              <p style="font-size:12px;color:#64748b;margin-top:4px;line-height:1.5;">${data.address || 'Address not specified'}</p>
            </div>
            <div style="text-align:right;">
              <p class="section-label">Transaction Details</p>
              <p style="font-size:12px;font-weight:600;color:#334155;">Payment Terms: <span style="color:#2563eb;">${data.paymentTerms}</span></p>
              <p style="font-size:12px;font-weight:600;color:#334155;margin-top:4px;">Currency: INR (₹)</p>
              ${statusRow}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Item & Description</th>
                <th style="text-align:center;">Qty</th>
                <th style="text-align:right;">Unit Cost</th>
                <th style="text-align:center;">GST</th>
                <th style="text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>${data.product || 'Custom Product / Service'}</strong></td>
                <td style="text-align:center;font-family:monospace;">${data.qty}</td>
                <td style="text-align:right;font-family:monospace;">${formatCurrency(data.unitCost)}</td>
                <td style="text-align:center;font-family:monospace;">${totals.gstPercent}%</td>
                <td style="text-align:right;font-family:monospace;font-weight:700;">${formatCurrency(totals.subtotal)}</td>
              </tr>
            </tbody>
          </table>

          <div class="totals">
            <div><span>Subtotal:</span><span style="font-family:monospace;">${formatCurrency(totals.subtotal)}</span></div>
            <div><span>GST (${totals.gstPercent}%):</span><span style="font-family:monospace;">${formatCurrency(totals.taxAmount)}</span></div>
            ${discountRow}
            <div class="grand"><span>Grand Total:</span><span style="font-family:monospace;color:#1d4ed8;">${formatCurrency(totals.grandTotal)}</span></div>
          </div>

          <div style="border-top:1px solid #e2e8f0;padding-top:20px;margin-top:24px;">
            <p class="section-label">Terms & Notes</p>
            <p style="font-size:12px;color:#64748b;line-height:1.6;margin:0;white-space:pre-wrap;">${data.notes || ''}</p>
          </div>
        </div>

        <div class="no-print" style="display:flex;justify-content:center;gap:16px;margin-top:32px;">
          <button onclick="window.print()" style="background:#2563eb;color:#fff;font-weight:700;padding:10px 24px;border:none;border-radius:12px;cursor:pointer;">Print / Save PDF</button>
          <button onclick="window.close()" style="background:#f1f5f9;color:#475569;font-weight:700;padding:10px 24px;border:none;border-radius:12px;cursor:pointer;">Close</button>
        </div>
      </body>
    </html>
  `;

  const printWindow = window.open('', '_blank', 'width=850,height=950');
  if (!printWindow) {
    alert('Pop-up blocked. Please allow pop-ups to open the print preview.');
    return;
  }
  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
}

export async function openVendorPoPrintPreview({ data, vendor }) {
  const profile = getCompanyProfile();
  const logoSrc = await getLogoDataUrl();
  const totals = calculateDocumentTotals({
    qty: data.qty,
    unitCost: data.unitRate,
    gstPercent: data.gstPercent ?? 18,
  });
  const letterhead = renderLetterheadHTML(profile, logoSrc);

  const htmlContent = `
    <html>
      <head>
        <title>Purchase Order - ${data.poNumber}</title>
        <style>
          * { box-sizing: border-box; }
          body { font-family: system-ui, -apple-system, sans-serif; background: #fff; color: #1e293b; padding: 32px; margin: 0; }
          .doc { max-width: 800px; margin: 0 auto; border: 1px solid #e2e8f0; padding: 32px; border-radius: 8px; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #e2e8f0; padding-bottom: 24px; margin-bottom: 24px; }
          .doc-title { font-size: 24px; font-weight: 800; text-transform: uppercase; color: #334155; margin: 0; }
          table { width: 100%; border-collapse: collapse; margin: 24px 0; border: 1px solid #f1f5f9; }
          th { background: #f8fafc; font-size: 11px; text-transform: uppercase; color: #64748b; padding: 12px; text-align: left; border-bottom: 1px solid #f1f5f9; }
          td { padding: 12px; font-size: 13px; border-bottom: 1px solid #f1f5f9; }
          .totals { width: 280px; margin-left: auto; font-size: 12px; color: #475569; }
          .totals > div { display: flex; justify-content: space-between; margin-bottom: 6px; }
          .grand { font-size: 14px; font-weight: 800; color: #1e293b; padding-top: 8px; border-top: 1px solid #e2e8f0; }
          .section-label { font-size: 10px; font-weight: 700; text-transform: uppercase; color: #94a3b8; margin-bottom: 6px; }
          @media print { .no-print { display: none; } body { padding: 16px; } }
        </style>
      </head>
      <body>
        <div class="doc">
          <div class="header">
            <div>${letterhead}<p style="font-size:10px;color:#64748b;margin-top:8px;">Issued by: <strong>${profile.name}</strong> (Buyer)</p></div>
            <div style="text-align:right;">
              <h2 class="doc-title">Purchase Order</h2>
              <p style="font-size:12px;font-weight:600;color:#64748b;margin-top:8px;">PO #: <span style="font-family:monospace;color:#2563eb;">${data.poNumber}</span></p>
              <p style="font-size:12px;color:#64748b;margin:2px 0;">Date: ${formatDisplayDate(data.poDate)}</p>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-bottom:24px;">
            <div>
              <p class="section-label">Supplier (Vendor)</p>
              <p style="font-weight:700;font-size:15px;margin:0;">${vendor?.name || 'N/A'}</p>
              <p style="font-size:12px;color:#475569;margin:4px 0;">${vendor?.contactPerson || ''}</p>
              <p style="font-size:12px;color:#64748b;margin:0;">${vendor?.email || ''} · ${vendor?.phone || ''}</p>
              <p style="font-size:12px;color:#64748b;margin-top:4px;line-height:1.5;">${vendor?.address || ''}</p>
              <p style="font-size:12px;color:#64748b;margin-top:4px;">GSTIN: ${vendor?.gstin || 'N/A'}</p>
            </div>
            <div style="text-align:right;">
              <p class="section-label">Client Reference</p>
              <p style="font-weight:700;font-size:15px;margin:0;">${data.clientName || 'N/A'}</p>
              <p style="font-size:12px;color:#64748b;margin-top:4px;">Delivery: ${data.deliveryTerms || '—'}</p>
              <p style="font-size:12px;color:#64748b;margin-top:4px;">Payment: ${data.paymentTerms || '—'}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th style="text-align:center;">Qty</th>
                <th style="text-align:right;">Unit Rate</th>
                <th style="text-align:right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>${data.product || '—'}</strong></td>
                <td style="text-align:center;font-family:monospace;">${data.qty}</td>
                <td style="text-align:right;font-family:monospace;">${formatCurrency(data.unitRate)}</td>
                <td style="text-align:right;font-family:monospace;font-weight:700;">${formatCurrency(totals.subtotal)}</td>
              </tr>
            </tbody>
          </table>

          <div class="totals">
            <div><span>Subtotal:</span><span style="font-family:monospace;">${formatCurrency(totals.subtotal)}</span></div>
            <div><span>GST (${totals.gstPercent}%):</span><span style="font-family:monospace;">${formatCurrency(totals.taxAmount)}</span></div>
            <div class="grand"><span>Grand Total:</span><span style="font-family:monospace;color:#1d4ed8;">${formatCurrency(totals.grandTotal)}</span></div>
          </div>

          <div style="border-top:1px solid #e2e8f0;padding-top:20px;margin-top:24px;">
            <p class="section-label">Terms & Notes</p>
            <p style="font-size:12px;color:#64748b;line-height:1.6;margin:0;white-space:pre-wrap;">${data.notes || ''}</p>
          </div>
        </div>

        <div class="no-print" style="display:flex;justify-content:center;gap:16px;margin-top:32px;">
          <button onclick="window.print()" style="background:#2563eb;color:#fff;font-weight:700;padding:10px 24px;border:none;border-radius:12px;cursor:pointer;">Print / Save PDF</button>
          <button onclick="window.close()" style="background:#f1f5f9;color:#475569;font-weight:700;padding:10px 24px;border:none;border-radius:12px;cursor:pointer;">Close</button>
        </div>
      </body>
    </html>
  `;

  const printWindow = window.open('', '_blank', 'width=850,height=950');
  if (!printWindow) {
    alert('Pop-up blocked. Please allow pop-ups to open the print preview.');
    return;
  }
  printWindow.document.open();
  printWindow.document.write(htmlContent);
  printWindow.document.close();
}
