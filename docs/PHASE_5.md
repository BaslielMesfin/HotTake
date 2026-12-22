# Community release

Explore lists the six existing topics, with joined communities first. Topic membership is separate from feed preferences. Members may feature one of their latest 30 visible public takes per topic. Leaving removes the spotlight. Viewers see up to 30 member spotlights, with their own first. A profile feature is independent of membership and can be chosen from loaded authored takes. Sign in to see spotlights and creator features.

Group admins can write rules and pin a text message or poll. Group members see the board when opening the room. Reopen the room to refresh rules and pins. Deleted messages and blocked authors are excluded when reading the board. Group material never enters the public spotlight query.

Inbox flags persist per member and apply to loaded conversation pages. Archive is separate from mute. In-chat search filters loaded messages by text and sender. Load older messages to extend the search. Report and account filters apply to the existing moderation queue window.

## Verification

Apply 202612130001_community.sql before deploying. Run npm test with local Supabase and run the community browser spec against a production build. The cross-account tests require a loopback Supabase URL. Never use the production service role for fixture tests.
