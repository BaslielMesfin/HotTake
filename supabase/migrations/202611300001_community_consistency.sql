-- Qualify the JSON argument where it shares a name with the message body column.
do $$
declare definition text;
begin
 definition:=pg_get_functiondef('public.conversation_action(jsonb)'::regprocedure);
 execute replace(definition,'body->','conversation_action.body->');
end$$;

alter function public.app_snapshot(jsonb)set schema private;
alter function private.app_snapshot(jsonb)rename to app_snapshot_v5;
revoke all on function private.app_snapshot_v5(jsonb)from public,anon,authenticated;
create function public.app_snapshot(options jsonb default '{}'::jsonb)returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;
begin
 result:=private.app_snapshot_v5(options);
 result:=jsonb_set(result,'{users}',coalesce((select jsonb_agg(u.value||jsonb_build_object('mutual',private.mutual_followers(auth.uid(),p.id)))from jsonb_array_elements(result->'users')u join public.profiles p on p.id=(u.value->>'id')::uuid),'[]'::jsonb));
 return result;
end$$;
revoke all on function public.app_snapshot(jsonb)from public;
grant execute on function public.app_snapshot(jsonb)to anon,authenticated;

create or replace function public.app_release_status()returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 with required(name)as(values('profiles'),('posts'),('votes'),('replies'),('likes'),('follows'),('blocks'),('saves'),('reports'),('notifications'),('challenges'),('mind_changes'),('featured'),('moderation_log'),('reposts'),('conversations'),('conversation_members'),('conversation_messages'),('conversation_polls'),('conversation_votes')),
 checks as(select count(c.oid)=20 and coalesce(bool_and(c.relrowsecurity),false)rls from required r left join pg_class c on c.relname=r.name and c.relnamespace='public'::regnamespace)
 select jsonb_build_object('version','2026-11-28-phase4','socialVersion','2026-11-30','rls',checks.rls,
 'privateDataProtected',not has_table_privilege('anon','private.policy_acceptances','SELECT')and not has_table_privilege('authenticated','private.policy_acceptances','SELECT')and not has_table_privilege('authenticated','private.group_invites','SELECT'),
 'mutationPermissions',not has_function_privilege('anon','public.app_action(jsonb)','EXECUTE')and not has_function_privilege('anon','public.conversation_action(jsonb)','EXECUTE')and not has_function_privilege('anon','public.media_allow_upload()','EXECUTE')and has_function_privilege('authenticated','public.app_action(jsonb)','EXECUTE')and not has_table_privilege('authenticated','public.profiles','UPDATE')and not has_table_privilege('authenticated','public.conversation_messages','INSERT')and not has_table_privilege('anon','public.posts','INSERT'),
 'mediaBucket',exists(select 1 from storage.buckets where id='media'and public and file_size_limit<=5242880 and allowed_mime_types=array['image/webp']),
 'isServiceRole',auth.role()='service_role')from checks
$$;
