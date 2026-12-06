# Profiles, chats and private groups

Google sign-in imports the account photo and suggests a readable handle. A welcome form lets people choose their display name and unique handle, or keep the suggestion with **Later**. This appears once. Email accounts choose these details at signup. An uploaded avatar takes priority over Google; accounts without a usable photo get a stable, personal soft gradient.

Signup includes the existing policy acknowledgement. Google onboarding links to Terms and Privacy. Existing accounts can post, upload and use social features without visiting a separate policy acceptance page. Historical acceptance records remain private.

## Conversations

- The navigation order is Home, Chats, Post, Explore, Profile, with Post centered. Your messages appear on the right; other members appear on the left. Chat timestamps use 12-hour time. Saved takes are accessible in Account settings.
- A direct conversation can be started, or receive new messages and public takes, only while both people follow each other. Unfollowing preserves history; blocking removes access to the direct conversation.
- Share a public take with **Share take → Send in chat**, then choose a conversation or mutual follower.
- Create a private group from Chats. Add mutual followers directly or generate a seven-day invite link. Admins can replace or revoke the link and remove members. Removed members cannot rejoin through an old link unless an admin adds them back.
- Group members can send text or post a **Private take** with Agree/Disagree voting. Group takes use separate message/poll tables and never enter public feeds, public profiles, public search, reposts or share-card routes.
- Only the creator can promote/demote admins or delete the whole group. Admins can rename groups and delete messages. Leaving transfers ownership when members remain; empty groups are deleted.

## Limits and privacy

Groups allow up to 100 members; creation can directly add up to 49 mutual followers. The inbox returns the latest 50 conversations and up to 100 mutual contacts. Messages are paginated in pages of 40. Text messages are limited to 1,000 characters; private takes to 200. Server-side rate limits apply.

Current members can read group history, including messages from before they joined. Invite previews reveal only the group name, identifier and member count, after sign-in. Invitation tokens are stored hashed and carried in URL fragments. Messages are stored on the service and are not end-to-end encrypted; members can copy or capture visible content. Individual group vote rows are readable only by their owner; totals are shared with group members.

RLS protects all five conversation tables. Authenticated clients cannot write directly to them. Database functions enforce mutual following, membership, blocking, admin privileges, vote ownership and server-generated authorship. Realtime subscriptions use those permissions; periodic/focus refreshes also remove access after membership changes.

## Verification

```powershell
npm run db:migrate
npm run check
npm run build
npm test
npm run test:accounts
npm run test:profiles
npm run test:conversations
npm run test:readiness
npm run test:e2e
```

These suites use disposable local fixtures and refuse hosted Supabase URLs. Browser tests cover desktop/mobile JPEG posting, welcome choices, gradient avatars, take sharing, direct messages, group invitations, voting and admin actions. Database tests additionally cover outsider access, denied direct writes, blocked/unfollowed accounts, vote changes, history pagination and group ownership transfer.

## Responsiveness

Search waits 300 ms after typing, retains focus and existing content, cancels obsolete requests, and prevents loading more pages against an outdated query. Background feed updates keep the current screen mounted. Chats render outgoing text immediately with Sending or Retry status, use stable client IDs to prevent duplicate retries, retain drafts during incoming updates, and refresh the newest messages without re-fetching loaded history. Read receipts return a small acknowledgement and do not trigger membership-update refresh loops. Incoming messages use authenticated Realtime with a 15-second fallback when needed. Activity includes current follower profiles and Follow back actions.

## Profile and navigation polish

Profiles use the account’s own photo as a clear full-width backdrop with a glass overlay; accounts without a usable photo retain their personal gradient. Icon-labeled account shortcuts provide Activity, People, Saved takes, Challenges and Account, with unread activity counts. Background loading uses a fixed 24-pixel indicator; account details reserve their space.

In-app Back restores the prior screen, feed filters, loaded pages and scroll position. Opening an activity item marks only that notification read. Activity is grouped by date and labeled by type. Chat history has date separators, Sent/Sending/Retry states and a New messages button while reading older messages.

Unfinished take text, topic and uploaded-photo paths, plus per-conversation text/private-take drafts, are stored in this browser tab’s session storage under the account ID. They survive screen changes and refreshes in that tab, clear after successful posting/sending or explicit discard, and clear on sign-out. Drafts are not synced between devices; closing the tab clears this storage. Unused retained uploads can remain until account deletion unless explicitly discarded.

## Profile connections and compact framing

The profile stats are Takes, Followers and Following. Followers/Following open a paginated list (50 accounts per page), with profile links and follow controls. The public list API omits suspended accounts and profiles blocked by the viewer. Unfollowing from your own Following list removes that row immediately.

The centered photo has a shorter header and fades into the profile surface at the bottom of the action row. The photo boundary is measured from the rendered buttons so it stays aligned after resizing. Mobile navigation is 54 pixels high and positioned above the browser’s reported bottom safe area; content padding leaves room for it. Page/content entrance animations remain disabled.
