create schema if not exists private;

create table public.profiles (
 id uuid primary key, handle text unique not null check(handle ~ '^[a-z][a-z0-9_-]{2,31}$'),
 name text not null check(length(name) between 1 and 40), bio text not null default '' check(length(bio)<=120),
 role text not null default 'user' check(role in ('user','admin')), sample boolean not null default false,
 pic integer, suspended boolean not null default false, created_at timestamptz not null default now()
);
create table public.posts (
 id text primary key default gen_random_uuid()::text, user_id uuid not null references public.profiles,
 text text not null check(length(trim(text)) between 1 and 200), category text not null check(category in ('Dating','Food','Culture','Tech','Life','Music')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 status text not null default 'visible' check(status in ('visible','hidden','deleted')), reviewed boolean not null default false,
 base_a integer not null default 0, base_d integer not null default 0
);
create table public.votes(user_id uuid not null references public.profiles,post_id text not null references public.posts,side text not null check(side in ('agree','disagree')),primary key(user_id,post_id));
create table public.replies(id text primary key default gen_random_uuid()::text,user_id uuid not null references public.profiles,post_id text not null references public.posts,side text not null check(side in ('agree','disagree')),text text not null check(length(trim(text)) between 1 and 500),created_at timestamptz not null default now(),status text not null default 'visible' check(status in ('visible','hidden')),base_likes integer not null default 0);
create table public.likes(user_id uuid not null references public.profiles,reply_id text not null references public.replies,primary key(user_id,reply_id));
create table public.follows(user_id uuid not null references public.profiles,target_id uuid not null references public.profiles,primary key(user_id,target_id),check(user_id<>target_id));
create table public.blocks(user_id uuid not null references public.profiles,target_id uuid not null references public.profiles,primary key(user_id,target_id),check(user_id<>target_id));
create table public.saves(user_id uuid not null references public.profiles,post_id text not null references public.posts,primary key(user_id,post_id));
create table public.reports(id text primary key default gen_random_uuid()::text,user_id uuid not null references public.profiles,post_id text not null references public.posts,reply_id text references public.replies,reason text not null check(length(reason) between 1 and 300),status text not null default 'open' check(status in ('open','resolved','dismissed')),created_at timestamptz not null default now());
create table public.notifications(id text primary key default gen_random_uuid()::text,user_id uuid not null references public.profiles,actor_id uuid references public.profiles,kind text not null,post_id text references public.posts,text text not null,seen boolean not null default false,created_at timestamptz not null default now());
create table public.challenges(id text primary key default gen_random_uuid()::text,sender_id uuid not null references public.profiles,recipient_id uuid not null references public.profiles,post_id text not null references public.posts,created_at timestamptz not null default now(),unique(sender_id,recipient_id,post_id),check(sender_id<>recipient_id));
-- Picks are never exposed through table SELECT or Realtime. app_state reveals them only after an answer.
create table private.challenge_picks(challenge_id text primary key references public.challenges,sender_side text not null,recipient_side text);
create table public.mind_changes(id text primary key default gen_random_uuid()::text,user_id uuid not null references public.profiles,post_id text not null references public.posts,reply_id text not null references public.replies,from_side text not null,to_side text not null,created_at timestamptz not null default now());
create table public.featured(day date primary key,post_id text not null references public.posts);
create table private.actions(user_id uuid not null,kind text not null,created_at timestamptz not null default now());
create table public.moderation_log(id text primary key default gen_random_uuid()::text,admin_id uuid not null references public.profiles,target text,action text not null,created_at timestamptz not null default now());
create index posts_created_idx on public.posts(created_at desc);
create index replies_post_idx on public.replies(post_id);
create index votes_post_idx on public.votes(post_id);
create index notifications_owner_idx on public.notifications(user_id,created_at desc);
create index actions_rate_idx on private.actions(user_id,kind,created_at);
create index challenges_recipient_idx on public.challenges(recipient_id);

create function private.new_profile() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare h text:=lower(trim(new.raw_user_meta_data->>'handle')); n text:=trim(new.raw_user_meta_data->>'name');
begin
 if h is null or h !~ '^[a-z][a-z0-9_]{2,23}$' or h ~ '^(admin|system|sample)' or n is null or length(n) not between 1 and 40 then raise exception 'Invalid username or display name.'; end if;
 insert into public.profiles(id,handle,name) values(new.id,h,n);return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.new_profile();
create function private.blocked(a uuid,b uuid) returns boolean language sql stable security definer set search_path=public,pg_temp as $$select exists(select 1 from public.blocks where (user_id=a and target_id=b) or (user_id=b and target_id=a))$$;
create function public.is_moderator() returns boolean language sql stable security definer set search_path=public,pg_temp as $$select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and not suspended)$$;
create function public.visible_post(pid text) returns boolean language sql stable security definer set search_path=public,pg_temp as $$select exists(select 1 from public.posts p join public.profiles u on u.id=p.user_id where p.id=pid and p.status='visible' and not u.suspended and not private.blocked(auth.uid(),u.id))$$;
create function private.notify(owner uuid,actor uuid,k text,pid text,message text) returns void language plpgsql security definer set search_path=public,pg_temp as $$begin if owner is distinct from actor and not private.blocked(owner,actor) then insert into public.notifications(user_id,actor_id,kind,post_id,text) values(owner,actor,k,pid,message);end if;end$$;
create function private.rate(uid uuid,k text,max_count int,window_seconds int) returns void language plpgsql security definer set search_path=public,pg_temp as $$begin if (select count(*) from private.actions where user_id=uid and kind=k and created_at>now()-make_interval(secs=>window_seconds))>=max_count then raise exception 'Too many requests. Try again shortly.';end if;insert into private.actions(user_id,kind)values(uid,k);end$$;

create function private.choose_featured() returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare d date:=(now() at time zone 'UTC')::date; pid text; owner uuid;
begin
 perform pg_advisory_xact_lock(728631);
 delete from public.featured f where f.day=d and not exists(select 1 from public.posts p join public.profiles u on u.id=p.user_id where p.id=f.post_id and p.status='visible' and not u.suspended);
 select post_id into pid from public.featured where day=d;
 if pid is null then
 select p.id,p.user_id into pid,owner from public.posts p join public.profiles u on u.id=p.user_id
 cross join lateral(select count(*) filter(where side='agree') a,count(*) filter(where side='disagree') b from public.votes where post_id=p.id)v
 where p.reviewed and p.status='visible' and not u.suspended and p.created_at>now()-interval '24 hours'
 order by p.base_a+p.base_d+v.a+v.b+2*least(p.base_a+v.a,p.base_d+v.b) desc,p.created_at desc limit 1;
 if pid is not null then insert into public.featured(day,post_id)values(d,pid);perform private.notify(owner,null,'featured',pid,'Your take is Take of the Day.');end if;
 end if;return pid;
end$$;

create function public.app_state() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); me public.profiles; fid text; result jsonb;
begin
 select * into me from public.profiles where id=uid;
 if me.suspended then raise exception 'Account suspended.';end if;
 fid:=private.choose_featured();
 with people as(select * from public.profiles where not suspended and not private.blocked(uid,id)),
 ps as(select p.*,u.handle,u.name,u.sample,u.pic from public.posts p join people u on u.id=p.user_id where p.status='visible'),
 post_rows as(select jsonb_build_object(
 'id',p.id,'handle',p.handle,'name',p.name,'pic',p.pic,'text',p.text,'category',p.category,'sample',p.sample,
 'created',floor(extract(epoch from p.created_at)*1000),'time',case when now()-p.created_at<interval '1 hour' then 'just now' when now()-p.created_at<interval '24 hours' then floor(extract(epoch from now()-p.created_at)/3600)::text||'h' else floor(extract(epoch from now()-p.created_at)/86400)::text||'d' end,
 'a',p.base_a+(select count(*) from public.votes where post_id=p.id and side='agree' and user_id is distinct from uid),
 'd',p.base_d+(select count(*) from public.votes where post_id=p.id and side='disagree' and user_id is distinct from uid),
 'viral',p.base_a+p.base_d+(select count(*) from public.votes where post_id=p.id)>1000,
 'flips',(select count(*) from public.mind_changes where post_id=p.id),
 'replies',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',u.name,'side',r.side,'text',r.text,'userId',r.user_id,
 'likes',r.base_likes+(select count(*) from public.likes where reply_id=r.id and user_id is distinct from uid),
 'convinced',(select count(distinct user_id) from public.mind_changes where reply_id=r.id))order by r.created_at)
 from public.replies r join people u on u.id=r.user_id where r.post_id=p.id and r.status='visible'),'[]'::jsonb))obj,p.created_at from ps p)
 select jsonb_build_object(
 'user',case when me.id is null then null else jsonb_build_object('id',me.id,'handle',me.handle,'name',me.name,'bio',me.bio,'role',me.role,'sample',me.sample,'pic',me.pic)end,
 'users',coalesce((select jsonb_agg(jsonb_build_object('id',id,'handle',handle,'name',name,'bio',bio,'role',role,'sample',sample,'pic',pic))from people),'[]'::jsonb),
 'posts',coalesce((select jsonb_agg(obj order by created_at desc)from post_rows),'[]'::jsonb),
 'votes',coalesce((select jsonb_object_agg(post_id,side)from public.votes where user_id=uid),'{}'::jsonb),
 'likes',coalesce((select jsonb_agg(reply_id)from public.likes where user_id=uid),'[]'::jsonb),
 'saved',coalesce((select jsonb_agg(post_id)from public.saves where user_id=uid),'[]'::jsonb),
 'following',coalesce((select jsonb_agg(p.handle)from public.follows f join public.profiles p on p.id=f.target_id where f.user_id=uid),'[]'::jsonb),
 'blocked',coalesce((select jsonb_agg(p.handle)from public.blocks b join public.profiles p on p.id=b.target_id where b.user_id=uid),'[]'::jsonb),
 'bio',coalesce(me.bio,''),'featuredId',case when exists(select 1 from ps where id=fid)then fid else null end,
 'featuredCounts',coalesce((select jsonb_object_agg(handle,n)from(select u.handle,count(f.day)n from people u left join public.posts p on p.user_id=u.id left join public.featured f on f.post_id=p.id group by u.handle)t),'{}'::jsonb),
 'followerCounts',coalesce((select jsonb_object_agg(handle,n)from(select u.handle,count(f.user_id)n from people u left join public.follows f on f.target_id=u.id group by u.handle)t),'{}'::jsonb),
 'notifications',coalesce((select jsonb_agg(obj order by created_at desc)from(select jsonb_build_object('id',n.id,'text',n.text,'kind',n.kind,'seen',n.seen,'post_id',n.post_id,'created',floor(extract(epoch from n.created_at)*1000))obj,n.created_at from public.notifications n where n.user_id=uid and not private.blocked(uid,n.actor_id) and(n.post_id is null or exists(select 1 from ps where id=n.post_id))order by n.created_at desc limit 100)t),'[]'::jsonb),
 'challenges',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'sender_id',c.sender_id,'recipient_id',c.recipient_id,'post_id',c.post_id,'sender',s.name,'recipient',r.name,'sender_side',case when c.sender_id=uid or picks.recipient_side is not null then picks.sender_side else null end,'recipient_side',picks.recipient_side,'created',floor(extract(epoch from c.created_at)*1000))order by c.created_at desc)from public.challenges c join private.challenge_picks picks on picks.challenge_id=c.id join people s on s.id=c.sender_id join people r on r.id=c.recipient_id where(uid=c.sender_id or uid=c.recipient_id)and not private.blocked(c.sender_id,c.recipient_id)and exists(select 1 from ps where id=c.post_id)),'[]'::jsonb),
 'moderation',case when me.role='admin' then jsonb_build_object(
 'reports',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'post_id',r.post_id,'reply_id',r.reply_id,'handle',u.handle,'text',p.text,'reason',r.reason,'status',r.status)order by r.created_at desc)from public.reports r join public.profiles u on u.id=r.user_id join public.posts p on p.id=r.post_id),'[]'::jsonb),
 'pending',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'text',p.text,'handle',u.handle))from public.posts p join public.profiles u on u.id=p.user_id where not p.reviewed and p.status='visible'),'[]'::jsonb),
 'hidden',coalesce((select jsonb_agg(jsonb_build_object('id',id,'text',text))from public.posts where status='hidden'),'[]'::jsonb),
 'hiddenReplies',coalesce((select jsonb_agg(jsonb_build_object('id',id,'text',text,'post_id',post_id))from public.replies where status='hidden'),'[]'::jsonb),
 'users',coalesce((select jsonb_agg(jsonb_build_object('id',id,'handle',handle,'name',name,'role',role,'sample',sample,'suspended',suspended))from public.profiles where not sample),'[]'::jsonb),
 'log',coalesce((select jsonb_agg(t)from(select * from public.moderation_log order by created_at desc limit 50)t),'[]'::jsonb))else null end
 )into result;
 return result;
end$$;

create function public.app_action(body jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); me public.profiles;p public.posts;r public.replies;target public.profiles;
 kind text:=body->>'type';pid text:=body->>'postId';sid text:=body->>'side';rid text:=body->>'replyId';previous text;vote_side text;cid text;rep public.reports;decision text:=body->>'decision';content text;enabled boolean:=coalesce((body->>'enabled')::boolean,false);item record;
begin
 select * into me from public.profiles where id=uid;
 if uid is null or me.id is null or me.suspended then raise exception 'Sign in to continue.';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));perform private.rate(uid,'write',100,60);
 if pid is not null then select * into p from public.posts where id=pid;if not public.visible_post(pid)then raise exception 'Take unavailable.';end if;end if;
 case kind
 when 'post' then
 perform private.rate(uid,'post',5,3600);content:=trim(body->>'text');
 if content is null or length(content)not between 1 and 200 then raise exception 'Use 1–200 characters.';end if;
 if exists(select 1 from public.posts where user_id=uid and text=content and created_at>now()-interval '1 hour')then raise exception 'You already posted that take.';end if;
 insert into public.posts(user_id,text,category)values(uid,content,body->>'category');
 when 'vote' then
 if p.id is null or sid is null or sid not in('agree','disagree')then raise exception 'Choose a side.';end if;
 select side into previous from public.votes where user_id=uid and post_id=pid;
 if rid is not null then
 select * into r from public.replies where id=rid;
 if previous is null or previous=sid or r.id is null or r.post_id<>pid or r.side<>sid or r.status<>'visible' or private.blocked(uid,r.user_id)then raise exception 'Choose an argument on your new side.';end if;
 insert into public.mind_changes(user_id,post_id,reply_id,from_side,to_side)values(uid,pid,rid,previous,sid);
 perform private.notify(r.user_id,uid,'mind_changed',pid,me.name||' credited your argument for changing their mind.');end if;
 insert into public.votes(user_id,post_id,side)values(uid,pid,sid)on conflict(user_id,post_id)do update set side=excluded.side;
 for item in select c.* from public.challenges c join private.challenge_picks cp on cp.challenge_id=c.id where c.recipient_id=uid and c.post_id=pid and cp.recipient_side is null loop
 update private.challenge_picks set recipient_side=sid where challenge_id=item.id;
 perform private.notify(item.sender_id,uid,'challenge_result',pid,me.name||' answered your challenge.');end loop;
 when 'reply' then
 perform private.rate(uid,'reply',12,600);select side into vote_side from public.votes where user_id=uid and post_id=pid;
 if vote_side is null then raise exception 'Pick a side first.';end if;
 insert into public.replies(user_id,post_id,side,text)values(uid,pid,vote_side,trim(body->>'text'));
 perform private.notify(p.user_id,uid,'reply',pid,me.name||' replied to your take.');
 when 'like' then
 select * into r from public.replies where id=rid;
 if r.id is null or r.post_id is distinct from pid or r.status<>'visible' or private.blocked(uid,r.user_id)then raise exception 'Argument unavailable.';end if;
 if enabled then insert into public.likes values(uid,rid)on conflict do nothing;else delete from public.likes where user_id=uid and reply_id=rid;end if;
 when 'save' then
 if p.id is null then raise exception 'Take unavailable.';end if;
 if enabled then insert into public.saves values(uid,pid)on conflict do nothing;else delete from public.saves where user_id=uid and post_id=pid;end if;
 when 'follow','block' then
 select * into target from public.profiles where handle=body->>'handle';
 if target.id is null or target.id=uid then raise exception 'Profile unavailable.';end if;
 if kind='follow' then
 if target.suspended or private.blocked(uid,target.id)then raise exception 'Profile unavailable.';end if;
 if enabled then insert into public.follows values(uid,target.id)on conflict do nothing;if found then perform private.notify(target.id,uid,'follow',null,me.name||' followed you.');end if;else delete from public.follows where user_id=uid and target_id=target.id;end if;
 else
 if enabled then insert into public.blocks values(uid,target.id)on conflict do nothing;delete from public.follows where(user_id=uid and target_id=target.id)or(user_id=target.id and target_id=uid);else delete from public.blocks where user_id=uid and target_id=target.id;end if;end if;
 when 'report' then
 perform private.rate(uid,'report',8,3600);
 if p.id is null then raise exception 'Take unavailable.';end if;
 if rid is not null and not exists(select 1 from public.replies where id=rid and post_id=pid)then raise exception 'Argument unavailable.';end if;
 if exists(select 1 from public.reports where user_id=uid and post_id=pid and reply_id is not distinct from rid and status='open')then raise exception 'You already reported this.';end if;
 insert into public.reports(user_id,post_id,reply_id,reason)values(uid,pid,rid,trim(body->>'reason'));
 when 'delete' then
 if p.user_id is distinct from uid then raise exception 'You can only delete your own take.';end if;update public.posts set status='deleted',updated_at=now()where id=pid;
 when 'profile' then update public.profiles set bio=trim(body->>'bio')where id=uid;
 when 'challenge' then
 perform private.rate(uid,'challenge',10,3600);select * into target from public.profiles where handle=body->>'handle';select side into vote_side from public.votes where user_id=uid and post_id=pid;
 if vote_side is null then raise exception 'Pick your side before challenging a friend.';end if;
 if target.id is null or target.sample or target.suspended or target.id=uid or private.blocked(uid,target.id)then raise exception 'Choose another registered user.';end if;
 if exists(select 1 from public.challenges where sender_id=uid and recipient_id=target.id and post_id=pid)then raise exception 'You already sent this challenge.';end if;
 insert into public.challenges(sender_id,recipient_id,post_id)values(uid,target.id,pid)returning id into cid;
 insert into private.challenge_picks values(cid,vote_side,null);
 perform private.notify(target.id,uid,'challenge',pid,me.name||' challenged you. Pick a side to reveal their choice.');
 when 'read' then update public.notifications set seen=true where user_id=uid;
 when 'moderate' then
 if me.role<>'admin' then raise exception 'Moderator access required.';end if;
 if decision is null or decision not in('approve','hide','restore','dismiss','suspend','unsuspend')then raise exception 'Invalid decision.';end if;
 if decision in('approve','hide','restore')then
 if rid is null then update public.posts set status=case when decision='hide'then'hidden'else'visible'end,reviewed=true,updated_at=now()where id=body->>'targetId';
 else update public.replies set status=case when decision='hide'then'hidden'else'visible'end where id=rid;end if;end if;
 if decision in('suspend','unsuspend')then
 if body->>'targetId'=uid::text then raise exception 'You cannot suspend yourself.';end if;
 update public.profiles set suspended=decision='suspend' where id=(body->>'targetId')::uuid;
 -- Supabase sessions may still exist, but all app RPCs and table reads enforce suspended status.
 end if;
 if body->>'reportId' is not null then
 update public.reports set status=case when decision='dismiss'then'dismissed'else'resolved'end where id=body->>'reportId' returning * into rep;
 if rep.id is not null then perform private.notify(rep.user_id,uid,'report_result',null,case when decision='dismiss'then'Your report was reviewed; no action was taken.'else'Your report was reviewed and action was taken.'end);end if;end if;
 insert into public.moderation_log(admin_id,target,action)values(uid,coalesce(body->>'targetId',body->>'reportId'),decision);
 else raise exception 'Unknown action.';
 end case;
 -- Content updates serve as Realtime invalidations without exposing individual votes.
 if pid is not null then update public.posts set updated_at=clock_timestamp()where id=pid;end if;
end$$;

create function public.active_account()returns boolean language sql stable security definer set search_path=public,pg_temp as $$select auth.uid()is null or exists(select 1 from public.profiles where id=auth.uid()and not suspended)$$;
alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.votes enable row level security;
alter table public.replies enable row level security;
alter table public.likes enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.saves enable row level security;
alter table public.reports enable row level security;
alter table public.notifications enable row level security;
alter table public.challenges enable row level security;
alter table public.mind_changes enable row level security;
alter table public.featured enable row level security;
alter table public.moderation_log enable row level security;
create policy profiles_read on public.profiles for select using(public.active_account()and not suspended and not private.blocked(auth.uid(),id));
create policy posts_read on public.posts for select using(public.active_account()and public.visible_post(id));
create policy replies_read on public.replies for select using(public.active_account()and status='visible' and public.visible_post(post_id)and not private.blocked(auth.uid(),user_id));
create policy votes_own on public.votes for select to authenticated using(public.active_account()and user_id=auth.uid());
create policy likes_own on public.likes for select to authenticated using(public.active_account()and user_id=auth.uid());
create policy follows_own on public.follows for select to authenticated using(public.active_account()and user_id=auth.uid());
create policy blocks_own on public.blocks for select to authenticated using(public.active_account()and user_id=auth.uid());
create policy saves_own on public.saves for select to authenticated using(public.active_account()and user_id=auth.uid());
create policy reports_access on public.reports for select to authenticated using(public.active_account()and(user_id=auth.uid()or public.is_moderator()));
create policy notifications_own on public.notifications for select to authenticated using(public.active_account()and user_id=auth.uid()and not private.blocked(auth.uid(),actor_id));
create policy challenges_participant on public.challenges for select to authenticated using(public.active_account()and(sender_id=auth.uid()or recipient_id=auth.uid())and public.visible_post(post_id)and not private.blocked(sender_id,recipient_id));
create policy changes_own on public.mind_changes for select to authenticated using(public.active_account()and user_id=auth.uid());
create policy featured_read on public.featured for select using(public.active_account()and public.visible_post(post_id));
create policy moderation_admin on public.moderation_log for select to authenticated using(public.is_moderator());
-- All mutations go through the transactional action function. Clients cannot alter ownership, counts, roles, or choices directly.
revoke all on all tables in schema public from anon,authenticated;
grant select on all tables in schema public to anon,authenticated;
revoke all on all tables in schema private from public,anon,authenticated;
revoke execute on all functions in schema private from public,anon,authenticated;
-- Needed only by policies; neither function returns private rows.
grant usage on schema private to anon,authenticated;
grant execute on function private.blocked(uuid,uuid)to anon,authenticated;
revoke execute on function public.app_action(jsonb)from public,anon;
grant execute on function public.app_action(jsonb)to authenticated;
grant execute on function public.app_state()to anon,authenticated;
alter publication supabase_realtime add table public.posts,public.replies,public.notifications,public.challenges,public.profiles;
