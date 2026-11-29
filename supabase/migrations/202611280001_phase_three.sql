-- Counters allow ranking without aggregating the full vote/reply tables per request.
alter table public.posts add column vote_a integer not null default 0,add column vote_d integer not null default 0,add column reply_count integer not null default 0;
alter table public.replies add column helpful_count integer not null default 0;
update public.posts p set vote_a=(select count(*)from public.votes where post_id=p.id and side='agree'),vote_d=(select count(*)from public.votes where post_id=p.id and side='disagree'),reply_count=(select count(*)from public.replies where post_id=p.id and status='visible');
update public.replies r set helpful_count=(select count(*)from public.likes where reply_id=r.id);
create function private.update_post_counts()returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if tg_table_name='votes' then
  if tg_op<>'INSERT' then update public.posts set vote_a=vote_a-case when old.side='agree'then 1 else 0 end,vote_d=vote_d-case when old.side='disagree'then 1 else 0 end where id=old.post_id;end if;
  if tg_op<>'DELETE' then update public.posts set vote_a=vote_a+case when new.side='agree'then 1 else 0 end,vote_d=vote_d+case when new.side='disagree'then 1 else 0 end where id=new.post_id;end if;
 elsif tg_table_name='replies' then
  if tg_op<>'INSERT' and old.status='visible' then update public.posts set reply_count=reply_count-1 where id=old.post_id;end if;
  if tg_op<>'DELETE' and new.status='visible' then update public.posts set reply_count=reply_count+1 where id=new.post_id;end if;
 else
  if tg_op<>'INSERT' then update public.replies set helpful_count=helpful_count-1 where id=old.reply_id;end if;
  if tg_op<>'DELETE' then update public.replies set helpful_count=helpful_count+1 where id=new.reply_id;end if;
 end if;
 return null;
end$$;
revoke all on function private.update_post_counts()from public,anon,authenticated;
create trigger votes_count after insert or update or delete on public.votes for each row execute function private.update_post_counts();
create trigger replies_count after insert or update of status,post_id or delete on public.replies for each row execute function private.update_post_counts();
create trigger likes_count after insert or update or delete on public.likes for each row execute function private.update_post_counts();
create index posts_page_idx on public.posts(status,created_at desc,id desc);
create index posts_author_page_idx on public.posts(user_id,created_at desc,id desc);
create index replies_side_page_idx on public.replies(post_id,side,status,created_at desc,id desc);
create index follows_target_idx on public.follows(target_id);
create index reposts_owner_page_idx on public.reposts(user_id,created_at desc,post_id);

alter table public.reports add column resolution_note text not null default '' check(length(resolution_note)<=500),add column resolved_at timestamptz,add column appeal text check(length(appeal)<=500);
create table private.policy_acceptances(user_id uuid not null references public.profiles on delete cascade,version text not null,accepted_at timestamptz not null default now(),primary key(user_id,version));
revoke all on private.policy_acceptances from public,anon,authenticated;
create function private.record_signup_policy()returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.raw_user_meta_data->>'policy_version'='2026-11-27'then insert into private.policy_acceptances(user_id,version)values(new.id,'2026-11-27')on conflict do nothing;end if;return new;
end$$;
revoke all on function private.record_signup_policy()from public,anon,authenticated;
create trigger zz_record_signup_policy after insert on auth.users for each row execute function private.record_signup_policy();
create function public.accept_policies(version text)returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if version<>'2026-11-27'or auth.uid()is null or not public.active_account()then raise exception 'Sign in and review the current policies.';end if;
 insert into private.policy_acceptances(user_id,version)values(auth.uid(),version)on conflict do nothing;
end$$;
revoke all on function public.accept_policies(text)from public,anon;
grant execute on function public.accept_policies(text)to authenticated;

alter function public.app_action(jsonb)set schema private;
alter function private.app_action(jsonb)rename to app_action_v2;
revoke all on function private.app_action_v2(jsonb)from public,anon,authenticated;
create function public.app_action(body jsonb)returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid();report public.reports; note text:=trim(coalesce(body->>'note',''));decision text:=body->>'decision';
begin
 if uid is null or not public.active_account()then raise exception 'Sign in to continue.';end if;
 if body->>'type'='accept-policies'then perform public.accept_policies(body->>'version');return;end if;
 if body->>'type'not in('read','block','report','appeal')and not exists(select 1 from private.policy_acceptances where user_id=uid and version='2026-11-27')then raise exception 'Review and accept the updated policies in Your account.';end if;
 if body->>'type'='appeal' then
  select * into report from public.reports where id=body->>'reportId'for update;
  if report.id is null or report.user_id<>uid or report.status='open'then raise exception 'Choose one of your reviewed reports.';end if;
  if report.appeal is not null then raise exception 'A review was already requested.';end if;
  if length(trim(body->>'reason'))not between 1 and 500 then raise exception 'Explain your review request in 1–500 characters.';end if;
  perform private.rate(uid,'appeal',5,3600);
  update public.reports set appeal=trim(body->>'reason'),status='open'where id=report.id;
  return;
 end if;
 if body->>'type'='moderate'and body->>'reportId'is not null then
  if not public.is_moderator()then raise exception 'Moderator access required.';end if;
  select * into report from public.reports where id=body->>'reportId'for update;
  if report.id is null or report.status<>'open'then raise exception 'This report has already been reviewed.';end if;
  if length(note)>500 then raise exception 'Use a decision note under 500 characters.';end if;
  if decision not in('hide','dismiss')then raise exception 'Choose a report decision.';end if;
  if decision='hide'and((body->>'targetId')is distinct from report.post_id or nullif(body->>'replyId','')is distinct from report.reply_id)then raise exception 'The decision must match the reported content.';end if;
 end if;
 perform private.app_action_v2(body);
 if report.id is not null then update public.reports set resolution_note=note,resolved_at=now()where id=report.id;end if;
end$$;
revoke all on function public.app_action(jsonb)from public,anon;
grant execute on function public.app_action(jsonb)to authenticated;

create or replace function public.media_allow_upload()returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid()is null or not public.active_account()then raise exception 'Sign in to upload.';end if;
 if not exists(select 1 from private.policy_acceptances where user_id=auth.uid()and version='2026-11-27')then raise exception 'Review the policies in Your account before uploading.';end if;
 perform private.rate(auth.uid(),'upload',20,3600);
end$$;

create or replace function public.app_snapshot(options jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); me public.profiles; fid text; result jsonb;
 scope text:=coalesce(options->>'scope','feed'); sorting text:=coalesce(options->>'sort','Newest');
 category_filter text:=coalesce(options->>'category','All takes'); search_text text:=left(coalesce(options->>'query',''),100);
 page_size int:=greatest(1,least(coalesce((options->>'limit')::int,20),40));
 reply_limit int:=case when options->>'scope'='detail' then 20 else 1 end;
begin
 select * into me from public.profiles where id=uid;
 if me.suspended then raise exception 'Account suspended.';end if;
 fid:=private.choose_featured();
 with people as not materialized(select * from public.profiles where not suspended and not private.blocked(uid,id)),
 eligible as(select p.*,u.handle,u.name,u.sample,u.pic,u.avatar,
 case when sorting in('Newest','Following')or scope in('profile','saved','detail') then 0::double precision else (p.base_a+p.base_d+p.vote_a+p.vote_d)*(.5+case when p.base_a+p.base_d+p.vote_a+p.vote_d>0 then least(p.base_a+p.vote_a,p.base_d+p.vote_d)::double precision/(p.base_a+p.base_d+p.vote_a+p.vote_d)else 0 end)+p.reply_count*40+case when sorting='For you'and p.category='Dating'then 1500 else 0 end end score,
 case when sorting='Following' then greatest(p.created_at,coalesce((select max(r.created_at)from public.reposts r join public.follows f on f.target_id=r.user_id where f.user_id=uid and r.post_id=p.id and exists(select 1 from people where id=r.user_id)),p.created_at))else p.created_at end sort_time
 from public.posts p join people u on u.id=p.user_id where p.status='visible'
 and(category_filter='All takes'or p.category=category_filter)
 and(search_text=''or p.text ilike '%'||search_text||'%'or u.name ilike '%'||search_text||'%'or u.handle ilike '%'||search_text||'%'or p.category ilike '%'||search_text||'%')
 and(scope<>'detail'or p.id=options->>'postId')
 and(scope<>'saved'or exists(select 1 from public.saves where user_id=uid and post_id=p.id))
 and(scope<>'profile'or(case when options->>'profileMode'='reposts'then exists(select 1 from public.reposts r join people rp on rp.id=r.user_id where r.post_id=p.id and rp.handle=options->>'handle')else u.handle=options->>'handle'end))
 and(sorting<>'Following'or exists(select 1 from public.follows where user_id=uid and target_id=p.user_id)or exists(select 1 from public.reposts r join public.follows f on f.target_id=r.user_id where f.user_id=uid and r.post_id=p.id and exists(select 1 from people where id=r.user_id)))
 and(scope<>'explore'or search_text<>''or p.base_a+p.base_d+p.vote_a+p.vote_d+2*least(p.base_a+p.vote_a,p.base_d+p.vote_d)>1000)),
 page_window as materialized(select * from eligible where options->'cursor'is null or options->'cursor'='null'::jsonb or(score,sort_time,id)<((options->'cursor'->>'score')::double precision,(options->'cursor'->>'time')::timestamptz,options->'cursor'->>'id')order by score desc,sort_time desc,id desc limit page_size+1),
 ps as materialized(select * from page_window order by score desc,sort_time desc,id desc limit page_size),
 directory as materialized(select * from people where id=uid or handle=options->>'handle' or id in(select user_id from ps)or id in(select id from people order by sample desc,created_at desc,id limit 50)),
 post_rows as(select jsonb_build_object(
 'id',p.id,'handle',p.handle,'name',p.name,'pic',p.pic,'text',p.text,'category',p.category,'sample',p.sample,'avatar',p.avatar,'background',p.background,'replyCount',p.reply_count,
 'replyCounts',jsonb_build_object('agree',(select count(*)from public.replies r join people rp on rp.id=r.user_id where r.post_id=p.id and r.status='visible'and r.side='agree'),'disagree',(select count(*)from public.replies r join people rp on rp.id=r.user_id where r.post_id=p.id and r.status='visible'and r.side='disagree')),
 'reposted',exists(select 1 from public.reposts where user_id=uid and post_id=p.id),'repostCount',(select count(*)from public.reposts rr join people rp on rp.id=rr.user_id where rr.post_id=p.id),'repostedBy',coalesce((select jsonb_agg(jsonb_build_object('id',rp.id,'handle',rp.handle,'name',rp.name,'created',floor(extract(epoch from rr.created_at)*1000)))from(select * from public.reposts where post_id=p.id order by created_at desc limit 50)rr join people rp on rp.id=rr.user_id),'[]'::jsonb),
 'created',floor(extract(epoch from p.created_at)*1000),'time',case when now()-p.created_at<interval '1 hour' then 'just now' when now()-p.created_at<interval '24 hours' then floor(extract(epoch from now()-p.created_at)/3600)::text||'h' else floor(extract(epoch from now()-p.created_at)/86400)::text||'d' end,
 'a',p.base_a+p.vote_a-case when exists(select 1 from public.votes where post_id=p.id and user_id=uid and side='agree')then 1 else 0 end,
 'd',p.base_d+p.vote_d-case when exists(select 1 from public.votes where post_id=p.id and user_id=uid and side='disagree')then 1 else 0 end,
 'viral',p.base_a+p.base_d+p.vote_a+p.vote_d+2*least(p.base_a+p.vote_a,p.base_d+p.vote_d)>1000,
 'flips',(select count(*) from public.mind_changes where post_id=p.id),
 'replies',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',u.name,'side',r.side,'text',r.text,'userId',r.user_id,
 'likes',r.base_likes+r.helpful_count-case when exists(select 1 from public.likes where reply_id=r.id and user_id=uid)then 1 else 0 end,
 'cursor',jsonb_build_object('score',r.base_likes+r.helpful_count,'time',r.created_at,'id',r.id),'convinced',(select count(distinct user_id) from public.mind_changes where reply_id=r.id))order by r.created_at)
 from(select * from(select r.*,row_number()over(partition by r.side order by r.base_likes+r.helpful_count desc,r.created_at desc,r.id desc)rn from public.replies r join people rp on rp.id=r.user_id where r.post_id=p.id and r.status='visible')ranked where rn<=reply_limit)r join people u on u.id=r.user_id),'[]'::jsonb))obj,p.created_at,p.score,p.sort_time,p.id from ps p)
 select jsonb_build_object(
 'user',case when me.id is null then null else jsonb_build_object('id',me.id,'handle',me.handle,'name',me.name,'bio',me.bio,'role',me.role,'sample',me.sample,'pic',me.pic,'avatar',me.avatar)end,
 'users',coalesce((select jsonb_agg(jsonb_build_object('id',id,'handle',handle,'name',name,'bio',bio,'role',role,'sample',sample,'pic',pic,'avatar',avatar))from directory),'[]'::jsonb),
 'posts',coalesce((select jsonb_agg(obj order by score desc,sort_time desc,id desc)from post_rows),'[]'::jsonb),
 'pageInfo',jsonb_build_object('hasMore',(select count(*)>page_size from page_window),'nextCursor',(select jsonb_build_object('score',score,'time',sort_time,'id',id)from ps order by score asc,sort_time asc,id asc limit 1)),
 'needsConsent',uid is not null and not exists(select 1 from private.policy_acceptances where user_id=uid and version='2026-11-27'),
 'myReports',coalesce((select jsonb_agg(to_jsonb(r))from(select id,post_id,reply_id,reason,status,resolution_note,resolved_at,created_at,appeal from public.reports where user_id=uid order by created_at desc limit 100)r),'[]'::jsonb),
 'votes',coalesce((select jsonb_object_agg(post_id,side)from public.votes where user_id=uid and post_id in(select id from ps)),'{}'::jsonb),
 'likes',coalesce((select jsonb_agg(reply_id)from public.likes where user_id=uid and reply_id in(select r->>'id'from post_rows pr cross join lateral jsonb_array_elements(pr.obj->'replies')r)),'[]'::jsonb),
 'saved',coalesce((select jsonb_agg(post_id)from public.saves where user_id=uid),'[]'::jsonb),
 'following',coalesce((select jsonb_agg(p.handle)from public.follows f join public.profiles p on p.id=f.target_id where f.user_id=uid),'[]'::jsonb),
 'blocked',coalesce((select jsonb_agg(p.handle)from public.blocks b join public.profiles p on p.id=b.target_id where b.user_id=uid),'[]'::jsonb),
 'bio',coalesce(me.bio,''),'featuredId',case when public.visible_post(fid)then fid else null end,
 'featuredCounts',coalesce((select jsonb_object_agg(handle,n)from(select u.handle,count(f.day)n from directory u left join public.posts p on p.user_id=u.id left join public.featured f on f.post_id=p.id group by u.handle)t),'{}'::jsonb),
 'followerCounts',coalesce((select jsonb_object_agg(handle,n)from(select u.handle,count(f.user_id)n from directory u left join public.follows f on f.target_id=u.id group by u.handle)t),'{}'::jsonb),
 'notifications',coalesce((select jsonb_agg(obj order by created_at desc)from(select jsonb_build_object('id',n.id,'text',n.text,'kind',n.kind,'seen',n.seen,'post_id',n.post_id,'created',floor(extract(epoch from n.created_at)*1000))obj,n.created_at from public.notifications n where n.user_id=uid and not private.blocked(uid,n.actor_id) and(n.post_id is null or public.visible_post(n.post_id))order by n.created_at desc limit 100)t),'[]'::jsonb),
 'challenges',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'sender_id',c.sender_id,'recipient_id',c.recipient_id,'post_id',c.post_id,'sender',s.name,'recipient',r.name,'sender_side',case when c.sender_id=uid or picks.recipient_side is not null then picks.sender_side else null end,'recipient_side',picks.recipient_side,'created',floor(extract(epoch from c.created_at)*1000))order by c.created_at desc)from(select * from public.challenges where sender_id=uid or recipient_id=uid order by created_at desc limit 100)c join private.challenge_picks picks on picks.challenge_id=c.id join people s on s.id=c.sender_id join people r on r.id=c.recipient_id where(uid=c.sender_id or uid=c.recipient_id)and not private.blocked(c.sender_id,c.recipient_id)and public.visible_post(c.post_id)),'[]'::jsonb),
 'moderation',case when me.role='admin' then jsonb_build_object(
 'reports',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'post_id',r.post_id,'reply_id',r.reply_id,'resolution_note',r.resolution_note,'appeal',r.appeal,'handle',u.handle,'text',p.text,'reason',r.reason,'status',r.status)order by r.created_at desc)from(select * from public.reports order by (status='open')desc,created_at desc limit 100)r join public.profiles u on u.id=r.user_id join public.posts p on p.id=r.post_id),'[]'::jsonb),
 'pending',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'text',p.text,'handle',u.handle))from(select * from public.posts where not reviewed and status='visible'order by created_at desc limit 100)p join public.profiles u on u.id=p.user_id),'[]'::jsonb),
 'hidden',coalesce((select jsonb_agg(jsonb_build_object('id',id,'text',text))from(select * from public.posts where status='hidden'order by created_at desc limit 100)hidden_posts),'[]'::jsonb),
 'hiddenReplies',coalesce((select jsonb_agg(jsonb_build_object('id',id,'text',text,'post_id',post_id))from(select * from public.replies where status='hidden'order by created_at desc limit 100)hidden_replies),'[]'::jsonb),
 'users',coalesce((select jsonb_agg(jsonb_build_object('id',id,'handle',handle,'name',name,'role',role,'sample',sample,'suspended',suspended))from(select * from public.profiles where not sample order by created_at desc limit 100)moderated_profiles),'[]'::jsonb),
 'log',coalesce((select jsonb_agg(t)from(select * from public.moderation_log order by created_at desc limit 50)t),'[]'::jsonb))else null end
 )into result;
 return result;
end$$;

revoke all on function public.app_snapshot(jsonb)from public;
grant execute on function public.app_snapshot(jsonb)to anon,authenticated;
create or replace function public.app_state()returns jsonb language sql security definer set search_path=public,pg_temp as $$select public.app_snapshot('{}'::jsonb)$$;

create function public.app_replies(pid text,camp text,cursor jsonb default null,page_size int default 20)returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;uid uuid:=auth.uid();n int:=greatest(1,least(page_size,40));
begin
 if not public.active_account()or not public.visible_post(pid)or camp not in('agree','disagree')then raise exception 'Take unavailable.';end if;
 with candidates as(select r.*,u.name from public.replies r join public.profiles u on u.id=r.user_id where r.post_id=pid and r.side=camp and r.status='visible'and not u.suspended and not private.blocked(uid,u.id)
 and(cursor is null or(r.base_likes+r.helpful_count,r.created_at,r.id)<((cursor->>'score')::int,(cursor->>'time')::timestamptz,cursor->>'id'))order by r.base_likes+r.helpful_count desc,r.created_at desc,r.id desc limit n+1),
 rows as(select * from candidates order by base_likes+helpful_count desc,created_at desc,id desc limit n)
 select jsonb_build_object('replies',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'side',r.side,'text',r.text,'userId',r.user_id,'likes',r.base_likes+r.helpful_count-case when exists(select 1 from public.likes where reply_id=r.id and user_id=uid)then 1 else 0 end,'convinced',(select count(distinct user_id)from public.mind_changes where reply_id=r.id),'cursor',jsonb_build_object('score',r.base_likes+r.helpful_count,'time',r.created_at,'id',r.id))order by r.base_likes+r.helpful_count desc,r.created_at desc,r.id desc)from rows r),'[]'::jsonb),
 'liked',coalesce((select jsonb_agg(reply_id)from public.likes where user_id=uid and reply_id in(select id from rows)),'[]'::jsonb),
 'hasMore',(select count(*)>n from candidates),
 'nextCursor',(select jsonb_build_object('score',base_likes+helpful_count,'time',created_at,'id',id)from rows order by base_likes+helpful_count asc,created_at asc,id asc limit 1))into result;
 return result;
end$$;
revoke all on function public.app_replies(text,text,jsonb,int)from public;
grant execute on function public.app_replies(text,text,jsonb,int)to anon,authenticated;
