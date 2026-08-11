import type { ReactNode } from "react";
import type { VendorAnalyticsRow } from "@/components/vendor-analytics-table";

export type VendorColumn = {
  id: keyof VendorAnalyticsRow;
  label: string;
  description: string;
  width: number;
  numeric?: boolean;
  render?: (row: VendorAnalyticsRow) => ReactNode;
};

function formatPercent(number: number | null | undefined, decimals = 0): string {
  return number == null || !Number.isFinite(number) ? "" : `${(number * 100).toFixed(decimals)}%`;
}

function formatNumber(number: number | null | undefined, decimals = 0): string {
  return number == null || !Number.isFinite(number)
    ? ""
    : new Intl.NumberFormat("en-US", { maximumFractionDigits: decimals }).format(number);
}

function formatCurrency(number: number | null | undefined): string {
  if (number == null || !Number.isFinite(number)) return "";
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.abs(number));
  return number < 0 ? `(${formatted})` : formatted;
}

function attentionClass(value: unknown): string {
  const label = String(value ?? "Not Classified").toLowerCase();
  return label === "high" ? "high" : label === "medium" ? "medium" : label === "low" ? "low" : "unclassified";
}

export const vendorAnalyticsColumns: VendorColumn[] = [
  { id: "vendorName", label: "Vendor", description: "Canonical vendor name used throughout the dashboard.", width: 310, render: (row) => row.vendorName },
  { id: "division", label: "Division", description: "CSI division code assigned to the vendor.", width: 112, render: (row) => row.division },
  { id: "attention", label: "Attention", description: "Static vendor risk classification used for monitoring priority.", width: 150, render: (row) => <span className="attention-cell"><i className={attentionClass(row.attention)} />{row.attention}</span> },
  { id: "commitmentValue", label: "Contract Value", description: "Total commitment value associated with the vendor.", width: 160, numeric: true, render: (row) => formatCurrency(row.commitmentValue) },
  { id: "contractCount", label: "Contract Count", description: "Distinct commitments included for the vendor.", width: 150, numeric: true, render: (row) => formatNumber(row.contractCount) },
  { id: "alarmingCcoCount", label: "Alarming CO Count", description: "Qualified high-attention change orders counted for the vendor.", width: 175, numeric: true, render: (row) => formatNumber(row.alarmingCcoCount) },
  { id: "totalCcoCount", label: "Total CO Count", description: "All qualifying change orders counted for the vendor.", width: 150, numeric: true, render: (row) => formatNumber(row.totalCcoCount) },
  { id: "coValue", label: "CO Value", description: "Total dollar value of qualifying change orders.", width: 140, numeric: true, render: (row) => formatCurrency(row.coValue) },
  { id: "percentIncrease", label: "Percent Increase", description: "Contract increase percentage driven by qualifying change orders.", width: 165, numeric: true, render: (row) => formatPercent(row.percentIncrease, 1) },
  { id: "entryTime", label: "Entry Time", description: "Average change-order submission time for the vendor.", width: 135, numeric: true, render: (row) => formatPercent(row.entryTime) },
  { id: "changeRate", label: "Change Rate", description: "Change-order value as a share of contract value.", width: 145, numeric: true, render: (row) => formatPercent(row.changeRate) },
];
