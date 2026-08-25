import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { VegaVisual, useCssTheme } from "@microsoft/fabric-visuals";
import type { DataTable, InteractionEvent } from "@microsoft/fabric-visuals-core";
import { BarChart3, Check, ChevronDown, CircleHelp, MoonStar, RotateCcw, Search, ShieldAlert, SunMedium, Target, Users } from "lucide-react";
import { AuthGate } from "@/components/auth-gate.component";
import { ColumnDefinitionsDialog } from "@/components/column-definitions-dialog";
import { CompanyLogo } from "@/components/company-logo";
import { DashboardGuide } from "@/components/dashboard-guide";
import { PageHeader } from "@/components/page-header";
import { ScatterDetailsButton, ScatterLegend } from "@/components/scatter-plot-guide";
import { TeamBuilderPage } from "@/components/team-builder-page";
import { vendorAnalyticsColumns } from "@/components/vendor-analytics-columns";
import { VendorCcoTooltip, type HoveredVendor } from "@/components/vendor-cco-tooltip";
import { VendorAnalyticsTable, type VendorAnalyticsRow } from "@/components/vendor-analytics-table";
import { useDismissibleLayer } from "@/hooks/use-dismissible-layer";
import { useSemanticModelQuery } from "@/hooks/use-semantic-model-query";
import { useAppTheme } from "@/hooks/use-theme";
import { toDataTable, toRecordRows } from "@/lib/to-data-table";
import { decorateScatterTable, getMatchingVendorKeys, getVendorKeyFromInteraction, rankVendorRows } from "@/lib/vendor-analytics-state";
import { attentionSummary, dashboardSummary, filterOptions, type DashboardFilters, type DashboardMode, vendorCcoDetail, vendorRisk } from "@/queries/vendor-risk";

type Row = Record<string, unknown>;
type Page = "monitoring" | "team";
type FilterOption = Row;
type AttentionCount = { label: string; count: number; share: number };
type ProjectGroup = {
  jobNumber: string;
  title: string;
  projects: FilterOption[];
  matchesSearch: boolean;
};

const emptyFilters: DashboardFilters = { companies: [], divisions: [], projects: [] };

function withRoundedSize(table: DataTable): DataTable {
  const index = table.columns.findIndex((column) => column.name === "commitmentValue");
  return {
    columns: [...table.columns, { name: "commitmentValueRounded", displayName: "Contract Value", format: "$#,##0" }],
    rows: table.rows.map((row) => {
      const amount = Number(row[index] ?? 0);
      return [...row, amount > 0 ? Math.round(amount / 1000) * 1000 : null];
    }),
  };
}

function value(row: Row | undefined, name: string): number {
  return Number(row?.[`[${name}]`] ?? 0);
}

function nullableNumber(input: unknown): number | null {
  return input === null || input === undefined || input === "" ? null : Number(input);
}

function formatPercent(number: number | null | undefined, decimals = 0): string {
  return number == null || !Number.isFinite(number) ? "" : `${(number * 100).toFixed(decimals)}%`;
}

function formatNumber(number: number | null | undefined, decimals = 2): string {
  return number == null || !Number.isFinite(number)
    ? ""
    : new Intl.NumberFormat("en-US", { maximumFractionDigits: decimals }).format(number);
}

function attentionLabel(input: unknown): string {
  return String(input ?? "Not Classified").replace(/^\d-/, "");
}

function text(input: unknown): string {
  return input == null ? "" : String(input);
}

function optionText(option: FilterOption, key: string): string {
  return text(option[`[${key}]`]);
}

function MultiSelectFilter({
  label,
  values,
  options,
  onChange,
}: {
  label: string;
  values: string[];
  options: FilterOption[];
  onChange: (values: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const rootRef = useDismissibleLayer<HTMLDivElement>({ open, onDismiss: () => setOpen(false) });
  const matching = options.filter((option) => String(option["[Label]"]).toLowerCase().includes(search.toLowerCase()));

  return (
    <div ref={rootRef} className="filter-field">
      <span>{label}</span>
      <div className={`filter-menu${open ? " open" : ""}`}>
        <button
          type="button"
          className="filter-menu-trigger"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          {values.length ? `${values.length} selected` : "All"}
          <ChevronDown size={15} />
        </button>
        {open ? (
          <div className="filter-popover">
          <label className="filter-search">
            <Search size={15} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Find ${label.toLowerCase()}`} />
          </label>
          <div className="filter-options">
            {matching.map((option) => {
              const optionValue = String(option["[Value]"]);
              const selected = values.includes(optionValue);
              return (
                <button
                  type="button"
                  key={optionValue}
                  className={selected ? "selected" : ""}
                  onClick={() => onChange(selected ? values.filter((item) => item !== optionValue) : [...values, optionValue])}
                >
                  <span className="check-box">{selected ? <Check size={13} /> : null}</span>
                  {String(option["[Label]"])}
                </button>
              );
            })}
          </div>
          {values.length > 0 ? (
            <button type="button" className="clear-filter" onClick={() => onChange([])}>
              Clear selection
            </button>
          ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ProjectFilter({
  values,
  options,
  onChange,
}: {
  values: string[];
  options: FilterOption[];
  onChange: (values: string[]) => void;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const rootRef = useDismissibleLayer<HTMLDivElement>({ open, onDismiss: () => setOpen(false) });
  const selected = useMemo(() => new Set(values), [values]);
  const query = search.trim().toLowerCase();
  const groups = useMemo<ProjectGroup[]>(() => {
    const byJob = new Map<string, FilterOption[]>();
    options.forEach((option) => {
      const jobNumber = optionText(option, "JobNumber") || "Unassigned";
      const existing = byJob.get(jobNumber);
      if (existing) existing.push(option);
      else byJob.set(jobNumber, [option]);
    });

    return [...byJob.entries()]
      .map(([jobNumber, projects]) => {
        const sortedProjects = [...projects].sort((left, right) =>
          optionText(left, "SubJobNumber").localeCompare(optionText(right, "SubJobNumber")) ||
          optionText(left, "Label").localeCompare(optionText(right, "Label")),
        );
        const names = sortedProjects.map((project) => optionText(project, "JobName")).filter(Boolean);
        const title = names.sort((left, right) => left.length - right.length || left.localeCompare(right))[0] || optionText(sortedProjects[0], "Label") || jobNumber;
        const matchesSearch =
          !query ||
          jobNumber.toLowerCase().includes(query) ||
          title.toLowerCase().includes(query) ||
          sortedProjects.some((project) =>
            [optionText(project, "Label"), optionText(project, "SubJobNumber"), optionText(project, "JobSubJob")]
              .join(" ")
              .toLowerCase()
              .includes(query),
          );

        return { jobNumber, title, projects: sortedProjects, matchesSearch };
      })
      .filter((group) => group.matchesSearch)
      .sort((left, right) => left.jobNumber.localeCompare(right.jobNumber, undefined, { numeric: true }));
  }, [options, query]);
  const selectedLabels = useMemo(() => {
    const selectedOptions = options.filter((option) => selected.has(optionText(option, "Value")));
    return selectedOptions.slice(0, 2).map((option) => optionText(option, "Label"));
  }, [options, selected]);
  const triggerText = values.length === 0 ? "All projects" : values.length === 1 ? selectedLabels[0] || "1 project selected" : `${values.length} projects selected`;

  const toggleProject = (projectId: string) => {
    onChange(selected.has(projectId) ? values.filter((item) => item !== projectId) : [...values, projectId]);
  };

  const toggleGroup = (group: ProjectGroup) => {
    const groupIds = group.projects.map((project) => optionText(project, "Value")).filter(Boolean);
    const everySelected = groupIds.every((projectId) => selected.has(projectId));
    onChange(everySelected ? values.filter((item) => !groupIds.includes(item)) : [...new Set([...values, ...groupIds])]);
  };

  return (
    <div ref={rootRef} className="filter-field project-filter">
      <span>Project</span>
      <div className={`project-picker${open ? " open" : ""}`}>
        <button type="button" className="project-picker-trigger" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
          <span>{triggerText}</span>
          <ChevronDown size={15} />
        </button>
        {open ? (
          <div className="project-options">
            <label className="filter-search">
              <Search size={15} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search job, subjob, or project" />
            </label>
            <div className="project-groups">
              {groups.map((group) => {
                const groupIds = group.projects.map((project) => optionText(project, "Value")).filter(Boolean);
                const selectedCount = groupIds.filter((projectId) => selected.has(projectId)).length;
                const matchingProjects = query
                  ? group.projects.filter((project) =>
                      [optionText(project, "Label"), optionText(project, "SubJobNumber"), optionText(project, "JobSubJob"), group.jobNumber, group.title]
                        .join(" ")
                        .toLowerCase()
                        .includes(query),
                    )
                  : group.projects;
                const groupOpen = query ? matchingProjects.length > 0 : Boolean(openGroups[group.jobNumber]);
                return (
                  <section key={group.jobNumber} className="project-group">
                    <div className="project-group-row">
                      <label className="project-group-check">
                        <input
                          type="checkbox"
                          aria-label={`Select all subjobs for ${group.title}`}
                          checked={selectedCount === groupIds.length && groupIds.length > 0}
                          ref={(input) => {
                            if (input) input.indeterminate = selectedCount > 0 && selectedCount < groupIds.length;
                          }}
                          onChange={() => toggleGroup(group)}
                        />
                      </label>
                      <button
                        type="button"
                        className="project-group-toggle"
                        onClick={() => setOpenGroups((current) => ({ ...current, [group.jobNumber]: !groupOpen }))}
                      >
                        <span>
                          <b>{group.title}</b>
                          <small>{group.jobNumber}</small>
                        </span>
                        <span className="project-group-count">{selectedCount ? `${selectedCount}/` : ""}{group.projects.length}</span>
                        <ChevronDown size={15} className={groupOpen ? "open" : ""} />
                      </button>
                    </div>
                    {groupOpen ? (
                      <div className="project-subjobs">
                        {matchingProjects.map((project) => {
                          const projectId = optionText(project, "Value");
                          const checked = selected.has(projectId);
                          const subJob = optionText(project, "SubJobNumber") || optionText(project, "JobSubJob") || projectId;
                          return (
                            <label key={projectId} className="project-subjob-option">
                              <input type="checkbox" checked={checked} onChange={() => toggleProject(projectId)} />
                              <span>
                                <b>{subJob}</b>
                                {optionText(project, "Label")}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : null}
                  </section>
                );
              })}
            </div>
            {groups.length === 0 ? <p>No matching projects</p> : null}
            {values.length > 0 ? (
              <button type="button" className="clear-filter" onClick={() => onChange([])}>
                Clear project selection
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AttentionLegend({ includeUnclassified = true, counts }: { includeUnclassified?: boolean; counts?: AttentionCount[] }) {
  const levels = ["Low", "Medium", "High"];

  return (
    <span className="attention-legend">
      {levels.map((label) => {
        const item = counts?.find((count) => count.label === label);
        return (
          <span key={label}>
            <i className={label.toLowerCase()} />
            {counts ? `${label} - ${formatNumber(item?.count ?? 0, 0)} (${formatPercent(item?.share ?? 0)})` : label}
          </span>
        );
      })}
      {includeUnclassified ? (
        <span>
          <i className="unclassified" />
          Not Classified
        </span>
      ) : null}
    </span>
  );
}

function MetricCard({ label, number, icon }: { label: string; number: string; icon: ReactNode }) {
  return (
    <article className="metric-card">
      <div>
        <strong>{number}</strong>
        <span>{label}</span>
      </div>
      {icon}
    </article>
  );
}

function Dashboard({
  companyIds,
  optionRows,
  onCompanyChange,
  onOpenGuide,
}: {
  companyIds: string[];
  optionRows: FilterOption[];
  onCompanyChange: (companyIds: string[]) => void;
  onOpenGuide: () => void;
}) {
  const [mode, setMode] = useState<DashboardMode>("project");
  const [divisionIds, setDivisionIds] = useState<string[]>([]);
  const [projectIds, setProjectIds] = useState<string[]>([]);
  const [tableSearch, setTableSearch] = useState("");
  const [focusedVendorKey, setFocusedVendorKey] = useState<string | null>(null);
  const [hovered, setHovered] = useState<HoveredVendor | null>(null);
  const [showDefinitions, setShowDefinitions] = useState(false);
  const closeTooltipTimer = useRef<number | undefined>(undefined);
  const showTooltipTimer = useRef<number | undefined>(undefined);
  const pendingVendor = useRef<string | undefined>(undefined);
  const theme = useCssTheme();
  const deferredTableSearch = useDeferredValue(tableSearch);

  const filters = useMemo<DashboardFilters>(
    () => ({
      companies: companyIds,
      divisions: divisionIds,
      projects: projectIds,
    }),
    [companyIds, divisionIds, projectIds],
  );

  const vendorRequest = useMemo(() => vendorRisk(filters, mode), [filters, mode]);
  const summaryRequest = useMemo(() => dashboardSummary(filters), [filters]);
  const attentionRequest = useMemo(() => attentionSummary(filters), [filters]);
  const detailRequest = useMemo(() => vendorCcoDetail(filters, mode, hovered?.vendorKey), [filters, hovered?.vendorKey, mode]);

  const vendors = useSemanticModelQuery(vendorRequest);
  const summary = useSemanticModelQuery(summaryRequest);
  const attention = useSemanticModelQuery(attentionRequest);
  const detail = useSemanticModelQuery(detailRequest);

  const summaryRow = toRecordRows(summary.data?.status === "success" ? summary.data.table : undefined)[0];
  const vendorTable = vendors.data?.status === "success" ? toDataTable(vendors.data.table, vendorRequest.columnMetadata) : undefined;
  const attentionTable = attention.data?.status === "success" ? toDataTable(attention.data.table, attentionRequest.columnMetadata) : undefined;
  const vendorRows = useMemo<VendorAnalyticsRow[]>(
    () =>
      toRecordRows(vendors.data?.status === "success" ? vendors.data.table : undefined).map((row) => ({
        _id: String(row["Dim_Vendor[vendor_company_key]"]),
        vendorKey: String(row["Dim_Vendor[vendor_company_key]"]),
        vendorName: String(row["Dim_Vendor[vendor_name]"] ?? "-"),
        division: String(row["Dim_Vendor[division_code]"] ?? "-"),
        attention: attentionLabel(row["Dim_Vendor[Risk Sort Label]"]),
        commitmentValue: nullableNumber(row["[Commitment Value]"]),
        contractCount: nullableNumber(row["[Contract Count]"]),
        alarmingCcoCount: nullableNumber(row["[Alarming CO Count]"]),
        totalCcoCount: nullableNumber(row["[Total CO Count]"]),
        coValue: nullableNumber(row["[CO Value]"]),
        percentIncrease: nullableNumber(row["[Percent Increase]"]),
        entryTime: nullableNumber(row["[Entry Time]"]),
        changeRate: nullableNumber(row["[Change Rate]"]),
      })),
    [vendors.data],
  );
  const rankedRows = useMemo(
    () => rankVendorRows(vendorRows, { focusedVendorKey, searchQuery: deferredTableSearch }),
    [deferredTableSearch, focusedVendorKey, vendorRows],
  );
  const searchMatches = useMemo(() => getMatchingVendorKeys(vendorRows, deferredTableSearch), [deferredTableSearch, vendorRows]);
  const scatterTable = useMemo(() => {
    if (!vendorTable) return undefined;
    return decorateScatterTable(withRoundedSize(vendorTable), { focusedVendorKey, searchVendorKeys: searchMatches });
  }, [focusedVendorKey, searchMatches, vendorTable]);
  const attentionCounts = useMemo<AttentionCount[]>(() => {
    const rows = toRecordRows(attention.data?.status === "success" ? attention.data.table : undefined);
    const total = rows.reduce((sum, row) => sum + Number(row["[Vendor Count]"] ?? 0), 0);
    return ["Low", "Medium", "High"].map((label) => {
      const row = rows.find((item) => attentionLabel(item["Dim_Vendor[Risk Sort Label]"]) === label);
      const count = Number(row?.["[Vendor Count]"] ?? 0);
      return { label, count, share: total ? count / total : 0 };
    });
  }, [attention.data]);
  const detailRows = useMemo(
    () =>
      toRecordRows(detail.data?.status === "success" ? detail.data.table : undefined).sort(
        (left, right) =>
          Number(right["[Is Alarming]"]) - Number(left["[Is Alarming]"]) ||
          String(
            right[mode === "project" ? "CCO_line_item_project_fact[head_created_at]" : "CCO_Fact[head_created_at]"] ?? "",
          ).localeCompare(
            String(left[mode === "project" ? "CCO_line_item_project_fact[head_created_at]" : "CCO_Fact[head_created_at]"] ?? ""),
          ),
      ),
    [detail.data, mode],
  );

  const loading = vendors.isLoading || summary.isLoading || attention.isLoading;
  const tooltipMode: DashboardMode = mode === "project" && filters.projects.length > 0 ? "project" : "vendor";
  const divisionOptions = optionRows.filter((row) => row["[Type]"] === "division").sort((left, right) => String(left["[Value]"]).localeCompare(String(right["[Value]"])));
  const projectOptions = optionRows.filter((row) => row["[Type]"] === "project");
  const selectedProjectLabels = projectOptions.filter((option) => projectIds.includes(String(option["[Value]"]))).map((option) => String(option["[Label]"]));
  const selectedProjectSubtitle = projectIds.length === 1 ? selectedProjectLabels[0] : projectIds.length > 1 ? `${projectIds.length} selected projects` : "";

  const cancelTooltipClose = () => {
    if (closeTooltipTimer.current) window.clearTimeout(closeTooltipTimer.current);
  };
  const cancelTooltipShow = () => {
    if (showTooltipTimer.current) window.clearTimeout(showTooltipTimer.current);
    pendingVendor.current = undefined;
  };
  const scheduleTooltipClose = () => {
    cancelTooltipShow();
    cancelTooltipClose();
    closeTooltipTimer.current = window.setTimeout(() => setHovered(null), 180);
  };

  useEffect(
    () => () => {
      cancelTooltipClose();
      cancelTooltipShow();
    },
    [],
  );

  const handleGridHover = (event: React.PointerEvent<HTMLDivElement>) => {
    cancelTooltipClose();
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-vendor-key]");
    if (!target?.dataset.vendorKey) {
      scheduleTooltipClose();
      return;
    }
    if (hovered?.vendorKey === target.dataset.vendorKey || pendingVendor.current === target.dataset.vendorKey) return;
    cancelTooltipShow();
    setHovered(null);
    const triggerRect = target.getBoundingClientRect();
    const next = {
      vendorKey: target.dataset.vendorKey,
      vendorName: target.dataset.vendorName ?? "Vendor",
      triggerRect: {
        top: triggerRect.top,
        right: triggerRect.right,
        bottom: triggerRect.bottom,
        left: triggerRect.left,
        width: triggerRect.width,
        height: triggerRect.height,
      },
    };
    pendingVendor.current = next.vendorKey;
    showTooltipTimer.current = window.setTimeout(() => {
      pendingVendor.current = undefined;
      setHovered(next);
    }, 500);
  };

  return (
    <main className="dashboard-shell">
      <PageHeader
        label="Vendor Monitoring"
        actions={
          <>
            <button className="help-button" onClick={onOpenGuide}>
              <CircleHelp size={18} />
              User Guide
            </button>
            <button
              className="reset-button"
              onClick={() => {
                onCompanyChange([]);
                setDivisionIds([]);
                setProjectIds([]);
                setTableSearch("");
                setFocusedVendorKey(null);
              }}
            >
              <RotateCcw size={16} />
              Reset filters
            </button>
          </>
        }
      />
      <section className="toolbar">
        <div className="view-tabs">
          <button className={mode === "project" ? "active" : ""} onClick={() => setMode("project")}>
            Project View
          </button>
          <button className={mode === "vendor" ? "active" : ""} onClick={() => setMode("vendor")}>
            Vendor View
          </button>
        </div>
        <div className="filters">
          <MultiSelectFilter label="Company" values={companyIds} options={optionRows.filter((row) => row["[Type]"] === "company")} onChange={onCompanyChange} />
          <MultiSelectFilter label="CSI Division" values={divisionIds} options={divisionOptions} onChange={setDivisionIds} />
          <ProjectFilter values={projectIds} options={projectOptions} onChange={setProjectIds} />
        </div>
      </section>
      <section className="content-grid">
        <article className="chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Submission Time vs Change Rate</h2>
              {selectedProjectSubtitle ? <p className="chart-subtitle">{selectedProjectSubtitle}</p> : null}
            </div>
            <div className="scatter-legend-stack">
              <ScatterLegend />
              <ScatterDetailsButton context="monitoring" />
            </div>
          </div>
          {scatterTable ? (
            <div className="scatter-wrap">
              <VegaVisual
                spec={vendorRequest.vegaLiteSpec}
                data={scatterTable}
                theme={theme}
                capabilities={{ disableNiceAxisBounds: true }}
                onInteraction={(events: InteractionEvent[]) => {
                  const lastEvent = events.at(-1);
                  if (!lastEvent) return;
                  if (lastEvent.action === "clear") {
                    setFocusedVendorKey(null);
                    return;
                  }
                  const nextVendorKey = getVendorKeyFromInteraction(events);
                  setFocusedVendorKey((current) => (current === nextVendorKey ? null : nextVendorKey));
                }}
              />
            </div>
          ) : (
            <p className="state-message">{loading ? "Loading vendor analysis..." : "No vendors matched the current filters."}</p>
          )}
        </article>
        <aside className="summary-panel">
          <div className="metric-grid">
            <MetricCard label="Plotted Vendors" number={formatNumber(value(summaryRow, "Plotted Vendors"), 0)} icon={<Users />} />
            <MetricCard label="High Attention" number={formatNumber(value(summaryRow, "High Attention"), 0)} icon={<ShieldAlert />} />
            <MetricCard label="Avg Entry Time" number={formatPercent(value(summaryRow, "Average Entry Time"))} icon={<BarChart3 />} />
            <MetricCard label="Avg Change Rate" number={formatPercent(value(summaryRow, "Average Change Rate"))} icon={<Target />} />
          </div>
          <article className="donut-panel">
            <div className="panel-heading">
              <h2>Monitoring Summary</h2>
              <AttentionLegend includeUnclassified={false} counts={attentionCounts} />
            </div>
            {attentionTable ? (
              <div className="donut-wrap">
                <VegaVisual spec={attentionRequest.vegaLiteSpec} data={attentionTable} theme={theme} />
              </div>
            ) : (
              <p className="state-message">Loading summary...</p>
            )}
          </article>
        </aside>
      </section>
      <section className="table-panel">
        <div className="table-panel-header">
          <h2>{mode === "vendor" ? "Vendor Data: Historical" : "Vendor Data"}</h2>
          <div className="table-panel-actions">
            <button type="button" className="help-button secondary-action" onClick={() => setShowDefinitions(true)}>
              <CircleHelp size={16} />
              Definitions
            </button>
            <label className="table-search">
              <Search size={16} />
              <input value={tableSearch} onChange={(event) => setTableSearch(event.target.value)} placeholder="Search vendors in table" />
            </label>
          </div>
        </div>
        {rankedRows.length ? (
          <div
            className="data-grid-shell"
            onPointerMove={handleGridHover}
            onPointerLeave={scheduleTooltipClose}
            onClick={(event) => {
              const target = (event.target as HTMLElement).closest<HTMLElement>("[data-vendor-key]");
              if (!target) setFocusedVendorKey(null);
            }}
          >
            <VendorAnalyticsTable rows={rankedRows} pageSize={25} focusedVendorKey={focusedVendorKey} onFocusedVendorChange={setFocusedVendorKey} />
          </div>
        ) : (
          <p className="state-message">{vendors.error?.message ?? "Loading vendor data..."}</p>
        )}
      </section>
      {hovered ? (
        <VendorCcoTooltip
          hovered={hovered}
          detail={detailRows}
          loading={detail.isLoading}
          mode={tooltipMode}
          onPointerEnter={cancelTooltipClose}
          onPointerLeave={scheduleTooltipClose}
        />
      ) : null}
      <ColumnDefinitionsDialog
        title={mode === "vendor" ? "Vendor Data: Historical" : "Vendor Data"}
        definitions={vendorAnalyticsColumns.map(({ label, description }) => ({ label, description }))}
        open={showDefinitions}
        onClose={() => setShowDefinitions(false)}
      />
    </main>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>("monitoring");
  const [companyIds, setCompanyIds] = useState<string[]>([]);
  const [showGuide, setShowGuide] = useState(false);
  const optionRequest = filterOptions();
  const options = useSemanticModelQuery(optionRequest);
  const refreshDateResult = useSemanticModelQuery(dashboardSummary(emptyFilters));
  const { isDark, toggleTheme } = useAppTheme();

  const optionRows = toRecordRows(options.data?.status === "success" ? options.data.table : undefined);
  const companyOptions = optionRows.filter((row) => row["[Type]"] === "company");
  const refreshDateRow = toRecordRows(refreshDateResult.data?.status === "success" ? refreshDateResult.data.table : undefined)[0];
  const selectedCompanyLabels = useMemo(() => {
    const allKnownSelected = companyOptions.length > 0 && companyIds.length === companyOptions.length;
    if (companyIds.length === 0 || allKnownSelected) return ["Alberici", "Flintco"];
    return companyIds
      .map((companyId) => text(companyOptions.find((option) => String(option["[Value]"]) === companyId)?.["[Label]"]))
      .filter(Boolean);
  }, [companyIds, companyOptions]);

  return (
    <AuthGate>
      <div className="app-frame">
        <aside className="side-nav">
          <div className="side-brand">
            <CompanyLogo companyLabels={selectedCompanyLabels.length ? selectedCompanyLabels : ["Alberici", "Flintco"]} className="side-brand-logo" />
            <div className="side-brand-copy">
              <b>Vendor Analytics</b>
              <p>{refreshDateRow?.["[Refresh Date]"] ? String(refreshDateRow["[Refresh Date]"]) : "Loading data date..."}</p>
            </div>
          </div>
          <button className={page === "monitoring" ? "active" : ""} onClick={() => setPage("monitoring")}>
            <BarChart3 size={18} />
            Vendor Monitoring
          </button>
          <button className={page === "team" ? "active alternative" : "alternative"} onClick={() => setPage("team")}>
            <Users size={18} />
            Team Builder
          </button>
          <button className="theme-toggle" onClick={toggleTheme}>
            {isDark ? <SunMedium size={18} /> : <MoonStar size={18} />}
            {isDark ? "Light mode" : "Dark mode"}
          </button>
        </aside>
        <div className="page-frame">
          {showGuide ? <DashboardGuide onClose={() => setShowGuide(false)} /> : null}
          <div className={page === "monitoring" ? "page-view active" : "page-view"}>
            <Dashboard companyIds={companyIds} optionRows={optionRows} onCompanyChange={setCompanyIds} onOpenGuide={() => setShowGuide(true)} />
          </div>
          <div className={page === "team" ? "page-view active" : "page-view"}>
            <TeamBuilderPage
              companyIds={companyIds}
              companyOptions={companyOptions}
              onCompanyChange={setCompanyIds}
              onOpenGuide={() => setShowGuide(true)}
            />
          </div>
        </div>
      </div>
    </AuthGate>
  );
}
