alter function public.app_snapshot(jsonb)set schema private;
alter function private.app_snapshot(jsonb)rename to app_snapshot_v7;
revoke all on function private.app_snapshot_v7(jsonb)from public,anon,authenticated;
create function public.app_snapshot(options jsonb default '{}'::jsonb)returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 result:=private.app_snapshot_v7(options);
 result:=jsonb_set(result,'{notifications}',coalesce((select jsonb_agg(n.value||jsonb_build_object('actor',case when p.id is null or p.suspended or private.blocked(auth.uid(),p.id)then null else jsonb_build_object('id',p.id,'name',p.name,'handle',p.handle,'avatar',p.avatar,'googleAvatar',p.google_avatar,'sample',p.sample)end)order by n.ord)
 from jsonb_array_elements(result->'notifications')with ordinality n(value,ord)
 join public.notifications notice on notice.id=n.value->>'id' and notice.user_id=auth.uid()
 left join public.profiles p on p.id=notice.actor_id),'[]'::jsonb));
 return result;
end$$;
revoke all on function public.app_snapshot(jsonb)from public;
grant execute on function public.app_snapshot(jsonb)to anon,authenticated;
