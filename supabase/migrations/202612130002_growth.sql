-- No visit logs or tracking identifiers. Compare participation using public content only.
create table private.growth_launch (
 singleton boolean primary key default true check(singleton),
 started timestamptz not null default now()
);
revoke all on private.growth_launch from public,anon,authenticated;
insert into private.growth_launch default values;

create index replies_public_recent on public.replies(created_at desc) include(user_id,post_id) where status='visible';
create index profiles_real_recent on public.profiles(created_at desc) include(id) where not sample and not suspended;
create index posts_public_topic_recent on public.posts(category,created_at desc,id desc) where status='visible';
create index posts_creator_topic on public.posts(user_id,category,created_at desc) where status='visible';

create function public.growth_summary() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp set timezone='UTC' as $$
declare summary jsonb;
begin
 if auth.uid() is null or not public.is_moderator() or not public.active_account() then
  raise exception 'Admin access required.';
 end if;
 with members as materialized (
  select id,created_at from public.profiles where not sample and not suspended and created_at>=current_date-35
 ), activity as materialized (
  select p.created_at as at_time,p.user_id as author,p.category,true as original
  from public.posts p join public.profiles u on u.id=p.user_id
  where p.status='visible' and not u.suspended and not u.sample and p.created_at>=current_date-35
  union all
  select r.created_at,r.user_id,p.category,false
  from public.replies r join public.profiles u on u.id=r.user_id join public.posts p on p.id=r.post_id
  join public.profiles owner_user on owner_user.id=p.user_id
  where r.status='visible' and p.status='visible' and not u.suspended and not u.sample and not owner_user.suspended
   and r.created_at>=current_date-35
 ), daily as (
  select at_time::date as day,count(*) filter(where original) as takes,count(*) filter(where not original) as replies,
   count(distinct author) as contributors from activity where at_time>=current_date-13 group by 1
 ), signups as (
  select created_at::date as day,count(*) as joined from members group by 1
 ), series as (
  select d.day,coalesce(s.joined,0) as joined,coalesce(a.takes,0) as takes,coalesce(a.replies,0) as replies,
   coalesce(a.contributors,0) as contributors
  from (select current_date-i as day from generate_series(0,13) i)d
  left join daily a using(day) left join signups s using(day)
 ), cohort as (
  select m.id,case when right(m.id::text,1) in ('0','2','4','6','8','a','c','e') then 'join' else 'reply' end as variant,
   bool_or(a.at_time<m.created_at+interval '1 day') as first_day,
   bool_or(a.at_time>=m.created_at+interval '1 day') as later
  from members m left join activity a on a.author=m.id and a.at_time>=m.created_at and a.at_time<m.created_at+interval '8 days'
  where m.created_at>=(select started from private.growth_launch) and m.created_at<=now()-interval '8 days'
  group by m.id
 ), experiment as (
  select variant,count(*) as eligible,count(*) filter(where first_day) as activated,
   count(*) filter(where first_day and later) as returned from cohort group by variant
 ), topics as (
  select category,count(*) as total from activity where at_time>=current_date-6 group by category order by total desc,category
 )
 select jsonb_build_object(
  'daily',(select jsonb_agg(s order by day) from series s),
  'contributors',(select count(distinct author) from activity where at_time>=current_date-6),
  'previous',(select count(distinct author) from activity where at_time>=current_date-13 and at_time<current_date-6),
  'topics',coalesce((select jsonb_agg(t order by total desc,category) from topics t),'[]'),
  'experiment',coalesce((select jsonb_agg(e order by variant) from experiment e),'[]'),
  'started',(select started from private.growth_launch)
 ) into summary;
 return summary;
end $$;
revoke all on function public.growth_summary() from public,anon;
grant execute on function public.growth_summary() to authenticated;
