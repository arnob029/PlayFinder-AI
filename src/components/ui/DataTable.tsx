import * as React from "react";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  tabularNums?: boolean;
  render: (row: T) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  emptyMessage: string;
  caption?: string;
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  emptyMessage,
  caption,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return (
      <div className="rounded-md border border-border-subtle bg-bg-surface p-6 text-center text-sm text-text-secondary">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto rounded-md border border-border-subtle bg-bg-surface">
      <table className="w-full border-collapse text-left text-sm">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead className="bg-bg-surface-muted text-text-primary">
          <tr className="border-b border-border-subtle">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-4 py-3 font-medium ${
                  col.align === "right" ? "text-right" : "text-left"
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={getRowKey(row)}
              className="h-[48px] border-b border-border-subtle last:border-b-0 hover:bg-bg-canvas"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-2 text-text-primary ${
                    col.align === "right" ? "text-right" : "text-left"
                  } ${col.tabularNums ? "tabular-nums" : ""}`}
                >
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
