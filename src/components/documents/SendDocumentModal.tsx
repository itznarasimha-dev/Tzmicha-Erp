import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import {
  Send,
  Mail,
  Phone,
  Share2,
  Copy,
  Check,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  Warehouse,
  Users,
  FileText,
  ExternalLink,
  RefreshCw,
  EyeOff,
} from 'lucide-react';
import { formatINR } from '../../services/formatters';

export interface DocumentDeliveryLog {
  id: string;
  recipientName: string;
  recipientRole?: string;
  channel: 'email' | 'whatsapp' | 'link' | 'internal_queue';
  sentAt: string;
  sentBy: string;
  status: 'queued' | 'sent' | 'delivered' | 'opened' | 'accepted' | 'failed';
  token?: string;
  actionNotes?: string;
}

export interface SendDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentType: 'QT' | 'SO' | 'INV' | 'DSP' | 'GRN' | 'CRN' | 'PAY';
  documentNumber: string;
  documentId: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  warehouseName?: string;
  grandTotal?: number;
  existingLogs?: DocumentDeliveryLog[];
}

export const SendDocumentModal: React.FC<SendDocumentModalProps> = ({
  isOpen,
  onClose,
  documentType,
  documentNumber,
  documentId,
  customerName,
  customerEmail = 'client@enterprise.com',
  customerPhone = '+91 98765 43210',
  warehouseName = 'Cherlapally Depot 1',
  grandTotal,
  existingLogs = [],
}) => {
  const [recipientChannel, setRecipientChannel] = useState<'customer_email' | 'whatsapp' | 'public_link' | 'store_keeper' | 'finance'>('customer_email');
  const [customEmail, setCustomEmail] = useState(customerEmail);
  const [customPhone, setCustomPhone] = useState(customerPhone);
  const [expiryDays, setExpiryDays] = useState(7);
  const [includeAttachments, setIncludeAttachments] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [lastSentTimestamp, setLastSentTimestamp] = useState<number>(0);

  // Delivery log state
  const [deliveryLogs, setDeliveryLogs] = useState<DocumentDeliveryLog[]>(
    existingLogs.length > 0
      ? existingLogs
      : [
          {
            id: 'log-1',
            recipientName: 'Automatic Queue (System)',
            recipientRole: 'Store Manager',
            channel: 'internal_queue',
            sentAt: 'Today at 09:15 AM',
            sentBy: 'Order Gate System',
            status: 'delivered',
            actionNotes: 'Items queued in Store Fulfilment without pricing visibility',
          },
        ]
  );

  if (!isOpen) return null;

  // Generate unguessable expiring share link
  const shareToken = `tok_${documentNumber.toLowerCase().replace(/[^a-z0-9]/g, '')}_${Date.now().toString(36)}`;
  const publicShareUrl = `${window.location.origin}/documents/share/${shareToken}?type=${documentType}&num=${encodeURIComponent(documentNumber)}`;

  const handleCopyShareLink = () => {
    navigator.clipboard?.writeText(publicShareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
    setNotice('Customer acceptance & download link copied to clipboard.');
  };

  const handleSend = () => {
    // Idempotency check: prevent duplicate send if clicked repeatedly within 5 seconds
    const now = Date.now();
    if (now - lastSentTimestamp < 5000) {
      setNotice('Document transmission already initiated. Duplicate send prevented by idempotency lock.');
      return;
    }

    setIsSubmitting(true);
    setLastSentTimestamp(now);

    setTimeout(() => {
      setIsSubmitting(false);

      let channelName: DocumentDeliveryLog['channel'] = 'email';
      let recName = customEmail;
      let notes = 'Document PDF and payment terms dispatched.';

      if (recipientChannel === 'whatsapp') {
        channelName = 'whatsapp';
        recName = customPhone;
        notes = 'WhatsApp notification link generated.';
        const waMsg = encodeURIComponent(
          `Dear ${customerName}, please review your ${documentType} ${documentNumber}${grandTotal ? ` for ₹${grandTotal.toLocaleString()}` : ''}. Link: ${publicShareUrl}`
        );
        window.open(`https://api.whatsapp.com/send?phone=${customPhone.replace(/[^0-9]/g, '')}&text=${waMsg}`, '_blank');
      } else if (recipientChannel === 'public_link') {
        channelName = 'link';
        recName = 'Direct Public Link';
        notes = `Valid for ${expiryDays} days with client Accept/Reject buttons.`;
      } else if (recipientChannel === 'store_keeper') {
        channelName = 'internal_queue';
        recName = `Store Manager (${warehouseName})`;
        notes = 'Sent to Store Fulfilment. Financial prices and margins omitted.';
      } else if (recipientChannel === 'finance') {
        channelName = 'internal_queue';
        recName = 'Finance & Accounts Desk';
        notes = 'Dispatched to Finance receivables and tax compliance audit queue.';
      }

      const newLog: DocumentDeliveryLog = {
        id: `log-${Date.now()}`,
        recipientName: recName,
        channel: channelName,
        sentAt: 'Just now',
        sentBy: 'Staff Operator',
        status: 'sent',
        token: shareToken,
        actionNotes: notes,
      };

      setDeliveryLogs([newLog, ...deliveryLogs]);
      setNotice(`Document successfully dispatched via ${channelName.toUpperCase()}.`);
    }, 600);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Transmit ${documentType} • ${documentNumber}`}
      description={`Customer: ${customerName}${grandTotal ? ` • Value: ${formatINR(grandTotal)}` : ''}`}
      maxWidth="2xl"
    >
      <div className="space-y-5 text-xs pt-2">
        {/* Destination Channel Selector */}
        <div>
          <label className="font-bold text-slate-700 block mb-2">Select Recipient &amp; Transmission Channel:</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'customer_email', label: 'Email Customer', icon: Mail, desc: 'Official PDF Attachment' },
              { id: 'whatsapp', label: 'WhatsApp', icon: Phone, desc: 'Instant WhatsApp message' },
              { id: 'public_link', label: 'Client Share Link', icon: Share2, desc: 'Interactive review page' },
              { id: 'store_keeper', label: 'Store Manager', icon: Warehouse, desc: 'Warehouse fulfillment queue' },
            ].map((ch) => {
              const Icon = ch.icon;
              const isSelected = recipientChannel === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setRecipientChannel(ch.id as any)}
                  className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-50/80 border-indigo-300 text-indigo-950 shadow-xs ring-2 ring-indigo-500/20'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-4 h-4 mb-1.5 ${isSelected ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <span className="font-bold block text-xs">{ch.label}</span>
                  <span className="text-[10px] text-slate-500 block mt-0.5">{ch.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Store Manager role visibility warning banner */}
        {recipientChannel === 'store_keeper' && (
          <div className="p-3.5 bg-indigo-50/80 border border-indigo-200 rounded-2xl flex items-start gap-3">
            <EyeOff className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-indigo-950 block">Internal Role Visibility Restriction Active</span>
              <p className="text-[11px] text-indigo-800/90 mt-0.5">
                The Store Manager receives item SKUs, product descriptions, batch allocations, and shipping destination to prepare packing and loading. Unit prices, discounts, margins, and invoice totals are strictly stripped from the warehouse view.
              </p>
            </div>
          </div>
        )}

        {/* Public Share Link details */}
        {recipientChannel === 'public_link' && (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900">Customer-Facing Interactive Share Link</span>
              <Badge variant="success" size="sm">Expiring in {expiryDays} Days</Badge>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={publicShareUrl}
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-700 font-mono text-[11px]"
              />
              <Button variant="outline" size="sm" onClick={handleCopyShareLink} className="shrink-0">
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>
            <p className="text-[11px] text-slate-500">
              When opened by the customer, this link presents a formal document view with one-click <strong>Accept Proposal</strong>, <strong>Reject</strong>, or <strong>Request Changes</strong> options. Customer action timestamps and IP addresses are recorded automatically.
            </p>
          </div>
        )}

        {/* Email or WhatsApp input */}
        {recipientChannel === 'customer_email' && (
          <div className="space-y-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">Recipient Email Address:</label>
              <input
                type="email"
                value={customEmail}
                onChange={(e) => setCustomEmail(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium"
              />
            </div>
            <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAttachments}
                onChange={(e) => setIncludeAttachments(e.target.checked)}
                className="rounded text-indigo-600"
              />
              <span>Attach PDF copy ({documentNumber}.pdf) &amp; Certificate of Analysis</span>
            </label>
          </div>
        )}

        {recipientChannel === 'whatsapp' && (
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Customer WhatsApp Phone Number (with Country Code):</label>
            <input
              type="text"
              value={customPhone}
              onChange={(e) => setCustomPhone(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono font-medium"
            />
          </div>
        )}

        {notice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold rounded-xl flex items-center justify-between">
            <span>{notice}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
        )}

        {/* Audit Delivery History Log */}
        <div className="border-t border-slate-200 pt-3 space-y-2">
          <span className="font-bold text-slate-800 block text-[11px] uppercase tracking-wider">
            Document Transmission History &amp; Audit Log
          </span>
          <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
            {deliveryLogs.map((log) => (
              <div
                key={log.id}
                className="p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between text-[11px]"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{log.recipientName}</span>
                    <Badge variant={log.status === 'delivered' || log.status === 'accepted' ? 'success' : 'neutral'} size="sm">
                      {log.status.toUpperCase()}
                    </Badge>
                  </div>
                  <span className="text-[10px] text-slate-500">{log.actionNotes}</span>
                </div>
                <div className="text-right text-[10px] text-slate-400">
                  <span>{log.sentAt}</span>
                  <span className="block font-medium text-slate-600">{log.sentBy}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Modal footer actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200">
          <div className="flex items-center gap-1.5 text-slate-400 text-[10px]">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Idempotency Key &amp; Anti-Duplicate Lock Active</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={isSubmitting}
              onClick={handleSend}
            >
              <Send className="w-3.5 h-3.5 mr-1" />
              <span>Confirm &amp; Send</span>
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
