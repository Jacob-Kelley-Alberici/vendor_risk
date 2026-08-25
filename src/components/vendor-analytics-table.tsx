import { useEffect, useMemo, useRef, useState } from "react";
import { DataGrid, type GridColumnDef, type Row as GridRow } from "@microsoft/fabric-datagrid";
import { useCssTheme } from "@microsoft/fabric-visuals";
import type { InteractionEvent } from "@microsoft/fabric-visuals-core";
import { vendorAnalyticsColumns } from "@/components/vendor-analytics-columns";

export type VendorAnalyticsRow = {
  _id: string;
  vendorKey: string;
  vendorName: string;
  division: string;
  attention: string;
  commitmentValue: number | null;
  contractCount: number | null;
  alarmingCcoCount: number | null;
  totalCcoCount: number | null;
  coValue: number | null;
  percentIncrease: number | null;
  entryTime: number | null;
  changeRate: number | null;
  searchMatched?: boolean;
  focused?: boolean;
  dimmed?: boolean;
};

function toGridRow(row: VendorAnalyticsRow): GridRow {
  return {
    ...row,
    _id: row._id,
  };
}

function fromGridRow(row: GridRow): VendorAnalyticsRow {
  return row as unknown as VendorAnalyticsRow;
}

export function VendorAnalyticsTable({
  rows,
  pageSize = 25,
  focusedVendorKey,
  onFocusedVendorChange,
}: {
  rows: VendorAnalyticsRow[];
  pageSize?: number;
  focusedVendorKey?: string | null;
  onFocusedVendorChange?: (vendorKey: string | null) => void;
}) {
  const theme = useCssTheme();
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRows = useMemo(() => rows.map(toGridRow), [rows]);
  const [columnOrder, setColumnOrder] = useState<string[]>(() => vendorAnalyticsColumns.map((column) => column.id));
  const defaultColumns = useMemo<GridColumnDef[]>(
    () =>
      vendorAnalyticsColumns.map((column) => ({
        id: column.id,
        header: column.label,
        width: column.width,
        minWidth: Math.min(column.width, 120),
        numeric: column.numeric,
        filterable: false,
        sortable: true,
        cellRenderer: (_value, row) => {
          const vendorRow = fromGridRow(row);
          const content = column.render ? column.render(vendorRow) : String(vendorRow[column.id] ?? "");
          const className = [
            "grid-hover-target",
            vendorRow.focused ? "vendor-row-focused" : "",
            vendorRow.dimmed ? "vendor-row-dimmed" : "",
            vendorRow.searchMatched ? "vendor-row-search-match" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <span
              className={className}
              data-vendor-key={vendorRow.vendorKey}
              data-vendor-name={vendorRow.vendorName}
              onClick={() => onFocusedVendorChange?.(vendorRow.focused ? null : vendorRow.vendorKey)}
            >
              {content}
            </span>
          );
        },
      })),
    [onFocusedVendorChange],
  );
  const knownColumnIds = useMemo(() => new Set(defaultColumns.map((column) => column.id)), [defaultColumns]);
  const columns = useMemo(() => {
    const byId = new Map(defaultColumns.map((column) => [column.id, column]));
    const ordered = columnOrder.flatMap((columnId) => {
      const column = byId.get(columnId);
      return column ? [column] : [];
    });
    const missing = defaultColumns.filter((column) => !columnOrder.includes(column.id));
    return [...ordered, ...missing];
  }, [columnOrder, defaultColumns]);

  useEffect(() => {
    if (!rootRef.current) return;

    const headers = Array.from(rootRef.current.querySelectorAll<HTMLElement>("thead th"));
    const headerRow = headers[0]?.closest<HTMLElement>("tr");
    headerRow?.classList.add("vendor-grid-header-row");
    headers.forEach((header, index) => {
      const column = vendorAnalyticsColumns[index];
      if (!column) return;
      header.classList.add("vendor-grid-header-cell");
      header.title = column.description;
      header.setAttribute("aria-label", `${column.label}. ${column.description}`);
      header.dataset.headerTooltip = column.description;
    });
  }, [columns, rows.length]);

  return (
    <div ref={rootRef} className="vendor-analytics-grid" data-focused-vendor-key={focusedVendorKey ?? ""}>
      <DataGrid
        columns={columns}
        data={gridRows}
        pageSize={pageSize}
        theme={theme}
        onColumnsChange={(nextColumns) => {
          setColumnOrder(nextColumns.map((column) => column.id).filter((columnId) => knownColumnIds.has(columnId)));
        }}
        onInteraction={(events: InteractionEvent[]) => {
          const lastEvent = events.at(-1);
          if (!lastEvent || !onFocusedVendorChange) return;
          if (lastEvent.action === "clear") {
            onFocusedVendorChange(null);
          }
        }}
        capabilities={{
          disableFiltering: true,
          disableColumnResize: true,
          disableSelection: false,
        }}
      />
    </div>
  );
}
