# Profiles, photos and reposts

Phase 2 adds editable display names, usernames, bios and profile photos. Open your profile and choose **Edit profile**, or use **Account → Edit profile**. Username changes retain the same Auth ID, votes, follows and posts. Sign-in continues to accept your new username or account email.

When creating a take, optionally upload a photo. Takes sit directly on the app background, separated by a thin line and spacing. Photos appear below the take text, above the vote buttons. Agree and Disagree results are visible before voting; both show 0% on takes with no votes. Reposting does not vote or copy a take: it keeps the original author and debate, adds it to your profile's Reposts tab and makes it eligible for your followers' Following feeds. Press Repost again to undo it. Each account can repost a take once.

On mobile, the top account row is removed. Community links live inside the profile page; the bottom glass navigation is preserved. Loading skeletons, page/list entrances and button feedback use CSS and the Web Animations API. Reduced-motion settings disable movement.

## Local upgrade

Start Docker Desktop, then run:

```powershell
npm run db:stop
npm run db:start
npm run db:migrate
npm run db:env
npm run dev:lan
```

The first start downloads the official Supabase Storage image. Stop/start preserves data. Do not reset the database. Restart existing app servers after upgrading.

## Photo handling

Photos are public, like the profiles and takes they illustrate. The authenticated app upload route accepts JPG, PNG or WebP up to 5 MB. It bounds the request stream, decodes the actual image, caps input pixels, rotates it, removes metadata and converts it to WebP at a maximum of 1600 pixels. SVG and arbitrary URLs are not accepted. Storage objects use a server-generated random path beneath the uploader's Auth ID. SQL checks ownership and existence before attaching a photo. Users cannot directly write the bucket through the public client.

Discarded uploads are removed on a best-effort basis if they have not been attached. Replaced older photos may remain in the owner's storage folder until account deletion; orphan cleanup scheduling is future operations work. Account deletion removes all files in that folder through the Storage API before erasing the Auth account and its database records. If storage cleanup fails, deletion stops so the user can retry. Media removal and Auth deletion span separate services and are not one transaction.

The `media` bucket and all new schema changes are provisioned by the migration. Enable Storage and apply these migrations on a hosted project too. Public image URLs remain accessible to anyone with the URL; blocking and moderation hide app content, rather than making public files private.

## Shared photos

Square and story exports draw the uploaded take photo behind a readable dark overlay. Export waits for the image to load; a failed photo load offers a retry. Chat shares retain a visible public take’s photo. Public take links publish Open Graph/Twitter metadata and a generated PNG preview. Those previews use anonymous database permissions and cannot show hidden, deleted or private-group takes. Accounts use their real uploaded/Google photo or a personal gradient; sample profiles always use gradients.

## Checks

```powershell
npm run check
npm run build
npm test
npm run test:accounts
npm run test:profiles
```

The profile integration test starts a temporary app server on port 4186. It verifies upload rejection, conversion, ownership, profile edits, renamed sign-in, background attachment, idempotent repost/undo, and media erasure. It creates and cleans up only its own local fixtures and refuses hosted database URLs.
