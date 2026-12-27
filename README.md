# xApp Security Console | Assignment 3

This React and TypeScript app lets operators inspect O-RAN xApps, review security events and manage access. Assignment 3 covers asynchronous search with Redux Toolkit, nested React Router routes and role-based access.

[Live demo guide](docs/assignment3/DEMO.md) · [Route diagram](docs/assignment3/routing.svg) · [Roles and API](docs/assignment3/ROLES.md) · [Test results](docs/assignment3/TESTS.md) · [Report (PDF)](docs/assignment3/REPORT.pdf) · [Report (Markdown)](docs/assignment3/REPORT.md)

## Run locally

Use Node.js 22.19+ on the 22.x line or Node.js 24.x, with npm 10 or later. The full dependency set was tested on Node.js 22.23.4 and npm 10.9.9. Run the commands from the source directory containing `package-lock.json`. If you have the Moodle package, use the repository address in `LINK.txt` to get the source first.

```bash
npm ci
npm run dev
```

Open [active xApps matching energy](http://localhost:5173/xapps?search=energy&status=active). If Vite prints another port, use that port for all demo links. Allow service workers on localhost. Mock Service Worker (MSW) starts automatically in development and handles requests to `/api` in the browser.

Choose **Regular User** on Login and click **Sign in**. The app restores the requested URL and shows one active xApp, **Energy Saver**. Open the row, then use **All xApps** to return with both filters intact.

## Demo accounts

The role buttons fill in these public mock credentials. Use **Logout** to switch accounts.

| Role | Email | Password | Access |
| --- | --- | --- | --- |
| Regular User | `user@ran.lab` | `user123` | Dashboard, xApp search and Overview |
| Manager | `manager@ran.lab` | `manager123` | Also reads the event log, permissions and authentication attempts |
| Administrator | `admin@ran.lab` | `admin123` | Also edits permissions and revokes access for active or suspended xApps |

All three roles can use Profile, Settings and notifications. A restricted link leads to `/forbidden` and keeps the session open. The mock API also checks roles and omits restricted fields. A production deployment needs a trusted server to authenticate requests, enforce permissions and filter responses.

**Reset the demo.** Logout clears the session and Redux cache. A full page reload recreates the mock data, including revoked xApps, events and notifications. To start over as a guest, log out and reload. A reload alone restores the saved session. For default preferences, use a fresh browser profile.

## What to inspect

| Try this | What happens |
| --- | --- |
| Type in the xApps search field | After a 250 ms pause, `fetchXApps` sends the confirmed filters to MSW. A status change applies both fields immediately. The thunk cancels obsolete requests and the reducer checks each request ID. |
| Switch tabs under `/xapps/xapp-004` as Manager | Overview, Permissions and Authentication attempts have separate URLs. The parent route loads the detail once through RTK Query and passes it to the active tab through `Outlet`. |
| Open [critical events](http://localhost:5173/events?severity=critical) as Manager | The virtualized log filters and sorts cached events locally. The URL preserves the filters and sort order. The Dashboard also accepts `range=6h` or `range=24h`. |
| Revoke Energy Saver as Administrator | RTK Query invalidates the affected data. Check the notification, event log and Dashboard before reloading. Returning to the list starts a fresh search. |

## Checks and preview

Use a POSIX shell for the mock build and tests. Playwright needs Chromium for the browser tests and PDF generation. If Chromium is missing, run `npx playwright install chromium` or point `CHROME_PATH` at an existing executable.

```bash
npm run lint
npm run typecheck
npm run build
npm test
```

The default build writes `dist/` with mocks disabled. This repository has no separate backend. The `pretest` script builds `dist-mocks/` with MSW enabled, then Playwright runs five test files covering [T01 through T16](docs/assignment3/TESTS.md) on ports 4193 through 4197.

To explore the tested build, run `npm run preview -- --outDir dist-mocks` after `npm test`. To build that preview without running tests, use the following commands.

```bash
VITE_ENABLE_MOCKS=true npm run build -- --outDir dist-mocks
npm run preview -- --outDir dist-mocks
```

To regenerate the PDF report, run the following command.

```bash
npm run report:pdf
```

## Moodle submission

Run `npm run submission:zip` from the project root with the `zip` command installed. It creates `Assignment3_xApp_Console.zip` with the repository link, this README and the nine Assignment 3 documents and images. The archive uses the existing PDF, so regenerate it first if the report changes. Links to source code and tests in the packaged documents open on GitHub.
