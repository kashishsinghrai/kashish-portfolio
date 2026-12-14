"use client";

import * as React from "react";
import {
  columnFilteringFeature,
  createFilteredRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from "@tanstack/react-table";
import { Search } from "lucide-react";

export const adminTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
  },
});

export type AdminColumnDef<T extends RowData> = ColumnDef<
  typeof adminTableFeatures,
  T,
  unknown
>;

interface DataTableProps<T extends RowData> {
  data: T[];
  columns: AdminColumnDef<T>[];
  searchPlaceholder?: string;
  renderMobileCard: (row: T) => React.ReactNode;
  emptyMessage?: string;
}

export function DataTable<T extends RowData>({
  data,
  columns,
  searchPlaceholder = "Filter items...",
  renderMobileCard,
  emptyMessage = "No items found.",
}: DataTableProps<T>) {
  const [globalFilter, setGlobalFilter] = React.useState("");

  const table = useTable(
    {
      features: adminTableFeatures,
      data,
      columns,
      globalFilterFn: "includesString",
      state: { globalFilter },
      onGlobalFilterChange: setGlobalFilter,
    },
    (state) => ({ globalFilter: state.globalFilter }),
  );

  const rows = table.getRowModel().rows;

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={globalFilter}
          onChange={(e) => setGlobalFilter(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="h-11 w-full rounded-xl border border-border bg-surface pl-10 pr-4 text-sm text-foreground placeholder:text-muted/70 focus:border-primary focus:outline-none"
        />
      </div>

      {/* Mobile card list */}
      <div className="space-y-3 md:hidden">
        {rows.length === 0 ? (
          <div className="surface-card p-6 text-center text-sm text-muted">
            {emptyMessage}
          </div>
        ) : (
          rows.map((row) => (
            <div key={row.id}>{renderMobileCard(row.original)}</div>
          ))
        )}
      </div>

      {/* Desktop TanStack table */}
      <div className="surface-card hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-elevated/60 text-xs uppercase tracking-wider text-muted">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id} className="px-5 py-3.5 font-semibold">
                    {header.isPlaceholder ? null : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-5 py-8 text-center text-muted"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  className="transition-colors hover:bg-elevated/40"
                >
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className="px-5 py-4 align-middle">
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
