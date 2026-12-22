create table private.topic_members(
 member uuid references public.profiles on delete cascade,
 topic text check(topic in ('Dating','Food','Culture','Tech','Life','Music')),
 spotlight text references public.posts on delete set null,
 updated timestamptz not null default now(),primary key(member,topic)
);
create index topic_members_recent on private.topic_members(topic,updated desc);
create table private.creator_pins(
 creator uuid primary key references public.profiles on delete cascade,
 post_id text not null references public.posts on delete cascade
);
create table private.group_boards(
 room uuid primary key references public.conversations on delete cascade,
 rules text not null default '' check(length(rules)<=400),
 pinned uuid references public.conversation_messages on delete set null
);
create table private.inbox_flags(
 room uuid, member uuid, flag text not null check(flag in ('pinned','archived')),
 primary key(room,member),foreign key(room,member) references public.conversation_members on delete cascade
);
revoke all on private.topic_members,private.creator_pins,private.group_boards,private.inbox_flags from public,anon,authenticated;

create function public.community(body jsonb) returns jsonb language plpgsql security definer
set search_path=public,pg_temp as $$
declare
 me uuid:=auth.uid(); op text:=body->>'op'; category_name text:=body->>'topic';
 cid uuid:=(body->>'room')::uuid; pid text:=body->>'post'; target uuid;
 mid uuid:=(body->>'message')::uuid;
begin
 if me is null or not public.active_account() then raise exception 'Sign in to continue.';end if;
 if op in ('inbox','flag') then
  if op='flag' then
   if not private.conversation_member(cid) then raise exception 'Conversation unavailable.';end if;
   if body->>'flag'='clear' then delete from private.inbox_flags where room=cid and member=me;
   else
    insert into private.inbox_flags values(cid,me,body->>'flag')
    on conflict(room,member) do update set flag=excluded.flag;
   end if;
  end if;
  return jsonb_build_object('flags',coalesce((select jsonb_object_agg(room,flag) from private.inbox_flags
   where member=me and private.conversation_member(room)),'{}'));
 elsif op in ('board','rules','pin') then
  if not private.conversation_member(cid) or not exists(select from public.conversations where id=cid and kind='group') then raise exception 'Group unavailable.';end if;
  if op<>'board' and not private.conversation_admin(cid) then raise exception 'Admins only.';end if;
  if op='rules' then
   insert into private.group_boards(room,rules) values(cid,trim(body->>'rules')) on conflict(room) do update set rules=excluded.rules;
  elsif op='pin' then
   if mid is not null and not exists(select from public.conversation_messages where id=mid and conversation_id=cid
     and not deleted and kind in ('text','poll') and not private.blocked(me,user_id)) then raise exception 'Message unavailable.';end if;
   insert into private.group_boards(room,pinned) values(cid,mid) on conflict(room) do update set pinned=excluded.pinned;
  end if;
  return coalesce((select jsonb_build_object('rules',b.rules,'message',m.id,'text',m.body)
    from private.group_boards b left join public.conversation_messages m on m.id=b.pinned and m.conversation_id=b.room
    and not m.deleted and not private.blocked(me,m.user_id) where b.room=cid),'{}');
 elsif op in ('creator','feature') then
  select id into target from public.profiles where handle=body->>'handle' and not suspended and not private.blocked(me,id);
  if target is null then raise exception 'Profile unavailable.';end if;
  if op='feature' then
   if target<>me then raise exception 'Only your own profile.';end if;
   if pid is null then delete from private.creator_pins where creator=me;
   elsif exists(select from public.posts where id=pid and user_id=me and public.visible_post(id)) then
    insert into private.creator_pins values(me,pid) on conflict(creator) do update set post_id=excluded.post_id;
   else raise exception 'Take unavailable.';end if;
  end if;
  return jsonb_build_object('pin',(select jsonb_build_object('id',p.id,'text',p.text) from private.creator_pins c join public.posts p on p.id=c.post_id
    where c.creator=target and p.user_id=target and public.visible_post(p.id)),
    'topics',(select jsonb_agg(t) from (select category,count(*) as total from public.posts where user_id=target and public.visible_post(id)
      group by category order by total desc,category limit 3)t));
 elsif op in ('topics','join','leave','spotlight') then
  if op='join' then
   insert into private.topic_members(member,topic) values(me,category_name) on conflict do nothing;
  elsif op='leave' then delete from private.topic_members where member=me and topic=category_name;
  elsif op='spotlight' then
   if pid is not null and not exists(select from public.posts where id=pid and user_id=me and category=category_name and public.visible_post(id))
    then raise exception 'Choose your own public take in this topic.';end if;
   update private.topic_members set spotlight=pid,updated=now() where member=me and topic=category_name;
   if not found then raise exception 'Join this community first.';end if;
  end if;
  return jsonb_build_object('topics',(select jsonb_agg(t) from (
   select topic,count(*) as total,bool_or(member=me) as joined from private.topic_members m join public.profiles u on u.id=m.member
    where not u.suspended and not private.blocked(me,member) group by topic)t),
   'posts',(select jsonb_agg(t) from (select p.id,p.text,u.handle,m.member=me as mine from private.topic_members m
    join public.posts p on p.id=m.spotlight and p.user_id=m.member and p.category=m.topic join public.profiles u on u.id=m.member
    where m.topic=category_name and public.visible_post(p.id) and not u.suspended and not private.blocked(me,m.member)
    order by (m.member=me) desc,m.updated desc limit 30)t),
   'choices',(select jsonb_agg(t) from (select id,text from public.posts where user_id=me and category=category_name and public.visible_post(id)
    order by created_at desc limit 30)t));
 end if;
 raise exception 'Unknown community action.';
end $$;
revoke all on function public.community(jsonb) from public,anon;
grant execute on function public.community(jsonb) to authenticated;
