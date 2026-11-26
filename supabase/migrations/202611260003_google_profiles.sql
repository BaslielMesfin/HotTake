-- OAuth identity is trusted only from Auth's app metadata, not editable user metadata.
create or replace function private.new_profile() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare h text:=lower(trim(new.raw_user_meta_data->>'handle')); n text:=trim(new.raw_user_meta_data->>'name');
begin
 if new.raw_app_meta_data->>'provider'='google' then
 h:='g_'||left(replace(new.id::text,'-',''),20);
 while exists(select 1 from public.profiles where handle=h)loop h:='g_'||left(replace(gen_random_uuid()::text,'-',''),20);end loop;
 n:=left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),nullif(n,''),'New member'),40);
 else
 if h is null or h !~ '^[a-z][a-z0-9_]{2,23}$' or h ~ '^(admin|system|sample)' or n is null or length(n)not between 1 and 40 then raise exception 'Invalid username or display name.';end if;
 end if;
 insert into public.profiles(id,handle,name)values(new.id,h,n);return new;
end$$;
