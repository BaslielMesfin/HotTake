# Google sign-in setup

The app includes Google OAuth through Supabase Auth with PKCE, automatic profiles, and the existing app session. Google credentials must be configured before the button can sign anyone in. Username/password sign-in continues to work.

## Hosted beta setup

For the current hosted project, use this exact **Authorized redirect URI** in a Google Cloud OAuth client of type **Web application**:

```text
https://yvzdbtxfqejptvhwuivv.supabase.co/auth/v1/callback
```

1. Open Google Auth Platform in your Google Cloud project for HotTakes. Configure branding with the app name `HotTakes` and support/developer contact `baslielamare@gmail.com`.
2. Choose an External audience. Start in Testing and add the Google accounts you will use for testing under Test users.
3. Use the basic `openid`, email and profile scopes. No Gmail, Drive or other API permissions are needed.
4. Create a Web application client, name it `HotTakes Web`, and add the hosted callback above under Authorized redirect URIs. The app uses redirects rather than Google's JavaScript sign-in library; JavaScript origins can remain empty while the hosted app URL is undecided.
5. In the hosted Supabase dashboard, open Authentication → Sign In / Providers → Google, enable Google, and save the client ID and client secret there. Keep the secret out of chat and Git. Keep nonce checking enabled.

Once Vercel gives the app a stable HTTPS URL, configure Supabase's Site URL and allow that app's `/auth/callback` return URL. The app uses Vercel’s assigned domain automatically when system environment variables are enabled, or you can pin the same origin with `HOTTAKES_PUBLIC_URL`. A complete Google sign-in test still requires the app to use the hosted Supabase environment; the current local app continues using local Supabase.

The following local instructions are optional and use a different callback. They are not needed for the hosted beta.

## Local setup (optional)

### 1. Create a Google OAuth client

Open https://console.cloud.google.com/auth/overview and select or create a project for HotTakes.

- Configure Google Auth Platform branding with the app name and support email.
- Choose an External audience for a public app. While the app is in Testing, add your own Google account under Test users.
- Create a client of type **Web application**.
- Add this **Authorized redirect URI** for the current local Supabase server:

```text
http://127.0.0.1:54321/auth/v1/callback
```

This is the Supabase callback, not the Next.js `/auth/callback` route. Our implementation uses redirect-based OAuth, so it does not need a Google One Tap JavaScript origin.

Copy the client ID and secret into the ignored `.env.local` file on your PC. Do not paste the secret into chat or commit it:

```dotenv
SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=your-id.apps.googleusercontent.com
SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=your-client-secret
```

Keep the existing Supabase URL and keys in that file.

### 2. Enable the local provider

```powershell
npm run auth:google:enable
npm run db:stop
npm run db:start
npm run db:migrate
```

The enable command checks the local credentials, switches on Google in `supabase/config.jsonc`, and keeps all credential values in environment variables. `db:start` loads `.env.local` so credentials reach the local Auth service. Stopping/starting services preserves data. Do not use `db:reset` for this setup.

Restart the app (`Ctrl+C`, then `npm run dev`). Open http://127.0.0.1:4173, choose Sign in, then Continue with Google. Both http://localhost:4173 and http://localhost:4174 are also allowed as app return addresses. The OAuth client secret is used by Supabase Auth, never sent to browser code.

### 3. Phone testing

The normal app works on the existing Wi-Fi preview. However, Google rejects a raw LAN IP such as `192.168.1.4` as its OAuth callback host. A local Supabase callback on that IP cannot complete Google sign-in from your phone. Use the desktop localhost preview to test Google now. For phone OAuth later, use hosted Supabase (its callback is HTTPS) or a deliberately configured HTTPS development address for Supabase, and allow the app's return URL in Supabase.

Do not replace the OAuth callback with localhost on the phone: localhost there refers to the phone, not the PC.

## Account behavior

A new Google account gets the Google display name and a unique `g_…` username. Email addresses and Google tokens are not copied into public profile rows. All new accounts get the ordinary user role. The profile trigger trusts the verified provider in Auth's protected app metadata, not editable user metadata. Existing username-only accounts use internal email aliases, so a Google login creates a separate account; usernames are never used to automatically merge accounts.

Denied consent, unavailable providers, missing codes, and failed code exchanges return to sign-in with an understandable error. Return paths are restricted to this app, and account suspension is checked after sign-in.

## Hosting later

For hosted Supabase, enable Google in the Supabase dashboard and register that project's `https://<project-ref>.supabase.co/auth/v1/callback` URI with Google instead. Allow the production app's `/auth/callback` URL in Supabase. Apply the profile migration. Keep the local client secret out of deployment bundles and source control.

Sources: https://supabase.com/docs/guides/auth/social-sign-in/auth-google and https://developers.google.com/identity/protocols/oauth2/web-server#uri-validation.
