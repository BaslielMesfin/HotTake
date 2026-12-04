-- A retried send with the same client ID must not create a second message.
do $$
declare definition text;needle text:=$needle$insert into public.conversation_messages(conversation_id,user_id,kind,body)values(cid,uid,'text',content)returning id into mid;$needle$;
begin
 definition:=pg_get_functiondef('public.conversation_action(jsonb)'::regprocedure);
 if position(needle in definition)=0 then raise exception 'Review send definition before migrating.';end if;
 definition:=replace(definition,needle,$replacement$insert into public.conversation_messages(id,conversation_id,user_id,kind,body)values(coalesce(nullif(conversation_action.body->>'clientId','')::uuid,gen_random_uuid()),cid,uid,'text',content)on conflict(id)do nothing returning id into mid;
   if mid is null and not exists(select 1 from public.conversation_messages where id=(conversation_action.body->>'clientId')::uuid and conversation_id=cid and user_id=uid and kind='text' and conversation_messages.body=content)then raise exception 'Message could not be sent. Try again.';end if;$replacement$);
 execute definition;
end$$;
