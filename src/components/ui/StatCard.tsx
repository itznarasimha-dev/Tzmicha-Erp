import React from 'react';
import clsx from 'clsx';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  iconBgColor?: string;
  change?: {
    value: string;
    isPositive?: boolean;
    isNeutral?: boolean;
  };
  progress?: {
    current: number;
    total: number;
    color?: string;
  };
  className?: string;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  iconBgColor = 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border)]',
  change,
  progress,
  className,
  onClick,
}) => {
  const percent = progress ? Math.min(100, Math.round((progress.current / (progress.total || 1)) * 100)) : 0;

  return (
    <div
      onClick={onClick}
      className={clsx(
        'bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-xs transition-all duration-150 relative group',
        onClick && 'cursor-pointer hover:border-[var(--border-strong)] hover:shadow-sm',
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-[12px] font-medium text-[var(--text-muted)] uppercase tracking-wider">{title}</p>
          <div className="text-2xl sm:text-[26px] font-semibold tracking-tight text-[var(--text)] font-mono tabular-nums">
            {value}
          </div>
        </div>
        {icon && (
          <div
            className={clsx(
              'w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150',
              iconBgColor
            )}
          >
            {icon}
          </div>
        )}
      </div>

      {(subtitle || change || progress) && (
        <div className="mt-4 pt-3 border-t border-[var(--border)] flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            {change && (
              <span
                className={clsx(
                  'inline-flex items-center gap-1 font-semibold text-[11px] px-2 py-0.5 rounded-full',
                  change.isNeutral
                    ? 'text-[var(--text-secondary)] bg-[var(--surface-2)]'
                    : change.isPositive
                    ? 'text-[var(--success)] bg-[var(--success-soft)] border border-emerald-200 dark:border-emerald-900/50'
                    : 'text-[var(--danger)] bg-[var(--danger-soft)] border border-rose-200 dark:border-rose-900/50'
                )}
              >
                {!change.isNeutral && (
                  change.isPositive ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )
                )}
                {change.isNeutral && <Minus className="w-3 h-3" />}
                {change.value}
              </span>
            )}
            {subtitle && <span className="text-[var(--text-muted)] text-[11px] truncate">{subtitle}</span>}
          </div>

          {progress && (
            <div className="space-y-1">
              <div className="w-full bg-[var(--surface-2)] rounded-full h-1.5 overflow-hidden">
                <div
                  className={clsx(
                    'h-full rounded-full transition-all duration-300',
                    progress.color || 'bg-[var(--accent)]'
                  )}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
