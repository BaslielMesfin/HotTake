create table public.conversations(
 id uuid primary key default gen_random_uuid(),kind text not null check(kind in('direct','group')),
 name text not null default '' check(length(name)<=60),created_by uuid references public.profiles on delete set null,
 direct_key text unique,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check((kind='direct')=(direct_key is not null))
);
create table public.conversation_members(
 conversation_id uuid not null references public.conversations on delete cascade,user_id uuid not null references public.profiles on delete cascade,
 role text not null default 'member' check(role in('admin','member')),joined_at timestamptz not null default now(),last_read_at timestamptz not null default now(),primary key(conversation_id,user_id)
);
create table public.conversation_messages(
 id uuid primary key default gen_random_uuid(),conversation_id uuid not null references public.conversations on delete cascade,
 user_id uuid not null references public.profiles on delete cascade,kind text not null check(kind in('text','share','poll')),
 body text not null default '' check(length(body)<=1000),public_post_id text references public.posts on delete set null,
 deleted boolean not null default false,created_at timestamptz not null default clock_timestamp(),unique(id,conversation_id),
 check(deleted or kind='share' or length(trim(body))>0)
);
create table public.conversation_polls(
 id uuid primary key default gen_random_uuid(),message_id uuid unique not null,conversation_id uuid not null,
 agree_count int not null default 0 check(agree_count>=0),disagree_count int not null default 0 check(disagree_count>=0),
 foreign key(message_id,conversation_id)references public.conversation_messages(id,conversation_id)on delete cascade
);
create table public.conversation_votes(
 poll_id uuid not null references public.conversation_polls on delete cascade,user_id uuid not null references public.profiles on delete cascade,
 side text not null check(side in('agree','disagree')),created_at timestamptz not null default now(),primary key(poll_id,user_id)
);
create table private.group_invites(conversation_id uuid primary key references public.conversations on delete cascade,token_hash text unique not null,expires_at timestamptz not null);
create table private.group_bans(conversation_id uuid not null references public.conversations on delete cascade,user_id uuid not null references public.profiles on delete cascade,primary key(conversation_id,user_id));
revoke all on private.group_invites,private.group_bans from public,anon,authenticated;

create index conversation_members_user_idx on public.conversation_members(user_id,conversation_id);
create index conversation_messages_page_idx on public.conversation_messages(conversation_id,created_at desc,id desc);
create index conversation_votes_poll_idx on public.conversation_votes(poll_id);

create function private.mutual_followers(a uuid,b uuid)returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select a<>b and exists(select 1 from public.profiles where id=b and not sample and not suspended)
 and exists(select 1 from public.follows where user_id=a and target_id=b)and exists(select 1 from public.follows where user_id=b and target_id=a)and not private.blocked(a,b)
$$;
revoke all on function private.mutual_followers(uuid,uuid)from public,anon,authenticated;

create function private.conversation_member(cid uuid)returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select auth.uid()is not null and public.active_account()and exists(select 1 from public.conversation_members m join public.conversations c on c.id=m.conversation_id where c.id=cid and m.user_id=auth.uid()
 and(c.kind='group'or not exists(select 1 from public.conversation_members other where other.conversation_id=cid and other.user_id<>auth.uid()and private.blocked(auth.uid(),other.user_id))))
$$;
create function private.conversation_admin(cid uuid)returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select private.conversation_member(cid)and exists(select 1 from public.conversation_members where conversation_id=cid and user_id=auth.uid()and role='admin')
$$;
revoke all on function private.conversation_member(uuid),private.conversation_admin(uuid)from public,anon;
grant execute on function private.conversation_member(uuid),private.conversation_admin(uuid)to authenticated;

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.conversation_messages enable row level security;
alter table public.conversation_polls enable row level security;
alter table public.conversation_votes enable row level security;
revoke all on public.conversations,public.conversation_members,public.conversation_messages,public.conversation_polls,public.conversation_votes from anon,authenticated;
grant select on public.conversations,public.conversation_members,public.conversation_messages,public.conversation_polls,public.conversation_votes to authenticated;
grant select,insert,update,delete on public.conversations,public.conversation_members,public.conversation_messages,public.conversation_polls,public.conversation_votes to service_role;
create policy conversations_member_read on public.conversations for select to authenticated using(private.conversation_member(id));
create policy conversation_members_read on public.conversation_members for select to authenticated using(private.conversation_member(conversation_id));
create policy conversation_messages_read on public.conversation_messages for select to authenticated using(private.conversation_member(conversation_id)and not private.blocked(auth.uid(),user_id));
create policy conversation_polls_read on public.conversation_polls for select to authenticated using(private.conversation_member(conversation_id)and exists(select 1 from public.conversation_messages m where m.id=message_id and not m.deleted and not private.blocked(auth.uid(),m.user_id)));
create policy conversation_votes_own on public.conversation_votes for select to authenticated using(user_id=auth.uid()and exists(select 1 from public.conversation_polls p where p.id=poll_id and private.conversation_member(p.conversation_id)));

create function private.conversation_changed()returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin update public.conversations set updated_at=clock_timestamp()where id=coalesce(new.conversation_id,old.conversation_id);return null;end$$;
create trigger conversation_message_changed after insert or update on public.conversation_messages for each row execute function private.conversation_changed();
revoke all on function private.conversation_changed()from public,anon,authenticated;
create function private.conversation_vote_count()returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if tg_op<>'INSERT'then update public.conversation_polls set agree_count=agree_count-case when old.side='agree'then 1 else 0 end,disagree_count=disagree_count-case when old.side='disagree'then 1 else 0 end where id=old.poll_id;end if;
 if tg_op<>'DELETE'then update public.conversation_polls set agree_count=agree_count+case when new.side='agree'then 1 else 0 end,disagree_count=disagree_count+case when new.side='disagree'then 1 else 0 end where id=new.poll_id;end if;return null;
end$$;
create trigger conversation_poll_vote_count after insert or update or delete on public.conversation_votes for each row execute function private.conversation_vote_count();
revoke all on function private.conversation_vote_count()from public,anon,authenticated;

create function private.conversation_member_left()returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare next_owner uuid;
begin
 if not exists(select 1 from public.conversations where id=old.conversation_id and kind='group')then return null;end if;
 select m.user_id into next_owner from public.conversation_members m join public.profiles p on p.id=m.user_id where m.conversation_id=old.conversation_id and not p.suspended order by(m.role='admin')desc,m.joined_at,m.user_id limit 1;
 if next_owner is null then delete from public.conversations where id=old.conversation_id;
 else
  update public.conversations set created_by=next_owner where id=old.conversation_id and(created_by=old.user_id or created_by is null);
  update public.conversation_members set role='admin'where conversation_id=old.conversation_id and user_id=next_owner and not exists(select 1 from public.conversation_members where conversation_id=old.conversation_id and role='admin');
 end if;return null;
end$$;
create trigger conversation_member_left after delete on public.conversation_members for each row execute function private.conversation_member_left();
revoke all on function private.conversation_member_left()from public,anon,authenticated;

create function public.conversation_invite(token text)returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare room public.conversations;
begin
 if auth.uid()is null or not public.active_account()then raise exception 'Sign in to join this group.';end if;
 if token!~'^[a-f0-9]{64}$'then raise exception 'This invite is invalid or expired.';end if;
 select c.* into room from public.conversations c join private.group_invites i on i.conversation_id=c.id where i.token_hash=encode(sha256(convert_to(token,'UTF8')),'hex')and i.expires_at>now()and c.kind='group';
 if room.id is null or private.blocked(auth.uid(),room.created_by)or exists(select 1 from private.group_bans where conversation_id=room.id and user_id=auth.uid())then raise exception 'This invite is invalid or expired.';end if;
 return jsonb_build_object('id',room.id,'name',room.name,'memberCount',(select count(*)from public.conversation_members where conversation_id=room.id));
end$$;
revoke all on function public.conversation_invite(text)from public,anon;
grant execute on function public.conversation_invite(text)to authenticated;

create function public.conversation_action(body jsonb)returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid();kind text:=body->>'type';cid uuid:=nullif(body->>'conversationId','')::uuid;target uuid:=nullif(body->>'userId','')::uuid;room public.conversations;pair text;mid uuid;poll public.conversation_polls;msg public.conversation_messages;token text;member uuid;group_name text:=trim(body->>'name');content text:=trim(coalesce(body->>'text',''));result jsonb:='{}';invitation jsonb;
begin
 if uid is null or not public.active_account()then raise exception 'Sign in to continue.';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,40));
 if kind='start-direct'then
  if not private.mutual_followers(uid,target)then raise exception 'Follow each other to start a chat.';end if;
  pair:=least(uid::text,target::text)||':'||greatest(uid::text,target::text);perform pg_advisory_xact_lock(hashtextextended(pair,41));
  select id into cid from public.conversations where direct_key=pair;
  if cid is null then
   perform private.rate(uid,'new-chat',20,3600);
   insert into public.conversations(kind,created_by,direct_key)values('direct',uid,pair)returning id into cid;
   insert into public.conversation_members(conversation_id,user_id)values(cid,uid),(cid,target);
  end if;return jsonb_build_object('conversationId',cid);
 elsif kind='create-group'then
  if length(coalesce(group_name,''))not between 1 and 60 then raise exception 'Use a group name with 1–60 characters.';end if;
  if jsonb_typeof(coalesce(body->'members','[]'))<>'array'or jsonb_array_length(coalesce(body->'members','[]'))>49 then raise exception 'Choose up to 49 mutual followers.';end if;
  perform private.rate(uid,'new-group',10,3600);
  insert into public.conversations(kind,name,created_by)values('group',group_name,uid)returning id into cid;
  insert into public.conversation_members(conversation_id,user_id,role)values(cid,uid,'admin');
  for member in select distinct value::uuid from jsonb_array_elements_text(coalesce(body->'members','[]'))loop
   if not private.mutual_followers(uid,member)then raise exception 'Only your mutual followers can be added directly.';end if;
   insert into public.conversation_members(conversation_id,user_id)values(cid,member)on conflict do nothing;
  end loop;return jsonb_build_object('conversationId',cid);
 elsif kind='join-group'then
  invitation:=public.conversation_invite(body->>'token');cid:=(invitation->>'id')::uuid;
  if(select count(*)from public.conversation_members where conversation_id=cid)>=100 then raise exception 'This group is full.';end if;
  insert into public.conversation_members(conversation_id,user_id)values(cid,uid)on conflict do nothing;return jsonb_build_object('conversationId',cid);
 end if;
 if not private.conversation_member(cid)then raise exception 'Conversation unavailable.';end if;
 select * into room from public.conversations where id=cid for update;
 if kind in('send','share','poll')then
  if room.kind='direct'and not exists(select 1 from public.conversation_members where conversation_id=cid and user_id<>uid and private.mutual_followers(uid,user_id))then raise exception 'Follow each other to send messages.';end if;
  perform private.rate(uid,'message',60,60);
  if kind='share'then
   if not public.visible_post(body->>'postId')then raise exception 'Take unavailable.';end if;
   insert into public.conversation_messages(conversation_id,user_id,kind,body,public_post_id)values(cid,uid,'share',left(content,1000),body->>'postId')returning id into mid;
  elsif kind='poll'then
   if room.kind<>'group'then raise exception 'Private takes belong in a group.';end if;
   if length(content)not between 1 and 200 then raise exception 'Write a take with 1–200 characters.';end if;
   insert into public.conversation_messages(conversation_id,user_id,kind,body)values(cid,uid,'poll',content)returning id into mid;
   insert into public.conversation_polls(message_id,conversation_id)values(mid,cid);
  else
   if length(content)not between 1 and 1000 then raise exception 'Write a message with 1–1000 characters.';end if;
   insert into public.conversation_messages(conversation_id,user_id,kind,body)values(cid,uid,'text',content)returning id into mid;
  end if;
 elsif kind='vote'then
  select * into poll from public.conversation_polls where id=nullif(body->>'pollId','')::uuid and conversation_id=cid;
  select * into msg from public.conversation_messages where id=poll.message_id and not deleted;
  if msg.id is null or private.blocked(uid,msg.user_id)or coalesce(body->>'side','')not in('agree','disagree')then raise exception 'Choose a side on an available group take.';end if;
  perform private.rate(uid,'group-vote',60,60);
  insert into public.conversation_votes(poll_id,user_id,side)values(poll.id,uid,body->>'side')on conflict(poll_id,user_id)do update set side=excluded.side;
 elsif kind='read'then update public.conversation_members set last_read_at=now()where conversation_id=cid and user_id=uid;
 elsif kind='delete-message'then
  select * into msg from public.conversation_messages where id=nullif(body->>'messageId','')::uuid and conversation_id=cid;
  if msg.id is null or(msg.user_id<>uid and not(room.kind='group'and private.conversation_admin(cid)))then raise exception 'You cannot delete this message.';end if;
  update public.conversation_messages set deleted=true,body='',public_post_id=null where id=msg.id;
 elsif room.kind<>'group'then raise exception 'This action is only available in groups.';
 elsif kind='leave-group'then delete from public.conversation_members where conversation_id=cid and user_id=uid;return '{}';
 elsif not private.conversation_admin(cid)then raise exception 'Group admin access required.';
 elsif kind='rename-group'then
  if length(coalesce(group_name,''))not between 1 and 60 then raise exception 'Use a group name with 1–60 characters.';end if;update public.conversations set name=group_name,updated_at=now()where id=cid;
 elsif kind='add-member'then
  if not private.mutual_followers(uid,target)then raise exception 'Only your mutual followers can be added directly.';end if;
  if(select count(*)from public.conversation_members where conversation_id=cid)>=100 then raise exception 'This group is full.';end if;
  delete from private.group_bans where conversation_id=cid and user_id=target;
  insert into public.conversation_members(conversation_id,user_id)values(cid,target)on conflict do nothing;
 elsif kind='remove-member'then
  if target=room.created_by or target=uid then raise exception 'Use Leave group for your own membership; the creator cannot be removed.';end if;
  if exists(select 1 from public.conversation_members where conversation_id=cid and user_id=target and role='admin')and room.created_by<>uid then raise exception 'Only the group creator can remove another admin.';end if;
  insert into private.group_bans values(cid,target)on conflict do nothing;delete from public.conversation_members where conversation_id=cid and user_id=target;
 elsif kind='set-admin'then
  if room.created_by<>uid or target=uid then raise exception 'Only the creator can change another member’s admin role.';end if;
  update public.conversation_members set role=case when body->>'enabled'='true'then 'admin'else 'member'end where conversation_id=cid and user_id=target;
 elsif kind='invite-link'then
  token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  insert into private.group_invites values(cid,encode(sha256(convert_to(token,'UTF8')),'hex'),now()+interval '7 days')on conflict(conversation_id)do update set token_hash=excluded.token_hash,expires_at=excluded.expires_at;
  result:=jsonb_build_object('inviteToken',token);
 elsif kind='revoke-invite'then delete from private.group_invites where conversation_id=cid;
 elsif kind='delete-group'then
  if room.created_by<>uid then raise exception 'Only the group creator can delete the group.';end if;delete from public.conversations where id=cid;return '{}';
 else raise exception 'Unknown conversation action.';
 end if;
 return result||jsonb_build_object('conversationId',cid);
end$$;
revoke all on function public.conversation_action(jsonb)from public,anon;
grant execute on function public.conversation_action(jsonb)to authenticated;

create function public.conversation_snapshot(selected uuid default null,before_cursor jsonb default null)returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid();result jsonb;room public.conversations;thread jsonb:='null';
begin
 if uid is null or not public.active_account()then raise exception 'Sign in to continue.';end if;
 if selected is not null then
  if not private.conversation_member(selected)then raise exception 'Conversation unavailable.';end if;
  select * into room from public.conversations where id=selected;
  with candidates as materialized(select m.* from public.conversation_messages m where m.conversation_id=selected and not private.blocked(uid,m.user_id)
   and(before_cursor is null or(m.created_at,m.id)<((before_cursor->>'time')::timestamptz,(before_cursor->>'id')::uuid))order by m.created_at desc,m.id desc limit 41),
  rows as(select * from candidates order by created_at desc,id desc limit 40)
  select jsonb_build_object('id',room.id,'kind',room.kind,'name',room.name,'createdBy',room.created_by,'admin',private.conversation_admin(room.id),
   'canSend',room.kind='group'or exists(select 1 from public.conversation_members where conversation_id=selected and user_id<>uid and private.mutual_followers(uid,user_id)),
   'members',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'handle',p.handle,'avatar',p.avatar,'googleAvatar',p.google_avatar,'role',m.role)order by(m.role='admin')desc,p.name)from public.conversation_members m join public.profiles p on p.id=m.user_id where m.conversation_id=selected),'[]'::jsonb),
   'messages',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'kind',m.kind,'text',m.body,'deleted',m.deleted,'userId',m.user_id,'name',p.name,'handle',p.handle,'avatar',p.avatar,'googleAvatar',p.google_avatar,'createdAt',m.created_at,
    'sharedTake',case when not m.deleted and public.visible_post(m.public_post_id)then(select jsonb_build_object('id',t.id,'text',t.text,'name',author.name,'category',t.category)from public.posts t join public.profiles author on author.id=t.user_id where t.id=m.public_post_id)else null end,
    'poll',case when not m.deleted and poll.id is not null then jsonb_build_object('id',poll.id,'agree',poll.agree_count,'disagree',poll.disagree_count,'side',(select side from public.conversation_votes where poll_id=poll.id and user_id=uid))else null end)order by m.created_at,m.id)from rows m join public.profiles p on p.id=m.user_id left join public.conversation_polls poll on poll.message_id=m.id),'[]'::jsonb),
   'hasMore',(select count(*)>40 from candidates),'nextCursor',(select jsonb_build_object('time',created_at,'id',id)from rows order by created_at,id limit 1))into thread;
 end if;
 select jsonb_build_object('selected',thread,
 'rooms',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'kind',c.kind,'name',case when c.kind='group'then c.name else coalesce(other.name,'Deleted account')end,'person',case when c.kind='direct'then jsonb_build_object('id',other.id,'name',other.name,'handle',other.handle,'avatar',other.avatar,'googleAvatar',other.google_avatar)else null end,
  'updatedAt',c.updated_at,'unread',(select count(*)from public.conversation_messages m where m.conversation_id=c.id and m.user_id<>uid and not m.deleted and not private.blocked(uid,m.user_id)and m.created_at>mine.last_read_at),'preview',(select case when m.deleted then 'Message deleted'when m.kind='poll'then 'Group take'when m.kind='share'then 'Shared a take'else left(m.body,80)end from public.conversation_messages m where m.conversation_id=c.id and not private.blocked(uid,m.user_id)order by m.created_at desc,m.id desc limit 1))order by c.updated_at desc,c.id)from(select * from public.conversations where private.conversation_member(id)order by updated_at desc,id limit 50)c join public.conversation_members mine on mine.conversation_id=c.id and mine.user_id=uid left join lateral(select p.* from public.conversation_members cm join public.profiles p on p.id=cm.user_id where cm.conversation_id=c.id and cm.user_id<>uid limit 1)other on c.kind='direct'),'[]'::jsonb),
 'mutuals',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'handle',p.handle,'avatar',p.avatar,'googleAvatar',p.google_avatar)order by p.name)from(select * from public.profiles where not sample and private.mutual_followers(uid,id)order by name,id limit 100)p),'[]'::jsonb)
 )into result;return result;
end$$;
revoke all on function public.conversation_snapshot(uuid,jsonb)from public,anon;
grant execute on function public.conversation_snapshot(uuid,jsonb)to authenticated;

alter publication supabase_realtime add table public.conversations,public.conversation_members,public.conversation_messages,public.conversation_polls;
