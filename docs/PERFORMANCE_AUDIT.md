# HotTakes performance and reliability audit

Audited application revision: `3a24f72` on `main`.
Production target: <https://hot-take-cyan.vercel.app/>.

This is an audit, not an implementation release. The design, interactions, profile layout and compact glass navigation remain unchanged. Page/content entrance and loading animations remain disabled. No live test accounts, messages or takes were created.

## Performance baseline

Five fresh-browser production runs used headless Microsoft Edge through Playwright: two desktop runs and three simulated mobile runs. Cache was disabled. Mobile used a 393 x 851 viewport, touch emulation, 4x CPU slowdown, 150 ms added latency, 200,000 bytes/s download and 93,750 bytes/s upload. Desktop used a 1440 x 900 viewport without those throttles. These are lab samples from this computer, not measurements from actual phones or field percentiles.

| Measurement | Desktop, 2 runs | Simulated mobile, 3 runs |
| --- | --- | --- |
| First take rendered | 3.05-3.19 s | 6.74-8.38 s |
| Largest Contentful Paint, LCP | 2.95-3.01 s | 6.60-8.11 s |
| Document response start, TTFB | 1.35 s | 1.40-1.42 s |
| Cumulative Layout Shift, CLS | 0.0012 | 0.0044 |
| Initial `/api/state` responses | 2 in each run | 2 in each run |
| Largest observed interaction duration during Explore/search | 104-152 ms | 704-1,264 ms |

The interaction samples include the Explore click and typing. They are not certified INP results, nor do they isolate keyboard handling from navigation. Search retained input focus in all five runs. Its 2-3 observed state requests include the transition into Explore; this is not evidence of one request per letter. No uncaught page errors were observed in these public browsing scenarios, and all captured initial state responses were HTTP 200.

Initial resources included approximately 227 KiB encoded JavaScript and a 287 KiB encoded font. The font accounts for about 53% of the roughly 546 KiB of captured encoded resource bodies. These resource totals exclude the main document and protocol overhead; they are not full network-transfer totals. Each initial state response contained 26,559 decoded bytes. Its observed response-start times ranged from 385 to 1,094 ms.

Google's recommended field targets are LCP <= 2.5 s, INP <= 200 ms and CLS <= 0.1 at the 75th percentile, measured separately for mobile and desktop. The tested layout was stable, while first load and mobile interaction responsiveness need work. No Lighthouse score or real-user p75 is claimed. See [Web Vitals](https://web.dev/articles/vitals).

## Performance findings and next fixes

### P1: Remove duplicate and unrelated state requests

**Evidence:** All five live runs fetched the initial state twice. `components/hot-takes.tsx` loads the view, then schedules another refresh when Realtime reports `SUBSCRIBED`. Chat, Activity and Settings also map to a feed view in the shared view-options logic, allowing unrelated feed work during navigation. A signed-in handle becoming available can additionally change the view key.

**Next change:** Coalesce concurrent requests for the same view, distinguish initial subscription from reconnect recovery, and request only data required by the active screen. Preserve late-event recovery rather than simply deleting the subscription refresh. Retain cancellation and generation guards, input focus, drafts and the existing screen during updates.

**Acceptance:** One initial state request in a healthy fresh session; reconnects still recover missed changes; opening Chats does not refetch the public feed merely because the screen changed.

### P1: Reduce first-load work without changing the design

**Evidence:** `app/page.tsx` renders a client application with an empty initial state. The first feed waits for JavaScript and a subsequent state request. `components/hot-takes.tsx` eagerly imports Chat, Profile, supporting screens and all modals. The single IBM Plex Sans variable TTF is 537,244 bytes on disk and about 294 KB encoded in the observed responses.

**Next change:** Convert the existing font to an appropriately subsetted WOFF2 with required language coverage. Split noninitial screens/modals from the initial bundle. Evaluate a server-provided first feed only after checking the installed Next.js documentation and separating public data from personalized data. Trace document/server/database timing before changing deployment regions or caching authenticated responses.

**Acceptance:** Same typeface and visual appearance; smaller measured first-load resources; fewer loading dependencies; no personal data in shared caches. Re-run the same five-run baseline and report actual improvement.

### P1: Make chat delivery update the thread instead of reloading the inbox

**Evidence:** `components/chats.tsx` already appends eligible incoming text directly and shows outgoing text optimistically. However, every message also updates its conversation. The conversation subscription can then refresh the full chat snapshot. A visible chat also polls every 15 seconds even when Realtime is healthy. The send endpoint performs authentication, a mutation RPC and a snapshot RPC in sequence, and a pending mutation prevents sending the next message until completion.

**Next change:** Return a small authoritative send acknowledgment; reconcile it with the stable client ID; update the affected message, room preview and unread count locally. Coalesce event-triggered loads, scope subscriptions appropriately and make fallback polling depend on connection health. Permit a bounded outgoing queue with retry and ordering protections.

**Acceptance:** Immediate outgoing feedback; no duplicate messages after retry; ordinary incoming text does not reload the whole inbox; drafts survive errors; reconnect and membership changes restore correct permissions. Measure sender acknowledgment and two-client delivery separately on local fixtures, then on two real phones. Authenticated production delivery latency was not measured in this audit.

### P1: Profile search/input rendering before adding more UI

**Evidence:** Search debounce and stale-response protection already exist, and focus remained stable in the live checks. Mobile interaction samples nevertheless reached 704-1,264 ms. The application supplies a broad context value to screens and take cards, so typing can propagate renders beyond the input. That is a profiling hypothesis, not a proven attribution of the entire delay.

**Next change:** Record a React/browser performance trace, isolate urgent input state from result rendering, and reduce unnecessary card/context updates. Maintain the current result list while a newer request is pending. Preserve the existing pagination race protections.

**Acceptance:** Responsive typing under the same CPU throttle; latest query wins under delayed/out-of-order responses; partial loading feedback only. Establish real-user INP before claiming the field target is met.

### P2: Serve image sizes appropriate to where they appear

**Evidence:** Feed photos use ordinary image elements without responsive source sets or intrinsic dimensions. Upload processing can produce a 1600px image that also serves much smaller avatar slots. The recent high-resolution Google profile-header fix should be retained.

**Next change:** Add reserved aspect ratios and responsive variants for feed images and avatar sizes, retaining a sufficiently large source for profile headers and share cards. Verify mobile crops, Google avatars, uploads, gradient fallbacks and exported share images independently.

**Acceptance:** No visual regression or new shifts on image-heavy feeds; thumbnails no longer download header-sized photos; share images remain complete and readable.

### P2: Prevent empty featured selection from repeatedly taking a write lock

**Evidence:** `private.choose_featured()` already returns a valid daily selection without a lock. When no eligible reviewed recent take exists, it still enters the advisory-lock path on each invocation and has no negative-result cache.

**Next change:** Measure concurrent empty-selection behavior, then move selection to a controlled job or cache the empty outcome briefly. Preserve moderation rules and invalidation when an eligible take appears.

## Reliability and privacy checks

### P1 verification: Private-group membership deletion events

`components/chats.tsx` subscribes to all DELETE events on `public.conversation_members`; that table is in the Realtime publication and its primary key contains conversation/user IDs. Supabase documents that row-level security is not applied to DELETE events and that DELETE filtering is unavailable. This creates a metadata privacy concern separate from the existing SELECT policies. See [Supabase Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes).

This audit did not reproduce an outsider receiving an event: the local Docker database engine was unavailable. It is an unresolved risk, not a confirmed message-content leak. Before expanding groups, run an authorized-member/outsider test against the actual Realtime configuration. If reproduced, use authorized private channels or another narrowly authorized invalidation mechanism. A client-side event filter is not a security boundary. Check that removed members stop receiving subsequent events as well as losing snapshot access.

### P2: Browser navigation and long-lived sessions

Most navigation uses an in-memory trail and `history.replaceState`; there is no equivalent browser-history entry for each screen. Test Android Back, browser Back/Forward, refresh, shared take links and group invite links. Add coherent URLs/history while retaining scroll and drafts. Also exercise Realtime reconnect, token refresh, background/resume and expired-session recovery; the current chat UI does not expose connection health.

### P2: Production visibility and operational evidence

Structured, sanitized server error references and a diagnostics endpoint exist. The repository does not currently collect real-user Web Vitals, enforce performance budgets or show evidence of automated latency/error alerts. The hosted-readiness workflow is manual, not scheduled. Backup instructions exist, but this audit did not verify a completed restore or external monitoring settings.

Add privacy-conscious field metrics and server timing before promising performance gains. Configure uptime/error/latency alerts and verify their delivery. Rehearse database plus uploaded-media restoration. Review distributed abuse limits: the extra application Auth limiter is process-local, although Supabase also enforces its own Auth limits.

## Product gaps worth a small feature batch

1. **Full people search:** Current matching filters the already fetched directory, not all eligible accounts. The directory includes a limited selection plus relevant authors/profiles; it is not exhaustive. Add a paginated server-side people search respecting blocks and suspension.
2. **Paginated chat inbox:** Conversation snapshots cap the room list at 50 without an inbox continuation path. Keep bounded pages and add a cursor so older conversations remain reachable.
3. **Conversation mute and notification controls:** Let people quiet busy groups and choose relevant alerts. Push notifications should follow a verified delivery/permissions design, rather than being added before chat reliability is established.

Existing follower Activity, Follow back, group voting, saved takes, retry-safe outgoing messages and share cards do not need to be rebuilt. Recheck their cross-screen consistency during the reliability phase.

## Checks completed and limits

| Check | Result |
| --- | --- |
| TypeScript, `npm run check` | Passed |
| `npm audit --omit=dev` | No known production dependency advisories reported; not a complete security assessment |
| Fresh public production browsing | Five runs; no observed uncaught page errors |
| Production health, policy pages and font route | Passed `scripts/launch-check.mjs` |
| Hosted Google provider and immediate email signup configuration | Passed read-only configuration checks; no new consent/email-delivery test |
| `npm test` | 19 passed; 3 database-dependent tests failed to connect to local Supabase (`fetch failed`) |
| New authenticated chat, outsider-event and integration checks | Not completed: Docker Desktop launched, but its Linux database engine remained unavailable |
| Real phones, slow/offline uploads, production authenticated flows, backup restore, alert delivery, concurrent load | Not verified by this audit |

The three connection failures are not evidence that those features fail in production. They also cannot be counted as passing integration tests. Existing CI starts local Supabase and runs broader account/profile/conversation/connection/readiness/browser checks; its presence is not a fresh passing result from this audit.

## Recommended implementation sequence

1. Restore the isolated database test environment and resolve the group-event privacy question.
2. Remove duplicate/unrelated requests and reduce initial font/JavaScript work.
3. Reduce chat snapshot reloads; improve the send queue and reconnect recovery.
4. Profile search and image-heavy screens; tune rendering and image delivery from measurements.
5. Re-run functional, privacy and performance checks; add field metrics and release thresholds.
6. Add full people search, inbox pagination and conversation controls as a small feature batch.

Maintain the existing design throughout. Keep page-load/content entrance animations disabled and keep the intended button, vote, modal and glass-navigation interactions.

## Implementation progress: first performance batch

The initial audit above describes revision `3a24f72`; it is retained as the baseline. The following changes are now implemented:

- The first successful Realtime subscription no longer repeats the initial feed request. A channel rejoin still refreshes missed changes.
- Simultaneous focus/event refreshes do not cancel and restart an already running page fetch. Cancellation also reaches additional pages, and requests retain a timeout.
- A signed-in handle no longer changes the feed request key. Chats and account settings do not trigger unrelated public-feed reads.
- Profile, Chat, supporting screens and modals are loaded on demand. The existing application chrome stays visible with a small static loading indicator.
- The same complete variable font is served as a preloaded WOFF2: 229,740 bytes versus the original 537,244-byte TTF. This is a 57% reduction in file size; the original TTF's observed encoded network size was already smaller, so the wire saving is lower. No glyphs or axes were removed.

Eight isolated browser checks pass across desktop and mobile: initial request count, reconnect catch-up, no feed read on opening Chats, deferred Profile/sign-in, coalesced focus updates, retained content and matching original/converted font metrics across weights and scripts. These use controlled API/Realtime fixtures and do not substitute for database integration tests. The production build and TypeScript pass.

Docker initially blocked the database checks with a Windows socket startup error. Opening Docker directly from the Windows Start menu restored the engine. All 22 existing tests now pass, including the three previously blocked tests. The first local outsider probe denied private-group snapshot access and received no deletion event; stronger event-isolation checks and membership hardening are in progress.

The first follow-up live benchmark confirmed one initial state request in all five runs, but loading was slower than the original baseline (desktop about 4.65 s, simulated mobile 12.4-26.5 s). Smaller downloads alone are not a demonstrated loading-speed improvement. A CPU profile identified substantial time in navigation geometry reads and runtime displacement-map generation.

The navigation now uses the same precomputed refraction pixels and CSS grid positioning, removing its canvas generation and synchronous startup geometry reads. Button-triggered lens motion remains. Nine desktop/mobile browser checks pass; the desktop-only skip covers the hidden mobile lens. The profile, centered create button, refraction and resizing behavior are retained.

Next batch: complete private-group isolation checks, optimize chat snapshot/send behavior, then add complete people search, older-inbox pagination and conversation controls. The initial audit findings are not all fixed by these first performance changes.

## Chat delivery and private-group event batch

- Ordinary text sends use small, authoritative acknowledgments rather than a complete conversation snapshot. This is opt-in so older open browser tabs retain their expected response contract.
- Up to ten outgoing messages can queue while a request is pending. Text appears immediately; retries keep the same client ID. Acknowledgments preserve older loaded history and cannot replace a newer inbox preview with older content.
- Authorized incoming text updates the selected thread and inbox directly. Timestamp-only conversation events do not reload the snapshot. Polling is a fallback when Realtime is disconnected; reconnect and focus still reconcile state.
- Account changes remount Chat to discard the previous account's in-memory conversation state.
- Membership rows are removed from the Realtime publication. A separate, row-protected signal table notifies affected accounts about membership/role changes. Its primary key does not reveal a group/user relationship.

Verification: 24 app tests, the existing conversation integration suite, compact-send HTTP integration, release-readiness integration, and four rapid-send/retry desktop/mobile checks pass. The local Realtime privacy test includes a positive member control: the member receives permitted messages and signals, the outsider receives neither, and removal immediately prevents subsequent message delivery and snapshot access. Publication metadata confirms that only the signal table, not membership rows, is published. These local results are not a measurement of real-phone production delivery time.

The live loading target remains open: follow-up timings after the navigation change were still slow and variable under throttling (about 20-21 s on the three mobile samples). Do not infer a speedup from the download reduction or code changes alone. Current production routing also places functions in `iad1` while the verified database region is `eu-north-1`; co-location and server timing are the next performance checks.

The next deployment pins the single function region to Stockholm (`arn1`), matching the database's verified `eu-north-1` region. The original install/build commands and framework settings remain intact. Static resources continue to use Vercel's CDN. Feed responses expose aggregate `Server-Timing` durations to separate database/authentication work from network and rendering delays; no account IDs or message text enter these headers. Region guidance: [Vercel function regions](https://vercel.com/docs/functions/configuring-functions/region), [region codes](https://vercel.com/docs/regions).

Deployment status: the chat and private-membership batch above is tested locally but not yet deployed. Supabase returned HostedMutationConsentRequiredError and requires explicit confirmation before applying migration 202612120001 to production. Nothing was changed by that attempted production command. The function-region and feed-timing changes can deploy independently; chat timing ships with the pending chat batch.

## Phase 1 follow-up — December 12

Both production migrations (202612120001 and 202612120002) were applied after local verification. Search now uses a separate paginated query for public profile fields, with visibility filters. Conversation muting hides the inbox badge for the current account. Older inbox pages use a timestamp and ID cursor. Local tests include 53 rooms, per-member mute isolation, blocked and suspended profiles, and removal from a private group.

The home document starts one uncached feed request during parsing and hands it to the client. Votes show immediately and request a detail snapshot per take. Failed votes revert, and separate takes can settle out of order. The browser performance entry first-take measures navigation to the first frame callback after posts render. With NEXT_PUBLIC_ERROR_REPORTING=true, a 10% sample sends only duration and mobile layout flag to diagnostics. This is a lab and operational indicator, not field LCP or INP.

## Phase 7 - mobile performance, feed quality and reliability

Compared dfa99f4 with a3c7c47 on the public deployment. Each sample opened a fresh signed-out Edge context with a 390 by 844 viewport, no service worker, 4x CPU slowdown, 120 ms latency, 200,000 bytes/s down and 90,000 bytes/s up. Repeat with PLAYWRIGHT_CHANNEL set to msedge and run `node scripts/mobile-audit.mjs https://hot-take-cyan.vercel.app/`.

| Lab measurement | Before | After |
| --- | --- | --- |
| First take, three completed visits (ms) | 6901, 6749, 6491 | 5701, 5151, 5197 |
| Median first take | 6749 ms | 5197 ms |
| Feed request duration (ms) | 620, 537, 459 | 588, 386, 419 |
| Feed reads per completed Home visit | 1 | 1 |
| Resource transfer excluding HTML | 534 KiB | 373 KiB |
| Font transfer | 225 KiB | 62 KiB |
| Script transfer | 254 KiB | 255 KiB |

One additional post-deploy visit timed out waiting 30 seconds for a take. Its cause is unknown. A separate unthrottled check returned 19 cards, then three consecutive throttled visits each returned 19 with no uncaught page errors. The small sample does not establish field performance or tail reliability. First take uses the app's performance measure, not LCP. Resource totals include late scripts through 1.8 seconds after the card appeared. Deferring realtime moves script work off the initial render path. Different network response times also affect the result.

### Behavior and checks

- The Latin font retains variable weights, with the complete original WOFF2 for other scripts. Tested Latin, Greek and Cyrillic widths at four weights. The Amharic UI still relies on system coverage.
- A direct Explore visit skips the Home request. Failed refreshes keep feed order. Saved items get a repeat penalty while their topic can boost unread items. Hidden takes no longer add positive interest. History is per account on the current device. This tunes candidates already returned by the server. No cross-device model or database change was made.
- Room events during a pending action queue a catch-up read. New edits invalidate stale chat snapshots. With a 4x CPU slowdown and a simulated 1200 ms failing response, three local click-to-frame samples were 41/39/38 ms for a vote and 300/233/223 ms for a queued outgoing text. These measure UI feedback only. Measure actual delivery between two devices separately.
- TypeScript and production build passed. The isolated loading and chat browser suites passed 31 checks, with the mobile-only glass check skipped on desktop. Live signed-out checks verified Explore, Chats and offline fallback at 390 and 1440 pixels. The worker cached only two icons, the Latin font and the offline page.
- 24 Node tests passed. Six database tests and the original two database-backed install checks could not connect locally. Docker Desktop failed before starting the Linux engine while renaming its sailor-ingest socket. The isolated offline test and live signed-out checks above ran separately. No production accounts or data were used for mutation tests.
- After local Supabase recovers, run npm test, npm run test:privacy, npm run test:conversations, npm run test:chat-http, npm run test:readiness and the browser suite. Confirm private membership isolation and removed-member behavior, compare real two-phone delivery, investigate cold-start timeouts and inspect ranking query plans with representative load before expanding the beta.
