alter table public.conversation_messages
 add column reply_to uuid references public.conversation_messages(id) on delete set null,
 add column edited_at timestamptz;
create index conversation_reply_target on public.conversation_messages(reply_to) where reply_to is not null;

-- Extend the locked send path, including its membership, mutual and rate checks.
do $patch$
declare
 a text:=pg_get_functiondef('public.conversation_action(jsonb)'::regprocedure);
 s text:=pg_get_functiondef('public.conversation_snapshot(uuid,jsonb)'::regprocedure);
 send_anchor text:='insert into public.conversation_messages(id,conversation_id,user_id,kind,body)values(';
 guard text:='perform private.rate(uid,''message'',60,60);';
 marker text:='''text'',m.body,''deleted'',m.deleted';
begin
 if strpos(a,send_anchor)=0 or strpos(a,guard)=0 or strpos(s,marker)=0
 or strpos(a,'if kind in(''send'',''share'',''poll'')then')=0 or strpos(a,'cid,uid,''text'',content)on conflict')=0 then
  raise exception 'Check current conversation definitions.';
 end if;
 a:=replace(a,'if kind in(''send'',''share'',''poll'')then','if kind in(''send'',''share'',''poll'',''edit-message'')then');
 a:=replace(a,guard,guard||$extra$
  if kind='edit-message' then
   if length(content) not between 1 and 1000 then raise exception 'Enter 1 to 1000 characters.';end if;
   update public.conversation_messages cm set body=content,edited_at=clock_timestamp()
   where cm.id=(conversation_action.body->>'messageId')::uuid and cm.conversation_id=cid and cm.user_id=uid
    and cm.kind='text' and not cm.deleted and cm.created_at>clock_timestamp()-interval '15 minutes';
   if not found then raise exception 'Only your own texts from the last 15 minutes can be edited.';end if;
   return jsonb_build_object('conversationId',cid);
  end if;
  if kind='send' and (conversation_action.body->>'replyTo') is not null and not exists(
   select from public.conversation_messages q where q.id=(conversation_action.body->>'replyTo')::uuid
   and q.conversation_id=cid and not q.deleted and not private.blocked(uid,q.user_id)
  ) then raise exception 'Original message unavailable.';end if;
 $extra$);
 a:=replace(a,send_anchor,'insert into public.conversation_messages(id,conversation_id,user_id,kind,body,reply_to)values(');
 a:=replace(a,'cid,uid,''text'',content)on conflict','cid,uid,''text'',content,(conversation_action.body->>''replyTo'')::uuid)on conflict');
 a:=replace(a,'conversation_messages.body=content','conversation_messages.body=content and reply_to is not distinct from (conversation_action.body->>''replyTo'')::uuid');
 execute a;
 execute replace(s,marker,marker||',''replyTo'',m.reply_to,''editedAt'',m.edited_at');
end $patch$;
