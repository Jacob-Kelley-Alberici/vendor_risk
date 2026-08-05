import { useEffect, useMemo, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";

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
};

type SortDirection = "asc" | "desc";
type SortState = { columnId: keyof VendorAnalyticsRow; direction: SortDirection } | null;

type VendorColumn = {
  id: keyof VendorAnalyticsRow;
  label: string;
  tooltip: string;
  width: number;
  numeric?: boolean;
  render?: (row: VendorAnalyticsRow) => ReactNode;
};

function formatPercent(number: number | null | undefined, decimals = 0): string {
  return number == null || !Number.isFinite(number) ? "" : `${(number * 100).toFixed(decimals)}%`;
}

function formatNumber(number: number | null | undefined, decimals = 0): string {
  return number == null || !Number.isFinite(number) ? "" : new Intl.NumberFormat("en-US", { maximumFractionDigits: decimals }).format(number);
}

function formatCurrency(number: number | null | undefined): string {
  if (number == null || !Number.isFinite(number)) return "";
  const formatted = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Math.abs(number));
  return number < 0 ? `(${formatted})` : formatted;
}

function attentionClass(value: unknown): string {
  const label = String(value ?? "Not Classified").toLowerCase();
  return label === "high" ? "high" : label === "medium" ? "medium" : label === "low" ? "low" : "unclassified";
}

export const vendorAnalyticsColumns: VendorColumn[] = [
  { id: "vendorName", label: "Vendor", width: 310, tooltip: "The vendor or trade partner represented by the row.", render: (row) => row.vendorName },
  { id: "division", label: "Division", width: 112, tooltip: "The vendor's CSI division code.", render: (row) => row.division },
  { id: "attention", label: "Attention", width: 150, tooltip: "The current vendor-risk classification from the existing Low, Medium, High, or Not Classified business rules.", render: (row) => <span className="attention-cell"><i className={attentionClass(row.attention)} />{row.attention}</span> },
  { id: "commitmentValue", label: "Contract Value", width: 160, numeric: true, tooltip: "The total commitment or contract value associated with this vendor for the current view and filters.", render: (row) => formatCurrency(row.commitmentValue) },
  { id: "contractCount", label: "Contract Count", width: 150, numeric: true, tooltip: "The number of qualifying commitments or contracts included for this vendor.", render: (row) => formatNumber(row.contractCount) },
  { id: "alarmingCcoCount", label: "Alarming CO Count", width: 175, numeric: true, tooltip: "The number of change orders classified as alarming by the existing scope and reason rules.", render: (row) => formatNumber(row.alarmingCcoCount) },
  { id: "totalCcoCount", label: "Total CO Count", width: 150, numeric: true, tooltip: "The total number of qualifying change orders included for this vendor. The query removes the fixed scope and reason filters for this count.", render: (row) => formatNumber(row.totalCcoCount) },
  { id: "coValue", label: "CO Value", width: 140, numeric: true, tooltip: "The total qualifying change-order value for this vendor under the current view and filters.", render: (row) => formatCurrency(row.coValue) },
  { id: "percentIncrease", label: "Percent Increase", width: 165, numeric: true, tooltip: "The filtered contract increase percentage returned by the semantic model. The app uses the model's project or vendor measure, depending on the active view.", render: (row) => formatPercent(row.percentIncrease, 1) },
  { id: "entryTime", label: "Entry Time", width: 135, numeric: true, tooltip: "The mean submission time returned by the semantic model, shown as the portion of the relevant timeline elapsed when qualifying change orders were entered.", render: (row) => formatPercent(row.entryTime) },
  { id: "changeRate", label: "Change Rate", width: 145, numeric: true, tooltip: "The CCO commitment rate returned by the semantic model for this vendor and the current filters.", render: (row) => formatPercent(row.changeRate) },
];

function compareValues(left: unknown, right: unknown, direction: SortDirection): number {
  const factor = direction === "asc" ? 1 : -1;
  const leftMissing = left == null || left === "";
  const rightMissing = right == null || right === "";
  if (leftMissing && rightMissing) return 0;
  if (leftMissing) return 1;
  if (rightMissing) return -1;
  if (typeof left === "number" && typeof right === "number") return (left - right) * factor;
  return String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" }) * factor;
}

export function VendorAnalyticsTable({ rows, pageSize = 25 }: { rows: VendorAnalyticsRow[]; pageSize?: number }) {
  const [sort, setSort] = useState<SortState>(null);
  const [page, setPage] = useState(0);
  const [tooltip, setTooltip] = useState<{ text: string; left: number; top: number } | null>(null);
  const tooltipTimer = useRef<number | undefined>(undefined);
  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    return [...rows].sort((left, right) => compareValues(left[sort.columnId], right[sort.columnId], sort.direction));
  }, [rows, sort]);
  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const visibleRows = sortedRows.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const gridWidth = vendorAnalyticsColumns.reduce((sum, column) => sum + column.width, 0);

  const toggleSort = (columnId: keyof VendorAnalyticsRow) => {
    setPage(0);
    setSort((current) => current?.columnId !== columnId ? { columnId, direction: "asc" } : current.direction === "asc" ? { columnId, direction: "desc" } : null);
  };
  const showTooltip = (event: FocusEvent<HTMLButtonElement> | PointerEvent<HTMLButtonElement>, text: string, delay = 450) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (tooltipTimer.current) window.clearTimeout(tooltipTimer.current);
    tooltipTimer.current = window.setTimeout(() => setTooltip({ text, left: Math.min(rect.left, window.innerWidth - 340), top: rect.bottom + 8 }), delay);
  };
  const hideTooltip = () => {
    if (tooltipTimer.current) window.clearTimeout(tooltipTimer.current);
    setTooltip(null);
  };
  useEffect(() => () => { if (tooltipTimer.current) window.clearTimeout(tooltipTimer.current); }, []);

  return <div className="vendor-table-shell">
    <table className="vendor-analytics-table" style={{ minWidth: gridWidth }}>
      <colgroup>{vendorAnalyticsColumns.map((column) => <col key={column.id} style={{ width: column.width }} />)}</colgroup>
      <thead>
        <tr>{vendorAnalyticsColumns.map((column) => {
          const active = sort?.columnId === column.id;
          return <th key={column.id} aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : "none"} className={column.numeric ? "numeric" : undefined}>
            <button type="button" className="vendor-header-button" onClick={() => toggleSort(column.id)} onPointerEnter={(event) => showTooltip(event, column.tooltip)} onPointerLeave={hideTooltip} onFocus={(event) => showTooltip(event, column.tooltip, 0)} onBlur={hideTooltip} aria-describedby={active ? "vendor-active-sort" : undefined} aria-label={`Sort by ${column.label}`}>
              <span>{column.label}</span>
              {active && <span className="sort-indicator" aria-hidden="true">{sort.direction === "asc" ? "^" : "v"}</span>}
            </button>
          </th>;
        })}</tr>
      </thead>
      <tbody>
        {visibleRows.map((row) => <tr key={row._id}>
          {vendorAnalyticsColumns.map((column) => <td key={column.id} className={column.numeric ? "numeric" : undefined}>
            <span className="grid-hover-target" data-vendor-key={row.vendorKey} data-vendor-name={row.vendorName}>{column.render ? column.render(row) : String(row[column.id] ?? "")}</span>
          </td>)}
        </tr>)}
      </tbody>
    </table>
    {pageCount > 1 && <nav className="vendor-table-pagination" aria-label="Vendor table pages">
      <button type="button" onClick={() => setPage((current) => Math.max(0, current - 1))} disabled={safePage === 0}>Previous</button>
      <span>Page {safePage + 1} of {pageCount}</span>
      <button type="button" onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))} disabled={safePage >= pageCount - 1}>Next</button>
    </nav>}
    <span id="vendor-active-sort" className="sr-only">Click again to change the sort direction.</span>
    {tooltip && <div role="tooltip" className="vendor-header-tooltip" style={{ left: tooltip.left, top: tooltip.top }}>{tooltip.text}</div>}
  </div>;
}
