-- Reuse a valid daily selection without serializing every read on its creation lock.
create or replace function private.choose_featured()returns text language plpgsql security definer set search_path=public,pg_temp as $$
declare d date:=(now()at time zone 'UTC')::date;pid text;owner uuid;
begin
 select f.post_id into pid from public.featured f join public.posts p on p.id=f.post_id join public.profiles u on u.id=p.user_id where f.day=d and p.status='visible'and not u.suspended;
 if pid is not null then return pid;end if;
 perform pg_advisory_xact_lock(728631);
 delete from public.featured f where f.day=d and not exists(select 1 from public.posts p join public.profiles u on u.id=p.user_id where p.id=f.post_id and p.status='visible'and not u.suspended);
 select post_id into pid from public.featured where day=d;
 if pid is null then
  select p.id,p.user_id into pid,owner from public.posts p join public.profiles u on u.id=p.user_id where p.reviewed and p.status='visible'and not u.suspended and p.created_at>now()-interval '24 hours'order by p.base_a+p.base_d+p.vote_a+p.vote_d+2*least(p.base_a+p.vote_a,p.base_d+p.vote_d)desc,p.created_at desc,p.id desc limit 1;
  if pid is not null then insert into public.featured(day,post_id)values(d,pid);perform private.notify(owner,null,'featured',pid,'Your take is Take of the Day.');end if;
 end if;
 return pid;
end$$;
