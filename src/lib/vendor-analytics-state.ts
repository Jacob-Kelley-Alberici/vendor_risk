import type { DataTable, InteractionEvent } from "@microsoft/fabric-visuals-core";
import type { VendorAnalyticsRow } from "@/components/vendor-analytics-table";

export type RankedVendorRow = VendorAnalyticsRow & {
  searchMatched: boolean;
  focused: boolean;
  dimmed: boolean;
};

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

function searchScore(name: string, query: string): number {
  if (!query) return 99;
  const normalizedName = normalizeText(name);
  if (normalizedName === query) return 0;
  if (normalizedName.startsWith(query)) return 1;
  if (normalizedName.includes(query)) return 2;
  return 99;
}

export function getMatchingVendorKeys(rows: VendorAnalyticsRow[], query: string): Set<string> {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return new Set<string>();

  return new Set(
    rows
      .filter((row) => searchScore(row.vendorName, normalizedQuery) < 99)
      .map((row) => row.vendorKey),
  );
}

export function rankVendorRows(
  rows: VendorAnalyticsRow[],
  options: { focusedVendorKey?: string | null; searchQuery?: string },
): RankedVendorRow[] {
  const focusedVendorKey = options.focusedVendorKey ?? null;
  const normalizedQuery = normalizeText(options.searchQuery ?? "");
  const matches = getMatchingVendorKeys(rows, normalizedQuery);
  const hasFocus = Boolean(focusedVendorKey);

  return rows
    .map((row, index) => {
      const matched = matches.has(row.vendorKey);
      const focused = focusedVendorKey === row.vendorKey;
      const dimmed = hasFocus && !focused;

      return {
        ...row,
        searchMatched: matched,
        focused,
        dimmed,
        _sortIndex: index,
        _searchScore: matched ? searchScore(row.vendorName, normalizedQuery) : 99,
      };
    })
    .sort((left, right) => {
      if (left.focused !== right.focused) return left.focused ? -1 : 1;
      if (left.searchMatched !== right.searchMatched) return left.searchMatched ? -1 : 1;
      if (left._searchScore !== right._searchScore) return left._searchScore - right._searchScore;
      return left._sortIndex - right._sortIndex;
    })
    .map((row) => {
      delete (row as RankedVendorRow & { _sortIndex?: number })._sortIndex;
      delete (row as RankedVendorRow & { _searchScore?: number })._searchScore;
      return row;
    });
}

export function decorateScatterTable(
  table: DataTable,
  options: { focusedVendorKey?: string | null; searchVendorKeys?: Set<string> },
): DataTable {
  const vendorKeyIndex = table.columns.findIndex((column) => column.name === "vendorKey");
  const hasFocus = Boolean(options.focusedVendorKey);
  const searchVendorKeys = options.searchVendorKeys ?? new Set<string>();

  return {
    columns: [
      ...table.columns,
      { name: "rowOpacity", displayName: "Row Opacity" },
      { name: "rowStrokeWidth", displayName: "Row Stroke Width" },
    ],
    rows: table.rows.map((row) => {
      const vendorKey = vendorKeyIndex >= 0 ? String(row[vendorKeyIndex] ?? "") : "";
      const focused = vendorKey !== "" && vendorKey === options.focusedVendorKey;
      const matched = searchVendorKeys.has(vendorKey);

      let opacity = 0.82;
      let strokeWidth = 1.2;

      if (hasFocus) {
        opacity = focused ? 1 : matched ? 0.38 : 0.22;
        strokeWidth = focused ? 2.6 : matched ? 1.6 : 1.2;
      } else if (matched) {
        opacity = 0.96;
        strokeWidth = 2;
      }

      return [...row, opacity, strokeWidth];
    }),
  };
}

export function getVendorKeyFromInteraction(events: InteractionEvent[]): string | null {
  for (const event of events) {
    if (event.action !== "select") continue;
    for (const selection of event.selections) {
      for (const predicate of selection.predicates) {
        if (predicate.type === "set" && predicate.name === "vendorKey") {
          const match = predicate.values[0];
          return match == null ? null : String(match);
        }
      }
    }
  }

  return null;
}
