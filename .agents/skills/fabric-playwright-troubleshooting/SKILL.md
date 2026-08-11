---
name: fabric-playwright-troubleshooting
description: Diagnose, launch, reset, and validate a React Fabric app embedded in the Microsoft Fabric portal through the named persistent Playwright session. Use when `npm run dev`, `npm run test:fabric`, `devUri`, port 5173, Fabric sign-in, local network access, nested iframe inspection, or Playwright browser-session cleanup prevents visual validation of a Fabric app.
---

# Fabric Playwright Troubleshooting

Use this workflow to validate the **local development app**, rendered inside the Fabric portal. This is different from viewing the last deployed app artifact: the portal URL contains `devUri=http://localhost:5173` and loads the Vite server on the same computer.

## Standard Workflow

Run these from the app repository root in two separate terminals.

```powershell
# Terminal 1: starts Vite and deliberately reserves port 5173.
npm run dev

# Terminal 2: opens the named persistent Fabric browser session.
npm run test:fabric
```

Keep Terminal 1 running during all visual validation. `npm run test:fabric` normally exits after launching the browser; that is expected.

If `npm run test:fabric` prints a `playwright-cli` skill mismatch warning, fix that before debugging Fabric or iframe behavior:

```powershell
npx playwright-cli install --skills=agents
```

Do not use bare `playwright-cli ...` unless it is already on PATH. In this repo, prefer `npx playwright-cli ...`.

Do not change ports during ordinary work. The project convention is a fixed `5173`:

- `vite.config.ts` reads `DEV_PORT` but defaults to `5173` with `strictPort: true`.
- `scripts/open-fabric-portal.mjs` reads the same value and defaults to `5173`.
- `strictPort: true` is intentional: it fails clearly instead of allowing Vite to move to `5174+` while Fabric still embeds `5173`.

## Agent Validation Sequence

1. Confirm local Vite is reachable before opening Fabric.

   ```powershell
   Invoke-WebRequest http://localhost:5173 -UseBasicParsing
   ```

   Expect HTTP `200` and HTML containing `/@vite/client`.

2. Run `npm run test:fabric`. It must create a portal URL containing `devUri=http:%2F%2Flocalhost:5173` and launch the named `fabric` persistent session with `.playwright-config.json`.

3. Inspect the session, not merely the command exit code.

   ```powershell
   npx playwright-cli -s=fabric snapshot
   ```

   The successful page title is normally `vendor-risk - Power BI` (or the current item name). Locate the deeply nested app iframe. A useful frame check is:

   ```powershell
   npx playwright-cli -s=fabric run-code "async page => ({ frames: page.frames().map(frame => frame.url()) })"
   ```

   Confirm a frame URL starts with `http://localhost:5173` and the snapshot contains expected app controls and data.

   A first `npm run test:fabric` run may land on a Fabric sign-in page, while a follow-up `snapshot` succeeds after the persistent session finishes redirecting. Treat the snapshot and screenshot as the source of truth, not the initial launch output alone.

4. Check console output. Treat Fabric portal noise as non-app noise; errors whose source starts with `http://localhost:5173` are app errors and must be investigated.

   ```powershell
   npx playwright-cli -s=fabric console
   ```

5. For actual visual inspection, capture a screenshot and inspect it. Do this when layout, chart sizing, overflow, or clipping matters.

   ```powershell
   npx playwright-cli -s=fabric screenshot --filename=.playwright-cli\fabric-live.png
   ```

   Do not claim visual validation from a successful launch alone.

## Failure Decision Tree

### Vite reports that port 5173 is in use

Do not switch the app to another port. Identify the listener first:

```powershell
Get-NetTCPConnection -LocalPort 5173 -State Listen | Select-Object OwningProcess
Get-Process -Id <PID>
```

If it is an old Node/Vite process for this app, stop only that verified process:

```powershell
Stop-Process -Id <PID>
```

Restart `npm run dev`. It must report port `5173`.

### Nothing responds on localhost:5173

The dev server is stopped or failed during startup. Run `npm run dev` in the foreground and read the first failure. A Rayfin error such as:

```text
EPERM: operation not permitted, open '.env.local'
```

means Rayfin could not generate its local environment configuration. Grant the process permission to update `.env.local`, then rerun `npm run dev`. It is not a Fabric or DAX failure.

### Fabric shows a sign-in page

`az login` authenticates Azure CLI commands such as data queries and deployment. It does **not** necessarily authenticate the separate persistent Playwright browser profile.

- Never request, enter, or handle a user's password or MFA code.
- Use the persistent session (`-s=fabric` with `--persistent`) so a completed Fabric sign-in can be retained.
- If a visible session is available, the user completes their normal Microsoft/Okta sign-in there.
- If the CLI opens an invisible automation context, tell the user to use the printed Fabric portal URL in their ordinary signed-in Edge window to view the same `devUri` app. Do not pretend that this signs in Playwright; recheck the Playwright snapshot afterward.

### Playwright opens Fabric but does not show the app

Check in this order:

1. `npm run dev` is still running and Vite is on `5173`.
2. The `devUri` in the page URL is `http://localhost:5173`, not a stale alternate port.
3. `.playwright-config.json` is passed by the launch script and includes the Local Network Access-disable flags.
4. The Vite config includes the Local Network Access response-header middleware.
5. Use `snapshot`, frame inspection, and console output to distinguish portal failure from app failure.

An iframe whose URL begins with `chrome-error` indicates Local Network Access blocking. Confirm the launch script uses:

```text
--persistent --config=.playwright-config.json
```

and that the Vite server is the current project server.

If `run-code` shows the outer app-backend frame but the innermost frame is `chrome-error://chromewebdata/`, use this interpretation:

- If the same printed Fabric URL works in a normal signed-in Edge or Chrome window while Vite is running, the app and `devUri` are healthy.
- In that case, the failure is specific to the persistent Playwright `fabric` session, usually stale or corrupted browser-profile state rather than bad app code.

Recovery path:

```powershell
npx playwright-cli -s=fabric close
npx playwright-cli -s=fabric delete-data
npm run test:fabric
npx playwright-cli -s=fabric snapshot
```

This clears the saved `fabric` browser profile, so expect to sign in again in that session. Use this reset only after confirming:

- `npm run dev` is serving `http://localhost:5173`
- `Invoke-WebRequest http://localhost:5173 -UseBasicParsing` returns HTTP `200`
- the response headers include `Access-Control-Allow-Private-Network: true`
- the printed Fabric URL loads successfully in a normal browser window

If the reset succeeds, the snapshot should move from the loading cloud / `chrome-error://chromewebdata/` state to actual app content such as KPI cards, visuals, buttons, and grid rows.

### The app renders, but charts or layout are suspicious

Take a screenshot, inspect the nested app frame, and check:

- Sidebar and main content are visible with no overlapping text.
- Chart canvases/SVGs have useful height, not a tiny or blank render.
- Data grid has its own overflow behavior rather than forcing app-wide horizontal scroll.
- Filters, charts, KPI cards, and page navigation are visible and responsive.
- Console has no errors from `localhost:5173`.

Use the project `app-validation` and `playwright-cli` skills for the complete layout and console validation checklist.

## Clean Shutdown and Reset

Close the named Playwright session cleanly:

```powershell
npx playwright-cli -s=fabric close
```

Stop foreground Vite with `Ctrl+C` in its terminal. If the server was launched in the background, identify the process by port before stopping it.

```powershell
Get-NetTCPConnection -LocalPort 5173 -State Listen | Select-Object OwningProcess
Stop-Process -Id <verified-PID>
```

Do **not** use this during normal cleanup:

```powershell
npx playwright-cli -s=fabric delete-data
```

It destroys the persistent profile and clears the Fabric browser cookies. Use it only to recover from a corrupted session or an irrecoverably wrong signed-in account; it will require a new interactive Fabric login.

## User-Facing Troubleshooting Guidance

Explain the pairing plainly:

- `npm run dev` hosts the current code on the reserved local address `http://localhost:5173`.
- `npm run test:fabric` asks the Fabric portal to embed that local address through `devUri` and launches the saved Playwright session.
- A success message from `test:fabric` means Playwright navigated to the portal; the later snapshot/screenshot confirms whether the app actually rendered.
- The full Fabric URL printed by `test:fabric` is valid. The `.playwright-cli/*.yml` snapshot link is only an accessibility-tree record, not a visual dashboard.
- The user can paste the printed Fabric URL into their regular signed-in Edge browser while Vite is running to visually view the same local build.

Recommended daily routine:

```powershell
# Terminal 1
npm run dev

# Terminal 2
npm run test:fabric
npx playwright-cli -s=fabric snapshot
npx playwright-cli -s=fabric screenshot --filename=.playwright-cli\fabric-live.png
npx playwright-cli -s=fabric console
```

Interpretation rules from the August 11, 2026 vendor-risk recovery:

- If `test:fabric` works but `snapshot` says the `fabric` browser is not open, reopen it with `npm run test:fabric` after any install/reset.
- If `test:fabric` opens a sign-in page but a follow-up `snapshot` shows the real item title and app structure, the session recovered successfully.
- If `snapshot` shows KPI cards, Vega visuals, data-grid headers, buttons like `Definitions`, and row data, Playwright is successfully validating the embedded app.

For the ordinary daily routine, tell the user to run `npm run dev`, keep it open, run `npm run test:fabric` in a second terminal, and use `npx playwright-cli -s=fabric close` plus `Ctrl+C` when done. Only investigate port ownership when `5173` reports a conflict.
