-- Preserve the pre-migration balance-weighted trending threshold.
create or replace function public.app_state() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); me public.profiles; fid text; result jsonb;
begin
 select * into me from public.profiles where id=uid;
 if me.suspended then raise exception 'Account suspended.';end if;
 fid:=private.choose_featured();
 with people as(select * from public.profiles where not suspended and not private.blocked(uid,id)),
 ps as(select p.*,u.handle,u.name,u.sample,u.pic from public.posts p join people u on u.id=p.user_id where p.status='visible'),
 post_rows as(select jsonb_build_object(
 'id',p.id,'handle',p.handle,'name',p.name,'pic',p.pic,'text',p.text,'category',p.category,'sample',p.sample,
 'created',floor(extract(epoch from p.created_at)*1000),'time',case when now()-p.created_at<interval '1 hour' then 'just now' when now()-p.created_at<interval '24 hours' then floor(extract(epoch from now()-p.created_at)/3600)::text||'h' else floor(extract(epoch from now()-p.created_at)/86400)::text||'d' end,
 'a',p.base_a+(select count(*) from public.votes where post_id=p.id and side='agree' and user_id is distinct from uid),
 'd',p.base_d+(select count(*) from public.votes where post_id=p.id and side='disagree' and user_id is distinct from uid),
 'viral',p.base_a+p.base_d+(select count(*) from public.votes where post_id=p.id)+2*least(p.base_a+(select count(*) from public.votes where post_id=p.id and side='agree'),p.base_d+(select count(*) from public.votes where post_id=p.id and side='disagree'))>1000,
 'flips',(select count(*) from public.mind_changes where post_id=p.id),
 'replies',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',u.name,'side',r.side,'text',r.text,'userId',r.user_id,
 'likes',r.base_likes+(select count(*) from public.likes where reply_id=r.id and user_id is distinct from uid),
 'convinced',(select count(distinct user_id) from public.mind_changes where reply_id=r.id))order by r.created_at)
 from public.replies r join people u on u.id=r.user_id where r.post_id=p.id and r.status='visible'),'[]'::jsonb))obj,p.created_at from ps p)
 select jsonb_build_object(
 'user',case when me.id is null then null else jsonb_build_object('id',me.id,'handle',me.handle,'name',me.name,'bio',me.bio,'role',me.role,'sample',me.sample,'pic',me.pic)end,
 'users',coalesce((select jsonb_agg(jsonb_build_object('id',id,'handle',handle,'name',name,'bio',bio,'role',role,'sample',sample,'pic',pic))from people),'[]'::jsonb),
 'posts',coalesce((select jsonb_agg(obj order by created_at desc)from post_rows),'[]'::jsonb),
 'votes',coalesce((select jsonb_object_agg(post_id,side)from public.votes where user_id=uid),'{}'::jsonb),
 'likes',coalesce((select jsonb_agg(reply_id)from public.likes where user_id=uid),'[]'::jsonb),
 'saved',coalesce((select jsonb_agg(post_id)from public.saves where user_id=uid),'[]'::jsonb),
 'following',coalesce((select jsonb_agg(p.handle)from public.follows f join public.profiles p on p.id=f.target_id where f.user_id=uid),'[]'::jsonb),
 'blocked',coalesce((select jsonb_agg(p.handle)from public.blocks b join public.profiles p on p.id=b.target_id where b.user_id=uid),'[]'::jsonb),
 'bio',coalesce(me.bio,''),'featuredId',case when exists(select 1 from ps where id=fid)then fid else null end,
 'featuredCounts',coalesce((select jsonb_object_agg(handle,n)from(select u.handle,count(f.day)n from people u left join public.posts p on p.user_id=u.id left join public.featured f on f.post_id=p.id group by u.handle)t),'{}'::jsonb),
 'followerCounts',coalesce((select jsonb_object_agg(handle,n)from(select u.handle,count(f.user_id)n from people u left join public.follows f on f.target_id=u.id group by u.handle)t),'{}'::jsonb),
 'notifications',coalesce((select jsonb_agg(obj order by created_at desc)from(select jsonb_build_object('id',n.id,'text',n.text,'kind',n.kind,'seen',n.seen,'post_id',n.post_id,'created',floor(extract(epoch from n.created_at)*1000))obj,n.created_at from public.notifications n where n.user_id=uid and not private.blocked(uid,n.actor_id) and(n.post_id is null or exists(select 1 from ps where id=n.post_id))order by n.created_at desc limit 100)t),'[]'::jsonb),
 'challenges',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'sender_id',c.sender_id,'recipient_id',c.recipient_id,'post_id',c.post_id,'sender',s.name,'recipient',r.name,'sender_side',case when c.sender_id=uid or picks.recipient_side is not null then picks.sender_side else null end,'recipient_side',picks.recipient_side,'created',floor(extract(epoch from c.created_at)*1000))order by c.created_at desc)from public.challenges c join private.challenge_picks picks on picks.challenge_id=c.id join people s on s.id=c.sender_id join people r on r.id=c.recipient_id where(uid=c.sender_id or uid=c.recipient_id)and not private.blocked(c.sender_id,c.recipient_id)and exists(select 1 from ps where id=c.post_id)),'[]'::jsonb),
 'moderation',case when me.role='admin' then jsonb_build_object(
 'reports',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'post_id',r.post_id,'reply_id',r.reply_id,'handle',u.handle,'text',p.text,'reason',r.reason,'status',r.status)order by r.created_at desc)from public.reports r join public.profiles u on u.id=r.user_id join public.posts p on p.id=r.post_id),'[]'::jsonb),
 'pending',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'text',p.text,'handle',u.handle))from public.posts p join public.profiles u on u.id=p.user_id where not p.reviewed and p.status='visible'),'[]'::jsonb),
 'hidden',coalesce((select jsonb_agg(jsonb_build_object('id',id,'text',text))from public.posts where status='hidden'),'[]'::jsonb),
 'hiddenReplies',coalesce((select jsonb_agg(jsonb_build_object('id',id,'text',text,'post_id',post_id))from public.replies where status='hidden'),'[]'::jsonb),
 'users',coalesce((select jsonb_agg(jsonb_build_object('id',id,'handle',handle,'name',name,'role',role,'sample',sample,'suspended',suspended))from public.profiles where not sample),'[]'::jsonb),
 'log',coalesce((select jsonb_agg(t)from(select * from public.moderation_log order by created_at desc limit 50)t),'[]'::jsonb))else null end
 )into result;
 return result;
end$$;
