do $$
declare definition text;
begin
 definition:=pg_get_functiondef('public.conversation_action(jsonb)'::regprocedure);
 execute replace(definition,'and kind=''text'' and conversation_messages.body=content','and conversation_messages.kind=''text'' and conversation_messages.body=content');
end$$;
