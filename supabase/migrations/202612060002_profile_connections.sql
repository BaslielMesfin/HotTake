create function public.profile_connections(profile_handle text,direction text,after_id uuid default null)returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare target uuid;result jsonb;
begin
 if direction not in('followers','following')then raise exception 'Choose Followers or Following.';end if;
 if auth.uid()is not null and not public.active_account()then raise exception 'Account unavailable.';end if;
 select id into target from public.profiles where handle=profile_handle and not suspended and not private.blocked(auth.uid(),id);
 if target is null then raise exception 'Profile unavailable.';end if;
 with people as materialized(
  select p.id,p.handle,p.name,p.avatar,p.google_avatar,p.sample from public.follows f
  join public.profiles p on p.id=case when direction='followers'then f.user_id else f.target_id end
  where(case when direction='followers'then f.target_id else f.user_id end)=target and not p.suspended and not private.blocked(auth.uid(),p.id)
 ),candidates as materialized(select * from people where after_id is null or id>after_id order by id limit 51),rows as(select * from candidates order by id limit 50)
 select jsonb_build_object('people',coalesce((select jsonb_agg(jsonb_build_object('id',id,'handle',handle,'name',name,'avatar',avatar,'googleAvatar',google_avatar,'sample',sample)order by id)from rows),'[]'::jsonb),
 'total',(select count(*)from people),'hasMore',(select count(*)>50 from candidates),'nextCursor',(select id from rows order by id desc limit 1))into result;
 return result;
end$$;
revoke all on function public.profile_connections(text,text,uuid)from public;
grant execute on function public.profile_connections(text,text,uuid)to anon,authenticated;
