-- Permit legacy paid events to resend using their saved quota without a journal lookup.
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
  if e.event_details->>'checkout_required'='true' and (
    e.selected_plan is null or e.selected_plan not in ('basic','standard','premium','luxury')
    or coalesce(e.allowed_guests,0) < case e.selected_plan
      when 'basic' then 50 when 'standard' then 200 when 'premium' then 350 when 'luxury' then 500 end
  ) then raise exception 'PAYMENT_REQUIRED'; end if;
  insert into meet_m_private.guest_resends(id,event_id,owner_id,guest_ids,reserved)
    values(p_operation,p_event,p_owner,p_guests,n);
  update public.events set messages_sent_count=messages_sent_count+n where id=p_event;
  return jsonb_build_object('claimed',true,'targets',targets,'remaining',greatest(0,coalesce(e.allowed_guests,0)-e.messages_sent_count-n));
end;
$$;
revoke all on function public.reserve_guest_resend(text,uuid,uuid,uuid[],text) from public,anon,authenticated;
grant execute on function public.reserve_guest_resend(text,uuid,uuid,uuid[],text) to service_role;
