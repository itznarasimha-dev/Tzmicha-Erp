import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import {
  Printer,
  FileText,
  Receipt,
  Download,
  Copy,
  Check,
  Maximize2,
  X,
  Share2,
} from 'lucide-react';
import {
  UniversalPrintableDocument,
  UniversalPrintableDocumentProps,
  DocumentPrintType,
} from './UniversalPrintableDocument';

export interface DocumentPrintPreviewModalProps extends Omit<UniversalPrintableDocumentProps, 'isCompactThermal' | 'copyType'> {
  isOpen: boolean;
  onClose: () => void;
  defaultFormat?: 'standard' | 'thermal';
  defaultCopyType?: 'ORIGINAL FOR RECIPIENT' | 'DUPLICATE FOR TRANSPORTER' | 'TRIPLICATE FOR SUPPLIER' | 'OFFICE COPY';
}

export const DocumentPrintPreviewModal: React.FC<DocumentPrintPreviewModalProps> = ({
  isOpen,
  onClose,
  defaultFormat = 'standard',
  defaultCopyType = 'ORIGINAL FOR RECIPIENT',
  ...documentProps
}) => {
  const [format, setFormat] = useState<'standard' | 'thermal'>(defaultFormat);
  const [copyType, setCopyType] = useState<'ORIGINAL FOR RECIPIENT' | 'DUPLICATE FOR TRANSPORTER' | 'TRIPLICATE FOR SUPPLIER' | 'OFFICE COPY'>(defaultCopyType);
  const [notice, setNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = () => {
    // Uses browser print-to-PDF dialog with appropriate print styles
    window.print();
    setNotice('Opening system print preview. Select "Save as PDF" to download.');
    setTimeout(() => setNotice(null), 4000);
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/documents/print?type=${documentProps.docType}&id=${encodeURIComponent(documentProps.documentNumber)}`;
    navigator.clipboard?.writeText(url);
    setNotice('Document deep-link copied to clipboard.');
    setTimeout(() => setNotice(null), 3000);
  };

  return (
    <>
      {/* Global CSS to isolate printable container during browser print */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-document-root, #printable-document-root * {
            visibility: visible !important;
          }
          #printable-document-root {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={`Print Preview • ${documentProps.documentNumber}`}
        description={`${documentProps.docType} Document • Recipient: ${documentProps.party?.name || 'Customer'}`}
        maxWidth="4xl"
      >
        <div className="space-y-4 pt-1">
          {/* Top Control Bar: Format Switcher, Copy Type, Print & Export Actions */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
            {/* Format Toggle */}
            <div className="flex items-center gap-1.5 bg-white border border-slate-200 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setFormat('standard')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  format === 'standard'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Standard A4 / Formal</span>
              </button>
              <button
                type="button"
                onClick={() => setFormat('thermal')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  format === 'thermal'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>Compact Thermal (80mm)</span>
              </button>
            </div>

            {/* Copy Type Selector */}
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-500">Copy:</label>
              <select
                value={copyType}
                onChange={(e) => setCopyType(e.target.value as any)}
                className="text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl px-3 py-1.5 outline-none focus:border-indigo-500"
              >
                <option value="ORIGINAL FOR RECIPIENT">Original (Recipient)</option>
                <option value="DUPLICATE FOR TRANSPORTER">Duplicate (Transporter)</option>
                <option value="TRIPLICATE FOR SUPPLIER">Triplicate (Supplier)</option>
                <option value="OFFICE COPY">Office Record Copy</option>
              </select>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                title="Copy deep-link"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Link</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDownloadPdf}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save as PDF</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handlePrint}
              >
                <Printer className="w-3.5 h-3.5 mr-1" />
                <span>Print Document</span>
              </Button>
            </div>
          </div>

          {notice && (
            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-xs text-indigo-900 font-semibold animate-in fade-in">
              {notice}
            </div>
          )}

          {/* Printable Document Root (Render target) */}
          <div className="max-h-[72vh] overflow-y-auto bg-slate-100/60 p-4 rounded-2xl border border-slate-200/80">
            <div id="printable-document-root">
              <UniversalPrintableDocument
                {...documentProps}
                isCompactThermal={format === 'thermal'}
                copyType={copyType}
              />
            </div>
          </div>

          {/* Footer modal controls */}
          <div className="no-print flex items-center justify-between pt-2 border-t border-slate-200 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <Badge variant="neutral" size="sm">
                Type: {documentProps.docType}
              </Badge>
              <span>Tip: In print preview, configure margins to "None" or "Default" for highest clarity.</span>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close Preview
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
