# Phase 3: local launch-readiness work

## What changed

- Feed, search, Following, saved takes and profile tabs request bounded pages from PostgreSQL. The default is 20 takes, with a maximum of 40. Load more uses a score/time/ID cursor. Vote and reply counters support ranking without recounting the complete vote table for every take.
- Feed cards fetch one argument per side for previews. Debates initially fetch up to 20 arguments per side and expose Load more arguments. Counts are independent of the number of loaded arguments. Privacy, blocking, hidden content and suspension checks apply on every page.
- Profiles show totals from separate database aggregates, rather than totals computed from the currently loaded page.
- Reporters can track outcomes and request one additional review. Moderators can filter reports and must provide a short decision note. A moderation decision must target the content named in its report. Queues, activity, challenges and the people directory have bounded payloads; large-community administration will need additional queue and directory navigation.
- `/community`, `/privacy` and `/terms` contain local-pilot policies. Signup requires acknowledging the terms/guidelines and minimum age. Existing and Google-created accounts review policies in Your account before posting. Acceptance versions and server timestamps are stored privately. Reporting, blocking and account deletion remain available without accepting a new policy version.
- App errors produce a reference ID and structured server log event. Browser error categories are optional. `/api/health` checks database/API readiness. User-facing errors offer retry controls, and an offline notice explains why writes cannot be saved.
- Playwright covers desktop and mobile layouts, public policies, server-paginated search, immediate signup, posting, voting, arguments and report tracking. A GitHub Actions workflow runs type checking, build, database/API integration suites and browser tests on pushes and pull requests.

## Local verification

With Docker Desktop and Supabase running:

```powershell
npm run db:migrate
npm run check
npm run build
npm test
npm run test:accounts
npm run test:profiles
npm run test:readiness
npx playwright install chromium
npm run test:e2e
```

The browser suite starts its own production server on port 4187 and creates disposable local accounts and takes. It refuses hosted Supabase URLs and cleans up its fixtures. The account and profile API suites use ports 4185 and 4186; readiness checks use 4188. Do not run a build while a standalone preview is using `.next/standalone` on Windows; stop that preview first. Your separate `dev:lan` process can remain running.

If the managed Chromium download is unavailable, use an installed browser for local tests:

```powershell
$env:PLAYWRIGHT_CHANNEL='msedge'
npm run test:e2e
```

CI uses an isolated local Supabase stack on the runner, not the developer database or hosted data. Supabase start output is redirected because it can contain local credentials. Test artifacts contain only temporary test data. The workflow is configured in the repository; a hosted GitHub run happens only after the changes are pushed.

## Diagnostics

Server logs emit JSON events named `hottakes_error`, with a reference ID, time, category, safe error code and optional digest. They deliberately omit exception messages, request headers, cookies, full URLs, form bodies and account identifiers. API errors expose a reference rather than internal database errors. `/api/health` returns HTTP 200 with `status: ok`, or 503 when the database/API is unavailable.

Set `NEXT_PUBLIC_ERROR_REPORTING=true` before building to enable same-origin browser reports to `/api/diagnostics`. These send only `runtime` or `promise`, at most five per page session. The server bounds the report body and rate. No external error-reporting vendor is configured. When hosting, connect server logs and the health endpoint to an operator-controlled collector/alerting service and choose retention periods.

## Limits before a public launch

These are pilot policy pages, not a completed jurisdiction-specific legal review. Add the operator's legal identity and support/privacy contact, confirm age and consent requirements for the intended launch locations, and finalize hosting and retention details. SMTP, Google credentials, public hosting, backups and operational moderation still require production configuration. No public deployment was performed in this phase.

Ranked feeds can change while votes and reposts arrive; clients deduplicate loaded takes, and live refreshes reload the current view. This is not a frozen historical ranking snapshot. Pagination bounds response data, but larger communities still need load testing and query-plan review for their actual usage.

References: [Next.js instrumentation](https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation), [client instrumentation](https://nextjs.org/docs/app/api-reference/file-conventions/instrumentation-client), and [Playwright web-server testing](https://playwright.dev/docs/test-webserver).
