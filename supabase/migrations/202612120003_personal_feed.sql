create table private.feed_preferences(
 user_id uuid primary key references public.profiles on delete cascade,
 interests text[] not null default '{}', muted text[] not null default '{}',
 quiet text[] not null default '{}'
);
revoke all on private.feed_preferences from public,anon,authenticated;

alter function public.app_action(jsonb) set schema private;
alter function private.app_action(jsonb) rename to app_action_v6;
revoke all on function private.app_action_v6(jsonb) from public,anon,authenticated;
create function public.app_action(body jsonb) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare viewer uuid:=auth.uid(); topics text[]:=array['Dating','Food','Culture','Tech','Life','Music'];
 fav text[]; hidden text[]; silence text[];
begin
 if body->>'type'='preferences' then
  if viewer is null or not public.active_account() then raise exception 'Sign in to continue.';end if;
  if jsonb_typeof(body->'interests') is distinct from 'array' or jsonb_typeof(body->'muted') is distinct from 'array' or jsonb_typeof(body->'quiet') is distinct from 'array' then raise exception 'Invalid preferences.';end if;
  fav:=array(select distinct jsonb_array_elements_text(body->'interests'));
  hidden:=array(select distinct jsonb_array_elements_text(body->'muted'));
  silence:=array(select distinct jsonb_array_elements_text(body->'quiet'));
  if not (fav <@ topics and hidden <@ topics and silence <@ array['follow','reply','like','repost','featured','challenge','challenge_result','mind_changed']) or fav && hidden then raise exception 'Invalid preferences.';end if;
  insert into private.feed_preferences values(viewer,fav,hidden,silence)
  on conflict(user_id) do update set interests=excluded.interests,muted=excluded.muted,quiet=excluded.quiet;
 else perform private.app_action_v6(body);end if;
end$$;
revoke all on function public.app_action(jsonb) from public,anon;
grant execute on function public.app_action(jsonb) to authenticated;

-- Modify the selection before keyset pagination. Preserve existing visibility,
-- author, saved, search and following constraints and all downstream enrichment.
do $$
declare d text:=pg_get_functiondef('private.app_snapshot_v3(jsonb)'::regprocedure);
 firstpos int:=strpos(d,' eligible as(select p.*');
 lastpos int:=strpos(d,' case when sorting=''Following'' then greatest');
 edge text:=' page_window as materialized(';
begin
 if firstpos=0 or lastpos<=firstpos or strpos(d,edge)=0 or strpos(d,'1500')=0 then raise exception 'Review feed selection before migrating.';end if;
 d:=left(d,firstpos-1)||$new$
 prefs as materialized(select * from private.feed_preferences where user_id=uid),
 affinity as materialized(
  select p.category,least(12,count(*)*2) points from public.posts p
  join (select post_id from public.votes where user_id=uid union all select post_id from public.saves where user_id=uid) actions on actions.post_id=p.id
  where sorting='For you' and p.status='visible' and exists(select 1 from people where id=p.user_id) group by p.category
 ),
 candidates as(select p.*,u.handle,u.name,u.sample,u.pic,u.avatar,
 case when sorting in('Newest','Following') or scope in('profile','saved','detail') then 0::double precision
 else
  least(25,ln(1+p.vote_a+p.vote_d)*5)+least(18,ln(1+p.reply_count)*6)
  +20.0*least(p.vote_a,p.vote_d)/(4+p.vote_a+p.vote_d)
  +greatest(0,24-3*((now() at time zone 'UTC')::date-(p.created_at at time zone 'UTC')::date))
  -case when u.sample then 70 else 0 end
  +case when sorting='For you' then
   case when exists(select 1 from prefs where p.category=any(interests)) then 32 else 0 end
   +coalesce((select points from affinity where category=p.category),0)
   +case when exists(select 1 from public.follows where user_id=uid and target_id=p.user_id) then 16 else 0 end
   -case when exists(select 1 from public.votes where user_id=uid and post_id=p.id) then 8 else 0 end
   else 0 end
 end base_score,
$new$||substr(d,lastpos);
 d:=replace(d,edge,$new$
 eligible as(select c.*,case when sorting='For you' and scope='feed' then base_score
 - 9*(row_number() over(partition by user_id order by base_score desc,sort_time desc,id desc)-1)
 - 4*(row_number() over(partition by category order by base_score desc,sort_time desc,id desc)-1)
 else base_score end score
 from candidates c where scope not in ('feed','explore') or search_text<>'' or
 not exists(select 1 from prefs where c.category=any(muted))),
 page_window as materialized($new$);
 execute d;
end$$;

-- UTC day boundaries. Reuse the day's selection, including across app restarts.
create or replace function private.choose_featured() returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare d date:=(now() at time zone 'UTC')::date; pid text; owner uuid;
begin
 select f.post_id into pid from public.featured f join public.posts p on p.id=f.post_id join public.profiles u on u.id=p.user_id
 where f.day=d and p.reviewed and p.status='visible' and not u.suspended;
 if pid is not null then return pid;end if;
 select p.id,p.user_id into pid,owner from public.posts p join public.profiles u on u.id=p.user_id
 where p.reviewed and p.status='visible' and not u.suspended
 order by exists(select 1 from public.featured f where f.post_id=p.id and f.day>=d-6 and f.day<d),
 u.sample, p.created_at>=now()-interval '24 hours' desc,
 p.vote_a+p.vote_d+2*least(p.vote_a,p.vote_d)+p.reply_count desc,md5(p.id||d::text) limit 1;
 if pid is null then return null;end if;
 perform pg_advisory_xact_lock(728631);
 delete from public.featured f where f.day=d and not exists(select 1 from public.posts p join public.profiles u on u.id=p.user_id where p.id=f.post_id and p.reviewed and p.status='visible' and not u.suspended);
 insert into public.featured(day,post_id) values(d,pid) on conflict(day) do nothing;
 if found then perform private.notify(owner,null,'featured',pid,'Your take is Take of the Day.');end if;
 return (select post_id from public.featured where day=d);
end$$;

alter function public.app_snapshot(jsonb) set schema private;
alter function private.app_snapshot(jsonb) rename to app_snapshot_v8;
revoke all on function private.app_snapshot_v8(jsonb) from public,anon,authenticated;
create function public.app_snapshot(options jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb; pref private.feed_preferences; daily jsonb;
begin
 result:=private.app_snapshot_v8(options);
 select * into pref from private.feed_preferences where user_id=auth.uid();
 if coalesce(options->>'scope','feed')='feed' then
  select jsonb_build_object('id',p.id,'text',p.text,'sample',u.sample,'category',p.category,
   'endsAt',((now() at time zone 'UTC')::date+1)::timestamp at time zone 'UTC',
   'agree',p.base_a+p.vote_a,'disagree',p.base_d+p.vote_d,'replies',p.reply_count)
  into daily from public.posts p join public.profiles u on u.id=p.user_id
  where p.id=result->>'featuredId' and public.visible_post(p.id) and not(p.category=any(coalesce(pref.muted,'{}')));
 end if;
 return result||jsonb_build_object('preferences',jsonb_build_object(
 'interests',coalesce(pref.interests,'{}'),'muted',coalesce(pref.muted,'{}'),'quiet',coalesce(pref.quiet,'{}')),
 'daily',daily);
end$$;
revoke all on function public.app_snapshot(jsonb) from public;
grant execute on function public.app_snapshot(jsonb) to anon,authenticated;

-- Service-role-only Web Push delivery. Never expose subscription keys via snapshots.
create table public.push_devices(
 endpoint text primary key,user_id uuid not null references public.profiles on delete cascade,
 keys jsonb not null,created_at timestamptz not null default now()
);
create index push_devices_user on public.push_devices(user_id);
create table public.push_signing(id int primary key check(id=1),pair jsonb not null);
create table public.push_jobs(
 id text primary key references public.notifications on delete cascade,
 user_id uuid not null references public.profiles on delete cascade,
 actor_id uuid references public.profiles on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.push_devices enable row level security;
alter table public.push_signing enable row level security;
alter table public.push_jobs enable row level security;
revoke all on public.push_devices,public.push_signing,public.push_jobs from public,anon,authenticated;
grant select,insert,update,delete on public.push_devices,public.push_signing,public.push_jobs to service_role;
create function private.filter_activity()returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if exists(select 1 from private.feed_preferences where user_id=new.user_id and new.kind=any(quiet)) then return null;end if;
 return new;
end$$;
create trigger respect_activity_choices before insert on public.notifications for each row execute function private.filter_activity();
create function private.queue_activity()returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.kind in ('follow','reply','challenge','challenge_result','mind_changed','like','repost','featured') and exists(select 1 from public.push_devices where user_id=new.user_id) then
  insert into public.push_jobs(id,user_id,actor_id) values(new.id,new.user_id,new.actor_id);
 end if;
 return new;
end$$;
create trigger queue_activity after insert on public.notifications for each row execute function private.queue_activity();
revoke all on function private.queue_activity(),private.filter_activity() from public,anon,authenticated;
