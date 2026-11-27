/**
 * Canonical Organization & Company Profile fallback schema.
 * Hydrated at runtime from the active organization's DB company profile.
 */
export const DEFAULT_COMPANY_CONFIG = {
  name: '',
  brandName: '',
  tagline: '',
  logoUrl: '',
  registeredAddress: '',
  phone: '',
  mobile: '',
  email: '',
  officialEmail: '',
  website: '',
  gstin: '',
  pan: '',
  cin: '',
  iec: '',

  bankDetails: {
    accountHolderName: '',
    bankName: '',
    branch: '',
    accountNumber: '',
    ifscCode: '',
    micrCode: '',
    swiftCode: '',
    upiId: '',
    qrCodeUrl: '',
  },

  authorizedSignatory: {
    name: '',
    designation: '',
    employeeId: '',
    email: '',
    phone: '',
    signatureBlock: 'Authorized Signatory',
  },

  defaultTerms: [
    { id: 1, title: 'Quotation Validity', clause: 'This quotation is valid for 15 calendar days from the date of issuance unless extended in writing.' },
    { id: 2, title: 'Pricing & Applicable Taxes', clause: 'Prices quoted are in INR and applicable GST (CGST/SGST/IGST) will be charged at prevailing rates.' },
    { id: 3, title: 'Payment Terms', clause: 'Payments shall be made in accordance with agreed payment milestones and credit terms.' },
    { id: 4, title: 'Warranty & Governance', clause: 'Standard warranty and commercial terms apply per the signed order agreement.' },
  ],

  termsAndConditions: [
    'Goods once sold cannot be returned unless found defective upon delivery.',
    'Applicable taxes (CGST/SGST/IGST) are billed as per prevailing statutory rates.',
    'All transactions are governed by standard commercial payment milestones.',
  ],
};
