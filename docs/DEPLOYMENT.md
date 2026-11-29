# Phase 4 deployment preparation

As of November 29, 2026, the hosted Supabase project is linked and all 10 database migrations have been applied without sample seeds. Read-only checks confirmed RLS on all 15 public tables, server table access, protected private policy records, blocked guest writes, the media bucket and six Realtime tables. The hosted database contains no profiles or takes. Vercel hosting, public app deployment, domain purchase and recurring monitoring have not been configured. The local app environment still points to local Supabase.

Hosted Auth settings were checked on November 29: Google and email sign-in are enabled, and signup email confirmation is disabled. The hosted server key passed the release-readiness probe. The project region is Stockholm (`eu-north-1`). End-to-end Google sign-in still needs the deployed app URL and a browser test.

The prepared path is **Vercel for Next.js + a separate hosted Supabase project**. also Docker remains an alternative. Your existing local accounts and data are preserved. The first hosted beta should start from migrations, without copying local sample content or user accounts.

## 1. Prepare the source and environment

Review and commit the project changes before importing the GitHub repository into Vercel. Keep `.env.local`, `.env.production.local`, credentials and backup exports out of Git. `.env.production.example` contains public contact details and placeholders for hosted configuration, with no credentials.

Copy `.env.production.example` to ignored `.env.production.local` and fill in hosted settings. The public operator is Basliel Mesfin Amare. Support and privacy contact are set to `baslielamare@gmail.com`.

For the current Vercel walkthrough, `.env.vercel.local` holds the hosted connection values privately without changing local app builds. It is ignored by Git and is not a standard Next.js environment filename. Keep Vercel system environment variables enabled; the app can use Vercel’s assigned domain on its first deployment. Set `HOTTAKES_PUBLIC_URL` explicitly when you want to pin a particular canonical origin. Never commit this file or paste its contents into chat.

Use distinct Supabase projects and environment values for previews and the eventual public release. Do not point branch previews or disposable test suites at production data.

```powershell
npm run deploy:check -- --env-file .env.production.local
```

This validates configuration without connecting to or deploying anything. It rejects local URLs, obvious placeholders, mismatched legacy key roles/project references, leaked server-key variable names, and incompatible upload limits. It does not verify key signatures, payment plans, SMTP, consent requirements, backups or cloud access protection.

`preview` permits incomplete public policy details with warnings. `beta` and `production` require the operator, data region and retention notice. Passing preflight alone is not approval to invite users; complete the beta checklist too.

## 2. Create and configure hosted Supabase

On the new-project form, enable the Data API, disable automatic API grants for new tables, and enable automatic RLS for new public tables. Skip the optional GitHub integration for this CLI migration workflow. The migrations explicitly enable RLS, set client permissions and grant server access without relying on automatic table grants.

When you are ready to use cloud services, create a separate Supabase project in your chosen data region. Save its URL, public publishable/anon key, server secret/service-role key and project reference in the appropriate host environment. The server key is needed for username sign-in, account deletion and readiness checks. Never prefix it with `NEXT_PUBLIC_`.

Apply migrations only after checking the target project. Use the CLI's own authentication and an environment-held database password; do not put credentials in commands or chat:

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push --dry-run --remote
```

Review the dry-run plan and project reference. The next command writes the reviewed migrations to that project:

```powershell
npx supabase db push --remote
```

Do not include the local sample seed. Do not reset a hosted database. Keep the migration history with the release. Migrations create the public media bucket, private account-policy records, permissions, Realtime publication, application functions and release-readiness probe.

## 3. Configure real accounts and email

In hosted Supabase Auth:

- Set the Site URL to the stable HTTPS beta app origin.
- Allow that origin's `/auth/callback` URL; add only deliberately used callback origins.
- Disable **Confirm email** in Supabase Auth’s Email provider settings. New email/password accounts sign in immediately. Keep recovery/email-change codes at six digits with a 600-second expiry.
- Copy the recovery and email-change templates from `supabase/templates/` into the matching Auth email templates. They use `{{ .Token }}` for password resets, deletion confirmation and recovery-email changes. Signup does not send a code.
- Configure a production SMTP provider and verify the sending domain as required by that provider. Test real delivery. The public Gmail support address is a contact address; it is not a Gmail password or an SMTP credential. A verified mail-sending domain can be different from the contact mailbox.
- Configure Google using a Web application OAuth client and the hosted Supabase redirect URI `https://YOUR_PROJECT.supabase.co/auth/v1/callback`. Store the Google client secret in hosted Supabase. See [Google setup](GOOGLE_AUTH.md).

Do not copy the entire local Auth config into production. Local Mailpit does not deliver real mail. A fresh hosted beta has no legacy alias accounts; keep secure hosted email-change defaults unless you deliberately migrate legacy accounts and test that process separately.

`HOTTAKES_PUBLIC_URL` optionally pins the canonical HTTPS app origin. On Vercel, leaving it blank uses the assigned production domain or the preview branch/deployment domain. Local Vercel development keeps the browser hostname. Enable access to Vercel system environment variables for this automatic setup; Docker needs an explicit origin. Google sign-in starts on that origin so proxy/internal hostnames do not break verifier cookies. HTTPS session cookies are marked Secure. If you change the canonical domain, update Supabase callback settings and the app environment together.

## 4. Import into Vercel

Import the existing GitHub repository with the Next.js framework preset. The checked-in `vercel.json` uses `npm ci` and runs deployment preflight before the build. Select Node.js 22.x in the project settings to match the tested major version.

Add the filled template values in the intended Preview/Production variable scopes. They must be available at build and runtime; `NEXT_PUBLIC_*` values and static policy contact text require a rebuild when changed. Google/SMTP secrets belong in Supabase, not this app's client environment.

The template sets `NEXT_PUBLIC_MAX_UPLOAD_MB=4`, below Vercel's default 4.5 MB request-body limit with multipart overhead. Local and Docker defaults stay at 5 MB. Vercel has an optional larger-body beta with additional requirements; this preparation does not enable it or assume a paid configuration.

Start with deployment protection enabled and verify an unapproved visitor cannot open the preview. Vercel Authentication may require testers to have Vercel accounts; protection choices and plan availability must be checked in your account. An unlisted URL is not an access-control boundary. Do not remove protection merely to make an automated health check pass.

If using an automation bypass secret, keep it server-side in `VERCEL_AUTOMATION_BYPASS_SECRET`. The hosted-check script sends it only to the app's configured origin, never to Supabase. The script does not follow cross-origin redirects.

## 5. Verify the hosted deployment

```powershell
npm run launch:check -- --env-file .env.production.local
```

This performs GET/HEAD checks only. It checks app readiness, policy routes, the bundled font and public Auth settings. It creates no accounts and posts no content. `/api/health` verifies the release schema, RLS, critical mutation permissions, private policy protection, media bucket and a valid server-role key, returning only `ok` or `unavailable`.

Then perform the real-phone acceptance tests in [BETA_CHECKLIST.md](BETA_CHECKLIST.md). Google consent, real mail delivery, Realtime, successful backups/restores and alert delivery cannot be proven by the local configuration checker.

## Docker alternative

The existing Dockerfile builds a standalone Next.js server. Pass public Supabase URL/key, public upload/diagnostics settings, and public policy/contact settings as its documented build arguments. Supply the server key and canonical app origin at runtime through a protected environment/secret mechanism. Never pass the server key as a build argument.

Put a TLS reverse proxy in front of port 4173, configure body-size/rate limits, and route `/api/health` for readiness. Build-time public variables must match runtime variables. The local Supabase Docker stack is a development setup, not the production backend blueprint.

## Local verification

Checked on November 28, 2026: TypeScript and the production build passed; 18 unit/database tests, three account/profile/readiness integration tests and six desktop/mobile browser cases passed. Browser coverage includes signup, voting, reports, policies, flat card styling and pagination during background updates. The mobile cases use browser emulation; real Safari/Android acceptance remains on the beta checklist.

The local launch checker reached health, policy and font routes. Deployment preflight rejected the placeholder template as intended. Media export integrity and failure handling were tested with fixtures; the CLI export was exercised in plan-only mode. No hosted launch, actual backup/restore drill, Google consent or external alert delivery is claimed by these checks.

## References

- [Vercel Next.js deployment](https://vercel.com/kb/guide/nextjs-on-vercel-vs-netlify)
- [Vercel environment variables](https://vercel.com/docs/environment-variables)
- [Vercel request limits](https://vercel.com/docs/functions/limitations), [larger-body beta](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib)
- [Deployment protection](https://vercel.com/docs/deployment-protection)
- [Supabase migration deployment](https://supabase.com/docs/guides/deployment/database-migrations)
- [Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod)
