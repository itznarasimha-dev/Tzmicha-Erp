import React from 'react';
import clsx from 'clsx';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  align?: 'left' | 'center' | 'right';
  isNumeric?: boolean;
  sortable?: boolean;
  width?: string;
}

export interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyField?: keyof T | ((row: T) => string);
  sortKey?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  isLoading?: boolean;
  emptyMessage?: string;
  density?: 'compact' | 'normal' | 'relaxed';
  className?: string;
  stickyHeader?: boolean;
  onRowClick?: (row: T) => void;
}

export function Table<T extends Record<string, any>>({
  columns,
  data,
  keyField = 'id' as keyof T,
  sortKey,
  sortDirection,
  onSort,
  isLoading,
  emptyMessage = 'No records found.',
  density = 'normal',
  className,
  stickyHeader = true,
  onRowClick,
}: TableProps<T>) {
  const getKey = (row: T, idx: number): string => {
    if (typeof keyField === 'function') return keyField(row);
    return (row[keyField] as string) || String(idx);
  };

  const paddingClasses = {
    compact: 'py-2 px-3 text-[12px]',
    normal: 'py-2.5 px-3.5 text-[13px]',
    relaxed: 'py-3.5 px-4 text-[14px]',
  };

  return (
    <div className={clsx('w-full overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]', className)}>
      <table className="w-full text-left border-collapse font-sans">
        <thead className={clsx(stickyHeader && 'sticky top-0 z-10 bg-[var(--surface-2)] border-b border-[var(--border)]')}>
          <tr>
            {columns.map((col) => {
              const isCurrentSort = sortKey === col.key;
              const isRight = col.align === 'right' || col.isNumeric;
              const isCenter = col.align === 'center';

              return (
                <th
                  key={col.key}
                  style={{ width: col.width }}
                  className={clsx(
                    'text-[12px] font-semibold text-[var(--text-muted)] tracking-wider uppercase select-none',
                    paddingClasses[density],
                    isRight ? 'text-right' : isCenter ? 'text-center' : 'text-left',
                    col.sortable && 'cursor-pointer hover:text-[var(--text)]'
                  )}
                  onClick={() => col.sortable && onSort?.(col.key)}
                >
                  <div className={clsx('inline-flex items-center gap-1', isRight && 'justify-end', isCenter && 'justify-center')}>
                    <span>{col.header}</span>
                    {col.sortable && (
                      <span className="text-[var(--text-muted)]">
                        {isCurrentSort ? (
                          sortDirection === 'asc' ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )
                        ) : (
                          <ChevronsUpDown className="w-3.5 h-3.5 opacity-40 hover:opacity-100" />
                        )}
                      </span>
                    )}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)] bg-[var(--surface)]">
          {isLoading ? (
            <tr>
              <td colSpan={columns.length} className="text-center py-12 text-[var(--text-muted)] text-[13px]">
                Loading data...
              </td>
            </tr>
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="text-center py-12 text-[var(--text-muted)] text-[13px]">
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, idx) => (
              <tr
                key={getKey(row, idx)}
                onClick={() => onRowClick?.(row)}
                className={clsx(
                  'transition-colors duration-100',
                  onRowClick ? 'cursor-pointer hover:bg-[var(--surface-2)]' : 'hover:bg-[var(--surface-2)]'
                )}
              >
                {columns.map((col) => {
                  const isRight = col.align === 'right' || col.isNumeric;
                  const isCenter = col.align === 'center';

                  return (
                    <td
                      key={col.key}
                      className={clsx(
                        'text-[var(--text)] text-[13px]',
                        paddingClasses[density],
                        isRight ? 'text-right tabular-nums' : isCenter ? 'text-center' : 'text-left',
                        col.isNumeric && 'font-mono'
                      )}
                    >
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  );
                })}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
