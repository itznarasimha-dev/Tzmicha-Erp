import React from 'react';
import clsx from 'clsx';
import { Search, X } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, icon, className, ...props }, ref) => {
    return (
      <div className="w-full space-y-1.5 font-sans">
        {label && (
          <label className="block text-[13px] font-medium text-[var(--text)]">
            {label}
            {props.required && <span className="text-[var(--danger)] ml-1">*</span>}
          </label>
        )}
        <div className="relative">
          {icon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--text-muted)]">
              {icon}
            </div>
          )}
          <input
            ref={ref}
            className={clsx(
              'w-full h-9 rounded-lg px-3 text-[14px] bg-[var(--surface)] text-[var(--text)] placeholder-[var(--text-muted)] border border-[var(--border)] shadow-xs transition-colors duration-150 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] disabled:opacity-50 disabled:bg-[var(--surface-2)] disabled:cursor-not-allowed',
              icon && 'pl-9',
              error && 'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-rose-200 dark:focus:ring-rose-950',
              className
            )}
            {...props}
          />
        </div>
        {error && <p className="text-[12px] text-[var(--danger)] font-medium">{error}</p>}
        {hint && !error && <p className="text-[12px] text-[var(--text-muted)]">{hint}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { label: string; value: string | number }[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, className, ...props }, ref) => {
    return (
      <div className="w-full space-y-1.5 font-sans">
        {label && (
          <label className="block text-[13px] font-medium text-[var(--text)]">
            {label}
            {props.required && <span className="text-[var(--danger)] ml-1">*</span>}
          </label>
        )}
        <select
          ref={ref}
          className={clsx(
            'w-full h-9 rounded-lg px-3 text-[14px] bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] shadow-xs focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
            error && 'border-[var(--danger)] focus:border-[var(--danger)]',
            className
          )}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-[var(--surface)] text-[var(--text)]">
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p className="text-[12px] text-[var(--danger)] font-medium">{error}</p>}
      </div>
    );
  }
);
Select.displayName = 'Select';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, className, ...props }, ref) => {
    return (
      <div className="w-full space-y-1.5 font-sans">
        {label && (
          <label className="block text-[13px] font-medium text-[var(--text)]">
            {label}
            {props.required && <span className="text-[var(--danger)] ml-1">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          className={clsx(
            'w-full rounded-lg px-3 py-2 text-[14px] bg-[var(--surface)] text-[var(--text)] placeholder-[var(--text-muted)] border border-[var(--border)] shadow-xs transition-colors duration-150 focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] disabled:opacity-50 disabled:bg-[var(--surface-2)] disabled:cursor-not-allowed',
            error && 'border-[var(--danger)] focus:border-[var(--danger)]',
            className
          )}
          {...props}
        />
        {error && <p className="text-[12px] text-[var(--danger)] font-medium">{error}</p>}
        {hint && !error && <p className="text-[12px] text-[var(--text-muted)]">{hint}</p>}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

export const SearchInput: React.FC<{
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  onClear?: () => void;
}> = ({ value, onChange, placeholder = 'Search...', className, onClear }) => {
  return (
    <div className={clsx('relative w-full max-w-sm font-sans', className)}>
      <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-9 pl-9 pr-8 text-[13px] rounded-lg shadow-xs bg-[var(--surface)] text-[var(--text)] placeholder-[var(--text-muted)] border border-[var(--border)] focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] transition-colors duration-150"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            onChange('');
            onClear?.();
          }}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
