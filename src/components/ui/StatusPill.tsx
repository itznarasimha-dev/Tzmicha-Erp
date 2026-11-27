import React from 'react';
import clsx from 'clsx';
import { CheckCircle2, Clock, AlertTriangle, XCircle, Info, ShieldCheck, Ban } from 'lucide-react';

export type StatusType = 
  | 'active' | 'approved' | 'completed' | 'paid' | 'verified' | 'delivered'
  | 'pending' | 'draft' | 'in_progress' | 'review' | 'awaiting'
  | 'warning' | 'overdue' | 'discrepancy' | 'flagged' | 'quarantine'
  | 'cancelled' | 'rejected' | 'failed' | 'inactive' | 'closed'
  | 'info';

export interface StatusPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: StatusType | string;
  label?: string;
  size?: 'sm' | 'md';
  showIcon?: boolean;
}

export const StatusPill: React.FC<StatusPillProps> = ({
  status,
  label,
  size = 'md',
  showIcon = true,
  className,
  ...props
}) => {
  const normalized = (status || '').toLowerCase().trim();

  let variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' = 'neutral';
  let IconComponent: React.ComponentType<{ className?: string }> = Info;
  let defaultLabel = label || status;

  if (['active', 'approved', 'completed', 'paid', 'verified', 'delivered', 'ready', 'healthy'].includes(normalized)) {
    variant = 'success';
    IconComponent = CheckCircle2;
  } else if (['pending', 'draft', 'in_progress', 'review', 'awaiting', 'processing'].includes(normalized)) {
    variant = 'warning';
    IconComponent = Clock;
  } else if (['warning', 'overdue', 'discrepancy', 'flagged', 'quarantine', 'held'].includes(normalized)) {
    variant = 'warning';
    IconComponent = AlertTriangle;
  } else if (['cancelled', 'rejected', 'failed', 'inactive', 'closed', 'terminated', 'blocked'].includes(normalized)) {
    variant = 'danger';
    IconComponent = XCircle;
  } else {
    variant = 'neutral';
    IconComponent = Info;
  }

  const variantStyles = {
    success: 'bg-[var(--success-soft)] text-[var(--success)] border-emerald-200 dark:border-emerald-900/50',
    warning: 'bg-[var(--warning-soft)] text-[var(--warning)] border-amber-200 dark:border-amber-900/50',
    danger: 'bg-[var(--danger-soft)] text-[var(--danger)] border-rose-200 dark:border-rose-900/50',
    info: 'bg-[var(--info-soft)] text-[var(--info)] border-blue-200 dark:border-blue-900/50',
    neutral: 'bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--border)]',
  };

  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5 gap-1',
    md: 'text-[12px] px-2.5 py-0.5 gap-1.5',
  };

  const iconSizes = {
    sm: 'w-3 h-3',
    md: 'w-3.5 h-3.5',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center font-medium rounded-full border select-none transition-colors duration-150',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {showIcon && <IconComponent className={clsx('shrink-0', iconSizes[size])} />}
      <span className="capitalize">{defaultLabel}</span>
    </span>
  );
};
