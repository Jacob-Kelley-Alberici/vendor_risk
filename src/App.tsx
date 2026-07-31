import { DataGrid } from "@microsoft/fabric-datagrid";
import type { DataTable } from "@microsoft/fabric-visuals-core";
import { AuthGate } from "@/components/auth-gate.component";
import { useSemanticModelQuery } from "@/hooks/use-semantic-model-query";
import { procoreCommitments } from "@/queries/procore-commitments";

function CommitmentsTable() {
  const request = procoreCommitments();
  const { data, isLoading, error } = useSemanticModelQuery(request);

  if (isLoading) return <p className="state-message">Loading commitments...</p>;
  if (error) return <p className="state-message" role="alert">{error.message}</p>;
  if (!data) return null;
  if (data.status === "error") return <p className="state-message" role="alert">{data.error.message}</p>;
  if (data.table.rows.length === 0) return <p className="state-message">No commitments were returned.</p>;

  const table: DataTable = {
    columns: data.table.columns.map((column) => request.columnMetadata[column.name] ?? { name: column.name, displayName: column.name }),
    rows: data.table.rows,
  };

  return <div className="data-grid-shell"><DataGrid data={table} pageSize={20} /></div>;
}

export default function App() {
  return <AuthGate><main className="app-shell"><header><p className="eyebrow">Vendor Risk</p><h1>Procore commitments</h1><p className="page-description">Latest 20 commitment records from the VendorRisk semantic model.</p></header><section aria-label="Procore commitments"><CommitmentsTable /></section></main></AuthGate>;
}
