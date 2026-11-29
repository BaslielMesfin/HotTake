-- Retire photo-provider indexes; real uploaded and Google images remain intact.
update public.profiles set pic=null where pic is not null;

-- Bind feed avatars to the author's persistent account ID, not a take or placeholder.
alter function public.app_snapshot(jsonb)set schema private;
alter function private.app_snapshot(jsonb)rename to app_snapshot_v6;
revoke all on function private.app_snapshot_v6(jsonb)from public,anon,authenticated;
create function public.app_snapshot(options jsonb default '{}'::jsonb)returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 result:=private.app_snapshot_v6(options);
 result:=result-'pic';
 if result->'user'<>'null'::jsonb then result:=jsonb_set(result,'{user}',(result->'user')-'pic');end if;
 result:=jsonb_set(result,'{users}',coalesce((select jsonb_agg(u.value-'pic')from jsonb_array_elements(result->'users')u),'[]'::jsonb));
 result:=jsonb_set(result,'{posts}',coalesce((select jsonb_agg((t.value-'pic')||jsonb_build_object('authorId',p.id)order by t.ord)from jsonb_array_elements(result->'posts')with ordinality t(value,ord) join public.profiles p on p.handle=t.value->>'handle'),'[]'::jsonb));
 return result;
end$$;
revoke all on function public.app_snapshot(jsonb)from public;
grant execute on function public.app_snapshot(jsonb)to anon,authenticated;

-- Shared cards retain the photo of a currently visible public take.
do $$
declare definition text;needle text:=$needle$'category',t.category)$needle$;
begin
 definition:=pg_get_functiondef('public.conversation_snapshot(uuid,jsonb)'::regprocedure);
 if position(needle in definition)=0 then raise exception 'Review shared take fields before migrating.';end if;
 execute replace(definition,needle,$replacement$'category',t.category,'background',t.background)$replacement$);
end$$;
