alter table public.profiles add column google_avatar text, add column onboarding_required boolean not null default false;

create function private.google_photo(value text) returns text language sql immutable set search_path=public,pg_temp as $$
 select case when value ~ '^https://[a-zA-Z0-9.-]+\.googleusercontent\.com/' then value else null end
$$;
revoke all on function private.google_photo(text) from public,anon,authenticated;

update public.profiles p set google_avatar=private.google_photo(coalesce(u.raw_user_meta_data->>'avatar_url',u.raw_user_meta_data->>'picture')),
 onboarding_required=p.handle ~ '^g_[a-f0-9]{20}$'
from auth.users u where u.id=p.id and (u.raw_app_meta_data->>'provider'='google' or coalesce(u.raw_app_meta_data->'providers','[]'::jsonb)?'google');

create or replace function private.new_profile() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare h text:=lower(trim(new.raw_user_meta_data->>'handle'));n text:=trim(new.raw_user_meta_data->>'name');base text;google boolean:=new.raw_app_meta_data->>'provider'='google';photo text;
begin
 if google then
  n:=left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),nullif(n,''),'New member'),40);
  base:=left(btrim(regexp_replace(lower(n),'[^a-z0-9]+','_','g'),'_'),24);
  if length(base)<3 or base !~ '^[a-z]' or base ~ '^(admin|system|sample)' then base:='member_'||left(replace(new.id::text,'-',''),8);end if;
  h:=base;
  while exists(select 1 from public.profiles where handle=h)loop h:=left(base,17)||'_'||left(replace(gen_random_uuid()::text,'-',''),6);end loop;
  photo:=private.google_photo(coalesce(new.raw_user_meta_data->>'avatar_url',new.raw_user_meta_data->>'picture'));
 else
  if new.email is null or new.email like '%@accounts.hottakes.test' then raise exception 'A real email address is required.';end if;
  if h is null or h !~ '^[a-z][a-z0-9_]{2,23}$' or h ~ '^(admin|system|sample)' or n is null or length(n)not between 1 and 40 then raise exception 'Invalid username or display name.';end if;
 end if;
 insert into public.profiles(id,handle,name,google_avatar,onboarding_required)values(new.id,h,n,photo,coalesce(google,false));return new;
end$$;

create function private.sync_google_photo() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.raw_app_meta_data->>'provider'='google' or coalesce(new.raw_app_meta_data->'providers','[]'::jsonb)?'google' then
  update public.profiles set google_avatar=private.google_photo(coalesce(new.raw_user_meta_data->>'avatar_url',new.raw_user_meta_data->>'picture')) where id=new.id;
 end if;return new;
end$$;
revoke all on function private.sync_google_photo() from public,anon,authenticated;
create trigger sync_google_profile_photo after update of raw_user_meta_data,raw_app_meta_data on auth.users for each row execute function private.sync_google_photo();

-- Remove the policy gate itself, without fabricating any policy acceptance records.
do $$
declare definition text;gate text:=$gate$if body->>'type'not in('read','block','report','appeal')and not exists(select 1 from private.policy_acceptances where user_id=uid and version='2026-11-27')then raise exception 'Review and accept the updated policies in Your account.';end if;$gate$;
begin
 definition:=pg_get_functiondef('private.app_action_v3(jsonb)'::regprocedure);
 if position(gate in definition)=0 then raise exception 'Policy gate definition changed; review this migration.';end if;
 execute replace(definition,gate,'');
end$$;

create or replace function public.media_allow_upload()returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid()is null or not public.active_account()then raise exception 'Sign in to upload.';end if;
 perform private.rate(auth.uid(),'upload',20,3600);
end$$;

alter function public.app_action(jsonb)set schema private;
alter function private.app_action(jsonb)rename to app_action_v4;
revoke all on function private.app_action_v4(jsonb)from public,anon,authenticated;
create function public.app_action(body jsonb)returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if body->>'type'='finish-profile' then
  if auth.uid()is null or not public.active_account()then raise exception 'Sign in to continue.';end if;
  if body->>'skip'='true' then update public.profiles set onboarding_required=false where id=auth.uid();
  else
   perform private.app_action_v4(body||jsonb_build_object('type','profile'));
   update public.profiles set onboarding_required=false where id=auth.uid();
  end if;
 else
  perform private.app_action_v4(body);
  if body->>'type'='profile' then update public.profiles set onboarding_required=false where id=auth.uid();end if;
 end if;
end$$;
revoke all on function public.app_action(jsonb)from public,anon;
grant execute on function public.app_action(jsonb)to authenticated;

alter function public.app_snapshot(jsonb)set schema private;
alter function private.app_snapshot(jsonb)rename to app_snapshot_v4;
revoke all on function private.app_snapshot_v4(jsonb)from public,anon,authenticated;
create function public.app_snapshot(options jsonb default '{}'::jsonb)returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 result:=private.app_snapshot_v4(options)||jsonb_build_object('needsConsent',false);
 if result->'user'<>'null'::jsonb then
  result:=jsonb_set(result,'{user}',result->'user'||(select jsonb_build_object('googleAvatar',google_avatar,'onboardingRequired',onboarding_required)from public.profiles where id=auth.uid()));
 end if;
 result:=jsonb_set(result,'{users}',coalesce((select jsonb_agg(u.value||jsonb_build_object('googleAvatar',p.google_avatar))from jsonb_array_elements(result->'users')u join public.profiles p on p.id=(u.value->>'id')::uuid),'[]'::jsonb));
 result:=jsonb_set(result,'{posts}',coalesce((select jsonb_agg(t.value||jsonb_build_object('googleAvatar',p.google_avatar))from jsonb_array_elements(result->'posts')t join public.profiles p on p.handle=t.value->>'handle'),'[]'::jsonb));
 return result;
end$$;
revoke all on function public.app_snapshot(jsonb)from public;
grant execute on function public.app_snapshot(jsonb)to anon,authenticated;
