-- Only the backend may bind a sender, after Auth.getUser verifies phone_confirmed_at.
create or replace function public.wa_import_bind_phone(
  p_owner text, p_event uuid, p_instance text, p_sender text
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare s meet_m_private.wa_sessions%rowtype; label text; is_new boolean;
begin
  if p_sender !~ '^9725[0-9]{8}@c[.]us$' or length(p_instance) not between 1 and 30 then
    raise exception 'INVALID_SENDER';
  end if;
  perform 1 from public.events where id=p_event and user_id=p_owner and status in ('draft','active') for share;
  if not found then raise exception using errcode='42501', message='EVENT_UNAVAILABLE'; end if;
  perform pg_advisory_xact_lock(hashtextextended('wa-owner:' || p_owner,0));
  perform pg_advisory_xact_lock(hashtextextended('wa-sender:' || p_instance || ':' || p_sender,0));
  insert into meet_m_private.wa_sessions(instance,sender) values(p_instance,p_sender) on conflict do nothing;
  select * into s from meet_m_private.wa_sessions where instance=p_instance and sender=p_sender for update;
  update meet_m_private.wa_sessions set event_id=null,owner_id=null,table_number=null,expires_at=now(),
    pending_event=null,pending_owner=null,pending_until=null
    where instance=p_instance and owner_id=p_owner and sender<>p_sender;
  update meet_m_private.wa_sessions set pending_event=null,pending_owner=null,pending_until=null
    where instance=p_instance and pending_owner=p_owner and sender<>p_sender;
  -- Opening the same panel again renews the session without resetting its table or spamming a greeting.
  is_new:=s.event_id is distinct from p_event or s.owner_id is distinct from p_owner or s.expires_at<=now();
  if is_new then
    update meet_m_private.wa_operations set reply_state='cancelled'
      where instance=p_instance and sender=p_sender and reply_state='pending';
    select coalesce(event_type,'') || case when nullif(event_details->>'date','') is not null
      then ' · ' || (event_details->>'date') else '' end into label from public.events where id=p_event;
    insert into meet_m_private.wa_operations(instance,message_id,sender,event_id,result)
      values(p_instance,'bind:' || gen_random_uuid()::text,p_sender,p_event,
        jsonb_build_object('code','connected','eventLabel',left(label,160)));
    s.table_number:=null;
  end if;
  update meet_m_private.wa_sessions set event_id=p_event,owner_id=p_owner,table_number=s.table_number,
    pending_event=null,pending_owner=null,pending_until=null,expires_at=now()+interval '24 hours',
    last_timestamp=case when is_new then floor(extract(epoch from now()))::bigint else last_timestamp end
    where instance=p_instance and sender=p_sender;
  -- Previously issued CONNECT links must not override the verified binding.
  delete from meet_m_private.wa_codes where event_id=p_event;
  return jsonb_build_object('activeSessions',1);
end;
$$;
revoke all on function public.wa_import_bind_phone(text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.wa_import_bind_phone(text,uuid,text,text) to service_role;

-- A removed table must never leave guests silently assigned outside the event's range.
create or replace function public.enforce_event_table_count()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare v_new text; v_old text;
begin
  v_new:=coalesce(new.event_details->>'tableCount',new.event_details->>'table_count',new.event_details->>'tables_count');
  v_old:=coalesce(old.event_details->>'tableCount',old.event_details->>'table_count',old.event_details->>'tables_count');
  if v_new is not distinct from v_old then return new; end if;
  if v_new is null or v_new !~ '^[1-9][0-9]{0,2}$' or v_new::numeric>500 then
    raise exception using errcode='P0001',message='INVALID_TABLE_NUMBER';
  end if;
  if exists(select 1 from public.invited_guests where event_id=new.id
    and case when table_number ~ '^[0-9]+$' and length(table_number)<=255
      then table_number::numeric>v_new::numeric else false end) then
    raise exception using errcode='P0001',message='TABLES_OCCUPIED';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_event_table_count() from public,anon,authenticated;
create trigger enforce_event_table_count before update of event_details on public.events
  for each row execute function public.enforce_event_table_count();
