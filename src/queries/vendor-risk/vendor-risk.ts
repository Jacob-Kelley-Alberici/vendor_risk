import type { VisualizationSpec } from "@microsoft/fabric-visuals";
import type { ColumnMetadataMap } from "@/lib/to-data-table";
import attentionQuery from "./attention-summary.dax?raw";
import filterOptionsQuery from "./filter-options.dax?raw";
import summaryQuery from "./dashboard-summary.dax?raw";
import vendorQuery from "./vendor-risk.dax?raw";
import ccoDetailQuery from "./vendor-cco-detail.dax?raw";
import projectCcoDetailQuery from "./project-cco-detail.dax?raw";
import scatterSpec from "./scatter.json";
import donutSpec from "./attention-donut.json";
import vendorCatalogQuery from "./vendor-catalog.dax?raw";
import teamVendorQuery from "./team-vendor-risk.dax?raw";

export type DashboardMode = "project" | "vendor";
export interface DashboardFilters { companies: string[]; divisions: string[]; projects: string[]; }
const typedScatterSpec = scatterSpec as VisualizationSpec;
const typedDonutSpec = donutSpec as VisualizationSpec;

const allValues = (column: string) => `ALL(${column})`;
function literalList(values: string[], column: string, numeric = false): string {
  if (values.length === 0) return allValues(column);
  return `{${values.map((value) => numeric ? value : `"${value.replaceAll('"', '""')}"`).join(", ")}}`;
}
function applyFilters(query: string, filters: DashboardFilters, mode: DashboardMode, vendorKeys: string[] = []): string {
  const effectiveMode = mode === "project" && filters.projects.length === 0 ? "vendor" : mode;
  const measures = effectiveMode === "project"
    ? ["[Selected Vendor Project Commitment Value]", "SUM('Vendor_Project_Summary'[unique_commitments])", "[Filtered CCO Count]", "CALCULATE([Filtered CCO Count], REMOVEFILTERS('Dim_Scope'), REMOVEFILTERS('Dim_change_reason'))", "[Filtered CCO Line Amount Project]", "[Filtered Project Contract Increase %]"]
    : ["[Selected Vendor Commitment Value]", "[Unique Commitments]", "[CCO Count]", "CALCULATE([CCO Count], REMOVEFILTERS('Dim_Scope'), REMOVEFILTERS('Dim_change_reason'))", "[Filtered CCO Line Amount]", "[Filtered Contract Increase %]"];
  return query
    .replaceAll("__COMPANY_FILTER__", literalList(filters.companies, "'Dim_Company'[head_company_id]", true))
    .replaceAll("__DIVISION_FILTER__", literalList(filters.divisions, "'Dim_Vendor'[division_code]"))
    .replaceAll("__PROJECT_FILTER__", literalList(filters.projects, "'Dim_Project'[head_project_id]", true))
    .replaceAll("__VENDOR_FILTER__", literalList(vendorKeys, "'Dim_Vendor'[vendor_company_key]"))
    .replaceAll("__COMMITMENT_VALUE__", measures[0]).replaceAll("__CONTRACT_COUNT__", measures[1])
    .replaceAll("__CCO_COUNT__", measures[2]).replaceAll("__TOTAL_CCO_COUNT__", measures[3])
    .replaceAll("__CO_VALUE__", measures[4]).replaceAll("__PERCENT_INCREASE__", measures[5]);
}

function cloneScatterSpec(): VisualizationSpec {
  return structuredClone(typedScatterSpec);
}

function scatterWithPercentAxisDomain(domain: [number, number]): VisualizationSpec {
  const spec = cloneScatterSpec() as VisualizationSpec & {
    encoding?: {
      x?: { axis?: Record<string, unknown>; scale?: Record<string, unknown> };
      y?: { axis?: Record<string, unknown>; scale?: Record<string, unknown> };
      opacity?: Record<string, unknown>;
      strokeWidth?: Record<string, unknown>;
    };
  };

  if (spec.encoding?.x) {
    spec.encoding.x.axis = { ...(spec.encoding.x.axis ?? {}), values: [0, 0.2, 0.4, 0.6, 0.8, 1] };
    spec.encoding.x.scale = { ...(spec.encoding.x.scale ?? {}), domain, nice: false };
  }

  if (spec.encoding?.y) {
    spec.encoding.y.axis = { ...(spec.encoding.y.axis ?? {}), values: [0, 0.2, 0.4, 0.6, 0.8, 1] };
    spec.encoding.y.scale = { ...(spec.encoding.y.scale ?? {}), domain, nice: false };
  }

  spec.encoding = {
    ...(spec.encoding ?? {}),
    opacity: { field: "rowOpacity", type: "quantitative", legend: null },
    strokeWidth: { field: "rowStrokeWidth", type: "quantitative", legend: null },
  };

  return spec;
}
export const vendorRiskColumnMetadata: ColumnMetadataMap = {
  "Dim_Vendor[vendor_company_key]": { name: "vendorKey", displayName: "Vendor Key" }, "Dim_Vendor[vendor_name]": { name: "vendorName", displayName: "Name" },
  "Dim_Vendor[division_code]": { name: "division", displayName: "Division" }, "Dim_Vendor[Risk Sort Label]": { name: "attention", displayName: "Attention" },
  "[Commitment Value]": { name: "commitmentValue", displayName: "Contract Value", format: "$#,##0;($#,##0);-" }, "[Contract Count]": { name: "contractCount", displayName: "# Contracts", format: "0" },
  "[Alarming CO Count]": { name: "alarmingCcoCount", displayName: "Alarming COs", format: "0" }, "[Total CO Count]": { name: "totalCcoCount", displayName: "Total COs", format: "0" }, "[CO Value]": { name: "coValue", displayName: "CO Value", format: "$#,##0;($#,##0);-" },
  "[Percent Increase]": { name: "percentIncrease", displayName: "% Increase", format: "0.0%;-0.0%;-" }, "[Entry Time]": { name: "entryTime", displayName: "Avg Entry Time", format: "0%" },
  "[Change Rate]": { name: "changeRate", displayName: "Change Rate", format: "0%" }, "[Passes Sample]": { name: "passesSample", displayName: "Passes Sample" },
};
export function vendorRisk(filters: DashboardFilters, mode: DashboardMode) {
  return {
    connection: "VendorRisk",
    query: applyFilters(vendorQuery, filters, mode),
    columnMetadata: vendorRiskColumnMetadata,
    vegaLiteSpec: scatterWithPercentAxisDomain([-0.1, 1.1]),
  };
}
export function teamVendorRisk(params: { companies: string[]; vendorKeys: string[] }) {
  const filters: DashboardFilters = { companies: params.companies, divisions: [], projects: [] };
  return {
    connection: "VendorRisk",
    query: applyFilters(teamVendorQuery, filters, "vendor", params.vendorKeys),
    columnMetadata: vendorRiskColumnMetadata,
    vegaLiteSpec: scatterWithPercentAxisDomain([-0.2, 1.2]),
  };
}
export function vendorCatalog(companyIds: string[]) { return { connection: "VendorRisk", query: vendorCatalogQuery.replaceAll("__COMPANY_FILTER__", literalList(companyIds, "'Dim_Vendor'[head_company_id]", true)), columnMetadata: {} }; }
export function dashboardSummary(filters: DashboardFilters) { return { connection: "VendorRisk", query: applyFilters(summaryQuery, filters, "vendor"), columnMetadata: {} }; }
export const attentionSummaryColumnMetadata: ColumnMetadataMap = {
  "Dim_Vendor[Risk Sort Label]": { name: "attention", displayName: "Attention" },
  "[Vendor Count]": { name: "vendorCount", displayName: "Vendors", format: "0" },
};
export function attentionSummary(filters: DashboardFilters) { return { connection: "VendorRisk", query: applyFilters(attentionQuery, filters, "vendor"), columnMetadata: attentionSummaryColumnMetadata, vegaLiteSpec: typedDonutSpec }; }
export function vendorCcoDetail(filters: DashboardFilters, mode: DashboardMode, vendorKey: string | undefined) {
  const useProjectDetail = mode === "project" && filters.projects.length > 0;
  const projectValues = filters.projects.length ? literalList(filters.projects, "'CCO_line_item_project_fact'[head_project_id]", true) : allValues("'CCO_line_item_project_fact'[head_project_id]");
  const vendorLiteral = vendorKey ? `"${vendorKey.replaceAll('"', '""')}"` : "";
  return {
    connection: "VendorRisk",
    query: vendorKey ? (useProjectDetail ? projectCcoDetailQuery.replaceAll("__VENDOR_KEY__", vendorLiteral).replaceAll("__PROJECT_FILTER__", projectValues) : ccoDetailQuery.replaceAll("__VENDOR_KEY__", vendorLiteral)) : "",
    columnMetadata: {},
  };
}
export function filterOptions() { return { connection: "VendorRisk", query: filterOptionsQuery, columnMetadata: {} }; }
