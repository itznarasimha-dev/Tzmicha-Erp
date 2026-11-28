import React, { useState } from 'react';
import {
  FileText,
  CheckCircle2,
  Clock,
  ArrowRight,
  ExternalLink,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Truck,
  Receipt,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { ChainStep, DocumentType } from '../../services/documentChainService';

interface DocumentChainPanelProps {
  steps: ChainStep[];
  title?: string;
  variant?: 'horizontal' | 'compact';
  onNavigate?: (url: string) => void;
  className?: string;
}

export const DocumentChainPanel: React.FC<DocumentChainPanelProps> = ({
  steps,
  title = 'Document Lifecycle & Audit Chain',
  variant = 'horizontal',
  onNavigate,
  className = '',
}) => {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<boolean>(true);

  const handleCopy = (code: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const getStepIcon = (type: DocumentType, isCompleted?: boolean, isCurrent?: boolean) => {
    if (isCurrent) {
      return <Clock className="w-4 h-4 text-amber-500 animate-pulse" />;
    }
    if (isCompleted) {
      return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
    }
    switch (type) {
      case 'dispatch':
        return <Truck className="w-4 h-4 text-slate-400" />;
      case 'invoice':
      case 'payment':
        return <Receipt className="w-4 h-4 text-slate-400" />;
      case 'credit_note':
      case 'refund':
      case 'rtv':
        return <RotateCcw className="w-4 h-4 text-slate-400" />;
      case 'discrepancy':
        return <ShieldAlert className="w-4 h-4 text-amber-400" />;
      default:
        return <FileText className="w-4 h-4 text-slate-400" />;
    }
  };

  const formatAmountINR = (amt?: number) => {
    if (amt === undefined || amt === null) return null;
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amt);
  };

  return (
    <div
      className={`bg-white  border border-slate-200  rounded-xl p-4 shadow-xs transition-all ${className}`}
      data-testid="document-chain-panel"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 bg-blue-50 rounded-lg text-blue-600">
            <FileText className="w-4 h-4" />
          </div>
          <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-slate-400 hover:text-slate-600 transition-colors p-1"
          aria-label={expanded ? 'Collapse chain' : 'Expand chain'}
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Body: Horizontal Stepper */}
      {expanded && (
        <div className="overflow-x-auto pb-1 scrollbar-thin">
          <div className="flex items-center min-w-max space-x-2 py-1">
            {steps.map((step, idx) => {
              const isLast = idx === steps.length - 1;
              const hasCode = Boolean(step.code);

              return (
                <React.Fragment key={step.type + idx}>
                  {/* Step Card */}
                  <div
                    className={`flex flex-col p-2.5 rounded-lg border transition-all ${
                      step.isCurrent
                        ? 'bg-amber-50/70  border-amber-300  shadow-xs ring-1 ring-amber-400/30'
                        : step.isCompleted
                        ? 'bg-emerald-50/40  border-emerald-200/80 '
                        : 'bg-slate-50/60  border-slate-200/70  opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between space-x-3 mb-1">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                        {step.label}
                      </span>
                      {getStepIcon(step.type, step.isCompleted, step.isCurrent)}
                    </div>

                    {hasCode ? (
                      <div className="flex items-center space-x-1.5 mt-0.5">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {step.code}
                        </span>
                        <button
                          onClick={(e) => handleCopy(step.code!, e)}
                          title="Copy Document Number"
                          className="text-slate-400 hover:text-slate-600 transition-colors"
                        >
                          {copiedCode === step.code ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                        {step.navUrl && onNavigate && (
                          <button
                            onClick={() => onNavigate(step.navUrl!)}
                            title="Open Document View"
                            className="text-blue-500 hover:text-blue-700 transition-colors ml-0.5"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 italic mt-0.5">
                        Pending
                      </span>
                    )}

                    {/* Optional metadata (Amount or Status) */}
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 space-x-2">
                      {step.status && (
                        <span
                          className={`capitalize font-medium ${
                            step.isCompleted
                              ? 'text-emerald-700 '
                              : step.isCurrent
                              ? 'text-amber-700 '
                              : 'text-slate-400'
                          }`}
                        >
                          {step.status}
                        </span>
                      )}
                      {step.amount !== undefined && (
                        <span className="font-semibold text-slate-700">
                          {formatAmountINR(step.amount)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Connecting Arrow */}
                  {!isLast && (
                    <ArrowRight
                      className={`w-3.5 h-3.5 shrink-0 ${
                        step.isCompleted
                          ? 'text-emerald-500 '
                          : 'text-slate-300 '
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
