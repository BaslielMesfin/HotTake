# HotTakes

**Post a take. Pick a side. Hear the other argument.**

HotTakes is a social app built around bold opinions and readable debates. People post short takes, vote Agree or Disagree, and explore replies grouped by side. The interface combines deep sea blue and burgundy side colors, smooth animations, and a compact glass navigation bar.

<img src="docs/images/preview.png" alt="HotTakes mobile Explore screen with category cards and glass navigation" width="320" />

## Features

- **Post and discover:** short takes, topic filters, search, ranked feeds, newest posts, and a Following feed.
- **Pick a side:** one changeable vote per account, animated results, and clearly labeled Agree/Disagree groups.
- **Better arguments:** helpful votes, top-reply previews, and “This changed my mind” credits.
- **Social interaction:** editable profiles and photo uploads, reposts, follows, saved takes, friend challenges, and an activity inbox.
- **Private conversations:** messages and shared takes between mutual followers; private groups with admins, direct additions, expiring invitation links and group-only Agree/Disagree polls.
- **Personal profiles:** choose a name and handle after Google sign-in; display your Google/uploaded photo in a glass profile header, or use a stable personal gradient. Icon shortcuts link to account actions and unread activity.
- **Everyday polish:** tab-local take/chat drafts, return-to-feed scroll restoration, individually read notifications, chat date separators and a new-message jump button.
- **Photo takes:** optional uploaded photos displayed inline in a borderless feed.
- **Shareable debates:** direct links with social preview images, photo-bearing square/story PNG cards, and photo previews in chat shares.
- **Take of the Day:** a daily selection from recent, moderator-approved takes.
- **Moderation:** reports, decision notes, review requests, blocking, content review, suspension, and an audit log.
- **Readiness:** cursor-paginated feeds, paged arguments, public pilot policies, signup policy links, error references and health checks.
- **Live updates:** shared posts, votes, and activity through Supabase Realtime.
- **Accounts:** email signup with immediate sign-in, email or username sign-in, password recovery, account deletion, and Google sign-in after OAuth configuration.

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

The demo includes 30 fictional takes and 55 sample arguments across dating, culture, life, tech, food and music. Sample vote/helpful totals are simulated, samples are labeled in the app, and sample profiles cannot sign in. The source is `seed.json`; `node scripts/seed.mjs` regenerates `supabase/seed.sql` without changing a running database.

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
| `npm run test:conversations` | Verify mutual chats, private group polls, invitations and admin permissions |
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

HotTakes is a **local pilot**, with shared accounts and data. It has not been publicly deployed. Email signup signs in immediately without email verification. Password recovery and account deletion are implemented. Existing username-only accounts can attach a verified recovery email without losing their profiles. See [account setup and testing](docs/ACCOUNTS.md). Google login becomes available after its credentials are configured.

Feeds and arguments now use bounded server-side pages. See [Phase 3 setup and verification](docs/PHASE_3.md) for pagination, policies, moderation review, diagnostics and automated checks. Before a public launch, configure hosting, HTTPS, backups, production email delivery, operational moderation, finalized hosting and policy details and jurisdiction-specific policy review. Large-community load testing and additional administration/directory pagination remain future work.

Phase 4 deployment preparation is in [DEPLOYMENT.md](docs/DEPLOYMENT.md), with a [beta acceptance checklist](docs/BETA_CHECKLIST.md) and [backup/alerting runbook](docs/OPERATIONS.md). The beta is hosted at [hot-take-cyan.vercel.app](https://hot-take-cyan.vercel.app/) using Vercel and hosted Supabase. Google sign-in has worked on a real phone. Local development remains connected to local Supabase. Apply every pending migration before deploying application changes; the hosted beta includes the same 30 clearly labeled fictional takes through an idempotent content migration. Real local accounts are not copied.

For future hosting, the Dockerfile packages the Next.js standalone runtime. Supply `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` at build time and runtime, and connect to hosted Supabase. The local Supabase CLI stack is for development.

Never commit `.env.local`, database exports, Google client secrets, or the Supabase service-role key. Reduced-motion preferences are supported; glass refraction varies by browser.

## Asset credits

- Typography: self-hosted IBM Plex Sans, distributed under the SIL Open Font License; see `public/fonts/OFL-IBM-Plex-Sans.txt`.

### Feed preferences and alerts

- Choose interests at signup or in Profile → Account. Follow boosts a topic and Mute removes it from home and suggested Explore results. Explicit searches, direct links, saved takes and profiles still work.
- For you scores recent public activity, vote balance, follows, topic choices, prior votes and saves. Repeat authors and categories receive diminishing weight. Sample accounts are discounted and their seeded vote totals do not boost ranking. For you uses a heuristic, with no external recommendation service.
- The first feed request each UTC day selects a reviewed public debate. The selection rotates away from recent picks, prefers real authors and can fall back to labeled sample content. Votes stay open on the original post.
- Activity alerts control future notifications. Push is optional per browser, requires HTTPS or localhost, and uses a generic lock-screen message. A service-only database record stores the automatically generated VAPID key pair. Keep the pair stable across restores.
- Delivery runs after app actions. It is best effort, with no durable retry on transport failure. The Activity inbox is authoritative. To test on a physical device, opt in on a test account, follow it from a second test account, then open the notification and confirm Activity opens. Disable push afterward.

### Debate features

- **Predict the Split** in Home lets a signed-in player estimate agreement on a public take they have not voted on. The recorded score is 100 minus the absolute percentage-point error using the split immediately before that vote. Skip changes neither the vote nor the score. The normal feed still shows percentages.
- **My Wrapped** on your profile summarizes current visible votes, arguments, predictions, credited persuasion and recent side changes. Only credited changes can be reconstructed from before the migration. The downloadable image excludes the private timeline.
- **Compare opinions** on a mutual follower’s profile requires both people to agree. Food, Music and Tech count, with a minimum of five common votes. Either user can revoke consent. Blocking or unfollowing removes it.
- **Countertake** publishes a linked response. **Debate battles** invites a mutual follower to exchange openings, rebuttals and closings. Arguments remain public replies. Other signed-in viewers can judge after six turns. Open Challenges to find battles and use Refresh battles for updates.
- Share cards link to the public take by QR code. Exports use the origin of the current app, so use the production domain for public links.

Run the dedicated four-user integration locally with `node --import tsx --test tests/arena.test.ts`. The test creates and removes local accounts. It checks permissions, privacy, duplicate predictions, judging, hidden content and credit for changing a vote.
