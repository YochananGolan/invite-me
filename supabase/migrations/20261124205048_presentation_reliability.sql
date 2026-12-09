-- Allow every RSVP category and a chosen channel for guests without a previous send.
-- Keep the four-argument RPC for deployments still running the previous API.
create or replace function public.reserve_guest_resend(p_owner text,p_event uuid,p_operation uuid,p_guests uuid[],p_channel text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare e public.events%rowtype; op meet_m_private.guest_resends%rowtype; n integer; targets jsonb;
begin
  select * into e from public.events where id=p_event and user_id=p_owner and status='active' for update;
  if not found then raise exception using errcode='42501',message='EVENT_UNAVAILABLE'; end if;
  select * into op from meet_m_private.guest_resends where id=p_operation;
  if found then
    if op.owner_id<>p_owner or op.event_id<>p_event or op.guest_ids<>p_guests then
      raise exception using errcode='42501',message='OPERATION_MISMATCH';
    end if;
    return jsonb_build_object('claimed',false,'state',op.state,'result',op.result,'remaining',greatest(0,coalesce(e.allowed_guests,0)-e.messages_sent_count));
  end if;
  if p_channel not in ('sms','whatsapp') then raise exception 'INVALID_CHANNEL'; end if;
  n:=cardinality(p_guests);
  if n is null or n<1 or n>100 or (select count(distinct id) from unnest(p_guests) id)<>n then raise exception 'INVALID_SELECTION'; end if;
  select jsonb_agg(jsonb_build_object('id',g.id,'channel',coalesce(g.invitation_channel,p_channel)) order by g.id)
    into targets from public.invited_guests g where g.id=any(p_guests) and g.event_id=p_event
      and (g.invitation_channel is null or g.invitation_channel in ('sms','whatsapp')) and nullif(btrim(g.phone),'') is not null;
  if coalesce(jsonb_array_length(targets),0)<>n then raise exception 'INVALID_SELECTION'; end if;
  if exists(select 1 from meet_m_private.guest_resends r where r.event_id=p_event and
    ((r.state='processing' and r.guest_ids && p_guests) or (r.result->'unknownIds') ?| p_guests::text[])) then
    raise exception 'PREVIOUS_SEND_UNCERTAIN';
  end if;
  if e.messages_sent_count+n>coalesce(e.allowed_guests,0) then
    return jsonb_build_object('quotaExceeded',true,'remaining',greatest(0,coalesce(e.allowed_guests,0)-e.messages_sent_count));
  end if;
  if e.event_details->>'checkout_required'='true' and not exists(
    select 1 from public.transactions where event_id=p_event and user_id::text=p_owner and status='success'
  ) then raise exception 'PAYMENT_REQUIRED'; end if;
  insert into meet_m_private.guest_resends(id,event_id,owner_id,guest_ids,reserved)
    values(p_operation,p_event,p_owner,p_guests,n);
  update public.events set messages_sent_count=messages_sent_count+n where id=p_event;
  return jsonb_build_object('claimed',true,'targets',targets,'remaining',greatest(0,coalesce(e.allowed_guests,0)-e.messages_sent_count-n));
end;
$$;
revoke all on function public.reserve_guest_resend(text,uuid,uuid,uuid[],text) from public,anon,authenticated;
grant execute on function public.reserve_guest_resend(text,uuid,uuid,uuid[],text) to service_role;

-- Serialize occupancy changes on the parent event, including public RSVP and imports.
-- Existing over-capacity data can be reduced; unrelated edits never invalidate old records.
create function public.enforce_guest_table_capacity()
returns trigger language plpgsql security invoker set search_path='' as $$
declare e public.events%rowtype; configured text; occupied integer; next_seats integer; previous_seats integer:=0;
begin
  if TG_OP='UPDATE' and new.event_id is distinct from old.event_id then
    raise exception using errcode='P0001',message='INVALID_TABLE_NUMBER';
  end if;
  if TG_OP='UPDATE' and new.table_number is not distinct from old.table_number
    and new.status is not distinct from old.status
    and new.adults is not distinct from old.adults and new.children is not distinct from old.children then return new; end if;
  select * into e from public.events where id=new.event_id for update;
  if not found then raise exception using errcode='42501',message='EVENT_UNAVAILABLE'; end if;
  configured:=coalesce(e.event_details->>'tableCount',e.event_details->>'table_count',e.event_details->>'tables_count');
  if TG_OP='INSERT' or new.table_number is distinct from old.table_number then
    if new.table_number is null or new.table_number !~ '^[1-9][0-9]*$' or configured is null or configured !~ '^[1-9][0-9]*$'
      or length(new.table_number)>6 or length(configured)>6 or new.table_number::numeric>configured::numeric then
      raise exception using errcode='P0001',message='INVALID_TABLE_NUMBER';
    end if;
  end if;
  if new.table_number is null then return new; end if;
  next_seats:=case when new.status='rejected' then 0 else greatest(1,coalesce(new.adults,0)+coalesce(new.children,0)) end;
  if TG_OP='UPDATE' and new.table_number is not distinct from old.table_number then
    previous_seats:=case when old.status='rejected' then 0 else greatest(1,coalesce(old.adults,0)+coalesce(old.children,0)) end;
    if next_seats<=previous_seats then return new; end if;
  end if;
  select coalesce(sum(case when g.status='rejected' then 0 else greatest(1,coalesce(g.adults,0)+coalesce(g.children,0)) end),0)
    into occupied from public.invited_guests g where g.event_id=new.event_id and g.table_number=new.table_number and g.id<>new.id;
  if occupied+next_seats>10 then raise exception using errcode='P0001',message='TABLE_CAPACITY_EXCEEDED'; end if;
  return new;
end;
$$;
revoke all on function public.enforce_guest_table_capacity() from public,anon,authenticated;
create trigger enforce_guest_table_capacity before insert or update on public.invited_guests
for each row execute function public.enforce_guest_table_capacity();

-- Preserve valid WhatsApp contacts and acknowledge full tables without provider retries.
create or replace function public.wa_import_receive(
  p_instance text, p_message text, p_sender text, p_timestamp bigint, p_command jsonb
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  table_full boolean:=false;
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
        when raise_exception then
          if sqlerrm='TABLE_CAPACITY_EXCEEDED' then invalid:=invalid+1; table_full:=true; else raise; end if;
        end;
      end loop;
      outcome:=jsonb_build_object('code','imported','added',added,'duplicates',duplicates,'invalid',invalid,'tableFull',table_full);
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
