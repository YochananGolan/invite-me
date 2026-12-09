-- Remote regression: no real messages, all synthetic records rolled back.
begin;
set local role service_role;
do $$
declare
  event_key uuid := gen_random_uuid();
  other_event uuid := gen_random_uuid();
  test_owner text := 'wa-lifecycle-test:' || gen_random_uuid()::text;
  hash text := md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text);
  instance text := 'event-lifecycle-test';
  sender text := '972500000008@c.us';
  stamp bigint := extract(epoch from now())::bigint;
  r jsonb; denied boolean := false; stored integer;
begin
  insert into public.events(id,user_id,event_details,status)
    values(event_key,test_owner,'{"tableCount":"10"}','draft'),
      (other_event,test_owner,'{"tableCount":"10"}','draft');
  r:=public.wa_import_manage(test_owner,event_key,instance,'status');
  if (r->>'activeSessions')::integer is distinct from 0 then raise exception 'DRAFT_STATUS: %',r; end if;
  perform public.wa_import_manage(test_owner,event_key,instance,'connect',hash);
  r:=public.wa_import_receive(instance,'connect-draft',sender,stamp,
    jsonb_build_object('kind','connect','value',hash))->'result';
  if r->>'code' is distinct from 'connected' then raise exception 'DRAFT_CONNECT: %',r; end if;
  r:=public.wa_import_receive(instance,'table',sender,stamp+1,'{"kind":"table","value":"10"}')->'result';
  if r->>'code' is distinct from 'table' then raise exception 'DRAFT_TABLE: %',r; end if;
  r:=public.wa_import_receive(instance,'contacts',sender,stamp+2,
    '{"kind":"contacts","contacts":[{"name":"Synthetic Guest","phone":"0500000008"}],"invalid":0}')->'result';
  if (r->>'added')::integer is distinct from 1 then raise exception 'DRAFT_IMPORT: %',r; end if;

  -- Switching to another draft must still require confirmation.
  hash:=md5(gen_random_uuid()::text)||md5(gen_random_uuid()::text);
  perform public.wa_import_manage(test_owner,other_event,instance,'connect',hash);
  r:=public.wa_import_receive(instance,'switch',sender,stamp+3,
    jsonb_build_object('kind','connect','value',hash))->'result';
  if r->>'code' is distinct from 'confirm_switch' then raise exception 'DRAFT_SWITCH: %',r; end if;
  r:=public.wa_import_receive(instance,'confirm',sender,stamp+4,'{"kind":"confirm"}')->'result';
  if r->>'code' is distinct from 'connected' or r->>'table' is not null then raise exception 'DRAFT_CONFIRM: %',r; end if;

  -- Activation keeps the connection usable, archiving revokes it.
  update public.events set status='active' where id=other_event;
  r:=public.wa_import_manage(test_owner,other_event,instance,'status');
  if (r->>'activeSessions')::integer is distinct from 1 then raise exception 'ACTIVE_STATUS: %',r; end if;
  begin
    perform public.wa_import_manage(test_owner||'-other',other_event,instance,'status');
  exception when insufficient_privilege then denied:=true;
  end;
  if not denied then raise exception 'FOREIGN_EVENT_ALLOWED'; end if;
  update public.events set status='archived' where id=other_event;
  denied:=false;
  begin
    perform public.wa_import_manage(test_owner,other_event,instance,'connect',hash);
  exception when insufficient_privilege then denied:=true;
  end;
  if not denied then raise exception 'ARCHIVED_EVENT_ALLOWED'; end if;
  r:=public.wa_import_receive(instance,'archived',sender,stamp+5,
    '{"kind":"contacts","contacts":[{"name":"Synthetic Guest","phone":"0500000008"}],"invalid":0}')->'result';
  if r->>'code' is distinct from 'not_connected' then raise exception 'ARCHIVED_IMPORT: %',r; end if;
  select count(*) into stored from public.invited_guests where event_id=other_event;
  if stored<>0 then raise exception 'ARCHIVED_GUEST_CREATED'; end if;
end;
$$;
select 'event lifecycle checks passed; transaction rolled back' as result;
rollback;
