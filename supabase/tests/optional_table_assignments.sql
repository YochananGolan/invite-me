-- Run only when explicitly requested. All synthetic data is rolled back.
begin;
set local role service_role;
do $$
declare e uuid:=gen_random_uuid(); g uuid; n integer;
begin
  insert into public.events(id,user_id,event_type,event_details,status)
    values(e,'optional-table-test','test','{}','draft');
  for n in 1..12 loop
    insert into public.invited_guests(event_id,first_name,table_number,status,adults)
      values(e,'Unassigned '||n,null,'approved',2);
  end loop;
  insert into public.invited_guests(event_id,first_name,table_number,status,adults)
    values(e,'Assigned','22','approved',10) returning id into g;
  begin
    insert into public.invited_guests(event_id,first_name,table_number) values(e,'Overflow','22');
    raise exception 'CAPACITY_NOT_ENFORCED';
  exception when raise_exception then
    if sqlerrm<>'TABLE_CAPACITY_EXCEEDED' then raise; end if;
  end;
  update public.invited_guests set first_name='Edited' where id=g;
  update public.events set event_details='{"hallName":"Changed","tableCount":"1"}' where id=e;
  if not exists(select 1 from public.invited_guests where id=g and table_number='22') then raise exception 'ASSIGNMENT_LOST'; end if;
  begin
    insert into public.invited_guests(event_id,first_name,table_number) values(e,'Invalid','0');
    raise exception 'INVALID_NUMBER_ACCEPTED';
  exception when raise_exception then
    if sqlerrm<>'INVALID_TABLE_NUMBER' then raise; end if;
  end;
end;
$$;
rollback;
