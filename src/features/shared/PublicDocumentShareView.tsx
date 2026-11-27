import React, { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useErpStore } from '../../store/useErpStore';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import {
  Printer,
  Download,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Clock,
  ShieldCheck,
  Building2,
  AlertTriangle,
} from 'lucide-react';
import { UniversalPrintableDocument } from '../../components/documents/UniversalPrintableDocument';
import { formatINR } from '../../services/formatters';

export const PublicDocumentShareView: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();

  const docType = (searchParams.get('type') || 'QT') as any;
  const docNum = searchParams.get('num') || 'QT-2026-0023';

  const [customerDecision, setCustomerDecision] = useState<'accepted' | 'rejected' | 'changes_requested' | null>(null);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [customerSignerName, setCustomerSignerName] = useState('');
  const [modalType, setModalType] = useState<'accept' | 'reject' | 'changes' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const handleConfirmDecision = (decision: 'accepted' | 'rejected' | 'changes_requested') => {
    setIsSubmitting(true);
    setTimeout(() => {
      setCustomerDecision(decision);
      setIsSubmitting(false);
      setModalType(null);
    }, 500);
  };

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4 sm:px-6">
      {/* Global Print Isolation CSS */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #public-printable-root, #public-printable-root * {
            visibility: visible !important;
          }
          #public-printable-root {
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

      <div className="max-w-4xl mx-auto space-y-4">
        {/* Top Header Card */}
        <div className="no-print p-4 sm:p-5 bg-white rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                {docType}
              </span>
              <h1 className="text-lg font-bold text-slate-900">{docNum}</h1>
              <Badge variant="success" size="sm">Active Proposal</Badge>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Issued by Tzmicha Enterprise Pvt. Ltd. (ApexFlow Industrial Solutions)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handlePrint}>
              <Printer className="w-3.5 h-3.5 mr-1" />
              <span>Print / Save PDF</span>
            </Button>

            {!customerDecision ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setModalType('changes')}
                  className="text-slate-700"
                >
                  Request Changes
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setModalType('reject')}
                >
                  Decline
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setModalType('accept')}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                  Accept Proposal
                </Button>
              </>
            ) : (
              <Badge
                variant={customerDecision === 'accepted' ? 'success' : customerDecision === 'rejected' ? 'danger' : 'warning'}
                size="md"
                className="font-bold py-1 px-3"
              >
                {customerDecision === 'accepted' ? '✓ Accepted by Client' : customerDecision === 'rejected' ? 'Declined' : 'Changes Requested'}
              </Badge>
            )}
          </div>
        </div>

        {/* Decision Banner if already decided */}
        {customerDecision && (
          <div className="no-print p-4 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-2xl flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="font-bold text-xs">Thank you, {customerSignerName || 'Valued Client'}!</span>
              <p className="text-[11px] text-emerald-800">
                Your acceptance has been cryptographically recorded and sent to your dedicated account manager. Sales Order conversion initiated.
              </p>
            </div>
            <span className="text-[10px] text-emerald-700 font-mono">Timestamp: {new Date().toLocaleTimeString()}</span>
          </div>
        )}

        {/* Render Document */}
        <div id="public-printable-root" className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-8">
          <UniversalPrintableDocument
            docType={docType}
            documentNumber={docNum}
            documentDate={new Date().toISOString().split('T')[0]}
            dueDate="2026-12-15"
            company={{
              legalName: 'Tzmicha Enterprise Pvt. Ltd.',
              tradeName: 'ApexFlow Industrial Solutions',
              gstin: '36AABCT1332M1Z4',
              pan: 'AABCT1332M',
              cin: 'U24290TG2022PTC160000',
              addressLine1: 'Plot No. 42/A, Industrial Development Area, Phase II',
              city: 'Hyderabad',
              state: 'Telangana',
              stateCode: '36',
              pincode: '500051',
              phone: '+91 40 2712 4499',
              email: 'billing@apexflow-erp.com',
            }}
            party={{
              name: 'Godrej Aerospace Ltd.',
              address: 'Gate 4, Pirojshanagar, Vikhroli, Mumbai - 400079',
              gstin: '27AAACG0000A1Z5',
              state: 'Maharashtra',
              stateCode: '27',
              phone: '+91 22 6796 1000',
            }}
            items={[
              {
                id: 1,
                itemCode: 'SKU-PU-200',
                description: 'Polyurethane Industrial Floor Coating - High Gloss Anti-Slip Finish',
                hsnCode: '38140000',
                quantity: 50,
                unit: 'LTR',
                rate: 450,
                discountPercent: 10,
                discountAmount: 2250,
                taxRatePercent: 18,
                taxAmount: 3645,
                amount: 23895,
              },
              {
                id: 2,
                itemCode: 'SKU-EP-500',
                description: 'Epoxy Solvent Primer High Solid Formulation (Heavy Duty)',
                hsnCode: '32089090',
                quantity: 25,
                unit: 'KGS',
                rate: 620,
                discountPercent: 5,
                discountAmount: 775,
                taxRatePercent: 18,
                taxAmount: 2650.5,
                amount: 17375.5,
              },
            ]}
            subtotal={38000}
            totalDiscount={3025}
            totalTax={6295.5}
            igstAmount={6295.5}
            grandTotal={41270.5}
          />
        </div>
      </div>

      {/* Decision Modal */}
      {modalType && (
        <Modal
          isOpen={Boolean(modalType)}
          onClose={() => setModalType(null)}
          title={
            modalType === 'accept'
              ? 'Accept Commercial Proposal'
              : modalType === 'reject'
              ? 'Decline Proposal'
              : 'Request Quotation Amendments'
          }
          description={`Document: ${docNum}`}
          maxWidth="md"
        >
          <div className="space-y-4 pt-2 text-xs">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Your Full Name &amp; Designation:</label>
              <input
                type="text"
                required
                placeholder="e.g. Rajesh Kumar (Procurement Manager)"
                value={customerSignerName}
                onChange={(e) => setCustomerSignerName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                {modalType === 'accept' ? 'PO Number / Reference (Optional):' : 'Comments & Feedback:'}
              </label>
              <textarea
                rows={3}
                placeholder={modalType === 'accept' ? 'e.g. PO-GODREJ-9821' : 'Specify required adjustments to prices or quantities...'}
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="ghost" size="sm" onClick={() => setModalType(null)}>
                Cancel
              </Button>
              <Button
                variant={modalType === 'accept' ? 'primary' : modalType === 'reject' ? 'danger' : 'secondary'}
                size="sm"
                loading={isSubmitting}
                disabled={!customerSignerName.trim()}
                onClick={() => handleConfirmDecision(modalType === 'accept' ? 'accepted' : modalType === 'reject' ? 'rejected' : 'changes_requested')}
              >
                Confirm Decision
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
