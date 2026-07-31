import type { ColumnDef } from "@microsoft/fabric-visuals-core";
import query from "./procore-commitments.dax?raw";

export const procoreCommitmentsColumnMetadata: Record<string, ColumnDef> = {
  "[srs_contract_number]": { name: "contractNumber", displayName: "Contract Number" },
  "[head_company_id]": { name: "companyId", displayName: "Company ID" },
  "[title]": { name: "title", displayName: "Title" },
  "[head_description]": { name: "description", displayName: "Description" },
  "[line_items_total]": { name: "lineItemsTotal", displayName: "Line Items Total", format: "$#,##0.00" },
};

export function procoreCommitments() {
  return {
    connection: "VendorRisk",
    query,
    columnMetadata: procoreCommitmentsColumnMetadata,
  };
}
