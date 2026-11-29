# Beta operations: backups, alerts and recovery

## Responsibilities

The operator is Basliel Mesfin Amare. Choose a moderation owner and a backup contact before inviting people. The configured support/privacy mailbox is `baslielamare@gmail.com`. It is not automatically subscribed to any alerts by this repository. Set alert recipients in the chosen service and verify delivery.

## Database backups

Select a Supabase backup/recovery option appropriate to the hosted project's plan and required recovery window. Confirm what is included and how restoration works in that project. If using manual database exports, follow the current Supabase procedure and explicitly cover Auth identities, application/public data, the private schema and migration history; do not assume a default application-schema dump is a complete account backup.

Database backups do **not** contain the actual Storage image files. They contain storage metadata. Pair the database recovery plan with a separate media export and a tested restoration procedure. [Supabase backup documentation](https://supabase.com/docs/guides/platform/backups).

## Media export and verification

Create a protected parent backup location outside source control. Exports can contain personal images and user-ID paths. Encrypt off-site copies and limit access. The script refuses to overwrite an existing backup directory and never prints keys or filenames.

Plan an export without making network requests:

```powershell
npm run media:backup -- export --env-file .env.production.local --output outputs/backups/media-NEW-DATE
```

After reviewing the source project and new output folder, add `--run` to read media into that folder. Export while uploads/deletions are paused; this file-by-file export is not a point-in-time snapshot during concurrent writes.

```powershell
npm run media:backup -- export --env-file .env.production.local --output outputs/backups/media-NEW-DATE --run
npm run media:backup -- verify --output outputs/backups/media-NEW-DATE
```

The parent folder must already exist. A manifest is marked `incomplete` until every file has been downloaded. Verification checks relative paths, file sizes and SHA-256 hashes. A partial or corrupt export fails verification. A valid media manifest alone does not prove that the paired database backup is complete or restorable.

## Isolated restore drill

1. Create a separate disposable Supabase recovery project. Never rehearse by overwriting production.
2. Restore the selected database backup using Supabase's documented procedure. Confirm Auth and the private schema, roles/permissions and migration history are present.
3. Verify the paired media manifest. Re-upload each file to the `media` bucket using its original relative path and `image/webp` content type. Use a trusted operator tool and disable overwrites initially. Database metadata alone cannot recreate deleted image bytes.
4. Point a protected test deployment at the recovered project, using that project's keys and allowed callback origins.
5. Test account access, public/private visibility, voting, reports, images and Realtime. Compare expected record/object totals and verify recovered files against the manifest.
6. Record backup timestamps, missing items, recovery duration and the maximum data-loss window. Only then mark the backup plan tested. Dispose of the recovery project and copies according to the chosen retention policy.

## Monitoring

`/api/health` checks release schema/permissions, the media bucket and a working server key. It returns no account data. Monitor this endpoint from outside the host after deployment. Protected Vercel previews need an operator-held automation bypass secret; do not make the app public merely to bypass protection.

Server errors emit structured `hottakes_error` events with reference IDs. Collect these logs in the chosen hosting/logging service and alert on repeated errors and failed signups/uploads. `NEXT_PUBLIC_ERROR_REPORTING=true` enables limited browser error-category reports to this app; it does not install an external monitoring service or subscribe recipients.

The **Hosted readiness check** GitHub workflow is manual (`workflow_dispatch`). Before using it, create the `beta` environment and configure `HOTTAKES_MONITOR_URL`, `BETA_SUPABASE_URL`, `BETA_SUPABASE_ANON_KEY`, and an optional `VERCEL_AUTOMATION_BYPASS_SECRET`. It uses public Auth settings and HTTP reads, with no service-role key. GitHub workflow notifications depend on each account's notification settings. No recurring monitor has been enabled automatically.

## Incident and rollback

For an access/data issue, stop invitations and restrict deployment access while investigating. Save error references and release/migration versions without copying secrets into issue trackers. Verify the affected account/content scope before changing data.

Roll back application code through the hosting provider to a known compatible release. Database migrations are separate: rolling back code does not reverse schema/data changes. Prefer a forward corrective migration; use restoration only after choosing the data-loss window and reviewing the effect on Auth and uploaded files. Recheck policy, media and Realtime behavior after recovery.

If a server key is exposed, rotate it through Supabase, update the host environment, redeploy and check for misuse. Keep a release record linking the commit, migration versions, host deployment, backup timestamps and acceptance-test result.
