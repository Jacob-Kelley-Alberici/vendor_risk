import * as XLSX from "xlsx";

export interface VendorCandidate { name: string; normalized: string; }
export interface VendorMatch<T> { candidate: string; match?: T; confidence: number; }

export function normalizeVendorName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

/** Browser-only extraction adapter; replace this function later for other import sources. */
export async function extractVendorNames(file: File): Promise<{ candidates: VendorCandidate[]; duplicates: string[] }> {
  if (!file.name.toLowerCase().endsWith(".xlsx")) throw new Error("Choose an .xlsx file.");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("The workbook does not contain a worksheet.");
  const values = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 }).flatMap((row) => typeof row[0] === "string" ? [row[0].trim()] : []);
  const unique = new Map<string, string>(); const duplicates: string[] = [];
  values.forEach((name) => { const normalized = normalizeVendorName(name); if (!normalized) return; if (unique.has(normalized)) duplicates.push(name); else unique.set(normalized, name); });
  return { candidates: [...unique.values()].map((name) => ({ name, normalized: normalizeVendorName(name) })), duplicates };
}

function similarity(left: string, right: string): number {
  const longer = left.length >= right.length ? left : right; const shorter = left.length >= right.length ? right : left;
  if (!longer) return 1; let previous = Array.from({ length: shorter.length + 1 }, (_, index) => index);
  for (let i = 1; i <= longer.length; i += 1) { const next = [i]; for (let j = 1; j <= shorter.length; j += 1) next[j] = Math.min(next[j - 1] + 1, previous[j] + 1, previous[j - 1] + Number(longer[i - 1] !== shorter[j - 1])); previous = next; }
  return 1 - previous[shorter.length] / longer.length;
}

export function matchVendorCandidates<T extends { vendorName: string }>(candidates: VendorCandidate[], vendors: T[]): VendorMatch<T>[] {
  return candidates.map((candidate) => { const exact = vendors.find((vendor) => normalizeVendorName(vendor.vendorName) === candidate.normalized); if (exact) return { candidate: candidate.name, match: exact, confidence: 1 }; const ranked = vendors.map((vendor) => ({ vendor, score: similarity(candidate.normalized, normalizeVendorName(vendor.vendorName)) })).sort((a, b) => b.score - a.score); const best = ranked[0]; const ambiguous = ranked[1] && best.score - ranked[1].score < 0.06; return best && best.score >= 0.86 && !ambiguous ? { candidate: candidate.name, match: best.vendor, confidence: best.score } : { candidate: candidate.name, confidence: best?.score ?? 0 }; });
}

export function exportVendorNames(vendorNames: string[], fileName = "team-vendors.xlsx"): void {
  const rows = [["Vendor"], ...vendorNames.map((vendorName) => [vendorName])];
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Team");
  XLSX.writeFile(workbook, fileName);
}
