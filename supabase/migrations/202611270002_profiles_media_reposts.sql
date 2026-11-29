alter table public.profiles add column avatar text;
alter table public.posts add column background text;
create table public.reposts(user_id uuid not null references public.profiles on delete cascade,post_id text not null references public.posts on delete cascade,created_at timestamptz not null default now(),primary key(user_id,post_id));
alter table public.reposts enable row level security;
create policy reposts_read on public.reposts for select using(public.active_account() and public.visible_post(post_id) and not private.blocked(auth.uid(),user_id) and exists(select 1 from public.profiles p where p.id=user_id and not p.suspended));
grant select on public.reposts to anon,authenticated;
alter publication supabase_realtime add table public.reposts;
create index reposts_post_idx on public.reposts(post_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)values('media','media',true,5242880,array['image/webp'])on conflict(id)do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/webp'];
-- Uploads pass through the app's authenticated image decoder, not direct client writes.
create function public.media_allow_upload()returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and not suspended)then raise exception 'Sign in to upload.';end if;
 perform private.rate(auth.uid(),'upload',20,3600);
end$$;
revoke all on function public.media_allow_upload()from public,anon;
grant execute on function public.media_allow_upload()to authenticated;
create function private.valid_media(path text,uid uuid)returns boolean language sql stable security definer set search_path=public,pg_temp as $$
 select path is null or (path ~ ('^'||uid::text||'/[a-f0-9-]+\.webp$')and exists(select 1 from storage.objects where bucket_id='media'and name=path))
$$;
revoke all on function private.valid_media(text,uuid)from public,anon,authenticated;

alter function public.app_action(jsonb) set schema private;
alter function private.app_action(jsonb) rename to app_action_v1;
revoke all on function private.app_action_v1(jsonb)from public,anon,authenticated;
create function public.app_action(body jsonb)returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid();me public.profiles;h text;n text;media text;pid text:=body->>'postId';enabled boolean:=coalesce((body->>'enabled')::boolean,false);
begin
 select * into me from public.profiles where id=uid;
 if me.id is null or me.suspended then raise exception 'Sign in to continue.';end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if body->>'type'='profile' then
  h:=lower(trim(coalesce(body->>'handle',me.handle)));n:=trim(coalesce(body->>'name',me.name));
  if h !~ '^[a-z][a-z0-9_]{2,23}$' or (h<>me.handle and h ~ '^(admin|system|sample)')then raise exception 'Use a 3–24 character username starting with a letter.';end if;
  if length(n)not between 1 and 40 or length(coalesce(body->>'bio',me.bio))>120 then raise exception 'Check your name and bio length.';end if;
  media:=case when body?'avatar' then nullif(body->>'avatar','')else me.avatar end;
  if not private.valid_media(media,uid)then raise exception 'Upload your own photo first.';end if;
  perform private.rate(uid,'profile',20,3600);
  if exists(select 1 from public.profiles where handle=h and id<>uid)then raise exception 'That username is taken.';end if;
  update public.profiles set handle=h,name=n,bio=coalesce(trim(body->>'bio'),me.bio),avatar=media where id=uid;
 elsif body->>'type'='background' then
  if not exists(select 1 from public.posts where id=pid and user_id=uid and status='visible')then raise exception 'You can only edit your own take.';end if;
  media:=nullif(body->>'background','');if not private.valid_media(media,uid)then raise exception 'Upload your own background first.';end if;
  perform private.rate(uid,'background',20,3600);
  update public.posts set background=media,updated_at=clock_timestamp()where id=pid;
 elsif body->>'type'='repost' then
  if not public.visible_post(pid)then raise exception 'Take unavailable.';end if;
  if exists(select 1 from public.posts where id=pid and user_id=uid)then raise exception 'Your take already appears on your profile.';end if;
  perform private.rate(uid,'repost',30,3600);
  if enabled then insert into public.reposts(user_id,post_id)values(uid,pid)on conflict do nothing;
  else delete from public.reposts where user_id=uid and post_id=pid;end if;
  update public.posts set updated_at=clock_timestamp()where id=pid;
 else
  if body->>'type'='post' then
   media:=nullif(body->>'background','');if not private.valid_media(media,uid)then raise exception 'Upload your own background first.';end if;
  end if;
  perform private.app_action_v1(body);
  if body->>'type'='post' and media is not null then
   update public.posts set background=media where user_id=uid and text=trim(body->>'text')and created_at=now();
  end if;
 end if;
end$$;
revoke all on function public.app_action(jsonb)from public,anon;
grant execute on function public.app_action(jsonb)to authenticated;

alter function public.app_state()set schema private;
alter function private.app_state()rename to app_state_v1;
revoke all on function private.app_state_v1()from public,anon,authenticated;
create function public.app_state()returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;uid uuid:=auth.uid();
begin
 result:=private.app_state_v1();
 result:=jsonb_set(result,'{users}',coalesce((select jsonb_agg(u.value||jsonb_build_object('avatar',p.avatar))from jsonb_array_elements(result->'users')u join public.profiles p on p.id=(u.value->>'id')::uuid),'[]'));
 if result->'user'<>'null'::jsonb then result:=jsonb_set(result,'{user}',result->'user'||jsonb_build_object('avatar',(select avatar from public.profiles where id=uid)));end if;
 result:=jsonb_set(result,'{posts}',coalesce((select jsonb_agg(t.value||jsonb_build_object('background',p.background,'avatar',author.avatar,
 'repostedBy',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'handle',u.handle,'name',u.name,'created',floor(extract(epoch from r.created_at)*1000))order by r.created_at desc)from public.reposts r join public.profiles u on u.id=r.user_id where r.post_id=p.id and not u.suspended and not private.blocked(uid,u.id)),'[]'::jsonb)))
 from jsonb_array_elements(result->'posts')t join public.posts p on p.id=t.value->>'id' join public.profiles author on author.id=p.user_id),'[]'));
 return result;
end$$;
grant execute on function public.app_state()to anon,authenticated;
