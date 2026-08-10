import type { QueryTable } from "@microsoft/fabric-app-data";
import type { ColumnDef, DataTable } from "@microsoft/fabric-visuals-core";

export type ColumnMetadataMap = Record<string, ColumnDef>;

export type QueryRecordRow = Record<string, unknown>;

export function toDataTable(
    table: QueryTable,
    columnMetadata: ColumnMetadataMap = {},
): DataTable {
    return {
        columns: table.columns.map((column) => columnMetadata[column.name] ?? {
            name: column.name,
            displayName: column.name,
        }),
        rows: table.rows,
    };
}

export function toRecordRows(table: QueryTable | undefined): QueryRecordRow[] {
    if (!table) return [];
    return table.rows.map((row) => Object.fromEntries(
        table.columns.map((column, index) => [column.name, row[index]]),
    ));
}
