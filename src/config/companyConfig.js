import logoAsset from '../assets/logo.png';

/** Single source of truth for Dezy Tech corporate branding and bank details. */
export const companyConfig = {
  logo: logoAsset,
  name: 'Dezy Tech',
  tagline: 'Solutions and Services Partners',
  addressLines: [
    'Ground Floor, Siddhivinayak Tower',
    'Sector - 22, Panvel, Navi Mumbai',
    'Maharashtra, India - 410209',
  ],
  gstin: '27BFXPY3353P1Z4',
  pan: 'BFXPY3353P',
  email: 'contact@dezytech.in',
  website: 'www.dezytech.in',
  countryOfSupply: 'India',
  placeOfSupply: 'Maharashtra (27)',
  bankDetails: {
    accountName: 'Dezy Tech',
    bankName: 'HDFC Bank Ltd.',
    accountNumber: '50200012345678',
    ifscCode: 'HDFC0001234',
    branch: 'Panvel, Navi Mumbai',
  },
};

export const DEFAULT_QUOTATION_TERMS =
  'Thank you for giving Dezy Tech the opportunity to work with you! This quotation is valid until the date shown above. Prices are inclusive of applicable GST unless stated otherwise.';

export const DEFAULT_INVOICE_TERMS =
  'Thank you for choosing Dezy Tech! Payment is due by the due date shown above. Please include the invoice number in your payment reference.';

export const DEFAULT_PAYMENT_TERMS_QUOTATION = '100% upfront';
export const DEFAULT_PAYMENT_TERMS_INVOICE = '50% Advance, 50% on Delivery';

export const DEFAULT_VENDOR_PO_PAYMENT_TERMS = 'Net 30 days from invoice date';
export const DEFAULT_VENDOR_PO_DELIVERY_TERMS = 'Delivery within 7–10 working days from PO acceptance';
export const DEFAULT_VENDOR_PO_NOTES =
  'Please acknowledge this purchase order in writing. Include the PO number on all invoices and delivery documents.';
