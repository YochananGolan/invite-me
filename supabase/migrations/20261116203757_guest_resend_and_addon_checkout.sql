-- Server-only reservations prevent concurrent repeat sends from spending the same balance.
create table meet_m_private.guest_resends (
  id uuid primary key,
  event_id uuid not null references public.events(id) on delete cascade,
  owner_id text not null,
  guest_ids uuid[] not null,
  reserved integer not null,
  state text not null default 'processing' check(state in ('processing','complete')),
  result jsonb,
  created_at timestamptz not null default now()
);
alter table meet_m_private.guest_resends enable row level security;
create index guest_resends_event on meet_m_private.guest_resends(event_id);
revoke all on meet_m_private.guest_resends from public,anon,authenticated;
grant all on meet_m_private.guest_resends to service_role;

create or replace function public.reserve_guest_resend(p_owner text,p_event uuid,p_operation uuid,p_guests uuid[])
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
  n:=cardinality(p_guests);
  if n is null or n<1 or n>100 or (select count(distinct id) from unnest(p_guests) id)<>n then raise exception 'INVALID_SELECTION'; end if;
  select jsonb_agg(jsonb_build_object('id',g.id,'channel',g.invitation_channel) order by g.id)
    into targets from public.invited_guests g where g.id=any(p_guests) and g.event_id=p_event
      and g.invitation_channel in ('sms','whatsapp') and nullif(btrim(g.phone),'') is not null
      and coalesce(g.status,'pending') not in ('approved','rejected');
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

create or replace function public.finish_guest_resend(p_owner text,p_event uuid,p_operation uuid,p_result jsonb)
returns integer language plpgsql security invoker set search_path='' as $$
declare e public.events%rowtype; op meet_m_private.guest_resends%rowtype; rejected integer;
begin
  select * into e from public.events where id=p_event and user_id=p_owner for update;
  if not found then raise exception using errcode='42501',message='EVENT_UNAVAILABLE'; end if;
  select * into op from meet_m_private.guest_resends where id=p_operation and event_id=p_event and owner_id=p_owner for update;
  if not found then raise exception 'OPERATION_UNAVAILABLE'; end if;
  if op.state='complete' then return greatest(0,coalesce(e.allowed_guests,0)-e.messages_sent_count); end if;
  if p_result is null or jsonb_typeof(p_result)<>'object' or not(p_result ?& array['sent','failed','unknown']) then raise exception 'INVALID_RESULT'; end if;
  if exists(select 1 from jsonb_each(p_result) where key in ('sent','failed','unknown') and jsonb_typeof(value)<>'number') then raise exception 'INVALID_RESULT'; end if;
  rejected:=(p_result->>'failed')::integer;
  if rejected<0 or (p_result->>'sent')::integer<0 or (p_result->>'unknown')::integer<0 or
    rejected+(p_result->>'sent')::integer+(p_result->>'unknown')::integer<>op.reserved then raise exception 'INVALID_RESULT'; end if;
  update public.events set messages_sent_count=greatest(0,messages_sent_count-rejected) where id=p_event returning * into e;
  update meet_m_private.guest_resends set state='complete',result=p_result where id=p_operation;
  return greatest(0,coalesce(e.allowed_guests,0)-e.messages_sent_count);
end;
$$;

-- Fulfilment and payment status commit together; duplicate Notify cannot grant credit twice.
create or replace function public.fulfill_invitation_payment(p_payment uuid,p_paid boolean,p_response text,p_confirmation text,p_index text,p_payload jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare t public.transactions%rowtype; quantity integer;
begin
  select * into t from public.transactions where id=p_payment for update;
  if not found then raise exception 'PAYMENT_UNAVAILABLE'; end if;
  if t.status='success' then return; end if;
  if t.status<>'pending' then raise exception 'PAYMENT_NOT_PENDING'; end if;
  if p_paid then
    if t.amount is null then raise exception 'INVALID_PAYMENT_AMOUNT'; end if;
    if t.description ~ '^addon:([1-9][0-9]?|100)$' then
      quantity:=split_part(t.description,':',2)::integer;
      if t.amount<>99*quantity then raise exception 'INVALID_PAYMENT_AMOUNT'; end if;
      update public.events set allowed_guests=coalesce(allowed_guests,0)+100*quantity,
        additional_packages=coalesce(additional_packages,0)+quantity
        where id=t.event_id and user_id=t.user_id::text and status<>'archived';
    else
      if t.description is null or t.description not in ('basic','standard','premium','luxury') or t.amount<>(case t.description
        when 'basic' then 49 when 'standard' then 149 when 'premium' then 199 when 'luxury' then 259 end) then raise exception 'INVALID_PAYMENT_AMOUNT'; end if;
      update public.events set selected_plan=t.description,allowed_guests=case t.description
        when 'basic' then 50 when 'standard' then 200 when 'premium' then 350 when 'luxury' then 500
        else null end where id=t.event_id and user_id=t.user_id::text and status<>'archived';
    end if;
    if not found then raise exception 'EVENT_UNAVAILABLE'; end if;
  end if;
  update public.transactions set status=case when p_paid then 'success' else 'failed' end,
    response_code=p_response,confirmation_code=p_confirmation,transaction_index=p_index,transaction_data=p_payload where id=t.id;
end;
$$;
revoke all on function public.reserve_guest_resend(text,uuid,uuid,uuid[]) from public,anon,authenticated;
revoke all on function public.finish_guest_resend(text,uuid,uuid,jsonb) from public,anon,authenticated;
revoke all on function public.fulfill_invitation_payment(uuid,boolean,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.reserve_guest_resend(text,uuid,uuid,uuid[]) to service_role;
grant execute on function public.finish_guest_resend(text,uuid,uuid,jsonb) to service_role;
grant execute on function public.fulfill_invitation_payment(uuid,boolean,text,text,text,jsonb) to service_role;

-- Checkout must fail before contacting the provider if this migration is missing.
create or replace function public.invitation_billing_ready()
returns boolean language sql security invoker set search_path='' as $$ select true; $$;
revoke all on function public.invitation_billing_ready() from public,anon,authenticated;
grant execute on function public.invitation_billing_ready() to service_role;
