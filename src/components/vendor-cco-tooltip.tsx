import { TruncatedHoverText } from "@/components/truncated-hover-text";
import type { DashboardMode } from "@/queries/vendor-risk";

type Row = Record<string, unknown>;

export type HoveredVendor = { vendorKey: string; vendorName: string; x: number; y: number };

function formatPercent(number: number | null | undefined, decimals = 0): string {
  return number == null || !Number.isFinite(number) ? "" : `${(number * 100).toFixed(decimals)}%`;
}

function formatCurrency(number: number | null | undefined): string {
  if (number == null || !Number.isFinite(number)) return "";
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.abs(number));
  return number < 0 ? `(${formatted})` : formatted;
}

function formatDate(value: unknown): string {
  return value
    ? new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric" }).format(new Date(String(value)))
    : "-";
}

function nullableNumber(value: unknown): number | null {
  return value === null || value === undefined || value === "" ? null : Number(value);
}

export function VendorCcoTooltip({
  hovered,
  detail,
  loading,
  mode,
  onPointerEnter,
  onPointerLeave,
}: {
  hovered: HoveredVendor;
  detail: Row[];
  loading: boolean;
  mode: DashboardMode;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}) {
  const project = mode === "project";
  const prefix = project ? "CCO_line_item_project_fact" : "CCO_Fact";
  const tooltipHeight = Math.min(window.innerHeight - 24, 650);
  const left = Math.min(hovered.x + 18, window.innerWidth - 1160);
  const top = Math.min(hovered.y + 18, window.innerHeight - tooltipHeight - 12);
  const field = (row: Row, name: string) => row[`${prefix}[${name}]`];
  const titleField = (row: Row) => (project ? row["[Title]"] : field(row, "title"));

  return (
    <aside
      className="vendor-tooltip"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      style={{ left: Math.max(12, left), top: Math.max(12, top) }}
    >
      <header>
        <strong>{hovered.vendorName}</strong>
        <span>{project ? "Project CO Summary" : "Historical CO Summary"}</span>
      </header>
      {loading ? (
        <p>Loading change orders...</p>
      ) : detail.length ? (
        <div className="tooltip-table-wrap">
          <table>
            <thead>
              <tr>
                <th>CCO Title</th>
                <th>Job #</th>
                <th>Created At</th>
                <th>Created By</th>
                <th>Timeline</th>
                <th>$ Value</th>
                <th>Reason</th>
                <th>Scope</th>
              </tr>
            </thead>
            <tbody>
              {detail.map((row, index) => {
                const title = String(titleField(row) ?? "-");
                return (
                  <tr className={Number(row["[Is Alarming]"]) ? "alarming-row" : ""} key={`${String(field(row, "head_created_at"))}-${index}`}>
                    <td>
                      <TruncatedHoverText text={title} className="tooltip-title-cell" />
                    </td>
                    <td>{String(field(row, "job_sub_job") ?? "-")}</td>
                    <td>{formatDate(field(row, "head_created_at"))}</td>
                    <td>{String(field(row, "head_created_by") ?? "-")}</td>
                    <td>{formatPercent(nullableNumber(field(row, "timeline")))}</td>
                    <td>{formatCurrency(nullableNumber(project ? row["[Value]"] : field(row, "grand_total")))}</td>
                    <td>{String(field(row, project ? "change_event_change_reason_display" : "change_reason_list") ?? "-")}</td>
                    <td>{String(field(row, project ? "change_event_scope_display" : "scope_list") ?? "-")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No change orders found for this vendor.</p>
      )}
    </aside>
  );
}
