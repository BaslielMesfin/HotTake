-- Erase dependent data transactionally when an Auth account is deleted.
-- Existing sample profiles are independent of Auth and remain untouched.
do $$
declare ref record;
begin
 for ref in
  select c.conrelid::regclass as tbl,c.conname,pg_get_constraintdef(c.oid) as definition
  from pg_constraint c
  where c.contype='f' and c.confrelid in ('public.profiles'::regclass,'public.posts'::regclass,'public.replies'::regclass,'public.challenges'::regclass)
    and c.connamespace in ('public'::regnamespace,'private'::regnamespace)
 loop
  execute format('alter table %s drop constraint %I',ref.tbl,ref.conname);
  execute format('alter table %s add constraint %I %s on delete cascade',ref.tbl,ref.conname,ref.definition);
 end loop;
end$$;

create function private.erase_account() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 delete from private.actions where user_id=old.id;
 delete from public.profiles where id=old.id;
 return old;
end$$;
revoke all on function private.erase_account() from public,anon,authenticated;
create trigger on_auth_user_deleted after delete on auth.users for each row execute function private.erase_account();

-- New password accounts use real email addresses. Old aliases can still sign in
-- and migrate to a verified recovery address without losing their profile.
create or replace function private.new_profile() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare h text:=lower(trim(new.raw_user_meta_data->>'handle')); n text:=trim(new.raw_user_meta_data->>'name');
begin
 if new.raw_app_meta_data->>'provider'='google' then
  h:='g_'||left(replace(new.id::text,'-',''),20);
  while exists(select 1 from public.profiles where handle=h)loop h:='g_'||left(replace(gen_random_uuid()::text,'-',''),20);end loop;
  n:=left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),nullif(n,''),'New member'),40);
 else
  if new.email is null or new.email like '%@accounts.hottakes.test' then raise exception 'A real email address is required.';end if;
  if h is null or h !~ '^[a-z][a-z0-9_]{2,23}$' or h ~ '^(admin|system|sample)' or n is null or length(n)not between 1 and 40 then raise exception 'Invalid username or display name.';end if;
 end if;
 insert into public.profiles(id,handle,name)values(new.id,h,n);return new;
end$$;
