import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { VegaVisual, useCssTheme } from "@microsoft/fabric-visuals";
import type { DataTable, InteractionEvent } from "@microsoft/fabric-visuals-core";
import { ChevronDown, CircleHelp, Download, FileUp, Search, X } from "lucide-react";
import { ColumnDefinitionsDialog } from "@/components/column-definitions-dialog";
import { PageHeader } from "@/components/page-header";
import { ScatterDetailsButton, ScatterLegend } from "@/components/scatter-plot-guide";
import { vendorAnalyticsColumns } from "@/components/vendor-analytics-columns";
import { VendorCcoTooltip, type HoveredVendor } from "@/components/vendor-cco-tooltip";
import { VendorAnalyticsTable, type VendorAnalyticsRow } from "@/components/vendor-analytics-table";
import { useSemanticModelQuery } from "@/hooks/use-semantic-model-query";
import { toDataTable, toRecordRows } from "@/lib/to-data-table";
import { decorateScatterTable, getMatchingVendorKeys, getVendorKeyFromInteraction, rankVendorRows } from "@/lib/vendor-analytics-state";
import { exportVendorNames, extractVendorNames, matchVendorCandidates } from "@/lib/vendor-import";
import { teamVendorRisk, vendorCatalog, vendorCcoDetail, vendorRiskColumnMetadata } from "@/queries/vendor-risk";

type FilterOption = Record<string, unknown>;
type Vendor = {
  vendorKey: string;
  vendorName: string;
  divisionCode: string;
  divisionLabel: string;
};

const text = (value: unknown) => (value == null ? "" : String(value));
const number = (value: unknown): number | null => (value == null || value === "" ? null : Number(value));

function analyticsTable(table: ReturnType<typeof toDataTable> | undefined, options: { focusedVendorKey?: string | null; searchVendorKeys?: Set<string> }): DataTable {
  if (!table) return { columns: [], rows: [] };
  const commitment = table.columns.findIndex((column) => column.name === "commitmentValue");
  return decorateScatterTable(
    {
      columns: [...table.columns, { name: "commitmentValueRounded", displayName: "Contract Value" }],
      rows: table.rows.map((row) => {
        const value = Number(row[commitment] ?? 0);
        return [...row, Math.max(1, Math.round(value / 1000) * 1000)];
      }),
    },
    options,
  );
}

export function TeamBuilderPage({
  companyIds,
  companyOptions,
  onCompanyChange,
  onOpenGuide,
}: {
  companyIds: string[];
  companyOptions: FilterOption[];
  onCompanyChange: (companyIds: string[]) => void;
  onOpenGuide: () => void;
}) {
  const [selectedDivisionIds, setSelectedDivisionIds] = useState<string[]>([]);
  const [selectedVendorKeys, setSelectedVendorKeys] = useState<string[]>([]);
  const [selectorSearch, setSelectorSearch] = useState("");
  const [tableSearch, setTableSearch] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState("");
  const [focusedVendorKey, setFocusedVendorKey] = useState<string | null>(null);
  const [hovered, setHovered] = useState<HoveredVendor | null>(null);
  const [showDefinitions, setShowDefinitions] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const closeTooltipTimer = useRef<number | undefined>(undefined);
  const showTooltipTimer = useRef<number | undefined>(undefined);
  const pendingVendor = useRef<string | undefined>(undefined);
  const theme = useCssTheme();
  const deferredSelectorSearch = useDeferredValue(selectorSearch);
  const deferredTableSearch = useDeferredValue(tableSearch);

  const catalog = useSemanticModelQuery(vendorCatalog(companyIds));
  const vendors = useMemo<Vendor[]>(
    () =>
      toRecordRows(catalog.data?.status === "success" ? catalog.data.table : undefined).map((row) => ({
        vendorKey: text(row["Dim_Vendor[vendor_company_key]"]),
        vendorName: text(row["Dim_Vendor[vendor_name]"]),
        divisionCode: text(row["Dim_Vendor[division_code]"]),
        divisionLabel: text(row["Dim_Vendor[division_final_long]"]) || "Not Classified",
      })),
    [catalog.data],
  );
  const vendorByKey = useMemo(() => new Map(vendors.map((vendor) => [vendor.vendorKey, vendor])), [vendors]);
  const filteredSelectorVendors = useMemo(
    () => vendors.filter((vendor) => vendor.vendorName.toLowerCase().includes(deferredSelectorSearch.toLowerCase())),
    [deferredSelectorSearch, vendors],
  );
  const groups = useMemo(() => {
    const result = new Map<string, { divisionCode: string; divisionLabel: string; vendors: Vendor[] }>();
    filteredSelectorVendors.forEach((vendor) => {
      const existing = result.get(vendor.divisionCode);
      if (existing) {
        existing.vendors.push(vendor);
      } else {
        result.set(vendor.divisionCode, {
          divisionCode: vendor.divisionCode,
          divisionLabel: vendor.divisionLabel,
          vendors: [vendor],
        });
      }
    });
    return [...result.values()].sort((left, right) => left.divisionLabel.localeCompare(right.divisionLabel));
  }, [filteredSelectorVendors]);

  const explicitSelectionActive = selectedDivisionIds.length > 0 || selectedVendorKeys.length > 0;
  const effectiveSelectedVendorKeys = useMemo(() => {
    if (!explicitSelectionActive) return [];
    const keys = new Set(selectedVendorKeys);
    vendors.forEach((vendor) => {
      if (selectedDivisionIds.includes(vendor.divisionCode)) keys.add(vendor.vendorKey);
    });
    return [...keys];
  }, [explicitSelectionActive, selectedDivisionIds, selectedVendorKeys, vendors]);

  const request = useMemo(
    () => teamVendorRisk({ companies: companyIds, vendorKeys: explicitSelectionActive ? effectiveSelectedVendorKeys : [] }),
    [companyIds, effectiveSelectedVendorKeys, explicitSelectionActive],
  );
  const analytics = useSemanticModelQuery(request);
  const detailRequest = useMemo(() => vendorCcoDetail({ companies: companyIds, divisions: [], projects: [] }, "vendor", hovered?.vendorKey), [companyIds, hovered?.vendorKey]);
  const detail = useSemanticModelQuery(detailRequest);

  const rawTable = analytics.data?.status === "success" ? analytics.data.table : undefined;
  const analyticsDataTable = useMemo(() => (rawTable ? toDataTable(rawTable, vendorRiskColumnMetadata) : undefined), [rawTable]);
  const tableRows = useMemo<VendorAnalyticsRow[]>(
    () =>
      toRecordRows(rawTable).map((row) => ({
        _id: text(row["Dim_Vendor[vendor_company_key]"]),
        vendorKey: text(row["Dim_Vendor[vendor_company_key]"]),
        vendorName: text(row["Dim_Vendor[vendor_name]"]),
        division: text(row["Dim_Vendor[division_code]"]),
        attention: text(row["Dim_Vendor[Risk Sort Label]"]).replace(/^\d-/, ""),
        commitmentValue: number(row["[Commitment Value]"]),
        contractCount: number(row["[Contract Count]"]),
        alarmingCcoCount: number(row["[Alarming CO Count]"]),
        totalCcoCount: number(row["[Total CO Count]"]),
        coValue: number(row["[CO Value]"]),
        percentIncrease: number(row["[Percent Increase]"]),
        entryTime: number(row["[Entry Time]"]),
        changeRate: number(row["[Change Rate]"]),
      })),
    [rawTable],
  );
  const rankedRows = useMemo(
    () => rankVendorRows(tableRows, { focusedVendorKey, searchQuery: deferredTableSearch }),
    [deferredTableSearch, focusedVendorKey, tableRows],
  );
  const searchMatches = useMemo(() => getMatchingVendorKeys(tableRows, deferredTableSearch), [deferredTableSearch, tableRows]);
  const chartData = useMemo(
    () => analyticsTable(analyticsDataTable, { focusedVendorKey, searchVendorKeys: searchMatches }),
    [analyticsDataTable, focusedVendorKey, searchMatches],
  );
  const detailRows = useMemo(
    () =>
      toRecordRows(detail.data?.status === "success" ? detail.data.table : undefined).sort(
        (left, right) =>
          Number(right["[Is Alarming]"]) - Number(left["[Is Alarming]"]) ||
          String(right["CCO_Fact[head_created_at]"] ?? "").localeCompare(String(left["CCO_Fact[head_created_at]"] ?? "")),
      ),
    [detail.data],
  );
  const unplottable = useMemo(
    () =>
      (explicitSelectionActive ? effectiveSelectedVendorKeys : [])
        .map((vendorKey) => vendorByKey.get(vendorKey))
        .filter((vendor): vendor is Vendor => Boolean(vendor))
        .filter(
          (vendor) =>
            !tableRows.some(
              (row) => row._id === vendor.vendorKey && Number.isFinite(row.entryTime) && Number.isFinite(row.changeRate),
            ),
        ),
    [effectiveSelectedVendorKeys, explicitSelectionActive, tableRows, vendorByKey],
  );

  const selectedDivisionChips = useMemo(
    () =>
      selectedDivisionIds
        .map((divisionCode) => groups.find((group) => group.divisionCode === divisionCode) ?? {
          divisionCode,
          divisionLabel: vendors.find((vendor) => vendor.divisionCode === divisionCode)?.divisionLabel ?? divisionCode,
          vendors: [],
        })
        .sort((left, right) => left.divisionLabel.localeCompare(right.divisionLabel)),
    [groups, selectedDivisionIds, vendors],
  );
  const selectedVendorChips = useMemo(
    () =>
      selectedVendorKeys
        .map((vendorKey) => vendorByKey.get(vendorKey))
        .filter((vendor): vendor is Vendor => Boolean(vendor))
        .sort((left, right) => left.vendorName.localeCompare(right.vendorName)),
    [selectedVendorKeys, vendorByKey],
  );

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

  const toggleVendor = (vendorKey: string) => {
    setSelectedVendorKeys((current) => (current.includes(vendorKey) ? current.filter((item) => item !== vendorKey) : [...current, vendorKey]));
  };

  const toggleDivision = (divisionCode: string) => {
    setSelectedDivisionIds((current) =>
      current.includes(divisionCode) ? current.filter((item) => item !== divisionCode) : [...current, divisionCode],
    );
  };

  const clearSelection = () => {
    setSelectedDivisionIds([]);
    setSelectedVendorKeys([]);
    setFocusedVendorKey(null);
  };

  const importFile = async (file: File) => {
    try {
      const extracted = await extractVendorNames(file);
      if (!extracted.candidates.length) throw new Error("No vendor names were found in the first column.");
      const matches = matchVendorCandidates(extracted.candidates, vendors);
      const matched = matches.flatMap((match) => (match.match ? [match.match.vendorKey] : []));
      setSelectedVendorKeys((current) => [...new Set([...current, ...matched])]);
      const unmatched = matches.filter((match) => !match.match).map((match) => match.candidate);
      setNotice(
        `${extracted.candidates.length} names processed; ${matched.length} matched; ${unmatched.length} unmatched${extracted.duplicates.length ? `; ${extracted.duplicates.length} duplicates ignored` : ""}.${unmatched.length ? ` Unmatched: ${unmatched.join(", ")}` : ""}`,
      );
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not import this file.");
    }
  };

  const explicitTeamNames = useMemo(
    () =>
      effectiveSelectedVendorKeys
        .map((vendorKey) => vendorByKey.get(vendorKey)?.vendorName)
        .filter((vendorName): vendorName is string => Boolean(vendorName))
        .sort((left, right) => left.localeCompare(right)),
    [effectiveSelectedVendorKeys, vendorByKey],
  );

  return (
    <main className="team-builder">
      <PageHeader
        label="Team Builder"
        actions={
          <button className="help-button" onClick={onOpenGuide}>
            <CircleHelp size={18} />
            User Guide
          </button>
        }
      />
      <section className="team-layout">
        <aside className="team-controls">
          <label>
            Company
            <select value={companyIds[0] ?? ""} onChange={(event) => onCompanyChange(event.target.value ? [event.target.value] : [])}>
              <option value="">All companies</option>
              {companyOptions.map((company) => (
                <option key={text(company["[Value]"])} value={text(company["[Value]"])}>
                  {text(company["[Label]"])}
                </option>
              ))}
            </select>
          </label>
          <div className="team-selector">
            <div className="selector-header">
              <label>
                <Search size={15} />
                <input value={selectorSearch} onChange={(event) => setSelectorSearch(event.target.value)} placeholder="Search all vendors" />
              </label>
            </div>
            <div className="selector-groups">
              {groups.map((group) => {
                const divisionSelected = selectedDivisionIds.includes(group.divisionCode);
                return (
                  <section key={group.divisionCode}>
                    <button type="button" className="division-toggle" onClick={() => setOpen((current) => ({ ...current, [group.divisionCode]: !current[group.divisionCode] }))}>
                      <span className="division-toggle-checkbox">
                        <input
                          type="checkbox"
                          checked={divisionSelected}
                          onChange={(event) => {
                            event.stopPropagation();
                            toggleDivision(group.divisionCode);
                          }}
                          onClick={(event) => event.stopPropagation()}
                        />
                      </span>
                      <span className="division-toggle-label" title={group.divisionLabel} aria-label={group.divisionLabel}>
                        {group.divisionLabel}
                      </span>
                      <span className="division-toggle-count">{group.vendors.length}</span>
                      <ChevronDown size={15} className={open[group.divisionCode] ? "open" : ""} />
                    </button>
                    {open[group.divisionCode]
                      ? group.vendors.map((vendor) => (
                          <label className="vendor-option" key={vendor.vendorKey}>
                            <input type="checkbox" checked={selectedVendorKeys.includes(vendor.vendorKey)} onChange={() => toggleVendor(vendor.vendorKey)} />
                            {vendor.vendorName}
                          </label>
                        ))
                      : null}
                  </section>
                );
              })}
            </div>
          </div>
          <input ref={fileInput} type="file" accept=".xlsx" hidden onChange={(event) => (event.target.files?.[0] ? importFile(event.target.files[0]) : null)} />
          <button className="import-button" onClick={() => fileInput.current?.click()}>
            <FileUp size={17} />
            Import vendor list
          </button>
          <button
            className="import-button secondary-action"
            disabled={!explicitSelectionActive}
            onClick={() => {
              void exportVendorNames(explicitTeamNames);
            }}
          >
            <Download size={17} />
            Save Team
          </button>
          {notice ? <p className="import-notice">{notice}</p> : null}
        </aside>
        <section className="team-content">
          <div className="team-summary">
            <div>
              <b>{explicitSelectionActive ? "Selected team" : "Current team context"}</b>
              <button onClick={clearSelection}>{explicitSelectionActive ? "Clear team" : "Reset focus"}</button>
            </div>
            {explicitSelectionActive ? (
              <div className="team-chips">
                {selectedDivisionChips.map((division) => (
                  <button key={division.divisionCode} onClick={() => toggleDivision(division.divisionCode)}>
                    {division.divisionLabel}
                    <X size={14} />
                  </button>
                ))}
                {selectedVendorChips.map((vendor) => (
                  <button key={vendor.vendorKey} onClick={() => toggleVendor(vendor.vendorKey)}>
                    {vendor.vendorName}
                    <X size={14} />
                  </button>
                ))}
              </div>
            ) : (
              <p>All vendors in the current company context are shown until you select a CSI division or individual vendors.</p>
            )}
          </div>
          <div className="team-chart-panel">
            <div className="panel-heading">
              <h2>Submission Time vs Change Rate</h2>
              <div className="scatter-legend-stack">
                <ScatterLegend />
                <ScatterDetailsButton context="team" />
              </div>
            </div>
            <div className="team-chart">
              <VegaVisual
                spec={request.vegaLiteSpec}
                data={chartData}
                theme={theme}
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
          </div>
          {unplottable.length > 0 ? (
            <p className="team-unplottable">
              {unplottable.length} selected vendor{unplottable.length === 1 ? " is" : "s are"} shown in the table but cannot be plotted because Entry Time or Change Rate is unavailable.
            </p>
          ) : null}
          <section className="team-table">
            <div className="table-panel-header">
              <h2>Team Data</h2>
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
            <div
              className="vendor-grid-scroll"
              onPointerMove={handleGridHover}
              onPointerLeave={scheduleTooltipClose}
              onClick={(event) => {
                const target = (event.target as HTMLElement).closest<HTMLElement>("[data-vendor-key]");
                if (!target) setFocusedVendorKey(null);
              }}
            >
              <VendorAnalyticsTable rows={rankedRows} pageSize={25} focusedVendorKey={focusedVendorKey} onFocusedVendorChange={setFocusedVendorKey} />
            </div>
          </section>
        </section>
      </section>
      {hovered ? (
        <VendorCcoTooltip hovered={hovered} detail={detailRows} loading={detail.isLoading} mode="vendor" onPointerEnter={cancelTooltipClose} onPointerLeave={scheduleTooltipClose} />
      ) : null}
      <ColumnDefinitionsDialog
        title="Team Data"
        definitions={vendorAnalyticsColumns.map(({ label, description }) => ({ label, description }))}
        open={showDefinitions}
        onClose={() => setShowDefinitions(false)}
      />
    </main>
  );
}
