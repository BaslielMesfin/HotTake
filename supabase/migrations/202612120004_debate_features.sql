-- Only the owner can read prediction history and Wrapped. All social reads
-- go through the same visibility and block rules as the public feed.
create table private.predictions(
 player uuid references public.profiles on delete cascade,
 post_id text references public.posts on delete cascade,
 guess int not null check(guess between 0 and 100), actual int not null check(actual between 0 and 100),
 created_at timestamptz not null default now(), primary key(player,post_id)
);
create table private.matches(
 viewer uuid references public.profiles on delete cascade,friend uuid references public.profiles on delete cascade,
 primary key(viewer,friend),check(viewer<>friend)
);
create function private.forget_match() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare a uuid;b uuid;
begin
 if tg_op='DELETE' then a:=old.user_id;b:=old.target_id;else a:=new.user_id;b:=new.target_id;end if;
 delete from private.matches where (viewer,friend) in ((a,b),(b,a));return null;
end$$;
create trigger forget_match after delete on public.follows for each row execute function private.forget_match();
create trigger forget_match after insert on public.blocks for each row execute function private.forget_match();

create table private.counters(
 child text primary key references public.posts on delete cascade,parent text not null references public.posts on delete cascade,check(child<>parent)
);
create index counter_parent on private.counters(parent);
create table private.battles(
 id uuid primary key default gen_random_uuid(), post_id text not null references public.posts on delete cascade,
 host uuid not null references public.profiles on delete cascade, guest uuid not null references public.profiles on delete cascade,
 host_side text not null check(host_side in ('agree','disagree')), accepted boolean not null default false,
 created_at timestamptz not null default now(),check(host<>guest)
);
create unique index battle_pair on private.battles(post_id,least(host,guest),greatest(host,guest));
create table private.rounds(
 battle uuid references private.battles on delete cascade, turn int check(turn between 0 and 5),
 reply_id text unique not null references public.replies on delete cascade,primary key(battle,turn)
);
create table private.judgments(
 battle uuid references private.battles on delete cascade, voter uuid references public.profiles on delete cascade,
 for_host boolean not null,primary key(battle,voter)
);
create table private.switches(
 player uuid not null references public.profiles on delete cascade,post_id text not null references public.posts on delete cascade,
 old_side text not null,new_side text not null,changed timestamptz not null default now()
);
create index player_changes on private.switches(player,changed desc);
insert into private.switches select user_id,post_id,from_side,to_side,created_at from public.mind_changes;
create function private.record_switch() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 insert into private.switches(player,post_id,old_side,new_side) values(new.user_id,new.post_id,old.side,new.side);
 return null;
end$$;
create trigger record_switch after update of side on public.votes for each row when(old.side<>new.side) execute function private.record_switch();
revoke all on private.switches,private.predictions,private.matches,private.counters,private.battles,private.rounds,private.judgments from public,anon,authenticated;
revoke all on function private.record_switch(),private.forget_match() from public,anon,authenticated;

create function private.impact(who uuid) returns bigint language sql stable security definer set search_path=public,pg_temp as $$
 select count(distinct (m.user_id,m.post_id)) from public.mind_changes m join public.replies r on r.id=m.reply_id
 join public.profiles u on u.id=m.user_id
 where r.user_id=who and m.user_id<>who and r.status='visible' and not u.suspended and public.visible_post(r.post_id)
$$;
revoke all on function private.impact(uuid) from public,anon,authenticated;

create function private.wrapped() returns jsonb language sql stable security definer set search_path=public,pg_temp as $$
 with voted as materialized(
 select p.category,v.side from public.votes v join public.posts p on p.id=v.post_id where v.user_id=auth.uid() and public.visible_post(v.post_id)
 ),changes as materialized(select s.*,p.text from private.switches s join public.posts p on p.id=s.post_id where player=auth.uid() and public.visible_post(post_id)),
 best as (select r.post_id,r.text,count(distinct m.user_id) n from public.replies r join public.mind_changes m on m.reply_id=r.id
 where r.user_id=auth.uid() and m.user_id<>r.user_id and r.status='visible' and public.visible_post(r.post_id) group by r.id order by n desc,r.id limit 1)
 select jsonb_build_object(
 'votes',(select count(*) from voted),'agree',(select count(*) from voted where side='agree'),
 'topics',coalesce((select jsonb_agg(row_to_json(t)) from (select category,count(*) total from voted group by category order by total desc,category)t),'[]'),
 'arguments',(select count(*) from public.replies where user_id=auth.uid() and status='visible' and public.visible_post(post_id)),
 'persuaded',private.impact(auth.uid()),'best',(select row_to_json(best) from best),
 'flips',(select count(*) from changes),
 'history',coalesce((select jsonb_agg(row_to_json(t)) from (select post_id,text,old_side,new_side,changed from changes order by changed desc limit 12)t),'[]'),
 'accuracy',(select round(avg(100-abs(guess-actual))) from private.predictions where player=auth.uid() and public.visible_post(post_id)),
 'plays',(select count(*) from private.predictions where player=auth.uid() and public.visible_post(post_id)))
$$;
revoke all on function private.wrapped() from public,anon,authenticated;

create function public.arena(body jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 me uuid:=auth.uid();op text:=body->>'op';pid text:=body->>'postId';other_id uuid;handle_name text;my_name text;
 item public.posts;guess_value int;actual_value int;shared int;aligned int;mine bool;theirs bool;content text:=trim(body->>'text');
 current_battle private.battles;step int;chosen text;rid text;created text;result jsonb;
begin
 if me is null or not public.active_account() then raise exception 'Sign in to continue.';end if;
 select name into my_name from public.profiles where id=me;
 if op='wrapped' then return private.wrapped();end if;
 if op='play' then
  select p.* into item from public.posts p join public.profiles a on a.id=p.user_id
  where p.user_id<>me and not (coalesce(body->'skip','[]'::jsonb) ? p.id) and public.visible_post(p.id) and p.base_a+p.base_d+p.vote_a+p.vote_d>0
  and not exists(select 1 from private.feed_preferences where user_id=me and p.category=any(muted))
  and not exists(select 1 from private.predictions where player=me and post_id=p.id)
  and not exists(select 1 from public.votes where user_id=me and post_id=p.id)
  order by a.sample,md5(me::text||p.id) limit 1;
  return jsonb_build_object('id',item.id,'text',item.text,'topic',item.category,'sample',(select sample from public.profiles where id=item.user_id));
 end if;
 if op in ('match','consent','invite') then
  select id,handle into other_id,handle_name from public.profiles where handle=lower(trim(body->>'handle')) and not suspended and not sample;
  if other_id is null or not private.mutual_followers(me,other_id) then raise exception 'Choose someone who follows you back.';end if;
  if op='consent' then
   if body->'enabled'='true'::jsonb then
    insert into private.matches values(me,other_id) on conflict do nothing;
    if found then
     perform private.rate(me,'match',10,3600);
     perform private.notify(other_id,me,'compatibility',null,my_name||' wants to compare opinions. Open their profile to decide.');
    end if;
   else delete from private.matches where viewer=me and friend=other_id;end if;
  end if;
  if op<>'invite' then
   mine:=exists(select 1 from private.matches where viewer=me and friend=other_id);
   theirs:=exists(select 1 from private.matches where viewer=other_id and friend=me);
   if mine and theirs then
    select count(*),count(*) filter(where a.side=b.side) into shared,aligned from public.votes a join public.votes b using(post_id)
    join public.posts p on p.id=a.post_id
    where a.user_id=me and b.user_id=other_id and p.category in ('Food','Tech','Music') and public.visible_post(p.id) and not private.blocked(other_id,p.user_id);
   end if;
   return jsonb_build_object('mine',mine,'theirs',theirs,'score',case when shared>=5 then round(100.0*aligned/shared) end,'total',case when shared>=5 then shared end);
  end if;
 end if;
 if op in ('predict','counter','invite') then
  if not public.visible_post(pid) then raise exception 'Take unavailable.';end if;
  select * into item from public.posts where id=pid for update;
  if op='predict' then
   if coalesce(body->>'guess','')!~'^(100|[0-9]{1,2})$' or coalesce(body->>'side','') not in ('agree','disagree') then raise exception 'Choose a prediction and side.';end if;
   guess_value:=(body->>'guess')::int;
   if item.user_id=me or exists(select 1 from public.votes where user_id=me and post_id=pid) or item.base_a+item.vote_a+item.base_d+item.vote_d=0 then raise exception 'Choose another unvoted take.';end if;
   actual_value:=round(100.0*(item.base_a+item.vote_a)/(item.base_a+item.vote_a+item.base_d+item.vote_d));
   insert into private.predictions(player,post_id,guess,actual) values(me,pid,guess_value,actual_value);
   perform public.app_action(jsonb_build_object('type','vote','postId',pid,'side',body->>'side'));
   return jsonb_build_object('actual',actual_value,'guess',guess_value,'points',100-abs(actual_value-guess_value));
  elsif op='counter' then
   perform public.app_action(jsonb_build_object('type','post','category',item.category,'text',content));
   select id into strict created from public.posts where user_id=me and text=content and created_at=now();
   insert into private.counters values(created,pid);
   perform private.notify(item.user_id,me,'counter',created,my_name||' posted a countertake.');
   return jsonb_build_object('id',created);
  else
   if coalesce(body->>'side','') not in ('agree','disagree') then raise exception 'Choose a side.';end if;
   if private.blocked(other_id,item.user_id) then raise exception 'Battle unavailable.';end if;
   perform private.rate(me,'battle',6,3600);
   insert into private.battles(post_id,host,guest,host_side) values(pid,me,other_id,body->>'side') returning id into created;
   perform private.notify(other_id,me,'battle',pid,my_name||' invited you to a debate battle.');
   return jsonb_build_object('id',created);
  end if;
 end if;
 if op in ('accept','withdraw','argue','judge') then
  select * into current_battle from private.battles where id=(body->>'id')::uuid for update;
  if current_battle.id is null then raise exception 'Battle unavailable.';end if;
  pid:=current_battle.post_id;
  if not public.visible_post(pid) or not private.mutual_followers(current_battle.host,current_battle.guest)
   or private.blocked(me,current_battle.host) or private.blocked(me,current_battle.guest) then raise exception 'Battle unavailable.';end if;
  select count(*) into step from private.rounds where battle=current_battle.id;
  if op='accept' and me=current_battle.guest and not current_battle.accepted then
   update private.battles set accepted=true where id=current_battle.id;
   perform private.notify(current_battle.host,me,'battle',pid,'Your battle is on. Make your opening argument.');
  elsif op='withdraw' and me in (current_battle.host,current_battle.guest) and step<6 then
   delete from private.battles where id=current_battle.id;
  elsif op='argue' and current_battle.accepted and step<6 and step=(body->>'turn')::int and me=(case when step%2=0 then current_battle.host else current_battle.guest end) then
   if content is null or length(content) not between 1 and 500 then raise exception 'Write up to 500 characters.';end if;
   chosen:=case when me=current_battle.host then current_battle.host_side when current_battle.host_side='agree' then 'disagree' else 'agree' end;
   perform private.rate(me,'reply',12,600);
   insert into public.replies(user_id,post_id,side,text)values(me,pid,chosen,content) returning id into rid;
   insert into private.rounds values(current_battle.id,step,rid);
   perform private.notify(case when me=current_battle.host then current_battle.guest else current_battle.host end,me,'battle',pid,case when step=5 then 'Your battle is open for judging.' else 'Your turn in the battle.' end);
  elsif op='judge' and current_battle.accepted and step=6 and me not in (current_battle.host,current_battle.guest) and body->>'winner' in ('host','guest') then
   if exists(select 1 from private.rounds x join public.replies r on r.id=x.reply_id where x.battle=current_battle.id and r.status<>'visible') then raise exception 'Battle unavailable.';end if;
   insert into private.judgments values(current_battle.id,me,body->>'winner'='host') on conflict(battle,voter) do update set for_host=excluded.for_host;
  else raise exception 'This action is unavailable. Refresh the battle.';end if;
  return jsonb_build_object('id',current_battle.id);
 end if;
 if op='battles' then
  select coalesce(jsonb_agg(row_to_json(t)),'[]') into result from (
   select b.id,b.post_id,p.text,b.host_side,b.accepted,h.name as host,g.name as guest,
    case when b.host=me then 'host' when b.guest=me then 'guest' else 'viewer' end role,
    (select count(*) from private.judgments where battle=b.id and for_host) as host_votes,
    (select count(*) from private.judgments where battle=b.id and not for_host) as guest_votes,
    (select case when for_host then 'host' else 'guest' end from private.judgments where battle=b.id and voter=me) as pick,
    coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'text',r.text) order by x.turn) from private.rounds x join public.replies r on r.id=x.reply_id where x.battle=b.id),'[]') as rounds
   from private.battles b join public.posts p on p.id=b.post_id join public.profiles h on h.id=b.host join public.profiles g on g.id=b.guest
   where (pid is null or pid=b.post_id) and (b.accepted or me in(b.host,b.guest)) and public.visible_post(b.post_id)
    and not h.suspended and not g.suspended and private.mutual_followers(b.host,b.guest)
    and not private.blocked(me,h.id) and not private.blocked(me,g.id) and not private.blocked(h.id,p.user_id) and not private.blocked(g.id,p.user_id)
    and not exists(select 1 from private.rounds x join public.replies r on r.id=x.reply_id where x.battle=b.id and r.status<>'visible')
   order by (me in (b.host,b.guest)) desc,b.created_at desc limit 30
  )t;
  return jsonb_build_object('battles',result);
 end if;
 raise exception 'Unknown action.';
end$$;
revoke all on function public.arena(jsonb) from public,anon;
grant execute on function public.arena(jsonb) to authenticated;

alter function public.app_snapshot(jsonb) set schema private;
alter function private.app_snapshot(jsonb) rename to app_snapshot_v9;
revoke all on function private.app_snapshot_v9(jsonb) from public,anon,authenticated;
create function public.app_snapshot(options jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare result jsonb;target uuid;pid text:=options->>'postId';
begin
 result:=private.app_snapshot_v9(options);
 if options->>'scope'='profile' then
  select id into target from public.profiles where handle=options->>'handle' and not suspended and not private.blocked(auth.uid(),id);
  if target is not null then result:=result||jsonb_build_object('impact',private.impact(target),'canCompare',private.mutual_followers(auth.uid(),target));end if;
 end if;
 if exists(select 1 from private.counters c join jsonb_array_elements(result->'posts') p on p->>'id'=c.child) then
  result:=jsonb_set(result,'{posts}',(select jsonb_agg(case when parent.id is null then p else p||jsonb_build_object('parent',jsonb_build_object('id',parent.id,'text',parent.text)) end order by ord)
   from jsonb_array_elements(result->'posts') with ordinality z(p,ord) left join private.counters c on c.child=p->>'id' left join public.posts parent on parent.id=c.parent and public.visible_post(parent.id)));
 end if;
 if options->>'scope'='detail' and public.visible_post(pid) then
  result:=result||jsonb_build_object('counters',coalesce((select jsonb_agg(row_to_json(t)) from
   (select p.id,p.text from private.counters c join public.posts p on p.id=c.child where c.parent=pid and public.visible_post(p.id) order by p.created_at desc limit 20)t),'[]'::jsonb));
 end if;
 return result;
end$$;
revoke all on function public.app_snapshot(jsonb) from public;
grant execute on function public.app_snapshot(jsonb) to anon,authenticated;
