-- Metadata-only readiness probe: no user records, content or credentials are returned.
create function public.app_release_status()returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 with required(name)as(values('profiles'),('posts'),('votes'),('replies'),('likes'),('follows'),('blocks'),('saves'),('reports'),('notifications'),('challenges'),('mind_changes'),('featured'),('moderation_log'),('reposts')),
 checks as(select count(c.oid)=15 and coalesce(bool_and(c.relrowsecurity),false)rls from required r left join pg_class c on c.relname=r.name and c.relnamespace='public'::regnamespace)
 select jsonb_build_object('version','2026-11-28-phase4','rls',checks.rls,
 'privateDataProtected',not has_table_privilege('anon','private.policy_acceptances','SELECT')and not has_table_privilege('authenticated','private.policy_acceptances','SELECT'),
 'mutationPermissions',not has_function_privilege('anon','public.app_action(jsonb)','EXECUTE')and not has_function_privilege('anon','public.media_allow_upload()','EXECUTE')and has_function_privilege('authenticated','public.app_action(jsonb)','EXECUTE')and not has_table_privilege('authenticated','public.profiles','UPDATE')and not has_table_privilege('anon','public.posts','INSERT'),
 'mediaBucket',exists(select 1 from storage.buckets where id='media'and public and file_size_limit<=5242880 and allowed_mime_types=array['image/webp']),
 'isServiceRole',auth.role()='service_role')from checks
$$;
revoke all on function public.app_release_status()from public;
grant execute on function public.app_release_status()to anon,authenticated,service_role;
