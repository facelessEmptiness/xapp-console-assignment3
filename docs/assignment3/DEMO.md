# Assignment 3 live demo

Follow Energy Saver (`xapp-004`, Samsung) from a filtered search to an administrator's revoke decision. It starts active with three permissions.

## Before you start

Run `npm run dev` from the [project root](../../README.md). Use a fresh browser profile with service workers and the Redux DevTools extension enabled. Open DevTools and use **Network** with the filter `/api/xapps`. In **Redux**, filter actions by `xapps/fetchXApps` and inspect `state.xapps.list`.

Use the same tab throughout. Enter each linked URL in its address bar, adjusting port 5173 if needed. On Login, choose the named role and click **Sign in**.

## 1. Regular User | Search and access denial

1. Open [the filtered list](http://localhost:5173/xapps?search=energy&status=active) as a guest. Sign in as **Regular User**. Point out the restored filters, one Energy Saver row and the missing Permissions column.
2. Open the row. Only **Overview** is available. Reload, then click **All xApps**. Both `energy` and **Active** survive. Choose **Revoked** to show “No xApps match the current filters.” Click **Reset** to see all eight rows.
3. Select **Active** and wait for six rows. Clear Network, then type `EnErGy` quickly. After 250 ms without a keystroke, **Loading xApps** appears. Show one `GET /api/xapps?status=active&search=energy` and the Redux transition from `pending` to `fulfilled`. The result is Energy Saver. Count requests after typing because React Strict Mode can cancel an initial load in development.
4. Focus the closed status selector. Press **Down** for Suspended, then **Up** as soon as loading starts. Compare the two `pending` request IDs. The first request has a `rejected` action with `meta.aborted = true`. The second finishes with `succeeded` and the active row stays visible. If both completed, repeat more quickly. For a controlled late response, run `node tests/search.mjs` after `npm test` and show [T08 and T09](TESTS.md).
5. In the Console, run `localStorage.setItem('mockFail', '1')`. Replace the search with `samsung`. Show HTTP 500 and `failed`. Immediately run `localStorage.removeItem('mockFail')`, then click **Retry**. The same query returns 200 and Energy Saver reappears.
6. The sidebar hides **Event log**. Enter [the critical event log URL](http://localhost:5173/events?severity=critical) directly. Show **Access denied** at `/forbidden` and the signed-in role. Click **Logout**.

## 2. Manager | Read-only investigation

1. Enter [the same event log URL](http://localhost:5173/events?severity=critical) again before signing in as **Manager**. The log now opens with **Critical** selected.
2. Open **xApps**, then **Energy Saver**. Switch from **Overview** to **Permissions**. Show three checked permissions, disabled controls and no Save or Revoke button.
3. Open **Authentication attempts**, then use **Back**. Point out the changing URL and shared heading. Network shows one detail GET for `/api/xapps/xapp-004` across the tabs. Click **Logout**.

## 3. Administrator | Change and revoke access

1. Enter [Dashboard](http://localhost:5173/dashboard) and sign in as **Administrator**. **Revoked xApps** starts at 1. A simulated timeline error has its own **Retry** button.
2. Open **xApps** from the sidebar with no filters. Choose **Energy Saver**, then **Permissions**. Check `SDL:read`, click **Save permissions** and wait for **Permissions (4)**. Show the PATCH in Network and the count of 4 under **All xApps**.
3. Reopen **Energy Saver** and **Permissions**. Click **Revoke access**, then **Yes, revoke Energy Saver**. Show the POST and **Permissions (0)**. The controls are now read-only.
4. Stay in the app without reloading. Open the bell and find “Access revoked for Energy Saver by Alice Admin”. Press **Esc**. Under **All xApps**, the row shows **Revoked** and 0 permissions. In **Event log**, find the critical **Access revoked** event for Energy Saver. **Dashboard** now shows 2 revoked xApps. Background alerts can change the unread count.

**Reset for another run.** Reload Dashboard to recreate the mock data. Confirm that the revoked count is 1 and Energy Saver is active with three permissions. Log out and reopen the starting link. Logout alone preserves mock edits in the loaded page. If you interrupted the error step, remove `mockFail` before reloading.

## Questions for the defense

| Question | Short answer |
| --- | --- |
| Why Redux Toolkit? | The session, requests and cached data span several routes. Slices define state changes and DevTools shows which action caused each change. |
| Why use a thunk alongside RTK Query? | The list thunk exposes cancellation, request IDs and retry state. A stale result cannot replace a newer one. RTK Query caches details across tabs and invalidates related data after writes. |
| Why store filters in the URL? | Links, login redirects, reloads and browser history restore the same view. Only unfinished typing stays local. |
| How does a role differ from a permission? | Administrator is Alice's console role. `SDL:read` lets Energy Saver read from the shared data layer. Saving it leaves Alice's role unchanged. |
| Where is access enforced? | Route guards check navigation. MSW checks requests and limits fields. Both run in the browser, so a production API must independently verify identity and authorize every operation on the server. |
