import type { CachedQueryResult } from "@microsoft/fabric-app-data";
import { AuthGate } from "@/components/auth-gate.component";
import { useSemanticModelQuery } from "@/hooks/use-semantic-model-query";

interface TableRequest {
  connection: string;
  query: string;
}

// Configure this after the Gold_LH source and table have been identified.
// Keeping it null prevents this template from issuing a guessed query.
const goldLHTable: TableRequest | null = null;

function QueryTable({ result }: { result: CachedQueryResult }) {
  if (result.status === "error") return <p className="state-message" role="alert">{result.error.message}</p>;

  const { columns, rows } = result.table;
  if (rows.length === 0) return <p className="state-message">No rows were returned.</p>;

  return <div className="table-scroll"><table><thead><tr>{columns.map((column) => <th key={column.name}>{column.name}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((value, columnIndex) => <td key={`${rowIndex}-${columns[columnIndex]?.name ?? columnIndex}`}>{formatValue(value)}</td>)}</tr>)}</tbody></table></div>;
}

function TableContent() {
  const { data, isLoading, error } = useSemanticModelQuery(goldLHTable ?? { connection: "", query: "" });

  if (!goldLHTable) return <p className="state-message">Gold_LH has not been configured yet.</p>;
  if (isLoading) return <p className="state-message">Loading data...</p>;
  if (error) return <p className="state-message" role="alert">{error.message}</p>;
  return data ? <QueryTable result={data} /> : null;
}

function formatValue(value: unknown): string {
  if (value == null) return "";
  return value instanceof Date ? value.toLocaleString() : String(value);
}

export default function App() {
  return <AuthGate><main className="app-shell"><header><p className="eyebrow">Fabric App</p><h1>Gold_LH table</h1></header><section aria-label="Gold_LH data"><TableContent /></section></main></AuthGate>;
}
