import * as React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { Skeleton } from './card';

export const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ className, ...p }, ref) => (
    <div className="w-full overflow-x-auto rounded-xl border border-border bg-card shadow-card">
      <table ref={ref} className={cn('w-full text-left text-sm border-collapse', className)} {...p} />
    </div>
  ),
);
Table.displayName = 'Table';

export const Thead = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...p }, ref) => (
    <thead ref={ref} className={cn('border-b border-border bg-muted/50 text-xs font-semibold text-muted-foreground uppercase tracking-wider', className)} {...p} />
  ),
);
Thead.displayName = 'Thead';

export const Tbody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  ({ className, ...p }, ref) => (
    <tbody ref={ref} className={cn('divide-y divide-border/60', className)} {...p} />
  ),
);
Tbody.displayName = 'Tbody';

export const Tr = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...p }, ref) => (
    <tr
      ref={ref}
      className={cn('transition-colors hover:bg-muted/40 data-[state=selected]:bg-muted', className)}
      {...p}
    />
  ),
);
Tr.displayName = 'Tr';

export interface ThProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  sortable?: boolean;
  sortDirection?: 'asc' | 'desc' | null;
  onSort?: () => void;
}

export const Th = ({ className, sortable = false, sortDirection = null, onSort, children, ...p }: ThProps) => (
  <th
    className={cn(
      'whitespace-nowrap px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider',
      sortable && 'cursor-pointer select-none hover:text-foreground',
      className,
    )}
    onClick={sortable ? onSort : undefined}
    {...p}
  >
    <div className="flex items-center gap-1.5">
      <span>{children}</span>
      {sortable && (
        <span className="text-muted-foreground/60 shrink-0">
          {sortDirection === 'asc' ? (
            <ArrowUp className="h-3 w-3 text-accent" />
          ) : sortDirection === 'desc' ? (
            <ArrowDown className="h-3 w-3 text-accent" />
          ) : (
            <ArrowUpDown className="h-3 w-3 hover:text-foreground" />
          )}
        </span>
      )}
    </div>
  </th>
);

export const Td = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...p }, ref) => (
    <td
      ref={ref}
      className={cn('px-4 py-3 align-middle text-sm text-foreground/90 whitespace-nowrap', className)}
      {...p}
    />
  ),
);
Td.displayName = 'Td';

export function TableSkeleton({ cols = 5, rows = 6 }: { cols?: number; rows?: number }) {
  return (
    <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-card">
      <div className="border-b border-border bg-muted/40 px-4 py-3 flex gap-4">
        {Array.from({ length: cols }).map((_, j) => (
          <Skeleton key={j} className="h-3.5 flex-1 max-w-[120px]" />
        ))}
      </div>
      <div className="divide-y divide-border/60">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            {Array.from({ length: cols }).map((__, j) => (
              <Skeleton
                key={j}
                className={cn('h-4 flex-1', j === 0 ? 'max-w-[180px]' : 'max-w-[100px]')}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export interface PaginationProps {
  meta?: { page: number; pageSize: number; totalPages: number; total: number };
  onPage: (p: number) => void;
  onPageSize?: (s: number) => void;
  pageSizeOptions?: number[];
}

export function Pagination({
  meta,
  onPage,
  onPageSize,
  pageSizeOptions = [10, 20, 50],
}: PaginationProps) {
  if (!meta || meta.total === 0) return null;
  const start = (meta.page - 1) * meta.pageSize + 1;
  const end = Math.min(meta.page * meta.pageSize, meta.total);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground px-1">
      <div className="flex items-center gap-2">
        <span>
          Showing <span className="font-medium text-foreground">{start.toLocaleString('en-IN')}</span> to{' '}
          <span className="font-medium text-foreground">{end.toLocaleString('en-IN')}</span> of{' '}
          <span className="font-medium text-foreground">{meta.total.toLocaleString('en-IN')}</span> entries
        </span>
        {onPageSize && (
          <div className="ml-3 flex items-center gap-1.5">
            <span>Show:</span>
            <select
              value={meta.pageSize}
              onChange={(e) => onPageSize(Number(e.target.value))}
              className="h-7 rounded border border-border bg-card px-1.5 text-xs text-foreground focus-visible:ring-1 focus-visible:ring-accent"
              aria-label="Rows per page"
            >
              {pageSizeOptions.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          size="iconSm"
          variant="secondary"
          aria-label="First page"
          disabled={meta.page <= 1}
          onClick={() => onPage(1)}
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="iconSm"
          variant="secondary"
          aria-label="Previous page"
          disabled={meta.page <= 1}
          onClick={() => onPage(meta.page - 1)}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <span className="px-2 tabular-nums font-medium text-foreground">
          {meta.page} / {meta.totalPages}
        </span>
        <Button
          size="iconSm"
          variant="secondary"
          aria-label="Next page"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.page + 1)}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <Button
          size="iconSm"
          variant="secondary"
          aria-label="Last page"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.totalPages)}
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
