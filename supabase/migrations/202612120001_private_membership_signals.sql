-- Send membership invalidations only to affected accounts. Do not publish the
-- membership table: its DELETE primary key includes both a group and a user ID.
create table public.conversation_events(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null unique references public.profiles on delete cascade,
 revision bigint not null default 1,
 updated_at timestamptz not null default clock_timestamp()
);
alter table public.conversation_events enable row level security;
revoke all on public.conversation_events from public,anon,authenticated;
grant select on public.conversation_events to authenticated;
grant all on public.conversation_events to service_role;
create policy conversation_events_own on public.conversation_events for select to authenticated
 using(user_id=auth.uid() and public.active_account());

create function private.signal_conversation_membership()returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare room_id uuid:=coalesce(new.conversation_id,old.conversation_id);
 affected_user uuid:=coalesce(new.user_id,old.user_id);
begin
 insert into public.conversation_events as event(user_id)
 select p.id from public.profiles p where p.id in(
  select m.user_id from public.conversation_members m where m.conversation_id=room_id
  union select affected_user
 )
 on conflict(user_id)do update set revision=event.revision+1,updated_at=clock_timestamp();
 return null;
end$$;
create trigger conversation_membership_signal after insert or delete or update of role on public.conversation_members
 for each row execute function private.signal_conversation_membership();

alter publication supabase_realtime add table public.conversation_events;
alter publication supabase_realtime drop table public.conversation_members;
