-- Search public profile fields only. Literal matching avoids wildcard enumeration.
create function public.search_people(term text, after_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare q text:=lower(btrim(term)); result jsonb;
begin
 if auth.uid() is not null and not public.active_account() then raise exception 'Account unavailable.'; end if;
 if q is null or length(q) not between 1 and 100 then raise exception 'Invalid query.';end if;
 with candidates as materialized (
  select p.id,p.handle,p.name,p.avatar,p.google_avatar,p.sample from public.profiles p
  where not p.suspended and (after_id is null or p.id>after_id)
  and (strpos(lower(p.handle),q)>0 or strpos(lower(p.name),q)>0)
  and not private.blocked(auth.uid(),p.id) order by p.id limit 21
 ), page as (select * from candidates order by id limit 20)
 select jsonb_build_object('people',coalesce((select jsonb_agg(jsonb_build_object(
 'id',id,'name',name,'handle',handle,'avatar',avatar,'googleAvatar',google_avatar,'sample',sample
 ) order by id) from page),'[]'::jsonb),'hasMore',(select count(*)>20 from candidates)) into result;
 return result;
end$$;
revoke all on function public.search_people(text,uuid) from public;
grant execute on function public.search_people(text,uuid) to anon,authenticated;

create table private.inbox_mutes(
 conversation_id uuid not null,user_id uuid not null,primary key(conversation_id,user_id),
 foreign key(conversation_id,user_id) references public.conversation_members(conversation_id,user_id) on delete cascade
);
revoke all on private.inbox_mutes from public,anon,authenticated;
create function public.mute_conversation(room_id uuid, enabled boolean) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if enabled is null or not private.conversation_member(room_id) then raise exception 'Conversation unavailable.';end if;
 if enabled then insert into private.inbox_mutes values(room_id,auth.uid()) on conflict do nothing;
 else delete from private.inbox_mutes where user_id=auth.uid() and conversation_id=room_id;end if;
end$$;
revoke all on function public.mute_conversation(uuid,boolean) from public,anon;
grant execute on function public.mute_conversation(uuid,boolean) to authenticated;

-- Keep the existing snapshot contract and visibility rules. An inbox cursor is
-- only used without a selected thread. Thread cursors continue to page messages.
do $$
declare
 d text:=pg_get_functiondef('public.conversation_snapshot(uuid,jsonb)'::regprocedure);
 anchor text:='where private.conversation_member(id)order by updated_at desc,id limit 50';
 fields text:=$a$'updatedAt',c.updated_at,'unread'$a$;
 finish text:='into result;return result;';
begin
 if strpos(d,anchor)=0 or strpos(d,fields)=0 or strpos(d,finish)=0 then raise exception 'Review conversation snapshot before migration.';end if;
 d:=replace(d,anchor,$r$where private.conversation_member(id) and
 (selected is not null or before_cursor is null or updated_at<(before_cursor->>'time')::timestamptz
 or (updated_at=(before_cursor->>'time')::timestamptz and id>(before_cursor->>'id')::uuid))
 order by updated_at desc,id limit 51$r$);
 d:=replace(d,fields,$r$'updatedAt',c.updated_at,
 'muted',exists(select 1 from private.inbox_mutes where conversation_id=c.id and user_id=uid),
 'lastMessageId',(select m.id from public.conversation_messages m where m.conversation_id=c.id and not private.blocked(uid,m.user_id) order by m.created_at desc,m.id desc limit 1),
 'unread'$r$);
 d:=replace(d,finish,$r$into result;
 if selected is not null then
  result:=jsonb_set(result,'{selected,muted}',to_jsonb(exists(select 1 from private.inbox_mutes where conversation_id=selected and user_id=uid)));
 end if;
 if jsonb_array_length(result->'rooms')>50 then
  result:=(result #- '{rooms,50}') || jsonb_build_object('inboxCursor',jsonb_build_object('time',result#>>'{rooms,49,updatedAt}','id',result#>>'{rooms,49,id}'));
 end if;
 return result;$r$);
 execute d;
end$$;
