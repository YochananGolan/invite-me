-- Preserve the existing positive-integer input format; do not introduce a new table-count cap.
create or replace function public.enforce_event_table_count()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare v_new text; v_old text;
begin
  v_new:=btrim(coalesce(new.event_details->>'tableCount',new.event_details->>'table_count',new.event_details->>'tables_count'));
  v_old:=btrim(coalesce(old.event_details->>'tableCount',old.event_details->>'table_count',old.event_details->>'tables_count'));
  if v_new is not distinct from v_old then return new; end if;
  if v_new is null or length(v_new)>255 or v_new !~ '^[0-9]+$' then
    raise exception using errcode='P0001',message='INVALID_TABLE_NUMBER';
  end if;
  if v_new::numeric<=0 then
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
