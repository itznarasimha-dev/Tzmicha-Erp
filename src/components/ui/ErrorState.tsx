import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  message = 'An unexpected error occurred while loading this section. Please try again.',
  onRetry,
  className,
}) => {
  return (
    <div className={`flex flex-col items-center justify-center p-8 text-center rounded-xl border border-[var(--border)] bg-[var(--surface)] my-4 ${className || ''}`}>
      <div className="w-12 h-12 rounded-xl bg-[var(--danger-soft)] border border-rose-200 dark:border-rose-900/50 flex items-center justify-center text-[var(--danger)] mb-3 shadow-xs">
        <AlertCircle className="w-6 h-6" />
      </div>
      <h4 className="text-[15px] font-semibold text-[var(--text)]">{title}</h4>
      <p className="text-[13px] text-[var(--text-muted)] max-w-sm mt-1 leading-relaxed">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" size="sm" onClick={onRetry} icon={<RefreshCw className="w-3.5 h-3.5" />}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
};
