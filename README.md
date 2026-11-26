# HotTakes

**Post a take. Pick a side. Hear the other argument.**

HotTakes is a social app built around bold opinions and readable debates. People post short takes, vote Agree or Disagree, and explore replies grouped by side. The interface combines lime and violet side colors, smooth animations, and a compact glass navigation bar.

<img src="docs/images/preview.png" alt="HotTakes mobile Explore screen with category cards and glass navigation" width="320" />

## Features

- **Post and discover:** short takes, topic filters, search, ranked feeds, newest posts, and a Following feed.
- **Pick a side:** one changeable vote per account, animated results, and clearly labeled Agree/Disagree groups.
- **Better arguments:** helpful votes, top-reply previews, and “This changed my mind” credits.
- **Social interaction:** profiles, follows, saved takes, friend challenges, and an activity inbox.
- **Shareable debates:** direct take links and downloadable square or story PNG cards.
- **Take of the Day:** a daily selection from recent, moderator-approved takes.
- **Moderation:** reports, blocking, content review, suspension, and an audit log.
- **Live updates:** shared posts, votes, and activity through Supabase Realtime.
- **Authentication:** username/password accounts and a Google sign-in integration that requires OAuth configuration.

## Tech stack

| Layer | Technology |
| --- | --- |
| Application | Next.js App Router, React, TypeScript |
| Database | Supabase PostgreSQL with versioned SQL migrations |
| Authentication | Supabase Auth and PKCE for Google OAuth |
| Live updates | Supabase Realtime |
| Styling | Custom CSS and SVG icons |
| Animation | Web Animations API, CSS, and SVG refraction filters |
| Testing | Node.js test runner and local Supabase integration tests |
| Packaging | Next.js standalone output and Docker |

Database permissions and write operations are enforced in PostgreSQL, independently of the interface. Browser code receives only the public Supabase URL and anon key; administration uses a separate server-only key.

## Run locally

### Requirements

- Node.js **22.18 or newer** and npm.
- Docker Desktop running with Linux containers.
- Internet access for the initial dependency and container downloads.

A hosted Supabase account is not required for local development.

```powershell
git clone https://github.com/BaslielMesfin/HotTake.git
cd HotTake
npm ci
npm run db:start
npm run db:env
npm run db:migrate
npm run dev
```

Open **http://127.0.0.1:4173**.

The first Supabase start initializes the database and sample content. Later starts preserve local data. `db:env` writes the local keys to an ignored `.env.local` file without printing them and preserves existing OAuth settings.

Choose **Sign in → Create an account** to get started. Sample authors cannot sign in; their takes and initial engagement are labeled.

### Test on your phone

Connect the phone and PC to the same Wi-Fi, then run:

```powershell
npm run dev:lan
```

Open the printed phone URL on port **4174**. The launcher detects the PC address, configures Next.js development access, and uses the LAN address for Supabase live updates. Keep Docker and the app running. Allow access on your private network if Windows prompts.

If the launcher chooses the wrong interface, set your PC's Wi-Fi address explicitly:

```powershell
$env:HOTTAKES_LAN_IP = "192.168.1.4"
npm run dev:lan
```

### Google sign-in

Google sign-in requires a Google Cloud OAuth web client and local provider configuration. Follow the [Google authentication setup guide](docs/GOOGLE_AUTH.md).

The current raw Wi-Fi IP preview cannot complete Google OAuth through a local Supabase callback. Use the PC's localhost preview first; phone OAuth needs an appropriately configured HTTPS callback.

## Administration

Register an account, then explicitly grant it the moderator role:

```powershell
npm run admin -- your_username
```

Refresh the app to see **Review**. No account automatically becomes an administrator. Revoke access with:

```powershell
npm run admin -- your_username user
```

Moderators can review reports, hide or restore content, approve takes for daily selection, and suspend or unsuspend accounts.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development app on port 4173 |
| `npm run dev:lan` | Start the phone preview on port 4174 |
| `npm run db:start` | Start the local Supabase services |
| `npm run db:stop` | Stop Supabase while preserving data |
| `npm run db:env` | Write the ignored local environment configuration |
| `npm run db:migrate` | Apply pending local SQL migrations |
| `npm run check` | Check TypeScript |
| `npm test` | Run unit and configured local integration tests |
| `npm run build` | Create the production build |
| `npm start` | Serve the production build |

`npm run db:reset` rebuilds the local database and **deletes its current records**. Use it only when you intend to discard that development data.

Integration tests require local Supabase and `.env.local`; they are skipped when these are not configured. They test authentication, permissions, ownership, hidden challenge picks, moderation, and cross-user live updates using disposable fixtures. They refuse hosted database URLs.

## Project structure

```text
app/                   Next.js pages, API handlers, and OAuth routes
components/            React screens, controls, modals, and glass navigation
lib/                   Types, feed logic, animations, and Supabase helpers
styles/                Application CSS and glass effects
public/                Static assets
supabase/migrations/   PostgreSQL schema, permissions, and application actions
supabase/seed.sql      Sample community data
scripts/               Local setup and administration tools
tests/                 Unit and Supabase integration tests
docs/                  Setup guides and screenshots
```

## Current status

HotTakes is a **local pilot**, with shared accounts and data. It has not been publicly deployed. Username/password accounts currently use internal email aliases; real email verification and recovery remain future work. Google login becomes available after its credentials are configured.

Before a public launch, configure hosting, HTTPS, backups, account recovery, operational moderation, and appropriate policy/consent flows. The current full-state API targets a small pilot; larger communities will need pagination and more efficient data delivery.

For future hosting, the Dockerfile packages the Next.js standalone runtime. Supply `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` at build time and runtime, and connect to hosted Supabase. The local Supabase CLI stack is for development.

Never commit `.env.local`, database exports, Google client secrets, or the Supabase service-role key. Reduced-motion preferences are supported; glass refraction varies by browser.

## Asset credits

- Bundled sample portrait: Unsplash, `photo-1534528741775-53994a69daeb`.
- Other sample avatars: Pravatar.
- Typography: Google Fonts, with system font fallbacks.
