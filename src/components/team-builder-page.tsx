import { useEffect, useMemo, useRef, useState } from "react";
import { VegaVisual, useCssTheme } from "@microsoft/fabric-visuals";
import type { DataTable } from "@microsoft/fabric-visuals-core";
import { ChevronDown, FileUp, Search, X } from "lucide-react";
import { VendorCcoTooltip, type HoveredVendor } from "@/components/vendor-cco-tooltip";
import { VendorAnalyticsTable, type VendorAnalyticsRow } from "@/components/vendor-analytics-table";
import { useSemanticModelQuery } from "@/hooks/use-semantic-model-query";
import { extractVendorNames, matchVendorCandidates } from "@/lib/vendor-import";
import { filterOptions, teamVendorRisk, vendorCatalog, vendorCcoDetail, vendorRiskColumnMetadata } from "@/queries/vendor-risk";

type Row = Record<string, unknown>;
type Vendor = { vendorKey: string; vendorName: string; division: string };

const rowsOf = (table: { columns: Array<{ name: string }>; rows: unknown[][] } | undefined): Row[] => table ? table.rows.map((row) => Object.fromEntries(table.columns.map((column, index) => [column.name, row[index]]))) : [];
const text = (value: unknown) => value == null ? "" : String(value);
const number = (value: unknown): number | null => value == null || value === "" ? null : Number(value);

function analyticsTable(table: { columns: Array<{ name: string }>; rows: unknown[][] } | undefined): DataTable {
  if (!table) return { columns: [], rows: [] };
  const columns = table.columns.map((column) => vendorRiskColumnMetadata[column.name] ?? { name: column.name, displayName: column.name });
  const commitment = columns.findIndex((column) => column.name === "commitmentValue");
  return { columns: [...columns, { name: "commitmentValueRounded", displayName: "Contract Value" }], rows: table.rows.map((row) => { const value = Number(row[commitment] ?? 0); return [...row, Math.max(1, Math.round(value / 1000) * 1000)]; }) };
}

export function TeamBuilderPage() {
  const [companyIds, setCompanyIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<Vendor[]>([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState("");
  const [hovered, setHovered] = useState<HoveredVendor | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const closeTooltipTimer = useRef<number | undefined>(undefined);
  const showTooltipTimer = useRef<number | undefined>(undefined);
  const pendingVendor = useRef<string | undefined>(undefined);
  const options = useSemanticModelQuery(filterOptions());
  const catalog = useSemanticModelQuery(vendorCatalog(companyIds));
  const request = useMemo(() => teamVendorRisk(selected.map((vendor) => vendor.vendorKey)), [selected]);
  const analytics = useSemanticModelQuery(request);
  const detailRequest = useMemo(() => vendorCcoDetail({ companies: [], divisions: [], projects: [] }, "vendor", hovered?.vendorKey), [hovered?.vendorKey]);
  const detail = useSemanticModelQuery(detailRequest);
  const theme = useCssTheme();
  const companies = rowsOf(options.data?.status === "success" ? options.data.table : undefined).filter((row) => row["[Type]"] === "company");
  const vendors = useMemo<Vendor[]>(() => rowsOf(catalog.data?.status === "success" ? catalog.data.table : undefined).map((row) => ({ vendorKey: text(row["Dim_Vendor[vendor_company_key]"]), vendorName: text(row["Dim_Vendor[vendor_name]"]), division: text(row["Dim_Vendor[division_final_long]"]) || "Not Classified" })), [catalog.data]);
  const groups = useMemo(() => vendors.filter((vendor) => vendor.vendorName.toLowerCase().includes(search.toLowerCase())).reduce<Record<string, Vendor[]>>((result, vendor) => ({ ...result, [vendor.division]: [...(result[vendor.division] ?? []), vendor] }), {}), [vendors, search]);
  const add = (vendor: Vendor) => setSelected((current) => current.some((item) => item.vendorKey === vendor.vendorKey) ? current : [...current, vendor]);
  const remove = (key: string) => setSelected((current) => current.filter((vendor) => vendor.vendorKey !== key));
  const rawTable = analytics.data?.status === "success" ? analytics.data.table : undefined;
  const chartData = useMemo(() => analyticsTable(rawTable), [rawTable]);
  const tableRows = useMemo<VendorAnalyticsRow[]>(() => rowsOf(rawTable).map((row) => ({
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
  })), [rawTable]);
  const detailRows = useMemo(() => rowsOf(detail.data?.status === "success" ? detail.data.table : undefined as never).sort((left, right) => Number(right["[Is Alarming]"]) - Number(left["[Is Alarming]"]) || String(right["CCO_Fact[head_created_at]"] ?? "").localeCompare(String(left["CCO_Fact[head_created_at]"] ?? ""))), [detail.data]);
  const unplottable = selected.filter((vendor) => !tableRows.some((row) => row._id === vendor.vendorKey && Number.isFinite(row.entryTime) && Number.isFinite(row.changeRate)));
  const cancelTooltipClose = () => { if (closeTooltipTimer.current) window.clearTimeout(closeTooltipTimer.current); };
  const cancelTooltipShow = () => { if (showTooltipTimer.current) window.clearTimeout(showTooltipTimer.current); pendingVendor.current = undefined; };
  const scheduleTooltipClose = () => { cancelTooltipShow(); cancelTooltipClose(); closeTooltipTimer.current = window.setTimeout(() => setHovered(null), 180); };
  useEffect(() => () => { cancelTooltipClose(); cancelTooltipShow(); }, []);
  const handleGridHover = (event: React.PointerEvent<HTMLDivElement>) => { cancelTooltipClose(); const target = (event.target as HTMLElement).closest<HTMLElement>("[data-vendor-key]"); if (!target?.dataset.vendorKey || hovered?.vendorKey === target.dataset.vendorKey || pendingVendor.current === target.dataset.vendorKey) return; cancelTooltipShow(); setHovered(null); const next = { vendorKey: target.dataset.vendorKey, vendorName: target.dataset.vendorName ?? "Vendor", x: event.clientX, y: event.clientY }; pendingVendor.current = next.vendorKey; showTooltipTimer.current = window.setTimeout(() => { pendingVendor.current = undefined; setHovered(next); }, 1000); };
  const importFile = async (file: File) => {
    try {
      const extracted = await extractVendorNames(file);
      if (!extracted.candidates.length) throw new Error("No vendor names were found in the first column.");
      const matches = matchVendorCandidates(extracted.candidates, vendors);
      const matched = matches.flatMap((match) => match.match ? [match.match] : []);
      matched.forEach(add);
      const unmatched = matches.filter((match) => !match.match).map((match) => match.candidate);
      setNotice(`${extracted.candidates.length} names processed; ${matched.length} matched; ${unmatched.length} unmatched${extracted.duplicates.length ? `; ${extracted.duplicates.length} duplicates ignored` : ""}.${unmatched.length ? ` Unmatched: ${unmatched.join(", ")}` : ""}`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not import this file.");
    }
  };

  return <main className="team-builder"><header><p>TEAM BUILDER</p><h1>Current Project Team</h1></header><section className="team-layout"><aside className="team-controls"><label>Company<select value={companyIds[0] ?? ""} onChange={(event) => setCompanyIds(event.target.value ? [event.target.value] : [])}><option value="">All companies</option>{companies.map((company) => <option key={text(company["[Value]"])} value={text(company["[Value]"])}>{text(company["[Label]"])}</option>)}</select></label><div className="team-selector"><div className="selector-header"><label><Search size={15}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search all vendors" /></label></div><div className="selector-groups">{Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)).map(([division, group]) => <section key={division}><button className="division-toggle" onClick={() => setOpen((current) => ({ ...current, [division]: !current[division] }))}><ChevronDown size={15} className={open[division] ? "open" : ""}/>{division}<span>{group.length}</span></button>{open[division] && group.map((vendor) => <label className="vendor-option" key={vendor.vendorKey}><input type="checkbox" checked={selected.some((item) => item.vendorKey === vendor.vendorKey)} onChange={() => selected.some((item) => item.vendorKey === vendor.vendorKey) ? remove(vendor.vendorKey) : add(vendor)} />{vendor.vendorName}</label>)}</section>)}</div></div><input ref={fileInput} type="file" accept=".xlsx" hidden onChange={(event) => event.target.files?.[0] && importFile(event.target.files[0])}/><button className="import-button" onClick={() => fileInput.current?.click()}><FileUp size={17}/> Import vendor list</button>{notice && <p className="import-notice">{notice}</p>}</aside><section className="team-content"><div className="team-summary"><div><b>Selected team</b><button onClick={() => setSelected([])}>Clear team</button></div>{selected.length ? <div className="team-chips">{selected.map((vendor) => <button key={vendor.vendorKey} onClick={() => remove(vendor.vendorKey)}>{vendor.division}: {vendor.vendorName}<X size={14}/></button>)}</div> : <p>Select vendors from the CSI groups or import an Excel list.</p>}</div>{selected.length ? <><div className="team-chart"><VegaVisual spec={request.vegaLiteSpec} data={chartData} theme={theme}/></div>{unplottable.length > 0 && <p className="team-unplottable">{unplottable.length} selected vendor{unplottable.length === 1 ? " is" : "s are"} shown in the table but cannot be plotted because Entry Time or Change Rate is unavailable.</p>}<section className="team-table"><h2>Team Data</h2><div className="vendor-grid-scroll" onPointerMove={handleGridHover} onPointerLeave={scheduleTooltipClose}><VendorAnalyticsTable rows={tableRows} pageSize={25}/></div></section></> : null}</section></section>{hovered && <VendorCcoTooltip hovered={hovered} detail={detailRows} loading={detail.isLoading} mode="vendor" onPointerEnter={cancelTooltipClose} onPointerLeave={scheduleTooltipClose} />}</main>;
}
