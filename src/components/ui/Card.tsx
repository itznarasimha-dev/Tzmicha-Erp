import React from 'react';
import clsx from 'clsx';

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement> & { variant?: 'solid' | 'subtle' | 'glass' }> = ({
  children,
  variant = 'solid',
  className,
  ...props
}) => {
  const variantStyles = {
    solid: 'bg-[var(--surface)] border border-[var(--border)] shadow-xs',
    subtle: 'bg-[var(--surface-2)] border border-[var(--border)] shadow-xs',
    glass: 'bg-[var(--glass-bg)] backdrop-blur-[var(--glass-blur)] border border-[var(--glass-border)] shadow-xs',
  };

  return (
    <div
      className={clsx(
        'rounded-xl p-4 sm:p-5 relative transition-colors duration-150',
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <div className={clsx('flex items-center justify-between gap-4 mb-4', className)} {...props}>
      {children}
    </div>
  );
};

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <h3
      className={clsx('text-[14px] sm:text-[15px] font-semibold text-[var(--text)] tracking-tight flex items-center gap-2', className)}
      {...props}
    >
      {children}
    </h3>
  );
};

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <p className={clsx('text-[13px] text-[var(--text-muted)] mt-0.5 leading-relaxed', className)} {...props}>
      {children}
    </p>
  );
};
