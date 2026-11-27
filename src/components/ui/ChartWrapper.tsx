import React from 'react';
import clsx from 'clsx';

export interface ChartWrapperProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  height?: number | string;
}

export const ChartWrapper: React.FC<ChartWrapperProps> = ({
  title,
  subtitle,
  action,
  children,
  className,
  height = 300,
}) => {
  return (
    <div className={clsx('bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-xs font-sans', className)}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-[14px] sm:text-[15px] font-semibold text-[var(--text)] tracking-tight">{title}</h3>
          {subtitle && <p className="text-[12px] text-[var(--text-muted)] mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div style={{ height, width: '100%' }}>{children}</div>
    </div>
  );
};
