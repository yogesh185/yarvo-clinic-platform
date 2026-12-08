import * as React from "react";
import { cn } from "../lib/cn";
import { EmptyState } from "./EmptyState";
import { Skeleton } from "./Skeleton";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  data: readonly T[];
  keyExtractor: (row: T) => string;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  loading = false,
  emptyTitle = "No records found",
  emptyDescription = "There are no items to display right now.",
  className,
}: DataTableProps<T>) {
  if (loading) {
    return (
      <div className={cn("space-y-2 rounded-[12px] border border-[#E4E7EC] bg-white p-4", className)}>
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        {...(className !== undefined ? { className } : {})}
      />
    );
  }

  return (
    <div className={cn("overflow-x-auto rounded-[12px] border border-[#E4E7EC] bg-white", className)}>
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b border-[#E4E7EC] bg-[#F7F8FA] text-xs font-semibold uppercase tracking-wide text-[#667085]">
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col" className={cn("px-4 py-3", col.className)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E4E7EC] text-[#172033]">
          {data.map((row) => (
            <tr key={keyExtractor(row)} className="hover:bg-[#F7F8FA]/60">
              {columns.map((col) => (
                <td key={col.key} className={cn("px-4 py-3", col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
