# HotTakes

Mobile-first social debate app with a shared local Node/SQLite backend. Requires Node 22.18+. No dependency install or build is needed.

## Local testing

Run `npm run dev`, then open http://127.0.0.1:4173. Use Sign in -> Create an account. Sample authors cannot sign in; sample content and engagement are labeled. Old localStorage prototype data remains untouched and is not imported.

For a phone on the same Wi-Fi, run `npm run dev:lan` and open `http://<PC-Wi-Fi-IPv4>:4174`. Both servers use the same database. Sign into the same account to sync votes and follows. Use unique test passwords over local HTTP. The PC/server must stay running; allow Node on private networks if Windows asks. Shared activity refreshes every ten seconds while no form is being edited.

## Implemented

- Username/password accounts, hashed passwords, expiring HttpOnly sessions, login/logout.
- Shared takes, one changeable vote per account, grouped arguments, helpful votes, bookmarks, follows, profiles and discovery.
- Square/story PNG cards and `/take/<id>` deep links. Links work wherever the server is reachable; no internet deployment exists yet.
- Challenges between registered users: sender choice is hidden until the recipient votes; original challenge picks are preserved afterward.
- In-app activity: replies, follows, challenges, credited persuasion, featured takes and report outcomes. No email/push notifications.
- Take of the Day: stable UTC-day choice from moderator-approved visible takes created in the last 24 hours, ranked by participation and balance. Selected on the first request of the day. Removed/unsafe content is withdrawn and may be replaced. No eligible take means no feature.
- This changed my mind: switches your vote, records the credited opposite-side reply and notifies its author.
- Reports, two-way authenticated blocking, moderation review, hiding/restoring content, suspension/unsuspension, audit log and rate limits.
- Glass-inspired compact navigation, SVG icons, native animations, reduced-motion support. Refraction varies by browser.

## Moderator setup

Register your own account, then run `npm run admin -- your_username`. Refresh to see Review. No account receives admin automatically. To revoke: `npm run admin -- your_username user`.

Review reports, approve safe takes for daily selection, hide or restore content, and suspend or unsuspend users. Suspension invalidates sessions. Blocks affect authenticated access in both directions; public content remains accessible to signed-out visitors.

## Storage and hosting

The ignored `data/hottakes.sqlite` stores all records, including sessions and password hashes. Keep it private. Stop both servers before copying the data directory for a backup, or use SQLite's online backup API. SQLite WAL/SHM files may exist while running. Automated tests use separate temporary databases; browser QA uses outputs/browser-qa.sqlite.

HOST, PORT, and HOTTAKES_DB configure binding and database location. Set HOTTAKES_SECURE_COOKIE=1 behind a trusted HTTPS reverse proxy. A Dockerfile is supplied, but was not built in this environment. Mount persistent storage at /app/data and run one app replica for this version.

The .openai/hosting.json registration belongs to the earlier static prototype. Publishing dist alone will not deploy this shared backend. A Node host with persistent storage fits this implementation. Vercel would need an external database and runtime adaptation. Hosting is explicitly deferred; keep this local for now.

Before public launch: HTTPS, backups, account recovery/verification, appropriate age/consent and policy flows, and operational moderation are still needed. Accounts currently use usernames only. The full-state API targets small local pilots; large communities need pagination and more efficient queries.

## Validation

Run `npm run check` and `npm test`. Isolated integration tests cover auth, origin checks, ownership, vote deduplication, hidden challenge choices, persuasion credits, notifications, moderation permissions, blocks, suspension and restart persistence. Browser QA covers sign-in, posting, challenges, review, direct links and vote-credit controls.

Bundled portrait: Unsplash photo-1534528741775-53994a69daeb. Other sample photos use Pravatar. Typography uses Google Fonts with system fallbacks.
