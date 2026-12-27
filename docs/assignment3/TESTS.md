# Assignment 3 regression results

**28 December 2026 · 16 of 16 scenarios passed.** The five test files ran against a local Vite preview in headless Chromium 159.0.8154.6 with Playwright 1.66.1, Node.js 22.23.4 and npm 10.9.9 on Linux. The API was served by MSW in the browser. The tests cover the demo access rules and client behavior. They do not establish security on a production server or compatibility with other browsers.

## Reproduce the run

From the Assignment 3 root, install dependencies with `npm ci` on a clean checkout. If Chromium is missing, run `npx playwright install chromium` or set `CHROME_PATH` to an existing executable. Run these commands in a POSIX shell.

```bash
npm run lint
npm run typecheck
npm run build
npm test
```

ESLint, TypeScript and the production build passed. The `pretest` script runs `VITE_ENABLE_MOCKS=true npm run build -- --outDir dist-mocks`. The Node test runner then runs up to two files at once. Each file starts and stops its own preview. The runner counts five files, while the tables below count the 16 scenarios.

To repeat part of the run after building `dist-mocks`, choose the script listed below. For an interactive session, run `npm run preview -- --outDir dist-mocks` and open the local URL printed by Vite.

| Script | Port | Coverage |
| --- | --- | --- |
| [`node tests/roles.mjs`](../../tests/roles.mjs) | 4193 | Each role signs in, checks Profile, reloads and signs out in its own browser context. |
| [`node tests/access.mjs`](../../tests/access.mjs) | 4194 | T01–T06, T13–T14 and detail request counts in T16 |
| [`node tests/search.mjs`](../../tests/search.mjs) | 4195 | T01, T07–T14, including a direct reducer test |
| [`node tests/events.mjs`](../../tests/events.mjs) | 4196 | T15 in two Manager contexts and a separate Regular User context |
| [`node tests/navigation.mjs`](../../tests/navigation.mjs) | 4197 | T16, keyboard navigation, narrow layout and both themes |

### Test conditions

- [The shared test helper](../../tests/suite.mjs) sets the browser timezone to UTC. It enables `sessionStorage.mockDeterministic` before the app loads. [MSW](../../src/mocks/handlers/utils.ts) then waits 350 ms per request and skips random timeline failures. Explicit failures still work. Closing each context discards its storage and worker.
- The access test fixes the browser clock at 12:30 UTC on 28 December 2026 to keep hourly buckets stable and prevent unrelated alerts during the revoke. It visits Event Log and Dashboard before the mutation to detect stale cached data on return. MSW keeps changes in memory, so the comparison uses the same page without a reload.
- The search test holds one response until the next result or login is visible. It checks the abort signal separately from the reducer's handling of late actions. The access and search tests deliberately reuse a tab across account changes to detect leaked data. Both clear `localStorage.mockFail` in `finally`.
- No uncaught page errors or unexpected console warnings or errors were observed. The helper checks HTTP error statuses, paths and counts against the negative cases separately from Chromium's resource failure messages.

## Access and data changes

| ID | Steps | Expected | Observed |
| --- | --- | --- | --- |
| T01 | As a guest, open `/xapps?search=energy&status=active` and sign in as Manager. | Login returns to the original filtered URL. | Both fields were restored. The first and only list request used both filters and showed Energy Saver. The Event Log link with `severity=critical` also survived login and reload. |
| T02 | As Regular User, open `/events?severity=critical` and the `permissions` and `auth-attempts` paths under `/xapps/xapp-004/`. | Hide restricted links and deny direct navigation without signing out. | All three URLs led to `/forbidden` with the same token. The links were absent. Navigation made zero full-log requests. |
| T03 | As Regular User, inspect GET responses for `/api/events`, `/api/xapps` and `/api/xapps/xapp-004`. | Deny the log and omit restricted fields. | The log returned 403. Every list item and the detail object omitted both `permissions` and `authAttempts`. |
| T04 | As Manager, read Event Log, then PATCH permissions and POST revoke for Energy Saver. Fetch the detail again. | Allow reads, reject both writes and preserve data. | The log loaded. Both writes returned 403. The full detail JSON matched the original and edit controls were unavailable. |
| T05 | As Administrator, add `SDL:read` to Energy Saver, save, return to the list, reopen Permissions and confirm revoke. | Refresh the detail, list, log, Dashboard and notifications. | Permissions changed from 3 to 4 to 0. The row showed Revoked. One critical event appeared first, bringing the total from 5,058 to 5,059. Revoked xApps rose from 1 to 2, active alerts from 2 to 3 and chart revocations from 1 to 2. The bell went from 3 to 4 unread and named Energy Saver and Alice Admin. |
| T06 | Repeat POST `/api/xapps/xapp-004/revoke` and PATCH permissions after T05. Fetch the log again. | Reject writes to a revoked xApp without creating another event. | Both returned 409. All 5,059 events matched the log immediately after the first revoke. |

## Search and session changes

| ID | Steps | Expected | Observed |
| --- | --- | --- | --- |
| T07 | Type `EnErGy` with a 25 ms delay per character on the unfiltered list. | The 250 ms debounce combines the edits into one search. | Exactly one new GET used `?search=energy`. Changing case, adding outer spaces and switching theme produced no extra GET. |
| T08 | With Active selected, hold the `nokia` response, search for `samsung`, then release the first response. | The later search wins without an error. | The first signal was aborted. Energy Saver remained visible and no alert appeared. |
| T09 | Dispatch pending A and B to the reducer, complete B, then supply late fulfilled and rejected actions for A. | Ignore stale actions even without a network abort. | Both actions preserved the same state object during B, after B and after logout. B succeeded with `search=energy` and `xapp-004`. |
| T10 | After login, select Active, set `localStorage.mockFail` to `1`, search for `energy`, remove the key and click Retry. | Show an error and repeat the same query successfully. | HTTP 500 appeared in the UI. Retry returned 200 for the same `?status=active&search=energy` query and showed Energy Saver. Detail Retry also recovered from 500. |
| T11 | Hold a simulated 401 during a Manager search for `ericsson`. Log out, sign in as Regular User, then release it. | The old request cannot invalidate the new session or reveal restricted data. | A fresh request returned QoS Optimizer without permissions. The old signal was aborted. The row stayed visible with no alert or Permissions column. |

## Routing, history and loading

| ID | Steps | Expected | Observed |
| --- | --- | --- | --- |
| T12 | Follow the T01 link, open Energy Saver, visit Permissions and Authentication attempts, reload and use All xApps. Change status, then use Back and Forward. | Keep the confirmed query, form values and results in sync. | The original active Energy Saver row returned. History restored Active and Suspended results. No unfinished draft triggered a request, even with a 450 ms delay on the detail module. |
| T13 | Open `/xapps/unknown`, `/unknown` and `/xapps?status=unknown&search=energy`. Search for `XAPP-004` with Revoked selected. | Distinguish missing resources, invalid filters and empty matches. | The missing xApp showed “xApp not found.” with All xApps and no Retry. The unknown route offered Back to dashboard. The invalid status was removed and Energy Saver remained. The empty filter result showed “No xApps match the current filters.” Reset restored all 8 rows. |
| T14 | Replace the token with `invalid`, reload a protected page and reload Login again. | Clear the session after 401 without a redirect loop. | One GET to `/api/auth/me` returned 401. The token was removed and Login remained stable on reload. A current search 401 also cleared the session. |
| T15 | Switch Dashboard between 6h and 24h. In Event Log, filter by `auth_failure`, High, E2 and `OAuth2`, sort by time ascending, share the URL, reload, reset and scroll to the end. | URL, data, order and history agree. The log stays virtualized. | Hourly cells and chart totals matched both timeline responses. Regular User requested no full log. Both Manager sessions matched 110 of 5,058 events and the first 10 IPs in order. The full list mounted 14 rows at the top and fewer than 50 at the last event. Filter and sort changes reused one log GET and one xApps GET. |
| T16 | In a fresh context, sign in via the filtered xApps link, open the row and each tab, go Back, then visit Dashboard and Event Log. | Load modules on first use and reuse the detail request. | The list, detail with Overview, Permissions and Authentication attempts loaded at their respective steps. Exactly one GET fetched `/api/xapps/xapp-004`. The chart library first loaded on Dashboard and the log module on Event Log. |

## Narrow layout and keyboard

At 375 × 812, Tab moved through the filter controls to the result row and between detail links. Enter opened the row and tabs, Space changed the theme and Escape closed notifications. Light and dark backgrounds differed, and switching back restored the original color. No page-level horizontal scrolling occurred on the tested screens.

The initial check exposed a notification panel extending off the left edge and a minimum chart width larger than the available space. After the CSS fixes, the panel fit at widths of 320, 360, 375, 540, 541, 760, 768, 1024, 1025 and 1280 pixels. These screenshots came from the interactive preview at 375 pixels wide with both test flags absent.

[Notifications in dark mode](notifications-dark.png) · [Dashboard in light mode](dashboard-light.png)
