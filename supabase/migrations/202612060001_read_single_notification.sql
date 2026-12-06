alter function public.app_action(jsonb)set schema private;
alter function private.app_action(jsonb)rename to app_action_v5;
revoke all on function private.app_action_v5(jsonb)from public,anon,authenticated;
create function public.app_action(body jsonb)returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if body->>'type'='read-notification' then
  if auth.uid()is null or not public.active_account()then raise exception 'Sign in to continue.';end if;
  update public.notifications set seen=true where id=body->>'targetId' and user_id=auth.uid();
 else perform private.app_action_v5(body);end if;
end$$;
revoke all on function public.app_action(jsonb)from public,anon;
grant execute on function public.app_action(jsonb)to authenticated;
