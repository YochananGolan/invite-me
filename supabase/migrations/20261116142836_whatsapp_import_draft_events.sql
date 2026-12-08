-- #72: guest collection is available before activation, in the creation wizard.
create or replace function public.wa_import_manage(
  p_owner text, p_event uuid, p_instance text, p_action text, p_hash text default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  perform 1 from public.events where id=p_event and user_id=p_owner and status in ('draft','active') for share;
  if not found then raise exception using errcode='42501', message='EVENT_UNAVAILABLE'; end if;
  perform pg_advisory_xact_lock(hashtextextended('wa-owner:' || p_owner, 0));
  if p_action='connect' then
    if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_HASH'; end if;
    select count(*) into n from meet_m_private.wa_codes where owner_id=p_owner and created_at > now()-interval '10 minutes';
    if n>=20 then raise exception using errcode='P0001', message='RATE_LIMIT'; end if;
    insert into meet_m_private.wa_codes(code_hash,instance,event_id,owner_id) values(p_hash,p_instance,p_event,p_owner);
  elsif p_action='disconnect' then
    delete from meet_m_private.wa_codes where event_id=p_event;
    update meet_m_private.wa_sessions set event_id=null, owner_id=null, table_number=null, expires_at=now()
      where event_id=p_event;
    update meet_m_private.wa_sessions set pending_event=null,pending_owner=null,pending_until=null where pending_event=p_event;
    update meet_m_private.wa_operations set reply_state='cancelled' where event_id=p_event and reply_state='pending';
  elsif p_action<>'status' then raise exception 'INVALID_ACTION'; end if;
  select count(*) into n from meet_m_private.wa_sessions where event_id=p_event and instance=p_instance and expires_at>now();
  return jsonb_build_object('activeSessions',n);
end;
$$;

-- #72: enforce the event table limit inside the atomic WhatsApp import.
create or replace function public.wa_import_receive(
  p_instance text, p_message text, p_sender text, p_timestamp bigint, p_command jsonb
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  s meet_m_private.wa_sessions%rowtype;
  c meet_m_private.wa_codes%rowtype;
  previous jsonb; outcome jsonb; kind text := p_command->>'kind';
  item jsonb; v_phone text; guest_name text; event_label text;
  added integer := 0; duplicates integer := 0; invalid integer := 0; n integer;
  target uuid; owner_value text; table_count_text text; requested_table text;
begin
  if length(p_instance)>30 or length(p_message)>200 or p_sender !~ '^[0-9]{8,15}@c[.]us$'
    or p_timestamp<=0 or jsonb_typeof(p_command)<>'object' then raise exception 'INVALID_MESSAGE'; end if;
  -- Serializes one sender across serverless instances, including first connection.
  perform pg_advisory_xact_lock(hashtextextended('wa-sender:' || p_instance || ':' || p_sender,0));
  select result into previous from meet_m_private.wa_operations where instance=p_instance and message_id=p_message;
  if found then return jsonb_build_object('duplicate',true); end if;
  select count(*) into n from meet_m_private.wa_operations where instance=p_instance and sender=p_sender and created_at>now()-interval '1 minute';
  if n>=30 then raise exception 'RATE_LIMIT'; end if;
  insert into meet_m_private.wa_sessions(instance,sender) values(p_instance,p_sender) on conflict do nothing;
  select * into s from meet_m_private.wa_sessions where instance=p_instance and sender=p_sender for update;
  if s.pending_until<=now() then s.pending_event:=null; s.pending_owner:=null; s.pending_until:=null; end if;
  if s.expires_at<=now() then s.event_id:=null; s.owner_id:=null; s.table_number:=null; end if;
  if s.event_id is not null and not exists(select 1 from public.events where id=s.event_id and user_id=s.owner_id and status in ('draft','active')) then
    s.event_id:=null; s.owner_id:=null; s.table_number:=null;
  end if;

  if p_timestamp<s.last_timestamp then
    outcome:=jsonb_build_object('code','stale');
  elsif kind='stop' then
    update meet_m_private.wa_operations set reply_state='cancelled'
      where instance=p_instance and sender=p_sender and reply_state='pending';
    s.event_id:=null; s.owner_id:=null; s.table_number:=null;
    s.pending_event:=null; s.pending_owner:=null; s.pending_until:=null;
    outcome:=jsonb_build_object('code','stopped');
  elsif kind='connect' then
    delete from meet_m_private.wa_codes where code_hash=p_command->>'value' and instance=p_instance and expires_at>now() returning * into c;
    if not found or not exists(select 1 from public.events where id=c.event_id and user_id=c.owner_id and status in ('draft','active')) then
      outcome:=jsonb_build_object('code','invalid_code');
    elsif s.event_id is not null and s.event_id<>c.event_id then
      s.pending_event:=c.event_id; s.pending_owner:=c.owner_id; s.pending_until:=now()+interval '10 minutes';
      target:=c.event_id;
      outcome:=jsonb_build_object('code','confirm_switch');
    else
      s.event_id:=c.event_id; s.owner_id:=c.owner_id;
      s.pending_event:=null; s.pending_owner:=null; s.pending_until:=null;
      s.expires_at:=now()+interval '24 hours'; target:=s.event_id;
      outcome:=jsonb_build_object('code','connected');
    end if;
  elsif kind='cancel' and s.pending_event is not null then
    s.pending_event:=null; s.pending_owner:=null; s.pending_until:=null;
    outcome:=jsonb_build_object('code','cancelled');
  elsif s.pending_event is not null then
    if kind='confirm' then
      if exists(select 1 from public.events where id=s.pending_event and user_id=s.pending_owner and status in ('draft','active')) then
        s.event_id:=s.pending_event; s.owner_id:=s.pending_owner; s.table_number:=null; s.expires_at:=now()+interval '24 hours';
        outcome:=jsonb_build_object('code','connected');
      else outcome:=jsonb_build_object('code','unavailable'); end if;
      s.pending_event:=null; s.pending_owner:=null; s.pending_until:=null;
    else outcome:=jsonb_build_object('code','confirm_switch'); target:=s.pending_event; end if;
  elsif s.event_id is null then outcome:=jsonb_build_object('code','not_connected');
  elsif kind in ('table','contacts') then
    -- Read the current limit and hold it stable until this operation commits.
    select coalesce(nullif(btrim(event_details->>'tableCount'),''),
      nullif(btrim(event_details->>'table_count'),''),
      nullif(btrim(event_details->>'tables_count'),''))
      into table_count_text from public.events
      where id=s.event_id and user_id=s.owner_id and status in ('draft','active') for share;
    if not found then raise exception 'EVENT_UNAVAILABLE'; end if;
    requested_table:=case when kind='table' then p_command->>'value' else s.table_number end;
    if table_count_text is null or length(table_count_text)>255 or table_count_text !~ '^[0-9]+$' then
      s.table_number:=null; outcome:=jsonb_build_object('code','table_count_missing');
    elsif table_count_text::numeric<=0 then
      s.table_number:=null; outcome:=jsonb_build_object('code','table_count_missing');
    elsif kind='contacts' and requested_table is null then
      outcome:=jsonb_build_object('code','choose_table');
    elsif requested_table is null or requested_table !~ '^[1-9][0-9]{0,99}$' then
      s.table_number:=null; outcome:=jsonb_build_object('code','invalid_table','tableCount',table_count_text);
    elsif requested_table::numeric>table_count_text::numeric then
      s.table_number:=null; outcome:=jsonb_build_object('code','invalid_table','tableCount',table_count_text);
    elsif kind='table' then
      s.table_number:=requested_table; outcome:=jsonb_build_object('code','table');
    else
      if jsonb_typeof(p_command->'contacts')<>'array' or jsonb_array_length(p_command->'contacts')>100 then raise exception 'CONTACT_LIMIT'; end if;
      invalid:=coalesce((p_command->>'invalid')::integer,0);
      if invalid<0 or invalid+jsonb_array_length(p_command->'contacts')>100 then raise exception 'CONTACT_LIMIT'; end if;
      for item in select value from jsonb_array_elements(p_command->'contacts') loop
        v_phone:=public.normalize_guest_phone(item->>'phone'); guest_name:=btrim(item->>'name');
        if v_phone is null or v_phone !~ '^0[0-9]{9}$' or guest_name is null or length(guest_name) not between 1 and 200 then
          invalid:=invalid+1; continue;
        end if;
        begin
          insert into public.invited_guests(event_id,first_name,last_name,phone,table_number)
          values(s.event_id, split_part(guest_name,' ',1), nullif(substr(guest_name,length(split_part(guest_name,' ',1))+2),''),v_phone,s.table_number);
          added:=added+1;
        exception when unique_violation then
          if exists(select 1 from public.invited_guests where event_id=s.event_id and public.normalize_guest_phone(invited_guests.phone)=v_phone) then
            duplicates:=duplicates+1;
          else raise; end if;
        end;
      end loop;
      outcome:=jsonb_build_object('code','imported','added',added,'duplicates',duplicates,'invalid',invalid);
    end if;
  else outcome:=jsonb_build_object('code','help'); end if;

  target:=coalesce(target,s.event_id);
  if target is not null then
    select coalesce(nullif(event_details->>'title',''),nullif(event_details->>'event_name',''),
      nullif(btrim(concat_ws(' ',event_details->>'brideName',event_details->>'groomName')),''),event_type,'')
      || case when nullif(event_details->>'date','') is not null then ' · ' || (event_details->>'date') else '' end
      into event_label from public.events where id=target;
  end if;
  outcome:=outcome || jsonb_build_object('table',s.table_number,'eventLabel',left(coalesce(event_label,''),160));
  update meet_m_private.wa_sessions set event_id=s.event_id,owner_id=s.owner_id,table_number=s.table_number,
    expires_at=case when s.event_id is null then now() else now()+interval '24 hours' end,
    pending_event=s.pending_event,pending_owner=s.pending_owner,pending_until=s.pending_until,
    last_timestamp=greatest(s.last_timestamp,p_timestamp) where instance=p_instance and sender=p_sender;
  insert into meet_m_private.wa_operations(instance,message_id,sender,event_id,result) values(p_instance,p_message,p_sender,target,outcome);
  return jsonb_build_object('duplicate',false,'result',outcome);
end;
$$;


revoke all on function public.wa_import_receive(text,text,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.wa_import_receive(text,text,text,bigint,jsonb) to service_role;

revoke all on function public.wa_import_manage(text,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.wa_import_manage(text,uuid,text,text,text) to service_role;
