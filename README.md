# HotTakes

Next.js App Router + React + TypeScript, Supabase PostgreSQL/Auth/Realtime, and the original custom CSS and Web Animations. The compact refractive glass navigation, colors, layout, profiles, cards, and share images are retained.

## Local setup (Windows)

Requires Node 22.18+ and a running Docker Desktop with Linux containers. No hosted Supabase account is required.

```powershell
npm ci
npm run db:start
npm run db:env
npm run dev
```

Open http://127.0.0.1:4173. The first database start downloads Supabase containers and applies the versioned SQL migration and sample data. Later starts reuse those images and data. The app uses the same preview port as before.

`db:env` writes ignored `.env.local` using the local CLI's keys; it does not print them. Only the public URL and anon key are available to browser code. The service-role key is for local administrator tooling and tests only. Never commit or expose that key.

Use Sign in -> Create an account. The username/password UI is unchanged; authentication and sessions are now owned by Supabase Auth. To preserve this username-only local pilot, usernames map to internal addresses under accounts.hottakes.test and local email confirmation is disabled. Real email verification/recovery should be designed before public launch. Password rules are enforced by both the API and local Auth configuration.

## Phone testing

On the same Wi-Fi as your PC, run `npm run dev:lan`. It prints the phone URL on port 4174 and configures the local Supabase browser URL for your LAN address, including live updates. Allow Node/Docker on your private network if Windows prompts. Both devices use the same database. The PC and local Supabase must remain running. Set HOTTAKES_LAN_IP if automatic interface selection picks the wrong address.

## App behavior

- Shared takes, one changeable vote per account, grouped arguments, helpful votes, bookmarks, follows, discovery and profiles.
- Challenges with hidden sender picks until answered. Private challenge choices cannot be read via table APIs or Realtime.
- Activity for follows, replies, challenges, persuasive arguments, featured takes and report outcomes.
- Daily UTC selection of a safe, moderator-approved take from the last 24 hours, ranked by engagement and balance. Selection is stable for the day unless the content is removed. No eligible content means no daily feature.
- “This changed my mind” switches the vote, records the credited argument and notifies its author.
- Report queue, content hiding/restoring, blocking, account suspension and audit log. Permissions and mutations are enforced transactionally in PostgreSQL, independently of the UI.
- PNG share cards at 1080×1080 and 1080×1920, plus direct /take/<id> links.
- Supabase Realtime refreshes changed data; the old ten-second polling loop is removed. Vote changes update a public post timestamp to signal new aggregate counts without broadcasting individual vote choices.
- Original native Web Animations and CSS/SVG glass effects. Reduced motion and reduced transparency are respected. Refraction remains browser-dependent.

Sample authors have no Auth account and cannot sign in. Their content and initial engagement are labeled. The earlier SQLite file remains untouched under ignored data/. At migration time it contained no registered accounts and only the six seeded takes, so no real account migration was needed. The old implementation is preserved in Git history (commit 7b0e1f3).

## Administration

Register an account, then grant its role explicitly:

```powershell
npm run admin -- your_username
```

Refresh to see Review. Revoke with `npm run admin -- your_username user`. There is no automatic first-user admin. Admin roles are stored in protected profile rows, never taken from user-editable Auth metadata. A suspended account is denied at the database permission layer even if its Auth token has not expired.

## Database development and validation

Schema is in supabase/migrations; sample data is in supabase/seed.sql. Run `npm run db:stop` to stop services while preserving local data. `npm run db:reset` rebuilds the local development database and destroys its current records: use only when you intend that reset. Do not reset a database containing data you want to keep.

```powershell
npm run check
npm test
npm run build
```

Model tests cover vote arithmetic, best arguments and feed filtering. With .env.local configured, integration tests exercise the real local Supabase instance: signup, RLS/role tampering, ownership, challenges and hidden picks, persuasion, notifications, reports, blocks, suspension, and cross-user Realtime. Integration tests create unique test fixtures and remove/disable only their own rows. They refuse hosted URLs.

## Hosting later

Hosting is still deferred. Next.js can run on Vercel or a Node host; use hosted Supabase for PostgreSQL/Auth/Realtime. Configure database migrations, RLS, backups, appropriate Auth flows, operational moderation and policy/consent requirements before public launch. The current full-state API is intended for a small pilot; add pagination for larger communities.

Dockerfile builds the Next.js standalone runtime. Supply NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY as build arguments and runtime configuration. Never provide the service-role key as a public build argument. The local Supabase CLI stack is for development, not a production deployment.

Photos and fonts retain the previous sources: bundled Unsplash portrait photo-1534528741775-53994a69daeb, Pravatar sample avatars, and Google Fonts with system fallbacks.

Google sign-in setup: see [docs/GOOGLE_AUTH.md](docs/GOOGLE_AUTH.md). The Google button is wired up, but credentials must be configured to enable the provider.
