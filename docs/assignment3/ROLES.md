# Console roles and xApp permissions

A console role belongs to a person. It determines which screens, data and operations that person can use. A permission such as `SDL:read` belongs to an xApp. Giving Energy Saver that permission leaves every console account unchanged.

## Demo accounts

Use the shortcuts on Login or enter the credentials from [demoAccounts.ts](../../src/shared/model/demoAccounts.ts). These public accounts only work with the mock API.

| Role | Name | Email | Password |
| --- | --- | --- | --- |
| Administrator (`admin`) | Alice Admin | `admin@ran.lab` | `admin123` |
| Manager (`manager`) | Andrew Morgan | `manager@ran.lab` | `manager123` |
| Regular User (`user`) | Sam Lee | `user@ran.lab` | `user123` |

## Navigation and actions

[The route tree](routing.svg) starts with public `/login` and a [protected branch](../../src/app/router.tsx). For every other path, including an unknown one, a guest goes to Login. Sign-in restores the saved pathname and query string, or opens Dashboard if no destination was saved.

| Route or action | Administrator | Manager | Regular User |
| --- | --- | --- | --- |
| `/` | Dashboard | Dashboard | Dashboard |
| `/dashboard` | Summary and charts | Summary and charts | Summary and charts |
| `/events` | Full log | Full log | Denied |
| `/xapps` | Search and filter | Search and filter | Search and filter |
| `/xapps/:id` | Opens Overview | Opens Overview | Opens Overview |
| `/xapps/:id/overview` | Read | Read | Read |
| `/xapps/:id/permissions` | Read and edit eligible xApps | Read only | Denied |
| Confirm revoke on Permissions | Eligible xApps | Denied | Denied |
| `/xapps/:id/auth-attempts` | Read | Read | Denied |
| `/profile` | Own profile | Own profile | Own profile |
| `/settings` | Edit preferences | Edit preferences | Edit preferences |
| Header notifications | Read and mark read | Read and mark read | Read and mark read |
| `/forbidden` and unmatched paths | 403 and 404 views | 403 and 404 views | 403 and 404 views |

An eligible xApp is active or suspended. The [policy](../../src/shared/model/access.ts) grants `viewEventLog`, `viewPermissions` and `viewAuthAttempts` to Administrator and Manager. Only Administrator has `editPermissions` and `revokeAccess`. The sidebar and tabs hide denied links. [ProtectedRoute](../../src/features/auth/containers/ProtectedRoute.tsx) redirects a denied deep link to `/forbidden` and keeps the session. The 403 and 404 views are client routes. A valid detail route with an unknown ID instead shows "xApp not found." and a link back to the list.

## REST contract

All paths below start with `/api`. The table assumes valid inputs, existing resources and no simulated failure. For protected endpoints, [requireUser](../../src/mocks/handlers/utils.ts) checks the Bearer token first (401), then the operation (403). A denied write stops before the handler looks up the xApp or changes data.

| Method and path | Administrator | Manager | Regular User | Response on success |
| --- | --- | --- | --- | --- |
| `POST /auth/login` | Public | Public | Public | 200 with token and user |
| `GET /auth/me` | 200 | 200 | 200 | Current user without password |
| `GET /events/summary` | 200 | 200 | 200 | Daily counts, active alerts and revoked xApp count |
| `GET /events/timeline` | 200 | 200 | 200 | Hourly counts over 6h or 24h |
| `GET /events` | 200 | 200 | 403 | Full events, newest first |
| `GET /xapps` | 200 | 200 | 200 | Filtered rows, possibly empty |
| `GET /xapps/:id` | 200 | 200 | 200 | One detail object |
| `PATCH /xapps/:id/permissions` | 200 or 409 | 403 | 403 | Updated list item |
| `POST /xapps/:id/revoke` | 200 or 409 | 403 | 403 | Revoked list item |
| `GET /notifications` | 200 | 200 | 200 | Notifications, optionally filtered by severity |
| `PATCH /notifications/:id/read` | 200 | 200 | 200 | Notification with `read: true` |

### Fields returned to each role

[The xApp handlers](../../src/mocks/handlers/xapps.ts) build responses from the role associated with the token. All list items and detail objects include `id`, `name`, `vendor`, `version`, `status` and `lastAuthAt`.

| Additional field | Administrator | Manager | Regular User |
| --- | --- | --- | --- |
| List item `permissions` | Array | Array | Omitted |
| List item `authAttempts` | Omitted | Omitted | Omitted |
| Detail `permissions` | Array | Array | Omitted |
| Detail `authAttempts` | Array | Array | Omitted |

The list displays a permission count for Administrator and Manager. It hides the column for Regular User. An omitted field means the response does not disclose that information. An empty permissions array means the xApp has no grants. A Regular User can see the last authentication time but cannot inspect individual attempts, methods or failure reasons. The Dashboard receives aggregates separately from the raw log. All roles can read notification messages, including the administrator's name after a revoke.

### Writes and conflicts

- The [Permissions tab](../../src/features/xapps/containers/XAppPermissions.tsx) disables the Manager's checkboxes and hides Save, Discard and Revoke. An Administrator can submit a changed set as `{"permissions":["E2:subscribe","SDL:read"]}`. PATCH replaces the complete set, removes duplicates and follows the [declared permission order](../../src/shared/types/index.ts).
- After confirmation, POST changes the status to `revoked`, clears grants and adds one critical `access_revoked` event and one critical notification. Existing authentication history remains readable to the two authorized roles.
- A revoked xApp remains visible. Even an Administrator gets a read-only editor and no revoke control. Either write returns 409 for that Administrator. A repeated revoke adds no event or notification. There is no restore operation.

### Other failure paths

| HTTP status | Cause and behavior |
| --- | --- |
| 400 | Missing login fields, unknown list status, invalid timeline range or severity filter, or a malformed permission set. The UI normalizes invalid route filters before issuing a request. |
| 401 | Invalid credentials keep Login open. A missing or invalid token on a protected request ends the current session. The search thunk ignores a late 401 from a superseded request. |
| 403 | The account lacks the requested operation. The API returns an error and keeps the session valid. |
| 404 | The requested xApp or notification ID does not exist. A missing xApp has no Retry button. |
| 500 | A simulated service failure can exercise error handling. The list and detail pages offer Retry. |

## Session and test limits

After a reload, the guard restores a saved token through `GET /api/auth/me` before mounting the layout. Logout clears authentication, list data, notification UI state and the RTK Query cache. Notification severity preferences persist locally. Logout switches off simulated errors. The mock data is shared across logins in the same loaded page, including notification read flags. A full page reload recreates the in-memory data.

MSW and the account list run in the browser. A trusted service would need to authenticate each request, enforce the role and resource checks, and restrict response fields before returning data. See [T01 to T06, T11 and T14](TESTS.md) for observed outcomes with the demo accounts.
