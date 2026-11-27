import React from 'react';
import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'glass' | 'outline' | 'danger' | 'ghost' | 'success';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'secondary',
      size = 'md',
      loading = false,
      disabled,
      icon,
      className,
      ...props
    },
    ref
  ) => {
    const base =
      'inline-flex items-center justify-center font-medium rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-1 disabled:opacity-40 disabled:cursor-not-allowed select-none active:scale-[0.99] cursor-pointer touch-manipulation font-sans';

    const variants = {
      primary:
        'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-contrast)] shadow-xs border border-transparent',
      secondary:
        'bg-[var(--surface-2)] hover:bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] shadow-xs hover:border-[var(--border-strong)]',
      glass:
        'bg-[var(--glass-bg)] hover:bg-[var(--surface)] text-[var(--text)] border border-[var(--glass-border)] backdrop-blur-[var(--glass-blur)] shadow-xs',
      outline:
        'border border-[var(--border)] hover:border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--surface-2)] bg-transparent',
      danger:
        'bg-[var(--danger-soft)] hover:bg-rose-100 dark:hover:bg-rose-950/40 text-[var(--danger)] border border-rose-200 dark:border-rose-900/50 shadow-xs',
      ghost:
        'hover:bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text)] bg-transparent border border-transparent',
      success:
        'bg-[var(--success-soft)] hover:bg-emerald-100 dark:hover:bg-emerald-950/40 text-[var(--success)] border border-emerald-200 dark:border-emerald-900/50 shadow-xs',
    };

    const sizes = {
      sm: 'text-xs px-2.5 h-8 gap-1.5 min-h-[32px]',
      md: 'text-xs sm:text-sm px-3.5 h-9 gap-2 min-h-[36px]',
      lg: 'text-sm sm:text-base px-4 h-11 gap-2.5 min-h-[44px]',
      icon: 'w-9 h-9 p-0 flex items-center justify-center min-h-[36px] min-w-[36px]',
    };

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={clsx(base, variants[variant], sizes[size], className)}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin text-current shrink-0" />
        ) : (
          icon && <span className="shrink-0">{icon}</span>
        )}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
