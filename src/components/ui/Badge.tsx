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
      'bg-indigo-50 text-indigo-700 border-indigo-200/90',
    success:
      'bg-emerald-50 text-emerald-700 border-emerald-200/90',
    warning:
      'bg-amber-50 text-amber-700 border-amber-200/90',
    danger:
      'bg-rose-50 text-rose-700 border-rose-200/90',
    info:
      'bg-blue-50 text-blue-700 border-blue-200/90',
    neutral:
      'bg-slate-100 text-slate-700 border-slate-200/90',
    purple:
      'bg-purple-50 text-purple-700 border-purple-200/90',
  };

  const dotColors = {
    primary: 'bg-indigo-600',
    success: 'bg-emerald-600',
    warning: 'bg-amber-600',
    danger: 'bg-rose-600',
    info: 'bg-blue-600',
    neutral: 'bg-slate-500',
    purple: 'bg-purple-600',
  };

  const sizeStyles = {
    sm: 'text-[11px] px-2.5 py-0.5 font-semibold tracking-wide',
    md: 'text-[12px] px-3 py-0.5 font-semibold tracking-wide',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full border transition-colors select-none font-sans whitespace-nowrap shrink-0 shadow-2xs',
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
