# Fabric App Template

This is a minimal Fabric app with Rayfin Fabric SSO and a generic HTML table.

It intentionally contains no data connection or query. Before adding a table:

1. Confirm whether `Gold_LH` is a Lakehouse or a semantic model and identify the approved table and columns.
2. Register the approved source in `fabric.yaml` with `npx fabric-app-data add` and regenerate `src/fabric.generated.ts`.
3. Add the real query in `src/App.tsx` (or move it into `src/queries/` when the app grows).
4. Run `npx rayfin up` to deploy. It creates the deployment-specific environment configuration; do not commit it.

The original dashboard-specific queries, data contracts, assets, and deployment metadata have been removed.
