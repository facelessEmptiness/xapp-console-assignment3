# xApp Security Console

**Assignment 3 · Reactive search, nested routing and role-based access** · 28 December 2026

A Manager investigating Energy Saver opens a link to active xApps, checks the application's permissions and returns to the filtered list. A Regular User following the same link sees the same application but receives fewer fields. If an Administrator revokes access, Energy Saver should disappear from the active list the next time the list loads.

The console has to keep track of three things as the user moves between screens. The latest search determines which rows to show. The address identifies the view to restore. The account determines which fields the API can return.

### Starting point

The console monitors applications called xApps on an O-RAN near-real-time controller. It shows authentication activity, security events and the permissions that each xApp holds. Mock Service Worker (MSW) supplies a REST API in the browser. The demo starts with eight xApps, including six active applications, one suspended application and one revoked application.

The project started from an existing React and TypeScript application with Redux Toolkit, RTK Query and React Router. It already loaded pages on demand and rendered only the visible part of a large event table with a small buffer. Assignment 3 keeps those features and changes how the console handles queries, navigation and access.

### Design decisions

| Question | Implementation | Observable outcome |
| --- | --- | --- |
| Which result? | A Redux thunk tracks the current request for the list. | A slow response cannot overwrite a newer search. |
| Which view? | The URL identifies the xApp, tab and confirmed filters. | A saved link restores the view after login or reload. |
| Which data? | Route guards and MSW handlers use a shared role policy. | The same resource can expose different fields to different accounts. |

### Scope of the evidence

The checks follow the user from the address bar to the API response and back to the rendered table. They also send requests directly to the mock handlers and deliver late actions to the Redux reducer. This separates what the interface displays from what the API returns and what the store accepts.

## 2. From a search term to a table row

Consider a guest opening `/xapps?search=energy&status=active`. After sign-in, React Router restores that address. The first list request already contains both filters. Loading every xApp first would waste a request and could briefly show unrelated rows.

### How the query moves through the application

| Step | What happens for Energy Saver |
| --- | --- |
| 1. Input | The text field responds immediately. A local draft holds new keystrokes until typing pauses for 250 ms. A saved URL needs no delay. |
| 2. URL | `useUrlFilters` reads confirmed values through React Router. Choosing a status commits both the draft and the status in one navigation. |
| 3. Request | `useXAppFilters` trims and lowercases the search term. The list effect dispatches `fetchXApps`, a thunk created with `createAsyncThunk`. |
| 4. API | The thunk sends a Bearer token and an abort signal with the GET. MSW checks the token, filters by status and matches the term against name, vendor or ID. |
| 5. Result | MSW returns one row with the fields allowed for this role. Redux accepts the current response. The table shows Energy Saver, ID `xapp-004`. |

The request is `GET /api/xapps?status=active&search=energy`. The same serializer creates the query key stored with the result. Before rendering any rows, the container compares that key with the current filters. A mismatch shows a spinner even if the previous search succeeded.

### Why the list uses a thunk alongside RTK Query

The list needs one current result. React reads the filters from the URL and subscribes to the Redux slice. Each change to the normalized query triggers the list effect, and the resulting Redux actions update the view without a second copy of the filters in the store. A thunk exposes the request ID and cancellation signal, and the slice records each transition explicitly. Leaving the list discards its rows. Returning costs another GET, which picks up changes made on the detail page.

RTK Query handles login, session restoration, detail data, writes, Dashboard, Event Log and notifications. A detail query keyed by ID can serve all three tabs. A successful permission change invalidates the detail and the xApp lookup used by Event Log. Revocation also invalidates event and notification data. Active subscribers can refresh immediately.

Event Log makes a separate, unfiltered xApps request to resolve names. Reusing a filtered search result here could leave unrelated events without a name.

## 3. When responses arrive out of order

A pause between search terms can exceed 250 ms while the first request is still running. Debouncing reduces traffic, but the application still has to decide which response may change the screen.

### Two searches with Active selected

| Order | Request or action | Effect on the list |
| --- | --- | --- |
| 1 | A searches for `nokia`. | Redux records A as pending. The test holds its response. |
| 2 | B searches for `samsung`. | Cleanup aborts A and clears the list. The new pending action records B's ID. |
| 3 | B completes first. | The matching ID lets Redux store Energy Saver and clear the current ID. |
| 4 | The test releases A. | A's signal is aborted. Energy Saver stays visible without an error alert. |

Cancellation saves client work, but the server may already have processed A. The reducer therefore checks `meta.requestId` on both success and failure. A separate test injected late actions while B was loading, after B succeeded and after logout. Each left the state object unchanged. Even a retry of the same query has its own ID.

### Avoiding redundant work

The effect depends on normalized search text, status, the retry counter and the stable dispatch function. In T07, typing `EnErGy` at 25 ms per character produced one additional GET. Changing case, adding outer spaces and switching theme added none. Clearing a draft before the timer fires prevents an obsolete search.

### Loading, failure and recovery

The list starts at `idle`. A pending action clears earlier rows and errors and sets `loading`. A successful response sets `succeeded`, including an empty array. Reset clears filters when no rows match. Cancelling the current request returns the list to idle without an alert.

A request failure sets `failed` with an error message. Retry increments the attempt counter and repeats the same query. T10 observed a forced HTTP 500 followed by 200 and one matching row after Retry.

A 401 can also affect the session. The search thunk checks the original token, current request ID and abort signal before ending it. In T11, a delayed Manager response could not sign out the Regular User who had since logged in.

## 4. Routes, tabs and browser history

![Public Login and the protected AppLayout with role checks on Event Log and two nested xApp tabs](routing.svg)

*Figure 1. React Router matches relative tab names under the dynamic xApp ID.*

### One detail query across tabs

The outer guard restores a saved session before mounting the shared layout. The layout keeps the sidebar and header in place while Suspense waits for a page. Login has its own fallback. React loads each tab on demand and fetches the chart library on Dashboard.

The detail parent reads `:id` with `useParams` and passes the current record through its Outlet. Its index redirects to Overview with history replacement. The row link, redirect, tab links and All xApps link carry the query string. Switching tabs for Energy Saver took one detail GET in total (T16).

### What the browser remembers

Typing replaces the current history entry. Explicit filter changes and Reset can add entries for Back and Forward. A draft belongs to one history entry. The timer also checks the address before writing, so a slow detail module cannot let an old draft overwrite the new URL.

Event Log keeps `search`, `type`, `severity`, `source`, `sort` and `dir` in the URL. Reset preserves the sort order. Dashboard accepts `range=6h` or `range=24h` for its timeline. Missing or invalid values select 24 hours. The daily summary keeps its own 24-hour window.

## 5. Access rules for people and xApps

The signed-in person's role controls access to the console. An xApp's permission set describes the operations that the application may perform. A Manager can inspect Energy Saver's grants. Only an Administrator can add a grant such as `SDL:read`.

| Console operation | Administrator | Manager | Regular User |
| --- | --- | --- | --- |
| Dashboard, Profile and Settings | Yes | Yes | Yes |
| Read and mark notifications | Yes | Yes | Yes |
| Search xApps and open Overview | Yes | Yes | Yes |
| Read the full Event Log | Yes | Yes | No |
| Inspect grants and auth attempts | Yes | Yes | No |
| Edit grants or revoke access | Yes, if eligible | No | No |

### Navigation, response fields and session handling

The sidebar and tabs hide unavailable links. A nested guard checks a direct URL independently. For example, a Regular User opening `/events` reaches `/forbidden` without requesting the full log. An unknown route shows the 404 view. An unknown xApp ID matches the detail route, where the API's 404 produces a message and a link back to the list.

The MSW handlers resolve the account from the token before checking the requested action. A direct log GET by a Regular User returns 403. The same account can fetch a detail record, but the response omits `permissions` and `authAttempts`. For an authorized reader an empty array means the xApp has no grants.

An invalid token produces 401. Session cleanup removes the token and resets the list, notification state and RTK Query cache. A 403 leaves the session intact. Failed login credentials keep the sign-in form open.

### Resource state and enforcement limits

An Administrator can change an active or suspended xApp. Revocation clears its grants, records a critical event and creates a notification. The editor becomes read-only. A later edit or revoke returns 409, even for an Administrator.

The demo stores a token locally and runs both the policy and mock API in the browser. A production service must verify identity, enforce action and resource checks, and limit response fields on a trusted server. The client controls navigation and feedback.

## 6. Verification and conclusions

**All 16 scenarios passed in Chromium on 28 December 2026.** The command `npm test` built a Vite preview with MSW and ran five Playwright test files through the Node test runner. The scenario IDs below refer to the cases in `docs/assignment3/TESTS.md`.

### Test conditions

Browser contexts isolated the three profiles. Account-switch tests reused a tab to expose stale session data. MSW waited 350 ms and skipped random failures. Tests could still force errors and hold individual responses. The revoke test fixed the clock so an unrelated alert or a new hourly bucket would not change the counts.

| Cases | Observed result |
| --- | --- |
| T01 to T04 | Login restored the filtered link. Restricted fields were absent for the Regular User. Both Manager writes returned 403 and the detail record stayed identical. |
| T05 and T06 | Adding a grant and then revoking Energy Saver took its grant count from 3 to 4 to 0. Events rose from 5,058 to 5,059 and unread notifications from 3 to 4. A second revoke and a subsequent edit both returned 409. The log stayed identical. |
| T07 to T11 | One search followed six rapid keystrokes. The newer result survived the delayed response. Retry recovered the same query. The next account kept its session. |
| T12 to T14 | Reload and history restored the filters. Missing resources, empty matches and invalid parameters had distinct outcomes. An invalid token led to one failed session check without a redirect loop. |
| T15 | Both Manager sessions matched 110 of 5,058 events. The first ten IP addresses appeared in the same order. The full table mounted 14 rows at the top. Both Dashboard ranges matched the timeline data. |
| T16 | Tabs shared one detail GET. Modules loaded on first use. Keyboard navigation, both themes and the notification panel worked at 375 pixels wide. |

### What the checks establish

The tests show that a shared URL can reproduce a filtered view while each role receives the appropriate fields. The delayed-response tests separately establish cancellation and rejection of stale Redux actions. These checks cover Chromium and an in-memory API. Other browsers, concurrent edits by different clients and persistent server-side authorization remain untested.

Virtualization limits the number of mounted rows, but Event Log still downloads every event and sorts locally. A larger deployment would need to measure transfer size and filtering time before choosing a server-side paging strategy.
