-- Ordinary conversations on the bot's number must not receive an import warning.
-- Cancel unsent warnings before claiming another reply, including queued warnings.
create or replace function public.wa_import_claim_reply(p_instance text, p_claim uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare op meet_m_private.wa_operations%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended('wa-replies:' || p_instance,0));

  update meet_m_private.wa_operations
    set reply_state='cancelled'
    where instance=p_instance and reply_state='pending'
      and result->>'code' in ('not_connected','unavailable');

  select * into op from meet_m_private.wa_operations o where o.instance=p_instance and o.reply_state='pending'
    and not exists(select 1 from meet_m_private.wa_operations older where older.instance=o.instance and older.sender=o.sender and older.sequence<o.sequence and (older.reply_state='pending' or (older.reply_state='sending' and older.claimed_at>now()-interval '1 minute')))
    order by sequence for update skip locked limit 1;
  if not found then return null; end if;
  update meet_m_private.wa_operations set reply_state='sending',reply_claim=p_claim,claimed_at=now()
    where instance=op.instance and message_id=op.message_id;
  return jsonb_build_object('messageId',op.message_id,'sender',op.sender,'result',op.result);
end;
$$;

revoke all on function public.wa_import_claim_reply(text,uuid) from public,anon,authenticated;
grant execute on function public.wa_import_claim_reply(text,uuid) to service_role;
