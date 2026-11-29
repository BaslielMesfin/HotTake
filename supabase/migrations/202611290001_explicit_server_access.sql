-- New hosted projects may disable automatic grants for public tables.
-- RLS bypass does not itself grant the server role access to those tables.
grant usage on schema public to service_role;
grant select, insert, update, delete on
 public.profiles, public.posts, public.votes, public.replies, public.likes,
 public.follows, public.blocks, public.saves, public.reports,
 public.notifications, public.challenges, public.mind_changes,
 public.featured, public.moderation_log, public.reposts
to service_role;
