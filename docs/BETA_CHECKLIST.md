# Small beta checklist

Start with a small invited group. A suggested first round is 5–10 people on a mix of iPhone and Android devices. This is a test plan, not a claim that a hosted beta is already running.

## Before invitations

- [x] Operator: Basliel Mesfin Amare. Support/privacy contact: `baslielamare@gmail.com`.
- [ ] Choose the hosting/data region and retention policy; finish the public policies and obtain any necessary jurisdiction-specific review.
- [ ] Complete hosted configuration preflight and migrate the intended Supabase project without sample seeds.
- [ ] Protect the preview and test its access boundary in a signed-out/incognito browser.
- [ ] Configure SMTP and Google in Supabase; verify sender-domain authentication and real mail delivery.
- [ ] Grant moderator access only to designated registered accounts in the intended project.
- [ ] Choose a database backup/recovery plan, export media separately, and perform an isolated restore drill.
- [ ] Configure health monitoring and log alerts. Send a test alert to the chosen operator channel and confirm it arrives.
- [ ] Pass hosted checks and the phone acceptance cases below.

## Real-phone acceptance

Run with two different registered people, using separate phones/browsers:

- [ ] Create an email account and confirm it signs in immediately, without a verification screen or signup email.
- [ ] Sign in with email and username. Reset a password through real email and sign in with the new password.
- [ ] Complete Google sign-in on both phones. A new Google user can choose a name and handle, then post and upload without a later policy prompt.
- [ ] Publish a take without a photo and another with a photo. The 4 MB hosted limit is explained before submission.
- [ ] Upload/change a profile photo, edit name/username/bio, and sign in with the new username.
- [ ] Vote Agree/Disagree and change sides. Percentages and other people's updates remain correct across phones.
- [ ] Add arguments on both sides; test helpful votes and Load more arguments.
- [ ] Repost and undo it. A follower sees the original take with its original vote totals.
- [ ] Exercise feed/search/profile/saved pagination without duplicate loaded cards.
- [ ] Send a challenge; the sender's side stays hidden until the recipient answers.
- [ ] Report content, review it as a moderator with a decision note, and request one additional review as the reporter.
- [ ] Block an account and confirm signed-in content filtering. Public image URLs are not private files.
- [ ] Suspend/unsuspend a disposable account and verify reads/writes behave correctly.
- [ ] Delete a disposable account and confirm its authored content and uploaded images disappear.
- [ ] Check loading, errors, offline feedback, reduced motion, readable heading/buttons and glass-nav fallback on real Safari and Chrome.

## Run the beta

Keep a simple issue log with device/browser, the action, expected/actual result and an error reference if shown. Avoid collecting passwords, verification codes or unnecessary personal details. Review bug reports and moderation at least daily during the first round; designate a backup moderator before sharing more widely.

Ask testers whether they could find a discussion, pick a side, understand both arguments and decide to return. Track aggregate counts and manually recorded feedback first; this phase adds no advertising or behavioral analytics tracker.

Pause invitations for repeated signup/email failures, privacy leaks, broken voting, unhandled reports or failed backups. Use the rollback/recovery plan in [OPERATIONS.md](OPERATIONS.md).
