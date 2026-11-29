-- Serialize invite joins with admin membership changes and recheck rotated links.
do $$
declare definition text; old_block text := $old$invitation:=public.conversation_invite(conversation_action.body->>'token');cid:=(invitation->>'id')::uuid;
  if(select count(*)from public.conversation_members where conversation_id=cid)>=100 then raise exception 'This group is full.';end if;$old$;
begin
 definition:=pg_get_functiondef('public.conversation_action(jsonb)'::regprocedure);
 if position(old_block in definition)=0 then raise exception 'Review group join definition before migrating.';end if;
 execute replace(definition,old_block,$new$invitation:=public.conversation_invite(conversation_action.body->>'token');cid:=(invitation->>'id')::uuid;
  perform 1 from public.conversations where id=cid for update;
  invitation:=public.conversation_invite(conversation_action.body->>'token');
  if exists(select 1 from public.conversation_members where conversation_id=cid and user_id=uid)then return jsonb_build_object('conversationId',cid);end if;
  if(select count(*)from public.conversation_members where conversation_id=cid)>=100 then raise exception 'This group is full.';end if;$new$);
end$$;
