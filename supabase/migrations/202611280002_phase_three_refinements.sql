alter function public.app_snapshot(jsonb)set schema private;
alter function private.app_snapshot(jsonb)rename to app_snapshot_v3;
revoke all on function private.app_snapshot_v3(jsonb)from public,anon,authenticated;
create function public.app_snapshot(options jsonb default '{}'::jsonb)returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;target public.profiles;
begin
 result:=private.app_snapshot_v3(options);
 if options->>'scope'='profile'then
  select * into target from public.profiles where handle=options->>'handle'and not suspended and not private.blocked(auth.uid(),id);
  if target.id is not null then
   result:=result||jsonb_build_object('profileStats',jsonb_build_object('takes',(select count(*)from public.posts where user_id=target.id and status='visible'),'votes',(select coalesce(sum(base_a+base_d+vote_a+vote_d),0)from public.posts where user_id=target.id and status='visible'),'following',(select count(*)from public.follows where user_id=target.id),'followers',(select count(*)from public.follows where target_id=target.id)));
  end if;
 end if;
 return result;
end$$;
revoke all on function public.app_snapshot(jsonb)from public;
grant execute on function public.app_snapshot(jsonb)to anon,authenticated;

alter function public.app_action(jsonb)set schema private;
alter function private.app_action(jsonb)rename to app_action_v3;
revoke all on function private.app_action_v3(jsonb)from public,anon,authenticated;
create function public.app_action(body jsonb)returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if body->>'type'='moderate'and body->>'reportId'is not null and length(trim(coalesce(body->>'note','')))<3 then raise exception 'Add a short decision note for the reporter.';end if;
 perform private.app_action_v3(body);
end$$;
revoke all on function public.app_action(jsonb)from public,anon;
grant execute on function public.app_action(jsonb)to authenticated;
