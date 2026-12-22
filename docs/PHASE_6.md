# Growth and scaling

## Reading the dashboard

Open Profile → Account → Growth dashboard with an existing admin account. The app only requests metrics when the panel opens. The API requires a session, and the database checks the current admin role and active account on every call. No account is automatically promoted.

The 14 UTC calendar dates include today so the current week is incomplete. Contributors are distinct real accounts with visible public takes or replies. Signups count remaining non-suspended, non-sample profiles. Deleted or hidden content and suspensions can change historical counts. This is a measure of writing activity. It does not measure readers or votes.

The daily debate experiment compares “Join debate” with “Add your argument” using the last hexadecimal digit of the account ID. Odd digits get the second variant. All signed-in users see their assigned label when eligible to see the card. Only accounts created since migration and at least eight days old enter the comparison. The query considers the most recent 35 calendar days plus today. First-day writers contributed within 24 hours of signup. Returning writers contributed again during hours 24 through 192. Compare both first-day writers divided by eligible accounts and returning writers divided by eligible accounts before drawing conclusions. Assignment is measured without tracking impressions. Small samples and a changing user mix can distort results.

## Device support

Install HotTakes in Account or use the browser home-screen menu. The existing push worker caches a fixed set of public assets and provides a retry screen for offline home and take navigations. Increment the shell cache version when changing those assets. Posting, messaging and reading live data require connectivity. The Amharic beta covers core controls on this device. User posts stay in their original language.

Keep the web app as the primary release for now. It matches the fast update workflow and supports one codebase. Evaluate native iOS and Android clients if real device tests reveal persistent gaps in sharing, notifications, media handling or store discovery. Start with an installed web app trial on both platforms and record failures before funding a second client.

## Scaling checks

The dashboard limits its read period and loads on demand. The migration adds indexes for visible recent replies, real signups, topic browsing and creator spotlights. For larger communities, check actual execution plans and concurrent request latency before assuming the indexes have solved feed ranking costs. The personalized feed still scores candidates. A temporary local table with synthetic rows does not predict production response times.
