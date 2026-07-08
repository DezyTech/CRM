import React from 'react';
import CompanyLetterhead from './CompanyLetterhead';
import { getCompanyProfile } from '../utils/companyProfile';
import { calculateDocumentTotals, formatCurrency, formatDisplayDate } from '../utils/documentEngine';

const DocumentTemplate = React.forwardRef(function DocumentTemplate(
  { mode = 'quotation', data, discount = 0, invoiceStatus, compact = false },
  ref
) {
  const profile = getCompanyProfile();
  const isInvoice = mode === 'invoice';
  const totals = calculateDocumentTotals({
    qty: data.qty,
    unitCost: data.unitCost,
    gstPercent: data.gstPercent,
    discount,
  });

  const docLabel = isInvoice ? 'Invoice' : 'Quotation';
  const pad = compact ? 'p-6' : 'p-8';
  const textScale = compact ? 'text-[10px]' : 'text-xs';

  return (
    <div
      ref={ref}
      className={`bg-white border border-slate-200 rounded-xl shadow-sm ${pad} ${textScale} text-slate-700 leading-relaxed`}
    >
      <div className={`flex justify-between items-start border-b border-slate-200 ${compact ? 'pb-4 mb-4' : 'pb-6 mb-6'}`}>
        <div className="flex-1 min-w-0 pr-4">
          <CompanyLetterhead compact={compact} />
          {isInvoice && (
            <div className={`mt-3 p-3 bg-slate-50 border border-slate-100 rounded-lg ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
              <p className="font-bold uppercase text-slate-400 tracking-wider mb-1">Bank Details</p>
              <p className="text-slate-600 leading-relaxed m-0">
                <span className="font-semibold">Account:</span> {profile.bankDetails.accountName}
                <br />
                <span className="font-semibold">Bank:</span> {profile.bankDetails.bankName}
                <br />
                <span className="font-semibold">A/C No:</span> {profile.bankDetails.accountNumber}
                <br />
                <span className="font-semibold">IFSC:</span> {profile.bankDetails.ifscCode}
                <br />
                <span className="font-semibold">Branch:</span> {profile.bankDetails.branch}
              </p>
            </div>
          )}
        </div>
        <div className="text-right shrink-0">
          <h2 className={`font-black uppercase tracking-wide text-slate-700 ${compact ? 'text-sm' : 'text-xl'}`}>
            {docLabel}
          </h2>
          <p className={`font-semibold text-slate-500 mt-1 ${compact ? 'text-[9px]' : 'text-xs'}`}>
            Ref #: <span className="font-mono text-blue-600">{data.docNumber}</span>
          </p>
          <p className={`text-slate-500 mt-1 ${compact ? 'text-[9px]' : 'text-xs'}`}>
            Date: {formatDisplayDate(data.docDate)}
          </p>
          {isInvoice ? (
            <p className={`text-slate-500 ${compact ? 'text-[9px]' : 'text-xs'}`}>
              Due: {formatDisplayDate(data.dueDate)}
            </p>
          ) : (
            <p className={`text-slate-500 ${compact ? 'text-[9px]' : 'text-xs'}`}>
              Valid Until: {formatDisplayDate(data.validUntil)}
            </p>
          )}
        </div>
      </div>

      <div className={`grid grid-cols-2 gap-6 ${compact ? 'mb-4' : 'mb-6'}`}>
        <div>
          <p className="text-[9px] font-bold uppercase text-slate-400 tracking-wider mb-1">Prepared For</p>
          <p className={`font-bold text-slate-800 ${compact ? 'text-xs' : 'text-sm'}`}>{data.companyName || '—'}</p>
          <p className="text-slate-600 mt-0.5">{data.contactPerson || '—'}</p>
          <p className="text-slate-400 font-mono">{data.email || '—'}</p>
          <p className="text-slate-400 mt-1 leading-snug">{data.address || 'No address'}</p>
        </div>
        <div className="text-right">
          <p className="text-[9px] font-bold uppercase text-slate-400 tracking-wider mb-1">Transaction Details</p>
          <p className="font-semibold text-slate-700">Terms: {data.paymentTerms}</p>
          <p className="text-slate-400 mt-1">Currency: INR (₹)</p>
          {isInvoice && invoiceStatus && (
            <p className="text-amber-600 font-bold uppercase text-[10px] mt-1">{invoiceStatus}</p>
          )}
        </div>
      </div>

      <div className="border border-slate-100 rounded-lg overflow-hidden mb-4">
        <div className="grid grid-cols-5 bg-slate-50 p-2 text-[9px] font-bold text-slate-400 uppercase tracking-wider border-b">
          <div className="col-span-2">Description</div>
          <div className="text-center">Qty</div>
          <div className="text-right">Unit</div>
          <div className="text-right">Total</div>
        </div>
        <div className="grid grid-cols-5 p-2 items-center font-medium">
          <div className="col-span-2 font-bold text-slate-800">{data.product || '—'}</div>
          <div className="text-center font-mono">{data.qty}</div>
          <div className="text-right font-mono">{formatCurrency(data.unitCost)}</div>
          <div className="text-right font-mono font-bold text-slate-900">{formatCurrency(totals.subtotal)}</div>
        </div>
      </div>

      <div className="flex justify-end mb-4">
        <div className={`space-y-1 text-right text-slate-500 ${compact ? 'w-44' : 'w-52'}`}>
          <div className="flex justify-between">
            <span>Subtotal:</span>
            <span className="font-mono">{formatCurrency(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>GST ({totals.gstPercent}%):</span>
            <span className="font-mono">{formatCurrency(totals.taxAmount)}</span>
          </div>
          {totals.discountAmt > 0 && (
            <div className="flex justify-between text-red-600">
              <span>Discount:</span>
              <span className="font-mono">-{formatCurrency(totals.discountAmt)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-slate-800 pt-1.5 border-t">
            <span>Grand Total:</span>
            <span className="font-mono text-blue-600">{formatCurrency(totals.grandTotal)}</span>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4">
        <p className="text-[9px] font-bold uppercase text-slate-400 mb-1">Terms & Notes</p>
        <p className="text-slate-500 leading-normal whitespace-pre-wrap">{data.notes || '—'}</p>
      </div>
    </div>
  );
});

export default DocumentTemplate;
