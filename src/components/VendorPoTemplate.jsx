import React from 'react';
import CompanyLetterhead from './CompanyLetterhead';
import { getCompanyProfile } from '../utils/companyProfile';
import { calculateDocumentTotals, formatCurrency, formatDisplayDate } from '../utils/documentEngine';

const VendorPoTemplate = React.forwardRef(function VendorPoTemplate(
  { data, vendor, compact = false },
  ref
) {
  const profile = getCompanyProfile();
  const totals = calculateDocumentTotals({
    qty: data.qty,
    unitCost: data.unitRate,
    gstPercent: data.gstPercent ?? 18,
  });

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
          <p className={`mt-2 text-slate-500 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
            Issued by: <span className="font-bold text-slate-700">{profile.name}</span> (Buyer)
          </p>
        </div>
        <div className="text-right shrink-0">
          <h2 className={`font-black uppercase tracking-wide text-slate-700 ${compact ? 'text-sm' : 'text-xl'}`}>
            Purchase Order
          </h2>
          <p className={`font-semibold text-slate-500 mt-1 ${compact ? 'text-[9px]' : 'text-xs'}`}>
            PO #: <span className="font-mono text-blue-600">{data.poNumber}</span>
          </p>
          <p className={`text-slate-500 mt-1 ${compact ? 'text-[9px]' : 'text-xs'}`}>
            Date: {formatDisplayDate(data.poDate)}
          </p>
        </div>
      </div>

      <div className={`grid grid-cols-2 gap-6 ${compact ? 'mb-4' : 'mb-6'}`}>
        <div>
          <p className="text-[9px] font-bold uppercase text-slate-400 tracking-wider mb-1">Supplier (Vendor)</p>
          <p className={`font-bold text-slate-800 ${compact ? 'text-xs' : 'text-sm'}`}>{vendor?.name || '—'}</p>
          <p className="text-slate-600 mt-0.5">{vendor?.contactPerson || '—'}</p>
          <p className="text-slate-400">{vendor?.email || '—'} · {vendor?.phone || '—'}</p>
          <p className="text-slate-400 mt-1 leading-snug">{vendor?.address || 'No address'}</p>
          <p className="text-slate-500 mt-1">
            <span className="font-semibold">GSTIN:</span> {vendor?.gstin || 'N/A'}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[9px] font-bold uppercase text-slate-400 tracking-wider mb-1">Client Reference</p>
          <p className={`font-bold text-slate-800 ${compact ? 'text-xs' : 'text-sm'}`}>{data.clientName || '—'}</p>
          <p className="text-slate-400 mt-1">Lead ID: {data.leadId || '—'}</p>
          <p className="text-slate-500 mt-2">
            <span className="font-semibold">Delivery:</span> {data.deliveryTerms || '—'}
          </p>
          <p className="text-slate-500 mt-1">
            <span className="font-semibold">Payment:</span> {data.paymentTerms || '—'}
          </p>
        </div>
      </div>

      <div className="border border-slate-100 rounded-lg overflow-hidden mb-4">
        <div className="grid grid-cols-5 bg-slate-50 p-2 text-[9px] font-bold text-slate-400 uppercase tracking-wider border-b">
          <div className="col-span-2">Description</div>
          <div className="text-center">Qty</div>
          <div className="text-right">Unit Rate</div>
          <div className="text-right">Amount</div>
        </div>
        <div className="grid grid-cols-5 p-2 items-center font-medium">
          <div className="col-span-2 font-bold text-slate-800">{data.product || '—'}</div>
          <div className="text-center font-mono">{data.qty}</div>
          <div className="text-right font-mono">{formatCurrency(data.unitRate)}</div>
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

      <div className={`mt-6 pt-4 border-t border-slate-100 ${compact ? 'text-[9px]' : 'text-[10px]'} text-slate-400`}>
        <p className="m-0">Authorized by {profile.name} · {profile.email}</p>
      </div>
    </div>
  );
});

export default VendorPoTemplate;
