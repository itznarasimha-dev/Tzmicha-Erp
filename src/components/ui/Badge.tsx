import React from 'react';
import clsx from 'clsx';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  dot = false,
  className,
  ...props
}) => {
  const variantStyles = {
    primary:
      'bg-[var(--accent-soft)] text-[var(--accent)] border-indigo-200 dark:border-indigo-900/50',
    success:
      'bg-[var(--success-soft)] text-[var(--success)] border-emerald-200 dark:border-emerald-900/50',
    warning:
      'bg-[var(--warning-soft)] text-[var(--warning)] border-amber-200 dark:border-amber-900/50',
    danger:
      'bg-[var(--danger-soft)] text-[var(--danger)] border-rose-200 dark:border-rose-900/50',
    info:
      'bg-[var(--info-soft)] text-[var(--info)] border-blue-200 dark:border-blue-900/50',
    neutral:
      'bg-[var(--surface-2)] text-[var(--text-secondary)] border-[var(--border)]',
    purple:
      'bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-900/50',
  };

  const dotColors = {
    primary: 'bg-[var(--accent)]',
    success: 'bg-[var(--success)]',
    warning: 'bg-[var(--warning)]',
    danger: 'bg-[var(--danger)]',
    info: 'bg-[var(--info)]',
    neutral: 'bg-[var(--text-muted)]',
    purple: 'bg-purple-600',
  };

  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5 font-medium',
    md: 'text-[12px] px-2.5 py-0.5 font-medium',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border transition-colors select-none font-sans',
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {dot && (
        <span className={clsx('w-1.5 h-1.5 rounded-full shrink-0', dotColors[variant])} />
      )}
      {children}
    </span>
  );
};
