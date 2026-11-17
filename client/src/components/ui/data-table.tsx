import * as React from 'react';
import { Download, Search, X } from 'lucide-react';
import { Button } from './button';
import { Input, SearchInput } from './form';
import { Pagination, Table, TableSkeleton, Tbody, Td, Th, Thead, Tr } from './table';
import { EmptyState } from './feedback';

export interface ColumnDef<T> {
  id?: string;
  header: React.ReactNode;
  accessorKey?: keyof T;
  cell?: (item: T, index: number) => React.ReactNode;
  sortable?: boolean;
  className?: string;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  loading?: boolean;
  keyExtractor: (item: T) => string;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchFilter?: (item: T, query: string) => boolean;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectChange?: (selectedIds: string[]) => void;
  exportable?: boolean;
  exportFileName?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  actions?: React.ReactNode;
  pageSize?: number;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  loading = false,
  keyExtractor,
  searchable = true,
  searchPlaceholder = 'Search records...',
  searchFilter,
  selectable = false,
  selectedIds = [],
  onSelectChange,
  exportable = false,
  exportFileName = 'export.csv',
  emptyTitle = 'No records found',
  emptyDescription = 'There are no items to display.',
  actions,
  pageSize: initialPageSize = 10,
  className,
}: DataTableProps<T>) {
  const [query, setQuery] = React.useState('');
  const [sortKey, setSortKey] = React.useState<keyof T | null>(null);
  const [sortDir, setSortDir] = React.useState<'asc' | 'desc'>('asc');
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(initialPageSize);

  // Filter
  const filtered = React.useMemo(() => {
    if (!query.trim()) return data;
    if (searchFilter) {
      return data.filter((item) => searchFilter(item, query.trim().toLowerCase()));
    }
    // Default search across string values
    return data.filter((item) => {
      return Object.values(item as Record<string, unknown>).some((val) =>
        String(val ?? '')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
      );
    });
  }, [data, query, searchFilter]);

  // Sort
  const sorted = React.useMemo(() => {
    if (!sortKey) return filtered;
    return [...filtered].sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (valA === valB) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;
      const res = valA < valB ? -1 : 1;
      return sortDir === 'asc' ? res : -res;
    });
  }, [filtered, sortKey, sortDir]);

  // Paginate
  const total = sorted.length;
  const totalPages = Math.ceil(total / pageSize) || 1;
  const paged = React.useMemo(() => {
    const start = (page - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [sorted, page, pageSize]);

  const handleSort = (key: keyof T) => {
    if (sortKey === key) {
      if (sortDir === 'asc') setSortDir('desc');
      else {
        setSortKey(null);
        setSortDir('asc');
      }
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (!onSelectChange) return;
    if (checked) {
      onSelectChange(paged.map((item) => keyExtractor(item)));
    } else {
      onSelectChange([]);
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (!onSelectChange) return;
    if (checked) {
      onSelectChange([...selectedIds, id]);
    } else {
      onSelectChange(selectedIds.filter((x) => x !== id));
    }
  };

  const exportCSV = () => {
    if (!data.length) return;
    const esc = (v: unknown) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const headers = columns
      .filter((c) => c.accessorKey || c.id)
      .map((c) => String(c.id ?? c.accessorKey));
    const lines = sorted.map((row) =>
      columns
        .filter((c) => c.accessorKey || c.id)
        .map((c) => {
          if (c.accessorKey) return esc(row[c.accessorKey]);
          return '""';
        })
        .join(','),
    );
    const content = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const allSelected = paged.length > 0 && paged.every((i) => selectedIds.includes(keyExtractor(i)));

  return (
    <div className={className}>
      {/* Control bar */}
      {(searchable || exportable || actions) && (
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
          {searchable ? (
            <div className="w-full sm:w-72">
              <SearchInput
                placeholder={searchPlaceholder}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                onClear={() => {
                  setQuery('');
                  setPage(1);
                }}
              />
            </div>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            {actions}
            {exportable && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Download className="h-3.5 w-3.5" />}
                onClick={exportCSV}
                disabled={!data.length}
              >
                Export CSV
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Table view */}
      {loading ? (
        <TableSkeleton cols={columns.length + (selectable ? 1 : 0)} rows={pageSize} />
      ) : sorted.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <>
          <Table>
            <Thead>
              <Tr>
                {selectable && (
                  <Th className="w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="Select all on this page"
                      checked={allSelected}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-border text-accent focus:ring-accent"
                    />
                  </Th>
                )}
                {columns.map((col, idx) => (
                  <Th
                    key={col.id ?? String(col.accessorKey) ?? idx}
                    sortable={col.sortable}
                    sortDirection={sortKey === col.accessorKey ? sortDir : null}
                    onSort={col.accessorKey ? () => handleSort(col.accessorKey!) : undefined}
                    className={col.className}
                  >
                    {col.header}
                  </Th>
                ))}
              </Tr>
            </Thead>
            <Tbody>
              {paged.map((row, idx) => {
                const id = keyExtractor(row);
                const isSelected = selectedIds.includes(id);
                return (
                  <Tr key={id} data-state={isSelected ? 'selected' : undefined}>
                    {selectable && (
                      <Td className="w-10 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={isSelected}
                          onChange={(e) => handleSelectOne(id, e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-border text-accent focus:ring-accent"
                        />
                      </Td>
                    )}
                    {columns.map((col, cIdx) => (
                      <Td key={col.id ?? String(col.accessorKey) ?? cIdx} className={col.className}>
                        {col.cell
                          ? col.cell(row, idx)
                          : col.accessorKey
                          ? String(row[col.accessorKey] ?? '—')
                          : null}
                      </Td>
                    ))}
                  </Tr>
                );
              })}
            </Tbody>
          </Table>

          <Pagination
            meta={{
              page,
              pageSize,
              total,
              totalPages,
            }}
            onPage={setPage}
            onPageSize={(s) => {
              setPageSize(s);
              setPage(1);
            }}
          />
        </>
      )}
    </div>
  );
}
