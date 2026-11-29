# Account setup and testing

New accounts use a real email, username, display name and password. Email signup signs in immediately without an email verification step. Recovery and email-change codes expire after ten minutes. Sign-in accepts either email or username. Password resets require an emailed code and a new password, then return you to sign-in.

## Local setup

Start Docker Desktop. To load the new email configuration on an existing installation:

```powershell
npm run db:stop
npm run db:start
npm run db:migrate
npm run db:env
npm run dev
```

Stopping and starting preserves database data. Do not use `db:reset` for this upgrade. Restart an already running app after updating its environment.

Open the local email inbox at http://127.0.0.1:54324 on the PC. Supabase captures development mail there; it does not deliver it to real inboxes. When testing the app on your phone, read the code on the PC and type it on the phone. Codes work across devices and do not require a localhost redirect.

## Existing accounts

When switching an existing database to immediate signup, accounts already awaiting confirmation remain pending in Supabase. An administrator must explicitly confirm the intended pending accounts once. The existing local pending account was updated when this setting changed; its profile, password and activity were preserved.

Existing username-only accounts keep their passwords, profiles and posts. In **Your account**, add an email with the current password, then verify the code sent to the new address. After verification, sign-in works with either the original username or the verified email. Password recovery is available once an email has been attached. An old account with neither its password nor a recovery email cannot use self-service recovery.

Google sign-in is implemented separately. Complete [Google setup](GOOGLE_AUTH.md) with your own credentials. Never paste the Google client secret into chat or commit it. Google consent and real delivery require your external configuration.

## Account deletion

Deletion requires typing the signed-in account's username and a code sent to its account email. Legacy accounts without a real email must confirm their current password instead. The server derives the account ID from the verified session; clients cannot choose another ID to delete.

Deletion permanently removes the Auth identity, profile, authored takes and replies, votes, saves, follows, blocks, challenges, persuasion records and related activity. Replies by other people on deleted takes are removed too. Foreign-key cascades and the Auth deletion trigger run in one database transaction; sample accounts are independent and are preserved. The destructive form explains the scope before submission.

## Verification

```powershell
npm run check
npm run build
npm test
npm run test:accounts
```

The account integration suite starts a temporary production server on port 4185 and uses the local Mailpit API on 54324. It creates unique temporary accounts, reads only their messages and deletes its own fixtures. It refuses hosted Supabase URLs. The database and inbox must be running; the production build must exist.

## Before hosting

Disable **Confirm email** in the hosted Supabase Email provider settings so signup returns a session immediately. Configure a production mail provider for password recovery, deletion confirmation and legacy recovery-email changes. Copy `supabase/templates/recovery.html` and `email-change.html` into the corresponding Auth email templates. These templates send codes rather than browser links; signup sends no email. Set OTP length to six digits and expiry to 600 seconds. For the legacy alias upgrade, only the new email is confirmed (`double_confirm_changes=false` locally), since the old alias cannot receive mail.

Apply all migrations, supply the server-only service-role key, and configure Google and the production callback allowlist. The service key supports private username-to-email resolution and account deletion; it must never be exposed through a public environment variable. Email addresses remain private Auth data, outside public profiles. Auth rate limits and an additional app-process request limit apply. Multi-instance abuse protection and production mail delivery belong to launch setup.

References: [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates), [password authentication](https://supabase.com/docs/guides/auth/passwords), [account deletion](https://supabase.com/docs/reference/javascript/auth-admin-deleteuser), and [local SMTP configuration](https://supabase.com/docs/guides/local-development/cli/config).
