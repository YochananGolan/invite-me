-- Run only on the remote test database when explicitly requested. All records roll back.
begin;
set local role service_role;
do $$
declare
  event_key uuid := gen_random_uuid();
  test_owner text := 'wa-table-test:' || gen_random_uuid()::text;
  sender text := '972500000009@c.us';
  stamp bigint := extract(epoch from now())::bigint;
  r jsonb; value text; i integer := 0;
begin
  insert into public.events(id,user_id,event_type,event_details,status)
    values(event_key,test_owner,'test','{}','active');
  insert into meet_m_private.wa_sessions(instance,sender,event_id,owner_id,expires_at)
    values('table-range-test',sender,event_key,test_owner,now()+interval '1 hour');
  r:=public.wa_import_receive('table-range-test','before-table',sender,stamp,
    '{"kind":"contacts","contacts":[{"name":"Synthetic Guest","phone":"0500000009"}],"invalid":0}')->'result';
  if r->>'code' is distinct from 'choose_table' then raise exception 'TABLE_STILL_REQUIRED: %',r; end if;
  foreach value in array array['1','10','22','0','-1','1.5',repeat('9',100)] loop
    i:=i+1;
    r:=public.wa_import_receive('table-range-test','range-'||i,sender,stamp+i,
      jsonb_build_object('kind','table','value',value))->'result';
    if value in ('1','10','22') then
      if r->>'code' is distinct from 'table' or r->>'table' is distinct from value then raise exception 'VALID_TABLE: %',r; end if;
    elsif r->>'code' is distinct from 'invalid_table' or r->>'table' is not null then
      raise exception 'INVALID_TABLE: %',r;
    end if;
  end loop;
  update public.events set event_details='{"tableCount":"1"}' where id=event_key;
  i:=i+1;
  perform public.wa_import_receive('table-range-test','select-22',sender,stamp+i,'{"kind":"table","value":"22"}');
  i:=i+1;
  r:=public.wa_import_receive('table-range-test','contacts',sender,stamp+i,
    '{"kind":"contacts","contacts":[{"name":"Synthetic Guest","phone":"0500000009"}],"invalid":0}')->'result';
  if r->>'code' is distinct from 'imported' or (r->>'added')::int<>1 then raise exception 'IMPORT_ABOVE_OLD_COUNT: %',r; end if;
  if not exists(select 1 from public.invited_guests where event_id=event_key and table_number='22') then raise exception 'MISSING_ASSIGNMENT'; end if;
end;
$$;
rollback;
