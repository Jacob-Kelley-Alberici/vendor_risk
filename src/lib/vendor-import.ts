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

function csvEscape(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export async function exportVendorNames(vendorNames: string[], fileName = "team-vendors.csv"): Promise<void> {
  const rows = ["Vendor", ...vendorNames].map(csvEscape).join("\r\n");
  const blob = new Blob([rows], { type: "text/csv;charset=utf-8" });
  const pickerWindow = window as Window & {
    showSaveFilePicker?: (options?: Record<string, unknown>) => Promise<{
      createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }>;
    }>;
  };

  if (typeof pickerWindow.showSaveFilePicker !== "function") {
    triggerDownload(blob, fileName);
    return;
  }

  try {
    const handle = await pickerWindow.showSaveFilePicker({
      suggestedName: fileName,
      types: [
        {
          description: "CSV file",
          accept: { "text/csv": [".csv"] },
        },
      ],
    });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
  } catch (error) {
    const name = error instanceof DOMException ? error.name : "";
    if (name === "AbortError") return;
    triggerDownload(blob, fileName);
  }
}
